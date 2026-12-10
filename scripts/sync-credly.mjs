#!/usr/bin/env node
/**
 * Credly credential sync.
 *
 * TWO ROUTES, DELIBERATELY:
 *
 * 1. Primary: the public earner badge listing at
 *    /users/<id>/badges?page=&page_size=. This is NOT a documented, supported
 *    Credly API. It is the endpoint the public profile page calls, it needs no
 *    credentials and returns only badges already public, but it can change or
 *    disappear without notice. It is isolated in readProfileListing() so the
 *    blast radius of that happening is one function.
 *
 * 2. Fallback: Credly's documented Open Badges v2 assertion endpoint, resolved
 *    per badge id from the curated fallback list. Slower and only covers known
 *    ids, but it is a published standard.
 *
 * If the primary route fails, the fallback runs. If both fail, the previous
 * records are kept and the run reports degraded health. The collection is
 * never emptied by a provider outage.
 *
 * Only public badges are read. No credential, cookie or token is ever sent.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { guardedFetch } from './lib/fetch-guard.mjs';

const ALLOWED_HOSTS = ['www.credly.com'];
const OBI = 'https://www.credly.com/api/v1/obi/v2';
const OUT = new URL('../src/content/data/credentials.json', import.meta.url);
const HEALTH = new URL('../src/content/data/sync-health.json', import.meta.url);
const CONF = new URL('./credly-badge-ids.json', import.meta.url);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, attempt = 0) {
  try {
    const { buffer } = await guardedFetch(url, {
      allowedHosts: ALLOWED_HOSTS,
      accept: 'application/json',
    });
    return JSON.parse(buffer.toString('utf8'));
  } catch (err) {
    if (err.status === 404) throw err;
    if (attempt >= 2) throw err;
    await sleep(600 * 2 ** attempt);
    return getJson(url, attempt + 1);
  }
}

/** Faithful to the provider. No expiry recorded is NOT the same as valid. */
function deriveStatus(expiresAt, issuedAt) {
  if (!issuedAt) return 'unknown';
  if (!expiresAt) return 'unknown';
  return new Date(expiresAt).getTime() > Date.now() ? 'active' : 'expired';
}

function validate(r) {
  const p = [];
  if (!/^[0-9a-f-]{36}$/i.test(r.id)) p.push('id is not a uuid');
  if (!r.name || r.name.length < 2) p.push('missing name');
  if (!r.issuer) p.push('missing issuer');
  if (!r.verificationUrl?.startsWith('https://')) p.push('bad verificationUrl');
  if (!['active', 'expired', 'unknown'].includes(r.status)) p.push('bad status');
  return p;
}

/** ---- ADAPTER: undocumented profile listing. Fragile by design. -------- */
async function readProfileListing(earner) {
  const records = [];
  let page = 1;
  let totalPages = 1;
  do {
    const url = `https://www.credly.com/users/${encodeURIComponent(earner.userId)}/badges?page=${page}&page_size=48`;
    const body = await getJson(url);
    if (!body || !Array.isArray(body.data)) {
      throw new Error('Profile listing returned an unexpected shape');
    }
    totalPages = Number(body.metadata?.total_pages ?? 1) || 1;
    for (const b of body.data) {
      const t = b.badge_template ?? {};
      // Only real certifications reach the credential grid. Training and
      // experience badges are a different kind of record and are not
      // promoted into certifications (CLAUDE.md section 2).
      if (t.type_category !== 'Certification') continue;
      if (b.public === false || b.is_private_badge === true) continue;
      records.push({
        id: b.id,
        name: t.name ?? null,
        issuer: t.issuer?.entities?.[0]?.entity?.name
          ?? b.issuer?.entities?.[0]?.entity?.name
          ?? 'Unknown issuer',
        image: t.image_url ?? t.image?.url ?? null,
        issuedAt: b.issued_at_date ?? null,
        expiresAt: b.expires_at_date ?? null,
        status: deriveStatus(b.expires_at_date, b.issued_at_date),
        verificationUrl: `https://www.credly.com/badges/${b.id}`,
        source: 'credly-profile-listing',
        typeCategory: t.type_category ?? null,
      });
    }
    page += 1;
  } while (page <= totalPages && page <= 10);
  if (records.length === 0) throw new Error('Profile listing returned zero certifications');
  return records;
}

