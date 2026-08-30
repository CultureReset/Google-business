import Link from 'next/link';
import { redirect } from 'next/navigation';
import { formatCount, timeAgo } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Stars, Avatar, StatTile, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { signOut } from '@/app/auth-actions';

export const dynamic = 'force-dynamic';

/** What a person has contributed, and the way out. */
export default async function AccountPage() {
  const viewer = await getViewer();
  if (!viewer) redirect('/signin?next=/account');

  const db = await getServerClient();
  const [profile, reviews, photos, answers, follows] = await Promise.all([
    db.from('profiles').select('*').eq('id', viewer.id).single().then((r) => r.data),
    safe('account:reviews',
      db.from('reviews').select('*, locations ( slug, name )').eq('author_id', viewer.id)
        .order('created_at', { ascending: false })
        .then((r) => { if (r.error) throw r.error; return r.data ?? []; }), []),
    safe('account:photos',
      db.from('media').select('id, url, thumbnail_url, locations ( slug, name )').eq('uploaded_by', viewer.id)
        .is('deleted_at', null).limit(12)
        .then((r) => { if (r.error) throw r.error; return r.data ?? []; }), []),
    safe('account:answers',
      db.from('answers').select('id, body, created_at').eq('author_id', viewer.id).limit(10)
        .then((r) => { if (r.error) throw r.error; return r.data ?? []; }), []),
    safe('account:follows',
      db.from('follows').select('locations ( slug, name )').eq('user_id', viewer.id)
        .then((r) => { if (r.error) throw r.error; return r.data ?? []; }), []),
  ]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <PageHeader title="Your account" />

      <Card className="mb-5">
        <div className="flex items-center gap-4 p-5">
          <Avatar name={viewer.displayName} url={viewer.avatarUrl} size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold">{viewer.displayName}</p>
            <p className="muted text-sm">{viewer.email}</p>
          </div>
          <Link href="/dashboard" className="btn btn-secondary btn-sm">Business dashboard</Link>
        </div>
      </Card>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Reviews" value={formatCount(reviews.length)} />
        <StatTile label="Photos" value={formatCount(photos.length)} />
        <StatTile label="Answers" value={formatCount(answers.length)} />
        <StatTile label="Following" value={formatCount(follows.length)} />
      </div>

      <div className="space-y-5">
        <Card>
          <CardHeader title="Your reviews" action={<Link href="/saved" className="btn btn-ghost btn-sm">Saved places</Link>} />
          {reviews.length === 0 ? (
            <EmptyState icon={<Icon name="star" size={26} />} title="No reviews yet" description="Reviews you leave show up here." />
          ) : (
            <ul className="divide-y divide-[var(--color-line)]">
              {reviews.map((r) => (
                <li key={r.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {r.locations ? (
                      <Link href={`/place/${r.locations.slug}`} className="font-semibold hover:underline">{r.locations.name}</Link>
                    ) : null}
                    <Stars value={r.rating} size={12} />
                    <span className="muted text-xs">{timeAgo(r.created_at)}</span>
                  </div>
                  {r.body ? <p className="muted mt-1 line-clamp-2 text-sm">{r.body}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {photos.length > 0 ? (
          <Card>
            <CardHeader title="Your photos" />
            <div className="grid grid-cols-3 gap-1 p-1 sm:grid-cols-6">
              {photos.map((m) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={m.id} src={m.thumbnail_url ?? m.url} alt="" className="aspect-square w-full rounded-md object-cover" loading="lazy" />
              ))}
            </div>
          </Card>
        ) : null}

        {follows.length > 0 ? (
          <Card>
            <CardHeader title="Following" />
            <ul className="divide-y divide-[var(--color-line)]">
              {follows.map((f, i) =>
                f.locations ? (
                  <li key={i} className="px-5 py-3">
                    <Link href={`/place/${f.locations.slug}`} className="hover:underline">{f.locations.name}</Link>
                  </li>
                ) : null,
              )}
            </ul>
          </Card>
        ) : null}

        <Card>
          <CardHeader title="Session" />
          <div className="p-5">
            <form action={signOut}>
              <button type="submit" className="btn btn-secondary">Sign out</button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
