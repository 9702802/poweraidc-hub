import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'zod';
import { dailyItemSchema } from '../scripts/validate/schema';

function normalizeYamlDates(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return raw;
  }

  const record: Record<string, unknown> = { ...(raw as Record<string, unknown>) };

  if (record.date instanceof Date && !Number.isNaN(record.date.getTime())) {
    record.date = record.date.toISOString().slice(0, 10);
  }
  if (record.sourcePublishedAt instanceof Date && !Number.isNaN(record.sourcePublishedAt.getTime())) {
    record.sourcePublishedAt = record.sourcePublishedAt.toISOString().slice(0, 10);
  }
  if (
    typeof record.verification === 'object' &&
    record.verification !== null &&
    !Array.isArray(record.verification)
  ) {
    const verification: Record<string, unknown> = {
      ...(record.verification as Record<string, unknown>),
    };
    if (verification.retrievedAt instanceof Date && !Number.isNaN(verification.retrievedAt.getTime())) {
      verification.retrievedAt = verification.retrievedAt.toISOString();
    }
    record.verification = verification;
  }

  return record;
}

/**
 * Single source of truth for Astro's `daily` content collection.
 * Imports dailyItemSchema directly from scripts/validate/schema.ts instead of redefining it.
 * Normalizes unquoted YAML dates parsed as Date by Astro's glob loader back to ISO strings.
 * Protected by CODEOWNERS.
 */
const daily = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/daily' }),
  schema: z.preprocess(normalizeYamlDates, dailyItemSchema),
});

export const collections = { daily };
