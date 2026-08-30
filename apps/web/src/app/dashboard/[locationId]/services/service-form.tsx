'use client';
import { useState } from 'react';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveService, deleteService } from '../actions';

export function ServiceForm({ locationId, groups = [] }: { locationId: string; groups?: { id: string; name: string }[] }) {
  const [priceType, setPriceType] = useState('no_price');
  return (
    <ActionForm run={(form) => saveService(locationId, form)} submitLabel="Add service" resetOnSuccess>
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="s-name">Name</label>
          <input id="s-name" name="name" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="s-desc">Description</label>
          <textarea id="s-desc" name="description" className="textarea" rows={3} />
        </div>
        {groups.length > 0 ? (
          <div>
            <label className="label" htmlFor="s-group">Group</label>
            <select id="s-group" name="service_category_id" className="select">
              <option value="">Ungrouped</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="s-ptype">Price</label>
            <select id="s-ptype" name="price_type" className="select" value={priceType} onChange={(e) => setPriceType(e.target.value)}>
              <option value="no_price">Not shown</option>
              <option value="fixed">Exact</option>
              <option value="from">From</option>
              <option value="hourly">Hourly</option>
              <option value="free">Free</option>
              <option value="call">Call for pricing</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="s-duration">Minutes</label>
            <input id="s-duration" name="duration" type="number" min="5" step="5" className="input" />
          </div>
        </div>
        {['fixed', 'from', 'hourly'].includes(priceType) ? (
          <div>
            <label className="label" htmlFor="s-price">Amount</label>
            <input id="s-price" name="price" type="number" step="0.01" min="0" className="input" required />
          </div>
        ) : null}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="is_bookable" className="h-4 w-4 accent-[var(--color-accent)]" />
          Customers can book this online
        </label>
      </div>
    </ActionForm>
  );
}

export function ServiceRowActions({ locationId, serviceId }: { locationId: string; serviceId: string }) {
  return (
    <ActionButton
      className="btn btn-ghost btn-sm shrink-0 text-[var(--color-danger)]"
      confirm="Delete this service?"
      run={() => deleteService(locationId, serviceId)}
    >
      Delete
    </ActionButton>
  );
}
