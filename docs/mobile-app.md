# The Android app — flow, screens and UI/UX

The same product as the web dashboard, shaped for a phone. It runs from one
codebase (Expo / React Native) on Android and iOS, and calls the same
`@gbp/core` functions the web app calls — only the session storage differs.

This document is the map: what each screen is, how you get to it, and why the
phone version differs from the web where it does.

---

## The shape of it

```
                        ┌──────────────┐
   not signed in ──────▶│   Sign in    │
                        └──────┬───────┘
                               │
                    ┌──────────▼───────────┐
                    │   Bottom tab bar     │   always visible
                    └──┬───┬───┬───┬───┬───┘
                       │   │   │   │   │
        ┌──────────────┘   │   │   │   └──────────────┐
        ▼                  ▼   ▼   ▼                  ▼
     ⌂ Home         ★ Reviews │ ✉ Messages      ☰ More
                              │  ◉ Posts             │
                              │                      │
                              │        ┌─────────────┴──────────────┐
                              │        ▼                            ▼
                              │   Performance · Q&A · Bookings · Photos
                              │   Business information · Products · Services
                              │   Menu · Locations · Users · Verification
                              │   Notifications · Activity · Settings
                              │
                              └── each opens as a full screen with its own
                                  app bar and a back arrow
```

**Four tabs plus More.** Android's tab bar tops out at five before it stops
being navigation and starts being a menu. The four that earn a permanent place
are the things a merchant does daily — check the day, answer reviews, answer
messages, post something. Everything else lives one tap away behind **More**,
grouped exactly as the web sidebar groups it, because both read the same
section registry in `packages/core/src/sections.ts`.

**Roles are respected everywhere.** More only lists sections the signed-in
person's role permits, so a site manager simply has no Business information
row — the same rule the web sidebar follows, from the same capability map.

---

## Material patterns

React Native gives you primitives, not a design language. The Android
behaviours a user expects are built once in `components/material.tsx` and used
everywhere:

| Pattern | Where it is used | Why |
|---|---|---|
| **Touch ripple** | Every tappable thing | Android's press feedback. iOS gets an opacity fade instead, which is that platform's convention. |
| **Top app bar** | Every screen behind More | Title, subtitle (which business), back arrow, optional action. |
| **Bottom tab bar** | Always | Four sections plus More, with unread badges. |
| **FAB** | Photos | One primary action per screen, bottom right, thumb-reachable. |
| **Snackbar** | After every mutation | Confirms what happened without stealing focus; auto-dismisses. |
| **Bottom sheet** | Switching business, photo options, confirmations, quick edits | Asks a question without leaving the screen. |
| **List rows** | More, settings, catalogues | 56dp minimum height, so they are comfortable to hit. |
| **Segmented control** | Reviews, Q&A, Bookings | The phone equivalent of the web's filter tabs. |
| **Pull to refresh** | Every list | The gesture people already try. |

Colours, spacing and the chart series palette match the web token-for-token,
including dark mode, which follows the system setting.

---

## The tabs

### ⌂ Home

**What it is.** The same "what needs you today" screen as the web, cut down to
what fits a phone.

**How it looks.** The business name with whether it is open right now and a row
of chips to switch between locations. Then **Needs you today**: one tappable row
per outstanding thing — reviews to reply to, unread messages, booking requests,
unanswered questions — each going straight to it. Then two stat tiles (views,
actions) with their change against the previous 28 days, and a sparkline.

**How it works.** Pull down to refresh. Tapping a task navigates to the tab or
screen that resolves it. When nothing is outstanding the card says so rather
than showing an empty list.

### ★ Reviews

Segmented control for *Needs a reply / All / Replied*, defaulting to what is
waiting. Each review shows the author, stars, age and body; unanswered ones
carry a warning chip and an inline reply box. Posting a reply is one field and
one button — no navigation — because replying is the single most common thing a
merchant does on a phone.

### ✉ Messages

A list of conversations with unread dots, and a thread view with the composer
pinned above the keyboard. Business messages are filled and right-aligned,
customer messages outlined and left-aligned, automatic replies labelled. Opening
a thread clears its unread count.

### ◉ Posts

Live, scheduled and expired posts with their view and click counts. A composer
at the top writes an update in one field — the phone deliberately only offers
plain updates, since offers and events need dates, codes and terms that are
miserable to type on glass. Those stay on the web.

---

## Behind More

| Screen | What you can do | Why it is shaped this way |
|---|---|---|
| **Performance** | Range switch (7/28/90), total views, four stat tiles, sparkline, top search terms | The full multi-series charts need width; the phone shows shape and totals. |
| **Q&A** | Read questions, answer as the owner, filter to unanswered | Answering is typing into one box — perfect for a phone. |
| **Bookings** | Upcoming/past, confirm, decline, mark done, mark no-show | These are decisions, not data entry, and they are time-sensitive. |
| **Photos** | **Take a photo or pick several, set cover, set logo, approve customer photos, delete** | The reason the app exists: the camera is in your hand while you are standing in the business. |
| **Business information** | Edit name, description, phone and website; read hours, status and address | The fields you fix while standing in the shop. The 17 attribute groups and the hours grid stay on the web. |
| **Products / Services / Menu** | Browse what is listed, with prices and dietary tags | Reference lists you check. Adding and pricing is a lot of typing. |
| **Locations** | See every listing, switch to one | |
| **Users** | See who has access and what each role means | Granting access deserves the deliberation of a bigger screen. |
| **Verification** | Status and attempt history | |
| **Notifications** | Everything that happened, mark all read | |
| **Activity** | Who changed what | |
| **Settings** | Business details, open the public profile, sign out | Ownership transfer and removal are web-only on purpose. |

