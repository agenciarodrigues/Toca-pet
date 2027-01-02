// ======================================================================
// (v5.8) 📺 FLOW CONNECTION — clientes do IPTV (separado da pet: tabelas, login e site próprios).
//  Cliente (APK + site, mesma conta): cria conta simples → liga o usuário/senha do IPTV (reconhecido pela base) →
//  vê o vencimento → pede renovação (1 a 60 meses) → paga no Pix → manda comprovante → recebe recibo e mensagem.
//  Administrador (aba "Flow IPTV" no painel da pet): pedidos com todos os detalhes e OK (dá para mudar os meses),
//  clientes (vê e troca a senha do IPTV), histórico para bater com o banco, base de pré-cadastro, configurações.
// ======================================================================
'use strict';
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const Pix = require('./pix');

const PADRAO = {
  marca: 'Flow Connection', preco_mes: 30, precos_ano: {}, contato_whatsapp: '', pix: { chave: '', tipo: '', nome: 'FLOW CONNECTION', cidade: 'SAO PAULO' },
  apps: ['Flow Player', 'IPTV Smarters', 'XCIPTV (TV Box)', 'Smart TV Samsung', 'Smart TV LG', 'Roku', 'Android TV', 'Fire Stick', 'Celular Android', 'iPhone'],
  descontos: [], logo: null, personagem: null, indicacao_meses: 1, mostrar_adulto: true,
  painel_iptv_url: 'https://flow.painelr.top/lines/manage',
  teste_horas: 4,   // (v5.8.3) teste grátis: 4 horas
  lembrete: 'Oi, {nome}! 👽📺 Sua assinatura {marca} {quando}. Renove pelo app em 1 minuto: {link}\nQualquer dúvida, é só chamar.',
  parceiros: [], parc: { cor: 'colorido', forma: 'quadrado', tamanho: 64, velocidade: 'devagar', entrada: true, fundo: true, conta: true, nomes: true },
  vitrine: ['🎬 Filmes lançamento', '📺 Séries completas', '⚽ Futebol ao vivo', '🏆 Todos os campeonatos', '🥊 Lutas e esportes', '📡 Canais abertos e fechados', '🧸 Desenhos e infantil', '🎵 Shows e música', '🌍 Documentários', '✨ 4K e Full HD', '🔞 +18 Adulto'],
  // (v5.8.39) 📥 Como instalar: Android (TV Box, Android TV, Fire Stick, celular) = Downloader com o código; Smart TV comum (Samsung, LG…) = Lótus com o código de parceria
  logos_app: {},   // (v5.8.45) 🏷️ logo de cada app do catálogo (troca a que já vem)
  logos_tipo: {},   // (v5.8.44) 🏷️ logo do app de cada tipo (ao lado do nome)
  fotos_tipo: {},   // (v5.8.42) 📷 foto do app de cada tipo (aparece no passo a passo do cliente)
  instalar: { downloader_iptv: '5674782', app_iptv: 'FLOW User', downloader: '5164777', app: 'Uni Flow', lotus: '654', ibo: '5045726', dns: 'http://floww.dcpro.top', ativacao: 'https://ativaflow.devpluss.top', bolt_provedor: 'conexao', bolt_link: 'https://boltplayapp.com.br/p/sjRMYFNnBgZU.d168f0fbd578352a' },   // (v5.8.45) + ativação pela Central (HD/Flex/Brasil/Lumia), Bolt e apps Xtream (XCIPTV, Smarters)
  // (v5.8.35) 📋 "Dados da lista" igual ao painel IPTV: um modelo por tipo de app (IPTV, Uni-Flow, Lótus…). Edite em ⚙️ Configurações.
  tipos: ['IPTV', 'P2P AMERICANO', 'BRASIL IPTV', 'HD PLAYER tvs', 'UNI - FLOW', 'FLEX PLAYER', 'BOLT', 'LÓTUS', 'ZUXO'],
  modelos: {
    'IPTV': '✅ DADOS DO USUÁRIO\n\n👤 Usuário: {usuario}\n🔐 Senha: {senha}\n📅 Validade: {validade}\n🗓️ Criado em: {criado}\n🔢 Máximo de conexões: {conexoes}\n\n\n━━━━━━━━━━━━━━━\n🌐 ACESSOS E LINKS\n\n🔗 DNS XC / SMARTS:\nhttp://floww.dcpro.top\n\n📥 Link M3U:\nhttp://floww.dcpro.top/get.php?username={usuario}&password={senha}&type=m3u_plus&output=ts\n\n🔗 M3U Encurtado:\nhttps://flow.appm.live/e/{usuario}/{senha}/m3u\n🔗 HLS Encurtado:\nhttps://flow.appm.live/e/{usuario}/{senha}/hls\n\n💻 WebPlayer:\nhttps://web.pkdigital.xyz/flow/\n\n━━━━━━━━━━━━━━━\n📲✨ LISTA ATUALIZADA DE APLICATIVOS ✨📲\nApps oficiais FLOW: TV Android, TV Box, Fire Stick e celular Android\n\n📲 FLOW User\n🔗 Link direto: aftv.news/5674782\n⬇️ Downloader: 5674782\n\n⚡ FLOW IBO PRO\n🔗 Link direto: aftv.news/5045726\n⬇️ Downloader: 5045726\n━━━━━━━━━━━━━━━\n🎁 Indique e ganhe 1 mês\n🔗 Seu código de indicação: {codigo}\n\n—\n\n❓ Em caso de dúvidas, estamos à disposição!\n\nAtt: 💻 Equipe FLOW Connection',
    'UNI - FLOW': '*APLICATIVO: Uni-Flow*\n\nUsuário: {usuario}\nSenha: {senha}\nMáximo de conexões: {conexoes}\nData de validade: {validade}\nData de criação: {criado}\n\nLink direto:\naftv.news/5164777\n\nDownloader: 5164777\n\nATT: FLOW connection',
    'LÓTUS': '📲 LÓTUS PLAYER – CONFIGURAÇÃO DO APLICATIVO\n\nAbra o aplicativo Lótus e utilize os seguintes dados de acesso:\n\n🔢 Código de parceria: 654\n👤 Usuário: {usuario}\n🔐 Senha: {senha}\n\n___________________\n\n📋 INFORMAÇÕES DA ASSINATURA\n\n🔢 Máx. conexões: {conexoes}\n📅 Validade: {validade}\n🗓️ Criado em: {criado}\n\n___________________\n\n📞 Em caso de dúvidas, estamos à disposição!\n\nAtt: 💻 Equipe FLOW Connection',
    // (v5.8.44) Zuxo Player usa o mesmo código de parceria do Lótus (654)
    'ZUXO': '📲 ZUXO PLAYER – CONFIGURAÇÃO DO APLICATIVO\n\nAbra o aplicativo Zuxo e utilize os seguintes dados de acesso:\n\n🔢 Código de parceria: 654\n👤 Usuário: {usuario}\n🔐 Senha: {senha}\n\n___________________\n\n📋 INFORMAÇÕES DA ASSINATURA\n\n🔢 Máx. conexões: {conexoes}\n📅 Validade: {validade}\n🗓️ Criado em: {criado}\n\n___________________\n\n📞 Em caso de dúvidas, estamos à disposição!\n\nAtt: 💻 Equipe FLOW Connection',
    'P2P AMERICANO': '📲 *APLICATIVO: {app}*\n\n👤 Usuário: {usuario}\n🔐 Senha: {senha}\n🔢 Máx. conexões: {conexoes}\n📅 Validade: {validade}\n🗓️ Criado em: {criado}\n\n📞 Em caso de dúvidas, estamos à disposição!\n\nAtt: 💻 Equipe FLOW Connection', 'BRASIL IPTV': '📲 *APLICATIVO: {app}*\n\n👤 Usuário: {usuario}\n🔐 Senha: {senha}\n🔢 Máx. conexões: {conexoes}\n📅 Validade: {validade}\n🗓️ Criado em: {criado}\n\n📞 Em caso de dúvidas, estamos à disposição!\n\nAtt: 💻 Equipe FLOW Connection', 'HD PLAYER tvs': '📲 *APLICATIVO: {app}*\n\n👤 Usuário: {usuario}\n🔐 Senha: {senha}\n🔢 Máx. conexões: {conexoes}\n📅 Validade: {validade}\n🗓️ Criado em: {criado}\n\n📞 Em caso de dúvidas, estamos à disposição!\n\nAtt: 💻 Equipe FLOW Connection', 'FLEX PLAYER': '📲 *APLICATIVO: {app}*\n\n👤 Usuário: {usuario}\n🔐 Senha: {senha}\n🔢 Máx. conexões: {conexoes}\n📅 Validade: {validade}\n🗓️ Criado em: {criado}\n\n📞 Em caso de dúvidas, estamos à disposição!\n\nAtt: 💻 Equipe FLOW Connection', 'BOLT': '📲 *APLICATIVO: {app}*\n\n👤 Usuário: {usuario}\n🔐 Senha: {senha}\n🔢 Máx. conexões: {conexoes}\n📅 Validade: {validade}\n🗓️ Criado em: {criado}\n\n📞 Em caso de dúvidas, estamos à disposição!\n\nAtt: 💻 Equipe FLOW Connection',
  },
  mensagem: '✅ *Renovação confirmada!*\n\nOlá, {nome}! Sua assinatura *{marca}* foi renovada.\n\n📅 Renovado: *{meses_txt}*\n💰 Valor: *{valor}*\n🗓️ Novo vencimento: *{vencimento}*\n\n🔐 *Seus dados de acesso*\nUsuário: {usuario}\nSenha: {senha}\n\n{obs}Obrigado por continuar com a gente! 💜',
};
const so = (t) => String(t || '').replace(/\D/g, '');
const brl = (n) => 'R$ ' + Number(n || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const hojeSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const somaMeses = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); const ult = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(d, ult)); return t.toISOString().slice(0, 10); };
const mesesTxt = (n) => { n = Number(n); const a = Math.floor(n / 12), m = n % 12; return [a ? `${a} ${a > 1 ? 'anos' : 'ano'}` : '', m ? `${m} ${m > 1 ? 'meses' : 'mês'}` : ''].filter(Boolean).join(' e ') || '0 mês'; };
const diasAte = (iso) => (iso ? Math.round((Date.parse(String(iso).slice(0, 10) + 'T12:00:00Z') - Date.parse(hojeSP() + 'T12:00:00Z')) / 864e5) : null);

