'use client';
import { useActionState } from 'react';
import { signUp, type AuthState } from '@/app/auth-actions';
import { Submit } from '../signin/form';

export function SignUpForm() {
  const [state, action] = useActionState<AuthState, FormData>(signUp, {});
  return (
    <form action={action} className="mt-5 space-y-4">
      <div>
        <label className="label" htmlFor="name">Your name</label>
        <input id="name" name="name" autoComplete="name" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} className="input" />
        <p className="hint">At least 8 characters.</p>
      </div>
      {state.error ? (
        <p role="alert" className="rounded-[10px] bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">
          {state.error}
        </p>
      ) : null}
      <Submit label="Create account" />
    </form>
  );
}
