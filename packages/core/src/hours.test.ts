import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getOpenState, weekRows, formatTime, toMinutes, localParts, type BusinessHour, type SpecialHour } from './hours.ts';

const TZ = 'America/Chicago';

function hour(day: BusinessHour['day'], open: string, close: string, extra: Partial<BusinessHour> = {}): BusinessHour {
  return {
    id: `${day}-${open}`, location_id: 'loc', kind: 'regular', day,
    open_time: open, close_time: close, closes_next_day: false, is_24_hours: false,
    created_at: '', updated_at: '', ...extra,
  };
}

// Mirrors the seeded cafe: Mon-Fri 06:30-19:00, Sat/Sun 07:30-18:00.
const CAFE: BusinessHour[] = [
  ...(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const).map((d) => hour(d, '06:30:00', '19:00:00')),
  ...(['saturday', 'sunday'] as const).map((d) => hour(d, '07:30:00', '18:00:00')),
];

// Mirrors the seeded dental practice, including the lunch break and half day.
const DENTAL: BusinessHour[] = [
  hour('monday', '08:00:00', '12:00:00'), hour('monday', '13:00:00', '17:00:00'),
  hour('tuesday', '08:00:00', '12:00:00'), hour('tuesday', '13:00:00', '17:00:00'),
  hour('wednesday', '08:00:00', '12:00:00'), hour('wednesday', '13:00:00', '17:00:00'),
  hour('thursday', '08:00:00', '12:00:00'), hour('thursday', '13:00:00', '19:00:00'),
  hour('friday', '08:00:00', '13:00:00'),
];

// A late-night bar that closes at 2am the following day.
const BAR: BusinessHour[] = [
  hour('friday', '17:00:00', '02:00:00', { closes_next_day: true }),
  hour('saturday', '17:00:00', '02:00:00', { closes_next_day: true }),
];

const at = (iso: string) => new Date(iso);

test('toMinutes and formatTime round-trip', () => {
  assert.equal(toMinutes('06:30:00'), 390);
  assert.equal(toMinutes('00:00'), 0);
  assert.equal(formatTime('06:30:00'), '6:30 AM');
  assert.equal(formatTime('19:00:00'), '7 PM');
  assert.equal(formatTime('12:00:00'), '12 PM');
  assert.equal(formatTime('00:00:00'), '12 AM');
  assert.equal(formatTime('13:45:00', true), '13:45');
});

test('localParts resolves the wall-clock day in the location timezone', () => {
  // 02:00 UTC on a Tuesday is still Monday evening in Chicago.
  const p = localParts(at('2026-09-01T02:00:00Z'), TZ);
  assert.equal(p.day, 'monday');
  assert.equal(p.minutes, 21 * 60);
  assert.equal(p.date, '2026-08-31');
});

test('cafe open/closed matches the SQL is_open_at() results', () => {
  // Same 5 assertions the database test suite makes.
  assert.equal(getOpenState(CAFE, [], TZ, at('2026-09-01T14:00:00Z')).isOpen, true);  // Tue 09:00
  assert.equal(getOpenState(CAFE, [], TZ, at('2026-09-01T11:00:00Z')).isOpen, false); // Tue 06:00
  assert.equal(getOpenState(CAFE, [], TZ, at('2026-09-02T03:00:00Z')).isOpen, false); // Tue 22:00
  assert.equal(getOpenState(CAFE, [], TZ, at('2026-09-05T13:00:00Z')).isOpen, true);  // Sat 08:00
  assert.equal(getOpenState(CAFE, [], TZ, at('2026-09-05T12:00:00Z')).isOpen, false); // Sat 07:00
});

test('split shifts: closed during the lunch break, open either side', () => {
  assert.equal(getOpenState(DENTAL, [], TZ, at('2026-08-31T14:00:00Z')).isOpen, true);  // Mon 09:00
  assert.equal(getOpenState(DENTAL, [], TZ, at('2026-08-31T17:30:00Z')).isOpen, false); // Mon 12:30
  assert.equal(getOpenState(DENTAL, [], TZ, at('2026-08-31T19:00:00Z')).isOpen, true);  // Mon 14:00
  assert.equal(getOpenState(DENTAL, [], TZ, at('2026-09-03T23:00:00Z')).isOpen, true);  // Thu 18:00
  assert.equal(getOpenState(DENTAL, [], TZ, at('2026-09-04T20:00:00Z')).isOpen, false); // Fri 15:00
  assert.equal(getOpenState(DENTAL, [], TZ, at('2026-09-05T15:00:00Z')).isOpen, false); // Sat
});

test('overnight periods spill into the next day', () => {
  // Saturday 01:00 local -- still inside Friday's 17:00->02:00 window.
  const state = getOpenState(BAR, [], TZ, at('2026-09-05T06:00:00Z'));
  assert.equal(state.isOpen, true);
  assert.equal(state.label, 'Closes 2 AM');
  // Saturday 03:00 local -- Friday's period has ended, Saturday's has not begun.
  assert.equal(getOpenState(BAR, [], TZ, at('2026-09-05T08:00:00Z')).isOpen, false);
});

test('special hours override the weekly schedule', () => {
  const specials: SpecialHour[] = [{
    id: 'x', location_id: 'loc', kind: 'regular', date: '2026-12-25', label: 'Christmas Day',
    is_closed: true, open_time: null, close_time: null, closes_next_day: false, is_24_hours: false,
    created_at: '', updated_at: '',
  }];
  const state = getOpenState(CAFE, specials, TZ, at('2026-12-25T16:00:00Z')); // 10:00 local
  assert.equal(state.isOpen, false);
  assert.equal(state.isSpecial, true);
  assert.equal(state.label, 'Closed for Christmas Day');
});

test('closingSoon flags the last hour', () => {
  const soon = getOpenState(CAFE, [], TZ, at('2026-09-01T23:30:00Z')); // Tue 18:30, closes 19:00
  assert.equal(soon.isOpen, true);
  assert.equal(soon.closingSoon, true);
  const notSoon = getOpenState(CAFE, [], TZ, at('2026-09-01T18:00:00Z')); // Tue 13:00
  assert.equal(notSoon.closingSoon, false);
});

test('when closed, the label names the next opening', () => {
  const beforeOpen = getOpenState(CAFE, [], TZ, at('2026-09-01T11:00:00Z')); // Tue 06:00
  assert.equal(beforeOpen.label, 'Opens 6:30 AM today');
  const afterClose = getOpenState(CAFE, [], TZ, at('2026-09-02T03:00:00Z')); // Tue 22:00
  assert.equal(afterClose.label, 'Opens 6:30 AM tomorrow');
  const weekend = getOpenState(DENTAL, [], TZ, at('2026-09-05T15:00:00Z')); // Sat 10:00
  assert.equal(weekend.label, 'Opens 8 AM Monday');
});

test('a location with no hours reports that, rather than guessing', () => {
  assert.equal(getOpenState([], [], TZ, at('2026-09-01T14:00:00Z')).label, 'Hours not set');
});

test('weekRows renders one row per day, merging split shifts', () => {
  const rows = weekRows(DENTAL, TZ, at('2026-08-31T14:00:00Z'));
  assert.equal(rows.length, 7);
  assert.equal(rows[0]?.day, 'monday');
  assert.equal(rows[0]?.text, '8 AM – 12 PM, 1 – 5 PM');
  assert.equal(rows[0]?.isToday, true);
  assert.equal(rows[4]?.text, '8 AM – 1 PM');       // Friday half day
  assert.equal(rows[5]?.text, 'Closed');            // Saturday
  assert.equal(rows[5]?.isClosed, true);
});
