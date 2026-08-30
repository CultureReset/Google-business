import Link from 'next/link';
import { Suspense } from 'react';
import { search as searchApi, locations as locationsApi } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { SearchBar } from '@/components/public/search-bar';
import { PlaceCard } from '@/components/public/place-card';
import { Icon } from '@/components/ui/icon';
import { safe } from '@/lib/safe';

export const dynamic = 'force-dynamic';

/** Discovery home: search, browse by category, and a few shelves. */
export default async function HomePage() {
  const db = await getServerClient();

  const [categories, topRated, recent] = await Promise.all([
    safe('home:categories', locationsApi.listCategories(db), []),
    safe('home:topRated', searchApi.searchLocations(db, { minRating: 4, limit: 6 }), []),
    safe('home:recent', searchApi.searchLocations(db, { limit: 6 }), []),
  ]);

  const topLevel = categories.filter((c) => c.parent_id === null).slice(0, 12);

  return (
    <>
      <section className="border-b border-[var(--color-line)] bg-[var(--color-surface-2)]">
        <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:py-24">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Find a business near you</h1>
          <p className="muted mx-auto mt-3 max-w-lg text-base">
            Hours, photos, reviews, menus and a way to get in touch — for every business on the platform.
          </p>
          <div className="mx-auto mt-7 max-w-xl">
            <Suspense fallback={<div className="skeleton h-14 rounded-full" />}>
              <SearchBar size="lg" />
            </Suspense>
          </div>
          <p className="muted mt-4 text-sm">
            Own a business?{' '}
            <Link href="/business" className="font-semibold text-[var(--color-accent)] hover:underline">
              Add it for free
            </Link>
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <section aria-labelledby="browse">
          <h2 id="browse" className="section-title mb-4">Browse by category</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {topLevel.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/category/${c.slug}`}
                  className="card flex items-center gap-3 p-4 transition-shadow hover:shadow-[var(--shadow-pop)]"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent-ink)]">
                    <Icon name="pin" size={18} />
                  </span>
                  <span className="truncate text-sm font-semibold">{c.display_name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {topRated.length > 0 ? (
          <Shelf title="Highly rated" href="/search?min_rating=4" places={topRated} />
        ) : null}

        {recent.length > 0 ? <Shelf title="On the platform" href="/search" places={recent} /> : null}
      </div>
    </>
  );
}

function Shelf({ title, href, places }: { title: string; href: string; places: Awaited<ReturnType<typeof searchApi.searchLocations>> }) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="section-title">{title}</h2>
        <Link href={href} className="text-sm font-semibold text-[var(--color-accent)] hover:underline">
          See all
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {places.map((p) => (
          <PlaceCard key={p.id} place={p} showDistance={false} />
        ))}
      </div>
    </section>
  );
}
