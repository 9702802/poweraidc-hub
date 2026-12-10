import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { dailyItemSchema } from '../scripts/validate/schema';

/**
 * Single source of truth for Astro's `daily` content collection.
 * Imports dailyItemSchema directly from scripts/validate/schema.ts instead of redefining it.
 * Protected by CODEOWNERS.
 */
const daily = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/daily' }),
  schema: dailyItemSchema,
});

export const collections = { daily };
