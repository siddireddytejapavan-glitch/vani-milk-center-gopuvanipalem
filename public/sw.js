const APP_VERSION = '1.1.0';
const CACHE_NAME = 'vani-milk-center-v1.1.0-c23ece7c';

const PRECACHE_URLS = [
  '/offline',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/images/shop-logo.svg',
];

const SAFE_OFFLINE_HTML_ROUTES = new Set([
  '/',
  '/products',
  '/about',
  '/contact',
  '/qr',
  '/offline',
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data.type === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({
      version: APP_VERSION,
      cacheName: CACHE_NAME,
    });
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache dynamic API, admin, delivery, checkout cart, or private tracking routes
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/delivery') ||
    url.pathname.startsWith('/track') ||
    url.pathname === '/cart' ||
    url.pathname === '/sw.js' ||
    url.pathname.endsWith('manifest.webmanifest')
  ) {
    return;
  }

  // Always network-first for HTML navigations so fresh HTML always references current JS/CSS chunks
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-cache' }))
        .then((response) => {
          if (response.ok && SAFE_OFFLINE_HTML_ROUTES.has(url.pathname)) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          if (SAFE_OFFLINE_HTML_ROUTES.has(url.pathname)) {
            const cached = await caches.match(request);
            if (cached) return cached;
          }
          const offline = await caches.match('/offline');
          return offline || new Response('Offline — please reconnect to order.', { status: 503 });
        })
    );
    return;
  }

  // Content-hashed immutable Next.js static chunks: cache-first
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  // Public images & icons: stale-while-revalidate
  if (url.pathname.startsWith('/images/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
