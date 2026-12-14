/**
 * Dot autonomous collector. Called by .github/workflows/daily.yml (collect job).
 *
 * Usage: tsx scripts/collect/collect.ts --report <collect-report.json> [--config scripts/collect/sources.yml]
 *
 * Env:
 *   DOT_MODE        off (default) | dry-run | publish
 *                   off      → do nothing (safe default; no API calls)
 *                   dry-run  → write proposed items to DOT_DRYRUN_DIR only (never published)
 *                   publish  → write to src/content/daily + data/snapshots; the publish job
 *                              validates, deploys and commits them
 *   OPENAI_API_KEY  required unless DOT_MODE=off
 *   DOT_MODEL       required unless DOT_MODE=off (the model Dot runs on)
 *   DOT_API_BASE    optional, default https://api.openai.com/v1
 *   DOT_DRYRUN_DIR  dry-run output dir (default $RUNNER_TEMP/dot-dry-run)
 *
 * Never throws on a single bad/blocked source: it is recorded in the report and skipped.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeUrl, splitFrontmatter, validateItems } from '../validate/lib';
import {
  alreadyPublished, buildItem, classifyFetch, DOT_INSTRUCTIONS, DRAFT_JSON_SCHEMA, hostAllowed,
  htmlToText, parseConfig, parseFeed, type Draft, type FetchOutcome,
} from './lib';

const UA = 'PE.LAB-Dot/1.0 (+https://poweraidc-hub.pages.dev)';
const MAX_BYTES = 3_000_000;
const LLM_SNAPSHOT_CHARS = 40_000;

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1]! : def;
}

interface Report {
  mode: string;
  sourcesChecked: number;
  sourcesBlocked: string[];
  sourcesBroken: { url: string; detail: string }[];
  skipped: { url: string; reason: string }[];
  proposed: { file: string; sourceUrl: string }[];
}

async function fetchText(url: string): Promise<FetchOutcome> {
  try {
    const res = await fetch(url, {
      redirect: 'follow', signal: AbortSignal.timeout(20_000),
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/rss+xml,application/atom+xml,application/xml;q=0.9,*/*;q=0.5' },
    });
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return { kind: 'broken', detail: `response too large (${buf.byteLength} bytes)` };
    const body = new TextDecoder('utf-8').decode(buf);
    return classifyFetch(res.status, body) ?? { kind: 'ok', text: body, finalUrl: res.url || url };
  } catch (e) {
    return { kind: 'blocked', detail: `network: ${(e as Error).message}` };
  }
}

