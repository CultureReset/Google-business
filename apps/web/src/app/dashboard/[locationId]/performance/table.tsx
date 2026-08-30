'use client';
import { useState } from 'react';
import { formatCount } from '@gbp/core';

/**
 * The table view behind every chart. Required relief for the palette's
 * light-mode contrast warning, and the fastest way to read an exact number.
 */
export function MetricTable({ rows, columns }: { rows: { date: string; values: number[] }[]; columns: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-4 border-t border-[var(--color-line)] pt-3">
      <button type="button" className="btn btn-ghost btn-sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide the numbers' : 'Show the numbers'}
      </button>
      {open ? (
        <div className="scroll-x mt-3 max-h-80 overflow-y-auto">
          <table className="w-full min-w-max text-sm">
            <thead className="sticky top-0 bg-[var(--color-surface)]">
              <tr className="border-b border-[var(--color-line)]">
                <th scope="col" className="py-2 pr-4 text-left font-semibold">Date</th>
                {columns.map((c) => (
                  <th key={c} scope="col" className="py-2 pl-4 text-right font-semibold">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.date} className="border-b border-[var(--color-line)] last:border-0">
                  <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                    {new Date(`${r.date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </th>
                  {r.values.map((v, i) => (
                    <td key={i} className="py-1.5 pl-4 text-right tabular-nums">{formatCount(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
