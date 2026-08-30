# The entire flow, start to finish

Every journey through the product, in order, with what happens in the database
at each step and where each one is tested. Two people drive everything: the
**owner**, who manages a business, and the **customer**, who finds one. The
system's whole job is to keep those two in the same conversation.

---

## The cast

| Actor | Where they are | What they can reach |
|---|---|---|
| Visitor (signed out) | public web | search, profiles, categories |
| Customer (signed in) | public web | + reviews, questions, messages, bookings, follow, save, suggest an edit |
| Owner / manager | dashboard (web) + phone app | one or many businesses, scoped by role |
| Site admin | dashboard | claims and suggested edits arriving on businesses they hold |

Roles rank: `primary_owner` > `owner` > `manager` > `site_manager`. Everything a
role may do is a database policy, not an app check — see §9.

---

## Flow A — Owner: from nothing to a live listing

### A1. Sign up
`/signup` → `signUp()` in `auth-actions.ts` → the gateway's `/auth/v1/signup`
(bcrypt via pgcrypto) → a row in `auth.users`, and a trigger mirrors it into
`public.profiles`. The session cookie is set by `@supabase/ssr`; every server
render from here on reads it.

Signing in later is the same route in reverse (`signIn()`), and `signOut()`
clears the cookie.

### A2. "Add your business"
`/business` is the marketing page; its call to action lands on `/dashboard/new`.

### A3. The duplicate check — before anything is created
`findPossibleDuplicates()` runs `search_locations()` against the name and town
within 50 km, then filters the results: it only surfaces a match if one name
contains the other, or ≥ 60% of the meaningful words overlap. That second filter
matters — full-text search will happily return every café in the county, and
showing all of them trains people to click past the warning.

Two outcomes:

- **Nothing plausible** → straight on to A4.
- **Something plausible** → the page lists them. The person either **claims** the
  existing listing (A3a) or presses through with `force = true`, which is a
  deliberate second click, not a default.

### A3a. Claiming a listing that already exists
`claimBusiness()` → `requestClaim()` writes a `claim_requests` row (pending,
with an optional message and contact details). Whoever currently holds the
listing sees it in their dashboard and calls `resolveClaim()`:

- **Approve** → an upsert into `location_members` granting **manager**, and the
  request is stamped approved with the reviewer and timestamp.
- **Reject** → stamped rejected, with a note.

Approving a claim grants *management*, never ownership. Handing over the keys
is a separate, deliberate act — see F3.

### A4. Creating the listing
`createBusiness()` does five things, in order:

1. **The account**, if the person has none, through the
   `create_account_with_owner()` database function. This has to be a function:
   membership is what grants access to an account, so the very first membership
   row cannot be written by the policies that guard it. The function creates the
   account and its primary owner atomically.
2. **The listing** — `status: 'draft'`, with the business model
   (`storefront` / `service_area` / `hybrid`), address, coordinates, timezone,
   phone, website, and `created_by`. A service-area business gets
   `address_hidden` set automatically.
3. **The primary category** in `location_categories`.
4. **A default week of hours** — Monday to Friday, 09:00–17:00 — so the listing
   is never born with none.
5. **Message settings**, so the messaging tab works the moment it is opened.

Triggers fire on that insert: the slug is generated from name + locality, and
the search vector is built.

**It is a draft. Nothing is public yet.** That is the point of this step.

### A5. Filling it out
The draft opens on `/dashboard/[locationId]/info`, which is six sub-tabs:

| Tab | What it holds |
|---|---|
| **Basics** | name, description, categories (primary + additional), opening date, "opening soon" |
| **Contact & links** | phone numbers, website, booking / order / menu links, social profiles |
| **Location & areas** | address, map pin, whether to show the address, service areas |
| **Hours** | regular week, special hours (holidays), more hours (drive-through, kitchen, delivery) |
| **Attributes** | 121 attributes across 17 groups — accessibility, amenities, payments, planning, offerings, crowd, and the rest |
| **Advanced** | store code, labels, notices, review-request short link, listing status |

Everything else in the dashboard can be filled now or later: photos, products,
services, menus, posts, booking services and availability, team.

### A6. Publishing
`publishListing()` refuses until the listing has:

- a name
- at least one category
- an address — **unless** the business model is `service_area`
- a phone number **or** a website

Miss any and the error names exactly what is missing: *"Before publishing, add
an address, a phone number or a website."* Pass, and `status` flips to
`published` and `published_at` is stamped. From that moment the listing appears
in search, in its category, and at `/place/[slug]`.

### A7. Verification
Separate from publishing, and deliberately so — a listing can be live and
unverified, which is exactly how the real thing behaves.

