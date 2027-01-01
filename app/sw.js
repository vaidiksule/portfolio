// keeps the app opening without internet. always asks for the newest version first.
// change this number each time the app changes, so open phones update themselves.
const VERSION = 6;
const NAME = 'my-2027';
const FILES = ['./', './app.css', './app.js', './manifest.webmanifest', './icon-192.png', '../assets/avatar.jpg'];
let update = false;
addEventListener('install', (e) => {
  update = !!registration.active;
  skipWaiting();
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
addEventListener('activate', (e) => e.waitUntil((async () => {
  await clients.claim();
  if (update) for (const c of await clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then((c) => c.put(e.request, copy))); } return r; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
addEventListener('push', (e) => {
  let m = {}; try { m = e.data.json(); } catch { /* plain message */ }
  e.waitUntil(registration.showNotification(m.title || 'my 2027', { body: m.body || 'open the app to see your day.', icon: './icon-192.png', badge: './icon-192.png', tag: 'my-2027', data: { go: m.go || 'today' } }));
});
addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const go = e.notification.data?.go || 'today', c = (await clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (c) { await c.focus().catch(() => {}); c.postMessage({ go }); } else await clients.openWindow('./?go=' + go);
  })());
});
