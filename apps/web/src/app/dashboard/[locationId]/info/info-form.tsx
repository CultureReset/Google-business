'use client';
import { useState, useTransition } from 'react';
import { ActionForm } from '@/components/dashboard/action-controls';
import { updateBusinessInfo, setPrimaryCategory } from '../actions';

interface Location {
  name: string; description: string | null; primary_phone: string | null;
  website_url: string | null; appointment_url: string | null;
  address_line1: string | null; locality: string | null;
  administrative_area: string | null; postal_code: string | null;
  opening_date: string | null; timezone: string;
}

export function InfoForm({
  locationId, location, categories, primaryCategoryId,
}: {
  locationId: string;
  location: Location;
  categories: { id: string; display_name: string; parent_id: string | null }[];
  primaryCategoryId: string | null;
}) {
  const [category, setCategory] = useState(primaryCategoryId ?? '');
  const [, start] = useTransition();

  return (
    <>
      <div className="mb-5">
        <label className="label" htmlFor="category">Primary category</label>
        <select
          id="category"
          className="select max-w-sm"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            start(() => setPrimaryCategory(locationId, e.target.value).then(() => undefined));
          }}
        >
          <option value="" disabled>Choose a category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.parent_id ? `— ${c.display_name}` : c.display_name}</option>
          ))}
        </select>
        <p className="hint">This decides which extra sections you get, such as a menu editor.</p>
      </div>

      <ActionForm run={(form) => updateBusinessInfo(locationId, form)} submitLabel="Save changes">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="name">Business name</label>
            <input id="name" name="name" className="input" defaultValue={location.name} required />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="description">Description</label>
            <textarea id="description" name="description" className="textarea" rows={4} maxLength={750} defaultValue={location.description ?? ''} />
            <p className="hint">Up to 750 characters. This shows as “From the business”.</p>
          </div>

          <div>
            <label className="label" htmlFor="primary_phone">Phone</label>
            <input id="primary_phone" name="primary_phone" className="input" defaultValue={location.primary_phone ?? ''} />
          </div>
          <div>
            <label className="label" htmlFor="website_url">Website</label>
            <input id="website_url" name="website_url" type="url" className="input" defaultValue={location.website_url ?? ''} />
          </div>
          <div>
            <label className="label" htmlFor="appointment_url">Booking link</label>
            <input id="appointment_url" name="appointment_url" type="url" className="input" defaultValue={location.appointment_url ?? ''} />
          </div>
          <div>
            <label className="label" htmlFor="opening_date">Opening date</label>
            <input id="opening_date" name="opening_date" type="date" className="input" defaultValue={location.opening_date ?? ''} />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="address_line1">Street address</label>
            <input id="address_line1" name="address_line1" className="input" defaultValue={location.address_line1 ?? ''} />
          </div>
          <div>
            <label className="label" htmlFor="locality">City</label>
            <input id="locality" name="locality" className="input" defaultValue={location.locality ?? ''} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="administrative_area">State</label>
              <input id="administrative_area" name="administrative_area" className="input" defaultValue={location.administrative_area ?? ''} />
            </div>
            <div>
              <label className="label" htmlFor="postal_code">Postcode</label>
              <input id="postal_code" name="postal_code" className="input" defaultValue={location.postal_code ?? ''} />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="timezone">Timezone</label>
            <input id="timezone" name="timezone" className="input max-w-xs" defaultValue={location.timezone} />
            <p className="hint">Used to decide whether you are open right now.</p>
          </div>
        </div>
      </ActionForm>
    </>
  );
}
