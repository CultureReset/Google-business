import Link from 'next/link';
import { insights, formatCount, formatDelta, percentChange } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, StatTile, PageHeader } from '@/components/ui';
import { LineChart } from '@/components/charts/line-chart';
import { RankedBars } from '@/components/charts/ranked-bars';
import { BarChart } from '@/components/charts/bar-chart';
import { MetricTable } from './table';

export const dynamic = 'force-dynamic';

/**
 * Performance: views, actions, what people searched for, and where they were.
 * One y-axis per chart; two measures of different scale never share one.
 */
export default async function PerformancePage({
  params, searchParams,
}: {
  params: Promise<{ locationId: string }>;
  searchParams: Promise<{ days?: string }>;
}) {
  const { locationId } = await params;
  const { days: daysParam } = await searchParams;
  const days = [7, 28, 90].includes(Number(daysParam)) ? Number(daysParam) : 28;

  const db = await getServerClient();
  const range = insights.dateRange(days);
  const prev = { from: shift(range.from, -days), to: shift(range.to, -days) };

  const [metrics, prevMetrics, terms, origins, callsByHour] = await Promise.all([
    safe('perf:metrics', insights.getMetrics(db, locationId, range.from, range.to), []),
    safe('perf:prev', insights.getMetrics(db, locationId, prev.from, prev.to), []),
    safe('perf:terms', insights.getSearchTerms(db, locationId), []),
    safe('perf:origins', insights.getDirectionOrigins(db, locationId, days), []),
    safe('perf:calls', insights.getCallsByHour(db, locationId, days), []),
  ]);

  const t = (m: Parameters<typeof insights.total>[1]) => insights.total(metrics, m);
  const p = (m: Parameters<typeof insights.total>[1]) => insights.total(prevMetrics, m);
  const delta = (m: Parameters<typeof insights.total>[1]) => formatDelta(percentChange(t(m), p(m)));

  const views = t(insights.IMPRESSION_METRICS);
  const base = `/dashboard/${locationId}/performance`;

  return (
    <>
      <PageHeader
        title="Performance"
        description="How people find you, and what they do next."
        action={
          <div className="flex gap-1" role="group" aria-label="Date range">
            {insights.RANGE_PRESETS.map((r) => (
              <Link
                key={r.days}
                href={`${base}?days=${r.days}`}
                aria-current={r.days === days ? 'true' : undefined}
                className={`btn btn-sm ${r.days === days ? 'btn-primary' : 'btn-secondary'}`}
              >
                {r.days}d
              </Link>
            ))}
          </div>
        }
      />

      <section className="mb-5">
        <p className="muted text-xs font-semibold uppercase tracking-wide">Total views · last {days} days</p>
        <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums">{formatCount(views)}</p>
        <p className="muted mt-1 text-sm">
          <span className={deltaTone(delta(insights.IMPRESSION_METRICS))}>{delta(insights.IMPRESSION_METRICS)}</span>{' '}
          vs the previous {days} days
        </p>
      </section>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Website" value={formatCount(t('website_clicks'))} delta={delta('website_clicks')} />
        <StatTile label="Directions" value={formatCount(t('direction_requests'))} delta={delta('direction_requests')} />
        <StatTile label="Calls" value={formatCount(t('call_clicks'))} delta={delta('call_clicks')} />
        <StatTile label="Messages" value={formatCount(t('message_conversations'))} delta={delta('message_conversations')} />
        <StatTile label="Bookings" value={formatCount(t('bookings'))} delta={delta('bookings')} />
      </div>

      <div className="space-y-5">
        <Card>
          <CardHeader title="Views" description="Where your profile appeared" />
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
          <CardHeader title="Actions" description="What people did after finding you" />
          <div className="px-5 pb-5 pt-4">
            <LineChart
              valueLabel="Actions"
              series={[
                { key: 'website', label: 'Website', slot: 1, points: insights.daily(metrics, 'website_clicks') },
                { key: 'directions', label: 'Directions', slot: 2, points: insights.daily(metrics, 'direction_requests') },
                { key: 'calls', label: 'Calls', slot: 3, points: insights.daily(metrics, 'call_clicks') },
                { key: 'messages', label: 'Messages', slot: 4, points: insights.daily(metrics, 'message_conversations') },
                { key: 'bookings', label: 'Bookings', slot: 5, points: insights.daily(metrics, 'bookings') },
              ]}
            />
            {/* The palette's light-mode contrast warning is relieved by the
                legend values above and by this table view. */}
            <MetricTable
              rows={insights.daily(metrics, 'website_clicks').map((d, i) => ({
                date: d.date,
                values: [
                  d.value,
                  insights.daily(metrics, 'direction_requests')[i]?.value ?? 0,
                  insights.daily(metrics, 'call_clicks')[i]?.value ?? 0,
                  insights.daily(metrics, 'message_conversations')[i]?.value ?? 0,
                  insights.daily(metrics, 'bookings')[i]?.value ?? 0,
                ],
              }))}
              columns={['Website', 'Directions', 'Calls', 'Messages', 'Bookings']}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="How people searched"
            description="Direct means they searched your name; discovery means they searched a category."
          />
          <div className="px-5 pb-5 pt-4">
            <LineChart
              valueLabel="Searches"
              series={[
                { key: 'direct', label: 'Direct', slot: 1, points: insights.daily(metrics, 'search_direct') },
                { key: 'discovery', label: 'Discovery', slot: 2, points: insights.daily(metrics, 'search_discovery') },
                { key: 'branded', label: 'Branded', slot: 3, points: insights.daily(metrics, 'search_branded') },
              ]}
            />
          </div>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Top search terms" description="What people typed to find you this month" />
            <div className="px-5 pb-5 pt-4">
              <RankedBars rows={terms.map((s) => ({ label: s.term, value: s.impressions }))} valueLabel="searches" />
            </div>
          </Card>

          <Card>
            <CardHeader title="Where directions start" description={`Last ${days} days`} />
            <div className="px-5 pb-5 pt-4">
              <RankedBars rows={origins.map((o) => ({ label: o.place, value: o.count }))} valueLabel="direction requests" />
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader title="When people call" description="Calls by hour of day" />
          <div className="px-5 pb-5 pt-4">
            <BarChart bars={callsByHour.map((c) => ({ label: formatHour(c.hour), value: c.count }))} />
          </div>
        </Card>
      </div>
    </>
  );
}

function deltaTone(d: string) {
  if (d === 'new') return 'muted';
  return d.startsWith('-') ? 'font-semibold text-[var(--color-danger)]' : 'font-semibold text-[var(--color-success)]';
}

function formatHour(h: number) {
  if (h === 0) return '12 AM';
  if (h === 12) return '12 PM';
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

function shift(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
