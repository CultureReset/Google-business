import type { Client } from '../supabase.js';
import type { Tables, TablesInsert } from '../db/database.types.js';

export type Post = Tables<'posts'>;

// Disambiguated: posts reaches media twice (the direct media_id FK and the
// post_media junction), so PostgREST needs to be told which one is meant.
const POST_SELECT = `*, media:media!posts_media_id_fkey ( id, url, thumbnail_url, caption )`;

export async function listPosts(
  db: Client,
  locationId: string,
  opts: { status?: Post['status']; type?: Post['type']; limit?: number } = {},
) {
  let q = db
    .from('posts')
    .select(POST_SELECT)
    .eq('location_id', locationId)
    .is('deleted_at', null);
  if (opts.status) q = q.eq('status', opts.status);
  if (opts.type) q = q.eq('type', opts.type);
  const { data, error } = await q
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 50);
  if (error) throw error;
  return data ?? [];
}

/** What the public profile shows: live posts that have not expired. */
export async function listLivePosts(db: Client, locationId: string, limit = 10) {
  const { data, error } = await db
    .from('posts')
    .select(POST_SELECT)
    .eq('location_id', locationId)
    .eq('status', 'live')
    .is('deleted_at', null)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function createPost(db: Client, input: TablesInsert<'posts'>) {
  const { data, error } = await db.from('posts').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function publishPost(db: Client, postId: string) {
  const { data, error } = await db
    .from('posts')
    .update({ status: 'live', published_at: new Date().toISOString() })
    .eq('id', postId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deletePost(db: Client, postId: string) {
  const { error } = await db.from('posts').update({ deleted_at: new Date().toISOString() }).eq('id', postId);
  if (error) throw error;
}

/** Updates auto-expire after 7 days, the way the real product behaves. */
export const DEFAULT_POST_LIFETIME_DAYS = 7;

export function defaultExpiry(type: Post['type'], from: Date = new Date()): string | null {
  if (type === 'event' || type === 'offer') return null; // driven by their own dates
  const d = new Date(from);
  d.setDate(d.getDate() + DEFAULT_POST_LIFETIME_DAYS);
  return d.toISOString();
}

export const POST_TYPE_LABEL: Record<Post['type'], string> = {
  update: 'Update',
  event: 'Event',
  offer: 'Offer',
  product: 'Product',
  alert: 'Alert',
};

export const CTA_LABEL: Record<Post['cta'], string> = {
  none: 'No button',
  book: 'Book',
  order_online: 'Order online',
  buy: 'Buy',
  learn_more: 'Learn more',
  sign_up: 'Sign up',
  call_now: 'Call now',
  get_offer: 'Get offer',
};
