import Link from 'next/link';
import { SITE_NAME } from '@/lib/env';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-surface-2)]">
      <header className="px-4 py-5">
        <Link href="/" className="inline-flex items-center gap-2 font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-accent)] text-sm text-white">B</span>
          {SITE_NAME}
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-4">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
