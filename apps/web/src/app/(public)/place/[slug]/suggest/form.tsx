'use client';
import { useState, useTransition } from 'react';
import { suggestEdit } from '../actions';

const FIELDS = [
  { id: 'name', label: 'Business name' },
  { id: 'primary_phone', label: 'Phone number' },
  { id: 'website_url', label: 'Website' },
  { id: 'address_line1', label: 'Address' },
  { id: 'business_hours', label: 'Opening hours' },
  { id: 'other', label: 'Something else' },
] as const;

export function SuggestForm({
  locationId, slug, current,
}: {
  locationId: string; slug: string; current: Record<string, string>;
}) {
  const [field, setField] = useState<string>('primary_phone');
  const [proposed, setProposed] = useState('');
  const [comment, setComment] = useState('');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="rounded-[10px] bg-[var(--color-success-soft)] p-4 text-center">
        <p className="font-semibold text-[var(--color-success)]">Thanks — sent to the owner</p>
        <p className="muted mt-1 text-sm">They will see it on their dashboard and can accept or reject it.</p>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const result = await suggestEdit(locationId, slug, field, proposed, comment);
          if (result.ok) setDone(true);
          else setError(result.error ?? 'Could not send that.');
        });
      }}
    >
      <div>
        <label className="label" htmlFor="se-field">Which detail?</label>
        <select id="se-field" className="select" value={field} onChange={(e) => setField(e.target.value)}>
          {FIELDS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
      </div>

      {current[field] ? (
        <p className="muted rounded-[10px] bg-[var(--color-surface-2)] p-3 text-sm">
          Currently: <span className="font-medium text-[var(--color-ink)]">{current[field]}</span>
        </p>
      ) : null}

      <div>
        <label className="label" htmlFor="se-proposed">What should it say?</label>
        <input id="se-proposed" className="input" value={proposed} onChange={(e) => setProposed(e.target.value)} required />
      </div>

      <div>
        <label className="label" htmlFor="se-comment">How do you know? (optional)</label>
        <textarea
          id="se-comment"
          className="textarea"
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="I went last week and the sign on the door said something different."
        />
      </div>

      {error ? <p role="alert" className="text-sm text-[var(--color-danger)]">{error}</p> : null}

      <button type="submit" className="btn btn-primary" disabled={pending || !proposed.trim()}>
        {pending ? 'Sending…' : 'Send suggestion'}
      </button>
    </form>
  );
}
