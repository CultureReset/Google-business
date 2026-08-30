'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { timeAgo } from '@gbp/core';
import { Avatar, Chip, EmptyState } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { sendReply, setConversationStatus } from '../actions';

interface Conversation {
  id: string;
  customer_name: string;
  customer_email: string | null;
  status: string;
  last_message_at: string;
  last_message_preview: string | null;
  unread_for_business: number;
}
interface Message {
  id: string;
  sender: string;
  body: string;
  created_at: string;
}

/** Two-pane inbox: threads on the left, the conversation on the right. */
export function Inbox({
  locationId, conversations, selectedId, thread, quickReplies, status,
}: {
  locationId: string;
  conversations: Conversation[];
  selectedId: string | null;
  thread: Message[];
  quickReplies: { id: string; shortcut: string; body: string }[];
  status: string;
}) {
  const [draft, setDraft] = useState('');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const base = `/dashboard/${locationId}/messages`;
  const selected = conversations.find((c) => c.id === selectedId);

  return (
    <div className="grid min-h-[32rem] lg:grid-cols-[300px_1fr]">
      <div className="border-b border-[var(--color-line)] lg:border-b-0 lg:border-r">
        <div className="flex gap-1 border-b border-[var(--color-line)] p-2">
          {(['open', 'closed', 'all'] as const).map((s) => (
            <Link
              key={s}
              href={`${base}?status=${s}`}
              aria-current={s === status ? 'true' : undefined}
              className={`btn btn-sm flex-1 ${s === status ? 'btn-secondary' : 'btn-ghost'}`}
            >
              {s === 'open' ? 'Open' : s === 'closed' ? 'Closed' : 'All'}
            </Link>
          ))}
        </div>

        {conversations.length === 0 ? (
          <EmptyState title="No conversations" description="Messages from your profile land here." />
        ) : (
          <ul className="max-h-[28rem] divide-y divide-[var(--color-line)] overflow-y-auto">
            {conversations.map((c) => (
              <li key={c.id}>
                <Link
                  href={`${base}?status=${status}&c=${c.id}`}
                  className={`flex gap-3 px-4 py-3 transition-colors ${c.id === selectedId ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-surface-2)]'}`}
                >
                  <Avatar name={c.customer_name} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-semibold">{c.customer_name}</span>
                      <span className="muted shrink-0 text-xs">{timeAgo(c.last_message_at)}</span>
                    </div>
                    <p className="muted mt-0.5 line-clamp-1 text-xs">{c.last_message_preview}</p>
                  </div>
                  {c.unread_for_business > 0 ? (
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--color-accent)]" aria-label="Unread" />
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex min-h-[24rem] flex-col">
        {!selected ? (
          <EmptyState icon={<Icon name="chat" size={28} />} title="Pick a conversation" />
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-line)] px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{selected.customer_name}</p>
                {selected.customer_email ? <p className="muted truncate text-xs">{selected.customer_email}</p> : null}
              </div>
              <div className="flex shrink-0 gap-2">
                {selected.status !== 'closed' ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => start(() => setConversationStatus(locationId, selected.id, 'closed').then(() => undefined))}
                  >
                    Close
                  </button>
                ) : (
                  <Chip>Closed</Chip>
                )}
              </div>
            </div>

            <ul className="flex-1 space-y-3 overflow-y-auto p-4">
              {thread.map((m) => {
                const fromBusiness = m.sender === 'business' || m.sender === 'auto_reply';
                return (
                  <li key={m.id} className={`flex ${fromBusiness ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm ${
                      fromBusiness
                        ? 'bg-[var(--color-accent)] text-white'
                        : 'bg-[var(--color-surface-2)]'
                    }`}>
                      {m.sender === 'auto_reply' ? (
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wide opacity-80">Automatic reply</p>
                      ) : null}
                      <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                      <p className={`mt-1 text-[11px] ${fromBusiness ? 'text-white/70' : 'muted'}`}>{timeAgo(m.created_at)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-[var(--color-line)] p-3">
              {quickReplies.length > 0 ? (
                <div className="scroll-x mb-2">
                  <div className="flex min-w-max gap-1.5">
                    {quickReplies.map((q) => (
                      <button key={q.id} type="button" className="chip hover:bg-[var(--color-surface-3)]" onClick={() => setDraft(q.body)}>
                        /{q.shortcut}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setError(null);
                  start(async () => {
                    const result = await sendReply(locationId, selected.id, draft);
                    if (result.ok) setDraft('');
                    else setError(result.error ?? 'Could not send.');
                  });
                }}
              >
                <label className="sr-only" htmlFor="reply">Your message</label>
                <input
                  id="reply"
                  className="input"
                  value={draft}
                  placeholder="Write a reply…"
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" disabled={pending || !draft.trim()}>
                  <Icon name="send" size={15} /> Send
                </button>
              </form>
              {error ? <p role="alert" className="mt-1.5 text-xs text-[var(--color-danger)]">{error}</p> : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
