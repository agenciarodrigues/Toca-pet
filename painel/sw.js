/* (v5.8.9) Avisos do painel direto no aparelho (Web Push). (v5.8.22) Abre sem internet: guarda as telas e os últimos dados (roteiro, escala, visita); com internet, sempre busca o mais novo. */
// ==== (v5.8.22) 📴 abre sem internet: guarda as telas (arquivos do app) e os últimos dados das listas principais ====
const SEM_NET = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem internet</title><body style="font-family:system-ui;background:#24160E;color:#FFF7EC;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px"><div><div style="font-size:54px">🐾</div><h1 style="font-size:22px">Sem internet agora</h1><p>Confira o Wi-Fi ou os dados e tente de novo.</p><button onclick="location.reload()" style="font:inherit;font-weight:700;border:0;border-radius:14px;padding:12px 20px;background:#FF8A3D;color:#fff">Tentar de novo</button></div></body>';
const OFF_V = 'off-painel-5.8.32';
const OFF_API = [/\/api\/admin\/(roteiro|ponto\/hoje|ponto\/folha|visita\/\d+|visitas|escala\/feitas|equipe\/mes|contratos\/\d+\/agenda|eu)$/];
const chaveUsuario = (req) => { const a = req.headers.get('Authorization') || ''; let h = 0; for (let i = 0; i < a.length; i++) h = (h * 31 + a.charCodeAt(i)) | 0; return 'u' + (h >>> 0).toString(36); };
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('off-') && k !== OFF_V && k !== OFF_V + '-dados').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return; const u = new URL(req.url);
  if (u.pathname.includes('/api/')) {
    if (!OFF_API.some((r) => r.test(u.pathname))) return;
    const k = new Request(u.href + (u.search ? '&' : '?') + '__' + chaveUsuario(req));
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(OFF_V + '-dados').then((x) => x.put(k, c)).catch(() => {}); } return r; })
      .catch(() => caches.open(OFF_V + '-dados').then((x) => x.match(k)).then((m) => { if (!m) throw new Error('sem internet'); return m.blob().then((b) => new Response(b, { status: 200, headers: { 'Content-Type': 'application/json', 'X-Offline': '1' } })); })));
    return;
  }
  if (u.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(OFF_V).then((x) => x.put('./', c)).catch(() => {}); return r; })
      .catch(() => caches.open(OFF_V).then((x) => x.match('./')).then((m) => m || new Response(SEM_NET, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))));
    return;
  }
  if (/\.(js|css|png|webp|svg|woff2?|json|webmanifest|jpg)$/i.test(u.pathname)) {
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(OFF_V).then((x) => x.put(req, c)).catch(() => {}); } return r; }).catch(() => caches.open(OFF_V).then((x) => x.match(req)).then((m) => m || caches.match(req, { ignoreSearch: true })).then((m) => m || Response.error())));
  }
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
