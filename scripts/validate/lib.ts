/**
 * Independent content validator. Pure functions; the CLI in validate-content.ts does the I/O.
 * Protected by CODEOWNERS. Dot and the site build must not modify this file.
 */
import { createHash } from 'node:crypto';
import { parse as parseYaml } from 'yaml';
import { dailyItemSchema, type DailyItem } from './schema';

export type ErrorCode =
  | 'NOT_MARKDOWN' | 'BAD_FRONTMATTER' | 'SCHEMA' | 'FILENAME_DATE_MISMATCH' | 'DATE_ORDER'
  | 'RAW_HTML_OR_MDX' | 'UNSAFE_LINK' | 'SNAPSHOT_MISSING' | 'SNAPSHOT_HASH_MISMATCH'
  | 'NUMBER_NOT_IN_SOURCE' | 'FINGERPRINT_MISMATCH' | 'DUPLICATE'
  | 'SOURCE_BLOCKED' | 'SOURCE_BROKEN';

export interface Issue { file: string; code: ErrorCode; detail: string }

export type UrlCheck = { status: 'ok' } | { status: 'blocked' | 'broken'; detail: string };
export type UrlChecker = (url: string) => Promise<UrlCheck>;

export interface InputFile { path: string; raw: string }

// ---------- parsing ----------

export function splitFrontmatter(raw: string): { data: unknown; body: string } | null {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!m) return null;
  return { data: parseYaml(m[1] ?? ''), body: m[2] ?? '' };
}

// ---------- normalization & fingerprint ----------

export function normalizeUrl(u: string): string {
  const url = new URL(u);
  url.hash = '';
  url.hostname = url.hostname.toLowerCase();
  for (const k of [...url.searchParams.keys()]) if (/^utm_|^fbclid$|^gclid$/i.test(k)) url.searchParams.delete(k);
  let s = url.toString();
  if (s.endsWith('/') && url.pathname !== '/') s = s.slice(0, -1);
  return s;
}

export function normalizeText(s: string): string {
  return s.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** fingerprint = sha256( normalizeUrl(sourceUrl) \n docVersion \n normalizeText(body) ) */
export function computeFingerprint(sourceUrl: string, docVersion: string, body: string): string {
  return sha256Hex(`${normalizeUrl(sourceUrl)}\n${docVersion.trim()}\n${normalizeText(body)}`);
}

export function sha256Hex(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex');
}

// ---------- raw HTML / MDX ----------

const HTML_RE = /<\s*[a-zA-Z!\/?][^>]*>/;     // tags, comments, doctype, autolinks
const MDX_RE = /^\s*(import|export)\s/m;      // ESM in MDX
const JSX_EXPR_RE = /\{[^}]*\}/;              // {expr}
const UNSAFE_LINK_RE = /\]\(\s*(javascript|data|vbscript):/i;

export function findMarkupIssues(text: string): { code: ErrorCode; detail: string }[] {
  const out: { code: ErrorCode; detail: string }[] = [];
  const html = HTML_RE.exec(text);
  if (html) out.push({ code: 'RAW_HTML_OR_MDX', detail: `raw HTML: ${html[0].slice(0, 60)}` });
  if (MDX_RE.test(text)) out.push({ code: 'RAW_HTML_OR_MDX', detail: 'import/export statement' });
  const jsx = JSX_EXPR_RE.exec(text);
  if (jsx) out.push({ code: 'RAW_HTML_OR_MDX', detail: `JSX/MDX expression: ${jsx[0].slice(0, 60)}` });
  if (UNSAFE_LINK_RE.test(text)) out.push({ code: 'UNSAFE_LINK', detail: 'javascript:/data:/vbscript: link' });
  return out;
}

// ---------- numbers must appear in the source snapshot ----------

/** Canonical form: commas removed, "3.30" → "3.3", "0.50" → "0.5", "007" → "7". */
export function canonicalNumber(tok: string): string {
  const n = Number(tok.replace(/,/g, ''));
  return Number.isFinite(n) ? String(n) : tok;
}

export function extractNumbers(text: string): string[] {
  const cleaned = text
    .replace(/\]\([^)]*\)/g, ']')          // drop link targets
    .replace(/https?:\/\/\S+/g, ' ')       // drop bare URLs
    .replace(/^\s*\d+[.)]\s/gm, ' ');      // drop ordered-list markers
  const toks = cleaned.match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g) ?? [];
  return toks.map(canonicalNumber);
}

export function numbersMissingFromSnapshot(claimText: string, snapshot: string): string[] {
  const have = new Set(extractNumbers(snapshot));
  return [...new Set(extractNumbers(claimText))].filter((n) => !have.has(n));
}

// ---------- main ----------

export interface ValidateOptions {
  snapshots: Map<string, string>;   // snapshotSha256 → text
  checkUrl?: UrlChecker;            // omit for --offline
  today?: string;                   // YYYY-MM-DD, for tests
}

