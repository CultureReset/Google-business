# google-business

A from-scratch replica of Google Business Profile: a public place-discovery site, an owner dashboard, and an Android/iOS owner app.

## What it is

Two sides of one product. The public side lets people find a business and read its reviews,
photos, menu, products, services and Q&A. The private dashboard lets owners edit hours and info,
answer reviews and messages, post updates, handle bookings, see performance and manage staff access.
It is a standalone rebuild: it does not call Google's real Business Profile service.

## How it works

- pnpm + turbo monorepo (package name `gbp-replica`, Node 20+).
- `apps/web`: Next.js 15. Public pages under `src/app/(public)`, owner dashboard under
  `src/app/dashboard/[locationId]/` (reviews, messages, bookings, posts, photos, info, products,
  services, menu, questions, performance, users, verification and more).
- `apps/mobile`: Expo / React Native owner app; screens in `apps/mobile/app/*.tsx`, including `voice.tsx`.
- `packages/core`: shared queries, permissions, opening-hours logic and the dashboard section list.
  `src/integrations/intents.ts` and `speech.ts` turn spoken sentences into actions with rules;
  `apps/mobile/lib/ask-model.ts` can send unresolved sentences to an endpoint named by
  `EXPO_PUBLIC_UNDERSTAND_URL` (that service is not in this repo).
- `packages/core/src/integrations/gbp-field-map.ts` maps fields to Google's Business Profile API
  paths as a plan; no live Google calls were found.
- Database: `supabase/migrations/` has 19 SQL migrations (row-level security in `..13_rls.sql`),
  `supabase/seed.sql` seeds demo businesses, `supabase/tests/` has schema and RLS tests.
  The old README's counts (13 migrations) are out of date.
- `scripts/local-stack.sh` and `scripts/local-gateway.mjs` provide a Docker-free Postgres + PostgREST
  stand-in shaped like Supabase. `docs/` has architecture, database, dashboard and mobile notes.
  CI is in `.github/workflows/ci.yml`.

## Run it

Not executed while writing this README. Per the repo's own scripts:

```bash
pnpm install
pnpm stack:up                          # Docker-free local backend, prints URL and anon key
cp .env.example apps/web/.env.local    # fill in the printed values
pnpm dev:web                           # http://localhost:3000
pnpm dev:mobile                        # Expo
pnpm test:db && pnpm test:integration && pnpm test:e2e
```

Alternatively use `supabase start` and `supabase db reset` (needs Docker).
Env var names: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SITE_NAME`, `NEXT_PUBLIC_MAP_TILE_URL`, `EXPO_PUBLIC_SUPABASE_URL`,
`EXPO_PUBLIC_SUPABASE_ANON_KEY`, and optionally `EXPO_PUBLIC_UNDERSTAND_URL`, `EXPO_PUBLIC_WEB_URL`.

## Status

Stalled: a large, well-tested standalone rebuild (last commit 2026-08-30) that is not wired to Google or to any other repo.

## Where it fits

```mermaid
flowchart LR
  U[Public visitors] --> W["apps/web (Next.js)"]
  O[Owners] --> W
  O --> M["apps/mobile (Expo)"]
  W --> S[(Supabase / local stack: Postgres + Auth)]
  M --> S
  M -.optional voice endpoint.-> V["EXPO_PUBLIC_UNDERSTAND_URL (not in repo)"]
  W -. planned mapping only .-> G[Google Business Profile API]
```

## Related repos

- `the-ghost-ai-` (branch `claude/redhat-model-hardware-sales-iejnvo`): its phone-driven flow automates the real Google Business app that this repo imitates.
- `Toast`: written in the same style (Claude branch pattern, Supabase/Next monorepo), but a separate product.
