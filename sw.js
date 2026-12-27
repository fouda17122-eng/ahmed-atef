/* Cache only the public GitHub launcher shell, never students' private data or the Google Apps Script platform. */
'use strict';
const CACHE_PREFIX = 'at-academy-launcher-';
const CACHE_NAME = CACHE_PREFIX + 'android-20261228-v4';
const ROOT = self.registration.scope;
const SHELL = [
  './index.html',
  './manifest.json',
  './favicon-white-32.png',
  './app-icon-white-19app-icon-white-192.png2%20%282%29.png',
  './app-icon-white-512.png'
].map(path => new URL(path, ROOT).href);
const LANDING = new URL('./index.html', ROOT).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // The launcher HTML and manifest are essential. A missing image must not
    // prevent worker registration; all images are separately requested by Chrome.
    await cache.addAll([LANDING, new URL('./manifest.json', ROOT).href]);
    await Promise.allSettled(SHELL.filter(url => url !== LANDING &&
      url !== new URL('./manifest.json', ROOT).href).map(async url => {
      const response = await fetch(url + '?v=4', { cache: 'reload' });
      if (response.ok && !response.redirected) await cache.put(url, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Intercept only explicit static files for this launcher and its own entry page.
  const canonical = new URL(url.pathname, self.location.origin).href;
  const landingPage = req.mode === 'navigate' && (canonical === ROOT || canonical === LANDING);
  if (!landingPage && !SHELL.includes(canonical)) return;
  const key = landingPage ? LANDING : canonical;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(req);
      if (response.ok && !response.redirected) {
        await cache.put(key, response.clone());
        return response;
      }
      return (await cache.match(key)) || response;
    } catch (error) {
      const cached = await cache.match(key);
      if (cached) return cached;
      return new Response('الاتصال بالإنترنت مطلوب لفتح المنصة.', {
        status: 503,
        headers: {'Content-Type':'text/plain; charset=utf-8'}
      });
    }
  })());
});
