#!/usr/bin/env node
// Run from the repo root with the app served on :3000 and the local stack up.
/**
 * The visitor side: every action a customer can take, end to end, checked
 * against the database rather than against the page that submitted it.
 */
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';

const BASE = 'http://127.0.0.1:3000';
const SLUG = 'northside-coffee-congress-ave';
const CAFE = '44444444-0000-4000-8000-000000000001';

const psql = (sql) =>
  execFileSync('psql', [
    '-h', `${process.cwd()}/.local-stack/socket`, '-p', '5433', '-U', 'postgres', '-d', 'gbp', '-At', '-c', sql,
  ], { encoding: 'utf8' }).trim();

// Everyone in the seed has already reviewed the cafe, and one review per person
// is enforced, so this run signs up its own throwaway account. That exercises
// the sign-up path too.
const STAMP = Date.now();
const EMAIL = `e2e-${STAMP}@example.test`;
const PASSWORD = 'password123';

function reset() {
  psql(`delete from messages where body like '%e2e-marker%'`);
  psql(`delete from suggested_edits where comment like '%e2e-marker%'`);
  psql(`delete from questions where body like '%e2e-marker%'`);
  psql(`delete from reviews where body like '%e2e-marker%'`);
  psql(`delete from auth.users where email like 'e2e-%@example.test'`);
}
reset();
process.on('exit', reset);

let visitorId = '';

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const results = [];
const ok = (name, cond, detail = '') => {
  results.push(cond);
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ' -- ' + detail}`);
};

async function session(email, password = 'password123') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  if (email) {
    await page.goto(`${BASE}/signin`, { waitUntil: 'domcontentloaded' });
    await page.fill('#email', email);
    await page.fill('#password', password);
    await Promise.all([page.waitForURL(/dashboard/, { timeout: 20000 }), page.click('button[type=submit]')]);
  }
  return { ctx, page };
}

async function signUp(email, name) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup`, { waitUntil: 'domcontentloaded' });
  await page.fill('#name', name);
  await page.fill('#email', email);
  await page.fill('#password', PASSWORD);
  await Promise.all([page.waitForURL(/dashboard/, { timeout: 25000 }), page.click('button[type=submit]')]);
  return { ctx, page };
}

console.log('\npages that used to 404');
{
  const ctx = await browser.newContext();
  await ctx.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  for (const [path, expect] of [
    [`/place/${SLUG}/suggest`, 'Suggest an edit'],
    ['/saved', 'Sign in'],
    ['/account', 'Sign in'],
  ]) {
    const res = await page.goto(BASE + path, { waitUntil: 'domcontentloaded' });
    const body = await page.innerText('body').catch(() => '');
    ok(`${path} loads`, (res?.status() ?? 0) < 400 && body.includes(expect), `status ${res?.status()}`);
  }
  await ctx.close();
}

