-- =============================================================================
-- 006  Posts / Updates -- What's new, Events, Offers, Product spotlights.
-- =============================================================================

create table public.posts (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references public.locations(id) on delete cascade,
  type          public.post_type not null default 'update',
  status        public.post_status not null default 'draft',

  title         text,                       -- required for event/offer
  body          text,                       -- 1500 chars in the composer
  media_id      uuid references public.media(id) on delete set null,

  cta           public.post_cta not null default 'none',
  cta_url       text,

  -- event fields
  event_starts_at timestamptz,
  event_ends_at   timestamptz,

  -- offer fields
  coupon_code   text,
  offer_url     text,
  terms         text,
  offer_starts_at timestamptz,
  offer_ends_at   timestamptz,

  -- scheduling & lifecycle. Updates auto-expire after 7 days like the real thing.
  publish_at    timestamptz,
  expires_at    timestamptz,
  published_at  timestamptz,

  -- rollups from post_metrics, so the Posts list renders without a join
  view_count    integer not null default 0,
  click_count   integer not null default 0,

  rejection_reason text,
  created_by    uuid references public.profiles(id) on delete set null,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint posts_event_needs_dates check (
    type <> 'event' or (event_starts_at is not null and event_ends_at is not null)
  ),
  constraint posts_cta_needs_url check (
    cta in ('none','call_now') or cta_url is not null
  )
);
create index posts_location_idx on public.posts (location_id, published_at desc nulls last)
  where deleted_at is null;
create index posts_live_idx on public.posts (location_id, type, published_at desc)
  where status = 'live' and deleted_at is null;
create index posts_scheduled_idx on public.posts (publish_at) where status = 'scheduled';

-- Extra images for carousel-style posts.
create table public.post_media (
  post_id    uuid not null references public.posts(id) on delete cascade,
  media_id   uuid not null references public.media(id) on delete cascade,
  sort_order integer not null default 0,
  primary key (post_id, media_id)
);

-- Daily breakdown behind the per-post stats row.
create table public.post_metrics (
  id       uuid primary key default gen_random_uuid(),
  post_id  uuid not null references public.posts(id) on delete cascade,
  date     date not null,
  views    integer not null default 0,
  clicks   integer not null default 0,
  unique (post_id, date)
);

create trigger t_posts_updated before update on public.posts for each row execute function public.tg_set_updated_at();
