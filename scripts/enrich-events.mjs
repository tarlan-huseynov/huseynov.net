#!/usr/bin/env node
/**
 * Caches event artwork from the curated source URLs.
 *
 * CLAUDE.md section 6 governs this: metadata is fetched at refresh time and
 * never on a visitor request, destinations are restricted to an explicit
 * allowlist, remote markup is treated as untrusted input, and a temporary
 * failure keeps the last known good image rather than emptying the record.
 *
 * Two routes, because the two platforms publish different things:
 *
 *   Meetup  — og:image IS the event poster. Taken directly, at the high
 *             resolution variant rather than the 600px one in the markup.
 *
 *   Luhive  — og:image is a GENERATED SHARE CARD, not the poster: white
 *             background, Luhive's own branding, the title repeated as text,
 *             and the real poster inset as a square on the right. Only that
 *             inset is usable here, so it is detected and cropped out. This
 *             is the fragile route; see readLuhivePoster.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { guardedFetch } from './lib/fetch-guard.mjs';

const EVENTS = new URL('../src/content/data/events.json', import.meta.url);
const IMAGE_DIR = new URL('../public/images/events/', import.meta.url);

/** Pages we will read markup from. */
const PAGE_HOSTS = ['www.meetup.com', 'meetup.com', 'luhive.com'];
/** Hosts we will pull image bytes from. */
const IMAGE_HOSTS = ['secure.meetupstatic.com', 'luhive.com'];

const MAX_IMAGE_BYTES = 8_000_000;
/** Rendered at 11rem in the ledger; 2x covers retina without waste. */
const OUTPUT_WIDTH = 704;

function parseArgs() {
  const only = new Set();
  let force = false;
  for (const a of process.argv.slice(2)) {
    if (a === '--force') force = true;
    else if (a.startsWith('--only=')) a.slice(7).split(',').forEach((s) => only.add(s.trim()));
  }
  return { only, force };
}

/**
 * Pulls one meta property out of raw markup.
 *
 * The value is never rendered as HTML and never interpolated into the page;
 * it is a URL that must still survive the fetch guard's allowlist, so a
 * hostile value fails closed rather than reaching a visitor.
 */
