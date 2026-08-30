'use server';
import { revalidatePath } from 'next/cache';
import {
  reviews as reviewsApi, messages as messagesApi, qa, posts as postsApi,
  bookings as bookingsApi, media as mediaApi, commerce, locations as locationsApi,
  members as membersApi, notifications as notificationsApi,
  can, type Capability, type MemberRole,
} from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getRole, getViewer } from '@/lib/session';

/**
 * Every mutation goes through here. RLS in the database is the real gate; this
 * layer fails fast with a readable message and records the change in the audit
 * log, which is what the Activity screen reads.
 */
async function authorize(locationId: string, capability: Capability) {
  const viewer = await getViewer();
  if (!viewer) throw new Error('You need to be signed in.');
  const role = await getRole(locationId);
  if (!can(role, capability)) {
    throw new Error('Your role does not allow that.');
  }
  const db = await getServerClient();
  return { db, viewer, role: role as MemberRole };
}

async function record(
  db: Awaited<ReturnType<typeof getServerClient>>,
  locationId: string,
  actor: { id: string; displayName: string },
  action: 'create' | 'update' | 'delete' | 'publish' | 'unpublish' | 'invite' | 'role_change',
  entityType: string,
  summary: string,
  entityId?: string,
) {
  await db.from('audit_log').insert({
    location_id: locationId,
    actor_id: actor.id,
    actor_label: actor.displayName,
    action,
    entity_type: entityType,
    entity_id: entityId ?? null,
    summary,
  });
}

const touch = (locationId: string) => revalidatePath(`/dashboard/${locationId}`, 'layout');

export interface ActionResult { ok: boolean; error?: string }

async function run(label: string, fn: () => Promise<void>): Promise<ActionResult> {
  try {
    await fn();
    return { ok: true };
  } catch (error) {
    // Log the real cause server-side; a swallowed error here cost an afternoon
    // once already. The user still gets a readable message.
    console.error(`[action] ${label} failed:`, error);
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message: unknown }).message)
          : 'Something went wrong.';
    return { ok: false, error: message };
  }
}

/* ------------------------------------------------------------------ reviews */
export async function replyToReview(locationId: string, reviewId: string, body: string): Promise<ActionResult> {
  return run('replyToReview', async () => {
    if (!body.trim()) throw new Error('Write a reply first.');
    const { db, viewer } = await authorize(locationId, 'reply_to_reviews');
    await reviewsApi.replyToReview(db, reviewId, locationId, body.trim(), viewer.id);
    await record(db, locationId, viewer, 'create', 'review_reply', 'Replied to a review', reviewId);
    touch(locationId);
  });
}

export async function removeReply(locationId: string, reviewId: string): Promise<ActionResult> {
  return run('removeReply', async () => {
    const { db, viewer } = await authorize(locationId, 'reply_to_reviews');
    await reviewsApi.deleteReply(db, reviewId);
    await record(db, locationId, viewer, 'delete', 'review_reply', 'Deleted a reply to a review', reviewId);
    touch(locationId);
  });
}

export async function reportReview(locationId: string, reviewId: string, reason: string): Promise<ActionResult> {
  return run('reportReview', async () => {
    const { db, viewer } = await authorize(locationId, 'reply_to_reviews');
    await reviewsApi.reportReview(db, reviewId, viewer.id, reason as never);
    touch(locationId);
  });
}

/* ----------------------------------------------------------------- messages */
export async function sendReply(locationId: string, conversationId: string, body: string): Promise<ActionResult> {
  return run('sendReply', async () => {
    if (!body.trim()) throw new Error('Write a message first.');
    const { db, viewer } = await authorize(locationId, 'manage_messages');
    await messagesApi.sendMessage(db, conversationId, body.trim(), 'business', viewer.id);
    await messagesApi.markReadByBusiness(db, conversationId);
    touch(locationId);
  });
}

export async function setConversationStatus(locationId: string, conversationId: string, status: string): Promise<ActionResult> {
  return run('setConversationStatus', async () => {
    const { db } = await authorize(locationId, 'manage_messages');
    await messagesApi.setConversationStatus(db, conversationId, status as never);
    touch(locationId);
  });
}

export async function markConversationRead(locationId: string, conversationId: string): Promise<ActionResult> {
  return run('markConversationRead', async () => {
    const { db } = await authorize(locationId, 'manage_messages');
    await messagesApi.markReadByBusiness(db, conversationId);
    touch(locationId);
  });
}

