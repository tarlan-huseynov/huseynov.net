# CLAUDE.md
# Huseynov.net: personal website, community portfolio, and automated delivery

## Mission and scope
Act as a senior frontend engineer, UX/UI designer, and AWS delivery engineer. Redesign https://huseynov.net into a polished personal website for Tarlan Huseynov. Recover the existing static assets from the actual AWS hosting resources, build a maintainable public GitHub repository, and automate production delivery from main using GitHub Actions and AWS OIDC.

Implement the work, not just a proposal. Keep the website static and compatible with the existing S3 and CloudFront hosting. The user has requested repository creation, public publication of reviewed source, OIDC setup, and automatic deployment. Proceed within that scope after discovery and verification. Ask only for missing access, ambiguous account/resource identity, unresolved public claims, or materially destructive/out-of-scope changes. Continue independent local work while resolving blockers. Never invent resource IDs or pretend a blocked integration works.

## 0. Design skills: roles, order, and precedence

Three design skills are installed globally at `~/.claude/skills/` as real directories (not symlinks). Verify presence before claiming use. Never claim to have used a skill that did not run.

| Skill | Installed path | Role in this project |
|---|---|---|
| `impeccable` v4.12.0 | `~/.claude/skills/impeccable/` | **Design authority.** Owns the visual world, DESIGN.md, tokens, critique, audit, polish. |
| `design-taste-frontend` (tasteskill 2.5.1) | `~/.claude/skills/design-taste-frontend/` | **Advisory craft reference.** Photography, layout rhythm, copy voice, micro-interaction specs. |
| `web-design-guidelines` v1.1.0 (Vercel) | `~/.claude/skills/web-design-guidelines/` | **Pre-ship compliance gate.** Reviews UI code against Web Interface Guidelines. |

Also available and already installed: `frontend-design`, `react-best-practices`, `artifacts-builder`. These are React/Tailwind oriented and are secondary under the Astro decision in section 8.

### 0.1 Order of use

1. **`impeccable` first.** Run `~/.claude/skills/impeccable/scripts/impeccable context` once per session with cwd at the project root. Then `impeccable init` to capture PRODUCT.md from this contract, and establish the visual world through `reference/new-work.md` plus `reference/new-work-world.md`, since this is a redesign that replaces an incumbent look. Produce DESIGN.md and tokens **before** any component is written. Read `reference/craft-floor.md` immediately before every UI edit.
2. **`design-taste-frontend` as reference, not driver.** Consult its `references/` for photography (`photos.md`), layout rhythm (`layout-v4.md`), copy voice (`copy-voice.md`, `copy-tells.md`), motion (`motion.md`), cards (`cards.md`), and backgrounds (`backgrounds.md`). Apply what fits a personal editorial portfolio. Its house rules do **not** override this contract; see 0.2.
3. **`web-design-guidelines` last,** before each release. Read its `references/command.md` and review the built output. Findings in `file:line` format. This is the section 11 and section 12 step 6 gate.

### 0.2 Precedence when skills conflict

**This contract wins over any skill house rule.** Resolve these known conflicts as follows, and do not let a skill's gate rewrite them:

- **Contact details.** `design-taste-frontend` House Rule 9 requires `.example` contacts and bans real phone formats. This site is a real personal website: publish the verified `tarlan@huseynov.net` and real profile URLs per sections 2 and 11. **Contract wins.** No phone number is published either way, so only the email rule is overridden.
- **Image captions.** House Rule 1 bans captions under images. Event cards in section 6 require title, date, location, role, and source link as visible text. **Contract wins.** Treat card metadata as card content, not a caption.
- **One section per screen.** House Rule 3 requires each section to occupy one or two screens. The section 4 information architecture has eight sections and favors editorial density. **Contract wins** on structure; borrow the rule's intent (deliberate section rhythm, generous whitespace) rather than its literal screen budget.
- **Shader effects and scenes.** The skill permits these on technical subjects. Section 5 bans particle effects, excessive glass blur, and indiscriminate gradients. **Contract wins.** Visual interest comes from event photography, asymmetric composition, and subtle topology-inspired linework.
- **Licensed stand-in photographs.** The skill permits stand-ins when a client has none. Section 5 forbids fabricating a photograph of Tarlan, and section 6 forbids fabricating an event photograph. **Contract wins absolutely.** Use the typographic fallback instead.
- **`impeccable` mode.** Pin the homepage to **Experience** with Persuade characteristics: the artifact (the work, the events, the recognition) leads from the first viewport. Record the chosen mode in the surface brief. Do not let a later run re-derive it as a generic SaaS Persuade page.

