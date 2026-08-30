-- =============================================================================
-- 002  People, business accounts, location groups, locations, access control
-- =============================================================================

-- -----------------------------------------------------------------------------
-- profiles: every human on the platform. Both "customers" (public side) and
-- "merchants" (dashboard side) are the same row -- exactly like Google, where
-- one Google account both leaves reviews and owns listings.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  email             extensions.citext not null,
  display_name      text not null default 'Someone',
  avatar_url        text,
  phone             text,
  locale            text not null default 'en-US',
  timezone          text not null default 'UTC',
  bio               text,
  -- public contributor identity ("Local Guide"-style)
  is_public         boolean not null default true,
  contribution_points integer not null default 0,
  contributor_level integer not null default 1,
  reviews_count     integer not null default 0,
  photos_count      integer not null default 0,
  answers_count     integer not null default 0,
  is_platform_admin boolean not null default false,
  banned_at         timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (email);
create index profiles_name_trgm on public.profiles using gin (display_name extensions.gin_trgm_ops);

-- Auto-create a profile row whenever Supabase Auth creates a user.
create or replace function public.tg_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, new.id::text || '@placeholder.local'),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email,'Someone'), '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.tg_handle_new_user();

-- -----------------------------------------------------------------------------
-- accounts: the container that owns listings. Google calls this a "business
-- account"; a personal account is auto-created for solo owners.
-- -----------------------------------------------------------------------------
create table public.accounts (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text not null,
  type          public.account_type not null default 'personal',
  logo_url      text,
  -- organisation details, shown on the account settings screen
  legal_name    text,
  country       text,
  support_email extensions.citext,
  support_phone text,
  created_by    uuid not null references public.profiles(id) on delete restrict,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index accounts_slug_key on public.accounts (slug) where deleted_at is null;

-- Account-level access. Cascades down to every location in the account.
create table public.account_members (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.accounts(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  role        public.member_role not null default 'manager',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (account_id, user_id)
);
create index account_members_user_idx on public.account_members (user_id);
-- Exactly one primary owner per account.
create unique index account_members_one_primary_owner
  on public.account_members (account_id) where role = 'primary_owner';

-- -----------------------------------------------------------------------------
-- location_groups: optional folders for chains ("West Coast stores").
-- -----------------------------------------------------------------------------
create table public.location_groups (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.accounts(id) on delete cascade,
  name        text not null,
  description text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index location_groups_account_idx on public.location_groups (account_id);

-- -----------------------------------------------------------------------------
-- locations: THE listing. Everything public hangs off this row.
-- -----------------------------------------------------------------------------
create table public.locations (
  id                    uuid primary key default gen_random_uuid(),
  account_id            uuid not null references public.accounts(id) on delete cascade,
  group_id              uuid references public.location_groups(id) on delete set null,

  -- identity
  name                  text not null,
  slug                  text not null,
  store_code            text,                       -- merchant's internal code
  description           text,                       -- "From the business", max 750 chars
  short_description     text,
  opening_date          date,                       -- "Opened in 2014"
  status                public.location_status not null default 'draft',
  business_model        public.business_model not null default 'storefront',

  -- address (nullable for pure service-area businesses that hide their address)
  address_line1         text,
  address_line2         text,
  locality              text,                       -- city
  administrative_area   text,                       -- state / province
  postal_code           text,
  country_code          text not null default 'US',
  address_hidden        boolean not null default false,

  -- geo
  latitude              double precision,
  longitude             double precision,
  geo_accuracy          text,
  timezone              text not null default 'UTC',

  -- contact
  primary_phone         text,
  additional_phones     text[] not null default '{}',
  website_url           text,
  appointment_url       text,

  -- denormalised rollups kept fresh by trigger; the public list/grid reads these
  rating_average        numeric(2,1) not null default 0,
  rating_count          integer not null default 0,
  rating_histogram      integer[] not null default '{0,0,0,0,0}',  -- index 0 = 1 star
  photo_count           integer not null default 0,
  followers_count       integer not null default 0,

  -- verification
  verification_status   public.verification_status not null default 'unverified',
  verified_at           timestamptz,

  -- moderation / lifecycle
  is_permanently_closed boolean not null default false,
  temporarily_closed_until date,
  suspended_reason      text,
  published_at          timestamptz,
  deleted_at            timestamptz,

  -- full text search vector, maintained by trigger
  search_vector         tsvector,

  created_by            uuid references public.profiles(id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint locations_rating_range check (rating_average >= 0 and rating_average <= 5),
  constraint locations_latlng check (
    (latitude is null and longitude is null)
    or (latitude between -90 and 90 and longitude between -180 and 180)
  )
);
create unique index locations_slug_key on public.locations (slug) where deleted_at is null;
create index locations_account_idx  on public.locations (account_id) where deleted_at is null;
create index locations_group_idx    on public.locations (group_id);
create index locations_status_idx   on public.locations (status) where deleted_at is null;
create index locations_geo_idx      on public.locations using gist (extensions.ll_to_earth(latitude, longitude))
  where latitude is not null and longitude is not null;
create index locations_search_idx   on public.locations using gin (search_vector);
create index locations_name_trgm    on public.locations using gin (name extensions.gin_trgm_ops);
create index locations_city_idx     on public.locations (country_code, administrative_area, locality);
create unique index locations_store_code_key on public.locations (account_id, store_code)
  where store_code is not null and deleted_at is null;

-- Per-location access grants. A user may hold access via the account OR here.
create table public.location_members (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  role        public.member_role not null default 'site_manager',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (location_id, user_id)
);
create index location_members_user_idx on public.location_members (user_id);

-- Pending invitations, surfaced on the Users & Permissions screen.
create table public.invitations (
  id           uuid primary key default gen_random_uuid(),
  account_id   uuid references public.accounts(id) on delete cascade,
  location_id  uuid references public.locations(id) on delete cascade,
  email        extensions.citext not null,
  role         public.member_role not null default 'manager',
  status       public.invitation_status not null default 'pending',
  token        text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  invited_by   uuid not null references public.profiles(id) on delete cascade,
  message      text,
  expires_at   timestamptz not null default (now() + interval '14 days'),
  responded_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint invitations_scope check (account_id is not null or location_id is not null)
);
create unique index invitations_token_key on public.invitations (token);
create index invitations_email_idx on public.invitations (email) where status = 'pending';

-- -----------------------------------------------------------------------------
-- verifications: the "Get verified" flow. One row per attempt.
-- -----------------------------------------------------------------------------
create table public.verifications (
  id             uuid primary key default gen_random_uuid(),
  location_id    uuid not null references public.locations(id) on delete cascade,
  method         public.verification_method not null,
  status         public.verification_status not null default 'pending',
  -- where the code went
  sent_to        text,
  code_hash      text,
  attempts       integer not null default 0,
  max_attempts   integer not null default 5,
  -- video / document verification payload
  evidence_urls  text[] not null default '{}',
  reviewer_notes text,
  requested_by   uuid references public.profiles(id) on delete set null,
  expires_at     timestamptz not null default (now() + interval '30 days'),
  completed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index verifications_location_idx on public.verifications (location_id, created_at desc);

-- Internal-only labels merchants use to filter their location list.
create table public.location_labels (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  label       text not null,
  created_at  timestamptz not null default now(),
  unique (location_id, label)
);

-- updated_at triggers
create trigger t_profiles_updated        before update on public.profiles        for each row execute function public.tg_set_updated_at();
create trigger t_accounts_updated        before update on public.accounts        for each row execute function public.tg_set_updated_at();
create trigger t_account_members_updated before update on public.account_members for each row execute function public.tg_set_updated_at();
create trigger t_location_groups_updated before update on public.location_groups for each row execute function public.tg_set_updated_at();
create trigger t_locations_updated       before update on public.locations       for each row execute function public.tg_set_updated_at();
create trigger t_location_members_updated before update on public.location_members for each row execute function public.tg_set_updated_at();
create trigger t_invitations_updated     before update on public.invitations     for each row execute function public.tg_set_updated_at();
create trigger t_verifications_updated   before update on public.verifications   for each row execute function public.tg_set_updated_at();
