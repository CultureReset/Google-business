'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ActionForm, ActionButton } from '@/components/dashboard/action-controls';
import { offerTransfer, deleteListing } from '../listing-actions';

/**
 * Ownership hand-over and removal. Both deliberately need a typed confirmation:
 * these are the two actions nobody should ever perform by accident.
 */
export function DangerZone({
  locationId, accountId, businessName, isPrimaryOwner, canDelete,
}: {
  locationId: string;
  accountId: string;
  businessName: string;
  isPrimaryOwner: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [typed, setTyped] = useState('');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const confirmed = typed.trim() === businessName;

  return (
    <div className="space-y-7">
      {isPrimaryOwner ? (
        <div>
          <h3 className="section-title mb-1">Transfer primary ownership</h3>
          <p className="muted mb-3 text-sm">
            They must already have an account. You stay on as an owner, and they can remove you
            afterwards — so only do this for someone you trust with the business.
          </p>
          <ActionForm
            run={(form) => offerTransfer(locationId, accountId, String(form.get('email') ?? ''))}
            submitLabel="Offer ownership"
          >
            <label className="label" htmlFor="transfer-email">Their email</label>
            <input id="transfer-email" name="email" type="email" className="input max-w-sm" required />
            <p className="hint">They will be asked to accept before anything changes.</p>
          </ActionForm>
        </div>
      ) : null}

      {canDelete ? (
        <div className={isPrimaryOwner ? 'border-t border-[var(--color-line)] pt-6' : ''}>
          <h3 className="section-title mb-1 text-[var(--color-danger)]">Remove this listing</h3>
          <p className="muted mb-3 text-sm">
            It disappears from search and from your dashboard. Reviews and history are kept, but
            nobody can reach them. If the business has simply shut, mark it permanently closed
            instead — that keeps the reviews visible.
          </p>
          <label className="label" htmlFor="confirm-name">
            Type <strong className="font-mono">{businessName}</strong> to confirm
          </label>
          <input
            id="confirm-name"
            className="input max-w-sm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              className="btn btn-danger"
              disabled={!confirmed || pending}
              onClick={() =>
                start(async () => {
                  const result = await deleteListing(locationId);
                  if (result.ok) router.push('/dashboard');
                  else setError(result.error ?? 'Could not remove it.');
                })
              }
            >
              {pending ? 'Removing…' : 'Remove listing'}
            </button>
            {error ? <span role="alert" className="text-sm text-[var(--color-danger)]">{error}</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
