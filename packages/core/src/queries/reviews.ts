import type { Client } from '../supabase.js';
import type { Tables } from '../db/database.types.js';

export type Review = Tables<'reviews'>;

const REVIEW_SELECT = `
  *,
  review_replies ( id, body, created_at, updated_at, is_edited ),
  review_media ( media ( id, url, thumbnail_url, caption ) )
`;

export type ReviewFilter = 'all' | 'unreplied' | 'replied' | 'low' | 'high';
export type ReviewSort = 'newest' | 'oldest' | 'highest' | 'lowest' | 'helpful';

export async function listReviews(
  db: Client,
  locationId: string,
  opts: { filter?: ReviewFilter; sort?: ReviewSort; rating?: number; limit?: number; offset?: number } = {},
) {
  let q = db
    .from('reviews')
    .select(REVIEW_SELECT, { count: 'exact' })
    .eq('location_id', locationId)
    .eq('status', 'published')
    .is('deleted_at', null);

  if (opts.rating) q = q.eq('rating', opts.rating);
  if (opts.filter === 'low') q = q.lte('rating', 3);
  if (opts.filter === 'high') q = q.gte('rating', 4);

  switch (opts.sort ?? 'newest') {
    case 'oldest': q = q.order('created_at', { ascending: true }); break;
    case 'highest': q = q.order('rating', { ascending: false }).order('created_at', { ascending: false }); break;
    case 'lowest': q = q.order('rating', { ascending: true }).order('created_at', { ascending: false }); break;
    case 'helpful': q = q.order('helpful_count', { ascending: false }); break;
    default: q = q.order('created_at', { ascending: false });
  }

  const { data, error, count } = await q.range(
    opts.offset ?? 0,
    (opts.offset ?? 0) + (opts.limit ?? 20) - 1,
  );
  if (error) throw error;

  // review_replies is a to-many embed as far as PostgREST is concerned: the
  // one-reply-per-review index is partial (it ignores soft-deleted rows), and a
  // partial unique index does not prove uniqueness. So it arrives as an array,
  // and the replied/unreplied split has to happen here rather than server-side.
  const rows = data ?? [];
  const filtered =
    opts.filter === 'unreplied'
      ? rows.filter((r) => r.review_replies.length === 0)
      : opts.filter === 'replied'
        ? rows.filter((r) => r.review_replies.length > 0)
        : rows;

  return { reviews: filtered, total: count ?? filtered.length };
}

export async function countUnrepliedReviews(db: Client, locationId: string): Promise<number> {
  const { data, error } = await db
    .from('reviews')
    .select('id, review_replies ( id )')
    .eq('location_id', locationId)
    .eq('status', 'published')
    .is('deleted_at', null);
  if (error) throw error;
  return (data ?? []).filter((r) => r.review_replies.length === 0).length;
}

export async function replyToReview(db: Client, reviewId: string, locationId: string, body: string, authorId: string) {
  const { data, error } = await db
    .from('review_replies')
    .upsert({ review_id: reviewId, location_id: locationId, body, author_id: authorId }, { onConflict: 'review_id' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteReply(db: Client, reviewId: string) {
  const { error } = await db.from('review_replies').delete().eq('review_id', reviewId);
  if (error) throw error;
}

export async function submitReview(
  db: Client,
  input: { locationId: string; authorId: string; authorName: string; rating: number; body?: string; aspects?: Record<string, number> },
) {
  const { data, error } = await db
    .from('reviews')
    .insert({
      location_id: input.locationId,
      author_id: input.authorId,
      author_name: input.authorName,
      rating: input.rating,
      body: input.body ?? null,
      aspect_ratings: (input.aspects ?? {}) as never,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function reportReview(db: Client, reviewId: string, reporterId: string, reason: Tables<'review_reports'>['reason'], details?: string) {
  const { error } = await db.from('review_reports').insert({
    review_id: reviewId, reporter_id: reporterId, reason, details: details ?? null,
  });
  if (error) throw error;
}

export async function voteHelpful(db: Client, reviewId: string, userId: string, helpful = true) {
  const { error } = await db
    .from('review_votes')
    .upsert({ review_id: reviewId, user_id: userId, is_helpful: helpful }, { onConflict: 'review_id,user_id' });
  if (error) throw error;
}

/** The single live reply on a review, if the owner has written one. */
export function replyOf<T extends { review_replies: unknown[] }>(review: T): T['review_replies'][number] | undefined {
  return review.review_replies[0];
}

/** The five-bar breakdown shown next to the average. */
export function ratingBreakdown(histogram: number[] | null | undefined, total: number) {
  const h = histogram ?? [0, 0, 0, 0, 0];
  return [5, 4, 3, 2, 1].map((stars) => {
    const count = h[stars - 1] ?? 0;
    return { stars, count, percent: total > 0 ? (count / total) * 100 : 0 };
  });
}
