/* Opens Noctis from this device and refreshes the stored copy in the background.
 * It only ever answers for Noctis' own files listed here; the proxy's workers have their own scopes. */
const CACHE = 'noctis-shell-32', ROOT = new URL('./', self.location).pathname;
const SHELL = ['./', 'assets/noctis.css?v=30', 'assets/vm.js?v=20', 'assets/noctis.js?v=32', 'assets/fonts/ui.woff2', 'assets/fonts/display.woff2', 'assets/noctis-mark.svg', 'assets/scenes/moon.webp', 'assets/scenes/midnight.webp'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('noctis-shell-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  const page = e.request.mode === 'navigate' && (u.pathname === ROOT || u.pathname === ROOT + 'index.html');
  if (!page && !u.pathname.startsWith(ROOT + 'assets/')) return;
  const key = page ? ROOT : u.pathname + u.search;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key);
    const fresh = fetch(page ? ROOT : e.request, { cache: 'no-cache' }).then(r => { if (r.ok && !r.redirected) c.put(key, r.clone()); return r; });
    if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
    return fresh;
  }));
});