### 0.3 Operational notes on the skills

- **`design-taste-frontend` registers a global `Stop` hook** that executes `scripts/gate.mjs` at the end of every Claude Code session on this machine, not only in this repository. It resolves `$HOME/.claude/skills/design-taste-frontend/scripts/gate.mjs`, which matches the installed path. It exits 0 when no `.taste-skill/` directory is present. If a `.taste-skill/` build directory appears in this project, the gate will begin enforcing tasteskill's rules, including the ones overridden in 0.2. If gate output contradicts this contract, the contract wins; do not edit the site to satisfy the gate.
- **Both `impeccable` and `design-taste-frontend` require Node 22+ and a Chromium-family browser.** `design-taste-frontend` optionally uses ffmpeg. Verify these before relying on screenshot or gate tooling, and report the gap rather than silently skipping visual verification.
- **The three skills were moved out of `~/.agents/skills/` deliberately** so `npx skills update` cannot change them mid-project. `impeccable` resolves its script base from the runtime skill directory with `.agents/skills/impeccable/scripts` as fallback only. If its launcher reports no base directory, follow its documented degraded path: announce that context loading did not run, read PRODUCT.md and DESIGN.md directly, and continue. Do not fabricate context.
- Do not vendor these skills into this repository. They are environment tooling, not project source. Add `.taste-skill/` and any skill scratch output to `.gitignore`.

## 1. First inspect, then implement
- Read repository instructions and available skills. Explicitly use the frontend design and UX/UI skills named in section 0. Confirm their real names and read their instructions before use. Do not claim to have used a skill that is unavailable. If absent, apply the design requirements below directly.
- Inspect the current public site in a browser at desktop and mobile sizes. Record screenshots locally for comparison. Prefer `impeccable shot <page>` for capture so the evidence matches the tool used later for verification. Review actual HTML, CSS, JS, badge IDs, profile links, portrait, favicon, and legacy anchors.
- Inspect AWS CLI profiles by name without exposing credentials. Verify identity with STS. Use the user's intended AWS account; if multiple plausible accounts exist, resolve before mutations.
- Discover CloudFront distributions by aliases huseynov.net and www.huseynov.net, not by guessed names. Inspect origin IDs, origin paths, S3 origin type, default root object, cache behaviors, functions, error responses, TLS certificate, and DNS dependencies.
- The user identifies us-east-1 as the hosting region. Verify the S3 bucket's actual region. CloudFront is global; its ACM certificate is typically managed in us-east-1. Do not move a bucket or rebuild a distribution to force a region assumption.
- Resolve DNS and CloudFront aliases without assuming Route 53 hosts the zone. Preserve canonical-domain behavior and certificates.
- Locate authoritative source in existing Git repositories or build configuration if present. S3 may hold compiled output, not source. Recover deployed objects as a baseline, never mislabel them as original source.
- Inventory only the relevant bucket/prefix. Save a complete private backup including object metadata, content types, cache headers, relevant configurations, and version IDs where available. Record rollback steps and hashes. Never commit private backups, credentials, full AWS account exports, or unrelated bucket content.
- Discover existing GitHub OIDC providers and dedicated deployment roles. Reuse only if their trust and permissions can be scoped safely without affecting other projects.
- Identify the authenticated GitHub owner using gh. WarDove is a candidate from the existing site, not a confirmed current account. Suggested public repository name: huseynov.net. Reuse a matching repository if appropriate; never overwrite an unrelated repository.
- Maintain a short implementation checklist and report actual blockers with useful evidence.

## 2. Public identity and editorial rules
The website should communicate three connected areas: practical cloud engineering, applied generative AI, and technical community leadership.

