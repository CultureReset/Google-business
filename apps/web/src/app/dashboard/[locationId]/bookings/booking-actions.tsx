'use client';
import { ActionButton } from '@/components/dashboard/action-controls';
import { setBookingStatus } from '../actions';

export function BookingActions({ locationId, bookingId, status }: { locationId: string; bookingId: string; status: string }) {
  if (status === 'requested') {
    return (
      <div className="flex gap-1.5">
        <ActionButton className="btn btn-primary btn-sm" run={() => setBookingStatus(locationId, bookingId, 'confirmed')}>
          Confirm
        </ActionButton>
        <ActionButton
          className="btn btn-ghost btn-sm text-[var(--color-danger)]"
          confirm="Decline this booking request?"
          run={() => setBookingStatus(locationId, bookingId, 'cancelled_by_business', 'Declined by the business')}
        >
          Decline
        </ActionButton>
      </div>
    );
  }
  if (status === 'confirmed') {
    return (
      <div className="flex gap-1.5">
        <ActionButton className="btn btn-ghost btn-sm" run={() => setBookingStatus(locationId, bookingId, 'completed')}>
          Mark done
        </ActionButton>
        <ActionButton className="btn btn-ghost btn-sm" run={() => setBookingStatus(locationId, bookingId, 'no_show')}>
          No-show
        </ActionButton>
      </div>
    );
  }
  return null;
}
