import type { Client } from '../supabase.js';
import type { Database } from '../db/database.types.js';

export interface SearchParams {
  query?: string | undefined;
  categorySlug?: string | undefined;
  lat?: number | undefined;
  lng?: number | undefined;
  radiusMeters?: number;
  minRating?: number | undefined;
  openNow?: boolean;
  limit?: number;
  offset?: number;
}

/** Exactly the row shape public.search_locations() returns. */
export type SearchResult = Database['public']['Functions']['search_locations']['Returns'][number];

/** Calls public.search_locations(): text + geo + rating + open-now, ranked. */
export async function searchLocations(db: Client, params: SearchParams): Promise<SearchResult[]> {
  const { data, error } = await db.rpc('search_locations', {
    p_query: params.query ?? null,
    p_category_slug: params.categorySlug ?? null,
    p_lat: params.lat ?? null,
    p_lng: params.lng ?? null,
    p_radius_meters: params.radiusMeters ?? 50000,
    p_min_rating: params.minRating ?? null,
    p_open_now: params.openNow ?? false,
    p_limit: params.limit ?? 20,
    p_offset: params.offset ?? 0,
  });
  if (error) throw error;
  return data ?? [];
}
