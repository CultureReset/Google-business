-- =============================================================================
-- Local/CI shim. Recreates just enough of the Supabase platform (the auth
-- schema, auth.uid(), the anon/authenticated/service_role roles and the
-- `extensions` schema) so the migrations can be applied and tested against a
-- plain Postgres 16. Supabase itself already provides all of this, so this file
-- lives outside supabase/migrations and is never shipped to a real project.
-- =============================================================================

create schema if not exists extensions;
create schema if not exists auth;

do $$ begin
  create role anon nologin noinherit;
exception when duplicate_object then null; end $$;
do $$ begin
  create role authenticated nologin noinherit;
exception when duplicate_object then null; end $$;
do $$ begin
  create role service_role nologin noinherit bypassrls;
exception when duplicate_object then null; end $$;

grant usage on schema public, extensions to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  encrypted_password text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Byte-for-byte the same implementation Supabase ships: read the claim from the
-- legacy per-claim GUC when present (what the SQL tests set directly), else from
-- the request.jwt.claims JSON that PostgREST 12 populates from the bearer token.
create or replace function auth.uid() returns uuid
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid;
$$;

create or replace function auth.role() returns text
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'),
    'anon'
  );
$$;

create or replace function auth.email() returns text
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.email', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email')
  );
$$;

-- PostgREST switches into these roles per request; RLS still applies to them.
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid(), auth.role(), auth.email() to anon, authenticated, service_role;

-- PostgREST needs table privileges; RLS is what actually restricts the rows.
do $$ begin
  execute 'grant select, insert, update, delete on all tables in schema public to anon, authenticated';
  execute 'grant usage, select on all sequences in schema public to anon, authenticated';
  execute 'grant execute on all functions in schema public to anon, authenticated';
exception when others then null; end $$;

alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
