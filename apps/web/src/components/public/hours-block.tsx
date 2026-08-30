'use client';
import { useState } from 'react';
import { getOpenState, weekRows, HOURS_KIND_LABEL, type BusinessHour, type SpecialHour, type HoursKind } from '@gbp/core';
import { Icon } from '@/components/ui/icon';

/**
 * The open/closed line plus the expandable week. Rendered on the client so the
 * state reflects the visitor's actual "now", not build time.
 */
export function HoursBlock({
  hours,
  specials,
  timezone,
  defaultOpen = false,
}: {
  hours: BusinessHour[];
  specials: SpecialHour[];
  timezone: string;
  defaultOpen?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const state = getOpenState(hours, specials, timezone);
  const rows = weekRows(hours, timezone);

  // "More hours" -- kitchen, delivery, happy hour and so on.
  const extraKinds = [...new Set(hours.map((h) => h.kind))].filter((k) => k !== 'regular') as HoursKind[];

  if (hours.length === 0) {
    return <p className="muted text-sm">Hours not set</p>;
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2 text-left text-sm"
      >
        <Icon name="clock" size={17} className="text-[var(--color-ink-3)]" />
        <span className={`font-semibold ${state.isOpen ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
          {state.isOpen ? 'Open' : 'Closed'}
        </span>
        <span className="muted">· {state.label}</span>
        {state.closingSoon ? <span className="chip chip-warning ml-1">Closing soon</span> : null}
        <Icon
          name="chevron"
          size={15}
          className={`ml-auto text-[var(--color-ink-3)] transition-transform ${expanded ? 'rotate-90' : ''}`}
        />
      </button>

      {expanded ? (
        <>
          <table className="mt-3 w-full text-sm">
            <tbody>
              {rows.map((r) => (
                <tr key={r.day} className={r.isToday ? 'font-semibold' : ''}>
                  <th scope="row" className="py-1 pr-4 text-left font-inherit">{r.label}</th>
                  <td className={`py-1 text-right ${r.isClosed ? 'text-[var(--color-ink-3)]' : ''}`}>{r.text}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {extraKinds.map((kind) => (
            <div key={kind} className="mt-4 border-t border-[var(--color-line)] pt-3">
              <p className="muted mb-1.5 text-xs font-bold uppercase tracking-wide">{HOURS_KIND_LABEL[kind]}</p>
              <table className="w-full text-sm">
                <tbody>
                  {weekRows(hours, timezone, new Date(), kind).map((r) => (
                    <tr key={r.day}>
                      <th scope="row" className="py-0.5 pr-4 text-left font-normal">{r.label}</th>
                      <td className={`py-0.5 text-right ${r.isClosed ? 'text-[var(--color-ink-3)]' : ''}`}>{r.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
}