function readMeta(html, property) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]*>`,
    'i',
  );
  const tag = html.match(re)?.[0];
  if (!tag) return null;
  const content = tag.match(/content=["']([^"']+)["']/i)?.[1];
  return content ? content.trim() : null;
}

/** Luhive advertises og:image over http; the guard refuses non-HTTPS. */
function toHttps(raw) {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:') u.protocol = 'https:';
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * Meetup serves the same photo at several widths. The markup advertises the
 * 600px variant; `highres_` is the same image an order of magnitude larger,
 * which matters once the thumbnail is rendered on a retina display.
 */
function preferHighRes(url) {
  return url.replace(/\/(\d+)_(\d+\.(?:jpe?g|png|webp))$/i, '/highres_$2');
}

/**
 * Finds the poster inset inside a Luhive share card.
 *
 * The card is a fixed 1200x630 template with the poster as a square on the
 * right. Rather than hardcoding the offsets, the square is detected as the
 * dark bounding box in the right-hand portion of a white canvas, then
 * validated: it must be plausibly square and a sensible share of the card.
 * If the template ever changes shape, detection fails the validation and the
 * caller keeps whatever image the record already had. It does not guess.
 */
async function readLuhivePoster(buffer) {
  const { data, info } = await sharp(buffer)
    .flatten({ background: '#ffffff' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;

  // Well below the card's drop shadow, so the shadow is not read as content.
  const INK = 160;
  let minX = w; let maxX = -1; let minY = h; let maxY = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = Math.floor(w * 0.52); x < w; x += 1) {
      const i = (y * w + x) * c;
      if (data[i] < INK || data[i + 1] < INK || data[i + 2] < INK) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error('no poster inset found in Luhive card');

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const ratio = bw / bh;
  if (ratio < 0.85 || ratio > 1.18) {
    throw new Error(`Luhive inset is not square enough (ratio ${ratio.toFixed(2)})`);
  }
  if (bw < w * 0.2 || bw > w * 0.6) {
    throw new Error(`Luhive inset width ${bw} is implausible for a ${w}px card`);
  }

  const side = Math.min(bw, bh);
  return sharp(buffer)
    .extract({ left: minX, top: minY, width: side, height: side })
    .toBuffer();
}

async function fetchPoster(event) {
  const { buffer: page } = await guardedFetch(event.sourceUrl, {
    allowedHosts: PAGE_HOSTS,
    accept: 'text/html,application/xhtml+xml',
    expectContentType: /html/i,
    maxBytes: 4_000_000,
  });
  const html = page.toString('utf8');

  const advertised = toHttps(
    readMeta(html, 'og:image:secure_url') ?? readMeta(html, 'og:image'),
  );
  if (!advertised) throw new Error('no og:image on the source page');

  const isMeetup = new URL(advertised).hostname.endsWith('meetupstatic.com');
  const target = isMeetup ? preferHighRes(advertised) : advertised;

  let raw;
  let sourceUrl = target;
  try {
    ({ buffer: raw } = await guardedFetch(target, {
      allowedHosts: IMAGE_HOSTS,
      accept: 'image/*',
      expectContentType: /^image\//i,
      maxBytes: MAX_IMAGE_BYTES,
    }));
  } catch (err) {
    if (target === advertised) throw err;
    // The high-resolution variant is a convention, not a guarantee.
    console.warn(`    high-res variant failed (${err.message}); using advertised size`);
    ({ buffer: raw } = await guardedFetch(advertised, {
      allowedHosts: IMAGE_HOSTS,
      accept: 'image/*',
      expectContentType: /^image\//i,
      maxBytes: MAX_IMAGE_BYTES,
    }));
    sourceUrl = advertised;
  }

  const poster = isMeetup ? raw : await readLuhivePoster(raw);
  return { poster, sourceUrl, route: isMeetup ? 'meetup-og' : 'luhive-card-crop' };
}

async function writeWebp(id, poster) {
  const out = new URL(`${id}.webp`, IMAGE_DIR);
  const meta = await sharp(poster).metadata();
  const buf = await sharp(poster)
    .resize({ width: Math.min(OUTPUT_WIDTH, meta.width ?? OUTPUT_WIDTH), withoutEnlargement: true })
    .webp({ quality: 74 })
    .toBuffer();
  await writeFile(out, buf);
  const final = await sharp(buf).metadata();
  return { path: `/images/events/${id}.webp`, bytes: buf.byteLength, width: final.width, height: final.height };
}

async function main() {
  const { only, force } = parseArgs();
  const events = JSON.parse(await readFile(EVENTS, 'utf8'));
  await mkdir(IMAGE_DIR, { recursive: true });

  let updated = 0; let kept = 0; let failed = 0;

  for (const event of events) {
    if (only.size > 0 && !only.has(event.id)) continue;
    if (event.image && !force) { kept += 1; continue; }

    process.stdout.write(`  ${event.id} … `);
    try {
      const { poster, sourceUrl, route } = await fetchPoster(event);
      const written = await writeWebp(event.id, poster);
      event.image = written.path;
      // Stored so the markup can carry width/height and reserve the box,
      // which is what keeps CLS at zero with fifteen lazy-loaded thumbnails.
      event.imageWidth = written.width;
      event.imageHeight = written.height;
      event.imageAlt = `Event artwork for ${event.title}`;
      event.imageSourceUrl = sourceUrl;
      event.imageRightsNote =
        `Event artwork published by the organiser on ${event.platform}, cached locally for display. Retrieved via ${route}.`;
      updated += 1;
      console.log(`ok (${written.width}x${written.height}, ${(written.bytes / 1024).toFixed(0)} KB, ${route})`);
    } catch (err) {
      failed += 1;
      // Last known good wins: a failure never clears an image already cached.
      console.log(`failed — ${err.message}${event.image ? ' (keeping cached image)' : ''}`);
    }
  }

  await writeFile(EVENTS, `${JSON.stringify(events, null, 2)}\n`);
  console.log(`\nEvent artwork: ${updated} updated, ${kept} already cached, ${failed} failed.`);
  // A total failure is worth a non-zero exit; partial coverage is not, since
  // the typographic fallback still renders a complete, readable entry.
  if (updated === 0 && failed > 0 && kept === 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
