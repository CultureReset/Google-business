import { posts as postsApi, timeAgo, formatCount } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Chip, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { PostComposer } from './composer';
import { PostActions } from './post-actions';

export const dynamic = 'force-dynamic';

export default async function PostsPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const all = await safe('posts:list', postsApi.listPosts(db, locationId, { limit: 100 }), []);

  const live = all.filter((p) => p.status === 'live');
  const other = all.filter((p) => p.status !== 'live');

  return (
    <>
      <PageHeader
        title="Posts"
        description="Updates show on your profile for a week. Offers and events run to their own dates."
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Live now" description={`${live.length} showing on your profile`} />
            {live.length === 0 ? (
              <EmptyState icon={<Icon name="megaphone" size={28} />} title="Nothing live" description="A current post keeps the profile looking active." />
            ) : (
              <ul className="divide-y divide-[var(--color-line)]">
                {live.map((p) => <li key={p.id} className="px-5 py-4"><PostCard locationId={locationId} post={p} /></li>)}
              </ul>
            )}
          </Card>

          {other.length > 0 ? (
            <Card>
              <CardHeader title="Drafts, scheduled and expired" />
              <ul className="divide-y divide-[var(--color-line)]">
                {other.map((p) => <li key={p.id} className="px-5 py-4"><PostCard locationId={locationId} post={p} /></li>)}
              </ul>
            </Card>
          ) : null}
        </div>

        <aside>
          <Card className="lg:sticky lg:top-20">
            <CardHeader title="Write a post" />
            <div className="p-5"><PostComposer locationId={locationId} /></div>
          </Card>
        </aside>
      </div>
    </>
  );
}

function PostCard({ locationId, post }: { locationId: string; post: Awaited<ReturnType<typeof postsApi.listPosts>>[number] }) {
  const tone = post.status === 'live' ? 'success' : post.status === 'scheduled' ? 'accent' : post.status === 'expired' ? 'default' : 'warning';
  return (
    <article>
      <div className="flex flex-wrap items-center gap-2">
        <Chip>{postsApi.POST_TYPE_LABEL[post.type]}</Chip>
        <Chip tone={tone}>{post.status}</Chip>
        <span className="muted text-xs">
          {post.status === 'scheduled' && post.publish_at
            ? `goes live ${timeAgo(post.publish_at)}`
            : post.published_at
              ? timeAgo(post.published_at)
              : 'not published'}
        </span>
      </div>

      {post.title ? <h3 className="mt-2 font-semibold">{post.title}</h3> : null}
      {post.body ? <p className="muted mt-1 line-clamp-3 text-sm leading-relaxed">{post.body}</p> : null}

      {post.status === 'live' ? (
        <p className="muted mt-2 text-xs">
          {formatCount(post.view_count)} views · {formatCount(post.click_count)} clicks
          {post.expires_at ? ` · stops showing ${timeAgo(post.expires_at)}` : ''}
        </p>
      ) : null}

      <div className="mt-3"><PostActions locationId={locationId} postId={post.id} status={post.status} /></div>
    </article>
  );
}
