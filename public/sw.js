// Bump this on every release that changes caching. Activating a new version deletes all old
// caches, including the saved form page (it points at old JS files), so phones never mix versions.
const CACHE_NAME = 'saiseva-cache-v8';

// The one page that must open without internet: the New Activity form.
const OFFLINE_FORM = '/activities/new';
// Opening the app offline (home screen icon starts at "/") shows the saved form instead.
const OFFLINE_ENTRY_PATHS = ['/', '/dashboard', OFFLINE_FORM];

const PRECACHE_ASSETS = [
  '/manifest.json',
  '/Swamy.jpg', // blessing screen (src/lib/splash.ts), so it also shows offline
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
    }).then(() => self.clients.claim())
  );
});

// Logout (and account switches) clear the saved form, so a shared phone never shows
// one Samithi's form to the next person.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_OFFLINE_FORM') {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => cache.delete(OFFLINE_FORM))
    );
  }
});

function isHtmlRequest(request) {
  return request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');
}

function offlineResponse() {
  return new Response('You are offline. Please reconnect to the internet.', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: new Headers({ 'Content-Type': 'text/plain' }),
  });
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // EXPLICIT BYPASS: Never intercept non-GET requests, API routes or other sites
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return; // Returns immediately, allowing the browser to handle the fetch natively
  }

  // New Activity form: network first, keep a copy for offline use.
  if (url.pathname === OFFLINE_FORM && !url.search && isHtmlRequest(event.request)) {
    event.respondWith(
      fetch(event.request).then((networkResponse) => {
        // Only keep a real, logged-in form page (not a redirect to the login page).
        if (networkResponse.ok && !networkResponse.redirected) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(OFFLINE_FORM, copy)).catch(() => {});
        }
        return networkResponse;
      }).catch(() =>
        caches.match(OFFLINE_FORM).then((cached) => cached || offlineResponse())
      )
    );
    return;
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
    // NEVER serve stale authenticated pages from the cache, except the saved form when offline.
    event.respondWith(
      fetch(event.request).catch(() => {
        // Offline at the home screen or dashboard: go to the saved form (as a redirect, so the
        // address matches the page; Next.js misbehaves if a page is shown under another URL).
        if (event.request.mode === 'navigate' && OFFLINE_ENTRY_PATHS.includes(url.pathname)) {
          return caches.match(OFFLINE_FORM).then((cached) =>
            cached ? Response.redirect(new URL(OFFLINE_FORM, self.location.origin).href, 302) : offlineResponse()
          );
        }
        return offlineResponse();
      })
    );
  }
});