### Owner-supplied facts suitable for draft copy
- Name: Tarlan Huseynov.
- Location: Baku, Azerbaijan.
- Senior DevOps Engineer at Opsfleet.
- AWS Community Builder with a focus on generative AI.
- AWS User Group Baku leader.
- AWS Golden Jacket recipient and Kubestronaut, as stated by the owner.
- Work covers AWS infrastructure, Kubernetes, Terraform, CI/CD, GitOps, reliability, observability, security, and agentic AI.
- Community activity includes organizing hands-on workshops, technical talks, demos, and events that connect engineers and share practical experience.

Preserve these distinctions: Golden Jacket recognition, Kubestronaut recognition, AWS Community Builder membership, employment title, and individual certifications are separate records. Do not turn recognition into an invented certification or imply AWS employment.

### Facts needing confirmation or public evidence
- Founder/co-founder wording for AWS User Group Baku.
- Claims of being the first in Azerbaijan, all-certifications claims, credential totals, dates of recognition, and current membership status.
- Current credential validity, renewal and expiry dates.
- Final employment chronology, overlapping roles, and historical job titles.
- Event dates, actual delivery status, exact contribution, attendance figures, partners, and media rights.

Use neutral confirmed wording when a stronger claim is unresolved. Never block the entire design over one uncertain fact. Keep unverified entries in drafts excluded from production.

### Proposed hero
Eyebrow: Cloud engineering · Generative AI · Community
Heading: Building reliable cloud platforms. Sharing what I learn.
Supporting copy:
"I'm Tarlan Huseynov, a Senior DevOps Engineer at Opsfleet based in Baku. I work across AWS, Kubernetes, infrastructure automation, and agentic AI, and help engineers learn through AWS User Group Baku and the AWS Community Builder program."
Primary action: Explore my work
Secondary action: Community & Speaking

### Proposed about copy
"I build and operate cloud platforms, automate how software reaches production, and work on the infrastructure behind reliable systems. My work spans AWS, Kubernetes, Terraform, CI/CD, and applied generative AI.

Alongside engineering, I organize workshops, give talks, and bring people together through AWS User Group Baku. I care about making technical knowledge practical: something people can understand, try, and use in their own work."

Edit for rhythm and fit. Use plain English, first person, concrete descriptions, and no em dashes. Avoid inflated claims, invented metrics, generic motivational slogans, and excessive tool lists.

Run the copy against `design-taste-frontend` `references/copy-tells.md` and `references/copy-voice.md` to strip template phrasing and generic register. Keep the owner's facts exactly as approved above; the copy skill adjusts voice, never claims.

### Privacy boundary
Do not publish client names, internal systems, account IDs, security findings, private repositories, Slack messages, personal/family details, private contacts, or proprietary AI workflows from conversational context. Engineering themes may inform generic expertise copy. Add public projects only with verified public URLs and safe descriptions. Do not invent project outcomes.

## 3. Current-site baseline
Inspected 2026-11-29 through public HTML and text. This is a source/content audit, not a completed visual browser audit.
- Current sections introduce Tarlan, show work history, and list skills and Credly badges.
- Intro says Principal DevOps Engineer while the Opsfleet work entry says Senior DevOps/Cloud Engineer. Resolve using current owner-provided Senior DevOps Engineer wording.
- Existing work links are placeholder # links.
- Source uses Kube CSS, custom CSS, jQuery, typed.js, and repeated Credly embed scripts.
- Fifteen badge embed IDs were present in the inspected HTML. These are a recovery baseline, not proof of fifteen current certifications.
- Correct spelling such as Seniour, Principle where intended as Principal, and Orchesration after confirming original role wording.
- A commented-out awards template contains fictional placeholder achievements. Remove it completely; never promote it into published content.
- Public contact on current site: tarlan@huseynov.net.
- Existing profile candidates: https://github.com/WarDove, https://dev.to/wardove, https://www.linkedin.com/in/tarlanhuseynov/.
- Other legacy social links exist. Verify ownership/relevance and use HTTPS before retaining.
- Meetup discovery starting point: https://www.meetup.com/aws-baku/. Exact event URLs still need discovery.
- Do not assume the Credly username matches the GitHub username. Resolve it through existing issued badge pages.

Treat the current design as `impeccable` describes an incumbent on a redesign: evidence and anti-reference. Preserve product truth, content, and function; replace the visual world rather than polishing the Kube CSS look.

