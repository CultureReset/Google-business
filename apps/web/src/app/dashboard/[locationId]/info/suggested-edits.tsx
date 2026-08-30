'use client';
import { timeAgo } from '@gbp/core';
import { ActionButton } from '@/components/dashboard/action-controls';
import { resolveSuggestedEdit } from '../actions';

interface Edit {
  id: string; field: string; comment: string | null; created_at: string;
  current_value: unknown; proposed_value: unknown;
}

const FIELD_LABEL: Record<string, string> = {
  primary_phone: 'Phone number',
  website_url: 'Website',
  business_hours: 'Opening hours',
  address_line1: 'Address',
  name: 'Business name',
};

export function SuggestedEdits({ locationId, edits }: { locationId: string; edits: Edit[] }) {
  return (
    <ul className="divide-y divide-[var(--color-line)]">
      {edits.map((e) => (
        <li key={e.id} className="px-5 py-4">
          <p className="text-sm font-semibold">{FIELD_LABEL[e.field] ?? e.field}</p>
          <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="muted text-xs font-semibold uppercase tracking-wide">Now</dt>
              <dd className="mt-0.5 font-mono text-xs">{format(e.current_value)}</dd>
            </div>
            <div>
              <dt className="muted text-xs font-semibold uppercase tracking-wide">Suggested</dt>
              <dd className="mt-0.5 font-mono text-xs">{format(e.proposed_value)}</dd>
            </div>
          </dl>
          {e.comment ? <p className="muted mt-2 text-sm">“{e.comment}”</p> : null}
          <p className="muted mt-1 text-xs">{timeAgo(e.created_at)}</p>
          <div className="mt-3 flex gap-2">
            <ActionButton className="btn btn-primary btn-sm" run={() => resolveSuggestedEdit(locationId, e.id, true)}>
              Accept
            </ActionButton>
            <ActionButton className="btn btn-ghost btn-sm" run={() => resolveSuggestedEdit(locationId, e.id, false)}>
              Reject
            </ActionButton>
          </div>
        </li>
      ))}
    </ul>
  );
}

function format(v: unknown): string {
  if (v === null || v === undefined) return '—';
  return typeof v === 'string' ? v : JSON.stringify(v);
}
