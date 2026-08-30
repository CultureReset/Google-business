# What Google Business Profile lets you edit — and where we stand

The reference map for this build. Every editable field and flow in Google
Business Profile, what it does, and whether we have it.

Status keys: **✅ built** · **🔨 gap** (this phase) · **⏭ deliberately out of scope**

> A note on accuracy: Google reshuffles this product constantly. The standalone
> business.google.com dashboard was retired in 2024 and management moved into
> Search and Maps directly, and several features below (Website Builder, Call
> History, custom short names, the Site Manager role) were retired along the
> way. This map describes the **capability surface** — what a merchant can
> control about their listing — not Google's current menu layout. Where a
> feature is retired it is marked as such and we make our own call about
> whether to keep it.

---

## 1. Business information

The single biggest surface, and the one that matters most: it is everything the
public profile says about you.

### 1.1 Name, category, description

| Field | What it does | Status |
|---|---|---|
| Business name | Must match real-world signage. Adding keywords is a suspension risk. | ✅ |
| Primary category | The single most important ranking field. Decides which other sections unlock. | ✅ |
| Additional categories | Up to 9. Broadens what you can rank for. | 🔨 no UI (table exists) |
| Description | 750 characters. Shows as "From the business". | ✅ |
| Opening date | Month and year. Renders as "Opened in 2014". | ✅ |
| Store code | Internal identifier, required for bulk upload. | 🔨 no UI (column exists) |
| Labels | Up to 10, 50 chars each. Internal filtering only, never public. | 🔨 no UI (table exists) |

### 1.2 Contact

| Field | What it does | Status |
|---|---|---|
| Primary phone | The number the Call button dials. | ✅ |
| Additional phones | Up to 2 more. | 🔨 no UI (column exists) |
| Website URL | | ✅ |
| Appointment / booking link | | ✅ |
| Menu link | For food businesses without a structured menu. | ✅ (link kinds) |
| Order-ahead links | Food ordering providers. | ✅ (link kinds) |
| Reservations link | | ✅ (link kinds) |
| Social profiles | Facebook, Instagram, LinkedIn, Pinterest, TikTok, X, YouTube. Added 2024. | 🔨 no UI (table exists) |
| Short name / @handle | **Retired 2024.** | ⏭ |
| Ads location-extension phone | Separate number for Google Ads. | ⏭ |

### 1.3 Location and service area

| Field | What it does | Status |
|---|---|---|
| Street address | | ✅ |
| Map pin position | Drag to correct where the marker sits. | 🔨 no UI (lat/lng exist) |
| Hide address | For service-area businesses with no storefront. | 🔨 no UI (column exists) |
| Service areas | Up to 20 places, or a radius. | 🔨 no UI (table exists) |
| Business model | Storefront / service-area / hybrid. | 🔨 no UI (column exists) |

### 1.4 Hours

| Field | What it does | Status |
|---|---|---|
| Regular hours | Multiple periods per day for split shifts. | ✅ |
| Open 24 hours | | 🔨 no UI (column exists) |
| Special hours | Holiday and one-off overrides. Google prompts before major holidays. | 🔨 no UI (table exists) |
| More hours | Delivery, drive-through, takeout, kitchen, happy hour, senior hours, brunch, pickup, online service. | 🔨 no UI (kind column exists) |
| Temporarily closed | Hides hours, keeps the listing. | 🔨 button disabled |
| Permanently closed | Marks the listing closed for good. | 🔨 button disabled |
| Opening soon | A future opening date, before you trade. | 🔨 not modelled |

### 1.5 Attributes

Google's attribute set is category-driven and large. Groups:

