// MinskGe v0.49 — Network-only Service Worker (NO offline caching + HTTP cache bypass)
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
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
  } catch (e) { /* fallback */ }
  event.respondWith(fetch(req));
});
