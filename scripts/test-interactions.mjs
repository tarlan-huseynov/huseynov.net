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
  // The profile above is persistent (so runs do not litter the disk with new
  // ones), which means its HTTP cache survives between runs and will happily
  // serve the PREVIOUS build. That turns this suite into a false green: it
  // validated a stale page and passed against markup that was deliberately
  // broken. Never test through the cache.
  await page.setCacheEnabled(false);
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

  // Event artwork: every thumbnail must actually decode, and must carry
  // width/height so fifteen lazy images cannot shift the layout.
  const art = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('.entry__thumb img')];
    imgs.forEach((i) => { i.loading = 'eager'; });
    await Promise.all(imgs.map((i) => i.complete ? null : i.decode().catch(() => {})));
    return {
      count: imgs.length,
      broken: imgs.filter((i) => !i.naturalWidth).length,
      unsized: imgs.filter((i) => !i.getAttribute('width') || !i.getAttribute('height')).length,
      lazy: imgs.filter((i) => i.dataset.wasLazy === '1').length,
      overflowing: imgs.filter((i) => {
        const cell = i.closest('.entry__meta');
        return cell && i.getBoundingClientRect().width > cell.getBoundingClientRect().width + 1;
      }).length,
    };
  });
  check('every event carries cached artwork', art.count >= 15, `${art.count} thumbnails`);
  check('no event thumbnail is broken', art.broken === 0, `${art.broken} failed to decode`);
  check('thumbnails declare width and height', art.unsized === 0, `${art.unsized} missing dimensions`);
  check('thumbnails stay inside their column', art.overflowing === 0, `${art.overflowing} overflowing`);

  // Filtering must hide the artwork with its row, not leave orphans behind.
  await page.evaluate(() => document.querySelector('[data-filter-role="Moderator"]')?.click());
  await new Promise((r) => setTimeout(r, 150));
  const orphan = await page.evaluate(() =>
    [...document.querySelectorAll('.entry__thumb')]
      .filter((f) => f.getBoundingClientRect().height > 0 && f.closest('.entry').hidden).length);
  check('hidden rows hide their artwork too', orphan === 0, `${orphan} orphaned thumbnails`);
  await page.evaluate(() => document.querySelector('[data-filter-role="all"]')?.click());
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} interaction checks passed`);
if (failed.length) process.exitCode = 1;