| Group | Examples | Status |
|---|---|---|
| Accessibility | Wheelchair accessible entrance, parking, restroom, seating | ✅ |
| From the business | Women-owned, Black-owned, veteran-owned, LGBTQ+ friendly, Asian-owned, Latino-owned, disabled-owned, transgender safespace | ✅ partly — 5 of 8 |
| Service options | Dine-in, takeout, delivery, curbside, no-contact delivery, onsite services, online appointments | ✅ |
| Offerings | Serves breakfast/lunch/dinner, vegetarian, vegan, alcohol, coffee, halal, kosher, organic, small plates | ✅ partly |
| Amenities | Wi-Fi, restroom, outdoor seating, good for kids, dogs allowed, gender-neutral restroom, high chairs, bar onsite | ✅ partly |
| Parking | Free lot, street, paid lot, valet, garage, parking difficult | ✅ |
| Payments | Credit cards, debit cards, NFC mobile, cash only, cheques | ✅ |
| Planning | Reservations required/accepted, good for groups, appointment required, quick visit | ✅ partly |
| Atmosphere | Casual, cosy, trendy, romantic, upmarket, historic | ✅ partly |
| **Crowd** | Family-friendly, LGBTQ+ friendly, tourists, university students, groups | 🔨 missing |
| **Dining options** | Breakfast, brunch, lunch, dinner, dessert, seating, catering, counter service | 🔨 missing |
| **Health & safety** | Mask required, staff vaccinated, temperature checks, sanitising | 🔨 missing |
| **Highlights** | Fast service, great cocktails, live music, sports, rooftop seating | 🔨 missing |
| **Popular for** | Breakfast, lunch, dinner, solo dining, working alone | 🔨 missing |
| **Children** | Good for kids, kids' menu, high chairs, playground | 🔨 missing |
| **Pets** | Dogs allowed, dogs allowed outside, pet-friendly | 🔨 missing |
| **Recycling** | Batteries, electronics, glass, paper, plastic | 🔨 missing |
| Hotel-specific | Star rating, check-in/out times, room features, pools, pet policy | ⏭ hotels are their own product |

---

## 2. Photos and videos

| Feature | What it does | Status |
|---|---|---|
| Logo | Square, shown next to your name. | ✅ (model) 🔨 no upload UI |
| Cover photo | The banner Google *prefers* but does not guarantee. | ✅ (model) 🔨 no upload UI |
| Categories | Interior, exterior, at work, team, identity, food & drink, menu, rooms, common areas, product | ✅ |
| Customer photos | Visible to owners, reportable, not deletable by the owner. | ✅ |
| Videos | Up to 30s, 75 MB, 720p+. | ✅ (model) 🔨 no upload UI |
| 360° / Street View | Uploaded through Street View, appears on the profile. | ⏭ |
| Reorder / set cover | | 🔨 set-cover built, reorder missing |
| Report a photo | Owner reports a customer photo. | ✅ (model) 🔨 no UI |
| **Upload at all** | | 🔨 **the biggest single gap** |

---

## 3. Posts (Updates)

| Type | Fields | Status |
|---|---|---|
| What's new | Text (1,500), photo/video, button | ✅ |
| Event | Title, start/end date-time, text, photo, button | ✅ |
| Offer | Title, start/end, coupon code, link, terms, photo | ✅ |
| Product | Name, price, description, photo, button | 🔨 type exists, no composer branch |
| COVID-19 update | **Retired.** | ⏭ |
| Buttons | Book, Order online, Buy, Learn more, Sign up, Call now, Get offer | ✅ |
| Scheduling | Publish later. | 🔨 column exists, no UI |
| Editing a live post | | 🔨 missing |
| Per-post stats | Views, clicks. | ✅ |

---

## 4. Products, services, menu

| Feature | Status |
|---|---|
| Product collections (create, rename, order) | 🔨 read-only |
| Products (name, description, price/range, photo, button) | ✅ except photo |
| Service categories | 🔨 read-only |
| Structured services (suggested by category) | 🔨 only custom services |
| Custom services | ✅ |
| Menus, sections, items, dietary tags | ✅ items only — 🔨 no menu/section editor |
| Menu photo per item | 🔨 |

---

## 5. Reviews

| Feature | Status |
|---|---|
| Read, filter, sort | ✅ |
| Reply, edit reply, delete reply | ✅ |
| Report a review | ✅ |
| **"Get more reviews" short link** — the `g.page/r/…` link merchants share | 🔨 missing |
| Review request QR / poster | 🔨 missing |
| Reply from mobile | ✅ |

---

## 6. Messages

| Feature | Status |
|---|---|
| Chat with customers | ✅ |
| Turn messaging on/off | 🔨 column exists, no UI |
| Welcome message | 🔨 column exists, no UI |
| Away message / outside hours | 🔨 column exists, no UI |
| Automated FAQs | 🔨 quick replies exist, no editor |
| Response-time display | ✅ (read) |

