-- =============================================================================
-- 008  Bookings / appointments -- the "Book" button and the Bookings screen.
-- =============================================================================

-- Staff members or resources a booking can be assigned to.
create table public.booking_resources (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  name        text not null,
  role_title  text,
  avatar_url  text,
  user_id     uuid references public.profiles(id) on delete set null,
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index booking_resources_location_idx on public.booking_resources (location_id) where is_active;

-- Which resources can deliver which services.
create table public.resource_services (
  resource_id uuid not null references public.booking_resources(id) on delete cascade,
  service_id  uuid not null references public.services(id) on delete cascade,
  primary key (resource_id, service_id)
);

-- Weekly availability windows, per resource (or location-wide when resource is null).
create table public.availability_rules (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  resource_id uuid references public.booking_resources(id) on delete cascade,
  day         public.day_of_week not null,
  start_time  time not null,
  end_time    time not null,
  slot_minutes integer not null default 30,
  capacity    integer not null default 1,
  created_at  timestamptz not null default now()
);
create index availability_rules_location_idx on public.availability_rules (location_id, day);

-- One-off closures / extra windows that override the weekly rules.
create table public.availability_exceptions (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  resource_id uuid references public.booking_resources(id) on delete cascade,
  date        date not null,
  is_closed   boolean not null default true,
  start_time  time,
  end_time    time,
  reason      text,
  created_at  timestamptz not null default now()
);
create index availability_exceptions_idx on public.availability_exceptions (location_id, date);

create table public.bookings (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references public.locations(id) on delete cascade,
  service_id    uuid references public.services(id) on delete set null,
  resource_id   uuid references public.booking_resources(id) on delete set null,

  customer_id   uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  customer_email extensions.citext,
  customer_phone text,
  party_size    integer not null default 1,
  notes         text,

  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  timezone      text not null default 'UTC',

  status        public.booking_status not null default 'requested',
  confirmation_code text not null default upper(substr(encode(extensions.gen_random_bytes(6),'hex'), 1, 8)),
  price_cents   integer,
  currency      text not null default 'USD',

  cancelled_reason text,
  cancelled_at  timestamptz,
  reminder_sent_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint bookings_time_order check (ends_at > starts_at)
);
create unique index bookings_confirmation_key on public.bookings (confirmation_code);
create index bookings_location_idx on public.bookings (location_id, starts_at);
create index bookings_customer_idx on public.bookings (customer_id, starts_at desc);
create index bookings_upcoming_idx on public.bookings (location_id, starts_at)
  where status in ('requested', 'confirmed');

-- Audit trail shown on the booking detail drawer.
create table public.booking_events (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  from_status public.booking_status,
  to_status  public.booking_status not null,
  actor_id   uuid references public.profiles(id) on delete set null,
  note       text,
  created_at timestamptz not null default now()
);
create index booking_events_booking_idx on public.booking_events (booking_id, created_at);

-- Link the review back to the booking that earned it.
alter table public.reviews
  add constraint reviews_booking_fk foreign key (booking_id)
  references public.bookings(id) on delete set null;

create trigger t_booking_resources_updated before update on public.booking_resources for each row execute function public.tg_set_updated_at();
create trigger t_bookings_updated before update on public.bookings for each row execute function public.tg_set_updated_at();
