import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '@gbp/core';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/env';

/** A Supabase client bound to the current request's session cookies. */
export async function getServerClient() {
  const store = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components cannot write cookies; middleware refreshes instead.
        }
      },
    },
  });
}
