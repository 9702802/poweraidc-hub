import { z } from 'zod';
import { normalizeUrl } from '../validate/lib';

export function eventKey(raw: string): string {
  const u = new URL(normalizeUrl(raw));
  // Only known vendor event routes. Never merge unrelated hosts, path prefixes or query IDs.
  if (u.origin === 'https://www.infineon.com' && !u.search) {
    const m = /^\/(?:[a-z]{2}\/)?(technology-news|press-release)\/(\d{4})\/(inf(?:tn|pr)\d{6}-\d+)$/.exec(u.pathname);
    if (m) return [u.origin, m[1], m[2], m[3]].join('/');
  }
  return normalizeUrl(raw);
}

export function validDay(day: string): boolean {
  const t = Date.parse(day + 'T00:00:00Z');
  return /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day;
}

// The model cannot supply a date without independent evidence. Only explicit publication fields count.
export function dateEvidence(html: string, feed: string | null, today: string, cutoff: string) {
  const days = new Set<string>();
  if (feed) days.add(feed);
  for (const m of html.matchAll(/"datePublished"\s*:\s*"([^"]+)"|<meta\b[^>]*>|(?:\bPublished|\bRelease date)\s*:?\s*(\d{4}-\d\d-\d\d)\b/gi)) {
    const meta = /(?:property|name|itemprop)=["'](?:article:published_time|datePublished)["']/i.test(m[0])
      ? /content=["']([^"']+)["']/i.exec(m[0])?.[1] : undefined;
    const day = m[1] ?? m[2] ?? meta;
    if (day) days.add(day.split(/[Tt]/)[0]!);
  }
  const [value] = days;
  if (!value) return { reason: 'date_missing' };
  if (days.size > 1) return { reason: 'date_conflict' };
  if (!validDay(value) || value > today || value < cutoff) return { reason: 'date_invalid_or_stale' };
  return { value };
}

export function scopeDecision(title: string, text: string) {
  const focus = title + ' ' + text.slice(0, 450);
  const converter = /\b(?:DC[-/]DC|AC[-/]DC|converter|inverter|gate driver|power supply|PFC|MOSFET|HEMT)\b|電源轉換|轉換器/i;
  if (/\b(?:headlamps?|headlights?|adaptive driving beam|scheinwerfer)\b|頭燈|車燈/i.test(focus))
    return converter.test(focus) ? 'review' : 'exclude';
  if (/supply agreement|supply contract|liefervereinbarung|liefervertrag|供應協議/i.test(focus)) return 'review';
  return 'candidate';
}

const record = z.object({
  url: z.string().url().startsWith('https://'), docVersion: z.string().min(1).max(60),
  snapshot: z.string().regex(/^[a-f0-9]{64}$/), publishedAt: z.string().refine(validDay),
}).strict();
export type RecordItem = z.infer<typeof record>;
export const historySchema = z.object({ schema: z.literal(1), records: z.array(record).max(10000) }).strict();

export function compareRecord(prev: RecordItem, next: RecordItem) {
  return eventKey(prev.url) !== eventKey(next.url) ? 'distinct' :
    prev.docVersion === next.docVersion && prev.snapshot === next.snapshot && prev.publishedAt === next.publishedAt
      ? 'duplicate' : 'revision_review';
}