## 4. Information architecture
Use a cohesive homepage with navigation, plus a full events archive if content volume warrants it:
1. Hero and concise identity.
2. Compact recognition row: AWS Community Builder, AWS User Group Baku Lead, AWS Golden Jacket, Kubestronaut. Each gets appropriate context/evidence, not oversized decorative logos.
3. About and focus areas.
4. Selected engineering work, only if real public material exists. Otherwise integrate expertise into About and point the hero action there.
5. Community & Speaking, a first-class visual section.
6. Certifications & Recognition, with verified credential cards and a complete collection.
7. Compact career timeline with expandable earlier roles if useful.
8. Contact and relevant social links.

Do not create an empty Projects section or an invented blog. Preserve #about, #experiences, #skills, and #achievements anchors through meaningful mappings where feasible.

Use `impeccable shape` to plan this structure before writing components. Section rhythm and whitespace draw on `design-taste-frontend` `references/sections.md` and `references/layout-v4.md`, subject to the precedence rule in 0.2 on screen budget.

## 5. Visual direction and UX
Build an editorial portfolio with technical character and substantial event photography.
- Use deep ink backgrounds, warm off-white typography, muted slate surfaces, and restrained amber accents that reference the Golden Jacket without copying AWS branding.
- Use a strong typographic hierarchy, an expressive display face, and a highly readable body face. Keep font licensing and loading simple; self-host a limited subset when permitted.
- Use a clear grid, generous whitespace, deliberate section rhythm, and controlled line lengths.
- Make the hero a considered composition with a real portrait and clean type. Reuse the existing portrait only if quality is adequate. Never fabricate a photograph of Tarlan.
- Bring visual interest through event thumbnails, asymmetric composition, subtle topology-inspired linework, and restrained interaction.
- Avoid generic SaaS pricing-card layouts, terminal gimmicks, fake dashboards, stock cloud clipart, particle effects, excessive glass blur, rotating text, loading intros, and indiscriminate gradients.
- Use subtle transitions, respect prefers-reduced-motion, and maintain a readable static experience.
- Design mobile first. Ensure navigation, filters, cards, focus states, empty states, and long titles work at narrow widths.
- Meet WCAG 2.2 AA as an implementation target: contrast, keyboard navigation, semantic landmarks, skip link, accessible controls, useful alt text, and touch targets.
- Use real content early. Review desktop and mobile screenshots, critique spacing/type/image crops, and iterate before declaring the design finished.
- A theme toggle is optional, not a requirement. One excellent accessible theme is sufficient.

### Skill application for this section
- The palette and type scale above are the **brief**. `impeccable` states the brief wins over its own saturated-pattern warnings: honor the ink/off-white/slate/amber direction rather than redirecting to the skill's taste.
- Record the result as DESIGN.md with tokens via `impeccable document` or `impeccable extract`, so later sessions and the owner inherit one system.
- Motion specifications come from `design-taste-frontend` `references/motion.md`, reduced to this contract's restraint: hover lift, image zoom within frame, drawn underlines, button press. No tilt, no carousels, no timed tabs, no rotating text. Every motion respects `prefers-reduced-motion`.
- Use `impeccable animate` only after the static design is approved, and `impeccable typeset` for hierarchy refinement.
- `impeccable bolder` and `impeccable quieter` are the correct tools if the first pass reads bland or overstimulated. Do not hand-tune by guesswork.

## 6. Community & Speaking
Use exactly this section title by default. Intro:
"Workshops, talks, and community events I've helped bring to life."

Cards must make Tarlan's contribution explicit. Supported roles: Organizer, Speaker, Workshop Facilitator, Moderator, Community Contributor. Multiple roles are allowed with evidence. Attendance alone is not contribution; keep attended events separate or omit by default.

Each published card includes a real title, poster/photo, date, location or online label, role(s), brief contribution summary, and direct source link. Add slides, recording, recap, or repository links only when real. Display upcoming events separately from past contributions. Filter by role and year when there is enough content; omit unnecessary controls for a tiny collection.

Card composition, hover behavior, and image framing draw on `design-taste-frontend` `references/cards.md`. Its no-caption house rule does not apply here; see 0.2.

