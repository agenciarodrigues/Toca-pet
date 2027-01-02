// ======================================================================
// SERVIDOR DA PET SITTER — site dos clientes + painel administrador (APK)
// Sistema próprio e independente: banco, contas e chaves só dele.
//
// Variáveis no Render (Environment):
//   DATABASE_URL   endereço do banco Neon NOVO (só da pet)
//   JWT_SECRET     um texto longo e secreto (assina os acessos)
//   CRIPTO_CHAVE   outro texto longo e secreto (guarda as senhas provisórias)
//   ADMIN_EMAIL    e-mail do primeiro administrador (você)
//   ADMIN_SENHA    senha do primeiro acesso (troque depois no painel)
// ======================================================================
'use strict';
const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const { db, preparar } = require('./db');
const Precos = require('./precos');
const Pix = require('./pix');
const Bairros = require('./bairros');
const Padrao = require('./conteudo-padrao');

const VERSAO = '5.8.4';
const JWT_SECRET = process.env.JWT_SECRET || '';
if (JWT_SECRET.length < 16) { console.error('❌ Falta a variável JWT_SECRET (texto longo e secreto, 16+ letras).'); process.exit(1); }
const CHAVE_CRIPTO = crypto.createHash('sha256').update(String(process.env.CRIPTO_CHAVE || ('pet:' + JWT_SECRET))).digest();

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: true, allowedHeaders: ['Content-Type', 'Authorization', 'X-Painel', 'X-Nome'], maxAge: 86400 }));
app.use(express.json({ limit: '14mb', verify: (req, res, buf) => { if (req.originalUrl.startsWith('/api/ponte/')) req.corpoBruto = buf.toString('utf8'); } }));   // (v4.7) a ponte com a Rodrigues confere a assinatura do corpo exato
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });
// (v5.8.2) 🔔 avisos no celular do administrador: depois que um pedido do cliente dá certo, o módulo avisos-admin decide se avisa
const AvisosFim = { f: null };
app.use((req, res, next) => { if (req.method === 'POST' && req.path.startsWith('/api/')) { const j = res.json.bind(res); res.json = (b) => { res.locals.corpo = b; return j(b); };
  res.on('finish', () => { if (AvisosFim.f) { try { AvisosFim.f(req, res, res.locals.corpo); } catch (e) { /* aviso nunca derruba nada */ } } }); } next(); });
