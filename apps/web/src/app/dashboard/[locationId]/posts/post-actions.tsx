'use client';
import { ActionButton } from '@/components/dashboard/action-controls';
import { publishPost, deletePost } from '../actions';

export function PostActions({ locationId, postId, status }: { locationId: string; postId: string; status: string }) {
  return (
    <div className="flex gap-2">
      {status !== 'live' ? (
        <ActionButton className="btn btn-secondary btn-sm" run={() => publishPost(locationId, postId)}>
          Publish now
        </ActionButton>
      ) : null}
      <ActionButton
        className="btn btn-ghost btn-sm text-[var(--color-danger)]"
        confirm="Remove this post from your profile?"
        run={() => deletePost(locationId, postId)}
      >
        Remove
      </ActionButton>
    </div>
  );
}
