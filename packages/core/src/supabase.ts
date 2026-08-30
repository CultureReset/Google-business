import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './db/database.types.js';

export type Client = SupabaseClient<Database>;

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/**
 * Framework-agnostic client factory. The Next.js app wraps this with cookie
 * storage for SSR; the Expo app wraps it with AsyncStorage. Both end up with
 * the same typed `Client`, so every function in queries/ works on both.
 */
export function createSupabaseClient(config: SupabaseConfig, options?: Parameters<typeof createClient>[2]): Client {
  return createClient<Database>(config.url, config.anonKey, options);
}

/** Reads config from whichever env the caller is running in (Next or Expo). */
export function configFromEnv(env: Record<string, string | undefined> = process.env): SupabaseConfig {
  const url = env.NEXT_PUBLIC_SUPABASE_URL ?? env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY ' +
        '(or the EXPO_PUBLIC_ equivalents). See .env.example.',
    );
  }
  return { url, anonKey };
}
