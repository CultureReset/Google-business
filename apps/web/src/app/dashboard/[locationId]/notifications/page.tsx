import Link from 'next/link';
import { notifications as notificationsApi, settings as settingsApi, timeAgo } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';
import { safe } from '@/lib/safe';
import { Card, CardHeader, EmptyState, PageHeader, Chip, Tabs } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { MarkAllRead } from './mark-all-read';
import { NotificationPreferences } from './preferences';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage({
  params, searchParams,
}: {
  params: Promise<{ locationId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locationId } = await params;
  const { tab: tabParam } = await searchParams;
  const tab = tabParam === 'preferences' ? 'preferences' : 'inbox';
  const db = await getServerClient();
  const viewer = await getViewer();
  const items = viewer ? await safe('notifications:list', notificationsApi.listNotifications(db, viewer.id, 50), []) : [];
  const preferences = viewer ? await safe('notifications:prefs', settingsApi.listNotificationPreferences(db, viewer.id), []) : [];
  const unread = items.filter((n) => !n.read_at).length;
  const base = `/dashboard/${locationId}/notifications`;

  return (
    <>
      <PageHeader
        title="Notifications"
        description={unread > 0 ? `${unread} unread` : 'You are up to date.'}
        action={unread > 0 ? <MarkAllRead locationId={locationId} /> : undefined}
      />

      <div className="mb-5">
        <Tabs
          tabs={[{ id: 'inbox', label: 'Recent', count: unread }, { id: 'preferences', label: 'What reaches me' }]}
          active={tab}
          hrefFor={(id) => (id === 'inbox' ? base : `${base}?tab=preferences`)}
        />
      </div>

      {tab === 'preferences' ? (
        <Card>
          <CardHeader title="What reaches me" description="Applies across every business you manage." />
          <div className="p-5"><NotificationPreferences locationId={locationId} preferences={preferences} /></div>
        </Card>
      ) : (
      <Card>
        {items.length === 0 ? (
          <EmptyState icon={<Icon name="bell" size={28} />} title="Nothing yet" description="New reviews, messages and bookings will show up here." />
        ) : (
          <ul className="divide-y divide-[var(--color-line)]">
            {items.map((n) => (
              <li key={n.id} className={n.read_at ? '' : 'bg-[var(--color-accent-soft)]/40'}>
                <Link href={n.url ?? `/dashboard/${locationId}`} className="flex gap-3 px-5 py-3.5 hover:bg-[var(--color-surface-2)]">
                  <span className="mt-0.5 shrink-0 text-[var(--color-ink-3)]"><Icon name={iconFor(n.kind)} size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{n.title}</p>
                      {!n.read_at ? <Chip tone="accent">New</Chip> : null}
                    </div>
                    {n.body ? <p className="muted mt-0.5 text-sm">{n.body}</p> : null}
                    <p className="muted mt-1 text-xs">{timeAgo(n.created_at)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      )}
    </>
  );
}

function iconFor(kind: string) {
  if (kind.includes('review')) return 'star' as const;
  if (kind.includes('message')) return 'chat' as const;
  if (kind.includes('booking')) return 'calendar' as const;
  if (kind.includes('question') || kind.includes('answer')) return 'help' as const;
  if (kind.includes('post')) return 'megaphone' as const;
  if (kind.includes('photo')) return 'image' as const;
  if (kind.includes('verification')) return 'badge' as const;
  if (kind.includes('edit')) return 'edit' as const;
  if (kind.includes('member')) return 'users' as const;
  return 'bell' as const;
}
