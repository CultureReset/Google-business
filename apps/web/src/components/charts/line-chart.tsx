'use client';
import { useId, useMemo, useState } from 'react';
import { formatCount } from '@gbp/core';

export interface Series {
  key: string;
  label: string;
  /** Slot 1-5 from the validated categorical order. Assigned by identity, never by rank. */
  slot: 1 | 2 | 3 | 4 | 5;
  points: { date: string; value: number }[];
}

/**
 * Multi-series line chart with a crosshair tooltip.
 *
 * One y-axis only, recessive grid, 2px strokes, markers only where the reader
 * is pointing. The legend carries each series' total, which is also the relief
 * the palette's light-mode contrast warning requires.
 */
export function LineChart({
  series, height = 260, valueLabel = 'Total',
}: {
  series: Series[];
  height?: number;
  valueLabel?: string;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);

  const dates = series[0]?.points.map((p) => p.date) ?? [];
  const max = useMemo(
    () => Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.value))),
    [series],
  );

  const W = 800;
  const H = height;
  const PAD = { top: 16, right: 16, bottom: 28, left: 44 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const x = (i: number) => PAD.left + (dates.length <= 1 ? plotW / 2 : (i / (dates.length - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;

  // Four gridlines is enough to read a value without becoming furniture.
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));

  const totals = series.map((s) => s.points.reduce((n, p) => n + p.value, 0));

  return (
    <figure className="m-0">
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          style={{ height }}
          role="img"
          aria-label={`${valueLabel} over time: ${series.map((s, i) => `${s.label} ${formatCount(totals[i] ?? 0)}`).join(', ')}`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * W;
            const i = Math.round(((px - PAD.left) / plotW) * (dates.length - 1));
            setHover(Math.max(0, Math.min(dates.length - 1, i)));
          }}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-ink-3)">
                {formatCount(t, true)}
              </text>
            </g>
          ))}

          {dates.length > 0 ? (
            <>
              <text x={PAD.left} y={H - 8} fontSize={11} fill="var(--color-ink-3)">{shortDate(dates[0]!)}</text>
              <text x={W - PAD.right} y={H - 8} fontSize={11} textAnchor="end" fill="var(--color-ink-3)">
                {shortDate(dates[dates.length - 1]!)}
              </text>
            </>
          ) : null}

          {hover !== null ? (
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--color-line-strong)" strokeWidth={1} strokeDasharray="3 3" />
          ) : null}

          {series.map((s) => (
            <path
              key={s.key}
              d={s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.value)}`).join(' ')}
              fill="none"
              stroke={`var(--series-${s.slot})`}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {/* Markers only under the cursor: a dot on every point is noise. */}
          {hover !== null
            ? series.map((s) => {
                const p = s.points[hover];
                if (!p) return null;
                return (
                  <circle
                    key={s.key}
                    cx={x(hover)}
                    cy={y(p.value)}
                    r={4.5}
                    fill={`var(--series-${s.slot})`}
                    stroke="var(--color-surface)"
                    strokeWidth={2}
                  />
                );
              })
            : null}
        </svg>

        {hover !== null && dates[hover] ? (
          <div
            className="card pointer-events-none absolute top-2 z-10 min-w-40 p-2.5 text-xs shadow-[var(--shadow-pop)]"
            style={{ left: `min(calc(100% - 11rem), ${(x(hover) / W) * 100}%)` }}
            role="status"
          >
            <p className="font-semibold">{longDate(dates[hover]!)}</p>
            <ul className="mt-1.5 space-y-0.5">
              {series.map((s) => (
                <li key={s.key} className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--series-${s.slot})` }} />
                  <span className="muted flex-1">{s.label}</span>
                  <span className="font-semibold tabular-nums">{formatCount(s.points[hover]?.value ?? 0)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {series.length > 1 ? (
        <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
          {series.map((s, i) => (
            <span key={s.key} className="flex items-center gap-1.5 text-sm">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--series-${s.slot})` }} />
              <span className="muted">{s.label}</span>
              <span className="font-semibold tabular-nums">{formatCount(totals[i] ?? 0)}</span>
            </span>
          ))}
        </figcaption>
      ) : null}
    </figure>
  );
}

function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function longDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
