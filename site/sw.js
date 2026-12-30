/* Avisos no celular e no computador (Web Push). Não guarda páginas em cache: o site sempre abre atualizado. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
// (v5.8.5) sem internet: mostra um aviso em vez da tela de erro (também deixa o site instalável como app)
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem internet</title><body style="font-family:system-ui;background:#FFF7EC;color:#2B1B12;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px"><div><div style="font-size:54px">🐾</div><h1 style="font-size:22px">Sem internet agora</h1><p>Confira o Wi-Fi ou os dados móveis e toque em tentar de novo.</p><button onclick="location.reload()" style="font:inherit;font-weight:700;border:0;border-radius:14px;padding:12px 20px;background:#FF8A3D;color:#fff">Tentar de novo</button></div></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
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
