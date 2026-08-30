'use client';
import { useState } from 'react';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveProduct, deleteProduct } from '../actions';

export function ProductForm({ locationId, collections }: { locationId: string; collections: { id: string; name: string }[] }) {
  const [priceType, setPriceType] = useState('fixed');
  return (
    <ActionForm run={(form) => saveProduct(locationId, form)} submitLabel="Add product" resetOnSuccess>
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="p-name">Name</label>
          <input id="p-name" name="name" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="p-desc">Description</label>
          <textarea id="p-desc" name="description" className="textarea" rows={3} />
        </div>
        {collections.length > 0 ? (
          <div>
            <label className="label" htmlFor="p-coll">Collection</label>
            <select id="p-coll" name="collection_id" className="select">
              <option value="">None</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        ) : null}
        <div>
          <label className="label" htmlFor="p-ptype">Price</label>
          <select id="p-ptype" name="price_type" className="select" value={priceType} onChange={(e) => setPriceType(e.target.value)}>
            <option value="fixed">Exact price</option>
            <option value="from">From</option>
            <option value="range">A range</option>
            <option value="no_price">Do not show a price</option>
          </select>
        </div>
        {priceType !== 'no_price' ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="p-price">{priceType === 'range' ? 'Lowest' : 'Amount'}</label>
              <input id="p-price" name="price" type="number" step="0.01" min="0" className="input" required />
            </div>
            {priceType === 'range' ? (
              <div>
                <label className="label" htmlFor="p-pmax">Highest</label>
                <input id="p-pmax" name="price_max" type="number" step="0.01" min="0" className="input" required />
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="p-cta">Button text</label>
            <input id="p-cta" name="cta_label" className="input" placeholder="Buy online" />
          </div>
          <div>
            <label className="label" htmlFor="p-ctaurl">Button link</label>
            <input id="p-ctaurl" name="cta_url" type="url" className="input" placeholder="https://" />
          </div>
        </div>
      </div>
    </ActionForm>
  );
}

export function ProductRowActions({ locationId, productId }: { locationId: string; productId: string }) {
  return (
    <ActionButton
      className="btn btn-ghost btn-sm shrink-0 text-[var(--color-danger)]"
      confirm="Delete this product?"
      run={() => deleteProduct(locationId, productId)}
    >
      Delete
    </ActionButton>
  );
}
