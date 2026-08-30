import Link from 'next/link';
import type { SearchResult } from '@gbp/core/queries/search';
import { formatCount, formatDistance } from '@gbp/core';
import { Stars, Chip } from '@/components/ui';

/** One business in a results list or a shelf. */
export function PlaceCard({ place, showDistance = true }: { place: SearchResult; showDistance?: boolean }) {
  return (
    <Link
      href={`/place/${place.slug}`}
      className="card group flex gap-4 overflow-hidden p-3 transition-shadow hover:shadow-[var(--shadow-pop)]"
    >
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[10px] bg-[var(--color-surface-3)] sm:h-28 sm:w-28">
        {place.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={place.cover_url} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
        <h3 className="truncate font-semibold group-hover:text-[var(--color-accent)]">{place.name}</h3>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {place.rating_count > 0 ? (
            <>
              <Stars value={place.rating_average} showValue />
              <span className="muted text-xs">({formatCount(place.rating_count, true)})</span>
            </>
          ) : (
            <span className="muted text-xs">No reviews yet</span>
          )}
          {place.primary_category ? <span className="muted text-xs">· {place.primary_category}</span> : null}
        </div>

        <p className="muted truncate text-sm">
          {[place.locality, place.administrative_area].filter(Boolean).join(', ')}
          {showDistance && place.distance_meters != null ? ` · ${formatDistance(place.distance_meters)}` : ''}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          {place.is_open === true ? <Chip tone="success">Open</Chip> : null}
          {place.is_open === false ? <Chip>Closed</Chip> : null}
          {place.photo_count > 0 ? <Chip>{formatCount(place.photo_count)} photos</Chip> : null}
        </div>
      </div>
    </Link>
  );
}
