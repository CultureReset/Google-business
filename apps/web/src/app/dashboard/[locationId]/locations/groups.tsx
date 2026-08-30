'use client';
import { useTransition } from 'react';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveGroup, deleteGroup, assignToGroup } from '../settings-actions';

interface Group { id: string; name: string; description: string | null }
interface Location { id: string; name: string; group_id: string | null }

/** Folders for chains. Useful once an account has more than a handful of listings. */
export function Groups({
  locationId, accountId, groups, locations,
}: {
  locationId: string; accountId: string; groups: Group[]; locations: Location[];
}) {
  const [, start] = useTransition();

  return (
    <div className="space-y-6">
      {groups.length > 0 ? (
        <ul className="divide-y divide-[var(--color-line)]">
          {groups.map((g) => (
            <li key={g.id} className="flex items-start gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{g.name}</p>
                {g.description ? <p className="muted text-sm">{g.description}</p> : null}
                <p className="muted text-xs">
                  {locations.filter((l) => l.group_id === g.id).length} in this group
                </p>
              </div>
              <ActionButton
                className="btn btn-ghost btn-sm text-[var(--color-danger)]"
                confirm="Delete this group? Its locations become ungrouped."
                run={() => deleteGroup(locationId, g.id)}
              >
                Delete
              </ActionButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted text-sm">No groups yet.</p>
      )}

      <ActionForm run={(form) => saveGroup(locationId, accountId, form)} submitLabel="Add group" resetOnSuccess>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="g-name">Group name</label>
            <input id="g-name" name="name" className="input" placeholder="West Coast stores" required />
          </div>
          <div>
            <label className="label" htmlFor="g-desc">Description (optional)</label>
            <input id="g-desc" name="description" className="input" />
          </div>
        </div>
      </ActionForm>

      {groups.length > 0 ? (
        <div className="border-t border-[var(--color-line)] pt-5">
          <h3 className="section-title mb-3">Which group each location is in</h3>
          <ul className="space-y-2">
            {locations.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-sm">{l.name}</span>
                <label className="sr-only" htmlFor={`group-${l.id}`}>Group for {l.name}</label>
                <select
                  id={`group-${l.id}`}
                  className="select h-8 w-48 py-0 text-sm"
                  defaultValue={l.group_id ?? ''}
                  onChange={(e) => start(() => assignToGroup(locationId, l.id, e.target.value || null).then(() => undefined))}
                >
                  <option value="">Ungrouped</option>
                  {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
