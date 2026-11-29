#!/usr/bin/env node
/**
 * Browser-level regression tests.
 *
 * These exist because two bugs shipped that no static check could catch:
 *   1. The event filters set the `hidden` attribute correctly, but `.entry`
 *      declares `display: grid`, which beats the UA's `[hidden]` rule. The
 *      counter said "4 of 15 shown" while all 15 rows stayed visible.
 *   2. The hero portrait shrank to its content width and left a large dead
 *      area beside the copy.
 *
 * Both are only visible once a real browser lays the page out.
 */
import puppeteer from 'puppeteer-core';

const BASE = process.argv[2] ?? 'http://127.0.0.1:4321';
const CHROME = process.env.CHROME_PATH
  ?? ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser']
      .find((p) => { try { return require('node:fs').existsSync(p); } catch { return false; } });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
         '--user-data-dir=/tmp/huseynov-test-profile'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 60000 });

  const visibleRows = () => page.evaluate(() =>
    [...document.querySelectorAll('[data-ledger] .entry')].filter((e) => e.offsetParent !== null).length);

  const total = await visibleRows();
  check('all events visible initially', total >= 10, `${total} rows`);

  const clickRole = async (role) => {
    await page.evaluate((r) => document.querySelector(`[data-filter-role="${r}"]`)?.click(), role);
    await new Promise((r) => setTimeout(r, 300));
  };

  // The regression that shipped: filtering must actually hide rows.
  await clickRole('Speaker');
  const speakerRows = await visibleRows();
  check('role filter hides non-matching rows', speakerRows > 0 && speakerRows < total,
        `${speakerRows} of ${total}`);

  const allRolesMatch = await page.evaluate(() =>
    [...document.querySelectorAll('[data-ledger] .entry')]
      .filter((e) => e.offsetParent !== null)
      .every((e) => (e.getAttribute('data-roles') ?? '').split('|').includes('Speaker')));
  check('every visible row actually matches the filter', allRolesMatch);

  const pressed = await page.evaluate(() =>
    document.querySelector('[data-filter-role="Speaker"]')?.getAttribute('aria-pressed'));
  check('selected filter exposes aria-pressed', pressed === 'true', `aria-pressed=${pressed}`);

  const search = await page.evaluate(() => location.search);
  check('filter state syncs to the URL', search.includes('role=Speaker'), search);

  await clickRole('all');
  check('clearing the filter restores every row', (await visibleRows()) === total);

  // The hero portrait must fill its column rather than shrink to content.
  const hero = await page.evaluate(() => {
    const f = document.querySelector('.hero__portrait');
    const t = document.querySelector('.hero__type');
    if (!f || !t) return null;
    const fb = f.getBoundingClientRect(), tb = t.getBoundingClientRect();
    return { figW: fb.width, figH: fb.height, textH: tb.height };
  });
  check('hero portrait fills a reasonable share of its column', hero && hero.figW > 360,
        hero ? `${Math.round(hero.figW)}px wide` : 'not found');
  check('hero portrait height tracks the copy column', hero && (hero.textH - hero.figH) < 80,
        hero ? `${Math.round(hero.textH - hero.figH)}px difference` : 'not found');

  // Every event title must be a working link.
  const titles = await page.evaluate(() =>
    [...document.querySelectorAll('.entry__title a')].map((a) => a.href).filter(Boolean).length);
  check('event and article titles are links', titles >= 20, `${titles} linked titles`);
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} interaction checks passed`);
if (failed.length) process.exitCode = 1;
