// Offline support: cache the whole game on install, serve from cache.
// Bump V whenever any file changes so installed copies update.
const V = 'chadd-pahaad-v11';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'vendor/three.js', ...['main', 'gfx', 'stages', 'parts', 'economy', 'livery', 'physics', 'looks', 'map', 'juice', 'world', 'swift', 'swiftcar', 'shade', 'flora', 'scenery', 'director', 'native', 'carview', 'fx', 'feel', 'garage'].map(f => `js/${f}.js`),
  ...['shrikhand-latin-400-normal', 'baloo-2-latin-800-normal', 'teko-600', 'teko-700', 'teko-rupee', 'teko-hindi', 'mukta-500', 'mukta-700', 'mukta-rupee'].map(f => `fonts/${f}.woff2`), ...['parts', 'gas', 'brake', 'coin', ...['meadow', 'ooty', 'desert', 'kodai', 'kufri', 'ghat', 'chitkul', 'snow', 'k2', 'everest', 'moon'].map(k => 'stage-' + k)].map(f => `art/${f}.webp`), ...['driver', 'rider'].flatMap(w => [`art/char-${w}.bin`, ...'cnm'].map(f => f.length > 1 ? f : `art/char-${w}-${f}.webp`)), 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-mask-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('chadd-pahaad') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
