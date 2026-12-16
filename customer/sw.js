// Only known public shell assets may enter Cache Storage. Bypass APIs entirely.
const CACHE = 'creatarsh-product-store-v5';
const SHELL = ['/', '/css/style.css', '/js/site.js', '/assets/creatarsh-logo.png', '/manifest.webmanifest'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('creatarsh-product-store-') && key !== CACHE)
      .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin ||
      !SHELL.includes(url.pathname) || event.request.headers.has('Authorization')) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cached = await (await caches.open(CACHE)).match(url.pathname);
    return cached || Response.error();
  }));
});
