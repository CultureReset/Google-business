'use server';
import { revalidatePath } from 'next/cache';
import {
  listing, locations as locationsApi, media as mediaApi, lifecycle,
  can, type Capability, type MemberRole, type Enums,
} from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getRole, getViewer } from '@/lib/session';

/**
 * Everything on the Business information screen, plus the listing-lifecycle
 * operations (closing, publishing, claiming, handing over). Split out from
 * actions.ts purely so neither file becomes unreadable.
 */

export interface ActionResult { ok: boolean; error?: string }

async function authorize(locationId: string, capability: Capability) {
  const viewer = await getViewer();
  if (!viewer) throw new Error('You need to be signed in.');
  const role = await getRole(locationId);
  if (!can(role, capability)) throw new Error('Your role does not allow that.');
  return { db: await getServerClient(), viewer, role: role as MemberRole };
}

async function run(label: string, fn: () => Promise<void>): Promise<ActionResult> {
  try {
    await fn();
    return { ok: true };
  } catch (error) {
    console.error(`[action] ${label} failed:`, error);
    return { ok: false, error: error instanceof Error ? error.message : 'Something went wrong.' };
  }
}

const touch = (locationId: string) => revalidatePath(`/dashboard/${locationId}`, 'layout');

async function record(
  db: Awaited<ReturnType<typeof getServerClient>>,
  locationId: string,
  actor: { id: string; displayName: string },
  action: 'create' | 'update' | 'delete' | 'publish' | 'unpublish' | 'role_change',
  entityType: string,
  summary: string,
) {
  await db.from('audit_log').insert({
    location_id: locationId, actor_id: actor.id, actor_label: actor.displayName,
    action, entity_type: entityType, summary,
  });
}

/* ------------------------------------------------------------- categories */
export async function addCategory(locationId: string, categoryId: string): Promise<ActionResult> {
  return run('addCategory', async () => {
    const { db, viewer } = await authorize(locationId, 'edit_business_info');
    await listing.addCategory(db, locationId, categoryId);
    await record(db, locationId, viewer, 'update', 'location', 'Added an additional category');
    touch(locationId);
  });
}

export async function removeCategory(locationId: string, categoryId: string): Promise<ActionResult> {
  return run('removeCategory', async () => {
    const { db } = await authorize(locationId, 'edit_business_info');
    await listing.removeCategory(db, locationId, categoryId);
    touch(locationId);
  });
}

/* ----------------------------------------------------------- special hours */
export async function saveSpecialHours(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveSpecialHours', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_hours');
    const date = String(form.get('date') ?? '');
    if (!date) throw new Error('Pick a date.');
    const closed = form.get('is_closed') === 'on';
    const open = String(form.get('open_time') ?? '');
    const close = String(form.get('close_time') ?? '');
    if (!closed && (!open || !close)) throw new Error('Set the opening and closing time, or mark the day closed.');

    await listing.upsertSpecialHours(db, {
      location_id: locationId,
      kind: 'regular',
      date,
      label: String(form.get('label') ?? '').trim() || null,
      is_closed: closed,
      open_time: closed ? null : open,
      close_time: closed ? null : close,
      closes_next_day: !closed && close <= open,
    });
    await record(db, locationId, viewer, 'update', 'special_hours', `Set special hours for ${date}`);
    touch(locationId);
  });
}

export async function deleteSpecialHours(locationId: string, id: string): Promise<ActionResult> {
  return run('deleteSpecialHours', async () => {
    const { db } = await authorize(locationId, 'manage_hours');
    await listing.deleteSpecialHours(db, id);
    touch(locationId);
  });
}

/* -------------------------------------------------------------- more hours */
export async function saveMoreHours(locationId: string, kind: string, payload: string): Promise<ActionResult> {
  return run('saveMoreHours', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_hours');
    const rows = JSON.parse(payload) as { day: string; open_time: string; close_time: string }[];
    await locationsApi.replaceBusinessHours(
      db,
      locationId,
      kind as Enums<'hours_kind'>,
      rows.map((r) => ({ ...r, closes_next_day: r.close_time <= r.open_time, is_24_hours: false })) as never,
    );
    await record(db, locationId, viewer, 'update', 'business_hours', `Updated ${kind.replace(/_/g, ' ')} hours`);
    touch(locationId);
  });
}

/* ------------------------------------------------------------ service areas */
export async function addServiceArea(locationId: string, placeName: string, placeType: string): Promise<ActionResult> {
  return run('addServiceArea', async () => {
    const { db } = await authorize(locationId, 'edit_business_info');
    if (!placeName.trim()) throw new Error('Name the area you cover.');
    await listing.addServiceArea(db, locationId, placeName.trim(), placeType);
    touch(locationId);
  });
}

export async function removeServiceArea(locationId: string, id: string): Promise<ActionResult> {
  return run('removeServiceArea', async () => {
    const { db } = await authorize(locationId, 'edit_business_info');
    await listing.removeServiceArea(db, id);
    touch(locationId);
  });
}

/* -------------------------------------------------------------------- links */
export async function saveLink(locationId: string, kind: string, url: string): Promise<ActionResult> {
  return run('saveLink', async () => {
    const { db } = await authorize(locationId, 'edit_business_info');
    await listing.saveLink(db, locationId, kind as Enums<'link_kind'>, url);
    touch(locationId);
  });
}

