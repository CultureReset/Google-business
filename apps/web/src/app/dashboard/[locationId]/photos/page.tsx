import { media as mediaApi, formatCount, timeAgo } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Chip, EmptyState, PageHeader, StatTile } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { PhotoActions } from './photo-actions';
import { PhotoUploader } from '@/components/dashboard/photo-uploader';

export const dynamic = 'force-dynamic';

export default async function PhotosPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const all = await safe('photos:list', mediaApi.listMedia(db, locationId), []);

  const groups = mediaApi.groupByCategory(all);
  const fromCustomers = all.filter((m) => m.source === 'customer');
  const totalViews = all.reduce((n, m) => n + m.view_count, 0);

  return (
    <>
      <PageHeader
        title="Photos"
        description="Your logo and cover set the first impression. Customer photos appear here too."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Photos" value={formatCount(all.length)} />
        <StatTile label="From customers" value={formatCount(fromCustomers.length)} />
        <StatTile label="Photo views" value={formatCount(totalViews, true)} />
        <StatTile label="Categories used" value={String(groups.length)} />
      </div>

      <Card className="mb-5">
        <CardHeader title="Add photos" description="The first one becomes your cover." />
        <div className="p-5"><PhotoUploader locationId={locationId} /></div>
      </Card>

      {all.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="image" size={28} />}
            title="No photos yet"
            description="Listings with photos get meaningfully more clicks. Add a logo, a cover and a few interiors."
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <Card key={g.category}>
              <CardHeader title={g.label} description={`${g.items.length} ${g.items.length === 1 ? 'photo' : 'photos'}`} />
              <ul className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 lg:grid-cols-4">
                {g.items.map((m) => (
                  <li key={m.id} className="group">
                    <div className="relative overflow-hidden rounded-[10px] bg-[var(--color-surface-3)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.thumbnail_url ?? m.url} alt={m.alt_text ?? m.caption ?? ''} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                      {m.is_cover ? <span className="absolute left-2 top-2"><Chip tone="accent">Cover</Chip></span> : null}
                      {m.is_logo ? <span className="absolute left-2 top-2"><Chip tone="accent">Logo</Chip></span> : null}
                      {m.source === 'customer' ? <span className="absolute right-2 top-2"><Chip>Customer</Chip></span> : null}
                    </div>
                    <div className="mt-1.5">
                      {m.caption ? <p className="truncate text-xs">{m.caption}</p> : null}
                      <p className="muted text-[11px]">{timeAgo(m.created_at)} · {formatCount(m.view_count)} views</p>
                      <div className="mt-1.5"><PhotoActions locationId={locationId} mediaId={m.id} isCover={m.is_cover} isLogo={m.is_logo} /></div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
