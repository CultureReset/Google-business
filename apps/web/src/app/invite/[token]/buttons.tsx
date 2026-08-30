'use client';
import { ActionButton } from '@/components/dashboard/action-controls';
import { acceptInvitation, declineInvitation } from '@/app/dashboard/invitation-actions';

export function InviteButtons({ token, where }: { token: string; where: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton className="btn btn-primary" run={() => acceptInvitation(token)}>
        Accept and join
      </ActionButton>
      <ActionButton
        className="btn btn-ghost"
        confirm={`Decline the invitation to ${where}?`}
        run={() => declineInvitation(token)}
      >
        Decline
      </ActionButton>
    </div>
  );
}
