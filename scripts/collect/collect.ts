/**
 * Dot autonomous collector. Called by .github/workflows/daily.yml (collect job).
 *
 * Usage: tsx scripts/collect/collect.ts --report <collect-report.json> [--config scripts/collect/sources.yml]
 *
 * Env:
 *   DOT_MODE        off (default) | dry-run only
 *   --history-in    previous trusted collect-history.json, optional on first run
 *   OPENAI_API_KEY  required unless DOT_MODE=off
 *   DOT_MODEL       required unless DOT_MODE=off (the model Dot runs on)
 *   DOT_API_BASE    optional, default https://api.openai.com/v1
 *   DOT_DRYRUN_DIR  dry-run output dir (default $RUNNER_TEMP/dot-dry-run)
 *
 * Never throws on a single bad/blocked source: it is recorded in the report and skipped.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, realpathSync, lstatSync } from 'node:fs';
import { join, resolve, relative, sep, dirname } from 'node:path';
import { eventKey, dateEvidence, historySchema, scopeDecision, compareRecord, type RecordItem } from './review';
import { sha256Hex, normalizeUrl, splitFrontmatter, validateItems } from '../validate/lib';
import {
  buildItem, classifyFetch, DOT_INSTRUCTIONS, DRAFT_JSON_SCHEMA, hostAllowed,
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
  history: 'new' | 'restored';
  feeds: { id: string; state: string; detail?: string; entries?: number; latest?: string | null; fresh?: number }[];
  manual: { url: string; reason: string; snapshot?: string; revision?: RecordItem }[];
  counts: Record<string, number>;
  sourcesBlocked: string[];
  sourcesBroken: { url: string; detail: string }[];
  skipped: { url: string; reason: string }[];
  proposed: { file: string; sourceUrl: string }[];
}

type Reason = 'collector_disabled' | 'source_disabled' | 'no_sources' | 'configuration_error'
  | 'source_blocked' | 'source_broken' | 'feed_unreadable' | 'empty_feed' | 'stale_feed'
  | 'off_allowlist' | 'snapshot_short' | 'model_error' | 'validation_failed' | 'retry_limit'
  | 'outside_power_scope' | 'manual_review' | 'preview_limit' | 'editorial_skip' | 'duplicate';
type Status = 'disabled' | 'not_checked' | 'failed' | 'partial' | 'needs_review'
  | 'preview_prepared' | 'editorial_skip' | 'duplicate_only' | 'checked_no_qualifying_update';

// A successful process exit only means the collector finished. Never infer publication.
function summarize(r: Report, reasons: Partial<Record<Reason, number>>) {
  const counts = { checked: r.sourcesChecked, prepared: r.proposed.length,
    staged: r.counts.staged!, published: r.counts.published!, duplicates: r.counts.duplicates!, manual: r.manual.length };
  const failed = reasons.configuration_error || reasons.source_blocked || reasons.source_broken ||
    reasons.feed_unreadable || reasons.off_allowlist || reasons.snapshot_short ||
    reasons.model_error || reasons.validation_failed || reasons.retry_limit;
  const status: Status =
    reasons.collector_disabled ? 'disabled' :
    failed ? (counts.prepared ? 'partial' : 'failed') :
    !counts.checked ? (reasons.source_disabled ? 'disabled' : 'not_checked') :
    counts.manual || reasons.stale_feed || reasons.preview_limit ? 'needs_review' :
    counts.prepared ? 'preview_prepared' :
    reasons.editorial_skip ? 'editorial_skip' :
    counts.duplicates && counts.duplicates === r.counts.candidates ? 'duplicate_only' :
    'checked_no_qualifying_update';
  return { status, counts, reasons };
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
  const draft = JSON.parse(text);
  if (typeof draft?.skip !== 'boolean' ||
      DRAFT_JSON_SCHEMA.required.some(k => k !== 'skip' && typeof draft[k] !== 'string'))
    throw new Error('Malformed draft');
  return draft as Draft;
}

function publishedRecords(dir: string) {
  const result = new Map<string, RecordItem>();
  if (!existsSync(dir)) return result;
  for (const n of readdirSync(dir)) {
    if (!n.endsWith('.md')) continue;
    const fm = splitFrontmatter(readFileSync(join(dir, n), 'utf8'));
    const d = fm?.data as { sourceUrl?: string; docVersion: string; sourcePublishedAt: string;
      verification?: { snapshotSha256: string } } | undefined;
    if (d?.sourceUrl) result.set(eventKey(d.sourceUrl), { url: d.sourceUrl, snapshot: d.verification?.snapshotSha256 ?? '',
      docVersion: d.docVersion, publishedAt: d.sourcePublishedAt });
  }
  return result;
}

// No output directory or report inside the checkout, including via symlinked parents.
function checkOutput(path: string) {
  let parent = resolve(path);
  while (!existsSync(parent)) parent = dirname(parent);
  const rel = relative(realpathSync(process.cwd()), realpathSync(parent));
  if (rel !== '..' && !rel.startsWith('..' + sep)) throw new Error('Dry-run output must be outside the checkout');
}

async function main(): Promise<number> {
  const reportPath = arg('--report', '');
  if (reportPath) {
    checkOutput(reportPath);
    const stat = lstatSync(reportPath, { throwIfNoEntry: false });
    if (stat && (!stat.isFile() || stat.nlink !== 1)) throw new Error('Expected a regular report file');
  }
  const mode = (process.env.DOT_MODE || 'off').trim().toLowerCase();
  const input = arg('--history-in', '');
  const report: Report = { mode, history: input ? 'restored' : 'new', feeds: [], manual: [],
    counts: { candidates: 0, duplicates: 0, excluded: 0, staged: 0, published: 0 }, sourcesChecked: 0, sourcesBlocked: [], sourcesBroken: [], skipped: [], proposed: [] };
  const reasons: Partial<Record<Reason, number>> = {};
  function count(key: Reason, n = 1) {
    if (n) reasons[key] = (reasons[key] ?? 0) + n;
  }
  const save = () => {
    if (!reportPath) return;
    count('source_blocked', report.sourcesBlocked.length);
    count('source_broken', report.sourcesBroken.length);
    count('manual_review', report.manual.length);
    count('outside_power_scope', report.counts.excluded!);
    count('duplicate', report.counts.duplicates!);
    const summary = summarize(report, reasons);
    writeFileSync(reportPath, JSON.stringify({ ...report, summary }, null, 2) + '\n');
  };

  if (mode === 'off') { count('collector_disabled'); console.log('DOT_MODE=off — collector disabled.'); save(); return 0; }
  if (mode !== 'dry-run') { count('configuration_error'); console.error(`Unknown DOT_MODE "${mode}"`); save(); return 2; }
  if (!process.env.OPENAI_API_KEY || !process.env.DOT_MODEL) {
    count('configuration_error');
    console.error('DOT_MODE is on but OPENAI_API_KEY secret or DOT_MODEL variable is missing.');
    save();
    return 2;
  }

  const cfg = parseConfig(readFileSync(arg('--config', 'scripts/collect/sources.yml'), 'utf8'));
  const outRoot = resolve(process.env.DOT_DRYRUN_DIR || join(process.env.RUNNER_TEMP || '/tmp', 'dot-dry-run'));
  checkOutput(outRoot);
  mkdirSync(outRoot, { recursive: true });
  checkOutput(outRoot);
  if (readdirSync(outRoot).length) throw new Error('Use a fresh empty dry-run directory');
  const history = input ? historySchema.parse(JSON.parse(readFileSync(input, 'utf8'))) : historySchema.parse({schema:1,records:[]});
  const index = new Map(history.records.map(row => [eventKey(row.url), row]));
  if (index.size !== history.records.length) throw new Error('Ambiguous history');
  const contentDir = join(outRoot, 'src/content/daily');
  const snapDir = join(outRoot, 'data/snapshots');
  mkdirSync(contentDir, { recursive: true });
  mkdirSync(snapDir, { recursive: true });

  const published = publishedRecords('src/content/daily');
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const cutoff = new Date(now.getTime() - cfg.lookbackDays * 86_400_000).toISOString().slice(0, 10);

  // 1) gather candidates from every enabled source; blocked sources are skipped, never fatal
  const candidates: { url: string; title: string; publishedAt: string | null; allowHosts: string[] }[] = [];
  if (!cfg.sources.length) count('no_sources');
  for (const src of cfg.sources) {
    if (!src.enabled) { count('source_disabled'); report.skipped.push({ url: src.feed ?? src.id, reason: `disabled${src.note ? `: ${src.note}` : ''}` }); continue; }
    if (!src.feed) { count('configuration_error'); continue; }
    report.sourcesChecked++;
    const r = await fetchText(src.feed);
    if (r.kind === 'blocked') { report.feeds.push({id:src.id,state:r.kind,detail:r.detail}); report.sourcesBlocked.push(src.feed); console.log(`⚠ ${src.id}: feed blocked (${r.detail}) — skipped`); continue; }
    if (r.kind === 'broken') { report.feeds.push({id:src.id,state:r.kind,detail:r.detail}); report.sourcesBroken.push({ url: src.feed, detail: r.detail }); console.log(`⚠ ${src.id}: feed broken (${r.detail}) — skipped`); continue; }
    const entries = parseFeed(r.text);
    // A 200 error page or unparseable entries are not evidence of a clean, empty feed.
    if (!entries.length) {
      const envelope = /<rss\b[^>]*>\s*<channel\b[^>]*>[\s\S]*<\/channel>\s*<\/rss>\s*$/i.test(r.text)
        || /<feed\b[^>]*>[\s\S]*<\/feed>\s*$/i.test(r.text);
      if (!envelope || /<(?:item|entry)\b/i.test(r.text)) {
        count('feed_unreadable');
        report.feeds.push({id:src.id,state:'unreadable'});
        continue;
      }
      count('empty_feed');
    }
    console.log(`${src.id}: ${entries.length} feed entries`);
    const dates = entries.flatMap(e => e.publishedAt ? [e.publishedAt] : []).sort();
    const fresh = dates.filter(d => d >= cutoff && d <= date).length;
    const latest = dates.at(-1) ?? null;
    const state = !entries.length ? 'empty' : !latest ? 'undated' : latest > date ? 'future' : fresh ? 'fresh' : 'stale';
    if (state === 'stale') count('stale_feed');
    report.feeds.push({id:src.id, state, entries:entries.length, latest, fresh});
    for (const e of entries) {
      if (e.publishedAt && e.publishedAt < cutoff) continue;
      if (e.publishedAt && e.publishedAt > date) { report.manual.push({url:e.link, reason:'date_future'}); continue; }
      if (!hostAllowed(e.link, src.allowHosts)) { count('off_allowlist'); continue; }
      candidates.push({ url: e.link, title: e.title, publishedAt: e.publishedAt, allowHosts: src.allowHosts });
    }
  }
  report.counts.candidates = candidates.length;
  candidates.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));

  // 2) snapshot each candidate, let Dot draft, pre-validate; stop at maxItemsPerRun
  const seen = new Set<string>();
  const attempts = new Map<string, number>();
  for (const c of candidates) {
    if (report.proposed.length >= cfg.maxItemsPerRun) { count('preview_limit'); report.skipped.push({url:c.url,reason:'preview_limit'}); continue; }
    const key = normalizeUrl(c.url);
    if (seen.has(key)) {
      report.counts.duplicates!++;
      report.skipped.push({url:c.url,reason:'duplicate'});
      continue;
    }
    // One later occurrence may recover from a failed check. Bound repeated source/model work.
    const tries = attempts.get(key) ?? 0;
    if (tries >= 2) { count('retry_limit'); report.skipped.push({url:c.url,reason:'retry_limit'}); continue; }
    attempts.set(key, tries + 1);

    const page = await fetchText(c.url);
    if (page.kind === 'blocked') { report.sourcesBlocked.push(c.url); console.log(`⚠ blocked ${c.url} (${page.detail}) — skipped`); continue; }
    if (page.kind === 'broken') { report.sourcesBroken.push({ url: c.url, detail: page.detail }); continue; }
    if (!hostAllowed(page.finalUrl, c.allowHosts)) { count('off_allowlist'); report.skipped.push({ url: c.url, reason: `redirected off allowlist to ${page.finalUrl}` }); continue; }
    const snapshot = htmlToText(page.text);
    if (snapshot.length < 400) { count('snapshot_short'); report.skipped.push({ url: c.url, reason: 'snapshot too short (likely JS-only page)' }); continue; }
    const scope = scopeDecision(c.title, snapshot);
    if (scope === 'exclude') {
      seen.add(key);
      report.counts.excluded!++;
      report.skipped.push({url:c.url,reason:'outside_power_scope'});
      continue;
    }
    if (scope === 'review') { seen.add(key); report.manual.push({url:c.url,reason:'scope_review'}); continue; }
    const evidence = dateEvidence(page.text, c.publishedAt, date, cutoff);
    if (!evidence.value) { report.manual.push({url:c.url,reason:evidence.reason!}); continue; }
    const url = normalizeUrl(page.finalUrl);
    const id = eventKey(url);
    const previous = published.get(id) ?? index.get(id) ?? published.get(eventKey(key)) ?? index.get(eventKey(key));
    const snapshotHash = sha256Hex(snapshot);
    if (previous && (previous.snapshot !== snapshotHash || previous.publishedAt !== evidence.value)) {
      seen.add(key);
      report.manual.push({url, reason:'revision_review', snapshot:snapshotHash});
      continue;
    }
    const retrievedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

    let feedback = '';
    let done = false;
    for (let attempt = 1; attempt <= 2 && !done; attempt++) {
      let draft: Draft;
      try { draft = await askDot(snapshot, c.url, c.title, feedback); } catch (e) {
        count('model_error');
        report.skipped.push({ url: c.url, reason: `model error: ${(e as Error).message}` });
        break;
      }
      if (draft.skip) { seen.add(key); count('editorial_skip'); report.skipped.push({ url: c.url, reason: `Dot: ${draft.skipReason || 'not relevant'}` }); break; }
      if (draft.sourcePublishedAt && draft.sourcePublishedAt !== evidence.value) {
        report.manual.push({url, reason:'date_conflict'}); break;
      }
      const revision = {url, docVersion:draft.docVersion.trim() || 'n/a',
        publishedAt:evidence.value, snapshot:snapshotHash};
      if (previous) {
        seen.add(key);
        const decision = compareRecord(previous, revision);
        if (decision === 'duplicate') {
          report.counts.duplicates!++;
          report.skipped.push({url,reason:'duplicate'});
        } else report.manual.push({url, reason:'revision_review', revision});
        break;
      }
      const item = buildItem({ draft, sourceUrl: url, snapshotText: snapshot, date, retrievedAt, feedPublishedAt: evidence.value });
      const path = join(contentDir, item.fileName);
      const pre = await validateItems([{ path, raw: item.markdown }], { snapshots: new Map([[item.snapshotSha256, snapshot]]), today: date });
      if (pre.issues.length) {
        feedback = pre.issues.map((i) => `- [${i.code}] ${i.detail}`).join('\n');
        console.log(`✗ draft for ${c.url} failed pre-validation (attempt ${attempt}):\n${feedback}`);
        if (attempt === 2) {
          count('validation_failed');
          report.skipped.push({ url: c.url, reason: `failed validation: ${pre.issues.map((i) => i.code).join(', ')}` });
        }
        continue;
      }
      const snapPath = join(snapDir, `${item.snapshotSha256}.txt`);
      if (!existsSync(snapPath)) writeFileSync(snapPath, snapshot, { flag: 'wx' });
      writeFileSync(path, item.markdown, { flag: 'wx' });
      report.proposed.push({ file: path, sourceUrl: url });
      index.set(id, revision);
      seen.add(key);
      console.log(`✓ proposed ${path}`);
      done = true;
    }
  }

  const next = historySchema.parse({schema:1, records:[...index.values()]});
  writeFileSync(join(outRoot,'collect-history.json'), JSON.stringify(next,null,2) + '\n', {flag:'wx'});
  Object.assign(report.counts, {blocked:report.sourcesBlocked.length, broken:report.sourcesBroken.length,
    staleFeeds:report.feeds.filter(f => f.state === 'stale').length, manual:report.manual.length,
    preview:report.proposed.length, skipped:report.skipped.length});
  console.log('Collection counts', JSON.stringify(report.counts));
  console.log(`Dot collect (${mode}): checked=${report.sourcesChecked} blocked=${report.sourcesBlocked.length} broken=${report.sourcesBroken.length} candidates=${candidates.length} proposed=${report.proposed.length}`);
  save();
  return 0;
}

main().then((c) => process.exit(c), (e) => { console.error(e); process.exit(2); });
