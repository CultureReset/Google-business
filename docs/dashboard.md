# The dashboard, section by section

The private side: what a merchant sees after signing in, what each screen is
for, how it behaves, and which tables it reads and writes.

Sections are defined once, in `packages/core/src/sections.ts`. The web sidebar,
the mobile tab bar and this document all describe the same array.

**Layout.** A top bar carries the business switcher, the viewer's role, a link
to the public profile and the notification bell. A left sidebar groups the
sections under Overview / Customers / Your profile / What you sell / Account.
Sections the viewer's role does not permit are not rendered at all — a site
manager simply has no "Business information" link.

**Roles.** Four, matching Google's: primary owner, owner, manager, site
manager. The full grid is rendered live on the Users & permissions screen.

---

## Overview

### Home — `/dashboard/:id`

The screen exists to be acted on, so it leads with work rather than numbers.

*How it looks.* A greeting with the business name and whether it is open right
now. Then **Needs you today**: one row per outstanding thing, each with a
button that goes straight to it. Then four stat tiles for the last 28 days,
each with a change against the previous 28. Then a views chart, recent reviews,
and a sidebar with profile strength and the rating breakdown.

*How it works.* Tasks are only listed when they exist — unreplied reviews,
unread messages, booking requests, unanswered questions, suggested edits, an
unverified listing, no live posts. When there is nothing, the card says so
rather than showing an empty list. Profile strength is a checklist of eight
things (description, phone, website, address, hours, three photos, a category,
an opening date); each missing item links to where it is fixed.

*Reads.* `locations`, `metrics_daily`, `reviews`, `conversations`,
`questions`, `bookings`, `suggested_edits`, `posts`, `media`.

### Performance — `/dashboard/:id/performance`

*How it looks.* A range switch (7 / 28 / 90 days), then total views as a hero
number with its change. Five stat tiles for the actions that matter. Then
charts: Views split by search and maps; Actions as five series; how people
searched, split into direct, discovery and branded. Below that, top search
terms and where directions start as ranked bars, and calls by hour of day.

*How it works.* One call to `location_metrics()` returns the whole range, and
the page derives every series from it. Charts follow the project's data-viz
rules: one y-axis each (never two scales on one chart), a validated categorical
palette, a recessive grid, a crosshair tooltip, and markers only under the
cursor. Each chart's legend carries the series totals, and the Actions chart
has a "show the numbers" table — the accessible relief the palette's
light-mode contrast requires.

*Reads.* `metrics_daily` (through `location_metrics`), `search_terms`,
`direction_requests`, `call_metrics`.

*Where the data comes from.* The public site calls `track_interaction()` on
every meaningful click. That writes a row to `interactions` and increments the
daily rollup in one step, so the merchant's chart and the visitor's click are
the same event.

---

## Customers

### Reviews — `/dashboard/:id/reviews`

The busiest screen, so it opens on **Needs a reply** rather than on everything.

*How it looks.* The rating average with its five-bar breakdown, and a count of
what is waiting. Then filter tabs (needs a reply / all / replied / 3 stars and
below / 4 and up) and a sort row (newest, lowest first, highest first, most
helpful). Each review shows the author, stars, age, body, any photos they
attached, and either the owner's reply or a reply box.

*How it works.* Replying is an upsert, so editing a reply is the same
operation as writing one. Deleting a reply returns the review to the unreplied
queue. Reviews with no reply carry a "Needs a reply" chip. The replied and
unreplied split happens in the app rather than in the query, because PostgREST
cannot filter on a to-one embed.

*Reads.* `reviews`, `review_replies`, `review_media`, `media`, `locations`.
*Writes.* `review_replies`, `review_reports`, `audit_log`.

### Messages — `/dashboard/:id/messages`

*How it looks.* A two-pane inbox: threads on the left with an unread dot,
the conversation on the right. Business messages are right-aligned and filled;
customer messages are left-aligned and outlined. Automatic replies are labelled
as such. Saved replies appear as chips above the composer.

*How it works.* Opening a thread clears its unread count. Sending a message
updates the conversation's preview, timestamp and unread counters through a
trigger, so the inbox list needs no join. A closed conversation reopens
automatically when the customer writes again.

*Reads.* `conversations`, `messages`, `message_settings`, `quick_replies`.
*Writes.* `messages`, `conversations`.

### Q&A — `/dashboard/:id/questions`

*How it looks.* Unanswered questions first, with a count, then answered ones.
Each question shows who asked, when, and how many people upvoted it. Answers
are indented beneath, with the owner's answer pinned first and badged.

*How it works.* An answer written here is flagged `is_owner_answer`, which is
what renders the badge on the public profile. A trigger keeps
`questions.answer_count` accurate, which is what drives the sidebar badge.

*Reads.* `questions`, `answers`. *Writes.* `answers`, `audit_log`.

### Bookings — `/dashboard/:id/bookings`