// (v5.6) 🔒 painel antigo para de funcionar a cada atualização. O painel manda a versão dele (X-Painel).
// Quando o servidor sobe com um painel novo, os painéis antigos ainda funcionam por PAINEL_FOLGA_MIN minutos (padrão 20:
// o tempo do GitHub gerar o APK novo). Depois, só o painel novo entra. Emergência: no Render, PAINEL_BLOQUEIO=desligado.
const PAINEL_VERSAO = '5.8.4';   // ⚠️ suba este número sempre que o painel (APK) mudar
const PAINEL_APK_URL = process.env.PAINEL_APK_URL || 'https://github.com/agenciarodrigues/Toca-pet/releases/download/pet-admin-apk/pet-admin.apk';
let PAINEL_DESDE = Date.now();
const cmpVersao = (a, b) => { const x = String(a || '0').split('.').map((n) => parseInt(n, 10) || 0), y = String(b || '0').split('.').map((n) => parseInt(n, 10) || 0); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
const painelFolgaMs = () => Math.max(0, Number(process.env.PAINEL_FOLGA_MIN == null || process.env.PAINEL_FOLGA_MIN === '' ? 20 : process.env.PAINEL_FOLGA_MIN) || 0) * 60000;
const painelBloqueioLigado = () => String(process.env.PAINEL_BLOQUEIO || '').toLowerCase() !== 'desligado';
const painelInfo = (v) => { const antigo = cmpVersao(v, PAINEL_VERSAO) < 0; const ate = PAINEL_DESDE + painelFolgaMs();
  return { versao: PAINEL_VERSAO, link: PAINEL_APK_URL, antigo, bloqueado: antigo && painelBloqueioLigado() && Date.now() >= ate, folga_ate: new Date(ate).toISOString() }; };
app.get('/api/publico/painel-versao', (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json(painelInfo(req.query.v || req.get('x-painel'))); });
app.use('/api/admin', (req, res, next) => {
  if (req.method === 'OPTIONS') return next();
  const v = req.get('x-painel'); const i = painelInfo(v);
  if (!i.bloqueado) return next();
  res.status(426).json({ erro: `Este painel é antigo${v ? ' (' + String(v).slice(0, 12) + ')' : ''} e parou de funcionar. Baixe o painel novo (${PAINEL_VERSAO}) e instale por cima: ${PAINEL_APK_URL}`, atualizar: true, versao: PAINEL_VERSAO, link: PAINEL_APK_URL });
});

// ---------------------------------------------------------------- utilidades
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const erro = (status, msg) => Object.assign(new Error(msg), { status });
const so = (v) => String(v == null ? '' : v).replace(/\D/g, '');
const txt = (v, max = 300) => (v == null ? null : String(v).trim().slice(0, max) || null);
const ipDe = (req) => String(req.ip || '').replace('::ffff:', '');
function cifrar(t) {
  const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', CHAVE_CRIPTO, iv);
  const x = Buffer.concat([c.update(String(t), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), x].map((b) => b.toString('base64')).join('.');
}
function decifrar(t) {
  try { const [iv, tag, x] = String(t).split('.').map((b) => Buffer.from(b, 'base64')); const d = crypto.createDecipheriv('aes-256-gcm', CHAVE_CRIPTO, iv); d.setAuthTag(tag); return Buffer.concat([d.update(x), d.final()]).toString('utf8'); } catch (e) { return null; }
}
function senhaProvisoria() {
  const L = 'abcdefghjkmnpqrstuvwxyz', N = '23456789'; const r = (s) => s[crypto.randomInt(s.length)];
  return r(L).toUpperCase() + r(L) + r(L) + r(L) + '-' + r(N) + r(N) + r(N) + r(N);
}
function validarCPF(c) {
  const d = so(c); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dig = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dig(9) === Number(d[9]) && dig(10) === Number(d[10]);
}
const telefoneBR = (t) => { let d = so(t); if (d.startsWith('55') && d.length > 11) d = d.slice(2); return d.length === 10 || d.length === 11 ? d : null; };
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());
async function auditar(req, acao, detalhe) {
  const u = req && req.usuario; const quem = u ? (u.t === 'equipe' ? 'Equipe: ' : 'Cliente: ') + (u.nome || u.id) : 'Sistema';
  await db.run('INSERT INTO auditoria (quem, quem_id, acao, detalhe, ip) VALUES (?,?,?,?,?)', [quem, u ? u.id : null, acao, detalhe ? String(detalhe).slice(0, 900) : null, req ? ipDe(req) : null]).catch(() => {});
}

// ---------------------------------------------------------------- configurações (tudo editável no painel)
const CACHE_CFG = new Map();
// v2: quem já salvou o site na v1 ganha as perguntas novas (banho, passeio) uma única vez, sem perder o que editou
async function atualizarConteudoV2() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {}; if (feitas.faq_v2) return;
  const r = await db.get("SELECT valor FROM config WHERE chave='site'");
  if (r && r.valor && Array.isArray(r.valor.faq)) { const v = r.valor; const tem = new Set(v.faq.map((f) => String(f.pergunta || '').trim().toLowerCase()));
    for (const f of Padrao.SITE.faq) if (!tem.has(f.pergunta.trim().toLowerCase())) v.faq.push(f);
    await db.run("UPDATE config SET valor=?, atualizado_em=NOW() WHERE chave='site'", [JSON.stringify(v)]); CACHE_CFG.delete('site'); }
  feitas.faq_v2 = feitas.faq_v2 || new Date().toISOString();
  await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
}
// v3: preços um pouco mais altos. Só troca o que ainda está igual ao preço antigo de fábrica (o que você editou fica como está).
async function atualizarPrecosV3() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {}; if (feitas.precos_v3) return;
  const r = await db.get("SELECT valor FROM config WHERE chave='planos'");
  if (r && r.valor) { const v = r.valor; let mudou = false; const troca = (o, k, de, para) => { if (o && Number(o[k]) === de) { o[k] = para; mudou = true; } };
    troca(v.precos, 'visita_cao', 90, 96); troca(v.precos, 'visita_gato', 75, 80); troca(v.precos, 'segunda_visita', 60, 65);
    for (const pl of v.planos || []) { if (pl.id === 'conforto') troca(pl, 'desconto', 8, 6); if (pl.id === 'elite') troca(pl, 'desconto', 17, 19); }
    for (const d of ((v.passeio || {}).duracoes || [])) { if (Number(d.min) === 30) troca(d, 'preco', 45, 50); if (Number(d.min) === 60) troca(d, 'preco', 70, 80); }
    if (mudou) { await db.run("UPDATE config SET valor=?, atualizado_em=NOW() WHERE chave='planos'", [JSON.stringify(v)]); CACHE_CFG.delete('planos'); } }
  feitas.precos_v3 = new Date().toISOString();
  await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
}
// v3.3: logo nova (cão + gata com coração). Quem estava no desenho de fábrica "toca" passa para a "dupla" uma única vez.
async function atualizarLogoV33() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {}; if (feitas.logo_dupla) return;
  const r = await db.get("SELECT valor FROM config WHERE chave='site'");
  if (r && r.valor && r.valor.marca && (!r.valor.marca.estilo_logo || r.valor.marca.estilo_logo === 'toca')) { const v = r.valor; v.marca.estilo_logo = 'dupla';
    await db.run("UPDATE config SET valor=?, atualizado_em=NOW() WHERE chave='site'", [JSON.stringify(v)]); CACHE_CFG.delete('site'); }
  feitas.logo_dupla = new Date().toISOString();
  await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
}
// (v4) uma vez: o administrador vira o perfil "TuTu", nasce o perfil "Carina" (gatos, sem login), patinhas viram pontos só da lojinha
// e os textos de fábrica que falavam de cashback em dinheiro e dos planos antigos são trocados. Nada que você já editou é mexido.
async function atualizarV4() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {}; if (feitas.v4) return;
  const dono = await db.get("SELECT id, nome FROM equipe WHERE papel='dono' ORDER BY id LIMIT 1");
  if (dono && dono.nome === 'Administrador') await db.run("UPDATE equipe SET nome='TuTu', especialidade='ambos', cor='#FF8A3D' WHERE id=?", [dono.id]);
  const outros = Number((await db.get("SELECT COUNT(*) AS n FROM equipe WHERE papel<>'dono'")).n);
  if (dono && !outros) await db.run("INSERT INTO equipe (nome, email, senha_hash, papel, especialidade, cor, so_perfil) VALUES ('Carina', ?, ?, 'cuidador', 'gatos', '#9B7BD8', TRUE) ON CONFLICT (email) DO NOTHING",
    ['perfil-carina@perfil.local', await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10)]);
  const f = await db.get("SELECT valor FROM config WHERE chave='fidelidade'");
  if (f && f.valor && Number(f.valor.valor_patinha) === 0.1) { const v = f.valor; v.valor_patinha = 0.02; v.cashback_planos = { ...(v.cashback_planos || {}), casa: 2, passeio: 2 }; v.cashback_loja = 1; await salvarCfg('fidelidade', v); }
  const s = await db.get("SELECT valor FROM config WHERE chave='site'");
  if (s && s.valor) {
    const v = s.valor; let mudou = false;
    if (v.letreiro && Array.isArray(v.letreiro.itens)) { const novo = v.letreiro.itens.map((x) => /Cashback em patinhas/.test(x) ? Padrao.SITE.letreiro.itens[0] : /R\$ ?10 em patinhas/.test(x) ? Padrao.SITE.letreiro.itens[2] : x); if (JSON.stringify(novo) !== JSON.stringify(v.letreiro.itens)) { v.letreiro.itens = novo; mudou = true; } }
    if (v.planos_chamada && v.planos_chamada.titulo === 'Do Básico ao Elite.') { v.planos_chamada = Padrao.SITE.planos_chamada; mudou = true; }
    if (Array.isArray(v.faq)) {
      const ant = v.faq.find((x) => x.pergunta === 'Vocês fazem só passeio?'); const nv = Padrao.SITE.faq.find((x) => x.pergunta === 'Vocês fazem só passeio?');
      if (ant && nv && /30 ou 60 minutos/.test(ant.resposta)) { ant.resposta = nv.resposta; mudou = true; }
      const banho = v.faq.find((x) => x.pergunta === 'Vocês dão banho?'); if (banho && /^Não\. O nosso trabalho/.test(banho.resposta)) { banho.resposta = Padrao.SITE.faq.find((x) => x.pergunta === 'Vocês dão banho?').resposta; mudou = true; }
      for (const q of Padrao.SITE.faq) if (!v.faq.some((x) => x.pergunta === q.pergunta)) { v.faq.push(q); mudou = true; }
    }
    if (mudou) await salvarCfg('site', v);
  }
  feitas.v4 = new Date().toISOString();
  await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
  CACHE_CFG.clear();
}
// (v4.1) "cashback" virou "patinhas" (pontos que só dão desconto na lojinha): troca os textos de fábrica que ficaram salvos
async function atualizarV41() {
  const f = await db.get("SELECT valor FROM config WHERE chave='fidelidade'"); if (!f || !f.valor || !Array.isArray(f.valor.niveis)) return;
  let mudou = false; const pad = Object.fromEntries((Padrao.FIDELIDADE.niveis || []).map((n) => [n.id, n.beneficio]));
  for (const n of f.valor.niveis) if (/cashback/i.test(n.beneficio || '')) { n.beneficio = pad[n.id] || String(n.beneficio).replace(/cashback/gi, 'patinhas'); mudou = true; }
  if (mudou) { await salvarCfg('fidelidade', f.valor); CACHE_CFG.clear(); }
}
// (v4.3) períodos novos (manhã 9–12, tarde 12h30–17, noite 17–21) para quem ainda estava com os de fábrica antigos
async function atualizarV43() {
  const r = await db.get("SELECT valor FROM config WHERE chave='escala'"); if (!r || !r.valor) return; const v = r.valor;
  const velho = JSON.stringify((v.periodos || []).map((p) => [p.id, p.de, p.ate])) === JSON.stringify([['manha', '05:00', '12:00'], ['tarde', '12:00', '18:00'], ['noite', '18:00', '24:00']]);
  if (!velho) return;
  v.periodos = require('./escala').PADRAO.periodos; if (Number(v.intervalo_min) === 30) v.intervalo_min = 0;
  for (const k of Object.keys(v.dias || {})) { const d = v.dias[k]; if (d && d.de === '07:00' && d.ate === '22:00') { d.de = '09:00'; d.ate = '21:00'; } if (d && d.de === '08:00' && d.ate === '20:00') { d.de = '09:00'; d.ate = '21:00'; } }
  await salvarCfg('escala', v); CACHE_CFG.clear();
}
// (v5.3) a diária: o preço do cão (R$ 90) cobre 2 horas por dia. Grava a troca de "valor_hora" para "valor_dia" e os textos de fábrica novos.
// (v5.5) 🛠 Administrador separado do TuTu: o login principal vira só "Administrador" (a empresa) e o TuTu ganha um perfil
// próprio, igual ao da Carina, levando a foto, a bio, a página no site e o trabalho dele (visitas, pedidos, diário, folgas).
let TUTU_ID = null;
async function atualizarV55() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {};
  if (feitas.v55_admin_separado) TUTU_ID = Number(feitas.v55_admin_separado.tutu_id) || null;
  const d = feitas.v55_admin_separado ? null : await db.get("SELECT * FROM equipe WHERE papel='dono' ORDER BY id LIMIT 1");
  const pessoal = !!d && (d.nome !== 'Administrador' || d.foto || d.bio || d.bio_caes || d.bio_gatos || d.frase || d.slug);
  let novo = TUTU_ID;
  if (pessoal) {
    await db.tx(async (t) => {
      const email = `perfil-${String(d.nome || 'tutu').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 12) || 'tutu'}-${Date.now().toString(36)}@perfil.local`;
      await t.run('UPDATE equipe SET slug=NULL WHERE id=?', [d.id]);   // o endereço da página (#/equipe/tutu) passa para o perfil dele
      const r = await t.get(`INSERT INTO equipe (nome, email, telefone, senha_hash, papel, especialidade, foto, cor, bio, bio_caes, bio_gatos, frase, so_perfil, ativo, slug, pagina, foto_origem, em_servico, lat, lng, local_em, ultimo_acesso)
        VALUES (?,?,?,?, 'cuidador', ?,?,?,?,?,?,?, TRUE, TRUE, ?, ?::jsonb, ?, ?, ?, ?, ?, ?) RETURNING id`,
        [d.nome === 'Administrador' ? 'TuTu' : d.nome, email, d.telefone, await bcrypt.hash(senhaProvisoria() + senhaProvisoria(), 10), d.especialidade || 'ambos', d.foto, d.cor, d.bio, d.bio_caes, d.bio_gatos, d.frase,
          d.slug, JSON.stringify(d.pagina || {}), d.foto_origem, !!d.em_servico, d.lat, d.lng, d.local_em, d.ultimo_acesso]);
      novo = r.id;
      for (const [tab, col] of [['contratos', 'cuidador_id'], ['contratos', 'cuidador2_id'], ['visitas', 'cuidador_id'], ['visitas', 'cuidador2_id'], ['escala_bloqueios', 'cuidador_id'], ['diario', 'equipe_id']])
        await t.run(`UPDATE ${tab} SET ${col}=? WHERE ${col}=?`, [novo, d.id]).catch((e) => { if (!/does not exist/.test(e.message)) throw e; });
      await t.run("UPDATE arquivos SET dono_id=? WHERE dono_tipo='equipe' AND dono_id=?", [novo, d.id]);
      await t.run("UPDATE equipe SET nome='Administrador', foto=NULL, bio=NULL, bio_caes=NULL, bio_gatos=NULL, frase=NULL, pagina='{}'::jsonb, foto_origem=NULL, cor='#FFC94A', em_servico=FALSE, lat=NULL, lng=NULL, local_em=NULL WHERE id=?", [d.id]);
      const dist = await t.get("SELECT valor FROM config WHERE chave='distribuicao'");
      if (dist && dist.valor) { const v = dist.valor; const tr = (x) => (Number(x) === d.id ? novo : x); for (const k of ['caes', 'gatos', 'misto']) if (k in v) v[k] = tr(v[k]); if (Array.isArray(v.dupla)) v.dupla = v.dupla.map(tr);
        await t.run("UPDATE config SET valor=?::jsonb WHERE chave='distribuicao'", [JSON.stringify(v)]); }
    });
  }
  if (!feitas.v55_admin_separado && d) feitas.v55_admin_separado = { em: new Date().toISOString(), tutu_id: novo };
  // (v5.5) valores novos que o TuTu passou (26/12/2026): diária cão R$ 100, gato R$ 90; hora extra cão R$ 80, gato R$ 70 (por animal). Uma vez só: depois, vale o que ele mudar no painel.
  if (!feitas.v55_precos) {
    const pl = await db.get("SELECT valor FROM config WHERE chave='planos'");
    if (pl && pl.valor && pl.valor.casa) { const K = Precos.casaNova(pl.valor.casa); const F = K.valor_dia_festivo || {};
      K.valor_dia = { cao: 100, gato: 90 }; K.valor_hora_extra = { cao: 80, gato: 70 };
      K.valor_dia_festivo = { cao: Math.max(Number(F.cao) || 0, 120), gato: Math.max(Number(F.gato) || 0, 110) }; await salvarCfg('planos', pl.valor); }
    feitas.v55_precos = new Date().toISOString();
  }
  // (v5.8.24) valores que o TuTu passou (31/12/2026): diária normal gato R$ 80, cão R$ 90; data festiva + R$ 20; horários livres (seguidos ou separados,
  // com aviso para escolher perto um do outro) e 🌙 adicional noturno de R$ 10 por dia. Uma vez só: depois, vale o que ele mudar em Preços.
  if (!feitas.v5824_precos) {
    const pl = await db.get("SELECT valor FROM config WHERE chave='planos'");
    if (pl && pl.valor && pl.valor.casa) { const K = Precos.casaNova(pl.valor.casa);
      K.valor_dia = { cao: 90, gato: 80 }; K.valor_dia_festivo = { cao: 110, gato: 100 }; K.horarios_seguidos = false;
      K.adicional_noturno = { ...Precos.PADRAO.casa.adicional_noturno, ...(K.adicional_noturno || {}) };
      if (K.visitas_dia && (!K.visitas_dia.texto || K.visitas_dia.texto === Precos.TEXTO_VISITAS_V56)) K.visitas_dia.texto = Precos.TEXTO_VISITAS;
      await salvarCfg('planos', pl.valor); }
    feitas.v5824_precos = new Date().toISOString();
  }
  // (v5.5) textos de fábrica sem tanto "a gente": troca só o que ainda está igual ao texto de fábrica antigo (o que você editou fica)
  try {
    const ANT = require('./textos-antigos-v54.json');
    const troca = (atual, velho, novo) => {
      if (typeof atual === 'string') return atual === velho && typeof novo === 'string' ? novo : atual;
      if (Array.isArray(atual) && Array.isArray(velho) && Array.isArray(novo)) {
        if (atual.some((x) => x && typeof x === 'object' && 'pergunta' in x)) return atual.map((x) => { if (!x || !x.pergunta) return x; const v = velho.find((y) => y && y.pergunta === x.pergunta), n = novo.find((y) => y && y.pergunta === x.pergunta); return v && n ? troca(x, v, n) : x; });
        return atual.length === velho.length && velho.length === novo.length ? atual.map((x, i) => troca(x, velho[i], novo[i])) : atual;
      }
      if (atual && typeof atual === 'object' && velho && typeof velho === 'object' && novo && typeof novo === 'object') { const o = { ...atual }; for (const k of Object.keys(o)) if (k in velho && k in novo) o[k] = troca(o[k], velho[k], novo[k]); return o; }
      return atual;
    };
    const A55 = require('./textos-antigos-v55.json');   // (v5.6) textos de fábrica da v5.5 → os novos (horários seguidos, hora extra colada, patinhas)
    for (const [chave, velho, novo] of [['site', ANT.site, Padrao.SITE], ['planos', ANT.planos, Precos.PADRAO], ['site', A55.site, Padrao.SITE], ['planos', A55.planos, Precos.PADRAO]]) {
      const r = await db.get('SELECT valor FROM config WHERE chave=?', [chave]); if (!r || !r.valor) continue;
      const v2 = troca(r.valor, velho, novo); if (JSON.stringify(v2) !== JSON.stringify(r.valor)) await salvarCfg(chave, v2);
    }
    // termo de uso salvo no painel: troca só as frases de fábrica com "a gente" (a versão não muda: é correção de texto)
    const TR = [["'O que a gente faz'", "'O que fazemos'"], ['O que a gente faz', 'O que fazemos'], ['quando acontecer, a gente avisa.', 'quando acontecer, avisamos.'], ['Você recebe um aviso quando a gente chega e quando sai', 'Você recebe um aviso na chegada e na saída'],
      ['conte para a gente antes.', 'conte antes para a equipe.'], ['• Mudanças no cuidado: fale com a gente pela Conversa ou pelo WhatsApp.', '• Mudanças no cuidado: chame na Conversa ou no WhatsApp.'], ['• Dúvidas? Fale com a gente pela Conversa do site ou pelo WhatsApp.', '• Dúvidas? Fale conosco pela Conversa do site ou pelo WhatsApp.']];
    const tu = await db.get("SELECT valor FROM config WHERE chave='termos_uso'");
    if (tu && tu.valor) { let j2 = JSON.stringify(tu.valor); const antes = j2; for (const [x, y] of TR) j2 = j2.split(x).join(y); if (j2 !== antes) await salvarCfg('termos_uso', JSON.parse(j2)); }
  } catch (e) { console.error('textos v5.5:', e.message); }
  await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
  TUTU_ID = novo; CACHE_CFG.clear();
  if (d) await db.run("INSERT INTO auditoria (quem, quem_id, acao, detalhe) VALUES ('Sistema', NULL, 'Separou o Administrador do perfil do TuTu', ?)", [novo ? 'perfil #' + novo : 'sem dados pessoais']).catch(() => {});
}
const tutuId = () => TUTU_ID;
// (v5.6) 🐾 patinhas viram PONTOS FIXOS (pedido do TuTu, 27/12/2026): contratou = 2 patinhas; 10 patinhas = R$ 1 na lojinha;
// nível dá patinhas (não %); sem presente de aniversário. Uma vez só: depois, vale o que ele mudar no painel.
// O saldo de quem já tinha patinhas é ajustado para valer o MESMO em reais (nada se perde, nada é dado a mais).
// (v5.6) guarda quando esta versão do painel chegou ao servidor (a folga de 20 min não recomeça quando o Render reinicia)
async function marcarVersaoPainel() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {};
  const pv = feitas.painel_versao;
  if (!pv || pv.versao !== PAINEL_VERSAO) { feitas.painel_versao = { versao: PAINEL_VERSAO, desde: new Date().toISOString() };
    await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]); }
  PAINEL_DESDE = Date.parse(feitas.painel_versao.desde) || Date.now();
}
async function atualizarV56() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {};
  if (feitas.v56_patinhas) return;
  const r = await db.get("SELECT valor FROM config WHERE chave='fidelidade'");
  if (r && r.valor) {
    const F = r.valor; const antes = Math.max(0.01, Number(F.valor_patinha) || 0.1); const P0 = Padrao.FIDELIDADE;
    const novoV = P0.valor_patinha;
    Object.assign(F, { modelo: 'pontos', por_contratacao: P0.por_contratacao, por_compra_loja: P0.por_compra_loja, patinhas_por_real: P0.patinhas_por_real, valor_patinha: novoV, cashback_planos: {}, cashback_loja: 0, bonus_aniversario: 0, por_real_loja: 0 });
    if (Number(F.bonus_indicacao) === 100) F.bonus_indicacao = P0.bonus_indicacao;
    F.resgate_valor = Math.round(Number(F.resgate_pontos || 0) * novoV * 100) / 100;
    const pad = Object.fromEntries(P0.niveis.map((x) => [x.id, x]));
    F.niveis = (Array.isArray(F.niveis) && F.niveis.length ? F.niveis : P0.niveis).map((x) => ({ ...x, bonus: 0, patinhas: x.patinhas != null ? Number(x.patinhas) || 0 : (pad[x.id] ? pad[x.id].patinhas : 0),
      beneficio: /anivers|mimo|brinde|presente/i.test(String(x.beneficio || '')) ? (pad[x.id] && !/anivers|mimo|brinde|presente/i.test(pad[x.id].beneficio) ? pad[x.id].beneficio : 'Prioridade máxima na agenda') : x.beneficio }));
    await salvarCfg('fidelidade', F);
    if (Math.abs(antes - novoV) > 1e-9) {   // saldo: mesmo valor em reais
      const sal = await db.all('SELECT cliente_id, SUM(pontos)::int AS s FROM patinhas GROUP BY cliente_id HAVING SUM(pontos) > 0');
      for (const x of sal) { const alvo = Math.floor(x.s * antes / novoV + 1e-6); const dif = alvo - x.s; if (!dif) continue;
        await db.run('INSERT INTO patinhas (cliente_id, pontos, motivo, ref) VALUES (?,?,?,?) ON CONFLICT (ref) WHERE ref IS NOT NULL DO NOTHING',
          [x.cliente_id, dif, `Ajuste: agora ${P0.patinhas_por_real} patinhas = R$ 1. Seu saldo em reais continua o mesmo.`, 'v56conv:' + x.cliente_id]); }
    }
  }
  feitas.v56_patinhas = new Date().toISOString();
  await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
  CACHE_CFG.clear();
  await db.run("INSERT INTO auditoria (quem, quem_id, acao, detalhe) VALUES ('Sistema', NULL, 'Patinhas: pontos fixos (2 por cuidado, 10 = R$ 1)', 'sem presente de aniversário')").catch(() => {});
}
// (v5.8) o nome do app e do site é "Pata & Lar" (antes: Toca / Toca Pet). Troca uma vez nos textos salvos.
// (v5.8.3) 🦮 passeio por fora de 30 min (R$ 50): coloca a opção nos planos salvos, uma vez
async function atualizarPasseio30() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {}; if (feitas.passeio_30) return;
  const P = await db.get("SELECT valor FROM config WHERE chave='planos'");
  if (P && P.valor && P.valor.passeio_hora) { const v = P.valor; const S = v.passeio_hora; S.horas = [...new Set([0.5, ...(S.horas || [1, 2]).map(Number)])].sort((a, b) => a - b); if (S.valor_meia == null) S.valor_meia = 50; if (S.valor_meia_festivo == null) S.valor_meia_festivo = S.valor_meia;
    await db.run("UPDATE config SET valor=?, atualizado_em=NOW() WHERE chave='planos'", [JSON.stringify(v)]); }
  feitas.passeio_30 = new Date().toISOString();
  await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
  CACHE_CFG.clear();
}
// (v5.8.4) ⚡ última hora: coloca a regra nos planos salvos (cão e gato R$ 100, 2 horas; à noite para hoje: 1 hora), uma vez
async function atualizarUltimaHora() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {}; if (feitas.ultima_hora) return;
  const P = await db.get("SELECT valor FROM config WHERE chave='planos'");
  if (P && P.valor && P.valor.casa && !P.valor.casa.ultima_hora) { const v = P.valor; v.casa.ultima_hora = { ...Precos.PADRAO.casa.ultima_hora }; await db.run("UPDATE config SET valor=?, atualizado_em=NOW() WHERE chave='planos'", [JSON.stringify(v)]); }
  feitas.ultima_hora = new Date().toISOString();
  await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
  CACHE_CFG.clear();
}
async function atualizarNomePataLar() {
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {}; if (feitas.nome_pata_lar) return;
  const l = await db.all("SELECT chave, valor FROM config WHERE chave <> 'migracoes' AND chave <> 'flow'");
  for (const c of l) {
    let t = JSON.stringify(c.valor); const o = t; t = t.split('Toca Pet').join('Pata & Lar');
    let v = JSON.parse(t); if (c.chave === 'site' && v && v.marca && /^\s*toca\s*$/i.test(String(v.marca.nome || ''))) v.marca.nome = 'Pata & Lar';
    if (JSON.stringify(v) !== o) await db.run('UPDATE config SET valor=?, atualizado_em=NOW() WHERE chave=?', [JSON.stringify(v), c.chave]);
  }
  feitas.nome_pata_lar = new Date().toISOString();
  await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
  CACHE_CFG.clear();
}
async function atualizarV53() {
  const r = await db.get("SELECT valor FROM config WHERE chave='planos'");
  if (r && r.valor && r.valor.casa && (r.valor.casa.valor_hora || r.valor.casa.hora_extra_visita_longa !== undefined)) { Precos.casaNova(r.valor.casa); await salvarCfg('planos', r.valor); }
  const s = await db.get("SELECT valor FROM config WHERE chave='site'");
  if (s && s.valor) { const v = s.valor; let mudou = false; const ANT = Padrao.ANTIGOS_V53 || {};
    if (v.planos_chamada && ANT.planos_chamada_texto.includes(v.planos_chamada.texto)) { v.planos_chamada.texto = Padrao.SITE.planos_chamada.texto; mudou = true; }
    for (const f of (Array.isArray(v.faq) ? v.faq : [])) { const k = ANT.faq[f.pergunta]; if (k && k.includes(f.resposta)) { f.resposta = Padrao.SITE.faq.find((x) => x.pergunta === f.pergunta).resposta; mudou = true; } }
    if (Array.isArray(v.faq)) for (const q of Padrao.SITE.faq) if (!v.faq.some((x) => x.pergunta === q.pergunta)) { v.faq.push(q); mudou = true; }
    if (mudou) await salvarCfg('site', v); }
  // uma vez só: pedido de última hora (hoje) passa a valer se a agenda tiver horário (quem estava no "1 dia" de fábrica vai para 0)
  const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const feitas = (m && m.valor) || {};
  if (!feitas.v53_ultima_hora) {
    const p2 = await db.get("SELECT valor FROM config WHERE chave='planos'"); if (p2 && p2.valor && Number(p2.valor.antecedencia_dias) === 1) { p2.valor.antecedencia_dias = 0; await salvarCfg('planos', p2.valor); }
    feitas.v53_ultima_hora = new Date().toISOString(); await db.run("INSERT INTO config (chave, valor) VALUES ('migracoes', ?) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()", [JSON.stringify(feitas)]);
  }
  CACHE_CFG.clear();
}
async function cfg(chave) {
  const c = CACHE_CFG.get(chave); if (c && Date.now() - c.em < 20000) return c.v;
  const r = await db.get('SELECT valor FROM config WHERE chave=?', [chave]);
  const PAGAMENTO_PADRAO = { texto: 'Pagamento antecipado, só por Pix ou transferência (TED).', formas: { pix: true, ted: false },
  ted: { banco: '', agencia: '', conta: '', tipo: 'Conta corrente', titular: '', documento: '' },
  sinal: { ativo: true, a_partir_dias: 1, pct: 75, restante: 'fim' },   // (v5.8.22) 75% de entrada no pedido e o restante até o fim do último horário
  recibo: { emissor: '', documento: '', endereco: '', cidade: 'São Paulo', assinatura: '', mensagem: 'Obrigado pela confiança no cuidado do seu pet!' } };
const padrao = { pagamento: PAGAMENTO_PADRAO, escala: require('./escala').PADRAO, site: Padrao.SITE, geral: Padrao.GERAL, pix: Padrao.PIX, planos: Precos.PADRAO, loja: Padrao.LOJA, fidelidade: Padrao.FIDELIDADE, tarefas: Padrao.TAREFAS, distribuicao: { caes: null, gatos: null, misto: null, dupla: [] } }[chave] || {};
  if (chave === 'planos' && r && r.valor && r.valor.casa) Precos.casaNova(r.valor.casa);   // (v5.3) preço por hora salvo → diária
  const v = mesclar(padrao, r ? r.valor : {});
  CACHE_CFG.set(chave, { v, em: Date.now() }); return v;
}
function mesclar(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) return b !== undefined && b !== null ? b : a;
  if (a && typeof a === 'object' && b && typeof b === 'object') { const o = { ...a }; for (const k of Object.keys(b)) o[k] = mesclar(a[k], b[k]); return o; }
  return b === undefined ? a : b;
}
async function salvarCfg(chave, valor) {
  await db.run('INSERT INTO config (chave, valor, atualizado_em) VALUES (?,?,NOW()) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor, atualizado_em=NOW()', [chave, JSON.stringify(valor)]);
  CACHE_CFG.delete(chave);
}