/** ---- Documented Open Badges v2 route, used when the adapter fails. ---- */
async function readOpenBadges(ids) {
  const out = [];
  const failures = [];
  for (const id of ids) {
    try {
      const a = await getJson(`${OBI}/badge_assertions/${id}`);
      const bc = await getJson(a.badge);
      const issuer = typeof bc.issuer === 'string' ? await getJson(bc.issuer) : bc.issuer;
      out.push({
        id,
        name: bc.name ?? null,
        issuer: issuer?.name ?? 'Unknown issuer',
        image: typeof bc.image === 'string' ? bc.image : bc.image?.id ?? null,
        issuedAt: a.issuedOn ? a.issuedOn.slice(0, 10) : null,
        expiresAt: a.expires ? a.expires.slice(0, 10) : null,
        status: deriveStatus(a.expires, a.issuedOn),
        verificationUrl: `https://www.credly.com/badges/${id}`,
        source: 'credly-obi-v2',
        typeCategory: null,
      });
    } catch (err) {
      failures.push({ id, reason: err.message });
    }
  }
  return { out, failures };
}

async function readJsonOr(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')); } catch { return fallback; }
}

/** The fields the Credly sync owns, and the only ones worth a new timestamp. */
const OWNED = ['name', 'issuer', 'issuedAt', 'expiresAt', 'status',
               'verificationUrl', 'source', 'typeCategory'];

function sameCredential(a, b) {
  return OWNED.every((k) => (a[k] ?? null) === (b[k] ?? null));
}

async function main() {
  const conf = JSON.parse(await readFile(CONF, 'utf8'));
  const excluded = new Set(Object.keys(conf.excludeFromCertifications ?? {}));
  const previous = await readJsonOr(OUT, []);
  const byId = new Map(previous.map((c) => [c.id, c]));
  const now = new Date().toISOString();

  let incoming = [];
  let route = null;
  const failures = [];

  try {
    incoming = await readProfileListing(conf.earner);
    route = 'credly-profile-listing';
  } catch (err) {
    failures.push({ id: 'profile-listing', reason: err.message });
    console.warn(`Profile listing unavailable (${err.message}); falling back to Open Badges v2.`);
    const fb = await readOpenBadges(conf.fallbackBadgeIds ?? []);
    incoming = fb.out;
    failures.push(...fb.failures);
    route = incoming.length ? 'credly-obi-v2' : null;
  }

  let fresh = 0;
  const seen = new Set();
  for (const rec of incoming) {
    if (excluded.has(rec.name)) continue;          // recognition, not a certification
    const key = `${rec.name}|${rec.issuedAt}`;
    if (seen.has(key)) continue;                    // provider can return duplicates
    seen.add(key);
    const problems = validate(rec);
    if (problems.length) {
      failures.push({ id: rec.id, reason: `validation failed: ${problems.join('; ')}` });
      continue;                                     // invalid never replaces good
    }
    // Keep the previous timestamp when nothing about the credential actually
    // changed. Stamping `now` unconditionally rewrote all 20 records on every
    // run, so the daily refresh produced a pull request whose entire diff was
    // timestamps. A review that is always noise stops being a review.
    //
    // Only the fields this sync owns are compared. `image` and `imageSource`
    // are deliberately excluded: cache-badge-images.mjs rewrites `image` to
    // the local cached path afterwards, so an incoming record never matches
    // the stored one on those, and comparing them would defeat the check.
    const prev = byId.get(rec.id);
    byId.set(rec.id, {
      ...rec,
      lastSyncedAt: prev && sameCredential(prev, rec) ? prev.lastSyncedAt : now,
      publicationStatus: 'published',
    });
    fresh += 1;
  }

  const records = [...byId.values()].sort((a, b) =>
    (b.issuedAt ?? '').localeCompare(a.issuedAt ?? '') || a.name.localeCompare(b.name));

  if (records.length === 0) {
    console.error('Refusing to write an empty credential collection.');
    for (const f of failures) console.error(`  ${f.id}: ${f.reason}`);
    process.exitCode = 1;
    return;
  }

  const prevHealth = await readJsonOr(HEALTH, {});
  const health = {
    lastAttemptAt: now,
    lastSuccessAt: fresh > 0 ? now : prevHealth.lastSuccessAt ?? null,
    route,
    refreshed: fresh,
    total: records.length,
    servedFromCache: records.length - fresh,
    degraded: failures.length > 0 || fresh === 0,
    failures,
  };

  await writeFile(OUT, `${JSON.stringify(records, null, 2)}\n`);
  await writeFile(HEALTH, `${JSON.stringify(health, null, 2)}\n`);

  console.log(`credentials: ${records.length} via ${route} (refreshed ${fresh}, cached ${records.length - fresh})`);
  const counts = records.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
  console.log('status:', JSON.stringify(counts));
  if (failures.length) {
    console.warn(`DEGRADED: ${failures.length} issue(s)`);
    for (const f of failures) console.warn(`  ${f.id}: ${f.reason}`);
  }
}

main().catch((err) => {
  console.error('Sync aborted:', err.message);
  process.exitCode = 1;
});
