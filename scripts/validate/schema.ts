/**
 * Content schema for daily auto-generated items (src/content/daily/*.md).
 * Single source of truth: the Astro content collection config MUST import this schema
 * instead of redefining it. Protected by CODEOWNERS.
 */
import { z } from 'zod';

export const TOPICS = [
  'ai-datacenter-power', // rack/row power architecture, 48V/800V DC, PSU, BBU
  'power-conversion',    // topologies, control, magnetics
  'wide-bandgap',        // GaN, SiC devices
  'thermal-cooling',     // liquid cooling, thermal design
  'components',          // capacitors, inductors, connectors, PCB
  'standards',           // IPC, IEC, UL, OCP, ORv3 specs
  'grid-energy',         // utility, UPS, storage for data centers
] as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), 'not a real date');
const isoDateTime = z.string().datetime({ offset: true });
const sha256 = z.string().regex(/^[0-9a-f]{64}$/, 'must be 64 lowercase hex chars');

export const verificationSchema = z.object({
  /** When the source was fetched and the snapshot taken. */
  retrievedAt: isoDateTime,
  /** HTTP status of the final response when the snapshot was taken. Must be 200. */
  httpStatus: z.literal(200),
  /** sha256 of the UTF-8 snapshot text stored at data/snapshots/<snapshotSha256>.txt */
  snapshotSha256: sha256,
  /** Who produced the item, e.g. "dot". */
  collectedBy: z.string().min(1),
}).strict();

export const dailyItemSchema = z.object({
  title: z.string().min(5).max(140),
  /** Item date on our site (collection date). Must match the filename prefix. */
  date: isoDate,
  topic: z.enum(TOPICS),
  /** The operating point the claim applies to, e.g. "54V→12V, 1.2 kW, 1 MHz, Ta=25 °C". */
  operatingCondition: z.string().min(5).max(300),
  /** Why an engineer should care, in one or two sentences. */
  engineeringImpact: z.string().min(20).max(600),
  sourceUrl: z.string().url().refine((u) => u.startsWith('https://'), 'must be https'),
  /** Original publish date of the source. Must be <= date. */
  sourcePublishedAt: isoDate,
  /** Datasheet/app-note revision, standard edition, or "n/a" for news without versions. */
  docVersion: z.string().min(1).max(60),
  /** sha256 hex, computed by scripts/validate/fingerprint.ts. */
  fingerprint: sha256,
  verification: verificationSchema,
}).strict();

export type DailyItem = z.infer<typeof dailyItemSchema>;
