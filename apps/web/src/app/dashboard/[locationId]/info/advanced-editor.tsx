'use client';
import { useState } from 'react';
import { listing } from '@gbp/core';
import { Chip } from '@/components/ui';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { saveAdvanced, addLabel, removeLabel } from '../listing-actions';

interface Location {
  store_code: string | null; business_model: string; address_hidden: boolean;
  latitude: number | null; longitude: number | null; additional_phones: string[];
  review_request_code: string | null; slug: string;
}
interface Label { id: string; label: string }

export function AdvancedEditor({
  locationId, location, labels,
}: {
  locationId: string; location: Location; labels: Label[];
}) {
  const [newLabel, setNewLabel] = useState('');
  const [copied, setCopied] = useState(false);
  const reviewLink =
    typeof window !== 'undefined' && location.review_request_code
      ? `${window.location.origin}/r/${location.review_request_code}`
      : '';

  return (
    <div className="space-y-7">
      <ActionForm run={(form) => saveAdvanced(locationId, form)} submitLabel="Save">
        <input type="hidden" name="business_model" value={location.business_model} />
        <input type="hidden" name="latitude" value={location.latitude ?? ''} />
        <input type="hidden" name="longitude" value={location.longitude ?? ''} />
        <input type="hidden" name="additional_phones" value={location.additional_phones.join(', ')} />
        {location.address_hidden ? <input type="hidden" name="address_hidden" value="on" /> : null}

        <label className="label" htmlFor="store_code">Store code</label>
        <input id="store_code" name="store_code" className="input max-w-xs" defaultValue={location.store_code ?? ''} />
        <p className="hint">Your own identifier for this branch. Needed if you ever bulk-upload locations.</p>
      </ActionForm>

      <div className="border-t border-[var(--color-line)] pt-6">
        <h3 className="section-title mb-1">Labels</h3>
        <p className="muted mb-3 text-sm">
          For filtering your own list. Never shown to customers. {labels.length} of {listing.MAX_LABELS} used.
        </p>
        {labels.length > 0 ? (
          <ul className="mb-3 flex flex-wrap gap-2">
            {labels.map((l) => (
              <li key={l.id} className="flex items-center gap-1">
                <Chip>{l.label}</Chip>
                <ActionButton className="btn btn-ghost btn-sm px-1" run={() => removeLabel(locationId, l.id)}>×</ActionButton>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="new-label">New label</label>
          <input id="new-label" className="input max-w-xs" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} maxLength={50} />
          <ActionButton
            className="btn btn-secondary"
            run={async () => {
              const result = await addLabel(locationId, newLabel);
              if (result.ok) setNewLabel('');
              return result;
            }}
          >
            Add label
          </ActionButton>
        </div>
      </div>

      <div className="border-t border-[var(--color-line)] pt-6">
        <h3 className="section-title mb-1">Review request link</h3>
        <p className="muted mb-3 text-sm">
          Share this and it opens your profile with the review box already open. Put it on receipts,
          in emails, or on a card by the till.
        </p>
        <div className="flex flex-wrap gap-2">
          <input readOnly className="input max-w-md font-mono text-sm" value={reviewLink} onFocus={(e) => e.currentTarget.select()} />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              void navigator.clipboard?.writeText(reviewLink);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
}
