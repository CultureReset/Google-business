/**
 * Where every field we hold lands in Google's Business Profile APIs.
 *
 * This exists so an agent can go from "change the phone number" to the exact
 * request it has to make: which API, which resource, which path, and which
 * updateMask token. It is deliberately data rather than code — the mapping is
 * the product here, and something else (a voice layer, a sync worker, a report)
 * reads it.
 *
 * Two things it also has to record honestly, because they decide what a
 * business can and cannot be told it can do by voice:
 *
 *   - Not everything editable in Google's own UI is writable through an API.
 *   - Several of our fields have no Google counterpart at all. They are ours,
 *     they stay local, and nothing should promise they will appear on Google.
 *
 * API surfaces are named by their Google host. Verify paths against the live
 * discovery documents before shipping: Google moves fields between versions,
 * and this map is a plan, not a contract.
 */

/** The Google API surface a field is served by. */
export type GbpApi =
  | 'businessinformation' // mybusinessbusinessinformation.googleapis.com/v1
  | 'accountmanagement'   // mybusinessaccountmanagement.googleapis.com/v1
  | 'verifications'       // mybusinessverifications.googleapis.com/v1
  | 'placeactions'        // mybusinessplaceactions.googleapis.com/v1
  | 'qanda'               // mybusinessqanda.googleapis.com/v1
  | 'notifications'       // mybusinessnotifications.googleapis.com/v1
  | 'performance'         // businessprofileperformance.googleapis.com/v1
  | 'legacy-v4'           // mybusiness.googleapis.com/v4 — reviews, media, posts
  | 'none';               // no public API

export type GbpAccess =
  /** We can write it, and a change should be pushed. */
  | 'push'
  /** Google owns it. We can read it, and should pull it in. */
  | 'pull'
  /** Settable when the location is created, not afterwards. */
  | 'create-only'
  /** Editable in Google's UI but not through any API we can call. */
  | 'ui-only'
  /** No Google counterpart. Ours alone. */
  | 'local';

export interface GbpFieldMapping {
  /** Our column or table, as `table.column` or `table`. */
  source: string;
  /** The dashboard section a person edits it in. */
  section: string;
  /** What a business owner would call it out loud. */
  spoken: string;
  api: GbpApi;
  /** Google's resource, relative to the location. */
  resource: string;
  /** Dotted path inside that resource, when it is a field on one. */
  path: string | null;
  /** The updateMask token to send. Null when nothing can be pushed. */
  mask: string | null;
  access: GbpAccess;
  /** Why it is not simply writable, or what to watch for. */
  note?: string;
}

const LOCATION = 'locations/{locationId}';

