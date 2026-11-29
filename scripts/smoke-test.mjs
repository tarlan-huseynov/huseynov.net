#!/usr/bin/env node
/**
 * Checks the built artifact actually contains what the site promises,
 * including with JavaScript unavailable: this parses raw HTML, so anything
 * it finds is server-rendered.
 */
const base = process.argv[2] ?? 'http://127.0.0.1:4321';

const checks = [];
const check = (name, fn) => checks.push({ name, fn });

const get = async (path) => {
  const res = await fetch(`${base}${path}`);
  return { status: res.status, body: await res.text(), headers: res.headers };
};

check('homepage returns 200', async () => {
  const r = await get('/');
  if (r.status !== 200) throw new Error(`got ${r.status}`);
});

check('exactly one h1', async () => {
  const { body } = await get('/');
  const n = (body.match(/<h1[\s>]/g) ?? []).length;
  if (n !== 1) throw new Error(`found ${n} h1 elements`);
});

check('title and meta description present', async () => {
  const { body } = await get('/');
  if (!/<title>[^<]{10,}<\/title>/.test(body)) throw new Error('missing title');
  if (!/name="description" content="[^"]{30,}"/.test(body)) throw new Error('missing description');
});

check('canonical url present', async () => {
  const { body } = await get('/');
  if (!body.includes('rel="canonical"')) throw new Error('missing canonical');
});

check('events render without JavaScript', async () => {
  const { body } = await get('/');
  const n = (body.match(/class="[^"]*\bentry\b/g) ?? []).length;
  if (n < 10) throw new Error(`only ${n} event entries in the HTML`);
});

check('every event links to a source', async () => {
  const { body } = await get('/');
  const n = (body.match(/entry__source/g) ?? []).length;
  if (n < 10) throw new Error(`only ${n} source links`);
});

check('credentials render without JavaScript', async () => {
  const { body } = await get('/');
  const n = (body.match(/class="cred"/g) ?? []).length;
  if (n < 15) throw new Error(`only ${n} credentials in the HTML`);
});

check('credential badge artwork is self-hosted', async () => {
  const { body } = await get('/');
  if (body.includes('images.credly.com')) {
    throw new Error('badge artwork is still hotlinked from credly.com');
  }
});

check('contact email present', async () => {
  const { body } = await get('/');
  if (!body.includes('mailto:tarlan@huseynov.net')) throw new Error('missing contact email');
});

check('person structured data is valid json', async () => {
  const { body } = await get('/');
  const m = body.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
  if (!m) throw new Error('missing JSON-LD');
  const data = JSON.parse(m[1]);
  if (data['@type'] !== 'Person') throw new Error('JSON-LD is not a Person');
});

check('404 page exists', async () => {
  const r = await get('/404.html');
  if (r.status !== 200) throw new Error(`got ${r.status}`);
  if (!r.body.includes('noindex')) throw new Error('404 page is not noindex');
});

check('no draft content leaked into the build', async () => {
  const { body } = await get('/');
  if (/TechFront/i.test(body)) throw new Error('unverified TechFront event is in the build');
  if (/Olympic record|PHP5 certification/i.test(body)) {
    throw new Error('fictional placeholder content from the old site is in the build');
  }
});

check('sitemap and robots exist, and robots points at a real sitemap', async () => {
  const robots = await get('/robots.txt');
  if (robots.status !== 200) throw new Error('robots.txt missing');
  const m = robots.body.match(/^Sitemap:\s*(\S+)/m);
  if (!m) throw new Error('robots.txt declares no sitemap');
  const path = new URL(m[1]).pathname;
  const sm = await get(path);
  if (sm.status !== 200) throw new Error(`robots.txt points at ${path}, which returns ${sm.status}`);
});

// The previous site's deep links must keep landing somewhere meaningful.
check('legacy anchors from the previous site are preserved', async () => {
  const { body } = await get('/');
  for (const id of ['about', 'experiences', 'skills', 'achievements']) {
    if (!body.includes(`id="${id}"`)) throw new Error(`legacy anchor #${id} is missing`);
  }
});

// The owner does not want em dashes anywhere on the site. They creep back in
// through synced provider data and through generated metadata, so this fails
// the build rather than relying on anyone noticing. En dashes are left alone:
// they carry AWS's own certification names and date ranges.
check('no em dashes anywhere on the site', async () => {
  for (const path of ['/', '/404.html']) {
    const { body } = await get(path);
    if (body.includes('\u2014')) {
      const where = body.split('\u2014').slice(0, -1)
        .map((seg) => seg.slice(-45).replace(/\s+/g, ' ')).slice(0, 3);
      throw new Error(`em dash on ${path} after: ${where.map((w) => `"…${w}"`).join(', ')}`);
    }
  }
});

const run = async () => {
  let failed = 0;
  for (const { name, fn } of checks) {
    try { await fn(); console.log(`  ok   ${name}`); }
    catch (e) { console.error(`  FAIL ${name}: ${e.message}`); failed += 1; }
  }
  console.log(`\n${checks.length - failed}/${checks.length} smoke checks passed`);
  if (failed) process.exitCode = 1;
};
run();
