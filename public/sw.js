/* PE.LAB V5. The calculator shell is immutable within one accepted build.
 * Content navigations stay network-first. A visit does not pin an issue forever.
 * Only same-origin GET is handled. No analytics or account traffic is cached. */
const VERSION = /*__PWA_VERSION__*/ 'dev' /*__END__*/;
const PRECACHE = /*__PWA_PRECACHE__*/ ['/'] /*__END__*/;
const INTEGRITY = /*__PWA_INTEGRITY__*/ {} /*__END__*/;
const CACHE = 'pelab-' + VERSION;
const OWNED = /^pelab-\d{14}(?:-[0-9a-f]{32})?$/;
const STATIC = /\.(?:js|mjs|css|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|webmanifest|json)$/i;
const CORE = new Set(PRECACHE.filter(p => !/\.(?:png|ico|jpe?g|svg|webp|gif)(?:\?|$)|^\/pseo\/analytics\.js(?:\?|$)/i.test(p)));
const NETWORK = /^\/(?:(?:daily|weekly)(?:\/|$)|rss\.xml$|version\.json$|sitemap|robots\.txt$)/;
const content = /^\/(?:daily|weekly)(?:\/|$)/;
const safeRequest = (path) => new Request(path, {cache:'reload', integrity:INTEGRITY[path] || ''});
const warn = error => console.warn('[sw] storage or optional asset', error);
function valid(path, response) {
  if (!response || response.status !== 200 || response.type !== 'basic' || response.redirected) return false;
  if (response.body === null || response.headers.get('content-length') === '0') return false;
  const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const ext = path.split('?')[0];
  if (ext === '/') return type === 'text/html';
  if (/\.m?js$/i.test(ext)) return /^(?:text|application)\/(?:x-)?(?:java|ecma)script$/.test(type);
  if (/\.css$/i.test(ext)) return type === 'text/css';
  if (/\.webmanifest$/i.test(ext)) return /^(?:application\/(?:manifest\+)?json|application\/octet-stream)$/.test(type);
  return type !== 'text/html';
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // A unique per-build namespace keeps the active release out of the write set.
    if (await caches.has(CACHE)) {
      // Retry an interrupted first install only when there is no incumbent to protect.
      if (self.registration.active) throw new Error('Existing cache name, refusing overwrite');
      await caches.delete(CACHE);
    }
    const cache = await caches.open(CACHE);
    try {
      const core = [...CORE];
      await cache.addAll(core.map(safeRequest));
      await Promise.all(core.map(async path => {
        if (!valid(path, await cache.match(path))) throw new Error('Invalid shell response: ' + path);
      }));
      await Promise.all(PRECACHE.filter(p => !CORE.has(p)).map(async path => {
        try {
          const req = safeRequest(path), res = await fetch(req);
          if (valid(path, res)) await cache.put(req, res);
        } catch (e) { warn(e); }
      }));
    } catch (error) {
      await caches.delete(CACHE).catch(warn);
      throw error; // The incumbent continues to control clients.
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => OWNED.test(k) && k !== CACHE).map(k => caches.delete(k).catch(warn)));
  })());
});

