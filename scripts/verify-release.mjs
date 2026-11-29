#!/usr/bin/env node
/**
 * Confirms the exact commit is live on the canonical domain after the
 * invalidation completes. Fails the deployment if production does not match.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const base = process.argv[2] ?? 'https://huseynov.net';
const expected = process.env.EXPECTED_SHA;
const dist = process.env.CLOUDFRONT_DISTRIBUTION_ID;

const aws = (a) => execFileSync('aws', a, { encoding: 'utf8' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // Wait for the invalidation this deploy created.
  try {
    const id = readFileSync('/tmp/invalidation-id.txt', 'utf8').trim();
    process.stdout.write(`waiting for invalidation ${id}`);
    for (let i = 0; i < 60; i += 1) {
      const out = JSON.parse(aws(['cloudfront', 'get-invalidation',
        '--distribution-id', dist, '--id', id]));
      if (out.Invalidation.Status === 'Completed') { console.log(' done'); break; }
      process.stdout.write('.');
      await sleep(5000);
    }
  } catch (e) {
    console.log(`\n(skipping invalidation wait: ${e.message})`);
  }

  const failures = [];

  const vres = await fetch(`${base}/version.json`, { cache: 'no-store' });
  const version = await vres.json();
  if (expected && version.sha !== expected) {
    failures.push(`version.json reports ${version.sha}, expected ${expected}`);
  } else {
    console.log(`version marker: ${version.sha}`);
  }

  const home = await fetch(base, { cache: 'no-store' });
  if (!home.ok) failures.push(`homepage returned ${home.status}`);
  const html = await home.text();
  if (!html.includes('Tarlan Huseynov')) failures.push('homepage is missing its own name');
  if (!html.includes('entry__source')) failures.push('community entries missing from production HTML');
  if (!html.includes('class="cred"')) failures.push('credentials missing from production HTML');

  // A missing page must look like one.
  const missing = await fetch(`${base}/this-page-does-not-exist-xyz`, { redirect: 'follow' });
  if (missing.status !== 404) failures.push(`unknown path returned ${missing.status}, expected 404`);

  // Canonical host.
  const www = await fetch('https://www.huseynov.net/', { redirect: 'manual' });
  if (www.status !== 301) {
    failures.push(`www did not redirect (got ${www.status})`);
  } else {
    console.log(`www redirects to ${www.headers.get('location')}`);
  }

  // Cache semantics.
  const cc = home.headers.get('cache-control') ?? '';
  if (!/max-age=0|must-revalidate|no-cache/.test(cc)) {
    failures.push(`homepage Cache-Control is "${cc}"; HTML must revalidate`);
  }

  if (failures.length) {
    console.error('\nRelease verification FAILED:');
    for (const f of failures) console.error(`  - ${f}`);
    process.exitCode = 1;
  } else {
    console.log('\nRelease verified on the canonical domain.');
  }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