// ---------------------------------------------------------------- acesso (login)
const assinar = (u) => jwt.sign(Object.assign({ t: u.t, id: u.id, s: u.s || 0, nome: u.nome }, u.pf ? { pf: u.pf } : {}), JWT_SECRET, { expiresIn: u.t === 'equipe' ? '60d' : '90d' });
const CACHE_SESSAO = new Map();
async function contaAtiva(t, id) {
  const k = t + ':' + id; const c = CACHE_SESSAO.get(k); if (c && Date.now() - c.em < 15000) return c.v;
  const r = t === 'equipe' ? await db.get('SELECT id, nome, papel, ativo, sessao FROM equipe WHERE id=?', [id]) : await db.get("SELECT id, nome, status, sessao FROM clientes WHERE id=?", [id]);
  const v = r && (t === 'equipe' ? r.ativo : r.status !== 'bloqueado') ? r : null;
  CACHE_SESSAO.set(k, { v, em: Date.now() }); return v;
}
const esquecerSessao = (t, id) => CACHE_SESSAO.delete(t + ':' + id);
function lerToken(req) {
  const a = String(req.get('authorization') || ''); const t = a.startsWith('Bearer ') ? a.slice(7) : (req.query.t || '');
  if (!t) return null; try { return jwt.verify(t, JWT_SECRET); } catch (e) { return null; }
}
const autenticar = (tipo) => h(async (req, res, next) => {
  const p = lerToken(req);
  if (!p || (tipo && p.t !== tipo)) return res.status(401).json({ erro: 'Entre na sua conta de novo.' });
  const c = await contaAtiva(p.t, p.id);
  if (!c || Number(c.sessao || 0) !== Number(p.s || 0)) return res.status(401).json({ erro: c ? 'Sua senha foi trocada. Entre de novo.' : 'Conta bloqueada ou removida.' });
  req.usuario = { t: p.t, id: p.id, nome: c.nome, papel: c.papel };
  // (v4.6) perfil da Carina no login do TuTu: age como ela (ponto, rotina e localização vão para ela) e só vê o trabalho dela
  if (p.t === 'equipe' && p.pf) {
    const k = Number(p.pf) === Number(p.id) ? (TUTU_ID ? await perfilAtivo(TUTU_ID) : { id: Number(p.id), nome: c.nome }) : await perfilAtivo(p.pf);   // (v5.0) pf = o próprio dono: o trabalho do TuTu (v5.5: o perfil próprio dele)
    if (!k || c.papel === 'freelancer') return res.status(401).json({ erro: 'Entre na sua conta de novo.' });
    req.usuario = { t: p.t, id: k.id, nome: k.nome, papel: 'perfil', dono_id: p.id, s: p.s || 0 };
    const r = await limiteFreela(req); if (r) return res.json(r);
    return next();
  }
  if (p.t === 'equipe' && c.papel === 'freelancer') { const r = await limiteFreela(req); if (r) return res.json(r); }
  next();
});
const CACHE_PERFIL = new Map();
async function perfilAtivo(id) {
  const c = CACHE_PERFIL.get(id); if (c && Date.now() - c.em < 15000) return c.v;
  const v = (await db.get('SELECT id, nome FROM equipe WHERE id=? AND ativo AND so_perfil', [Number(id) || 0])) || null;
  CACHE_PERFIL.set(id, { v, em: Date.now() }); return v;
}
// (v4.3) freelancer: mesmo app, login próprio, só vê o que é dele (ponto, agenda, diário e o próprio perfil)
// (v4.6) o perfil da Carina (papel 'perfil') usa as mesmas regras + os pedidos que o TuTu passou para ela
async function limiteFreela(req) {
  const m = req.method, u = req.originalUrl.split('?')[0], id = Number(req.usuario.id); let x;
  const minha = async (vid) => { const v = await db.get('SELECT cuidador_id, cuidador2_id FROM visitas WHERE id=?', [Number(vid)]); return !!v && (v.cuidador_id === id || v.cuidador2_id === id); };
  const meuCliente = async (cid) => !!(await db.get('SELECT 1 AS ok FROM visitas WHERE cliente_id=? AND (cuidador_id=? OR cuidador2_id=?) AND data > CURRENT_DATE - 30 LIMIT 1', [Number(cid) || 0, id, id]));
  const ePerfil = req.usuario.papel === 'perfil';
  const nao = () => { throw erro(403, ePerfil ? 'No seu perfil aparecem o seu trabalho e o que o Administrador passar para você. O resto fica no perfil Administrador.' : 'Seu acesso é de freelancer: ponto, agenda e diário das suas visitas.'); };
  if (ePerfil) {
    if (u === '/api/admin/senha') return nao();
    if (u === '/api/admin/perfil/entrar' && m === 'POST') return null;
    if (u === '/api/admin/perfis' && m === 'GET') return null;
    if (u === '/api/admin/pedidos' && m === 'GET') { req.query.perfil = String(id); return null; }
    if ((x = /^\/api\/admin\/clientes\/(\d+)$/.exec(u)) && m === 'GET') return (await meuCliente(x[1])) ? null : nao();
    if (u === '/api/admin/contadores') return { freelancer: true, perfil: true };
    // (v5.8.29) 💬 TuTu e CARINA conversam com o cliente só na hora do trabalho (a rota confere a janela)
    if (u === '/api/admin/conversa/trabalho' && m === 'GET') return null;
    if ((x = /^\/api\/admin\/conversas\/(\d+)$/.exec(u)) && ['GET', 'POST'].includes(m)) return (ctx.janelaConversa && await ctx.janelaConversa(id, Number(x[1]))) ? null : nao();
  }
  // (v4.9) o próprio perfil (foto, frase, biografia e a página no site): cada um mexe no seu
  if ((x = /^\/api\/admin\/equipe\/(\d+)(\/pagina)?$/.exec(u)) && (m === 'PUT' || (m === 'GET' && x[2])) && Number(x[1]) === id) return null;
  if (/^\/api\/admin\/(eu|senha)$/.test(u) || (u === '/api/admin/localizacao' && m === 'POST') || (u === '/api/admin/arquivos' && m === 'POST') || u === '/api/admin/push') return null;
  if (u === '/api/admin/contadores') return { freelancer: true };
  if (u === '/api/admin/equipe' && m === 'GET') return [await db.get('SELECT id, nome, papel, especialidade, foto, cor, ativo FROM equipe WHERE id=?', [id])];
  if (/^\/api\/admin\/ponto\/(hoje|folha)$/.test(u)) { req.query.perfil = String(id); return null; }
  if ((x = /^\/api\/admin\/ponto\/(\d+)\/(entrada|saida)$/.exec(u))) return (await minha(x[1])) ? null : nao();
  if (u === '/api/admin/visitas' && m === 'GET') { req.query.cuidador = String(id); return null; }
  if (/^\/api\/admin\/contratos\/\d+\/agenda$/.test(u) && m === 'GET') return null;
  if (u === '/api/admin/equipe/mes' && m === 'GET') return null;   // (v5.8.22) TuTu, CARINA e freelancer: só o próprio mês
  // (v5.8.21) 🗓️ minha disponibilidade: TuTu e CARINA fecham e abrem os PRÓPRIOS dias e horários (folga, compromisso)
  if (ePerfil && /^\/api\/admin\/escala\/(dia|mes)$/.test(u) && m === 'GET') { req.query.perfil = String(id); return null; }
  if (ePerfil && /^\/api\/admin\/escala\/(fechar|abrir)$/.test(u) && m === 'POST') { req.body = req.body || {}; req.body.perfil = String(id);
    if (req.body.bloqueio_id) { const bl = await db.get('SELECT cuidador_id FROM escala_bloqueios WHERE id=?', [Number(req.body.bloqueio_id)]); if (!bl || Number(bl.cuidador_id) !== id) return nao(); }
    return null; }   // (v5.8.21) 👥 o meu mês (só as minhas escalas)   // (v5.8.20) 📅 agenda completa (a rota mostra só os horários dele)
  if (u === '/api/admin/escala/feitas' && m === 'GET') { req.query.quem = String(id); return null; }
  if ((x = /^\/api\/admin\/visitas\/(\d+)\/cobranca$/.exec(u)) && m === 'GET') return (await minha(x[1])) ? null : nao();
  if (u === '/api/admin/roteiro' && m === 'GET') return null;   // (v5.8.22) 🗺️ o roteiro mostra só os horários dele
  if ((x = /^\/api\/admin\/visitas\/(\d+)\/(a-caminho|lembrar-pagamento)$/.exec(u)) && m === 'POST') return (await minha(x[1])) ? null : nao();   // (v5.8.22) 🚗 💳
  if (ePerfil && (x = /^\/api\/admin\/equipe\/(\d+)\/semana$/.exec(u)) && Number(x[1]) === id && (m === 'GET' || m === 'PUT')) return null;   // (v5.8.22) 🗓️ a minha semana fixa   // (v5.8.22) 💳 o cliente ainda deve o restante?   // (v5.8.18) 📚 Escalas feitas: só as dele
  if ((x = /^\/api\/admin\/escala\/visitas\/(\d+)\/ponto$/.exec(u)) && m === 'PUT' && ePerfil) return (await minha(x[1])) ? null : nao();   // (v5.8.20) ⏱️ TuTu e CARINA corrigem o próprio ponto
  if (u === '/api/admin/minha-agenda/link' && m === 'GET') return null;   // (v5.8.30) 📅 o link da PRÓPRIA agenda
  if (u === '/api/admin/minha-agenda/trocar' && m === 'POST') return null;
  if (u === '/api/admin/minha-agenda/acoes' && ['GET', 'POST'].includes(m)) return null;   // (v5.8.31) 🎙️ código de ações do Central TuTu
  if ((x = /^\/api\/admin\/pets\/(\d+)\/cores$/.exec(u)) && m === 'POST') { const pt = await db.get('SELECT cliente_id FROM pets WHERE id=?', [Number(x[1])]); return pt && (await meuCliente(pt.cliente_id)) ? null : nao(); }   // (v5.8.30) 🐱 cores do personagem do pet que a pessoa atende
  if ((x = /^\/api\/admin\/escala\/visitas\/(\d+)\/dispensar$/.exec(u)) && m === 'POST') return (await minha(x[1])) ? null : nao();   // (v5.8.18) 🙅 cliente dispensou
  if ((x = /^\/api\/admin\/visitas\/(\d+)(\/checkin|\/checkout|\/rotina|\/rotina\/item|\/rotina\/[0-9a-f]{8})?$/.exec(u)) && ['GET', 'POST', 'DELETE'].includes(m)) return (await minha(x[1])) ? null : nao();
  if ((x = /^\/api\/admin\/visita\/(\d+)(\/diario)?$/.exec(u)) && ['GET', 'POST'].includes(m)) return (await minha(x[1])) ? null : nao();   // (v5.1) a visita numa tela só (Cheguei → o que fazer → fotos → salvar)
  if (u === '/api/admin/rotinas' && m === 'GET') return null;
  if (u === '/api/admin/diario/clientes' && m === 'GET') return null;
  if ((x = /^\/api\/admin\/diario\/cliente\/(\d+)$/.exec(u))) return (await db.get("SELECT 1 AS ok FROM visitas WHERE cliente_id=? AND (cuidador_id=? OR cuidador2_id=?) AND status<>'cancelada' LIMIT 1", [Number(x[1]) || 0, id, id])) ? null : nao();   // (v5.8.30) o caderno de quem a pessoa já atendeu (qualquer data)
  if (u === '/api/admin/diario' && m === 'POST') return (await meuCliente((req.body || {}).cliente_id)) ? null : nao();
  if ((x = /^\/api\/admin\/diario\/(\d+)(\/foto|\/video|\/arquivo|\/publicar|\/status)?$/.exec(u))) { const r = await db.get('SELECT equipe_id FROM diario WHERE id=?', [Number(x[1])]); return r && r.equipe_id === id ? null : nao(); }
  if ((x = /^\/api\/admin\/diario\/midia\/(\d+)$/.exec(u))) { const r = await db.get('SELECT d.equipe_id FROM diario_midias m JOIN diario d ON d.id=m.diario_id WHERE m.id=?', [Number(x[1])]); return r && r.equipe_id === id ? null : nao(); }
  return nao();
}
const somenteDono = (req, res, next) => (req.usuario && req.usuario.papel === 'dono' ? next() : res.status(403).json({ erro: 'Só o administrador principal pode fazer isso.' }));
// (v4.5) mapa ao vivo e localização da equipe: só o administrador vê (freelancer e equipe não veem a de ninguém)
const somenteAdminMapa = (req, res, next) => (req.usuario && req.usuario.papel === 'dono' ? next() : res.status(403).json({ erro: 'Só o administrador vê o mapa e a localização da equipe.' }));
const semLocalEquipe = (req, x) => { if (req.usuario && req.usuario.papel === 'dono') return x; const tira = (o) => { if (o && typeof o === 'object') { for (const k of ['lat', 'lng', 'local_em']) if ('papel' in o) delete o[k]; for (const k of ['checkin_lat', 'checkin_lng', 'checkout_lat', 'checkout_lng']) delete o[k]; } return o; }; return Array.isArray(x) ? x.map(tira) : tira(x); };
// trava simples contra quem tenta adivinhar senha
const TENTATIVAS = new Map();
function travaLogin(chave) {
  const t = TENTATIVAS.get(chave) || { n: 0, ate: 0 };
  if (t.ate > Date.now()) throw erro(429, 'Muitas tentativas. Espere alguns minutos e tente de novo.');
  // (v5.8.32) 5 erros em 30 min → trava 30 min; na 3ª e na 5ª avisa o Administrador (seguranca-pet.js)
  return { falhou() { const agora = Date.now(); if (!t.ini || agora - t.ini > 30 * 60000) { t.ini = agora; t.n = 0; } t.n++; const n = t.n;
      if (t.n >= 5) { t.ate = agora + 30 * 60000; t.n = 0; t.ini = 0; } TENTATIVAS.set(chave, t); if (TENTATIVAS.size > 50000) TENTATIVAS.clear();
      try { if (typeof ctx !== 'undefined' && ctx.aoErrarSenha) ctx.aoErrarSenha(chave, n); } catch (e) { /* segue */ } }, ok() { TENTATIVAS.delete(chave); } };
}

