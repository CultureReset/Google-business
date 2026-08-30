'use client';
import { useState, useTransition } from 'react';
import { listing } from '@gbp/core';
import { ActionForm } from '@/components/dashboard/action-controls';
import { updateBusinessInfo } from '../actions';
import { saveLink, saveAdvanced } from '../listing-actions';

interface Location {
  primary_phone: string | null;
  additional_phones: string[];
  website_url: string | null;
  appointment_url: string | null;
}
interface Link { id: string; kind: string; url: string }

const ORDERING_KINDS = ['menu', 'order_ahead', 'reservations', 'gift_card'] as const;

/** Phones, website, ordering links, and every social profile. */
export function LinksEditor({
  locationId, location, links,
}: {
  locationId: string; location: Location; links: Link[];
}) {
  const byKind = Object.fromEntries(links.map((l) => [l.kind, l.url]));
  const [saved, setSaved] = useState<string | null>(null);
  const [, start] = useTransition();

  const persist = (kind: string, url: string) =>
    start(async () => {
      const result = await saveLink(locationId, kind, url);
      setSaved(result.ok ? kind : null);
    });

  return (
    <div className="space-y-7">
      <ActionForm run={(form) => updateBusinessInfo(locationId, form)} submitLabel="Save contact details">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="primary_phone">Primary phone</label>
            <input id="primary_phone" name="primary_phone" className="input" defaultValue={location.primary_phone ?? ''} />
            <p className="hint">The number the Call button dials.</p>
          </div>
          <div>
            <label className="label" htmlFor="website_url">Website</label>
            <input id="website_url" name="website_url" type="url" className="input" defaultValue={location.website_url ?? ''} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="appointment_url">Booking link</label>
            <input id="appointment_url" name="appointment_url" type="url" className="input" defaultValue={location.appointment_url ?? ''} />
            <p className="hint">Shows as a Book button on your profile.</p>
          </div>
        </div>
      </ActionForm>

      <div className="border-t border-[var(--color-line)] pt-6">
        <ActionForm run={(form) => saveAdvanced(locationId, form)} submitLabel="Save extra numbers">
          <label className="label" htmlFor="additional_phones">Additional phone numbers</label>
          <input
            id="additional_phones"
            name="additional_phones"
            className="input"
            defaultValue={location.additional_phones.join(', ')}
            placeholder="+1 512-555-0143, +1 512-555-0144"
          />
          <p className="hint">Up to two more, separated by commas.</p>
          <input type="hidden" name="business_model" value="storefront" />
        </ActionForm>
      </div>

      <div className="border-t border-[var(--color-line)] pt-6">
        <h3 className="section-title mb-1">Ordering and menus</h3>
        <p className="muted mb-3 text-sm">Each of these becomes a chip on your profile.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {ORDERING_KINDS.map((kind) => (
            <LinkField
              key={kind}
              kind={kind}
              label={listing.LINK_KIND_LABEL[kind]}
              value={byKind[kind] ?? ''}
              onSave={persist}
              saved={saved === kind}
            />
          ))}
        </div>
      </div>

      <div className="border-t border-[var(--color-line)] pt-6">
        <h3 className="section-title mb-1">Social profiles</h3>
        <p className="muted mb-3 text-sm">Leave one blank to remove it.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {listing.SOCIAL_KINDS.map((kind) => (
            <LinkField
              key={kind}
              kind={kind}
              label={listing.LINK_KIND_LABEL[kind]}
              value={byKind[kind] ?? ''}
              onSave={persist}
              saved={saved === kind}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function LinkField({
  kind, label, value, onSave, saved,
}: {
  kind: string; label: string; value: string; onSave: (kind: string, url: string) => void; saved: boolean;
}) {
  const [current, setCurrent] = useState(value);
  return (
    <div>
      <label className="label" htmlFor={`link-${kind}`}>{label}</label>
      <input
        id={`link-${kind}`}
        className="input"
        type="url"
        value={current}
        placeholder="https://"
        onChange={(e) => setCurrent(e.target.value)}
        onBlur={() => { if (current !== value) onSave(kind, current); }}
      />
      {saved ? <p className="hint text-[var(--color-success)]">Saved.</p> : null}
    </div>
  );
}
