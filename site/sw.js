/* Avisos no celular e no computador (Web Push). Não guarda páginas em cache: o site sempre abre atualizado. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: 'Novidade', texto: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Novidade do seu pet', {
    body: d.texto || '', icon: 'icone-192.png', badge: 'icone-192.png', tag: d.tag || undefined, renotify: !!d.tag,
    vibrate: [120, 60, 120], data: { link: d.link || '#/area' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL('./' + String((e.notification.data || {}).link || '#/area').replace(/^\.?\//, ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    for (const c of l) if (c.url.startsWith(self.registration.scope) && 'focus' in c) { if ('navigate' in c) c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
