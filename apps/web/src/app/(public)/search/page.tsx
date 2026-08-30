import Link from 'next/link';
import { search as searchApi, locations as locationsApi } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { PlaceCard } from '@/components/public/place-card';
import { EmptyState } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { safe } from '@/lib/safe';

export const dynamic = 'force-dynamic';

interface Params {
  searchParams: Promise<{ q?: string; category?: string; min_rating?: string; open?: string; sort?: string }>;
}

/** Results list with the filter rail. Everything is a link, so results are shareable. */
export default async function SearchPage({ searchParams }: Params) {
  const sp = await searchParams;
  const db = await getServerClient();

  const [results, categories] = await Promise.all([
    safe(
      'search:results',
      searchApi.searchLocations(db, {
        query: sp.q,
        categorySlug: sp.category,
        minRating: sp.min_rating ? Number(sp.min_rating) : undefined,
        openNow: sp.open === '1',
        limit: 40,
      }),
      [],
    ),
    safe('search:categories', locationsApi.listCategories(db), []),
  ]);

  const heading = sp.q
    ? `Results for “${sp.q}”`
    : sp.category
      ? (categories.find((c) => c.slug === sp.category)?.display_name ?? 'Browse')
      : 'All businesses';

  const qs = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) next.set(k, v);
    return `/search?${next.toString()}`;
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-xl font-bold tracking-tight">{heading}</h1>
      <p className="muted mt-1 text-sm">
        {results.length} {results.length === 1 ? 'business' : 'businesses'}
      </p>

      <div className="mt-5 grid gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-6">
          <FilterGroup label="Rating">
            <FilterLink href={qs({ min_rating: undefined })} active={!sp.min_rating}>Any rating</FilterLink>
            <FilterLink href={qs({ min_rating: '4' })} active={sp.min_rating === '4'}>4.0 and up</FilterLink>
            <FilterLink href={qs({ min_rating: '4.5' })} active={sp.min_rating === '4.5'}>4.5 and up</FilterLink>
          </FilterGroup>

          <FilterGroup label="Hours">
            <FilterLink href={qs({ open: sp.open === '1' ? undefined : '1' })} active={sp.open === '1'}>
              Open now
            </FilterLink>
          </FilterGroup>

          <FilterGroup label="Category">
            <FilterLink href={qs({ category: undefined })} active={!sp.category}>All categories</FilterLink>
            {categories
              .filter((c) => c.parent_id === null)
              .slice(0, 10)
              .map((c) => (
                <FilterLink key={c.id} href={qs({ category: c.slug })} active={sp.category === c.slug}>
                  {c.display_name}
                </FilterLink>
              ))}
          </FilterGroup>
        </aside>

        <section>
          {results.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<Icon name="search" size={28} />}
                title="Nothing matched that search"
                description="Try a different term, or clear the filters."
                action={
                  <Link href="/search" className="btn btn-secondary">
                    Clear filters
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="grid gap-3">
              {results.map((p) => (
                <li key={p.id}>
                  <PlaceCard place={p} showDistance={false} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="muted mb-2 text-xs font-bold uppercase tracking-wide">{label}</h2>
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? 'true' : undefined}
        className={`block rounded-md px-2 py-1.5 text-sm transition-colors ${
          active
            ? 'bg-[var(--color-accent-soft)] font-semibold text-[var(--color-accent-ink)]'
            : 'text-[var(--color-ink-2)] hover:bg-[var(--color-surface-2)]'
        }`}
      >
        {children}
      </Link>
    </li>
  );
}
