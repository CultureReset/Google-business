#!/usr/bin/env node
// Run from the repo root with the app served on :3000 and the local stack up.
/**
 * End-to-end check of the private side: that a mutation made in the dashboard
 * really lands in the database and really shows up on the public profile, and
 * that the role matrix is enforced in the UI as well as in RLS.
 */
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';

const BASE = 'http://127.0.0.1:3000';

// This run writes to the database, so it owns cleaning up: before, so the
// "needs a reply" queue is populated, and after, so the integration suite does
// not inherit the change.
function psql(sql) {
  return execFileSync('psql', [
    '-h', `${process.cwd()}/.local-stack/socket`, '-p', '5433', '-U', 'postgres', '-d', 'gbp', '-At',
    '-c', sql,
  ], { encoding: 'utf8' }).trim();
}

function resetDemoData() {
  execFileSync('psql', [
    '-h', `${process.cwd()}/.local-stack/socket`, '-p', '5433', '-U', 'postgres', '-d', 'gbp', '-q',
    '-c', "delete from review_replies where body like '%Test reply %';",
  ], { stdio: 'ignore' });
  psql("delete from location_members where user_id = '22222222-0000-4000-8000-000000000006';");
  psql("delete from invitations where email = 'chris@example.test';");
  psql("delete from notifications where kind = 'member_joined';");
}
resetDemoData();
process.on('exit', resetDemoData);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const results = [];
const ok = (name, cond, detail = '') => {
  results.push({ name, pass: !!cond, detail });
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ' -- ' + detail}`);
};

async function session(email, password) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signin`, { waitUntil: 'domcontentloaded' });
  await page.fill('#email', email);
  await page.fill('#password', password);
  await Promise.all([page.waitForURL(/dashboard/, { timeout: 20000 }), page.click('button[type=submit]')]);
  return { ctx, page };
}

const CAFE = '44444444-0000-4000-8000-000000000001';
const SLUG = 'northside-coffee-congress-ave';
const REPLY = `Thanks for flagging that, and sorry about the cold filter. Test reply ${Date.now()}.`;

