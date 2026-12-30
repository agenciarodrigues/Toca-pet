// ======================================================================
// (v5.8.2) 🔔 AVISOS NO CELULAR DO ADMINISTRADOR — notificação de verdade, que desce na tela, mesmo com o painel fechado.
//  Usa o app grátis "ntfy" (Play Store / App Store). O painel gera um "canal" secreto; você assina esse canal no ntfy e pronto.
//  Chega aviso de: Flow (cadastro, teste grátis, renovação, comprovante, "já paguei", esqueci, conta para conferir)
//  e da Pata & Lar (cliente novo, pedido de cuidado, comprovante, mensagem, avaliação, lista de espera, parceria, lojinha).
//  Sem senha de ninguém, sem telefone, sem dado de pagamento: só o primeiro nome e o que aconteceu.
// ======================================================================
'use strict';
const crypto = require('crypto');

const CATS = {
  flow: 'Flow IPTV (cadastro, teste, renovação, comprovante, já paguei, esqueci)',
  cadastro: 'Pata & Lar: cliente novo',
  pedido: 'Pata & Lar: pedido de cuidado',
  pagamento: 'Pata & Lar: comprovante de pagamento',
  mensagem: 'Pata & Lar: mensagem de cliente',
  avaliacao: 'Pata & Lar: avaliação',
  espera: 'Pata & Lar: lista de espera',
  parceria: 'Pata & Lar: pedido de parceria (pet shop)',
  loja: 'Pata & Lar: pedido na lojinha',
};
const nome1 = (t) => String(t || '').trim().split(/\s+/)[0].slice(0, 30);
const corta = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const MESES = (n) => { n = Number(n) || 0; const a = Math.floor(n / 12), m = n % 12; return [a ? `${a} ${a > 1 ? 'anos' : 'ano'}` : '', m ? `${m} ${m > 1 ? 'meses' : 'mês'}` : ''].filter(Boolean).join(' e '); };

