'use client';
import { ROLE_LABEL } from '@gbp/core';
import type { MemberRole } from '@gbp/core';
import { Card, CardHeader } from '@/components/ui';
import { ActionButton } from '@/components/dashboard/action-controls';
import { acceptInvitation, declineInvitation } from './invitation-actions';

type Invitation = {
  id: string;
  token: string;
  role: string;
  message: string | null;
  locations: { name: string } | null;
  accounts: { name: string } | null;
};

/**
 * Invitations waiting for whoever is signed in. This sits at the top of the
 * business picker because that is where an invited person lands: they were sent
 * a link to manage something they cannot see yet.
 */
export function PendingInvitations({ invitations }: { invitations: Invitation[] }) {
  if (invitations.length === 0) return null;

  return (
    <Card className="mb-5">
      <CardHeader title={invitations.length === 1 ? 'You have an invitation' : 'You have invitations'} />
      <ul className="divide-y divide-[var(--color-line)]">
        {invitations.map((i) => {
          const where = i.locations?.name ?? i.accounts?.name ?? 'a business';
          return (
            <li key={i.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{where}</p>
                <p className="muted text-sm">
                  as {ROLE_LABEL[i.role as MemberRole].toLowerCase()}
                  {i.message ? <> — “{i.message}”</> : null}
                </p>
              </div>
              <ActionButton className="btn btn-primary btn-sm" run={() => acceptInvitation(i.token)}>
                Accept
              </ActionButton>
              <ActionButton
                className="btn btn-ghost btn-sm"
                confirm={`Decline the invitation to ${where}?`}
                run={() => declineInvitation(i.token)}
              >
                Decline
              </ActionButton>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
