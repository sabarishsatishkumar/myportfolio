/* Cube Solver, web edition.
   Keeps a copy of the app on the device, so it opens without a connection once it has been opened before.
   It looks after the files in its own folder only, and sends nothing anywhere. */
var VERSION = '2.3.0-d6fd837d';
var CACHE = 'cube-solver-' + VERSION;
var ROOT = new URL('./', self.location).pathname;          // the folder this file is served from
var SHELL = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(SHELL.map(function (file) { return new Request(file, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (names) {
    // Other pages on the same site may keep things too: only earlier copies of this app are cleared.
    return Promise.all(names.filter(function (name) { return name.indexOf('cube-solver-') === 0 && name !== CACHE; })
      .map(function (name) { return caches.delete(name); }));
  }).then(function () { return self.clients.claim(); }));
});

function kept(request) {
  return caches.open(CACHE).then(function (cache) { return cache.match(request, { ignoreSearch: true }); });
}

// The app's page: the newest copy when the connection answers within three seconds, otherwise the kept one.
function page(request) {
  return new Promise(function (resolve) {
    var settled = false;
    function answer(response) { if (!settled && response) { settled = true; resolve(response); } }
    var timer = setTimeout(function () { kept('./').then(answer); }, 3000);
    fetch(request).then(function (response) {
      clearTimeout(timer);
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { return cache.put('./', copy); }).catch(function () { /* no room to keep it */ });
        answer(response);
      } else {
        kept('./').then(function (hit) { answer(hit || response); });
      }
    }).catch(function () {
      clearTimeout(timer);
      kept('./').then(function (hit) { answer(hit || Response.error()); });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (url.pathname === ROOT || url.pathname === ROOT + 'index.html') event.respondWith(page(request));
    return;                                                // any other page in this folder is left to the network
  }
  event.respondWith(kept(request).then(function (hit) { return hit || fetch(request); }));
});
