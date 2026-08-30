import type { Client } from '../supabase.js';
import type { Tables } from '../db/database.types.js';

export type Notification = Tables<'notifications'>;

export async function listNotifications(db: Client, userId: string, limit = 30) {
  const { data, error } = await db
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function countUnread(db: Client, userId: string) {
  const { count, error } = await db
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null);
  if (error) throw error;
  return count ?? 0;
}

export async function markAllRead(db: Client, userId: string) {
  const { error } = await db
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);
  if (error) throw error;
}

export async function registerDevice(
  db: Client,
  input: { userId: string; pushToken: string; platform: string; deviceName?: string; appVersion?: string },
) {
  const { error } = await db.from('devices').upsert(
    {
      user_id: input.userId,
      push_token: input.pushToken,
      platform: input.platform,
      device_name: input.deviceName ?? null,
      app_version: input.appVersion ?? null,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'push_token' },
  );
  if (error) throw error;
}

export async function listSuggestedEdits(db: Client, locationId: string) {
  const { data, error } = await db
    .from('suggested_edits')
    .select('*')
    .eq('location_id', locationId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/**
 * Answers a customer's suggestion. Accepting one is expected to change the
 * listing, not merely file the request, so the write happens in the database:
 * it needs a dynamic column write, and that belongs behind one whitelist rather
 * than spread across callers. Returns whether the listing actually changed —
 * a free-text suggestion ("opens at 6 on Sundays") is recorded for the owner to
 * action by hand, never applied blind.
 */
export async function resolveSuggestedEdit(db: Client, id: string, accepted: boolean) {
  const { data, error } = await db.rpc('resolve_suggested_edit', { p_id: id, p_accept: accepted });
  if (error) throw error;
  return data === true;
}

export async function listActivity(db: Client, locationId: string, limit = 50) {
  const { data, error } = await db
    .from('audit_log')
    .select('*')
    .eq('location_id', locationId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}