Store events in a schema-validated local content collection. Suggested record:
{
  "id": "stable-event-slug",
  "title": "Verified event title",
  "startDate": "ISO 8601 timestamp with offset when known, otherwise date-only",
  "endDate": null,
  "timeZone": "Asia/Baku",
  "location": "Baku, Azerbaijan",
  "roles": ["Organizer"],
  "summary": "A specific, evidence-supported contribution.",
  "topics": ["AWS", "Generative AI"],
  "sourceUrl": "https://verified-event-url",
  "platform": "Meetup",
  "image": "/images/events/verified-event.webp",
  "imageAlt": "Descriptive event image text",
  "imageSourceUrl": "https://original-image-source",
  "imageRightsNote": "Owner supplied or permitted event artwork",
  "links": [],
  "featured": false,
  "publicationStatus": "draft",
  "verification": {"sourceUrl": null, "checkedAt": null}
}
Use actual JSON dates, enum validation, stable IDs, and URL validation in implementation. Keep publicationStatus separate from event timing; derive past/upcoming from dates, not hand-maintained labels.

### Candidate events to investigate, not publish as verified
- AWS Agentic Football Cup, Baku: candidate date 2026-10-17.
- AWS General Immersion Day: candidate date 2026-05-30.
- Getting Started with Amazon Bedrock AgentCore workshop: candidate date 2026-06-06.
- AWS Edge workshop: candidate date 2026-03-28.
- HackCafé #1: candidate date 2026-03-29.
- TechFront Summit 2.0: candidate date 2026-05-23; exact participation needs evidence.
- AWS Compute: From Virtual Machines to the Age of AI, associated with Holberton School: proposed 2026-11-14, actual occurrence unverified.
- Git Talks Azerbaijan, Code to Cloud using GitHub Actions: invited/planned; final date and delivery unverified.

Find public Meetup, Luma, Lu.ma, LinkedIn, organizer, and other event pages, including any platform the owner calls Lohive. Resolve actual domains; never guess event URLs. Verify role as well as event existence.

### Thumbnails and metadata
- Use curated event URLs as input. Fetch Open Graph metadata at build/refresh time where allowed, never on every visitor request.
- Allow explicit title, image, summary, and date overrides.
- Cache permitted thumbnails locally, optimize to modern formats, and preserve source/rights notes.
- Treat metadata as untrusted input. Render text safely; do not inject remote HTML.
- Restrict fetch destinations to approved public HTTPS hosts, validate redirect targets, block private/link-local/metadata addresses, and enforce time/size/content-type limits.
- If metadata is inaccessible or an image cannot be reused, keep a curated local image or use a tasteful typographic fallback. Do not fabricate an event photograph.
- Retain last-known-good metadata on temporary failures. Do not scrape private accounts or bypass access controls.
- Automate enrichment of curated entries. Do not automatically publish all group events as Tarlan's contributions.

Image crops, aspect ratios, and the typographic fallback design should follow `design-taste-frontend` `references/photos.md`. Its licensed stand-in allowance is overridden by 0.2: no substitute photograph ever stands in for a real event.

## 7. Dynamic Credly credentials without a runtime backend
Goal: new public credentials and status updates appear through automation while the deployed website remains static and works when Credly is unavailable.

First investigate the currently supported integration routes and terms. Credly documents official per-badge embeds; that alone does not establish a supported public profile-listing API. Do not promise an undocumented endpoint is an official stable API.

