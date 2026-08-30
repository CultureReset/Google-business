-- =============================================================================
-- 011  Public-side saves & follows, suggested edits, notifications, audit log.
-- =============================================================================

-- "Save" a place into a list, exactly like Google Maps' Want to go / Favourites.
create table public.saved_lists (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  name        text not null,
  description text,
  is_public   boolean not null default false,
  is_default  boolean not null default false,
  emoji       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index saved_lists_user_idx on public.saved_lists (user_id);

create table public.saved_places (
  id          uuid primary key default gen_random_uuid(),
  list_id     uuid not null references public.saved_lists(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  note        text,
  created_at  timestamptz not null default now(),
  unique (list_id, location_id)
);
create index saved_places_location_idx on public.saved_places (location_id);

-- Following a business gets its posts into your feed.
create table public.follows (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, location_id)
);
create index follows_location_idx on public.follows (location_id);

-- "Suggest an edit" from the public profile. Merchants see these as a task
-- on the dashboard home and can accept or reject each one.
create table public.suggested_edits (
  id           uuid primary key default gen_random_uuid(),
  location_id  uuid not null references public.locations(id) on delete cascade,
  suggested_by uuid references public.profiles(id) on delete set null,
  field        text not null,               -- 'primary_phone', 'business_hours', ...
  current_value jsonb,
  proposed_value jsonb not null,
  comment      text,
  status       public.suggested_edit_status not null default 'pending',
  reviewed_by  uuid references public.profiles(id) on delete set null,
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index suggested_edits_location_idx on public.suggested_edits (location_id, status, created_at desc);

-- Public "report this business" queue.
create table public.location_reports (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason      public.report_reason not null,
  details     text,
  status      public.report_status not null default 'open',
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Notifications -- the bell in the dashboard and the mobile push payloads.
-- -----------------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  kind        public.notification_kind not null,
  title       text not null,
  body        text,
  url         text,
  image_url   text,
  data        jsonb not null default '{}'::jsonb,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.notification_preferences (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  kind        public.notification_kind not null,
  channel     public.notification_channel not null,
  is_enabled  boolean not null default true
);
create unique index notification_preferences_unique on public.notification_preferences
  (user_id, coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid), kind, channel);

-- Expo / APNs / FCM tokens registered by the mobile app.
create table public.devices (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  push_token   text not null,
  platform     text not null,               -- ios | android | web
  device_name  text,
  app_version  text,
  last_seen_at timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  unique (push_token)
);
create index devices_user_idx on public.devices (user_id);

-- -----------------------------------------------------------------------------
-- Audit log -- every write from the dashboard lands here. Rendered on
-- Settings > Activity so owners can see who changed what.
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  account_id  uuid references public.accounts(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  actor_id    uuid references public.profiles(id) on delete set null,
  actor_label text,
  action      public.audit_action not null,
  entity_type text not null,
  entity_id   uuid,
  summary     text not null,
  diff        jsonb not null default '{}'::jsonb,
  ip_address  inet,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index audit_log_location_idx on public.audit_log (location_id, created_at desc);
create index audit_log_account_idx on public.audit_log (account_id, created_at desc);

create trigger t_saved_lists_updated before update on public.saved_lists for each row execute function public.tg_set_updated_at();