/* ---------------------------------------------------------------------- Q&A */
export async function answerQuestion(locationId: string, questionId: string, body: string): Promise<ActionResult> {
  return run('answerQuestion', async () => {
    if (!body.trim()) throw new Error('Write an answer first.');
    const { db, viewer } = await authorize(locationId, 'answer_questions');
    await qa.answerQuestion(db, questionId, viewer.id, viewer.displayName, body.trim(), true);
    await record(db, locationId, viewer, 'create', 'answer', 'Answered a customer question', questionId);
    touch(locationId);
  });
}

/* -------------------------------------------------------------------- posts */
export async function createPost(locationId: string, form: FormData): Promise<ActionResult> {
  return run('createPost', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_posts');
    const type = String(form.get('type') ?? 'update') as 'update' | 'event' | 'offer' | 'product' | 'alert';
    const publishNow = form.get('publish') === 'now';
    const body = String(form.get('body') ?? '').trim();
    const title = String(form.get('title') ?? '').trim() || null;
    if (!body && !title) throw new Error('A post needs a title or some text.');
    if (type === 'event' && (!form.get('event_starts_at') || !form.get('event_ends_at'))) {
      throw new Error('An event post needs a start and an end.');
    }

    const cta = String(form.get('cta') ?? 'none') as 'none';
    const ctaUrl = String(form.get('cta_url') ?? '').trim() || null;
    if (cta !== 'none' && String(cta) !== 'call_now' && !ctaUrl) {
      throw new Error('That button needs a link.');
    }

    await postsApi.createPost(db, {
      location_id: locationId,
      type,
      status: publishNow ? 'live' : 'draft',
      title,
      body: body || null,
      cta,
      cta_url: ctaUrl,
      coupon_code: String(form.get('coupon_code') ?? '').trim() || null,
      terms: String(form.get('terms') ?? '').trim() || null,
      event_starts_at: (form.get('event_starts_at') as string) || null,
      event_ends_at: (form.get('event_ends_at') as string) || null,
      published_at: publishNow ? new Date().toISOString() : null,
      expires_at: publishNow ? postsApi.defaultExpiry(type) : null,
      created_by: viewer.id,
    });
    await record(db, locationId, viewer, 'create', 'post', `Created a ${type} post`);
    touch(locationId);
  });
}

export async function publishPost(locationId: string, postId: string): Promise<ActionResult> {
  return run('publishPost', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_posts');
    await postsApi.publishPost(db, postId);
    await record(db, locationId, viewer, 'publish', 'post', 'Published a post', postId);
    touch(locationId);
  });
}

export async function deletePost(locationId: string, postId: string): Promise<ActionResult> {
  return run('deletePost', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_posts');
    await postsApi.deletePost(db, postId);
    await record(db, locationId, viewer, 'delete', 'post', 'Removed a post', postId);
    touch(locationId);
  });
}

/* ------------------------------------------------------------------- photos */
export async function setCoverPhoto(locationId: string, mediaId: string): Promise<ActionResult> {
  return run('setCoverPhoto', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_photos');
    await mediaApi.setCover(db, locationId, mediaId);
    await record(db, locationId, viewer, 'update', 'media', 'Changed the cover photo', mediaId);
    touch(locationId);
  });
}

export async function deletePhoto(locationId: string, mediaId: string): Promise<ActionResult> {
  return run('deletePhoto', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_photos');
    await mediaApi.deleteMedia(db, mediaId);
    await record(db, locationId, viewer, 'delete', 'media', 'Deleted a photo', mediaId);
    touch(locationId);
  });
}

/* -------------------------------------------------------- business information */
export async function updateBusinessInfo(locationId: string, form: FormData): Promise<ActionResult> {
  return run('updateBusinessInfo', async () => {
    const { db, viewer } = await authorize(locationId, 'edit_business_info');

    // Business information is split across several tabs, each submitting only
    // its own fields. Patch what was sent and leave everything else alone --
    // building a full row here would blank the other tabs.
    const patch: Record<string, string | null> = {};
    const text = (key: string) => {
      if (!form.has(key)) return;
      patch[key] = String(form.get(key) ?? '').trim() || null;
    };

    if (form.has('name')) {
      const name = String(form.get('name') ?? '').trim();
      if (!name) throw new Error('A business needs a name.');
      patch.name = name;
    }
    for (const key of [
      'description', 'primary_phone', 'website_url', 'appointment_url',
      'address_line1', 'address_line2', 'locality', 'administrative_area',
      'postal_code', 'country_code', 'opening_date',
    ]) {
      text(key);
    }
    if (form.has('timezone')) patch.timezone = String(form.get('timezone') ?? 'UTC') || 'UTC';

    if (Object.keys(patch).length === 0) return;

    await locationsApi.updateLocation(db, locationId, patch as never);
    await record(db, locationId, viewer, 'update', 'location', 'Updated business information', locationId);
    touch(locationId);
  });
}

