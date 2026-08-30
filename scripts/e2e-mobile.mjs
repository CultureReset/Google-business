#!/usr/bin/env node
/**
 * Every screen of the Android app, opened in a real browser.
 *
 * React Native Web renders the same component tree the phone does, from the same
 * source and the same @gbp/core queries, against the same local backend. It does
 * not prove native gestures or the camera — nothing in a browser can — but it
 * does prove what usually breaks: that every route resolves, every screen
 * fetches without throwing, and the right things are on it. "Scoped out and
 * working" is otherwise just a claim.
 *
 * Run from the repo root with the local stack up:
 *   pnpm --filter @gbp/mobile exec expo export --platform web
 *   node scripts/e2e-mobile.mjs
 */
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const DIST = join(process.cwd(), 'apps', 'mobile', 'dist');
const PORT = 3100;
const BASE = `http://127.0.0.1:${PORT}`;

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('No web build. Run: pnpm --filter @gbp/mobile exec expo export --platform web');
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.ttf': 'font/ttf',
};

// The app is a single-page export, so every unknown path is the app itself.
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let file = join(DIST, path);
  if (!existsSync(file) || path === '/' || path.endsWith('/')) file = join(DIST, 'index.html');
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({
  // A Pixel-sized window, so anything that only fits on a tablet fails here.
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2.625,
  isMobile: true,
  hasTouch: true,
});
const page = await ctx.newPage();

