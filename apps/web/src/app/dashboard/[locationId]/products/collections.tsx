'use client';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveCollection, deleteCollection } from '../settings-actions';

interface Collection { id: string; name: string; description: string | null; products: unknown[] }

/** The groups products sit in on the public profile. */
export function Collections({ locationId, collections }: { locationId: string; collections: Collection[] }) {
  return (
    <div className="space-y-4">
      {collections.length > 0 ? (
        <ul className="divide-y divide-[var(--color-line)]">
          {collections.map((c) => (
            <li key={c.id} className="flex items-start gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{c.name}</p>
                {c.description ? <p className="muted text-sm">{c.description}</p> : null}
                <p className="muted text-xs">{c.products.length} {c.products.length === 1 ? 'product' : 'products'}</p>
              </div>
              <ActionButton
                className="btn btn-ghost btn-sm text-[var(--color-danger)]"
                confirm="Delete this collection? Its products stay, but become ungrouped."
                run={() => deleteCollection(locationId, c.id)}
              >
                Delete
              </ActionButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted text-sm">No collections yet. Products show as one flat list until you add some.</p>
      )}

      <div className="border-t border-[var(--color-line)] pt-4">
        <ActionForm run={(form) => saveCollection(locationId, form)} submitLabel="Add collection" resetOnSuccess>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="c-name">Name</label>
              <input id="c-name" name="name" className="input" placeholder="Coffee beans" required />
            </div>
            <div>
              <label className="label" htmlFor="c-desc">Description (optional)</label>
              <input id="c-desc" name="description" className="input" />
            </div>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
