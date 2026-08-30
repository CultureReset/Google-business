import type { Client } from '../supabase.js';
import type { Tables } from '../db/database.types.js';

/**
 * Getting on the map: creating a listing, finding one that already exists, and
 * claiming it. This is the flow that runs before anything else in the product.
 */

export interface NewBusinessInput {
  accountId?: string;
  accountName?: string;
  name: string;
  categoryId: string;
  businessModel: 'storefront' | 'service_area' | 'hybrid';
  addressLine1?: string;
  locality?: string;
  administrativeArea?: string;
  postalCode?: string;
  countryCode?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
  phone?: string;
  website?: string;
  hideAddress?: boolean;
}

/**
 * Looks for listings that might already be this business, before we let anyone
 * create a duplicate. Google does the same thing, and it is the single most
 * useful guard in the whole flow: duplicates are painful to merge afterwards.
 */
export async function findPossibleDuplicates(
  db: Client,
  input: { name: string; locality?: string | undefined; postalCode?: string | undefined },
) {
  const terms = [input.name, input.locality].filter(Boolean).join(' ');
  const { data, error } = await db.rpc('search_locations', {
    p_query: terms,
    p_category_slug: null,
    p_lat: null,
    p_lng: null,
    p_radius_meters: 50000,
    p_min_rating: null,
    p_open_now: false,
    p_limit: 5,
    p_offset: 0,
  });
  if (error) return [];

  // Only surface things that plausibly are the same business, not merely
  // anything the search matched.
  const wanted = normalise(input.name);
  return (data ?? []).filter((row) => {
    const found = normalise(row.name);
    return found.includes(wanted) || wanted.includes(found) || overlap(found, wanted) >= 0.6;
  });
}

