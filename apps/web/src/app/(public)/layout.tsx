import Link from 'next/link';
import { Suspense } from 'react';
import { SearchBar } from '@/components/public/search-bar';
import { getViewer } from '@/lib/session';
import { Avatar } from '@/components/ui';
import { SITE_NAME } from '@/lib/env';

/** The shell everyone sees: header, content, footer. */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[var(--color-surface)]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2 font-bold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-accent)] text-sm text-white">B</span>
            <span className="hidden sm:inline">{SITE_NAME}</span>
          </Link>

          <div className="mx-auto w-full max-w-xl">
            <Suspense fallback={<div className="skeleton h-10 rounded-full" />}>
              <SearchBar />
            </Suspense>
          </div>

          <nav className="flex shrink-0 items-center gap-1">
            {viewer ? (
              <>
                <Link href="/dashboard" className="btn btn-ghost btn-sm hidden sm:inline-flex">Dashboard</Link>
                <Link href="/saved" className="btn btn-ghost btn-sm hidden md:inline-flex">Saved</Link>
                <Link href="/account" aria-label="Your account" className="ml-1">
                  <Avatar name={viewer.displayName} url={viewer.avatarUrl} size={32} />
                </Link>
              </>
            ) : (
              <>
                <Link href="/business" className="btn btn-ghost btn-sm hidden sm:inline-flex">Add your business</Link>
                <Link href="/signin" className="btn btn-primary btn-sm">Sign in</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 border-t border-[var(--color-line)] bg-[var(--color-surface-2)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm">
          <p className="muted">© {new Date().getFullYear()} {SITE_NAME}</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/business" className="muted hover:text-[var(--color-ink)]">For businesses</Link>
            <Link href="/search" className="muted hover:text-[var(--color-ink)]">Browse</Link>
            <Link href="/dashboard" className="muted hover:text-[var(--color-ink)]">Dashboard</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