module.exports = function ({ app, db, h, erro, txt, cfg, salvarCfg, cifrar, decifrar, autenticar, AvisosFim }) {
  const auth = autenticar('equipe');
  const adm = (req) => { if (!(req.usuario && req.usuario.papel === 'dono')) throw erro(403, 'Só o perfil Administrador mexe nos avisos.'); };
  const conf = async () => { const v = (await cfg('avisos_admin')) || {}; return { ligado: true, servidor: 'https://ntfy.sh', cats: {}, ...v, cats: { ...Object.fromEntries(Object.keys(CATS).map((k) => [k, true])), ...(v.cats || {}) } }; };
  const topicoDe = (C) => { try { return C.topico ? decifrar(C.topico) : null; } catch (e) { return null; } };
  const freio = new Map();

  // envia (nunca derruba o pedido do cliente se o aviso falhar)
  async function avisarAdmin(cat, titulo, texto, opc) {
    try {
      const C = await conf(); const t = topicoDe(C); if (!C.ligado || !t || C.cats[cat] === false) return false;
      const k = (opc && opc.freio) || ''; if (k) { const ult = freio.get(k) || 0; if (Date.now() - ult < 120e3) return false; freio.set(k, Date.now()); if (freio.size > 2000) freio.clear(); }
      const base = String(process.env.NTFY_URL || C.servidor || 'https://ntfy.sh').replace(/\/+$/, '');
      const r = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ topic: t, title: corta(titulo, 120), message: corta(texto || '', 400), priority: cat === 'flow' ? 5 : 4, tags: [cat === 'flow' ? 'tv' : 'dog'] }) });
      return r.ok;
    } catch (e) { return false; }
  }

  // gancho: depois que a resposta sai com sucesso, avisa (não atrasa nada para o cliente)
  const ROTAS = [
    [/^\/api\/flow\/cadastro$/, (q) => ['flow', '📺 Flow: novo cadastro', `${nome1(q.body.nome)} criou a conta no app Flow.`]],
    [/^\/api\/flow\/teste$/, (q) => ['flow', '🎁 Flow: pedido de TESTE GRÁTIS', `${nome1(q.body.nome)} quer testar${q.body.app ? ' no ' + corta(q.body.app, 30) : ''}. Responda em Flow IPTV › Esqueci / teste.`]],
    [/^\/api\/flow\/esqueci$/, (q) => ['flow', '🔑 Flow: pedido de "esqueci"', `${nome1(q.body.nome) || 'Um cliente'} esqueceu ${({ usuario: 'o usuário do IPTV', senha_iptv: 'a senha do IPTV', senha_app: 'a senha do app' })[q.body.oque] || 'o acesso'}.`]],
    [/^\/api\/flow\/renovar$/, (q) => ['flow', q.body.paguei ? '✅ Flow: cliente disse que JÁ PAGOU' : '🔄 Flow: pedido de renovação', `${nome1(q.flow && q.flow.nome)} · ${MESES(q.body.meses)}${q.body.paguei ? ' · confira e confirme no painel' : ' · aguardando o Pix'}.`]],
    [/^\/api\/flow\/pedidos\/\d+\/comprovante$/, (q) => ['flow', '📎 Flow: comprovante enviado', `${nome1(q.flow && q.flow.nome)} mandou o comprovante. Confira e toque em OK.`]],
    [/^\/api\/flow\/pedidos\/\d+\/paguei$/, (q) => ['flow', '✅ Flow: cliente disse que JÁ PAGOU', `${nome1(q.flow && q.flow.nome)} avisou que pagou. Confira e confirme.`]],
    [/^\/api\/flow\/ligar$/, (q, j) => (j && j.reconhecido === false ? ['flow', '⚠️ Flow: conta para conferir', `${nome1(q.flow && q.flow.nome)} ligou o usuário ${corta(q.body.usuario, 30)}. Confira no seu painel IPTV.`] : null)],
    [/^\/api\/cliente\/cadastro$/, (q) => ['cadastro', '🐾 Cliente novo na Pata & Lar', `${nome1(q.body.nome)} criou a conta no site.`]],
    [/^\/api\/cliente\/contratar$/, (q) => ['pedido', '📅 Pedido de cuidado novo', `${nome1(q.usuario && q.usuario.nome)} pediu um cuidado. Abra Pedidos no painel.`]],
    [/^\/api\/cliente\/contratos\/\d+\/cancelar$/, (q) => ['pedido', '❌ Cliente cancelou um cuidado', `${nome1(q.usuario && q.usuario.nome)} cancelou um cuidado. Veja em Pedidos/Agenda no painel.`]],   // (v5.8.4c)
    [/^\/api\/cliente\/pagamentos\/\d+\/comprovante$/, (q) => ['pagamento', '🧾 Comprovante de pagamento', `${nome1(q.usuario && q.usuario.nome)} enviou o comprovante.`]],
    [/^\/api\/cliente\/mensagens$/, (q) => ['mensagem', `💬 Mensagem de ${nome1(q.usuario && q.usuario.nome)}`, corta(q.body.texto || '📷 Foto', 140), { freio: 'msg:' + (q.usuario && q.usuario.id) }]],
    [/^\/api\/cliente\/esqueci$/, () => ['mensagem', '🔑 Pata & Lar: cliente esqueceu a senha', 'Veja em Conversas no painel.']],
    [/^\/api\/cliente\/avaliacoes$/, (q) => ['avaliacao', `⭐ Avaliação nova (${Number(q.body.nota) || '?'} estrelas)`, `${nome1(q.usuario && q.usuario.nome)}: ${corta(q.body.texto || '', 120)}`]],
    [/^\/api\/publico\/espera$/, (q) => ['espera', '⏳ Lista de espera', `${nome1(q.body.nome)}${q.body.bairro ? ' · ' + corta(q.body.bairro, 40) : ''} quer ser atendido.`]],
    [/^\/api\/publico\/parceria$/, (q) => ['parceria', '🏪 Pedido de parceria', `${corta(q.body.nome, 60)} quer ser parceiro.`]],
    [/^\/api\/cliente\/loja\/pedido$/, (q) => ['loja', '🛍️ Pedido na lojinha', `${nome1(q.usuario && q.usuario.nome)} fez um pedido.`]],
  ];
  AvisosFim.f = (req, res, corpo) => {
    if (req.method !== 'POST' || res.statusCode >= 400) return;
    const r = ROTAS.find(([re]) => re.test(req.path)); if (!r) return;
    const q = { body: req.body || {}, flow: req.flow, usuario: req.usuario };
    if (q.body.empresa_url) return;   // robô (campo escondido do formulário)
    let a = null; try { a = r[1](q, corpo); } catch (e) { a = null; } if (!a) return;
    avisarAdmin(a[0], a[1], a[2], a[3]);
  };

  // ---------------- painel (Administrador)
  app.get('/api/admin/avisos-celular', auth, h(async (req, res) => { adm(req); const C = await conf(); res.json({ ligado: C.ligado, servidor: C.servidor, topico: topicoDe(C), cats: C.cats, nomes: CATS }); }));
  app.post('/api/admin/avisos-celular/gerar', auth, h(async (req, res) => {
    adm(req); const C = await conf(); const t = 'patalar-flow-' + crypto.randomBytes(12).toString('base64url').replace(/[^A-Za-z0-9]/g, '').toLowerCase().slice(0, 16);
    C.topico = cifrar(t); await salvarCfg('avisos_admin', C); res.json({ topico: t });
  }));
  app.put('/api/admin/avisos-celular', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const C = await conf();
    if ('ligado' in b) C.ligado = !!b.ligado;
    if ('cats' in b) for (const k of Object.keys(CATS)) if (k in (b.cats || {})) C.cats[k] = !!b.cats[k];
    if ('servidor' in b) { const s = String(b.servidor || '').trim().replace(/\/+$/, ''); if (s && !/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(s)) throw erro(400, 'Servidor inválido (ex.: https://ntfy.sh).'); C.servidor = s || 'https://ntfy.sh'; }
    await salvarCfg('avisos_admin', C); res.json({ ok: true });
  }));
  app.post('/api/admin/avisos-celular/teste', auth, h(async (req, res) => {
    adm(req); const C = await conf(); if (!topicoDe(C)) throw erro(400, 'Primeiro gere o seu canal.');
    const ok = await avisarAdmin('flow', '🔔 Avisos ligados!', 'É assim que chegam os avisos da Flow e da Pata & Lar no seu celular.');
    if (!ok) throw erro(502, 'Não consegui enviar agora. Confira se os avisos estão ligados e tente de novo.'); res.json({ ok: true });
  }));
  return { avisarAdmin };
};