export async function saveHours(locationId: string, payload: string): Promise<ActionResult> {
  return run('saveHours', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_hours');
    const rows = JSON.parse(payload) as {
      day: string; open_time: string; close_time: string; closes_next_day: boolean; is_24_hours: boolean;
    }[];
    await locationsApi.replaceBusinessHours(db, locationId, 'regular', rows as never);
    await record(db, locationId, viewer, 'update', 'business_hours', 'Updated opening hours', locationId);
    touch(locationId);
  });
}

export async function toggleAttribute(locationId: string, attributeId: string, value: boolean): Promise<ActionResult> {
  return run('toggleAttribute', async () => {
    const { db } = await authorize(locationId, 'edit_business_info');
    await locationsApi.setAttribute(db, locationId, attributeId, { bool_value: value });
    touch(locationId);
  });
}

export async function setPrimaryCategory(locationId: string, categoryId: string): Promise<ActionResult> {
  return run('setPrimaryCategory', async () => {
    const { db, viewer } = await authorize(locationId, 'edit_business_info');
    await locationsApi.setPrimaryCategory(db, locationId, categoryId);
    await record(db, locationId, viewer, 'update', 'location', 'Changed the primary category', locationId);
    touch(locationId);
  });
}

export async function resolveSuggestedEdit(locationId: string, editId: string, accept: boolean): Promise<ActionResult> {
  return run('resolveSuggestedEdit', async () => {
    const { db, viewer } = await authorize(locationId, 'edit_business_info');
    const applied = await notificationsApi.resolveSuggestedEdit(db, editId, accept);
    await record(
      db, locationId, viewer, 'update', 'suggested_edit',
      accept
        ? applied
          ? 'Accepted a suggested edit and applied it to the listing'
          : 'Accepted a suggested edit — apply it by hand'
        : 'Rejected a suggested edit',
      editId,
    );
    touch(locationId);
  });
}

/* ----------------------------------------------------------------- commerce */
export async function saveProduct(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveProduct', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_products');
    const name = String(form.get('name') ?? '').trim();
    if (!name) throw new Error('A product needs a name.');
    const priceType = String(form.get('price_type') ?? 'fixed') as 'fixed';
    const price = form.get('price') ? Math.round(Number(form.get('price')) * 100) : null;
    if (priceType === 'fixed' && price === null) throw new Error('Set a price, or choose a different price type.');

    await commerce.upsertProduct(db, {
      ...(form.get('id') ? { id: String(form.get('id')) } : {}),
      location_id: locationId,
      collection_id: String(form.get('collection_id') ?? '') || null,
      name,
      description: String(form.get('description') ?? '').trim() || null,
      price_type: priceType,
      price_cents: price,
      price_max_cents: form.get('price_max') ? Math.round(Number(form.get('price_max')) * 100) : null,
      cta_label: String(form.get('cta_label') ?? '').trim() || null,
      cta_url: String(form.get('cta_url') ?? '').trim() || null,
    });
    await record(db, locationId, viewer, form.get('id') ? 'update' : 'create', 'product', `Saved product “${name}”`);
    touch(locationId);
  });
}

export async function deleteProduct(locationId: string, productId: string): Promise<ActionResult> {
  return run('deleteProduct', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_products');
    await commerce.deleteProduct(db, productId);
    await record(db, locationId, viewer, 'delete', 'product', 'Deleted a product', productId);
    touch(locationId);
  });
}

export async function saveService(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveService', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_services');
    const name = String(form.get('name') ?? '').trim();
    if (!name) throw new Error('A service needs a name.');
    await commerce.upsertService(db, {
      ...(form.get('id') ? { id: String(form.get('id')) } : {}),
      location_id: locationId,
      service_category_id: String(form.get('service_category_id') ?? '') || null,
      name,
      description: String(form.get('description') ?? '').trim() || null,
      price_type: String(form.get('price_type') ?? 'no_price') as 'no_price',
      price_cents: form.get('price') ? Math.round(Number(form.get('price')) * 100) : null,
      duration_minutes: form.get('duration') ? Number(form.get('duration')) : null,
      is_bookable: form.get('is_bookable') === 'on',
    });
    await record(db, locationId, viewer, form.get('id') ? 'update' : 'create', 'service', `Saved service “${name}”`);
    touch(locationId);
  });
}

export async function deleteService(locationId: string, serviceId: string): Promise<ActionResult> {
  return run('deleteService', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_services');
    await commerce.deleteService(db, serviceId);
    await record(db, locationId, viewer, 'delete', 'service', 'Deleted a service', serviceId);
    touch(locationId);
  });
}

