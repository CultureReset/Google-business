import 'server-only';
import { cache } from 'react';
import type { MemberRole } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';

export interface Viewer {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  isPlatformAdmin: boolean;
}

/**
 * The signed-in person, or null. Memoised per request, so the many components
 * that need it cost one round trip between them.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const db = await getServerClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;

  const { data: profile } = await db
    .from('profiles')
    .select('id, email, display_name, avatar_url, is_platform_admin')
    .eq('id', auth.user.id)
    .maybeSingle();
  if (!profile) return null;

  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.display_name,
    avatarUrl: profile.avatar_url,
    isPlatformAdmin: profile.is_platform_admin,
  };
});

/** The viewer's effective role on a location, or null if they have no access. */
export async function getRole(locationId: string): Promise<MemberRole | null> {
  const db = await getServerClient();
  const { data, error } = await db.rpc('location_role', { p_location_id: locationId });
  return error ? null : data;
}
