/* PE.LAB service worker — offline support for the homepage calculators.
 *
 * - Pages (HTML navigations), daily news, weekly issues, RSS and version.json: network-first,
 *   so new daily posts show up as soon as the visitor is online. The cached
 *   copy is only used when the network is unavailable.
 * - Static assets (JS/CSS/images/fonts): served from cache, refreshed in the
 *   background (stale-while-revalidate).
 * - Cross-origin requests (Google Analytics etc.) are never touched.
 *
 * VERSION and PRECACHE are filled in at build time by src/integrations/pwa.mjs,
 * so every deploy gets a fresh cache and old caches are deleted.
 */
const VERSION = /*__PWA_VERSION__*/ 'dev' /*__END__*/;
const PRECACHE = /*__PWA_PRECACHE__*/ ['/'] /*__END__*/;

const CACHE = `pelab-${VERSION}`;
const OFFLINE_PAGE = '/';
const NETWORK_FIRST = [/^\/daily\//, /^\/weekly\//, /^\/rss\.xml$/, /^\/version\.json$/, /^\/sitemap/, /^\/robots\.txt$/];
const STATIC_EXT = /\.(?:js|mjs|css|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|webmanifest|json)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Add one by one so a single missing file can't break installation.
      await Promise.all(
        PRECACHE.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch((err) => console.warn('[sw] precache skip', url, err)),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('pelab-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = (await cache.match(request, { ignoreSearch: request.mode === 'navigate' })) ||
      (fallbackUrl && (await cache.match(fallbackUrl)));
    if (cached) return cached;
    throw err;
  }
}

async function staleWhileRevalidate(event) {
  const { request } = event;
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok && response.type === 'basic') cache.put(request, response.clone());
      return response;
    })
    .catch(() => undefined);
  if (cached) {
    event.waitUntil(refresh);
    return cached;
  }
  const response = await refresh;
  return response || Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // GA4 and other third parties go straight to the network
  if (url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, OFFLINE_PAGE));
    return;
  }
  if (NETWORK_FIRST.some((re) => re.test(url.pathname))) {
    event.respondWith(networkFirst(request));
    return;
  }
  if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/pelab-v2/') || STATIC_EXT.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
