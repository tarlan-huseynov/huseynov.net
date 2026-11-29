# Architecture

## Delivery path

```
commit to main
  → CI (validate, typecheck, build, axe, smoke tests)
  → Deploy workflow, only if CI passed for that exact commit
  → assume huseynov-net-gha-deploy via OIDC (no stored keys)
  → upload assets, then HTML, from an explicit manifest
  → targeted CloudFront invalidation
  → verify the exact SHA on https://huseynov.net
```

## AWS resources

| Resource | Identifier | Managed by |
|---|---|---|
| CloudFront distribution | `EF9D46NNIFNJA` | Pre-existing. Changed by `scripts/bootstrap-cloudfront.mjs`, not imported |
| Origin bucket | `tarlan-resume-webpage` (eu-central-1) | Pre-existing, OAC `EAL10TVQ2BHQL` |
| ACM certificate | `06ca2855-…` in us-east-1 | Pre-existing |
| Route 53 zone | `Z07715551U06LOJSODS0M` | Pre-existing, not touched by deploys |
| GitHub OIDC provider | `token.actions.githubusercontent.com` | **The awsbaku Terraform stack.** Read-only data source here |
| Deploy role | `huseynov-net-gha-deploy` | `infra/` (this repo) |
| Router function | `huseynov-net-router` | `infra/` (this repo) |
| HTML cache policy | `63ac22b3-…` | `infra/` (this repo) |

### Why the distribution is not in Terraform

The bucket and distribution predate this repository and serve live traffic.
Importing them would give a future `terraform destroy` in this project the
power to delete the website. Their in-place changes are applied by
`scripts/bootstrap-cloudfront.mjs`, which backs up the current configuration
to `private/cloudfront-backups/` before changing anything and supports
`--rollback <file>`.

The same reasoning applies more strongly to the OIDC provider: it is tagged
`Project=awsbaku, ManagedBy=terraform` and belongs to a different project.
Managing it here could break AWS User Group Baku's deployments.

## Trust boundary

The deploy role can be assumed only by:

```
repo:tarlan-huseynov/huseynov.net:ref:refs/heads/main
```

with audience `sts.amazonaws.com`. No wildcards, no fork pull requests, no
`repo:*`, no `pull_request` context.

Its permissions are:

- `s3:ListBucket` on the bucket
- `s3:GetObject`/`PutObject`/`DeleteObject`/`GetObjectVersion` on **only** the
  key patterns in `infra/variables.tf` → `site_prefixes`
- `cloudfront:CreateInvalidation`/`GetInvalidation` on **one** distribution

It cannot change IAM, DNS, bucket policies, distribution configuration, or
anything outside this site's own object keys. The bucket is shared with
unrelated objects, which is why the prefix list is narrow and why the deploy
script never runs `aws s3 sync --delete`.

## Caching

| Path | Cache-Control | CloudFront policy |
|---|---|---|
| `/_astro/*` (content-hashed) | `max-age=31536000, immutable` | CachingOptimized |
| `/images/*` | `max-age=604800` | CachingOptimized |
| `*.html` | `max-age=0, must-revalidate` | `huseynov-net-html` |
| `version.json`, `robots.txt` | `max-age=300, must-revalidate` | `huseynov-net-html` |

Before this project the distribution applied CachingOptimized to everything
and the objects carried no `Cache-Control` at all, so HTML was cached like an
asset.

## Routing

`infra/router.js` runs as a viewer-request CloudFront Function:

1. `www.huseynov.net` → 301 to the apex, preserving path and query. The two
   hosts previously served identical content at 200, which is duplicate
   content.
2. Extensionless paths → `.html`. The build emits `format: 'file'` and the S3
   REST origin has no directory index, so `/community` would otherwise return
   `AccessDenied`.

403 and 404 from the origin map to `/404.html` with a real 404 status. Before
this, an unknown URL returned a bare XML `AccessDenied`.

## Resilience

- The site is static HTML. It renders fully with JavaScript disabled; the only
  script on the page is the event filter, which enhances a list already
  present in the DOM.
- Fonts and badge artwork are self-hosted, so no third party is required to
  render the page.
- Builds run from cached content, so a Credly outage cannot block deploying an
  unrelated code change.
- S3 versioning is enabled, so an object-level restore is possible.

Rollout on S3 is **not atomic**. Assets upload before HTML and superseded
objects are retained until the new release is fully in place, which keeps
pages working through the window. This is not the same as atomic deployment
and is not claimed as such.
