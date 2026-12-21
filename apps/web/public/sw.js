// Offline support. Pages and their files are cached as you visit them; the API (/api/*) always needs the internet
// and the screens say so with a Retry button. Pages: network first, cache when offline. Hashed files: cache first.
// ponytail: one cache that only grows; bump VERSION to drop it if it ever gets large.
const VERSION = 'govreason-v2'; // v2: the pastel redesign (issue #31) drops the old pages from the cache
const SHELL = ['/', '/assistant', '/life-events', '/what-if', '/eligibility', '/about', '/your-data', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => put(e.request, res))));
    return;
  }
  e.respondWith(fetch(e.request).then(res => put(e.request, res)).catch(() =>
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('/'))));
});

function put(req, res) {
  if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
  return res;
}
