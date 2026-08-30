'use client';
import { formatCount } from '@gbp/core';

/**
 * Magnitude across named things -- top search terms, where directions start.
 * Horizontal because the labels are words, and the label is always visible so
 * identity never depends on colour.
 */
export function RankedBars({
  rows, valueLabel, max: maxOverride, limit = 10,
}: {
  rows: { label: string; value: number }[];
  valueLabel: string;
  max?: number;
  limit?: number;
}) {
  const shown = rows.slice(0, limit);
  const max = maxOverride ?? Math.max(1, ...shown.map((r) => r.value));

  if (shown.length === 0) {
    return <p className="muted px-5 py-6 text-sm">Not enough data yet.</p>;
  }

  return (
    <ol className="space-y-2.5">
      {shown.map((r, i) => (
        <li key={`${r.label}-${i}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{r.label}</span>
            <span className="shrink-0 font-semibold tabular-nums">{formatCount(r.value)}</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-3)]">
            <div
              className="h-full rounded-full"
              style={{ width: `${(r.value / max) * 100}%`, background: 'var(--series-1)' }}
              role="img"
              aria-label={`${r.label}: ${r.value} ${valueLabel}`}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}
