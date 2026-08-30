'use server';
import { revalidatePath } from 'next/cache';
import { lifecycle } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';

export interface CreateResult {
  ok: boolean;
  error?: string;
  locationId?: string;
  duplicates?: { id: string; name: string; slug: string; locality: string | null }[];
}

/**
 * Creates a listing, unless something that looks like the same business already
 * exists -- in which case the caller is offered the choice to claim it instead.
 * Duplicates are far cheaper to prevent than to merge.
 */
export async function createBusiness(form: FormData, force = false): Promise<CreateResult> {
  try {
    const viewer = await getViewer();
    if (!viewer) return { ok: false, error: 'Sign in first.' };
    const db = await getServerClient();

    const name = String(form.get('name') ?? '').trim();
    const categoryId = String(form.get('category_id') ?? '');
    if (!name) return { ok: false, error: 'What is the business called?' };
    if (!categoryId) return { ok: false, error: 'Choose the category that fits best.' };

    const locality = String(form.get('locality') ?? '').trim();
    const postalCode = String(form.get('postal_code') ?? '').trim();

    if (!force) {
      const duplicates = await lifecycle.findPossibleDuplicates(db, { name, locality, postalCode });
      if (duplicates.length > 0) {
        return {
          ok: false,
          duplicates: duplicates.map((d) => ({ id: d.id, name: d.name, slug: d.slug, locality: d.locality })),
        };
      }
    }

    const location = await lifecycle.createBusiness(db, viewer.id, {
      name,
      categoryId,
      businessModel: String(form.get('business_model') ?? 'storefront') as 'storefront',
      addressLine1: String(form.get('address_line1') ?? '').trim(),
      locality,
      administrativeArea: String(form.get('administrative_area') ?? '').trim(),
      postalCode,
      countryCode: String(form.get('country_code') ?? 'US').trim().toUpperCase() || 'US',
      timezone: String(form.get('timezone') ?? 'UTC'),
      phone: String(form.get('phone') ?? '').trim(),
      website: String(form.get('website') ?? '').trim(),
    });

    revalidatePath('/dashboard', 'layout');
    return { ok: true, locationId: location.id };
  } catch (error) {
    console.error('[action] createBusiness failed:', error);
    return { ok: false, error: error instanceof Error ? error.message : 'Could not create that.' };
  }
}

export interface ClaimResult { ok: boolean; error?: string }

/** Asks the current owner for access to a listing that already exists. */
export async function claimBusiness(locationId: string, message: string): Promise<ClaimResult> {
  try {
    const viewer = await getViewer();
    if (!viewer) return { ok: false, error: 'Sign in first.' };
    const db = await getServerClient();
    await lifecycle.requestClaim(db, { locationId, claimantId: viewer.id, message, contactEmail: viewer.email });
    return { ok: true };
  } catch (error) {
    const message_ = error instanceof Error ? error.message : 'Could not send that request.';
    // The unique index on one open claim per person is the friendly case.
    return {
      ok: false,
      error: message_.includes('duplicate key')
        ? 'You have already asked for access to this business.'
        : message_,
    };
  }
}
