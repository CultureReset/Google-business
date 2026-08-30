import Link from 'next/link';
import {
  insights, reviews as reviewsApi, messages as messagesApi, qa,
  bookings as bookingsApi, notifications as notificationsApi, posts as postsApi,
  formatCount, formatDelta, percentChange, timeAgo, getOpenState,
} from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';
import { safe } from '@/lib/safe';
import { Card, CardHeader, StatTile, Stars, Chip, EmptyState, Avatar, Bar, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { LineChart } from '@/components/charts/line-chart';

export const dynamic = 'force-dynamic';

/**
 * Dashboard home: what needs the owner today, then how the last 28 days went.
 * Tasks come first deliberately -- this screen exists to be acted on.
 */
export default async function DashboardHome({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const viewer = await getViewer();

  const { data: location } = await db
    .from('locations')
    .select('*, business_hours(*), special_hours(*), location_categories(is_primary), media(id)')
    .eq('id', locationId)
    .single();

  const range = insights.dateRange(28);
  const previous = { from: shift(range.from, -28), to: shift(range.to, -28) };

  const [metrics, prevMetrics, unreplied, conversations, unanswered, pending, edits, recentReviews, livePosts] =
    await Promise.all([
      safe('home:metrics', insights.getMetrics(db, locationId, range.from, range.to), []),
      safe('home:prevMetrics', insights.getMetrics(db, locationId, previous.from, previous.to), []),
      safe('home:unreplied', reviewsApi.listReviews(db, locationId, { filter: 'unreplied', limit: 5 }), { reviews: [], total: 0 }),
      safe('home:conversations', messagesApi.listConversations(db, locationId), []),
      safe('home:unanswered', qa.countUnanswered(db, locationId), 0),
      safe('home:pending', bookingsApi.countPendingBookings(db, locationId), 0),
      safe('home:edits', notificationsApi.listSuggestedEdits(db, locationId), []),
      safe('home:recentReviews', reviewsApi.listReviews(db, locationId, { limit: 4 }), { reviews: [], total: 0 }),
      safe('home:posts', postsApi.listLivePosts(db, locationId, 1), []),
    ]);

  const base = `/dashboard/${locationId}`;
  const views = insights.total(metrics, insights.IMPRESSION_METRICS);
  const prevViews = insights.total(prevMetrics, insights.IMPRESSION_METRICS);
  const actions = insights.total(metrics, insights.ACTION_METRICS);
  const prevActions = insights.total(prevMetrics, insights.ACTION_METRICS);
  const calls = insights.total(metrics, 'call_clicks');
  const prevCalls = insights.total(prevMetrics, 'call_clicks');
  const directions = insights.total(metrics, 'direction_requests');
  const prevDirections = insights.total(prevMetrics, 'direction_requests');

  const unreadConversations = conversations.reduce((n, c) => n + c.unread_for_business, 0);

  // Tasks are only listed when there is genuinely something to do.
  const tasks = [
    unreplied.reviews.length > 0 && {
      icon: 'star' as const,
      title: `${unreplied.reviews.length} ${unreplied.reviews.length === 1 ? 'review needs' : 'reviews need'} a reply`,
      body: 'Replying publicly is the single clearest signal that someone is home.',
      href: `${base}/reviews?filter=unreplied`,
      cta: 'Reply',
      tone: 'accent' as const,
    },
    unreadConversations > 0 && {
      icon: 'chat' as const,
      title: `${unreadConversations} unread ${unreadConversations === 1 ? 'message' : 'messages'}`,
      body: 'Customers who message expect an answer the same day.',
      href: `${base}/messages`,
      cta: 'Open inbox',
      tone: 'accent' as const,
    },
    pending > 0 && {
      icon: 'calendar' as const,
      title: `${pending} booking ${pending === 1 ? 'request' : 'requests'} to confirm`,
      body: 'Unconfirmed requests are not on anyone’s calendar yet.',
      href: `${base}/bookings`,
      cta: 'Review',
      tone: 'warning' as const,
    },
    unanswered > 0 && {
      icon: 'help' as const,
      title: `${unanswered} unanswered ${unanswered === 1 ? 'question' : 'questions'}`,
      body: 'Your answer is badged as the owner’s, so it carries weight.',
      href: `${base}/questions`,
      cta: 'Answer',
      tone: 'default' as const,
    },
    edits.length > 0 && {
      icon: 'edit' as const,
      title: `${edits.length} suggested ${edits.length === 1 ? 'edit' : 'edits'} from customers`,
      body: 'Someone thinks your details are out of date. Accept or reject each one.',
      href: `${base}/info`,
      cta: 'Review',
      tone: 'warning' as const,
    },
    location && location.verification_status !== 'verified' && {
      icon: 'badge' as const,
      title: 'Your listing is not verified',
      body: 'Unverified listings rank lower and cannot use some features.',
      href: `${base}/verification`,
      cta: 'Get verified',
      tone: 'warning' as const,
    },
    livePosts.length === 0 && {
      icon: 'megaphone' as const,
      title: 'No live posts',
      body: 'Posts expire after a week. A current one keeps the profile looking active.',
      href: `${base}/posts`,
      cta: 'Write a post',
      tone: 'default' as const,
    },
  ].filter(Boolean) as {
    icon: 'star' | 'chat' | 'calendar' | 'help' | 'edit' | 'badge' | 'megaphone';
    title: string; body: string; href: string; cta: string; tone: 'accent' | 'warning' | 'default';
  }[];

  const completeness = location ? profileCompleteness(location) : { percent: 0, missing: [] };
  const openState = location
    ? getOpenState(location.business_hours, location.special_hours, location.timezone)
    : null;

  return (
    <>
      <PageHeader
        title={`Good ${partOfDay()}, ${viewer?.displayName.split(' ')[0] ?? 'there'}`}
        description={
          openState
            ? `${location?.name} · ${openState.isOpen ? 'Open now' : 'Closed'} · ${openState.label}`
            : location?.name
        }
      />

      {tasks.length > 0 ? (
        <Card className="mb-5">
          <CardHeader title="Needs you today" description={`${tasks.length} ${tasks.length === 1 ? 'thing' : 'things'} to look at`} />
          <ul className="divide-y divide-[var(--color-line)]">
            {tasks.map((t) => (
              <li key={t.title} className="flex items-start gap-3 px-5 py-3.5">
                <span
                  className={`mt-0.5 shrink-0 ${t.tone === 'warning' ? 'text-[var(--color-warning)]' : t.tone === 'accent' ? 'text-[var(--color-accent)]' : 'text-[var(--color-ink-3)]'}`}
                >
                  <Icon name={t.icon} size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{t.title}</p>
                  <p className="muted mt-0.5 text-sm">{t.body}</p>
                </div>
                <Link href={t.href} className="btn btn-secondary btn-sm shrink-0">{t.cta}</Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Card className="mb-5">
          <EmptyState
            icon={<Icon name="check" size={28} />}
            title="Nothing needs you right now"
            description="Every review is answered, the inbox is clear, and your details are up to date."
          />
        </Card>
      )}

      <section aria-labelledby="last28" className="mb-5">
        <h2 id="last28" className="section-title mb-3">Last 28 days</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Views" value={formatCount(views, true)} delta={formatDelta(percentChange(views, prevViews))} hint="vs previous 28 days" />
          <StatTile label="Actions" value={formatCount(actions, true)} delta={formatDelta(percentChange(actions, prevActions))} hint="clicks, calls, bookings" />
          <StatTile label="Calls" value={formatCount(calls)} delta={formatDelta(percentChange(calls, prevCalls))} />
          <StatTile label="Directions" value={formatCount(directions)} delta={formatDelta(percentChange(directions, prevDirections))} />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="How people found you"
              description="Views on search and maps"
              action={<Link href={`${base}/performance`} className="btn btn-ghost btn-sm">Full report</Link>}
            />
            <div className="px-5 pb-5 pt-4">
              <LineChart
                valueLabel="Views"
                series={[
                  { key: 'search', label: 'Search', slot: 1, points: insights.daily(metrics, ['impressions_search_mobile', 'impressions_search_desktop']) },
                  { key: 'maps', label: 'Maps', slot: 2, points: insights.daily(metrics, ['impressions_maps_mobile', 'impressions_maps_desktop']) },
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Recent reviews"
              action={<Link href={`${base}/reviews`} className="btn btn-ghost btn-sm">All reviews</Link>}
            />
            {recentReviews.reviews.length === 0 ? (
              <EmptyState title="No reviews yet" description="They will show up here as soon as customers leave them." />
            ) : (
              <ul className="divide-y divide-[var(--color-line)]">
                {recentReviews.reviews.map((r) => (
                  <li key={r.id} className="flex gap-3 px-5 py-3.5">
                    <Avatar name={r.author_name} url={r.author_avatar} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2">
                        <span className="text-sm font-semibold">{r.author_name}</span>
                        <Stars value={r.rating} size={12} />
                        <span className="muted text-xs">{timeAgo(r.created_at)}</span>
                        {r.review_replies === null ? <Chip tone="warning">Needs a reply</Chip> : null}
                      </div>
                      {r.body ? <p className="muted mt-1 line-clamp-2 text-sm">{r.body}</p> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader title="Profile strength" />
            <div className="px-5 pb-5 pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold tabular-nums">{completeness.percent}%</span>
                <span className="muted text-sm">complete</span>
              </div>
              <div className="mt-2"><Bar percent={completeness.percent} /></div>
              {completeness.missing.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {completeness.missing.map((m) => (
                    <li key={m.label} className="flex items-center gap-2 text-sm">
                      <span className="text-[var(--color-ink-3)]"><Icon name="plus" size={14} /></span>
                      <Link href={`${base}${m.href}`} className="hover:underline">{m.label}</Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted mt-3 text-sm">Everything is filled in.</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Rating" />
            <div className="px-5 pb-5 pt-4">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold tracking-tight">{(location?.rating_average ?? 0).toFixed(1)}</span>
                <div>
                  <Stars value={location?.rating_average ?? 0} size={14} />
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
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}

function partOfDay() {
  const h = new Date().getHours();
  return h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
}

function shift(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The checklist behind the "profile strength" meter. */
function profileCompleteness(l: {
  description: string | null; primary_phone: string | null; website_url: string | null;
  address_line1: string | null; business_hours: unknown[]; media: unknown[];
  location_categories: unknown[]; opening_date: string | null;
}) {
  const checks = [
    { ok: !!l.description, label: 'Add a description', href: '/info' },
    { ok: !!l.primary_phone, label: 'Add a phone number', href: '/info' },
    { ok: !!l.website_url, label: 'Add your website', href: '/info' },
    { ok: !!l.address_line1, label: 'Add your address', href: '/info' },
    { ok: l.business_hours.length > 0, label: 'Set your opening hours', href: '/info' },
    { ok: l.media.length >= 3, label: 'Add at least three photos', href: '/photos' },
    { ok: l.location_categories.length > 0, label: 'Choose a category', href: '/info' },
    { ok: !!l.opening_date, label: 'Add your opening date', href: '/info' },
  ];
  const done = checks.filter((c) => c.ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter((c) => !c.ok),
  };
}
