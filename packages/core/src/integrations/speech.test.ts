import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolve, parseTime, parseDays, parsePhone, parseUrl, parseDate,
  formatMinutes, listDays, normalise,
  resolveWithFallback, needsFallback,
} from './speech.js';

const TODAY = new Date('2026-08-30T12:00:00Z'); // a Sunday

// ------------------------------------------------------------------- times

test('reads a clock time however it is said', () => {
  assert.equal(parseTime('7:30'), 7 * 60 + 30);
  assert.equal(parseTime('19:30'), 19 * 60 + 30);
  assert.equal(parseTime('half seven', 'open'), 7 * 60 + 30);
  assert.equal(parseTime('seven thirty', 'open'), 7 * 60 + 30);
  assert.equal(parseTime("nine o'clock", 'open'), 9 * 60);
  assert.equal(parseTime('quarter past eight', 'open'), 8 * 60 + 15);
  assert.equal(parseTime('noon'), 12 * 60);
  assert.equal(parseTime('midnight'), 0);
});

test('respects am and pm when they are said', () => {
  assert.equal(parseTime('5pm'), 17 * 60);
  assert.equal(parseTime('5am'), 5 * 60);
  assert.equal(parseTime('12am'), 0);
  assert.equal(parseTime('12pm'), 12 * 60);
  assert.equal(parseTime('six in the evening'), 18 * 60);
  assert.equal(parseTime('six in the morning'), 6 * 60);
});

test('a bare hour means what a shop would mean', () => {
  // Nobody opens at seven in the evening or closes at five in the morning.
  assert.equal(parseTime('seven', 'open'), 7 * 60);
  assert.equal(parseTime('five', 'close'), 17 * 60);
  assert.equal(parseTime('three', 'close'), 15 * 60);
});

test('returns null rather than guessing when there is no time', () => {
  assert.equal(parseTime('we are closed'), null);
  assert.equal(parseTime('hello'), null);
});

test('formats a time the way it would be spoken', () => {
  assert.equal(formatMinutes(9 * 60), '9am');
  assert.equal(formatMinutes(17 * 60), '5pm');
  assert.equal(formatMinutes(12 * 60), '12pm');
  assert.equal(formatMinutes(0), '12am');
  assert.equal(formatMinutes(7 * 60 + 30), '7:30am');
});

// -------------------------------------------------------------------- days

