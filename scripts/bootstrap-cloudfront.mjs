#!/usr/bin/env node
/**
 * One-time, idempotent bootstrap of the EXISTING CloudFront distribution and
 * origin bucket. Run by an administrator, never by the deploy role.
 *
 * It is deliberately a script rather than Terraform: the distribution and
 * bucket predate this repository and serve live traffic, so importing them
 * would hand a future `terraform destroy` the power to delete the site.
 *
 * It writes a timestamped backup of the current distribution config before
 * changing anything. `--rollback <file>` restores one.
 *
 * Changes applied:
 *   1. S3 versioning on, so a bad release can be restored object by object.
 *   2. The router function on the default behaviour (www -> apex, /x -> /x.html).
 *   3. 403 and 404 from the origin mapped to /404.html with a 404 status.
 *   4. Split caching: HTML revalidates, /_astro/* and /images/* stay immutable.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';

const DIST = process.env.DISTRIBUTION_ID ?? 'EF9D46NNIFNJA';
const BUCKET = process.env.S3_BUCKET ?? 'tarlan-resume-webpage';
const ROUTER = process.env.ROUTER_FUNCTION_ARN
  ?? 'arn:aws:cloudfront::166733594871:function/huseynov-net-router';
const HTML_POLICY = process.env.HTML_CACHE_POLICY_ID ?? '63ac22b3-6c74-4bf1-bd5c-5b27b815cddb';
const CACHING_OPTIMIZED = '658327ea-f89d-4fab-a63d-7e88639e58f6'; // AWS managed
const BACKUP_DIR = 'private/cloudfront-backups';

const aws = (args) =>
  execFileSync('aws', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });

const assetBehavior = (pattern, originId) => ({
  PathPattern: pattern,
  TargetOriginId: originId,
  ViewerProtocolPolicy: 'redirect-to-https',
  AllowedMethods: {
    Quantity: 2, Items: ['HEAD', 'GET'],
    CachedMethods: { Quantity: 2, Items: ['HEAD', 'GET'] },
  },
  Compress: true,
  CachePolicyId: CACHING_OPTIMIZED,
  FunctionAssociations: { Quantity: 0 },
  LambdaFunctionAssociations: { Quantity: 0 },
  FieldLevelEncryptionId: '',
  SmoothStreaming: false,
});

function rollback(file) {
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  const live = JSON.parse(aws(['cloudfront', 'get-distribution-config', '--id', DIST]));
  writeFileSync('/tmp/rollback-config.json', JSON.stringify(saved.DistributionConfig));
  aws(['cloudfront', 'update-distribution', '--id', DIST,
       '--if-match', live.ETag,
       '--distribution-config', 'file:///tmp/rollback-config.json']);
  console.log(`Restored distribution config from ${file}`);
}

function main() {
  if (process.argv[2] === '--rollback') {
    const f = process.argv[3];
    if (!f) throw new Error('--rollback needs a backup file path');
    return rollback(f);
  }

  mkdirSync(BACKUP_DIR, { recursive: true });

  // ---- 1. Versioning -----------------------------------------------------
  const ver = JSON.parse(aws(['s3api', 'get-bucket-versioning', '--bucket', BUCKET]) || '{}');
  if (ver.Status === 'Enabled') {
    console.log('versioning: already enabled');
  } else {
    aws(['s3api', 'put-bucket-versioning', '--bucket', BUCKET,
         '--versioning-configuration', 'Status=Enabled']);
    console.log('versioning: enabled');
  }

  // ---- 2-4. Distribution -------------------------------------------------
  const current = JSON.parse(aws(['cloudfront', 'get-distribution-config', '--id', DIST]));
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = `${BACKUP_DIR}/${DIST}-${stamp}.json`;
  writeFileSync(backup, JSON.stringify(current, null, 2));
  console.log(`backup written: ${backup}`);

  const cfg = current.DistributionConfig;
  const originId = cfg.DefaultCacheBehavior.TargetOriginId;
  let changed = false;

  // Router function on the default behaviour.
  const fa = cfg.DefaultCacheBehavior.FunctionAssociations ?? { Quantity: 0 };
  const hasRouter = (fa.Items ?? []).some((i) => i.FunctionARN === ROUTER);
  if (!hasRouter) {
    cfg.DefaultCacheBehavior.FunctionAssociations = {
      Quantity: 1,
      Items: [{ FunctionARN: ROUTER, EventType: 'viewer-request' }],
    };
    changed = true;
    console.log('router function: attaching');
  } else {
    console.log('router function: already attached');
  }

  // HTML must revalidate.
  if (cfg.DefaultCacheBehavior.CachePolicyId !== HTML_POLICY) {
    cfg.DefaultCacheBehavior.CachePolicyId = HTML_POLICY;
    changed = true;
    console.log('default cache policy: switching to revalidating HTML policy');
  } else {
    console.log('default cache policy: already correct');
  }

  // Hashed assets stay immutable.
  const wanted = ['/_astro/*', '/images/*'];
  const existing = cfg.CacheBehaviors?.Items ?? [];
  const missing = wanted.filter((p) => !existing.some((b) => b.PathPattern === p));
  if (missing.length) {
    const items = [...existing, ...missing.map((p) => assetBehavior(p, originId))];
    cfg.CacheBehaviors = { Quantity: items.length, Items: items };
    changed = true;
    console.log(`asset cache behaviours: adding ${missing.join(', ')}`);
  } else {
    console.log('asset cache behaviours: already present');
  }

  // A missing page must look like a missing page.
  const errs = cfg.CustomErrorResponses?.Items ?? [];
  const wantErr = [403, 404];
  const missingErr = wantErr.filter((c) => !errs.some((e) => e.ErrorCode === c));
  if (missingErr.length) {
    const items = [...errs, ...missingErr.map((code) => ({
      ErrorCode: code,
      ResponsePagePath: '/404.html',
      ResponseCode: '404',
      ErrorCachingMinTTL: 10,
    }))];
    cfg.CustomErrorResponses = { Quantity: items.length, Items: items };
    changed = true;
    console.log(`custom error responses: adding ${missingErr.join(', ')}`);
  } else {
    console.log('custom error responses: already present');
  }

  if (!changed) {
    console.log('\nNothing to change. Distribution already bootstrapped.');
    return;
  }

  writeFileSync('/tmp/dist-config.json', JSON.stringify(cfg));
  aws(['cloudfront', 'update-distribution', '--id', DIST,
       '--if-match', current.ETag,
       '--distribution-config', 'file:///tmp/dist-config.json']);
  console.log(`\nDistribution updated. Roll back with:\n  node scripts/bootstrap-cloudfront.mjs --rollback ${backup}`);
}

try { main(); } catch (err) {
  console.error('Bootstrap failed:', err.message);
  process.exitCode = 1;
}
