import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildItem, classifyFetch, hostAllowed, htmlToText, parseConfig, parseFeed, sanitizeText, slugify, type Draft,
} from '../../scripts/collect/lib';
import { validateItems } from '../../scripts/validate/lib';

const SNAPSHOT = `Acme launches 54 V to 12 V bus converter
Published December 9, 2026
The ACM-1200 converts 54 V to 12 V at 1,200 W with 97.8% peak efficiency at 1 MHz.
It targets AI datacenter rack power shelves and is sampling now. Datasheet Rev. B.
`;

const draft = (over: Partial<Draft> = {}): Draft => ({
  skip: false,
  skipReason: '',
  title: 'Acme ACM-1200 54 V 轉 12 V 匯流排轉換器',
  topic: 'ai-datacenter-power',
  operatingCondition: '54 V → 12 V, 1200 W, 1 MHz',
  engineeringImpact: '峰值效率 97.8%，適用於 AI 資料中心機櫃電源架的中間匯流排轉換。',
  sourcePublishedAt: '2026-12-09',
  docVersion: 'Rev. B',
  body: '- 輸入 54 V、輸出 12 V，額定 1,200 W。\n- 切換頻率 1 MHz，峰值效率 97.8%。\n',
  ...over,
});

async function validate(d: Draft) {
  const item = buildItem({
    draft: d, sourceUrl: 'https://www.acme.example/news/acm-1200', snapshotText: SNAPSHOT,
    date: '2026-12-10', retrievedAt: '2026-12-10T06:00:00Z', feedPublishedAt: '2026-12-09',
  });
  const res = await validateItems(
    [{ path: `src/content/daily/${item.fileName}`, raw: item.markdown }],
    { snapshots: new Map([[item.snapshotSha256, SNAPSHOT]]), today: '2026-12-10' },
  );
  return { item, res };
}

describe('buildItem output passes the independent validator', () => {
  it('a faithful draft is valid', async () => {
    const { item, res } = await validate(draft());
    expect(res.issues).toEqual([]);
    expect(item.fileName).toMatch(/^2026-12-10-[a-z0-9-]+\.md$/);
  });

  it('a number not in the source is rejected (NUMBER_NOT_IN_SOURCE)', async () => {
    const { res } = await validate(draft({ engineeringImpact: '效率 98.5%，比上一代高 0.7 個百分點，適合機櫃電源。' }));
    expect(res.issues.map((i) => i.code)).toContain('NUMBER_NOT_IN_SOURCE');
  });

  it('links, HTML and braces from the model are stripped before writing', async () => {
    const { item, res } = await validate(draft({
      body: '詳見 [官網](https://evil.example/x) <script>alert(1)</script> {x} javascript:alert(1)\n- 1 MHz。',
    }));
    expect(item.markdown).not.toMatch(/evil\.example|<script|\{x\}|javascript:/);
    expect(res.issues).toEqual([]);
  });

  it('bad sourcePublishedAt falls back to feed date', async () => {
    const { item } = await validate(draft({ sourcePublishedAt: '' }));
    expect(item.markdown).toContain('sourcePublishedAt: "2026-12-09"');
  });
});

describe('fetch classification (graceful skip)', () => {
  it('403 / 429 are blocked', () => {
    expect(classifyFetch(403, '')).toMatchObject({ kind: 'blocked' });
    expect(classifyFetch(429, '')).toMatchObject({ kind: 'blocked' });
  });
  it('a 200 bot-wall page is blocked, not content', () => {
    expect(classifyFetch(200, '<html><head><title>Just a moment...</title>')).toMatchObject({ kind: 'blocked' });
  });
  it('404 is broken, 200 is ok', () => {
    expect(classifyFetch(404, '')).toMatchObject({ kind: 'broken' });
    expect(classifyFetch(200, '<html><body>hi</body></html>')).toBeNull();
  });
});

describe('feeds', () => {
  it('parses RSS 2.0, RSS 1.0 (RDF) and Atom', () => {
    const rss2 = `<rss><channel><item><title>A &amp; B</title><link>https://x.example/a</link><pubDate>Tue, 08 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
    const rdf = `<rdf:RDF><item rdf:about="https://www.infineon.com/p/1"><title><![CDATA[New SiC]]></title><link>https://www.infineon.com/p/1</link><dc:date>2026-12-10T15:30+01:00</dc:date></item></rdf:RDF>`;
    const atom = `<feed><entry><title>C</title><link rel="alternate" href="https://y.example/c"/><published>2026-12-01T00:00:00Z</published></entry></feed>`;
    expect(parseFeed(rss2)).toEqual([{ title: 'A & B', link: 'https://x.example/a', publishedAt: '2026-12-08' }]);
    expect(parseFeed(rdf)).toEqual([{ title: 'New SiC', link: 'https://www.infineon.com/p/1', publishedAt: '2026-12-10' }]);
    expect(parseFeed(atom)).toEqual([{ title: 'C', link: 'https://y.example/c', publishedAt: '2026-12-01' }]);
  });
});

describe('allowlist & config', () => {
  it('only https on allowed hosts (subdomains ok, lookalikes not)', () => {
    expect(hostAllowed('https://www.infineon.com/x', ['infineon.com'])).toBe(true);
    expect(hostAllowed('http://www.infineon.com/x', ['infineon.com'])).toBe(false);
    expect(hostAllowed('https://infineon.com.evil.example/x', ['infineon.com'])).toBe(false);
    expect(hostAllowed('https://notinfineon.com/x', ['infineon.com'])).toBe(false);
  });

  it('shipped sources.yml parses and keeps ERCOT disabled', () => {
    const cfg = parseConfig(readFileSync('scripts/collect/sources.yml', 'utf8'));
    expect(cfg.maxItemsPerRun).toBeLessThanOrEqual(10);
    const ercot = cfg.sources.find((s) => s.id === 'ercot');
    expect(ercot?.enabled).toBe(false);
    for (const s of cfg.sources) if (s.feed) expect(s.feed.startsWith('https://')).toBe(true);
  });
});

describe('html → snapshot text', () => {
  it('takes the largest article/main block and handles ">" inside quoted attributes', () => {
    const filler = 'Rated 1,200 W at 54 V input. '.repeat(20);
    const html = `<html><body><nav>Menu</nav><main><div data-x="a > b">tiny</div></main>
      <article><h1>Title</h1><script>var a = "{x}"</script><p>${filler}</p></article></body></html>`;
    const t = htmlToText(html);
    expect(t).toContain('Rated 1,200 W');
    expect(t).not.toContain('Menu');
    expect(t).not.toContain('var a');
    expect(t).not.toContain('b">');
  });

  it('sanitizeText / slugify', () => {
    expect(sanitizeText('see [docs](https://a.b/c) <b>x</b> {y}')).toBe('see docs x y');
    expect(slugify('全中文標題')).toBe('item');
    expect(slugify('GaN 650 V FET')).toBe('gan-650-v-fet');
  });
});
