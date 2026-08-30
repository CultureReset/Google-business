'use server';

import { revalidatePath } from 'next/cache';
import { members as membersApi } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';

export interface ActionResult { ok: boolean; error?: string }

async function run(fn: () => Promise<void>): Promise<ActionResult> {
  try {
    await fn();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Something went wrong.' };
  }
}

/** Redeem an invitation. The token is the proof it was sent to you. */
export async function acceptInvitation(token: string): Promise<ActionResult> {
  return run(async () => {
    const viewer = await getViewer();
    if (!viewer) throw new Error('Sign in to accept an invitation.');
    const db = await getServerClient();
    await membersApi.acceptInvitation(db, token);
    revalidatePath('/dashboard');
  });
}

/** Turning one down is the invited person's own decision, so no role is needed. */
export async function declineInvitation(token: string): Promise<ActionResult> {
  return run(async () => {
    const viewer = await getViewer();
    if (!viewer) throw new Error('Sign in first.');
    const db = await getServerClient();
    await membersApi.declineInvitation(db, token);
    revalidatePath('/dashboard');
  });
}
