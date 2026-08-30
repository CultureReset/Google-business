'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Card, Chip, Bar } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { createBusiness, claimBusiness, type CreateResult } from './actions';

interface Category { id: string; display_name: string; parent_id: string | null }

const STEPS = ['Name and category', 'How you serve customers', 'Where you are', 'How to reach you'] as const;

const MODELS = [
  { id: 'storefront', label: 'Customers come to me', hint: 'A shop, restaurant, salon or office.' },
  { id: 'service_area', label: 'I go out to customers', hint: 'A plumber, mobile groomer, or delivery-only kitchen.' },
  { id: 'hybrid', label: 'Both', hint: 'A storefront that also travels.' },
] as const;

/**
 * The flow that comes before everything else. It is deliberately four short
 * steps rather than one long form: the whole point is that someone completes it.
 */
export function AddBusinessWizard({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({ business_model: 'storefront', country_code: 'US', timezone: 'America/Chicago' });
  const [duplicates, setDuplicates] = useState<NonNullable<CreateResult['duplicates']>>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const isServiceArea = values.business_model === 'service_area';

  const canContinue =
    step === 0 ? Boolean(values.name?.trim() && values.category_id)
    : step === 1 ? true
    : step === 2 ? (isServiceArea ? Boolean(values.locality?.trim()) : Boolean(values.address_line1?.trim() && values.locality?.trim()))
    : true;

  function submit(force = false) {
    setError(null);
    const form = new FormData();
    for (const [k, v] of Object.entries(values)) form.set(k, v);
    start(async () => {
      const result = await createBusiness(form, force);
      if (result.ok && result.locationId) {
        router.push(`/dashboard/${result.locationId}/info`);
        return;
      }
      if (result.duplicates?.length) {
        setDuplicates(result.duplicates);
        return;
      }
      setError(result.error ?? 'Could not create that.');
    });
  }

  if (duplicates.length > 0) {
    return <DuplicateStep duplicates={duplicates} onContinue={() => { setDuplicates([]); submit(true); }} pending={pending} />;
  }

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-[var(--color-line)] px-5 py-4">
        <div className="mb-2 flex items-baseline justify-between">
          <p className="font-semibold">{STEPS[step]}</p>
          <span className="muted text-sm">Step {step + 1} of {STEPS.length}</span>
        </div>
        <Bar percent={((step + 1) / STEPS.length) * 100} />
      </div>

      <div className="space-y-4 p-5">
        {step === 0 ? (
          <>
            <div>
              <label className="label" htmlFor="w-name">What is the business called?</label>
              <input
                id="w-name"
                className="input"
                value={values.name ?? ''}
                onChange={(e) => set('name', e.target.value)}
                placeholder="Northside Coffee"
                autoFocus
              />
              <p className="hint">Use the name on your signage, exactly as it appears.</p>
            </div>
            <div>
              <label className="label" htmlFor="w-category">Which category fits best?</label>
              <select id="w-category" className="select" value={values.category_id ?? ''} onChange={(e) => set('category_id', e.target.value)}>
                <option value="">Choose a category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.parent_id ? `— ${c.display_name}` : c.display_name}</option>
                ))}
              </select>
              <p className="hint">This decides what you can be found for. You can add more later.</p>
            </div>
          </>
        ) : null}

        {step === 1 ? (
          <ul className="space-y-2">
            {MODELS.map((m) => (
              <li key={m.id}>
                <label
                  className={`flex cursor-pointer gap-3 rounded-[10px] border p-3 transition-colors ${
                    values.business_model === m.id ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]' : 'border-[var(--color-line)] hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  <input
                    type="radio"
                    className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
                    checked={values.business_model === m.id}
                    onChange={() => set('business_model', m.id)}
                  />
                  <span>
                    <span className="block text-sm font-semibold">{m.label}</span>
                    <span className="muted block text-sm">{m.hint}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : null}

        {step === 2 ? (
          <>
            {isServiceArea ? (
              <p className="muted rounded-[10px] bg-[var(--color-surface-2)] p-3 text-sm">
                You travel to customers, so your address stays hidden. Tell us the main area you cover;
                you can add up to twenty afterwards.
              </p>
            ) : (
              <div>
                <label className="label" htmlFor="w-address">Street address</label>
                <input id="w-address" className="input" value={values.address_line1 ?? ''} onChange={(e) => set('address_line1', e.target.value)} autoFocus />
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="w-city">City</label>
                <input id="w-city" className="input" value={values.locality ?? ''} onChange={(e) => set('locality', e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="w-state">State</label>
                  <input id="w-state" className="input" value={values.administrative_area ?? ''} onChange={(e) => set('administrative_area', e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="w-post">Postcode</label>
                  <input id="w-post" className="input" value={values.postal_code ?? ''} onChange={(e) => set('postal_code', e.target.value)} />
                </div>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="w-tz">Timezone</label>
              <input id="w-tz" className="input max-w-xs" value={values.timezone ?? ''} onChange={(e) => set('timezone', e.target.value)} />
              <p className="hint">Used to work out whether you are open right now.</p>
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <div>
              <label className="label" htmlFor="w-phone">Phone number</label>
              <input id="w-phone" className="input" value={values.phone ?? ''} onChange={(e) => set('phone', e.target.value)} autoFocus />
            </div>
            <div>
              <label className="label" htmlFor="w-website">Website</label>
              <input id="w-website" type="url" className="input" value={values.website ?? ''} onChange={(e) => set('website', e.target.value)} placeholder="https://" />
            </div>
            <p className="muted text-sm">
              One of these is enough to publish. We will start you on Monday–Friday, 9 to 5 — change
              that on the next screen.
            </p>
          </>
        ) : null}

        {error ? <p role="alert" className="rounded-[10px] bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p> : null}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-[var(--color-line)] px-5 py-4">
        {step > 0 ? (
          <button type="button" className="btn btn-ghost" onClick={() => setStep((s) => s - 1)}>Back</button>
        ) : (
          <Link href="/dashboard" className="btn btn-ghost">Cancel</Link>
        )}
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn btn-primary" disabled={!canContinue} onClick={() => setStep((s) => s + 1)}>
            Continue
          </button>
        ) : (
          <button type="button" className="btn btn-primary" disabled={pending} onClick={() => submit(false)}>
            {pending ? 'Creating…' : 'Create business'}
          </button>
        )}
      </div>
    </Card>
  );
}

/** Offers the claim path before letting anyone create a second copy. */
function DuplicateStep({
  duplicates, onContinue, pending,
}: {
  duplicates: NonNullable<CreateResult['duplicates']>;
  onContinue: () => void;
  pending: boolean;
}) {
  const [claiming, setClaiming] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  return (
    <Card>
      <div className="border-b border-[var(--color-line)] px-5 py-4">
        <p className="font-semibold">Is this your business?</p>
        <p className="muted mt-1 text-sm">
          We found something that looks like the same place. Claiming an existing listing keeps its
          reviews and photos; creating a second one splits them.
        </p>
      </div>

      <ul className="divide-y divide-[var(--color-line)]">
        {duplicates.map((d) => (
          <li key={d.id} className="px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{d.name}</p>
                {d.locality ? <p className="muted text-sm">{d.locality}</p> : null}
                <Link href={`/place/${d.slug}`} target="_blank" className="mt-1 inline-flex items-center gap-1 text-sm text-[var(--color-accent)] hover:underline">
                  <Icon name="external" size={13} /> Look at it
                </Link>
              </div>
              {sent === d.id ? (
                <Chip tone="success">Request sent</Chip>
              ) : (
                <button type="button" className="btn btn-secondary btn-sm shrink-0" onClick={() => setClaiming(claiming === d.id ? null : d.id)}>
                  This is mine
                </button>
              )}
            </div>

            {claiming === d.id && sent !== d.id ? (
              <div className="mt-3">
                <label className="label" htmlFor={`claim-${d.id}`}>How are you connected to this business?</label>
                <textarea
                  id={`claim-${d.id}`}
                  className="textarea"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="I'm the owner. We opened in 2014 and I've been running it since."
                />
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busy}
                    onClick={() =>
                      start(async () => {
                        const result = await claimBusiness(d.id, message);
                        if (result.ok) setSent(d.id);
                        else setError(result.error ?? 'Could not send that.');
                      })
                    }
                  >
                    {busy ? 'Sending…' : 'Ask for access'}
                  </button>
                  {error ? <span className="text-xs text-[var(--color-danger)]">{error}</span> : null}
                </div>
                <p className="hint">
                  The current owner has seven days to respond. If nobody does, we will look at it.
                </p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between gap-3 border-t border-[var(--color-line)] px-5 py-4">
        <p className="muted text-sm">None of these is mine.</p>
        <button type="button" className="btn btn-secondary" disabled={pending} onClick={onContinue}>
          {pending ? 'Creating…' : 'Create a new listing anyway'}
        </button>
      </div>
    </Card>
  );
}
