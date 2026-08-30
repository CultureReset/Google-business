-- =============================================================================
-- 010  Performance / Insights -- raw events, daily rollups, search terms.
-- =============================================================================

-- Raw interaction stream. Written by the public site + mobile app, then rolled
-- up nightly into metrics_daily. Kept ~90 days, then pruned.
create table public.interactions (
  id           bigint generated always as identity primary key,
  location_id  uuid not null references public.locations(id) on delete cascade,
  kind         public.interaction_kind not null,
  occurred_at  timestamptz not null default now(),
  -- who/where, all optional and coarse
  user_id      uuid references public.profiles(id) on delete set null,
  session_id   text,
  platform     text not null default 'web',       -- web | ios | android
  surface      text not null default 'search',    -- search | maps | profile | share
  referrer     text,
  country_code text,
  region       text,
  postal_code  text,
  -- context: post id, product id, photo id...
  target_type  text,
  target_id    uuid,
  metadata     jsonb not null default '{}'::jsonb
);
create index interactions_location_time_idx on public.interactions (location_id, occurred_at desc);
create index interactions_kind_idx on public.interactions (location_id, kind, occurred_at desc);
create index interactions_target_idx on public.interactions (target_type, target_id);

-- The chart on the Performance screen reads exclusively from here.
create table public.metrics_daily (
  id          bigint generated always as identity primary key,
  location_id uuid not null references public.locations(id) on delete cascade,
  date        date not null,
  metric      public.metric_key not null,
  value       integer not null default 0,
  unique (location_id, date, metric)
);
create index metrics_daily_lookup_idx on public.metrics_daily (location_id, metric, date);
create index metrics_daily_date_idx on public.metrics_daily (date);

-- "How people found you" -- the searches list, aggregated monthly like Google's.
create table public.search_terms (
  id           bigint generated always as identity primary key,
  location_id  uuid not null references public.locations(id) on delete cascade,
  month        date not null,                 -- first of month
  term         text not null,
  impressions  integer not null default 0,
  -- Google buckets low-volume terms; we mirror that with a floor flag
  is_thresholded boolean not null default false,
  unique (location_id, month, term)
);
create index search_terms_lookup_idx on public.search_terms (location_id, month, impressions desc);

-- Where direction requests come from, for the heat list / map.
create table public.direction_requests (
  id          bigint generated always as identity primary key,
  location_id uuid not null references public.locations(id) on delete cascade,
  date        date not null,
  region      text,
  postal_code text,
  city        text,
  country_code text,
  count       integer not null default 0
);
create unique index direction_requests_unique on public.direction_requests
  (location_id, date, coalesce(postal_code, ''), coalesce(city, ''));
create index direction_requests_lookup_idx on public.direction_requests (location_id, date desc);

-- Calls placed from the profile, bucketed by hour for the "when people call" chart.
create table public.call_metrics (
  id          bigint generated always as identity primary key,
  location_id uuid not null references public.locations(id) on delete cascade,
  date        date not null,
  hour        smallint not null check (hour between 0 and 23),
  count       integer not null default 0,
  unique (location_id, date, hour)
);
create index call_metrics_lookup_idx on public.call_metrics (location_id, date desc);

-- Competitive benchmark row shown as "vs. businesses like yours".
create table public.category_benchmarks (
  id          bigint generated always as identity primary key,
  category_id uuid not null references public.categories(id) on delete cascade,
  region      text not null default 'US',
  month       date not null,
  metric      public.metric_key not null,
  median_value integer not null default 0,
  p75_value   integer not null default 0,
  unique (category_id, region, month, metric)
);
