'use client';
import { useState } from 'react';
import { listing, formatDate, formatTime } from '@gbp/core';
import { Chip } from '@/components/ui';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveSpecialHours, deleteSpecialHours } from '../listing-actions';

interface Special {
  id: string; date: string; label: string | null; is_closed: boolean;
  open_time: string | null; close_time: string | null;
}

/**
 * Holiday overrides. The upcoming-holiday shortcuts matter more than they look:
 * a wrong "open" on a public holiday is the mistake customers remember.
 */
export function SpecialHoursEditor({ locationId, specialHours }: { locationId: string; specialHours: Special[] }) {
  const [closed, setClosed] = useState(true);
  const [date, setDate] = useState('');
  const [label, setLabel] = useState('');
  const holidays = listing.upcomingHolidays();
  const covered = new Set(specialHours.map((s) => s.date));
  const suggestions = holidays.filter((h) => !covered.has(h.date));

  return (
    <div className="space-y-5">
      {specialHours.length > 0 ? (
        <ul className="divide-y divide-[var(--color-line)]">
          {specialHours.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {formatDate(s.date)}
                  {s.label ? <span className="muted font-normal"> · {s.label}</span> : null}
                </p>
                <p className="muted text-sm">
                  {s.is_closed
                    ? 'Closed all day'
                    : `${formatTime(s.open_time ?? '')} – ${formatTime(s.close_time ?? '')}`}
                </p>
              </div>
              {s.is_closed ? <Chip tone="warning">Closed</Chip> : <Chip tone="success">Open</Chip>}
              <ActionButton
                className="btn btn-ghost btn-sm text-[var(--color-danger)]"
                run={() => deleteSpecialHours(locationId, s.id)}
              >
                Remove
              </ActionButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted text-sm">No special hours set. Your weekly schedule applies every day.</p>
      )}

      {suggestions.length > 0 ? (
        <div>
          <p className="label">Coming up</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((h) => (
              <button
                key={h.date}
                type="button"
                className="chip hover:bg-[var(--color-surface-3)]"
                onClick={() => { setDate(h.date); setLabel(h.label); }}
              >
                {h.label} · {formatDate(h.date, { day: 'numeric', month: 'short' })}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="border-t border-[var(--color-line)] pt-5">
        <ActionForm run={(form) => saveSpecialHours(locationId, form)} submitLabel="Add special hours">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="sh-date">Date</label>
              <input id="sh-date" name="date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="sh-label">What is it? (optional)</label>
              <input id="sh-label" name="label" className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Christmas Day" />
            </div>
          </div>

          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="is_closed"
              className="h-4 w-4 accent-[var(--color-accent)]"
              checked={closed}
              onChange={(e) => setClosed(e.target.checked)}
            />
            Closed all day
          </label>

          {!closed ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="sh-open">Opens</label>
                <input id="sh-open" name="open_time" type="time" className="input" defaultValue="09:00" />
              </div>
              <div>
                <label className="label" htmlFor="sh-close">Closes</label>
                <input id="sh-close" name="close_time" type="time" className="input" defaultValue="17:00" />
              </div>
            </div>
          ) : null}
        </ActionForm>
      </div>
    </div>
  );
}
