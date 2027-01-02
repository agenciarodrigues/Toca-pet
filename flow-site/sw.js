// Flow: guarda só os arquivos do app (os dados sempre vêm do servidor)
const V = 'flow-5.8.45'; const ARQ = ['./', 'index.html', 'flow.css', 'flow.js', 'instalar-app.js', 'config.js', 'dm-sans-latin-400-normal.woff', 'dm-sans-latin-700-normal.woff', 'icone-192.png', 'apps/lotus.webp', 'apps/zuxo.webp', 'apps/hdplayer.webp', 'apps/flex.webp', 'apps/brasil.webp', 'apps/lumia.webp', 'apps/xciptv.webp', 'apps/smarters.webp'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(ARQ)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.pathname.includes('/api/') || u.pathname.endsWith('.apk')) return; e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request))); });
// (v5.8.12) 🔔 avisos no celular (vencimento chegando, renovação confirmada, mensagens da Flow)
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: 'Central Flow IPTV', texto: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Central Flow IPTV', { body: d.texto || '', icon: 'icone-192.png', badge: 'icone-192.png', tag: d.tag || undefined, vibrate: [250, 100, 250], renotify: !!d.tag, silent: false, requireInteraction: /venc|renova/i.test(String(d.titulo || '')), data: { link: d.link || '#/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const alvo = new URL('./' + String((e.notification.data || {}).link || '#/'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => { for (const c of l) { if ('focus' in c) { c.navigate(alvo).catch(() => {}); return c.focus(); } } return self.clients.openWindow(alvo); }));
});
