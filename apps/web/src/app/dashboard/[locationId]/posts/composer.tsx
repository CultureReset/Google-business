'use client';
import { useState } from 'react';
import { posts as postsApi } from '@gbp/core';
import { ActionForm } from '@/components/dashboard/action-controls';
import { createPost } from '../actions';

const TYPES = [
  { id: 'update', label: 'Update', hint: 'Shows for 7 days.' },
  { id: 'offer', label: 'Offer', hint: 'Carries a code and terms.' },
  { id: 'event', label: 'Event', hint: 'Needs a start and an end.' },
] as const;

/** The post composer. Which fields appear depends on the type, exactly as the
 *  database constraints require -- so an invalid post cannot be submitted. */
export function PostComposer({ locationId }: { locationId: string }) {
  const [type, setType] = useState<(typeof TYPES)[number]['id']>('update');
  const [cta, setCta] = useState('none');

  return (
    <ActionForm run={(form) => createPost(locationId, form)} submitLabel="Save post" resetOnSuccess>
      <fieldset className="mb-4">
        <legend className="label">Type</legend>
        <div className="flex gap-1.5">
          {TYPES.map((t) => (
            <label key={t.id} className={`btn btn-sm cursor-pointer ${type === t.id ? 'btn-primary' : 'btn-secondary'}`}>
              <input type="radio" name="type" value={t.id} className="sr-only" checked={type === t.id} onChange={() => setType(t.id)} />
              {t.label}
            </label>
          ))}
        </div>
        <p className="hint">{TYPES.find((t) => t.id === type)?.hint}</p>
      </fieldset>

      {type !== 'update' ? (
        <div className="mb-4">
          <label className="label" htmlFor="title">Title</label>
          <input id="title" name="title" className="input" required maxLength={120} />
        </div>
      ) : null}

      <div className="mb-4">
        <label className="label" htmlFor="body">What do you want to say?</label>
        <textarea id="body" name="body" className="textarea" rows={4} maxLength={1500} />
        <p className="hint">Up to 1,500 characters.</p>
      </div>

      {type === 'event' ? (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="event_starts_at">Starts</label>
            <input id="event_starts_at" name="event_starts_at" type="datetime-local" className="input" required />
          </div>
          <div>
            <label className="label" htmlFor="event_ends_at">Ends</label>
            <input id="event_ends_at" name="event_ends_at" type="datetime-local" className="input" required />
          </div>
        </div>
      ) : null}

      {type === 'offer' ? (
        <>
          <div className="mb-4">
            <label className="label" htmlFor="coupon_code">Code (optional)</label>
            <input id="coupon_code" name="coupon_code" className="input font-mono" placeholder="FIRSTBAG20" />
          </div>
          <div className="mb-4">
            <label className="label" htmlFor="terms">Terms (optional)</label>
            <textarea id="terms" name="terms" className="textarea" rows={2} />
          </div>
        </>
      ) : null}

      <div className="mb-4">
        <label className="label" htmlFor="cta">Button</label>
        <select id="cta" name="cta" className="select" value={cta} onChange={(e) => setCta(e.target.value)}>
          {Object.entries(postsApi.CTA_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      {cta !== 'none' && cta !== 'call_now' ? (
        <div className="mb-4">
          <label className="label" htmlFor="cta_url">Button link</label>
          <input id="cta_url" name="cta_url" type="url" className="input" placeholder="https://" required />
        </div>
      ) : null}

      <fieldset>
        <legend className="label">When</legend>
        <div className="flex gap-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="publish" value="now" defaultChecked className="accent-[var(--color-accent)]" /> Publish now
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="publish" value="draft" className="accent-[var(--color-accent)]" /> Save as draft
          </label>
        </div>
      </fieldset>
    </ActionForm>
  );
}
