// ======================================================================
// v2: 🛍️ Lojinha · 🐾 Patinhas (fidelidade) · 🎟️ cupons · 💉 vacinas · 🎂 aniversários · 🤝 indicação · 🎨 aparência
// ======================================================================
'use strict';
const crypto = require('crypto');

module.exports = function (c) {
  const { app, db, h, erro, txt, cfg, salvarCfg, autenticar, guardarArquivo, cobrancaPix, auditar, Precos } = c;
  const authC = autenticar('cliente'), authE = autenticar('equipe');
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const hoje = () => Precos.iso(new Date(Date.now() - 3 * 3600000));
  const notificar = (cliente_id, titulo, texto, link) => c.avisar(cliente_id, titulo, texto, link);
  const codigo = (pref) => pref + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();

  // ------------------------------------------------ patinhas
  async function saldo(cliente_id) { return Number((await db.get('SELECT COALESCE(SUM(pontos),0) AS s FROM patinhas WHERE cliente_id=?', [cliente_id])).s); }
  async function darPatinhas(cliente_id, pontos, motivo, ref) {
    const F = await cfg('fidelidade'); if (!F.ativa || !pontos) return 0;
    const r = await db.run('INSERT INTO patinhas (cliente_id, pontos, motivo, ref) VALUES (?,?,?,?) ON CONFLICT (ref) WHERE ref IS NOT NULL DO NOTHING', [cliente_id, Math.round(pontos), motivo, ref || null]);
    if (r.linhas && pontos > 0) notificar(cliente_id, `+${Math.round(pontos)} ${F.nome} 🐾`, motivo, '#/area/patinhas');
    return r.linhas;
  }
  c.darPatinhas = darPatinhas; c.saldoPatinhas = saldo;

  // ------------------------------------------------ cashback: % do plano (ou da lojinha) + bônus do nível, pago em patinhas
  const vp = (F) => Math.max(0.01, Number(F.valor_patinha) || 0.1);
  async function pedidosPagos(cliente_id) { return Number((await db.get("SELECT COUNT(*) AS n FROM pagamentos WHERE cliente_id=? AND status='pago' AND valor > 0 AND COALESCE(pago_em, criado_em) > NOW() - INTERVAL '12 months'", [cliente_id])).n); }
  function nivelDe(F, n) { const ns = (F.niveis || []).slice().sort((a, b) => Number(a.pedidos) - Number(b.pedidos)); let at = ns[0] || { id: 'bronze', nome: 'Bronze', pedidos: 0, bonus: 0 }; let prox = null;
    for (const x of ns) { if (n >= Number(x.pedidos)) at = x; else { prox = x; break; } } return { atual: at, proximo: prox, pedidos: n, faltam: prox ? Number(prox.pedidos) - n : 0 }; }
  async function nivelCliente(cliente_id) { const F = await cfg('fidelidade'); return nivelDe(F, await pedidosPagos(cliente_id)); }
  // (v5.6) patinhas por PONTOS FIXOS: cuidado contratado = por_contratacao; compra na lojinha = por_compra_loja (sem % e sem bônus de nível)
  const ptsFixos = (F, onde) => Math.max(0, Math.round(Number(onde === 'loja' ? F.por_compra_loja : F.por_contratacao) || 0));
  function ganhoFixo(F, onde) { const pts = ptsFixos(F, onde); return { pct: 0, bonus: 0, patinhas: pts, valor: r2(pts * vp(F)) }; }
  // (v5.6) ao chegar num nível novo: bônus fixo de patinhas, uma vez só
  async function bonusNivel(cliente_id) { const F = await cfg('fidelidade'); const nv = await nivelCliente(cliente_id);
    for (const x of (F.niveis || [])) if (Number(x.patinhas) > 0 && nv.pedidos >= Number(x.pedidos) && Number(x.pedidos) > 0)
      await darPatinhas(cliente_id, Number(x.patinhas), `Você chegou ao nível ${x.nome}! 🏅`, `nivel:${cliente_id}:${x.id}`); }
  c.cashbackPrevisto = async function (cliente_id, plano, valor) { const F = await cfg('fidelidade'); if (!F.ativa) return null; const nv = await nivelCliente(cliente_id);
    return { ...ganhoFixo(F, 'cuidado'), nivel: nv.atual.nome }; };
  c.nivelCliente = nivelCliente;

  // ------------------------------------------------ cupons
  async function validarCupom(codigoTxt, cliente_id, onde, valor) {
    const cod = String(codigoTxt || '').trim().toUpperCase(); if (!cod) return null;
    const cp = await db.get('SELECT *, validade::text AS validade_txt FROM loja_cupons WHERE upper(codigo)=?', [cod]);
    if (!cp || !cp.ativo) throw erro(400, 'Cupom não encontrado ou desligado.');
    if (cp.cliente_id && Number(cp.cliente_id) !== Number(cliente_id)) throw erro(400, 'Este cupom é de outra pessoa.');
    if (cp.validade_txt && cp.validade_txt < hoje()) throw erro(400, 'Este cupom venceu.');
    if (cp.usos_max != null && cp.usos >= cp.usos_max) throw erro(400, 'Este cupom já foi usado.');
    if (cp.onde !== 'tudo' && cp.onde !== onde) throw erro(400, cp.onde === 'loja' ? 'Este cupom vale só na lojinha.' : 'Este cupom vale só nos cuidados.');
    if (Number(valor) < Number(cp.minimo || 0)) throw erro(400, `Este cupom vale para compras a partir de R$ ${Number(cp.minimo).toFixed(2).replace('.', ',')}.`);
    const desc = cp.tipo === 'percentual' ? r2(Number(valor) * Number(cp.valor) / 100) : Math.min(Number(valor), Number(cp.valor));
    return { cupom: cp, desconto: r2(desc) };
  }
  c.validarCupom = validarCupom;
  c.usarCupom = (t, id) => t.run('UPDATE loja_cupons SET usos = usos + 1 WHERE id=?', [id]);

  // ------------------------------------------------ ganchos (chamados pelas outras rotas)
  // pagamento confirmado: pedido da lojinha vira "pago", patinhas da compra e bônus de indicação
  c.aoPagar = async function (p) {
    const F = await cfg('fidelidade');
    if (p.pedido_id) {
      await db.run("UPDATE loja_pedidos SET status='pago', atualizado_em=NOW() WHERE id=? AND status='aguardando_pagamento'", [p.pedido_id]);
      const cb = ganhoFixo(F, 'loja');
      if (cb.patinhas && Number(p.valor) > 0) await darPatinhas(p.cliente_id, cb.patinhas, `Patinhas da compra na lojinha (pedido #${p.pedido_id})`, 'pedido:' + p.pedido_id);
    } else if (p.contrato_id && Number(p.valor) > 0) {
      const cb = ganhoFixo(F, 'cuidado');
      if (cb.patinhas) await darPatinhas(p.cliente_id, cb.patinhas, `Patinhas do cuidado contratado (pedido #${p.contrato_id})`, 'ctr:' + p.contrato_id);   // uma vez por contratação
    }
    if (Number(p.valor) > 0) await bonusNivel(p.cliente_id);
    const cli = await db.get('SELECT id, nome, indicado_por FROM clientes WHERE id=?', [p.cliente_id]);
    if (cli && cli.indicado_por) {
      const pagos = Number((await db.get("SELECT COUNT(*) AS n FROM pagamentos WHERE cliente_id=? AND status='pago'", [cli.id])).n);
      if (pagos === 1) {
        await darPatinhas(cli.indicado_por, F.bonus_indicacao, `${cli.nome.split(' ')[0]} veio pela sua indicação 💛`, 'indic:' + cli.id);
        await darPatinhas(cli.id, F.bonus_indicacao, 'Bônus de boas-vindas por indicação', 'indicado:' + cli.id);
      }
    }
  };
  c.aoCancelarPagamento = async function (p) {
    if (!p.pedido_id) return;
    const ped = await db.get('SELECT * FROM loja_pedidos WHERE id=?', [p.pedido_id]);
    if (!ped || ped.status === 'cancelado') return;
    await db.tx(async (t) => {
      await t.run("UPDATE loja_pedidos SET status='cancelado', atualizado_em=NOW() WHERE id=?", [ped.id]);
      if (Number(ped.patinhas_usadas) > 0) await t.run('INSERT INTO patinhas (cliente_id, pontos, motivo, ref) VALUES (?,?,?,?) ON CONFLICT (ref) WHERE ref IS NOT NULL DO NOTHING', [ped.cliente_id, Number(ped.patinhas_usadas), `Cashback devolvido (pedido #${ped.id} cancelado)`, 'devolve:' + ped.id]);
      const ganho = await t.get('SELECT pontos FROM patinhas WHERE ref=?', ['pedido:' + ped.id]);
      if (ganho && ganho.pontos > 0) await t.run('INSERT INTO patinhas (cliente_id, pontos, motivo, ref) VALUES (?,?,?,?) ON CONFLICT (ref) WHERE ref IS NOT NULL DO NOTHING', [ped.cliente_id, -ganho.pontos, `Cashback retirado (pedido #${ped.id} cancelado)`, 'retira:' + ped.id]);
      for (const it of ped.itens || []) await t.run('UPDATE loja_produtos SET estoque = CASE WHEN estoque IS NULL THEN NULL ELSE estoque + ? END, vendidos = GREATEST(0, vendidos - ?) WHERE id=?', [it.qtd, it.qtd, it.id]);
    });
  };
  c.aoConcluirVisita = async function (v) {
    const F = await cfg('fidelidade');
    await darPatinhas(v.cliente_id, F.por_visita, 'Visita feita ' + String(v.data).slice(0, 10).split('-').reverse().join('/'), 'visita:' + v.id);
  };

  // ------------------------------------------------ rotina diária: vacinas e aniversários
  c.rotinaDiaria = async function () {
    const d = hoje(); const F = await cfg('fidelidade');
    const vac = await db.all(`SELECT v.id, v.nome, v.proxima::text AS proxima, p.nome AS pet, p.cliente_id FROM pet_vacinas v JOIN pets p ON p.id=v.pet_id
      WHERE p.ativo AND NOT v.avisado AND v.proxima IS NOT NULL AND v.proxima <= ?::date + 7`, [d]);
    for (const x of vac) { await notificar(x.cliente_id, `💉 Vacina de ${x.pet} chegando`, `${x.nome}: ${x.proxima.split('-').reverse().join('/')}. Quer que lembremos na próxima visita?`, '#/area/pets'); await db.run('UPDATE pet_vacinas SET avisado=TRUE WHERE id=?', [x.id]); }
    const aniv = await db.all("SELECT id, nome, cliente_id FROM pets WHERE ativo AND aniversario IS NOT NULL AND to_char(aniversario, 'MM-DD') = to_char(?::date, 'MM-DD')", [d]);
    // (v5.6) aniversário: só os parabéns (sem brinde, sem pontos extras). Uma vez por ano.
    for (const p of aniv) {
      const r = await db.run("INSERT INTO patinhas (cliente_id, pontos, motivo, ref) VALUES (?, 0, ?, ?) ON CONFLICT (ref) WHERE ref IS NOT NULL DO NOTHING", [p.cliente_id, `Parabéns, ${p.nome}! 🎂`, `aniv:${p.id}:${d.slice(0, 4)}`]);
      if (r.linhas) await notificar(p.cliente_id, `🎂 Hoje é aniversário do ${p.nome}!`, 'A equipe toda manda um abraço. 🐾', '#/area/pets');
    }
  };

  // ------------------------------------------------ dados públicos extras (números do site, vitrine da lojinha)
  c.extrasPublicos = async function () {
    const L = await cfg('loja'); const F = await cfg('fidelidade');
    const n = await db.get(`SELECT (SELECT COUNT(*) FROM visitas WHERE status='feita')::int AS visitas, (SELECT COUNT(*) FROM pets WHERE ativo)::int AS pets,
      (SELECT COALESCE(SUM(jsonb_array_length(fotos)),0) FROM visitas WHERE status='feita')::int AS fotos,
      (SELECT ROUND(AVG(nota)::numeric, 1) FROM avaliacoes)::float AS nota`);
    const vitrine = L.visivel ? await db.all('SELECT id, nome, preco, preco_de, fotos, selo, categoria, especie, aceita_cashback FROM loja_produtos WHERE ativo AND (estoque IS NULL OR estoque > 0) ORDER BY destaque DESC, ordem, id DESC LIMIT 8') : [];
    return { numeros: n, loja: { visivel: !!L.visivel, vendas_abertas: L.vendas_abertas !== false, titulo: L.titulo, subtitulo: L.subtitulo, vitrine }, fidelidade: publicoFid(F) };
  };
  function publicoFid(F) {
    return { ativa: !!F.ativa, nome: F.nome, modelo: 'pontos', por_contratacao: ptsFixos(F, 'cuidado'), por_compra_loja: ptsFixos(F, 'loja'), patinhas_por_real: Math.round(1 / vp(F)), valor_patinha: vp(F), cashback_planos: {}, cashback_loja: 0, uso_max_pct: Number(F.uso_max_pct) || 0, uso_minimo_reais: Number(F.uso_minimo_reais) || 0,
      niveis: (F.niveis || []).map((x) => ({ id: x.id, nome: x.nome, pedidos: Number(x.pedidos), bonus: 0, patinhas: Number(x.patinhas) || 0, cor: x.cor, beneficio: x.beneficio })), bonus_indicacao: Number(F.bonus_indicacao) || 0, por_visita: Number(F.por_visita) || 0,
      resgate_pontos: Number(F.resgate_pontos) || 0, resgate_valor: r2((Number(F.resgate_pontos) || 0) * vp(F)) };
  };

  // ================================================= QR code do site (para panfletos). Leva ao ENDEREÇO do site, não ao nome.
  const QRCode = require('qrcode'); const LogoDupla = require('./logo-dupla');
  async function urlSite() { const G = await cfg('geral'); const u = String(G.site_url || '').trim(); return /^https:\/\/[^\s<>"']+$/i.test(u) ? u : 'https://toca-pet.pages.dev'; }
  app.get('/api/publico/qrcode.png', h(async (req, res) => {
    const tam = Math.min(3000, Math.max(300, Math.round(Number(req.query.tam) || 1600)));
    const buf = await QRCode.toBuffer(await urlSite(), { errorCorrectionLevel: 'H', margin: 4, width: tam, color: { dark: '#2B1B12', light: '#FFFFFF' } });
    res.set('Content-Type', 'image/png'); res.set('Cache-Control', 'no-cache'); res.set('Content-Disposition', 'inline; filename="qrcode-site.png"'); res.send(buf);
  }));
  app.get('/api/publico/qrcode-cartao.svg', h(async (req, res) => {
    const url = await urlSite(); const S = await cfg('site'); const nome = String((S.marca || {}).nome || '').slice(0, 40);
    const x = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const qr = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'H', margin: 0, color: { dark: '#2B1B12', light: '#FFFFFF' } });
    const vb = /viewBox="([^"]+)"/.exec(qr)[1]; const miolo = qr.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    const estilo = (S.marca || {}).estilo_logo || 'dupla';
    const logo = estilo === 'dupla' ? LogoDupla({ fundo: 'branco', estatico: true }).replace('<svg class=', '<svg x="772" y="982" width="256" height="256" class=')
      : '<g transform="translate(795 1060) scale(3.5)"><rect x="-4" y="-2" width="68" height="58" rx="14" fill="#fff"/><path d="M37 18 L46 3 Q48 1 49 4 L52 22 Z" fill="#2B1B12"/><rect x="8" y="13" width="44" height="36" rx="18" fill="#FF8A3D"/><path d="M17 14 C9 11 3 16 4 26 C5 33 9 35 12 31 C14 27 15 22 19 19 Z" fill="#2B1B12"/><ellipse cx="24" cy="30" rx="2.8" ry="3.2" fill="#2B1B12"/><ellipse cx="38" cy="30" rx="2.8" ry="3.2" fill="#2B1B12"/><path d="M28.6 35.2 h4.8 q.9 0 .4 .8 l-2.2 2.4 q-.6.6-1.2 0 l-2.2-2.4 q-.5-.8.4-.8z" fill="#2B1B12"/><circle cx="17" cy="37" r="3" fill="#FFD45C"/><circle cx="45" cy="37" r="3" fill="#FFD45C"/></g>';
    const dom = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    res.set('Content-Type', 'image/svg+xml'); res.set('Cache-Control', 'no-cache');
    res.send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1800 2300" width="1800" height="2300"><rect width="1800" height="2300" fill="#FFF7EC"/><rect x="60" y="60" width="1680" height="2180" rx="90" fill="#fff" stroke="#2B1B12" stroke-width="8"/>
      <text x="900" y="270" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="120" fill="#2B1B12">Aponte a câmera</text>
      <text x="900" y="390" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="78" fill="#6B5444">${nome ? 'e conheça a ' + x(nome) : 'e conheça o nosso site'}</text>
      <svg x="270" y="480" width="1260" height="1260" viewBox="${vb}" shape-rendering="crispEdges">${miolo}</svg>${logo}
      <rect x="${900 - Math.max(380, dom.length * 24)}" y="1880" width="${2 * Math.max(380, dom.length * 24)}" height="150" rx="75" fill="#FF8A3D"/>
      <text x="900" y="1980" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="72" fill="#2B1B12">${x(dom)}</text></svg>`);
  }));

  // ================================================= LOJINHA — cliente / público
  app.get('/api/publico/loja', h(async (req, res) => {
    const L = await cfg('loja'); if (!L.visivel) return res.json({ visivel: false });
    const produtos = await db.all('SELECT id, nome, descricao, preco, preco_de, categoria, especie, fotos, estoque, destaque, selo, aceita_cashback, vendidos, criado_em, prazo_dias FROM loja_produtos WHERE ativo ORDER BY destaque DESC, ordem, id DESC');
    const F = await cfg('fidelidade');
    res.json({ visivel: true, vendas_abertas: L.vendas_abertas !== false, aviso_fechada: L.aviso_fechada, titulo: L.titulo, subtitulo: L.subtitulo, banner: L.banner, categorias: L.categorias,
      entrega: { na_visita: !!L.entrega_na_visita, retirar: false, endereco: !!L.entrega_endereco, taxa: Number(L.taxa_entrega || 0) }, pedido_minimo: Number(L.pedido_minimo || 0), produtos, cashback: F.ativa ? publicoFid(F) : null });
  }));
  async function montarCarrinho(b, clienteId) {
    const L = await cfg('loja');
    if (!L.visivel) throw erro(400, 'A lojinha está fechada.'); if (L.vendas_abertas === false) throw erro(400, L.aviso_fechada || 'As compras estão fechadas no momento.');
    const itensIn = (Array.isArray(b.itens) ? b.itens : []).map((x) => ({ id: Number(x.id), qtd: Math.max(1, Math.min(50, Math.round(Number(x.qtd) || 1))) })).filter((x) => x.id);
    if (!itensIn.length) throw erro(400, 'O carrinho está vazio.');
    if (itensIn.reduce((s, x) => s + x.qtd, 0) > Number(L.max_itens || 20)) throw erro(400, `Máximo de ${L.max_itens || 20} itens por pedido.`);
    const prods = await db.all('SELECT * FROM loja_produtos WHERE id = ANY(?::int[]) AND ativo', [itensIn.map((x) => x.id)]);
    const itens = itensIn.map((x) => { const p = prods.find((y) => y.id === x.id); if (!p) throw erro(400, 'Um produto do carrinho saiu da lojinha. Atualize o carrinho.');
      if (p.estoque != null && p.estoque < x.qtd) throw erro(400, `${p.nome}: só ${p.estoque} em estoque.`); return { id: p.id, nome: p.nome, preco: Number(p.preco), qtd: x.qtd, foto: (p.fotos || [])[0] || null, cb: p.aceita_cashback !== false, custo: p.custo == null ? null : Number(p.custo) + Number(p.frete_custo || 0) }; });
    const subtotal = r2(itens.reduce((s, x) => s + x.preco * x.qtd, 0));
    if (subtotal < Number(L.pedido_minimo || 0)) throw erro(400, `Pedido mínimo: R$ ${Number(L.pedido_minimo).toFixed(2).replace('.', ',')}.`);
    const entregas = { na_visita: !!L.entrega_na_visita, endereco: !!L.entrega_endereco }; // sem retirada: não há endereço de loja nem de casa
    const entrega = entregas[b.entrega] ? b.entrega : Object.keys(entregas).find((k) => entregas[k]) || 'na_visita';
    const taxa = entrega === 'endereco' ? Number(L.taxa_entrega || 0) : 0;
    let cupom = null, desconto = 0;
    if (b.cupom) { const v = await validarCupom(b.cupom, clienteId, 'loja', subtotal); cupom = v.cupom; desconto = v.desconto; }
    // cashback: só ajuda a pagar. Teto = uso_max_pct% dos produtos que aceitam cashback (depois do cupom). Nunca passa de 50%.
    const F = await cfg('fidelidade'); let cb = { saldo: 0, saldo_reais: 0, max: 0, usado: 0, patinhas: 0, ganha: 0, nivel: null };
    if (F.ativa && clienteId) {
      const base = r2(itens.filter((x) => x.cb).reduce((s, x) => s + x.preco * x.qtd, 0) * (subtotal > 0 ? (subtotal - desconto) / subtotal : 0));
      const pct = Math.min(50, Math.max(0, Number(F.uso_max_pct) || 0)); const sal = await saldo(clienteId); const v = vp(F);
      cb.saldo = Math.max(0, sal); cb.saldo_reais = r2(cb.saldo * v); cb.max = Math.floor(base * pct / 100 / v) * v; cb.max = r2(cb.max);
      if (b.usar_cashback && cb.saldo_reais >= Number(F.uso_minimo_reais || 0)) { const usar = Math.min(cb.saldo_reais, cb.max); cb.patinhas = Math.floor(usar / v + 1e-6); cb.usado = r2(cb.patinhas * v); }
      const nv = await nivelCliente(clienteId); cb.nivel = nv.atual.nome;
      cb.ganha = Math.max(0, subtotal - desconto - cb.usado + taxa) > 0 ? ptsFixos(F, 'loja') : 0;
    }
    return { itens, subtotal, taxa, desconto, cashback: cb, total: r2(Math.max(0, subtotal - desconto - cb.usado + taxa)), entrega, cupom };
  }
  app.post('/api/cliente/loja/carrinho', authC, h(async (req, res) => { const m = await montarCarrinho(req.body || {}, req.usuario.id); res.json({ ...m, cupom: m.cupom ? m.cupom.codigo : null }); }));
  app.post('/api/cliente/loja/pedido', authC, h(async (req, res) => {
    const m = await montarCarrinho(req.body || {}, req.usuario.id);
    const r = await db.tx(async (t) => {
      for (const it of m.itens) { const u = await t.run('UPDATE loja_produtos SET estoque = CASE WHEN estoque IS NULL THEN NULL ELSE estoque - ? END, vendidos = vendidos + ? WHERE id=? AND (estoque IS NULL OR estoque >= ?)', [it.qtd, it.qtd, it.id, it.qtd]);
        if (!u.rowCount) throw erro(409, `${it.nome} acabou agora. Atualize o carrinho.`); }
      if (m.cashback.patinhas) { await t.run('SELECT id FROM clientes WHERE id=? FOR UPDATE', [req.usuario.id]);
        const s2 = Number((await t.get('SELECT COALESCE(SUM(pontos),0) AS s FROM patinhas WHERE cliente_id=?', [req.usuario.id])).s); if (s2 < m.cashback.patinhas) throw erro(409, 'Seu saldo de patinhas mudou. Atualize o carrinho.'); }
      // (v4) custo do fornecedor fica só no painel (o cliente nunca vê): serve para mostrar o lucro de cada pedido
      const custo = m.itens.some((x) => x.custo != null) ? Math.round(m.itens.reduce((a, x) => a + (x.custo || 0) * x.qtd, 0) * 100) / 100 : null;
      const ped = await t.get('INSERT INTO loja_pedidos (cliente_id, itens, subtotal, desconto, taxa, total, cupom, entrega, obs, status, cashback_usado, patinhas_usadas, custo_total, fornecedor_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *',
        [req.usuario.id, JSON.stringify(m.itens.map(({ cb, custo: _c, ...x }) => x)), m.subtotal, m.desconto, m.taxa, m.total, m.cupom ? m.cupom.codigo : null, m.entrega, txt((req.body || {}).obs, 400), m.total > 0 ? 'aguardando_pagamento' : 'pago', m.cashback.usado, m.cashback.patinhas, custo, null]);
      if (m.cashback.patinhas) await t.run('INSERT INTO patinhas (cliente_id, pontos, motivo, ref) VALUES (?,?,?,?)', [req.usuario.id, -m.cashback.patinhas, `Usou ${m.cashback.patinhas} patinhas de desconto no pedido #${ped.id} da lojinha`, 'usa:' + ped.id]);
      if (m.cupom) await c.usarCupom(t, m.cupom.id);
      const pg = await t.get("INSERT INTO pagamentos (cliente_id, descricao, valor, pedido_id, cupom, desconto, status, pago_em) VALUES (?,?,?,?,?,?,?,?) RETURNING *",
        [req.usuario.id, `Lojinha · pedido #${ped.id} · ${m.itens.reduce((s, x) => s + x.qtd, 0)} item(ns)`, m.total, ped.id, m.cupom ? m.cupom.codigo : null, m.desconto, m.total > 0 ? 'pendente' : 'pago', m.total > 0 ? null : new Date()]);
      await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + pg.id, pg.id]);
      return { pedido: ped, pagamento: { ...pg, txid: 'PET' + pg.id } };
    });
    await auditar(req, 'Fez um pedido na lojinha', `#${r.pedido.id} · R$ ${m.total.toFixed(2)}`);
    res.json({ pedido: r.pedido, pagamento: { ...r.pagamento, ...(r.pagamento.status === 'pendente' ? await cobrancaPix(r.pagamento) : {}) } });
  }));
  app.get('/api/cliente/loja/pedidos', authC, h(async (req, res) => res.json(await db.all('SELECT p.*, (SELECT id FROM pagamentos g WHERE g.pedido_id=p.id ORDER BY id DESC LIMIT 1) AS pagamento_id FROM loja_pedidos p WHERE cliente_id=? ORDER BY id DESC', [req.usuario.id]))));
  app.post('/api/cliente/cupom', authC, h(async (req, res) => { const b = req.body || {}; const v = await validarCupom(b.codigo, req.usuario.id, b.onde === 'cuidado' ? 'cuidado' : 'loja', Number(b.valor) || 0); res.json({ codigo: v.cupom.codigo, desconto: v.desconto, tipo: v.cupom.tipo, valor: Number(v.cupom.valor) }); }));

  // ------------------------------------------------ patinhas — cliente
  app.get('/api/cliente/patinhas', authC, h(async (req, res) => {
    const F = await cfg('fidelidade'); let cli = await db.get('SELECT codigo_indicacao FROM clientes WHERE id=?', [req.usuario.id]);
    if (!cli.codigo_indicacao) { for (let i = 0; i < 5 && !cli.codigo_indicacao; i++) { const cod = codigo('PATA'); await db.run('UPDATE clientes SET codigo_indicacao=? WHERE id=? AND codigo_indicacao IS NULL', [cod, req.usuario.id]).catch(() => {}); cli = await db.get('SELECT codigo_indicacao FROM clientes WHERE id=?', [req.usuario.id]); } }
    const hist = await db.all('SELECT pontos, motivo, criado_em FROM patinhas WHERE cliente_id=? AND pontos <> 0 ORDER BY id DESC LIMIT 60', [req.usuario.id]);
    const cupons = await db.all("SELECT codigo, tipo, valor, onde, validade::text AS validade, usos, usos_max FROM loja_cupons WHERE cliente_id=? AND ativo ORDER BY id DESC", [req.usuario.id]);
    const indicados = Number((await db.get('SELECT COUNT(*) AS n FROM clientes WHERE indicado_por=?', [req.usuario.id])).n);
    const sal = await saldo(req.usuario.id); const nv = await nivelCliente(req.usuario.id);
    res.json({ ativa: !!F.ativa, nome: F.nome, saldo: sal, saldo_reais: r2(Math.max(0, sal) * vp(F)), nivel: nv, regras: publicoFid(F), historico: hist, cupons, codigo: cli.codigo_indicacao, indicados,
      ganho_total: Number((await db.get('SELECT COALESCE(SUM(pontos),0) AS s FROM patinhas WHERE cliente_id=? AND pontos > 0', [req.usuario.id])).s) });
  }));
  app.post('/api/cliente/patinhas/resgatar', authC, h(async (req, res) => {
    const F = await cfg('fidelidade'); if (!F.ativa) throw erro(400, 'O programa de pontos está desligado.');
    const r = await db.tx(async (t) => {
      await t.run('SELECT id FROM clientes WHERE id=? FOR UPDATE', [req.usuario.id]);
      const s = Number((await t.get('SELECT COALESCE(SUM(pontos),0) AS s FROM patinhas WHERE cliente_id=?', [req.usuario.id])).s);
      if (s < Number(F.resgate_pontos)) throw erro(400, `Faltam ${Number(F.resgate_pontos) - s} ${F.nome} para trocar.`);
      const cod = codigo('PATA'); const val = Precos.somaDias(hoje(), Number(F.validade_cupom_dias || 60));
      const cp = await t.get("INSERT INTO loja_cupons (codigo, tipo, valor, onde, validade, usos_max, cliente_id, origem) VALUES (?, 'valor', ?, 'tudo', ?, 1, ?, 'patinhas') RETURNING *", [cod, r2(Number(F.resgate_pontos) * vp(F)), val, req.usuario.id]);
      await t.run('INSERT INTO patinhas (cliente_id, pontos, motivo, ref) VALUES (?,?,?,?)', [req.usuario.id, -Number(F.resgate_pontos), `Trocou por cupom de R$ ${Number(cp.valor).toFixed(2).replace('.', ',')}`, 'resgate:' + cp.id]);
      return cp;
    });
    await auditar(req, 'Trocou patinhas por cupom', r.codigo); res.json({ codigo: r.codigo, valor: Number(r.valor), validade: r.validade });
  }));

  // ------------------------------------------------ vacinas — cliente
  async function petDoCliente(petId, clienteId) { const p = await db.get('SELECT id FROM pets WHERE id=? AND cliente_id=?', [Number(petId), clienteId]); if (!p) throw erro(404, 'Pet não encontrado.'); return p; }
  app.get('/api/cliente/pets/:id/vacinas', authC, h(async (req, res) => { await petDoCliente(req.params.id, req.usuario.id); res.json(await db.all('SELECT id, nome, data::text AS data, proxima::text AS proxima, arquivo FROM pet_vacinas WHERE pet_id=? ORDER BY proxima NULLS LAST, id DESC', [Number(req.params.id)])); }));
  app.post('/api/cliente/pets/:id/vacinas', authC, h(async (req, res) => {
    await petDoCliente(req.params.id, req.usuario.id); const b = req.body || {}; const nome = txt(b.nome, 80); if (!nome) throw erro(400, 'Escreva o nome da vacina.');
    const dt = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? x : null);
    let arq = null; if (b.arquivo) { const a = await db.get("SELECT id FROM arquivos WHERE id=? AND dono_tipo='cliente' AND dono_id=?", [Number(b.arquivo), req.usuario.id]); arq = a && a.id; }
    res.json(await db.get('INSERT INTO pet_vacinas (pet_id, nome, data, proxima, arquivo) VALUES (?,?,?,?,?) RETURNING id', [Number(req.params.id), nome, dt(b.data), dt(b.proxima), arq]));
  }));
  app.delete('/api/cliente/vacinas/:id', authC, h(async (req, res) => {
    await db.run('DELETE FROM pet_vacinas WHERE id=? AND pet_id IN (SELECT id FROM pets WHERE cliente_id=?)', [Number(req.params.id), req.usuario.id]); res.json({ ok: true });
  }));
  app.get('/api/cliente/galeria', authC, h(async (req, res) => {
    res.json(await db.all("SELECT v.id, v.data::text AS data, f.value::int AS foto FROM visitas v, jsonb_array_elements(v.fotos) f WHERE v.cliente_id=? AND v.status='feita' ORDER BY v.data DESC, v.id DESC LIMIT 120", [req.usuario.id]));
  }));

  // ================================================= PAINEL — lojinha
  function fornecedorDoLink(u) {
    const h2 = (/^https?:\/\/([^/]+)/i.exec(u || '') || [])[1] || ''; if (!h2) return 'proprio';
    if (/shopee/i.test(h2)) return 'shopee'; if (/mercadoli[vb]re|mlb|mercadolivre/i.test(h2)) return 'mercadolivre'; if (/amazon|amzn/i.test(h2)) return 'amazon';
    if (/aliexpress/i.test(h2)) return 'aliexpress'; if (/magazineluiza|magalu/i.test(h2)) return 'magalu'; if (/shein/i.test(h2)) return 'shein'; if (/temu/i.test(h2)) return 'temu'; return 'outro';
  }
  app.get('/api/admin/loja/produtos', authE, h(async (req, res) => res.json(await db.all('SELECT * FROM loja_produtos ORDER BY ativo DESC, destaque DESC, ordem, id DESC'))));
  function limparProduto(b) {
    const num = (x) => (x === '' || x == null ? null : Number(String(x).replace(/\./g, '').replace(',', '.')));
    const o = { nome: txt(b.nome, 90), descricao: txt(b.descricao, 1200), preco: num(b.preco), preco_de: num(b.preco_de), categoria: txt(b.categoria, 40),
      especie: ['cao', 'gato', 'ambos'].includes(b.especie) ? b.especie : 'ambos', fotos: JSON.stringify((Array.isArray(b.fotos) ? b.fotos : []).map(Number).filter(Boolean).slice(0, 6)),
      estoque: b.estoque === '' || b.estoque == null ? null : Math.max(0, Math.round(Number(b.estoque) || 0)), ativo: b.ativo !== false, destaque: !!b.destaque, selo: txt(b.selo, 24), ordem: Math.round(Number(b.ordem) || 0), aceita_cashback: b.aceita_cashback !== false };
    // (v4) produto de fornecedor (Shopee, Mercado Livre, Amazon…): link, custo, frete e prazo. Você compra lá quando o cliente paga aqui.
    const link = String(b.fornecedor_link || '').trim();
    if (link && !/^https:\/\/[^\s<>"']+$/i.test(link)) throw erro(400, 'Link do fornecedor: cole o endereço completo, começando com https://');
    o.fornecedor_link = link || null;
    o.fornecedor = ['shopee', 'mercadolivre', 'amazon', 'aliexpress', 'magalu', 'shein', 'temu', 'outro', 'proprio'].includes(b.fornecedor) ? b.fornecedor : fornecedorDoLink(link);
    o.custo = num(b.custo); o.frete_custo = num(b.frete_custo); if (o.custo != null && !(o.custo >= 0)) throw erro(400, 'Custo inválido.'); if (o.frete_custo != null && !(o.frete_custo >= 0)) throw erro(400, 'Frete inválido.');
    o.prazo_dias = b.prazo_dias === '' || b.prazo_dias == null ? null : Math.max(0, Math.min(90, Math.round(Number(b.prazo_dias) || 0)));
    if (!o.nome) throw erro(400, 'Escreva o nome do produto.'); if (!(o.preco >= 0)) throw erro(400, 'Preço inválido.');
    if (o.preco_de != null && !(o.preco_de > o.preco)) o.preco_de = null;
    return o;
  }
  app.post('/api/admin/loja/produtos', authE, h(async (req, res) => { const o = limparProduto(req.body || {}); const ks = Object.keys(o);
    const r = await db.get(`INSERT INTO loja_produtos (${ks.join(', ')}) VALUES (${ks.map(() => '?').join(', ')}) RETURNING *`, ks.map((k) => o[k])); await auditar(req, 'Cadastrou produto na lojinha', r.nome); res.json(r); }));
  app.put('/api/admin/loja/produtos/:id', authE, h(async (req, res) => { const o = limparProduto(req.body || {}); const ks = Object.keys(o);
    const r = await db.get(`UPDATE loja_produtos SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=? RETURNING *`, [...ks.map((k) => o[k]), Number(req.params.id)]); if (!r) throw erro(404, 'Produto não encontrado.'); await auditar(req, 'Editou produto da lojinha', r.nome); res.json(r); }));
  app.delete('/api/admin/loja/produtos/:id', authE, h(async (req, res) => {
    const usado = await db.get("SELECT id FROM loja_pedidos WHERE itens @> ?::jsonb LIMIT 1", [JSON.stringify([{ id: Number(req.params.id) }])]);
    if (usado) { await db.run('UPDATE loja_produtos SET ativo=FALSE WHERE id=?', [Number(req.params.id)]); return res.json({ ok: true, desligado: true }); }
    await db.run('DELETE FROM loja_produtos WHERE id=?', [Number(req.params.id)]); res.json({ ok: true });
  }));
  app.get('/api/admin/loja/pedidos', authE, h(async (req, res) => {
    const st = String(req.query.status || ''); const p = []; let onde = '1=1'; if (st) { onde = 'p.status=?'; p.push(st); }
    const l = await db.all(`SELECT p.*, c.nome AS cliente, c.foto AS cliente_foto, c.telefone, c.bairro, (SELECT id FROM pagamentos g WHERE g.pedido_id=p.id ORDER BY id DESC LIMIT 1) AS pagamento_id,
      (SELECT status FROM pagamentos g WHERE g.pedido_id=p.id ORDER BY id DESC LIMIT 1) AS pagamento_status, (SELECT comprovante FROM pagamentos g WHERE g.pedido_id=p.id ORDER BY id DESC LIMIT 1) AS comprovante
      FROM loja_pedidos p JOIN clientes c ON c.id=p.cliente_id WHERE ${onde} ORDER BY CASE p.status WHEN 'pago' THEN 0 WHEN 'separando' THEN 1 WHEN 'aguardando_pagamento' THEN 2 ELSE 3 END, p.id DESC LIMIT 300`, p);
    // (v4) cada item com o link do fornecedor, para comprar lá com um toque
    const ids = [...new Set(l.flatMap((x) => (x.itens || []).map((i) => Number(i.id))))];
    const F = ids.length ? Object.fromEntries((await db.all('SELECT id, fornecedor, fornecedor_link, prazo_dias FROM loja_produtos WHERE id = ANY(?::int[])', [ids])).map((x) => [x.id, x])) : {};
    res.json(l.map((x) => ({ ...x, itens: (x.itens || []).map((i) => ({ ...i, fornecedor: (F[i.id] || {}).fornecedor || null, fornecedor_link: (F[i.id] || {}).fornecedor_link || null })),
      lucro: x.custo_total == null ? null : Math.round((Number(x.total) + Number(x.cashback_usado || 0) - Number(x.taxa || 0) - Number(x.custo_total)) * 100) / 100,
      precisa_comprar: (x.itens || []).some((i) => (F[i.id] || {}).fornecedor_link) })));
  }));
  app.put('/api/admin/loja/pedidos/:id', authE, h(async (req, res) => {
    const ped = await db.get('SELECT * FROM loja_pedidos WHERE id=?', [Number(req.params.id)]); if (!ped) throw erro(404, 'Pedido não encontrado.');
    const st = (req.body || {}).status; const OK = ['aguardando_pagamento', 'pago', 'separando', 'entregue', 'cancelado'];
    // (v4) compra no fornecedor: a comprar → comprado (com rastreio) → chegou
    if ('fornecedor_status' in (req.body || {}) || 'fornecedor_rastreio' in (req.body || {})) {
      const fs = (req.body || {}).fornecedor_status; if (fs != null && !['comprar', 'comprado', 'chegou'].includes(fs)) throw erro(400, 'Situação da compra inválida.');
      await db.run('UPDATE loja_pedidos SET fornecedor_status=COALESCE(?, fornecedor_status), fornecedor_rastreio=COALESCE(?, fornecedor_rastreio), atualizado_em=NOW() WHERE id=?', [fs || null, (req.body || {}).fornecedor_rastreio != null ? txt(req.body.fornecedor_rastreio, 80) : null, ped.id]);
      await auditar(req, 'Compra no fornecedor do pedido #' + ped.id, fs || 'rastreio'); if (!st) return res.json({ ok: true });
    }
    if (!OK.includes(st)) throw erro(400, 'Situação inválida.');
    if (st === 'cancelado') { const pg = await db.get('SELECT * FROM pagamentos WHERE pedido_id=? ORDER BY id DESC LIMIT 1', [ped.id]); if (pg && pg.status !== 'pago') await db.run("UPDATE pagamentos SET status='cancelado' WHERE id=?", [pg.id]); await c.aoCancelarPagamento({ pedido_id: ped.id }); }
    else await db.run('UPDATE loja_pedidos SET status=?, atualizado_em=NOW() WHERE id=?', [st, ped.id]);
    const msg = { separando: ['🛍️ Seu pedido está sendo separado', 'Vai junto na próxima visita (ou como você escolheu).'], entregue: ['🛍️ Pedido entregue!', 'Esperamos que o seu pet ame. 💛'], cancelado: ['Pedido cancelado', 'Fale conosco se tiver dúvida.'] }[st];
    if (msg) notificar(ped.cliente_id, `${msg[0]} (#${ped.id})`, msg[1], '#/loja/pedidos');
    await auditar(req, 'Pedido da lojinha #' + ped.id, ped.status + ' → ' + st); res.json({ ok: true });
  }));
  app.get('/api/admin/loja/resumo', authE, h(async (req, res) => {
    res.json(await db.get(`SELECT (SELECT COUNT(*) FROM loja_pedidos WHERE status IN ('pago','separando'))::int AS para_separar,
      (SELECT COUNT(*) FROM loja_pedidos WHERE status='aguardando_pagamento')::int AS aguardando,
      (SELECT COALESCE(SUM(total),0) FROM loja_pedidos WHERE status IN ('pago','separando','entregue') AND date_trunc('month', criado_em)=date_trunc('month', NOW()))::float AS vendido_mes,
      (SELECT COUNT(*) FROM loja_produtos WHERE ativo)::int AS produtos, (SELECT COUNT(*) FROM loja_produtos WHERE ativo AND estoque IS NOT NULL AND estoque <= 2)::int AS estoque_baixo,
      (SELECT COALESCE(SUM(total + cashback_usado - taxa - custo_total),0) FROM loja_pedidos WHERE custo_total IS NOT NULL AND status IN ('pago','separando','entregue') AND date_trunc('month', criado_em)=date_trunc('month', NOW()))::float AS lucro_mes,
      (SELECT COUNT(*) FROM loja_pedidos p WHERE status IN ('pago','separando') AND COALESCE(fornecedor_status,'comprar')='comprar' AND EXISTS (SELECT 1 FROM loja_produtos x WHERE x.fornecedor_link IS NOT NULL AND p.itens @> jsonb_build_array(jsonb_build_object('id', x.id))))::int AS comprar_fornecedor`));
  }));
  // cupons
  app.get('/api/admin/cupons', authE, h(async (req, res) => res.json(await db.all("SELECT k.*, k.validade::text AS validade, c.nome AS cliente FROM loja_cupons k LEFT JOIN clientes c ON c.id=k.cliente_id ORDER BY k.ativo DESC, k.id DESC LIMIT 300"))));
  app.post('/api/admin/cupons', authE, h(async (req, res) => {
    const b = req.body || {}; const cod = String(b.codigo || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || codigo('PET');
    const valor = Number(String(b.valor || '').replace(',', '.')); if (!(valor > 0)) throw erro(400, 'Valor do desconto inválido.');
    if (b.tipo === 'percentual' && valor > 90) throw erro(400, 'Desconto máximo de 90%.');
    if (await db.get('SELECT id FROM loja_cupons WHERE upper(codigo)=?', [cod])) throw erro(409, 'Já existe um cupom com este código.');
    const r = await db.get('INSERT INTO loja_cupons (codigo, tipo, valor, onde, minimo, validade, usos_max, cliente_id, origem) VALUES (?,?,?,?,?,?,?,?,?) RETURNING *',
      [cod, b.tipo === 'percentual' ? 'percentual' : 'valor', valor, ['tudo', 'loja', 'cuidado'].includes(b.onde) ? b.onde : 'tudo', Number(String(b.minimo || 0).replace(',', '.')) || 0,
        /^\d{4}-\d{2}-\d{2}$/.test(String(b.validade || '')) ? b.validade : null, b.usos_max ? Math.max(1, Number(b.usos_max)) : null, b.cliente_id ? Number(b.cliente_id) : null, 'painel']);
    if (r.cliente_id) notificar(r.cliente_id, '🎟️ Você ganhou um cupom!', `Use o código ${r.codigo}.`, '#/area/patinhas');
    await auditar(req, 'Criou cupom', r.codigo); res.json(r);
  }));
  app.put('/api/admin/cupons/:id', authE, h(async (req, res) => { await db.run('UPDATE loja_cupons SET ativo=? WHERE id=?', [!!(req.body || {}).ativo, Number(req.params.id)]); res.json({ ok: true }); }));
  // patinhas — painel
  app.get('/api/admin/patinhas', authE, h(async (req, res) => {
    res.json(await db.all(`SELECT c.id, c.nome, c.foto, COALESCE(SUM(p.pontos),0)::int AS saldo, COUNT(p.id)::int AS movimentos, (SELECT COUNT(*) FROM clientes x WHERE x.indicado_por=c.id)::int AS indicados
      FROM clientes c LEFT JOIN patinhas p ON p.cliente_id=c.id GROUP BY c.id ORDER BY saldo DESC, c.nome LIMIT 300`).then(async (l) => { const F = await cfg('fidelidade');
      const ns = await db.all("SELECT cliente_id, COUNT(*)::int AS n FROM pagamentos WHERE status='pago' AND valor > 0 AND COALESCE(pago_em, criado_em) > NOW() - INTERVAL '12 months' GROUP BY cliente_id"); const mp = new Map(ns.map((x) => [x.cliente_id, x.n]));
      return l.map((x) => ({ ...x, nivel: nivelDe(F, mp.get(x.id) || 0).atual.nome })); }));
  }));
  app.get('/api/admin/patinhas/:id', authE, h(async (req, res) => res.json({ saldo: await saldo(Number(req.params.id)), nivel: await nivelCliente(Number(req.params.id)), historico: await db.all('SELECT pontos, motivo, criado_em FROM patinhas WHERE cliente_id=? ORDER BY id DESC LIMIT 100', [Number(req.params.id)]) })));
  app.post('/api/admin/patinhas/:id', authE, h(async (req, res) => {
    const b = req.body || {}; const pts = Math.round(Number(b.pontos)); if (!pts) throw erro(400, 'Quantas patinhas?');
    await db.run('INSERT INTO patinhas (cliente_id, pontos, motivo) VALUES (?,?,?)', [Number(req.params.id), pts, txt(b.motivo, 120) || (pts > 0 ? 'Presente da equipe' : 'Ajuste da equipe')]);
    if (pts > 0) notificar(Number(req.params.id), `+${pts} patinhas 🐾`, txt(b.motivo, 120) || 'Presente da equipe', '#/area/patinhas');
    await auditar(req, 'Ajustou patinhas', `cliente #${req.params.id}: ${pts}`); res.json({ ok: true, saldo: await saldo(Number(req.params.id)) });
  }));
  // vacinas e aniversários — painel
  app.get('/api/admin/pets/:id/vacinas', authE, h(async (req, res) => res.json(await db.all('SELECT id, nome, data::text AS data, proxima::text AS proxima, arquivo FROM pet_vacinas WHERE pet_id=? ORDER BY proxima NULLS LAST, id DESC', [Number(req.params.id)]))));
  app.get('/api/admin/lembretes', authE, h(async (req, res) => {
    const d = hoje();
    const vacinas = await db.all(`SELECT v.nome, v.proxima::text AS proxima, p.id AS pet_id, p.nome AS pet, p.especie, p.foto, c.id AS cliente_id, c.nome AS cliente FROM pet_vacinas v JOIN pets p ON p.id=v.pet_id JOIN clientes c ON c.id=p.cliente_id
      WHERE p.ativo AND v.proxima BETWEEN ?::date - 7 AND ?::date + 30 ORDER BY v.proxima LIMIT 30`, [d, d]);
    const todos = await db.all("SELECT p.id, p.nome, p.especie, p.foto, to_char(p.aniversario, 'MM-DD') AS md, to_char(p.aniversario, 'DD/MM') AS dia, c.id AS cliente_id, c.nome AS cliente FROM pets p JOIN clientes c ON c.id=p.cliente_id WHERE p.ativo AND p.aniversario IS NOT NULL");
    const base = new Date(d + 'T12:00:00Z');
    const aniversarios = todos.map((a) => { let x = new Date(d.slice(0, 4) + '-' + a.md + 'T12:00:00Z'); if (isNaN(x)) x = new Date(d.slice(0, 4) + '-03-01T12:00:00Z'); if (x < base) x.setUTCFullYear(x.getUTCFullYear() + 1); return { ...a, faltam: Math.round((x - base) / 86400000) }; }).sort((a, b) => a.faltam - b.faltam);
    res.json({ vacinas, aniversarios: aniversarios.filter((a) => Number(a.faltam) <= 14) });
  }));
};
