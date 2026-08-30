# Architecture

## The shape of it

```
                    ┌─────────────────────────────────┐
                    │  Postgres + RLS  (the authority) │
                    │  64 tables · 125 policies        │
                    └───────────────┬─────────────────┘
                                    │ PostgREST / Supabase
                    ┌───────────────┴─────────────────┐
                    │        @gbp/core                 │
                    │  generated types · queries ·     │
                    │  permissions · hours · sections  │
                    └───────┬──────────────────┬──────┘
                            │                  │
              ┌─────────────┴──────┐   ┌───────┴────────┐
              │  apps/web          │   │  apps/mobile   │
              │  public + dashboard│   │  merchant app  │
              └────────────────────┘   └────────────────┘
```

## Three decisions worth knowing

### The database is the enforcement point

Authorisation is not in the app. Every table has RLS, and every policy funnels
through two functions — `has_location_access(location, min_role)` and
`location_role(location)` — so the role matrix exists in exactly one place.

The app has a copy of that matrix in `packages/core/src/permissions.ts`, but it
is only used to *hide* what a user cannot do. If it and the database ever
disagree, the database wins and the user sees an error instead of silent
corruption.

This is why the RLS test suite matters more than it looks: it impersonates
anonymous, a customer, an owner and a second account's owner, and asserts what
each one can count.

One consequence to keep in mind: a policy that permits a public read is *not* a
membership filter. `listManagedLocations` originally relied on RLS and returned
every published business on the platform, because published listings are
readable by everyone — correctly. Membership has to be an explicit filter.

### Types are generated from the migrations

`scripts/gen-db-types.py` introspects a live database and emits
`packages/core/src/db/database.types.ts`: every table's Row / Insert / Update,
all 33 enums, all 116 foreign-key relationships, and explicit signatures for the
RPCs, asserted to exist at generation time.

The relationships are what make embedded selects type-safe, and getting them
right is subtler than it looks: PostgREST treats a relationship as to-one only
when a **total** unique index proves it. A partial unique index does not, and
the generator has to mirror that exactly — otherwise the types promise an object
where the API returns an array.

Regenerate with `pnpm db:types` after any migration.

### One registry describes the dashboard

`packages/core/src/sections.ts` lists every dashboard section with its label,
blurb, icon, required capability, group, badge source and mobile tab position.
The web sidebar, the mobile tab bar, the marketing page and the docs all read
it. Adding a section is one entry.

## The opening-hours engine, twice

Opening hours are computed in two places: `is_open_at()` in SQL, used by search
and by any server-side query, and `getOpenState()` in TypeScript, used in the
browser so "Open now" reflects the visitor's clock rather than build time.

Two implementations of one rule is a liability, so they are pinned to the same
behaviour by the same set of cases: split shifts, half days, opening-minute
boundaries, periods running past midnight, and holiday overrides. The SQL suite
and the unit tests assert the same thirteen answers.

## Analytics

The public site calls `track_interaction()` on every meaningful click. In one
transaction it appends to `interactions` (the raw stream, kept ~90 days) and
increments the day's row in `metrics_daily` (the rollup the Performance screen
reads). So the merchant's chart and the visitor's click are the same event,
rather than two systems that have to be reconciled.

## Testing

| Suite | What it covers | Where it runs |
|---|---|---|
| `pnpm --filter @gbp/core test` | Hours, formatting, permissions — pure logic | Node |
| `pnpm test:db` | Migrations apply, triggers roll up, constraints hold, RLS isolates | Real Postgres |
| `pnpm test:integration` | Every core query against a live API | PostgREST |
| `pnpm test:e2e` | All 18 dashboard sections load; mutations reach the public profile; roles enforced | Chromium |

The integration and browser suites exist because a class of bug only appears
against a real API: ambiguous embeds, to-one versus to-many, filter syntax, and
CSS variables being tree-shaken out of the stylesheet. Several of those were
caught exactly this way, and each is documented in the commit that fixed it.
