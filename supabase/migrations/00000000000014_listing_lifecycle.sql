-- =============================================================================
-- 014  The parts of the product that come before and around a live listing:
--      creating one, claiming one someone else made, and handing it over.
-- =============================================================================

-- Slugs are filled by a BEFORE INSERT trigger, but with no column default they
-- look mandatory to anything that introspects the schema (including our type
-- generator). An empty default states the truth: callers need not supply one.
alter table public.locations alter column slug set default '';
alter table public.accounts  alter column slug set default '';

-- Opening soon: a business that has a date but is not trading yet.
alter table public.locations
  add column if not exists opening_soon_date date,
  -- The short link a merchant shares to collect reviews (the g.page/r/ analogue).
  add column if not exists review_request_code text;

create unique index if not exists locations_review_request_code_key
  on public.locations (review_request_code) where review_request_code is not null;

-- Give every existing and future listing a share code.
create or replace function public.tg_locations_review_code()
returns trigger language plpgsql as $$
begin
  if new.review_request_code is null then
    new.review_request_code := lower(substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 10));
  end if;
  return new;
end;
$$;
create trigger t_locations_review_code before insert on public.locations
  for each row execute function public.tg_locations_review_code();

update public.locations
   set review_request_code = lower(substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 10))
 where review_request_code is null;

-- -----------------------------------------------------------------------------
-- Structured services: the service names Google suggests for a category, which
-- a merchant ticks rather than types.
-- -----------------------------------------------------------------------------
create table if not exists public.category_services (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  name        text not null,
  sort_order  integer not null default 0,
  unique (category_id, name)
);
alter table public.category_services enable row level security;
create policy category_services_read on public.category_services for select using (true);

-- -----------------------------------------------------------------------------
-- Claiming: someone created the listing, or it was imported, and the real owner
-- wants it. Mirrors Google's "Request access" flow.
-- -----------------------------------------------------------------------------
create type public.claim_status as enum ('pending', 'approved', 'rejected', 'withdrawn', 'expired');

create table public.claim_requests (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references public.locations(id) on delete cascade,
  claimant_id   uuid not null references public.profiles(id) on delete cascade,
  status        public.claim_status not null default 'pending',
  -- what the claimant says about their connection to the business
  message       text,
  evidence_urls text[] not null default '{}',
  contact_email extensions.citext,
  contact_phone text,
  -- the current owner has a window to respond before it escalates
  responds_by   timestamptz not null default (now() + interval '7 days'),
  resolved_by   uuid references public.profiles(id) on delete set null,
  resolved_at   timestamptz,
  resolution_note text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index claim_requests_location_idx on public.claim_requests (location_id, status);
create index claim_requests_claimant_idx on public.claim_requests (claimant_id, created_at desc);
create unique index claim_requests_one_open
  on public.claim_requests (location_id, claimant_id) where status = 'pending';

alter table public.claim_requests enable row level security;
create policy claim_requests_read on public.claim_requests for select
  using (claimant_id = auth.uid() or public.has_location_access(location_id, 'owner'));
create policy claim_requests_insert on public.claim_requests for insert
  with check (claimant_id = auth.uid());
create policy claim_requests_update on public.claim_requests for update
  using (claimant_id = auth.uid() or public.has_location_access(location_id, 'owner'))
  with check (claimant_id = auth.uid() or public.has_location_access(location_id, 'owner'));

-- -----------------------------------------------------------------------------
-- Transferring primary ownership. Deliberately a two-step handshake: the
-- current primary owner offers it, the recipient accepts.
-- -----------------------------------------------------------------------------
create type public.transfer_status as enum ('pending', 'accepted', 'declined', 'cancelled', 'expired');

create table public.ownership_transfers (
  id           uuid primary key default gen_random_uuid(),
  account_id   uuid not null references public.accounts(id) on delete cascade,
  from_user_id uuid not null references public.profiles(id) on delete cascade,
  to_user_id   uuid not null references public.profiles(id) on delete cascade,
  status       public.transfer_status not null default 'pending',
  message      text,
  expires_at   timestamptz not null default (now() + interval '14 days'),
  responded_at timestamptz,
  created_at   timestamptz not null default now(),
  constraint ownership_transfers_distinct check (from_user_id <> to_user_id)
);
create unique index ownership_transfers_one_open
  on public.ownership_transfers (account_id) where status = 'pending';

alter table public.ownership_transfers enable row level security;
create policy ownership_transfers_read on public.ownership_transfers for select
  using (from_user_id = auth.uid() or to_user_id = auth.uid() or public.has_account_access(account_id, 'owner'));
create policy ownership_transfers_write on public.ownership_transfers for all
  using (public.has_account_access(account_id, 'primary_owner') or to_user_id = auth.uid())
  with check (public.has_account_access(account_id, 'primary_owner') or to_user_id = auth.uid());

/**
 * Completes a transfer atomically: the recipient becomes primary owner and the
 * previous one steps down to owner. Done in the database so the account can
 * never end up with two primary owners or none.
 */
create or replace function public.accept_ownership_transfer(p_transfer_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_transfer public.ownership_transfers%rowtype;
begin
  select * into v_transfer from public.ownership_transfers
   where id = p_transfer_id and status = 'pending' for update;

  if not found then
    raise exception 'That transfer is no longer available.';
  end if;
  if v_transfer.to_user_id <> auth.uid() then
    raise exception 'Only the person the transfer was offered to can accept it.';
  end if;
  if v_transfer.expires_at < now() then
    update public.ownership_transfers set status = 'expired' where id = p_transfer_id;
    raise exception 'That transfer has expired.';
  end if;

  -- Step the outgoing primary owner down first: the one-primary-owner index is
  -- unique, so the order matters.
  update public.account_members set role = 'owner'
   where account_id = v_transfer.account_id and role = 'primary_owner';

  insert into public.account_members (account_id, user_id, role)
  values (v_transfer.account_id, v_transfer.to_user_id, 'primary_owner')
  on conflict (account_id, user_id) do update set role = 'primary_owner';

  update public.ownership_transfers
     set status = 'accepted', responded_at = now()
   where id = p_transfer_id;
end;
$$;

create trigger t_claim_requests_updated before update on public.claim_requests
  for each row execute function public.tg_set_updated_at();
