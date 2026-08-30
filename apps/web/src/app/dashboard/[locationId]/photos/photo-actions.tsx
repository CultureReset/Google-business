'use client';
import { ActionButton } from '@/components/dashboard/action-controls';
import { setCoverPhoto, deletePhoto } from '../actions';

export function PhotoActions({ locationId, mediaId, isCover }: { locationId: string; mediaId: string; isCover: boolean }) {
  return (
    <div className="flex flex-wrap gap-1">
      {!isCover ? (
        <ActionButton className="btn btn-ghost btn-sm px-1.5" run={() => setCoverPhoto(locationId, mediaId)}>
          Make cover
        </ActionButton>
      ) : null}
      <ActionButton
        className="btn btn-ghost btn-sm px-1.5 text-[var(--color-danger)]"
        confirm="Delete this photo?"
        run={() => deletePhoto(locationId, mediaId)}
      >
        Delete
      </ActionButton>
    </div>
  );
}
