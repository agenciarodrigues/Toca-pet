// ======================================================================
// (v5.7) 🏆 Vitrine de PET SHOPS PARCEIROS no site — a troca: eles deixam o panfleto/QR da Pata & Lar no balcão,
// e o site divulga cada um numa página bonita, estilo capa de revista (foto, história, redes, mapa, benefício).
// Usa a mesma tabela "parceiros" da Captação (v5.2): o QR por local já conta quantos clientes cada parceiro trouxe.
// Conta visitas e cliques (WhatsApp, Instagram, mapa…) por mês, sem guardar nada de quem clicou: é o "relatório" para o parceiro.
// ======================================================================
'use strict';

const ESTILOS = ['dourado', 'creme', 'floresta', 'rosa', 'oceano', 'noite'];
const LAYOUTS = ['revista', 'central', 'lateral'];
const FONTES = ['serifa', 'moderna'];
const EVENTOS = ['visita', 'whatsapp', 'instagram', 'facebook', 'tiktok', 'site', 'mapa', 'telefone'];
const SECOES = ['historia', 'servicos', 'fotos', 'endereco'];
// textos da aba (o Administrador edita no painel)
const TEXTOS = { alcance: 'mais de 4.000 pessoas por mês', divulgacao: 'Trabalhamos com influenciadores e com grupos de mais de 100 mil pessoas no Facebook, no Instagram e no WhatsApp: a loja parceira aparece para muito mais gente.', patinhas_visita: 2, seja_titulo: 'Seja nosso parceiro',
  seja_texto: 'É uma troca de divulgação: você deixa os panfletos da Pata & Lar na sua loja e nós anunciamos o seu pet shop no nosso site, com página própria, fotos, redes sociais e o caminho até a loja.' };