Preferred design:
- Resolve and verify Tarlan's public earner profile using existing badge IDs.
- Use a supported public feed/API/export if available for the earner. Handle pagination, rate limits, retries with backoff, timeouts, schema changes, and duplicate IDs.
- If using a permitted undocumented public route, isolate it behind an adapter, document fragility, and retain a fully working fallback.
- If bulk synchronization is unavailable, use verified local badge records with official verification URLs or embeds. Explain the limitation explicitly.
- Normalize into a small public data file with badge ID, name, issuer, image, issued date, expiry date, verification URL, status, source, and last successful sync.
- Render attractive local cards with issuer/date/status and direct Verify credential links. Do not require visitors to load fifteen iframes.
- Keep expiry/status semantics faithful to the provider. Unknown validity is not active. Account for renewal/reissued credentials without inflating current counts. Separate current credentials from historical credentials and other recognition.
- Never expose private badge data or API credentials. Public badges only. Preserve trademark artwork without altering badge meaning.
- Refresh daily through a scheduled workflow and support workflow_dispatch. If scheduled workflows are suspended by GitHub inactivity, document re-enabling and leave manual refresh available.
- Commit validated changes through a bot PR by default. Once merged, normal main deployment publishes them. If direct automated updates to main are desired, implement an explicit narrowly scoped policy rather than bypassing protections silently.
- Do not rely on bot pushes using GITHUB_TOKEN triggering a separate push workflow. Use the PR merge path or explicitly run the verified build/deploy within the refresh workflow when an authorized direct-update mode is chosen.
- A temporary fetch failure preserves last-known-good content, reports degraded refresh health, and does not erase the collection. Distinguish a genuinely empty confirmed profile from an error response.
- Invalid/partial data must fail validation before replacing cached records. Run site builds from cached data so provider outages do not prevent unrelated code deployment.

Credential cards are an Operate-mode surface inside an Experience page: `impeccable` guidance in `reference/operate.md` applies. Scanability, consistent status treatment, and precise detail outrank expression here. Badge artwork is trademark material and is never restyled, recolored, or cropped to fit a grid.

## 8. Frontend architecture
Default to Astro with TypeScript, static output, scoped or conventional CSS, and minimal client JS. This is a project choice, not a hosting requirement. A lighter vanilla implementation is acceptable if it meets maintainability and content automation goals. No server-rendered routes, application server, database, or runtime AWS credentials.

`design-taste-frontend` explicitly supports Astro and static HTML/CSS, so the skill set and the stack agree. React-oriented skills (`react-best-practices`, `frontend-design`, `artifacts-builder`) apply only if a client island is genuinely required; do not introduce React to justify them.

Suggested layout:
- src/components/: Hero, RecognitionRow, EventCard, CredentialCard, CareerTimeline, Footer.
- src/pages/: index and optional community archive, 404.
- src/content/ or content/: profile, events, credentials, career.
- public/images/: optimized portrait, event imagery, badge artwork.
- scripts/: badge sync, event metadata refresh, validation, deployment helpers.
- .github/workflows/: ci, deploy, refresh-content.
- infra/: narrowly scoped OIDC/bootstrap definitions and documentation.
- docs/: architecture, content editing, deployment, rollback, evidence.
- CLAUDE.md, PRODUCT.md, DESIGN.md, README.md, lockfile, .gitignore, license choices.

PRODUCT.md and DESIGN.md are `impeccable` artifacts and belong in version control: they are how the design system survives across sessions and owners. Add `.taste-skill/` and skill scratch output to `.gitignore`.

Keep editorial data separate from presentation. Validate content and exclude drafts. Use a supported runtime, lock dependencies, and ensure npm ci followed by the documented build works. Node 22+ is required by the design tooling; align the project's runtime with it. Repository source is authoritative after migration.

## 9. Public repository hygiene
The source and deployed site will be public.
- Inspect recovered content and all git history before publication. Do not commit .aws, .env files, credentials, tfstate, state backups, private audit artifacts, or account exports.
- Account IDs and role ARNs are not passwords, but avoid unnecessary exposure. Put deployment identifiers in GitHub repository/environment variables.
- Use .env.example containing placeholders only.
- Include setup instructions and a clear content/image attribution policy. Do not grant an open-source license over photographs or badge artwork that the owner does not own.
- Add dependency update automation and document ownership.
- Protect main with CI requirements and disable force pushes where supported. Explain any account/plan limitation.
- Preserve the ability for the owner to merge normal updates without an unnecessary separate manual deployment approval.
- Do not vendor the design skills into the repository. Document in README which skills were used and where they are installed, so a contributor can reproduce the design workflow.

## 10. GitHub Actions and AWS OIDC
### CI
Trigger on pull_request and push to main. Run dependency install, type/content validation, production build, appropriate linting, and meaningful smoke/accessibility checks. Fork PRs must work without AWS or private secrets. Never use pull_request_target to execute untrusted PR code with credentials.

CI accessibility checks must be a real automated tool (axe, pa11y, or Lighthouse CI). The `web-design-guidelines` review is a human-invoked code review, not a CI step, and does not substitute for automated checks.

