'use client';
import { useState, useTransition } from 'react';
import { DAYS, DAY_SHORT } from '@gbp/core';
import { Chip } from '@/components/ui';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveResource, deleteResource, saveAvailability } from '../settings-actions';

interface Resource { id: string; name: string; role_title: string | null }
interface Rule { day: string; start_time: string; end_time: string; slot_minutes: number; resource_id: string | null }

/** Who can be booked, and when. Without this, nothing is bookable at all. */
export function Capacity({
  locationId, resources, rules,
}: {
  locationId: string; resources: Resource[]; rules: Rule[];
}) {
  const [scope, setScope] = useState<string>('');

  return (
    <div className="space-y-7">
      <div>
        <h3 className="section-title mb-1">Staff and resources</h3>
        <p className="muted mb-3 text-sm">Anything a booking can be assigned to — a person, a room, a chair.</p>

        {resources.length > 0 ? (
          <ul className="mb-3 divide-y divide-[var(--color-line)]">
            {resources.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{r.name}</p>
                  {r.role_title ? <p className="muted text-sm">{r.role_title}</p> : null}
                </div>
                <ActionButton
                  className="btn btn-ghost btn-sm text-[var(--color-danger)]"
                  confirm="Remove them from the booking rota?"
                  run={() => deleteResource(locationId, r.id)}
                >
                  Remove
                </ActionButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted mb-3 text-sm">Nobody added yet.</p>
        )}

        <ActionForm run={(form) => saveResource(locationId, form)} submitLabel="Add" resetOnSuccess>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="r-name">Name</label>
              <input id="r-name" name="name" className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="r-role">Role (optional)</label>
              <input id="r-role" name="role_title" className="input" placeholder="Hygienist" />
            </div>
          </div>
        </ActionForm>
      </div>

      <div className="border-t border-[var(--color-line)] pt-6">
        <h3 className="section-title mb-1">When bookings can be made</h3>
        <p className="muted mb-3 text-sm">
          Slots are generated from these windows, minus anything already booked.
        </p>
        <div className="mb-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setScope('')}
            className={`chip ${scope === '' ? 'chip-accent' : 'hover:bg-[var(--color-surface-3)]'}`}
          >
            Everyone
          </button>
          {resources.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setScope(r.id)}
              className={`chip ${scope === r.id ? 'chip-accent' : 'hover:bg-[var(--color-surface-3)]'}`}
            >
              {r.name}
            </button>
          ))}
        </div>

        <AvailabilityWeek
          key={scope}
          locationId={locationId}
          resourceId={scope || null}
          rules={rules.filter((r) => (scope ? r.resource_id === scope : r.resource_id === null))}
        />
      </div>
    </div>
  );
}

function AvailabilityWeek({
  locationId, resourceId, rules,
}: {
  locationId: string; resourceId: string | null; rules: Rule[];
}) {
  const [week, setWeek] = useState(() =>
    Object.fromEntries(
      DAYS.map((day) => {
        const row = rules.find((r) => r.day === day);
        return [day, row
          ? { on: true, start: row.start_time.slice(0, 5), end: row.end_time.slice(0, 5), slot: row.slot_minutes }
          : { on: false, start: '09:00', end: '17:00', slot: 30 }];
      }),
    ) as Record<string, { on: boolean; start: string; end: string; slot: number }>,
  );
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div>
      <ul className="space-y-2">
        {DAYS.map((day) => {
          const value = week[day]!;
          return (
            <li key={day} className="flex flex-wrap items-center gap-3">
              <label className="flex w-24 items-center gap-2 text-sm">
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
                  <input type="time" aria-label={`${DAY_SHORT[day]} from`} className="input w-32" value={value.start}
                    onChange={(e) => setWeek((w) => ({ ...w, [day]: { ...value, start: e.target.value } }))} />
                  <span className="muted text-sm">to</span>
                  <input type="time" aria-label={`${DAY_SHORT[day]} to`} className="input w-32" value={value.end}
                    onChange={(e) => setWeek((w) => ({ ...w, [day]: { ...value, end: e.target.value } }))} />
                  <label className="flex items-center gap-2 text-sm">
                    <span className="muted">every</span>
                    <select
                      aria-label={`${DAY_SHORT[day]} slot length`}
                      className="select w-24"
                      value={value.slot}
                      onChange={(e) => setWeek((w) => ({ ...w, [day]: { ...value, slot: Number(e.target.value) } }))}
                    >
                      {[15, 20, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
                    </select>
                  </label>
                </>
              ) : (
                <span className="muted text-sm">No bookings</span>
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
              day: d, start_time: week[d]!.start, end_time: week[d]!.end, slot_minutes: week[d]!.slot,
            }));
            start(async () => {
              const result = await saveAvailability(locationId, resourceId, JSON.stringify(rows));
              setMessage(result.ok ? 'Availability saved.' : (result.error ?? 'Could not save.'));
            });
          }}
        >
          {pending ? 'Saving…' : 'Save availability'}
        </button>
        {message ? <span className="text-sm">{message}</span> : null}
      </div>
    </div>
  );
}
