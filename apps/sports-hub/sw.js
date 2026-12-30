/* Sports Hub: keeps the last copy of the hub's own page and files so it opens with no signal.
   Always tries the network first, so a new version is used as soon as it is live. Never touches the database calls. */
const NAME = 'sports-hub-1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(['./', 'bbl.js', 'bbl-wrap.js', 'football-games.js', 'football.js', 'roundup.js', 'flags.js', 'motor.js', 'home.js', 'insights.js'])).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), key = u.origin + u.pathname;
    try { const r = await fetch(e.request, { signal: AbortSignal.timeout(u.pathname.endsWith('.json') ? 60000 : 8000) }); if (r.ok) e.waitUntil(c.put(key, r.clone()).catch(() => {})); return r; }
    catch (err) { const hit = await c.match(key); if (hit) return hit; throw err; }
  })());
});
