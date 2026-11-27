/* Brana STEM offline support (service worker). Made by tools_build_sw.py from sw.template.js: edit the template, not sw.js.
   - Pages and site files: try the internet first (so updates show at once), use the saved copy when offline or very slow.
   - Fonts, the Python engine and the database library come from versioned links, so the saved copy is used first.
   - Logins, the database, the AI tutor and /api calls are never saved. */
const VERSION = '__VERSION__';
const CACHE = 'brana-' + VERSION, CDN = 'brana-cdn-v1';
const FILES = '__FILES__';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('brana-') && k !== CACHE && k !== CDN).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

const timeout = (ms) => new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms));
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(req), timeout(req.mode === 'navigate' ? 6000 : 8000)]);
    if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    if (req.mode === 'navigate') return (await cache.match('/index.html')) || (await cache.match('/')) || Response.error();
    throw err;
  }
}
async function cacheFirst(req) {
  const cache = await caches.open(CDN);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/')) return;
    e.respondWith(networkFirst(req));
    return;
  }
  const versioned = (url.host === 'cdn.jsdelivr.net' && /@\d|\/v\d/.test(url.pathname)) || url.host === 'fonts.gstatic.com';
  if (versioned) { e.respondWith(cacheFirst(req)); return; }
  if (url.host === 'fonts.googleapis.com') { e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CDN).then(x => x.put(req, c)); return r; }).catch(() => caches.match(req))); }
  // Anything else (Supabase, AI) goes straight to the internet.
});
