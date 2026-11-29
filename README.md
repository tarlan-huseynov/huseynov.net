# huseynov.net

The personal website of Tarlan Huseynov: Senior DevOps Engineer at Opsfleet,
AWS Community Builder, and founder of AWS User Group Baku.

Live at **https://huseynov.net**. Built with Astro, delivered as static files
from S3 through CloudFront, and deployed automatically from `main` by GitHub
Actions using AWS OIDC. There are no long-lived AWS credentials anywhere in
this project.

## Quick start

```bash
nvm use 22        # Node 22+ is required
npm ci
npm run dev       # http://localhost:4321
```

No AWS access is needed to develop, build, or run the content scripts.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build into `dist/` |
| `npm run check` | Astro type and content check |
| `npm run validate` | Editorial rules: sources, roles, credential status |
| `npm run sync:credly` | Refresh credentials from Credly |
| `npm run sync:devto` | Refresh the writing list from dev.to |
| `npm run enrich:events` | Cache event artwork from the source platforms |

## Editing content

All content is JSON under `src/content/data/`, validated by Zod schemas in
`src/content.config.ts`. Edit a file, open a PR, merge it, and the change is
live. You never need to open the AWS console.

**Adding an event** — append to `src/content/data/events.json`:

```jsonc
{
  "id": "unique-stable-slug",
  "title": "The event's real title",
  "startDate": "2026-05-30T13:00:00+04:00",
  "location": "Venue, Baku, Azerbaijan",
  "roles": ["Organizer"],           // what YOU did, not what the event was
  "summary": "A specific, evidence-supported description of your contribution.",
  "sourceUrl": "https://www.meetup.com/aws-baku/events/000000000/",
  "platform": "Meetup",
  "publicationStatus": "published", // "draft" keeps it out of the build
  "verification": {
    "sourceUrl": "https://www.meetup.com/aws-baku/events/000000000/",
    "checkedAt": "2026-11-29",
    "roleEvidencedInSource": false
  }
}
```

Rules the build enforces, so a mistake fails CI instead of reaching the site:

- A published event must carry at least one role. **Attending is not a
  contribution** and there is no role for it.
- A published event must have an HTTPS source URL and a recorded verification.
- A credential may only be `active` if it has an expiry date that has not
  passed. Unknown validity is never shown as active.
- A recognition (Golden Jacket, Kubestronaut) may never also appear as a
  certification.
- Set `publicationStatus: "draft"` for anything unverified. Drafts are
  excluded from the build entirely.

Past and upcoming are derived from `startDate`. Never hand-maintain them.

## Credentials

`npm run sync:credly` refreshes `src/content/data/credentials.json`, and a
scheduled workflow runs it daily and opens a PR with any change.

It uses two routes, by design:

1. **Primary** — the public earner badge listing. This is not a documented,
   supported Credly API; it is the endpoint the public profile page calls. It
   needs no credentials and returns only public badges, but it can change
   without notice. It is isolated in one function (`readProfileListing`).
2. **Fallback** — Credly's documented Open Badges v2 assertion endpoint,
   resolved per badge ID from `scripts/credly-badge-ids.json`.

If the primary fails, the fallback runs. If both fail, the previous records
are kept and the run reports degraded health in
`src/content/data/sync-health.json`. **A provider outage never empties the
collection**, and invalid data never replaces a good record.

Badge artwork is cached into `public/images/badges/` so the site renders with
Credly unreachable and makes no cross-origin image requests. The artwork is
resized but never recoloured or cropped.

## Writing

`npm run sync:devto` refreshes `src/content/data/writing.json` from the
documented dev.to API, and the daily workflow keeps it current. Articles
appear in the Community & Speaking section alongside events.

## Event artwork

`npm run enrich:events` caches each event's poster into
`public/images/events/` so the site makes no cross-origin image requests and
still renders when a platform is down. It only fetches events that have no
image yet; pass `--force` to refetch everything, or `--only=<id>` for one.

Two routes, because the platforms publish different things. Meetup's
`og:image` is the poster itself, taken at its high-resolution variant. Luhive's
`og:image` is a generated share card — white background, Luhive branding and
the title as text — with the real poster inset as a square, so only that inset
is detected and cropped. The crop validates what it finds and gives up rather
than guessing, which means a Luhive template change degrades to the last
cached image, not a broken one.

Artwork belongs to the event organisers. Each record keeps its
`imageSourceUrl` and `imageRightsNote`.

## Architecture and operations

Working documents (the project brief, PRODUCT.md, DESIGN.md, architecture and
operations notes, the event role review) live in the gitignored `.claude/`
directory and are deliberately not published. The essentials:

**Delivery.** Push to `main` -> CI validates, typechecks, builds, runs axe and
smoke tests -> the deploy workflow assumes an AWS role via OIDC, uploads the
built artifact assets-first then HTML from an explicit manifest, invalidates
CloudFront, and verifies the exact commit on the live domain.

**Rollback.** Actions -> Deploy -> Run workflow, with the commit SHA to
restore. It refuses any commit that is not an ancestor of `origin/main`,
rebuilds that tree, republishes it and verifies it. The previous site is
archived byte-verified in `archived-static/`.

**Trust boundary.** The deploy role can only be assumed from this repository's
`production` environment, which admits only `main`. It can write this site's
object keys and invalidate one distribution, and nothing else. No long-lived
AWS keys exist anywhere in this project.

**Scheduled refresh.** A daily workflow syncs Credly and dev.to, validates,
confirms the site builds, and opens a PR. GitHub suspends schedules on
repositories idle for 60 days; re-enable from the Actions tab if it stops.

## Design workflow

The design was produced with three skills installed globally, outside this
repository. They are environment tooling and are deliberately **not** vendored
here, so `npx skills update` cannot change them mid-project.

| Skill | Version | Role |
|---|---|---|
| [`impeccable`](https://skills.sh) | 4.12.0 | Design authority: PRODUCT.md, DESIGN.md, tokens, the direction roll, the mechanical detector |
| `design-taste-frontend` | 2.5.1 | Advisory craft reference for layout rhythm, copy voice, cards, photography |
| `web-design-guidelines` (Vercel) | 1.1.0 | Pre-ship compliance review against the Web Interface Guidelines |

To reproduce the workflow, install them to `~/.claude/skills/` and run
`impeccable context` from the project root. Node 22+ and a Chromium-family
browser are required.

## Content and attribution

The MIT licence in [`LICENSE`](LICENSE) **covers the source code only**.
Photographs, badge artwork, biography text and the archived previous site are
excluded and reserved. See the licence file for specifics.

`archived-static/` is a byte-verified record of the previous version of this
website, kept as a recovery baseline.
