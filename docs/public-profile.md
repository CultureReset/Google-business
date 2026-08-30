# The public front end — what everybody sees

The side with no sign-in. Everything here is readable by anyone, because the
RLS policies allow anonymous reads of a *published* listing and everything
attached to it. Drafts, the inbox, bookings and performance data are invisible.

## Discovery — `/`

A search field, a category grid, and two shelves ("Highly rated", "On the
platform"). Every category tile links to a filtered search, so browsing and
searching are the same page.

## Search — `/search`

Results with a filter rail: rating, open now, and category. Every filter is a
link that changes the URL, so a result set is shareable and the back button
works.

Search itself is one function, `search_locations()`, which combines:

- **text** — a weighted `tsvector` over name, categories, place and description,
  plus trigram similarity so near-misses still match;
- **geography** — a great-circle distance filter with a GiST index;
- **rating** and **open now** — the latter evaluated per row by the same
  opening-hours function the profile page uses;

and ranks by text relevance, then distance, then rating.

## The business profile — `/place/:slug`

The page everyone means when they say "our listing".

**The header** carries the cover photo, logo, name, rating with review count,
primary category, a verified badge, and the highlight attributes ("Identifies
as women-owned", "Free Wi-Fi") as pills. Under it sits the action row.

**The action row** — Directions, Book, Call, Website, Message, Share. Each one
records an interaction through `track_interaction()` before it navigates, which
is what fills the Actions chart on the merchant's Performance screen. The
visitor's click and the merchant's number are the same event.

**Tabs** appear only when there is something behind them:

| Tab | What it shows |
|---|---|
| Overview | Description, a photo strip, latest updates, recent reviews, Q&A preview, and a sidebar with address, hours, phone, website and links |
| Reviews | The rating breakdown, and every review with the owner's reply beneath it |
| Photos | Grouped by category, customer photos included |
| Menu | Sections, dishes, prices, dietary pills |
| Products | Cards with price and a call to action |
| Services | Grouped, with duration and price |
| Updates | Posts, offers with their code and terms, events with their dates |
| Q&A | Questions with answers, the owner's badged and pinned first |
| About | The full attribute list, grouped as the merchant sees it |

**The hours block** is rendered in the browser, not on the server, so "Open" and
"Closes 7 PM" reflect the visitor's actual clock rather than build time. It
handles split shifts, periods running past midnight, holiday overrides, and
"more hours" such as kitchen or delivery times. The logic is a mirror of the
`is_open_at()` SQL function, and both are covered by the same set of test cases.

**Suggest an edit** lets any signed-in visitor propose a correction. It lands in
`suggested_edits` and surfaces on the merchant's Business information screen
with the current value beside the proposed one.

## What a visitor can do

Signed out: search, browse, read everything, get directions, call, share.

Signed in as a customer: leave a review (one per business, enforced by a unique
index), vote a review helpful, add photos, ask and answer questions, message the
business, book an appointment, save places into lists, and follow a business.

## Images

The demo data points at `/api/img/:seed`, a route that returns a deterministic
SVG. That keeps the whole product renderable with no external network access and
no binary assets in the repository. Real uploads go to Supabase Storage through
`uploadMedia()`.
