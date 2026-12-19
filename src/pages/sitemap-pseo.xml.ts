import type { APIRoute } from 'astro';
import { pseoPaths } from '../lib/pseo-pages';

// Separate from /sitemap.xml so it can ship independently; submit it in Search Console.
export const GET: APIRoute = ({ site, url }) => {
  const content = pseoPaths.map((path) => `<url><loc>${new URL(path, site ?? url).href}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${content}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
