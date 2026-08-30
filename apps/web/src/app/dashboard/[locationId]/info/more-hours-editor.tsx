'use client';
import { useState, useTransition } from 'react';
import { DAYS, DAY_SHORT, HOURS_KIND_LABEL, formatPeriod, type BusinessHour, type HoursKind } from '@gbp/core';
import { Chip } from '@/components/ui';
import { saveMoreHours } from '../listing-actions';

/** Every hours type except the regular week. */
const KINDS: HoursKind[] = [
  'kitchen', 'delivery', 'takeout', 'pickup', 'drive_through', 'happy_hour',
  'breakfast', 'brunch', 'lunch', 'dinner', 'senior_hours', 'online_service',
];

/**
 * "More hours" — the schedules that differ from the front door: the kitchen
 * closing before the bar, delivery running later, seniors welcome earlier.
 */
export function MoreHoursEditor({ locationId, hours }: { locationId: string; hours: BusinessHour[] }) {
  const inUse = KINDS.filter((k) => hours.some((h) => h.kind === k));
  const [editing, setEditing] = useState<HoursKind | null>(inUse[0] ?? null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((kind) => {
          const active = editing === kind;
          const used = inUse.includes(kind);
          return (
            <button
              key={kind}
              type="button"
              onClick={() => setEditing(active ? null : kind)}
              className={`chip transition-colors ${active ? 'chip-accent' : used ? 'chip-success' : 'hover:bg-[var(--color-surface-3)]'}`}
            >
              {HOURS_KIND_LABEL[kind]}
              {used && !active ? ' ✓' : ''}
            </button>
          );
        })}
      </div>

      {editing ? (
        <KindEditor
          key={editing}
          locationId={locationId}
          kind={editing}
          hours={hours.filter((h) => h.kind === editing)}
        />
      ) : (
        <p className="muted text-sm">Pick a type above to set its hours.</p>
      )}

      {inUse.length > 0 ? (
        <div className="border-t border-[var(--color-line)] pt-4">
          <p className="label">Currently set</p>
          <ul className="space-y-1">
            {inUse.map((kind) => (
              <li key={kind} className="flex items-start gap-2 text-sm">
                <Chip tone="success">{HOURS_KIND_LABEL[kind]}</Chip>
                <span className="muted">
                  {DAYS.filter((d) => hours.some((h) => h.kind === kind && h.day === d))
                    .map((d) => DAY_SHORT[d])
                    .join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function KindEditor({ locationId, kind, hours }: { locationId: string; kind: HoursKind; hours: BusinessHour[] }) {
  const [week, setWeek] = useState(() =>
    Object.fromEntries(
      DAYS.map((day) => {
        const row = hours.find((h) => h.day === day);
        return [day, row ? { on: true, open: row.open_time.slice(0, 5), close: row.close_time.slice(0, 5) } : { on: false, open: '09:00', close: '17:00' }];
      }),
    ) as Record<string, { on: boolean; open: string; close: string }>,
  );
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="rounded-[10px] border border-[var(--color-line)] p-4">
      <p className="mb-3 font-semibold">{HOURS_KIND_LABEL[kind]} hours</p>
      <ul className="space-y-2">
        {DAYS.map((day) => {
          const value = week[day]!;
          return (
            <li key={day} className="flex flex-wrap items-center gap-3">
              <label className="flex w-28 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--color-accent)]"
                  checked={value.on}
                  onChange={(e) => setWeek((w) => ({ ...w, [day]: { ...value, on: e.target.checked } }))}
                />
                {DAY_SHORT[day]}
              </label>
              {value.on ? (
                <>
                  <input
                    type="time"
                    aria-label={`${DAY_SHORT[day]} opens`}
                    className="input w-32"
                    value={value.open}
                    onChange={(e) => setWeek((w) => ({ ...w, [day]: { ...value, open: e.target.value } }))}
                  />
                  <span className="muted text-sm">to</span>
                  <input
                    type="time"
                    aria-label={`${DAY_SHORT[day]} closes`}
                    className="input w-32"
                    value={value.close}
                    onChange={(e) => setWeek((w) => ({ ...w, [day]: { ...value, close: e.target.value } }))}
                  />
                </>
              ) : (
                <span className="muted text-sm">
                  {hours.some((h) => h.day === day) ? 'Will be removed' : 'Not set'}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={pending}
          onClick={() => {
            const rows = DAYS.filter((d) => week[d]!.on).map((d) => ({
              day: d, open_time: week[d]!.open, close_time: week[d]!.close,
            }));
            start(async () => {
              const result = await saveMoreHours(locationId, kind, JSON.stringify(rows));
              setMessage(result.ok ? 'Saved.' : (result.error ?? 'Could not save.'));
            });
          }}
        >
          {pending ? 'Saving…' : `Save ${HOURS_KIND_LABEL[kind].toLowerCase()} hours`}
        </button>
        {message ? <span className="text-sm">{message}</span> : null}
      </div>
    </div>
  );
}
