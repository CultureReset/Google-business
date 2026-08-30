'use client';
import { useState, useTransition, type ReactNode } from 'react';
import type { ActionResult } from '@/app/dashboard/[locationId]/actions';

/** A button that runs a server action, showing pending state and any error. */
export function ActionButton({
  run, children, className = 'btn btn-secondary btn-sm', confirm, pendingLabel = 'Working…',
}: {
  run: () => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
  confirm?: string;
  pendingLabel?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const result = await run();
            if (!result.ok) setError(result.error ?? 'Something went wrong.');
          });
        }}
      >
        {pending ? pendingLabel : children}
      </button>
      {error ? <span role="alert" className="ml-2 text-xs text-[var(--color-danger)]">{error}</span> : null}
    </>
  );
}

/** A textarea plus submit, for replies and answers. */
export function ReplyBox({
  run, placeholder, submitLabel = 'Send', initialValue = '', rows = 3, onDone,
}: {
  run: (body: string) => Promise<ActionResult>;
  placeholder: string;
  submitLabel?: string;
  initialValue?: string;
  rows?: number;
  onDone?: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="mt-2"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const result = await run(value);
          if (result.ok) {
            setValue('');
            onDone?.();
          } else {
            setError(result.error ?? 'Something went wrong.');
          }
        });
      }}
    >
      <label className="sr-only" htmlFor={`reply-${placeholder}`}>{placeholder}</label>
      <textarea
        id={`reply-${placeholder}`}
        className="textarea"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="mt-2 flex items-center gap-2">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending || !value.trim()}>
          {pending ? 'Sending…' : submitLabel}
        </button>
        {error ? <span role="alert" className="text-xs text-[var(--color-danger)]">{error}</span> : null}
      </div>
    </form>
  );
}

/** A form whose submit calls a server action taking FormData. */
export function ActionForm({
  run, children, submitLabel, className = '', resetOnSuccess = false,
}: {
  run: (form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  submitLabel: string;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const el = e.currentTarget;
        setError(null);
        setDone(false);
        start(async () => {
          const result = await run(form);
          if (result.ok) {
            setDone(true);
            if (resetOnSuccess) el.reset();
          } else {
            setError(result.error ?? 'Something went wrong.');
          }
        });
      }}
    >
      {children}
      <div className="mt-4 flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Saving…' : submitLabel}
        </button>
        {error ? <span role="alert" className="text-sm text-[var(--color-danger)]">{error}</span> : null}
        {done && !error ? <span className="text-sm text-[var(--color-success)]">Saved.</span> : null}
      </div>
    </form>
  );
}

/** A checkbox that persists immediately -- used by the attributes grid and the
 *  notification matrix. Pass `srLabel` when the visible label lives elsewhere,
 *  such as in a table header. */
export function ToggleRow({
  label, checked, run, srLabel,
}: {
  label: string;
  checked: boolean;
  run: (next: boolean) => Promise<ActionResult>;
  srLabel?: string;
}) {
  const [on, setOn] = useState(checked);
  const [pending, start] = useTransition();

  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-[var(--color-surface-2)]">
      <input
        type="checkbox"
        checked={on}
        disabled={pending}
        aria-label={srLabel ?? (label || undefined)}
        className="h-4 w-4 accent-[var(--color-accent)]"
        onChange={(e) => {
          const next = e.target.checked;
          setOn(next);
          start(async () => {
            const result = await run(next);
            if (!result.ok) setOn(!next);
          });
        }}
      />
      {label ? <span>{label}</span> : null}
    </label>
  );
}
