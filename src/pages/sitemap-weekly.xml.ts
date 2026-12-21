import type { APIRoute } from 'astro';
import issues from '../data/pe-weekly.json';
export const prerender = true;
export const GET: APIRoute = ({site}) => {
  const base = site ?? new URL('https://poweraidc-hub.pages.dev');
  const paths = ['/weekly/', ...issues.map(i => '/weekly/' + i.date + '/')];
  const rows = paths.map(p => '<url><loc>' + new URL(p, base).href + '</loc></url>');
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+rows.join('\n')+'\n</urlset>\n',
    {headers: {'Content-Type':'application/xml; charset=utf-8'}});
};
