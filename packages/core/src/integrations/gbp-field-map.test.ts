import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GBP_FIELD_MAP, mappingFor, mappingsForSection, isPushable, maskFor, localOnly, coverage,
} from './gbp-field-map.js';
import { INTENTS, intent, intentsFor, reachesGoogle } from './intents.js';
import { DASHBOARD_SECTIONS } from '../sections.js';
import { can, ROLE_RANK } from '../permissions.js';
import type { MemberRole } from '../permissions.js';

test('every mapping is keyed uniquely', () => {
  const seen = new Set<string>();
  for (const m of GBP_FIELD_MAP) {
    assert.ok(!seen.has(m.source), `duplicate mapping for ${m.source}`);
    seen.add(m.source);
  }
});

test('every mapping names a section that exists', () => {
  const ids = new Set(DASHBOARD_SECTIONS.map((s) => s.id || 'overview'));
  for (const m of GBP_FIELD_MAP) {
    assert.ok(ids.has(m.section), `${m.source} points at unknown section '${m.section}'`);
  }
});

test('a pushable field carries a mask, and an unpushable one does not claim to', () => {
  for (const m of GBP_FIELD_MAP) {
    if (m.access === 'local' || m.access === 'ui-only') {
      assert.equal(m.mask, null, `${m.source} is not on Google but names a mask`);
      assert.equal(m.api, 'none', `${m.source} is not on Google but names an API`);
    }
    if (m.mask !== null) {
      assert.notEqual(m.api, 'none', `${m.source} has a mask but no API`);
    }
  }
});

test('a field with no API is honestly marked as ours', () => {
  for (const m of GBP_FIELD_MAP) {
    if (m.api === 'none') {
      assert.ok(m.access === 'local' || m.access === 'ui-only', `${m.source} has no API but claims '${m.access}'`);
    }
  }
});

test('mappingFor finds a field, and misses cleanly', () => {
  assert.equal(mappingFor('locations.primary_phone')?.mask, 'phoneNumbers.primaryPhone');
  assert.equal(mappingFor('locations.nonexistent'), undefined);
});

test('isPushable tells the truth about what reaches Google', () => {
  assert.equal(isPushable('locations.primary_phone'), true);
  assert.equal(isPushable('products'), false);
  assert.equal(isPushable('conversations / messages'), false);
  assert.equal(isPushable('locations.latitude'), false, 'Google geocodes the pin itself');
});

test('overlapping address fields collapse to one mask token', () => {
  const mask = maskFor([
    'locations.address_line1', 'locations.locality', 'locations.postal_code',
  ]);
  assert.equal(mask, 'storefrontAddress');
});

test('maskFor drops fields that cannot be pushed', () => {
  assert.equal(maskFor(['products', 'conversations / messages']), '');
  assert.equal(maskFor(['locations.name', 'products']), 'title');
});

test('maskFor sorts, so the same change always sends the same mask', () => {
  const a = maskFor(['locations.name', 'locations.website_url']);
  const b = maskFor(['locations.website_url', 'locations.name']);
  assert.equal(a, b);
  assert.equal(a, 'title,websiteUri');
});

test('the things Google will never show are listed, not hidden', () => {
  const ours = localOnly().map((m) => m.source);
  for (const expected of ['products', 'conversations / messages', 'menus / menu_sections / menu_items']) {
    assert.ok(ours.includes(expected), `${expected} should be flagged as ours alone`);
  }
});

test('coverage adds up', () => {
  const c = coverage();
  assert.equal(c.push + c.pull + c.createOnly + c.uiOnly + c.local, c.total);
  assert.ok(c.push > 0 && c.local > 0);
});

test('every section with editable fields is represented', () => {
  for (const section of ['info', 'reviews', 'questions', 'posts', 'photos', 'verification', 'users']) {
    assert.ok(mappingsForSection(section).length > 0, `no mapping covers '${section}'`);
  }
});

// --------------------------------------------------------------------- intents

test('every intent targets fields the map knows about', () => {
  for (const i of INTENTS) {
    assert.ok(i.targets.length > 0, `${i.id} targets nothing`);
    for (const t of i.targets) {
      assert.ok(mappingFor(t), `${i.id} targets unmapped field '${t}'`);
    }
  }
});

test('every intent has an example somebody would actually say', () => {
  for (const i of INTENTS) {
    assert.ok(i.utterances.length > 0, `${i.id} has no utterances`);
  }
});

test('intent ids are unique', () => {
  const seen = new Set<string>();
  for (const i of INTENTS) {
    assert.ok(!seen.has(i.id), `duplicate intent ${i.id}`);
    seen.add(i.id);
  }
});

test('anything expensive to undo is confirmed before it is done', () => {
  for (const id of ['set-name', 'set-address', 'close-temporarily', 'close-permanently']) {
    assert.equal(intent(id)?.confirmation, 'explain-cost', `${id} must explain what it costs first`);
  }
  for (const id of ['reply-to-review', 'answer-question', 'publish-post']) {
    assert.equal(intent(id)?.confirmation, 'read-back', `${id} is public — read it back`);
  }
});

test('a site manager is offered only what they may actually do', () => {
  const offered = intentsFor((c) => can('site_manager', c)).map((i) => i.id);
  assert.ok(offered.includes('reply-to-review'));
  assert.ok(!offered.includes('set-name'), 'a site manager cannot rename the business');
  assert.ok(!offered.includes('invite-person'), 'a site manager cannot grant access');
});

test('an owner is offered more than a site manager', () => {
  const owner = intentsFor((c) => can('owner', c)).length;
  const site = intentsFor((c) => can('site_manager', c)).length;
  assert.ok(owner > site, `owner ${owner} should exceed site manager ${site}`);
  assert.ok(ROLE_RANK['owner' as MemberRole] > ROLE_RANK['site_manager' as MemberRole]);
});

test('the agent can say whether an instruction reaches Google', () => {
  assert.equal(reachesGoogle(intent('set-phone')!), true);
  assert.equal(reachesGoogle(intent('update-products')!), false);
  assert.equal(reachesGoogle(intent('confirm-booking')!), false);
});

test('local-only intents warn that they stop here', () => {
  for (const i of INTENTS) {
    if (!reachesGoogle(i) && i.done !== '') {
      assert.ok(i.caution, `${i.id} does not reach Google and should say so`);
    }
  }
});
