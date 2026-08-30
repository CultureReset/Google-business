'use client';
import { useState } from 'react';
import { formatCount } from '@gbp/core';

/**
 * Vertical bars for a fixed set of buckets -- calls by hour of day.
 * 4px rounded ends anchored to the baseline, a 2px surface gap between bars.
 */
export function BarChart({
  bars, height = 180,
}: {
  /** `label` is already display-ready: a Server Component cannot hand a
   *  formatter across the boundary, so formatting happens before this point. */
  bars: { label: string; value: number }[];
  height?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...bars.map((b) => b.value));

  return (
    <figure className="m-0">
      <div className="flex items-end gap-[2px]" style={{ height }} onMouseLeave={() => setHover(null)}>
        {bars.map((b, i) => (
          <button
            key={b.label}
            type="button"
            className="group relative flex-1 rounded-t-[4px] transition-colors"
            style={{
              height: `${Math.max(2, (b.value / max) * 100)}%`,
              background: hover === i ? 'var(--color-accent-hover)' : 'var(--series-1)',
            }}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            aria-label={`${b.label}: ${b.value}`}
          >
            {hover === i ? (
              <span className="card pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap px-2 py-1 text-xs shadow-[var(--shadow-pop)]">
                <strong className="tabular-nums">{formatCount(b.value)}</strong>
                <span className="muted"> · {b.label}</span>
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <figcaption className="muted mt-2 flex justify-between text-xs">
        <span>{bars[0]?.label}</span>
        <span>{bars[bars.length - 1]?.label}</span>
      </figcaption>
    </figure>
  );
}
