import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignUpForm } from './form';
import { getViewer } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function SignUpPage() {
  if (await getViewer()) redirect('/dashboard');
  return (
    <div className="card p-6">
      <h1 className="text-lg font-bold tracking-tight">Create an account</h1>
      <p className="muted mt-1 text-sm">One account for leaving reviews and for running a business.</p>
      <SignUpForm />
      <p className="muted mt-5 text-center text-sm">
        Already have one?{' '}
        <Link href="/signin" className="font-semibold text-[var(--color-accent)] hover:underline">Sign in</Link>
      </p>
    </div>
  );
}
