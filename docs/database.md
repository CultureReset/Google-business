# The database

64 tables, 125 RLS policies, 33 enums, across 13 migrations. Every table has
row-level security; nothing is readable or writable by default.

Regenerate the TypeScript types after any change: `pnpm db:types`.

---

## Identity and access — migration 002

| Table | Cols | What it is |
|---|---|---|
| `profiles` | 18 | Every person. A customer leaving reviews and a merchant running listings are the same row, exactly as one Google account does both. Created automatically by a trigger on `auth.users`. |
| `accounts` | 13 | The container that owns listings. Personal for a solo owner, organisation for a chain. |
| `account_members` | 6 | Account-level access, cascading to every listing in it. A partial unique index enforces exactly one primary owner. |
| `location_groups` | 6 | Optional folders for chains ("West Coast stores"). |
| `locations` | 42 | **The listing.** Everything public hangs off this row. Carries denormalised rollups (rating average, count, histogram, photo count, followers) kept exact by triggers, plus a `tsvector` for search. |
| `location_members` | 6 | Per-listing access, for someone who should see one store rather than all of them. |
| `invitations` | 13 | Pending invitations, with a token and an expiry. |
| `verifications` | 15 | One row per verification attempt: method, status, where the code went, evidence. |
| `location_labels` | 4 | Internal labels merchants filter their own list by. Never public. |

The effective role on a listing is the stronger of any account-level grant and
any listing-level grant. That resolution lives in `location_role()`, which every
policy calls.

## What the listing says — migration 003

| Table | Cols | What it is |
|---|---|---|
| `categories` | 15 | The taxonomy, self-referencing so "Restaurant → Pizza restaurant" works. Flags on the category decide which optional sections unlock: a menu editor, bookings, services. |
| `location_categories` | 6 | One primary plus additional categories. A partial unique index enforces one primary. |
| `attributes` | 13 | The global catalogue: accessibility, offerings, service options, amenities, parking, payments, atmosphere, and the "from the business" identity attributes. |
| `location_attributes` | 8 | Which ones a listing has turned on. |
| `business_hours` | 10 | One row per open period, so a lunch break is two rows and a closed day is none. `kind` carries the "more hours" feature — kitchen, delivery, happy hour. |
| `special_hours` | 12 | Date overrides. A row wins outright over the weekly schedule for that date. |
| `service_areas` | 9 | Where a service-area business travels, as named places or a radius. |
| `location_links` | 8 | Website, booking, menu, ordering, and every social profile. |
| `location_notices` | 9 | Time-boxed notes shown under the hours. |

## Media — migration 004

| Table | Cols | What it is |
|---|---|---|
| `media` | 27 | Photos and videos, owner-uploaded and customer-uploaded in one table, separated by `source`. Partial unique indexes allow exactly one cover and one logo per listing. Soft-deleted. |
| `media_reports` | 9 | The public "report this photo" queue. |

## Reviews and Q&A — migration 005

| Table | Cols | What it is |
|---|---|---|
| `reviews` | 19 | Rating, body, optional per-aspect ratings, and a link back to the booking that earned it. A unique index enforces one review per person per listing. |
| `review_replies` | 8 | The owner's reply. One per review, enforced by a **total** unique constraint — which is what lets it be upserted, and what makes PostgREST return it as an object rather than an array. |
| `review_media` | 4 | Photos a customer attached to their review. |
| `review_votes` | 4 | "Helpful?" from other customers. |
| `review_reports` | 10 | Owner and public reports share one queue. |
| `questions` | 11 | Public questions, with an upvote count and a maintained answer count. |
| `answers` | 11 | Anyone may answer; `is_owner_answer` is what earns the badge. |
| `question_votes`, `answer_votes` | 3 | Upvotes. |

## Posts — migration 006

| Table | Cols | What it is |
|---|---|---|
| `posts` | 26 | Updates, offers, events, product spotlights, alerts. Check constraints enforce the rules the composer follows: an event needs both dates, a call-to-action needs a link. |
| `post_media` | 3 | Extra images for carousel posts. |
| `post_metrics` | 5 | Daily views and clicks behind each post's stats line. |