console.log('\nthe review request short link');
{
  const code = psql(`select review_request_code from locations where id = '${CAFE}'`);
  const ctx = await browser.newContext();
  await ctx.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/r/${code}`, { waitUntil: 'domcontentloaded' });
  ok('short link opens the profile with the review box', page.url().includes(`/place/${SLUG}`) && page.url().includes('review=1'), page.url());
  await ctx.close();
}

console.log('\na brand-new visitor');
{
  const { ctx, page } = await signUp(EMAIL, 'E2E Visitor');
  visitorId = psql(`select id from auth.users where email = '${EMAIL}'`);
  ok('sign-up creates an account and a profile',
    visitorId.length === 36 && psql(`select count(*) from profiles where id = '${visitorId}'`) === '1', visitorId);

  // --- write a review
  await page.goto(`${BASE}/place/${SLUG}?tab=reviews&review=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  await page.click('button[aria-label="4 stars"]');
  await page.fill('#review-body', 'Much better this time, the filter was hot. e2e-marker');
  await page.click('button:has-text("Post review")');
  await page.waitForTimeout(2000);
  ok('review is written to the database',
    psql(`select count(*) from reviews where author_id='${visitorId}' and location_id='${CAFE}' and body like '%e2e-marker%'`) === '1');
  ok('the rating rollup moved',
    Number(psql(`select rating_count from locations where id='${CAFE}'`)) === 4);

  // --- ask a question
  await page.goto(`${BASE}/place/${SLUG}?tab=questions`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.fill('#question-body', 'Do you do decaf on the espresso machine? e2e-marker');
  await page.click('button:has-text("Ask")');
  await page.waitForTimeout(1800);
  ok('question is saved', psql(`select count(*) from questions where author_id='${visitorId}' and body like '%e2e-marker%'`) === '1');

  // --- message the business
  await page.goto(`${BASE}/place/${SLUG}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.fill('#message-body', 'Are you open on the bank holiday? e2e-marker');
  await page.click('button:has-text("Send message")');
  await page.waitForTimeout(1800);
  ok('message reaches the business inbox',
    Number(psql(`select count(*) from messages m join conversations c on c.id=m.conversation_id where c.location_id='${CAFE}' and m.body like '%e2e-marker%'`)) >= 1);

  // --- suggest an edit
  await page.goto(`${BASE}/place/${SLUG}/suggest`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.fill('#se-proposed', '+1 512-555-0199');
  await page.fill('#se-comment', 'The number on the door differs. e2e-marker');
  await page.click('button:has-text("Send suggestion")');
  await page.waitForTimeout(1800);
  ok('suggested edit reaches the owner',
    psql(`select count(*) from suggested_edits where suggested_by='${visitorId}' and comment like '%e2e-marker%'`) === '1');

  // --- save a place
  await page.goto(`${BASE}/place/${SLUG}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.click('button:has-text("Save")');
  await page.waitForTimeout(1500);
  await page.goto(`${BASE}/saved`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const saved = await page.innerText('body');
  ok('saved place appears on the saved list', saved.includes('Northside Coffee'), saved.slice(0, 120));

  // --- account page
  await page.goto(`${BASE}/account`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const account = await page.innerText('body');
  ok('account shows the contribution', account.includes('Your reviews') && account.includes('Northside Coffee'));

  await ctx.close();
}

console.log('\nthe owner sees what the customer did');
{
  const { ctx, page } = await session('maya@northsidecoffee.test');
  await page.goto(`${BASE}/dashboard/${CAFE}/info?tab=basics`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const info = await page.innerText('body');
  ok('suggested edit is on the dashboard', info.includes('Customers suggested edits'));

  await page.goto(`${BASE}/dashboard/${CAFE}/reviews?filter=unreplied`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const reviews = await page.innerText('body');
  ok('new review is in the reply queue', reviews.includes('e2e-marker'));
  await ctx.close();
}

console.log('\nadding a business');
{
  const { ctx, page } = await session('jordan@example.test');
  await page.goto(`${BASE}/dashboard/new`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);

  // Step 1: a name that collides with a seeded business, to force the duplicate check.
  await page.fill('#w-name', 'Northside Coffee');
  await page.selectOption('#w-category', { index: 2 });
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(300);
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(300);
  await page.fill('#w-address', '900 E 6th St');
  await page.fill('#w-city', 'Austin');
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(300);
  await page.fill('#w-phone', '+1 512-555-0900');
  await page.click('button:has-text("Create business")');
  await page.waitForTimeout(2500);

  const dupBody = await page.innerText('body');
  ok('duplicate detection offers the existing listing', dupBody.includes('Is this your business?'), dupBody.slice(0, 150));

  await page.click('button:has-text("Create a new listing anyway")');
  await page.waitForURL(/\/dashboard\/[0-9a-f-]{36}\/info/, { timeout: 20000 }).catch(() => {});
  ok('a new listing is created and lands on its info screen', /\/dashboard\/[0-9a-f-]{36}\/info/.test(page.url()), page.url());
  ok('it starts as a draft',
    psql(`select status from locations where name='Northside Coffee' and address_line1='900 E 6th St'`) === 'draft');
  ok('it got default hours',
    Number(psql(`select count(*) from business_hours bh join locations l on l.id=bh.location_id where l.address_line1='900 E 6th St'`)) === 5);

  await ctx.close();
  psql(`delete from locations where address_line1 = '900 E 6th St'`);
  psql(`delete from accounts where created_by='22222222-0000-4000-8000-000000000004' and name='Northside Coffee'`);
}

await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} public checks passed`);
if (failed) process.exit(1);
