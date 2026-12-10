// Tests for the independent validator. Protected by CODEOWNERS.
import { describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import {
  classifyStatus, computeFingerprint, extractNumbers, normalizeUrl, sha256Hex, validateItems, type UrlChecker,
} from '../../scripts/validate/lib';

const SNAPSHOT = 'The new 54 V to 12 V module delivers 1,200 W at 1 MHz with 97.8% peak efficiency at Ta = 25 °C.';
const SNAP_HASH = sha256Hex(SNAPSHOT);
const URL_ = 'https://example.com/news/48v-module';
const BODY = 'A 54 V → 12 V module reaches 97.8 % peak efficiency at 1200 W and 1 MHz.\n';

function item(over: Record<string, unknown> = {}, body = BODY) {
  const fm: Record<string, unknown> = {
    title: 'New 54 V to 12 V bus converter',
    date: '2026-12-10',
    topic: 'ai-datacenter-power',
    operatingCondition: '54 V → 12 V, 1200 W, 1 MHz, Ta = 25 °C',
    engineeringImpact: 'Higher-density intermediate bus conversion for rack power shelves.',
    sourceUrl: URL_,
    sourcePublishedAt: '2026-12-09',
    docVersion: 'n/a',
    verification: { retrievedAt: '2026-12-10T06:00:00Z', httpStatus: 200, snapshotSha256: SNAP_HASH, collectedBy: 'dot' },
    ...over,
  };
  fm.fingerprint ??= computeFingerprint(String(fm.sourceUrl), String(fm.docVersion), body);
  return `---\n${stringify(fm)}---\n${body}`;
}

const snapshots = new Map([[SNAP_HASH, SNAPSHOT]]);
const opts = { snapshots, today: '2026-12-10' };
const run = (files: { path: string; raw: string }[], extra: Partial<typeof opts> & { checkUrl?: UrlChecker } = {}) =>
  validateItems(files, { ...opts, ...extra });
const codes = async (raw: string, path = 'src/content/daily/2026-12-10-bus-converter.md') =>
  (await run([{ path, raw }])).issues.map((i) => i.code);

describe('validator: happy path', () => {
  it('accepts a well-formed item', async () => {
    const r = await run([{ path: 'src/content/daily/2026-12-10-bus-converter.md', raw: item() }]);
    expect(r.issues).toEqual([]);
    expect(r.valid).toHaveLength(1);
  });
});

describe('validator: schema', () => {
  it('rejects missing required fields', async () => {
    expect(await codes(item({ engineeringImpact: undefined }))).toContain('SCHEMA');
  });
  it('rejects unknown fields (strict)', async () => {
    expect(await codes(item({ extra: 'x' }))).toContain('SCHEMA');
  });
  it('rejects http:// sources and bad dates', async () => {
    expect(await codes(item({ sourceUrl: 'http://example.com/x' }))).toContain('SCHEMA');
    expect(await codes(item({ date: '2026-13-40' }))).toContain('SCHEMA');
  });
  it('filename must start with the item date', async () => {
    expect(await codes(item(), 'src/content/daily/2026-12-09-x.md')).toContain('FILENAME_DATE_MISMATCH');
  });
  it('source publish date cannot be after item date; item date cannot be in the future', async () => {
    expect(await codes(item({ sourcePublishedAt: '2026-12-11' }))).toContain('DATE_ORDER');
    expect(await codes(item({ date: '2026-12-11' }), 'src/content/daily/2026-12-11-x.md')).toContain('DATE_ORDER');
  });
});

describe('validator: no raw HTML / MDX in auto content', () => {
  it.each([
    ['tag', 'Hello <script>alert(1)</script>'],
    ['img', 'See <img src=x onerror=alert(1)>'],
    ['comment', 'x <!-- hidden --> y'],
    ['autolink', 'see <https://example.com>'],
    ['mdx import', 'import X from "./x"\n\ntext'],
    ['jsx expression', 'value is {props.v}'],
  ])('rejects %s', async (_l, body) => {
    expect(await codes(item({}, body))).toContain('RAW_HTML_OR_MDX');
  });
  it('rejects javascript: links', async () => {
    expect(await codes(item({}, '[click](javascript:alert(1))'))).toContain('UNSAFE_LINK');
  });
  it('rejects .mdx files', async () => {
    expect(await codes(item(), 'src/content/daily/2026-12-10-x.mdx')).toEqual(['NOT_MARKDOWN']);
  });
  it('rejects HTML hidden in frontmatter text fields', async () => {
    expect(await codes(item({ engineeringImpact: 'Big deal <b>really</b> for rack power.' }))).toContain('RAW_HTML_OR_MDX');
  });
});

describe('validator: numbers must appear in the cited source snapshot', () => {
  it('extracts and canonicalizes numbers, ignoring list markers and URLs', () => {
    expect(extractNumbers('1. first 1,200 W at 3.30 V\n2. see [x](https://a.com/9999) 0.50')).toEqual(['1200', '3.3', '0.5']);
  });
  it('rejects a number not in the snapshot', async () => {
    const r = await run([{ path: 'src/content/daily/2026-12-10-x.md', raw: item({}, 'Peak efficiency 98.5 % at 1200 W.') }]);
    expect(r.issues.map((i) => i.code)).toContain('NUMBER_NOT_IN_SOURCE');
    expect(r.issues.find((i) => i.code === 'NUMBER_NOT_IN_SOURCE')?.detail).toContain('98.5');
  });
  it('also checks numbers in title / operatingCondition / engineeringImpact', async () => {
    expect(await codes(item({ operatingCondition: '48 V → 12 V, 1200 W' }))).toContain('NUMBER_NOT_IN_SOURCE');
  });
  it('rejects a missing snapshot and a tampered snapshot', async () => {
    const other = sha256Hex('nope');
    expect(await codes(item({ verification: { retrievedAt: '2026-12-10T06:00:00Z', httpStatus: 200, snapshotSha256: other, collectedBy: 'dot' } })))
      .toContain('SNAPSHOT_MISSING');
    const tampered = new Map([[SNAP_HASH, `${SNAPSHOT} 98.5`]]);
    const r = await validateItems([{ path: 'src/content/daily/2026-12-10-x.md', raw: item() }], { snapshots: tampered, today: '2026-12-10' });
    expect(r.issues.map((i) => i.code)).toContain('SNAPSHOT_HASH_MISMATCH');
  });
});

describe('validator: fingerprint and dedupe', () => {
  it('rejects a wrong fingerprint', async () => {
    expect(await codes(item({ fingerprint: 'a'.repeat(64) }))).toContain('FINGERPRINT_MISMATCH');
  });
  it('fingerprint ignores whitespace/case and URL tracking params', () => {
    expect(computeFingerprint(`${URL_}?utm_source=x#top`, 'n/a', '  A  54 V\n')).toBe(computeFingerprint(URL_, 'n/a', 'a 54 v'));
    expect(normalizeUrl('https://EXAMPLE.com/a/?utm_medium=y')).toBe('https://example.com/a');
  });
  it('flags duplicates: same content, and same source + docVersion with reworded body', async () => {
    const a = { path: 'src/content/daily/2026-12-10-a.md', raw: item() };
    const b = { path: 'src/content/daily/2026-12-10-b.md', raw: item() };
    const c = { path: 'src/content/daily/2026-12-10-c.md', raw: item({ sourceUrl: `${URL_}?utm_source=feed` }, 'Reworded: 1200 W at 1 MHz.') };
    const r = await run([a, b, c]);
    expect(r.issues.filter((i) => i.code === 'DUPLICATE').map((i) => i.file)).toEqual([b.path, b.path, c.path]);
    expect(r.valid).toEqual([a.path]);
  });
  it('same URL with a new docVersion is NOT a duplicate (datasheet revision)', async () => {
    const a = { path: 'src/content/daily/2026-12-10-a.md', raw: item({ docVersion: 'Rev. B' }) };
    const b = { path: 'src/content/daily/2026-12-10-b.md', raw: item({ docVersion: 'Rev. C' }) };
    expect((await run([a, b])).issues).toEqual([]);
  });
});

describe('validator: source URL must resolve', () => {
  it('classifies HTTP status', () => {
    expect(classifyStatus(200)).toEqual({ status: 'ok' });
    expect(classifyStatus(403).status).toBe('blocked');
    expect(classifyStatus(429).status).toBe('blocked');
    expect(classifyStatus(404).status).toBe('broken');
    expect(classifyStatus(500).status).toBe('broken');
  });
  it('reports blocked vs broken separately (for the run log)', async () => {
    const f = [{ path: 'src/content/daily/2026-12-10-x.md', raw: item() }];
    const blocked = await run(f, { checkUrl: async () => ({ status: 'blocked', detail: 'HTTP 403' }) });
    expect(blocked.issues.map((i) => i.code)).toEqual(['SOURCE_BLOCKED']);
    const broken = await run(f, { checkUrl: async () => ({ status: 'broken', detail: 'HTTP 404' }) });
    expect(broken.issues.map((i) => i.code)).toEqual(['SOURCE_BROKEN']);
    const ok = await run(f, { checkUrl: async () => ({ status: 'ok' }) });
    expect(ok.issues).toEqual([]);
  });
});