`startVerification()` writes a `verifications` row and sets the location's
`verification_status` to `pending`. Seven methods are modelled: `postcard`,
`phone`, `sms`, `email`, `video`, `instant`, `bulk_upload`. Status moves
through `unverified → pending → in_review → verified`, with `failed` and
`expired` as terminal states. Every start is written to the activity log.

*What is not built:* actually posting a postcard or placing the call. The state
machine, the record and the UI are all here; the delivery integration is a
provider you plug in.

---

## Flow B — Customer: finding a business

### B1. Search
`/` and `/search` both run the `search_locations()` function: Postgres
full-text over the search vector, plus optional category, geo radius (via
`distance_meters()`), minimum rating, and **open now** — which is evaluated in
the database by `is_open_at()` against the location's own timezone, not the
server's.

`/category/[slug]` is the same search pinned to one category.

### B2. The profile
`/place/[slug]` — nine tabs from `PROFILE_TABS`: Overview, Reviews, Photos,
Menu, Products, Services, Updates, Q&A, About. Tabs with no content don't
render.

Overview carries the things people actually came for: open/closed right now
(`getOpenState()`), the rating, the address and map, the phone, the action
buttons.

---

## Flow C — Customer: acting on a profile

Eight actions, all in `(public)/place/[slug]/actions.ts`, all requiring a
session except where noted:

| Action | What it writes | Owner sees it in |
|---|---|---|
| `submitReview` | `reviews` row | Reviews |
| `askQuestion` | `questions` row | Q&A |
| `answerQuestionPublicly` | `answers` row — **anyone** can answer, as on the real thing | Q&A |
| `messageBusiness` | thread + `messages` row | Messages |
| `requestBooking` | `bookings` row, `pending`; duration comes from the service | Bookings |
| `suggestEdit` | `suggested_edits` with current and proposed value as JSON | Business information |
| `toggleFollow` | `follows` row | follower count |
| `toggleSaved` | `saved_places` row | — (private to the customer) |

`/place/[slug]/suggest` is the standalone suggest-an-edit page; `/saved` is the
customer's own list; `/account` is their profile.

**The short review link.** Every published listing has a `review_request_code`.
`/r/[code]` looks it up and redirects to `/place/[slug]?tab=reviews&review=1` —
the profile opens with the review box already open. That is the link an owner
prints on a receipt, and the reason it exists is that "leave us a review" fails
the moment the person has to go looking for where.

### What the write triggers
A review insert fires `t_reviews_rollup`, which recomputes `rating_average`,
`rating_count` and the star histogram on the location. That trigger is
`SECURITY DEFINER` — it has to be. A customer has no permission to update the
business's row, so without it RLS silently filters the trigger's own UPDATE and
**the rating never moves**. The same applies to photo counts, follower counts,
answer counts and booking history: eight functions, all fixed in migration 016.

---

## Flow D — Owner: responding

Every inbound thing raises a `notifications` row (17 kinds: `new_review`,
`new_question`, `new_message`, `booking_requested`, `suggested_edit`,
`member_invited`, `verification_update`, …), which surfaces in the dashboard
bell and on the phone.

| Inbound | Owner does | Where |
|---|---|---|
| Review | reply once, publicly | Reviews (web + phone) |
| Question | answer as the business | Q&A (web + phone) |
| Message | reply in thread; quick replies and an away message are configurable | Messages (web + phone) |
| Booking request | confirm or decline | Bookings (web + phone) |
| Suggested edit | accept — which writes the value onto the listing — or dismiss | Business information → the tab that owns the field |
| Claim request | approve (grants manager) or reject | Users |

**Accepting a suggestion changes the listing.** `resolve_suggested_edit()`
writes the proposed value onto the location itself, through a whitelist of nine
fields (name, description, phone, website, the four address lines, locality,
region, postcode). It returns whether anything was applied: a free-text
suggestion — "opens at 6 on Sundays" against `business_hours` — is recorded and
stamped accepted for the owner to action by hand, never applied blind. The
dynamic column write lives in one audited database function rather than spread
across callers, and it re-checks `has_location_access(..., 'manager')` itself,
so it is not relying on the app having asked first.

Review replies are one-per-review, enforced by a total unique constraint. That
constraint started out partial; making it total is what let `ON CONFLICT` work
and flipped the embed to to-one, which the generated types then caught at every
call site.

---

## Flow E — Bookings, end to end

1. Owner defines **services** (name, duration, price) and **availability rules**
   — per resource, or for the business as a whole.
2. Customer picks a service and a time on the profile → `requestBooking()`
   computes the end time from the service's `duration_minutes` and writes a
   `pending` booking.
3. `booking_requested` notification → owner's Bookings screen.
4. Owner confirms or declines. On the phone, Confirm and Decline sit side by
   side; declining asks first, in a bottom sheet.
5. `t_bookings_history` records every status change, so the audit trail is
   identical whether it happened on the web or the phone.

