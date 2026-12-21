// Fills in public/sw.js at build time: a per-build cache VERSION and the list
// of same-origin assets the homepage (with all its calculators) needs offline.
import { readFile, writeFile } from 'node:fs/promises';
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

export function fillServiceWorker(source, { version, precache }) {
  const out = source
    .replace(/\/\*__PWA_VERSION__\*\/[\s\S]*?\/\*__END__\*\//, JSON.stringify(version))
    .replace(/\/\*__PWA_PRECACHE__\*\/[\s\S]*?\/\*__END__\*\//, JSON.stringify(precache));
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
        const version = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
        const source = await readFile(swPath, 'utf8');
        await writeFile(swPath, fillServiceWorker(source, { version, precache }));
        logger.info(`sw.js version ${version}, ${precache.length} precached URLs`);
      },
    },
  };
}
