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

const VERSAO = '3.3.0';
const JWT_SECRET = process.env.JWT_SECRET || '';
if (JWT_SECRET.length < 16) { console.error('❌ Falta a variável JWT_SECRET (texto longo e secreto, 16+ letras).'); process.exit(1); }
const CHAVE_CRIPTO = crypto.createHash('sha256').update(String(process.env.CRIPTO_CHAVE || ('pet:' + JWT_SECRET))).digest();

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: true, allowedHeaders: ['Content-Type', 'Authorization'], maxAge: 86400 }));
app.use(express.json({ limit: '14mb' }));
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });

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
async function cfg(chave) {
  const c = CACHE_CFG.get(chave); if (c && Date.now() - c.em < 20000) return c.v;
  const r = await db.get('SELECT valor FROM config WHERE chave=?', [chave]);
  const padrao = { site: Padrao.SITE, geral: Padrao.GERAL, pix: Padrao.PIX, planos: Precos.PADRAO, loja: Padrao.LOJA, fidelidade: Padrao.FIDELIDADE, tarefas: Padrao.TAREFAS }[chave] || {};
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
const assinar = (u) => jwt.sign({ t: u.t, id: u.id, s: u.s || 0, nome: u.nome }, JWT_SECRET, { expiresIn: u.t === 'equipe' ? '60d' : '90d' });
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
  next();
});
const somenteDono = (req, res, next) => (req.usuario && req.usuario.papel === 'dono' ? next() : res.status(403).json({ erro: 'Só o administrador principal pode fazer isso.' }));
// trava simples contra quem tenta adivinhar senha
const TENTATIVAS = new Map();
function travaLogin(chave) {
  const t = TENTATIVAS.get(chave) || { n: 0, ate: 0 };
  if (t.ate > Date.now()) throw erro(429, 'Muitas tentativas. Espere alguns minutos e tente de novo.');
  return { falhou() { t.n++; if (t.n >= 6) { t.ate = Date.now() + 10 * 60000; t.n = 0; } TENTATIVAS.set(chave, t); }, ok() { TENTATIVAS.delete(chave); } };
}

// ---------------------------------------------------------------- arquivos (fotos, documentos, comprovantes)
const MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
async function guardarArquivo({ dataUrl, tipo, dono_tipo, dono_id, publico }) {
  const m = /^data:([a-z/+.-]+);base64,(.+)$/i.exec(String(dataUrl || ''));
  if (!m) throw erro(400, 'Arquivo inválido. Escolha a foto de novo.');
  const mime = m[1].toLowerCase(); if (!MIMES.includes(mime)) throw erro(400, 'Envie uma foto (JPG, PNG ou WEBP) ou um PDF.');
  const buf = Buffer.from(m[2], 'base64'); if (buf.length > 6 * 1024 * 1024) throw erro(400, 'Arquivo grande demais (máximo 6 MB).');
  if (buf.length < 50) throw erro(400, 'Arquivo vazio.');
  const r = await db.get('INSERT INTO arquivos (dono_tipo, dono_id, tipo, publico, mime, dados, tamanho) VALUES (?,?,?,?,?,?,?) RETURNING id', [dono_tipo, dono_id || null, tipo || 'foto', !!publico, mime, buf, buf.length]);
  return r.id;
}
app.get('/api/arquivos/:id', h(async (req, res) => {
  const a = await db.get('SELECT id, dono_tipo, dono_id, publico, mime, dados FROM arquivos WHERE id=?', [Number(req.params.id) || 0]);
  if (!a) return res.status(404).json({ erro: 'Arquivo não encontrado.' });
  if (!a.publico) {
    const p = lerToken(req); const c = p && await contaAtiva(p.t, p.id);
    const pode = c && Number(c.sessao || 0) === Number(p.s || 0) && (p.t === 'equipe' || (a.dono_tipo === 'cliente' && Number(a.dono_id) === Number(p.id)));
    if (!pode) return res.status(403).json({ erro: 'Sem permissão.' });
    res.setHeader('Cache-Control', 'private, max-age=86400');
  } else res.setHeader('Cache-Control', 'public, max-age=604800');
  res.setHeader('Content-Type', a.mime); res.send(a.dados);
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
async function bairroAtendido(bairro) {
  const dist = Bairros.distritoDe(bairro);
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
const ctx = { app, db, h, erro, so, txt, ipDe, cifrar, decifrar, senhaProvisoria, validarCPF, telefoneBR, emailOk, auditar, cfg, salvarCfg,
  assinar, autenticar, somenteDono, travaLogin, esquecerSessao, guardarArquivo, buscarCep, localizarCliente, bairroAtendido, cobrancaPix,
  criarCiclo, Precos, Pix, Bairros, bcrypt, VERSAO };
app.get('/api/health', (req, res) => res.json({ ok: true, servico: 'Pet sitter API', versao: VERSAO }));
require('./rotas-v2')(ctx);   // primeiro: os ganchos (patinhas, lojinha) ficam disponíveis para as outras rotas
require('./rotas-publico')(ctx);
require('./rotas-cliente')(ctx);
require('./rotas-admin')(ctx);

// o próprio servidor também mostra o site (útil enquanto o Cloudflare não estiver pronto)
const SITE_DIR = path.join(__dirname, '..', 'site');
app.use(express.static(SITE_DIR, { extensions: ['html'], maxAge: '10m' }));
app.use('/api', (req, res) => res.status(404).json({ erro: 'Endereço não encontrado.' }));
app.use((err, req, res, next) => {
  const st = err.status || (err.type === 'entity.too.large' ? 413 : 500);
  if (st >= 500) console.error('ERRO', req.method, req.path, err.message);
  res.status(st).json({ erro: st === 413 ? 'Arquivo grande demais.' : (st >= 500 ? 'Algo deu errado aqui. Tente de novo em instantes.' : err.message) });
});

async function iniciar() {
  await preparar();
  // distritos de São Paulo (só na primeira vez)
  const n = Number((await db.get('SELECT COUNT(*) AS n FROM bairros')).n);
  if (!n) for (const b of Bairros.TODOS) await db.run('INSERT INTO bairros (nome, zona, ativo) VALUES (?,?,?) ON CONFLICT DO NOTHING', [b.nome, b.zona, Bairros.LIGADOS_NO_COMECO.includes(b.nome)]);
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
  app.listen(porta, () => console.log(`🐾 Pet sitter API ${VERSAO} na porta ${porta}`));
  setTimeout(() => { renovarCiclos().catch(() => {}); ctx.rotinaDiaria().catch(() => {}); }, 20000);
  setInterval(() => { renovarCiclos().catch(() => {}); ctx.rotinaDiaria().catch(() => {}); }, 6 * 3600000);
}
if (require.main === module) iniciar().catch((e) => { console.error('❌ Não ligou:', e.message); process.exit(1); });
module.exports = { app, iniciar, renovarCiclos };