test('understands the ways people group days', () => {
  assert.deepEqual(parseDays('weekdays'), ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']);
  assert.deepEqual(parseDays('weekends'), ['saturday', 'sunday']);
  assert.deepEqual(parseDays('every day'), ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
  assert.deepEqual(parseDays('mondays'), ['monday']);
  assert.deepEqual(parseDays('monday to thursday'), ['monday', 'tuesday', 'wednesday', 'thursday']);
});

test('a range that wraps the weekend still works', () => {
  assert.deepEqual(parseDays('friday to monday'), ['friday', 'saturday', 'sunday', 'monday']);
});

test('names days the way a person would say them back', () => {
  assert.equal(listDays(['monday']), 'Monday');
  assert.equal(listDays(['saturday', 'sunday']), 'Weekends');
  assert.equal(listDays(['monday', 'tuesday', 'wednesday', 'thursday', 'friday']), 'Weekdays');
  assert.equal(listDays(['monday', 'wednesday', 'friday']), 'Monday, Wednesday and Friday');
});

// ------------------------------------------------------------------ phones

test('takes a phone number spoken or typed', () => {
  assert.equal(parsePhone('the number is 512 555 0142'), '5125550142');
  assert.equal(parsePhone('five one two five five five oh one four two'), '5125550142');
  assert.equal(parsePhone('double four seven seven one two three four five six'), '447712345 6'.replace(' ', ''));
});

test('refuses something too short to be a number', () => {
  assert.equal(parsePhone('call us on five'), null);
});

// -------------------------------------------------------------------- urls

test('takes a website said out loud', () => {
  assert.equal(parseUrl('northsidecoffee dot test'), 'https://northsidecoffee.test');
  assert.equal(parseUrl('https://example.com/order'), 'https://example.com/order');
  assert.equal(parseUrl('nothing here'), null);
});

// ------------------------------------------------------------------- dates

test('resolves relative dates against the shop own date', () => {
  assert.equal(parseDate('today', TODAY), '2026-08-30');
  assert.equal(parseDate('tomorrow', TODAY), '2026-08-31');
  // 30 Aug 2026 is a Sunday, so the next Tuesday is 1 September.
  assert.equal(parseDate('on tuesday', TODAY), '2026-09-01');
});

test('knows the holidays people actually name', () => {
  assert.equal(parseDate('christmas eve', TODAY), '2026-12-24');
  assert.equal(parseDate('boxing day', TODAY), '2026-12-26');
});

test('rolls a passed holiday into next year', () => {
  const january = new Date('2027-01-05T12:00:00Z');
  assert.equal(parseDate('christmas day', january), '2027-12-25');
});

// ---------------------------------------------------------------- resolving

test('sets the week from one sentence', () => {
  const r = resolve('we open at seven on weekdays now and close at five', { today: TODAY });
  assert.equal(r.intent?.id, 'set-hours');
  assert.deepEqual(r.slots['days'], ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']);
  assert.equal(r.slots['open'], 7 * 60);
  assert.equal(r.slots['close'], 17 * 60);
  assert.deepEqual(r.missing, []);
  assert.match(r.readBack!, /Weekdays: 7am to 5pm/);
});

test('a closed day needs no times', () => {
  const r = resolve('we are closed mondays', { today: TODAY });
  assert.equal(r.intent?.id, 'set-hours');
  assert.equal(r.slots['closed'], true);
  assert.deepEqual(r.missing, []);
  assert.match(r.readBack!, /Monday: closed/);
});

test('holiday hours beat regular hours when a holiday is named', () => {
  const r = resolve('we shut at three on christmas eve', { today: TODAY });
  assert.equal(r.intent?.id, 'set-special-hours');
  assert.equal(r.slots['date'], '2026-12-24');
  assert.equal(r.slots['close'], 15 * 60);
  assert.match(r.readBack!, /2026-12-24/);
});

test('asks for what is missing instead of inventing it', () => {
  const r = resolve('change the opening hours', { today: TODAY });
  assert.equal(r.intent?.id, 'set-hours');
  assert.ok(r.missing.length > 0);
  assert.equal(r.readBack, null, 'nothing should be read back until it is complete');
});

test('reads a phone number back digit by digit', () => {
  const r = resolve('our new number is 512 555 0199', { today: TODAY });
  assert.equal(r.intent?.id, 'set-phone');
  assert.equal(r.slots['phone'], '5125550199');
  assert.match(r.readBack!, /5 1 2 5 5 5 0 1 9 9/);
});

test('closing for good is quoted back as hard to undo, and needs an exact yes', () => {
  const r = resolve('we have closed down', { today: TODAY, businessName: 'Northside Coffee' });
  assert.equal(r.intent?.id, 'close-permanently');
  assert.equal(r.intent?.confirmation, 'explain-cost');
  assert.match(r.readBack!, /Northside Coffee/);
  assert.match(r.readBack!, /hard to undo/i);
  assert.match(r.readBack!, /yes, permanently closed/);
});

test('a name change says the cost before it is done', () => {
  const r = resolve('we have changed our name to Northside Roasters', { today: TODAY });
  assert.equal(r.intent?.id, 'set-name');
  assert.equal(r.slots['name'], 'Northside Roasters');
  assert.match(r.readBack!, /Google reviews name changes/);
});

test('a reply is read back word for word before it goes out', () => {
  const r = resolve('reply to that review saying thank you, we are glad you enjoyed it', { today: TODAY });
  assert.equal(r.intent?.id, 'reply-to-review');
  assert.equal(r.slots['body'], 'thank you, we are glad you enjoyed it');
  assert.match(r.readBack!, /shall I send that/i);
});

test('an attribute is set without ceremony, and negation is heard', () => {
  const on = resolve('we have step-free access', { today: TODAY });
  assert.equal(on.intent?.id, 'set-attributes');
  assert.equal(on.slots['enable'], true);
  assert.equal(on.readBack, null, 'cheap to undo, so no confirmation');

  const off = resolve('we do not do delivery any more', { today: TODAY });
  assert.equal(off.intent?.id, 'set-attributes');
  assert.equal(off.slots['enable'], false);
});

test('a question about the business is recognised as a question, not an edit', () => {
  assert.equal(resolve('how did we do last month', { today: TODAY }).intent?.id, 'how-are-we-doing');
  assert.equal(resolve('what needs doing', { today: TODAY }).intent?.id, 'what-needs-me');
});

test('nonsense resolves to nothing rather than to something wrong', () => {
  const r = resolve('banana helicopter umbrella', { today: TODAY });
  if (r.intent) assert.ok(r.confidence < 0.6, `matched ${r.intent.id} too confidently`);
});

test('an empty utterance is not an instruction', () => {
  const r = resolve('', { today: TODAY });
  assert.equal(r.intent, null);
  assert.deepEqual(r.missing, ['what you would like to change']);
});

test('normalise strips punctuation and smart quotes', () => {
  assert.equal(normalise("We’re OPEN, at 9!"), "we're open at 9");
});

test('a complete resolution is more confident than an incomplete one', () => {
  const complete = resolve('open at nine and close at five on weekdays', { today: TODAY });
  const partial = resolve('change the opening hours', { today: TODAY });
  assert.ok(complete.confidence > partial.confidence);
});

// ------------------------------------------------------------ model fallback

test('the model is left alone when the rules already got there', async () => {
  let called = 0;
  const r = await resolveWithFallback(
    'we open at seven on weekdays and close at five',
    { today: TODAY },
    async () => { called++; return null; },
  );
  assert.equal(called, 0, 'a confident, complete match must not cost a round trip');
  assert.equal(r.intent?.id, 'set-hours');
});

test('the model is asked when the rules did not get there', async () => {
  let asked = '';
  const r = await resolveWithFallback(
    'sort out the christmas week for me',
    { today: TODAY },
    async (utterance) => {
      asked = utterance;
      return { intentId: 'set-special-hours', slots: { date: '2026-12-25', closed: true }, readBack: 'Closed on Christmas Day. Shall I set that?' };
    },
  );
  assert.equal(asked, 'sort out the christmas week for me');
  assert.equal(r.intent?.id, 'set-special-hours');
  assert.equal(r.slots['closed'], true);
});

test('a model cannot invent an intent that is not in the catalogue', async () => {
  const r = await resolveWithFallback(
    'do something clever',
    { today: TODAY },
    async () => ({ intentId: 'delete-everything', slots: {} }),
  );
  assert.notEqual(r.intent?.id, 'delete-everything');
});

test('a model that is down does not take the feature with it', async () => {
  const r = await resolveWithFallback(
    'we open at seven on weekdays and close at five',
    { today: TODAY },
    async () => { throw new Error('offline'); },
  );
  assert.equal(r.intent?.id, 'set-hours');
});

test('a guess is never fully confident, so it still gets confirmed', async () => {
  const r = await resolveWithFallback(
    'shut the whole of christmas week',
    { today: TODAY },
    async () => ({ intentId: 'set-special-hours', slots: { date: '2026-12-25', closed: true }, readBack: 'Closed on Christmas Day?' }),
  );
  assert.ok(r.confidence < 1);
  assert.equal(r.intent?.confirmation, 'read-back', 'the level comes from the catalogue, not the model');
});

test('needsFallback is true exactly when the rules fell short', () => {
  assert.equal(needsFallback(resolve('we open at seven on weekdays and close at five', { today: TODAY })), false);
  assert.equal(needsFallback(resolve('change the opening hours', { today: TODAY })), true);
  assert.equal(needsFallback(resolve('banana helicopter umbrella', { today: TODAY })), true);
});
