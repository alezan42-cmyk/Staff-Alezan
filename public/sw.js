// Service worker : réception des notifications Web Push du staff et copie hors ligne du simulateur de pilotis (seule page mise en cache).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* message vide */ }
  event.waitUntil(self.registration.showNotification(data.title || 'Staff', {
    body: data.body || '',
    tag: data.tag,
    icon: 'app-icon-192.png',
    badge: 'app-icon-192.png',
    data: { url: data.url || '#/accueil' },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '#/accueil', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const client of list) {
      if ('focus' in client) { if ('navigate' in client) client.navigate(target); return client.focus(); }
    }
    return self.clients.openWindow(target);
  }));
});

// Simulateur de pilotis sans réseau : la version en ligne si elle répond, sinon la dernière gardée. Le reste du site n'est pas concerné.
const OFFLINE_PAGES = ['/pilotis-hors-ligne', '/pilotis'], OFFLINE_CACHE = 'pilotis-hors-ligne', OFFLINE_WAIT = 4000;
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url), page = url.pathname.replace(/\.html$/, '');
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !OFFLINE_PAGES.includes(page)) return;
  event.respondWith((async () => {
    const cache = await caches.open(OFFLINE_CACHE), saved = await cache.match(page);
    const live = fetch(event.request).then(async response => { if (response.ok && !response.redirected) await cache.put(page, response.clone()); return response; });
    if (!saved) return live;
    event.waitUntil(live.catch(() => {}));
    return Promise.race([live, new Promise(resolve => { setTimeout(() => resolve(saved.clone()), OFFLINE_WAIT); })]).catch(() => saved.clone());
  })());
});
