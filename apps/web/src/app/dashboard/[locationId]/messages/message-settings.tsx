'use client';
import { useState } from 'react';
import { Chip } from '@/components/ui';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveMessageSettings, saveQuickReply, deleteQuickReply } from '../settings-actions';

interface Settings {
  is_enabled: boolean;
  welcome_message: string | null;
  away_enabled: boolean;
  away_message: string | null;
  away_outside_hours: boolean;
  notify_emails: string[];
}
interface QuickReply { id: string; shortcut: string; body: string; use_count: number }

/** Welcome and away messages, plus the saved replies that show above the composer. */
export function MessageSettings({
  locationId, settings, quickReplies,
}: {
  locationId: string; settings: Settings | null; quickReplies: QuickReply[];
}) {
  const [enabled, setEnabled] = useState(settings?.is_enabled ?? true);
  const [away, setAway] = useState(settings?.away_enabled ?? false);

  return (
    <div className="space-y-7">
      <ActionForm run={(form) => saveMessageSettings(locationId, form)} submitLabel="Save settings">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            name="is_enabled"
            className="h-4 w-4 accent-[var(--color-accent)]"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          Let customers message me
        </label>
        <p className="hint">Turning this off removes the Message button from your profile.</p>

        {enabled ? (
          <>
            <div className="mt-4">
              <label className="label" htmlFor="welcome_message">Welcome message</label>
              <textarea
                id="welcome_message"
                name="welcome_message"
                className="textarea"
                rows={2}
                maxLength={280}
                defaultValue={settings?.welcome_message ?? ''}
                placeholder="Thanks for getting in touch! We usually reply within an hour."
              />
              <p className="hint">Sent automatically the moment someone opens a conversation.</p>
            </div>

            <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                name="away_enabled"
                className="h-4 w-4 accent-[var(--color-accent)]"
                checked={away}
                onChange={(e) => setAway(e.target.checked)}
              />
              Send an away message
            </label>

            {away ? (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="label" htmlFor="away_message">Away message</label>
                  <textarea
                    id="away_message"
                    name="away_message"
                    className="textarea"
                    rows={2}
                    maxLength={280}
                    defaultValue={settings?.away_message ?? ''}
                    placeholder="We're closed right now, but we'll reply first thing tomorrow."
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="away_outside_hours"
                    className="h-4 w-4 accent-[var(--color-accent)]"
                    defaultChecked={settings?.away_outside_hours ?? true}
                  />
                  Only outside my opening hours
                </label>
              </div>
            ) : null}

            <div className="mt-4">
              <label className="label" htmlFor="notify_emails">Email me about new messages</label>
              <input
                id="notify_emails"
                name="notify_emails"
                className="input"
                defaultValue={settings?.notify_emails.join(', ') ?? ''}
                placeholder="you@business.com, manager@business.com"
              />
              <p className="hint">Comma separated.</p>
            </div>
          </>
        ) : null}
      </ActionForm>

      <div className="border-t border-[var(--color-line)] pt-6">
        <h3 className="section-title mb-1">Saved replies</h3>
        <p className="muted mb-3 text-sm">
          The answers you type over and over. They appear as chips above the composer.
        </p>

        {quickReplies.length > 0 ? (
          <ul className="mb-4 divide-y divide-[var(--color-line)]">
            {quickReplies.map((q) => (
              <li key={q.id} className="flex items-start gap-3 py-2.5">
                <Chip>/{q.shortcut}</Chip>
                <p className="min-w-0 flex-1 text-sm">{q.body}</p>
                <ActionButton
                  className="btn btn-ghost btn-sm text-[var(--color-danger)]"
                  run={() => deleteQuickReply(locationId, q.id)}
                >
                  Delete
                </ActionButton>
              </li>
            ))}
          </ul>
        ) : null}

        <ActionForm run={(form) => saveQuickReply(locationId, form)} submitLabel="Add saved reply" resetOnSuccess>
          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <div>
              <label className="label" htmlFor="qr-shortcut">Shortcut</label>
              <input id="qr-shortcut" name="shortcut" className="input" placeholder="parking" required />
            </div>
            <div>
              <label className="label" htmlFor="qr-body">Reply</label>
              <input id="qr-body" name="body" className="input" placeholder="There's free street parking on Gibson." required />
            </div>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
