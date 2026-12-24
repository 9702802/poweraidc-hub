import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs integration without types
import { collectPrecache, fillServiceWorker } from '../../src/integrations/pwa.mjs';

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
const sw = readFileSync('public/sw.js', 'utf8');

describe('PWA manifest', () => {
  it('has the fields browsers need to offer install', () => {
    expect(manifest.short_name).toBe('PE.LAB');
    expect(manifest.start_url.startsWith('/')).toBe(true);
    expect(manifest.display).toBe('standalone');
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
  });

  it('points only at icons that exist', () => {
    for (const icon of manifest.icons) expect(existsSync(`public${icon.src}`), icon.src).toBe(true);
  });
});

describe('service worker build step', () => {
  it('collects same-origin assets from the homepage and keeps the homepage itself', () => {
    const html = `<script src="/pelab-v2/app.js"></script><link href="/pelab-v2/aidc.css?v=4.5" rel="stylesheet">
      <script src="https://www.googletagmanager.com/gtag/js?id=G-E1GDE74W1X"></script><a href="/daily/x/">x</a>
      <a href="#/llc">llc</a><script src="//cdn.example.com/a.js"></script>`;
    const list = collectPrecache(html);
    expect(list).toContain('/');
    expect(list).toContain('/pelab-v2/app.js');
    expect(list).toContain('/pelab-v2/aidc.css?v=4.5');
    expect(list.some((u: string) => u.includes('googletagmanager') || u.startsWith('//') || u.startsWith('/daily'))).toBe(false);
  });

  it('fills both placeholders', () => {
    const out = fillServiceWorker(sw, { version: '20261221', precache: ['/', '/a.js'] });
    expect(out).toContain(`const VERSION = "20261221";`);
    expect(out).toContain(`const PRECACHE = ["/","/a.js"];`);
    expect(out).not.toContain('__PWA_');
  });

  it('never intercepts third-party requests such as GA4', () => {
    expect(sw).toMatch(/url\.origin !== self\.location\.origin\) return/);
  });
});

describe('service worker registration', () => {
  // analytics.js is deferred, so window.PE5 does not exist yet when this inline script runs.
  it.each(['BaseLayout', 'PEWeeklyLayout'])('%s registers without waiting for analytics', (name) => {
    const layout = readFileSync(`src/layouts/${name}.astro`, 'utf8');
    const condition = layout.match(/if \(([^\n]*'serviceWorker' in navigator)\)/)?.[1];
    expect(condition).toBe("'serviceWorker' in navigator");
  });
});