## What you sell — migration 007

| Table | Cols | What it is |
|---|---|---|
| `product_collections` | 8 | Groups on the Products tab. |
| `products` | 20 | Name, description, image, and a price that can be exact, "from", a range, or absent. Constraints keep the price shape honest. |
| `service_categories` | 5 | Groups on the Services tab. |
| `services` | 17 | What you do, how long, what it costs, and whether it can be booked. |
| `menus`, `menu_sections`, `menu_items` | 8 / 6 / 13 | The menu editor, unlocked for food categories. Items carry dietary tags. |

## Bookings — migration 008

| Table | Cols | What it is |
|---|---|---|
| `booking_resources` | 10 | Staff or resources a booking can be assigned to. |
| `resource_services` | 2 | Which staff deliver which services. |
| `availability_rules` | 9 | Weekly windows, per resource or listing-wide, with a slot size and capacity. |
| `availability_exceptions` | 9 | One-off closures and extra windows. |
| `bookings` | 22 | The appointment, with a confirmation code and a customer who may not have an account. |
| `booking_events` | 7 | Status history, written by a trigger so it cannot fall behind. |

## Messaging — migration 009

| Table | Cols | What it is |
|---|---|---|
| `conversations` | 18 | One thread per customer. Carries the last-message preview and both unread counters, so the inbox list is a single select with no join. |
| `messages` | 10 | The messages. A trigger updates the conversation's preview and counters, and reopens a closed thread. |
| `message_settings` | 10 | Welcome message, away message, notification emails, rolling response time. |
| `quick_replies` | 7 | Saved replies with a shortcut. |

## Performance — migration 010

| Table | Cols | What it is |
|---|---|---|
| `interactions` | 15 | The raw event stream from the public site and the app. Kept about 90 days. |
| `metrics_daily` | 5 | The rollup the Performance screen reads. Written in the same transaction as the interaction. |
| `search_terms` | 6 | "How people found you", aggregated monthly, with a threshold flag for low-volume terms. |
| `direction_requests` | 8 | Where direction requests start, by place and day. |
| `call_metrics` | 5 | Calls bucketed by hour, for the "when people call" chart. |
| `category_benchmarks` | 7 | Median and 75th percentile per category, for "vs businesses like yours". |

## The public side and the platform — migration 011

| Table | Cols | What it is |
|---|---|---|
| `saved_lists`, `saved_places` | 9 / 5 | A customer's saved places, optionally public. |
| `follows` | 3 | Following a business. A trigger maintains the follower count. |
| `suggested_edits` | 11 | "Suggest an edit" from the public profile, holding both the current and proposed value so the merchant can compare. |
| `location_reports` | 9 | The public "report this business" queue. |
| `notifications` | 11 | The bell menu and the push payloads. |
| `notification_preferences` | 6 | Per kind, per channel, optionally per listing. |
| `devices` | 8 | Push tokens registered by the mobile app. |
| `audit_log` | 13 | Who changed what. Written by every server action in the same request as the change. |

---

## Functions worth knowing

| Function | What it does |
|---|---|
| `location_role(location, user)` | The effective role: the stronger of account and listing grants. |
| `has_location_access(location, min_role)` | The gate every policy calls. |
| `is_open_at(location, at, kind)` | Opening hours, honouring split shifts, overnight periods and holiday overrides. |
| `search_locations(...)` | Text + geo + rating + open-now, ranked. |
| `location_metrics(location, from, to)` | The whole Performance screen in one call, gap-filled. |
| `track_interaction(...)` | Records a public interaction and increments the daily rollup together. |

## Triggers

Rating average, count and histogram; photo count; follower count; question
answer count; conversation preview and unread counters; booking status history;
the search vector; slugs; and `updated_at` everywhere. Rollups are triggers
rather than application code so they cannot drift when a write happens through
a different path.
