-- =============================================================================
-- 004  Photos & videos -- owner uploads and customer uploads share one table.
-- =============================================================================

create table public.media (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references public.locations(id) on delete cascade,
  kind          public.media_kind not null default 'photo',
  category      public.media_category not null default 'additional',
  source        public.media_source not null default 'owner',

  storage_path  text not null,            -- Supabase Storage object path
  url           text not null,            -- resolved public/signed URL
  thumbnail_url text,
  width         integer,
  height        integer,
  bytes         bigint,
  mime_type     text,
  duration_ms   integer,                  -- videos only
  blurhash      text,                     -- placeholder while loading

  caption       text,
  alt_text      text,
  -- attribution for customer photos
  uploaded_by   uuid references public.profiles(id) on delete set null,

  moderation    public.moderation_status not null default 'approved',
  rejection_reason text,

  -- ordering within a category on the dashboard's Photos grid
  sort_order    integer not null default 0,
  view_count    integer not null default 0,
  is_cover      boolean not null default false,
  is_logo       boolean not null default false,
  taken_at      timestamptz,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index media_location_idx on public.media (location_id, category, sort_order)
  where deleted_at is null;
create index media_uploader_idx on public.media (uploaded_by) where deleted_at is null;
create index media_moderation_idx on public.media (moderation) where moderation <> 'approved';
-- At most one cover and one logo per location.
create unique index media_one_cover on public.media (location_id) where is_cover and deleted_at is null;
create unique index media_one_logo  on public.media (location_id) where is_logo  and deleted_at is null;

-- Public "report this photo" flow.
create table public.media_reports (
  id          uuid primary key default gen_random_uuid(),
  media_id    uuid not null references public.media(id) on delete cascade,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason      public.report_reason not null,
  details     text,
  status      public.report_status not null default 'open',
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create index media_reports_open_idx on public.media_reports (status, created_at desc);

create trigger t_media_updated before update on public.media for each row execute function public.tg_set_updated_at();