export async function saveMenuItem(locationId: string, form: FormData): Promise<ActionResult> {
  return run('saveMenuItem', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_menu');
    const name = String(form.get('name') ?? '').trim();
    if (!name) throw new Error('A menu item needs a name.');
    await commerce.upsertMenuItem(db, {
      ...(form.get('id') ? { id: String(form.get('id')) } : {}),
      section_id: String(form.get('section_id')),
      name,
      description: String(form.get('description') ?? '').trim() || null,
      price_cents: form.get('price') ? Math.round(Number(form.get('price')) * 100) : null,
      dietary: form.getAll('dietary').map(String),
    });
    await record(db, locationId, viewer, form.get('id') ? 'update' : 'create', 'menu_item', `Saved menu item “${name}”`);
    touch(locationId);
  });
}

export async function deleteMenuItem(locationId: string, itemId: string): Promise<ActionResult> {
  return run('deleteMenuItem', async () => {
    const { db } = await authorize(locationId, 'manage_menu');
    await commerce.deleteMenuItem(db, itemId);
    touch(locationId);
  });
}

/* ----------------------------------------------------------------- bookings */
export async function setBookingStatus(locationId: string, bookingId: string, status: string, reason?: string): Promise<ActionResult> {
  return run('setBookingStatus', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_bookings');
    await bookingsApi.setBookingStatus(db, bookingId, status as never, reason);
    await record(db, locationId, viewer, 'update', 'booking', `Set a booking to ${status.replace(/_/g, ' ')}`, bookingId);
    touch(locationId);
  });
}

/* ------------------------------------------------------------------ members */
export async function inviteMember(locationId: string, accountId: string, email: string, role: string): Promise<ActionResult> {
  return run('inviteMember', async () => {
    const { db, viewer, role: myRole } = await authorize(locationId, 'manage_members');
    if (!email.includes('@')) throw new Error('That does not look like an email address.');
    const { ROLE_RANK } = await import('@gbp/core');
    if (ROLE_RANK[role as MemberRole] > ROLE_RANK[myRole]) {
      throw new Error('You cannot grant a role above your own.');
    }
    await membersApi.inviteMember(db, { accountId, email, role: role as MemberRole, invitedBy: viewer.id });
    await record(db, locationId, viewer, 'invite', 'member', `Invited ${email} as ${role.replace(/_/g, ' ')}`);
    touch(locationId);
  });
}

export async function changeMemberRole(locationId: string, memberId: string, role: string): Promise<ActionResult> {
  return run('changeMemberRole', async () => {
    const { db, viewer, role: myRole } = await authorize(locationId, 'manage_members');
    const { ROLE_RANK } = await import('@gbp/core');
    if (ROLE_RANK[role as MemberRole] > ROLE_RANK[myRole]) {
      throw new Error('You cannot grant a role above your own.');
    }
    await membersApi.changeRole(db, memberId, role as MemberRole);
    await record(db, locationId, viewer, 'role_change', 'member', `Changed a member's role to ${role.replace(/_/g, ' ')}`, memberId);
    touch(locationId);
  });
}

export async function removeMember(locationId: string, memberId: string): Promise<ActionResult> {
  return run('removeMember', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_members');
    await membersApi.removeMember(db, memberId);
    await record(db, locationId, viewer, 'delete', 'member', 'Removed a member', memberId);
    touch(locationId);
  });
}

export async function revokeInvitation(locationId: string, invitationId: string): Promise<ActionResult> {
  return run('revokeInvitation', async () => {
    const { db } = await authorize(locationId, 'manage_members');
    await membersApi.revokeInvitation(db, invitationId);
    touch(locationId);
  });
}

/* ------------------------------------------------------------- verification */
export async function startVerification(locationId: string, method: string, sentTo: string): Promise<ActionResult> {
  return run('startVerification', async () => {
    const { db, viewer } = await authorize(locationId, 'manage_verification');
    await db.from('verifications').insert({
      location_id: locationId,
      method: method as never,
      status: 'pending',
      sent_to: sentTo || null,
      requested_by: viewer.id,
    });
    await db.from('locations').update({ verification_status: 'pending' }).eq('id', locationId);
    await record(db, locationId, viewer, 'update', 'verification', `Started ${method.replace(/_/g, ' ')} verification`);
    touch(locationId);
  });
}

/* ----------------------------------------------------------- notifications */
export async function markNotificationsRead(locationId: string): Promise<ActionResult> {
  return run('markNotificationsRead', async () => {
    const { db, viewer } = await authorize(locationId, 'view_dashboard');
    await notificationsApi.markAllRead(db, viewer.id);
    touch(locationId);
  });
}
