'use client';
import { ActionButton } from '@/components/dashboard/action-controls';
import { markNotificationsRead } from '../actions';

export function MarkAllRead({ locationId }: { locationId: string }) {
  return (
    <ActionButton className="btn btn-secondary btn-sm" run={() => markNotificationsRead(locationId)}>
      Mark all read
    </ActionButton>
  );
}
