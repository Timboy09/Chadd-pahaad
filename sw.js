// Offline support: cache the whole game on install, serve from cache.
// Bump V whenever any file changes so installed copies update.
const V = 'chadd-pahaad-v4';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'vendor/three.js', ...['main', 'gfx', 'stages', 'parts', 'physics', 'world', 'shade', 'flora', 'scenery', 'director', 'native', 'carview', 'fx', 'feel', 'garage'].map(f => `js/${f}.js`),
  ...['shrikhand-latin-400', 'baloo-2-latin-600', 'baloo-2-latin-800', 'baloo-2-latin-ext-600', 'baloo-2-devanagari-800'].map(f => `fonts/${f}-normal.woff2`), 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-mask-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('chadd-pahaad') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