const { fone } = require('./v52');
const rede = (v, base) => { const s = String(v || '').trim(); if (!s) return null; if (/^https:\/\/[^\s<>"']{4,300}$/i.test(s)) return s; if (/^http:\/\//i.test(s)) return null;
  const u = s.replace(/^@/, '').replace(/^(www\.)?(instagram|facebook|tiktok)\.com\//i, '').replace(/[^\w.]/g, ''); return u ? base + u : null; };
const urlOk = (v) => { const s = String(v || '').trim(); if (!s) return null; const u = /^https?:\/\//i.test(s) ? s.replace(/^http:/i, 'https:') : 'https://' + s; return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s<>"']*)?$/i.test(u) && u.length <= 300 ? u : null; };
const mapsOk = (v) => { const u = urlOk(v); return u && /^https:\/\/((www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(u) ? u : null; };
const slugDe = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
// horários: semana (seg a sex), sábado e domingo; cada um { abre, fecha } ou null (fechado)
function horariosOk(h) { const o = {}; for (const k of ['semana', 'sabado', 'domingo']) { const x = (h || {})[k]; o[k] = x && HORA.test(x.abre || '') && HORA.test(x.fecha || '') && x.abre !== x.fecha ? { abre: x.abre, fecha: x.fecha } : null; } return o; }
function horarioTexto(h) { const f = (x) => (x ? `${x.abre.replace(':00', 'h').replace(':', 'h')} às ${x.fecha.replace(':00', 'h').replace(':', 'h')}` : 'fechado');
  if (!h || (!h.semana && !h.sabado && !h.domingo)) return ''; return `Seg a sex: ${f(h.semana)} · Sáb: ${f(h.sabado)} · Dom: ${f(h.domingo)}`; }
const mes = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 7);

module.exports = function (c) {
  const { app, db, h, erro, txt, auditar, autenticar, cfg, salvarCfg, geocodificar } = c;
  const auth = autenticar('equipe'); const authCli = autenticar('cliente');
  const km = (a, b, c2, d) => { const R = 6371, r = Math.PI / 180; const x = (c2 - a) * r, y = (d - b) * r; return 2 * R * Math.asin(Math.sqrt(Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c2 * r) * Math.sin(y / 2) ** 2)); };
  // ponto no mapa do parceiro (pelo endereço; se não achar, fica o centro do bairro)
  const localizar = async (id) => { if (!geocodificar) return; const p = await db.get('SELECT endereco, bairro FROM parceiros WHERE id=?', [id]); if (!p || !(p.endereco || p.bairro)) return;
    const g = await geocodificar([p.endereco, p.bairro, 'São Paulo', 'SP', 'Brasil'].filter(Boolean).join(', ')); if (g) await db.run('UPDATE parceiros SET lat=?, lng=? WHERE id=?', [g.lat, g.lng, id]); };
  const adm = (req) => { if (!(req.usuario && req.usuario.papel === 'dono')) throw erro(403, 'Os parceiros do site ficam no perfil Administrador.'); };
  let CACHE = null; const limparCache = () => { CACHE = null; };

  (async () => {
    for (let i = 0; i < 60; i++) { const r = await db.get("SELECT to_regclass('public.parceiros') AS t").catch(() => null); if (r && r.t) break; await new Promise((ok) => setTimeout(ok, 500)); }
    await db.run('ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS vitrine BOOLEAN NOT NULL DEFAULT FALSE');
    await db.run('ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS slug TEXT');
    await db.run("ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS pagina JSONB NOT NULL DEFAULT '{}'::jsonb");
    await db.run('ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS vitrine_ordem INTEGER NOT NULL DEFAULT 0');
    await db.run("ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS eventos JSONB NOT NULL DEFAULT '{}'::jsonb");
    await db.run('CREATE UNIQUE INDEX IF NOT EXISTS parceiros_slug ON parceiros (slug) WHERE slug IS NOT NULL');
    await db.run('ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS pedido_site JSONB');
  })().catch((e) => console.error('vitrine:', e.message));

  // página como o site mostra (só o que é público)
  let ZONAS = null; const zonaDe = (b) => (ZONAS && ZONAS.get(norm(b))) || '';
  const carregarZonas = async () => { ZONAS = new Map((await db.all('SELECT nome, zona FROM bairros')).map((x) => [norm(x.nome), x.zona || ''])); };
  function publico(p, completo) {
    const g = p.pagina || {}; const hs = horariosOk(g.horarios); const f = fone(g.whatsapp || (p.celular ? p.telefone : '')); const tel = fone(p.telefone);
    const end = [p.endereco, p.bairro].filter(Boolean).join(' · ');
    const base = { slug: p.slug, nome: p.nome, chamada: g.chamada || '', frase: g.frase || '', edicao: g.edicao || (p.bairro ? 'Edição ' + p.bairro : ''), selo: g.selo || 'Parceiro Pata & Lar',
      capa: g.capa || null, logo: g.logo || null, estilo: ESTILOS.includes(g.estilo) ? g.estilo : 'dourado', layout: LAYOUTS.includes(g.layout) ? g.layout : 'revista', fonte: FONTES.includes(g.fonte) ? g.fonte : 'serifa',
      cor: /^#[0-9a-f]{6}$/i.test(g.cor || '') ? g.cor : null, destaque: !!g.destaque, bairro: p.bairro || '', zona: zonaDe(p.bairro), horarios: hs, tipo: p.tipo };
    if (!completo) return base;
    return { ...base, historia: g.historia || '', servicos: Array.isArray(g.servicos) ? g.servicos : [], fotos: Array.isArray(g.fotos) ? g.fotos : [],
      ocultar: Array.isArray(g.ocultar) ? g.ocultar.filter((s) => SECOES.includes(s)) : [], horario: p.horario || horarioTexto(hs), endereco: end,
      mapa: g.maps || (end ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.nome, p.endereco, p.bairro, 'São Paulo'].filter(Boolean).join(', ')) : null),
      whatsapp: f && f.celular ? 'https://wa.me/55' + f.digitos : null, telefone: tel ? tel.numero : null, instagram: p.instagram || null, facebook: g.facebook || null, tiktok: g.tiktok || null, site: p.site || null };
  }

  // ---------------- site (público)
  app.get('/api/publico/parceiros', h(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!CACHE || Date.now() - CACHE.em > 60000) {
      await carregarZonas(); const l = await db.all('SELECT p.*, (SELECT o.codigo FROM origens o WHERE o.parceiro_id=p.id AND o.ativo ORDER BY o.id LIMIT 1) AS qr FROM parceiros p WHERE vitrine AND slug IS NOT NULL ORDER BY vitrine_ordem, id');
      CACHE = { em: Date.now(), itens: l.map((p) => publico(p, false)), textos: { ...TEXTOS, ...((await cfg('vitrine')) || {}) } };
    }
    res.json({ itens: CACHE.itens, textos: CACHE.textos });
  }));
  app.get('/api/publico/parceiros/:slug', h(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const p = await db.get('SELECT p.*, (SELECT o.codigo FROM origens o WHERE o.parceiro_id=p.id AND o.ativo ORDER BY o.id LIMIT 1) AS qr FROM parceiros p WHERE vitrine AND slug=?', [slugDe(req.params.slug)]); if (!p) throw erro(404, 'Parceiro não encontrado.'); if (!ZONAS) await carregarZonas();
    const T = { ...TEXTOS, ...((await cfg('vitrine')) || {}) }; res.json({ ...publico(p, true), patinhas_visita: p.qr ? Number(T.patinhas_visita) || 0 : 0 });
  }));
  // contador mensal (sem dado de quem clicou)
  app.post('/api/publico/parceiros/:slug/evento', h(async (req, res) => {
    const t = String((req.body || {}).tipo || ''); if (!EVENTOS.includes(t)) return res.json({ ok: false });
    const m = mes();
    await db.run(`UPDATE parceiros SET eventos = eventos || jsonb_build_object(?::text, COALESCE(eventos->(?::text), '{}'::jsonb) || jsonb_build_object(?::text, COALESCE((eventos->(?::text)->>(?::text))::int, 0) + 1))
      WHERE vitrine AND slug=?`, [m, m, t, m, t, slugDe(req.params.slug)]);
    res.json({ ok: true });
  }));

  // ---------------- painel (Administrador)
  const estat = (p) => { const e = p.eventos || {}; const m = mes(); const tot = {}; for (const k of Object.keys(e)) for (const [t, n] of Object.entries(e[k] || {})) tot[t] = (tot[t] || 0) + Number(n || 0);
    return { mes: e[m] || {}, total: tot, leituras: Number(p.leituras || 0), cadastros: Number(p.cadastros || 0) }; };
  const listar = async (onde, params) => db.all(`SELECT p.*, (SELECT COALESCE(SUM(o.leituras),0) FROM origens o WHERE o.parceiro_id=p.id)::int AS leituras,
      (SELECT COUNT(*) FROM clientes cl JOIN origens o ON o.codigo=cl.origem WHERE o.parceiro_id=p.id)::int AS cadastros, (SELECT o.codigo FROM origens o WHERE o.parceiro_id=p.id AND o.ativo ORDER BY o.id LIMIT 1) AS qr,
      (SELECT COUNT(*) FROM patinhas x WHERE x.ref LIKE 'visita-parc:%:' || p.id || ':%')::int AS visitas_qr FROM parceiros p ${onde} ORDER BY p.vitrine DESC, p.vitrine_ordem, p.id DESC`, params || []);
  const paraPainel = (p) => ({ id: p.id, nome: p.nome, tipo: p.tipo, status: p.status, bairro: p.bairro, endereco: p.endereco, telefone: p.telefone, celular: p.celular, site: p.site, instagram: p.instagram, horario: p.horario,
    vitrine: !!p.vitrine, slug: p.slug, ordem: p.vitrine_ordem, pagina: p.pagina || {}, pedido_site: p.pedido_site || null, criado_em: p.criado_em, qr: p.qr || null, visitas_qr: Number(p.visitas_qr || 0), estat: estat(p), previa: publico({ ...p, slug: p.slug || slugDe(p.nome) }, true) });
  app.get('/api/admin/vitrine', auth, h(async (req, res) => { adm(req); await carregarZonas(); res.json({ itens: (await listar('')).map(paraPainel), estilos: ESTILOS, layouts: LAYOUTS, fontes: FONTES, secoes: SECOES }); }));
  app.get('/api/admin/vitrine/:id', auth, h(async (req, res) => { adm(req); const [p] = await listar('WHERE p.id=?', [Number(req.params.id) || 0]); if (!p) throw erro(404, 'Parceiro não encontrado.'); res.json(paraPainel(p)); }));
  app.post('/api/admin/vitrine', auth, h(async (req, res) => {
    adm(req); const nome = txt((req.body || {}).nome, 90); if (!nome) throw erro(400, 'Escreva o nome do pet shop.');
    const r = await db.get("INSERT INTO parceiros (nome, tipo, status, bairro) VALUES (?, 'petshop', 'parceiro', ?) RETURNING id", [nome, txt((req.body || {}).bairro, 60)]);
    await auditar(req, 'Novo parceiro do site', nome); res.json({ id: r.id });
  }));
  const ids = (l, max) => [...new Set((Array.isArray(l) ? l : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, max);
  app.put('/api/admin/vitrine/:id', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const p = await db.get('SELECT * FROM parceiros WHERE id=?', [Number(req.params.id) || 0]); if (!p) throw erro(404, 'Parceiro não encontrado.');
    const o = {};
    if ('nome' in b) { const n = txt(b.nome, 90); if (!n) throw erro(400, 'Escreva o nome do pet shop.'); o.nome = n; }
    for (const k of ['bairro']) if (k in b) o[k] = txt(b[k], 60) || null;
    if ('endereco' in b) o.endereco = txt(b.endereco, 160) || null;
    if ('horario' in b) o.horario = txt(b.horario, 120) || null;
    if ('status' in b && ['novo', 'contatado', 'visitado', 'parceiro', 'nao_quis'].includes(b.status)) o.status = b.status;
    if ('telefone' in b) { const f = fone(b.telefone); if (b.telefone && !f) throw erro(400, 'Telefone inválido: use DDD + número.'); o.telefone = f ? f.numero : null; o.celular = !!(f && f.celular); }
    if ('instagram' in b) o.instagram = rede(b.instagram, 'https://instagram.com/');
    if ('site' in b) { o.site = urlOk(b.site); if (b.site && !o.site) throw erro(400, 'Endereço do site inválido.'); }
    if ('pagina' in b) {
      const g = b.pagina || {}; const v = { ...(p.pagina || {}) };
      const s = (k, max) => { if (k in g) v[k] = txt(g[k], max) || ''; };
      s('chamada', 90); s('frase', 120); s('edicao', 40); s('selo', 40); delete v.beneficio;   // (v5.7) sem brinde: só troca de divulgação
      if ('historia' in g) v.historia = String(g.historia || '').replace(/\r/g, '').replace(/<[^>]*>/g, '').slice(0, 3000).trim();
      if ('servicos' in g) v.servicos = [...new Set((Array.isArray(g.servicos) ? g.servicos : []).map((x) => txt(x, 40)).filter(Boolean))].slice(0, 12);
      if ('estilo' in g) v.estilo = ESTILOS.includes(g.estilo) ? g.estilo : 'dourado';
      if ('layout' in g) v.layout = LAYOUTS.includes(g.layout) ? g.layout : 'revista';
      if ('fonte' in g) v.fonte = FONTES.includes(g.fonte) ? g.fonte : 'serifa';
      if ('cor' in g) v.cor = /^#[0-9a-f]{6}$/i.test(g.cor || '') ? g.cor : null;
      if ('destaque' in g) v.destaque = !!g.destaque;
      if ('horarios' in g) v.horarios = horariosOk(g.horarios);
      if ('ocultar' in g) v.ocultar = (Array.isArray(g.ocultar) ? g.ocultar : []).filter((x) => SECOES.includes(x));
      if ('capa' in g) v.capa = ids([g.capa], 1)[0] || null;
      if ('logo' in g) v.logo = ids([g.logo], 1)[0] || null;
      if ('fotos' in g) v.fotos = ids(g.fotos, 12);
      if ('whatsapp' in g) { const f = fone(g.whatsapp); if (g.whatsapp && !(f && f.celular)) throw erro(400, 'WhatsApp: use um celular com DDD.'); v.whatsapp = f ? f.numero : ''; }
      if ('facebook' in g) v.facebook = rede(g.facebook, 'https://facebook.com/');
      if ('tiktok' in g) v.tiktok = rede(g.tiktok, 'https://tiktok.com/@');
      if ('maps' in g) { v.maps = mapsOk(g.maps); if (g.maps && !v.maps) throw erro(400, 'Link do Google Maps inválido (copie pelo botão Compartilhar do Maps).'); }
      const fotosOk = ids([v.capa, v.logo, ...(v.fotos || [])], 20);
      if (fotosOk.length) { const ok = new Set((await db.all(`SELECT id FROM arquivos WHERE publico AND id IN (${fotosOk.map(() => '?').join(',')})`, fotosOk)).map((x) => x.id));
        if (v.capa && !ok.has(v.capa)) v.capa = null; if (v.logo && !ok.has(v.logo)) v.logo = null; v.fotos = (v.fotos || []).filter((x) => ok.has(x)); }
      o.pagina = JSON.stringify(v);
    }
    if ('slug' in b || ('vitrine' in b && b.vitrine && !p.slug)) {
      const sl = slugDe(b.slug || o.nome || p.nome); if (!sl) throw erro(400, 'Endereço da página inválido.');
      const ja = await db.get('SELECT id FROM parceiros WHERE slug=? AND id<>?', [sl, p.id]); if (ja) throw erro(400, `O endereço "${sl}" já é de outro parceiro.`); o.slug = sl;
    }
    if ('vitrine' in b) {
      o.vitrine = !!b.vitrine;
      if (o.vitrine && !p.vitrine) { const m = await db.get('SELECT COALESCE(MAX(vitrine_ordem), 0) + 1 AS n FROM parceiros WHERE vitrine'); o.vitrine_ordem = m.n; if (p.status !== 'parceiro') o.status = 'parceiro'; }
    }
    const ks = Object.keys(o);
    if (ks.length) await db.run(`UPDATE parceiros SET ${ks.map((k) => (k === 'pagina' ? 'pagina=?::jsonb' : k + '=?')).join(', ')}, atualizado_em=NOW() WHERE id=?`, [...ks.map((k) => o[k]), p.id]);
    if (('endereco' in b && o.endereco !== p.endereco) || ('bairro' in b && o.bairro !== p.bairro) || (o.vitrine && p.lat == null)) localizar(p.id).catch(() => {});
    if ('vitrine' in b && !!b.vitrine !== !!p.vitrine) await auditar(req, b.vitrine ? 'Parceiro aparece no site' : 'Parceiro saiu do site', p.nome);
    limparCache(); const [x] = await listar('WHERE p.id=?', [p.id]); res.json(paraPainel(x));
  }));
  app.put('/api/admin/vitrine-ordem', auth, h(async (req, res) => {
    adm(req); const l = ids((req.body || {}).ids, 200); let i = 1;
    for (const id of l) await db.run('UPDATE parceiros SET vitrine_ordem=? WHERE id=?', [i++, id]);
    limparCache(); res.json({ ok: true });
  }));

  // ---------------- na conta do cliente: do mais perto da casa dele para o mais longe (sem mostrar o endereço de ninguém)
  app.get('/api/cliente/parceiros-perto', authCli, h(async (req, res) => {
    const cl = await db.get('SELECT lat, lng, bairro FROM clientes WHERE id=?', [req.usuario.id]); const bz = await db.all('SELECT nome, lat, lng FROM bairros WHERE lat IS NOT NULL');
    const centro = (b) => { const x = bz.find((y) => norm(y.nome) === norm(b)); return x ? [Number(x.lat), Number(x.lng)] : null; };
    const eu = cl && cl.lat != null ? [Number(cl.lat), Number(cl.lng)] : centro(cl && cl.bairro); if (!eu) return res.json({ itens: [] });
    const l = await db.all('SELECT slug, lat, lng, bairro FROM parceiros WHERE vitrine AND slug IS NOT NULL');
    const out = l.map((p) => { const q = p.lat != null ? [Number(p.lat), Number(p.lng)] : centro(p.bairro); return q ? { slug: p.slug, km: Math.round(km(eu[0], eu[1], q[0], q[1]) * 10) / 10 } : null; }).filter(Boolean).sort((a, b) => a.km - b.km);
    res.json({ itens: out });
  }));

  // ---------------- 🐾 cliente com conta lê o QR da Pata & Lar no balcão do parceiro: ganha patinhas (1 vez por mês em cada loja)
  app.post('/api/cliente/parceiro-visita', authCli, h(async (req, res) => {
    const cod = String((req.body || {}).o || '').toUpperCase(); if (!/^[A-Z0-9]{4,10}$/.test(cod)) return res.json({ ganhou: 0 });
    const p = await db.get('SELECT p.id, p.nome FROM origens o JOIN parceiros p ON p.id=o.parceiro_id WHERE o.codigo=? AND o.ativo AND p.vitrine', [cod]); if (!p) return res.json({ ganhou: 0 });
    const n = Number(({ ...TEXTOS, ...((await cfg('vitrine')) || {}) }).patinhas_visita) || 0; if (!n) return res.json({ ganhou: 0, loja: p.nome });
    const r = await db.run("INSERT INTO patinhas (cliente_id, pontos, motivo, ref) VALUES (?,?,?,?) ON CONFLICT (ref) WHERE ref IS NOT NULL DO NOTHING", [req.usuario.id, n, `Visita à ${p.nome} (parceira) 🐾`, `visita-parc:${req.usuario.id}:${p.id}:${mes()}`]);
    res.json({ ganhou: r.linhas ? n : 0, ja: !r.linhas, loja: p.nome });
  }));

  // ---------------- "Seja nosso parceiro": o pet shop deixa o contato pelo site
  const tentativas = new Map();
  app.post('/api/publico/parceria', h(async (req, res) => {
    const b = req.body || {}; if (b.empresa_url) return res.json({ ok: true });   // robô (campo escondido)
    const ip = String(req.ip || '').replace('::ffff:', ''); const agora = Date.now(); const l = (tentativas.get(ip) || []).filter((t) => agora - t < 3600e3);
    if (l.length >= 5) throw erro(429, 'Recebemos vários pedidos deste aparelho. Tente de novo mais tarde ou chame no WhatsApp.');
    const loja = txt(b.loja, 90), resp = txt(b.responsavel, 60), bairro = txt(b.bairro, 60); const f = fone(b.whatsapp);
    if (!loja) throw erro(400, 'Escreva o nome da loja.'); if (!resp) throw erro(400, 'Escreva o seu nome.'); if (!(f && f.celular)) throw erro(400, 'WhatsApp: celular com DDD.'); if (!bairro) throw erro(400, 'Escreva o bairro da loja.');
    const pedido = { responsavel: resp, mensagem: txt(b.mensagem, 500) || '', em: new Date().toISOString() };
    const ja = await db.get("SELECT id FROM parceiros WHERE telefone=? AND pedido_site IS NOT NULL AND criado_em > NOW() - INTERVAL '30 days'", [f.numero]);
    l.push(agora); tentativas.set(ip, l); if (tentativas.size > 5000) tentativas.clear();   // conta só os cadastros válidos
    if (ja) return res.json({ ok: true });
    await db.run(`INSERT INTO parceiros (nome, tipo, status, bairro, endereco, telefone, celular, instagram, obs, historico, pedido_site) VALUES (?, 'petshop', 'novo', ?, ?, ?, TRUE, ?, ?, ?::jsonb, ?::jsonb)`,
      [loja, bairro, txt(b.endereco, 160) || null, f.numero, rede(b.instagram, 'https://instagram.com/'), `Responsável: ${resp}${pedido.mensagem ? ' · ' + pedido.mensagem : ''}`, JSON.stringify([{ em: pedido.em, t: 'Pediu parceria pelo site' }]), JSON.stringify(pedido)]);
    res.json({ ok: true });
  }));
  app.get('/api/admin/vitrine-textos', auth, h(async (req, res) => { adm(req); res.json({ textos: { ...TEXTOS, ...((await cfg('vitrine')) || {}) }, padrao: TEXTOS }); }));
  app.put('/api/admin/vitrine-textos', auth, h(async (req, res) => {
    adm(req); const b = (req.body || {}).textos || {}; const v = {};
    v.alcance = txt(b.alcance, 60) || TEXTOS.alcance; v.divulgacao = String(b.divulgacao || '').replace(/<[^>]*>/g, '').trim().slice(0, 400); v.patinhas_visita = Math.max(0, Math.min(50, Math.round(Number(b.patinhas_visita) || 0))); v.seja_titulo = txt(b.seja_titulo, 60) || TEXTOS.seja_titulo; v.seja_texto = String(b.seja_texto || '').replace(/<[^>]*>/g, '').trim().slice(0, 600) || TEXTOS.seja_texto;
    await salvarCfg('vitrine', v); limparCache(); res.json({ textos: v });
  }));

  // (v5.7) nomes das abas do site (menu), editáveis pelo Administrador
  const ABAS_SITE = { area: 'Minha área', quanto: 'Quanto custa', como: 'Como funciona', parceiros: 'Parceiros', parceiros_titulo: 'Pet shops parceiros', seja: 'Seja parceiro', quem: 'Quem somos', bairros: 'Bairros' };
  app.get('/api/admin/site-abas', auth, h(async (req, res) => { adm(req); const S = (await cfg('site')) || {}; res.json({ nomes: S.menu_nomes || {}, padrao: ABAS_SITE }); }));
  app.put('/api/admin/site-abas', auth, h(async (req, res) => {
    adm(req); const n = (req.body || {}).nomes || {}; const out = {};
    for (const k of Object.keys(ABAS_SITE)) { const v = txt(n[k], 30); if (v && v !== ABAS_SITE[k]) out[k] = v; }
    const S = (await cfg('site')) || {}; await salvarCfg('site', { ...S, menu_nomes: out }); await auditar(req, 'Nomes das abas do site', Object.keys(out).join(', ') || 'padrão');
    res.json({ nomes: out, padrao: ABAS_SITE });
  }));
};
module.exports.slugDe = slugDe;