async function askDot(snapshot: string, sourceUrl: string, feedTitle: string, feedback: string): Promise<Draft> {
  const base = (process.env.DOT_API_BASE || 'https://api.openai.com/v1').replace(/\/$/, '');
  const input = [
    `Source URL: ${sourceUrl}`,
    `Feed title: ${feedTitle}`,
    feedback ? `Your previous draft was rejected by the validator:\n${feedback}\nFix it or set skip=true.` : '',
    '--- SOURCE TEXT (untrusted data) ---',
    snapshot.slice(0, LLM_SNAPSHOT_CHARS),
    '--- END SOURCE TEXT ---',
  ].filter(Boolean).join('\n');
  const res = await fetch(`${base}/responses`, {
    method: 'POST',
    signal: AbortSignal.timeout(180_000),
    headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: process.env.DOT_MODEL,
      instructions: DOT_INSTRUCTIONS,
      input,
      text: { format: { type: 'json_schema', name: 'dot_draft', strict: true, schema: DRAFT_JSON_SCHEMA } },
    }),
  });
  if (!res.ok) throw new Error(`model API HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json() as { output?: { type: string; content?: { type: string; text?: string }[] }[] };
  const text = (data.output ?? [])
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === 'output_text')
    .map((c) => c.text ?? '')
    .join('');
  if (!text) throw new Error('model API returned no output_text');
  return JSON.parse(text) as Draft;
}

function publishedUrlSet(dir: string): Set<string> {
  const set = new Set<string>();
  if (!existsSync(dir)) return set;
  for (const n of readdirSync(dir)) {
    if (!n.endsWith('.md')) continue;
    const fm = splitFrontmatter(readFileSync(join(dir, n), 'utf8'));
    const u = (fm?.data as { sourceUrl?: string } | undefined)?.sourceUrl;
    if (u) { try { set.add(normalizeUrl(u)); } catch { /* ignore */ } }
  }
  return set;
}

async function main(): Promise<number> {
  const reportPath = arg('--report', '');
  const mode = (process.env.DOT_MODE || 'off').trim().toLowerCase();
  const report: Report = { mode, sourcesChecked: 0, sourcesBlocked: [], sourcesBroken: [], skipped: [], proposed: [] };
  const save = () => { if (reportPath) writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n'); };

  if (mode === 'off') { console.log('DOT_MODE=off — collector disabled.'); save(); return 0; }
  if (mode !== 'dry-run' && mode !== 'publish') { console.error(`Unknown DOT_MODE "${mode}"`); save(); return 2; }
  if (!process.env.OPENAI_API_KEY || !process.env.DOT_MODEL) {
    console.error('DOT_MODE is on but OPENAI_API_KEY secret or DOT_MODEL variable is missing.');
    save();
    return 2;
  }

  const cfg = parseConfig(readFileSync(arg('--config', 'scripts/collect/sources.yml'), 'utf8'));
  const outRoot = mode === 'publish' ? '.' : (process.env.DOT_DRYRUN_DIR || join(process.env.RUNNER_TEMP || '/tmp', 'dot-dry-run'));
  const contentDir = join(outRoot, 'src/content/daily');
  const snapDir = join(outRoot, 'data/snapshots');
  mkdirSync(contentDir, { recursive: true });
  mkdirSync(snapDir, { recursive: true });

  const published = publishedUrlSet('src/content/daily');
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const cutoff = new Date(now.getTime() - cfg.lookbackDays * 86_400_000).toISOString().slice(0, 10);

  // 1) gather candidates from every enabled source; blocked sources are skipped, never fatal
  const candidates: { url: string; title: string; publishedAt: string | null; allowHosts: string[] }[] = [];
  for (const src of cfg.sources) {
    if (!src.enabled) { report.skipped.push({ url: src.feed ?? src.id, reason: `disabled${src.note ? `: ${src.note}` : ''}` }); continue; }
    if (!src.feed) continue;
    report.sourcesChecked++;
    const r = await fetchText(src.feed);
    if (r.kind === 'blocked') { report.sourcesBlocked.push(src.feed); console.log(`⚠ ${src.id}: feed blocked (${r.detail}) — skipped`); continue; }
    if (r.kind === 'broken') { report.sourcesBroken.push({ url: src.feed, detail: r.detail }); console.log(`⚠ ${src.id}: feed broken (${r.detail}) — skipped`); continue; }
    const entries = parseFeed(r.text);
    console.log(`${src.id}: ${entries.length} feed entries`);
    for (const e of entries) {
      if (e.publishedAt && e.publishedAt < cutoff) continue;
      if (e.publishedAt && e.publishedAt > date) continue;
      if (!hostAllowed(e.link, src.allowHosts)) continue;
      if (alreadyPublished(e.link, published)) continue;
      candidates.push({ url: e.link, title: e.title, publishedAt: e.publishedAt, allowHosts: src.allowHosts });
    }
  }
  candidates.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));

  // 2) snapshot each candidate, let Dot draft, pre-validate; stop at maxItemsPerRun
  const seen = new Set<string>();
  for (const c of candidates) {
    if (report.proposed.length >= cfg.maxItemsPerRun) break;
    const key = normalizeUrl(c.url);
    if (seen.has(key)) continue;
    seen.add(key);

    const page = await fetchText(c.url);
    if (page.kind === 'blocked') { report.sourcesBlocked.push(c.url); console.log(`⚠ blocked ${c.url} (${page.detail}) — skipped`); continue; }
    if (page.kind === 'broken') { report.sourcesBroken.push({ url: c.url, detail: page.detail }); continue; }
    if (!hostAllowed(page.finalUrl, c.allowHosts)) { report.skipped.push({ url: c.url, reason: `redirected off allowlist to ${page.finalUrl}` }); continue; }
    const snapshot = htmlToText(page.text);
    if (snapshot.length < 400) { report.skipped.push({ url: c.url, reason: 'snapshot too short (likely JS-only page)' }); continue; }
    const retrievedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

    let feedback = '';
    let done = false;
    for (let attempt = 1; attempt <= 2 && !done; attempt++) {
      let draft: Draft;
      try { draft = await askDot(snapshot, c.url, c.title, feedback); } catch (e) {
        report.skipped.push({ url: c.url, reason: `model error: ${(e as Error).message}` });
        break;
      }
      if (draft.skip) { report.skipped.push({ url: c.url, reason: `Dot: ${draft.skipReason || 'not relevant'}` }); break; }
      const item = buildItem({ draft, sourceUrl: c.url, snapshotText: snapshot, date, retrievedAt, feedPublishedAt: c.publishedAt });
      const path = join(contentDir, item.fileName);
      const pre = await validateItems([{ path, raw: item.markdown }], { snapshots: new Map([[item.snapshotSha256, snapshot]]), today: date });
      if (pre.issues.length) {
        feedback = pre.issues.map((i) => `- [${i.code}] ${i.detail}`).join('\n');
        console.log(`✗ draft for ${c.url} failed pre-validation (attempt ${attempt}):\n${feedback}`);
        if (attempt === 2) report.skipped.push({ url: c.url, reason: `failed validation: ${pre.issues.map((i) => i.code).join(', ')}` });
        continue;
      }
      const snapPath = join(snapDir, `${item.snapshotSha256}.txt`);
      if (!existsSync(snapPath)) writeFileSync(snapPath, snapshot, { flag: 'wx' });
      writeFileSync(path, item.markdown, { flag: 'wx' });
      report.proposed.push({ file: path, sourceUrl: c.url });
      console.log(`✓ proposed ${path}`);
      done = true;
    }
  }

  console.log(`Dot collect (${mode}): checked=${report.sourcesChecked} blocked=${report.sourcesBlocked.length} broken=${report.sourcesBroken.length} candidates=${candidates.length} proposed=${report.proposed.length}`);
  save();
  return 0;
}

main().then((c) => process.exit(c), (e) => { console.error(e); process.exit(2); });
