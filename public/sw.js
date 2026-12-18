// Keeps what the game fetches so the second visit starts from disk: the pictures, the fighters, the props and the lettering.
// Registered only from the built game (see main.ts), never from the dev server. Bump VERSION to drop everything kept.
const VERSION = 'brawl-1';
const KEPT = /\/(art|fighters|cast|props|assists|fonts|clips|assets)\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== VERSION) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;        // a streamed song is not ours to keep
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !KEPT.test(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const kept = await cache.match(request);
    // what has a hash in its name never changes; the rest is shown from disk at once and quietly refreshed for next time
    const refresh = fetch(request).then((response) => { if (response.ok) cache.put(request, response.clone()); return response; });
    if (kept) { if (!/\/assets\//.test(url.pathname)) event.waitUntil(refresh.catch(() => {})); return kept; }
    return refresh;
  })());
});