// ---------------------------------------------------------------- arquivos (fotos, documentos, comprovantes)
const MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
async function guardarArquivo({ dataUrl, tipo, dono_tipo, dono_id, publico }) {
  const m = /^data:([a-z/+.-]+);base64,(.+)$/i.exec(String(dataUrl || ''));
  if (!m) throw erro(400, 'Arquivo inválido. Escolha a foto de novo.');
  const mime = m[1].toLowerCase(); if (!MIMES.includes(mime)) throw erro(400, 'Envie uma foto (JPG, PNG ou WEBP) ou um PDF.');
  const buf = Buffer.from(m[2], 'base64'); if (buf.length > 6 * 1024 * 1024) throw erro(400, 'Arquivo grande demais (máximo 6 MB).');
  if (buf.length < 50) throw erro(400, 'Arquivo vazio.');
  // (v5.8.19) confere se o arquivo é mesmo o que diz ser (foto com defeito não entra)
  const ASS = { 'image/jpeg': (b) => b[0] === 0xFF && b[1] === 0xD8, 'image/jpg': (b) => b[0] === 0xFF && b[1] === 0xD8, 'image/png': (b) => b.slice(0, 4).toString('hex') === '89504e47',
    'image/webp': (b) => b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP', 'application/pdf': (b) => b.slice(0, 4).toString() === '%PDF' };
  if (ASS[mime] && !ASS[mime](buf)) throw erro(400, mime === 'application/pdf' ? 'Esse PDF está com defeito. Tente outro.' : 'Essa foto está com defeito (não abre). Tente outra ou tire pelo botão 📷 Tirar foto.');
  const r = await db.get('INSERT INTO arquivos (dono_tipo, dono_id, tipo, publico, mime, dados, tamanho) VALUES (?,?,?,?,?,?,?) RETURNING id', [dono_tipo, dono_id || null, tipo || 'foto', !!publico, mime, buf, buf.length]);
  return r.id;
}
// (v5.8.27) ☁️ fotos e vídeos do diário no Cloudflare R2 (se as chaves R2_* estiverem no Render). O banco fica só com o endereço.
const R2 = require('./r2');
async function moverParaR2(ids) {
  if (!R2.ligado()) return 0; let n = 0;
  for (const id of (Array.isArray(ids) ? ids : [ids]).map(Number).filter(Boolean)) {
    try { const a = await db.get('SELECT id, mime, dados, r2_chave FROM arquivos WHERE id=?', [id]); if (!a || a.r2_chave || !a.dados) continue;
      const chave = `pet/diario/${a.id}-${crypto.randomBytes(6).toString('hex')}`; await R2.guardar(chave, a.dados, a.mime);
      await db.run('UPDATE arquivos SET r2_chave=?, dados=NULL WHERE id=?', [chave, a.id]); n++; } catch (e) { console.warn('[r2] não moveu', id, e.message); }
  }
  return n;
}
async function apagarDoR2(ids) { if (!R2.ligado()) return; const l = await db.all('SELECT r2_chave FROM arquivos WHERE id = ANY(?::int[]) AND r2_chave IS NOT NULL', [(ids || []).map(Number)]).catch(() => []); for (const x of l) await R2.apagar(x.r2_chave).catch(() => {}); }
app.get('/api/arquivos/:id', h(async (req, res) => {
  const a = await db.get('SELECT id, dono_tipo, dono_id, publico, mime, tamanho, r2_chave FROM arquivos WHERE id=?', [Number(req.params.id) || 0]);
  if (!a) return res.status(404).json({ erro: 'Arquivo não encontrado.' });
  if (!a.publico) {
    const p = lerToken(req); const c = p && await contaAtiva(p.t, p.id);
    const pode = c && Number(c.sessao || 0) === Number(p.s || 0) && (p.t === 'equipe' || (a.dono_tipo === 'cliente' && Number(a.dono_id) === Number(p.id)));
    if (!pode) return res.status(403).json({ erro: 'Sem permissão.' });
    res.setHeader('Cache-Control', 'private, max-age=86400');
  } else res.setHeader('Cache-Control', 'public, max-age=604800');
  if (a.r2_chave) { if (!R2.ligado()) return res.status(503).json({ erro: 'Arquivo guardado no R2, mas as chaves R2 não estão no servidor.' }); return res.redirect(302, R2.urlAssinada(a.r2_chave, { segundos: 6 * 3600 })); }   // (v5.8.27)
  // (v5.8.36) só foto, vídeo, áudio e PDF abrem na tela; qualquer outro tipo vai para baixar (não roda como página)
  const abre = /^(image\/(jpeg|png|webp|gif|heic|heif|avif)|video\/[a-z0-9.+-]+|audio\/[a-z0-9.+-]+|application\/pdf)$/.test(String(a.mime || ''));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', abre ? a.mime : 'application/octet-stream');
  if (!abre && !req.query.baixar) res.setHeader('Content-Disposition', 'attachment; filename="arquivo-' + a.id + '"');
  if (req.query.baixar) res.setHeader('Content-Disposition', `attachment; filename="${String(req.query.baixar).replace(/[^\w.-]/g, '').slice(0, 60) || 'arquivo'}"`);
  // (v4.2) vídeo toca no iPhone e no Android: entrega em pedaços (Range), lendo só o pedaço do banco
  const total = Number(a.tamanho) || 0; const rg = /^bytes=(\d*)-(\d*)$/.exec(String(req.get('range') || ''));
  res.setHeader('Accept-Ranges', 'bytes');
  if (rg && total) {
    let ini = rg[1] === '' ? Math.max(0, total - Number(rg[2])) : Number(rg[1]); let fim = rg[1] !== '' && rg[2] !== '' ? Number(rg[2]) : total - 1;
    fim = Math.min(fim, total - 1, ini + 4 * 1024 * 1024 - 1);
    if (ini >= total || ini > fim) { res.setHeader('Content-Range', `bytes */${total}`); return res.status(416).end(); }
    const p = await db.get('SELECT substring(dados from ? for ?) AS parte FROM arquivos WHERE id=?', [ini + 1, fim - ini + 1, a.id]);
    res.status(206); res.setHeader('Content-Range', `bytes ${ini}-${fim}/${total}`); res.setHeader('Content-Length', String(p.parte.length)); return res.end(p.parte);
  }
  const d = await db.get('SELECT dados FROM arquivos WHERE id=?', [a.id]); res.send(d.dados);
}));

// ---------------------------------------------------------------- endereço (CEP e mapa)
async function buscarCep(cep) {
  const d = so(cep); if (d.length !== 8) throw erro(400, 'CEP precisa ter 8 números.');
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch('https://viacep.com.br/ws/' + d + '/json/', { signal: ctl.signal }); const j = await r.json();
    if (!r.ok || j.erro) throw erro(404, 'CEP não encontrado. Confira os números ou preencha à mão.');
    return { cep: d, rua: j.logradouro || '', bairro: j.bairro || '', cidade: j.localidade || '', uf: j.uf || '' };
  } catch (e) { if (e.status) throw e; throw erro(503, 'Não deu para consultar o CEP agora. Preencha o endereço à mão.'); } finally { clearTimeout(tm); }
}
async function geocodificar(endereco) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=' + encodeURIComponent(endereco), { signal: ctl.signal, headers: { 'User-Agent': 'pet-sitter-painel/1.0 (agenda de visitas)' } });
    const j = await r.json(); if (Array.isArray(j) && j[0]) return { lat: Number(j[0].lat), lng: Number(j[0].lon) };
  } catch (e) { /* sem internet ou limite: fica sem ponto no mapa até a próxima tentativa */ } finally { clearTimeout(tm); }
  return null;
}
async function localizarCliente(id) {
  const c = await db.get('SELECT rua, numero, bairro, cidade, uf, cep FROM clientes WHERE id=?', [id]); if (!c || !c.rua) return;
  const p = await geocodificar([c.rua + (c.numero ? ', ' + c.numero : ''), c.bairro, c.cidade || 'São Paulo', c.uf || 'SP', 'Brasil'].filter(Boolean).join(', '))
    || await geocodificar([c.rua, c.cidade || 'São Paulo', 'Brasil'].join(', '));
  if (p) await db.run('UPDATE clientes SET lat=?, lng=? WHERE id=?', [p.lat, p.lng, id]);
}
async function recarregarBairros() { try { Bairros.atualizar(await db.all('SELECT nome, zona, lat, lng, raio_m, apelidos, proprio FROM bairros')); } catch (e) { console.error('bairros:', e.message); } }
async function bairroAtendido(bairro, lat, lng) {
  const dist = Bairros.distritoDe(bairro) || Bairros.porPonto(lat, lng);
  if (!dist) return { distrito: null, atendido: null };
  const b = await db.get('SELECT ativo FROM bairros WHERE nome=?', [dist]);
  return { distrito: dist, atendido: !!(b && b.ativo) };
}

