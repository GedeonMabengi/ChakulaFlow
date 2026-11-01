const CACHE_NAME = 'chakula-v1';
const STATIC_CACHE = 'chakula-static-v1';
const PAGES_CACHE = 'chakula-pages-v1';

const PRECACHE_ASSETS = [
  '/',
  '/offline.html',
  '/manifest.json',
  '/favicon.svg',
  '/chakula-logo-horizontal.svg',
  '/icon-192x192.png',
  '/icon-512x512.png',
];

// Install: cache offline page + core assets
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
});

// Activate: clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.endsWith('-v1'))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Helper: check if request is for static asset
function isStaticAsset(url) {
  return (
    url.pathname.match(/\.(js|css|png|jpg|jpeg|svg|gif|webp|woff2?|ico)$/) ||
    url.pathname.startsWith('/build/')
  );
}

// Helper: check if request is an API call
function isApiCall(url) {
  return url.pathname.startsWith('/api/') || url.pathname.startsWith('/sanctum/');
}

// Fetch: serve from cache or network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Skip cross-origin requests
  if (url.origin !== self.location.origin) return;

  // API calls: network only (with offline fallback for SSE? No, just pass through)
  if (isApiCall(url)) {
    event.respondWith(
      fetch(request).catch(() => new Response(JSON.stringify({ offline: true }), { status: 503 }))
    );
    return;
  }

  // Static assets: Cache First, then Network
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
            return response;
          })
          .catch(() => cached);
      })
    );
    return;
  }

  // HTML pages / Inertia routes: Network First, fallback to cache, then offline.html
  event.respondWith(
    fetch(request)
      .then((response) => {
        const clone = response.clone();
        caches.open(PAGES_CACHE).then((cache) => cache.put(request, clone));
        return response;
      })
      .catch(() => {
        return caches.match(request).then((cached) => {
          if (cached) return cached;
          return caches.match('/offline.html');
        });
      })
  );
});
