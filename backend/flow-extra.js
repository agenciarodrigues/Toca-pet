// (v5.8.22) 📺 FLOW — 🛠️ aviso de manutenção para todos · 📲 guia passo a passo de cada aplicativo · 🔄 pedido de troca de app
//                     📊 painel de saúde (ativos, vencendo, vencidos, receita, previsão) · 💬 recuperar quem venceu
module.exports = (c) => {
  const { app, db, h, erro, txt, auditar, autenticar, cfg, salvarCfg, enviarPush, assinar } = c;
  const auth = autenticar('equipe');
  const adm = (req) => { if (!(req.usuario && req.usuario.papel === 'dono')) throw erro(403, 'O Flow IPTV fica só no perfil Administrador.'); };
  const hojeSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const dataBR = (d) => (d ? String(d instanceof Date ? d.toISOString() : d).slice(0, 10).split('-').reverse().join('/') : '—');
  const iso = (d) => (d ? String(d instanceof Date ? d.toISOString() : d).slice(0, 10) : null);
  const so = (t) => String(t || '').replace(/\D/g, '');
  const brl = (n) => 'R$ ' + Number(n || 0).toFixed(2).replace('.', ',');
  const conf = async () => (await cfg('flow')) || {};
  const SITE = (F) => String(F.site_url || 'https://flow-connection.pages.dev').replace(/\/$/, '');
  const precoMes = (F) => { const a = new Date().getUTCFullYear(); return Number((F.precos_ano || {})[a]) || Number(F.preco_mes) || 30; };

  (async () => {
    await db.run('ALTER TABLE flow_clientes ADD COLUMN IF NOT EXISTS recuperar_em TIMESTAMPTZ').catch(() => {});
    await db.run('ALTER TABLE flow_clientes ADD COLUMN IF NOT EXISTS recuperar_n INTEGER NOT NULL DEFAULT 0').catch(() => {});
  })();

  const authFlow = (req, res, next) => c.authFlow(req, res, next);   // mesmo login do app do Flow

  // ================================================================ 🛠️ MANUTENÇÃO
  //  Liga no painel → todo mundo vê a faixa no app/site (e um aviso na tela ao abrir) + aviso no celular (se quiser).
  app.get('/api/flow/manutencao', h(async (req, res) => { const M = (await conf()).manutencao || {}; res.setHeader('Cache-Control', 'no-store');
    res.json(M.ativo ? { ativo: true, titulo: M.titulo, texto: M.texto, previsao: M.previsao || null, desde: M.desde } : { ativo: false }); }));
  app.put('/api/admin/flow/manutencao', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const F = await conf(); const antes = (F.manutencao || {}).ativo;
    const M = { ativo: !!b.ativo, titulo: txt(b.titulo, 80) || '🛠️ Estamos em manutenção', texto: txt(b.texto, 300) || 'Os canais estão passando por manutenção. Já estamos resolvendo: volta em breve. Não precisa reinstalar nada.',
      previsao: txt(b.previsao, 40) || null, desde: b.ativo ? ((F.manutencao || {}).ativo ? (F.manutencao || {}).desde : new Date().toISOString()) : null };
    await salvarCfg('flow', { ...F, manutencao: M });
    let enviados = 0;
    if (b.avisar && enviarPush) {
      const dados = M.ativo ? { titulo: M.titulo, texto: M.texto + (M.previsao ? ` Previsão: ${M.previsao}.` : ''), link: '#/', tag: 'flow-manutencao' } : { titulo: '✅ Voltou tudo ao normal', texto: 'A manutenção terminou. Pode assistir à vontade! Se a TV não abrir, feche o aplicativo e abra de novo.', link: '#/', tag: 'flow-manutencao' };
      enviados = await enviarPush('flow_cliente_id IS NOT NULL', [], dados).catch(() => 0) || 0;
    }
    await auditar(req, M.ativo ? 'Flow: ligou o aviso de manutenção' : (antes ? 'Flow: terminou a manutenção' : 'Flow: aviso de manutenção desligado'), `${M.titulo}${b.avisar ? ' · aviso no celular' : ''}`);
    res.json({ ok: true, manutencao: M, avisados: enviados });
  }));

  // ================================================================ 📲 GUIAS DOS APLICATIVOS (logo, link, passo a passo)
  //  Começa com um modelo pronto para cada app (pelo nome); o Administrador edita tudo no painel.
  const loja = (q) => `https://play.google.com/store/search?q=${encodeURIComponent(q)}&c=apps`;
  function modelo(nome) {
    const n = String(nome || '').toLowerCase();
    const xtream = ['Abra o aplicativo e escolha entrar com **Xtream Codes** (ou "Login com usuário e senha").', 'Em **Usuário** e **Senha**, coloque os dados que estão no seu app da Flow (tela inicial › Meus dados de acesso).', 'No campo **URL / Servidor**, coloque o endereço que a Flow mandou para você.', 'Toque em **Entrar / Adicionar usuário** e espere carregar os canais (a primeira vez demora um pouquinho).'];
    if (/bolt/.test(n)) return { cor: '#FFC400', link: loja('Bolt Player IPTV'), link_rotulo: 'Baixar o Bolt', passos: ['Na TV (ou TV Box), abra a loja de aplicativos e procure por **Bolt**.', 'Instale e abra o aplicativo.', ...xtream.slice(1), 'Pronto: escolha o canal e bom filme! 🍿'] };
    if (/hd ?player/.test(n)) return { cor: '#2F80ED', link: loja('HD Player IPTV'), link_rotulo: 'Baixar o HD Player', passos: ['Na TV, abra a loja de aplicativos e procure por **HD Player**.', 'Instale e abra. Na primeira tela aparece o **código do aparelho** (MAC/ID): mande uma foto dessa tela para a Flow no WhatsApp.', 'A Flow libera o seu aparelho e avisa você.', 'Feche e abra o aplicativo de novo: os canais aparecem sozinhos.'] };
    if (/smarters/.test(n)) return { cor: '#1E88E5', link: loja('IPTV Smarters Pro'), link_rotulo: 'Baixar o IPTV Smarters', passos: ['Instale o **IPTV Smarters Pro** pela loja do aparelho.', 'Abra e toque em **Login with Xtream Codes API**.', 'Em **Any name**, escreva Flow.', ...xtream.slice(1)] };
    if (/xciptv/.test(n)) return { cor: '#E53935', link: loja('XCIPTV Player'), link_rotulo: 'Baixar o XCIPTV', passos: ['Na TV Box, instale o **XCIPTV Player**.', ...xtream] };
    if (/samsung/.test(n)) return { cor: '#1428A0', link: '', link_rotulo: '', passos: ['Na TV Samsung, aperte **Home** no controle e abra **Apps**.', 'Procure pelo aplicativo que a Flow indicou e instale.', ...xtream.slice(1)] };
    if (/\blg\b/.test(n)) return { cor: '#A50034', link: '', link_rotulo: '', passos: ['Na TV LG, aperte **Home** e abra a **LG Content Store**.', 'Procure pelo aplicativo que a Flow indicou e instale.', ...xtream.slice(1)] };
    if (/roku/.test(n)) return { cor: '#6C3C97', link: '', link_rotulo: '', passos: ['No Roku, vá em **Canais de streaming › Procurar canais**.', 'Procure pelo aplicativo que a Flow indicou e adicione.', ...xtream.slice(1)] };
    if (/fire/.test(n)) return { cor: '#FF9900', link: '', link_rotulo: '', passos: ['No Fire Stick, vá em **Buscar** (lupa) e procure o aplicativo que a Flow indicou.', 'Instale e abra.', ...xtream.slice(1)] };
    if (/iphone|ios|ipad/.test(n)) return { cor: '#111111', link: '', link_rotulo: '', passos: ['No iPhone, abra a **App Store** e procure o aplicativo que a Flow indicou.', 'Instale e abra.', ...xtream.slice(1)] };
    if (/android|celular|tv box/.test(n)) return { cor: '#3DDC84', link: '', link_rotulo: '', passos: ['Abra a **Play Store** e procure o aplicativo que a Flow indicou.', 'Instale e abra.', ...xtream.slice(1)] };
    if (/flow/.test(n)) return { cor: '#8E44FF', link: '', link_rotulo: 'Baixar o Flow Player', passos: ['Instale o **Flow Player** pelo link abaixo.', 'Abra e entre com o seu usuário e senha da Flow.', 'Pronto: os canais aparecem sozinhos.'] };
    return { cor: '#8E44FF', link: '', link_rotulo: '', passos: ['Instale o aplicativo pela loja do seu aparelho.', ...xtream] };
  }
  async function guias() {
    const F = await conf(); const G = F.guias || {};
    return (F.apps || []).map((nome) => { const m = modelo(nome); const g = G[nome] || {};
      return { nome, logo: g.logo || null, cor: g.cor || m.cor, link: g.link != null ? g.link : m.link, link_rotulo: g.link_rotulo != null ? g.link_rotulo : m.link_rotulo, passos: Array.isArray(g.passos) && g.passos.length ? g.passos : m.passos,
        video: g.video || '', dica: g.dica || '', editado: !!G[nome] }; });
  }
  app.get('/api/flow/guias', h(async (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json({ guias: await guias() }); }));
  app.get('/api/admin/flow/guias', auth, h(async (req, res) => { adm(req); res.json({ guias: await guias() }); }));
  app.put('/api/admin/flow/guias/:nome', auth, h(async (req, res) => {
    adm(req); const nome = decodeURIComponent(req.params.nome); const F = await conf(); if (!(F.apps || []).includes(nome)) throw erro(404, 'Aplicativo não está na lista.');
    const b = req.body || {}; const G = { ...(F.guias || {}) };
    if (b.restaurar) delete G[nome];
    else {
      const url = (u) => { u = txt(u, 300); if (!u) return ''; if (!/^https?:\/\//i.test(u)) throw erro(400, 'O link precisa começar com https://'); return u; };
      G[nome] = { logo: b.logo ? txt(String(b.logo), 80) : null, cor: /^#[0-9a-f]{6}$/i.test(b.cor || '') ? b.cor : '#8E44FF', link: url(b.link), link_rotulo: txt(b.link_rotulo, 40), video: url(b.video), dica: txt(b.dica, 300),
        passos: (Array.isArray(b.passos) ? b.passos : []).map((x) => txt(x, 400)).filter(Boolean).slice(0, 15) };
      if (!G[nome].passos.length) throw erro(400, 'Coloque pelo menos um passo.');
    }
    await salvarCfg('flow', { ...F, guias: G }); await auditar(req, 'Flow: guia do aplicativo', `${nome}${b.restaurar ? ' · voltou ao modelo' : ''}`); res.json({ ok: true, guias: await guias() });
  }));

  // ================================================================ 🔄 PEDIR TROCA DE APLICATIVO
  app.post('/api/flow/troca-app', authFlow, h(async (req, res) => {
    const b = req.body || {}; const F = await conf(); const para = txt(b.para, 40);
    if (!para || !(F.apps || []).includes(para)) throw erro(400, 'Escolha o aplicativo que você quer usar.');
    const aberto = await db.get("SELECT id FROM flow_pedidos WHERE cliente_id=? AND tipo='troca_app' AND status='pendente'", [req.flow.id]);
    if (aberto) throw erro(400, 'Você já tem um pedido de troca esperando. A gente chama você no WhatsApp.');
    const de = (req.flow.apps || []).join(', ') || '—';
    const r = await db.get("INSERT INTO flow_pedidos (cliente_id, tipo, status, dados) VALUES (?, 'troca_app', 'pendente', ?::jsonb) RETURNING id", [req.flow.id, JSON.stringify({ de, para, aparelho: txt(b.aparelho, 60), obs: txt(b.obs, 300) })]);
    if (c.avisarAdmin) c.avisarAdmin('flow', '🔄 Flow: pedido de troca de app', `${req.flow.nome}: de ${de} para ${para}${b.aparelho ? ' · ' + txt(b.aparelho, 60) : ''}.`);
    await db.run('INSERT INTO flow_mensagens (cliente_id, titulo, texto, pedido_id) VALUES (?,?,?,?)', [req.flow.id, '🔄 Pedido de troca recebido', `Recebemos o seu pedido para usar o ${para}. A gente chama você no WhatsApp para ajudar a configurar.`, r.id]);
    res.json({ ok: true, id: r.id });
  }));
  app.get('/api/admin/flow/trocas', auth, h(async (req, res) => {
    adm(req); const l = await db.all(`SELECT p.id, p.status, p.dados, p.criado_em, k.id AS cliente_id, k.nome, k.whatsapp, k.usuario, k.apps FROM flow_pedidos p JOIN flow_clientes k ON k.id=p.cliente_id WHERE p.tipo='troca_app' ORDER BY (p.status='pendente') DESC, p.id DESC LIMIT 60`);
    res.json(l.map((x) => ({ ...x, dados: x.dados || {} })));
  }));
  app.post('/api/admin/flow/trocas/:id/feita', auth, h(async (req, res) => {
    adm(req); const p = await db.get("SELECT * FROM flow_pedidos WHERE id=? AND tipo='troca_app'", [Number(req.params.id)]); if (!p) throw erro(404, 'Pedido não encontrado.');
    const para = (p.dados || {}).para;
    if (para && (req.body || {}).trocar !== false) await db.run('UPDATE flow_clientes SET apps=?::jsonb WHERE id=?', [JSON.stringify([para]), p.cliente_id]);
    await db.run("UPDATE flow_pedidos SET status='confirmado', resolvido_em=NOW(), resolvido_por=? WHERE id=?", [req.usuario.id, p.id]);
    await db.run('INSERT INTO flow_mensagens (cliente_id, titulo, texto, pedido_id) VALUES (?,?,?,?)', [p.cliente_id, '✅ Aplicativo trocado', `Pronto! Agora você usa o ${para}. O passo a passo está no app, na tela inicial.`, p.id]);
    if (enviarPush) enviarPush('flow_cliente_id=?', [p.cliente_id], { titulo: '✅ Aplicativo trocado', texto: `Agora você usa o ${para}. Veja o passo a passo no app.`, link: '#/', tag: 'flow-troca-' + p.id }).catch(() => {});
    await auditar(req, 'Flow: troca de app feita', `#${p.id} · ${para}`); res.json({ ok: true });
  }));

  // ================================================================ 📊 SAÚDE DO FLOW + 💬 RECUPERAR QUEM VENCEU
  app.get('/api/admin/flow/saude', auth, h(async (req, res) => {
    adm(req); const hj = hojeSP(); const F = await conf(); const pm = precoMes(F);
    const l = await db.all(`SELECT k.id, k.nome, k.whatsapp, k.usuario, k.vencimento::text AS venc, k.apps, k.recuperar_em, k.recuperar_n, (k.vencimento - ?::date) AS dias,
        (SELECT valor FROM flow_pedidos p WHERE p.cliente_id=k.id AND p.tipo='renovacao' AND p.status='confirmado' ORDER BY p.id DESC LIMIT 1) AS ultimo_valor,
        (SELECT meses FROM flow_pedidos p WHERE p.cliente_id=k.id AND p.tipo='renovacao' AND p.status='confirmado' ORDER BY p.id DESC LIMIT 1) AS ultimo_meses
      FROM flow_clientes k WHERE k.ativo ORDER BY k.vencimento NULLS LAST, k.nome`, [hj]);
    const sit = (x) => (x.venc == null ? 'sem' : Number(x.dias) < 0 ? 'vencido' : Number(x.dias) <= 7 ? 'vence' : 'ativo');
    const cli = l.map((x) => ({ id: x.id, nome: x.nome, whatsapp: x.whatsapp, usuario: x.usuario, vencimento: x.venc, dias: x.dias == null ? null : Number(x.dias), apps: x.apps || [], situacao: sit(x), recuperar_em: x.recuperar_em, recuperar_n: x.recuperar_n,
      mensal: x.ultimo_valor && x.ultimo_meses ? Math.round(Number(x.ultimo_valor) / Number(x.ultimo_meses) * 100) / 100 : pm }));
    const m0 = hj.slice(0, 7) + '-01'; const prox = (() => { const d = new Date(hj + 'T12:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); })();
    const rec = await db.get(`SELECT COALESCE(SUM(valor) FILTER (WHERE resolvido_em >= ?::date),0)::float AS mes, COUNT(*) FILTER (WHERE resolvido_em >= ?::date)::int AS n_mes,
        COALESCE(SUM(valor) FILTER (WHERE resolvido_em >= ?::date - interval '1 month' AND resolvido_em < ?::date),0)::float AS mes_passado FROM flow_pedidos WHERE tipo='renovacao' AND status='confirmado'`, [m0, m0, m0, m0]);
    const meses = await db.all(`SELECT to_char(m,'YYYY-MM') AS mes, COALESCE((SELECT SUM(valor) FROM flow_pedidos WHERE tipo='renovacao' AND status='confirmado' AND to_char(resolvido_em - interval '3 hours','YYYY-MM')=to_char(m,'YYYY-MM')),0)::float AS valor
      FROM generate_series(date_trunc('month', ?::date) - interval '5 months', date_trunc('month', ?::date), interval '1 month') m ORDER BY m`, [hj, hj]);
    const vencemProx = cli.filter((x) => x.vencimento && x.vencimento.slice(0, 7) === prox);
    const previsao = Math.round(vencemProx.reduce((s, x) => s + x.mensal, 0) * 100) / 100;
    const cont = { ativo: cli.filter((x) => x.situacao === 'ativo').length, vence: cli.filter((x) => x.situacao === 'vence').length, vencido: cli.filter((x) => x.situacao === 'vencido').length, sem: cli.filter((x) => x.situacao === 'sem').length };
    const pend = await db.get("SELECT COUNT(*) FILTER (WHERE tipo='renovacao')::int AS renov, COUNT(*) FILTER (WHERE tipo='troca_app')::int AS trocas FROM flow_pedidos WHERE status='pendente'");
    res.json({ contagem: cont, total: cli.length, recebido_mes: rec.mes, renovacoes_mes: rec.n_mes, recebido_mes_passado: rec.mes_passado, previsao_proximo: previsao, vencem_proximo: vencemProx.length, mes_proximo: prox, meses, clientes: cli, pendentes: pend, manutencao: !!((F.manutencao || {}).ativo) });
  }));
  app.get('/api/admin/flow/recuperar', auth, h(async (req, res) => {
    adm(req); const hj = hojeSP(); const F = await conf(); const site = SITE(F);
    const l = await db.all(`SELECT id, nome, whatsapp, usuario, vencimento::text AS venc, (?::date - vencimento) AS atraso, recuperar_em, recuperar_n FROM flow_clientes
      WHERE ativo AND vencimento IS NOT NULL AND vencimento < ?::date AND vencimento >= ?::date - 120 ORDER BY vencimento DESC`, [hj, hj, hj]);
    const tpl = F.msg_recuperar || 'Oi, {nome}! Tudo bem? 👽📺 Sentimos sua falta na {marca}: seu plano venceu em {vencimento}. Volte hoje e continue assistindo tudo: renove pelo app em 1 minuto: {link}\nQualquer dúvida, é só me chamar.';
    const grupo = (a) => (a <= 7 ? 'g7' : a <= 15 ? 'g15' : a <= 30 ? 'g30' : 'g90');
    res.json({ modelo: tpl, grupos: { g7: 'Venceu há até 7 dias', g15: '8 a 15 dias', g30: '16 a 30 dias', g90: 'Mais de 30 dias' },
      clientes: l.map((x) => ({ id: x.id, nome: x.nome, whatsapp: x.whatsapp, usuario: x.usuario, vencimento: x.venc, atraso: Number(x.atraso), grupo: grupo(Number(x.atraso)), recuperar_em: x.recuperar_em, recuperar_n: x.recuperar_n,
        mensagem: tpl.replace(/\{nome\}/g, String(x.nome || '').split(' ')[0]).replace(/\{marca\}/g, F.marca || 'Flow Connection').replace(/\{vencimento\}/g, dataBR(x.venc)).replace(/\{link\}/g, site + '/#/renovar'),
        zap: x.whatsapp ? 'https://wa.me/55' + so(x.whatsapp).slice(-11) : null })) });
  }));
  app.post('/api/admin/flow/clientes/:id/recuperar', auth, h(async (req, res) => {
    adm(req); await db.run('UPDATE flow_clientes SET recuperar_em=NOW(), recuperar_n=recuperar_n+1 WHERE id=?', [Number(req.params.id)]);
    await auditar(req, 'Flow: mensagem para recuperar cliente', `#${req.params.id}`); res.json({ ok: true });
  }));
  app.put('/api/admin/flow/recuperar/modelo', auth, h(async (req, res) => {
    adm(req); const F = await conf(); const t = txt((req.body || {}).modelo, 600); if (!t) throw erro(400, 'Escreva a mensagem.');
    await salvarCfg('flow', { ...F, msg_recuperar: t }); res.json({ ok: true });
  }));

  // (v5.8.27) 🎯 TESTES PARA FECHAR: quem recebeu o teste e ainda não virou cliente (renovação confirmada com o mesmo WhatsApp)
  const MODELO_TESTE = 'Oi, {nome}! 😊 Seu teste grátis da Flow acabou. Curtiu? Para continuar assistindo é só entrar no app e renovar pelo Pix ({preco}/mês): {site}\nQualquer dúvida, me chama aqui!';
  app.get('/api/admin/flow/testes-fechar', c.autenticar('equipe'), h(async (req, res) => {
    if (!req.usuario || req.usuario.papel !== 'dono') throw erro(403, 'Só o perfil Administrador.');
    const F = (await c.cfg('flow')) || {}; const dias = 15; const horasT = Math.max(1, Number(F.teste_horas) || 4);
    const l = await db.all(`SELECT p.id, p.dados, p.status, p.criado_em, p.resolvido_em FROM flow_pedidos p WHERE p.tipo='teste' AND p.status IN ('respondido','resolvido','pendente') AND p.criado_em > NOW() - INTERVAL '${dias} days' ORDER BY p.criado_em DESC LIMIT 200`);
    const so = (x) => String(x || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    const conv = new Set((await db.all(`SELECT k.whatsapp FROM flow_clientes k WHERE EXISTS (SELECT 1 FROM flow_pedidos r WHERE r.cliente_id=k.id AND r.tipo='renovacao' AND r.status='confirmado' AND r.resolvido_em > NOW() - INTERVAL '${dias + 3} days')`)).map((x) => so(x.whatsapp)));
    const ha = (d) => { const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 60000)); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
    const modelo = F.teste_modelo || MODELO_TESTE; const site = SITE(F); const preco = brl(precoMes(F));
    const testes = l.map((p) => { const d = p.dados || {}; const lib = p.resolvido_em || p.criado_em; const fim = new Date(new Date(lib).getTime() + horasT * 3600e3); const acabou = p.status !== 'pendente' && Date.now() > fim.getTime();
      const nome = String(d.nome || '').trim().split(/\s+/)[0]; const virou = conv.has(so(d.whatsapp));
      return { id: p.id, nome: d.nome, app: d.app, whatsapp: d.whatsapp, pendente: p.status === 'pendente', liberado_ha: ha(lib), acabou, acabou_ha: acabou ? ha(fim) : '', falta: acabou ? '' : `${Math.max(1, Math.round((fim - Date.now()) / 60000))} min`,
        virou, chamado_em: d.chamado_em || null, chamado_ha: d.chamado_em ? ha(d.chamado_em) : '', resolvido: !!d.resolvido_em, mensagem: modelo.replace(/\{nome\}/g, nome).replace(/\{site\}/g, site).replace(/\{preco\}/g, preco) }; })
      .filter((t) => !t.pendente);
    res.json({ dias, modelo, convertidos: testes.filter((t) => t.virou).length, testes: testes.sort((a, b) => (b.acabou - a.acabou)) });
  }));
  app.post('/api/admin/flow/testes/:id/chamado', c.autenticar('equipe'), h(async (req, res) => {
    if (!req.usuario || req.usuario.papel !== 'dono') throw erro(403, 'Só o perfil Administrador.');
    const k = (req.body || {}).resolvido ? 'resolvido_em' : 'chamado_em';
    await db.run(`UPDATE flow_pedidos SET dados = dados || jsonb_build_object('${k}', NOW()) WHERE id=? AND tipo='teste'`, [Number(req.params.id)]); res.json({ ok: true });
  }));
  app.put('/api/admin/flow/testes/modelo', c.autenticar('equipe'), h(async (req, res) => {
    if (!req.usuario || req.usuario.papel !== 'dono') throw erro(403, 'Só o perfil Administrador.');
    const F = (await c.cfg('flow')) || {}; F.teste_modelo = String((req.body || {}).modelo || '').slice(0, 800) || MODELO_TESTE; await c.salvarCfg('flow', F); res.json({ ok: true });
  }));
};
