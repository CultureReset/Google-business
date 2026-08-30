import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ROLE_LABEL, ROLE_DESCRIPTION } from '@gbp/core';
import type { MemberRole } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';
import { Card, CardHeader, PageHeader, EmptyState } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { InviteButtons } from './buttons';

export const dynamic = 'force-dynamic';

/**
 * Where an invitation link lands. Accepting is a button, never the page load:
 * opening a link should not change who can manage a business, and mail clients
 * fetch links on their own.
 */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(`/signin?next=/invite/${token}`);

  const db = await getServerClient();
  const { data: invitation } = await db
    .from('invitations')
    .select('*, locations ( name, slug, locality, administrative_area ), accounts ( name )')
    .eq('token', token)
    .maybeSingle();

  const where = invitation?.locations?.name ?? invitation?.accounts?.name ?? 'a business';

  if (!invitation || invitation.status !== 'pending') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card>
          <EmptyState
            icon={<Icon name="users" size={28} />}
            title="This invitation is no longer open"
            description="It may have been accepted already, withdrawn, or it expired. Ask whoever sent it to invite you again."
            action={<Link href="/dashboard" className="btn btn-secondary">Go to your dashboard</Link>}
          />
        </Card>
      </div>
    );
  }

  const role = invitation.role as MemberRole;
  const wrongAddress = invitation.email.toLowerCase() !== (viewer.email ?? '').toLowerCase();

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <PageHeader title="You have been invited" />
      <Card>
        <CardHeader title={where} description={
          invitation.locations
            ? [invitation.locations.locality, invitation.locations.administrative_area].filter(Boolean).join(', ')
            : 'Every business on this account'
        } />
        <div className="space-y-4 p-5">
          <div>
            <p className="font-semibold">{ROLE_LABEL[role]}</p>
            <p className="muted text-sm">{ROLE_DESCRIPTION[role]}</p>
          </div>

          {invitation.message ? (
            <blockquote className="border-l-2 border-[var(--color-line)] pl-3 text-sm italic">
              {invitation.message}
            </blockquote>
          ) : null}

          {wrongAddress ? (
            <p className="text-sm text-[var(--color-warning)]">
              This invitation was sent to <strong>{invitation.email}</strong>, and you are signed in
              as <strong>{viewer.email}</strong>. Sign in with that address to accept it.
            </p>
          ) : (
            <InviteButtons token={token} where={where} />
          )}
        </div>
      </Card>
    </div>
  );
}
