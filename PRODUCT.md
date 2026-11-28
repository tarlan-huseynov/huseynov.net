# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro with TypeScript, static output, minimal client JS. Chosen in the project brief
(CLAUDE.md section 8), not delegated. Constrained by the deploy target: an existing
S3 + CloudFront static origin with no server runtime, no database, and no runtime AWS
credentials. Node 22+ is required by the project's design tooling.

## Users

Three audiences of equal priority, confirmed by the owner:

1. **Event organizers and the local tech community** deciding whether to invite Tarlan to
   speak, or looking for AWS User Group Baku.
2. **Hiring managers and potential clients** evaluating him professionally.
3. **Peers in the AWS and cloud community** — other Community Builders, AWS staff, DevOps
   engineers — reading practitioner-to-practitioner.

No single audience outranks the others. The one action the site asks any visitor to take
is to look at his community work.

## Product Purpose

A personal website for Tarlan Huseynov that communicates three connected areas: practical
cloud engineering, applied generative AI, and technical community leadership. It replaces an
incumbent 2023-era static placeholder. Success is a visitor who understands what he actually
does, can verify his credentials independently, and can see concrete evidence of community
contribution with sources they can check.

## Positioning

A working Senior DevOps Engineer who also founded and runs his country's AWS user group.
The combination is the position: the engineering is real and current, and the community work
is organizing and teaching rather than personal branding. Every claim on the site resolves to
a verifiable external source — a Credly badge, a Meetup event page, a luhive event page.

## Operating Context

- Owner edits content by committing to a public GitHub repository; merged changes deploy
  automatically through GitHub Actions to S3 and CloudFront.
- Credential data refreshes daily from Credly without the deployed site becoming dynamic.
- Event records are curated by hand and enriched automatically; they are never bulk-imported,
  because group membership is not the same as personal contribution.
- The owner must be able to add a verified event or edit a biography without opening the AWS console.

## Capabilities and Constraints

- Static output only. No server-rendered routes, application server, database, or runtime
  AWS credentials.
- Core identity, events and credentials must remain usable with JavaScript disabled or with
  Credly unavailable.
- No analytics, cookies, tracking, or contact-form infrastructure.
- Content lives in schema-validated collections with a publication status separate from event
  timing; drafts are excluded from production builds.
- Target WCAG 2.2 AA. Target Lighthouse mobile performance/accessibility/SEO 90+,
  LCP <= 2.5s, CLS <= 0.1, INP <= 200ms, as measured goals.
- Existing hosting must be preserved: CloudFront EF9D46NNIFNJA, bucket tarlan-resume-webpage
  in eu-central-1, ACM certificate in us-east-1.

## Brand Commitments

- Name: Tarlan Huseynov. Location: Baku, Azerbaijan.
- Title: Senior DevOps Engineer at Opsfleet. Independently corroborated by the AWS User Group
  Baku Meetup event of 2025-07-29, which lists him as a speaker with that title.
- Recognition, kept as four distinct records and never merged or converted into one another:
  AWS Community Builder (generative AI focus), Founder of AWS User Group Baku,
  AWS Golden Jacket recipient, Kubestronaut.
- Public contact: tarlan@huseynov.net.
- Voice: plain English, first person, concrete, no em dashes, no inflated claims, no invented
  metrics, no motivational slogans, no exhaustive tool lists.
- Undecided and therefore unpublished: dates of recognition, credential totals, any
  "first in Azerbaijan" claim, and full employment chronology.

## Evidence on Hand

- **Credentials:** 15 Credly badge IDs recovered from the incumbent site. Credly's public Open
  Badges v2 assertion API resolves each one unauthenticated, returning issue and expiry dates
  and a badge-class reference. Verified working 2026-11-29. The earner profile URL is not known,
  so new badges require their ID to be added by hand.
- **Events:** 15 past events recovered with real public URLs — 12 from meetup.com/aws-baku and
  4 from luhive.com (one co-hosted, so counted once). The owner supplied four luhive deep links,
  all confirmed resolving. Only the 2025-07-29 AWS Cloud Foundations Immersion Day documents
  Tarlan's role in its own text ("Speaker: Tarlan Huseynov, Senior DevOps Engineer at Opsfleet").
  Roles for the remainder are owner-asserted and pending written confirmation.
- **Founding evidence:** the 2025-05-27 "Baku Chapter Kickoff" Meetup event describes itself as
  "the first-ever AWS User Group Baku Meetup" and "the official launch".
- **Portrait:** one photograph, 884x904px, recovered at archived-static/site/img/ava.jpg.
  No higher resolution exists. No other photograph of Tarlan is available.
- **Absences that must never be fabricated:** there are no event photographs, no posters cleared
  for republication, no attendance figures the owner has verified, no project case studies, and
  no evidence for TechFront Summit 2.0, which appears in no source checked.
- **Incumbent site:** archived byte-identical at archived-static/site/. Treat as evidence and
  anti-reference, never as a source of design direction. Its commented-out awards block contains
  fictional placeholder text and must never be promoted into content.

## Product Principles

1. **Every claim resolves to a source the visitor can check.** If it cannot be verified, it ships
   as a draft or not at all.
2. **Contribution is stated, not implied.** An event appears only with Tarlan's explicit role.
   Attendance is not contribution.
3. **The site survives its dependencies.** Credly outages, blocked metadata fetches and disabled
   JavaScript degrade presentation, never core content.
4. **Recognition stays precise.** Golden Jacket, Kubestronaut, Community Builder, employment and
   individual certifications are separate kinds of record and are never blended.
5. **The owner stays in control of content.** Adding a verified event or editing a biography is a
   commit, not a deployment procedure.

## Accessibility & Inclusion

WCAG 2.2 AA is the implementation target: contrast, full keyboard navigation, semantic landmarks,
a skip link, accessible controls, useful alt text, and adequate touch targets. All motion respects
prefers-reduced-motion, and the site must remain readable with motion and JavaScript disabled.
Automated checks (axe, pa11y or Lighthouse CI) run in CI and are not substituted by a manual review.