### What the phone deliberately does not do

Not every screen belongs on a phone, and cramming them in makes an app people
abandon. These stay on the web, and the app says so where you would look for
them:

- Restructuring: product collections, service groups, menu sections, booking
  availability, location groups.
- Long forms: the attribute grid, special and "more" hours, service areas.
- Consequential actions: inviting people, changing roles, transferring
  ownership, removing a listing.

That is a judgement, not a limitation — each of those is reachable in two taps
from Settings → *Open the web dashboard*.

---

## Flows worth walking through

**Signing in.** Email and password against the same Supabase Auth the web uses.
The session lives in AsyncStorage and refreshes itself, so the app opens signed
in. No session sends you to the sign-in screen, which is a modal over the tabs
rather than a separate world.

**Switching business.** The chips on Home, or More → the business card →
*Switch*, which opens a bottom sheet listing every location with a tick against
the current one. The choice is held in the session context, so every screen
follows it immediately.

**Replying to a review.** Reviews tab (already filtered to what needs you) →
type in the box under the review → *Post reply*. A snackbar confirms it, the
list refreshes, and the review leaves the queue. The reply is public on the
profile before the snackbar has faded.

**Adding a photo.** Photos → FAB → *Take a photo* or *Choose from your phone*.
Permission is requested at the moment it is needed, not at launch. Multiple
selection is supported. The first photo on a listing becomes its cover
automatically, so a new business is never blank. Uploads go through the web
app's `/api/media/upload`, so they are authorised by the same role check as
every other write.

**Confirming a booking.** Bookings → a requested booking shows *Confirm* and
*Decline* side by side. Declining asks first, in a bottom sheet. Every change
writes to the booking's history through a database trigger, so the audit trail
is complete whether it happened here or on the web.

---

## Running it

```bash
pnpm install
pnpm stack:up          # the backend, no Docker needed
pnpm dev:mobile        # then scan the QR with Expo Go, or press a / i
```

`apps/mobile/.env.local` needs:

```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=<from pnpm stack:up>
EXPO_PUBLIC_WEB_URL=http://127.0.0.1:3000
```

On a physical device, replace `127.0.0.1` with your machine's LAN address —
the phone cannot reach your laptop's loopback.

Building a release:

```bash
pnpm --filter @gbp/mobile exec expo export --platform android
```

That produces a JS bundle, which is what CI checks. A *store* build is a
different thing — see below.

---

## Speaking to it

The device is the interface. `app/voice.tsx` is one loop:

```
listen → work out what was meant → say it back → wait for a yes → do it
```

**Understanding happens on the phone, offline.** `resolve()` in `@gbp/core`
matches against the intent catalogue and pulls the details out of the sentence —
times, days, dates, phone numbers, web addresses. No round trip, no model in the
path of every instruction. The set of things a shop owner asks for is small and
known, because it is our own field map.

It reads English the way a shop means it:

| Said | Understood |
|---|---|
| "we open at seven on weekdays and close at five" | Mon–Fri, 7am–5pm |
| "we shut at three on Christmas Eve" | special hours, 2026-12-24, close 3pm |
| "half seven" / "quarter past eight" / "19:30" | 7:30am / 8:15am / 7:30pm |
| "we are closed Mondays" | Monday closed, no times needed |
| "five one two five five five oh one four two" | 5125550142 |
| "we do not do delivery any more" | delivery attribute, off |

Two judgements are worth naming because getting them wrong is silently
destructive:

- **A bare hour takes the meaning a shop would give it.** Opening at "seven" is
  the morning; closing at "five" is the evening. Nobody closes at five in the
  morning.
- **A named date beats a permanent change.** "We shut at three on Christmas Eve"
  reads as an hours change *and* as a holiday, and both are true — but a change
  pinned to one day is a special hour. The other reading would rewrite the whole
  week.

### Confirmation is the safety design

The intent catalogue sets the level, and the screen obeys it:

| Level | Behaviour | Examples |
|---|---|---|
| `none` | just does it | attributes, photos |
| `read-back` | reads the change and waits for a yes | hours, phone, review replies |
| `explain-cost` | says what it will cost, then waits | name, address, closing down |

"We have closed down" reads back: *takes it off the map, very hard to undo on
Google*, and requires the exact phrase "yes, permanently closed".

**Everything spoken is also on screen**, always — the words heard verbatim, what
they were understood as, and whether the change reaches Google or stops here.
A misheard sentence is only correctable if you can see the mis-hearing.

### Typing is a first-class way in

