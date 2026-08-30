import { test } from 'node:test';
import assert from 'node:assert/strict';
import { can, assignableRoles, ROLE_RANK } from './permissions.ts';

test('site managers handle content but never business information', () => {
  assert.equal(can('site_manager', 'reply_to_reviews'), true);
  assert.equal(can('site_manager', 'manage_posts'), true);
  assert.equal(can('site_manager', 'manage_photos'), true);
  assert.equal(can('site_manager', 'answer_questions'), true);
  assert.equal(can('site_manager', 'view_insights'), true);
  assert.equal(can('site_manager', 'edit_business_info'), false);
  assert.equal(can('site_manager', 'manage_hours'), false);
  assert.equal(can('site_manager', 'manage_members'), false);
});

test('managers edit the listing but cannot manage people', () => {
  assert.equal(can('manager', 'edit_business_info'), true);
  assert.equal(can('manager', 'manage_products'), true);
  assert.equal(can('manager', 'manage_bookings'), true);
  assert.equal(can('manager', 'manage_verification'), true);
  assert.equal(can('manager', 'manage_members'), false);
  assert.equal(can('manager', 'delete_location'), false);
});

test('only the primary owner transfers ownership', () => {
  assert.equal(can('owner', 'manage_members'), true);
  assert.equal(can('owner', 'delete_location'), true);
  assert.equal(can('owner', 'transfer_ownership'), false);
  assert.equal(can('primary_owner', 'transfer_ownership'), true);
});

test('no role means no access at all', () => {
  assert.equal(can(null, 'view_dashboard'), false);
  assert.equal(can(undefined, 'reply_to_reviews'), false);
});

test('nobody can grant a role above their own', () => {
  assert.deepEqual(assignableRoles('owner'), ['owner', 'manager', 'site_manager']);
  assert.deepEqual(assignableRoles('manager'), ['manager', 'site_manager']);
  assert.deepEqual(assignableRoles('site_manager'), ['site_manager']);
  assert.deepEqual(assignableRoles(null), []);
});

test('rank ordering matches the database role_rank()', () => {
  assert.ok(ROLE_RANK.primary_owner > ROLE_RANK.owner);
  assert.ok(ROLE_RANK.owner > ROLE_RANK.manager);
  assert.ok(ROLE_RANK.manager > ROLE_RANK.site_manager);
});
