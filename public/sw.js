const CACHE_NAME = 'saiseva-cache-v5';

const PRECACHE_ASSETS = [
  '/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // EXPLICIT BYPASS: Never intercept non-GET requests or API routes
  if (event.request.method !== 'GET' || url.pathname.startsWith('/api/')) {
    return; // Returns immediately, allowing the browser to handle the fetch natively
  }

  // Identify static assets that are safe to cache
  // This includes Next.js build assets, images, icons, manifest
  const isStaticAsset = 
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.match(/\.(png|jpg|jpeg|svg|ico|css|woff2?|json)$/) ||
    PRECACHE_ASSETS.includes(url.pathname);

  if (isStaticAsset) {
    // Cache-First strategy for static assets
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse.ok) {
            const clonedResponse = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              return cache.put(event.request, clonedResponse);
            }).catch((err) => {
              console.error("Cache put failed:", err);
            });
          }
          return networkResponse;
        }).catch((err) => {
          console.error("Network fetch failed, returning 503:", err);
          return new Response('Network error occurred', { status: 503, statusText: 'Service Unavailable' });
        });
      }).catch((err) => {
        console.error("Cache match failed, falling back to network:", err);
        return fetch(event.request).catch((fetchErr) => {
          console.error("Network fetch also failed after cache error:", fetchErr);
          return new Response('Network error occurred', { status: 503, statusText: 'Service Unavailable' });
        });
      })
    );
  } else {
    // Network-Only strategy for HTML pages and dynamic routes
    // NEVER serve stale authenticated pages from the cache
    event.respondWith(
      fetch(event.request).catch((err) => {
        // Fallback for navigation requests when offline
        console.error("Network fetch failed for dynamic route, returning 503:", err);
        return new Response('You are offline. Please reconnect to the internet.', { 
          status: 503, 
          statusText: 'Service Unavailable',
          headers: new Headers({ 'Content-Type': 'text/plain' })
        });
      })
    );
  }
});
