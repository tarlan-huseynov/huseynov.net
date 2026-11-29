#!/usr/bin/env node
/**
 * Content guarantees that must hold before anything is published.
 * These are the project's editorial rules, not schema shape: Astro's Zod
 * schemas already cover shape at build time.
 */
import { readFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(`../src/content/data/${p}`, import.meta.url), 'utf8'));

const problems = [];
const fail = (m) => problems.push(m);

const events = read('events.json');
const creds = read('credentials.json');
const recognition = read('recognition.json');
const career = read('career.json');

// --- Events --------------------------------------------------------------
const ids = new Set();
for (const e of events) {
  if (ids.has(e.id)) fail(`duplicate event id: ${e.id}`);
  ids.add(e.id);

  if (e.publicationStatus === 'published') {
    if (!e.roles?.length) fail(`${e.id}: published with no role. Attendance is not contribution.`);
    if (!e.sourceUrl?.startsWith('https://')) fail(`${e.id}: published with no HTTPS source`);
    if (!e.verification?.sourceUrl) fail(`${e.id}: published with no recorded verification source`);
    if (!e.verification?.checkedAt) fail(`${e.id}: published with no verification date`);
    // A role must either be stated by the source or confirmed by the owner.
    if (!e.verification?.roleEvidencedInSource && !e.verification?.roleConfirmedByOwner) {
      fail(`${e.id}: role is neither evidenced in the source nor confirmed by the owner`);
    }
    if (!e.summary || e.summary.length < 20) fail(`${e.id}: summary too thin to state a contribution`);
  }
  if (Number.isNaN(new Date(e.startDate).getTime())) fail(`${e.id}: unparseable startDate`);
  if (e.image && !e.imageRightsNote) fail(`${e.id}: has an image with no rights note`);
}

// --- Credentials ---------------------------------------------------------
const seen = new Set();
for (const c of creds) {
  if (seen.has(c.id)) fail(`duplicate credential id: ${c.id}`);
  seen.add(c.id);
  if (!c.verificationUrl?.startsWith('https://www.credly.com/')) {
    fail(`${c.name}: verification URL is not a Credly badge URL`);
  }
  // Unknown validity is never presented as active.
  if (c.status === 'active' && !c.expiresAt) {
    fail(`${c.name}: marked active with no expiry date recorded`);
  }
  if (c.status === 'active' && c.expiresAt && new Date(c.expiresAt) < new Date()) {
    fail(`${c.name}: marked active but the expiry date has passed`);
  }
}
if (creds.length === 0) fail('credential collection is empty');

// --- Recognition ---------------------------------------------------------
for (const r of recognition) {
  if (r.publicationStatus === 'published' && !r.evidenceUrl) {
    fail(`recognition ${r.id}: published with no evidence URL`);
  }
}
// A recognition must never also be counted as a certification.
const recognitionLabels = new Set(recognition.map((r) => r.label));
for (const c of creds) {
  if (recognitionLabels.has(c.name)) {
    fail(`${c.name} appears both as a recognition and as a certification`);
  }
}

// --- Career --------------------------------------------------------------
if (career.filter((r) => r.current).length !== 1) {
  fail('exactly one career entry must be marked current');
}

// --- Report --------------------------------------------------------------
if (problems.length) {
  console.error('Content validation failed:\n');
  for (const p of problems) console.error(`  - ${p}`);
  process.exitCode = 1;
} else {
  console.log(`Content validation passed: ${events.length} events, ${creds.length} credentials, ${recognition.length} recognitions, ${career.length} career entries.`);
}
