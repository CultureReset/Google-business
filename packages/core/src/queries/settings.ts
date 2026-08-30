import type { Client } from '../supabase.js';
import type { Enums, TablesInsert, TablesUpdate } from '../db/database.types.js';

/**
 * The structure editors: the screens that manage the containers other things
 * live in, plus the per-listing settings that exist as columns but need a
 * screen of their own.
 */

// ------------------------------------------------------------- messaging setup
export async function getMessageSettings(db: Client, locationId: string) {
  const { data, error } = await db.from('message_settings').select('*').eq('location_id', locationId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveMessageSettings(db: Client, locationId: string, patch: TablesUpdate<'message_settings'>) {
  const { error } = await db
    .from('message_settings')
    .upsert({ location_id: locationId, ...patch }, { onConflict: 'location_id' });
  if (error) throw error;
}

export async function saveQuickReply(db: Client, locationId: string, shortcut: string, body: string, id?: string) {
  const clean = shortcut.trim().replace(/^\//, '').toLowerCase();
  if (!clean) throw new Error('Give the saved reply a shortcut.');
  if (!body.trim()) throw new Error('Write the reply text.');
  const { error } = await db
    .from('quick_replies')
    .upsert({ ...(id ? { id } : {}), location_id: locationId, shortcut: clean, body: body.trim() }, { onConflict: 'location_id,shortcut' });
  if (error) throw error;
}

export async function deleteQuickReply(db: Client, id: string) {
  const { error } = await db.from('quick_replies').delete().eq('id', id);
  if (error) throw error;
}

// ------------------------------------------------------ notification preferences
export const NOTIFICATION_KIND_LABEL: Record<Enums<'notification_kind'>, string> = {
  new_review: 'New reviews',
  review_reply: 'Replies to reviews',
  new_question: 'New questions',
  new_answer: 'New answers',
  new_message: 'New messages',
  booking_requested: 'Booking requests',
  booking_changed: 'Booking changes',
  post_expiring: 'Posts about to expire',
  post_rejected: 'Posts that were rejected',
  verification_update: 'Verification updates',
  suggested_edit: 'Suggested edits from customers',
  member_invited: 'People invited',
  member_joined: 'People who joined',
  performance_summary: 'Monthly performance summary',
  photo_added: 'Photos added by customers',
  listing_suspended: 'Listing suspended',
  system: 'Service announcements',
};

/** The kinds worth offering a choice about, in the order they matter. */
export const NOTIFIABLE_KINDS: Enums<'notification_kind'>[] = [
  'new_review', 'new_message', 'new_question', 'booking_requested', 'booking_changed',
  'suggested_edit', 'post_expiring', 'verification_update', 'photo_added',
  'performance_summary', 'member_joined', 'listing_suspended',
];

export const CHANNELS: Enums<'notification_channel'>[] = ['in_app', 'email', 'push'];

export const CHANNEL_LABEL: Record<Enums<'notification_channel'>, string> = {
  in_app: 'In app',
  email: 'Email',
  push: 'Push',
  sms: 'Text',
};

export async function listNotificationPreferences(db: Client, userId: string, locationId?: string) {
  let q = db.from('notification_preferences').select('*').eq('user_id', userId);
  q = locationId ? q.eq('location_id', locationId) : q.is('location_id', null);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function setNotificationPreference(
  db: Client,
  input: { userId: string; locationId?: string | null; kind: Enums<'notification_kind'>; channel: Enums<'notification_channel'>; enabled: boolean },
) {
  const { data: existing } = await db
    .from('notification_preferences')
    .select('id')
    .eq('user_id', input.userId)
    .eq('kind', input.kind)
    .eq('channel', input.channel)
    .eq('location_id', input.locationId ?? '')
    .maybeSingle();

  if (existing) {
    const { error } = await db.from('notification_preferences').update({ is_enabled: input.enabled }).eq('id', existing.id);
    if (error) throw error;
    return;
  }
  const { error } = await db.from('notification_preferences').insert({
    user_id: input.userId,
    location_id: input.locationId ?? null,
    kind: input.kind,
    channel: input.channel,
    is_enabled: input.enabled,
  });
  if (error) throw error;
}

// --------------------------------------------------------- product collections
export async function saveCollection(db: Client, locationId: string, name: string, description?: string, id?: string) {
  if (!name.trim()) throw new Error('Give the collection a name.');
  const { error } = await db.from('product_collections').upsert({
    ...(id ? { id } : {}),
    location_id: locationId,
    name: name.trim(),
    description: description?.trim() || null,
  });
  if (error) throw error;
}

export async function deleteCollection(db: Client, id: string) {
  const { error } = await db.from('product_collections').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------- service categories
export async function saveServiceCategory(db: Client, locationId: string, name: string, id?: string) {
  if (!name.trim()) throw new Error('Give the group a name.');
  const { error } = await db.from('service_categories').upsert({
    ...(id ? { id } : {}), location_id: locationId, name: name.trim(),
  });
  if (error) throw error;
}

export async function deleteServiceCategory(db: Client, id: string) {
  const { error } = await db.from('service_categories').delete().eq('id', id);
  if (error) throw error;
}

// -------------------------------------------------------------- menu structure
export async function createMenu(db: Client, locationId: string, name = 'Menu') {
  const { data, error } = await db.from('menus').insert({ location_id: locationId, name }).select().single();
  if (error) throw error;
  return data;
}

export async function saveMenuSection(db: Client, menuId: string, name: string, description?: string, id?: string) {
  if (!name.trim()) throw new Error('Give the section a name.');
  const { error } = await db.from('menu_sections').upsert({
    ...(id ? { id } : {}), menu_id: menuId, name: name.trim(), description: description?.trim() || null,
  });
  if (error) throw error;
}

export async function deleteMenuSection(db: Client, id: string) {
  const { error } = await db.from('menu_sections').delete().eq('id', id);
  if (error) throw error;
}

// ------------------------------------------------------------ booking capacity
export async function saveResource(db: Client, locationId: string, name: string, roleTitle?: string, id?: string) {
  if (!name.trim()) throw new Error('Give the person or resource a name.');
  const { error } = await db.from('booking_resources').upsert({
    ...(id ? { id } : {}), location_id: locationId, name: name.trim(), role_title: roleTitle?.trim() || null,
  });
  if (error) throw error;
}

export async function deleteResource(db: Client, id: string) {
  const { error } = await db.from('booking_resources').update({ is_active: false }).eq('id', id);
  if (error) throw error;
}

export async function listAvailability(db: Client, locationId: string) {
  const { data, error } = await db
    .from('availability_rules')
    .select('*')
    .eq('location_id', locationId)
    .order('day');
  if (error) throw error;
  return data ?? [];
}

export async function replaceAvailability(db: Client, locationId: string, resourceId: string | null, rows: TablesInsert<'availability_rules'>[]) {
  let del = db.from('availability_rules').delete().eq('location_id', locationId);
  del = resourceId ? del.eq('resource_id', resourceId) : del.is('resource_id', null);
  const { error: deleteError } = await del;
  if (deleteError) throw deleteError;
  if (rows.length === 0) return;
  const { error } = await db.from('availability_rules').insert(rows);
  if (error) throw error;
}

// ------------------------------------------------------------- location groups
export async function listGroups(db: Client, accountId: string) {
  const { data, error } = await db.from('location_groups').select('*').eq('account_id', accountId).order('name');
  if (error) throw error;
  return data ?? [];
}

export async function saveGroup(db: Client, accountId: string, name: string, description?: string, id?: string) {
  if (!name.trim()) throw new Error('Give the group a name.');
  const { error } = await db.from('location_groups').upsert({
    ...(id ? { id } : {}), account_id: accountId, name: name.trim(), description: description?.trim() || null,
  });
  if (error) throw error;
}

export async function deleteGroup(db: Client, id: string) {
  const { error } = await db.from('location_groups').delete().eq('id', id);
  if (error) throw error;
}

export async function assignToGroup(db: Client, locationId: string, groupId: string | null) {
  const { error } = await db.from('locations').update({ group_id: groupId }).eq('id', locationId);
  if (error) throw error;
}
