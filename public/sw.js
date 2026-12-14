'use strict';

// Service worker do app K7 da Rádio LUNA (escopo /). Nunca intercepta /api/*, /listen/*
// nem /som/* (dados dinâmicos e áudio), só o "casco" do app (HTML/JS/CSS/ícones).
var CACHE_NAME = 'luna-k7-shell-v1';
var SCOPE_INDEX = '/index.html';

self.addEventListener('install', function (event) {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(
          keys.filter(function (key) { return key.indexOf('luna-k7-shell-') === 0 && key !== CACHE_NAME; })
              .map(function (key) { return caches.delete(key); })
        );
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return;
  if (url.pathname.indexOf('/listen/') === 0) return;
  if (url.pathname.indexOf('/som/') === 0) return;
  if (url.pathname.indexOf('/biblioteca') === 0) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(SCOPE_INDEX, copy); });
          return response;
        })
        .catch(function () { return caches.match(SCOPE_INDEX); })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      var network = fetch(request)
        .then(function (response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
          }
          return response;
        })
        .catch(function () { return cached; });
      return cached || network;
    })
  );
});
