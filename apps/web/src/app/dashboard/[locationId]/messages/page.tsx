import { messages as messagesApi } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, PageHeader } from '@/components/ui';
import { Inbox } from './inbox';

export const dynamic = 'force-dynamic';

export default async function MessagesPage({
  params, searchParams,
}: {
  params: Promise<{ locationId: string }>;
  searchParams: Promise<{ c?: string; status?: string }>;
}) {
  const { locationId } = await params;
  const sp = await searchParams;
  const status = (sp.status ?? 'open') as 'open' | 'closed' | 'all';

  const db = await getServerClient();
  const [conversations, quickReplies, settings] = await Promise.all([
    safe('messages:list', messagesApi.listConversations(db, locationId, status), []),
    safe('messages:quickReplies', messagesApi.listQuickReplies(db, locationId), []),
    db.from('message_settings').select('*').eq('location_id', locationId).maybeSingle().then((r) => r.data),
  ]);

  const selectedId = sp.c ?? conversations[0]?.id ?? null;
  const thread = selectedId ? await safe('messages:thread', messagesApi.getMessages(db, selectedId), []) : [];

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
    </>
  );
}
