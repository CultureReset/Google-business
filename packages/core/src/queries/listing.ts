import type { Client } from '../supabase.js';
import type { Enums, Tables, TablesInsert } from '../db/database.types.js';

/**
 * Everything on the Business information screen beyond the basics: the parts of
 * a listing Google lets you edit but which are not a single column on
 * `locations`.
 */

// ------------------------------------------------------------------ categories
export async function listLocationCategories(db: Client, locationId: string) {
  const { data, error } = await db
    .from('location_categories')
    .select('*, categories ( id, slug, display_name, parent_id )')
    .eq('location_id', locationId)
    .order('is_primary', { ascending: false })
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}

/** Google allows one primary plus up to nine additional categories. */
export const MAX_ADDITIONAL_CATEGORIES = 9;

export async function addCategory(db: Client, locationId: string, categoryId: string) {
  const existing = await listLocationCategories(db, locationId);
  if (existing.filter((c) => !c.is_primary).length >= MAX_ADDITIONAL_CATEGORIES) {
    throw new Error(`You can have at most ${MAX_ADDITIONAL_CATEGORIES} additional categories.`);
  }
  const { error } = await db
    .from('location_categories')
    .upsert({ location_id: locationId, category_id: categoryId, is_primary: false }, { onConflict: 'location_id,category_id' });
  if (error) throw error;
}

export async function removeCategory(db: Client, locationId: string, categoryId: string) {
  const { error } = await db
    .from('location_categories')
    .delete()
    .eq('location_id', locationId)
    .eq('category_id', categoryId)
    .eq('is_primary', false);
  if (error) throw error;
}

// ---------------------------------------------------------------- special hours
export async function listSpecialHours(db: Client, locationId: string) {
  const { data, error } = await db
    .from('special_hours')
    .select('*')
    .eq('location_id', locationId)
    .gte('date', new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10))
    .order('date');
  if (error) throw error;
  return data ?? [];
}

export async function upsertSpecialHours(db: Client, row: TablesInsert<'special_hours'>) {
  const { error } = await db.from('special_hours').upsert(row, { onConflict: 'location_id,kind,date' });
  if (error) throw error;
}

export async function deleteSpecialHours(db: Client, id: string) {
  const { error } = await db.from('special_hours').delete().eq('id', id);
  if (error) throw error;
}

/**
 * The holidays worth prompting about. Google nags merchants before each one,
 * because a wrong "open" on a public holiday is the complaint customers
 * remember.
 */
export function upcomingHolidays(from: Date = new Date(), count = 6): { date: string; label: string }[] {
  const year = from.getFullYear();
  const fixed = (y: number) => [
    { date: `${y}-01-01`, label: "New Year's Day" },
    { date: `${y}-07-04`, label: 'Independence Day' },
    { date: `${y}-11-11`, label: 'Veterans Day' },
    { date: `${y}-12-24`, label: 'Christmas Eve' },
    { date: `${y}-12-25`, label: 'Christmas Day' },
    { date: `${y}-12-31`, label: "New Year's Eve" },
    { date: nthWeekday(y, 4, 1, 3), label: 'Memorial Day' },      // last Monday of May, approximated
    { date: nthWeekday(y, 8, 1, 1), label: 'Labor Day' },          // first Monday of September
    { date: nthWeekday(y, 10, 4, 4), label: 'Thanksgiving' },      // fourth Thursday of November
  ];
  const today = from.toISOString().slice(0, 10);
  return [...fixed(year), ...fixed(year + 1)]
    .filter((h) => h.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, count);
}

