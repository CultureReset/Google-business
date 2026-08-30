'use client';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { createMenu, saveMenuSection, deleteMenuSection } from '../settings-actions';

interface Section { id: string; name: string; menu_items: unknown[] }

export function MenuStructure({
  locationId, menuId, sections,
}: {
  locationId: string; menuId: string | null; sections: Section[];
}) {
  if (!menuId) {
    return (
      <div className="space-y-3">
        <p className="muted text-sm">You do not have a menu yet.</p>
        <ActionForm run={(form) => createMenu(locationId, String(form.get('name') ?? ''))} submitLabel="Create menu">
          <label className="label" htmlFor="menu-name">Menu name</label>
          <input id="menu-name" name="name" className="input" defaultValue="Main menu" />
        </ActionForm>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {sections.length > 0 ? (
        <ul className="divide-y divide-[var(--color-line)]">
          {sections.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{s.name}</p>
                <p className="muted text-xs">{s.menu_items.length} {s.menu_items.length === 1 ? 'dish' : 'dishes'}</p>
              </div>
              <ActionButton
                className="btn btn-ghost btn-sm text-[var(--color-danger)]"
                confirm="Delete this section and everything in it?"
                run={() => deleteMenuSection(locationId, s.id)}
              >
                Delete
              </ActionButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted text-sm">No sections yet. Add one before adding dishes.</p>
      )}

      <div className="border-t border-[var(--color-line)] pt-4">
        <ActionForm run={(form) => saveMenuSection(locationId, form)} submitLabel="Add section" resetOnSuccess>
          <input type="hidden" name="menu_id" value={menuId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="ms-name">Section name</label>
              <input id="ms-name" name="name" className="input" placeholder="Espresso" required />
            </div>
            <div>
              <label className="label" htmlFor="ms-desc">Description (optional)</label>
              <input id="ms-desc" name="description" className="input" />
            </div>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
