// File: public/sw.js
// Pola Serwist/Workbox: bypass ketat rute autentikasi & fallback ke /offline

const SHELL_CACHE = 'nusamarket-capstone-shell-v1';
const AUTH_BYPASS_PREFIXES = ['/api/auth', '/checkout', '/api/private'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(['/offline']))
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  if (
    AUTH_BYPASS_PREFIXES.some(
      (prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`)
    )
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/offline'))
    );
  }
});
