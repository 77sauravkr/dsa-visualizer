// Offline support. App files: network first, so a new deploy shows up at once; the cache is only for when you are offline.
// Pyodide (pinned version on the CDN): cache first, it never changes.
const CACHE = 'dsa-quest-18';
const SHELL = ['./', 'index.html', 'css/style.css', 'css/ide.css', 'css/mobile.css', 'css/apple.css', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icon.svg', 'manifest.webmanifest', 'catalog/solved.json', 'icons/og.png', 'py/pytrace.py',
  ...['config', 'complexity', 'examples', 'viz', 'literal', 'generator', 'pyrunner', 'pyworker', 'helper', 'storage', 'db', 'cases', 'library', 'levels-more', 'levels', 'game', 'app', 'quest', 'replay', 'mobile', 'sync', 'remind', 'catalog', 'race-data', 'race-more', 'race-worlds', 'race', 'coach', 'refs', 'shrink', 'city-games', 'city'].map(n => `js/${n}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const pinned = url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/pyodide/v');
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !pinned) || url.pathname.startsWith('/api/')) return;   // sync data is never cached
  const keep = r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; };
  e.respondWith(pinned
    ? caches.match(e.request).then(hit => hit || fetch(e.request).then(keep))
    : fetch(e.request).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

// the daily reminder arrives without a payload: the text lives here
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('DSA Quest', { body: 'No level solved yet today. One is enough to keep your streak.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'daily' })));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => list.length ? list[0].focus() : self.clients.openWindow('./')));
});
