#!/usr/bin/env node
/**
 * Photographs every Android screen at Pixel size, light and dark, and stitches
 * each set into one contact sheet.
 *
 * The written spec says what each screen holds; this is the other half of the
 * answer, because "every layout, all angles" is a thing you look at. It runs the
 * same web export the browser suite drives, so what is pictured is what is
 * tested.
 *
 *   pnpm --filter @gbp/mobile exec expo export --platform web --output-dir dist
 *   node scripts/screenshot-mobile.mjs
 */
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const DIST = join(process.cwd(), 'apps', 'mobile', 'dist');
const OUT = join(process.cwd(), 'docs', 'screens');
const PORT = 3101;
const BASE = `http://127.0.0.1:${PORT}`;

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('No web build. Run: pnpm --filter @gbp/mobile exec expo export --platform web --output-dir dist');
  process.exit(1);
}
await mkdir(OUT, { recursive: true });

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.ttf': 'font/ttf',
};
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let file = join(DIST, path);
  if (!existsSync(file) || path === '/' || path.endsWith('/')) file = join(DIST, 'index.html');
  try {
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const SCREENS = [
  ['/', 'Home'],
  ['/voice', 'Say what you need'],
  ['/reviews', 'Reviews'],
  ['/messages', 'Messages'],
  ['/posts', 'Posts'],
  ['/more', 'More'],
  ['/performance', 'Performance'],
  ['/photos', 'Photos'],
  ['/questions', 'Questions & answers'],
  ['/bookings', 'Bookings'],
  ['/info', 'Business information'],
  ['/catalogue', 'Catalogue'],
  ['/locations', 'Locations'],
  ['/users', 'Users & permissions'],
  ['/verification', 'Verification'],
  ['/notifications', 'Notifications'],
  ['/activity', 'Activity'],
  ['/settings', 'Settings'],
];

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });

/** One pass over every screen in a single colour scheme. */
async function shoot(scheme) {
  const ctx = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: scheme,
  });
  const page = await ctx.newPage();

  await page.goto(`${BASE}/signin`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  await page.locator('input').nth(0).fill('maya@northsidecoffee.test');
  await page.locator('input').nth(1).fill('password123');
  await page.getByText(/^Sign in$/).last().click();
  await page.waitForTimeout(3500);

  const shots = [];
  for (const [path, label] of SCREENS) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1600);
    // The voice screen is worth showing mid-conversation, not empty.
    if (path === '/voice') {
      await page.locator('input').last().fill('we open at seven on weekdays and close at five');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(1800);
    }
    const file = join(OUT, `${scheme}-${path === '/' ? 'home' : path.slice(1)}.png`);
    await page.screenshot({ path: file });
    shots.push({ file, label });
    console.log(`  ${scheme}  ${label}`);
  }
  await ctx.close();
  return shots;
}

const sheets = {};
for (const scheme of ['light', 'dark']) sheets[scheme] = await shoot(scheme);

/**
 * The contact sheet. Built as an HTML page and screenshotted rather than
 * composited by hand: the browser is already here, and it lays out a grid of
 * captioned phones better than any image maths would.
 */
for (const scheme of ['light', 'dark']) {
  const shots = sheets[scheme];
  const ink = scheme === 'dark' ? '#eef2f6' : '#14181d';
  const paper = scheme === 'dark' ? '#0f1317' : '#f6f8fa';
  const line = scheme === 'dark' ? '#2a333d' : '#e3e7eb';

  const cells = await Promise.all(shots.map(async ({ file, label }) => {
    const data = (await readFile(file)).toString('base64');
    return `<figure><img src="data:image/png;base64,${data}" alt="${label}"><figcaption>${label}</figcaption></figure>`;
  }));

  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin:0; padding:40px; background:${paper}; color:${ink};
           font: 14px/1.4 system-ui, sans-serif; }
    h1 { font-size:22px; margin:0 0 4px; letter-spacing:-0.01em; }
    p.sub { margin:0 0 28px; opacity:0.6; }
    .grid { display:grid; grid-template-columns:repeat(6, 1fr); gap:26px 20px; }
    figure { margin:0; }
    img { width:100%; display:block; border-radius:10px; border:1px solid ${line}; }
    figcaption { margin-top:8px; font-size:12px; font-weight:600; opacity:0.75; }
  </style>
  <h1>Business Profile — Android, ${scheme}</h1>
  <p class="sub">${shots.length} screens at 412 × 915, the size of a Pixel.</p>
  <div class="grid">${cells.join('')}</div>`;

  const page = await (await browser.newContext({ viewport: { width: 2400, height: 1000 }, deviceScaleFactor: 1 })).newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  const sheet = join(OUT, `contact-sheet-${scheme}.png`);
  await page.screenshot({ path: sheet, fullPage: true });
  console.log(`  contact sheet: ${sheet}`);
}

await browser.close();
server.close();
console.log(`\n${SCREENS.length * 2} screenshots + 2 contact sheets in docs/screens`);
