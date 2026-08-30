'use client';
import { useState, useTransition } from 'react';
import { DAYS, DAY_LABEL, type BusinessHour, type DayOfWeek } from '@gbp/core';
import { saveHours } from '../actions';

interface Period { open_time: string; close_time: string }

/**
 * A week of opening hours. Each day holds any number of periods, which is how
 * a lunch break is expressed -- the same shape the business_hours table uses.
 */
export function HoursEditor({ locationId, hours }: { locationId: string; hours: BusinessHour[] }) {
  const [week, setWeek] = useState<Record<DayOfWeek, Period[]>>(() => {
    const initial = {} as Record<DayOfWeek, Period[]>;
    for (const day of DAYS) {
      initial[day] = hours
        .filter((h) => h.day === day)
        .sort((a, b) => a.open_time.localeCompare(b.open_time))
        .map((h) => ({ open_time: h.open_time.slice(0, 5), close_time: h.close_time.slice(0, 5) }));
    }
    return initial;
  });
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const update = (day: DayOfWeek, next: Period[]) => setWeek((w) => ({ ...w, [day]: next }));

  return (
    <div>
      <ul className="space-y-2">
        {DAYS.map((day) => {
          const periods = week[day];
          return (
            <li key={day} className="flex flex-wrap items-start gap-3 border-b border-[var(--color-line)] pb-2 last:border-0">
              <span className="w-24 shrink-0 pt-1.5 text-sm font-semibold">{DAY_LABEL[day]}</span>

              <div className="flex-1">
                {periods.length === 0 ? (
                  <span className="muted inline-block pt-1.5 text-sm">Closed</span>
                ) : (
                  <ul className="space-y-1.5">
                    {periods.map((p, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <label className="sr-only" htmlFor={`${day}-open-${i}`}>{DAY_LABEL[day]} opens</label>
                        <input
                          id={`${day}-open-${i}`}
                          type="time"
                          className="input w-32"
                          value={p.open_time}
                          onChange={(e) => update(day, periods.map((q, j) => (j === i ? { ...q, open_time: e.target.value } : q)))}
                        />
                        <span className="muted text-sm">to</span>
                        <label className="sr-only" htmlFor={`${day}-close-${i}`}>{DAY_LABEL[day]} closes</label>
                        <input
                          id={`${day}-close-${i}`}
                          type="time"
                          className="input w-32"
                          value={p.close_time}
                          onChange={(e) => update(day, periods.map((q, j) => (j === i ? { ...q, close_time: e.target.value } : q)))}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => update(day, periods.filter((_, j) => j !== i))}
                          aria-label={`Remove this period on ${DAY_LABEL[day]}`}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <button
                type="button"
                className="btn btn-ghost btn-sm shrink-0"
                onClick={() => update(day, [...periods, { open_time: '09:00', close_time: '17:00' }])}
              >
                Add hours
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending}
          onClick={() => {
            setMessage(null);
            const rows = DAYS.flatMap((day) =>
              week[day].map((p) => ({
                day,
                open_time: p.open_time,
                close_time: p.close_time,
                // An end earlier than the start means it runs past midnight.
                closes_next_day: p.close_time <= p.open_time,
                is_24_hours: false,
              })),
            );
            start(async () => {
              const result = await saveHours(locationId, JSON.stringify(rows));
              setMessage(result.ok ? 'Hours saved.' : (result.error ?? 'Could not save.'));
            });
          }}
        >
          {pending ? 'Saving…' : 'Save hours'}
        </button>
        {message ? <span className="text-sm">{message}</span> : null}
      </div>
    </div>
  );
}
