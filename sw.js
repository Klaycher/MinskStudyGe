// MinskGe v0.12 — Network-only Service Worker (NO offline caching of site files)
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
  // Always load fresh files directly from network; never store site assets offline
  event.respondWith(fetch(event.request));
});
