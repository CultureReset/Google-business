'use client';
import { ActionButton } from '@/components/dashboard/action-controls';
import { setCoverPhoto, deletePhoto } from '../actions';
import { setLogoPhoto } from '../listing-actions';

export function PhotoActions({
  locationId, mediaId, isCover, isLogo,
}: {
  locationId: string; mediaId: string; isCover: boolean; isLogo: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {!isCover ? (
        <ActionButton className="btn btn-ghost btn-sm px-1.5" run={() => setCoverPhoto(locationId, mediaId)}>
          Make cover
        </ActionButton>
      ) : null}
      {!isLogo ? (
        <ActionButton className="btn btn-ghost btn-sm px-1.5" run={() => setLogoPhoto(locationId, mediaId)}>
          Make logo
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
