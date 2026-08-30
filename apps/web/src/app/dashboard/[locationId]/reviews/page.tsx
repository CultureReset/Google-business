import Link from 'next/link';
import { reviews as reviewsApi, formatCount } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Stars, Bar, EmptyState, PageHeader, Tabs } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { ReviewRow } from './review-row';

export const dynamic = 'force-dynamic';

const FILTERS = [
  { id: 'unreplied', label: 'Needs a reply' },
  { id: 'all', label: 'All' },
  { id: 'replied', label: 'Replied' },
  { id: 'low', label: '3 stars and below' },
  { id: 'high', label: '4 stars and up' },
] as const;

export default async function ReviewsPage({
  params, searchParams,
}: {
  params: Promise<{ locationId: string }>;
  searchParams: Promise<{ filter?: string; sort?: string }>;
}) {
  const { locationId } = await params;
  const sp = await searchParams;
  const filter = (FILTERS.find((f) => f.id === sp.filter)?.id ?? 'unreplied') as reviewsApi.ReviewFilter;
  const sort = (sp.sort ?? 'newest') as reviewsApi.ReviewSort;

  const db = await getServerClient();
  const [{ reviews }, location, unrepliedCount] = await Promise.all([
    safe('reviews:list', reviewsApi.listReviews(db, locationId, { filter, sort, limit: 50 }), { reviews: [], total: 0 }),
    db.from('locations').select('rating_average, rating_count, rating_histogram').eq('id', locationId).single().then((r) => r.data),
    safe('reviews:unreplied', reviewsApi.countUnrepliedReviews(db, locationId), 0),
  ]);

  const base = `/dashboard/${locationId}/reviews`;

  return (
    <>
      <PageHeader
        title="Reviews"
        description="Every reply is public. A short, specific answer does more than a long one."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-[280px_1fr]">
        <Card className="p-5">
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-bold tracking-tight">{(location?.rating_average ?? 0).toFixed(1)}</span>
            <div>
              <Stars value={location?.rating_average ?? 0} size={15} />
              <p className="muted mt-0.5 text-xs">{formatCount(location?.rating_count ?? 0)} reviews</p>
            </div>
          </div>
          <ul className="mt-4 space-y-1.5">
            {reviewsApi.ratingBreakdown(location?.rating_histogram, location?.rating_count ?? 0).map((b) => (
              <li key={b.stars} className="flex items-center gap-2 text-xs">
                <span className="w-3 text-right tabular-nums">{b.stars}</span>
                <Bar percent={b.percent} tone="star" />
                <span className="muted w-7 text-right tabular-nums">{b.count}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="flex flex-col justify-center p-5">
          <p className="muted text-xs font-semibold uppercase tracking-wide">Waiting on you</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{unrepliedCount}</p>
          <p className="muted mt-1 text-sm">
            {unrepliedCount === 0
              ? 'Every review has a reply. That is unusual, and customers notice.'
              : `${unrepliedCount === 1 ? 'One review has' : `${unrepliedCount} reviews have`} no reply yet.`}
          </p>
        </Card>
      </div>

      <Card>
        <div className="px-5 pt-1">
          <Tabs
            tabs={FILTERS.map((f) => ({ id: f.id, label: f.label, count: f.id === 'unreplied' ? unrepliedCount : undefined }))}
            active={filter}
            hrefFor={(id) => `${base}?filter=${id}&sort=${sort}`}
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-line)] px-5 py-2.5">
          <span className="muted text-sm">{reviews.length} shown</span>
          <div className="flex gap-1">
            {(['newest', 'lowest', 'highest', 'helpful'] as const).map((s) => (
              <Link
                key={s}
                href={`${base}?filter=${filter}&sort=${s}`}
                aria-current={s === sort ? 'true' : undefined}
                className={`btn btn-sm ${s === sort ? 'btn-secondary' : 'btn-ghost'}`}
              >
                {s === 'newest' ? 'Newest' : s === 'lowest' ? 'Lowest first' : s === 'highest' ? 'Highest first' : 'Most helpful'}
              </Link>
            ))}
          </div>
        </div>

        {reviews.length === 0 ? (
          <EmptyState
            icon={<Icon name="star" size={28} />}
            title={filter === 'unreplied' ? 'Nothing waiting on you' : 'No reviews here'}
            description={filter === 'unreplied' ? 'Every review has a reply.' : 'Try a different filter.'}
          />
        ) : (
          <ul className="divide-y divide-[var(--color-line)]">
            {reviews.map((r) => (
              <li key={r.id} className="px-5 py-4">
                <ReviewRow locationId={locationId} review={r} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
