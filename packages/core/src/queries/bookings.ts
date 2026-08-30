import type { Client } from '../supabase.js';
import type { Tables, TablesInsert, TablesUpdate } from '../db/database.types.js';
import { DAYS, toMinutes } from '../hours.js';

export type Booking = Tables<'bookings'>;
export type BookingResource = Tables<'booking_resources'>;

export const BOOKING_STATUS_LABEL: Record<Booking['status'], string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  rescheduled: 'Rescheduled',
  completed: 'Completed',
  cancelled_by_customer: 'Cancelled by customer',
  cancelled_by_business: 'Cancelled',
  no_show: 'No-show',
};

export async function listBookings(
  db: Client,
  locationId: string,
  opts: { from?: string; to?: string; status?: Booking['status'][] } = {},
) {
  let q = db
    .from('bookings')
    .select('*, services ( name, duration_minutes ), booking_resources ( name, role_title )')
    .eq('location_id', locationId);
  if (opts.from) q = q.gte('starts_at', opts.from);
  if (opts.to) q = q.lte('starts_at', opts.to);
  if (opts.status?.length) q = q.in('status', opts.status);
  const { data, error } = await q.order('starts_at');
  if (error) throw error;
  return data ?? [];
}

export async function countPendingBookings(db: Client, locationId: string) {
  const { count, error } = await db
    .from('bookings')
    .select('id', { count: 'exact', head: true })
    .eq('location_id', locationId)
    .eq('status', 'requested');
  if (error) throw error;
  return count ?? 0;
}

export async function setBookingStatus(db: Client, id: string, status: Booking['status'], reason?: string) {
  const cancelled = status === 'cancelled_by_business' || status === 'cancelled_by_customer';
  const patch: TablesUpdate<'bookings'> = cancelled
    ? { status, cancelled_at: new Date().toISOString(), cancelled_reason: reason ?? null }
    : { status };
  const { data, error } = await db.from('bookings').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function createBooking(db: Client, input: TablesInsert<'bookings'>) {
  const { data, error } = await db.from('bookings').insert(input).select().single();
  if (error) throw error;
  return data;
}

export interface Slot { startsAt: string; endsAt: string; resourceId: string | null }

/**
 * Free slots for a day: walk each availability rule in slot-sized steps, drop
 * anything an exception closes or an existing booking already occupies.
 */
export function computeSlots(
  date: string,
  durationMinutes: number,
  rules: Tables<'availability_rules'>[],
  exceptions: Tables<'availability_exceptions'>[],
  existing: Pick<Booking, 'starts_at' | 'ends_at' | 'resource_id' | 'status'>[],
  timezone: string,
): Slot[] {
  const dow = DAYS[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7]!;
  const slots: Slot[] = [];
  const taken = existing.filter(
    (b) => b.status !== 'cancelled_by_business' && b.status !== 'cancelled_by_customer',
  );

  for (const rule of rules.filter((r) => r.day === dow)) {
    const closed = exceptions.some(
      (e) => e.date === date && e.is_closed && (e.resource_id === null || e.resource_id === rule.resource_id),
    );
    if (closed) continue;

    const start = toMinutes(rule.start_time);
    const end = toMinutes(rule.end_time);
    for (let m = start; m + durationMinutes <= end; m += rule.slot_minutes) {
      const startsAt = isoAt(date, m, timezone);
      const endsAt = isoAt(date, m + durationMinutes, timezone);
      const overlaps = taken.some(
        (b) =>
          b.resource_id === rule.resource_id &&
          new Date(b.starts_at) < new Date(endsAt) &&
          new Date(b.ends_at) > new Date(startsAt),
      );
      if (!overlaps) slots.push({ startsAt, endsAt, resourceId: rule.resource_id });
    }
  }
  return slots.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Wall-clock minutes on a date in a timezone -> a real instant. */
function isoAt(date: string, minutes: number, timezone: string): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  const naive = new Date(`${date}T${h}:${m}:00Z`);
  // Find the UTC offset that timezone had at that moment, then correct for it.
  const local = new Date(naive.toLocaleString('en-US', { timeZone: timezone }));
  const utc = new Date(naive.toLocaleString('en-US', { timeZone: 'UTC' }));
  const offset = local.getTime() - utc.getTime();
  return new Date(naive.getTime() - offset).toISOString();
}

export async function listResources(db: Client, locationId: string) {
  const { data, error } = await db
    .from('booking_resources')
    .select('*, resource_services ( service_id )')
    .eq('location_id', locationId)
    .eq('is_active', true)
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}
