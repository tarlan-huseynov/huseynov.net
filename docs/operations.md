# Operations

## Routine: publishing a change

1. Edit content or code on a branch.
2. Open a pull request. CI validates content, typechecks, builds, runs an axe
   audit and runs smoke tests. A fork PR runs all of this with no AWS access.
3. Merge to `main`. CI runs again, and the deploy workflow publishes that exact
   commit and verifies it on the canonical domain.

No AWS console access is required at any point.

## Redeploying or rolling back

The deploy workflow accepts a `workflow_dispatch` with a `sha` input:

```
Actions → Deploy → Run workflow → sha: <commit>
```

The job refuses any commit that is not an ancestor of `origin/main`, so it
cannot be pointed at arbitrary code. Roll back by dispatching the last known
good commit; it rebuilds and republishes that exact tree, then verifies it.

### If the deploy itself is broken

Restore directly from a workstation with admin credentials:

```bash
export AWS_PROFILE=tarlan
git checkout <known-good-sha>
npm ci && npm run build
S3_BUCKET=tarlan-resume-webpage \
CLOUDFRONT_DISTRIBUTION_ID=EF9D46NNIFNJA \
GITHUB_SHA=<known-good-sha> \
  node scripts/deploy.mjs
```

### Restoring the previous website entirely

`archived-static/site/` holds the previous site, byte-verified against the S3
ETags at capture time (`archived-static/backup-verification.json`).

```bash
aws s3 sync archived-static/site/ s3://tarlan-resume-webpage/ --profile tarlan
aws cloudfront create-invalidation --distribution-id EF9D46NNIFNJA --paths '/*'
```

### Reverting the infrastructure changes

```bash
node scripts/bootstrap-cloudfront.mjs --rollback \
  private/cloudfront-backups/EF9D46NNIFNJA-<timestamp>.json
```

This restores the distribution configuration exactly as it was before this
project touched it. S3 versioning stays on; disable it manually if you
genuinely want it off.

## Content refresh

`refresh-content.yml` runs daily at 04:17 UTC and on demand. It syncs Credly,
caches any new badge artwork, validates, confirms the site still builds, and
opens a PR. It does not push to `main`, so branch protection is respected and
the normal deploy path publishes the change after review.

**GitHub suspends scheduled workflows on repositories with no activity for 60
days.** If the schedule stops firing, re-enable it from the Actions tab, or
just run it manually. Manual refresh is always available via
`workflow_dispatch` or `npm run sync:credly` locally.

Sync health is recorded in `src/content/data/sync-health.json`. A degraded run
keeps the previous records and says which badges failed and why.

### Adding a new credential

New badges appear automatically while the profile-listing route works. If that
route breaks, add the badge's assertion ID to `fallbackBadgeIds` in
`scripts/credly-badge-ids.json` and the documented Open Badges route will pick
it up.

## Dependency upkeep

Dependabot opens weekly PRs for npm and GitHub Actions, and monthly for
Terraform. The Actions updates matter: every third-party action is pinned to a
full commit SHA, and pinning without updating is just stale pinning.

## Infrastructure state

`infra/` uses **local Terraform state**, which is not committed. The four
resources it manages are small and re-importable if the state is lost:

```bash
cd infra
terraform import aws_iam_role.deploy huseynov-net-gha-deploy
terraform import aws_iam_role_policy.deploy huseynov-net-gha-deploy:huseynov-net-deploy
terraform import aws_cloudfront_function.router huseynov-net-router
terraform import aws_cloudfront_cache_policy.html <policy-id>
```

Move to a remote backend if more than one person will run it.

## Known limitations

- Rollout is not atomic; see `docs/architecture.md`.
- The Credly profile-listing route is undocumented and may break without
  notice. The documented fallback and the cache exist for that reason.
- Luhive events link to their community event page; the platform exposes no
  per-event canonical URL beyond the ones recorded in the data.
- The site has one photograph of its owner. There is no second portrait and
  none may be fabricated.
