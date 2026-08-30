'use client';
import { useMemo, useState } from 'react';
import { ToggleRow } from '@/components/dashboard/action-controls';
import { toggleAttribute } from '../actions';

interface Attribute { id: string; key: string; group_name: string; display_name: string; is_highlight: boolean }

export function AttributeGrid({
  locationId, attributes, enabled,
}: {
  locationId: string;
  attributes: Attribute[];
  enabled: Set<string>;
}) {
  const [query, setQuery] = useState('');
  const [onlySet, setOnlySet] = useState(false);

  // Seventeen groups and 120-odd attributes is too many to scan, so the filter
  // is part of the design rather than an extra.
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, Attribute[]>();
    for (const a of attributes) {
      if (q && !a.display_name.toLowerCase().includes(q) && !a.group_name.toLowerCase().includes(q)) continue;
      if (onlySet && !enabled.has(a.id)) continue;
      map.set(a.group_name, [...(map.get(a.group_name) ?? []), a]);
    }
    return map;
  }, [attributes, query, onlySet, enabled]);

  return (
    <>
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <label className="sr-only" htmlFor="attr-search">Search attributes</label>
      <input
        id="attr-search"
        className="input max-w-xs"
        placeholder="Search attributes…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-[var(--color-accent)]" checked={onlySet} onChange={(e) => setOnlySet(e.target.checked)} />
        Only what I have turned on
      </label>
      <span className="muted text-sm">{enabled.size} set</span>
    </div>

    <div className="grid gap-6 sm:grid-cols-2">
      {[...groups.entries()].map(([group, items]) => (
        <fieldset key={group}>
          <legend className="muted mb-1.5 text-xs font-bold uppercase tracking-wide">{group}</legend>
          <div className="space-y-0.5">
            {items.map((a) => (
              <ToggleRow
                key={a.id}
                label={a.display_name}
                checked={enabled.has(a.id)}
                run={(next) => toggleAttribute(locationId, a.id, next)}
              />
            ))}
          </div>
        </fieldset>
      ))}
      {groups.size === 0 ? <p className="muted text-sm">Nothing matches that search.</p> : null}
    </div>
    </>
  );
}
