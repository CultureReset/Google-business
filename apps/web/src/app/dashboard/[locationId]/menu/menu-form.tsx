'use client';
import { commerce } from '@gbp/core';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveMenuItem, deleteMenuItem } from '../actions';

export function MenuItemForm({ locationId, sections }: { locationId: string; sections: { id: string; name: string }[] }) {
  return (
    <ActionForm run={(form) => saveMenuItem(locationId, form)} submitLabel="Add dish" resetOnSuccess>
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="m-section">Section</label>
          <select id="m-section" name="section_id" className="select" required>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="m-name">Name</label>
          <input id="m-name" name="name" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="m-desc">Description</label>
          <textarea id="m-desc" name="description" className="textarea" rows={2} />
        </div>
        <div>
          <label className="label" htmlFor="m-price">Price</label>
          <input id="m-price" name="price" type="number" step="0.01" min="0" className="input" />
        </div>
        <fieldset>
          <legend className="label">Dietary</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {Object.entries(commerce.DIETARY_LABEL).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="dietary" value={value} className="h-4 w-4 accent-[var(--color-accent)]" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </ActionForm>
  );
}

export function MenuItemActions({ locationId, itemId }: { locationId: string; itemId: string }) {
  return (
    <ActionButton
      className="btn btn-ghost btn-sm text-[var(--color-danger)]"
      confirm="Remove this dish from the menu?"
      run={() => deleteMenuItem(locationId, itemId)}
    >
      Remove
    </ActionButton>
  );
}