// ---------------------------------------------------------------- pix
async function cobrancaPix(pag) {
  const conf = await cfg('pix');
  const copia = Pix.gerar(pag.valor, pag.txid || ('PET' + pag.id), conf);
  const qr = copia ? await QRCode.toDataURL(copia, { margin: 1, width: 360 }) : null;
  return { copia_cola: copia, qr, favorecido: conf.nome || null, banco: conf.banco || null, instrucoes: conf.instrucoes || '', configurado: !!copia };
}

// ---------------------------------------------------------------- ciclos (mensal / semestral): gera o próximo mês sozinho
async function criarCiclo(t, contrato, inicio) {
  const det0 = contrato.detalhe || {};
  if (contrato.plano === 'casa' || (contrato.plano === 'passeio' && det0.passeio && det0.passeio.agenda)) {
    const ag = (det0.casa || det0.passeio || {}).agenda || [];
    for (const a of ag) await t.run('INSERT INTO visitas (contrato_id, cliente_id, data, horario, cuidador_id, cuidador2_id, tipo, duracao_min) VALUES (?,?,?,?,?,?,?,?)',
      [contrato.id, contrato.cliente_id, a.data, a.hora, contrato.cuidador_id || null, contrato.cuidador2_id || null, contrato.plano === 'casa' ? 'visita' : 'passeio', a.minutos || null]);
    const horas = (det0.casa || det0.passeio || {}).horas;
    const desc = contrato.plano === 'casa' ? `${(det0.plano || {}).nome || 'Cuidado em casa'} · ${(det0.recorrencia || {}).nome || ''} · ${((det0.casa || {}).visitas_dia || 1) > 1 ? det0.casa.visitas_dia + ' visitas' : '1 visita'} de ${horas}h por dia a partir de ${String(contrato.inicio).slice(0, 10).split('-').reverse().join('/')}`
      : `${(det0.plano || {}).nome || 'Só passeio'} · ${ag.length} saídas de ${horas}h a partir de ${String(contrato.inicio).slice(0, 10).split('-').reverse().join('/')}`;
    // (v4.2) pagamento antecipado; com muitos dias: entrada (%) agora e o restante depois
    const PG = (await cfg('pagamento')) || {}; const SN = PG.sinal || {}; const total = Number(contrato.valor_total);
    const ds = [...new Set(ag.map((a) => a.data))].sort(); const hojeSP = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const pct = Math.round(Number(SN.pct) || 0);
    if (SN.ativo && ds.length >= Math.max(1, Number(SN.a_partir_dias) || 1) && pct >= 10 && pct <= 90 && total > 0) {   // (v5.8.22) vale até para 1 dia
      const ent = Math.round(total * pct) / 100; const resto = Math.round((total - ent) * 100) / 100;
      const vRest = SN.restante === 'inicio' ? ds[0] : SN.restante === 'fim' ? ds[ds.length - 1] : ds[Math.floor((ds.length - 1) / 2)];
      // (v5.8.23) a entrada vence no prazo de 12h antes do 1º horário (não no dia do pedido)
      const a0 = ag.slice().sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora))[0] || {}; const h0 = Number(String(a0.hora || '12:00').slice(0, 2));
      let vEnt = a0.data ? (h0 >= 12 ? a0.data : new Date(new Date(a0.data + 'T12:00:00Z').getTime() - 864e5).toISOString().slice(0, 10)) : hojeSP; if (vEnt < hojeSP) vEnt = hojeSP;
      const p1 = await t.get("INSERT INTO pagamentos (cliente_id, contrato_id, descricao, valor, vencimento, parcela) VALUES (?,?,?,?,?,'entrada') RETURNING id", [contrato.cliente_id, contrato.id, `Entrada ${pct}% · ${desc}`, ent, vEnt]);
      const p2 = await t.get("INSERT INTO pagamentos (cliente_id, contrato_id, descricao, valor, vencimento, parcela) VALUES (?,?,?,?,?,'restante') RETURNING id", [contrato.cliente_id, contrato.id, `Restante ${100 - pct}% · ${desc}`, resto, vRest < hojeSP ? hojeSP : vRest]);
      await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + p1.id, p1.id]); await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + p2.id, p2.id]);
      return { calc: det0, pagamento_id: p1.id, restante_id: p2.id, entrada: ent, restante: resto, restante_vence: vRest < hojeSP ? hojeSP : vRest };
    }
    const pg = await t.get('INSERT INTO pagamentos (cliente_id, contrato_id, descricao, valor, vencimento) VALUES (?,?,?,?,?) RETURNING id', [contrato.cliente_id, contrato.id, desc, total, ds[0] && ds[0] > hojeSP ? hojeSP : String(contrato.inicio).slice(0, 10)]);
    await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + pg.id, pg.id]);
    return { calc: det0, pagamento_id: pg.id };
  }
  const planos = await cfg('planos');
  const plano = contrato.plano === 'passeio' ? { id: 'passeio' } : (planos.planos || []).find((p) => p.id === contrato.plano);
  if (!plano) return null;
  const pets = await t.all('SELECT especie FROM pets WHERE id = ANY(?::int[]) AND cliente_id=?', [contrato.pets.map(Number), contrato.cliente_id]);
  const det = contrato.detalhe || {};
  const calc = Precos.calcular(planos, { plano: contrato.plano, recorrencia: contrato.recorrencia, horario: contrato.horario, inicio, dias_semana: contrato.dias_semana, pets: pets.length ? pets : [{ especie: 'cao' }], segunda_visita: contrato.segunda_visita,
    duracao: det.passeio && det.passeio.duracao, pacote: det.passeio && det.passeio.pacote });
  const segundoHorario = { manha: 'tarde', tarde: 'noite', noite: 'noite' }[contrato.horario] || 'tarde';
  for (const d of calc.datas) {
    await t.run('INSERT INTO visitas (contrato_id, cliente_id, data, horario, cuidador_id, tipo) VALUES (?,?,?,?,?,?)', [contrato.id, contrato.cliente_id, d, contrato.horario, contrato.cuidador_id || null, contrato.plano === 'passeio' ? 'passeio' : 'visita']);
    if (contrato.segunda_visita) await t.run("INSERT INTO visitas (contrato_id, cliente_id, data, horario, tipo, cuidador_id) VALUES (?,?,?,?,'segunda',?)", [contrato.id, contrato.cliente_id, d, segundoHorario, contrato.cuidador_id || null]);
  }
  const pg = await t.get("INSERT INTO pagamentos (cliente_id, contrato_id, descricao, valor, vencimento) VALUES (?,?,?,?,?) RETURNING id",
    [contrato.cliente_id, contrato.id, `${calc.plano.nome} · ${calc.recorrencia.nome} · ${calc.visitas} visitas a partir de ${inicio.split('-').reverse().join('/')}`, calc.total, inicio]);
  await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + pg.id, pg.id]);
  return { calc, pagamento_id: pg.id };
}
async function renovarCiclos() {
  const lista = await db.all("SELECT * FROM contratos WHERE status='ativo' AND recorrencia <> 'avulso'");
  for (const c of lista) {
    const ult = await db.get('SELECT MAX(data)::text AS fim FROM visitas WHERE contrato_id=?', [c.id]);
    if (!ult || !ult.fim) continue;
    // (v4) cuidado em casa e passeio por hora não renovam sozinhos: acabou o período, o cuidado é concluído
    if (c.plano === 'casa' || (c.detalhe && c.detalhe.passeio && c.detalhe.passeio.agenda)) { if (ult.fim < Precos.iso(new Date())) await db.run("UPDATE contratos SET status='concluido', atualizado_em=NOW() WHERE id=?", [c.id]); continue; }
    const ciclos = Number((await db.get('SELECT COUNT(*) AS n FROM pagamentos WHERE contrato_id=?', [c.id])).n);
    const rec = ((await cfg('planos')).recorrencias || []).find((r) => r.id === c.recorrencia);
    if (rec && Number(rec.ciclos) > 0 && ciclos >= Number(rec.ciclos)) { if (ult.fim < Precos.iso(new Date())) await db.run("UPDATE contratos SET status='concluido', atualizado_em=NOW() WHERE id=?", [c.id]); continue; }
    const faltam = (new Date(ult.fim + 'T12:00:00Z') - Date.now()) / 86400000;
    if (faltam > 4) continue;
    const inicio = Precos.somaDias(ult.fim, 1);
    await db.tx(async (t) => {
      const r = await criarCiclo(t, { ...c, pets: c.pets || [] }, inicio);
      if (r) await t.run('INSERT INTO notificacoes (cliente_id, titulo, texto, link) VALUES (?,?,?,?)', [c.cliente_id, 'Próximo mês do cuidado', `As visitas a partir de ${inicio.split('-').reverse().join('/')} já estão na agenda. O pagamento está em Minha área › Pagamentos.`, '#/area/pagamentos']);
    }).catch((e) => console.error('renovar ciclo', c.id, e.message));
  }
}

