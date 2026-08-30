-- =============================================================================
-- 019  Speaking to the outside: Google, the till, the website.
--
--      The listing here is the master copy. Two things then have to be true:
--
--        1. A change made here can be pushed to Google, and we can tell whether
--           it landed. That needs somewhere to record the queue and the result,
--           because a push can fail hours later for reasons we cannot see.
--
--        2. A change made elsewhere -- a price on the till, hours on the
--           website -- can be pulled in WITHOUT quietly overwriting something a
--           person typed by hand. That needs to know where each value came from,
--           which is what field_provenance is for. Without it, the first import
--           silently undoes the manual setup, and nobody trusts it again.
--
--      No access token is stored here. Only a reference to wherever the secret
--      actually lives, so a database dump is not a breach.
-- =============================================================================

create type public.external_provider as enum (
  'google_business', 'square', 'shopify', 'lightspeed', 'clover', 'toast',
  'website', 'csv', 'manual'
);

create type public.connection_status as enum (
  'connected', 'expired', 'revoked', 'error', 'disconnected'
);

create type public.sync_direction as enum ('push', 'pull');

create type public.sync_status as enum (
  'queued', 'in_flight', 'applied', 'failed', 'skipped', 'needs_review'
);

-- Where a value came from. The order matters: a person always outranks a robot.
create type public.value_source as enum ('manual', 'import', 'google', 'seed');

-- -----------------------------------------------------------------------------
-- external_connections: one authorised link to a provider, per account.
-- -----------------------------------------------------------------------------
create table public.external_connections (
  id              uuid primary key default gen_random_uuid(),
  account_id      uuid not null references public.accounts(id) on delete cascade,
  provider        public.external_provider not null,
  -- The provider's own id for whatever we connected to (a Google account name,
  -- a Square merchant id). Not a secret.
  external_id     text,
  display_name    text,
  status          public.connection_status not null default 'connected',
  scopes          text[] not null default '{}',
  -- A pointer into the secret store. NEVER the token itself.
  credential_ref  text,
  expires_at      timestamptz,
  last_error      text,
  last_synced_at  timestamptz,
  connected_by    uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index external_connections_one_per_provider
  on public.external_connections (account_id, provider, coalesce(external_id, ''));
create index external_connections_account_idx on public.external_connections (account_id, status);

