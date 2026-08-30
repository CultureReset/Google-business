import { messages as messagesApi, settings as settingsApi } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, PageHeader, Tabs } from '@/components/ui';
import { Inbox } from './inbox';
import { MessageSettings } from './message-settings';

export const dynamic = 'force-dynamic';

export default async function MessagesPage({
  params, searchParams,
}: {
  params: Promise<{ locationId: string }>;
  searchParams: Promise<{ c?: string; status?: string; tab?: string }>;
}) {
  const { locationId } = await params;
  const sp = await searchParams;
  const status = (sp.status ?? 'open') as 'open' | 'closed' | 'all';
  const tab = sp.tab === 'settings' ? 'settings' : 'inbox';

  const db = await getServerClient();
  const [conversations, quickReplies, settings] = await Promise.all([
    safe('messages:list', messagesApi.listConversations(db, locationId, status), []),
    safe('messages:quickReplies', messagesApi.listQuickReplies(db, locationId), []),
    db.from('message_settings').select('*').eq('location_id', locationId).maybeSingle().then((r) => r.data),
  ]);

  const selectedId = sp.c ?? conversations[0]?.id ?? null;
  const thread = selectedId && tab === 'inbox' ? await safe('messages:thread', messagesApi.getMessages(db, selectedId), []) : [];
  const base = `/dashboard/${locationId}/messages`;

  return (
    <>
      <PageHeader
        title="Messages"
        description={
          settings?.response_time_minutes
            ? `You usually reply in about ${settings.response_time_minutes} minutes.`
            : 'Customers message you straight from your profile.'
        }
      />

      <div className="mb-5">
        <Tabs
          tabs={[{ id: 'inbox', label: 'Inbox' }, { id: 'settings', label: 'Settings & saved replies' }]}
          active={tab}
          hrefFor={(id) => (id === 'inbox' ? base : `${base}?tab=settings`)}
        />
      </div>

      {tab === 'inbox' ? (
        <Card className="overflow-hidden">
          <Inbox
            locationId={locationId}
            conversations={conversations}
            selectedId={selectedId}
            thread={thread}
            quickReplies={quickReplies}
            status={status}
          />
        </Card>
      ) : (
        <Card>
          <CardHeader title="Messaging settings" description="What customers see before you reply." />
          <div className="p-5">
            <MessageSettings locationId={locationId} settings={settings} quickReplies={quickReplies} />
          </div>
        </Card>
      )}
    </>
  );
}
