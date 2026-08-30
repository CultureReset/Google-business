'use client';
import { Chip } from '@/components/ui';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveServiceCategory, deleteServiceCategory, addSuggestedService } from '../settings-actions';

interface Group { id: string; name: string }
interface Suggested { id: string; name: string }

/**
 * Service groups, plus the services this business's category suggests. Ticking
 * a suggestion is one click, which is the difference between a merchant listing
 * three services and listing fifteen.
 */
export function ServiceStructure({
  locationId, groups, suggested, existingNames,
}: {
  locationId: string; groups: Group[]; suggested: Suggested[]; existingNames: string[];
}) {
  const taken = new Set(existingNames.map((n) => n.toLowerCase()));
  const available = suggested.filter((s) => !taken.has(s.name.toLowerCase()));

  return (
    <div className="space-y-6">
      {available.length > 0 ? (
        <div>
          <h3 className="section-title mb-1">Suggested for your category</h3>
          <p className="muted mb-3 text-sm">Tap to add. You can set a price afterwards.</p>
          <div className="flex flex-wrap gap-1.5">
            {available.map((s) => (
              <ActionButton
                key={s.id}
                className="chip hover:bg-[var(--color-surface-3)]"
                run={() => addSuggestedService(locationId, s.name)}
              >
                + {s.name}
              </ActionButton>
            ))}
          </div>
        </div>
      ) : null}

      <div className={available.length > 0 ? 'border-t border-[var(--color-line)] pt-5' : ''}>
        <h3 className="section-title mb-1">Groups</h3>
        <p className="muted mb-3 text-sm">Headings the services sit under on your profile.</p>
        {groups.length > 0 ? (
          <ul className="mb-3 flex flex-wrap gap-2">
            {groups.map((g) => (
              <li key={g.id} className="flex items-center gap-1">
                <Chip>{g.name}</Chip>
                <ActionButton className="btn btn-ghost btn-sm px-1" run={() => deleteServiceCategory(locationId, g.id)}>×</ActionButton>
              </li>
            ))}
          </ul>
        ) : null}
        <ActionForm run={(form) => saveServiceCategory(locationId, form)} submitLabel="Add group" resetOnSuccess>
          <label className="sr-only" htmlFor="sg-name">Group name</label>
          <input id="sg-name" name="name" className="input max-w-xs" placeholder="Preventive" required />
        </ActionForm>
      </div>
    </div>
  );
}
