import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPrice, formatPriceRange, formatCount, formatDistance, formatPhone,
  prettyUrl, formatAddress, percentChange, formatDelta, timeAgo, formatRating,
} from './format.ts';

test('prices render the way a price tag reads', () => {
  assert.equal(formatPrice(2200), '$22');
  assert.equal(formatPrice(2250), '$22.50');
  assert.equal(formatPrice(null), '');
  assert.equal(formatPriceRange('from', 4000, null), 'From $40');
  assert.equal(formatPriceRange('range', 2400, 3600), '$24 – $36');
  assert.equal(formatPriceRange('free', null, null), 'Free');
  assert.equal(formatPriceRange('call', null, null), 'Call for pricing');
  assert.equal(formatPriceRange('no_price', null, null), '');
  assert.equal(formatPriceRange('hourly', 9500, null), '$95/hr');
});

test('counts compact only when asked', () => {
  assert.equal(formatCount(1284), '1,284');
  assert.equal(formatCount(1284, true), '1.3K');
  assert.equal(formatCount(950, true), '950');
  assert.equal(formatCount(12400, true), '12K');
  assert.equal(formatCount(1_250_000, true), '1.3M');
  assert.equal(formatCount(null), '0');
});

test('distance switches unit system', () => {
  assert.equal(formatDistance(1924), '1.2 mi');
  assert.equal(formatDistance(150), '490 ft');
  assert.equal(formatDistance(1924, 'metric'), '1.9 km');
  assert.equal(formatDistance(150, 'metric'), '150 m');
  assert.equal(formatDistance(null), '');
});

test('phone and url render for display', () => {
  assert.equal(formatPhone('+1 512-555-0142'), '(512) 555-0142');
  assert.equal(formatPhone('5125550142'), '(512) 555-0142');
  assert.equal(formatPhone('+44 20 7946 0958'), '+44 20 7946 0958');
  assert.equal(prettyUrl('https://www.northsidecoffee.test/order'), 'northsidecoffee.test');
  assert.equal(prettyUrl(null), '');
});

test('address joins only the parts that exist', () => {
  assert.equal(
    formatAddress({ address_line1: '1204 S Congress Ave', locality: 'Austin', administrative_area: 'TX', postal_code: '78704' }),
    '1204 S Congress Ave, Austin, TX 78704',
  );
  assert.equal(
    formatAddress({ address_line1: null, locality: 'Austin', administrative_area: 'TX', postal_code: null }),
    'Austin, TX',
  );
});

test('performance deltas handle a zero baseline', () => {
  assert.equal(percentChange(120, 100), 20);
  assert.equal(percentChange(80, 100), -20);
  assert.equal(percentChange(0, 0), 0);
  assert.equal(percentChange(5, 0), null);
  assert.equal(formatDelta(20), '+20%');
  assert.equal(formatDelta(-20), '-20%');
  assert.equal(formatDelta(null), 'new');
});

test('timeAgo covers past and future', () => {
  const now = new Date('2026-09-01T12:00:00Z');
  assert.equal(timeAgo('2026-09-01T11:59:30Z', now), 'just now');
  assert.equal(timeAgo('2026-09-01T11:40:00Z', now), '20 min ago');
  assert.equal(timeAgo('2026-09-01T08:00:00Z', now), '4 hours ago');
  assert.equal(timeAgo('2026-08-29T12:00:00Z', now), '3 days ago');
  assert.equal(timeAgo('2026-08-31T12:00:00Z', now), '1 day ago');
  assert.equal(timeAgo('2026-09-01T11:00:00Z', now), '1 hour ago');
  assert.equal(timeAgo('2026-09-01T12:30:00Z', now), 'in 30 min');
  assert.equal(timeAgo(null, now), '');
});

test('ratings always show one decimal', () => {
  assert.equal(formatRating(3.666), '3.7');
  assert.equal(formatRating(5), '5.0');
  assert.equal(formatRating(0), '—');
  assert.equal(formatRating(null), '—');
});
