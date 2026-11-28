# huseynov.net — implementation plan

Date: 2026-11-29. Account 166733594871, profile `tarlan`.

## 1. Verified infrastructure (discovery complete)

| Item | Value |
|---|---|
| CloudFront | `EF9D46NNIFNJA` (`d10uiafmw4msbx.cloudfront.net`), aliases `huseynov.net`, `www.huseynov.net` |
| Origin | `tarlan-resume-webpage.s3.eu-central-1.amazonaws.com`, OAC `EAL10TVQ2BHQL`, origin path empty |
| Bucket | `tarlan-resume-webpage`, **eu-central-1**, SSE-AES256 (no KMS), versioning OFF, all public access blocked |
| ACM | `arn:aws:acm:us-east-1:166733594871:certificate/06ca2855-0894-4c35-9d35-6b47db01e5f9` |
| Route 53 | zone `Z07715551U06LOJSODS0M`; A-alias apex + www. Zoho MX/SPF, `k8s-mcp` CNAME, Fly acme-challenge are unrelated — never touched |
| OIDC provider | `token.actions.githubusercontent.com` EXISTS, aud `sts.amazonaws.com`, tagged `Project=awsbaku ManagedBy=terraform` → **data source only, never managed** |
| GitHub | `tarlan-huseynov/huseynov.net`, public, empty |

Baseline: 47 objects archived to `archived-static/site/`, all MD5-verified against S3 ETags
(`archived-static/backup-verification.json`). Old `gulzar/` objects stay in S3, unserved, not deleted.

## 2. Approved decisions

- Node 22.23.5 + Google Chrome 158 installed; all design/a11y gates runnable.
- Deploy to bucket root, manifest-scoped, never `sync --delete`. Old site archived, not destroyed.
- Infra fixes approved: 404 custom error response; CloudFront Function (directory index + www→apex 301);
  split cache policies (HTML revalidate vs `/_astro/` immutable); S3 versioning enabled.
- Credly: OBI v2 per-badge sync from the 15 known IDs. Verified working unauthenticated.
- Recognition: Golden Jacket, Kubestronaut, AWS Community Builder. AUG Baku wording = **"Founder"**.
- Portrait: reuse `ava.jpg` (884x904) in a contained composition.
- Profiles: GitHub, LinkedIn, dev.to, email, X/Twitter, plus AWS Baku instagram / meetup / linkedin company.
- Event images: typographic fallback for all. No fabricated photography.
- Event roles: Organizer by default on aws-baku events, Speaker where evidenced; owner corrects before publish.

## 3. Build phases

1. Git baseline + archive commit.
2. `impeccable context` → `init` → visual world → **DESIGN.md + tokens committed before components**.
   Homepage pinned to Experience / Persuade.
3. Astro 5 + TS, static output, zero-JS baseline. Content collections (`events`, `credentials`,
   `career`, `profile`) with Zod schemas, enum roles, URL validation, draft exclusion.
4. Sections per contract §4, preserving `#about`, `#experiences`, `#skills`, `#achievements` anchors.
5. Credly adapter + event OG enrichment: HTTPS allowlist, redirect validation, private/link-local
   blocks, size/time/content-type limits, last-known-good cache, schema validation before replace.
6. `infra/` Terraform: new `huseynov-net-gha-deploy` role only. Trust
   `repo:tarlan-huseynov/huseynov.net:ref:refs/heads/main`, aud `sts.amazonaws.com`.
   Permissions: list/put/delete on site paths of this bucket + `CreateInvalidation` on `EF9D46NNIFNJA`.
   No IAM, DNS, distribution or bucket-policy rights.
7. Workflows: `ci.yml` (PR + main; install, typecheck, content validation, build, axe/Lighthouse CI),
   `deploy.yml` (gated on CI for that exact SHA, `id-token: write` on deploy job only, concurrency lock,
   assets-then-HTML manifest upload, explicit Content-Type + Cache-Control, targeted invalidation,
   version marker, smoke test), `refresh-content.yml` (daily + dispatch, bot PR).
8. Gates: `impeccable audit`, `impeccable critique`, `web-design-guidelines` on built output.
9. Publish repo, bootstrap OIDC role, verify a fork PR cannot obtain credentials, deploy, verify rollback.

## 4. Known unresolved

- TechFront Summit 2.0 (candidate 2026-05-23): found in no source. Stays unpublished.
- Per-event roles beyond the Jul 2025 Immersion Day: owner confirmation pending.
- Credly earner profile URL not resolved; per-badge sync does not require it, but new badges need
  their ID added manually until it is supplied.
