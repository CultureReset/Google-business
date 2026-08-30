'use client';
import { useState } from 'react';
import { listing, formatDate } from '@gbp/core';
import { Chip } from '@/components/ui';
import { ActionButton } from '@/components/dashboard/action-controls';
import { setClosureState, publishListing } from '../listing-actions';

interface Location {
  status: string;
  is_permanently_closed: boolean;
  temporarily_closed_until: string | null;
  opening_soon_date: string | null;
}

const OPTIONS = [
  { id: 'open', label: 'Open as usual', hint: 'Your weekly hours apply.' },
  { id: 'temporarily_closed', label: 'Temporarily closed', hint: 'Stays listed, hours hidden. Use for refurbishments or holidays.', needsDate: true, dateLabel: 'Reopening on (optional)' },
  { id: 'opening_soon', label: 'Opening soon', hint: 'Not trading yet, but people can find you.', needsDate: true, dateLabel: 'Opening on' },
  { id: 'permanently_closed', label: 'Permanently closed', hint: 'The listing stays up with its reviews, marked closed.', destructive: true },
] as const;

export function ClosureEditor({ locationId, location }: { locationId: string; location: Location }) {
  const current = listing.closureState(location as never);
  const [choice, setChoice] = useState<string>(current);
  const [date, setDate] = useState(location.temporarily_closed_until ?? location.opening_soon_date ?? '');
  const option = OPTIONS.find((o) => o.id === choice);
  const isDraft = location.status === 'draft';

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="muted text-sm">Right now:</span>
        <Chip tone={current === 'open' ? 'success' : current === 'permanently_closed' ? 'danger' : 'warning'}>
          {listing.CLOSURE_LABEL[current]}
        </Chip>
        {location.temporarily_closed_until ? (
          <span className="muted text-sm">until {formatDate(location.temporarily_closed_until)}</span>
        ) : null}
      </div>

      {isDraft ? (
        <div className="rounded-[10px] bg-[var(--color-warning-soft)] p-3">
          <p className="text-sm font-semibold text-[var(--color-warning)]">This listing is not public yet</p>
          <p className="muted mt-0.5 text-sm">
            Nobody can find it until you publish. You need a name, a category, an address and a way to
            get in touch.
          </p>
          <div className="mt-2">
            <ActionButton className="btn btn-primary btn-sm" run={() => publishListing(locationId)}>
              Publish the listing
            </ActionButton>
          </div>
        </div>
      ) : null}

      <ul className="space-y-2">
        {OPTIONS.map((o) => (
          <li key={o.id}>
            <label
              className={`flex cursor-pointer gap-3 rounded-[10px] border p-3 transition-colors ${
                choice === o.id ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]' : 'border-[var(--color-line)] hover:bg-[var(--color-surface-2)]'
              }`}
            >
              <input
                type="radio"
                name="closure"
                className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
                checked={choice === o.id}
                onChange={() => setChoice(o.id)}
              />
              <span>
                <span className={`block text-sm font-semibold ${'destructive' in o && o.destructive ? 'text-[var(--color-danger)]' : ''}`}>
                  {o.label}
                </span>
                <span className="muted block text-sm">{o.hint}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      {option && 'needsDate' in option && option.needsDate ? (
        <div>
          <label className="label" htmlFor="closure-date">{option.dateLabel}</label>
          <input id="closure-date" type="date" className="input max-w-xs" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      ) : null}

      {choice !== current ? (
        <ActionButton
          className={`btn ${choice === 'permanently_closed' ? 'btn-danger' : 'btn-primary'}`}
          confirm={
            choice === 'permanently_closed'
              ? 'Mark this business permanently closed? It stays listed with its reviews, but shows as closed for good.'
              : undefined
          }
          run={() => setClosureState(locationId, choice, date)}
        >
          Set to {OPTIONS.find((o) => o.id === choice)?.label.toLowerCase()}
        </ActionButton>
      ) : null}
    </div>
  );
}
