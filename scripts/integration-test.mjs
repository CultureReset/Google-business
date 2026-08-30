#!/usr/bin/env node
/**
 * Exercises every data-access function in @gbp/core against a running API.
 *
 * Unit tests cover pure logic; this covers the half that only breaks against a
 * real PostgREST -- ambiguous embeds, wrong filter syntax, RLS surprises. It is
 * how the ambiguous posts->media embed was caught.
 *
 *   scripts/local-stack.sh up && node scripts/integration-test.mjs
 */
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';

const URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const secret = process.env.JWT_SECRET ?? 'super-secret-jwt-token-with-at-least-32-characters-long';
const mint = (who) =>
  execFileSync('node', ['scripts/mint-jwt.mjs', who], { encoding: 'utf8', env: { ...process.env, JWT_SECRET: secret } }).trim();

const anonKey = mint('anon');
const ownerKey = mint('maya@northsidecoffee.test');

const anon = createClient(URL, anonKey, { auth: { persistSession: false } });
const owner = createClient(URL, anonKey, {
  auth: { persistSession: false },
  global: { headers: { Authorization: `Bearer ${ownerKey}` } },
});

const CAFE = '44444444-0000-4000-8000-000000000001';
const DENTAL = '44444444-0000-4000-8000-000000000003';
const ACCOUNT = '33333333-0000-4000-8000-000000000001';
const OWNER_ID = '22222222-0000-4000-8000-000000000001';

let pass = 0;
const failures = [];

async function check(name, fn, expect) {
  try {
    const result = await fn();
    if (expect) {
      const problem = expect(result);
      if (problem) throw new Error(problem);
    }
    pass++;
    console.log(`  ok  ${name}`);
  } catch (err) {
    failures.push(`${name}: ${err?.message ?? err}`);
    console.log(`  FAIL ${name}: ${err?.message ?? err}`);
  }
}

const nonEmpty = (r) => (Array.isArray(r) ? (r.length > 0 ? null : 'returned an empty array') : r ? null : 'returned nothing');

const core = await import('../packages/core/src/index.ts');

console.log('\npublic reads (anonymous)');
await check('searchLocations text', () => core.search.searchLocations(anon, { query: 'coffee' }), nonEmpty);
await check('searchLocations geo', () => core.search.searchLocations(anon, { lat: 30.2672, lng: -97.7431, radiusMeters: 5000 }), nonEmpty);
await check('searchLocations category', () => core.search.searchLocations(anon, { categorySlug: 'health-medical' }), nonEmpty);
await check('getLocationBySlug', () => core.locations.getLocationBySlug(anon, 'northside-coffee-congress-ave'), (r) => (r?.business_hours?.length ? null : 'no hours embedded'));
await check('listCategories', () => core.locations.listCategories(anon), nonEmpty);
await check('listAttributes', () => core.locations.listAttributes(anon), nonEmpty);
await check('listMedia', () => core.media.listMedia(anon, CAFE), nonEmpty);
await check('listReviews', () => core.reviews.listReviews(anon, CAFE), (r) => (r.reviews.length ? null : 'no reviews'));
await check('listReviews unreplied filter', () => core.reviews.listReviews(anon, CAFE, { filter: 'unreplied' }), (r) => (r.reviews.length === 2 ? null : `expected 2 unreplied, got ${r.reviews.length}`));
await check('listReviews replied filter', () => core.reviews.listReviews(anon, CAFE, { filter: 'replied' }), (r) => (r.reviews.length === 1 ? null : `expected 1 replied, got ${r.reviews.length}`));
await check('listLivePosts', () => core.posts.listLivePosts(anon, CAFE), (r) => (r.length === 3 ? null : `expected 3 live posts, got ${r.length}`));
await check('listProducts', () => core.commerce.listProducts(anon, CAFE), nonEmpty);
await check('listProductCollections', () => core.commerce.listProductCollections(anon, CAFE), nonEmpty);
await check('listServices', () => core.commerce.listServices(anon, DENTAL), nonEmpty);
await check('getMenu', () => core.commerce.getMenu(anon, CAFE), (r) => (r?.menu_sections?.length ? null : 'no menu sections'));
await check('listQuestions', () => core.qa.listQuestions(anon, CAFE), (r) => (r[0]?.answers?.length ? null : 'no answers embedded'));
await check('listResources', () => core.bookings.listResources(anon, DENTAL), nonEmpty);

