-- =============================================================================
-- 007  Products, services and the menu editor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Products -- the "Products" tab on the public profile, grouped into collections.
-- -----------------------------------------------------------------------------
create table public.product_collections (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  name        text not null,
  description text,
  sort_order  integer not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index product_collections_location_idx on public.product_collections (location_id, sort_order);

create table public.products (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references public.locations(id) on delete cascade,
  collection_id uuid references public.product_collections(id) on delete set null,
  name          text not null,
  description   text,
  media_id      uuid references public.media(id) on delete set null,

  price_type    public.price_type not null default 'fixed',
  price_cents   integer,
  price_max_cents integer,                  -- for price_type = 'range'
  currency      text not null default 'USD',

  cta_label     text,
  cta_url       text,
  sku           text,
  in_stock      boolean not null default true,

  sort_order    integer not null default 0,
  is_visible    boolean not null default true,
  view_count    integer not null default 0,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint products_price_shape check (
    price_type <> 'fixed' or price_cents is not null
  ),
  constraint products_range_shape check (
    price_type <> 'range' or (price_cents is not null and price_max_cents is not null)
  )
);
create index products_location_idx on public.products (location_id, sort_order) where deleted_at is null;
create index products_collection_idx on public.products (collection_id, sort_order);
create index products_name_trgm on public.products using gin (name extensions.gin_trgm_ops);

-- -----------------------------------------------------------------------------
-- Services -- what the "Services" tab lists. Structured services come from the
-- category taxonomy; custom services are typed in free-form by the merchant.
-- -----------------------------------------------------------------------------
create table public.service_categories (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  name        text not null,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create table public.services (
  id               uuid primary key default gen_random_uuid(),
  location_id      uuid not null references public.locations(id) on delete cascade,
  service_category_id uuid references public.service_categories(id) on delete set null,
  kind             public.service_kind not null default 'custom',
  name             text not null,
  description      text,
  price_type       public.price_type not null default 'no_price',
  price_cents      integer,
  price_max_cents  integer,
  currency         text not null default 'USD',
  duration_minutes integer,
  is_bookable      boolean not null default false,
  sort_order       integer not null default 0,
  is_visible       boolean not null default true,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index services_location_idx on public.services (location_id, sort_order) where deleted_at is null;
create index services_bookable_idx on public.services (location_id) where is_bookable and deleted_at is null;

-- -----------------------------------------------------------------------------
-- Menus -- unlocked for food categories. menu > section > item.
-- -----------------------------------------------------------------------------
create table public.menus (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  name        text not null default 'Menu',
  language    text not null default 'en',
  sort_order  integer not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index menus_location_idx on public.menus (location_id, sort_order);

create table public.menu_sections (
  id         uuid primary key default gen_random_uuid(),
  menu_id    uuid not null references public.menus(id) on delete cascade,
  name       text not null,
  description text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index menu_sections_menu_idx on public.menu_sections (menu_id, sort_order);

create table public.menu_items (
  id          uuid primary key default gen_random_uuid(),
  section_id  uuid not null references public.menu_sections(id) on delete cascade,
  name        text not null,
  description text,
  price_cents integer,
  currency    text not null default 'USD',
  media_id    uuid references public.media(id) on delete set null,
  -- dietary flags rendered as small pills
  dietary     text[] not null default '{}',   -- vegan | vegetarian | gluten_free | halal | kosher | spicy
  calories    integer,
  is_available boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index menu_items_section_idx on public.menu_items (section_id, sort_order);

create trigger t_product_collections_updated before update on public.product_collections for each row execute function public.tg_set_updated_at();
create trigger t_products_updated before update on public.products for each row execute function public.tg_set_updated_at();
create trigger t_services_updated before update on public.services for each row execute function public.tg_set_updated_at();
create trigger t_menus_updated    before update on public.menus    for each row execute function public.tg_set_updated_at();
create trigger t_menu_items_updated before update on public.menu_items for each row execute function public.tg_set_updated_at();