function unavailable(kind = 'offline') {
  const [status, title, note, en] = {
    missing: [404, '找不到這一頁', '請回到首頁查看最新內容。', 'Page unavailable.'],
    offline: [503, '目前無法離線閱讀這一頁', '本機沒有這一頁的副本。請在恢復連線後重試。', 'No offline copy. Reload when you are connected.'],
    invalid: [502, '這一頁暫時無法顯示', '未能讀取完整頁面，請稍後重新整理。', 'Could not read this page. Please retry later.'],
    shell: [503, '離線計算器暫時無法啟動', '計算器所需檔案尚未備妥。請確認網路連線後重試。', 'Calculator files unavailable. Reconnect and retry.'],
  }[kind];
  return new Response('<!doctype html><html lang="zh-Hant"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + ' | PE.LAB</title>' +
    '<style>body{background:#09131e;color:#edf6ff;font:1rem/1.7 system-ui;margin:0}' +
    'main{max-width:38rem;margin:12vh auto;padding:1.6rem}b{color:#ffce48;letter-spacing:.1em}' +
    'h1{font-size:clamp(1.4rem,5vw,2rem);line-height:1.35}p{color:#bfcee1}a{display:inline-block;' +
    'padding:.7rem 1rem;background:#ffce48;border-radius:.6rem;text-decoration:none;color:#101a24;font-weight:700}</style>' +
    '<main><b>PE.LAB</b><h1>' + title + '</h1><p>' + note + '</p><p lang="en">' +
    en + '</p><a href="/">' + (kind === 'shell' ? '重新載入 · Retry' : '回到計算器首頁 · Home') + '</a></main></html>',
    {status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}

// An installed worker can outlive entries evicted from Cache Storage.
// Check the page and its required scripts/styles before returning a working-looking home.
async function boot() {
  try {
    const cache = await caches.open(CACHE);
    const paths = [...CORE].filter(path => path !== '/manifest.webmanifest');
    const resources = await Promise.allSettled(paths.map(async path => {
      const hit = await cache.match(path);
      if (valid(path,hit)) return hit;
      const req = safeRequest(path), res = await fetch(req);
      if (!valid(path,res)) throw new Error('Invalid recovery: ' + path);
      await cache.put(req,res.clone());
      return res;
    }));
    if (resources.every(r => r.status === 'fulfilled')) return {res:resources[paths.indexOf('/')].value};
  } catch (error) { warn(error); }
  return {res:unavailable('shell')};
}

const write = (cache, req, res) => cache.put(req, res.clone()).catch(warn);
async function networkFirst(req, url) {
  const nav = req.mode === 'navigate';
  let res;
  try { res = await fetch(req); }
  catch (error) {
    const hit = await caches.match(req, {cacheName:CACHE, ignoreSearch:nav}).catch(() => undefined);
    if (hit) return {res:hit};
    if (nav) return {res:unavailable()};
    throw error;
  }
  // A genuine HTTP error remains visible. Never replace a working article with it.
  if (res.status !== 200 || res.type !== 'basic') return {res};
  if (content.test(url.pathname)) {
    // Only a document navigation may populate the offline reading copy.
    if (!nav) return {res};
    if (res.redirected && new URL(res.url).pathname === '/') return {res:unavailable('missing')};
    if (!/^text\/html(?:\s*;|$)/i.test(res.headers.get('content-type') || '')) return {res:unavailable('invalid')};
    let html;
    try { html = await res.clone().text(); } catch { return {res:unavailable('invalid')}; }
    if (!html.trim()) return {res:unavailable('invalid')};
    if (/\bid\s*=\s*["']pelab-v2["']/i.test(html)) return {res:unavailable('missing')};
  }
  if (res.redirected) return {res};
  const cache = await caches.open(CACHE).catch(() => undefined);
  return {res, pending:cache && write(cache,req,res)};
}
async function asset(req, path) {
  const cache = await caches.open(CACHE).catch(() => undefined);
  const hit = await cache?.match(path).catch(() => undefined);
  const pinned = Object.hasOwn(INTEGRITY,path);
  if (hit && pinned) return {res:hit};
  const refresh = async () => {
    const res = await fetch(pinned ? safeRequest(path) : req);
    if (pinned && !valid(path,res)) throw new Error('Shell recovery rejected');
    if (cache && valid(path,res)) await write(cache,req,res);
    return res;
  };
  return hit ? {res:hit,pending:refresh().catch(() => undefined)} : {res:await refresh()};
}
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js' || url.pathname === '/pseo/measurement/') return;
  const nav = req.mode === 'navigate';
  let task;
  // The calculator, including language/UTM variants, boots as a consistent unit.
  if (nav && url.pathname === '/') task = boot();
  else if (Object.hasOwn(INTEGRITY,url.pathname+url.search)) task = asset(req,url.pathname+url.search);
  else if (nav || NETWORK.test(url.pathname)) task = networkFirst(req,url);
  else if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/pelab-v2/') || STATIC.test(url.pathname))
    task = asset(req,url.pathname+url.search);
  if (!task) return;
  event.respondWith(task.then(result => result.res));
  event.waitUntil(task.then(result => result.pending).catch(() => undefined));
});
