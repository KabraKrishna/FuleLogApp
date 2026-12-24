const CACHE_NAME = 'fuel-tracker-v3.1.0-beta.4';
// Brand logos outlive app releases, so they have their own cache.
const LOGO_CACHE = 'place-logos-v1';
const LOGO_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const LOGO_LIMIT = 200;
const CORE_ASSETS = [
  './',
  './index.html',
  './firebase-messaging-sw.js',
  './assets/icons/vehicle.svg',
  './manifest.json',
  './brands.json',
  './icon-192.png',
  './icon-512.png'
];
const OPTIONAL_ASSETS = [
  'assets/illustrations/empty-garage.svg',
  'assets/illustrations/refueling-log.svg',
  'assets/illustrations/no-results.svg',
  'assets/illustrations/receipt-scanner.svg',
  'assets/illustrations/garage-profile-card.svg',
  'assets/icons/theme.svg',
  'assets/icons/profile.svg',
  'assets/icons/sign-out.svg',
  'assets/icons/install.svg',
  'assets/illustrations/all-clear.svg',
  'assets/icons/receipt.svg',
  'assets/icons/trend-up.svg',
  'assets/icons/consumption.svg',
  'assets/icons/partial.svg',
  'assets/icons/home.svg',
  'assets/icons/add.svg',
  'assets/icons/delete.svg',
  'assets/icons/timeline.svg',
  'assets/icons/backup.svg',
  'assets/icons/export.svg',
  'assets/icons/spend.svg',
  'assets/icons/edit.svg',
  'assets/icons/alert.svg',
  'assets/icons/search.svg',
  'assets/icons/vehicle.svg',
  'assets/icons/reminder.svg',
  'assets/icons/oil-change.svg',
  'assets/icons/tire.svg',
  'assets/icons/air-filter.svg',
  'assets/icons/inspection.svg',
  'assets/icons/maintenance.svg',
  'assets/icons/gas-pump.svg',
  'https://cdn.tailwindcss.com',
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Space+Grotesk:wght@500;600;700&display=swap',
  'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js',
  'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js',
  'https://www.gstatic.com/firebasejs/11.6.1/firebase-messaging.js'
];

// firebase-config.js is generated at build time and sets self.FIREBASE_CONFIG (null outside Production).
try {
  importScripts('./firebase-config.js');
} catch (error) {
  console.warn('firebase-config.js not available; push messaging disabled.', error);
}

if (self.FIREBASE_CONFIG) {
  try {
    importScripts('https://www.gstatic.com/firebasejs/11.6.1/firebase-app-compat.js');
    importScripts('https://www.gstatic.com/firebasejs/11.6.1/firebase-messaging-compat.js');

    firebase.initializeApp(self.FIREBASE_CONFIG);

    const messaging = firebase.messaging();
    messaging.onBackgroundMessage((payload) => {
      const notification = payload.notification || {};
      self.registration.showNotification(notification.title || 'Fuel Tracker alert', {
        body: notification.body || 'You have a vehicle reminder.',
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        data: payload.data || {}
      });
    });
  } catch (error) {
    console.warn('Firebase Messaging service worker setup skipped.', error);
  }
}

// Install: Cache core assets
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).then(() => {
        return Promise.allSettled(OPTIONAL_ASSETS.map((asset) => cache.add(asset)));
      });
    })
  );
  self.skipWaiting();
});

// Activate: Clean up old caches
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== LOGO_CACHE) return caches.delete(key);
        })
      );
    })
  );
  self.clients.claim();
});

// Logos: cache first for 30 days, then refresh; an old logo is better than none when the network or Logo.dev is down.
// Only answers known to be a real logo are stored. The request is made with CORS because an opaque answer hides its status,
// and a rate-limit or bad-key answer would otherwise be kept as if it were the logo.
async function getLogo(request) {
  const url = new URL(request.url);
  const key = `${url.origin}${url.pathname}?size=${url.searchParams.get('size')}`; // without the key, so changing it keeps the cache
  const cache = await caches.open(LOGO_CACHE);
  const cached = await cache.match(key);
  if (cached && Date.now() - Number(cached.headers.get('x-saved-at')) < LOGO_MAX_AGE) return cached;
  let response;
  try {
    response = await fetch(request.url, { mode: 'cors', credentials: 'omit' });
  } catch (error) {
    // Offline, or the host does not allow CORS: show the logo without storing it here.
    return cached || fetch(request);
  }
  if (!response.ok) return cached || response;
  // Logo.dev answers the first request for a new brand with a placeholder that is only valid for a few minutes.
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAge = /max-age=(\d+)/.exec(cacheControl);
  if (/no-store/.test(cacheControl) || (maxAge && Number(maxAge[1]) <= 600)) return response;
  const body = await response.blob();
  const headers = { 'Content-Type': response.headers.get('content-type') || 'image/png', 'x-saved-at': String(Date.now()) };
  const keys = await cache.keys();
  if (keys.length >= LOGO_LIMIT) await cache.delete(keys[0]);
  await cache.put(key, new Response(body, { headers })).catch((error) => console.warn('Logo not stored', error));
  return new Response(body, { headers });
}

// Fetch: Keep HTML fresh; cache successful asset/module requests for later offline use.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const requestUrl = new URL(e.request.url);

  // Signed-in answers from our own functions are never cached here.
  if (requestUrl.origin === self.location.origin && requestUrl.pathname.startsWith('/api/')) return;

  if (requestUrl.hostname === 'img.logo.dev') {
    e.respondWith(getLogo(e.request));
    return;
  }

  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  // Network-first for the generated config, so a changed Vercel env var reaches installed PWAs without a cache bump.
  if (requestUrl.pathname.endsWith('/firebase-config.js')) {
    e.respondWith(
      fetch(e.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((response) => {
      if (response) return response;
      return fetch(e.request).then((networkResponse) => {
        if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
        }
        return networkResponse;
      });
    })
  );
});
