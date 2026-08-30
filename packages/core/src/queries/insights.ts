import type { Client } from '../supabase.js';
import type { Database, Enums } from '../db/database.types.js';

export type MetricKey = Enums<'metric_key'>;

export const METRIC_LABEL: Record<MetricKey, string> = {
  impressions_maps_desktop: 'Maps views (desktop)',
  impressions_maps_mobile: 'Maps views (mobile)',
  impressions_search_desktop: 'Search views (desktop)',
  impressions_search_mobile: 'Search views (mobile)',
  profile_views: 'Profile views',
  search_direct: 'Direct searches',
  search_discovery: 'Discovery searches',
  search_branded: 'Branded searches',
  website_clicks: 'Website clicks',
  direction_requests: 'Directions',
  call_clicks: 'Calls',
  message_conversations: 'Messages',
  bookings: 'Bookings',
  menu_views: 'Menu views',
  photo_views: 'Photo views',
  post_views: 'Post views',
  post_clicks: 'Post clicks',
  order_clicks: 'Order clicks',
};

/** Views = every way someone laid eyes on the listing. */
export const IMPRESSION_METRICS: MetricKey[] = [
  'impressions_search_mobile', 'impressions_search_desktop',
  'impressions_maps_mobile', 'impressions_maps_desktop',
];

/** Actions = the things that make a merchant money. */
export const ACTION_METRICS: MetricKey[] = [
  'website_clicks', 'direction_requests', 'call_clicks', 'message_conversations', 'bookings',
];

export const SEARCH_BREAKDOWN_METRICS: MetricKey[] = ['search_direct', 'search_discovery', 'search_branded'];

export type MetricPoint = Database['public']['Functions']['location_metrics']['Returns'][number];

export async function getMetrics(db: Client, locationId: string, from: string, to: string): Promise<MetricPoint[]> {
  const { data, error } = await db.rpc('location_metrics', {
    p_location_id: locationId, p_from: from, p_to: to,
  });
  if (error) throw error;
  return data ?? [];
}

/** Sum one metric (or a set) across the range. */
export function total(points: MetricPoint[], metrics: MetricKey | MetricKey[]): number {
  const keys = Array.isArray(metrics) ? metrics : [metrics];
  return points.filter((p) => keys.includes(p.metric)).reduce((sum, p) => sum + p.value, 0);
}

/** Collapse to one series per day, summing the given metrics. */
export function daily(points: MetricPoint[], metrics: MetricKey | MetricKey[]): { date: string; value: number }[] {
  const keys = Array.isArray(metrics) ? metrics : [metrics];
  const byDate = new Map<string, number>();
  for (const p of points) {
    if (!keys.includes(p.metric)) continue;
    byDate.set(p.date, (byDate.get(p.date) ?? 0) + p.value);
  }
  return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, value }));
}

export async function getSearchTerms(db: Client, locationId: string, month?: string) {
  const m = month ?? new Date().toISOString().slice(0, 8) + '01';
  const { data, error } = await db
    .from('search_terms')
    .select('*')
    .eq('location_id', locationId)
    .eq('month', m)
    .order('impressions', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function getDirectionOrigins(db: Client, locationId: string, days = 30) {
  const since = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  const { data, error } = await db
    .from('direction_requests')
    .select('city, postal_code, region, count')
    .eq('location_id', locationId)
    .gte('date', since);
  if (error) throw error;
  const byPlace = new Map<string, number>();
  for (const row of data ?? []) {
    const key = [row.city, row.postal_code].filter(Boolean).join(' ');
    byPlace.set(key, (byPlace.get(key) ?? 0) + row.count);
  }
  return [...byPlace.entries()]
    .map(([place, count]) => ({ place, count }))
    .sort((a, b) => b.count - a.count);
}

export async function getCallsByHour(db: Client, locationId: string, days = 30) {
  const since = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  const { data, error } = await db
    .from('call_metrics')
    .select('hour, count')
    .eq('location_id', locationId)
    .gte('date', since);
  if (error) throw error;
  const byHour = new Array(24).fill(0) as number[];
  for (const row of data ?? []) byHour[row.hour] = (byHour[row.hour] ?? 0) + row.count;
  return byHour.map((count, hour) => ({ hour, count }));
}

/** Fire-and-forget public analytics. Never blocks a render. */
export async function track(
  db: Client,
  locationId: string,
  kind: Enums<'interaction_kind'>,
  opts: { platform?: string; surface?: string; targetType?: string; targetId?: string; sessionId?: string } = {},
): Promise<void> {
  try {
    await db.rpc('track_interaction', {
      p_location_id: locationId,
      p_kind: kind,
      p_platform: opts.platform ?? 'web',
      p_surface: opts.surface ?? 'profile',
      p_target_type: opts.targetType ?? null,
      p_target_id: opts.targetId ?? null,
      p_session_id: opts.sessionId ?? null,
    });
  } catch {
    // Analytics must never break the page.
  }
}

export interface DateRange { from: string; to: string; label: string; days: number }

export function dateRange(days: number, label?: string, now: Date = new Date()): DateRange {
  const to = new Date(now);
  const from = new Date(now);
  from.setDate(from.getDate() - (days - 1));
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    label: label ?? `Last ${days} days`,
    days,
  };
}

export const RANGE_PRESETS = [
  { days: 7, label: 'Last 7 days' },
  { days: 28, label: 'Last 28 days' },
  { days: 90, label: 'Last 90 days' },
] as const;
