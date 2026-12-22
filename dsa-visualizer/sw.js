// Offline support. App files: network first, so a new deploy shows up at once; the cache is only for when you are offline.
// Pyodide (pinned version on the CDN): cache first, it never changes.
const CACHE = 'dsa-quest-1';
const SHELL = ['./', 'index.html', 'css/style.css', 'css/ide.css', 'icon.svg', 'manifest.webmanifest', 'py/pytrace.py',
  ...['config', 'complexity', 'examples', 'viz', 'literal', 'generator', 'pyrunner', 'pyworker', 'helper', 'storage', 'levels', 'game', 'app', 'quest', 'replay'].map(n => `js/${n}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const pinned = url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/pyodide/v');
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !pinned)) return;
  const keep = r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; };
  e.respondWith(pinned
    ? caches.match(e.request).then(hit => hit || fetch(e.request).then(keep))
    : fetch(e.request).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