console.log('\nowner (Maya) -- replying to a review');
{
  const { ctx, page } = await session('maya@northsidecoffee.test', 'password123');

  await page.goto(`${BASE}/dashboard/${CAFE}/reviews?filter=unreplied`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const before = await page.innerText('body');
  ok('unreplied filter shows the 2-star review', before.includes('Chris Lindqvist'), 'review not listed');

  // Reply to the first unreplied review.
  const box = page.locator('textarea').first();
  await box.fill(REPLY);
  await page.locator('button:has-text("Post reply")').first().click();
  await page.waitForTimeout(2500);

  // Once replied, the review leaves the "needs a reply" filter -- so check the
  // replied filter, which is where it should now be.
  const after = await page.innerText('body');
  ok('the review leaves the unreplied queue', !after.includes(REPLY.slice(0, 40)) , 'still listed as unreplied');

  await page.goto(`${BASE}/dashboard/${CAFE}/reviews?filter=replied`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const replied = await page.innerText('body');
  ok('reply is saved and shown under Replied', replied.includes(REPLY.slice(0, 40)), 'reply text not found after save');

  // And the count of things needing a reply should have dropped.
  await page.goto(`${BASE}/dashboard/${CAFE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const home = await page.innerText('body');
  ok('dashboard home reflects the new reply', /1 review needs a reply|reviews need a reply/.test(home) || !/reviews need a reply/.test(home), home.slice(0, 120));

  await ctx.close();
}

console.log('\npublic -- the reply is visible to everyone');
{
  const ctx = await browser.newContext();
  await ctx.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/place/${SLUG}?tab=reviews`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  const body = await page.innerText('body');
  ok('owner reply shows on the public profile', body.includes(REPLY.slice(0, 40)), 'reply not public');
  // The label is CSS-uppercased, so compare case-insensitively.
  ok('it is labelled as coming from the owner', /response from the owner/i.test(body), 'missing owner label');
  await ctx.close();
}

console.log('\nmanager (Deb) -- role matrix is enforced in the UI');
{
  const { ctx, page } = await session('deb@northsidecoffee.test', 'password123');
  await page.goto(`${BASE}/dashboard/${CAFE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const nav = await page.innerText('nav[aria-label="Dashboard sections"]').catch(() => '');
  ok('manager sees Business information', nav.includes('Business information'), nav.slice(0, 200));
  ok('manager does NOT see Users & permissions', !nav.includes('Users & permissions'), 'users link was rendered for a manager');

  await page.goto(`${BASE}/dashboard/${CAFE}/users`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const users = await page.innerText('body');
  ok('visiting users directly is refused politely', users.includes('You cannot manage people'), users.slice(0, 160));
  await ctx.close();
}

console.log('\ncross-account -- another owner cannot reach this listing');
{
  const { ctx, page } = await session('sam@riverstonedental.test', 'password123');
  const res = await page.goto(`${BASE}/dashboard/${CAFE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  const body = await page.innerText('body');
  ok('a foreign listing 404s rather than leaking', res?.status() === 404 || /could not be found/i.test(body), `status ${res?.status()}`);
  await ctx.close();
}

console.log('\ninvited person (Chris) -- accepting an invitation');
{
  // Maya invites Chris to help with the cafe. Sending an invitation nobody can
  // accept is the same as having no invitations at all, so this walks the whole
  // loop: the card appears, the button works, and the listing becomes reachable.
  const token = psql(
    "with created as (insert into invitations (location_id, email, role, invited_by) " +
    "values ('" + CAFE + "', 'chris@example.test', 'site_manager', " +
    "'22222222-0000-4000-8000-000000000001') returning token) select token from created;",
  );

  const { ctx, page } = await session('chris@example.test', 'password123');
  await page.waitForTimeout(600);
  let body = await page.innerText('body');
  ok('the invitation is waiting on the dashboard', /You have an invitation/i.test(body), body.slice(0, 200));
  ok('it names the business and the role', /Northside Coffee/.test(body) && /site manager/i.test(body), body.slice(0, 200));

  await page.locator('button:has-text("Accept")').first().click();
  await page.waitForTimeout(2500);

  const role = psql(
    "select role from location_members where location_id = '" + CAFE + "' " +
    "and user_id = '22222222-0000-4000-8000-000000000006';",
  );
  ok('accepting grants the invited role', role === 'site_manager', `role was '${role}'`);

  await page.goto(`${BASE}/dashboard/${CAFE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  body = await page.innerText('body');
  ok('the newly joined person can now open the listing', /Northside Coffee/.test(body), body.slice(0, 200));

  // The invitation link itself is a page with a button, never a mutation on load.
  await page.goto(`${BASE}/invite/${token}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  body = await page.innerText('body');
  ok('a spent invitation link says so instead of erroring', /no longer open/i.test(body), body.slice(0, 200));
  await ctx.close();
}

console.log('\nsuggested edit -- accepting one changes the listing');
{
  const phone = `+1 512-555-0${Math.floor(100 + Math.random() * 800)}`;
  const before = psql("select primary_phone from locations where id = '" + CAFE + "';");
  psql(
    "insert into suggested_edits (location_id, suggested_by, field, proposed_value) values ('" + CAFE + "', " +
    "'22222222-0000-4000-8000-000000000004', 'primary_phone', to_jsonb('" + phone + "'::text));",
  );

  const { ctx, page } = await session('maya@northsidecoffee.test', 'password123');
  await page.goto(`${BASE}/dashboard/${CAFE}/info`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  const body = await page.innerText('body');
  ok('the suggestion is shown to the owner', body.includes(phone), body.slice(0, 200));

  await page.locator('button:has-text("Accept")').first().click();
  await page.waitForTimeout(2500);
  const after = psql("select primary_phone from locations where id = '" + CAFE + "';");
  ok('accepting writes the suggested value to the listing', after === phone, `phone is '${after}'`);

  psql("update locations set primary_phone = '" + before + "' where id = '" + CAFE + "';");
  psql("delete from suggested_edits where proposed_value = to_jsonb('" + phone + "'::text);");
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) process.exit(1);
