import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { locations as locationsApi } from '@gbp/core';
import { supabase } from './supabase';

type ManagedLocation = Awaited<ReturnType<typeof locationsApi.listManagedLocations>>[number];

interface SessionValue {
  session: Session | null;
  loading: boolean;
  locations: ManagedLocation[];
  current: ManagedLocation | null;
  setCurrentId: (id: string) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<SessionValue | null>(null);

/** Holds the auth session and which listing the merchant is looking at. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState<ManagedLocation[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);

  async function loadLocations(userId: string | undefined) {
    if (!userId) {
      setLocations([]);
      return;
    }
    try {
      const rows = await locationsApi.listManagedLocations(supabase, userId);
      setLocations(rows);
      setCurrentId((id) => id ?? rows[0]?.id ?? null);
    } catch {
      setLocations([]);
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadLocations(data.session?.user.id);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, next) => {
      setSession(next);
      setCurrentId(null);
      await loadLocations(next?.user.id);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      session,
      loading,
      locations,
      current: locations.find((l) => l.id === currentId) ?? locations[0] ?? null,
      setCurrentId,
      refresh: () => loadLocations(session?.user.id),
      signOut: async () => {
        await supabase.auth.signOut();
      },
    }),
    [session, loading, locations, currentId],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(Ctx);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