export const GBP_FIELD_MAP: GbpFieldMapping[] = [
  // ------------------------------------------------------------- the basics
  { source: 'locations.name', section: 'info', spoken: 'business name',
    api: 'businessinformation', resource: LOCATION, path: 'title', mask: 'title', access: 'push',
    note: 'A name change can send the listing back for review.' },
  { source: 'locations.description', section: 'info', spoken: 'description',
    api: 'businessinformation', resource: LOCATION, path: 'profile.description', mask: 'profile.description', access: 'push',
    note: 'Google caps this at 750 characters and rejects promotional wording.' },
  { source: 'locations.short_description', section: 'info', spoken: 'short description',
    api: 'none', resource: '', path: null, mask: null, access: 'local',
    note: 'Ours. Used on our own cards and in search results.' },
  { source: 'locations.store_code', section: 'info', spoken: 'store code',
    api: 'businessinformation', resource: LOCATION, path: 'storeCode', mask: 'storeCode', access: 'push' },
  { source: 'locations.opening_date', section: 'info', spoken: 'when we opened',
    api: 'businessinformation', resource: LOCATION, path: 'openInfo.openingDate', mask: 'openInfo.openingDate', access: 'push' },
  { source: 'locations.opening_soon_date', section: 'info', spoken: 'opening soon date',
    api: 'businessinformation', resource: LOCATION, path: 'openInfo.openingDate', mask: 'openInfo.openingDate', access: 'push',
    note: 'A future opening date is how Google models "opening soon". Same field.' },
  { source: 'locations.is_permanently_closed', section: 'info', spoken: 'we have closed for good',
    api: 'businessinformation', resource: LOCATION, path: 'openInfo.status', mask: 'openInfo.status', access: 'push',
    note: 'CLOSED_PERMANENTLY. Reopening afterwards depends on openInfo.canReopen.' },
  { source: 'locations.temporarily_closed_until', section: 'info', spoken: 'we are closed for now',
    api: 'businessinformation', resource: LOCATION, path: 'openInfo.status', mask: 'openInfo.status', access: 'push',
    note: 'CLOSED_TEMPORARILY. Google holds no reopening date — we keep ours locally.' },

  // ------------------------------------------------------------ contact
  { source: 'locations.primary_phone', section: 'info', spoken: 'phone number',
    api: 'businessinformation', resource: LOCATION, path: 'phoneNumbers.primaryPhone', mask: 'phoneNumbers.primaryPhone', access: 'push' },
  { source: 'locations.additional_phones', section: 'info', spoken: 'other phone numbers',
    api: 'businessinformation', resource: LOCATION, path: 'phoneNumbers.additionalPhones', mask: 'phoneNumbers.additionalPhones', access: 'push' },
  { source: 'locations.website_url', section: 'info', spoken: 'website',
    api: 'businessinformation', resource: LOCATION, path: 'websiteUri', mask: 'websiteUri', access: 'push' },
  { source: 'locations.appointment_url', section: 'info', spoken: 'booking link',
    api: 'placeactions', resource: `${LOCATION}/placeActionLinks`, path: 'uri', mask: 'uri', access: 'push',
    note: 'Place action links are their own resource, not a field on the location.' },
  { source: 'location_links', section: 'info', spoken: 'order, menu and social links',
    api: 'placeactions', resource: `${LOCATION}/placeActionLinks`, path: 'uri', mask: 'uri', access: 'push',
    note: 'Only the action kinds Google models (ORDER_AHEAD, DINING_RESERVATION, …). Social profiles are ours.' },

  // ------------------------------------------------------------ where it is
  { source: 'locations.address_line1', section: 'info', spoken: 'address',
    api: 'businessinformation', resource: LOCATION, path: 'storefrontAddress.addressLines[0]', mask: 'storefrontAddress', access: 'push',
    note: 'The mask is the whole address — Google replaces it wholesale.' },
  { source: 'locations.address_line2', section: 'info', spoken: 'address line two',
    api: 'businessinformation', resource: LOCATION, path: 'storefrontAddress.addressLines[1]', mask: 'storefrontAddress', access: 'push' },
  { source: 'locations.locality', section: 'info', spoken: 'town',
    api: 'businessinformation', resource: LOCATION, path: 'storefrontAddress.locality', mask: 'storefrontAddress', access: 'push' },
  { source: 'locations.administrative_area', section: 'info', spoken: 'state or region',
    api: 'businessinformation', resource: LOCATION, path: 'storefrontAddress.administrativeArea', mask: 'storefrontAddress', access: 'push' },
  { source: 'locations.postal_code', section: 'info', spoken: 'postcode',
    api: 'businessinformation', resource: LOCATION, path: 'storefrontAddress.postalCode', mask: 'storefrontAddress', access: 'push' },
  { source: 'locations.country_code', section: 'info', spoken: 'country',
    api: 'businessinformation', resource: LOCATION, path: 'storefrontAddress.regionCode', mask: 'storefrontAddress', access: 'create-only',
    note: 'Google will not move a listing between countries. A new listing is the only route.' },
  { source: 'locations.address_hidden', section: 'info', spoken: 'hide my address',
    api: 'businessinformation', resource: LOCATION, path: 'serviceArea', mask: 'serviceArea', access: 'push',
    note: 'Hiding the address is expressed by making it a service-area business.' },
  { source: 'locations.latitude', section: 'info', spoken: 'map pin',
    api: 'businessinformation', resource: LOCATION, path: 'latlng.latitude', mask: 'latlng', access: 'pull',
    note: 'Google geocodes the address itself. A pin we set is usually overwritten.' },
  { source: 'locations.longitude', section: 'info', spoken: 'map pin',
    api: 'businessinformation', resource: LOCATION, path: 'latlng.longitude', mask: 'latlng', access: 'pull' },
  { source: 'service_areas', section: 'info', spoken: 'the areas we cover',
    api: 'businessinformation', resource: LOCATION, path: 'serviceArea.places.placeInfos', mask: 'serviceArea', access: 'push',
    note: 'Google takes place IDs, not free text. Ours need resolving against Places first.' },

  // ------------------------------------------------------------ categories
  { source: 'location_categories (primary)', section: 'info', spoken: 'what kind of business we are',
    api: 'businessinformation', resource: LOCATION, path: 'categories.primaryCategory', mask: 'categories', access: 'push',
    note: 'Google category IDs, from categories.list. Our taxonomy needs mapping to theirs.' },
  { source: 'location_categories (additional)', section: 'info', spoken: 'what else we do',
    api: 'businessinformation', resource: LOCATION, path: 'categories.additionalCategories', mask: 'categories', access: 'push' },

  // ------------------------------------------------------------ hours
  { source: 'business_hours (regular)', section: 'info', spoken: 'opening hours',
    api: 'businessinformation', resource: LOCATION, path: 'regularHours.periods', mask: 'regularHours', access: 'push' },
  { source: 'special_hours', section: 'info', spoken: 'holiday hours',
    api: 'businessinformation', resource: LOCATION, path: 'specialHours.specialHourPeriods', mask: 'specialHours', access: 'push' },
  { source: 'business_hours (more)', section: 'info', spoken: 'kitchen, delivery or drive-through hours',
    api: 'businessinformation', resource: LOCATION, path: 'moreHours', mask: 'moreHours', access: 'push',
    note: 'Only the hoursTypeId values Google allows for that category.' },
  { source: 'locations.timezone', section: 'info', spoken: 'time zone',
    api: 'none', resource: '', path: null, mask: null, access: 'local',
    note: 'Google derives it from the address. Ours drives "open now" locally.' },

  // ------------------------------------------------------------ attributes
  { source: 'location_attributes', section: 'info', spoken: 'accessibility, amenities, payments, and the rest',
    api: 'businessinformation', resource: `${LOCATION}/attributes`, path: 'attributes', mask: 'attributes', access: 'push',
    note: 'Its own resource, updated as a set. Which attributes are legal depends on category and country — read attributes.list first.' },

  // ------------------------------------------------------------ labels
  { source: 'location_labels', section: 'info', spoken: 'labels',
    api: 'businessinformation', resource: LOCATION, path: 'labels', mask: 'labels', access: 'push',
    note: 'Private to the account. Never shown to customers.' },

  // ------------------------------------------------------------ verification
  { source: 'verifications', section: 'verification', spoken: 'verify this business',
    api: 'verifications', resource: `${LOCATION}/verifications`, path: null, mask: null, access: 'push',
    note: 'fetchVerificationOptions, then verify, then complete. Methods offered depend on category and country.' },
  { source: 'locations.verification_status', section: 'verification', spoken: 'are we verified',
    api: 'verifications', resource: `${LOCATION}/verifications`, path: 'state', mask: null, access: 'pull' },

  // ------------------------------------------------------------ engagement
  { source: 'reviews', section: 'reviews', spoken: 'reviews',
    api: 'legacy-v4', resource: `accounts/{accountId}/${LOCATION}/reviews`, path: null, mask: null, access: 'pull',
    note: 'Read only. Reviews have never had a v1 replacement.' },
  { source: 'review_replies', section: 'reviews', spoken: 'reply to a review',
    api: 'legacy-v4', resource: `accounts/{accountId}/${LOCATION}/reviews/{reviewId}/reply`, path: 'comment', mask: null, access: 'push',
    note: 'PUT replaces the reply. One reply per review, same as ours.' },
  { source: 'questions', section: 'questions', spoken: 'questions people asked',
    api: 'qanda', resource: `${LOCATION}/questions`, path: 'text', mask: 'text', access: 'push' },
  { source: 'answers', section: 'questions', spoken: 'answer a question',
    api: 'qanda', resource: `${LOCATION}/questions/{questionId}/answers:upsert`, path: 'answer.text', mask: null, access: 'push',
    note: 'Upsert: one answer per author per question.' },
  { source: 'posts', section: 'posts', spoken: 'post an update or an offer',
    api: 'legacy-v4', resource: `accounts/{accountId}/${LOCATION}/localPosts`, path: null, mask: 'summary,callToAction,event,offer,media', access: 'push' },
  { source: 'media', section: 'photos', spoken: 'photos',
    api: 'legacy-v4', resource: `accounts/{accountId}/${LOCATION}/media`, path: null, mask: null, access: 'push',
    note: 'Create and delete. Google does not let you edit a photo in place.' },

  // ------------------------------------------------------------ performance
  { source: 'metrics_daily', section: 'performance', spoken: 'how are we doing',
    api: 'performance', resource: LOCATION, path: 'dailyMetricTimeSeries', mask: null, access: 'pull',
    note: 'getDailyMetricsTimeSeries / fetchMultiDailyMetricsTimeSeries. Our metric keys need mapping to their DailyMetric enum.' },
  { source: 'locations.rating_average', section: 'overview', spoken: 'our rating',
    api: 'legacy-v4', resource: `accounts/{accountId}/${LOCATION}/reviews`, path: 'averageRating', mask: null, access: 'pull' },
  { source: 'locations.rating_count', section: 'overview', spoken: 'how many reviews',
    api: 'legacy-v4', resource: `accounts/{accountId}/${LOCATION}/reviews`, path: 'totalReviewCount', mask: null, access: 'pull' },

  // ------------------------------------------------------------ people
  { source: 'account_members', section: 'users', spoken: 'who can manage this',
    api: 'accountmanagement', resource: 'accounts/{accountId}/admins', path: 'role', mask: 'role', access: 'push' },
  { source: 'location_members', section: 'users', spoken: 'who can manage this location',
    api: 'accountmanagement', resource: `${LOCATION}/admins`, path: 'role', mask: 'role', access: 'push' },
  { source: 'invitations', section: 'users', spoken: 'invite someone',
    api: 'accountmanagement', resource: 'accounts/{accountId}/invitations', path: null, mask: null, access: 'push',
    note: 'Google sends its own invitation email. Ours is separate and stays ours.' },
  { source: 'ownership_transfers', section: 'users', spoken: 'hand over ownership',
    api: 'accountmanagement', resource: 'accounts/{accountId}/locations:transfer', path: null, mask: null, access: 'push' },

  // ------------------------------------------------------------ what you sell
  { source: 'services', section: 'services', spoken: 'the services we offer',
    api: 'businessinformation', resource: LOCATION, path: 'serviceItems', mask: 'serviceItems', access: 'push',
    note: 'Structured services must reference a Google serviceTypeId; free-form ones carry a label.' },
  { source: 'products', section: 'products', spoken: 'our products',
    api: 'none', resource: '', path: null, mask: null, access: 'ui-only',
    note: 'The product editor has no public API. Ours is the only place these live.' },
  { source: 'menus / menu_sections / menu_items', section: 'menu', spoken: 'our menu',
    api: 'none', resource: '', path: null, mask: null, access: 'ui-only',
    note: 'Food menus are UI-only for most businesses, or come from a Google food-ordering partner.' },

  // ------------------------------------------------------------ ours alone
  { source: 'conversations / messages', section: 'messages', spoken: 'messages from customers',
    api: 'none', resource: '', path: null, mask: null, access: 'local',
    note: 'Google retired its messaging API. Messaging here is entirely ours.' },
  { source: 'bookings / availability_rules / resources', section: 'bookings', spoken: 'appointments',
    api: 'none', resource: '', path: null, mask: null, access: 'local',
    note: 'Reserve with Google is a separate partner programme, not an API you can just call.' },
  { source: 'suggested_edits', section: 'info', spoken: 'customer suggestions',
    api: 'businessinformation', resource: `${LOCATION}:getGoogleUpdated`, path: null, mask: null, access: 'pull',
    note: 'Google exposes its own pending changes this way. Ours are separate and local.' },
  { source: 'locations.review_request_code', section: 'info', spoken: 'our review link',
    api: 'none', resource: '', path: null, mask: null, access: 'local',
    note: 'Google has its own short review link; ours points at our profile.' },
  { source: 'notifications', section: 'notifications', spoken: 'tell me when something happens',
    api: 'notifications', resource: 'accounts/{accountId}/notificationSetting', path: 'pubsubTopic', mask: 'notification_setting', access: 'push',
    note: 'Google pushes to a Pub/Sub topic. It is how you learn about a new review without polling.' },
  { source: 'audit_log', section: 'activity', spoken: 'what changed',
    api: 'none', resource: '', path: null, mask: null, access: 'local' },
];

