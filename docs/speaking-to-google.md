# Speaking to Google

The goal this serves: a business owner who has never touched their Google
listing says what they want, and it happens. They set it up once, by hand, and
after that the till and the website keep it current on their own.

That needs four things, and this document is the map of all four.

1. **Every field, mapped** — ours to Google's, with what can and cannot be
   pushed. `packages/core/src/integrations/gbp-field-map.ts`
2. **Every instruction, mapped** — what somebody says, to what it writes and
   what it takes to be allowed. `packages/core/src/integrations/intents.ts`
3. **Somewhere to record the sync** — a queue, a result, and a link between our
   listing and theirs. Migration 019.
4. **A rule that stops imports undoing people** — the thing that makes leaving
   it running safe. `field_provenance`, also migration 019.

---

## 1. Where each field goes

55 mappings. Every one names the Google API, the resource, the path, the
`updateMask` token, and whether it can be written at all.

| Access | Count | Meaning |
|---|---|---|
| `push` | 38 | We can write it. A change here should reach Google. |
| `pull` | 8 | Google owns it. We read it in. |
| `create-only` | 1 | Settable when the listing is made, never after (country). |
| `ui-only` | 2 | Editable in Google's own UI, but no API we can call. |
| `local` | 6 | No Google counterpart. Ours, and it stays ours. |

### The APIs involved

| Surface | Host | What it carries |
|---|---|---|
| Business information | `mybusinessbusinessinformation` v1 | the listing itself — name, address, hours, categories, attributes, services |
| Account management | `mybusinessaccountmanagement` v1 | admins, invitations, transfers |
| Verifications | `mybusinessverifications` v1 | fetch options, verify, complete |
| Place actions | `mybusinessplaceactions` v1 | booking / order / menu links |
| Q&A | `mybusinessqanda` v1 | questions and answers |
| Notifications | `mybusinessnotifications` v1 | the Pub/Sub topic Google pushes events to |
| Performance | `businessprofileperformance` v1 | daily metrics |
| Legacy | `mybusiness` v4 | reviews, media, local posts — no v1 replacement |

### The awkward ones, called out

- **Address is one mask token.** `storefrontAddress` replaces the whole address.
  Change the postcode and you still send every line. `maskFor()` collapses
  overlapping fields for exactly this reason.
- **The map pin is Google's.** They geocode the address themselves; a pin we set
  is usually overwritten. Marked `pull`.
- **Country is create-only.** Google will not move a listing between countries.
- **Categories and attributes are Google's vocabulary, not ours.** Our 24
  categories and 121 attributes need mapping to their IDs, and which attributes
  are even legal depends on category *and* country. Read `attributes.list`
  before offering one.
- **Service areas take place IDs**, not free text. Ours need resolving first.
- **A name change goes back for review**; an address change usually means
  re-verification. Both are flagged `explain-cost` in the intent catalogue.

### What is ours alone

Six fields and two whole sections have no Google counterpart. The agent must
say so rather than implying a change went further than it did:

- **Products** and **menus** — UI-only on Google, no public API.
- **Messaging** — Google retired its messaging API.
- **Bookings** — Reserve with Google is a partner programme, not an API.
- Our short description, our timezone, our review link, our activity log.

---

## 2. What somebody can say

24 intents. Each carries the phrases people actually use, the fields it writes,
the capability required, and how much confirmation it needs before acting.

Three levels of confirmation, and the levels are the safety design:

| Level | When | Examples |
|---|---|---|
| `none` | cheap and easy to undo | attributes, photos, products |
| `read-back` | a customer will see it | hours, phone, reviews replies, posts |
| `explain-cost` | expensive or slow to undo | name, address, closing |

A misheard opening time is an inconvenience. A misheard "we've closed" takes the
listing off the map, and on Google that is close to irreversible. `close-permanently`
is `explain-cost` and the catalogue says to confirm twice.

`intentsFor()` filters the list by what the speaker may actually do, so a site
manager is never offered "rename the business" — and if they somehow tried, RLS
would refuse it anyway. `reachesGoogle()` tells the agent whether "done" means
*on Google* or *here only*, which is the difference between a happy owner and a
complaint three weeks later.

---

## 3. Recording the sync

Migration 019, five tables:

| Table | Holds |
|---|---|
| `external_connections` | one authorised link per account per provider |
| `external_locations` | our listing ↔ their record, plus the last snapshot |
| `sync_operations` | the queue: direction, field, mask, payload, status, attempts, error |
| `import_runs` | one attempt at reading a source: raw payload and what we made of it |
| `field_provenance` | who last set each field, and how |

**No access token is stored.** `credential_ref` points at wherever the secret
actually lives. A database dump is not a breach.

`sync_operations.field_source` is text on purpose — it keys into the field map,
which lives in code where it can carry the notes that matter. `last_snapshot`
means a diff is possible without a second API call.

---

## 4. The rule that makes it safe to leave running

This is the part the whole idea rests on, and it is one function:

```sql
import_may_write(location_id, field_source) -> boolean
```

An import may write a field when:

- **nothing has claimed it** — nobody typed it, so filling it in is a gift, or
- **the same import set it last time** — refreshing its own value is fine.

An import may **never**:

- overwrite a value a person typed, or
- take a manual field back by re-recording itself over it, or
- touch a field somebody locked.

Whoever writes calls `record_provenance()` to say who they were. A person's edit
always wins; an import never demotes one. Without this, the first automatic
import silently undoes the manual setup, the owner sees their careful work
replaced by whatever the till thinks, and nobody trusts it again.

All five rules are tested against a real Postgres in `supabase/tests/02_rls.sql`.

---

## The shape of it running

```
setup, once, by hand
  owner adds the business here → fills what they know → publishes
  connects Google  →  external_connections + external_locations
  connects the till / website  →  external_connections

then, continuously
  pull   Google → external_locations.last_snapshot → diff → sync_operations
  import till/website → import_runs.raw → proposed → import_may_write? → apply
  push   our change → sync_operations (queued) → Google → applied_at

and at any point
  owner says something → intent → capability check → our tables
                                                   → sync_operations → Google
```

Our database is the master copy. Google is a destination, the till is a source,
and neither is allowed to be the truth.

---

## What is not built, and what it needs

The map, the intent catalogue, the sync schema and the provenance rule are all
here and tested. Three things are deliberately not:

1. **The Google API client itself.** It needs OAuth credentials and a Google
   Cloud project, neither of which exists yet, and I will not ship a client I
   cannot run against the real thing. The shape it has to have is fully
   determined by the field map.
2. **Access to the Business Profile APIs.** Google gates them: you request
   access per project, and your quota is zero until it is approved. Start that
   early — it is the longest lead time in the whole plan.
3. **The POS adapters.** `external_provider` names Square, Shopify, Lightspeed,
   Clover and Toast; each needs its own reader that produces a `proposed` map
   keyed by our field sources. The contract is the same for all of them, which
   is the point of `import_runs.proposed`.

**One caveat, stated plainly:** the API details here — hosts, paths, mask tokens,
which surface carries what — are from my knowledge as of early 2026 and Google
moves fields between versions. Check every path against the live discovery
document before the first real push. The structure holds either way; the
individual strings are the part that rots.
