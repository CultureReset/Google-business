import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@gbp/core';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/env';

/**
 * The short review link a merchant shares. It opens the profile with the review
 * box already open, so the person clicking it does not have to go looking.
 */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const db = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });

  const { data } = await db
    .from('locations')
    .select('slug')
    .eq('review_request_code', code.toLowerCase())
    .eq('status', 'published')
    .maybeSingle();

  const origin = new URL(request.url).origin;
  if (!data) return NextResponse.redirect(`${origin}/`, { status: 302 });
  return NextResponse.redirect(`${origin}/place/${data.slug}?tab=reviews&review=1`, { status: 302 });
}
