'use client';
import { useState } from 'react';
import { listing } from '@gbp/core';
import { Chip } from '@/components/ui';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { updateBusinessInfo } from '../actions';
import { saveAdvanced, addServiceArea, removeServiceArea } from '../listing-actions';

interface Location {
  address_line1: string | null; address_line2: string | null;
  locality: string | null; administrative_area: string | null;
  postal_code: string | null; country_code: string;
  latitude: number | null; longitude: number | null;
  business_model: string; address_hidden: boolean; store_code: string | null;
  additional_phones: string[];
}
interface Area { id: string; place_name: string | null; place_type: string }

const MODELS = [
  { id: 'storefront', label: 'Customers come to me', hint: 'A shop, restaurant or office people visit.' },
  { id: 'service_area', label: 'I go to customers', hint: 'A plumber, mobile groomer or delivery-only kitchen.' },
  { id: 'hybrid', label: 'Both', hint: 'A storefront that also travels out.' },
] as const;

export function LocationEditor({
  locationId, location, serviceAreas,
}: {
  locationId: string; location: Location; serviceAreas: Area[];
}) {
  const [model, setModel] = useState(location.business_model);
  const [hidden, setHidden] = useState(location.address_hidden);
  const [newArea, setNewArea] = useState('');
  const [areaType, setAreaType] = useState('locality');

  const needsAddress = model !== 'service_area' || !hidden;
  const showsAreas = model !== 'storefront';

  return (
    <div className="space-y-7">
      <div>
        <span className="label">How do customers reach you?</span>
        <div className="grid gap-2 sm:grid-cols-3">
          {MODELS.map((m) => (
            <label
              key={m.id}
              className={`cursor-pointer rounded-[10px] border p-3 transition-colors ${
                model === m.id ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]' : 'border-[var(--color-line)] hover:bg-[var(--color-surface-2)]'
              }`}
            >
              <input
                type="radio"
                name="model-choice"
                className="sr-only"
                checked={model === m.id}
                onChange={() => setModel(m.id)}
              />
              <span className="block text-sm font-semibold">{m.label}</span>
              <span className="muted block text-xs">{m.hint}</span>
            </label>
          ))}
        </div>
      </div>

      {needsAddress ? (
        <ActionForm run={(form) => updateBusinessInfo(locationId, form)} submitLabel="Save address">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="address_line1">Street address</label>
              <input id="address_line1" name="address_line1" className="input" defaultValue={location.address_line1 ?? ''} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="address_line2">Unit, suite or floor</label>
              <input id="address_line2" name="address_line2" className="input" defaultValue={location.address_line2 ?? ''} />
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
            <div>
              <label className="label" htmlFor="country_code">Country</label>
              <input id="country_code" name="country_code" className="input" maxLength={2} defaultValue={location.country_code} />
            </div>
          </div>
        </ActionForm>
      ) : (
        <p className="muted rounded-[10px] bg-[var(--color-surface-2)] p-3 text-sm">
          Your address is hidden, so customers see only the areas you cover.
        </p>
      )}

      <div className="border-t border-[var(--color-line)] pt-6">
        <ActionForm run={(form) => saveAdvanced(locationId, form)} submitLabel="Save location settings">
          <input type="hidden" name="business_model" value={model} />
          <input type="hidden" name="store_code" value={location.store_code ?? ''} />
          <input type="hidden" name="additional_phones" value={location.additional_phones.join(', ')} />

          {model !== 'storefront' ? (
            <label className="mb-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="address_hidden"
                className="h-4 w-4 accent-[var(--color-accent)]"
                checked={hidden}
                onChange={(e) => setHidden(e.target.checked)}
              />
              Hide my address from customers
            </label>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="latitude">Map pin latitude</label>
              <input id="latitude" name="latitude" type="number" step="0.0000001" className="input" defaultValue={location.latitude ?? ''} />
            </div>
            <div>
              <label className="label" htmlFor="longitude">Map pin longitude</label>
              <input id="longitude" name="longitude" type="number" step="0.0000001" className="input" defaultValue={location.longitude ?? ''} />
            </div>
          </div>
          <p className="hint">
            Adjust these if the marker sits in the wrong place — a pin on the wrong side of a
            building sends people to the wrong door.
          </p>
        </ActionForm>
      </div>

      {showsAreas ? (
        <div className="border-t border-[var(--color-line)] pt-6">
          <h3 className="section-title mb-1">Service areas</h3>
          <p className="muted mb-3 text-sm">
            The places you travel to. {serviceAreas.length} of {listing.MAX_SERVICE_AREAS} used.
          </p>

          {serviceAreas.length > 0 ? (
            <ul className="mb-3 flex flex-wrap gap-2">
              {serviceAreas.map((a) => (
                <li key={a.id} className="flex items-center gap-1">
                  <Chip>{a.place_name}</Chip>
                  <ActionButton className="btn btn-ghost btn-sm px-1" run={() => removeServiceArea(locationId, a.id)}>×</ActionButton>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="new-area">Add an area</label>
            <input
              id="new-area"
              className="input max-w-xs"
              value={newArea}
              placeholder="Austin, TX or 78704"
              onChange={(e) => setNewArea(e.target.value)}
            />
            <label className="sr-only" htmlFor="area-type">Area type</label>
            <select id="area-type" className="select max-w-40" value={areaType} onChange={(e) => setAreaType(e.target.value)}>
              <option value="locality">City</option>
              <option value="postal_code">Postcode</option>
              <option value="region">Region</option>
            </select>
            <ActionButton
              className="btn btn-secondary"
              run={async () => {
                const result = await addServiceArea(locationId, newArea, areaType);
                if (result.ok) setNewArea('');
                return result;
              }}
            >
              Add area
            </ActionButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