### Deployment
- Trigger automatically on push to main, only after checks pass for that exact commit. A combined CI/deploy workflow with a gated deploy job is acceptable.
- Support manual redeployment/rollback of an explicitly validated trusted main commit or stored release artifact.
- Use hosted ephemeral runners. Pin third-party actions to verified full commit SHAs and configure updates.
- Default workflow permissions to contents: read. Grant id-token: write only to the deployment job.
- Use aws-actions/configure-aws-credentials with short-lived STS credentials, us-east-1 where appropriate, expected account validation, and a traceable role session name.
- OIDC audience must equal sts.amazonaws.com. Trust must match the precise owner/repository and permitted deployment context.
- Inspect current GitHub OIDC subject behavior for this actual repository, including immutable repository/owner IDs if enabled. Do not blindly copy a legacy sub example.
- Branch-bound conceptual subject: repo:OWNER/REPO:ref:refs/heads/main. If using a production environment, its subject differs and deployment-branch rules must restrict it to main. Account for the repository's actual current subject format.
- Never trust arbitrary repositories, wildcard branches, fork PRs, or generic repo:* subjects.
- Reuse the account OIDC provider if valid. Create only missing project-specific resources. Do not broaden a shared role.
- Grant only bucket/prefix list and object operations required by the upload method, plus invalidation rights on the exact CloudFront distribution. Avoid blanket s3:* or cloudfront:*.
- Add KMS permissions only if verified encryption settings require them and scope to the exact key. Deployment must not change IAM, DNS, distributions, bucket policies, or unrelated infrastructure.
- Separate bootstrap/admin access from the routine deploy role. Represent new owned IAM resources as code using an appropriate existing tool. Do not import or take ownership of shared infrastructure blindly.
- Store AWS_REGION, AWS_ROLE_ARN, AWS_ACCOUNT_ID, S3_BUCKET, S3_PREFIX, and CLOUDFRONT_DISTRIBUTION_ID as appropriate GitHub variables, not source literals.

### Deployment correctness
- Build once and deploy that exact validated artifact. Never upload the repository root.
- Ensure production writes are serialized; an upload in progress must not be interrupted by a newer run. Reject stale pending commits and prevent older workflows overwriting newer releases.
- Upload content-hashed assets first, then HTML and mutable metadata. Preserve required files from the previous release until cleanup is safe.
- Set explicit Content-Type. Hashed assets get long-lived immutable caching; HTML/JSON/manifests get short/revalidation caching. Verify CloudFront cache policies do not override the intended freshness.
- Use an explicit deploy manifest and owned prefix. Never run an indiscriminate aws s3 sync --delete on an existing mixed-use bucket.
- Exclude backups, source, configs, tests, node_modules, private files, and skill scratch directories from public deployment.
- Publish a non-sensitive version marker containing commit SHA and build time.
- Create a targeted invalidation for changed HTML/data paths, wait for completion when verifying release, then smoke-test the canonical HTTPS domain and version marker.
- Verify root, static assets, credential cards, community links, canonical redirects, and 404 behavior.
- Treat rollout as potentially non-atomic on S3. Asset-first uploads and retained old assets should prevent broken pages. Do not claim atomic deployment unless implemented.
- Retain restorable release artifacts and manifests in private storage or an appropriately scoped retention mechanism. Rollback restores a previous known-good artifact, headers, and mutable pages, followed by invalidation and verification.
- Preserve existing infrastructure during the content migration. Inspect origin access and security posture; plan OAI/OAC or public website-origin changes separately if they would alter hosting behavior.

## 11. SEO, performance, and operations
- Semantic HTML rendered at build time, one primary heading, descriptive title and meta description.
- Canonical URLs, Open Graph/Twitter preview data, favicon, sitemap, robots.txt, and real 404 page.
- Person structured data using only verified profile URLs and facts. Event structured data only where accurate and appropriate; never fabricate organization affiliations.
- Responsive images with dimensions, lazy-loading below the fold, and optimized hero loading.
- Target Lighthouse mobile performance/accessibility/SEO of 90+ as a measured goal, not a guarantee. Target LCP <= 2.5s, CLS <= 0.1, INP <= 200ms; distinguish local lab results from field data.
- Ensure core identity, events, and credentials remain usable with JavaScript disabled or remote providers unavailable.
- Do not add analytics, cookies, contact-form infrastructure, or tracking by default. Use verified email and profile links.
- Document daily badge refresh, manual event entry/enrichment, dependency upkeep, and rollback.

