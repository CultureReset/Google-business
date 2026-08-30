'use client';
import { ActionForm } from '@/components/dashboard/action-controls';
import { updateBusinessInfo } from '../actions';

interface Location {
  name: string;
  description: string | null;
  opening_date: string | null;
  timezone: string;
}

export function InfoForm({ locationId, location }: { locationId: string; location: Location }) {
  return (
    <ActionForm run={(form) => updateBusinessInfo(locationId, form)} submitLabel="Save changes">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="name">Business name</label>
          <input id="name" name="name" className="input" defaultValue={location.name} required maxLength={100} />
          <p className="hint">Use the name on your signage. Adding extra keywords risks suspension.</p>
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" name="description" className="textarea" rows={5} maxLength={750} defaultValue={location.description ?? ''} />
          <p className="hint">Up to 750 characters. This shows as “From the business”.</p>
        </div>

        <div>
          <label className="label" htmlFor="opening_date">Opening date</label>
          <input id="opening_date" name="opening_date" type="date" className="input" defaultValue={location.opening_date ?? ''} />
          <p className="hint">Renders as “Opened in 2014”.</p>
        </div>

        <div>
          <label className="label" htmlFor="timezone">Timezone</label>
          <input id="timezone" name="timezone" className="input" defaultValue={location.timezone} />
          <p className="hint">Decides whether you show as open right now.</p>
        </div>
      </div>
    </ActionForm>
  );
}
