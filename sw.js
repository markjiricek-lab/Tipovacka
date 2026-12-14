'use strict';

const CACHE_NAME = 'tipovacka-shell-v1';
const GOOGLE_HOSTS = ['script.google.com', 'googleusercontent.com'];

function isGoogleExcluded(hostname) {
  return GOOGLE_HOSTS.some(function (host) {
    return hostname === host || hostname.endsWith('.' + host);
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(['./', './historie.json']); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key.indexOf('tipovacka-shell-') === 0 && key !== CACHE_NAME) {
            return caches.delete(key);
          }
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      isGoogleExcluded(url.hostname) || /\/OneSignalSDKWorker\.js$/i.test(url.pathname)) {
    return;
  }

  event.respondWith(
    fetch(request).then(function (response) {
      if (!response.ok || response.type === 'opaque' || new URL(response.url).origin !== self.location.origin) {
        return response;
      }

      return caches.open(CACHE_NAME)
        .then(function (cache) { return cache.put(request, response.clone()); })
        .catch(function (error) {
          console.error('Aktualizace cache Service Workeru selhala:', error);
        })
        .then(function () { return response; });
    }, function () {
      return caches.open(CACHE_NAME).then(function (cache) {
        return cache.match(request).then(function (cached) {
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return cache.match('./');
          }
          return Response.error();
        });
      });
    })
  );
});
