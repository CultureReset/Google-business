import Link from 'next/link';
import { redirect } from 'next/navigation';
import { formatCount } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Stars, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

export default async function SavedPage() {
  const viewer = await getViewer();
  if (!viewer) redirect('/signin?next=/saved');

  const db = await getServerClient();
  const lists = await safe(
    'saved:lists',
    db
      .from('saved_lists')
      .select('*, saved_places ( id, note, locations ( id, slug, name, locality, administrative_area, rating_average, rating_count ) )')
      .eq('user_id', viewer.id)
      .order('is_default', { ascending: false })
      .then((r) => { if (r.error) throw r.error; return r.data ?? []; }),
    [],
  );

  const total = lists.reduce((n, l) => n + l.saved_places.length, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <PageHeader title="Saved places" description={`${total} ${total === 1 ? 'place' : 'places'} across ${lists.length} ${lists.length === 1 ? 'list' : 'lists'}.`} />

      {total === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="bookmark" size={28} />}
            title="Nothing saved yet"
            description="Tap Save on any business and it lands here."
            action={<Link href="/search" className="btn btn-primary">Find somewhere</Link>}
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {lists.map((list) => (
            <Card key={list.id}>
              <CardHeader
                title={`${list.emoji ?? ''} ${list.name}`.trim()}
                description={`${list.saved_places.length} ${list.saved_places.length === 1 ? 'place' : 'places'}`}
              />
              {list.saved_places.length === 0 ? (
                <EmptyState title="Empty for now" />
              ) : (
                <ul className="divide-y divide-[var(--color-line)]">
                  {list.saved_places.map((sp) =>
                    sp.locations ? (
                      <li key={sp.id}>
                        <Link href={`/place/${sp.locations.slug}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-[var(--color-surface-2)]">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{sp.locations.name}</p>
                            <p className="muted truncate text-sm">
                              {[sp.locations.locality, sp.locations.administrative_area].filter(Boolean).join(', ')}
                            </p>
                            {sp.note ? <p className="muted mt-0.5 text-sm">“{sp.note}”</p> : null}
                          </div>
                          {sp.locations.rating_count > 0 ? (
                            <span className="flex shrink-0 items-center gap-1 text-sm">
                              <Stars value={sp.locations.rating_average} size={12} showValue />
                              <span className="muted text-xs">({formatCount(sp.locations.rating_count)})</span>
                            </span>
                          ) : null}
                          <Icon name="chevron" size={16} className="muted shrink-0" />
                        </Link>
                      </li>
                    ) : null,
                  )}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
