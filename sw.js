// MinskGe v0.91.1 — Network-only for app code + persistent cache ONLY for map tiles
const TILE_CACHE_NAME = 'minskge-tiles-v1';
const MAX_CACHED_TILES = 1200;

function isMapTileUrl(url) {
  return (url.hostname === 'server.arcgisonline.com' || url.hostname === 'services.arcgisonline.com')
    && url.pathname.includes('/MapServer/tile/');
}

async function trimTileCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length > MAX_CACHED_TILES) {
      const drop = keys.length - MAX_CACHED_TILES;
      for (let i = 0; i < drop; i++) {
        await cache.delete(keys[i]);
      }
    }
  } catch (e) { /* ignore */ }
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== TILE_CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  try {
    const url = new URL(req.url);
    // Bypass browser HTTP cache for all same-origin app files (index.html, minsk-data.js, version.json)
    if (req.method === 'GET' && url.origin === self.location.origin) {
      event.respondWith(
        fetch(req.url, { cache: 'no-store', credentials: 'same-origin' })
          .catch(() => fetch(req))
      );
      return;
    }
    // Cache-first strictly for Esri ArcGIS map tile images so panning/reopening is instant
    if (req.method === 'GET' && isMapTileUrl(url)) {
      event.respondWith(
        caches.open(TILE_CACHE_NAME).then(async (cache) => {
          const cached = await cache.match(req.url, { ignoreVary: true });
          if (cached) return cached;
          const resp = await fetch(req);
          if (resp && (resp.ok || resp.type === 'opaque')) {
            cache.put(req.url, resp.clone()).then(() => trimTileCache(cache)).catch(() => {});
          }
          return resp;
        }).catch(() => fetch(req))
      );
      return;
    }
  } catch (e) { /* fallback */ }
  event.respondWith(fetch(req));
});
