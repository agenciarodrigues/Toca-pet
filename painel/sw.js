/* (v5.8.9) Avisos do painel direto no aparelho (Web Push), sem precisar do app ntfy. Não guarda páginas: o painel sempre abre atualizado. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
// sem internet: aviso simples em vez da tela de erro (e deixa o painel instalável como app)
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem internet</title><body style="font-family:system-ui;background:#24160E;color:#FFF7EC;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px"><div><div style="font-size:54px">🐾</div><h1 style="font-size:22px">Sem internet agora</h1><p>Confira o Wi-Fi ou os dados e tente de novo.</p><button onclick="location.reload()" style="font:inherit;font-weight:700;border:0;border-radius:14px;padding:12px 20px;background:#FF8A3D;color:#fff">Tentar de novo</button></div></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: 'Painel', texto: e.data ? e.data.text() : '' }; }
  // painel aberto na tela: avisa a página para tocar o alarme alto e vibrar
  self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => l.forEach((c) => { try { c.postMessage({ tipo: 'aviso-push', titulo: d.titulo || '', flow: /flow/i.test(String(d.link || '')) }); } catch (x) { /* ok */ } }));
  e.waitUntil(self.registration.showNotification(d.titulo || 'Novidade no painel', {
    body: d.texto || '', icon: 'icone-192.png', badge: 'icone-192.png', tag: d.tag || undefined,
    vibrate: [300, 100, 300, 100, 300], requireInteraction: true, renotify: true, silent: false, timestamp: Date.now(), data: { link: d.link || '#/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const alvo = new URL('./' + String((e.notification.data || {}).link || '#/'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => { for (const c of l) { if ('focus' in c) { c.navigate(alvo).catch(() => {}); return c.focus(); } } return self.clients.openWindow(alvo); }));
});