// ---------------------------------------------------------------------------
// Lookups. An agent asks these questions, in this order: can I do it at all,
// where does it go, and what do I have to send.
// ---------------------------------------------------------------------------

export function mappingFor(source: string): GbpFieldMapping | undefined {
  return GBP_FIELD_MAP.find((m) => m.source === source);
}

/** Everything a spoken instruction could plausibly be about, in one section. */
export function mappingsForSection(section: string): GbpFieldMapping[] {
  return GBP_FIELD_MAP.filter((m) => m.section === section);
}

/** Can a change to this field reach Google at all? */
export function isPushable(source: string): boolean {
  const m = mappingFor(source);
  return m?.access === 'push' || m?.access === 'create-only';
}

/**
 * The updateMask for a set of changed fields. Google replaces whatever the mask
 * names, so overlapping fields — every address line, say — collapse to the one
 * token that covers them, and the caller must send the whole value.
 */
export function maskFor(sources: string[]): string {
  const tokens = new Set<string>();
  for (const source of sources) {
    const m = mappingFor(source);
    if (m?.mask && (m.access === 'push' || m.access === 'create-only')) tokens.add(m.mask);
  }
  return [...tokens].sort().join(',');
}

/** What we hold that Google will never show. Say this out loud, don't hide it. */
export function localOnly(): GbpFieldMapping[] {
  return GBP_FIELD_MAP.filter((m) => m.access === 'local' || m.access === 'ui-only');
}

export interface GbpCoverage {
  total: number;
  push: number;
  pull: number;
  createOnly: number;
  uiOnly: number;
  local: number;
}

export function coverage(): GbpCoverage {
  const by = (a: GbpAccess) => GBP_FIELD_MAP.filter((m) => m.access === a).length;
  return {
    total: GBP_FIELD_MAP.length,
    push: by('push'),
    pull: by('pull'),
    createOnly: by('create-only'),
    uiOnly: by('ui-only'),
    local: by('local'),
  };
}
