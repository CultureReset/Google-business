# Running without Docker

The Supabase CLI needs Docker, which plenty of machines and CI runners do not
have. `scripts/local-stack.sh` brings up an equivalent backend without it.

```bash
pnpm stack:up      # initdb, migrate, seed, start the API
pnpm stack:down
```

## What it starts

1. **Postgres 16** in `.local-stack/pgdata`, on a Unix socket, port 5433.
2. **PostgREST** on 127.0.0.1:54322. This is the same API layer Supabase serves
   data through, so REST semantics, RLS enforcement and JWT claims are identical.
3. **A Supabase-shaped gateway** on 127.0.0.1:54321
   (`scripts/local-gateway.mjs`), because `supabase-js` prefixes its requests:

   - `/rest/v1/*` is proxied to PostgREST with the prefix stripped.
   - `/auth/v1/token?grant_type=password` checks the password against
     `auth.users` with bcrypt (the same `pgcrypto` call Supabase uses) and
     returns a signed JWT in the shape GoTrue returns.
   - `/auth/v1/user` and `/auth/v1/logout` behave as expected.

The result is an endpoint the apps point at unmodified. Nothing in the
application code knows whether it is talking to this or to a hosted project.

## The shim

`supabase/tests/00_bootstrap_local.sql` recreates the parts of the Supabase
platform the migrations depend on: the `auth` schema, `auth.users`,
`auth.uid()`, `auth.role()` and the `anon` / `authenticated` / `service_role`
roles. It lives outside `supabase/migrations/` and is never applied to a real
project, which already provides all of it.

`auth.uid()` is written exactly as Supabase writes it — reading the legacy
per-claim setting when present and falling back to the `request.jwt.claims`
JSON that PostgREST populates. That is what lets the same RLS policies be
exercised both by the SQL test suite (which sets claims directly) and through
real bearer tokens.

## What this is not

Storage, realtime, edge functions and email are not implemented. Photo uploads
need a real Supabase project. Everything else — the whole schema, all the RLS,
both apps — runs against this.

## Tests

```bash
pnpm test:db            # migrations + seed + schema behaviour + RLS isolation
pnpm test:integration   # every core query against the running API
pnpm test:e2e           # browser checks against the running web app
```

`test:db` builds a throwaway database from scratch every run, so it also proves
the migrations apply cleanly in order.
