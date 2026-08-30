/**
 * The app talks to Supabase, full stop. In development that can be a hosted
 * project or the Docker-free local stack (scripts/local-stack.sh), which serves
 * the same /rest/v1 and /auth/v1 surface. Nothing else in the app needs to know
 * which one it is.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? 'Business Profile';

/** Demo accounts are listed on the sign-in page when this is on. */
export const SHOW_DEMO_ACCOUNTS = process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === '1';
