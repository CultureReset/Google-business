import { bookings as bookingsApi, settings as settingsApi, formatPrice, formatDateTime, formatPhone } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Chip, EmptyState, PageHeader, StatTile, Tabs } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { BookingActions } from './booking-actions';
import { Capacity } from './capacity';

export const dynamic = 'force-dynamic';

export default async function BookingsPage({
  params, searchParams,
}: {
  params: Promise<{ locationId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locationId } = await params;
  const { tab: tabParam } = await searchParams;
  const tab = tabParam === 'capacity' ? 'capacity' : 'schedule';
  const db = await getServerClient();

  const [all, resources, rules] = await Promise.all([
    safe('bookings:list', bookingsApi.listBookings(db, locationId), []),
    safe('bookings:resources', bookingsApi.listResources(db, locationId), []),
    safe('bookings:availability', settingsApi.listAvailability(db, locationId), []),
  ]);

  const now = Date.now();
  const upcoming = all.filter((b) => new Date(b.starts_at).getTime() >= now && !b.status.startsWith('cancelled'));
  const requested = all.filter((b) => b.status === 'requested');
  const past = all.filter((b) => new Date(b.starts_at).getTime() < now);
  const noShows = past.filter((b) => b.status === 'no_show');

  return (
    <>
      <PageHeader title="Bookings" description="Appointments customers made from your profile." />

      <div className="mb-5">
        <Tabs
          tabs={[{ id: 'schedule', label: 'Schedule' }, { id: 'capacity', label: 'Staff & availability' }]}
          active={tab}
          hrefFor={(id) => (id === 'schedule' ? `/dashboard/${locationId}/bookings` : `/dashboard/${locationId}/bookings?tab=capacity`)}
        />
      </div>

      {tab === 'capacity' ? (
        <Card>
          <CardHeader title="Staff and availability" description="Who can be booked, and when." />
          <div className="p-5"><Capacity locationId={locationId} resources={resources} rules={rules} /></div>
        </Card>
      ) : (
      <>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Upcoming" value={String(upcoming.length)} />
        <StatTile label="To confirm" value={String(requested.length)} />
        <StatTile label="Staff" value={String(resources.length)} />
        <StatTile label="No-shows" value={String(noShows.length)} hint="all time" />
      </div>

      {all.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="calendar" size={28} />}
            title="No bookings yet"
            description="Mark a service as bookable and add availability to start taking appointments."
          />
        </Card>
      ) : (
        <div className="space-y-5">
          <BookingList locationId={locationId} title="Upcoming" bookings={upcoming} empty="Nothing on the calendar." />
          <BookingList locationId={locationId} title="Past" bookings={past.slice(0, 20)} empty="No past bookings." />
        </div>
      )}
      </>
      )}
    </>
  );
}

function BookingList({
  locationId, title, bookings, empty,
}: {
  locationId: string;
  title: string;
  bookings: Awaited<ReturnType<typeof bookingsApi.listBookings>>;
  empty: string;
}) {
  return (
    <Card>
      <CardHeader title={title} description={`${bookings.length} ${bookings.length === 1 ? 'booking' : 'bookings'}`} />
      {bookings.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        <ul className="divide-y divide-[var(--color-line)]">
          {bookings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-start gap-4 px-5 py-3.5">
              <div className="w-36 shrink-0">
                <p className="text-sm font-semibold">{formatDateTime(b.starts_at, b.timezone)}</p>
                <p className="muted text-xs">{b.services?.duration_minutes ? `${b.services.duration_minutes} min` : ''}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{b.customer_name}</p>
                <p className="muted text-sm">
                  {b.services?.name ?? 'Appointment'}
                  {b.booking_resources?.name ? ` · ${b.booking_resources.name}` : ''}
                </p>
                <p className="muted text-xs">
                  {[b.customer_email, formatPhone(b.customer_phone)].filter(Boolean).join(' · ')}
                </p>
                {b.notes ? <p className="muted mt-1 text-sm">“{b.notes}”</p> : null}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <div className="flex items-center gap-2">
                  {b.price_cents ? <span className="text-sm font-semibold tabular-nums">{formatPrice(b.price_cents, b.currency)}</span> : null}
                  <Chip tone={statusTone(b.status)}>{bookingsApi.BOOKING_STATUS_LABEL[b.status]}</Chip>
                </div>
                <BookingActions locationId={locationId} bookingId={b.id} status={b.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function statusTone(s: string): 'default' | 'accent' | 'success' | 'warning' | 'danger' {
  if (s === 'confirmed') return 'success';
  if (s === 'requested') return 'warning';
  if (s === 'completed') return 'accent';
  if (s === 'no_show' || s.startsWith('cancelled')) return 'danger';
  return 'default';
}
