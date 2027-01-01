// Fills in public/sw.js at build time: a per-build cache VERSION and the list
// of same-origin assets the homepage (with all its calculators) needs offline.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ASSET_RE = /\b(?:src|href)=["'](\/[^"'#\s]*)["']/g;
const ASSET_EXT = /\.(?:js|mjs|css|png|jpe?g|webp|gif|svg|ico|woff2?|webmanifest)(?:\?.*)?$/i;

export const EXTRA_PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/favicon-32.png',
  '/apple-touch-icon.png',
  '/brand/icon-192.png',
  '/brand/icon-512.png',
];

export function collectPrecache(html) {
  const urls = new Set(EXTRA_PRECACHE);
  for (const [, url] of html.matchAll(ASSET_RE)) {
    if (url.startsWith('//')) continue;
    if (ASSET_EXT.test(url)) urls.add(url);
  }
  return [...urls].sort();
}

export function fillServiceWorker(source, { version, precache, integrity = {} }) {
  const out = source
    .replace(/\/\*__PWA_VERSION__\*\/[\s\S]*?\/\*__END__\*\//, JSON.stringify(version))
    .replace(/\/\*__PWA_PRECACHE__\*\/[\s\S]*?\/\*__END__\*\//, JSON.stringify(precache))
    .replace(/\/\*__PWA_INTEGRITY__\*\/[\s\S]*?\/\*__END__\*\//, JSON.stringify(integrity));
  if (out.includes('__PWA_')) throw new Error('pwa: service worker placeholders were not replaced');
  return out;
}

export default function pwa() {
  return {
    name: 'pelab-pwa',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const swPath = fileURLToPath(new URL('sw.js', dir));
        const html = await readFile(fileURLToPath(new URL('index.html', dir)), 'utf8');
        const precache = collectPrecache(html);
        const version = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14) + '-' + randomUUID().replaceAll('-', '');
        const integrity = Object.fromEntries(await Promise.all(precache.map(async path => {
          const url = new URL(path, 'https://build.invalid');
          if (url.origin !== 'https://build.invalid') throw new Error('Unexpected shell origin');
          const data = await readFile(new URL(url.pathname === '/' ? 'index.html' : './' + url.pathname.slice(1), dir));
          return [path, 'sha256-' + createHash('sha256').update(data).digest('base64')];
        })));
        const source = await readFile(swPath, 'utf8');
        await writeFile(swPath, fillServiceWorker(source, { version, precache, integrity }));
        logger.info(`sw.js version ${version}, ${precache.length} precached URLs`);
      },
    },
  };
}
