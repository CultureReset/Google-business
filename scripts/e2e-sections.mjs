#!/usr/bin/env node
// Run from the repo root with the app served on :3000 and the local stack up.
/**
 * Signs in as a real seeded owner and walks every dashboard section, failing on
 * any server error, error boundary, or console exception. This is the check
 * that the private side works end to end, not just that it compiles.
 */
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3000';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
await ctx.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));

const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(String(e)));

// ---- sign in as the seeded primary owner
await page.goto(`${BASE}/signin`, { waitUntil: 'domcontentloaded' });
await page.fill('#email', 'maya@northsidecoffee.test');
await page.fill('#password', 'password123');
await Promise.all([page.waitForURL(/dashboard/, { timeout: 20000 }), page.click('button[type=submit]')]);
console.log('signed in ->', page.url());

// An owner with several listings lands on the picker; follow the first one.
let locationId = page.url().match(/dashboard\/([0-9a-f-]{36})/)?.[1];
if (!locationId) {
  const hrefs = await page.$$eval('a[href^="/dashboard/"]', (as) => as.map((a) => a.getAttribute('href') ?? ''));
  locationId = hrefs.map((h) => h.match(/dashboard\/([0-9a-f-]{36})$/)?.[1]).find(Boolean);
  console.log('picker -> first listing', locationId);
}
if (!locationId) {
  console.log('FAIL: could not reach a location dashboard');
  process.exit(1);
}

// Sub-tabs and editors that live inside a section rather than at its root.
const EDITORS = [
  ['info?tab=basics', 'Additional categories'],
  ['info?tab=contact', 'Social profiles'],
  ['info?tab=hours', 'Special hours'],
  ['info?tab=attributes', 'Only what I have turned on'],
  ['info?tab=advanced', 'Review request link'],
  ['messages?tab=settings', 'Saved replies'],
  ['bookings?tab=capacity', 'Staff and resources'],
  ['notifications?tab=preferences', 'What reaches me'],
  ['products', 'Collections'],
  ['locations', 'Groups'],
  ['settings', 'Ownership and removal'],
  ['photos', 'Drag photos here'],
];

const SECTIONS = [
  ['', 'Needs you today|Nothing needs you'],
  ['performance', 'Total views'],
  ['reviews', 'Waiting on you'],
  ['messages', 'Messages'],
  ['questions', 'Questions & answers'],
  ['bookings', 'Bookings'],
  ['posts', 'Live now'],
  ['photos', 'Photos'],
  ['info', 'Name and description'],
  ['products', 'Your products'],
  ['services', 'Your services'],
  ['menu', 'Menu'],
  ['locations', 'Locations'],
  ['users', 'What each role can do'],
  ['verification', 'Verification'],
  ['notifications', 'Notifications'],
  ['activity', 'Activity log'],
  ['settings', 'This listing'],
];

let pass = 0;
const failures = [];

for (const [path, expect] of SECTIONS) {
  const url = `${BASE}/dashboard/${locationId}${path ? '/' + path : ''}`;
  const before = consoleErrors.length;
  const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(500);
  const body = await page.innerText('body').catch(() => '');
  const status = res?.status() ?? 0;

  const problems = [];
  if (status >= 400) problems.push(`HTTP ${status}`);
  if (/Application error|Internal Server Error|This page could not be found/i.test(body)) problems.push('error page');
  if (!new RegExp(expect, 'i').test(body)) problems.push(`missing expected content: ${expect}`);
  const newErrors = consoleErrors.slice(before).filter((e) => !/favicon|404/.test(e));
  if (newErrors.length) problems.push(`console: ${newErrors[0].slice(0, 100)}`);

  if (problems.length) {
    failures.push(`${path || 'home'}: ${problems.join('; ')}`);
    console.log(`  FAIL /${path || ''} -> ${problems.join('; ')}`);
  } else {
    pass++;
    console.log(`  ok   /${path || '(home)'}`);
  }
}

console.log(`\n${pass}/${SECTIONS.length} dashboard sections OK`);

console.log('\neditors');
let editorPass = 0;
for (const [path, expect] of EDITORS) {
  await page.goto(`${BASE}/dashboard/${locationId}/${path}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(350);
  const body = await page.innerText('body').catch(() => '');
  if (body.includes(expect)) {
    editorPass++;
    console.log(`  ok   ${path}`);
  } else {
    failures.push(`${path}: missing ${expect}`);
    console.log(`  FAIL ${path} -> missing ${expect}`);
  }
}
console.log(`\n${editorPass}/${EDITORS.length} editors OK`);
await browser.close();
if (failures.length) process.exit(1);