*How it looks.* Four tiles (upcoming, to confirm, staff, no-shows), then
Upcoming and Past lists. Each row shows the time, customer, service, staff
member, contact details, any note, the price, and a status chip.

*How it works.* Requested bookings get Confirm and Decline; confirmed ones get
Mark done and No-show. Every status change writes a row to `booking_events`
through a trigger, so the history is complete without the app remembering to
log it.

*Reads.* `bookings`, `services`, `booking_resources`.
*Writes.* `bookings` (and `booking_events` via trigger), `audit_log`.

---

## Your profile

### Posts — `/dashboard/:id/posts`

*How it looks.* Live posts first, then drafts, scheduled and expired. A
composer sits alongside. Each live post shows its views, clicks and when it
stops showing.

*How it works.* The composer changes shape by type: an update is just text; an
offer adds a code and terms; an event requires a start and an end. Those are
the same rules the database enforces, so an invalid post cannot be submitted.
Updates expire after seven days; offers and events run to their own dates.

*Reads.* `posts`, `media`. *Writes.* `posts`, `audit_log`.

### Photos — `/dashboard/:id/photos`

*How it looks.* Counts across the top, then one grid per category — cover,
logo, exterior, interior, product, food and drink, menu, team, at work.
Customer-uploaded photos are chipped as such.

*How it works.* Exactly one cover and one logo per listing, enforced by partial
unique indexes rather than by the app. Deleting is a soft delete, so a photo can
be recovered. A trigger keeps `locations.photo_count` accurate.

*Reads.* `media`. *Writes.* `media`, `audit_log`.

### Business information — `/dashboard/:id/info`

The screen that owns everything the public profile says about you.

*How it looks.* If customers have suggested edits, they appear first in a
highlighted card showing the current value beside the proposed one, with Accept
and Reject. Then three cards: the basics (name, category, description, contact,
address, timezone), opening hours, and the attribute grid.

*How it works.* The primary category saves as soon as it changes, because it
decides which other sections unlock — a menu editor only appears for food
categories. The hours editor holds any number of periods per day, which is how
a lunch break is expressed; an end time earlier than the start is stored as
running past midnight. Attributes save on toggle and revert if the write fails.

*Reads.* `locations`, `categories`, `attributes`, `business_hours`,
`location_attributes`, `suggested_edits`.
*Writes.* `locations`, `business_hours`, `location_categories`,
`location_attributes`, `suggested_edits`, `audit_log`.

---

## What you sell

### Products — `/dashboard/:id/products`

A list with a form beside it. Products can sit in collections, and carry a
fixed price, a "from" price, a range, or no price at all. Deleting is soft.
*Tables:* `products`, `product_collections`, `media`.

### Services — `/dashboard/:id/services`

What you do, how long it takes, what it costs, and whether it can be booked
online. Marking a service bookable is what makes it selectable in the booking
flow. *Tables:* `services`, `service_categories`.

### Menu — `/dashboard/:id/menu`

Only appears for categories that support it. Sections hold dishes; dishes carry
a price and dietary tags that render as pills on the public profile.
*Tables:* `menus`, `menu_sections`, `menu_items`.

---

## Account

### Locations — `/dashboard/:id/locations`

Every listing in the account, grouped by location group, each showing its
rating, status and verification state. This list is filtered by membership, not
by RLS alone: the read policy deliberately lets anyone see a *published*
listing, so an unfiltered query would show the whole platform.
*Tables:* `locations`, `location_groups`, `account_members`, `location_members`.

### Users & permissions — `/dashboard/:id/users`

People with access and their roles, pending invitations, and a live grid of
which role can reach which section — generated from the same capability map the
sidebar uses. Nobody can grant a role above their own, and the primary owner's
role cannot be changed here.
*Tables:* `account_members`, `location_members`, `invitations`, `profiles`.

### Verification — `/dashboard/:id/verification`

Current status, the available methods (postcard, phone, text, email, video)
with what each needs, and the history of previous attempts.
*Tables:* `verifications`, `locations`.

### Notifications — `/dashboard/:id/notifications`

Everything that happened, newest first, unread highlighted, each linking to
where it happened. *Tables:* `notifications`, `notification_preferences`,
`devices`.

### Activity log — `/dashboard/:id/activity`

Who changed what, and when. Every server action writes here as part of the same
request that makes the change, so the log cannot fall behind.
*Tables:* `audit_log`.

### Settings — `/dashboard/:id/settings`

Listing and account details, your role, and the destructive operations —
temporary closure, permanent closure, transfer of ownership. Those are
deliberately not one click away.
*Tables:* `locations`, `accounts`.

---

## On mobile

Five of these ship as tabs in the Expo app: Home, Reviews, Messages, Posts and
Performance. They call the same functions in `@gbp/core` as the web app; only
the session storage differs. The tab order comes from the `mobileTab` field in
the section registry.
