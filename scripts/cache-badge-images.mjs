#!/usr/bin/env node
/**
 * Caches Credly badge artwork locally.
 *
 * Why: the deployed site must work when Credly is unreachable, and twenty
 * cross-origin image requests is both a performance and a privacy cost for
 * every visitor.
 *
 * Badge artwork is trademark material. It is resized and re-encoded for
 * delivery but never recoloured, cropped, or restyled, and the original
 * source URL is recorded alongside each file.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { guardedFetch } from './lib/fetch-guard.mjs';

const CREDS = new URL('../src/content/data/credentials.json', import.meta.url);
const DIR = new URL('../public/images/badges/', import.meta.url);
const ATTR = new URL('../public/images/badges/SOURCES.json', import.meta.url);
const SIZE = 128; // rendered at 48px, so this stays crisp at 2x

async function main() {
  const creds = JSON.parse(await readFile(CREDS, 'utf8'));
  await mkdir(DIR, { recursive: true });

  const sources = [];
  let fetched = 0, cached = 0, failed = 0;

  for (const c of creds) {
    const remote = c.image;
    const local = `/images/badges/${c.id}.webp`;
    const file = new URL(`${c.id}.webp`, DIR);

    if (!remote || remote.startsWith('/images/badges/')) {
      // Already localised by a previous run.
      sources.push({ id: c.id, name: c.name, local: c.image, source: c.imageSource ?? null });
      cached += 1;
      continue;
    }
    if (existsSync(file)) {
      c.imageSource = remote;
      c.image = local;
      sources.push({ id: c.id, name: c.name, local, source: remote });
      cached += 1;
      continue;
    }
    try {
      const { buffer } = await guardedFetch(remote, {
        allowedHosts: ['images.credly.com'],
        accept: 'image/*',
        expectContentType: /^image\//i,
        maxBytes: 3_000_000,
      });
      // Contain, never crop: the mark keeps its own proportions.
      const out = await sharp(buffer)
        .resize(SIZE, SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 90 })
        .toBuffer();
      await writeFile(file, out);
      c.imageSource = remote;
      c.image = local;
      sources.push({ id: c.id, name: c.name, local, source: remote });
      fetched += 1;
    } catch (err) {
      console.warn(`  badge image failed for ${c.name}: ${err.message}`);
      failed += 1;
      // Leave the remote URL in place rather than losing the artwork.
      sources.push({ id: c.id, name: c.name, local: null, source: remote });
    }
  }

  await writeFile(CREDS, `${JSON.stringify(creds, null, 2)}\n`);
  await writeFile(ATTR, `${JSON.stringify({
    note: 'Badge artwork is the trademark of its issuer, cached here unmodified apart from resizing and re-encoding for delivery. Each entry records the original Credly source.',
    badges: sources,
  }, null, 2)}\n`);

  console.log(`badge images: ${fetched} fetched, ${cached} already cached, ${failed} failed`);
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
