import Link from 'next/link';
import { locations as locationsApi, formatCount } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { getViewer } from '@/lib/session';
import { Card, CardHeader, Chip, Stars, PageHeader, EmptyState } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { Groups } from './groups';

export const dynamic = 'force-dynamic';

export default async function LocationsPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();

  const viewer = await getViewer();
  const [managed, groups, currentLocation] = await Promise.all([
    safe('locations:list', locationsApi.listManagedLocations(db, viewer?.id), []),
    db.from('location_groups').select('id, name, description').then((r) => r.data ?? []),
    db.from('locations').select('account_id').eq('id', locationId).maybeSingle().then((r) => r.data),
  ]);

  const grouped = new Map<string, typeof managed>();
  for (const l of managed) {
    const key = l.group_id ?? 'ungrouped';
    grouped.set(key, [...(grouped.get(key) ?? []), l]);
  }

  return (
    <>
      <PageHeader
        title="Locations"
        description="Every listing in this account. Groups are folders for chains."
        action={<Link href="/dashboard/new" className="btn btn-primary"><Icon name="plus" size={16} /> Add a location</Link>}
      />

      <div className="space-y-5">
        {[...grouped.entries()].map(([groupId, items]) => {
          const group = groups.find((g) => g.id === groupId);
          return (
            <Card key={groupId}>
              <CardHeader
                title={group?.name ?? 'Ungrouped'}
                description={group?.description ?? `${items.length} ${items.length === 1 ? 'location' : 'locations'}`}
              />
              <ul className="divide-y divide-[var(--color-line)]">
                {items.map((l) => (
                  <li key={l.id}>
                    <Link
                      href={`/dashboard/${l.id}`}
                      className={`flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-[var(--color-surface-2)] ${l.id === locationId ? 'bg-[var(--color-accent-soft)]' : ''}`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{l.name}</p>
                        <p className="muted truncate text-sm">{[l.locality, l.administrative_area].filter(Boolean).join(', ')}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {l.rating_count > 0 ? (
                          <span className="flex items-center gap-1 text-sm">
                            <Stars value={l.rating_average} size={12} showValue />
                            <span className="muted text-xs">({formatCount(l.rating_count)})</span>
                          </span>
                        ) : null}
                        {l.status !== 'published' ? <Chip tone="warning">{l.status.replace(/_/g, ' ')}</Chip> : null}
                        {l.verification_status !== 'verified' ? <Chip tone="warning">Unverified</Chip> : null}
                        {l.id === locationId ? <Chip tone="accent">Current</Chip> : null}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
        {managed.length === 0 ? <Card><EmptyState title="No locations" /></Card> : null}

        <Card>
          <CardHeader title="Groups" description="Folders for chains. Never shown to customers." />
          <div className="p-5">
            <Groups
              locationId={locationId}
              accountId={currentLocation?.account_id ?? ''}
              groups={groups}
              locations={managed.map((l) => ({ id: l.id, name: l.name, group_id: l.group_id }))}
            />
          </div>
        </Card>
      </div>
    </>
  );
}
