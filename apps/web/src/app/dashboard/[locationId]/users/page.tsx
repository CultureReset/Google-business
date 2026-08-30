import { members as membersApi, ROLE_LABEL, ROLE_DESCRIPTION, DASHBOARD_SECTIONS, can, type MemberRole } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getRole } from '@/lib/session';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Chip, Avatar, PageHeader, EmptyState } from '@/components/ui';
import { MemberRow, InviteForm, InvitationRow } from './members';

export const dynamic = 'force-dynamic';

const ROLES: MemberRole[] = ['primary_owner', 'owner', 'manager', 'site_manager'];

export default async function UsersPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const myRole = await getRole(locationId);

  const { data: location } = await db.from('locations').select('account_id').eq('id', locationId).single();
  const accountId = location?.account_id ?? '';

  const [members, invitations] = await Promise.all([
    safe('users:members', membersApi.listAccountMembers(db, accountId), []),
    safe('users:invitations', membersApi.listInvitations(db, accountId), []),
  ]);

  return (
    <>
      <PageHeader title="Users & permissions" description="Who can do what. Access granted here applies to every location in the account." />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="People" description={`${members.length} with access`} />
            <ul className="divide-y divide-[var(--color-line)]">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-3.5">
                  <Avatar name={m.profiles?.display_name ?? '?'} url={m.profiles?.avatar_url} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{m.profiles?.display_name}</p>
                    <p className="muted truncate text-sm">{m.profiles?.email}</p>
                  </div>
                  <MemberRow locationId={locationId} memberId={m.id} role={m.role} myRole={myRole} />
                </li>
              ))}
            </ul>
          </Card>

          {invitations.length > 0 ? (
            <Card>
              <CardHeader title="Pending invitations" />
              <ul className="divide-y divide-[var(--color-line)]">
                {invitations.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{i.email}</p>
                      <p className="muted text-sm">Invited as {ROLE_LABEL[i.role]}</p>
                    </div>
                    <InvitationRow locationId={locationId} invitationId={i.id} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="What each role can do" />
            <div className="scroll-x">
              <table className="w-full min-w-max text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-line)]">
                    <th scope="col" className="px-5 py-2.5 text-left font-semibold">Section</th>
                    {ROLES.map((r) => (
                      <th key={r} scope="col" className="px-3 py-2.5 text-center font-semibold">{ROLE_LABEL[r]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DASHBOARD_SECTIONS.map((s) => (
                    <tr key={s.id || 'home'} className="border-b border-[var(--color-line)] last:border-0">
                      <th scope="row" className="px-5 py-2 text-left font-normal">{s.label}</th>
                      {ROLES.map((r) => (
                        <td key={r} className="px-3 py-2 text-center">
                          {can(r, s.capability) ? (
                            <span className="text-[var(--color-success)]" aria-label="Yes">✓</span>
                          ) : (
                            <span className="muted" aria-label="No">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <aside className="space-y-5">
          {can(myRole, 'manage_members') ? (
            <Card>
              <CardHeader title="Invite someone" />
              <div className="p-5"><InviteForm locationId={locationId} accountId={accountId} myRole={myRole!} /></div>
            </Card>
          ) : (
            <Card><EmptyState title="You cannot manage people" description="Only owners can add or remove access." /></Card>
          )}

          <Card>
            <CardHeader title="The roles" />
            <ul className="divide-y divide-[var(--color-line)]">
              {ROLES.map((r) => (
                <li key={r} className="px-5 py-3">
                  <p className="text-sm font-semibold">{ROLE_LABEL[r]}</p>
                  <p className="muted mt-0.5 text-sm">{ROLE_DESCRIPTION[r]}</p>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </>
  );
}
