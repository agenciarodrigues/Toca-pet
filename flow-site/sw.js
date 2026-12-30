// Flow: guarda só os arquivos do app (os dados sempre vêm do servidor)
const V = 'flow-5.8.5'; const ARQ = ['./', 'index.html', 'flow.css', 'flow.js', 'instalar-app.js', 'config.js', 'dm-sans-latin-400-normal.woff', 'dm-sans-latin-700-normal.woff', 'icone-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(ARQ)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.pathname.includes('/api/') || u.pathname.endsWith('.apk')) return; e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request))); });
