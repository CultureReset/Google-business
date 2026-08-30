import type { Client } from '../supabase.js';
import type { Tables } from '../db/database.types.js';

export type Location = Tables<'locations'>;

/** Everything the public profile page needs, in one round trip. */
export const PROFILE_SELECT = `
  *,
  location_categories ( is_primary, categories ( id, slug, display_name, supports_menu, supports_bookings ) ),
  location_attributes ( bool_value, text_value, enum_values, attributes ( key, group_name, display_name, is_highlight, value_type ) ),
  business_hours ( * ),
  special_hours ( * ),
  location_links ( * ),
  service_areas ( * ),
  location_notices ( * )
`;

export async function getLocationBySlug(db: Client, slug: string) {
  const { data, error } = await db
    .from('locations')
    .select(PROFILE_SELECT)
    .eq('slug', slug)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getLocationById(db: Client, id: string) {
  const { data, error } = await db
    .from('locations')
    .select(PROFILE_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

const MANAGED_SELECT =
  'id, name, slug, locality, administrative_area, status, verification_status, rating_average, rating_count, account_id, group_id';

/**
 * Every listing the user can ADMINISTER, for the location switcher.
 *
 * This cannot lean on RLS alone: the read policy deliberately lets anyone see a
 * published listing, so an unfiltered select would hand the merchant every
 * business on the platform. Membership has to be the filter.
 */
export async function listManagedLocations(db: Client, userId?: string) {
  let uid = userId;
  if (!uid) {
    const { data } = await db.auth.getUser();
    uid = data.user?.id;
  }
  if (!uid) return [];

  const [accountRows, locationRows] = await Promise.all([
    db.from('account_members').select('account_id').eq('user_id', uid),
    db.from('location_members').select('location_id').eq('user_id', uid),
  ]);
  if (accountRows.error) throw accountRows.error;
  if (locationRows.error) throw locationRows.error;

  const accountIds = (accountRows.data ?? []).map((r) => r.account_id);
  const locationIds = (locationRows.data ?? []).map((r) => r.location_id);
  if (accountIds.length === 0 && locationIds.length === 0) return [];

  // Account-level grants cover every listing in the account; location-level
  // grants add individual ones. Fetch both and merge.
  const results = await Promise.all([
    accountIds.length
      ? db.from('locations').select(MANAGED_SELECT).in('account_id', accountIds).is('deleted_at', null)
      : Promise.resolve({ data: [], error: null }),
    locationIds.length
      ? db.from('locations').select(MANAGED_SELECT).in('id', locationIds).is('deleted_at', null)
      : Promise.resolve({ data: [], error: null }),
  ]);
  for (const r of results) if (r.error) throw r.error;

  const byId = new Map<string, NonNullable<(typeof results)[0]['data']>[number]>();
  for (const r of results) for (const row of r.data ?? []) byId.set(row.id, row);
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function updateLocation(db: Client, id: string, patch: Partial<Location>) {
  const { data, error } = await db.from('locations').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function getEffectiveRole(db: Client, locationId: string) {
  const { data, error } = await db.rpc('location_role', { p_location_id: locationId });
  if (error) throw error;
  return data;
}

/** Replaces the whole weekly schedule atomically-ish: delete then insert. */
export async function replaceBusinessHours(
  db: Client,
  locationId: string,
  kind: Tables<'business_hours'>['kind'],
  rows: Omit<Tables<'business_hours'>, 'id' | 'created_at' | 'updated_at' | 'location_id' | 'kind'>[],
) {
  const del = await db.from('business_hours').delete().eq('location_id', locationId).eq('kind', kind);
  if (del.error) throw del.error;
  if (rows.length === 0) return [];
  const { data, error } = await db
    .from('business_hours')
    .insert(rows.map((r) => ({ ...r, location_id: locationId, kind })))
    .select();
  if (error) throw error;
  return data ?? [];
}

export async function setPrimaryCategory(db: Client, locationId: string, categoryId: string) {
  const clear = await db
    .from('location_categories')
    .update({ is_primary: false })
    .eq('location_id', locationId)
    .eq('is_primary', true);
  if (clear.error) throw clear.error;
  const { error } = await db
    .from('location_categories')
    .upsert({ location_id: locationId, category_id: categoryId, is_primary: true }, { onConflict: 'location_id,category_id' });
  if (error) throw error;
}

export async function setAttribute(
  db: Client,
  locationId: string,
  attributeId: string,
  value: { bool_value?: boolean | null; text_value?: string | null; enum_values?: string[] },
) {
  const { error } = await db
    .from('location_attributes')
    .upsert({ location_id: locationId, attribute_id: attributeId, ...value }, { onConflict: 'location_id,attribute_id' });
  if (error) throw error;
}

export async function listCategories(db: Client) {
  const { data, error } = await db
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}

export async function listAttributes(db: Client) {
  const { data, error } = await db
    .from('attributes')
    .select('*')
    .eq('is_active', true)
    .order('group_name')
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}

/** Every verification attempt on a listing, newest first. */
export async function listVerifications(db: Client, locationId: string) {
  const { data, error } = await db
    .from('verifications')
    .select('*')
    .eq('location_id', locationId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}
