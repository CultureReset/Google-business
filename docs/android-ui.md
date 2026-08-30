# The Android app, screen by screen

![Every screen, light](screens/contact-sheet-light.png)

*Every screen at 412 × 915, the size of a Pixel. A dark set sits alongside it in
`docs/screens/`, and `node scripts/screenshot-mobile.mjs` regenerates both from
the same web export the browser suite drives — so what is pictured is what is
tested.*


Every screen, every control, every state, and what happens when you touch it.
24 routes, all of them verified by `scripts/e2e-mobile.mjs` — 55 checks against a
real browser at Pixel size, driving the real component tree against the real
backend.

The rule the whole app follows: **the phone is where you answer things and change
one fact. The web is where you restructure.** Where a screen deliberately stops
short, it says so on the screen rather than shipping a cramped editor nobody uses.

---

## The navigation graph

```
  signin ──▶ (tabs)
              ├─ ⌂ Home ────────┐
              ├─ ★ Reviews      │  four primary tabs
              ├─ ✉ Messages     │
              ├─ ◉ Posts ───────┘
              └─ ☰ More ──▶ every other screen as a stack push

  Home ──▶ voice  (the mic card, top of screen)
  More ──▶ voice  ("Hands free")
  More ──▶ performance · photos · questions · bookings · info
        ──▶ catalogue (products · services · menu)
        ──▶ locations · users · verification
        ──▶ notifications · activity · settings
```

Four tabs plus More, not eighteen tabs. Past four or five, a tab bar stops being
navigation and becomes a menu wearing a tab bar's clothes.

**The tab bar is generated from the shared section registry** (`MOBILE_TABS` in
`packages/core/src/sections.ts`), the same array that draws the web sidebar. Add
a section once and it appears in both. There is no second list to keep in step.

Every screen behind More draws its **own** app bar with its own back arrow, so
the navigator is told `headerShown: false` — otherwise you get two headers
stacked.

---

## The Material vocabulary

Six behaviours, built once in `components/material.tsx`, used everywhere. React
Native gives you primitives, not a design language.

| Component | Behaviour | Where it is right |
|---|---|---|
| `Touchable` | ripple on Android, press-fade on iOS | every tappable thing |
| `AppBar` | title, optional subtitle, back arrow, actions | top of every stack screen |
| `Fab` | floating action button, bottom right | the one primary create action on a screen |
| `Snackbar` | brief message at the bottom, optional action | after a write lands, or when one fails |
| `BottomSheet` | modal sheet from the bottom | picking from a list, confirming something destructive |
| `ListRow` | 48dp target, title, subtitle, badge, trailing | every list of things to open |
| `Segmented` | inline filter switch | "all / needs a reply" style filters |
| `useConfirm` | promise-returning confirm, in a sheet | before anything destructive |

**48dp minimum touch target** on every row and button. **Pull to refresh**
(`RefreshControl`) on every screen that lists live data. Loading is a spinner in
place, never a blank screen; empty is an `EmptyState` that says what would appear
here and how to make it happen.

### Colour and theme

`lib/theme.ts` mirrors the web palette and follows the system light/dark setting.
It is duplicated by hand on purpose: React Native has no CSS custom properties,
and a build step to share them would be more machinery than the colours are
worth.

Semantic tones are separate from the accent: `success`, `warning`, `danger`, each
with a soft background for chips. Status is never carried by colour alone — every
chip has a word in it.

---

## Sign in

**`/signin`** — modal presentation, so it never sits in the back stack.

- Email field, password field, one **Sign in** button.
- The button is disabled until both are filled — no submitting an empty form to
  discover you needed both.
- A wrong password shows one line in the danger colour, in place. No dialog.
- On success: redirect to the tabs. `(tabs)/_layout.tsx` redirects back here
  whenever there is no session, so there is no way to be inside the app signed
  out.

---

## The four tabs

### ⌂ Home — `/(tabs)/index`

The screen a person opens twenty times a day. Top to bottom:

1. **Business header** — name, and an open/closed chip computed by
   `getOpenState()` against the location's own timezone, not the phone's.
2. **Business switcher** — a row of pills when the account has more than one
   location. Tapping one switches everything in the app.
3. **"Just say it"** — a full-width accent card with a mic, and a real example
   underneath (*"We shut at three on Christmas Eve"*). It sits above everything
   that needs reading because somebody behind a counter has one hand free.
4. **Needs you today** — unreplied reviews, unread messages, unanswered
   questions, pending bookings. Each row taps straight through to the thing.
   When there is nothing: *"Nothing waiting — every review is answered and the
   inbox is clear."*
5. **Two stat tiles** — Views and Actions over 28 days, each with a delta against
   the previous 28.