function normalise(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

function overlap(a: string, b: string) {
  const wa = new Set(a.split(' ').filter((w) => w.length > 2));
  const wb = new Set(b.split(' ').filter((w) => w.length > 2));
  if (wa.size === 0 || wb.size === 0) return 0;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared / Math.min(wa.size, wb.size);
}

/**
 * Creates the account (when the person has none), the listing, its primary
 * category and a sensible default week of hours, and makes the creator primary
 * owner. The listing starts as a draft: nothing is public until it is published.
 */
export async function createBusiness(db: Client, userId: string, input: NewBusinessInput) {
  let accountId = input.accountId;

  if (!accountId) {
    const { data: account, error: accountError } = await db
      .from('accounts')
      .insert({
        name: input.accountName?.trim() || input.name.trim(),
        type: 'personal',
        created_by: userId,
        country: input.countryCode ?? 'US',
      })
      .select()
      .single();
    if (accountError) throw accountError;
    accountId = account.id;

    const { error: memberError } = await db
      .from('account_members')
      .insert({ account_id: accountId, user_id: userId, role: 'primary_owner' });
    if (memberError) throw memberError;
  }

  const { data: location, error } = await db
    .from('locations')
    .insert({
      account_id: accountId,
      name: input.name.trim(),
      status: 'draft',
      business_model: input.businessModel,
      address_line1: input.addressLine1?.trim() || null,
      locality: input.locality?.trim() || null,
      administrative_area: input.administrativeArea?.trim() || null,
      postal_code: input.postalCode?.trim() || null,
      country_code: input.countryCode ?? 'US',
      address_hidden: input.hideAddress ?? input.businessModel === 'service_area',
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      timezone: input.timezone ?? 'UTC',
      primary_phone: input.phone?.trim() || null,
      website_url: input.website?.trim() || null,
      created_by: userId,
    })
    .select()
    .single();
  if (error) throw error;

  const { error: categoryError } = await db
    .from('location_categories')
    .insert({ location_id: location.id, category_id: input.categoryId, is_primary: true });
  if (categoryError) throw categoryError;

  // A default Monday-to-Friday week, so the listing is not born with no hours.
  const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const;
  await db.from('business_hours').insert(
    weekdays.map((day) => ({
      location_id: location.id,
      kind: 'regular' as const,
      day,
      open_time: '09:00',
      close_time: '17:00',
    })),
  );

  await db.from('message_settings').insert({ location_id: location.id });

  return location;
}

/** Publishes a draft, once it has the minimum a public listing needs. */
export async function publishListing(db: Client, locationId: string) {
  const { data: location, error } = await db
    .from('locations')
    .select('*, location_categories ( id ), business_hours ( id )')
    .eq('id', locationId)
    .single();
  if (error) throw error;

  const missing: string[] = [];
  if (!location.name?.trim()) missing.push('a name');
  if (location.location_categories.length === 0) missing.push('a category');
  if (location.business_model !== 'service_area' && !location.address_line1) missing.push('an address');
  if (!location.primary_phone && !location.website_url) missing.push('a phone number or a website');
  if (missing.length > 0) {
    throw new Error(`Before publishing, add ${missing.join(', ')}.`);
  }

  const { error: updateError } = await db
    .from('locations')
    .update({ status: 'published', published_at: new Date().toISOString() })
    .eq('id', locationId);
  if (updateError) throw updateError;
}

// ------------------------------------------------------------------- claiming
export async function requestClaim(
  db: Client,
  input: { locationId: string; claimantId: string; message?: string; contactEmail?: string; contactPhone?: string },
) {
  const { data, error } = await db
    .from('claim_requests')
    .insert({
      location_id: input.locationId,
      claimant_id: input.claimantId,
      message: input.message ?? null,
      contact_email: input.contactEmail ?? null,
      contact_phone: input.contactPhone ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function listClaimRequests(db: Client, locationId: string) {
  const { data, error } = await db
    .from('claim_requests')
    .select('*, profiles!claim_requests_claimant_id_fkey ( display_name, email )')
    .eq('location_id', locationId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function resolveClaim(db: Client, claimId: string, approve: boolean, reviewerId: string, note?: string) {
  const { data: claim, error } = await db.from('claim_requests').select('*').eq('id', claimId).single();
  if (error) throw error;

  if (approve) {
    // Approving a claim grants manager access; ownership transfer is separate
    // and deliberate.
    const { error: grantError } = await db
      .from('location_members')
      .upsert({ location_id: claim.location_id, user_id: claim.claimant_id, role: 'manager' }, { onConflict: 'location_id,user_id' });
    if (grantError) throw grantError;
  }

  const { error: updateError } = await db
    .from('claim_requests')
    .update({
      status: approve ? 'approved' : 'rejected',
      resolved_by: reviewerId,
      resolved_at: new Date().toISOString(),
      resolution_note: note ?? null,
    })
    .eq('id', claimId);
  if (updateError) throw updateError;
}

// ----------------------------------------------------------------- ownership
export async function offerOwnershipTransfer(
  db: Client,
  input: { accountId: string; fromUserId: string; toEmail: string; message?: string },
) {
  const { data: recipient, error: lookupError } = await db
    .from('profiles')
    .select('id')
    .eq('email', input.toEmail.trim())
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (!recipient) {
    throw new Error('That person does not have an account yet. Invite them as an owner first.');
  }

  const { data, error } = await db
    .from('ownership_transfers')
    .insert({
      account_id: input.accountId,
      from_user_id: input.fromUserId,
      to_user_id: recipient.id,
      message: input.message ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function acceptOwnershipTransfer(db: Client, transferId: string) {
  const { error } = await db.rpc('accept_ownership_transfer', { p_transfer_id: transferId });
  if (error) throw error;
}

export async function listOwnershipTransfers(db: Client, accountId: string) {
  const { data, error } = await db
    .from('ownership_transfers')
    .select('*')
    .eq('account_id', accountId)
    .eq('status', 'pending');
  if (error) throw error;
  return data ?? [];
}

export type ClaimRequest = Tables<'claim_requests'>;
