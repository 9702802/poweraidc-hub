import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { splitFrontmatter } from '../../scripts/validate/lib';
import { dailyItemSchema, TOPICS, type DailyItem } from '../../scripts/validate/schema';

export type Topic = (typeof TOPICS)[number];

export interface TopicMeta {
  id: Topic;
  label: string;
  zhLabel: string;
}

export const TOPIC_LIST: readonly TopicMeta[] = [
  { id: 'ai-datacenter-power', label: 'AI Data Center Power', zhLabel: 'AI 資料中心電力' },
  { id: 'power-conversion', label: 'Power Conversion', zhLabel: '電力轉換拓撲' },
  { id: 'wide-bandgap', label: 'Wide-Bandgap (GaN/SiC)', zhLabel: '寬能隙元件' },
  { id: 'thermal-cooling', label: 'Thermal & Cooling', zhLabel: '散熱與液冷' },
  { id: 'components', label: 'Components & PCB', zhLabel: '被動元件與 PCB' },
  { id: 'standards', label: 'Standards & Specs', zhLabel: '標準與規範' },
  { id: 'grid-energy', label: 'Grid & Energy Storage', zhLabel: '電網與儲能' },
] as const;

export const TOPIC_MAP: Readonly<Record<Topic, TopicMeta>> = Object.fromEntries(
  TOPIC_LIST.map((t) => [t.id, t]),
) as Record<Topic, TopicMeta>;

export interface DailyEntry {
  slug: string;
  filename: string;
  data: DailyItem;
  body: string;
}

const DAILY_DIR = resolve(process.cwd(), 'src', 'content', 'daily');

/**
 * Loads and validates all daily briefing markdown files from src/content/daily/.
 * Uses dailyItemSchema directly from scripts/validate/schema.ts as the single source of truth.
 */
export function loadDailyItems(dir: string = DAILY_DIR): DailyEntry[] {
  if (!existsSync(dir)) return [];

  const entries: DailyEntry[] = [];
  const filenames = readdirSync(dir)
    .filter((name) => name.endsWith('.md') && !name.startsWith('.'))
    .sort();

  for (const filename of filenames) {
    const raw = readFileSync(join(dir, filename), 'utf8');
    const parsed = splitFrontmatter(raw);
    if (!parsed) {
      throw new Error(`Invalid daily item frontmatter: ${filename}`);
    }
    const result = dailyItemSchema.safeParse(parsed.data);
    if (!result.success) {
      const msg = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`Daily item schema error in ${filename}: ${msg}`);
    }
    entries.push({
      slug: filename.slice(0, -3),
      filename,
      data: result.data,
      body: parsed.body.trim(),
    });
  }

  entries.sort((a, b) => {
    const byDate = b.data.date.localeCompare(a.data.date);
    if (byDate !== 0) return byDate;
    const byRetrieved = b.data.verification.retrievedAt.localeCompare(a.data.verification.retrievedAt);
    if (byRetrieved !== 0) return byRetrieved;
    return a.slug.localeCompare(b.slug);
  });

  return entries;
}
