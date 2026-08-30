import { notifications as notificationsApi, timeAgo } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, EmptyState, PageHeader, Avatar, Chip } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

/** Who changed what. Written by the server actions, read only here. */
export default async function ActivityPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const entries = await safe('activity:list', notificationsApi.listActivity(db, locationId, 100), []);

  return (
    <>
      <PageHeader title="Activity log" description="Every change made from the dashboard, and who made it." />
      <Card>
        {entries.length === 0 ? (
          <EmptyState icon={<Icon name="activity" size={28} />} title="No activity yet" />
        ) : (
          <ul className="divide-y divide-[var(--color-line)]">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar name={e.actor_label ?? 'System'} size={30} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <strong className="font-semibold">{e.actor_label ?? 'System'}</strong> {e.summary}
                  </p>
                  <p className="muted text-xs">{timeAgo(e.created_at)}</p>
                </div>
                <Chip>{e.entity_type.replace(/_/g, ' ')}</Chip>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
