import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  PROFILE_TABS,
  formatAddress, formatCount, formatPhone, formatPrice, formatPriceRange, prettyUrl, timeAgo,
  media as mediaApi, reviews as reviewsApi, posts as postsApi, commerce, qa,
} from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';
import { Card, CardHeader, Stars, Chip, Avatar, Bar, EmptyState, Tabs } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { HoursBlock } from '@/components/public/hours-block';
import { ActionRow } from '@/components/public/action-row';
import { PhotoUploader } from '@/components/dashboard/photo-uploader';
import { ReviewComposer, QuestionComposer, AnswerComposer, MessagePanel, SaveButton } from './interactions';
import { safe } from '@/lib/safe';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string; rating?: string; review?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const db = await getServerClient();
  const { data } = await db.from('locations').select('name, description, locality').eq('slug', slug).maybeSingle();
  if (!data) return { title: 'Not found' };
  return {
    title: `${data.name}${data.locality ? ` · ${data.locality}` : ''}`,
    description: data.description?.slice(0, 160) ?? undefined,
  };
}

export default async function PlacePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const tab = (PROFILE_TABS.find((t) => t.id === sp.tab)?.id ?? 'overview') as string;

  const db = await getServerClient();
  const viewer = await getViewer();
  const location = await locationOrNull(db, slug);
  if (!location) notFound();

  const [photos, reviewData, livePosts, products, services, menu, questions, messageSettings, myReview, mySave] =
    await Promise.all([
    safe('place:media', mediaApi.listMedia(db, location.id), []),
    safe('place:reviews', reviewsApi.listReviews(db, location.id, { limit: 20 }), { reviews: [], total: 0 }),
    safe('place:posts', postsApi.listLivePosts(db, location.id), []),
    safe('place:products', commerce.listProducts(db, location.id), []),
    safe('place:services', commerce.listServices(db, location.id), []),
    safe('place:menu', commerce.getMenu(db, location.id), null),
    safe('place:questions', qa.listQuestions(db, location.id, 10), []),
    db.from('message_settings').select('is_enabled, welcome_message').eq('location_id', location.id).maybeSingle().then((r) => r.data),
    viewer
      ? db.from('reviews').select('id').eq('location_id', location.id).eq('author_id', viewer.id).maybeSingle().then((r) => r.data)
      : Promise.resolve(null),
    viewer
      ? db.from('saved_places').select('id, saved_lists!inner(user_id)').eq('location_id', location.id)
          .eq('saved_lists.user_id', viewer.id).maybeSingle().then((r) => r.data)
      : Promise.resolve(null),
  ]);

  const cover = mediaApi.coverPhoto(photos);
  const brand = mediaApi.logo(photos);
  const primaryCategory = location.location_categories.find((c) => c.is_primary)?.categories;
  const highlights = location.location_attributes.filter((a) => a.bool_value && a.attributes?.is_highlight);
  const address = formatAddress(location);

  // Only offer the tabs that actually have something behind them.
  const availableTabs = PROFILE_TABS.filter((t) => {
    switch (t.id) {
      case 'menu': return (menu?.menu_sections?.length ?? 0) > 0;
      case 'products': return products.length > 0;
      case 'services': return services.length > 0;
      case 'updates': return livePosts.length > 0;
      case 'questions': return questions.length > 0;
      case 'photos': return photos.length > 0;
      case 'reviews': return true;
      default: return true;
    }
  }).map((t) => ({
    id: t.id,
    label: t.label,
    count:
      t.id === 'reviews' ? location.rating_count
      : t.id === 'photos' ? photos.length
      : t.id === 'questions' ? questions.length
      : undefined,
  }));

  return (
    <article>
      {/* ---------------------------------------------------------------- hero */}
      <div className="relative h-48 w-full bg-[var(--color-surface-3)] sm:h-64">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt={cover.caption ?? ''} className="h-full w-full object-cover" />
        ) : null}
      </div>

      <div className="mx-auto max-w-6xl px-4">
        <header className="relative -mt-10 pb-4">
          <div className="flex items-end gap-4">
            <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-[var(--color-canvas)] bg-[var(--color-surface-2)] shadow-[var(--shadow-card)]">
              {brand ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={brand.url} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-2xl font-bold text-[var(--color-ink-3)]">{location.name[0]}</span>
              )}
            </span>
          </div>

          <div className="mt-3">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{location.name}</h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
              {location.rating_count > 0 ? (
                <Link href="?tab=reviews" className="flex items-center gap-1.5 hover:underline">
                  <Stars value={location.rating_average} showValue />
                  <span className="muted">({formatCount(location.rating_count)})</span>
                </Link>
              ) : (
                <span className="muted">No reviews yet</span>
              )}
              {primaryCategory ? <span className="muted">· {primaryCategory.display_name}</span> : null}
              {location.verification_status === 'verified' ? (
                <Chip tone="accent">
                  <Icon name="badge" size={12} /> Verified
                </Chip>
              ) : null}
              {location.is_permanently_closed ? <Chip tone="danger">Permanently closed</Chip> : null}
            </div>

            {highlights.length > 0 ? (
              <ul className="mt-2.5 flex flex-wrap gap-1.5">
                {highlights.slice(0, 6).map((h) => (
                  <li key={h.attributes!.key}>
                    <Chip>{h.attributes!.display_name}</Chip>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <ActionRow
                locationId={location.id}
                phone={location.primary_phone}
                website={location.website_url}
                appointmentUrl={location.appointment_url}
                latitude={location.latitude}
                longitude={location.longitude}
                address={location.name}
                canMessage={messageSettings?.is_enabled ?? true}
              />
              <SaveButton locationId={location.id} slug={slug} signedIn={!!viewer} saved={!!mySave} />
            </div>
          </div>
        </header>

        <Tabs tabs={availableTabs} active={tab} hrefFor={(id) => (id === 'overview' ? `/place/${slug}` : `/place/${slug}?tab=${id}`)} />

        <div className="py-6">
          {tab === 'overview' ? (
            <Overview
              location={location} photos={photos} reviews={reviewData.reviews} posts={livePosts}
              questions={questions} address={address} slug={slug}
              signedIn={!!viewer}
              canMessage={messageSettings?.is_enabled ?? true}
              welcome={messageSettings?.welcome_message ?? null}
            />
          ) : null}
          {tab === 'reviews' ? (
            <ReviewsTab
              location={location} reviews={reviewData.reviews} viewerSignedIn={!!viewer}
              slug={slug} alreadyReviewed={!!myReview} autoOpen={sp.review === '1'}
            />
          ) : null}
          {tab === 'photos' ? <PhotosTab photos={photos} locationId={location.id} signedIn={!!viewer} /> : null}
          {tab === 'menu' ? <MenuTab menu={menu} /> : null}
          {tab === 'products' ? <ProductsTab products={products} /> : null}
          {tab === 'services' ? <ServicesTab services={services} /> : null}
          {tab === 'updates' ? <UpdatesTab posts={livePosts} /> : null}
          {tab === 'questions' ? <QuestionsTab questions={questions} locationId={location.id} slug={slug} signedIn={!!viewer} /> : null}
          {tab === 'about' ? <AboutTab location={location} address={address} /> : null}
        </div>
      </div>
    </article>
  );
}

async function locationOrNull(db: Awaited<ReturnType<typeof getServerClient>>, slug: string) {
  const { data } = await db
    .from('locations')
    .select(`
      *,
      location_categories ( is_primary, categories ( id, slug, display_name ) ),
      location_attributes ( bool_value, attributes ( key, group_name, display_name, is_highlight ) ),
      business_hours ( * ),
      special_hours ( * ),
      location_links ( * ),
      service_areas ( * )
    `)
    .eq('slug', slug)
    .is('deleted_at', null)
    .maybeSingle();
  return data;
}

type Loc = NonNullable<Awaited<ReturnType<typeof locationOrNull>>>;

/* ============================================================== Overview tab */
function Overview({
  location, photos, reviews, posts, questions, address, slug, signedIn, canMessage, welcome,
}: {
  location: Loc;
  photos: Awaited<ReturnType<typeof mediaApi.listMedia>>;
  reviews: Awaited<ReturnType<typeof reviewsApi.listReviews>>['reviews'];
  posts: Awaited<ReturnType<typeof postsApi.listLivePosts>>;
  questions: Awaited<ReturnType<typeof qa.listQuestions>>;
  address: string;
  slug: string;
  signedIn: boolean;
  canMessage: boolean;
  welcome: string | null;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        {location.description ? (
          <Card>
            <CardHeader title="From the business" />
            <p className="px-5 py-4 text-[15px] leading-relaxed">{location.description}</p>
          </Card>
        ) : null}

        {photos.length > 0 ? (
          <Card>
            <CardHeader title="Photos" action={<Link href={`/place/${slug}?tab=photos`} className="btn btn-ghost btn-sm">See all</Link>} />
            <div className="grid grid-cols-3 gap-1 p-1 sm:grid-cols-4">
              {photos.slice(0, 8).map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.id} src={p.thumbnail_url ?? p.url} alt={p.caption ?? ''} className="aspect-square w-full rounded-md object-cover" loading="lazy" />
              ))}
            </div>
          </Card>
        ) : null}

        {posts.length > 0 ? (
          <Card>
            <CardHeader title="Latest updates" action={<Link href={`/place/${slug}?tab=updates`} className="btn btn-ghost btn-sm">See all</Link>} />
            <ul className="divide-y divide-[var(--color-line)]">
              {posts.slice(0, 2).map((p) => (
                <li key={p.id} className="px-5 py-4">
                  <PostBody post={p} />
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <Card>
          <CardHeader
            title="Reviews"
            description={location.rating_count > 0 ? `${location.rating_average.toFixed(1)} from ${formatCount(location.rating_count)} reviews` : undefined}
            action={<Link href={`/place/${slug}?tab=reviews`} className="btn btn-ghost btn-sm">See all</Link>}
          />
          {reviews.length === 0 ? (
            <EmptyState title="No reviews yet" description="Be the first to share what this place is like." />
          ) : (
            <ul className="divide-y divide-[var(--color-line)]">
              {reviews.slice(0, 3).map((r) => (
                <li key={r.id} className="px-5 py-4">
                  <ReviewItem review={r} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {questions.length > 0 ? (
          <Card>
            <CardHeader title="Questions & answers" action={<Link href={`/place/${slug}?tab=questions`} className="btn btn-ghost btn-sm">See all</Link>} />
            <ul className="divide-y divide-[var(--color-line)]">
              {questions.slice(0, 2).map((q) => (
                <li key={q.id} className="px-5 py-4">
                  <QuestionItem question={q} />
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>

      <aside className="space-y-4">
        <Card className="p-5">
          <dl className="space-y-4 text-sm">
            {address ? (
              <InfoRow icon="pin" label="Address">
                <span>{address}</span>
              </InfoRow>
            ) : null}
            {location.service_areas.length > 0 ? (
              <InfoRow icon="directions" label="Service area">
                <span>{location.service_areas.map((s) => s.place_name).filter(Boolean).join(' · ')}</span>
              </InfoRow>
            ) : null}
            <InfoRow icon="clock" label="Hours">
              <HoursBlock hours={location.business_hours} specials={location.special_hours} timezone={location.timezone} />
            </InfoRow>
            {location.primary_phone ? (
              <InfoRow icon="phone" label="Phone">
                <a href={`tel:${location.primary_phone}`} className="hover:underline">{formatPhone(location.primary_phone)}</a>
              </InfoRow>
            ) : null}
            {location.website_url ? (
              <InfoRow icon="globe" label="Website">
                <a href={location.website_url} target="_blank" rel="noreferrer" className="text-[var(--color-accent)] hover:underline">
                  {prettyUrl(location.website_url)}
                </a>
              </InfoRow>
            ) : null}
          </dl>

          {location.location_links.filter((l) => !['website', 'appointment'].includes(l.kind)).length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--color-line)] pt-4">
              {location.location_links
                .filter((l) => !['website', 'appointment'].includes(l.kind))
                .map((l) => (
                  <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className="chip hover:bg-[var(--color-surface-3)]">
                    {l.label ?? l.kind.replace(/_/g, ' ')}
                  </a>
                ))}
            </div>
          ) : null}
        </Card>

        {location.latitude != null && location.longitude != null ? <MapCard lat={location.latitude} lng={location.longitude} name={location.name} /> : null}

        {canMessage ? (
          <Card id="message">
            <CardHeader title="Message the business" />
            <div className="p-5">
              <MessagePanel locationId={location.id} slug={slug} signedIn={signedIn} welcome={welcome} />
            </div>
          </Card>
        ) : null}

        <Link href={`/place/${slug}/suggest`} className="btn btn-ghost btn-sm w-full">
          <Icon name="edit" size={14} /> Suggest an edit
        </Link>
      </aside>
    </div>
  );
}

function InfoRow({ icon, label, children }: { icon: 'pin' | 'clock' | 'phone' | 'globe' | 'directions'; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="sr-only">{label}</dt>
      <span className="mt-0.5 shrink-0 text-[var(--color-ink-3)]"><Icon name={icon} size={17} /></span>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  );
}

/** A static map: an OSM embed needs no key and degrades to a plain link. */
function MapCard({ lat, lng, name }: { lat: number; lng: number; name: string }) {
  const d = 0.006;
  const bbox = `${lng - d}%2C${lat - d}%2C${lng + d}%2C${lat + d}`;
  return (
    <Card className="overflow-hidden">
      <iframe
        title={`Map showing ${name}`}
        className="h-48 w-full border-0"
        loading="lazy"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}`}
      />
    </Card>
  );
}

/* =============================================================== Reviews tab */
function ReviewsTab({
  location, reviews, viewerSignedIn, slug, alreadyReviewed, autoOpen,
}: {
  location: Loc;
  reviews: Awaited<ReturnType<typeof reviewsApi.listReviews>>['reviews'];
  viewerSignedIn: boolean;
  slug: string;
  alreadyReviewed: boolean;
  autoOpen: boolean;
}) {
  const breakdown = reviewsApi.ratingBreakdown(location.rating_histogram, location.rating_count);
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <aside>
        <Card className="p-5">
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-bold tracking-tight">{location.rating_average.toFixed(1)}</span>
            <div>
              <Stars value={location.rating_average} size={16} />
              <p className="muted mt-1 text-xs">{formatCount(location.rating_count)} reviews</p>
            </div>
          </div>
          <ul className="mt-4 space-y-1.5">
            {breakdown.map((b) => (
              <li key={b.stars} className="flex items-center gap-2 text-xs">
                <span className="w-3 text-right tabular-nums">{b.stars}</span>
                <Bar percent={b.percent} tone="star" />
                <span className="muted w-8 text-right tabular-nums">{b.count}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5">
            <ReviewComposer
              locationId={location.id}
              slug={slug}
              signedIn={viewerSignedIn}
              alreadyReviewed={alreadyReviewed}
              autoOpen={autoOpen}
            />
          </div>
        </Card>
      </aside>

      <section>
        {reviews.length === 0 ? (
          <Card><EmptyState title="No reviews yet" description="Reviews from customers will appear here." /></Card>
        ) : (
          <ul className="space-y-3">
            {reviews.map((r) => (
              <li key={r.id}>
                <Card className="px-5 py-4"><ReviewItem review={r} /></Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ReviewItem({ review }: { review: Awaited<ReturnType<typeof reviewsApi.listReviews>>['reviews'][number] }) {
  const reply = review.review_replies;
  return (
    <div>
      <div className="flex items-start gap-3">
        <Avatar name={review.author_name} url={review.author_avatar} size={36} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="text-sm font-semibold">{review.author_name}</span>
            <span className="muted text-xs">{timeAgo(review.created_at)}</span>
          </div>
          <Stars value={review.rating} size={13} />
          {review.body ? <p className="mt-2 text-[15px] leading-relaxed">{review.body}</p> : null}

          {review.review_media.length > 0 ? (
            <div className="mt-2 flex gap-2">
              {review.review_media.map((m) =>
                m.media ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={m.media.id} src={m.media.thumbnail_url ?? m.media.url} alt="" className="h-20 w-20 rounded-md object-cover" loading="lazy" />
                ) : null,
              )}
            </div>
          ) : null}

          <div className="muted mt-2 flex items-center gap-3 text-xs">
            {review.helpful_count > 0 ? <span>{review.helpful_count} found this helpful</span> : null}
          </div>

          {reply ? (
            <div className="mt-3 rounded-[10px] bg-[var(--color-surface-2)] p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-2)]">
                Response from the owner · {timeAgo(reply.created_at)}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed">{reply.body}</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ================================================================ Other tabs */
function PhotosTab({
  photos, locationId, signedIn,
}: {
  photos: Awaited<ReturnType<typeof mediaApi.listMedia>>;
  locationId: string;
  signedIn: boolean;
}) {
  const groups = mediaApi.groupByCategory(photos);
  return (
    <div className="space-y-8">
      {signedIn ? (
        <Card>
          <CardHeader title="Add a photo" description="Yours will show alongside the owner's once they have seen it." />
          <div className="p-5">
            <PhotoUploader locationId={locationId} source="customer" compact />
          </div>
        </Card>
      ) : null}
      {groups.length === 0 ? <Card><EmptyState title="No photos yet" /></Card> : null}
      {groups.map((g) => (
        <section key={g.category}>
          <h2 className="section-title mb-3">{g.label} <span className="muted text-sm font-normal">({g.items.length})</span></h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {g.items.map((m) => (
              <figure key={m.id} className="overflow-hidden rounded-[10px] bg-[var(--color-surface-3)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt={m.alt_text ?? m.caption ?? ''} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                {m.caption ? <figcaption className="muted px-2 py-1.5 text-xs">{m.caption}</figcaption> : null}
              </figure>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function MenuTab({ menu }: { menu: Awaited<ReturnType<typeof commerce.getMenu>> }) {
  if (!menu) return <Card><EmptyState title="No menu yet" /></Card>;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {menu.menu_sections
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((s) => (
          <Card key={s.id}>
            <CardHeader title={s.name} description={s.description ?? undefined} />
            <ul className="divide-y divide-[var(--color-line)]">
              {s.menu_items
                .slice()
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-4 px-5 py-3">
                    <div className="min-w-0">
                      <p className="font-medium">{i.name}</p>
                      {i.description ? <p className="muted mt-0.5 text-sm">{i.description}</p> : null}
                      {i.dietary.length > 0 ? (
                        <ul className="mt-1.5 flex flex-wrap gap-1">
                          {i.dietary.map((d) => <li key={d}><Chip>{commerce.DIETARY_LABEL[d] ?? d}</Chip></li>)}
                        </ul>
                      ) : null}
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{formatPrice(i.price_cents, i.currency)}</span>
                  </li>
                ))}
            </ul>
          </Card>
        ))}
    </div>
  );
}

function ProductsTab({ products }: { products: Awaited<ReturnType<typeof commerce.listProducts>> }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((p) => (
        <Card key={p.id} className="flex flex-col overflow-hidden">
          <div className="aspect-[4/3] w-full bg-[var(--color-surface-3)]">
            {p.media?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.media.url} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : null}
          </div>
          <div className="flex flex-1 flex-col p-4">
            <h3 className="font-semibold">{p.name}</h3>
            {p.description ? <p className="muted mt-1 flex-1 text-sm">{p.description}</p> : <div className="flex-1" />}
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="font-semibold tabular-nums">
                {formatPriceRange(p.price_type, p.price_cents, p.price_max_cents, p.currency)}
              </span>
              {p.cta_url ? (
                <a href={p.cta_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                  {p.cta_label ?? 'View'}
                </a>
              ) : null}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

function ServicesTab({ services }: { services: Awaited<ReturnType<typeof commerce.listServices>> }) {
  const groups = new Map<string, typeof services>();
  for (const s of services) {
    const key = s.service_categories?.name ?? 'Services';
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {[...groups.entries()].map(([name, items]) => (
        <Card key={name}>
          <CardHeader title={name} />
          <ul className="divide-y divide-[var(--color-line)]">
            {items.map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{s.name}</p>
                  {s.description ? <p className="muted mt-0.5 text-sm">{s.description}</p> : null}
                  {s.duration_minutes ? <p className="muted mt-1 text-xs">{s.duration_minutes} min</p> : null}
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  {formatPriceRange(s.price_type, s.price_cents, s.price_max_cents, s.currency)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function UpdatesTab({ posts }: { posts: Awaited<ReturnType<typeof postsApi.listLivePosts>> }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {posts.map((p) => (
        <Card key={p.id} className="px-5 py-4"><PostBody post={p} /></Card>
      ))}
    </div>
  );
}

function PostBody({ post }: { post: Awaited<ReturnType<typeof postsApi.listLivePosts>>[number] }) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <Chip tone={post.type === 'offer' ? 'success' : post.type === 'event' ? 'accent' : 'default'}>
          {postsApi.POST_TYPE_LABEL[post.type]}
        </Chip>
        <span className="muted text-xs">{timeAgo(post.published_at)}</span>
      </div>
      {post.title ? <h3 className="mt-2 font-semibold">{post.title}</h3> : null}
      {post.body ? <p className="mt-1.5 text-[15px] leading-relaxed">{post.body}</p> : null}
      {post.media?.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.media.url} alt="" className="mt-3 w-full rounded-[10px] object-cover" loading="lazy" />
      ) : null}
      {post.coupon_code ? (
        <p className="mt-3 rounded-[10px] border border-dashed border-[var(--color-line-strong)] px-3 py-2 text-sm">
          Code <strong className="font-mono">{post.coupon_code}</strong>
          {post.terms ? <span className="muted block text-xs">{post.terms}</span> : null}
        </p>
      ) : null}
      {post.cta !== 'none' && post.cta_url ? (
        <a href={post.cta_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm mt-3">
          {post.cta.replace(/_/g, ' ')}
        </a>
      ) : null}
    </div>
  );
}

function QuestionsTab({
  questions, locationId, slug, signedIn,
}: {
  questions: Awaited<ReturnType<typeof qa.listQuestions>>;
  locationId: string; slug: string; signedIn: boolean;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <Card>
        <div className="p-5">
          <QuestionComposer locationId={locationId} slug={slug} signedIn={signedIn} />
        </div>
      </Card>
      {questions.map((q) => (
        <Card key={q.id} className="px-5 py-4">
          <QuestionItem question={q} />
          <AnswerComposer questionId={q.id} slug={slug} signedIn={signedIn} />
        </Card>
      ))}
    </div>
  );
}

function QuestionItem({ question }: { question: Awaited<ReturnType<typeof qa.listQuestions>>[number] }) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <Avatar name={question.author_name} size={32} />
        <div className="min-w-0 flex-1">
          <p className="text-sm"><strong className="font-semibold">{question.author_name}</strong> <span className="muted">asked {timeAgo(question.created_at)}</span></p>
          <p className="mt-1 text-[15px]">{question.body}</p>
        </div>
      </div>
      <ul className="mt-3 space-y-3 border-l-2 border-[var(--color-line)] pl-4">
        {question.answers
          .slice()
          .sort((a, b) => Number(b.is_owner_answer) - Number(a.is_owner_answer))
          .map((a) => (
            <li key={a.id}>
              <p className="text-sm">
                <strong className="font-semibold">{a.author_name}</strong>
                {a.is_owner_answer ? <Chip tone="accent" className="ml-2">Owner</Chip> : null}
                <span className="muted ml-2 text-xs">{timeAgo(a.created_at)}</span>
              </p>
              <p className="mt-1 text-[15px]">{a.body}</p>
            </li>
          ))}
      </ul>
    </div>
  );
}

function AboutTab({ location, address }: { location: Loc; address: string }) {
  const groups = new Map<string, string[]>();
  for (const a of location.location_attributes) {
    if (!a.bool_value || !a.attributes) continue;
    const g = a.attributes.group_name;
    groups.set(g, [...(groups.get(g) ?? []), a.attributes.display_name]);
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {location.description ? (
        <Card><CardHeader title="From the business" /><p className="px-5 py-4 leading-relaxed">{location.description}</p></Card>
      ) : null}

      <Card>
        <CardHeader title="Details" />
        <dl className="divide-y divide-[var(--color-line)]">
          {address ? <DetailRow label="Address" value={address} /> : null}
          {location.primary_phone ? <DetailRow label="Phone" value={formatPhone(location.primary_phone)} /> : null}
          {location.website_url ? <DetailRow label="Website" value={prettyUrl(location.website_url)} /> : null}
          {location.opening_date ? <DetailRow label="Opened" value={new Date(location.opening_date).getFullYear().toString()} /> : null}
          <DetailRow label="Category" value={location.location_categories.map((c) => c.categories?.display_name).filter(Boolean).join(', ')} />
        </dl>
      </Card>

      {[...groups.entries()].map(([group, items]) => (
        <Card key={group}>
          <CardHeader title={group} />
          <ul className="flex flex-wrap gap-2 px-5 py-4">
            {items.map((i) => (
              <li key={i}><Chip><Icon name="check" size={12} /> {i}</Chip></li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 px-5 py-3 text-sm">
      <dt className="muted w-24 shrink-0 font-semibold">{label}</dt>
      <dd className="min-w-0 flex-1">{value}</dd>
    </div>
  );
}
