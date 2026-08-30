-- =============================================================================
-- 003  Categories, attributes, opening hours, service areas, links
--      Everything on the dashboard's "Business information" screen.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- categories: the taxonomy a merchant picks their primary + up to 9 additional
-- categories from. Self-referencing so "Restaurant > Pizza restaurant" works.
-- -----------------------------------------------------------------------------
create table public.categories (
  id            uuid primary key default gen_random_uuid(),
  parent_id     uuid references public.categories(id) on delete set null,
  name          text not null,
  slug          text not null,
  display_name  text not null,
  -- drives which optional sections unlock (menu editor, room amenities, etc.)
  supports_menu     boolean not null default false,
  supports_services boolean not null default true,
  supports_products boolean not null default true,
  supports_bookings boolean not null default false,
  icon          text,
  description   text,
  is_active     boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index categories_slug_key on public.categories (slug);
create index categories_parent_idx on public.categories (parent_id);
create index categories_name_trgm on public.categories using gin (display_name extensions.gin_trgm_ops);

create table public.location_categories (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  is_primary  boolean not null default false,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  unique (location_id, category_id)
);
create index location_categories_category_idx on public.location_categories (category_id);
-- Exactly one primary category per location.
create unique index location_categories_one_primary
  on public.location_categories (location_id) where is_primary;

-- -----------------------------------------------------------------------------
-- attributes: the checkbox grid on "Business information > More". Definitions
-- are global; values are per location. Categories gate which ones show.
-- -----------------------------------------------------------------------------
create table public.attributes (
  id             uuid primary key default gen_random_uuid(),
  key            text not null,                       -- e.g. 'wheelchair_accessible_entrance'
  group_name     text not null,                       -- e.g. 'Accessibility'
  display_name   text not null,                       -- e.g. 'Wheelchair accessible entrance'
  value_type     public.attribute_value_type not null default 'bool',
  options        jsonb not null default '[]'::jsonb,  -- for enum/repeated_enum
  -- null => applies to every category
  applies_to_categories uuid[] not null default '{}',
  -- "Black-owned", "Women-owned" etc. render as pills on the public profile
  is_highlight   boolean not null default false,
  icon           text,
  sort_order     integer not null default 0,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index attributes_key_key on public.attributes (key);
create index attributes_group_idx on public.attributes (group_name, sort_order);

create table public.location_attributes (
  id           uuid primary key default gen_random_uuid(),
  location_id  uuid not null references public.locations(id) on delete cascade,
  attribute_id uuid not null references public.attributes(id) on delete cascade,
  bool_value   boolean,
  text_value   text,
  enum_values  text[] not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (location_id, attribute_id)
);
create index location_attributes_location_idx on public.location_attributes (location_id);

-- -----------------------------------------------------------------------------
-- business_hours: one row per open period. Two rows for a split day (a lunch
-- break), zero rows for a closed day. 'kind' carries the "More hours" feature.
-- -----------------------------------------------------------------------------
create table public.business_hours (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  kind        public.hours_kind not null default 'regular',
  day         public.day_of_week not null,
  open_time   time not null,
  close_time  time not null,
  -- true when the period runs past midnight (e.g. 20:00 -> 02:00)
  closes_next_day boolean not null default false,
  is_24_hours boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index business_hours_location_idx on public.business_hours (location_id, kind, day);

-- Holiday and one-off overrides. A row with is_closed = true blanks the day.
create table public.special_hours (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  kind        public.hours_kind not null default 'regular',
  date        date not null,
  label       text,                          -- 'Christmas Day'
  is_closed   boolean not null default false,
  open_time   time,
  close_time  time,
  closes_next_day boolean not null default false,
  is_24_hours boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint special_hours_times check (
    is_closed or is_24_hours or (open_time is not null and close_time is not null)
  )
);
create unique index special_hours_unique on public.special_hours (location_id, kind, date);
create index special_hours_date_idx on public.special_hours (date);

-- -----------------------------------------------------------------------------
-- service_areas: where a service-area business will travel to. Either named
-- places or a radius around a point.
-- -----------------------------------------------------------------------------
create table public.service_areas (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references public.locations(id) on delete cascade,
  place_name    text,                        -- 'Austin, TX' / '78701'
  place_type    text not null default 'locality', -- locality | postal_code | region | country
  -- radius mode
  center_lat    double precision,
  center_lng    double precision,
  radius_meters integer,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  constraint service_areas_shape check (
    place_name is not null
    or (center_lat is not null and center_lng is not null and radius_meters is not null)
  )
);
create index service_areas_location_idx on public.service_areas (location_id);

-- -----------------------------------------------------------------------------
-- location_links: website, booking, menu, ordering and every social profile.
-- -----------------------------------------------------------------------------
create table public.location_links (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  kind        public.link_kind not null,
  url         text not null,
  label       text,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index location_links_location_idx on public.location_links (location_id, sort_order);

-- Free-text service-area / opening-hours notes shown under the hours block.
create table public.location_notices (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  title       text,
  body        text not null,
  starts_at   timestamptz,
  ends_at     timestamptz,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index location_notices_location_idx on public.location_notices (location_id) where is_active;

create trigger t_categories_updated  before update on public.categories  for each row execute function public.tg_set_updated_at();
create trigger t_attributes_updated  before update on public.attributes  for each row execute function public.tg_set_updated_at();
create trigger t_location_attributes_updated before update on public.location_attributes for each row execute function public.tg_set_updated_at();
create trigger t_business_hours_updated before update on public.business_hours for each row execute function public.tg_set_updated_at();
create trigger t_special_hours_updated  before update on public.special_hours  for each row execute function public.tg_set_updated_at();
create trigger t_location_links_updated before update on public.location_links for each row execute function public.tg_set_updated_at();
create trigger t_location_notices_updated before update on public.location_notices for each row execute function public.tg_set_updated_at();