-- -----------------------------------------------------------------------------
-- external_locations: our listing <-> their record.
-- -----------------------------------------------------------------------------
create table public.external_locations (
  id             uuid primary key default gen_random_uuid(),
  location_id    uuid not null references public.locations(id) on delete cascade,
  connection_id  uuid not null references public.external_connections(id) on delete cascade,
  provider       public.external_provider not null,
  -- Google's resource name (locations/12345), or the provider's location id.
  resource_name  text not null,
  -- What we last read from them, so a diff is possible without a second call.
  last_snapshot  jsonb,
  last_pulled_at timestamptz,
  last_pushed_at timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index external_locations_unique
  on public.external_locations (connection_id, resource_name);
create unique index external_locations_one_per_provider
  on public.external_locations (location_id, provider);

-- -----------------------------------------------------------------------------
-- sync_operations: the queue, and the record of what happened.
-- -----------------------------------------------------------------------------
create table public.sync_operations (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references public.locations(id) on delete cascade,
  connection_id uuid references public.external_connections(id) on delete set null,
  direction     public.sync_direction not null,
  -- The key into GBP_FIELD_MAP, e.g. 'locations.primary_phone'. Text on purpose:
  -- the map lives in code, where it can carry the notes that matter.
  field_source  text not null,
  -- The updateMask we sent, or would send.
  field_mask    text,
  payload       jsonb not null default '{}'::jsonb,
  status        public.sync_status not null default 'queued',
  attempts      integer not null default 0,
  last_error    text,
  -- Set when a person, not a rule, decided this one.
  reviewed_by   uuid references public.profiles(id) on delete set null,
  requested_by  uuid references public.profiles(id) on delete set null,
  applied_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index sync_operations_pending_idx
  on public.sync_operations (location_id, status, created_at)
  where status in ('queued', 'in_flight', 'needs_review');
create index sync_operations_field_idx on public.sync_operations (location_id, field_source, created_at desc);

-- -----------------------------------------------------------------------------
-- import_runs: one attempt at reading a source.
-- -----------------------------------------------------------------------------
create table public.import_runs (
  id             uuid primary key default gen_random_uuid(),
  location_id    uuid not null references public.locations(id) on delete cascade,
  connection_id  uuid references public.external_connections(id) on delete set null,
  provider       public.external_provider not null,
  -- What we read, before we interpreted it. Kept so a bad mapping can be redone
  -- without going back to the source.
  raw            jsonb,
  -- What we made of it: { "locations.primary_phone": "+1 512...", ... }
  proposed       jsonb not null default '{}'::jsonb,
  applied_count  integer not null default 0,
  skipped_count  integer not null default 0,
  status         public.sync_status not null default 'queued',
  last_error     text,
  started_at     timestamptz not null default now(),
  finished_at    timestamptz
);
create index import_runs_location_idx on public.import_runs (location_id, started_at desc);

-- -----------------------------------------------------------------------------
-- field_provenance: who last set each field, and how.
--
-- This is the guard that makes automatic imports safe to leave running. An
-- import may fill a field that nobody has touched, and may refresh a field it
-- set itself. It may never quietly overwrite something a person typed.
-- -----------------------------------------------------------------------------
create table public.field_provenance (
  id           uuid primary key default gen_random_uuid(),
  location_id  uuid not null references public.locations(id) on delete cascade,
  field_source text not null,
  source       public.value_source not null,
  provider     public.external_provider,
  set_by       uuid references public.profiles(id) on delete set null,
  -- Kept so an import can tell "still what I set" from "changed since".
  value_hash   text,
  locked       boolean not null default false,
  set_at       timestamptz not null default now()
);
create unique index field_provenance_unique on public.field_provenance (location_id, field_source);
create index field_provenance_location_idx on public.field_provenance (location_id);

create trigger t_external_connections_updated before update on public.external_connections
  for each row execute function public.tg_set_updated_at();
create trigger t_external_locations_updated before update on public.external_locations
  for each row execute function public.tg_set_updated_at();
create trigger t_sync_operations_updated before update on public.sync_operations
  for each row execute function public.tg_set_updated_at();

-- -----------------------------------------------------------------------------
-- Whether an import may write a field, in one place both sides can call.
-- -----------------------------------------------------------------------------
create or replace function public.import_may_write(
  p_location_id uuid,
  p_field_source text
) returns boolean
language sql stable set search_path = public as $$
  select coalesce(
    (select not locked and source <> 'manual'
       from public.field_provenance
      where location_id = p_location_id and field_source = p_field_source),
    true  -- nothing has claimed it, so an import may fill it in
  );
$$;

/**
 * Records who set a field. Called by whatever did the writing -- a person
 * through the dashboard, or an import -- so the next import knows to leave it
 * alone.
 */
create or replace function public.record_provenance(
  p_location_id uuid,
  p_field_source text,
  p_source public.value_source,
  p_provider public.external_provider default null,
  p_value_hash text default null
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_location_access(p_location_id, 'site_manager') then
    raise exception 'You do not have access to that business.';
  end if;

  insert into public.field_provenance (location_id, field_source, source, provider, set_by, value_hash)
  values (p_location_id, p_field_source, p_source, p_provider,
          case when p_source = 'manual' then auth.uid() else null end, p_value_hash)
  on conflict (location_id, field_source) do update
     set source     = excluded.source,
         provider   = excluded.provider,
         set_by     = excluded.set_by,
         value_hash = excluded.value_hash,
         set_at     = now()
   -- A person's edit always wins; an import never demotes one.
   where public.field_provenance.locked = false
     and (excluded.source = 'manual' or public.field_provenance.source <> 'manual');
end;
$$;

revoke all on function public.record_provenance(uuid, text, public.value_source, public.external_provider, text) from public;
grant execute on function public.record_provenance(uuid, text, public.value_source, public.external_provider, text) to authenticated;

-- -----------------------------------------------------------------------------
-- RLS. All of this is private to whoever manages the business.
-- -----------------------------------------------------------------------------
alter table public.external_connections enable row level security;
alter table public.external_locations   enable row level security;
alter table public.sync_operations      enable row level security;
alter table public.import_runs          enable row level security;
alter table public.field_provenance     enable row level security;

create policy external_connections_read on public.external_connections for select
  using (public.has_account_access(account_id, 'manager'));
create policy external_connections_write on public.external_connections for all
  using (public.has_account_access(account_id, 'owner'))
  with check (public.has_account_access(account_id, 'owner'));

create policy external_locations_read on public.external_locations for select
  using (public.has_location_access(location_id, 'manager'));
create policy external_locations_write on public.external_locations for all
  using (public.has_location_access(location_id, 'owner'))
  with check (public.has_location_access(location_id, 'owner'));

create policy sync_operations_read on public.sync_operations for select
  using (public.has_location_access(location_id, 'site_manager'));
create policy sync_operations_write on public.sync_operations for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy import_runs_read on public.import_runs for select
  using (public.has_location_access(location_id, 'manager'));
create policy import_runs_write on public.import_runs for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy field_provenance_read on public.field_provenance for select
  using (public.has_location_access(location_id, 'site_manager'));
create policy field_provenance_write on public.field_provenance for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

notify pgrst, 'reload schema';
