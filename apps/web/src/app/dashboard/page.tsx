import Link from 'next/link';
import { redirect } from 'next/navigation';
import { locations as locationsApi, members as membersApi, formatCount } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { getViewer } from '@/lib/session';
import { Card, Stars, Chip, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { PendingInvitations } from './invitations';

export const dynamic = 'force-dynamic';

/** Straight into the only listing you manage, or a picker when there are several. */
export default async function DashboardIndex() {
  const db = await getServerClient();
  const viewer = await getViewer();
  const managed = await safe('dashboard:locations', locationsApi.listManagedLocations(db, viewer?.id), []);

  const invitations = await safe('dashboard:myInvitations', membersApi.listMyInvitations(db), []);

  // Only skip the picker when there is nothing else here to answer.
  if (managed.length === 1 && invitations.length === 0) redirect(`/dashboard/${managed[0]!.id}`);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <PendingInvitations invitations={invitations} />
      <PageHeader
        title="Your businesses"
        description={managed.length ? 'Pick a listing to manage.' : undefined}
        action={<Link href="/dashboard/new" className="btn btn-primary"><Icon name="plus" size={16} /> Add a business</Link>}
      />

      {managed.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="pin" size={28} />}
            title="No businesses yet"
            description="Add your business to manage how it appears to customers."
            action={<Link href="/dashboard/new" className="btn btn-primary">Add a business</Link>}
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {managed.map((l) => (
            <li key={l.id}>
              <Link href={`/dashboard/${l.id}`} className="card flex items-center gap-4 p-4 transition-shadow hover:shadow-[var(--shadow-pop)]">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{l.name}</p>
                  <p className="muted truncate text-sm">{[l.locality, l.administrative_area].filter(Boolean).join(', ')}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {l.rating_count > 0 ? (
                      <span className="flex items-center gap-1 text-sm">
                        <Stars value={l.rating_average} size={12} showValue />
                        <span className="muted text-xs">({formatCount(l.rating_count)})</span>
                      </span>
                    ) : null}
                    {l.status !== 'published' ? <Chip tone="warning">{l.status.replace(/_/g, ' ')}</Chip> : null}
                    {l.verification_status !== 'verified' ? <Chip tone="warning">Not verified</Chip> : null}
                  </div>
                </div>
                <Icon name="chevron" size={18} className="muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
