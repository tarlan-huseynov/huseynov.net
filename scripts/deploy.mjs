#!/usr/bin/env node
/**
 * Publishes a built artifact to S3 and invalidates CloudFront.
 *
 * Correctness rules this implements:
 *  - Deploy a built artifact, never the repository root.
 *  - Assets first, HTML last, so a visitor never gets HTML referencing an
 *    asset that has not landed yet.
 *  - Explicit Content-Type and Cache-Control per file.
 *  - An explicit manifest. Cleanup only ever considers keys this site owns
 *    and that a previous manifest claimed; the bucket holds unrelated
 *    objects and must never see `sync --delete`.
 *  - A newer release already in the bucket is not overwritten by an older
 *    commit arriving late.
 *
 * Rollout on S3 is not atomic. Old assets are retained, so pages keep
 * working through the window; this does not claim atomic deployment.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { createHash } from 'node:crypto';

const DIST = 'dist';
const BUCKET = requireEnv('S3_BUCKET');
const DISTRIBUTION = requireEnv('CLOUDFRONT_DISTRIBUTION_ID');
const PREFIX = (process.env.S3_PREFIX ?? '').replace(/^\/+|\/+$/g, '');
// DEPLOY_SHA, not GITHUB_SHA: GITHUB_* names are reserved by Actions and a
// workflow `env:` block cannot override them, so a rollback to an older
// commit would otherwise stamp the version marker with main's HEAD.
const SHA = process.env.DEPLOY_SHA ?? process.env.GITHUB_SHA ?? 'local';
const RUN_ID = process.env.GITHUB_RUN_ID ?? '0';
const DRY = process.argv.includes('--dry-run');

function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

const aws = (args) => execFileSync('aws', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

/** Hashed assets are immutable. Anything a visitor navigates to revalidates. */
function cacheControl(key) {
  if (key.startsWith('_astro/') || /\.[0-9a-zA-Z_-]{8,}\.(js|css|woff2?)$/.test(key)) {
    return 'public, max-age=31536000, immutable';
  }
  if (key.startsWith('images/')) return 'public, max-age=604800';
  if (key.endsWith('.html')) return 'public, max-age=0, must-revalidate';
  return 'public, max-age=300, must-revalidate';
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

const s3key = (k) => (PREFIX ? `${PREFIX}/${k}` : k);

function main() {
  const files = walk(DIST).map((p) => {
    const key = relative(DIST, p).split('\\').join('/');
    const body = readFileSync(p);
    return {
      path: p,
      key,
      size: body.length,
      sha256: createHash('sha256').update(body).digest('hex'),
      contentType: TYPES[extname(key).toLowerCase()] ?? 'application/octet-stream',
      cacheControl: cacheControl(key),
    };
  });

  if (!files.some((f) => f.key === 'index.html')) {
    throw new Error('dist/index.html is missing: refusing to deploy an artifact with no homepage');
  }

  // ---- Staleness guard ---------------------------------------------------
  let previous = null;
  try {
    previous = JSON.parse(aws(['s3', 'cp', `s3://${BUCKET}/${s3key('deploy-manifest.json')}`, '-']));
  } catch { /* first deploy */ }

  if (previous?.runId && Number(previous.runId) > Number(RUN_ID)) {
    console.error(`Refusing to deploy: the bucket holds run ${previous.runId}, newer than this run ${RUN_ID}.`);
    process.exitCode = 1;
    return;
  }

  const manifest = {
    sha: SHA,
    runId: RUN_ID,
    builtAt: new Date().toISOString(),
    files: files.map(({ key, sha256, size }) => ({ key, sha256, size })),
  };

  // Only keys this deploy owns are ever candidates for removal.
  const previousKeys = new Set((previous?.files ?? []).map((f) => f.key));
  const currentKeys = new Set(files.map((f) => f.key));
  const stale = [...previousKeys].filter((k) => !currentKeys.has(k));

  const changed = files.filter((f) => {
    const prev = (previous?.files ?? []).find((p) => p.key === f.key);
    return !prev || prev.sha256 !== f.sha256;
  });

  console.log(`artifact: ${files.length} files, ${changed.length} changed, ${stale.length} stale`);
  if (DRY) {
    for (const f of changed) console.log(`  would upload ${f.key} (${f.contentType}; ${f.cacheControl})`);
    for (const k of stale) console.log(`  would retain-then-remove ${k}`);
    return;
  }

  // ---- Assets first, HTML last ------------------------------------------
  const assets = changed.filter((f) => !f.key.endsWith('.html') && f.key !== 'version.json');
  const pages = changed.filter((f) => f.key.endsWith('.html') || f.key === 'version.json');

  const upload = (f) => {
    aws(['s3', 'cp', f.path, `s3://${BUCKET}/${s3key(f.key)}`,
         '--content-type', f.contentType,
         '--cache-control', f.cacheControl,
         '--only-show-errors']);
    console.log(`  ↑ ${f.key}`);
  };

  console.log('uploading assets...');
  for (const f of assets) upload(f);
  console.log('uploading pages...');
  for (const f of pages) upload(f);

  // Version marker: non-sensitive, for verifying what is live.
  const version = { sha: SHA, runId: RUN_ID, builtAt: manifest.builtAt };
  writeFileSync('/tmp/version.json', JSON.stringify(version));
  aws(['s3', 'cp', '/tmp/version.json', `s3://${BUCKET}/${s3key('version.json')}`,
       '--content-type', 'application/json; charset=utf-8',
       '--cache-control', 'public, max-age=60, must-revalidate', '--only-show-errors']);

  writeFileSync('/tmp/deploy-manifest.json', JSON.stringify(manifest, null, 2));
  aws(['s3', 'cp', '/tmp/deploy-manifest.json', `s3://${BUCKET}/${s3key('deploy-manifest.json')}`,
       '--content-type', 'application/json; charset=utf-8',
       '--cache-control', 'no-store', '--only-show-errors']);

  // Stale objects are removed only after the new release is fully in place.
  for (const k of stale) {
    aws(['s3', 'rm', `s3://${BUCKET}/${s3key(k)}`, '--only-show-errors']);
    console.log(`  ✕ ${k}`);
  }

  // ---- Targeted invalidation --------------------------------------------
  const paths = new Set(['/', '/index.html', '/version.json']);
  for (const f of pages) paths.add(`/${f.key}`);
  for (const k of stale) paths.add(`/${k}`);
  if (assets.some((a) => a.key.startsWith('images/'))) paths.add('/images/*');

  const list = [...paths];
  const out = JSON.parse(aws(['cloudfront', 'create-invalidation',
    '--distribution-id', DISTRIBUTION,
    '--paths', ...list]));
  console.log(`invalidation ${out.Invalidation.Id} for ${list.length} path(s)`);
  writeFileSync('/tmp/invalidation-id.txt', out.Invalidation.Id);
}

try { main(); } catch (err) {
  console.error('Deploy failed:', err.message);
  process.exitCode = 1;
}
