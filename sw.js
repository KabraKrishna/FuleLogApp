const CACHE_NAME = 'fuel-tracker-v3.0.1-beta.1';
const CORE_ASSETS = [
  './',
  './index.html',
  './firebase-messaging-sw.js',
  './assets/icons/vehicle.svg',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];
const OPTIONAL_ASSETS = [
  'assets/illustrations/empty-garage.svg',
  'assets/illustrations/refueling-log.svg',
  'assets/illustrations/no-results.svg',
  'assets/illustrations/garage-profile-card.svg',
  'assets/icons/theme.svg',
  'assets/icons/profile.svg',
  'assets/icons/sign-out.svg',
  'assets/icons/install.svg',
  'assets/illustrations/all-clear.svg',
  'assets/icons/receipt.svg',
  'assets/icons/trend-up.svg',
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
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch: Keep HTML fresh; cache successful asset/module requests for later offline use.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;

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
  if (new URL(e.request.url).pathname.endsWith('/firebase-config.js')) {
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