console.log('\nmerchant reads (owner)');
await check('listManagedLocations returns only OWNED listings', () => core.locations.listManagedLocations(owner, OWNER_ID), (r) => {
  if (r.length === 0) return 'returned nothing';
  const foreign = r.filter((l) => l.account_id !== ACCOUNT);
  return foreign.length ? `leaked ${foreign.length} listing(s) from another account: ${foreign.map((l) => l.name).join(', ')}` : null;
});
await check('getEffectiveRole', () => core.locations.getEffectiveRole(owner, CAFE), (r) => (r === 'primary_owner' ? null : `expected primary_owner, got ${r}`));
await check('getMetrics', () => core.insights.getMetrics(owner, CAFE, '2020-01-01', new Date().toISOString().slice(0, 10)), nonEmpty);
await check('getSearchTerms', () => core.insights.getSearchTerms(owner, CAFE), nonEmpty);
await check('getDirectionOrigins', () => core.insights.getDirectionOrigins(owner, CAFE), nonEmpty);
await check('getCallsByHour', () => core.insights.getCallsByHour(owner, CAFE), (r) => (r.length === 24 ? null : 'expected 24 hourly buckets'));
await check('listConversations', () => core.messages.listConversations(owner, CAFE), nonEmpty);
await check('getMessages', async () => core.messages.getMessages(owner, '9f9f9f9f-0000-4000-8000-000000000001'), nonEmpty);
await check('countUnreadForBusiness', () => core.messages.countUnreadForBusiness(owner, CAFE), (r) => (typeof r === 'number' ? null : 'not a number'));
await check('listQuickReplies', () => core.messages.listQuickReplies(owner, CAFE), nonEmpty);
await check('listPosts (all statuses)', () => core.posts.listPosts(owner, CAFE), (r) => (r.some((p) => p.status === 'scheduled') ? null : 'scheduled post not visible to owner'));
await check('countUnrepliedReviews', () => core.reviews.countUnrepliedReviews(owner, CAFE), (r) => (r === 2 ? null : `expected 2, got ${r}`));
await check('countUnanswered', () => core.qa.countUnanswered(owner, CAFE), (r) => (typeof r === 'number' ? null : 'not a number'));
await check('listAccountMembers', () => core.members.listAccountMembers(owner, ACCOUNT), (r) => (r.length === 2 ? null : `expected 2 members, got ${r.length}`));
await check('listInvitations', () => core.members.listInvitations(owner, ACCOUNT), () => null);
await check('listNotifications', () => core.notifications.listNotifications(owner, OWNER_ID), nonEmpty);
await check('countUnread notifications', () => core.notifications.countUnread(owner, OWNER_ID), (r) => (r > 0 ? null : 'expected unread notifications'));
await check('listSuggestedEdits', () => core.notifications.listSuggestedEdits(owner, CAFE), nonEmpty);
await check('listActivity', () => core.notifications.listActivity(owner, CAFE), nonEmpty);
await check('listBookings', () => core.bookings.listBookings(owner, DENTAL), () => null);
await check('countPendingBookings', () => core.bookings.countPendingBookings(owner, CAFE), (r) => (typeof r === 'number' ? null : 'not a number'));

console.log('\nRLS boundaries');
await check('anon cannot read metrics', async () => core.insights.getMetrics(anon, CAFE, '2020-01-01', '2030-01-01'), (r) => (r.length === 0 ? null : 'anon read performance data'));
await check('anon cannot read conversations', () => core.messages.listConversations(anon, CAFE), (r) => (r.length === 0 ? null : 'anon read the inbox'));
await check('owner cannot read another account inbox', () => core.messages.listConversations(owner, DENTAL), (r) => (r.length === 0 ? null : 'cross-account inbox leak'));
await check('owner has no role elsewhere', () => core.locations.getEffectiveRole(owner, DENTAL), (r) => (r === null ? null : `expected null, got ${r}`));
await check('a customer manages nothing', () => core.locations.listManagedLocations(anon, '22222222-0000-4000-8000-000000000004'), (r) => (r.length === 0 ? null : `customer saw ${r.length} manageable listings`));

console.log(`\n${pass} passed, ${failures.length} failed`);
if (failures.length) {
  console.log('\nFailures:');
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
