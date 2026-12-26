// ======================================================================
// (v5.2) 📣 Captação — busca inteligente, real e legítima (igual à Rodrigues AI, para o mundo pet):
//  🔎 procura no OpenStreetMap (mapa aberto, grátis, dados públicos ODbL) os LUGARES onde estão os tutores nos bairros atendidos:
//     pet shops, veterinários, banho e tosa, hotel/creche/adestramento, parques para cães e condomínios.
//     São empresas e lugares, nunca pessoas: o contato é um a um, oferecendo parceria (QR no balcão, flyer no elevador…).
//  ⭐ dá uma nota de potencial (tipo do lugar, contato público, clientes seus por perto) e diz o porquê.
//  🗺️ guarda os escolhidos no mapa de parceiros com status e histórico.
//  📱 cria um QR para cada local: conta leituras, cadastros e clientes que pagaram.
// ======================================================================
'use strict';

const SERVIDORES = () => (process.env.PET_OSM_URL ? String(process.env.PET_OSM_URL).split(',') : [
  'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
]).map((s) => s.trim()).filter(Boolean);
const AGENTE = 'TocaPet/1.0 (pet sitter - busca de parceiros locais; contato pelo site)';
const TIPOS = {
  petshop: { nome: 'Pet shop', ic: '🛍️', peso: 40, f: ['["shop"="pet"]'] },
  veterinario: { nome: 'Veterinário', ic: '🩺', peso: 40, f: ['["amenity"="veterinary"]'] },
  banho_tosa: { nome: 'Banho e tosa', ic: '🛁', peso: 35, f: ['["shop"="pet_grooming"]', '["craft"="pet_grooming"]'] },
  hotel_pet: { nome: 'Hotel, creche ou adestramento', ic: '🏨', peso: 25, f: ['["amenity"="animal_boarding"]', '["amenity"="animal_training"]'] },
  parque_caes: { nome: 'Parque para cães (cachorródromo)', ic: '🐕', peso: 30, f: ['["leisure"="dog_park"]'] },
  condominio: { nome: 'Condomínio', ic: '🏢', peso: 20, f: ['["landuse"="residential"]["residential"~"condominium|gated"]', '["building"="apartments"]["name"~"^(Condom|Edif|Resid)",i]'] },
};
const STATUS = ['novo', 'contatado', 'visitado', 'parceiro', 'nao_quis'];
const DDD = /^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])$/;
function fone(t) {
  let d = String(t || '').split(/[;,/]/)[0].replace(/\D/g, ''); if (d.startsWith('55') && d.length >= 12) d = d.slice(2); if (d.startsWith('0')) d = d.slice(1);
  if (!(d.length === 10 || d.length === 11) || !DDD.test(d.slice(0, 2)) || /^(\d)\1+$/.test(d.slice(2))) return null;
  const cel = d.length === 11 && d[2] === '9';
  return { numero: cel ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`, digitos: d, celular: cel };
}
const reNome = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').split('').map((ch) => (/[a-z]/i.test(ch) ? `[${ch.toLowerCase()}${ch.toUpperCase()}${({ a: 'áàâãÁÀÂÃ', e: 'éêÉÊ', i: 'íÍ', o: 'óôõÓÔÕ', u: 'úüÚÜ', c: 'çÇ' })[ch.toLowerCase()] || ''}]` : /[\\"^$.|?*+()[\]{}']/.test(ch) ? '.' : ch)).join('');
function consulta(bairros, tipos) {
  const re = '^(' + bairros.map(reNome).join('|') + ')$';
  const fs = tipos.flatMap((t) => TIPOS[t].f.map((f) => (t === 'parque_caes' ? f : f + '["name"]')));
  return '[out:json][timeout:90];\narea["name"="São Paulo"]["admin_level"="8"]->.sp;\n'
    + `rel["boundary"="administrative"]["name"~"${re}"](area.sp)->.rr;\n.rr map_to_area->.r;\n`
    + `node["place"~"^(suburb|neighbourhood|quarter)$"]["name"~"${re}"](area.sp)->.p;\n`
    + '(' + fs.map((f) => `nwr(area.r)${f};nwr(around.p:1200)${f};`).join('') + ');\nout center 400;';
}
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
let ultima = 0;
async function perguntar(q) {
  const falta = 1500 - (Date.now() - ultima); if (falta > 0) await espera(falta);   // uso justo do serviço público
  let erro = null;
  for (const url of SERVIDORES()) {
    ultima = Date.now(); const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 100000);
    try {
      const r = await fetch(url, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': AGENTE, Accept: 'application/json' }, body: 'data=' + encodeURIComponent(q) });
      if ([429, 503, 504].includes(r.status)) { erro = new Error(`o mapa está cheio agora (${r.status}). Tente de novo em 1 minuto.`); await espera(2000); continue; }
      if (!r.ok) { erro = new Error(`o mapa respondeu ${r.status}`); continue; }
      const j = await r.json(); return j.elements || [];
    } catch (e) { erro = new Error(e.name === 'AbortError' ? 'o mapa demorou demais para responder' : 'não consegui falar com o mapa'); } finally { clearTimeout(tm); }
  }
  throw erro || new Error('não consegui falar com o mapa');
}
function tipoDe(t) {
  if (t.shop === 'pet') return 'petshop'; if (t.amenity === 'veterinary') return 'veterinario'; if (t.shop === 'pet_grooming' || t.craft === 'pet_grooming') return 'banho_tosa';
  if (t.amenity === 'animal_boarding' || t.amenity === 'animal_training') return 'hotel_pet'; if (t.leisure === 'dog_park') return 'parque_caes'; return 'condominio';
}
const metros = (a, b, c, d) => { const R = 6371000, r = Math.PI / 180; const x = (c - a) * r, y = (d - b) * r; return 2 * R * Math.asin(Math.sqrt(Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2)); };
const rede = (v, base) => { const s = String(v || '').trim(); if (!s) return null; if (/^https:\/\/[^\s<>"']+$/i.test(s)) return s; const u = s.replace(/^@/, '').replace(/[^\w.]/g, ''); return u ? base + u : null; };

module.exports = function (c) {
  const { app, db, h, erro, txt, cfg, salvarCfg, auditar, autenticar } = c;
  const auth = autenticar('equipe');
  const adm = (req) => { if (!(req.usuario && req.usuario.papel === 'dono')) throw erro(403, 'A captação fica no perfil Administrador.'); };
  const MSG_PADRAO = 'Olá, tudo bem? Aqui é da Toca Pet, pet sitter de cães e gatos aqui do bairro. Vi o {nome} no mapa e queria propor uma parceria: a gente indica vocês para os nossos clientes e deixa um QR no balcão com um presente para os seus. Posso passar aí para conversar 5 minutinhos?';
  const conf = async () => Object.assign({ mensagem: MSG_PADRAO }, (await cfg('captacao')) || {});

  (async () => {
    await db.run(`CREATE TABLE IF NOT EXISTS parceiros (id SERIAL PRIMARY KEY, osm TEXT UNIQUE, nome TEXT NOT NULL, tipo TEXT NOT NULL, bairro TEXT, endereco TEXT,
      lat DOUBLE PRECISION, lng DOUBLE PRECISION, telefone TEXT, celular BOOLEAN NOT NULL DEFAULT FALSE, site TEXT, instagram TEXT, horario TEXT, nota INTEGER, motivos JSONB,
      status TEXT NOT NULL DEFAULT 'novo', obs TEXT, proximo DATE, historico JSONB NOT NULL DEFAULT '[]'::jsonb, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await db.run(`CREATE TABLE IF NOT EXISTS origens (id SERIAL PRIMARY KEY, codigo TEXT UNIQUE NOT NULL, nome TEXT NOT NULL, parceiro_id INTEGER, leituras INTEGER NOT NULL DEFAULT 0, ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await db.run('ALTER TABLE clientes ADD COLUMN IF NOT EXISTS origem TEXT');
  })().then(() => criarComunidades()).catch((e) => console.error('captacao:', e.message));

  async function clientesPontos() { return db.all('SELECT lat, lng FROM clientes WHERE lat IS NOT NULL AND lng IS NOT NULL AND status<>\'bloqueado\''); }
  function avaliar(x, cls) {
    const T = TIPOS[x.tipo]; let n = T.peso; const mot = [`${T.ic} ${T.nome}`];
    if (x.telefone) { n += x.celular ? 20 : 15; mot.push(x.celular ? '📱 celular público (dá para chamar no WhatsApp)' : '📞 telefone público'); }
    if (x.site || x.instagram) { n += 10; mot.push('🌐 tem site ou Instagram'); }
    const perto = x.lat != null ? cls.filter((p) => metros(x.lat, x.lng, p.lat, p.lng) <= 1000).length : 0;
    if (perto) { n += Math.min(30, perto * 10); mot.push(`🏡 ${perto} cliente${perto > 1 ? 's' : ''} seu${perto > 1 ? 's' : ''} a menos de 1 km`); }
    return { nota: Math.min(100, n), motivos: mot, clientes_perto: perto };
  }

  // ---------------- 🔎 busca inteligente
  app.get('/api/admin/captacao/opcoes', auth, h(async (req, res) => {
    adm(req); const bs = await db.all('SELECT nome, zona FROM bairros WHERE ativo ORDER BY zona, nome');
    res.json({ tipos: Object.entries(TIPOS).map(([id, t]) => ({ id, nome: t.nome, ic: t.ic })), bairros: bs, status: STATUS, conf: await conf() });
  }));
  app.post('/api/admin/captacao/buscar', auth, h(async (req, res) => {
    adm(req); const b = req.body || {};
    const ativos = new Set((await db.all('SELECT nome FROM bairros WHERE ativo')).map((x) => x.nome));
    const bairros = (Array.isArray(b.bairros) ? b.bairros : []).map(String).filter((x) => ativos.has(x)).slice(0, 4);
    if (!bairros.length) throw erro(400, 'Escolha de 1 a 4 bairros atendidos.');
    const tipos = (Array.isArray(b.tipos) ? b.tipos : []).filter((t) => TIPOS[t]); if (!tipos.length) throw erro(400, 'Escolha pelo menos um tipo de lugar.');
    const els = await perguntar(consulta(bairros, tipos));
    const cls = await clientesPontos(); const salvos = new Map((await db.all('SELECT id, osm, status FROM parceiros')).map((x) => [x.osm, x]));
    const vistos = new Set(); const out = [];
    for (const e of els) {
      const t = e.tags || {}; const osm = `${e.type}/${e.id}`; if (vistos.has(osm)) continue; vistos.add(osm);
      if (t.disused || t['disused:shop'] || /fechad|closed/i.test(t.opening_hours || '')) continue;
      const tipo = tipoDe(t); if (!tipos.includes(tipo)) continue;
      const lat = e.lat ?? (e.center || {}).lat, lng = e.lon ?? (e.center || {}).lon;
      const f = fone(t['contact:whatsapp'] || t['contact:mobile'] || t.mobile || t.phone || t['contact:phone']);
      const end = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ') + (t['addr:suburb'] ? ' · ' + t['addr:suburb'] : '');
      const x = { osm, nome: String(t.name || (tipo === 'parque_caes' ? 'Parque para cães' : 'Sem nome')).slice(0, 90), tipo, tipo_nome: TIPOS[tipo].nome, ic: TIPOS[tipo].ic, endereco: end || null, lat, lng,
        telefone: f ? f.numero : null, celular: !!(f && f.celular), site: rede(t.website || t['contact:website'], 'https://'), instagram: rede(t['contact:instagram'] || t.instagram, 'https://instagram.com/'), horario: t.opening_hours || null,
        mapa: `https://www.openstreetmap.org/${osm}` };
      Object.assign(x, avaliar(x, cls)); const s = salvos.get(osm); x.salvo = s ? { id: s.id, status: s.status } : null; out.push(x);
    }
    out.sort((a, b2) => b2.nota - a.nota || a.nome.localeCompare(b2.nome));
    res.json({ bairros, total: out.length, itens: out.slice(0, 300), fonte: 'OpenStreetMap (dados públicos, licença ODbL)' });
  }));

  // ---------------- 🗺️ mapa de parceiros
  const limpar = (b) => ({ nome: txt(b.nome, 90), tipo: TIPOS[b.tipo] ? b.tipo : 'petshop', bairro: txt(b.bairro, 60), endereco: txt(b.endereco, 160),
    lat: Number.isFinite(Number(b.lat)) ? Number(b.lat) : null, lng: Number.isFinite(Number(b.lng)) ? Number(b.lng) : null,
    telefone: fone(b.telefone) ? fone(b.telefone).numero : null, celular: !!(fone(b.telefone) && fone(b.telefone).celular), site: rede(b.site, 'https://'), instagram: rede(b.instagram, 'https://instagram.com/'), horario: txt(b.horario, 120) });
  app.get('/api/admin/captacao/parceiros', auth, h(async (req, res) => {
    adm(req);
    const l = await db.all(`SELECT p.*, (SELECT COALESCE(SUM(o.leituras),0) FROM origens o WHERE o.parceiro_id=p.id)::int AS leituras,
        (SELECT COUNT(*) FROM clientes cl JOIN origens o ON o.codigo=cl.origem WHERE o.parceiro_id=p.id)::int AS cadastros FROM parceiros p ORDER BY CASE status WHEN 'parceiro' THEN 0 WHEN 'visitado' THEN 1 WHEN 'contatado' THEN 2 WHEN 'novo' THEN 3 ELSE 4 END, nota DESC NULLS LAST, id DESC`);
    const cls = (await clientesPontos()).map((p) => ({ lat: Math.round(p.lat * 500) / 500, lng: Math.round(p.lng * 500) / 500 }));   // ~200 m: só para ver onde estão, sem endereço
    res.json({ itens: l.map((x) => ({ ...x, tipo_nome: (TIPOS[x.tipo] || {}).nome, ic: (TIPOS[x.tipo] || {}).ic })), clientes: cls, status: STATUS });
  }));
  app.post('/api/admin/captacao/parceiros', auth, h(async (req, res) => {
    adm(req); const lista = Array.isArray((req.body || {}).itens) ? req.body.itens.slice(0, 100) : [req.body || {}]; const ids = [];
    for (const b of lista) {
      const x = limpar(b); if (!x.nome) continue; const osm = /^(node|way|relation)\/\d+$/.test(String(b.osm || '')) ? b.osm : null;
      const r = await db.get(`INSERT INTO parceiros (osm, nome, tipo, bairro, endereco, lat, lng, telefone, celular, site, instagram, horario, nota, motivos) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?::jsonb)
        ON CONFLICT (osm) DO UPDATE SET atualizado_em=NOW() RETURNING id`, [osm, x.nome, x.tipo, x.bairro, x.endereco, x.lat, x.lng, x.telefone, x.celular, x.site, x.instagram, x.horario, Math.max(0, Math.min(100, Math.round(Number(b.nota) || 0))) || null, JSON.stringify(Array.isArray(b.motivos) ? b.motivos.slice(0, 6).map((m) => txt(m, 90)) : [])]);
      ids.push(r.id);
    }
    if (!ids.length) throw erro(400, 'Escreva o nome do lugar.');
    await auditar(req, 'Guardou parceiros no mapa', `${ids.length}`); res.json({ ok: true, ids });
  }));
  app.put('/api/admin/captacao/parceiros/:id', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const p = await db.get('SELECT * FROM parceiros WHERE id=?', [Number(req.params.id)]); if (!p) throw erro(404, 'Parceiro não encontrado.');
    const o = {}; const hist = Array.isArray(p.historico) ? p.historico : [];
    if ('status' in b && STATUS.includes(b.status) && b.status !== p.status) { o.status = b.status; hist.unshift({ em: new Date().toISOString(), t: 'Status: ' + ({ encontrado: 'Encontrado', pedi_entrada: 'Pedi para entrar', entrei: 'Entrei', pode_divulgar: 'Pode divulgar', divulguei: 'Divulguei', nao_aceita: 'Não aceita divulgação' })[b.status] }); }
    if ('obs' in b) o.obs = txt(b.obs, 1000);
    if ('proximo' in b) o.proximo = /^\d{4}-\d{2}-\d{2}$/.test(String(b.proximo || '')) ? b.proximo : null;
    if (txt(b.anotar, 300)) hist.unshift({ em: new Date().toISOString(), t: txt(b.anotar, 300) });
    const L = limpar({ ...p, ...b });
    for (const k of ['nome', 'site', 'instagram', 'endereco']) if (k in b && (k !== 'nome' || L.nome)) o[k] = L[k];
    if ('telefone' in b) { o.telefone = L.telefone; o.celular = L.celular; }
    o.historico = JSON.stringify(hist.slice(0, 60)); o.atualizado_em = new Date().toISOString();
    const ks = Object.keys(o); await db.run(`UPDATE parceiros SET ${ks.map((k) => (k === 'historico' ? 'historico=?::jsonb' : k + '=?')).join(', ')} WHERE id=?`, [...ks.map((k) => o[k]), p.id]);
    res.json(await db.get('SELECT * FROM parceiros WHERE id=?', [p.id]));
  }));
  app.delete('/api/admin/captacao/parceiros/:id', auth, h(async (req, res) => {
    adm(req); await db.run('UPDATE origens SET parceiro_id=NULL WHERE parceiro_id=?', [Number(req.params.id)]); await db.run('DELETE FROM parceiros WHERE id=?', [Number(req.params.id)]); res.json({ ok: true });
  }));
  app.put('/api/admin/captacao/mensagem', auth, h(async (req, res) => {
    adm(req); const m = txt((req.body || {}).mensagem, 700) || MSG_PADRAO; await salvarCfg('captacao', { ...(await conf()), mensagem: m }); res.json({ mensagem: m });
  }));

  // ---------------- 📱 QR por local (conta leituras, cadastros e clientes que pagaram)
  const novoCodigo = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  app.get('/api/admin/captacao/locais', auth, h(async (req, res) => {
    adm(req);
    const l = await db.all(`SELECT o.*, p.nome AS parceiro, (SELECT COUNT(*) FROM clientes cl WHERE cl.origem=o.codigo)::int AS cadastros,
        (SELECT COUNT(DISTINCT cl.id) FROM clientes cl JOIN pagamentos g ON g.cliente_id=cl.id AND g.status='pago' WHERE cl.origem=o.codigo)::int AS pagantes
      FROM origens o LEFT JOIN parceiros p ON p.id=o.parceiro_id ORDER BY o.ativo DESC, o.id DESC`);
    const G = await cfg('geral'); const site = /^https:\/\/[^\s<>"']+$/i.test(String(G.site_url || '')) ? String(G.site_url).replace(/\/+$/, '') : 'https://toca-pet.pages.dev';
    res.json({ itens: l.map((x) => ({ ...x, link: `${site}/?o=${x.codigo}` })) });
  }));
  app.post('/api/admin/captacao/locais', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const pid = Number(b.parceiro_id) || null;
    const p = pid ? await db.get('SELECT id, nome FROM parceiros WHERE id=?', [pid]) : null;
    const nome = txt(b.nome, 80) || (p && p.nome); if (!nome) throw erro(400, 'Dê um nome ao local (ex.: Flyer Condomínio Jardins).');
    let cod; for (let i = 0; i < 6; i++) { cod = novoCodigo(); if (!(await db.get('SELECT 1 AS x FROM origens WHERE codigo=?', [cod]))) break; }
    const r = await db.get('INSERT INTO origens (codigo, nome, parceiro_id) VALUES (?,?,?) RETURNING *', [cod, nome, p ? p.id : null]);
    await auditar(req, 'Criou um QR de captação', nome); res.json(r);
  }));
  app.put('/api/admin/captacao/locais/:id', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const o = {}; if ('nome' in b) o.nome = txt(b.nome, 80); if ('ativo' in b) o.ativo = !!b.ativo;
    const ks = Object.keys(o).filter((k) => o[k] !== null && o[k] !== ''); if (ks.length) await db.run(`UPDATE origens SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=?`, [...ks.map((k) => o[k]), Number(req.params.id)]);
    res.json({ ok: true });
  }));
  const QRCode = require('qrcode');
  app.get('/api/publico/qr-local/:codigo.png', h(async (req, res) => {
    const o = await db.get('SELECT codigo FROM origens WHERE codigo=?', [String(req.params.codigo || '').toUpperCase()]); if (!o) throw erro(404, 'QR não encontrado.');
    const G = await cfg('geral'); const site = /^https:\/\/[^\s<>"']+$/i.test(String(G.site_url || '')) ? String(G.site_url).replace(/\/+$/, '') : 'https://toca-pet.pages.dev';
    const buf = await QRCode.toBuffer(`${site}/?o=${o.codigo}`, { errorCorrectionLevel: 'H', margin: 3, width: Math.min(2400, Math.max(300, Math.round(Number(req.query.tam) || 1000))), color: { dark: '#2B1B12', light: '#FFFFFF' } });
    res.set('Content-Type', 'image/png'); res.set('Content-Disposition', `inline; filename="qr-${o.codigo}.png"`); res.send(buf);
  }));
  // o site conta a leitura (uma vez por aparelho) e guarda a origem para o cadastro
  app.post('/api/publico/origem', h(async (req, res) => {
    const cod = String((req.body || {}).codigo || '').toUpperCase(); if (!/^[A-Z0-9]{4,10}$/.test(cod)) return res.json({ ok: false });
    const r = await db.get('UPDATE origens SET leituras=leituras+1 WHERE codigo=? AND ativo RETURNING codigo', [cod]); res.json({ ok: !!r });
  }));
  // ================================================================ 🌐 grupos e redes (buscador com plano grátis: Tavily 1.000/mês sem cartão, ou Serper)
  // Acha GRUPOS e PERFIS públicos do bairro (Facebook, Instagram, links de grupos de WhatsApp publicados na web). Entrar e postar é sempre
  // na mão (a Meta tirou a API de grupos em 2024). Nunca copia número de membro nem manda mensagem no privado.
  async function criarComunidades() {
    await db.run(`CREATE TABLE IF NOT EXISTS comunidades (id SERIAL PRIMARY KEY, url TEXT UNIQUE NOT NULL, titulo TEXT NOT NULL, plataforma TEXT NOT NULL, bairro TEXT, trecho TEXT, membros INTEGER,
      status TEXT NOT NULL DEFAULT 'encontrado', obs TEXT, historico JSONB NOT NULL DEFAULT '[]'::jsonb, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await db.run('ALTER TABLE origens ADD COLUMN IF NOT EXISTS comunidade_id INTEGER');
  }
  const PROV = () => { const p = String(process.env.PET_BUSCA_PROVEDOR || 'tavily').toLowerCase(); return ['tavily', 'serper'].includes(p) ? p : 'tavily'; };
  const CHAVE = () => String(process.env.PET_BUSCA_CHAVE || '').trim();
  const LIMITE = () => Math.max(1, Math.min(100000, Number(process.env.PET_BUSCA_LIMITE) || (PROV() === 'tavily' ? 950 : 2400)));
  const ST_COM = ['encontrado', 'pedi_entrada', 'entrei', 'pode_divulgar', 'divulguei', 'nao_aceita'];
  const PLATS = { facebook: 'Facebook', instagram: 'Instagram', whatsapp: 'WhatsApp', outros: 'Outros' };
  const TEXTO_PADRAO = 'Oi, pessoal do {grupo}! Aqui é da Toca Pet: cuidamos de cães e gatos na casa de vocês quando precisam viajar ou passar o dia fora. Visita com hora marcada, aviso de chegada e saída e fotos de cada visita. Se alguém precisar, é só chamar: {link} 🐾';
  async function uso() { const u = (await cfg('captacao_uso')) || {}; const mes = new Date().toISOString().slice(0, 7); return u.mes === mes ? { mes, n: Number(u.n) || 0 } : { mes, n: 0 }; }
  async function gastar(n) { const u = await uso(); u.n += n; await salvarCfg('captacao_uso', u); return u; }
  function consultas(bairro, plat) {
    const tema = '(pet OR pets OR cachorro OR cachorros OR gato OR gatos OR animais OR moradores)';
    return { facebook: { q: `"${bairro}" grupo ${tema} São Paulo`, dom: ['facebook.com'] }, instagram: { q: `"${bairro}" ${tema} São Paulo`, dom: ['instagram.com'] },
      whatsapp: { q: `"chat.whatsapp.com" "${bairro}" ${tema}`, dom: ['chat.whatsapp.com'] }, outros: { q: `"${bairro}" São Paulo grupo de moradores ${tema} -facebook -instagram`, dom: [] } }[plat];
  }
  async function perguntarBusca(c2) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 30000);
    try {
      if (PROV() === 'serper') {
        const q = c2.q + (c2.dom.length ? ' ' + c2.dom.map((d) => 'site:' + d).join(' OR ') : '');
        const r = await fetch(process.env.PET_BUSCA_URL || 'https://google.serper.dev/search', { method: 'POST', signal: ctl.signal, headers: { 'X-API-KEY': CHAVE(), 'Content-Type': 'application/json' }, body: JSON.stringify({ q, gl: 'br', hl: 'pt-br', num: 10 }) });
        if (r.status === 401 || r.status === 403) throw erro(400, 'A chave do buscador não foi aceita. Confira PET_BUSCA_CHAVE no Render.');
        if (!r.ok) throw erro(502, `O buscador respondeu ${r.status}.`); const j = await r.json(); return (j.organic || []).map((x) => ({ titulo: x.title, url: x.link, trecho: x.snippet }));
      }
      const r = await fetch(process.env.PET_BUSCA_URL || 'https://api.tavily.com/search', { method: 'POST', signal: ctl.signal, headers: { Authorization: 'Bearer ' + CHAVE(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: c2.q, max_results: 10, search_depth: 'basic', include_domains: c2.dom.length ? c2.dom : undefined, country: 'brazil' }) });
      if (r.status === 401 || r.status === 403) throw erro(400, 'A chave do buscador não foi aceita. Confira PET_BUSCA_CHAVE no Render.');
      if (r.status === 429 || r.status === 432) throw erro(429, 'O plano grátis do buscador acabou neste mês. Volta no mês que vem.');
      if (!r.ok) throw erro(502, `O buscador respondeu ${r.status}.`); const j = await r.json(); return (j.results || []).map((x) => ({ titulo: x.title, url: x.url, trecho: x.content }));
    } catch (e) { if (e.status) throw e; throw erro(502, e.name === 'AbortError' ? 'O buscador demorou demais. Tente de novo.' : 'Não consegui falar com o buscador.'); } finally { clearTimeout(tm); }
  }
  function plataformaDe(u) {
    let x; try { x = new URL(u); } catch (e) { return null; } if (x.protocol !== 'https:' && x.protocol !== 'http:') return null; const hst = x.hostname.replace(/^(www|m|web|pt-br|pt-pt)\./, '');
    if (hst === 'facebook.com') return /^\/groups\/[^/]+/.test(x.pathname) ? { plat: 'facebook', url: `https://www.facebook.com${x.pathname.match(/^\/groups\/[^/]+/)[0]}/` } : null;
    if (hst === 'instagram.com') { const m = x.pathname.match(/^\/([A-Za-z0-9._]{2,30})\/?$/); return m && !['p', 'reel', 'explore', 'stories', 'accounts'].includes(m[1]) ? { plat: 'instagram', url: `https://www.instagram.com/${m[1]}/` } : null; }
    if (hst === 'chat.whatsapp.com') { const m = x.pathname.match(/^\/(?:invite\/)?([A-Za-z0-9]{10,40})/); return m ? { plat: 'whatsapp', url: `https://chat.whatsapp.com/${m[1]}` } : null; }
    return { plat: 'outros', url: x.origin + x.pathname };
  }
  function membrosDe(t) {
    const s = String(t || ''); let m = s.match(/(\d+(?:[.,]\d+)?)\s*(mil|k)\s*(membros|members|seguidores|followers|participantes)/i); if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1000);
    m = s.match(/(\d{1,3}(?:[.,]\d{3})+|\d{2,7})\s*(membros|members|seguidores|followers|participantes)/i); return m ? Number(m[1].replace(/[.,]/g, '')) : null;
  }
  app.get('/api/admin/captacao/comunidades', auth, h(async (req, res) => {
    adm(req); const u = await uso();
    const l = await db.all(`SELECT m.*, o.codigo, (SELECT COUNT(*) FROM clientes cl WHERE cl.origem=o.codigo)::int AS cadastros, COALESCE(o.leituras,0) AS leituras FROM comunidades m LEFT JOIN origens o ON o.comunidade_id=m.id
      ORDER BY CASE m.status WHEN 'divulguei' THEN 0 WHEN 'pode_divulgar' THEN 1 WHEN 'entrei' THEN 2 WHEN 'pedi_entrada' THEN 3 WHEN 'encontrado' THEN 4 ELSE 5 END, m.membros DESC NULLS LAST, m.id DESC`);
    const G = await cfg('geral'); const site = /^https:\/\/[^\s<>"']+$/i.test(String(G.site_url || '')) ? String(G.site_url).replace(/\/+$/, '') : 'https://toca-pet.pages.dev';
    res.json({ ligado: !!CHAVE(), provedor: PROV(), uso: u.n, limite: LIMITE(), status: ST_COM, texto: (await conf()).texto_grupo || TEXTO_PADRAO, site, itens: l });
  }));
  app.post('/api/admin/captacao/comunidades/buscar', auth, h(async (req, res) => {
    adm(req); if (!CHAVE()) throw erro(400, 'Ligue o buscador grátis: crie a chave no Tavily e coloque em PET_BUSCA_CHAVE no Render.');
    const b = req.body || {}; const ativos = new Set((await db.all('SELECT nome FROM bairros WHERE ativo')).map((x) => x.nome));
    const bairros = (Array.isArray(b.bairros) ? b.bairros : []).map(String).filter((x) => ativos.has(x)).slice(0, 2); if (!bairros.length) throw erro(400, 'Escolha 1 ou 2 bairros atendidos.');
    const plats = (Array.isArray(b.plataformas) ? b.plataformas : []).filter((p) => PLATS[p]); if (!plats.length) throw erro(400, 'Escolha onde procurar (Facebook, Instagram, WhatsApp…).');
    const pares = bairros.flatMap((ba) => plats.map((p) => [ba, p])).slice(0, 6);
    const u = await uso(); if (u.n + pares.length > LIMITE()) throw erro(429, `O plano grátis deste mês está no fim (${u.n} de ${LIMITE()}). Volta no mês que vem.`);
    const salvos = new Map((await db.all('SELECT id, url, status FROM comunidades')).map((x) => [x.url, x])); const vistos = new Set(); const out = [];
    for (const [ba, p] of pares) {
      const lista = await perguntarBusca(consultas(ba, p)); await gastar(1);
      for (const x of lista) { const pl = plataformaDe(x.url); if (!pl || vistos.has(pl.url)) continue; if (p !== 'outros' && pl.plat !== p) continue; vistos.add(pl.url);
        const titulo = txt(String(x.titulo || '').replace(/\s*[|·•–—-]\s*(Facebook|Instagram|WhatsApp)\b.*$/i, '').replace(/\s*\(@[\w.]+\)\s*$/, ''), 120) || pl.url; const trecho = txt(x.trecho, 300);
        out.push({ url: pl.url, plataforma: pl.plat, plataforma_nome: PLATS[pl.plat], titulo, trecho, membros: membrosDe(titulo + ' ' + trecho), bairro: ba, salvo: salvos.get(pl.url) ? { id: salvos.get(pl.url).id, status: salvos.get(pl.url).status } : null }); }
    }
    out.sort((a, b2) => (b2.membros || 0) - (a.membros || 0));
    res.json({ itens: out, gastas: pares.length, uso: (await uso()).n, limite: LIMITE() });
  }));
  app.post('/api/admin/captacao/comunidades', auth, h(async (req, res) => {
    adm(req); const lista = Array.isArray((req.body || {}).itens) ? req.body.itens.slice(0, 60) : [req.body || {}]; const ids = [];
    for (const b of lista) { const pl = plataformaDe(b.url); if (!pl) continue;
      const r = await db.get(`INSERT INTO comunidades (url, titulo, plataforma, bairro, trecho, membros) VALUES (?,?,?,?,?,?) ON CONFLICT (url) DO UPDATE SET atualizado_em=NOW() RETURNING id`,
        [pl.url, txt(b.titulo, 120) || pl.url, pl.plat, txt(b.bairro, 60), txt(b.trecho, 300), Number.isFinite(Number(b.membros)) && b.membros !== null ? Math.round(Number(b.membros)) : null]); ids.push(r.id); }
    if (!ids.length) throw erro(400, 'Link inválido. Cole o link do grupo ou do perfil.'); res.json({ ok: true, ids });
  }));
  app.put('/api/admin/captacao/comunidades/:id', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const m = await db.get('SELECT * FROM comunidades WHERE id=?', [Number(req.params.id)]); if (!m) throw erro(404, 'Grupo não encontrado.');
    const hist = Array.isArray(m.historico) ? m.historico : []; const o = {};
    if ('status' in b && ST_COM.includes(b.status) && b.status !== m.status) { o.status = b.status; hist.unshift({ em: new Date().toISOString(), t: 'Status: ' + b.status }); }
    if ('obs' in b) o.obs = txt(b.obs, 1000); if (txt(b.anotar, 300)) hist.unshift({ em: new Date().toISOString(), t: txt(b.anotar, 300) });
    o.historico = JSON.stringify(hist.slice(0, 60)); o.atualizado_em = new Date().toISOString(); const ks = Object.keys(o);
    await db.run(`UPDATE comunidades SET ${ks.map((k) => (k === 'historico' ? 'historico=?::jsonb' : k + '=?')).join(', ')} WHERE id=?`, [...ks.map((k) => o[k]), m.id]);
    res.json(await db.get('SELECT * FROM comunidades WHERE id=?', [m.id]));
  }));
  app.delete('/api/admin/captacao/comunidades/:id', auth, h(async (req, res) => { adm(req); await db.run('UPDATE origens SET comunidade_id=NULL WHERE comunidade_id=?', [Number(req.params.id)]); await db.run('DELETE FROM comunidades WHERE id=?', [Number(req.params.id)]); res.json({ ok: true }); }));
  app.post('/api/admin/captacao/comunidades/:id/link', auth, h(async (req, res) => {
    adm(req); const m = await db.get('SELECT id, titulo FROM comunidades WHERE id=?', [Number(req.params.id)]); if (!m) throw erro(404, 'Grupo não encontrado.');
    const ja = await db.get('SELECT * FROM origens WHERE comunidade_id=?', [m.id]); if (ja) return res.json(ja);
    let cod; for (let i = 0; i < 6; i++) { cod = novoCodigo(); if (!(await db.get('SELECT 1 AS x FROM origens WHERE codigo=?', [cod]))) break; }
    res.json(await db.get('INSERT INTO origens (codigo, nome, comunidade_id) VALUES (?,?,?) RETURNING *', [cod, ('Grupo: ' + m.titulo).slice(0, 80), m.id]));
  }));
  app.put('/api/admin/captacao/texto-grupo', auth, h(async (req, res) => { adm(req); const t = txt((req.body || {}).texto, 700) || TEXTO_PADRAO; await salvarCfg('captacao', { ...(await conf()), texto_grupo: t }); res.json({ texto: t }); }));

  c.Captacao = { origemValida: async (cod) => (/^[A-Z0-9]{4,10}$/.test(String(cod || '').toUpperCase()) && !!(await db.get('SELECT 1 AS x FROM origens WHERE codigo=?', [String(cod).toUpperCase()]))) ? String(cod).toUpperCase() : null };
};
module.exports.fone = fone; module.exports.consulta = consulta;