module.exports = function (c) {
  const { app, db, h, erro, txt, auditar, autenticar, cfg, salvarCfg, cifrar, decifrar, guardarArquivo, assinar, enviarPush } = c;
  const auth = autenticar('equipe');
  const adm = (req) => { if (!(req.usuario && req.usuario.papel === 'dono')) throw erro(403, 'O Flow IPTV fica só no perfil Administrador.'); };
  const conf = async () => { const v = (await cfg('flow')) || {}; return { ...PADRAO, ...v, pix: { ...PADRAO.pix, ...(v.pix || {}) }, modelos: (() => { const m = { ...PADRAO.modelos, ...(v.modelos || {}) }; if (/HYPERSONIC/.test(m.IPTV || '') && /output=mpegts/.test(m.IPTV || '')) m.IPTV = PADRAO.modelos.IPTV; if (/dl\.ntdev\.in\/64115/.test(m['UNI - FLOW'] || '')) m['UNI - FLOW'] = PADRAO.modelos['UNI - FLOW'];
      for (const t of PADRAO.tipos) { if (t !== 'IPTV' && /LISTA ATUALIZADA DE APLICATIVOS/.test(m[t] || '')) delete m[t]; }   // (v5.8.44) app parceiro nunca com a lista do IPTV Flow (sobra de modelo salvo antes)
      if (m.ZUXO && !/654/.test(m.ZUXO) && /\{app\}/.test(m.ZUXO)) m.ZUXO = PADRAO.modelos.ZUXO;   // Zuxo usa o código 654
      for (const t of Object.keys(m)) if (!m[t]) delete m[t]; return m; })(), instalar: { ...PADRAO.instalar, ...(v.instalar || {}) }, tipos: PADRAO.tipos }; };
  const precoMes = (F) => { const a = new Date().getUTCFullYear(); return Number((F.precos_ano || {})[a]) || Number(F.preco_mes) || 0; };
  const valorDe = (F, meses) => { const pm = precoMes(F); let v = pm * meses; const d = (F.descontos || []).filter((x) => meses >= Number(x.meses)).sort((a, b) => b.meses - a.meses)[0]; if (d) v = Math.max(0, v - Number(d.desconto || 0)); return Math.round(v * 100) / 100; };

  (async () => {
    await db.run(`CREATE TABLE IF NOT EXISTS flow_clientes (id SERIAL PRIMARY KEY, nome TEXT NOT NULL, whatsapp TEXT NOT NULL, senha_hash TEXT NOT NULL, sessao INTEGER NOT NULL DEFAULT 0,
      usuario TEXT, senha_iptv TEXT, vencimento DATE, apps JSONB NOT NULL DEFAULT '[]'::jsonb, reconhecido BOOLEAN NOT NULL DEFAULT FALSE, sem_conta BOOLEAN NOT NULL DEFAULT FALSE,
      codigo TEXT UNIQUE, indicado_por TEXT, obs TEXT, ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), visto_em TIMESTAMPTZ)`);
    await db.run('CREATE UNIQUE INDEX IF NOT EXISTS flow_cli_usuario ON flow_clientes (lower(usuario)) WHERE usuario IS NOT NULL');
    await db.run('CREATE UNIQUE INDEX IF NOT EXISTS flow_cli_whats ON flow_clientes (whatsapp)');
    await db.run(`CREATE TABLE IF NOT EXISTS flow_base (id SERIAL PRIMARY KEY, usuario TEXT NOT NULL, senha TEXT, nome TEXT, vencimento DATE, whatsapp TEXT, obs TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await db.run('CREATE UNIQUE INDEX IF NOT EXISTS flow_base_usuario ON flow_base (lower(usuario))');
    await db.run(`CREATE TABLE IF NOT EXISTS flow_pedidos (id SERIAL PRIMARY KEY, cliente_id INTEGER, tipo TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pendente',
      meses_pedidos INTEGER, valor_pedido NUMERIC(10,2), preco_mes NUMERIC(10,2), meses INTEGER, valor NUMERIC(10,2), venc_antes DATE, venc_depois DATE,
      comprovante INTEGER, recibo INTEGER, dados JSONB NOT NULL DEFAULT '{}'::jsonb, obs_admin TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), resolvido_em TIMESTAMPTZ, resolvido_por TEXT)`);
    await db.run(`CREATE TABLE IF NOT EXISTS flow_mensagens (id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL, titulo TEXT NOT NULL, texto TEXT NOT NULL, pedido_id INTEGER, lida BOOLEAN NOT NULL DEFAULT FALSE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await db.run('CREATE SEQUENCE IF NOT EXISTS flow_recibo_seq START 1');
    await db.run('ALTER TABLE push_inscricoes ADD COLUMN IF NOT EXISTS flow_cliente_id INTEGER');
    // (v5.8.35) 📋 dados para a mensagem "Dados da lista" (tipo no painel IPTV, conexões, data de criação no painel)
    await db.run('ALTER TABLE flow_clientes ADD COLUMN IF NOT EXISTS tipo_painel TEXT');
    await db.run('ALTER TABLE flow_clientes ADD COLUMN IF NOT EXISTS app_escolhido TEXT');   // (v5.8.44) o app que o cliente disse que usa
    await db.run('ALTER TABLE flow_clientes ADD COLUMN IF NOT EXISTS conexoes INTEGER NOT NULL DEFAULT 1');
    await db.run('ALTER TABLE flow_clientes ADD COLUMN IF NOT EXISTS criado_painel DATE');   // (v5.8.12) 🔔 avisos no celular do cliente Flow (sem APK)
  })().catch((e) => console.error('flow:', e.message));

  // ---------------- login do cliente Flow (token próprio: não entra em nada da pet)
  const lerTok = (req) => { const a = String(req.get('authorization') || ''); if (!a.startsWith('Bearer ')) return null; try { return jwt.verify(a.slice(7), process.env.JWT_SECRET); } catch (e) { return null; } };
  const authFlow = h(async (req, res, next) => {
    const p = lerTok(req); if (!p || p.t !== 'flow') return res.status(401).json({ erro: 'Entre na sua conta de novo.' });
    const k = await db.get('SELECT * FROM flow_clientes WHERE id=? AND ativo', [p.id]); if (!k || Number(k.sessao) !== Number(p.s || 0)) return res.status(401).json({ erro: 'Entre na sua conta de novo.' });
    req.flow = k; next();
  });
  const fone = (t) => { let d = so(t); if (d.startsWith('55') && d.length >= 12) d = d.slice(2); return /^[1-9]{2}9\d{8}$/.test(d) ? d : null; };
  // (v5.8.37) 📋 monta o "Dados da lista" do cliente (o mesmo modelo do painel), para o cliente ver na Central
  const dataBRc = (d) => (d ? String(d instanceof Date ? d.toISOString() : d).slice(0, 10).split('-').reverse().join('/') : '—');
  const TIPO_DE_APP = [[/l[oó]tus/i, 'LÓTUS'], [/bolt/i, 'BOLT'], [/hd ?player/i, 'HD PLAYER tvs'], [/zuxo/i, 'ZUXO'], [/flex/i, 'FLEX PLAYER'], [/brasil/i, 'BRASIL IPTV'], [/uni/i, 'UNI - FLOW'], [/p2p/i, 'P2P AMERICANO']];
  // (v5.8.40) nome que aparece para o cliente: IPTV = "IPTV Flow" (apps FLOW), UNI - FLOW = "Uni-Flow" (o app Uni Flow só funciona com acesso Uni-Flow)
  const NOME_TIPO = { 'IPTV': 'IPTV Flow', 'UNI - FLOW': 'Uni Flow', 'LÓTUS': 'Lótus Player', 'ZUXO': 'Zuxo Player', 'HD PLAYER tvs': 'HD Player', 'FLEX PLAYER': 'Flex Player', 'BOLT': 'Bolt Player', 'BRASIL IPTV': 'Brasil IPTV', 'P2P AMERICANO': 'P2P Americano' };   // (v5.8.44) nomes organizados = nome do app que o cliente instala
  const nomeTipo = (t) => NOME_TIPO[t] || t;
  // (v5.8.40) só Downloader: tira ntDown / links do ntdev (vale também para modelos que você já salvou)
  const soDownloader = (t) => { const l = String(t).split('\n').filter((x) => !/ntdown|ntdev\.in/i.test(x)); return l.filter((x, i) => !(/^\W*\s*Link direto:\s*$/i.test(x.trim()) && !String(l[i + 1] || '').trim())).join('\n').replace(/\n{3,}/g, '\n\n'); };
  const tipoDe = (k) => k.tipo_painel || (PADRAO.tipos.includes(k.app_escolhido) ? k.app_escolhido : null) || (TIPO_DE_APP.find(([re]) => (k.apps || []).some((a) => re.test(a))) || [0, 'IPTV'])[1];
  function textoLista(k, F, senha) {
    const tipo = tipoDe(k); const t = (F.modelos || {})[tipo] || PADRAO.modelos[tipo] || (tipo === 'IPTV' ? PADRAO.modelos.IPTV : PADRAO.modelos['P2P AMERICANO']);   // (v5.8.44) app parceiro sem modelo: usa o genérico (nunca a lista do IPTV Flow)
    const v = { usuario: k.usuario || '', senha: senha || '', validade: dataBRc(k.vencimento), criado: dataBRc(k.criado_painel || k.criado_em), conexoes: String(k.conexoes || 1), codigo: k.codigo || '', nome: String(k.nome || '').split(' ')[0], app: nomeTipo(tipo), whatsapp: k.whatsapp || '', marca: F.marca || 'Flow Connection' };
    return { tipo, nome: nomeTipo(tipo), texto: soDownloader(t).replace(/\{(usuario|senha|validade|criado|conexoes|codigo|nome|app|whatsapp|marca)\}/g, (m, x) => v[x]) };
  }
  // (v5.8.39) 📥 passo a passo de instalação (vai junto com os dados da conta na renovação e aparece na Central do cliente)
  function comoInstalar(F, tipo) { const i = { ...PADRAO.instalar, ...(F.instalar || {}) }; tipo = tipo || 'IPTV';
    const tv = '📺 Smart TV (Samsung, LG e outras)? Fale com a Flow: a gente libera o seu acesso pelo Lótus Player ou Zuxo Player.';
    const fim = '\n\n❓ Travou em algum passo? É só chamar a Flow no WhatsApp.';
    if (tipo === 'LÓTUS' || tipo === 'ZUXO') { const n = nomeTipo(tipo); return `📥 COMO INSTALAR (${n})\n\n📺 Smart TV (Samsung, LG e outras), não precisa ser Android:\n1️⃣ Na loja de apps da TV, procure "${n}" e instale.\n2️⃣ Abra e digite o código de parceria: ${i.lotus}\n3️⃣ Entre com o seu usuário e senha.` + fim; }   // (v5.8.44) só Lótus e Zuxo usam o código 654
    if (tipo === 'UNI - FLOW') return `📥 COMO INSTALAR (Uni Flow)\n\n📱 Android (TV Box, Android TV, Fire Stick ou celular):\n1️⃣ Na loja de apps (Play Store), baixe o app "Downloader".\n2️⃣ Abra o Downloader e digite o código: ${i.downloader}\n3️⃣ Instale o ${i.app}, abra e entre com o seu usuário e senha.\n⚠️ O ${i.app} funciona só com acesso Uni Flow (o seu é Uni Flow).\n\n${tv}` + fim;
    if (tipo === 'IPTV') return `📥 COMO INSTALAR (IPTV Flow)\n\n📱 Android (TV Box, Android TV, Fire Stick ou celular):\n1️⃣ Na loja de apps (Play Store), baixe o app "Downloader".\n2️⃣ Abra o Downloader e digite o código: ${i.downloader_iptv} (${i.app_iptv})\n3️⃣ Instale, abra e entre com o seu usuário e senha.\n💡 Também pode usar o FLOW IBO PRO (Downloader 5045726). O Uni Flow NÃO serve para o seu acesso (ele é só para Uni-Flow).\n\n${tv}` + fim;
    if (['HD PLAYER tvs', 'FLEX PLAYER', 'BRASIL IPTV'].includes(tipo)) return `📥 COMO ATIVAR (${nomeTipo(tipo)})\n\n📺 Smart TV Samsung, LG ou Roku:\n1️⃣ Instale o ${nomeTipo(tipo)} pela loja de apps da TV.\n2️⃣ Abra o app e entre na área "Listas". Deixe essa tela aberta: a lista é enviada sozinha.\n3️⃣ Anote o MAC e a Device Key que aparecem na tela.\n4️⃣ Entre em ${i.ativacao}, escolha o ${nomeTipo(tipo)}, digite o MAC e a Device Key e confirme.\n5️⃣ Pronto: a lista aparece no app.` + fim;   // (v5.8.45)
    if (tipo === 'BOLT') return `📥 COMO ATIVAR (Bolt Play)\n\n1️⃣ Instale o Bolt Play.\n2️⃣ Em Provedor, escolha: ${i.bolt_provedor}\n3️⃣ Entre com o seu usuário e senha.\nOu adicione a sua lista por este link: ${i.bolt_link}` + fim;
    return `📥 COMO INSTALAR (${nomeTipo(tipo)})\n\nInstale o app ${nomeTipo(tipo)} no seu aparelho e entre com o seu usuário e senha.` + fim; }
  const novoCodigo = (nome) => { const b = String(nome || 'FLOW').normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 5) || 'FLOW'; return b + '-' + Math.random().toString(36).slice(2, 4).toUpperCase(); };
  const tentativas = new Map(); const limite = (req, n, q) => { const ip = (q || '') + ':' + String(req.ip || ''); const t = Date.now(); const l = (tentativas.get(ip) || []).filter((x) => t - x < 3600e3); if (l.length >= n) throw erro(429, 'Muitas tentativas. Espere um pouco ou fale com a Flow no WhatsApp.'); l.push(t); tentativas.set(ip, l); if (tentativas.size > 5000) tentativas.clear(); };

  app.get('/api/flow/config', h(async (req, res) => { const F = await conf(); res.setHeader('Cache-Control', 'no-store');
    res.json({ marca: F.marca, instalar: { ...PADRAO.instalar, ...(F.instalar || {}) }, fotos_tipo: F.fotos_tipo || {}, logos_tipo: F.logos_tipo || {}, logos_app: F.logos_app || {}, preco_mes: precoMes(F), apps: F.apps, contato: F.contato_whatsapp ? 'https://wa.me/55' + so(F.contato_whatsapp) : null, logo: F.logo, personagem: F.personagem, descontos: F.descontos || [], indicacao_meses: Number(F.indicacao_meses) || 1, teste_horas: Number(F.teste_horas) || 4, parceiros: (F.parceiros || []).filter((x) => x && x.img), parc: { ...PADRAO.parc, ...(F.parc || {}) }, vitrine: (F.vitrine || PADRAO.vitrine).filter((x) => F.mostrar_adulto !== false || !/\+18|adult/i.test(x)) }); }));
  // (v5.8.12) 🔔 o cliente liga os avisos neste aparelho (vencimento chegando, renovação confirmada, mensagens da Flow)
  app.post('/api/flow/push', authFlow, h(async (req, res) => {
    const s0 = (req.body || {}).inscricao || {}; const k = s0.keys || {};
    if (!/^https:\/\/[^\s]{10,800}$/.test(String(s0.endpoint || '')) || !k.p256dh || !k.auth) throw erro(400, 'Inscrição inválida.');
    await db.run(`INSERT INTO push_inscricoes (cliente_id, equipe_id, flow_cliente_id, endpoint, chaves, aparelho) VALUES (NULL, NULL, ?, ?, ?, ?)
      ON CONFLICT (endpoint) DO UPDATE SET cliente_id=NULL, equipe_id=NULL, flow_cliente_id=EXCLUDED.flow_cliente_id, chaves=EXCLUDED.chaves, aparelho=EXCLUDED.aparelho`,
    [req.flow.id, s0.endpoint, JSON.stringify({ p256dh: String(k.p256dh).slice(0, 200), auth: String(k.auth).slice(0, 100) }), txt(req.get('user-agent'), 160)]);
    const n = enviarPush && !(req.body || {}).silencioso ? await enviarPush('flow_cliente_id=?', [req.flow.id], { titulo: '🔔 Avisos ligados!', texto: 'Vamos te avisar antes de vencer e quando a renovação for confirmada.', link: '#/', tag: 'flow-teste' }) : 0;
    res.json({ ok: true, enviados: n });
  }));
  app.get('/api/flow/push', authFlow, h(async (req, res) => { res.json({ aparelhos: Number((await db.get('SELECT COUNT(*) AS n FROM push_inscricoes WHERE flow_cliente_id=?', [req.flow.id])).n) }); }));
  // lembrete de vencimento: 1x por dia, depois das 10h (5, 3 e 1 dia antes e no dia). Sem ficar consultando o banco: confere a hora na memória.
  let ultimoLembrete = null;
  const rodarLembretes = async () => {
    const d = new Date(Date.now() - 3 * 3600e3); const hoje = d.toISOString().slice(0, 10); if (d.getUTCHours() < 10 || ultimoLembrete === hoje) return;
    ultimoLembrete = hoje; const marca = await cfg('flow_lembrete_push'); if (marca === hoje) return; await salvarCfg('flow_lembrete_push', hoje);
    if (!enviarPush) return;
    const l = await db.all(`SELECT DISTINCT k.id, k.nome, k.vencimento::text AS venc, (k.vencimento - ?::date) AS dias FROM flow_clientes k JOIN push_inscricoes p ON p.flow_cliente_id=k.id
      WHERE k.ativo AND k.vencimento IS NOT NULL AND (k.vencimento - ?::date) IN (0,1,3,5)`, [hoje, hoje]);
    for (const k of l) { const n = Number(k.dias); const pn = String(k.nome || '').split(' ')[0];
      pushCli(k.id, n === 0 ? '⚠️ Seu plano vence hoje' : `⏰ Faltam ${n} dia${n > 1 ? 's' : ''} para vencer`, `${pn}, renove pelo app em 1 minuto no Pix e continue assistindo sem parar.`, '#/renovar'); }
  };
  setInterval(() => { rodarLembretes().catch((e) => console.warn('[flow] lembretes:', e.message)); }, 30 * 60000).unref();
  setTimeout(() => { rodarLembretes().catch(() => {}); }, 90000).unref();

  app.post('/api/flow/cadastro', h(async (req, res) => {
    limite(req, 8, 'c'); const b = req.body || {}; const nome = txt(b.nome, 80); const w = fone(b.whatsapp); const s = String(b.senha || '');
    if (!nome || nome.length < 3) throw erro(400, 'Escreva o seu nome.'); if (!w) throw erro(400, 'WhatsApp: celular com DDD (ex.: 11 98888-7777).'); if (s.length < 6) throw erro(400, 'A senha do app precisa de pelo menos 6 letras ou números.');
    if (await db.get('SELECT 1 AS x FROM flow_clientes WHERE whatsapp=?', [w])) throw erro(400, 'Este WhatsApp já tem conta. Toque em "Entrar" (ou "Esqueci a senha").');
    let ind = String(b.indicacao || '').toUpperCase().trim(); if (ind && !(await db.get('SELECT 1 AS x FROM flow_clientes WHERE codigo=?', [ind]))) ind = '';
    let cod; for (let i = 0; i < 8; i++) { cod = novoCodigo(nome); if (!(await db.get('SELECT 1 AS x FROM flow_clientes WHERE codigo=?', [cod]))) break; }
    const k = await db.get('INSERT INTO flow_clientes (nome, whatsapp, senha_hash, codigo, indicado_por) VALUES (?,?,?,?,?) RETURNING *', [nome, w, await bcrypt.hash(s, 10), cod, ind || null]);
    const bw = await db.get('SELECT * FROM flow_base b WHERE whatsapp=? AND NOT EXISTS (SELECT 1 FROM flow_clientes c WHERE lower(c.usuario)=lower(b.usuario)) ORDER BY id LIMIT 1', [w]);
    if (bw) await db.run('UPDATE flow_clientes SET usuario=?, senha_iptv=?, vencimento=?, reconhecido=TRUE WHERE id=?', [bw.usuario, bw.senha || null, bw.vencimento, k.id]);   // (v5.8) reconhecido na hora pelo WhatsApp da base
    res.json({ token: assinar({ t: 'flow', id: k.id, s: 0, nome }) });
  }));
  app.post('/api/flow/entrar', h(async (req, res) => {
    limite(req, 20, 'e'); const b = req.body || {}; const w = fone(b.login); const u = String(b.login || '').trim().toLowerCase();
    const k = w ? await db.get('SELECT * FROM flow_clientes WHERE whatsapp=? AND ativo', [w]) : await db.get('SELECT * FROM flow_clientes WHERE lower(usuario)=? AND ativo', [u]);
    if (!k || !(await bcrypt.compare(String(b.senha || ''), k.senha_hash))) throw erro(400, 'WhatsApp/usuário ou senha não conferem.');
    res.json({ token: assinar({ t: 'flow', id: k.id, s: k.sessao, nome: k.nome }) });
  }));
  // esqueci (usuário do IPTV ou senha do app): vira pedido para o administrador responder
  app.post('/api/flow/esqueci', h(async (req, res) => {
    limite(req, 5, 'q'); const b = req.body || {}; const w = fone(b.whatsapp); if (!w) throw erro(400, 'Escreva o WhatsApp da sua conta.');
    const k = await db.get('SELECT id FROM flow_clientes WHERE whatsapp=?', [w]);
    await db.run("INSERT INTO flow_pedidos (cliente_id, tipo, dados) VALUES (?, 'esqueci', ?::jsonb)", [k ? k.id : null, JSON.stringify({ whatsapp: w, nome: txt(b.nome, 80), oque: ['usuario', 'senha_app', 'senha_iptv'].includes(b.oque) ? b.oque : 'usuario' })]);
    res.json({ ok: true });
  }));
  app.post('/api/flow/teste', h(async (req, res) => {
    limite(req, 4, 't'); const b = req.body || {}; const w = fone(b.whatsapp); const nome = txt(b.nome, 80); if (!nome || !w) throw erro(400, 'Escreva o nome e o WhatsApp.');
    const p = lerTok(req); await db.run("INSERT INTO flow_pedidos (cliente_id, tipo, dados) VALUES (?, 'teste', ?::jsonb)", [p && p.t === 'flow' ? p.id : null, JSON.stringify({ nome, whatsapp: w, app: txt(b.app, 40), msg: txt(b.mensagem, 300) })]);
    res.json({ ok: true });
  }));

  const pedidoCli = (x) => ({ id: x.id, tipo: x.tipo, status: x.status, meses_pedidos: x.meses_pedidos, valor_pedido: Number(x.valor_pedido || 0), meses: x.meses, valor: x.valor != null ? Number(x.valor) : null,
    venc_antes: x.venc_antes, venc_depois: x.venc_depois, comprovante: !!x.comprovante, paguei: !!(x.dados && x.dados.paguei_em), origem: x.dados && x.dados.bonus_indicacao ? 'bonus' : x.dados && x.dados.por_fora ? 'fora' : 'app', bonus_de: (x.dados && x.dados.bonus_nome) || null, recibo: x.recibo, criado_em: x.criado_em, resolvido_em: x.resolvido_em, obs: x.obs_admin || '' });
  app.get('/api/flow/eu', authFlow, h(async (req, res) => {
    const k = req.flow; const F = await conf(); await db.run('UPDATE flow_clientes SET visto_em=NOW() WHERE id=?', [k.id]);
    const ped = await db.all("SELECT * FROM flow_pedidos WHERE cliente_id=? AND tipo='renovacao' ORDER BY id DESC LIMIT 30", [k.id]);
    const msgs = await db.all('SELECT id, titulo, texto, lida, criado_em FROM flow_mensagens WHERE cliente_id=? ORDER BY id DESC LIMIT 40', [k.id]);
    const ind = await db.all('SELECT nome, criado_em, (SELECT COUNT(*) FROM flow_pedidos p WHERE p.cliente_id=f.id AND p.tipo=\'renovacao\' AND p.status=\'confirmado\' AND COALESCE(p.dados->>\'bonus_indicacao\',\'\')=\'\')::int AS renovou, (SELECT MAX(b.resolvido_em) FROM flow_pedidos b WHERE b.dados->>\'bonus_indicacao\'=f.id::text AND b.status=\'confirmado\') AS bonus_em FROM flow_clientes f WHERE indicado_por=? ORDER BY id DESC', [k.codigo]);
    res.json({ id: k.id, nome: k.nome, whatsapp: k.whatsapp, usuario: k.usuario, senha_iptv: k.senha_iptv ? decifrar(k.senha_iptv) : null, vencimento: k.vencimento ? String(k.vencimento instanceof Date ? k.vencimento.toISOString() : k.vencimento).slice(0, 10) : null,
      dias: diasAte(k.vencimento instanceof Date ? k.vencimento.toISOString() : k.vencimento), apps: k.apps || [], reconhecido: k.reconhecido, sem_conta: k.sem_conta, codigo: k.codigo,
      tipo_painel: tipoDe(k), tipo_definido: !!k.tipo_painel, app_escolhido: k.app_escolhido || null, tipo_nome: nomeTipo(tipoDe(k)), instalar_txt: comoInstalar(F, tipoDe(k)), conexoes: Number(k.conexoes) || 1,
      dados_lista: k.usuario && k.senha_iptv ? textoLista(k, F, decifrar(k.senha_iptv)) : null,   // (v5.8.37) 📺 "Meus dados de acesso" na Central
      pedidos: ped.map(pedidoCli), mensagens: msgs, indicados: ind.map((x) => ({ nome: String(x.nome).split(' ')[0], desde: x.criado_em, renovou: x.renovou > 0, bonus_em: x.bonus_em || null })), indicado_por: k.indicado_por || null, preco_mes: precoMes(F) });
  }));
  // ligar a conta do IPTV (quem já é cliente). Reconhece pela base (usuário + senha) → vencimento vem certo.
  app.post('/api/flow/ligar', authFlow, h(async (req, res) => {
    const b = req.body || {}; const k = req.flow;
    if (b.sem_conta) { await db.run('UPDATE flow_clientes SET sem_conta=TRUE WHERE id=?', [k.id]); return res.json({ ok: true, sem_conta: true }); }
    const u = txt(b.usuario, 60), s = String(b.senha || '').trim().slice(0, 60); if (!u || !s) throw erro(400, 'Escreva o usuário e a senha que você usa no app da TV.');
    const ja = await db.get('SELECT id FROM flow_clientes WHERE lower(usuario)=lower(?) AND id<>?', [u, k.id]); if (ja) throw erro(400, 'Este usuário já está ligado a outra conta. Fale com a Flow no WhatsApp.');
    limite(req, 12, 'l'); const base = await db.get('SELECT * FROM flow_base WHERE lower(usuario)=lower(?)', [u]);
    const bate = !!(base && (base.senha ? decifrar(base.senha) === s : !!base.whatsapp && base.whatsapp === k.whatsapp));   // sem senha na base: reconhece se o WhatsApp for o mesmo; se não, liga e fica para você conferir
    if (base && base.senha && !bate) throw erro(400, 'Usuário ou senha do IPTV não conferem. Confira no app da TV ou toque em "Esqueci o meu usuário".');   // ninguém pega o usuário de outro cliente
    let venc = /^\d{4}-\d{2}-\d{2}$/.test(String(b.vencimento || '')) ? b.vencimento : null; const uFinal = base ? base.usuario : u; if (base && base.vencimento) venc = (base.vencimento instanceof Date ? base.vencimento.toISOString() : String(base.vencimento)).slice(0, 10);
    const apps = (Array.isArray(b.apps) ? b.apps : []).map((x) => txt(x, 40)).filter(Boolean).slice(0, 2);
    await db.run('UPDATE flow_clientes SET usuario=?, senha_iptv=?, vencimento=COALESCE(?, vencimento), apps=?::jsonb, reconhecido=?, sem_conta=FALSE WHERE id=?', [uFinal, cifrar(s), venc, JSON.stringify(apps), bate, k.id]);
    res.json({ ok: true, reconhecido: bate, nome_base: base ? base.nome : null, vencimento: venc });
  }));
  app.put('/api/flow/apps', authFlow, h(async (req, res) => { const apps = (Array.isArray((req.body || {}).apps) ? req.body.apps : []).map((x) => txt(x, 40)).filter(Boolean).slice(0, 2); await db.run('UPDATE flow_clientes SET apps=?::jsonb WHERE id=?', [JSON.stringify(apps), req.flow.id]); res.json({ apps }); }));
  app.put('/api/flow/senha', authFlow, h(async (req, res) => { const b = req.body || {}; if (!(await bcrypt.compare(String(b.atual || ''), req.flow.senha_hash))) throw erro(400, 'A senha atual não confere.'); if (String(b.nova || '').length < 6) throw erro(400, 'A nova senha precisa de 6 letras ou números.');
    await db.run('UPDATE flow_clientes SET senha_hash=?, sessao=sessao+1 WHERE id=?', [await bcrypt.hash(String(b.nova), 10), req.flow.id]); const k = await db.get('SELECT sessao, nome FROM flow_clientes WHERE id=?', [req.flow.id]); res.json({ token: assinar({ t: 'flow', id: req.flow.id, s: k.sessao, nome: k.nome }) }); }));
  // pedido de renovação → Pix
  app.post('/api/flow/renovar', authFlow, h(async (req, res) => {
    const k = req.flow; const F = await conf(); const m = Math.round(Number((req.body || {}).meses)); if (!(m >= 1 && m <= 60)) throw erro(400, 'Escolha de 1 mês a 5 anos.');
    if (!k.usuario && !k.sem_conta) throw erro(400, 'Primeiro ligue a sua conta Flow (usuário do IPTV).');
    const aberto = await db.get("SELECT id FROM flow_pedidos WHERE cliente_id=? AND tipo='renovacao' AND status='pendente'", [k.id]);
    if (aberto) await db.run("UPDATE flow_pedidos SET status='substituido', resolvido_em=NOW() WHERE id=?", [aberto.id]);
    const v = valorDe(F, m); const ant = k.vencimento ? (k.vencimento instanceof Date ? k.vencimento.toISOString() : String(k.vencimento)).slice(0, 10) : null;
    const prev = somaMeses(ant && ant > hojeSP() ? ant : hojeSP(), m);
    const b = req.body || {}; const pagou = !!b.paguei; const obsc = txt(b.obs, 300);
    const p = await db.get("INSERT INTO flow_pedidos (cliente_id, tipo, meses_pedidos, valor_pedido, preco_mes, venc_antes, dados) VALUES (?, 'renovacao', ?, ?, ?, ?, ?::jsonb) RETURNING *",
      [k.id, m, v, precoMes(F), ant, JSON.stringify({ previsto: prev, usuario: k.usuario, apps: k.apps, ...(pagou ? { paguei_em: new Date().toISOString() } : {}), ...(obsc ? { obs_cliente: obsc } : {}) })]);
    res.json({ pedido: pedidoCli(p), previsto: prev, ...(await pixDe(F, v, p.id)) });
  }));
  async function pixDe(F, v, id) { const cod = F.pix && F.pix.chave ? Pix.gerar(v, 'FLOW' + id, F.pix) : null; return { pix: cod, qr: cod ? await QRCode.toDataURL(cod, { margin: 1, width: 420, errorCorrectionLevel: 'M' }) : null, valor: v }; }
  app.get('/api/flow/pedidos/:id/pix', authFlow, h(async (req, res) => { const p = await db.get('SELECT * FROM flow_pedidos WHERE id=? AND cliente_id=?', [Number(req.params.id), req.flow.id]); if (!p) throw erro(404, 'Pedido não encontrado.'); res.json({ pedido: pedidoCli(p), previsto: (p.dados || {}).previsto, ...(await pixDe(await conf(), Number(p.valor_pedido), p.id)) }); }));
  app.post('/api/flow/pedidos/:id/comprovante', authFlow, h(async (req, res) => {
    const p = await db.get("SELECT * FROM flow_pedidos WHERE id=? AND cliente_id=? AND status='pendente'", [Number(req.params.id), req.flow.id]); if (!p) throw erro(404, 'Pedido não encontrado.');
    const id = await guardarArquivo({ dataUrl: (req.body || {}).dataUrl, tipo: 'comprovante', dono_tipo: 'flow', dono_id: req.flow.id, publico: false }); await db.run('UPDATE flow_pedidos SET comprovante=? WHERE id=?', [id, p.id]); res.json({ ok: true });
  }));
  app.post('/api/flow/pedidos/:id/paguei', authFlow, h(async (req, res) => {   // (v5.8) o cliente avisa que pagou (com ou sem comprovante)
    const p = await db.get("SELECT * FROM flow_pedidos WHERE id=? AND cliente_id=? AND status='pendente'", [Number(req.params.id), req.flow.id]); if (!p) throw erro(404, 'Pedido não encontrado.');
    const d = { ...(p.dados || {}), paguei_em: new Date().toISOString() }; const o = txt((req.body || {}).obs, 300); if (o) d.obs_cliente = o;
    await db.run('UPDATE flow_pedidos SET dados=?::jsonb WHERE id=?', [JSON.stringify(d), p.id]); res.json({ ok: true });
  }));
  app.post('/api/flow/pedidos/:id/cancelar', authFlow, h(async (req, res) => { await db.run("UPDATE flow_pedidos SET status='cancelado', resolvido_em=NOW() WHERE id=? AND cliente_id=? AND status='pendente'", [Number(req.params.id), req.flow.id]); res.json({ ok: true }); }));
  app.post('/api/flow/mensagens/lidas', authFlow, h(async (req, res) => { await db.run('UPDATE flow_mensagens SET lida=TRUE WHERE cliente_id=?', [req.flow.id]); res.json({ ok: true }); }));

  // ---------------- painel (Administrador)
  const cliPainel = (k) => ({ id: k.id, nome: k.nome, whatsapp: k.whatsapp, usuario: k.usuario, senha_iptv: k.senha_iptv ? decifrar(k.senha_iptv) : '', vencimento: k.vencimento ? (k.vencimento instanceof Date ? k.vencimento.toISOString() : String(k.vencimento)).slice(0, 10) : null,
    dias: diasAte(k.vencimento instanceof Date ? k.vencimento.toISOString() : k.vencimento), apps: k.apps || [], reconhecido: k.reconhecido, sem_conta: k.sem_conta, codigo: k.codigo, indicado_por: k.indicado_por, obs: k.obs || '', criado_em: k.criado_em, visto_em: k.visto_em, ativo: k.ativo,
    tipo_painel: k.tipo_painel || '', app_escolhido: k.app_escolhido || null, tipo_nome: nomeTipo(tipoDe(k)), conexoes: Number(k.conexoes) || 1, criado_painel: k.criado_painel ? (k.criado_painel instanceof Date ? k.criado_painel.toISOString() : String(k.criado_painel)).slice(0, 10) : null });
  app.get('/api/admin/flow/resumo', auth, h(async (req, res) => {
    adm(req); const hj = hojeSP(); const m0 = hj.slice(0, 7) + '-01';
    const r = await db.get(`SELECT (SELECT COUNT(*) FROM flow_clientes WHERE ativo)::int AS clientes, (SELECT COUNT(*) FROM flow_clientes WHERE ativo AND vencimento BETWEEN ?::date AND ?::date + 5)::int AS vencem,
      (SELECT COUNT(*) FROM flow_clientes WHERE ativo AND vencimento < ?::date)::int AS vencidos, (SELECT COUNT(*) FROM flow_pedidos WHERE status='pendente')::int AS pendentes,
      (SELECT COALESCE(SUM(valor),0) FROM flow_pedidos WHERE tipo='renovacao' AND status='confirmado' AND resolvido_em >= ?::date)::float AS recebido_mes,
      (SELECT COUNT(*) FROM flow_clientes WHERE ativo AND usuario IS NOT NULL AND NOT reconhecido)::int AS conferir`, [hj, hj, hj, m0]);
    const pend = await db.all(`SELECT p.*, k.nome, k.whatsapp, k.usuario, k.senha_iptv, k.vencimento AS venc_atual, k.apps, k.reconhecido, k.indicado_por FROM flow_pedidos p LEFT JOIN flow_clientes k ON k.id=p.cliente_id WHERE p.status='pendente' ORDER BY p.id`);
    const F = await conf(); const bonus = await db.all(SQL_BONUS);
    res.json({ ...r, bonus_pendentes: bonus, indicacao_meses: Number(F.indicacao_meses) || 1, painel_iptv_url: F.painel_iptv_url || '', preco_mes: precoMes(F), pedidos: pend.map((p) => ({ ...pedidoCli(p), dados: p.dados || {}, comprovante_id: p.comprovante, cliente_id: p.cliente_id, nome: p.nome || (p.dados || {}).nome, whatsapp: p.whatsapp || (p.dados || {}).whatsapp,
      usuario: p.usuario, senha_iptv: p.senha_iptv ? decifrar(p.senha_iptv) : '', venc_atual: p.venc_atual ? (p.venc_atual instanceof Date ? p.venc_atual.toISOString() : String(p.venc_atual)).slice(0, 10) : null, apps: p.apps || [], reconhecido: p.reconhecido, indicado_por: p.indicado_por, preco_mes: Number(p.preco_mes || 0) })) });
  }));
  // (v5.8.12) 🔔 notificação no celular do cliente Flow (site instalado / navegador), sem APK
  const pushCli = (cid, titulo, texto, link) => { if (!enviarPush || !cid) return; if (/senha|password/i.test(String(texto || '')) || /🔐/.test(String(titulo))) texto = 'Toque para ver no app.';   // a notificação nunca mostra senha na tela bloqueada
    enviarPush('flow_cliente_id=?', [Number(cid)], { titulo: String(titulo).slice(0, 120), texto: String(texto || '').replace(/\s+/g, ' ').slice(0, 220), link: link || '#/mensagens', tag: 'flow-' + cid + '-' + Date.now() }).catch(() => {}); };
  const msgCli = async (cid, titulo, texto, pedido, link) => { await db.run('INSERT INTO flow_mensagens (cliente_id, titulo, texto, pedido_id) VALUES (?,?,?,?)', [cid, titulo, texto, pedido || null]); pushCli(cid, titulo, texto, link); };
  async function confirmar(req, p, b) {
    const m = Math.round(Number(b.meses != null && b.meses !== '' ? b.meses : p.meses_pedidos)); if (!(m >= 1 && m <= 60)) throw erro(400, 'Meses: de 1 a 60.');
    const F = await conf(); const v = b.valor != null && b.valor !== '' ? Math.round(Number(String(b.valor).replace(/\./g, '').replace(',', '.')) * 100) / 100 : (m === p.meses_pedidos ? Number(p.valor_pedido) : valorDe(F, m)); if (!(v >= 0)) throw erro(400, 'Valor inválido.');
    const k = await db.get('SELECT * FROM flow_clientes WHERE id=?', [p.cliente_id]); if (!k) throw erro(404, 'Cliente não encontrado.');
    const ant = k.vencimento ? (k.vencimento instanceof Date ? k.vencimento.toISOString() : String(k.vencimento)).slice(0, 10) : null;
    const base = b.a_partir && /^\d{4}-\d{2}-\d{2}$/.test(b.a_partir) ? b.a_partir : (ant && ant > hojeSP() ? ant : hojeSP()); const novo = somaMeses(base, m);
    const rec = (await db.get("SELECT nextval('flow_recibo_seq')::int AS n")).n; const obs = txt(b.obs, 600);
    const r = await db.run("UPDATE flow_pedidos SET status='confirmado', meses=?, valor=?, venc_antes=?, venc_depois=?, recibo=?, obs_admin=?, resolvido_em=NOW(), resolvido_por=? WHERE id=? AND status='pendente'", [m, v, ant, novo, rec, obs || null, req.usuario.nome || 'Administrador', p.id]);
    if (r && r.linhas === 0) throw erro(409, 'Este pedido já foi resolvido.');
    await db.run('UPDATE flow_clientes SET vencimento=? WHERE id=?', [novo, k.id]);
    const texto = String(F.mensagem || PADRAO.mensagem).replace(/\{nome\}/g, String(k.nome).split(' ')[0]).replace(/\{marca\}/g, F.marca).replace(/\{meses_txt\}/g, mesesTxt(m)).replace(/\{valor\}/g, brl(v))
      .replace(/\{vencimento\}/g, dataBR(novo)).replace(/\{usuario\}/g, k.usuario || '—').replace(/\{senha\}/g, k.senha_iptv ? decifrar(k.senha_iptv) : '—').replace(/\{obs\}/g, obs ? `📝 ${obs}\n\n` : '').replace(/\{recibo\}/g, String(rec).padStart(6, '0'));
    await msgCli(k.id, `✅ Renovado: ${mesesTxt(m)}`, texto + (k.usuario ? '\n\n📺 Seus dados completos (usuário, senha, códigos do Downloader) e o passo a passo estão no app: toque em "✅ Renovado" no Início.' : ''), p.id, k.usuario ? '#/renovado/' + p.id : '#/mensagens');
    await auditar(req, 'Flow: renovação confirmada', `${k.nome} · ${k.usuario || ''} · pediu ${p.meses_pedidos} · deu ${m} · ${brl(v)} · até ${dataBR(novo)}${(p.dados || {}).por_fora ? ' · pagou por fora' : ''}`);
    const k2 = { ...k, vencimento: novo };   // (v5.8.39) 📋 resumo da conta JÁ renovada (o mesmo Dados da lista do painel IPTV, do tipo dele) + 📥 como instalar
    return { ok: true, vencimento: novo, recibo: rec, mensagem: texto, cliente: cliPainel(k2), dados_lista: k.usuario ? textoLista(k2, F, k.senha_iptv ? decifrar(k.senha_iptv) : '') : null, instalar: comoInstalar(F, tipoDe(k2)), instalar_tipos: Object.fromEntries(PADRAO.tipos.map((t) => [t, comoInstalar(F, t)])) };
  }
  app.post('/api/admin/flow/pedidos/:id/confirmar', auth, h(async (req, res) => {
    adm(req); const p = await db.get("SELECT * FROM flow_pedidos WHERE id=? AND tipo='renovacao' AND status='pendente'", [Number(req.params.id)]); if (!p) throw erro(404, 'Pedido não encontrado (ou já resolvido).');
    res.json(await confirmar(req, p, req.body || {}));
  }));

  // (v5.8.2) 🎁 bônus de indicação: quem indicou ganha os meses grátis quando o indicado renova pela 1ª vez (você confirma com 1 toque)
  const SQL_BONUS = `SELECT i.id AS indicado_id, i.nome AS indicado, d.id AS dono_id, d.nome AS dono, d.usuario AS dono_usuario, d.whatsapp AS dono_whatsapp,
      (SELECT MIN(p.resolvido_em) FROM flow_pedidos p WHERE p.cliente_id=i.id AND p.tipo='renovacao' AND p.status='confirmado' AND COALESCE(p.dados->>'bonus_indicacao','')='') AS renovou_em
    FROM flow_clientes i JOIN flow_clientes d ON d.codigo=i.indicado_por
    WHERE i.indicado_por IS NOT NULL AND d.ativo
      AND EXISTS (SELECT 1 FROM flow_pedidos p WHERE p.cliente_id=i.id AND p.tipo='renovacao' AND p.status='confirmado' AND COALESCE(p.dados->>'bonus_indicacao','')='')
      AND NOT EXISTS (SELECT 1 FROM flow_pedidos b WHERE b.dados->>'bonus_indicacao' = i.id::text AND b.status='confirmado')
    ORDER BY renovou_em`;
  app.get('/api/admin/flow/indicacoes', auth, h(async (req, res) => {
    adm(req); const F = await conf();
    const links = await db.all(`SELECT i.id AS indicado_id, i.nome AS indicado, i.usuario AS indicado_usuario, i.criado_em, d.id AS dono_id, d.nome AS dono, d.codigo,
        (SELECT COUNT(*) FROM flow_pedidos p WHERE p.cliente_id=i.id AND p.tipo='renovacao' AND p.status='confirmado' AND COALESCE(p.dados->>'bonus_indicacao','')='')::int AS renovou,
        (SELECT MAX(b.resolvido_em) FROM flow_pedidos b WHERE b.dados->>'bonus_indicacao'=i.id::text AND b.status='confirmado') AS bonus_em
      FROM flow_clientes i JOIN flow_clientes d ON d.codigo=i.indicado_por ORDER BY i.id DESC LIMIT 500`);
    const dados = await db.all(`SELECT p.id, p.meses, p.recibo, p.resolvido_em, p.dados->>'bonus_nome' AS indicado, k.nome AS dono, k.id AS dono_id FROM flow_pedidos p JOIN flow_clientes k ON k.id=p.cliente_id WHERE p.status='confirmado' AND p.dados->>'bonus_indicacao' IS NOT NULL ORDER BY p.resolvido_em DESC LIMIT 300`);
    const clientes = await db.all('SELECT id, nome, codigo, indicado_por FROM flow_clientes WHERE ativo ORDER BY nome');
    res.json({ meses: Number(F.indicacao_meses) || 1, pendentes: await db.all(SQL_BONUS), links, dados, clientes });
  }));
  app.get('/api/admin/flow/lembretes', auth, h(async (req, res) => {
    adm(req); const hj = hojeSP(); const F = await conf();
    const l = await db.all(`SELECT k.id, k.nome, k.whatsapp, k.usuario, k.vencimento FROM flow_clientes k WHERE k.ativo AND k.vencimento BETWEEN ?::date - 10 AND ?::date + 5
      AND NOT EXISTS (SELECT 1 FROM flow_pedidos p WHERE p.cliente_id=k.id AND p.status='pendente' AND p.tipo='renovacao') ORDER BY k.vencimento`, [hj, hj]);
    res.json({ modelo: F.lembrete || PADRAO.lembrete, marca: F.marca, itens: l.map((k) => { const v = (k.vencimento instanceof Date ? k.vencimento.toISOString() : String(k.vencimento)).slice(0, 10); return { id: k.id, nome: k.nome, whatsapp: k.whatsapp, usuario: k.usuario, vencimento: v, dias: diasAte(v) }; }) });
  }));
  app.get('/api/admin/flow/bonus-pendentes', auth, h(async (req, res) => { adm(req); res.json({ itens: await db.all(SQL_BONUS), meses: Number((await conf()).indicacao_meses) || 1 }); }));
  app.post('/api/admin/flow/clientes/:id/bonus', auth, h(async (req, res) => {
    adm(req); const F = await conf(); const dono = await db.get('SELECT * FROM flow_clientes WHERE id=?', [Number(req.params.id)]); if (!dono) throw erro(404, 'Cliente não encontrado.');
    const ind = await db.get('SELECT * FROM flow_clientes WHERE id=? AND indicado_por=?', [Number((req.body || {}).indicado_id), dono.codigo]); if (!ind) throw erro(400, 'Esse cliente não foi indicado por ele.');
    const pend = (await db.all(SQL_BONUS)).find((x) => x.indicado_id === ind.id); if (!pend) throw erro(400, 'Esse bônus já foi dado ou o indicado ainda não renovou.');
    const m = Math.max(1, Number(F.indicacao_meses) || 1);
    const p = await db.get("INSERT INTO flow_pedidos (cliente_id, tipo, meses_pedidos, valor_pedido, preco_mes, dados) VALUES (?, 'renovacao', ?, 0, ?, ?::jsonb) RETURNING *", [dono.id, m, precoMes(F), JSON.stringify({ por_fora: true, forma: 'Mês grátis (indicação)', bonus_indicacao: String(ind.id), bonus_nome: String(ind.nome).split(' ')[0] })]);
    res.json(await confirmar(req, p, { meses: m, valor: 0, obs: `🎁 Mês grátis por indicar ${String(ind.nome).split(' ')[0]}. Obrigado por indicar a Flow!` }));
  }));
  // (v5.8) 💵 pagou por fora: o administrador registra direto no cadastro (gera recibo, mensagem e entra no histórico)
  app.post('/api/admin/flow/clientes/:id/pagamento', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const k = await db.get('SELECT * FROM flow_clientes WHERE id=?', [Number(req.params.id)]); if (!k) throw erro(404, 'Cliente não encontrado.');
    const m = Math.round(Number(b.meses)); if (!(m >= 1 && m <= 60)) throw erro(400, 'Meses: de 1 a 60.'); const F = await conf();
    const ab = await db.get("SELECT id FROM flow_pedidos WHERE cliente_id=? AND tipo='renovacao' AND status='pendente'", [k.id]);
    if (ab) await db.run("UPDATE flow_pedidos SET status='substituido', resolvido_em=NOW() WHERE id=?", [ab.id]);
    const p = await db.get("INSERT INTO flow_pedidos (cliente_id, tipo, meses_pedidos, valor_pedido, preco_mes, dados) VALUES (?, 'renovacao', ?, ?, ?, ?::jsonb) RETURNING *", [k.id, m, valorDe(F, m), precoMes(F), JSON.stringify({ por_fora: true, forma: txt(b.forma, 30) || 'por fora' })]);
    res.json(await confirmar(req, p, b));
  }));
  app.post('/api/admin/flow/pedidos/:id/recusar', auth, h(async (req, res) => { adm(req); const p = await db.get("SELECT * FROM flow_pedidos WHERE id=? AND status='pendente'", [Number(req.params.id)]); if (!p) throw erro(404, 'Pedido não encontrado.');
    const mot = txt((req.body || {}).motivo, 400); await db.run("UPDATE flow_pedidos SET status='recusado', obs_admin=?, resolvido_em=NOW(), resolvido_por=? WHERE id=?", [mot || null, req.usuario.nome || 'Administrador', p.id]);
    if (p.cliente_id && p.tipo === 'renovacao') await msgCli(p.cliente_id, 'Pedido de renovação não confirmado', mot || 'Não encontramos o pagamento. Fale com a gente no WhatsApp.', p.id); res.json({ ok: true }); }));
  app.post('/api/admin/flow/pedidos/:id/responder', auth, h(async (req, res) => { adm(req); const p = await db.get('SELECT * FROM flow_pedidos WHERE id=?', [Number(req.params.id)]); if (!p) throw erro(404, 'Pedido não encontrado.');
    const t = String((req.body || {}).texto || '').trim().slice(0, 2000); await db.run("UPDATE flow_pedidos SET status='respondido', obs_admin=?, resolvido_em=NOW(), resolvido_por=? WHERE id=?", [t || null, req.usuario.nome || 'Administrador', p.id]);
    if (p.cliente_id && t) await msgCli(p.cliente_id, p.tipo === 'teste' ? '🎁 Seu teste grátis' : '🔐 Seus dados', t, p.id); res.json({ ok: true }); }));
  app.get('/api/admin/flow/clientes', auth, h(async (req, res) => {
    adm(req); const q = String(req.query.busca || '').trim().toLowerCase(); const f = String(req.query.filtro || ''); const hj = hojeSP(); const p = []; let w = 'ativo';
    if (q) { w += ' AND (lower(nome) LIKE ? OR lower(coalesce(usuario,\'\')) LIKE ? OR whatsapp LIKE ? OR codigo=?)'; p.push(`%${q}%`, `%${q}%`, `%${so(q) || q}%`, q.toUpperCase()); }
    if (f === 'vencem') { w += ' AND vencimento BETWEEN ?::date AND ?::date + 5'; p.push(hj, hj); } if (f === 'vencidos') { w += ' AND vencimento < ?::date'; p.push(hj); } if (f === 'conferir') w += ' AND usuario IS NOT NULL AND NOT reconhecido'; if (f === 'sem_conta') w += ' AND (usuario IS NULL)';
    if (req.query.app) { w += ' AND apps @> ?::jsonb'; p.push(JSON.stringify([String(req.query.app)])); }
    const l = await db.all(`SELECT * FROM flow_clientes WHERE ${w} ORDER BY vencimento NULLS LAST, nome LIMIT 500`, p); res.json({ itens: l.map(cliPainel) });
  }));
  // (v5.8.37) ➕ CADASTRAR CLIENTE pelo painel (igual ao cadastro do painel IPTV): usuário, senha, nome, WhatsApp, tipo, conexões, datas
  //  Cria também o acesso dele à Central do Cliente (entra com o WhatsApp + a senha do app que aparece na hora).
  const nome1 = (t) => String(t || '').trim().split(/\s+/)[0] || 'Cliente';
  // (v5.8.44) 📲 o cliente diz qual app usa. Se a Flow ainda não marcou o tipo do acesso, já passa a valer; se marcou outro, vira pedido de troca.
  app.post('/api/flow/meu-app', authFlow, h(async (req, res) => {
    const t = String((req.body || {}).tipo || ''); if (!PADRAO.tipos.includes(t)) throw erro(400, 'Escolha o aplicativo.');
    const k = await db.get('SELECT * FROM flow_clientes WHERE id=?', [req.flow.id]); if (!k) throw erro(404, 'Conta não encontrada.');
    await db.run('UPDATE flow_clientes SET app_escolhido=? WHERE id=?', [t, k.id]);
    const valeu = !k.tipo_painel || k.tipo_painel === t;
    if (c.avisarAdmin && (!k.app_escolhido || k.app_escolhido !== t)) c.avisarAdmin('flow', valeu ? `📲 Flow: ${nome1(k.nome)} usa o ${nomeTipo(t)}` : `🔄 Flow: ${nome1(k.nome)} quer usar o ${nomeTipo(t)}`,
      valeu ? `Marcado na conta dele (${k.usuario || 'sem usuário'}).` : `O acesso dele está como ${nomeTipo(k.tipo_painel)}. Para usar o ${nomeTipo(t)} é preciso trocar o acesso no painel IPTV e mudar o tipo na ficha.`);
    res.json({ ok: true, vale: valeu, tipo: valeu ? t : k.tipo_painel });
  }));
  app.post('/api/admin/flow/clientes', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const F = await conf();
    const nome = txt(b.nome, 80); if (!nome || nome.length < 2) throw erro(400, 'Escreva o nome do cliente.');
    const w = fone(b.whatsapp); if (!w) throw erro(400, 'WhatsApp: celular com DDD (ex.: 11 98888-7777).');
    if (await db.get('SELECT 1 AS x FROM flow_clientes WHERE whatsapp=?', [w])) throw erro(400, 'Este WhatsApp já é cliente. Procure ele na lista de clientes.');
    const usuario = txt(b.usuario, 60); if (!usuario) throw erro(400, 'Escreva o usuário do IPTV (o mesmo do seu painel IPTV).');
    if (await db.get('SELECT 1 AS x FROM flow_clientes WHERE lower(usuario)=lower(?)', [usuario])) throw erro(400, 'Esse usuário do IPTV já está em outro cliente.');
    const senha = String(b.senha_iptv || '').trim().slice(0, 60); if (!senha) throw erro(400, 'Escreva a senha do IPTV.');
    const venc = /^\d{4}-\d{2}-\d{2}$/.test(String(b.vencimento || '')) ? b.vencimento : null; if (!venc) throw erro(400, 'Escolha o vencimento (expiração).');
    const criado = /^\d{4}-\d{2}-\d{2}$/.test(String(b.criado_painel || '')) ? b.criado_painel : hojeSP();
    const tipo = PADRAO.tipos.includes(b.tipo_painel) ? b.tipo_painel : 'IPTV';
    const apps = (Array.isArray(b.apps) ? b.apps : []).map((x) => txt(x, 40)).filter(Boolean).slice(0, 2);
    let cod; for (let i = 0; i < 8; i++) { cod = novoCodigo(nome); if (!(await db.get('SELECT 1 AS x FROM flow_clientes WHERE codigo=?', [cod]))) break; }
    const senhaApp = Math.random().toString(36).slice(2, 8);
    const k = await db.get(`INSERT INTO flow_clientes (nome, whatsapp, senha_hash, codigo, usuario, senha_iptv, vencimento, apps, reconhecido, obs, tipo_painel, conexoes, criado_painel)
      VALUES (?,?,?,?,?,?,?,?::jsonb,TRUE,?,?,?,?) RETURNING *`, [nome, w, await bcrypt.hash(senhaApp, 10), cod, usuario, cifrar(senha), venc, JSON.stringify(apps), txt(b.obs, 600) || null, tipo, Math.max(1, Math.min(10, Math.round(Number(b.conexoes) || 1))), criado]);
    await auditar(req, 'Flow: cliente cadastrado pelo painel', `${nome} · ${usuario}`);
    res.json({ cliente: cliPainel(k), senha_app: senhaApp });
  }));
  app.put('/api/admin/flow/clientes/:id', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const k = await db.get('SELECT * FROM flow_clientes WHERE id=?', [Number(req.params.id)]); if (!k) throw erro(404, 'Cliente não encontrado.'); const o = {};
    if ('nome' in b) o.nome = txt(b.nome, 80) || k.nome; if ('whatsapp' in b) { const w = fone(b.whatsapp); if (!w) throw erro(400, 'WhatsApp inválido.'); o.whatsapp = w; }
    if ('usuario' in b) o.usuario = txt(b.usuario, 60) || null; if ('senha_iptv' in b) o.senha_iptv = b.senha_iptv ? cifrar(String(b.senha_iptv).slice(0, 60)) : null;
    if ('vencimento' in b) o.vencimento = /^\d{4}-\d{2}-\d{2}$/.test(String(b.vencimento || '')) ? b.vencimento : null; if ('obs' in b) o.obs = txt(b.obs, 600) || null;
    if ('reconhecido' in b) o.reconhecido = !!b.reconhecido;
    if ('tipo_painel' in b) o.tipo_painel = PADRAO.tipos.includes(b.tipo_painel) ? b.tipo_painel : null;   // (v5.8.35)
    if ('conexoes' in b) o.conexoes = Math.max(1, Math.min(10, Math.round(Number(b.conexoes) || 1)));
    if ('criado_painel' in b) o.criado_painel = /^\d{4}-\d{2}-\d{2}$/.test(String(b.criado_painel || '')) ? b.criado_painel : null;
    if ('indicado_por' in b) { const c2 = String(b.indicado_por || '').toUpperCase().trim(); if (!c2) o.indicado_por = null; else { if (c2 === k.codigo) throw erro(400, 'O cliente não pode indicar ele mesmo.'); if (!(await db.get('SELECT 1 AS x FROM flow_clientes WHERE codigo=?', [c2]))) throw erro(400, 'Esse código de indicação não existe.'); o.indicado_por = c2; } } if ('ativo' in b) o.ativo = !!b.ativo; if ('apps' in b) o.apps = JSON.stringify((Array.isArray(b.apps) ? b.apps : []).slice(0, 2));
    let nova = null; if (b.nova_senha_app) { nova = String(Math.random().toString(36).slice(2, 8)); o.senha_hash = await bcrypt.hash(nova, 10); o.sessao = Number(k.sessao) + 1; }
    const ks = Object.keys(o); if (ks.length) await db.run(`UPDATE flow_clientes SET ${ks.map((x) => (x === 'apps' ? 'apps=?::jsonb' : x + '=?')).join(', ')} WHERE id=?`, [...ks.map((x) => o[x]), k.id]);
    await auditar(req, 'Flow: cliente editado', `${k.nome}${nova ? ' · senha do app nova' : ''}`); res.json({ cliente: cliPainel(await db.get('SELECT * FROM flow_clientes WHERE id=?', [k.id])), nova_senha_app: nova });
  }));
  app.post('/api/admin/flow/mensagem', auth, h(async (req, res) => { adm(req); const b = req.body || {}; const t = String(b.texto || '').trim().slice(0, 2000); if (!t) throw erro(400, 'Escreva a mensagem.'); if (!(await db.get('SELECT 1 AS x FROM flow_clientes WHERE id=?', [Number(b.cliente_id) || 0]))) throw erro(404, 'Cliente não encontrado.');
    await msgCli(Number(b.cliente_id), txt(b.titulo, 80) || '💬 Mensagem da Flow', t); res.json({ ok: true }); }));
  app.get('/api/admin/flow/historico', auth, h(async (req, res) => {
    adm(req); const de = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.de || '')) ? req.query.de : hojeSP().slice(0, 7) + '-01'; const ate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.ate || '')) ? req.query.ate : hojeSP();
    const l = await db.all(`SELECT p.*, k.nome, k.usuario, k.whatsapp FROM flow_pedidos p LEFT JOIN flow_clientes k ON k.id=p.cliente_id WHERE p.tipo='renovacao' AND p.status IN ('confirmado','recusado') AND (p.resolvido_em AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN ?::date AND ?::date ORDER BY p.resolvido_em DESC`, [de, ate]);
    const ok = l.filter((x) => x.status === 'confirmado' && !(x.dados && x.dados.bonus_indicacao));   // mês grátis não é pagamento
    res.json({ de, ate, total: Math.round(ok.reduce((s, x) => s + Number(x.valor || 0), 0) * 100) / 100, meses: ok.reduce((s, x) => s + Number(x.meses || 0), 0), quantidade: ok.length,
      itens: l.map((x) => ({ origem: x.dados && x.dados.bonus_indicacao ? 'bonus' : x.dados && x.dados.por_fora ? 'fora' : 'app', forma: (x.dados && x.dados.forma) || (x.dados && x.dados.por_fora ? 'por fora' : 'Pix pelo app'), bonus_de: (x.dados && x.dados.bonus_nome) || null, id: x.id, status: x.status, nome: x.nome, usuario: x.usuario, whatsapp: x.whatsapp, meses_pedidos: x.meses_pedidos, meses: x.meses, valor_pedido: Number(x.valor_pedido || 0), valor: x.valor != null ? Number(x.valor) : null, venc_antes: x.venc_antes, venc_depois: x.venc_depois, recibo: x.recibo, obs: x.obs_admin, criado_em: x.criado_em, resolvido_em: x.resolvido_em, por: x.resolvido_por })) });
  }));
  app.get('/api/admin/flow/pedidos', auth, h(async (req, res) => { adm(req); const t = ['esqueci', 'teste'].includes(req.query.tipo) ? req.query.tipo : null;
    const l = await db.all(`SELECT p.*, k.nome AS cnome, k.usuario, k.senha_iptv, k.whatsapp AS cwhats FROM flow_pedidos p LEFT JOIN flow_clientes k ON k.id=p.cliente_id WHERE ${t ? 'p.tipo=?' : "p.tipo IN ('esqueci','teste')"} ORDER BY p.id DESC LIMIT 100`, t ? [t] : []);
    res.json({ itens: l.map((x) => ({ id: x.id, tipo: x.tipo, status: x.status, dados: x.dados || {}, cliente_id: x.cliente_id, nome: x.cnome || (x.dados || {}).nome, usuario: x.usuario, senha_iptv: x.senha_iptv ? decifrar(x.senha_iptv) : '', whatsapp: x.cwhats || (x.dados || {}).whatsapp, criado_em: x.criado_em, obs: x.obs_admin })) }); }));
  // base de pré-cadastro: cole as linhas do seu painel (usuário, senha, vencimento, nome, WhatsApp — em qualquer ordem razoável)
  // ================================================================ (v5.8.16) 🔄 SINCRONIZAR COM O PAINEL IPTV OFICIAL (sem API)
  // Você cola o que o painel oficial mostrou (a mensagem da conta, a lista de clientes ou o link M3U) e o sistema entende,
  // acha o cliente certo, mostra o que vai mudar e aplica com 1 toque (e avisa o cliente no app, se você quiser).
  const dataDe = (t) => { t = String(t || '').trim(); let m;
    if ((m = /(\d{4})-(\d{2})-(\d{2})/.exec(t))) return `${m[1]}-${m[2]}-${m[3]}`;
    if ((m = /(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/.exec(t))) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if ((m = /^(\d{10})$/.exec(t))) { const d = new Date(Number(m[1]) * 1000 - 3 * 3600e3); return d.toISOString().slice(0, 10); }   // data em segundos (alguns painéis mostram assim)
    return null; };
  const ROT = { usuario: /^(?:usu[aá]rio|user(?:name)?|login|usu)$/i, senha: /^(?:senha|pass(?:word)?|pwd)$/i, venc: /^(?:venc\w*|validade|expira\w*|exp(?:iration)?(?:\s*date)?|data\s*de\s*(?:vencimento|expira\w*)|vence(?:\s*em)?|v[aá]lido\s*at[eé]|expires?)$/i,
    whats: /^(?:whats\w*|zap|telefone|tel|celular|cel|contato|fone|phone|n[uú]mero)$/i, nome: /^(?:nome|cliente|name|titular|revenda\s*cliente)$/i };
  function lerContas(texto) {
    const linhas = String(texto || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/[*_`~]/g, '').trim());
    const contas = []; let at = null; const fecha = () => { if (at && (at.usuario || at.senha)) contas.push(at); at = null; };
    for (const l0 of linhas) {
      if (!l0) { fecha(); continue; }
      const m3u = /[?&]username=([^&\s]+)&password=([^&\s]+)/i.exec(l0);
      if (m3u) { if (at && at.usuario && at.usuario !== decodeURIComponent(m3u[1])) fecha(); at = at || {}; at.usuario = at.usuario || decodeURIComponent(m3u[1]); at.senha = at.senha || decodeURIComponent(m3u[2]); continue; }
      const lab = /^[^\p{L}\p{N}]*([\p{L}][\p{L}\s.]{1,28}?)\s*[:：=]\s*(.+)$/u.exec(l0);
      if (lab) { const r = lab[1].trim(), v = lab[2].trim(); let campo = null; for (const [k, re] of Object.entries(ROT)) if (re.test(r)) { campo = k; break; }
        if (campo) { if (campo === 'usuario') { if (at && at.usuario) fecha(); at = at || {}; at.usuario = v.split(/\s+/)[0]; }
          else { at = at || {}; if (campo === 'senha') at.senha = v.split(/\s+/)[0]; if (campo === 'venc') at.vencimento = dataDe(v); if (campo === 'whats') at.whatsapp = fone(v); if (campo === 'nome') at.nome = txt(v, 80); }
          continue; } }
      if (/[;\t|]/.test(l0) || /\s{2,}/.test(l0)) {   // linha de lista: usuário; senha; vencimento; nome; WhatsApp
        fecha(); const c = l0.split(/\s*[;\t|]\s*|\s{2,}/).map((x) => x.trim());
        if (l0.includes(';') && c[0] && !/\s/.test(c[0])) { contas.push({ usuario: c[0], senha: c[1] || null, vencimento: dataDe(c[2]), nome: txt(c[3], 80) || null, whatsapp: fone(c[4]) || null }); continue; }
        const p = c.filter(Boolean); const d = p.find((x) => dataDe(x)); const w = p.map(fone).find(Boolean); const resto = p.filter((x) => x !== d && fone(x) !== w);
        if (resto[0] && !/\s/.test(resto[0])) contas.push({ usuario: resto[0], senha: resto[1] && !/\s/.test(resto[1]) ? resto[1] : null, vencimento: d ? dataDe(d) : null, nome: resto.slice(resto[1] ? 2 : 1).join(' ') || null, whatsapp: w || null });
        continue; }
    }
    fecha();
    const vistos = new Set(); return contas.filter((c) => c.usuario && !vistos.has(c.usuario.toLowerCase()) && vistos.add(c.usuario.toLowerCase())).slice(0, 500);
  }
  const vISO = (v) => (v ? (v instanceof Date ? v.toISOString() : String(v)).slice(0, 10) : null);
  app.post('/api/admin/flow/sincronizar/conferir', auth, h(async (req, res) => {
    adm(req); const contas = lerContas((req.body || {}).texto); if (!contas.length) throw erro(400, 'Não achei nenhuma conta no texto. Cole a mensagem que o painel IPTV mostra (com Usuário e Senha), a lista ou o link M3U.');
    const out = [];
    for (const c of contas) {
      let k = await db.get('SELECT * FROM flow_clientes WHERE lower(usuario)=lower(?) AND ativo', [c.usuario]); let por = k ? 'usuário' : null;
      if (!k && c.whatsapp) { k = await db.get('SELECT * FROM flow_clientes WHERE whatsapp=? AND ativo', [c.whatsapp]); if (k) por = 'WhatsApp'; }
      const mud = [];
      if (k) { const sa = k.senha_iptv ? decifrar(k.senha_iptv) : '';
        if (k.usuario !== c.usuario) mud.push(`usuário: ${k.usuario || '—'} → ${c.usuario}`);
        if (c.senha && c.senha !== sa) mud.push('🔐 senha nova');
        if (c.vencimento && c.vencimento !== vISO(k.vencimento)) mud.push(`📅 vence: ${dataBR(vISO(k.vencimento))} → ${dataBR(c.vencimento)}`);
        if (c.whatsapp && c.whatsapp !== k.whatsapp) mud.push(`📱 WhatsApp: ${k.whatsapp} → ${c.whatsapp}`);
        if (c.nome && !k.nome) mud.push(`nome: ${c.nome}`); }
      out.push({ ...c, cliente: k ? { id: k.id, nome: k.nome, usuario: k.usuario, whatsapp: k.whatsapp, vencimento: vISO(k.vencimento) } : null, achado_por: por, mudancas: mud });
    }
    res.json({ contas: out });
  }));
  app.post('/api/admin/flow/sincronizar/aplicar', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const itens = Array.isArray(b.itens) ? b.itens.slice(0, 500) : []; const avisar = b.avisar !== false; const r = { atualizados: 0, base: 0, avisados: 0, erros: [] };
    for (const it of itens) {
      const usuario = txt(it.usuario, 60); if (!usuario || /\s/.test(usuario)) { r.erros.push(`${it.usuario || '?'}: usuário inválido`); continue; }
      const senha = it.senha ? String(it.senha).slice(0, 60) : null; const venc = /^\d{4}-\d{2}-\d{2}$/.test(String(it.vencimento || '')) ? it.vencimento : null; const w = it.whatsapp ? fone(it.whatsapp) : null; const nome = txt(it.nome, 80);
      await db.run(`INSERT INTO flow_base (usuario, senha, nome, vencimento, whatsapp) VALUES (?,?,?,?,?) ON CONFLICT (lower(usuario)) DO UPDATE SET senha=COALESCE(EXCLUDED.senha, flow_base.senha), nome=COALESCE(EXCLUDED.nome, flow_base.nome), vencimento=COALESCE(EXCLUDED.vencimento, flow_base.vencimento), whatsapp=COALESCE(EXCLUDED.whatsapp, flow_base.whatsapp)`,
        [usuario, senha ? cifrar(senha) : null, nome || null, venc, w]); r.base++;
      const cid = Number(it.cliente_id); if (!cid) continue;
      const k = await db.get('SELECT * FROM flow_clientes WHERE id=?', [cid]); if (!k) { r.erros.push(`${usuario}: cliente não encontrado`); continue; }
      const dup = await db.get('SELECT id, nome FROM flow_clientes WHERE lower(usuario)=lower(?) AND id<>?', [usuario, cid]); if (dup) { r.erros.push(`${usuario}: esse usuário já está com ${dup.nome}`); continue; }
      const o = { usuario, reconhecido: true }; const sa = k.senha_iptv ? decifrar(k.senha_iptv) : ''; const mudou = { usuario: k.usuario !== usuario, senha: !!senha && senha !== sa, venc: !!venc && venc !== vISO(k.vencimento) };
      if (senha) o.senha_iptv = cifrar(senha); if (venc) o.vencimento = venc; if (nome && !k.nome) o.nome = nome;
      if (w && w !== k.whatsapp) { const dw = await db.get('SELECT nome FROM flow_clientes WHERE whatsapp=? AND id<>?', [w, cid]); if (dw) r.erros.push(`${usuario}: o WhatsApp ${w} já é de ${dw.nome} (não troquei)`); else o.whatsapp = w; }
      const ks = Object.keys(o); await db.run(`UPDATE flow_clientes SET ${ks.map((x) => x + '=?').join(', ')} WHERE id=?`, [...ks.map((x) => o[x]), cid]); r.atualizados++;
      if (avisar && (mudou.usuario || mudou.senha)) { await msgCli(cid, '🔐 Seus dados de acesso foram atualizados', `Usuário: ${usuario}\nSenha: ${senha || sa || '—'}${venc ? `\nVence em: ${dataBR(venc)}` : ''}\n\nSe o app da TV pedir, entre de novo com estes dados.`); r.avisados++; }
      else if (avisar && mudou.venc) { await msgCli(cid, '📅 Seu vencimento foi atualizado', `Agora o seu plano vence em ${dataBR(venc)}.`); r.avisados++; }
    }
    await auditar(req, 'Flow: sincronizou com o painel IPTV', `${r.atualizados} cliente(s) · ${r.base} na base · ${r.avisados} avisado(s)`); res.json(r);
  }));
  // o caminho de volta: quem se cadastrou no app e ainda não tem conta no painel oficial (para copiar e criar lá)
  app.get('/api/admin/flow/sincronizar/sem-conta', auth, h(async (req, res) => {
    adm(req); const l = await db.all("SELECT id, nome, whatsapp, usuario, criado_em FROM flow_clientes WHERE ativo AND (usuario IS NULL OR NOT reconhecido) ORDER BY criado_em DESC LIMIT 100");
    res.json({ itens: l.map((k) => ({ id: k.id, nome: k.nome, whatsapp: k.whatsapp, usuario: k.usuario, criado_em: k.criado_em, sugestao: (String(k.nome || 'cliente').normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase().slice(0, 10) || 'cliente') + String(k.whatsapp || '').slice(-4) })) });
  }));

  app.post('/api/admin/flow/base', auth, h(async (req, res) => {
    adm(req); const linhas = String((req.body || {}).texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 3000); let n = 0; const erros = [];
    for (const l of linhas) {
      if (l.includes(';')) { const c = l.split(';').map((x) => x.trim()); const usuario = c[0]; if (!usuario || /\s/.test(usuario)) { erros.push(l); continue; }
        const dd = c[2] || ''; let venc = null; if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(dd)) { const [a1, b1, c1] = dd.split('/'); venc = `${c1.length === 2 ? '20' + c1 : c1}-${b1.padStart(2, '0')}-${a1.padStart(2, '0')}`; } else if (/^\d{4}-\d{2}-\d{2}$/.test(dd)) venc = dd;
        await db.run(`INSERT INTO flow_base (usuario, senha, nome, vencimento, whatsapp, obs) VALUES (?,?,?,?,?,?) ON CONFLICT (lower(usuario)) DO UPDATE SET senha=COALESCE(EXCLUDED.senha, flow_base.senha), nome=COALESCE(EXCLUDED.nome, flow_base.nome), vencimento=COALESCE(EXCLUDED.vencimento, flow_base.vencimento), whatsapp=COALESCE(EXCLUDED.whatsapp, flow_base.whatsapp), obs=COALESCE(EXCLUDED.obs, flow_base.obs)`,
          [usuario, c[1] ? cifrar(c[1]) : null, txt(c[3], 80) || null, venc, fone(c[4]) || null, txt(c[5], 300) || null]); n++; continue; }
      const p = l.split(/\s*[;|\t,]\s*|\s{2,}/).map((x) => x.trim()).filter(Boolean); if (!p.length) continue;
      const d = p.find((x) => /^\d{1,2}\/\d{1,2}\/\d{2,4}$|^\d{4}-\d{2}-\d{2}$/.test(x)); let venc = null;
      if (d) { if (d.includes('/')) { const [dd, mm, yy] = d.split('/'); venc = `${yy.length === 2 ? '20' + yy : yy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`; } else venc = d; }
      const w = p.map(fone).find(Boolean); const resto = p.filter((x) => x !== d && fone(x) !== w);
      const usuario = resto[0]; const senha = resto[1] && !/\s/.test(resto[1]) ? resto[1] : null; const nome = resto.slice(senha ? 2 : 1).join(' ') || null;
      if (!usuario || /\s/.test(usuario)) { erros.push(l); continue; }
      await db.run(`INSERT INTO flow_base (usuario, senha, nome, vencimento, whatsapp) VALUES (?,?,?,?,?) ON CONFLICT (lower(usuario)) DO UPDATE SET senha=COALESCE(EXCLUDED.senha, flow_base.senha), nome=COALESCE(EXCLUDED.nome, flow_base.nome), vencimento=COALESCE(EXCLUDED.vencimento, flow_base.vencimento), whatsapp=COALESCE(EXCLUDED.whatsapp, flow_base.whatsapp)`,
        [usuario, senha ? cifrar(senha) : null, nome, venc, w || null]); n++;
    }
    await auditar(req, 'Flow: base de clientes', `${n} linha(s)`); res.json({ ok: true, gravados: n, nao_entendi: erros.slice(0, 20), total: (await db.get('SELECT COUNT(*)::int AS n FROM flow_base')).n });
  }));
  app.get('/api/admin/flow/base', auth, h(async (req, res) => { adm(req); const l = await db.all('SELECT b.*, (SELECT id FROM flow_clientes k WHERE lower(k.usuario)=lower(b.usuario)) AS cliente_id FROM flow_base b ORDER BY b.nome NULLS LAST, b.usuario LIMIT 3000');
    res.json({ itens: l.map((x) => ({ id: x.id, usuario: x.usuario, senha: x.senha ? decifrar(x.senha) : '', nome: x.nome, vencimento: x.vencimento ? (x.vencimento instanceof Date ? x.vencimento.toISOString() : String(x.vencimento)).slice(0, 10) : null, whatsapp: x.whatsapp, obs: x.obs || '', cliente_id: x.cliente_id })) }); }));
  app.delete('/api/admin/flow/base/:id', auth, h(async (req, res) => { adm(req); await db.run('DELETE FROM flow_base WHERE id=?', [Number(req.params.id)]); res.json({ ok: true }); }));
  app.get('/api/admin/flow/indicacao/:codigo', auth, h(async (req, res) => { adm(req); const k = await db.get('SELECT * FROM flow_clientes WHERE codigo=?', [String(req.params.codigo || '').toUpperCase().trim()]); if (!k) throw erro(404, 'Código não existe.');
    const ind = await db.all("SELECT f.id, f.nome, f.usuario, f.criado_em, (SELECT COUNT(*) FROM flow_pedidos p WHERE p.cliente_id=f.id AND p.tipo='renovacao' AND p.status='confirmado' AND COALESCE(p.dados->>'bonus_indicacao','')='')::int AS renovou, EXISTS (SELECT 1 FROM flow_pedidos b WHERE b.dados->>'bonus_indicacao'=f.id::text AND b.status='confirmado') AS bonus_dado FROM flow_clientes f WHERE indicado_por=? ORDER BY f.id DESC", [k.codigo]);
    res.json({ dono: cliPainel(k), indicados: ind }); }));
  app.get('/api/admin/flow/config', auth, h(async (req, res) => { adm(req); res.json(await conf()); }));
  app.put('/api/admin/flow/config', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const v = await conf();
    if ('marca' in b) v.marca = txt(b.marca, 40) || PADRAO.marca; if ('preco_mes' in b) { const p = Number(String(b.preco_mes).replace(',', '.')); if (!(p > 0 && p < 10000)) throw erro(400, 'Preço por mês inválido.'); v.preco_mes = p; }
    if ('precos_ano' in b) { v.precos_ano = {}; for (const [a, p] of Object.entries(b.precos_ano || {})) if (/^20\d\d$/.test(a) && Number(p) > 0) v.precos_ano[a] = Number(p); }
    if ('apps' in b) v.apps = (Array.isArray(b.apps) ? b.apps : []).map((x) => txt(x, 40)).filter(Boolean).slice(0, 16);
    if ('descontos' in b) v.descontos = (Array.isArray(b.descontos) ? b.descontos : []).map((x) => ({ meses: Math.round(Number(x.meses)), desconto: Number(x.desconto) })).filter((x) => x.meses >= 2 && x.meses <= 60 && x.desconto > 0).slice(0, 10);
    if ('contato_whatsapp' in b) v.contato_whatsapp = so(b.contato_whatsapp).slice(-11);
    if ('pix' in b) { const p = b.pix || {}; let n = { chave: '', tipo: '' }; if (p.chave) { n = Pix.chaveNormal(p.chave, p.tipo || ''); const ok = n.tipo === 'email' ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(n.chave) : n.tipo === 'telefone' ? /^\+55[1-9]{2}9?\d{8}$/.test(n.chave) : n.tipo === 'cpf' ? /^\d{11}$/.test(n.chave) : n.tipo === 'cnpj' ? /^\d{14}$/.test(n.chave) : n.tipo === 'aleatoria';
      if (!ok) throw erro(400, 'Chave Pix inválida. Use e-mail, celular com DDD, CPF, CNPJ ou a chave aleatória.'); } v.pix = { chave: n.chave, tipo: n.tipo, nome: txt(p.nome, 25) || 'FLOW CONNECTION', cidade: txt(p.cidade, 15) || 'SAO PAULO' }; }
    if ('mensagem' in b) v.mensagem = String(b.mensagem || '').slice(0, 2000) || PADRAO.mensagem;
    for (const k of ['logo', 'personagem']) if (k in b) v[k] = Number(b[k]) || null;
    if ('vitrine' in b) v.vitrine = (Array.isArray(b.vitrine) ? b.vitrine : []).map((x) => txt(x, 40)).filter(Boolean).slice(0, 24);
    if ('mostrar_adulto' in b) v.mostrar_adulto = !!b.mostrar_adulto;
    if ('teste_horas' in b) v.teste_horas = Math.max(1, Math.min(72, Math.round(Number(b.teste_horas) || 4)));
    if ('lembrete' in b) v.lembrete = String(b.lembrete || '').slice(0, 800) || PADRAO.lembrete;
    if ('painel_iptv_url' in b) { const u = String(b.painel_iptv_url || '').trim(); if (u && !/^https:\/\/[^\s]{4,300}$/.test(u)) throw erro(400, 'Endereço do painel IPTV inválido (comece com https://).'); v.painel_iptv_url = u; }
    // (v5.8.1) 🤝 empresas parceiras: só a logo e o nome (não clicável), passando no app/site do cliente
    if ('parceiros' in b) v.parceiros = (Array.isArray(b.parceiros) ? b.parceiros : []).map((x) => ({ img: Math.round(Number(x && x.img)) || null, nome: txt(x && x.nome, 40) || '' })).filter((x) => x.img).slice(0, 80);
    if ('parc' in b) { const o = b.parc || {}; v.parc = { cor: o.cor === 'cinza' ? 'cinza' : 'colorido', forma: ['quadrado', 'retangulo', 'redondo'].includes(o.forma) ? o.forma : 'quadrado', tamanho: Math.max(36, Math.min(140, Math.round(Number(o.tamanho) || 64))),
      velocidade: ['devagar', 'normal', 'rapido'].includes(o.velocidade) ? o.velocidade : 'devagar', entrada: o.entrada !== false, fundo: o.fundo !== false, conta: o.conta !== false, nomes: o.nomes !== false }; }
    if ('modelos' in b) { const m = {}; for (const t of PADRAO.tipos) { const x = String((b.modelos || {})[t] || '').slice(0, 6000); m[t] = x.trim() ? x : PADRAO.modelos[t]; } v.modelos = m; }   // (v5.8.35)
    if ('logos_app' in b) { const o = { ...(v.logos_app || {}) }; for (const [t, id] of Object.entries(b.logos_app || {})) { if (!/^[a-z0-9-]{2,30}$/.test(t)) continue; const n = Math.round(Number(id)); if (n > 0) o[t] = n; else delete o[t]; } v.logos_app = o; }   // (v5.8.45)
    if ('logos_tipo' in b) { const o = { ...(v.logos_tipo || {}) }; for (const [t, id] of Object.entries(b.logos_tipo || {})) { if (!PADRAO.tipos.includes(t)) continue; const n = Math.round(Number(id)); if (n > 0) o[t] = n; else delete o[t]; } v.logos_tipo = o; }   // (v5.8.44)
    if ('fotos_tipo' in b) { const o = { ...(v.fotos_tipo || {}) }; for (const [t, id] of Object.entries(b.fotos_tipo || {})) { if (!PADRAO.tipos.includes(t)) continue; const n = Math.round(Number(id)); if (n > 0) o[t] = n; else delete o[t]; } v.fotos_tipo = o; }   // (v5.8.42)
    if ('instalar' in b) { const o = b.instalar || {}; const cod = (x, d) => (/^\d{3,10}$/.test(String(x || '').trim()) ? String(x).trim() : d);   // (v5.8.39)
      const url = (x, d) => (/^https?:\/\/[^\s<>"']{3,300}$/i.test(String(x || '').trim()) ? String(x).trim() : d); const at = { ...PADRAO.instalar, ...(v.instalar || {}) };
      v.instalar = { downloader_iptv: cod(o.downloader_iptv, PADRAO.instalar.downloader_iptv), app_iptv: txt(o.app_iptv, 40) || PADRAO.instalar.app_iptv, downloader: cod(o.downloader, PADRAO.instalar.downloader), app: txt(o.app, 40) || PADRAO.instalar.app, lotus: cod(o.lotus, PADRAO.instalar.lotus),
        ibo: 'ibo' in o ? cod(o.ibo, PADRAO.instalar.ibo) : at.ibo, dns: 'dns' in o ? url(o.dns, PADRAO.instalar.dns) : at.dns, ativacao: 'ativacao' in o ? url(o.ativacao, PADRAO.instalar.ativacao) : at.ativacao,
        bolt_provedor: 'bolt_provedor' in o ? (txt(o.bolt_provedor, 40) || PADRAO.instalar.bolt_provedor) : at.bolt_provedor, bolt_link: 'bolt_link' in o ? url(o.bolt_link, PADRAO.instalar.bolt_link) : at.bolt_link }; }   // (v5.8.45)
    if ('indicacao_meses' in b) v.indicacao_meses = Math.max(0, Math.min(12, Math.round(Number(b.indicacao_meses) || 0)));
    await salvarCfg('flow', v); res.json(v);
  }));
  c.authFlow = authFlow;   // (v5.8.22) o módulo flow-extra usa o mesmo login do cliente
};
