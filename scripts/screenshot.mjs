import { chromium } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://127.0.0.1:3000';
const shots = JSON.parse(process.argv[2]);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
for (const s of shots) {
  const ctx = await browser.newContext({
    viewport: { width: s.w ?? 1280, height: s.h ?? 900 },
    deviceScaleFactor: 2,
    colorScheme: s.dark ? 'dark' : 'light',
    ...(s.storageState ? { storageState: s.storageState } : {}),
  });
  // Anything not served by the app is blocked, so shots are deterministic and
  // do not hang on an unreachable third party.
  await ctx.route('**/*', (route) => {
    const url = route.request().url();
    return url.startsWith(BASE) ? route.continue() : route.abort();
  });
  const page = await ctx.newPage();
  await page.goto(BASE + s.path, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(s.wait ?? 1200);
  await page.screenshot({ path: s.out, fullPage: s.full ?? false });
  console.log('shot', s.out);
  await ctx.close();
}
await browser.close();
