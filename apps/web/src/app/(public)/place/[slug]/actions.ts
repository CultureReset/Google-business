'use server';
import { revalidatePath } from 'next/cache';
import { reviews as reviewsApi, qa, messages as messagesApi, bookings as bookingsApi } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';

/** What a visitor can do on a business profile. */

export interface PublicResult { ok: boolean; error?: string }

async function run(label: string, fn: () => Promise<void>): Promise<PublicResult> {
  try {
    await fn();
    return { ok: true };
  } catch (error) {
    console.error(`[public] ${label} failed:`, error);
    const message = error instanceof Error ? error.message : 'Something went wrong.';
    return {
      ok: false,
      error: message.includes('duplicate key') || message.includes('reviews_one_per_author')
        ? 'You have already reviewed this business. Edit your existing review instead.'
        : message,
    };
  }
}

export async function submitReview(locationId: string, slug: string, rating: number, body: string): Promise<PublicResult> {
  return run('submitReview', async () => {
    const viewer = await getViewer();
    if (!viewer) throw new Error('Sign in to leave a review.');
    if (rating < 1 || rating > 5) throw new Error('Choose a rating from one to five stars.');
    const db = await getServerClient();
    await reviewsApi.submitReview(db, {
      locationId,
      authorId: viewer.id,
      authorName: viewer.displayName,
      rating,
      body: body.trim() || undefined,
    });
    revalidatePath(`/place/${slug}`);
  });
}

export async function askQuestion(locationId: string, slug: string, body: string): Promise<PublicResult> {
  return run('askQuestion', async () => {
    const viewer = await getViewer();
    if (!viewer) throw new Error('Sign in to ask a question.');
    if (!body.trim()) throw new Error('Type your question first.');
    const db = await getServerClient();
    await qa.askQuestion(db, locationId, viewer.id, viewer.displayName, body.trim());
    revalidatePath(`/place/${slug}`);
  });
}

export async function answerQuestionPublicly(questionId: string, slug: string, body: string): Promise<PublicResult> {
  return run('answerQuestion', async () => {
    const viewer = await getViewer();
    if (!viewer) throw new Error('Sign in to answer.');
    if (!body.trim()) throw new Error('Type your answer first.');
    const db = await getServerClient();
    await qa.answerQuestion(db, questionId, viewer.id, viewer.displayName, body.trim(), false);
    revalidatePath(`/place/${slug}`);
  });
}

export async function messageBusiness(locationId: string, slug: string, body: string): Promise<PublicResult> {
  return run('messageBusiness', async () => {
    const viewer = await getViewer();
    if (!viewer) throw new Error('Sign in to message this business.');
    if (!body.trim()) throw new Error('Write your message first.');
    const db = await getServerClient();

    // Reuse an open conversation rather than starting a second one.
    const { data: existing } = await db
      .from('conversations')
      .select('id')
      .eq('location_id', locationId)
      .eq('customer_id', viewer.id)
      .neq('status', 'blocked')
      .order('last_message_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      await messagesApi.sendMessage(db, existing.id, body.trim(), 'customer', viewer.id);
    } else {
      await messagesApi.startConversation(db, {
        locationId,
        customerId: viewer.id,
        customerName: viewer.displayName,
        customerEmail: viewer.email,
        body: body.trim(),
      });
    }
    revalidatePath(`/place/${slug}`);
  });
}

export async function suggestEdit(
  locationId: string, slug: string, field: string, proposed: string, comment: string,
): Promise<PublicResult> {
  return run('suggestEdit', async () => {
    const viewer = await getViewer();
    if (!viewer) throw new Error('Sign in to suggest an edit.');
    if (!proposed.trim()) throw new Error('Tell us what it should say.');
    const db = await getServerClient();

    const { data: current } = await db.from('locations').select('*').eq('id', locationId).single();
    const currentValue = current ? (current as Record<string, unknown>)[field] ?? null : null;

    const { error } = await db.from('suggested_edits').insert({
      location_id: locationId,
      suggested_by: viewer.id,
      field,
      current_value: JSON.stringify(currentValue),
      proposed_value: JSON.stringify(proposed.trim()),
      comment: comment.trim() || null,
    });
    if (error) throw error;
    revalidatePath(`/place/${slug}`);
  });
}

export async function requestBooking(
  locationId: string, slug: string, form: FormData,
): Promise<PublicResult> {
  return run('requestBooking', async () => {
    const viewer = await getViewer();
    const db = await getServerClient();
    const startsAt = String(form.get('starts_at') ?? '');
    if (!startsAt) throw new Error('Pick a time.');
    const serviceId = String(form.get('service_id') ?? '') || null;

    let minutes = 30;
    if (serviceId) {
      const { data: service } = await db.from('services').select('duration_minutes').eq('id', serviceId).maybeSingle();
      minutes = service?.duration_minutes ?? 30;
    }
    const start = new Date(startsAt);
    await bookingsApi.createBooking(db, {
      location_id: locationId,
      service_id: serviceId,
      customer_id: viewer?.id ?? null,
      customer_name: String(form.get('name') ?? viewer?.displayName ?? '').trim() || 'Customer',
      customer_email: String(form.get('email') ?? viewer?.email ?? '').trim() || null,
      customer_phone: String(form.get('phone') ?? '').trim() || null,
      notes: String(form.get('notes') ?? '').trim() || null,
      starts_at: start.toISOString(),
      ends_at: new Date(start.getTime() + minutes * 60_000).toISOString(),
    });
    revalidatePath(`/place/${slug}`);
  });
}

export async function toggleFollow(locationId: string, slug: string): Promise<PublicResult> {
  return run('toggleFollow', async () => {
    const viewer = await getViewer();
    if (!viewer) throw new Error('Sign in to follow.');
    const db = await getServerClient();
    const { data: existing } = await db
      .from('follows')
      .select('user_id')
      .eq('user_id', viewer.id)
      .eq('location_id', locationId)
      .maybeSingle();

    if (existing) {
      await db.from('follows').delete().eq('user_id', viewer.id).eq('location_id', locationId);
    } else {
      await db.from('follows').insert({ user_id: viewer.id, location_id: locationId });
    }
    revalidatePath(`/place/${slug}`);
  });
}

/** Saves a place into the viewer's default list, creating it on first use. */
export async function toggleSaved(locationId: string, slug: string): Promise<PublicResult> {
  return run('toggleSaved', async () => {
    const viewer = await getViewer();
    if (!viewer) throw new Error('Sign in to save places.');
    const db = await getServerClient();

    let { data: list } = await db
      .from('saved_lists')
      .select('id')
      .eq('user_id', viewer.id)
      .eq('is_default', true)
      .maybeSingle();

    if (!list) {
      const created = await db
        .from('saved_lists')
        .insert({ user_id: viewer.id, name: 'Favourites', is_default: true, emoji: '⭐' })
        .select('id')
        .single();
      if (created.error) throw created.error;
      list = created.data;
    }

    const { data: existing } = await db
      .from('saved_places')
      .select('id')
      .eq('list_id', list.id)
      .eq('location_id', locationId)
      .maybeSingle();

    if (existing) {
      await db.from('saved_places').delete().eq('id', existing.id);
    } else {
      await db.from('saved_places').insert({ list_id: list.id, location_id: locationId });
    }
    revalidatePath(`/place/${slug}`);
  });
}
