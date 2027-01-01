import {describe, it, expect} from 'vitest';
import {compareRecord, dateEvidence, eventKey, historySchema, scopeDecision} from '../../scripts/collect/review';
import {parseFeed} from '../../scripts/collect/lib';

const url = 'https://www.infineon.com/press-release/2026/infpr202612-043';
const sample = {url, publishedAt:'2026-12-21', docVersion:'A', snapshot:'a'.repeat(64)};
const date = (html:string, feed:string|null = null) => dateEvidence(html,feed,'2026-12-26','2026-12-19');

describe('Preview history and source identity', () => {
  it('merges tracking aliases and a verified vendor route, not unrelated hosts or paths', () => {
    expect(eventKey(url + '?utm_source=x#heading')).toBe(url);
    expect(eventKey(url.replace('/press-', '/de/press-'))).toBe(url);
    for (const other of [url.replace('.com','.com.example'), url.replace('/press-', '/other/press-'), url+'?part=B'])
      expect(eventKey(other)).not.toBe(url);
  });
  it('requires stable date, document revision and snapshot for an exact repeat', () => {
    expect(compareRecord(sample,{...sample,url:url+'?gclid=a'})).toBe('duplicate');
    for (const update of [{publishedAt:'2026-12-22'},{docVersion:'B'},{snapshot:'b'.repeat(64)}])
      expect(compareRecord(sample,{...sample,...update})).toBe('revision_review');
    expect(compareRecord(sample,{...sample,url:url+'0'})).toBe('distinct');
  });
  it('rejects malformed records', () => {
    expect(historySchema.safeParse({schema:1,records:[{...sample,snapshot:'bad'}]}).success).toBe(false);
  });
});

describe('Publication evidence', () => {
  it('accepts explicit HTML, JSON-LD or dated feed', () => {
    expect(date('<meta property="article:published_time" content="2026-12-21T12:00:00Z">').value).toBe(sample.publishedAt);
    expect(date('{"datePublished":"2026-12-21"}').value).toBe(sample.publishedAt);
    expect(date('',sample.publishedAt).value).toBe(sample.publishedAt);
  });
  it('rejects missing, conflicting, impossible, stale and future dates', () => {
    expect(date('Unpublished 2026-12-21').reason).toBe('date_missing');
    expect(date('Published 2026-12-22',sample.publishedAt).reason).toBe('date_conflict');
    for (const day of ['2026-02-30','2026-10-13','2026-12-27']) expect(date('',day).value).toBeUndefined();
  });
  it('does not promote a modification date or normalized invalid date', () => {
    expect(parseFeed('<entry><link href="https://x.example"/><updated>2026-12-25</updated></entry>')[0]?.publishedAt).toBeNull();
    for (const d of ['2026-02-30','30 Feb 2026 10:00:00 GMT','123'])
      expect(parseFeed('<item><link>https://x.example</link><pubDate>'+d+'</pubDate></item>')[0]?.publishedAt).toBeNull();
  });
});

describe('Narrow exclusions', () => {
  it('does not reject power electronics simply for mentioning an automaker or headlamps', () => {
    expect(scopeDecision('Lexus ES ADB headlamps','micro LED')).toBe('exclude');
    expect(scopeDecision('Lexus ES DC/DC converter','')).toBe('candidate');
    expect(scopeDecision('DC/DC converter for headlamps','')).toBe('review');
    expect(scopeDecision('Infineon SiC supply agreement','')).toBe('review');
    expect(scopeDecision('CoolGaN Transistor 100 V G5','')).toBe('candidate');
  });
});
