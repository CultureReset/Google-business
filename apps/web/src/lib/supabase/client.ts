'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@gbp/core';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

let cached: ReturnType<typeof createBrowserClient<Database>> | null = null;

export function getBrowserClient() {
  cached ??= createBrowserClient<Database>(URL, KEY);
  return cached;
}
