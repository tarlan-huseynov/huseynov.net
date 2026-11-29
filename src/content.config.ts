import { defineCollection } from 'astro:content';
import { z } from 'zod';
import { file } from 'astro/loaders';

/** Roles the contract permits. Attendance is not a contribution and is not here. */
const Role = z.enum([
  'Organizer',
  'Speaker',
  'Workshop Facilitator',
  'Moderator',
  'Community Contributor',
]);

/** Keeps an unverified record out of the production build. */
const PublicationStatus = z.enum(['draft', 'published']);

const httpsUrl = z.url().refine((u) => u.startsWith('https://'), {
  message: 'Source URLs must be HTTPS',
});

const events = defineCollection({
  loader: file('src/content/data/events.json'),
  schema: z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    /** ISO 8601. Past vs upcoming is derived from this, never hand-labelled. */
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/),
    endDate: z.string().nullable().default(null),
    timeZone: z.string().default('Asia/Baku'),
    location: z.string().min(1),
    online: z.boolean().default(false),
    roles: z.array(Role).min(1),
    /** Must say what Tarlan actually did, not what the event was. */
    summary: z.string().min(1),
    topics: z.array(z.string()).default([]),
    sourceUrl: httpsUrl,
    platform: z.enum(['Meetup', 'Luhive', 'LinkedIn', 'Other']),
    image: z.string().nullable().default(null),
    /** Written by enrich-events so the thumbnail can reserve its box. */
    imageWidth: z.number().int().positive().nullable().default(null),
    imageHeight: z.number().int().positive().nullable().default(null),
    imageAlt: z.string().nullable().default(null),
    imageSourceUrl: httpsUrl.nullable().default(null),
    imageRightsNote: z.string().nullable().default(null),
    links: z.array(z.object({ label: z.string(), url: httpsUrl })).default([]),
    featured: z.boolean().default(false),
    publicationStatus: PublicationStatus,
    verification: z.object({
      sourceUrl: httpsUrl.nullable().default(null),
      checkedAt: z.string().nullable().default(null),
      /** True only where the source itself names Tarlan's role in its own text. */
      roleEvidencedInSource: z.boolean().default(false),
      /** Date the owner confirmed the role, where the source does not state it. */
      roleConfirmedByOwner: z.string().nullable().default(null),
      note: z.string().nullable().default(null),
    }),
  }),
});

const credentials = defineCollection({
  loader: file('src/content/data/credentials.json'),
  schema: z.object({
    /** Credly badge assertion id. Stable, and the key the sync writes against. */
    id: z.uuid(),
    name: z.string().min(1),
    issuer: z.string().min(1),
    image: z.string().nullable().default(null),
    issuedAt: z.string().nullable().default(null),
    expiresAt: z.string().nullable().default(null),
    /**
     * Faithful to the provider. 'unknown' is never rendered as active:
     * absence of evidence is not validity.
     */
    status: z.enum(['active', 'expired', 'unknown']),
    verificationUrl: httpsUrl,
    source: z.enum(['credly-profile-listing', 'credly-obi-v2', 'manual']),
    /** Credly's own classification. Only 'Certification' reaches this grid. */
    typeCategory: z.string().nullable().default(null),
    /** Original Credly artwork URL, kept for attribution once cached locally. */
    imageSource: z.url().nullable().default(null),
    lastSyncedAt: z.string().nullable().default(null),
    publicationStatus: PublicationStatus,
  }),
});

const career = defineCollection({
  loader: file('src/content/data/career.json'),
  schema: z.object({
    id: z.string().min(1),
    role: z.string().min(1),
    organization: z.string().min(1),
    startDate: z.string(),
    endDate: z.string().nullable().default(null),
    location: z.string().nullable().default(null),
    summary: z.string().nullable().default(null),
    current: z.boolean().default(false),
    publicationStatus: PublicationStatus,
  }),
});

const recognition = defineCollection({
  loader: file('src/content/data/recognition.json'),
  schema: z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    /** Kept distinct: a recognition is never rendered as a certification. */
    kind: z.enum(['membership', 'recognition', 'community-role']),
    context: z.string().min(1),
    evidenceUrl: httpsUrl.nullable().default(null),
    evidenceNote: z.string().nullable().default(null),
    publicationStatus: PublicationStatus,
  }),
});

const writing = defineCollection({
  loader: file('src/content/data/writing.json'),
  schema: z.object({
    id: z.string().min(1),
    title: z.string().min(4),
    url: httpsUrl,
    publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    /** Set when the article ran under a publication rather than self-published. */
    publication: z.string().nullable().default(null),
    tags: z.array(z.string()).default([]),
    reactions: z.number().int().nonnegative().default(0),
    publicationStatus: PublicationStatus,
  }),
});

export const collections = { events, credentials, career, recognition, writing };
