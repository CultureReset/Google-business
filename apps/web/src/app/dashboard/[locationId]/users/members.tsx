'use client';
import { useState, useTransition } from 'react';
import { ROLE_LABEL, assignableRoles, type MemberRole } from '@gbp/core';
import { ActionButton, ActionForm } from '@/components/dashboard/action-controls';
import { changeMemberRole, removeMember, inviteMember, revokeInvitation } from '../actions';

export function MemberRow({
  locationId, memberId, role, myRole,
}: {
  locationId: string; memberId: string; role: MemberRole; myRole: MemberRole | null;
}) {
  const [current, setCurrent] = useState(role);
  const [, start] = useTransition();
  const options = assignableRoles(myRole);
  const locked = role === 'primary_owner' || options.length === 0;

  if (locked) {
    return <span className="chip shrink-0">{ROLE_LABEL[role]}</span>;
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <label className="sr-only" htmlFor={`role-${memberId}`}>Role</label>
      <select
        id={`role-${memberId}`}
        className="select h-8 w-36 py-0 text-sm"
        value={current}
        onChange={(e) => {
          const next = e.target.value as MemberRole;
          setCurrent(next);
          start(() => changeMemberRole(locationId, memberId, next).then(() => undefined));
        }}
      >
        {options.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
      </select>
      <ActionButton
        className="btn btn-ghost btn-sm text-[var(--color-danger)]"
        confirm="Remove this person's access?"
        run={() => removeMember(locationId, memberId)}
      >
        Remove
      </ActionButton>
    </div>
  );
}

export function InviteForm({ locationId, accountId, myRole }: { locationId: string; accountId: string; myRole: MemberRole }) {
  const options = assignableRoles(myRole);
  return (
    <ActionForm
      run={(form) => inviteMember(locationId, accountId, String(form.get('email') ?? ''), String(form.get('role') ?? 'site_manager'))}
      submitLabel="Send invitation"
      resetOnSuccess
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="invite-email">Email</label>
          <input id="invite-email" name="email" type="email" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="invite-role">Role</label>
          <select id="invite-role" name="role" className="select" defaultValue="site_manager">
            {options.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
          <p className="hint">You cannot grant a role above your own.</p>
        </div>
      </div>
    </ActionForm>
  );
}

export function InvitationRow({ locationId, invitationId }: { locationId: string; invitationId: string }) {
  return (
    <ActionButton className="btn btn-ghost btn-sm" run={() => revokeInvitation(locationId, invitationId)}>
      Revoke
    </ActionButton>
  );
}