const results = [];
const ok = (name, cond, detail = '') => {
  results.push({ name, pass: !!cond, detail });
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ' -- ' + String(detail).slice(0, 180).replace(/\s+/g, ' ')}`);
};

// A screen that throws during render shows the Expo error overlay; a screen that
// throws in a query usually renders empty. Both are failures worth catching.
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push(e.message));

async function open(path, { settle = 1400 } = {}) {
  consoleErrors.length = 0;
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(settle);
  return page.innerText('body');
}

console.log('\nsigning in');
{
  await open('/signin');
  // React Native Web does not surface placeholders on every field, so the two
  // inputs are addressed by position, as they appear on the screen.
  await page.locator('input').nth(0).fill('maya@northsidecoffee.test');
  await page.locator('input').nth(1).fill('password123');
  await page.getByText(/^Sign in$/).last().click();
  await page.waitForTimeout(3000);
  const body = await page.innerText('body');
  ok('sign-in lands on the business', /Northside Coffee/i.test(body), body.slice(0, 200));
}

console.log('\nthe four tabs');
const TABS = [
  ['/', /Northside Coffee/i, 'Home'],
  ['/reviews', /review/i, 'Reviews'],
  ['/messages', /message|inbox|conversation/i, 'Messages'],
  ['/posts', /post|update|offer/i, 'Posts'],
  ['/more', /Account|Signed in as/i, 'More'],
];
for (const [path, expected, label] of TABS) {
  const body = await open(path);
  ok(`${label} renders`, expected.test(body), body.slice(0, 200));
  ok(`${label} throws nothing`, consoleErrors.length === 0, consoleErrors[0] ?? '');
}

console.log('\nevery screen behind More');
const SCREENS = [
  ['/performance', /views|impressions|performance|last/i, 'Performance'],
  ['/photos', /photo/i, 'Photos'],
  ['/questions', /question/i, 'Questions'],
  ['/bookings', /booking|appointment/i, 'Bookings'],
  ['/info', /basics|name|address|hours/i, 'Business information'],
  ['/catalogue', /product|service|menu/i, 'Catalogue'],
  ['/products', /product/i, 'Products'],
  ['/services', /service/i, 'Services'],
  ['/menu', /menu/i, 'Menu'],
  ['/locations', /location|business/i, 'Locations'],
  ['/users', /user|people|role|owner|manager/i, 'Users'],
  ['/verification', /verif/i, 'Verification'],
  ['/notifications', /notification|nothing/i, 'Notifications'],
  ['/activity', /activity|change|nothing/i, 'Activity'],
  ['/settings', /setting|message|away|reply/i, 'Settings'],
  ['/voice', /say|speak|type/i, 'Voice'],
];
for (const [path, expected, label] of SCREENS) {
  const body = await open(path);
  ok(`${label} renders`, expected.test(body), body.slice(0, 200));
  ok(`${label} throws nothing`, consoleErrors.length === 0, consoleErrors[0] ?? '');
}

console.log('\nthe voice loop, end to end');
{
  await open('/voice');
  // Something cheap: no confirmation, straight through.
  await page.locator('input').last().fill('what needs doing');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2500);
  let body = await page.innerText('body');
  ok('a question is answered without confirmation', /reply|waiting|nothing is waiting|review|question|booking/i.test(body), body.slice(0, 300));

  // Something a customer would see: read back, and nothing written yet.
  await open('/voice');
  await page.locator('input').last().fill('we open at seven on weekdays and close at five');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1800);
  body = await page.innerText('body');
  ok('an hours change is read back before it is done', /Weekdays: 7am to 5pm/i.test(body), body.slice(0, 300));
  ok('it says whether the change reaches Google', /goes to Google/i.test(body), body.slice(0, 300));
  ok('it offers a yes and a no', /Yes, do it/i.test(body) && /\bNo\b/.test(body), body.slice(0, 300));

  // Saying no must leave the listing alone.
  await page.getByText(/^No$/).first().click();
  await page.waitForTimeout(1200);
  body = await page.innerText('body');
  ok('declining changes nothing', /Cancelled/i.test(body), body.slice(0, 300));
}

console.log('\nclosing down is treated as dangerous');
{
  await open('/voice');
  await page.locator('input').last().fill('we have closed down');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1800);
  const body = await page.innerText('body');
  ok('it explains the cost first', /hard to undo/i.test(body), body.slice(0, 300));
  ok('it asks for an exact phrase', /yes, permanently closed/i.test(body), body.slice(0, 300));
}

console.log('\nscreens land on something, and nothing hides under the tab bar');
{
  // Opening on a filter with nothing in it reads as "there is nothing here",
  // which is wrong when there is content one tap away.
  let body = await open('/questions');
  ok('Q&A opens on a filter that has questions in it',
    !/Nothing waiting/i.test(body) || /\(0\)[\s\S]*All \(0\)/.test(body), body.slice(0, 220));

  // The cafe genuinely has no bookings, so its empty state is the right screen.
  // What must not happen is an empty state while the count says otherwise.
  body = await open('/bookings');
  const emptyBookings = /Nothing booked/i.test(body);
  const zeroUpcoming = /Upcoming \(0\)/.test(body);
  ok('Bookings never shows an empty state while it claims to have some',
    !emptyBookings || zeroUpcoming, body.slice(0, 220));

  // The tab bar floats over the content, so a list has to be able to scroll
  // clear of it or its last row is unreachable.
  await open('/more');
  const reachable = await page.evaluate(() => {
    const scroller = [...document.querySelectorAll('div')]
      .find((el) => el.scrollHeight > el.clientHeight + 40);
    if (!scroller) return true;
    scroller.scrollTop = scroller.scrollHeight;
    return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 2;
  });
  ok('More scrolls all the way to its last row', reachable, 'the bottom of the list cannot be reached');
  await page.waitForTimeout(400);
  const bottom = await page.innerText('body');
  ok('the last row on More is Sign out', /Sign out/i.test(bottom), bottom.slice(-200));
}

console.log('\nan account that does have bookings shows them');
{
  await open('/more');
  await page.getByText(/^Sign out$/).first().click();
  await page.waitForTimeout(2500);
  await page.goto(`${BASE}/signin`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.locator('input').nth(0).fill('sam@riverstonedental.test');
  await page.locator('input').nth(1).fill('password123');
  await page.getByText(/^Sign in$/).last().click();
  await page.waitForTimeout(3000);

  const body = await open('/bookings');
  ok('the dental practice sees its bookings', !/Nothing booked/i.test(body), body.slice(0, 220));
  ok('each one can be acted on', /confirm|decline|completed|no.show|requested/i.test(body), body.slice(0, 220));
}

console.log('\nnothing spills off a phone-sized screen');
{
  for (const path of ['/', '/performance', '/info', '/reviews', '/voice']) {
    await open(path, { settle: 1200 });
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`${path} does not scroll sideways`, overflow <= 1, `overflows by ${overflow}px`);
  }
}

await browser.close();
server.close();

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} mobile checks passed`);
if (failed.length) process.exit(1);