6. **Sparkline** — daily views. One series, no axis furniture. A phone-sized
   chart that tries to be a dashboard is unreadable.

Pull to refresh reloads all of it.

### ★ Reviews — `/(tabs)/reviews`

- A filter chip row: **all** / **needs a reply**.
- Each review: stars, author, when, body. An existing reply shows underneath,
  labelled as from the owner.
- Unreplied reviews carry an inline text box — *"Reply publicly as the
  business"* — and a **Post reply** button.
- One reply per review, enforced in the database. After posting, the box is
  replaced by the reply.
- Posting shows a snackbar and the rating rollup updates on Home.

### ✉ Messages — `/(tabs)/messages`

Two levels in one screen, which is right on a phone:

- **List** — every conversation, most recent first, unread ones marked.
- **Thread** — tap through; the app bar becomes **‹ All conversations**. Bubbles
  are the business on one side, the customer on the other. Write a reply, tap
  **Send**.
- Quick replies and the away message are configured in Settings, not here.

### ◉ Posts — `/(tabs)/posts`

- Existing posts as cards, each chipped by kind (update / offer / event) and
  state (live / expired).
- **Write an update** opens the composer inline: a text box (*"What is happening
  at the business?"*), **Publish** and **Cancel**.
- Offers need dates and events need a title, so the composer asks for what is
  missing rather than failing on save.

### ☰ More — `/(tabs)/more`

- **Business card** at the top — avatar, name, your role as a chip.
- **Switch business** opens a bottom sheet with a tick against the current one.
- **Hands free** — one row through to the voice screen.
- Every other section, **grouped exactly as the web sidebar groups them**, because
  both read `SECTION_GROUPS` from the registry. Rows carry live badges: unreplied
  reviews, unread messages, unanswered questions, pending bookings, suggested
  edits.
- Sections you do not have the role for are not rendered — `can()` filters the
  list, and RLS refuses anyway if you get there another way.
- **Account** — the email you are signed in as, and **Sign out** in the danger
  colour.

---

## Say what you need — `/voice`

The reason the app exists. One loop:

```
listen → work out what was meant → say it back → wait for a yes → do it
```

**Layout**, top to bottom:

- App bar: *Say what you need*, subtitled with the business name.
- **You said** — the words heard, verbatim, in quotes. Never paraphrased: a
  mis-hearing is only correctable if you can see it.
- **Understood as** — the intent, plus a chip that says **goes to Google** or
  **stays here**. Any caution from the intent catalogue prints underneath. If
  something is missing it says so in the warning colour: *"Still need: which
  days."*
- **The read-back card**, outlined in the accent colour, with the exact sentence
  and two buttons: **Yes, do it** / **No**.
- **Reply** — what the app said back, in text, always.
- **Try saying** — five real examples, tappable, when the screen is fresh.

**Fixed at the bottom**: a text field (*"or type it"*) with a **Send** button, and
a 68dp mic button with a pulsing halo while listening. The mic turns red with a
stop glyph while it is running. A caption under it tracks the phase: *Tap to
speak · Listening… · Working out what you meant… · Say yes, or tap · Doing it… ·
Done.*

**Answering by voice**: "yes / yeah / go ahead / do it" carries on; "no / cancel /
wait / never mind" stops and says *"Cancelled. Nothing was changed."*

**Typing is a first-class way in**, not an untested fallback. Somebody in a loud
kitchen will type, and every check in the browser suite goes through the text
field.

### The three confirmation levels

| Level | Behaviour | Applies to |
|---|---|---|
| `none` | happens, then says so | attributes, photos |
| `read-back` | reads the change, waits for yes | hours, phone, replies, posts |
| `explain-cost` | says what it costs, then waits | name, address, closing |

"We have closed down" reads back that it takes the listing off the map and is
very hard to undo on Google, and asks for the exact phrase **"yes, permanently
closed"**. The browser suite asserts both sentences are on screen.

---

## Every screen behind More

### Performance — `/performance`

Four stat tiles (views, actions, calls, direction requests), each with a delta,
and one sparkline. A range switch across 7 / 28 / 90 days. Deliberately one
series per chart; the full breakdown is web work.

### Photos — `/photos`

- A grid of photos, chipped by category (cover, logo, interior, food, team).
- **Fab** → a bottom sheet: **Take a photo** / **Choose from library**, both
  through `expo-image-picker`, then a category picker.
- Long-press a photo → sheet with **Set as cover** / **Delete**, delete behind
  `useConfirm`.
- Empty: *"No photos yet."* Photo counts update on Home through a database
  trigger.

### Questions & answers — `/questions`

- Filter: **all** / **unanswered**.
- Each question with its answers underneath, the business's own answer marked as
  from the owner.
- A box — *"Answer as the business"* — on anything unanswered.
- Anyone can answer publicly, as on the real thing, so other people's answers
  appear here too.

### Bookings — `/bookings`

- Filter: **pending** / **upcoming** / **past**.
- Each booking: service, customer, time, state chip.
- Pending ones carry **Confirm** and **Decline** side by side. Declining asks
  first, in a bottom sheet — confirming does not, because it is the expected
  answer and easy to reverse.
- Every change writes to the booking's history through a trigger, so the audit
  trail is the same as the web's.

### Business information — `/info`

The read-and-fix screen, not the full editor.

- Status chips at the top: draft / published, verified / not verified, and any
  closure state.
- Rows for name, description, phone, website, address, hours.
- Tapping a row opens a **bottom sheet** with one field and **Save** — one fact
  at a time, which is what a phone is good at.
- The full 121-attribute matrix and the category picker are web work, and the
  screen says so rather than pretending.

### Catalogue — `/catalogue`, with `/products`, `/services`, `/menu` redirecting in

One screen, three modes, chosen by a `kind` param. Reference lists you check —
prices, what is on the menu — not things you restructure. Restructuring is web
work, and the screen says so.

### Locations — `/locations`

Every listing on the account with its status and verification chips. Tap to
switch the whole app to it.

### Users & permissions — `/users`

Everyone with access, their role as a chip, and pending invitations. Read-only on
the phone: granting access is a decision to make sitting down.

### Verification — `/verification`

Current state as a chip, the history of attempts, and the methods available.
Starting one writes to the activity log.

### Notifications — `/notifications`

Everything that happened, newest first, unread marked, with a **mark all read**
action. Tapping one goes to the thing it is about.

### Activity — `/activity`

The audit log: who changed what, when. Read-only by definition.

### Settings — `/settings`

Messaging settings (whether messages are on, the away message, quick replies),
notification preferences, and the account rows.

---

## States, on every screen

| State | What is shown |
|---|---|
| Loading | a spinner in place — never a blank screen, never a full-screen block |
| Empty | what would appear here, and how to make it happen |
| Error | a snackbar in the danger tone with the actual message, not "something went wrong" |
| Offline | the last loaded data stays on screen; the write fails with a snackbar |
| No permission | the section is not listed at all; reaching it directly is refused politely |
| No business | *"No business selected"* with a way back to the switcher |

---

## What the phone deliberately does not do

Saying this plainly is part of the design:

- **Bulk editing across locations.** Desk work.
- **The full attribute matrix.** 121 switches on a phone is a worse experience
  than not offering it.
- **Restructuring the catalogue** — reordering collections, rewriting menus.
- **Granting access.** Read-only on the phone by choice.

---

## How this is verified

`scripts/e2e-mobile.mjs` — 55 checks, run by `pnpm test:mobile`.

React Native Web renders the same component tree the phone does, from the same
source, through the same `@gbp/core` queries, against the same local backend. The
browser is driven at **412 × 915, `isMobile`, `hasTouch`** — a Pixel-sized window,
so anything that only fits on a tablet fails.

What it proves:

- Sign-in works and lands on the business.
- All 21 routes render, with the right content on each.
- **No screen throws** — `pageerror` is asserted empty after every navigation.
- The voice loop end to end: a question answered without confirmation; an hours
  change read back before it is done; the Google/local chip present; yes and no
  both offered; declining changes nothing.
- Closing down explains the cost and demands the exact phrase.
- **Nothing scrolls sideways** on a phone-width screen.

What it cannot prove, and what still needs a device: native gestures, the camera,
the microphone, and how it feels. Those are the reasons to run the
`development` EAS profile on a real handset before shipping.

Looking at the pictures found four more that no render check could:

- **More could not be scrolled to its last row** — the tab bar floats over the
  content, and 32px of bottom padding was not enough to clear it, so Sign out was
  unreachable. Every tab screen now clears it, and the suite scrolls to the
  bottom and asserts the last row is there.
- **Q&A opened on "Needs you (0)"** and said *"Nothing waiting"* while two
  questions sat one tap away. Both it and Bookings now land on a filter that has
  something in it.
- **Home carried a third Sign out button**, below the sparkline — on the screen a
  person opens twenty times a day, and the one button there you never want to hit
  by accident. It lives in More and in Settings, which is enough.

This suite found a real bug on its first run: the local gateway's CORS
allow-list did not include `x-supabase-api-version`, which newer `supabase-js`
sends — so **every browser-side call failed preflight while server-side calls
carried on working**. It now echoes whatever headers the browser asks for, which
cannot fall behind.
