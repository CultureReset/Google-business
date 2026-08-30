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

-- Supabase injects the JWT into request.jwt.claims; tests set it directly.
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create or replace function auth.role() returns text
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon');
$$;
