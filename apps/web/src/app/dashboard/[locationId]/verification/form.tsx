'use client';
import { useState } from 'react';
import { ActionForm } from '@/components/dashboard/action-controls';
import { startVerification } from '../actions';

interface Method { id: string; label: string; blurb: string; needs: string | null }

export function VerificationForm({
  locationId, methods, address, phone,
}: {
  locationId: string; methods: Method[]; address: string; phone: string | null;
}) {
  const [method, setMethod] = useState(methods[0]?.id ?? 'postcard');
  const selected = methods.find((m) => m.id === method);
  const target = selected?.needs === 'address' ? address : selected?.needs === 'phone' ? (phone ?? '') : '';

  return (
    <ActionForm
      run={(form) => startVerification(locationId, String(form.get('method')), String(form.get('sent_to') ?? ''))}
      submitLabel="Start verification"
    >
      <fieldset>
        <legend className="sr-only">Verification method</legend>
        <ul className="space-y-2">
          {methods.map((m) => (
            <li key={m.id}>
              <label className={`flex cursor-pointer gap-3 rounded-[10px] border p-3 transition-colors ${
                method === m.id ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]' : 'border-[var(--color-line)] hover:bg-[var(--color-surface-2)]'
              }`}>
                <input
                  type="radio"
                  name="method"
                  value={m.id}
                  checked={method === m.id}
                  onChange={() => setMethod(m.id)}
                  className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
                />
                <span>
                  <span className="block text-sm font-semibold">{m.label}</span>
                  <span className="muted block text-sm">{m.blurb}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      {selected?.needs ? (
        <div className="mt-4">
          <label className="label" htmlFor="sent_to">
            {selected.needs === 'address' ? 'Send the postcard to' : selected.needs === 'phone' ? 'Contact number' : 'Email address'}
          </label>
          <input id="sent_to" name="sent_to" className="input" defaultValue={target} required />
        </div>
      ) : (
        <input type="hidden" name="sent_to" value="" />
      )}
    </ActionForm>
  );
}