Recognition sits behind `lib/speech-io.ts`. When the native recogniser is
present it is used; when it is not, the same screen takes typed input and
everything downstream is identical. That is not a placeholder — somebody in a
loud kitchen will type, and the flow has to work for them.

**`@react-native-voice/voice` needs a development build.** It cannot run in Expo
Go, which is why it is loaded at runtime rather than imported statically: a
static import would break the Expo Go bundle for everyone. Add it with
`npx expo install @react-native-voice/voice` and build with the `development`
EAS profile.

Speaking back uses `expo-speech`, which is a normal dependency and works
everywhere.

### Where a spoken change goes

Nowhere special. `apply()` calls the same `@gbp/core` functions the screens do,
so a spoken change is the same write as a typed one and RLS judges it the same
way. Anything the resolver cannot complete alone throws rather than half-doing
it, and the screen hands over.

---

## Shipping to Google Play

### The artwork

Every icon, the adaptive foreground, the splash mark, the notification icon
and the web favicon are generated from a single vector description in
`apps/mobile/scripts/make-icons.mjs`, so they cannot drift apart:

```bash
pnpm --filter @gbp/mobile icons
```

| File | Used by | Notes |
|---|---|---|
| `assets/icon.png` (1024²) | Play listing, iOS app icon | opaque; the store and iOS apply their own mask |
| `assets/adaptive-icon.png` (1024²) | Android launcher foreground | transparent, mark inside the 66% safe zone, composited over `#1b5e8c` |
| `assets/splash-icon.png` (1024²) | launch screen | transparent; the ground comes from `splash.backgroundColor` |
| `assets/notification-icon.png` (192²) | Android status bar | white-on-transparent, as Android requires |
| `assets/favicon.png` (96²) | `expo start --web` | |

To rebrand, change `INK`/`PAPER` or the shape in `markAt()` and re-run — every
density Android and iOS ask for is derived from that one description.

### Identity and versions

Set in `app.json`:

- **Package name** `app.businessprofile.mobile` — this is permanent once the
  first build is uploaded to Play. Change it *before* the first upload if you
  want your own domain.
- **`version`** `1.0.0` is the user-visible name.
  **`android.versionCode`** `1` is the integer Play sorts on; it must increase
  on every upload. The `production` EAS profile has `autoIncrement: true`, so
  EAS manages it for you.
- **Permissions** are declared explicitly: `CAMERA`, `READ_MEDIA_IMAGES` and
  `POST_NOTIFICATIONS`. `RECORD_AUDIO` is in `blockedPermissions` because
  `expo-image-picker` pulls it in by default and the app never records audio —
  Play asks you to justify every permission you request.

### Build profiles

`apps/mobile/eas.json` defines three:

| Profile | Output | For |
|---|---|---|
| `development` | APK + dev client | debugging on a real device |
| `preview` | APK, internal distribution | handing a build to testers directly |
| `production` | AAB (Android App Bundle) | the Play Store — Play only accepts AAB |

```bash
pnpm --filter @gbp/mobile build:android:preview   # APK for testers
pnpm --filter @gbp/mobile build:android           # AAB for Play
pnpm --filter @gbp/mobile submit:android          # upload to the internal track
```

The submit profile targets the **internal** track with `releaseStatus: draft`,
so nothing reaches the public without you promoting it in the Play Console.

### What you still have to do yourself

These need your accounts and cannot be committed to a repo:

1. **A Google Play developer account** (one-time registration fee) and an app
   created in the Play Console under the package name above.
2. **A signing key.** `eas build` generates and stores one for you on first run,
   or you can upload your own keystore. Either way Play App Signing holds the
   final key — losing your upload key is recoverable, so let EAS keep it.
3. **A service-account JSON** from Google Cloud, granted release permissions in
   the Play Console, referenced from `submit.production.android.serviceAccountKeyPath`
   — that is what lets `eas submit` upload without a browser.
4. **Store listing content**: short description (80 chars), full description
   (4000), at least two phone screenshots, a 512×512 icon and a 1024×500 feature
   graphic. The screenshots can come straight from the running app.
5. **A privacy policy URL** and the Data safety form. The app collects an email
   address, business content and photos, and stores them in your Postgres — the
   form asks you to declare exactly that.
6. **Backend environment variables** in the EAS profiles:
   `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` pointing at
   your production project, not the local stack.

Points 1–3 are account setup; 4–6 are content and configuration. Nothing in the
code is blocking.

## Notes on the codebase

- `app/` is the route tree (Expo Router). `(tabs)/` holds the five tabs;
  everything else is a stack screen with its own app bar.
- `components/material.tsx` holds the Android patterns; `components/ui.tsx`
  holds the shared primitives (cards, chips, stars, stat tiles, sparkline).
- `lib/session.tsx` owns the auth session and which business is selected.
- `lib/theme.ts` mirrors the web palette. It is duplicated by hand on purpose:
  React Native has no CSS custom properties, and a build step to share them
  would be more machinery than the colours are worth.
- No screen contains a query. Everything goes through `@gbp/core`, which is what
  keeps the phone and the web from drifting apart.