---

## 7. Q&A

| Feature | Status |
|---|---|
| Answer questions as the owner | ✅ |
| Seed your own FAQs (ask + answer yourself) | 🔨 missing |
| Upvote | ✅ (model) |

---

## 8. Bookings

| Feature | Status |
|---|---|
| Appointment link | ✅ |
| Reserve with Google provider integration | ⏭ third-party |
| Staff / resources | 🔨 read-only |
| Availability rules and exceptions | 🔨 read-only |
| Confirm / decline / complete / no-show | ✅ |

---

## 9. Performance

| Feature | Status |
|---|---|
| Views split by platform and device | ✅ |
| Searches: direct / discovery / branded | ✅ |
| Search terms | ✅ |
| Actions: calls, messages, bookings, directions, website | ✅ |
| Direction requests by area | ✅ |
| Calls by hour | ✅ |
| Date ranges and comparisons | ✅ |
| **CSV export** | 🔨 missing |
| Benchmarks vs similar businesses | 🔨 table exists, no UI |

---

## 10. Users, ownership, account

| Feature | Status |
|---|---|
| Invite owners and managers | ✅ |
| Change role, remove | ✅ |
| Role capability matrix | ✅ |
| **Transfer primary ownership** | 🔨 disabled |
| Site manager role | Retired by Google 2021; we keep it — it is genuinely useful. | ✅ |
| Business (location) groups | 🔨 read-only |
| Bulk upload by spreadsheet | 🔨 missing |
| Remove / delete a listing | 🔨 disabled |

---

## 11. Verification

| Method | Status |
|---|---|
| Postcard, phone, SMS, email, video | ✅ |
| Live video call | ⏭ |
| Search Console | ⏭ |
| Bulk verification | ⏭ |
| Re-verification after an edit | 🔨 missing |

---

## 12. Getting on the map at all

The flow that comes **before** everything above, and which we do not have.

| Step | What it does | Status |
|---|---|---|
| Add your business | Name → category → location → contact → hours | 🔨 **missing entirely** |
| Duplicate detection | "Is this your business?" against existing listings | 🔨 missing |
| Claim an existing listing | Someone else already created it | 🔨 missing |
| Ownership conflict | Request access from the current owner | 🔨 missing |
| Suggested edits from the public | ✅ merchant side — 🔨 no public form |

---

## 13. The public side

| Feature | Status |
|---|---|
| Search, filter, browse | ✅ |
| Profile with all tabs | ✅ |
| Directions, call, website, share | ✅ |
| **Write a review** | 🔨 button not wired |
| **Add a photo** | 🔨 missing |
| **Ask a question** | 🔨 missing |
| **Message the business** | 🔨 button not wired |
| **Book an appointment** | 🔨 links out only |
| **Suggest an edit** | 🔨 **link 404s** |
| **Saved lists** | 🔨 **link 404s** |
| **Your account / contributions** | 🔨 **link 404s** |
| Follow a business | 🔨 model only |

---

## What Google has that we are deliberately not building

- **Website Builder** — retired by Google in March 2024.
- **Call History** — retired 2022.
- **Smart campaigns / ads** — an advertising product, not a profile feature.
- **Reserve with Google, food ordering partners** — third-party integrations.
- **Street View / 360°** — needs Google's capture pipeline.
- **Hotel-class fields** — a separate product surface with its own taxonomy.
- **Suspension and reinstatement appeals** — a Google policy process.

---

## The gap list, ordered by what actually blocks a merchant

1. **Add a business** — nothing works without it. Also claiming and duplicates.
2. **Photo upload** — the model is complete, but nothing can put a file in it.
3. **The public actions** — review, photo, question, message, suggest an edit.
   Four dead buttons and a 404.
4. **The rest of Business information** — special hours, more hours, service
   areas, social links, additional categories, closures, labels, store code.
5. **Settings that exist as columns but not screens** — messaging welcome/away,
   quick replies, notification preferences.
6. **Structure editors** — product collections, service categories, menu
   sections, booking staff and availability, location groups.
7. **Ownership** — transfer, and removing a listing.
8. **The missing attribute groups** — eight of them.
9. **Nice-to-have** — CSV export, review request link, benchmarks, post
   scheduling and editing.
