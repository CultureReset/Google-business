'use server';
import { revalidatePath } from 'next/cache';
import { settings, can, type Capability, type Enums } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getRole, getViewer } from '@/lib/session';

/** The structure editors: collections, groups, staff, saved replies, preferences. */

export interface ActionResult { ok: boolean; error?: string }

async function authorize(locationId: string, capability: Capability) {
  const viewer = await getViewer();
  if (!viewer) throw new Error('You need to be signed in.');
  const role = await getRole(locationId);
  if (!can(role, capability)) throw new Error('Your role does not allow that.');
  return { db: await getServerClient(), viewer };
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

/* ---------------------------------------------------------------- messaging */
export async function saveMessageSettings(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveMessageSettings', async () => {
    const { db } = await authorize(locationId, 'manage_messages');
    await settings.saveMessageSettings(db, locationId, {
      is_enabled: form.get('is_enabled') === 'on',
      welcome_message: String(form.get('welcome_message') ?? '').trim() || null,
      away_enabled: form.get('away_enabled') === 'on',
      away_message: String(form.get('away_message') ?? '').trim() || null,
      away_outside_hours: form.get('away_outside_hours') === 'on',
      notify_emails: String(form.get('notify_emails') ?? '')
        .split(',').map((e) => e.trim()).filter(Boolean),
    });
    touch(locationId);
  });
}

export async function saveQuickReply(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveQuickReply', async () => {
    const { db } = await authorize(locationId, 'manage_messages');
    await settings.saveQuickReply(
      db, locationId,
      String(form.get('shortcut') ?? ''),
      String(form.get('body') ?? ''),
      (form.get('id') as string) || undefined,
    );
    touch(locationId);
  });
}

export async function deleteQuickReply(locationId: string, id: string): Promise<ActionResult> {
  return run('deleteQuickReply', async () => {
    const { db } = await authorize(locationId, 'manage_messages');
    await settings.deleteQuickReply(db, id);
    touch(locationId);
  });
}

/* ------------------------------------------------------------ notifications */
export async function setNotificationPreference(
  locationId: string, kind: string, channel: string, enabled: boolean,
): Promise<ActionResult> {
  return run('setNotificationPreference', async () => {
    const { db, viewer } = await authorize(locationId, 'view_dashboard');
    await settings.setNotificationPreference(db, {
      userId: viewer.id,
      locationId: null,
      kind: kind as Enums<'notification_kind'>,
      channel: channel as Enums<'notification_channel'>,
      enabled,
    });
    touch(locationId);
  });
}

/* ------------------------------------------------------------- collections */
export async function saveCollection(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveCollection', async () => {
    const { db } = await authorize(locationId, 'manage_products');
    await settings.saveCollection(
      db, locationId,
      String(form.get('name') ?? ''),
      String(form.get('description') ?? ''),
      (form.get('id') as string) || undefined,
    );
    touch(locationId);
  });
}

export async function deleteCollection(locationId: string, id: string): Promise<ActionResult> {
  return run('deleteCollection', async () => {
    const { db } = await authorize(locationId, 'manage_products');
    await settings.deleteCollection(db, id);
    touch(locationId);
  });
}

/* -------------------------------------------------------- service structure */
export async function saveServiceCategory(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveServiceCategory', async () => {
    const { db } = await authorize(locationId, 'manage_services');
    await settings.saveServiceCategory(db, locationId, String(form.get('name') ?? ''), (form.get('id') as string) || undefined);
    touch(locationId);
  });
}

export async function deleteServiceCategory(locationId: string, id: string): Promise<ActionResult> {
  return run('deleteServiceCategory', async () => {
    const { db } = await authorize(locationId, 'manage_services');
    await settings.deleteServiceCategory(db, id);
    touch(locationId);
  });
}

/** Adds one of the services the category suggests, in a single click. */
export async function addSuggestedService(locationId: string, name: string): Promise<ActionResult> {
  return run('addSuggestedService', async () => {
    const { db } = await authorize(locationId, 'manage_services');
    const { error } = await db.from('services').insert({
      location_id: locationId, name, kind: 'structured', price_type: 'no_price',
    });
    if (error) throw error;
    touch(locationId);
  });
}

/* ------------------------------------------------------------------- menus */
export async function createMenu(locationId: string, name: string): Promise<ActionResult> {
  return run('createMenu', async () => {
    const { db } = await authorize(locationId, 'manage_menu');
    await settings.createMenu(db, locationId, name.trim() || 'Menu');
    touch(locationId);
  });
}

export async function saveMenuSection(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveMenuSection', async () => {
    const { db } = await authorize(locationId, 'manage_menu');
    await settings.saveMenuSection(
      db,
      String(form.get('menu_id') ?? ''),
      String(form.get('name') ?? ''),
      String(form.get('description') ?? ''),
      (form.get('id') as string) || undefined,
    );
    touch(locationId);
  });
}

export async function deleteMenuSection(locationId: string, id: string): Promise<ActionResult> {
  return run('deleteMenuSection', async () => {
    const { db } = await authorize(locationId, 'manage_menu');
    await settings.deleteMenuSection(db, id);
    touch(locationId);
  });
}

/* ---------------------------------------------------------------- bookings */
export async function saveResource(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveResource', async () => {
    const { db } = await authorize(locationId, 'manage_bookings');
    await settings.saveResource(
      db, locationId,
      String(form.get('name') ?? ''),
      String(form.get('role_title') ?? ''),
      (form.get('id') as string) || undefined,
    );
    touch(locationId);
  });
}

export async function deleteResource(locationId: string, id: string): Promise<ActionResult> {
  return run('deleteResource', async () => {
    const { db } = await authorize(locationId, 'manage_bookings');
    await settings.deleteResource(db, id);
    touch(locationId);
  });
}

export async function saveAvailability(locationId: string, resourceId: string | null, payload: string): Promise<ActionResult> {
  return run('saveAvailability', async () => {
    const { db } = await authorize(locationId, 'manage_bookings');
    const rows = (JSON.parse(payload) as { day: string; start_time: string; end_time: string; slot_minutes: number }[])
      .map((r) => ({
        location_id: locationId,
        resource_id: resourceId,
        day: r.day as Enums<'day_of_week'>,
        start_time: r.start_time,
        end_time: r.end_time,
        slot_minutes: r.slot_minutes,
      }));
    await settings.replaceAvailability(db, locationId, resourceId, rows);
    touch(locationId);
  });
}

/* ------------------------------------------------------------------ groups */
export async function saveGroup(locationId: string, accountId: string, form: FormData): Promise<ActionResult> {
  return run('saveGroup', async () => {
    const { db } = await authorize(locationId, 'edit_business_info');
    await settings.saveGroup(
      db, accountId,
      String(form.get('name') ?? ''),
      String(form.get('description') ?? ''),
      (form.get('id') as string) || undefined,
    );
    touch(locationId);
  });
}

export async function deleteGroup(locationId: string, id: string): Promise<ActionResult> {
  return run('deleteGroup', async () => {
    const { db } = await authorize(locationId, 'edit_business_info');
    await settings.deleteGroup(db, id);
    touch(locationId);
  });
}

export async function assignToGroup(locationId: string, targetId: string, groupId: string | null): Promise<ActionResult> {
  return run('assignToGroup', async () => {
    const { db } = await authorize(targetId, 'edit_business_info');
    await settings.assignToGroup(db, targetId, groupId);
    touch(locationId);
  });
}