// ---------------------------------------------------------------- rotas
const Distribuicao = require('./distribuicao')({ db, cfg, tutuId });
const Escala = require('./escala')({ db, cfg });
const Ponto = require('./ponto')({ app, db, cfg, salvarCfg, h, erro, txt, auth: autenticar('equipe'), authCli: autenticar('cliente'), cifrar, decifrar, auditar });
const avisar = Ponto.avisar; const janelasHoje = Ponto.janelasHoje;
const ctx = { tutuId, avisar, janelasHoje, app, db, h, erro, so, txt, ipDe, cifrar, decifrar, senhaProvisoria, validarCPF, telefoneBR, emailOk, auditar, cfg, salvarCfg,
  assinar, autenticar, somenteDono, somenteAdminMapa, semLocalEquipe, travaLogin, esquecerSessao, guardarArquivo, buscarCep, localizarCliente, bairroAtendido, recarregarBairros, geocodificar, cobrancaPix,
  criarCiclo, Precos, Pix, Bairros, bcrypt, VERSAO, Distribuicao, Escala };
app.get('/api/health', (req, res) => res.json({ ok: true, servico: 'Pet sitter API', versao: VERSAO }));
ctx.Seg = require('./seguranca-pet')(ctx);   // (v5.8.32) 🛡️ cadastro falso, senha forte, trava de senha errada, aparelho novo
require('./rotas-v2')(ctx);   // primeiro: os ganchos (patinhas, lojinha) ficam disponíveis para as outras rotas
require('./rotas-publico')(ctx);
require('./rotas-cliente')(ctx);
require('./rotas-admin')(ctx);
// (v4.2) recibo em PDF e lembrete do restante
require('./recibo')({ app, db, cfg, h, erro, auth: autenticar('equipe'), authCli: autenticar('cliente'), auditar,
  segredo: require('crypto').createHash('sha256').update(JWT_SECRET + ':recibo').digest('hex'),
  urlSite: async () => { const G = await cfg('geral'); const u = String((G || {}).site_url || '').trim(); return /^https:\/\/[^\s<>"']+$/i.test(u) ? u : 'https://toca-pet.pages.dev'; } });
const Ponte = require('./ponte-rodrigues')({ app, db, h, erro, txt, auth: autenticar('equipe'), somenteDono, auditar, avisar, assinar, Bairros, guardarArquivo });   // (v4.7) ponte com o Grupo Rodrigues Freelancers
ctx.Ponte = Ponte;
const Rotina = require('./rotina')({ tutuId, app, db, cfg, salvarCfg, h, erro, txt, somenteAdminMapa, janelasHoje, auth: autenticar('equipe'), authCli: autenticar('cliente'), avisar, auditar });
require('./diario')({ avisar, app, db, cfg, salvarCfg, h, erro, txt, auth: autenticar('equipe'), authCli: autenticar('cliente'), guardarArquivo, auditar, moverParaR2, apagarDoR2 });
// (v4.8) termo de uso com aceite + fluxo simples (ajustar pedido, visita numa tela só, galeria do site)
ctx.Termos = require('./termos')({ app, db, cfg, salvarCfg, h, erro, txt, auth: autenticar('equipe'), authCli: autenticar('cliente'), auditar });
require('./v48')(ctx, { rotinaDe: Rotina.rotinaDe, Diario: require('./diario') });
require('./v49')(ctx);   // (v4.9) perfis estilo Netflix e a página de cada pessoa no site
require('./v51')(ctx);   // (v5.1) 💬 conversas reais com tutores no site
require('./v52')(ctx);   // (v5.2) 📣 captação: busca de parceiros no mapa aberto e QR por local
require('./vitrine')(ctx);   // (v5.7) 🏆 pet shops parceiros no site (páginas estilo capa de revista)
{ const ctxFlow = { ...ctx, enviarPush: Ponto.enviarPush }; require('./flow')(ctxFlow); require('./flow-extra')(ctxFlow); }   // (v5.8) 📺 Flow Connection + (v5.8.22) 🛠️ manutenção, 📲 guias, 🔄 troca de app, 📊 saúde, 💬 recuperar   // (v5.8) 📺 Flow Connection: clientes do IPTV (separado da pet)
ctx.avisarAdmin = require('./avisos-admin')({ ...ctx, AvisosFim, enviarPush: Ponto.enviarPush }).avisarAdmin;
require('./financeiro-clientes')(ctx);
{ const Cob = require('./cobranca-auto')({ ...ctx, Ponto }); ctx.situacaoEntrada = Cob.situacaoEntrada; ctx.prazoEntrada = Cob.prazoEntrada; }
{ const I = require('./inteligencia')({ ...ctx, avisar: Ponto.avisar, enviarPush: Ponto.enviarPush, Ponto, Escala, raiz: ctx }); ctx.janelaConversa = I.janelaConversa; }   // (v5.8.27) ☀️ roteiro 7h, 🌙 véspera 20h, 📄 relatório final
{ const Op = require('./operacao')({ ...ctx, Escala }); ctx.aCaminhoH = Op && Op.aCaminhoH; }   // (v5.8.22) 🗺️ roteiro, 🚗 a caminho, 🗓️ semana fixa, 🔁 renovação, 📊 fechamento e 💾 cópia   // (v5.8.22) 💳 75% + restante até o fim do último horário, lembretes automáticos   // (v5.8.21) 💰 financeiro por cliente, painel geral e equipe no mês
{ const CM = require('./cuidado-manual')({ ...ctx, enviarPush: Ponto.enviarPush }); ctx.pushEquipe = CM.pushEquipe; }   // (v5.8.16) 🗓️ montar o cuidado pelo perfil do cliente   // (v5.8.2) 🔔 avisos no celular do administrador (ntfy)
ctx.muralTutores = require('./depoimentos')({ ...ctx, avisarAdmin: (...a) => ctx.avisarAdmin && ctx.avisarAdmin(...a), auth: autenticar('equipe'), authCli: autenticar('cliente') }).mural;   // (v5.8.43) 💛 reações e comentários no diário, ⭐ avaliação final, 📰 Mural dos Tutores
async function lembrarRestantes() {
  return;   // (v5.8.22) substituído pela cobrança no automático (cobranca-auto.js), que avisa na hora certa e não repete
  const hojeSP = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const l = await db.all("SELECT id, cliente_id, valor, vencimento::text AS venc FROM pagamentos WHERE parcela='restante' AND status='pendente' AND lembrado_em IS NULL AND vencimento <= (?::date + 1)", [hojeSP]);
  for (const p of l) { await avisar(...[p.cliente_id, 'Restante do pagamento 💳', `O restante de R$ ${Number(p.valor).toFixed(2).replace('.', ',')} vence em ${p.venc.split('-').reverse().join('/')}. Pague pelo Pix ou TED.`, '#/area/pagar/' + p.id]);
    await db.run('UPDATE pagamentos SET lembrado_em=NOW() WHERE id=?', [p.id]); }
}

// o próprio servidor também mostra o site (útil enquanto o Cloudflare não estiver pronto)
const SITE_DIR = path.join(__dirname, '..', 'site');
app.use(express.static(SITE_DIR, { extensions: ['html'], maxAge: '10m' }));
app.use('/api', (req, res) => res.status(404).json({ erro: 'Endereço não encontrado.' }));
app.use((err, req, res, next) => {
  if (err.code === '22P02' || err.code === '22007' || err.code === '22008') { err.status = 400; err.message = 'Dado inválido no pedido.'; }   // número ou data inválida vinda de fora
  const st = err.status || (err.type === 'entity.too.large' ? 413 : 500);
  if (st >= 500) console.error('ERRO', req.method, req.path, err.message);
  res.status(st).json({ erro: st === 413 ? 'Arquivo grande demais.' : (st >= 500 ? 'Algo deu errado aqui. Tente de novo em instantes.' : err.message) });
});

async function iniciar() {
  await preparar();
  // distritos de São Paulo (só na primeira vez)
  const n = Number((await db.get('SELECT COUNT(*) AS n FROM bairros')).n);
  if (!n) for (const b of Bairros.TODOS) await db.run('INSERT INTO bairros (nome, zona, ativo) VALUES (?,?,?) ON CONFLICT DO NOTHING', [b.nome, b.zona, Bairros.LIGADOS_NO_COMECO.includes(b.nome)]);
  await recarregarBairros();
  // primeiro administrador
  const dono = await db.get("SELECT id FROM equipe WHERE papel='dono' LIMIT 1");
  if (!dono) {
    const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase(), senha = String(process.env.ADMIN_SENHA || '');
    if (emailOk(email) && senha.length >= 6) {
      await db.run("INSERT INTO equipe (nome, email, senha_hash, papel, especialidade) VALUES (?,?,?,'dono','caes') ON CONFLICT (email) DO NOTHING", ['Administrador', email, await bcrypt.hash(senha, 10)]);
      console.log('✅ Administrador criado:', email);
    } else console.warn('⚠ Nenhum administrador ainda: coloque ADMIN_EMAIL e ADMIN_SENHA (6+ letras) no Render e reinicie.');
  }
  const porta = Number(process.env.PORT) || 4800;
  await atualizarConteudoV2().catch((e) => console.error('conteúdo v2:', e.message));
  await atualizarPrecosV3().catch((e) => console.error('preços v3:', e.message));
  await atualizarLogoV33().catch((e) => console.error('logo v3.3:', e.message));
  await atualizarV4().catch((e) => console.error('v4:', e.message));
  await atualizarV41().catch((e) => console.error('v4.1:', e.message));
  await atualizarV43().catch((e) => console.error('v4.3:', e.message));
  await atualizarV53().catch((e) => console.error('v5.3:', e.message));
  await atualizarV55().catch((e) => console.error('v5.5:', e.message));
  await atualizarV56().catch((e) => console.error('v5.6:', e.message));
  await atualizarNomePataLar().catch((e) => console.error('nome Pata & Lar:', e.message));
  await atualizarPasseio30().catch((e) => console.error('passeio 30 min:', e.message));
  await atualizarUltimaHora().catch((e) => console.error('última hora:', e.message));
  await marcarVersaoPainel().catch((e) => console.error('painel:', e.message));
  app.listen(porta, () => console.log(`🐾 Pet sitter API ${VERSAO} na porta ${porta}`));
  setTimeout(() => { renovarCiclos().catch(() => {}); ctx.rotinaDiaria().catch(() => {}); lembrarRestantes().catch(() => {}); }, 20000);
  setInterval(() => { renovarCiclos().catch(() => {}); ctx.rotinaDiaria().catch(() => {}); lembrarRestantes().catch(() => {}); }, 6 * 3600000);
}
if (require.main === module) iniciar().catch((e) => { console.error('❌ Não ligou:', e.message); process.exit(1); });
module.exports = { app, iniciar, renovarCiclos };
