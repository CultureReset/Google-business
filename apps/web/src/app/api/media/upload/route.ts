import { NextResponse } from 'next/server';
import { media as mediaApi, can } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getRole, getViewer } from '@/lib/session';
import { storeFile } from '@/lib/storage';

export const runtime = 'nodejs';

/**
 * Accepts a photo or video and records it against a listing.
 *
 * The file goes through the server rather than straight from the browser so the
 * upload is authorised against the same role matrix as everything else, and so
 * the row and the file are created together.
 */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  const form = await request.formData();
  const locationId = String(form.get('location_id') ?? '');
  const category = String(form.get('category') ?? 'additional');
  const caption = String(form.get('caption') ?? '').trim();
  const source = String(form.get('source') ?? 'owner');
  const file = form.get('file');

  if (!locationId || !(file instanceof File)) {
    return NextResponse.json({ error: 'Choose a file first.' }, { status: 400 });
  }

  const db = await getServerClient();

  // Owners and site managers upload as the business; anyone signed in may add a
  // customer photo to a published listing.
  if (source === 'owner') {
    const role = await getRole(locationId);
    if (!can(role, 'manage_photos')) {
      return NextResponse.json({ error: 'Your role does not allow adding photos.' }, { status: 403 });
    }
  } else {
    const { data: location } = await db.from('locations').select('status').eq('id', locationId).maybeSingle();
    if (location?.status !== 'published') {
      return NextResponse.json({ error: 'That business is not accepting photos.' }, { status: 403 });
    }
  }

  let stored;
  try {
    stored = await storeFile(locationId, file);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Upload failed.' }, { status: 400 });
  }

  const isVideo = stored.mimeType.startsWith('video/');
  const { data, error } = await db
    .from('media')
    .insert({
      location_id: locationId,
      kind: isVideo ? 'video' : 'photo',
      category: (isVideo ? 'video' : category) as never,
      source: source === 'customer' ? 'customer' : 'owner',
      storage_path: stored.storagePath,
      url: stored.url,
      thumbnail_url: stored.url,
      bytes: stored.bytes,
      mime_type: stored.mimeType,
      width: Number(form.get('width')) || null,
      height: Number(form.get('height')) || null,
      caption: caption || null,
      uploaded_by: viewer.id,
      // Customer photos wait for the owner to see them; the owner's own do not.
      moderation: source === 'customer' ? 'pending' : 'approved',
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // The very first photo becomes the cover, so a new listing is never blank.
  if (source === 'owner') {
    const { count } = await db
      .from('media')
      .select('id', { count: 'exact', head: true })
      .eq('location_id', locationId)
      .is('deleted_at', null)
      .eq('is_cover', true);
    if (!count) await mediaApi.setCover(db, locationId, data.id);
  }

  return NextResponse.json({ media: data });
}
