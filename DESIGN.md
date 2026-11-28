# Design

The durable visual system for huseynov.net. Tokens live in `src/styles/tokens.css`;
this file explains why each one holds. The route-level strategy lives in
`.impeccable/surfaces/src-pages-index-astro.md` and is not repeated here.

## The world

**Algorave Source Floor**, chosen by the owner from a dealt hand over the rolled
assignment (The Registry Ledger) and over the pick (The Badge & Lanyard Table).

The idea it carries: engineering and community work shown as **a live set** — a thing
performed in a room, in front of people, with layers a visitor can follow. It refuses
the arrangement this category otherwise lands on, which is a hero, a two-button row,
and a grid of equal cards.

### What the world contributes

- **Topology.** The page is one continuous performance whose sections are layers, not
  a stack of independent panels. A single rule runs the page and every section
  registers against it.
- **Controls and state.** State is announced *before* it takes effect. In the source
  world an edit flashes amber before it sounds; here, a credential nearing expiry and
  an event still upcoming are both marked in amber before they matter to the reader.
- **Composition.** Type at stage scale. Hard line breaks act as bars. Each section has
  one element that is its downbeat and nothing competes with it.
- **Rhythm.** One clock. Every animated thing is a multiple of `--beat`.
- **Responsive.** Narrow viewports follow a single lane rather than reflowing a grid.

### What was translated, and why

The project brief (CLAUDE.md §5) pins deep ink, warm off-white, muted slate and
restrained amber. The source world's phosphor green and magenta on projector black
therefore **do not ship**. The translation is exact rather than approximate: the source
world already reserves amber for "the pattern about to change flashes amber before it
sounds", so amber carries the accent in its original job, and it coincides with the
Golden Jacket reference the brief asks for without copying AWS branding.

The code-buffer **clothes are refused outright**. CLAUDE.md §5 bans terminal gimmicks,
and the skill's own rule is that a component treatment is clothes, not discipline. So
there is no prompt glyph, no blinking caret, no shell chrome, no fake dashboard and no
syntax highlighting. What ships is the stage, the followable layers, and the one clock.
Monospace survives only in a **structural** role: entry indices and small labels, where
it behaves as a ruler rather than as a costume.

## Color

| Token | Value | Job |
|---|---|---|
| `--ink` | `#0d1014` | Page ground |
| `--ink-raised` | `#151a21` | A layer lifted off the ground |
| `--slate` | `#1e252e` | Resting surface for an entry |
| `--slate-line` | `#2b3542` | Structural rule that registers content |
| `--offwhite` | `#f2efe8` | Primary reading voice |
| `--muted` | `#a9b2bd` | Secondary voice |
| `--faint` | `#8e97a3` | Indices and structural smalls |
| `--amber` | `#d9962b` | **The one accent.** Marks what is about to change or needs attention |
| `--amber-bright` | `#f0ae43` | The same signal at hover or focus |
| `--amber-dim` | `#8a6626` | The signal at rest, as a rule or edge |

Strategy: **restrained**, with one accent doing a single, strictly defined job. Dark is
not a default here. The physical scene that forces it: these pages get read on a phone
in a meetup hall with the lights down, and on a laptop at night by someone deciding
whether to invite this person to speak.

**The amber rule is absolute.** Amber never marks something merely because it is
important. It marks state: expiring, upcoming, active, focused. A section heading does
not get amber. A primary action does, because it is the one thing whose state the
visitor is about to change.

Every pair is verified: `--offwhite` 16.6:1, `--muted` 8.9:1, `--faint` 5.2:1 at its
worst surface, `--amber` 6.1:1 at its worst surface, all against their actual grounds.
`--amber-dim` carries 3.6:1 as a structural element. Nothing in this palette ships
below WCAG 2.2 AA for its role.

## Type

- **Display and body: Archivo Variable.** One superfamily, with the width axis pushed
  toward expanded for stage-scale caps and left normal for reading. A grotesque with
  real presence that is still a workhorse at 16px, which a personal site needs because
  the same page carries a name at 7rem and a paragraph at 1rem.
- **Structural smalls: Martian Mono Variable.** Used for entry indices, dates and
  labels. Never for body copy, never as decoration.

Both are OFL and self-hosted through Fontsource, so the site carries no third-party
font request and renders with Credly, Google and every CDN unreachable.

Faces deliberately not used, because they are where generated interfaces cluster:
Fraunces, Playfair Display, Cormorant, Lora, Crimson, Newsreader, Syne, Space Grotesk,
Space Mono, IBM Plex, Inter as display, DM Sans, DM Serif, Outfit, Plus Jakarta Sans,
Instrument Sans.

Scale is fluid and modular (`--t-stage` through `--t-index`); there are no ad hoc sizes.
Hierarchy survives with colour removed, because rank is carried by type scale alone.

## Space and structure

One rhythm (`--s-1` … `--s-32`), more space above a heading than below it, a controlled
`--measure` of 68ch, and `--radius: 2px` — this world is ruled, not rounded.

The **governing rule** at `--rule-offset` runs the page's full height. Sections do not
float; they register against it. This is the single structural idea a visitor should be
able to describe an hour later.

## Motion

One clock. `--beat: 200ms`, `--beat-half`, `--beat-double`, one easing curve. Permitted
moves, from the brief: hover lift, image zoom within its frame, drawn underline, button
press. Banned: tilt, carousels, timed tabs, rotating text, parallax, particles, loading
intros.

`prefers-reduced-motion: reduce` sets every beat to `0ms` at the token level, so motion
is removed once, globally, rather than per component. The page must be fully readable
and fully usable with motion and JavaScript both off.

## Accessibility floor

WCAG 2.2 AA is the implementation target, not an aspiration: visible focus via
`--focus-ring` on every interactive element, semantic landmarks, a skip link, touch
targets at 44px minimum, alt text that describes rather than labels, and no
colour-only state (every amber state also carries text).

## Provenance

`seed:1b1d9d23595dcfe4`. This world replaced the incumbent 2023 Kube CSS site, which is
archived at `archived-static/site/` as evidence and anti-reference only.

**Status:** written before the build, as CLAUDE.md §0.2 and §12 require. The skill's own
flow writes DESIGN.md at finish from the built world; the contract wins on ordering, so
this file is reconciled against what actually shipped during the finish review.