export interface ValidateResult { issues: Issue[]; valid: string[] }

export async function validateItems(files: InputFile[], opts: ValidateOptions): Promise<ValidateResult> {
  const issues: Issue[] = [];
  const parsed: { file: string; item: DailyItem; body: string }[] = [];
  const today = opts.today ?? new Date().toISOString().slice(0, 10);

  for (const f of files) {
    const add = (code: ErrorCode, detail: string) => issues.push({ file: f.path, code, detail });
    if (!f.path.endsWith('.md')) { add('NOT_MARKDOWN', 'auto content must be .md (no .mdx/.html)'); continue; }
    let fm: ReturnType<typeof splitFrontmatter>;
    try { fm = splitFrontmatter(f.raw); } catch (e) { add('BAD_FRONTMATTER', String(e)); continue; }
    if (!fm) { add('BAD_FRONTMATTER', 'missing --- frontmatter ---'); continue; }
    const res = dailyItemSchema.safeParse(fm.data);
    if (!res.success) {
      for (const i of res.error.issues) add('SCHEMA', `${i.path.join('.') || '(root)'}: ${i.message}`);
      continue;
    }
    const item = res.data;
    const body = fm.body;
    const base = f.path.split('/').pop() ?? '';
    if (!base.startsWith(`${item.date}-`)) add('FILENAME_DATE_MISMATCH', `filename must start with ${item.date}-`);
    if (item.sourcePublishedAt > item.date) add('DATE_ORDER', 'sourcePublishedAt is after date');
    if (item.date > today) add('DATE_ORDER', 'date is in the future');

    const allText = [item.title, item.operatingCondition, item.engineeringImpact, item.docVersion, body].join('\n');
    for (const m of findMarkupIssues(allText)) add(m.code, m.detail);

    const snap = opts.snapshots.get(item.verification.snapshotSha256);
    if (snap === undefined) {
      add('SNAPSHOT_MISSING', `data/snapshots/${item.verification.snapshotSha256}.txt not found`);
    } else {
      if (sha256Hex(snap) !== item.verification.snapshotSha256) add('SNAPSHOT_HASH_MISMATCH', 'snapshot content does not match its hash');
      const claims = [item.title, item.operatingCondition, item.engineeringImpact, body].join('\n');
      const missing = numbersMissingFromSnapshot(claims, snap);
      if (missing.length) add('NUMBER_NOT_IN_SOURCE', `not found in source snapshot: ${missing.join(', ')}`);
    }

    const fp = computeFingerprint(item.sourceUrl, item.docVersion, body);
    if (fp !== item.fingerprint) add('FINGERPRINT_MISMATCH', `expected ${fp}`);

    if (opts.checkUrl) {
      const r = await opts.checkUrl(item.sourceUrl);
      if (r.status === 'blocked') add('SOURCE_BLOCKED', r.detail);
      if (r.status === 'broken') add('SOURCE_BROKEN', r.detail);
    }
    parsed.push({ file: f.path, item, body });
  }

  // dedupe: same fingerprint, or same (normalized URL, docVersion)
  const seenFp = new Map<string, string>();
  const seenSrc = new Map<string, string>();
  for (const p of parsed) {
    const fpPrev = seenFp.get(p.item.fingerprint);
    if (fpPrev) issues.push({ file: p.file, code: 'DUPLICATE', detail: `same fingerprint as ${fpPrev}` });
    else seenFp.set(p.item.fingerprint, p.file);
    const key = `${normalizeUrl(p.item.sourceUrl)}#${p.item.docVersion.trim()}`;
    const srcPrev = seenSrc.get(key);
    if (srcPrev) issues.push({ file: p.file, code: 'DUPLICATE', detail: `same source+docVersion as ${srcPrev}` });
    else seenSrc.set(key, p.file);
  }

  const bad = new Set(issues.map((i) => i.file));
  return { issues, valid: files.map((f) => f.path).filter((p) => !bad.has(p)) };
}

// ---------- network ----------

export function classifyStatus(status: number): UrlCheck {
  if (status >= 200 && status < 300) return { status: 'ok' };
  if ([401, 403, 429, 451].includes(status)) return { status: 'blocked', detail: `HTTP ${status}` };
  return { status: 'broken', detail: `HTTP ${status}` };
}

export function makeFetchChecker(timeoutMs = 15000): UrlChecker {
  return async (url) => {
    const attempt = async (method: 'HEAD' | 'GET') => {
      const res = await fetch(url, {
        method, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs),
        headers: { 'user-agent': 'poweraidc-hub-validator/1.0' },
      });
      await res.body?.cancel();
      return res.status;
    };
    try {
      let s = await attempt('HEAD');
      if (s === 405 || s === 403 || s === 501) s = await attempt('GET'); // many sites refuse HEAD
      return classifyStatus(s);
    } catch (e) {
      return { status: 'blocked', detail: `network: ${(e as Error).message}` };
    }
  };
}
