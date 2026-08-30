import type { Client } from '../supabase.js';
import type { Tables } from '../db/database.types.js';

export type Conversation = Tables<'conversations'>;
export type Message = Tables<'messages'>;

export async function listConversations(
  db: Client,
  locationId: string,
  status: Conversation['status'] | 'all' = 'open',
) {
  let q = db.from('conversations').select('*').eq('location_id', locationId);
  if (status !== 'all') q = q.eq('status', status);
  const { data, error } = await q.order('last_message_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getMessages(db: Client, conversationId: string) {
  const { data, error } = await db
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .is('deleted_at', null)
    .order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function sendMessage(
  db: Client,
  conversationId: string,
  body: string,
  sender: Message['sender'],
  senderId?: string,
) {
  const { data, error } = await db
    .from('messages')
    .insert({ conversation_id: conversationId, body, sender, sender_id: senderId ?? null })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/** Clears the business-side unread badge when the merchant opens a thread. */
export async function markReadByBusiness(db: Client, conversationId: string) {
  const { error } = await db.from('conversations').update({ unread_for_business: 0 }).eq('id', conversationId);
  if (error) throw error;
}

export async function markReadByCustomer(db: Client, conversationId: string) {
  const { error } = await db.from('conversations').update({ unread_for_customer: 0 }).eq('id', conversationId);
  if (error) throw error;
}

export async function setConversationStatus(db: Client, conversationId: string, status: Conversation['status']) {
  const { error } = await db
    .from('conversations')
    .update({ status, closed_at: status === 'closed' ? new Date().toISOString() : null })
    .eq('id', conversationId);
  if (error) throw error;
}

/**
 * Starts a conversation from the public profile's "Message" button, sending the
 * configured welcome message first so the customer is never left staring at an
 * empty thread.
 */
export async function startConversation(
  db: Client,
  input: { locationId: string; customerId?: string; customerName: string; customerEmail?: string; body: string },
) {
  const { data: convo, error } = await db
    .from('conversations')
    .insert({
      location_id: input.locationId,
      customer_id: input.customerId ?? null,
      customer_name: input.customerName,
      customer_email: input.customerEmail ?? null,
    })
    .select()
    .single();
  if (error) throw error;

  const { data: settings } = await db
    .from('message_settings')
    .select('welcome_message, is_enabled')
    .eq('location_id', input.locationId)
    .maybeSingle();

  if (settings?.welcome_message) {
    await sendMessage(db, convo.id, settings.welcome_message, 'auto_reply');
  }
  await sendMessage(db, convo.id, input.body, 'customer', input.customerId);
  return convo;
}

export async function countUnreadForBusiness(db: Client, locationId: string) {
  const { data, error } = await db
    .from('conversations')
    .select('unread_for_business')
    .eq('location_id', locationId)
    .neq('status', 'closed');
  if (error) throw error;
  return (data ?? []).reduce((n, c) => n + c.unread_for_business, 0);
}

export async function listQuickReplies(db: Client, locationId: string) {
  const { data, error } = await db.from('quick_replies').select('*').eq('location_id', locationId).order('shortcut');
  if (error) throw error;
  return data ?? [];
}
