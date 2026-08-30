import type { Client } from '../supabase.js';
import type { Tables } from '../db/database.types.js';
import type { MemberRole } from '../permissions.js';

export type AccountMember = Tables<'account_members'>;

export async function listAccountMembers(db: Client, accountId: string) {
  const { data, error } = await db
    .from('account_members')
    .select('*, profiles ( id, display_name, email, avatar_url )')
    .eq('account_id', accountId)
    .order('role');
  if (error) throw error;
  return data ?? [];
}

export async function listLocationMembers(db: Client, locationId: string) {
  const { data, error } = await db
    .from('location_members')
    .select('*, profiles ( id, display_name, email, avatar_url )')
    .eq('location_id', locationId);
  if (error) throw error;
  return data ?? [];
}

export async function listInvitations(db: Client, accountId: string) {
  const { data, error } = await db
    .from('invitations')
    .select('*')
    .eq('account_id', accountId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function inviteMember(
  db: Client,
  input: { accountId?: string; locationId?: string; email: string; role: MemberRole; invitedBy: string; message?: string },
) {
  const { data, error } = await db
    .from('invitations')
    .insert({
      account_id: input.accountId ?? null,
      location_id: input.locationId ?? null,
      email: input.email,
      role: input.role,
      invited_by: input.invitedBy,
      message: input.message ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function changeRole(db: Client, memberId: string, role: MemberRole) {
  const { error } = await db.from('account_members').update({ role }).eq('id', memberId);
  if (error) throw error;
}

export async function removeMember(db: Client, memberId: string) {
  const { error } = await db.from('account_members').delete().eq('id', memberId);
  if (error) throw error;
}

export async function revokeInvitation(db: Client, invitationId: string) {
  const { error } = await db.from('invitations').update({ status: 'revoked' }).eq('id', invitationId);
  if (error) throw error;
}

/**
 * The invitations waiting for the person signed in, wherever they were sent
 * from. The read policy on `invitations` already matches on the viewer's own
 * email address, so this needs no filter beyond "pending" — asking for
 * somebody else's would simply return nothing.
 */
export async function listMyInvitations(db: Client) {
  const { data, error } = await db
    .from('invitations')
    .select('*, locations ( name, slug ), accounts ( name )')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/**
 * Redeems an invitation. Granting access cannot be done by the policies that
 * guard access — the same bootstrap problem as creating an account — so this
 * is a database function keyed on the token, which only the person who received
 * the invitation has. It returns the location (or account) they just joined.
 */
export async function acceptInvitation(db: Client, token: string) {
  const { data, error } = await db.rpc('accept_invitation', { p_token: token });
  if (error) throw error;
  return data as string;
}

/** Turning one down. Keyed on the token for the same reason accepting is. */
export async function declineInvitation(db: Client, token: string) {
  const { error } = await db.rpc('decline_invitation', { p_token: token });
  if (error) throw error;
}
