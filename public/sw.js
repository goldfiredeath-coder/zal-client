const CACHE = 'zal-shell-v1';
const CORE = ['/', '/index.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const networkUpdate = caches.open(CACHE).then((cache) =>
      fetch(request, { cache: 'no-store', signal: controller.signal })
        .then((response) => {
          if (response && response.ok) {
            cache.put('/index.html', response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(() => null)
        .finally(() => clearTimeout(timer))
    );

    event.waitUntil(networkUpdate);
    event.respondWith(
      caches.match('/index.html').then((cached) => {
        if (cached) return cached;
        return networkUpdate.then((response) => response || caches.match('/index.html').then((fallback) => fallback || Response.error()));
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      });
    })
  );
});