/* ------------------------------------------------------------------- labels */
export async function addLabel(locationId: string, label: string): Promise<ActionResult> {
  return run('addLabel', async () => {
    const { db } = await authorize(locationId, 'edit_business_info');
    await listing.addLabel(db, locationId, label);
    touch(locationId);
  });
}

export async function removeLabel(locationId: string, id: string): Promise<ActionResult> {
  return run('removeLabel', async () => {
    const { db } = await authorize(locationId, 'edit_business_info');
    await listing.removeLabel(db, id);
    touch(locationId);
  });
}

/* --------------------------------------------------- advanced listing fields */
export async function saveAdvanced(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveAdvanced', async () => {
    const { db, viewer } = await authorize(locationId, 'edit_business_info');
    const lat = form.get('latitude') ? Number(form.get('latitude')) : null;
    const lng = form.get('longitude') ? Number(form.get('longitude')) : null;
    if ((lat !== null && Math.abs(lat) > 90) || (lng !== null && Math.abs(lng) > 180)) {
      throw new Error('That map position is not a real coordinate.');
    }
    await locationsApi.updateLocation(db, locationId, {
      store_code: String(form.get('store_code') ?? '').trim() || null,
      business_model: String(form.get('business_model') ?? 'storefront') as Enums<'business_model'>,
      address_hidden: form.get('address_hidden') === 'on',
      latitude: lat,
      longitude: lng,
      additional_phones: String(form.get('additional_phones') ?? '')
        .split(',').map((p) => p.trim()).filter(Boolean),
    });
    await record(db, locationId, viewer, 'update', 'location', 'Updated advanced listing settings');
    touch(locationId);
  });
}

/* ---------------------------------------------------------------- closures */
export async function setClosureState(locationId: string, state: string, until?: string): Promise<ActionResult> {
  return run('setClosureState', async () => {
    const { db, viewer } = await authorize(locationId, 'edit_business_info');
    const patch =
      state === 'permanently_closed'
        ? { is_permanently_closed: true, status: 'closed_permanently' as const, temporarily_closed_until: null }
        : state === 'temporarily_closed'
          ? { is_permanently_closed: false, status: 'closed_temporarily' as const, temporarily_closed_until: until || null }
          : state === 'opening_soon'
            ? { is_permanently_closed: false, status: 'draft' as const, opening_soon_date: until || null }
            : { is_permanently_closed: false, status: 'published' as const, temporarily_closed_until: null, opening_soon_date: null };

    await locationsApi.updateLocation(db, locationId, patch);
    await record(db, locationId, viewer, 'update', 'location', `Marked the listing ${state.replace(/_/g, ' ')}`);
    touch(locationId);
  });
}

/* ------------------------------------------------------------------- photos */
export async function setLogoPhoto(locationId: string, mediaId: string): Promise<ActionResult> {
  return run('setLogoPhoto', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_photos');
    await mediaApi.setLogo(db, locationId, mediaId);
    await record(db, locationId, viewer, 'update', 'media', 'Changed the logo');
    touch(locationId);
  });
}

export async function moderatePhoto(locationId: string, mediaId: string, approve: boolean): Promise<ActionResult> {
  return run('moderatePhoto', async () => {
    const { db } = await authorize(locationId, 'manage_photos');
    await mediaApi.moderateMedia(db, mediaId, approve);
    touch(locationId);
  });
}

/* ---------------------------------------------------------------- publishing */
export async function publishListing(locationId: string): Promise<ActionResult> {
  return run('publishListing', async () => {
    const { db, viewer } = await authorize(locationId, 'edit_business_info');
    await lifecycle.publishListing(db, locationId);
    await record(db, locationId, viewer, 'publish', 'location', 'Published the listing');
    touch(locationId);
  });
}

/* --------------------------------------------------------------- ownership */
export async function offerTransfer(locationId: string, accountId: string, email: string): Promise<ActionResult> {
  return run('offerTransfer', async () => {
    const { db, viewer, role } = await authorize(locationId, 'transfer_ownership');
    if (role !== 'primary_owner') throw new Error('Only the primary owner can hand the business over.');
    await lifecycle.offerOwnershipTransfer(db, { accountId, fromUserId: viewer.id, toEmail: email });
    await record(db, locationId, viewer, 'role_change', 'account', `Offered primary ownership to ${email}`);
    touch(locationId);
  });
}

export async function acceptTransfer(locationId: string, transferId: string): Promise<ActionResult> {
  return run('acceptTransfer', async () => {
    const db = await getServerClient();
    await lifecycle.acceptOwnershipTransfer(db, transferId);
    touch(locationId);
  });
}

/* ------------------------------------------------------------------- claims */
export async function resolveClaim(locationId: string, claimId: string, approve: boolean): Promise<ActionResult> {
  return run('resolveClaim', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_members');
    await lifecycle.resolveClaim(db, claimId, approve, viewer.id);
    await record(db, locationId, viewer, 'update', 'claim_request', approve ? 'Approved a claim' : 'Rejected a claim');
    touch(locationId);
  });
}

/* ------------------------------------------------------------------ removal */
export async function deleteListing(locationId: string): Promise<ActionResult> {
  return run('deleteListing', async () => {
    const { db, viewer } = await authorize(locationId, 'delete_location');
    await locationsApi.updateLocation(db, locationId, {
      deleted_at: new Date().toISOString(),
      status: 'closed_permanently',
    });
    await record(db, locationId, viewer, 'delete', 'location', 'Removed the listing');
    revalidatePath('/dashboard', 'layout');
  });
}
