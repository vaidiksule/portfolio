// keeps the app opening without internet. always tries the newest version first.
const NAME = 'my-2027';
const FILES = ['./', './app.css', './app.js', './manifest.webmanifest', './icon-192.png', '../assets/avatar.jpg'];
addEventListener('install', (e) => { skipWaiting(); e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES))); });
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then((c) => c.put(e.request, copy))); } return r; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
