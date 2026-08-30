'use client';
import { useState, useTransition } from 'react';
import { listing } from '@gbp/core';
import { Chip } from '@/components/ui';
import { ActionButton } from '@/components/dashboard/action-controls';
import { setPrimaryCategory } from '../actions';
import { addCategory, removeCategory } from '../listing-actions';

interface Category { id: string; display_name: string; parent_id: string | null }
interface Selected { category_id: string; is_primary: boolean; categories: { display_name: string } | null }

/** One primary category, plus up to nine more. */
export function CategoryEditor({
  locationId, allCategories, selected, primaryCategoryId,
}: {
  locationId: string;
  allCategories: Category[];
  selected: Selected[];
  primaryCategoryId: string | null;
}) {
  const [primary, setPrimary] = useState(primaryCategoryId ?? '');
  const [toAdd, setToAdd] = useState('');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const additional = selected.filter((c) => !c.is_primary);
  const chosen = new Set(selected.map((c) => c.category_id));
  const remaining = allCategories.filter((c) => !chosen.has(c.id));
  const atLimit = additional.length >= listing.MAX_ADDITIONAL_CATEGORIES;

  return (
    <div className="space-y-5">
      <div>
        <label className="label" htmlFor="primary-category">Primary category</label>
        <select
          id="primary-category"
          className="select max-w-sm"
          value={primary}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.value;
            setPrimary(next);
            start(async () => {
              const result = await setPrimaryCategory(locationId, next);
              if (!result.ok) setError(result.error ?? null);
            });
          }}
        >
          <option value="" disabled>Choose a category</option>
          {allCategories.map((c) => (
            <option key={c.id} value={c.id}>{c.parent_id ? `— ${c.display_name}` : c.display_name}</option>
          ))}
        </select>
        <p className="hint">The single most important field on the listing.</p>
      </div>

      <div>
        <span className="label">Additional categories</span>
        {additional.length === 0 ? (
          <p className="muted text-sm">None yet. These broaden what you can be found for.</p>
        ) : (
          <ul className="mb-3 flex flex-wrap gap-2">
            {additional.map((c) => (
              <li key={c.category_id} className="flex items-center gap-1">
                <Chip>{c.categories?.display_name}</Chip>
                <ActionButton
                  className="btn btn-ghost btn-sm px-1"
                  run={() => removeCategory(locationId, c.category_id)}
                >
                  ×
                </ActionButton>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="add-category">Add a category</label>
          <select
            id="add-category"
            className="select max-w-xs"
            value={toAdd}
            disabled={atLimit}
            onChange={(e) => setToAdd(e.target.value)}
          >
            <option value="">Choose a category to add…</option>
            {remaining.map((c) => (
              <option key={c.id} value={c.id}>{c.parent_id ? `— ${c.display_name}` : c.display_name}</option>
            ))}
          </select>
          <ActionButton
            className="btn btn-secondary"
            run={async () => {
              const result = await addCategory(locationId, toAdd);
              if (result.ok) setToAdd('');
              return result;
            }}
          >
            Add
          </ActionButton>
        </div>
        <p className="hint">
          {additional.length} of {listing.MAX_ADDITIONAL_CATEGORIES} used.
          {atLimit ? ' Remove one before adding another.' : ''}
        </p>
      </div>

      {error ? <p role="alert" className="text-sm text-[var(--color-danger)]">{error}</p> : null}
    </div>
  );
}
