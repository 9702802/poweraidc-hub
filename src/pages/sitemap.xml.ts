import type { APIRoute } from 'astro';
import { loadDailyItems } from '../lib/daily';
import { toolPath, tools } from '../lib/tool-landings';

const escapeXml = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export const GET: APIRoute = ({ site, url }) => {
  const paths = ['/', '/tools/', ...tools.map((tool) => toolPath(tool.id)),
    ...loadDailyItems().map((entry) => `/daily/${encodeURIComponent(entry.slug)}/`)];
  const content = paths.map((path) => `<url><loc>${escapeXml(new URL(path, site ?? url).href)}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${content}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
