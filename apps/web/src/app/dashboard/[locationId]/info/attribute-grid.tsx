'use client';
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
  const groups = new Map<string, Attribute[]>();
  for (const a of attributes) groups.set(a.group_name, [...(groups.get(a.group_name) ?? []), a]);

  return (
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
    </div>
  );
}
