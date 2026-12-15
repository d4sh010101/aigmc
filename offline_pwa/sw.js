const CACHE_NAME = 'gm-chess-local-v79';
const ASSETS = ['./', './index.html', './manifest.json', './chess.js', './qr.js', './clubcrypto.js', './club.js', './engine.js', './i18n.js', './pieces.js', './openings.js', './extras.js', './backup.js', './stats.js', './retry.js', './picture.js', './camera.js', './train.js', './train-data.js', './characters.js', './puzzles-data.js', './puzzles.js', './masters-data.js', './masters.js', './guide.js', './poscoach.js', './analyze.js', './daily.js', './app.js', './worker.js', './stockfish/stockfish-19-lite-single.js', './stockfish/stockfish-19-lite-single.wasm', './icon-192.png', './icon-512.png'].concat(Array.from({ length: 43 }, (_, i) => './sprites/p' + i + '.webp'));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // only the app's own files; requests to the game relay must go straight to the network
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  // network first (always the latest file); fall back to the cache when offline
  event.respondWith(
    fetch(event.request).then((resp) => {
      if (resp && resp.ok) {
        const copy = resp.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return resp;
    }).catch(() => caches.match(event.request).then((c) => c || caches.match('./index.html')))
  );
});
