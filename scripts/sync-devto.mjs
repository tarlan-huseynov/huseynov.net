#!/usr/bin/env node
/**
 * Syncs published dev.to articles.
 *
 * Unlike the Credly profile route, this IS a documented public API
 * (https://developers.forem.com/api), so it needs no adapter isolation.
 * It still follows the same rules as every other provider here: a failure
 * keeps the last known good records rather than emptying the collection,
 * and invalid data never replaces a good record.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { guardedFetch } from './lib/fetch-guard.mjs';

const USERNAME = 'tarlan-huseynov';
const OUT = new URL('../src/content/data/writing.json', import.meta.url);

async function readJsonOr(p, fallback) {
  try { return JSON.parse(await readFile(p, 'utf8')); } catch { return fallback; }
}

function validate(r) {
  const p = [];
  if (!r.id) p.push('missing id');
  if (!r.title || r.title.length < 4) p.push('missing title');
  if (!r.url?.startsWith('https://dev.to/')) p.push('url is not a dev.to article');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.publishedAt ?? '')) p.push('bad publishedAt');
  return p;
}

async function main() {
  const previous = await readJsonOr(OUT, []);
  let incoming;
  try {
    const { buffer } = await guardedFetch(
      `https://dev.to/api/articles?username=${encodeURIComponent(USERNAME)}&per_page=100`,
      { allowedHosts: ['dev.to'] },
    );
    incoming = JSON.parse(buffer.toString('utf8'));
    if (!Array.isArray(incoming)) throw new Error('unexpected shape');
  } catch (err) {
    console.warn(`dev.to unavailable (${err.message}); keeping ${previous.length} cached articles.`);
    if (previous.length === 0) process.exitCode = 1;
    return;
  }

  const records = [];
  for (const a of incoming) {
    const rec = {
      id: String(a.id),
      title: a.title,
      url: a.url,
      publishedAt: (a.published_at ?? '').slice(0, 10),
      // The publication an article appeared under, when it is not self-published.
      publication: a.organization?.name ?? null,
      tags: Array.isArray(a.tag_list) ? a.tag_list.slice(0, 4) : [],
      reactions: Number(a.public_reactions_count ?? 0),
      publicationStatus: 'published',
    };
    const problems = validate(rec);
    if (problems.length) {
      console.warn(`  skipped "${rec.title}": ${problems.join('; ')}`);
      continue;
    }
    records.push(rec);
  }

  if (records.length === 0) {
    console.error('dev.to returned no valid articles; keeping the cached collection.');
    process.exitCode = previous.length ? 0 : 1;
    return;
  }

  records.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  await writeFile(OUT, `${JSON.stringify(records, null, 2)}\n`);
  console.log(`writing: ${records.length} articles synced from dev.to/${USERNAME}`);
}

main().catch((e) => { console.error('dev.to sync failed:', e.message); process.exitCode = 1; });