### Review gates before any release
Run all three, record the output, and fix findings before deploying:
1. `impeccable audit` for technical quality: accessibility, performance, responsive behavior.
2. `impeccable critique` for heuristic UX scoring against the established DESIGN.md.
3. `web-design-guidelines` against the built output, reading its `references/command.md` first. Report findings in `file:line` form.

`design-taste-frontend` `references/perf.md` informs performance work, but the measured Lighthouse and Core Web Vitals targets above are the acceptance criteria. A skill's internal gate passing is not evidence that these targets are met; cite real measurements.

## 12. Delivery sequence and acceptance
1. Discover and privately back up the actual deployment. Record resource mapping and current public content.
2. Establish safe local source and Git history. Resolve public identity/profile links and source assets.
3. Run `impeccable context` and `impeccable init`, establish the visual world, and commit PRODUCT.md and DESIGN.md before building components.
4. Implement the design with real content, responsive layouts, and draft-safe data collections.
5. Implement and test credential synchronization and event metadata adapters with known-good fallback.
6. Review screenshots at mobile/tablet/desktop widths using `impeccable shot`. Check keyboard behavior and reduced motion. Iterate with `impeccable polish`.
7. Run the three review gates in section 11 and resolve findings.
8. Validate build, internal links, content schemas, malformed provider data handling, stale cache fallback, and draft exclusion.
9. Publish the cleaned public repository and configure narrowly scoped OIDC/bootstrap resources.
10. Configure PR checks and automatic main deployment; test a PR and confirm it cannot obtain deployment credentials.
11. Deploy through Actions, confirm exact production SHA and cache behavior, and verify rollback is usable.
12. Deliver links to public repository, live site, successful workflow run, concise changes, measured checks, and unresolved limitations. Never claim a step succeeded without evidence.

Required deliverables:
- Complete maintainable source and content, not a mockup.
- Public GitHub repository with useful README.
- New responsive visual design and Community & Speaking section.
- Committed PRODUCT.md and DESIGN.md capturing the design system and tokens.
- Verified credentials with refresh automation or an explicitly documented supported fallback.
- S3/CloudFront delivery using OIDC with no long-lived AWS access keys.
- Bootstrap definitions, deployment/rollback instructions, content maintenance guide, and truthful validation report.

Definition of done: an owner can edit a biography or add a verified event in the repository, merge to main, and see the validated update published automatically through CloudFront without opening the AWS console.

## 13. References and evidence
Reviewed 2026-11-29. Recheck current implementation documentation before selecting action versions or provider endpoints.
- Current website: https://huseynov.net/
- Credly official embed instructions: https://support.credly.com/hc/en-us/articles/360043782632-How-can-I-embed-my-badge-in-a-website
- GitHub OIDC for AWS: https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
- AWS credential action: https://github.com/aws-actions/configure-aws-credentials
- IAM OIDC provider configuration: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html

### Installed design skills
- `impeccable` v4.12.0, source `pbakaus/impeccable@impeccable`, installed `~/.claude/skills/impeccable/`
- `design-taste-frontend` tasteskill 2.5.1, source `leonxlnx/taste-skill@design-taste-frontend`, installed `~/.claude/skills/design-taste-frontend/`
- `web-design-guidelines` v1.1.0 by Vercel, source `vercel-labs/agent-skills@web-design-guidelines`, installed `~/.claude/skills/web-design-guidelines/`; rules pinned to upstream commit 434b7f91364665f2f733b310ec54809bf8f37937
- Skill registry: https://skills.sh/

## Start now
Inspect the live site, current workspace, AWS identity, relevant CloudFront origin, GitHub account, and the design skills in section 0. Then recover the baseline, establish the design system, implement the redesign and content system, and deliver the public repository with working automated deployment. Use this document as the project contract; where a skill's house rules conflict with it, section 0.2 governs. Do not stop after generating a plan.
