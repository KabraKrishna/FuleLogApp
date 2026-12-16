// firebase-config.js is generated at build time and sets self.FIREBASE_CONFIG (null outside Production).
importScripts('./firebase-config.js');

if (self.FIREBASE_CONFIG) {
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
}
