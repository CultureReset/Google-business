import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignInForm } from './form';
import { getViewer } from '@/lib/session';
import { SHOW_DEMO_ACCOUNTS } from '@/lib/env';

export const dynamic = 'force-dynamic';

const DEMO = [
  { email: 'maya@northsidecoffee.test', label: 'Maya — primary owner, two coffee shops' },
  { email: 'deb@northsidecoffee.test', label: 'Deb — manager at the same account' },
  { email: 'sam@riverstonedental.test', label: 'Dr. Whitfield — owner, dental practice' },
  { email: 'jordan@example.test', label: 'Jordan — a customer, no business' },
];

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getViewer()) redirect('/dashboard');
  const { next } = await searchParams;

  return (
    <div className="card p-6">
      <h1 className="text-lg font-bold tracking-tight">Sign in</h1>
      <p className="muted mt-1 text-sm">Manage your business, or pick up where you left off.</p>

      <SignInForm next={next} />

      <p className="muted mt-5 text-center text-sm">
        No account?{' '}
        <Link href="/signup" className="font-semibold text-[var(--color-accent)] hover:underline">Create one</Link>
      </p>

      {SHOW_DEMO_ACCOUNTS ? (
        <div className="mt-6 border-t border-[var(--color-line)] pt-4">
          <p className="muted text-xs font-bold uppercase tracking-wide">Demo accounts</p>
          <p className="muted mt-1 text-xs">Password for all of them is <code className="font-mono">password123</code>.</p>
          <ul className="mt-2 space-y-1 text-xs">
            {DEMO.map((d) => (
              <li key={d.email}>
                <code className="font-mono">{d.email}</code>
                <span className="muted"> — {d.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
