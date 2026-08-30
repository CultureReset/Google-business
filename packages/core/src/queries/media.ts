import type { Client } from '../supabase.js';
import type { Enums, Tables } from '../db/database.types.js';

export type Media = Tables<'media'>;
export type MediaCategory = Enums<'media_category'>;

export const MEDIA_CATEGORY_LABEL: Record<MediaCategory, string> = {
  logo: 'Logo',
  cover: 'Cover photo',
  profile: 'Profile',
  exterior: 'Exterior',
  interior: 'Interior',
  product: 'Product',
  at_work: 'At work',
  team: 'Team',
  food_and_drink: 'Food & drink',
  menu: 'Menu',
  common_area: 'Common area',
  rooms: 'Rooms',
  video: 'Video',
  additional: 'Additional',
};

/** The order the Photos grid presents its tabs in. */
export const MEDIA_CATEGORY_ORDER: MediaCategory[] = [
  'cover', 'logo', 'exterior', 'interior', 'product', 'food_and_drink',
  'menu', 'team', 'at_work', 'rooms', 'common_area', 'video', 'additional', 'profile',
];

export async function listMedia(
  db: Client,
  locationId: string,
  opts: { category?: MediaCategory; source?: Media['source']; limit?: number } = {},
) {
  let q = db.from('media').select('*').eq('location_id', locationId).is('deleted_at', null);
  if (opts.category) q = q.eq('category', opts.category);
  if (opts.source) q = q.eq('source', opts.source);
  const { data, error } = await q.order('sort_order').order('created_at', { ascending: false }).limit(opts.limit ?? 200);
  if (error) throw error;
  return data ?? [];
}

export function coverPhoto(media: Media[]): Media | undefined {
  return media.find((m) => m.is_cover) ?? media.find((m) => m.category === 'cover') ?? media[0];
}

export function logo(media: Media[]): Media | undefined {
  return media.find((m) => m.is_logo) ?? media.find((m) => m.category === 'logo');
}

/** Group for the Photos grid: one bucket per category, empty ones dropped. */
export function groupByCategory(media: Media[]): { category: MediaCategory; label: string; items: Media[] }[] {
  return MEDIA_CATEGORY_ORDER.map((category) => ({
    category,
    label: MEDIA_CATEGORY_LABEL[category],
    items: media.filter((m) => m.category === category),
  })).filter((g) => g.items.length > 0);
}

export const STORAGE_BUCKET = 'location-media';

export async function uploadMedia(
  db: Client,
  input: {
    locationId: string;
    file: File | Blob;
    fileName: string;
    category: MediaCategory;
    source?: Media['source'];
    uploadedBy?: string;
    caption?: string;
  },
) {
  const path = `${input.locationId}/${Date.now()}-${input.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const up = await db.storage.from(STORAGE_BUCKET).upload(path, input.file, { upsert: false });
  if (up.error) throw up.error;

  const { data: pub } = db.storage.from(STORAGE_BUCKET).getPublicUrl(path);

  const { data, error } = await db
    .from('media')
    .insert({
      location_id: input.locationId,
      category: input.category,
      source: input.source ?? 'owner',
      storage_path: path,
      url: pub.publicUrl,
      thumbnail_url: pub.publicUrl,
      uploaded_by: input.uploadedBy ?? null,
      caption: input.caption ?? null,
      moderation: input.source === 'customer' ? 'pending' : 'approved',
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function setCover(db: Client, locationId: string, mediaId: string) {
  const clear = await db.from('media').update({ is_cover: false }).eq('location_id', locationId).eq('is_cover', true);
  if (clear.error) throw clear.error;
  const { error } = await db.from('media').update({ is_cover: true }).eq('id', mediaId);
  if (error) throw error;
}

export async function setLogo(db: Client, locationId: string, mediaId: string) {
  const clear = await db.from('media').update({ is_logo: false }).eq('location_id', locationId).eq('is_logo', true);
  if (clear.error) throw clear.error;
  const { error } = await db.from('media').update({ is_logo: true, category: 'logo' }).eq('id', mediaId);
  if (error) throw error;
}

export async function setMediaCategory(db: Client, mediaId: string, category: MediaCategory) {
  const { error } = await db.from('media').update({ category }).eq('id', mediaId);
  if (error) throw error;
}

/** Owner review of a customer photo. */
export async function moderateMedia(db: Client, mediaId: string, approve: boolean, reason?: string) {
  const { error } = await db
    .from('media')
    .update({ moderation: approve ? 'approved' : 'rejected', rejection_reason: approve ? null : (reason ?? null) })
    .eq('id', mediaId);
  if (error) throw error;
}

export async function deleteMedia(db: Client, mediaId: string) {
  const { error } = await db.from('media').update({ deleted_at: new Date().toISOString() }).eq('id', mediaId);
  if (error) throw error;
}
