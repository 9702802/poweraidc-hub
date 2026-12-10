import type { APIRoute } from 'astro';
import { loadDailyItems, TOPIC_MAP } from '../lib/daily';

export const prerender = true;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc822(isoDateOrDateTime: string): string {
  const normalized = isoDateOrDateTime.includes('T')
    ? isoDateOrDateTime
    : `${isoDateOrDateTime}T00:00:00Z`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? new Date().toUTCString() : parsed.toUTCString();
}

export const GET: APIRoute = ({ site }) => {
  const origin = (site?.toString() ?? 'https://poweraidc-hub.pages.dev').replace(/\/$/, '');
  const items = loadDailyItems();
  const lastBuildDate = items[0]
    ? toRfc822(items[0].data.verification.retrievedAt)
    : new Date().toUTCString();

  const itemXml = items
    .map((entry) => {
      const { data, slug } = entry;
      const itemLink = `${origin}/daily/${encodeURIComponent(slug)}/`;
      const topicLabel = TOPIC_MAP[data.topic].label;
      const summary = [
        `[${topicLabel}]`,
        `Operating Condition: ${data.operatingCondition}`,
        `Engineering Impact: ${data.engineeringImpact}`,
        `Doc Version: ${data.docVersion}`,
        `Source: ${data.sourceUrl} (Published: ${data.sourcePublishedAt})`,
      ].join(' | ');

      return [
        '    <item>',
        `      <title>${escapeXml(data.title)}</title>`,
        `      <link>${escapeXml(itemLink)}</link>`,
        `      <guid isPermaLink="false">${escapeXml(data.fingerprint)}</guid>`,
        `      <pubDate>${escapeXml(toRfc822(data.verification.retrievedAt))}</pubDate>`,
        `      <category>${escapeXml(data.topic)}</category>`,
        `      <description>${escapeXml(summary)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>PowerAIDC Hub — Power Electronics × AI Data Center</title>',
    `    <link>${escapeXml(origin)}/</link>`,
    '    <description>Verified daily power electronics and AI data center engineering briefings.</description>',
    '    <language>zh-TW</language>',
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(origin)}/rss.xml" rel="self" type="application/rss+xml" />`,
    ...(itemXml ? [itemXml] : []),
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
};