/** month is 0-based; weekday 0=Sunday; nth is 1-based. */
function nthWeekday(year: number, month: number, weekday: number, nth: number): string {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  const day = 1 + offset + (nth - 1) * 7;
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------- service areas
export async function listServiceAreas(db: Client, locationId: string) {
  const { data, error } = await db
    .from('service_areas')
    .select('*')
    .eq('location_id', locationId)
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}

/** Google caps a service area at 20 places. */
export const MAX_SERVICE_AREAS = 20;

export async function addServiceArea(db: Client, locationId: string, placeName: string, placeType = 'locality') {
  const existing = await listServiceAreas(db, locationId);
  if (existing.length >= MAX_SERVICE_AREAS) {
    throw new Error(`You can list at most ${MAX_SERVICE_AREAS} service areas.`);
  }
  const { error } = await db.from('service_areas').insert({
    location_id: locationId,
    place_name: placeName,
    place_type: placeType,
    sort_order: existing.length,
  });
  if (error) throw error;
}

export async function removeServiceArea(db: Client, id: string) {
  const { error } = await db.from('service_areas').delete().eq('id', id);
  if (error) throw error;
}

// ----------------------------------------------------------------------- links
export const LINK_KIND_LABEL: Record<Enums<'link_kind'>, string> = {
  website: 'Website',
  appointment: 'Appointments',
  menu: 'Menu',
  order_ahead: 'Order ahead',
  reservations: 'Reservations',
  gift_card: 'Gift cards',
  facebook: 'Facebook',
  instagram: 'Instagram',
  x: 'X',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  pinterest: 'Pinterest',
  other: 'Other',
};

export const SOCIAL_KINDS: Enums<'link_kind'>[] = [
  'facebook', 'instagram', 'x', 'tiktok', 'youtube', 'linkedin', 'pinterest',
];

export async function listLinks(db: Client, locationId: string) {
  const { data, error } = await db
    .from('location_links')
    .select('*')
    .eq('location_id', locationId)
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}

export async function saveLink(db: Client, locationId: string, kind: Enums<'link_kind'>, url: string, label?: string) {
  const trimmed = url.trim();
  if (trimmed && !/^https?:\/\//i.test(trimmed)) {
    throw new Error('A link needs to start with http:// or https://');
  }
  const existing = await listLinks(db, locationId);
  const current = existing.find((l) => l.kind === kind);

  if (!trimmed) {
    if (current) await db.from('location_links').delete().eq('id', current.id);
    return;
  }
  if (current) {
    const { error } = await db.from('location_links').update({ url: trimmed, label: label ?? null }).eq('id', current.id);
    if (error) throw error;
    return;
  }
  const { error } = await db.from('location_links').insert({
    location_id: locationId, kind, url: trimmed, label: label ?? null, sort_order: existing.length,
  });
  if (error) throw error;
}

export async function deleteLink(db: Client, id: string) {
  const { error } = await db.from('location_links').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------- labels
export const MAX_LABELS = 10;

export async function listLabels(db: Client, locationId: string) {
  const { data, error } = await db.from('location_labels').select('*').eq('location_id', locationId).order('label');
  if (error) throw error;
  return data ?? [];
}

export async function addLabel(db: Client, locationId: string, label: string) {
  const trimmed = label.trim();
  if (!trimmed) throw new Error('Give the label a name.');
  if (trimmed.length > 50) throw new Error('Labels are at most 50 characters.');
  const existing = await listLabels(db, locationId);
  if (existing.length >= MAX_LABELS) throw new Error(`You can have at most ${MAX_LABELS} labels.`);
  const { error } = await db.from('location_labels').insert({ location_id: locationId, label: trimmed });
  if (error) throw error;
}

export async function removeLabel(db: Client, id: string) {
  const { error } = await db.from('location_labels').delete().eq('id', id);
  if (error) throw error;
}

// -------------------------------------------------------------------- closures
export type ClosureState = 'open' | 'temporarily_closed' | 'permanently_closed' | 'opening_soon';

export function closureState(l: Pick<Tables<'locations'>, 'is_permanently_closed' | 'temporarily_closed_until' | 'opening_soon_date' | 'status'>): ClosureState {
  if (l.is_permanently_closed || l.status === 'closed_permanently') return 'permanently_closed';
  if (l.temporarily_closed_until || l.status === 'closed_temporarily') return 'temporarily_closed';
  if (l.opening_soon_date && l.opening_soon_date > new Date().toISOString().slice(0, 10)) return 'opening_soon';
  return 'open';
}

export const CLOSURE_LABEL: Record<ClosureState, string> = {
  open: 'Open',
  temporarily_closed: 'Temporarily closed',
  permanently_closed: 'Permanently closed',
  opening_soon: 'Opening soon',
};

// ------------------------------------------------------- structured services
export async function listSuggestedServices(db: Client, categoryIds: string[]) {
  if (categoryIds.length === 0) return [];
  const { data, error } = await db
    .from('category_services')
    .select('*')
    .in('category_id', categoryIds)
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}