---

## Flow F — Team and ownership

### F1. Inviting
`inviteMember()` writes an `invitations` row with a role and a random token,
valid for 14 days.

Who may invite whom is capped: you can never grant a role above your own.
`assignableRoles()` computes the list from `ROLE_RANK`, and the database
enforces the same ceiling independently.

### F1a. Accepting — the other end of it
The invited person reaches it two ways, and both land in the same place:

- **The link.** `/invite/[token]` shows what they have been invited to, in what
  role, and what that role can do. Accepting is a **button, never the page
  load** — opening a link must not change who can manage a business, and mail
  clients fetch links on their own.
- **The dashboard.** `/dashboard` shows any invitation addressed to them at the
  top of the business picker, because that is exactly where somebody who was
  invited will look. The read policy on `invitations` already matches on the
  viewer's own email, so no filter is needed: asking for somebody else's returns
  nothing.

`accept_invitation(token)` is a `SECURITY DEFINER` function, and it has to be —
the row that grants access cannot be written by the policies that guard access.
It checks three things before it writes:

1. the invitation is still pending,
2. it has not expired,
3. **the address matches the person signed in** — so a forwarded link cannot be
   redeemed by whoever it was forwarded to.

Then it inserts the `location_members` or `account_members` row, stamps the
invitation accepted, and notifies whoever sent it. `decline_invitation(token)`
is the same shape: the invited person's own decision, but the write policy on
that row belongs to the sender, so it needs the same treatment.

### F2. Changing and removing
`changeRole()` and `removeMember()`, both bounded by the same ranking. A
`primary_owner` cannot be removed — the account would be orphaned.

### F3. Transferring ownership
`offerOwnershipTransfer()` looks up the recipient by email and refuses if they
have no account yet ("Invite them as an owner first"). It writes a pending
`ownership_transfers` row. The recipient accepts via
`accept_ownership_transfer()`, a `SECURITY DEFINER` function that swaps the
primary owner atomically — a half-done transfer would leave an account with
either two primary owners or none.

---

## Flow G — The same flows on the phone

The phone is not a cut-down view; it is the same core package.

- **Home** — business switcher, stat tiles, sparkline, quick actions.
- **Reviews / Messages / Posts** — the three inbound streams, as tabs, because
  those are what a phone is actually for: replying while away from a desk.
- **Behind More** — performance, photos (real camera), questions, bookings,
  business info, catalogue, locations, users, verification, notifications,
  activity, settings.

What the phone deliberately does not do: bulk editing across locations, and the
full 121-attribute matrix. Both are desk work, and pretending otherwise makes a
worse app.

---

## What happens on every single write

The same seven steps, whether it came from a browser or a phone:

```
1. Form / screen           the owner or customer acts
2. Server action           apps/web  ·  or a direct call from apps/mobile
3. authorize()             loads the viewer, checks the capability — for the UI
4. @gbp/core query         the one place that knows the table shape
5. PostgREST → Postgres    over the wire
6. RLS policy              has_location_access() / has_account_access()  ← the real gate
7. Triggers                slug, search vector, rollups, activity log
8. revalidatePath()        the page re-renders with the new truth
```

Step 3 only hides buttons. **Step 6 is the authorisation.** If a phone, a
browser, or a curl command hits the API directly, step 6 still runs — which is
why it is the one that has to be right, and why 131 policies are tested against
a real Postgres rather than mocked.

---

## Where each flow is tested

| Flow | Suite |
|---|---|
| Permissions, rollups, policies, invitations, suggested edits | `db-test.sh` — real Postgres |
| Hours, formatting, roles, sections | unit (Node) — 24 tests |
| Every query module against live PostgREST | `integration-test.mjs` — 43 passed |
| All 18 sections render, 12 editors accept input | `e2e-sections.mjs` (Chromium) |
| Replies, the role matrix, invitations, suggested edits | `e2e-dashboard.mjs` — 17 checks |
| Sign-up, review, question, message, saving, adding a business | `e2e-public.mjs` — 18 checks |

No mocks anywhere: real Postgres, real PostgREST, real Chromium. Every bug
listed in this document as "fixed" has a regression test that fails without
the fix.

---

## The gaps, stated plainly

1. **Verification delivery.** The state machine and every method are modelled;
   nothing actually mails a postcard or dials a number.
2. **Notification delivery.** Rows are written and shown in-app. No email
   sender and no push service are wired up yet.
3. **Photo storage in production** needs a Supabase Storage bucket and
   `SUPABASE_SERVICE_ROLE_KEY`. Without them it falls back to local disk, which
   is fine locally and wrong on a server.
4. **Search** is Postgres full-text plus geo distance. It is good; it is not a
   ranked search engine, and it will not stay good at millions of listings.

None of these block any flow above. They are integrations, not missing logic.
