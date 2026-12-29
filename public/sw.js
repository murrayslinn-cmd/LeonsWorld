// Léon's World: the helper that runs behind the pages.
// It does two jobs: it shows a notification when a classmate wants to play and the site is closed,
// and it keeps a copy of each page you have opened, so the games you have already played still open with no internet.

/* ===== RULES ===== */
const SHELF = 'leons-world-v1';   // change the number to throw away every kept copy
/* ================= */

self.addEventListener('install', e => e.waitUntil((async () => {   // keep the front page straight away, so the app opens with no internet
  try { const c = await caches.open(SHELF); await c.addAll(['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/badge-96.png']) } catch {}
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== SHELF) await caches.delete(name);
  await self.clients.claim();
})()));

// Always ask the internet first, so a new version shows at once. Only when there is no internet, use the kept copy.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || req.headers.has('range')) return;
  e.respondWith((async () => {
    try {
      const fresh = await fetch(req);
      if (fresh.ok && fresh.status === 200 && fresh.type === 'basic') { const copy = fresh.clone(); e.waitUntil(caches.open(SHELF).then(c => c.put(url.pathname, copy)).catch(() => {})) }
      return fresh;
    } catch (err) {
      const kept = await caches.match(url.pathname) || await caches.match(url.pathname.replace(/\.html$/, '')) || (req.mode === 'navigate' && req.destination === 'document' && await caches.match('/'));   // the site serves chess.html as /chess
      if (kept) return kept;
      throw err;
    }
  })());
});

// A notification has arrived. If the site is open and showing, the yellow banner on the page already says it, so stay quiet.
self.addEventListener('push', e => e.waitUntil((async () => {
  let m = {}; try { m = e.data.json() } catch {}
  const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Safari/.test(navigator.userAgent) && !/Chrom|Edg|Firefox/.test(navigator.userAgent));   // Apple switches notifications off for a site that receives one and shows nothing
  if (!m.always && !apple && open.some(c => c.visibilityState === 'visible')) return;
  await self.registration.showNotification(m.title || "Léon's World", { body: m.body || '', tag: m.tag || 'leons-world', renotify: true, icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', data: { url: m.url || '/' } });
})()));

// Tapping it opens the site at the right place, in the window that is already open if there is one.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', location.origin).href;
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of open) { try { await c.focus(); c.postMessage({ leonsWorldGo: new URL(url).hash }); return } catch {} }
    await self.clients.openWindow(url);
  })());
});
