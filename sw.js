/* Launcher only; never cache Google Apps Script or student data. */
'use strict';
const VERSION = '5';
const CACHE_PREFIX = 'at-academy-launcher-';
const CACHE_NAME = CACHE_PREFIX + 'android-v' + VERSION;
const ROOT = self.registration.scope;
const LANDING = new URL('./index.html', ROOT).href;
const STATIC = [
  './manifest.json',
  './favicon-white-32.png',
  './app-icon-white-192.png',
  './app-icon-white-512.png'
].map(path => new URL(path + '?v=' + VERSION, ROOT).href);
const SHELL = [LANDING, ...STATIC];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Verify every required file exists and store the exact versioned URLs.
    await cache.addAll(SHELL.map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key =>
      key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME
    ).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = new URL(url.pathname, self.location.origin).href;
  const landing = request.mode === 'navigate' && (path === ROOT || path === LANDING);
  // Only store exact versioned files, never silently serve a previous manifest/icon.
  if (!landing && !STATIC.includes(url.href)) return;
  const key = landing ? LANDING : url.href;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request, {cache: 'no-cache'});
      if (response.ok && !response.redirected) {
        await cache.put(key, response.clone());
      }
      // A live HTTP error must remain visible, rather than masking deployment issues.
      return response;
    } catch (error) {
      return (await cache.match(key)) || new Response('الاتصال بالإنترنت مطلوب.', {
        status: 503,
        headers: {'Content-Type': 'text/plain; charset=utf-8'}
      });
    }
  })());
});
