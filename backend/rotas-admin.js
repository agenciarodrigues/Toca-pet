// Rotas do painel administrador (APK). Só a equipe (você, sua esposa e quem você cadastrar) entra aqui.
'use strict';
module.exports = function (c) {
  const { app, db, h, erro, so, txt, cifrar, decifrar, senhaProvisoria, validarCPF, telefoneBR, emailOk, auditar, cfg, salvarCfg, assinar,
    autenticar, somenteDono, somenteAdminMapa, semLocalEquipe, travaLogin, esquecerSessao, guardarArquivo, localizarCliente, bairroAtendido, recarregarBairros, geocodificar, cobrancaPix, criarCiclo, Precos, Pix, Bairros, bcrypt } = c;
  const auth = autenticar('equipe');
  const hoje = () => Precos.iso(new Date(Date.now() - 3 * 3600000));   // dia de São Paulo
  const notificar = (cliente_id, titulo, texto, link) => c.avisar(cliente_id, titulo, texto, link);
  const EQUIPE_CAMPOS = 'id, nome, email, telefone, papel, especialidade, foto, cor, bio, bio_caes, bio_gatos, frase, ativo, em_servico, lat, lng, local_em, ultimo_acesso, criado_em, (senha_prov IS NOT NULL) AS senha_provisoria, so_perfil, slug, origem';

  // ------------------------------------------------ entrar
  app.post('/api/admin/entrar', h(async (req, res) => {
    const b = req.body || {}; const email = String(b.email || '').trim().toLowerCase(); const senha = String(b.senha || '');
    if (!email || !senha) throw erro(400, 'Escreva o e-mail e a senha.');
    const trava = travaLogin('e:' + email);
    const u = await db.get('SELECT * FROM equipe WHERE lower(email)=?', [email]);
    if (!u || !u.ativo || !(await bcrypt.compare(senha, u.senha_hash))) { trava.falhou(); await auditar({ ip: req.ip }, 'Tentativa de entrar no painel (errou)', email); throw erro(401, 'E-mail ou senha não conferem.'); }
    trava.ok(); await db.run('UPDATE equipe SET ultimo_acesso=NOW() WHERE id=?', [u.id]);
    req.usuario = { t: 'equipe', id: u.id, nome: u.nome }; await auditar(req, 'Entrou no painel', null);
    res.json({ token: assinar({ t: 'equipe', id: u.id, s: u.sessao, nome: u.nome }), eu: { ...(await db.get(`SELECT ${EQUIPE_CAMPOS} FROM equipe WHERE id=?`, [u.id])), admin_separado: !!c.tutuId() } });
  }));
  // (v5.6) ↕️ ordem do menu do painel (abas), do jeito que cada perfil arrumou. Vale em todos os celulares/tablets.
  const chaveMenu = (x) => (/^(admin|perfil:\d{1,9}|freela:\d{1,9})$/.test(String(x || '')) ? String(x) : null);
  app.get('/api/admin/menu', auth, h(async (req, res) => { const k = chaveMenu(req.query.chave); const v = (await cfg('painel_menu')) || {}; res.json({ layout: (k && v[k]) || null }); }));
  app.put('/api/admin/menu', auth, h(async (req, res) => {
    const b = req.body || {}; const k = chaveMenu(b.chave); if (!k) throw erro(400, 'Menu inválido.');
    const so = (x) => String(x || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 24);
    const ks = (l) => [...new Set((Array.isArray(l) ? l : []).map(so).filter(Boolean))].slice(0, 80);
    let layout = null;
    if (b.layout) { const L = b.layout; const barra = ks(L.barra).slice(0, 5); if (!barra.length) throw erro(400, 'Deixe pelo menos 1 item na barra de baixo.');
      const grupos = (Array.isArray(L.grupos) ? L.grupos : []).slice(0, 12).map((g) => ({ n: txt(g && g.n, 30) || 'Grupo', itens: ks(g && g.itens) }));
      const nomes = {}; for (const [k2, v2] of Object.entries(L.nomes && typeof L.nomes === 'object' ? L.nomes : {}).slice(0, 80)) { const kk = so(k2), vv = txt(v2, 24); if (kk && vv) nomes[kk] = vv; }   // (v5.7) abas renomeadas
      layout = { barra, grupos, nomes, em: new Date().toISOString() }; }
    const v = { ...((await cfg('painel_menu')) || {}) }; if (layout) v[k] = layout; else delete v[k];
    await salvarCfg('painel_menu', v); res.json({ ok: true, layout });
  }));
  app.get('/api/admin/eu', auth, h(async (req, res) => {
    await db.run('UPDATE equipe SET ultimo_acesso=NOW() WHERE id=?', [req.usuario.id]);
    const eu = await db.get(`SELECT ${EQUIPE_CAMPOS}, (pin_hash IS NOT NULL) AS pin_definido FROM equipe WHERE id=?`, [req.usuario.id]); eu.admin_separado = !!c.tutuId();   // (v5.5)
    if (req.usuario.papel === 'perfil') { const d = await db.get('SELECT id, nome, (pin_hash IS NOT NULL) AS pin FROM equipe WHERE id=?', [req.usuario.dono_id]); Object.assign(eu, { perfil_restrito: true, dono_id: d.id, dono_nome: 'Administrador', pin_definido: !!d.pin, trabalho_dono: eu.id === d.id }); if (eu.papel === 'dono') eu.papel = 'cuidador'; delete eu.email; }   // (v5.0) quem decide é o perfil Administrador
    res.json(eu);
  }));
  // (v4.6) perfis no mesmo login: TuTu (principal, decide tudo) e Carina (só o trabalho dela).
  // Entrar no perfil da Carina gera um acesso só dela; voltar ao do TuTu pede o PIN (se ele cadastrou).
  const PIN_OK = /^\d{4,8}$/;
  app.post('/api/admin/perfil/entrar', auth, h(async (req, res) => {
    const b = req.body || {}; const donoId = req.usuario.papel === 'perfil' ? req.usuario.dono_id : req.usuario.id;
    const dono = await db.get('SELECT id, nome, papel, sessao, pin_hash FROM equipe WHERE id=?', [donoId]);
    if (!dono || !['dono', 'cuidador'].includes(dono.papel)) throw erro(403, 'Sem perfis neste acesso.');
    let alvo = String(b.perfil || ''); if (alvo === 'meu' && c.tutuId()) alvo = String(c.tutuId());   // (v5.5) o trabalho do TuTu agora é o perfil dele
    // (v5.0) quem está num perfil (Carina ou o TuTu de trabalho) e quer ir para OUTRO perfil: pede o PIN do Administrador, se ele cadastrou
    const atual = req.usuario.papel === 'perfil' ? (Number(req.usuario.id) === dono.id ? 'meu' : String(req.usuario.id)) : 'principal';
    const destino = alvo === 'principal' || (Number(alvo) === dono.id && alvo !== 'meu') ? 'principal' : alvo;
    if (req.usuario.papel === 'perfil' && destino !== atual && destino !== 'principal' && dono.pin_hash) {
      const trava = travaLogin('pin:' + dono.id);
      if (!PIN_OK.test(String(b.pin || '')) || !(await bcrypt.compare(String(b.pin), dono.pin_hash))) { trava.falhou(); await auditar(req, 'Errou o PIN ao trocar de perfil', null); throw erro(403, b.pin ? 'PIN errado.' : 'Digite o PIN do Administrador para trocar de perfil.'); }
      trava.ok();
    }
    if (alvo === 'meu') {   // o trabalho do TuTu: as mesmas telas da Carina, com as visitas dele
      await auditar(req, 'Entrou no perfil de trabalho', dono.nome);
      return res.json({ token: assinar({ t: 'equipe', id: dono.id, s: dono.sessao, nome: dono.nome, pf: dono.id }), perfil: dono.id });
    }
    if (alvo === 'principal' || Number(alvo) === dono.id) {
      if ((req.usuario.papel === 'perfil' || b.pin != null) && dono.pin_hash) {   // voltar do perfil da Carina, ou escolher "TuTu" logo depois de entrar
        const trava = travaLogin('pin:' + dono.id);
        if (!PIN_OK.test(String(b.pin || '')) || !(await bcrypt.compare(String(b.pin), dono.pin_hash))) { trava.falhou(); await auditar(req, 'Errou o PIN do perfil principal', null); throw erro(403, 'PIN errado.'); }   // 403 (não 401): errar o PIN não derruba a conta do celular
        trava.ok();
      }
      await auditar(req, 'Entrou no perfil principal', dono.nome);
      return res.json({ token: assinar({ t: 'equipe', id: dono.id, s: dono.sessao, nome: dono.nome }), perfil: dono.id });
    }
    const k = await db.get('SELECT id, nome FROM equipe WHERE id=? AND ativo AND so_perfil', [Number(alvo) || 0]);
    if (!k) throw erro(404, 'Perfil não encontrado.');
    await auditar(req, 'Entrou no perfil', k.nome);
    res.json({ token: assinar({ t: 'equipe', id: dono.id, s: dono.sessao, nome: dono.nome, pf: k.id }), perfil: k.id });
  }));
  // (v5.0) as bolinhas de "Quem está usando?": Administrador, TuTu (trabalho) e os perfis (Carina…), em qualquer perfil da conta
  app.get('/api/admin/perfis', auth, h(async (req, res) => {
    const donoId = req.usuario.papel === 'perfil' ? req.usuario.dono_id : req.usuario.id;
    const dono = await db.get("SELECT id, nome, foto, cor, papel, (pin_hash IS NOT NULL) AS pin FROM equipe WHERE id=?", [donoId]);
    if (!dono || !['dono', 'cuidador'].includes(dono.papel)) throw erro(403, 'Sem perfis neste acesso.');
    const perfis = await db.all('SELECT id, nome, foto, cor, especialidade FROM equipe WHERE ativo AND so_perfil ORDER BY id');
    const atual = req.usuario.papel === 'perfil' ? (Number(req.usuario.id) === dono.id ? 'meu' : String(req.usuario.id)) : 'principal';
    res.json({ atual, pin: !!dono.pin, separado: !!c.tutuId(), dono: { id: dono.id, nome: dono.nome, foto: dono.foto, cor: dono.cor }, perfis });
  }));
  app.put('/api/admin/perfil/pin', auth, somenteDono, h(async (req, res) => {
    const b = req.body || {}; const u = await db.get('SELECT pin_hash, senha_hash FROM equipe WHERE id=?', [req.usuario.id]);
    if (u.pin_hash && !(await bcrypt.compare(String(b.atual || ''), u.pin_hash)) && !(await bcrypt.compare(String(b.atual || ''), u.senha_hash))) throw erro(400, 'Confirme com o PIN atual (ou a senha do painel).');
    if (b.pin === '' || b.pin == null) { await db.run('UPDATE equipe SET pin_hash=NULL WHERE id=?', [req.usuario.id]); await auditar(req, 'Tirou o PIN do perfil principal', null); return res.json({ ok: true, pin_definido: false }); }
    if (!PIN_OK.test(String(b.pin))) throw erro(400, 'O PIN tem de 4 a 8 números.');
    await db.run('UPDATE equipe SET pin_hash=? WHERE id=?', [await bcrypt.hash(String(b.pin), 10), req.usuario.id]);
    await auditar(req, 'Cadastrou o PIN do perfil principal', null); res.json({ ok: true, pin_definido: true });
  }));
  app.put('/api/admin/senha', auth, h(async (req, res) => {
    const b = req.body || {}; const u = await db.get('SELECT senha_hash FROM equipe WHERE id=?', [req.usuario.id]);
    if (!(await bcrypt.compare(String(b.atual || ''), u.senha_hash))) throw erro(400, 'A senha atual não confere.');
    if (String(b.nova || '').length < 8) throw erro(400, 'A senha nova do painel precisa ter pelo menos 8 letras ou números.');
    if (c.Seg) { const eu = await db.get('SELECT nome, email, telefone FROM equipe WHERE id=?', [req.usuario.id]); const ss = c.Seg.senhaSegura(String(b.nova), eu || {}); if (!ss.ok) throw erro(400, ss.erro); }   // (v5.8.32)
    const r = await db.get('UPDATE equipe SET senha_hash=?, senha_prov=NULL, sessao=sessao+1 WHERE id=? RETURNING sessao, nome', [await bcrypt.hash(String(b.nova), 10), req.usuario.id]);
    esquecerSessao('equipe', req.usuario.id); await auditar(req, 'Trocou a própria senha do painel', null);
    res.json({ ok: true, token: assinar({ t: 'equipe', id: req.usuario.id, s: r.sessao, nome: r.nome }) });
  }));

  // ------------------------------------------------ contadores (bolinhas do menu) e painel inicial
  app.get('/api/admin/contadores', auth, h(async (req, res) => {
    const r = await db.get(`SELECT
      (SELECT COUNT(*) FROM mensagens WHERE de='cliente' AND NOT lida) AS mensagens,
      (SELECT COUNT(*) FROM pagamentos WHERE status='em_analise') AS comprovantes,
      (SELECT COUNT(*) FROM lista_espera WHERE NOT atendido) AS espera,
      (SELECT COUNT(*) FROM contratos WHERE status='aguardando_pagamento') AS aguardando,
      (SELECT COUNT(*) FROM avaliacoes WHERE NOT publicar AND criado_em > NOW() - INTERVAL '30 days') AS avaliacoes,
      (SELECT COUNT(*) FROM visitas WHERE data=? AND status IN ('agendada','em_andamento')) AS visitas_hoje,
      (SELECT COUNT(*) FROM loja_pedidos WHERE status IN ('pago','separando')) AS loja,
      (SELECT COUNT(*) FROM contratos WHERE status='em_analise') AS pedidos,
      (SELECT COUNT(*) FROM ponte_solicitacoes WHERE NOT visto) AS rodrigues`, [hoje()]);
    try { r.parcerias = (await db.get("SELECT COUNT(*)::int AS n FROM parceiros WHERE pedido_site IS NOT NULL AND status='novo'")).n; } catch (e) { r.parcerias = 0; }
    r.flow = 0; if (req.usuario && req.usuario.papel === 'dono') { try { r.flow = (await db.get("SELECT COUNT(*)::int AS n FROM flow_pedidos WHERE status='pendente'")).n; } catch (e) {} }   // (v5.8) 📺 Flow IPTV: pedidos esperando (só o administrador)   // (v5.7) pet shops que pediram parceria pelo site
    // (v4) pedidos esperando em cada perfil (a bolinha no avatar do perfil)
    const por = await db.all("SELECT x.id, COUNT(*)::int AS n FROM contratos k, LATERAL (VALUES (k.cuidador_id), (k.cuidador2_id)) AS x(id) WHERE k.status='em_analise' AND x.id IS NOT NULL GROUP BY x.id");
    const hojePor = await db.all("SELECT x.id, COUNT(*)::int AS n FROM visitas v, LATERAL (VALUES (v.cuidador_id), (v.cuidador2_id)) AS x(id) WHERE v.data=? AND v.status IN ('agendada','em_andamento') AND x.id IS NOT NULL GROUP BY x.id", [hoje()]);
    // (v4.6) só o administrador: quem tem visita hoje, já está na janela de 2h e não está mandando a localização
    let alertaLocal = [];
    if (req.usuario.papel === 'dono' && c.janelasHoje) {
      const J = await c.janelasHoje(); const ids = Object.keys(J.por).map(Number);
      if (ids.length) {
        const eq = await db.all("SELECT id, nome, papel, local_em, em_servico FROM equipe WHERE ativo AND papel<>'dono' AND id = ANY(?::int[])", [ids]);
        alertaLocal = eq.filter((e) => { const x = J.por[e.id]; const desde = J.agora.min - x.desde_min; const min = e.local_em ? (Date.now() - new Date(e.local_em)) / 60000 : null; return x.ativa && desde >= 10 && (min == null || min > 15); })
          .map((e) => ({ id: e.id, nome: e.nome, inicio: J.por[e.id].inicio, cliente: J.por[e.id].cliente, desde: J.por[e.id].desde, visita_id: J.por[e.id].visita_id }));
      }
    }
    res.json({ ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v)])), alerta_local: alertaLocal, pedidos_por: Object.fromEntries(por.map((x) => [x.id, x.n])), hoje_por: Object.fromEntries(hojePor.map((x) => [x.id, x.n])) });
  }));

  app.get('/api/admin/painel', auth, h(async (req, res) => {
    const d = hoje(); const mesIni = d.slice(0, 8) + '01';
    const n = async (sql, p = []) => Number((await db.get(sql, p)).n || 0);
    const numeros = {
      clientes: await n("SELECT COUNT(*) AS n FROM clientes WHERE status<>'bloqueado'"),
      clientes_novos: await n("SELECT COUNT(*) AS n FROM clientes WHERE criado_em > NOW() - INTERVAL '30 days'"),
      caes: await n("SELECT COUNT(*) AS n FROM pets WHERE ativo AND especie='cao'"),
      gatos: await n("SELECT COUNT(*) AS n FROM pets WHERE ativo AND especie='gato'"),
      contratos_ativos: await n("SELECT COUNT(*) AS n FROM contratos WHERE status='ativo'"),
      aguardando_pagamento: await n("SELECT COUNT(*) AS n FROM contratos WHERE status='aguardando_pagamento'"),
      visitas_hoje: await n("SELECT COUNT(*) AS n FROM visitas WHERE data=? AND status<>'cancelada'", [d]),
      visitas_feitas_mes: await n("SELECT COUNT(*) AS n FROM visitas WHERE data>=? AND status='feita'", [mesIni]),
      recebido_mes: await n("SELECT COALESCE(SUM(valor),0) AS n FROM pagamentos WHERE status='pago' AND pago_em >= ?::date", [mesIni]),
      a_receber: await n("SELECT COALESCE(SUM(valor),0) AS n FROM pagamentos WHERE status IN ('pendente','em_analise')"),
      comprovantes: await n("SELECT COUNT(*) AS n FROM pagamentos WHERE status='em_analise'"),
      nota_media: Number((await db.get('SELECT ROUND(AVG(nota)::numeric, 1) AS n FROM avaliacoes')).n || 0),
      espera: await n('SELECT COUNT(*) AS n FROM lista_espera WHERE NOT atendido'),
      acessos_7d: await n("SELECT COALESCE(SUM(visitas),0) AS n FROM acessos_site WHERE dia > CURRENT_DATE - 7")
    };
    const hojeLista = await db.all(`SELECT v.id, v.horario, v.status, v.tipo, v.duracao_min, v.cuidador_id, v.cuidador2_id, c.id AS cliente_id, c.nome AS cliente, c.bairro, c.foto AS cliente_foto, e.nome AS cuidador, e.cor AS cuidador_cor, e2.nome AS cuidador2,
        (SELECT json_agg(json_build_object('nome', p.nome, 'especie', p.especie, 'foto', p.foto)) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id WHERE v.data=? AND v.status<>'cancelada'
      ORDER BY CASE v.horario WHEN 'manha' THEN '08:00' WHEN 'tarde' THEN '13:00' WHEN 'noite' THEN '18:00' ELSE v.horario END, v.id`, [d]);
    const receita = await db.all(`SELECT to_char(m, 'YYYY-MM') AS mes, COALESCE((SELECT SUM(valor) FROM pagamentos p WHERE p.status='pago' AND date_trunc('month', p.pago_em)=m), 0)::float AS valor
      FROM generate_series(date_trunc('month', CURRENT_DATE) - INTERVAL '5 months', date_trunc('month', CURRENT_DATE), INTERVAL '1 month') AS m ORDER BY m`);
    const acessos = await db.all(`SELECT to_char(d, 'YYYY-MM-DD') AS dia, COALESCE((SELECT visitas FROM acessos_site a WHERE a.dia=d::date), 0) AS n
      FROM generate_series(CURRENT_DATE - 13, CURRENT_DATE, INTERVAL '1 day') AS d ORDER BY d`);
    const proximas = await db.all(`SELECT v.data::text AS data, COUNT(*) AS n FROM visitas v WHERE v.data > ? AND v.data <= ?::date + 7 AND v.status='agendada' GROUP BY v.data ORDER BY v.data`, [d, d]);
    const novos = await db.all("SELECT id, nome, foto, bairro, criado_em FROM clientes ORDER BY id DESC LIMIT 6");
    res.json({ numeros, hoje: hojeLista, receita, acessos, proximas: proximas.map((x) => ({ ...x, n: Number(x.n) })), novos, data: d });
  }));

  // ------------------------------------------------ arquivos
  app.post('/api/admin/arquivos', auth, h(async (req, res) => {
    const b = req.body || {}; const dono = ['cliente', 'equipe', 'site'].includes(b.dono_tipo) ? b.dono_tipo : 'site';
    const id = await guardarArquivo({ dataUrl: b.dataUrl, tipo: txt(b.tipo, 20) || 'foto', dono_tipo: dono, dono_id: b.dono_id ? Number(b.dono_id) : null, publico: dono !== 'cliente' });
    res.json({ id });
  }));

  // ------------------------------------------------ clientes
  app.get('/api/admin/clientes', auth, h(async (req, res) => {
    const q = String(req.query.busca || '').trim(); const p = [];
    let onde = '1=1';
    if (q) {
      const t = '%' + q.toLowerCase() + '%';
      onde = "(lower(c.nome) LIKE ? OR lower(coalesce(c.email,'')) LIKE ? OR coalesce(c.telefone,'') LIKE ? OR lower(coalesce(c.bairro,'')) LIKE ? OR EXISTS (SELECT 1 FROM pets x WHERE x.cliente_id=c.id AND lower(x.nome) LIKE ?))";
      p.push(t, t, '%' + (so(q) || '§') + '%', t, t);
    }
    res.json(await db.all(`SELECT c.id, c.nome, c.telefone, c.email, c.bairro, c.foto, c.status, c.criado_em, c.ultimo_acesso, c.lat, c.lng,
        (SELECT json_agg(json_build_object('id', p.id, 'nome', p.nome, 'especie', p.especie, 'foto', p.foto) ORDER BY p.id) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets,
        (SELECT COUNT(*) FROM contratos k WHERE k.cliente_id=c.id AND k.status='ativo')::int AS ativos,
        (SELECT COUNT(*) FROM mensagens m WHERE m.cliente_id=c.id AND m.de='cliente' AND NOT m.lida)::int AS nao_lidas
      FROM clientes c WHERE ${onde} ORDER BY c.id DESC LIMIT 500`, p));
  }));
  app.get('/api/admin/clientes/:id', auth, h(async (req, res) => {
    const id = Number(req.params.id);
    const cli = await db.get('SELECT id, nome, email, telefone, cpf, rg, cep, rua, numero, complemento, bairro, cidade, uf, lat, lng, como_entrar, observacoes, nota_interna, termos_versao, termos_aceito_em, autoriza_site, autoriza_redes, foto, status, emergencia_nome, emergencia_tel, wifi_rede, wifi_senha, codigo_indicacao, indicado_por, (SELECT nome FROM clientes x WHERE x.id=clientes.indicado_por) AS indicado_por_nome, aceite_termos_em, ultimo_acesso, criado_em, (senha_prov IS NOT NULL) AS senha_provisoria FROM clientes WHERE id=?', [id]);
    if (!cli) throw erro(404, 'Cliente não encontrado.');
    const area = cli.bairro || cli.lat != null ? await bairroAtendido(cli.bairro, cli.lat, cli.lng) : { distrito: null, atendido: null };
    const [pets, contratos, visitas, pagamentos, avaliacoes] = await Promise.all([
      db.all('SELECT * FROM pets WHERE cliente_id=? ORDER BY ativo DESC, id', [id]),
      db.all('SELECT * FROM contratos WHERE cliente_id=? ORDER BY id DESC', [id]),
      db.all(`SELECT v.*, v.data::text AS data, e.nome AS cuidador FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id WHERE v.cliente_id=? AND v.status<>'cancelada' ORDER BY v.data DESC, v.id DESC LIMIT 120`, [id]),
      db.all('SELECT * FROM pagamentos WHERE cliente_id=? ORDER BY id DESC', [id]),
      db.all('SELECT * FROM avaliacoes WHERE cliente_id=? ORDER BY id DESC', [id])
    ]);
    cli.wifi_senha = cli.wifi_senha ? decifrar(cli.wifi_senha) : null;   // (v5.8.6)
    await auditar(req, 'Abriu a ficha do cliente', cli.nome);
    res.json({ cliente: { ...cli, distrito: area.distrito, atendido: area.atendido }, pets, contratos, visitas, pagamentos, avaliacoes });
  }));
  app.post('/api/admin/clientes', auth, h(async (req, res) => {
    const b = req.body || {}; const nome = txt(b.nome, 80); if (!nome) throw erro(400, 'Escreva o nome do cliente.');
    const tel = b.telefone ? telefoneBR(b.telefone) : null; const email = emailOk(b.email) ? String(b.email).trim().toLowerCase() : null;
    if (!tel && !email) throw erro(400, 'Coloque o WhatsApp ou o e-mail do cliente (é o login dele).');
    if (email && await db.get('SELECT id FROM clientes WHERE lower(email)=?', [email])) throw erro(409, 'Já existe cliente com este e-mail.');
    if (tel && await db.get('SELECT id FROM clientes WHERE telefone=?', [tel])) throw erro(409, 'Já existe cliente com este WhatsApp.');
    const senha = senhaProvisoria();
    const r = await db.get('INSERT INTO clientes (nome, telefone, email, senha_hash, senha_prov, bairro) VALUES (?,?,?,?,?,?) RETURNING id', [nome, tel, email, await bcrypt.hash(senha, 10), cifrar(senha), txt(b.bairro, 80)]);
    await auditar(req, 'Cadastrou um cliente pelo painel', nome); res.json({ id: r.id, senha, login: tel || email });
  }));
  app.put('/api/admin/clientes/:id', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {}; const atual = await db.get('SELECT * FROM clientes WHERE id=?', [id]); if (!atual) throw erro(404, 'Cliente não encontrado.');
    const o = {};
    if ('nome' in b) { o.nome = txt(b.nome, 80); if (!o.nome) throw erro(400, 'O nome não pode ficar vazio.'); }
    if ('email' in b) { const e = String(b.email || '').trim().toLowerCase(); if (e && !emailOk(e)) throw erro(400, 'E-mail inválido.'); if (e && await db.get('SELECT id FROM clientes WHERE lower(email)=? AND id<>?', [e, id])) throw erro(409, 'E-mail já usado por outro cliente.'); o.email = e || null; }
    if ('telefone' in b) { const t = b.telefone ? telefoneBR(b.telefone) : null; if (b.telefone && !t) throw erro(400, 'WhatsApp inválido.'); if (t && await db.get('SELECT id FROM clientes WHERE telefone=? AND id<>?', [t, id])) throw erro(409, 'WhatsApp já usado por outro cliente.'); o.telefone = t; }
    if ('cpf' in b) { const d = so(b.cpf); if (d && !validarCPF(d)) throw erro(400, 'CPF inválido.'); o.cpf = d || null; }
    for (const k of ['rg', 'rua', 'numero', 'complemento', 'bairro', 'cidade']) if (k in b) o[k] = txt(b[k], 120);
    if ('uf' in b) o.uf = b.uf ? String(b.uf).toUpperCase().slice(0, 2) : null;
    if ('cep' in b) o.cep = so(b.cep).slice(0, 8) || null;
    for (const k of ['como_entrar', 'observacoes', 'nota_interna']) if (k in b) o[k] = txt(b[k], 1500);
    if ('emergencia_nome' in b) o.emergencia_nome = txt(b.emergencia_nome, 80);
    if ('emergencia_tel' in b) o.emergencia_tel = b.emergencia_tel ? telefoneBR(b.emergencia_tel) : null;
    if ('wifi_rede' in b) o.wifi_rede = txt(b.wifi_rede, 64);
    if ('wifi_senha' in b) { const w = txt(b.wifi_senha, 128); o.wifi_senha = w ? cifrar(w) : null; }   // (v5.8.6)
    if ('status' in b) o.status = b.status === 'bloqueado' ? 'bloqueado' : 'ativo';
    if ('foto' in b) o.foto = b.foto ? Number(b.foto) : null;
    if ('lat' in b && 'lng' in b) { o.lat = b.lat == null || b.lat === '' ? null : Number(b.lat); o.lng = b.lng == null || b.lng === '' ? null : Number(b.lng); }
    const ks = Object.keys(o); if (!ks.length) return res.json({ ok: true });
    await db.run(`UPDATE clientes SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=?`, [...ks.map((k) => o[k]), id]);
    if ('status' in o) esquecerSessao('cliente', id);
    if (['rua', 'numero', 'bairro', 'cep'].some((k) => k in o && String(o[k] || '') !== String(atual[k] || '')) && !('lat' in o)) { await db.run('UPDATE clientes SET lat=NULL, lng=NULL WHERE id=?', [id]); localizarCliente(id).catch(() => {}); }
    await auditar(req, o.status === 'bloqueado' ? 'Bloqueou o cliente' : 'Editou o cliente', atual.nome + ' · ' + ks.join(', '));
    res.json({ ok: true });
  }));
  app.post('/api/admin/clientes/:id/localizar', auth, h(async (req, res) => {
    await localizarCliente(Number(req.params.id)); res.json(await db.get('SELECT lat, lng FROM clientes WHERE id=?', [Number(req.params.id)]));
  }));
  // pets (a equipe pode completar o perfil do pet)
  async function salvarPetAdmin(req, id, clienteId) {
    const b = req.body || {}; const o = {};
    for (const k of ['nome', 'raca', 'nascimento', 'comportamento', 'racao', 'refeicoes', 'vacinas', 'remedios', 'alergias', 'veterinario', 'rg_animal', 'microchip', 'sexo', 'porte', 'castrado', 'mordeu']) if (k in b) o[k] = txt(b[k], 600);
    if ('especie' in b) o.especie = b.especie === 'gato' ? 'gato' : 'cao';
    if ('peso' in b) o.peso = b.peso === '' || b.peso == null ? null : Number(String(b.peso).replace(',', '.')) || null;
    if ('limite_emergencia' in b) o.limite_emergencia = b.limite_emergencia === '' || b.limite_emergencia == null ? null : Number(String(b.limite_emergencia).replace(',', '.')) || 0;
    if ('personalidade' in b) o.personalidade = JSON.stringify((Array.isArray(b.personalidade) ? b.personalidade : []).slice(0, 15));
    if ('foto' in b) o.foto = b.foto ? Number(b.foto) : null;
    if ('ativo' in b) o.ativo = !!b.ativo;
    if ('aniversario' in b) o.aniversario = /^\d{4}-\d{2}-\d{2}$/.test(String(b.aniversario || '')) ? b.aniversario : null;
    const ks = Object.keys(o);
    if (id) { if (!ks.length) return null; return db.get(`UPDATE pets SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=? RETURNING *`, [...ks.map((k) => o[k]), id]); }
    if (!o.nome) throw erro(400, 'Escreva o nome do pet.');
    return db.get(`INSERT INTO pets (cliente_id, ${ks.join(', ')}) VALUES (?, ${ks.map(() => '?').join(', ')}) RETURNING *`, [clienteId, ...ks.map((k) => o[k])]);
  }
  app.put('/api/admin/pets/:id', auth, h(async (req, res) => { const r = await salvarPetAdmin(req, Number(req.params.id)); await auditar(req, 'Editou o perfil do pet', r && r.nome); res.json(r || { ok: true }); }));
  app.post('/api/admin/clientes/:id/pets', auth, h(async (req, res) => { const r = await salvarPetAdmin(req, null, Number(req.params.id)); await auditar(req, 'Cadastrou um pet pelo painel', r.nome); res.json(r); }));

  // ------------------------------------------------ contratos
  // ------------------------------------------------ (v4) pedidos em análise (caem no perfil certo)
  const NOMES_EQ = async () => Object.fromEntries((await db.all('SELECT id, nome, cor, foto FROM equipe')).map((e) => [e.id, e]));
  app.get('/api/admin/pedidos', auth, h(async (req, res) => {
    const perfil = Number(req.query.perfil) || null; const st = ['em_analise', 'recusado'].includes(req.query.status) ? req.query.status : 'em_analise';
    const l = await db.all(`SELECT k.*, k.inicio::text AS inicio, c.nome AS cliente, c.foto AS cliente_foto, c.telefone, c.bairro, c.rua, c.numero, c.como_entrar,
        (SELECT json_agg(json_build_object('id', p.id, 'nome', p.nome, 'especie', p.especie, 'foto', p.foto, 'mordeu', p.mordeu, 'remedios', p.remedios) ORDER BY p.id) FROM pets p WHERE p.id IN (SELECT jsonb_array_elements_text(k.pets)::int)) AS pets_info
      FROM contratos k JOIN clientes c ON c.id=k.cliente_id WHERE k.status=? ${perfil ? 'AND (k.cuidador_id=? OR k.cuidador2_id=?)' : ''} ORDER BY k.inicio, k.id LIMIT 200`, perfil ? [st, perfil, perfil] : [st]);
    const eq = await NOMES_EQ();
    // conflitos: o responsável já tem visita nesse dia e horário?
    for (const k of l) {
      const ag = ((k.detalhe || {}).casa || (k.detalhe || {}).passeio || {}).agenda || [];
      const ids = [k.cuidador_id, k.cuidador2_id].filter(Boolean);
      k.conflitos = ids.length && ag.length ? (await db.all(`SELECT v.data::text AS data, v.horario, e.nome FROM visitas v JOIN equipe e ON e.id IN (v.cuidador_id, v.cuidador2_id)
        WHERE v.status IN ('agendada','em_andamento') AND e.id = ANY(?::int[]) AND v.data = ANY(?::date[]) LIMIT 10`, [ids, [...new Set(ag.map((a) => a.data))]])) : [];
      k.responsaveis = ids.map((id) => eq[id]).filter(Boolean);
      k.sugestao = (((k.detalhe || {}).sugestao) || []).map((id) => eq[id]).filter(Boolean);
    }
    res.json(l);
  }));
  async function pedidoAberto(id) { const k = await db.get('SELECT * FROM contratos WHERE id=?', [Number(id)]); if (!k) throw erro(404, 'Pedido não encontrado.'); if (k.status !== 'em_analise') throw erro(400, 'Este pedido já foi respondido.'); return k; }
  async function idsEquipe(b) {
    const ids = [b.cuidador_id, b.cuidador2_id].map((x) => (x ? Number(x) : null));
    if (!ids[0]) throw erro(400, 'Escolha quem vai cuidar.');
    if (ids[1] === ids[0]) ids[1] = null;
    const ok = await db.all('SELECT id FROM equipe WHERE ativo AND id = ANY(?::int[])', [ids.filter(Boolean)]);
    if (ok.length !== ids.filter(Boolean).length) throw erro(400, 'Escolha alguém ativo da equipe.');
    return ids;
  }
  // (v4.1) escala: o dia de cada perfil em fatias de horário; um toque fecha ou abre (o site atualiza na hora)
  const DIA = /^\d{4}-\d{2}-\d{2}$/, HHR = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
  const pessoasAgenda = async () => (await c.Distribuicao.equipeAtiva()).filter((e) => e.papel !== 'freelancer');   // (v5.8.20) TuTu, CARINA…
  const idPerfil = async (x) => { if (x == null || x === '' || x === 'todos') return null; const e = await db.get('SELECT id FROM equipe WHERE id=? AND ativo', [Number(x)]); if (!e) throw erro(400, 'Perfil não encontrado.'); return e.id; };
  app.get('/api/admin/escala/dia', auth, h(async (req, res) => {
    if (!DIA.test(req.query.data || '')) throw erro(400, 'Data inválida.'); const pid = await idPerfil(req.query.perfil);
    res.json(await c.Escala.diaPainel(pid, req.query.data, pid ? null : await pessoasAgenda()));   // (v5.8.20) "de todos": cada um com a sua agenda
  }));
  app.get('/api/admin/escala/mes', auth, h(async (req, res) => {
    const de = DIA.test(req.query.de || '') ? req.query.de : hoje(); const id = await idPerfil(req.query.perfil);
    const ate = Precos.somaDias(de, 41); const occ = await c.Escala.ocupacao(de, ate); const E = await c.Escala.conf(); const out = [];
    const pess = id ? [] : await pessoasAgenda();
    for (let i = 0; i < 42; i++) { const d = Precos.somaDias(de, i); const l = id ? [...((occ.todos || {})[d] || []), ...((occ[String(id)] || {})[d] || [])] : Object.values(occ).flatMap((o) => o[d] || []);
      // (v5.8.20) "de todos": o dia só aparece fechado se fechou para a equipe inteira ou se TODOS fecharam o dia (CARINA de folga não fecha o dia do TuTu)
      const diaTodoDe = (k) => ((occ[k] || {})[d] || []).some((o) => o.rotulo === 'fechado' && o.dia_todo);
      const fechado = id ? l.some((o) => o.rotulo === 'fechado' && o.dia_todo) : (diaTodoDe('todos') || (pess.length > 0 && pess.every((p) => diaTodoDe(String(p.id)))));
      const fechadoDe = id ? [] : pess.filter((p) => diaTodoDe(String(p.id))).map((p) => String(p.nome || '').split(' ')[0]);
      out.push({ data: d, trabalha: !!(E.dias[new Date(d + 'T12:00:00Z').getUTCDay()] || {}).ativo, visitas: new Set(l.filter((o) => o.rotulo === 'visita').map((o) => o.visita_id)).size,
        pedidos: new Set(l.filter((o) => o.rotulo === 'pedido').map((o) => o.pedido_id)).size, fechado, fechado_de: fechado ? [] : fechadoDe, horas_fechadas: l.filter((o) => o.rotulo === 'fechado' && !o.dia_todo).length }); }
    res.json(out);
  }));
  app.post('/api/admin/escala/fechar', auth, h(async (req, res) => {
    const b = req.body || {}; if (!DIA.test(b.data || '')) throw erro(400, 'Data inválida.'); const id = await idPerfil(b.perfil);
    if (b.dia_todo) { await db.run('DELETE FROM escala_bloqueios WHERE data=? AND cuidador_id IS NOT DISTINCT FROM ?', [b.data, id]);
      await db.run('INSERT INTO escala_bloqueios (cuidador_id, data, motivo) VALUES (?,?,?)', [id, b.data, txt(b.motivo, 120)]); }
    else { if (!HHR.test(b.de || '') || !HHR.test(b.ate || '') || b.de >= b.ate) throw erro(400, 'Horário inválido.');
      await db.run('INSERT INTO escala_bloqueios (cuidador_id, data, de, ate, motivo) VALUES (?,?,?,?,?)', [id, b.data, b.de, b.ate, txt(b.motivo, 120)]); }
    await auditar(req, 'Fechou na escala', `${b.data.split('-').reverse().join('/')} ${b.dia_todo ? 'dia todo' : b.de + '–' + b.ate}`); res.json({ ok: true });
  }));
  app.post('/api/admin/escala/abrir', auth, h(async (req, res) => {
    const b = req.body || {}; if (!DIA.test(b.data || '')) throw erro(400, 'Data inválida.'); const id = await idPerfil(b.perfil);
    if (b.bloqueio_id) await db.run('DELETE FROM escala_bloqueios WHERE id=?', [Number(b.bloqueio_id)]);
    else if (b.dia_todo) await db.run('DELETE FROM escala_bloqueios WHERE data=? AND cuidador_id IS NOT DISTINCT FROM ?', [b.data, id]);
    else if (HHR.test(b.de || '') && HHR.test(b.ate || '')) await db.run('DELETE FROM escala_bloqueios WHERE data=? AND cuidador_id IS NOT DISTINCT FROM ? AND de < ? AND ate > ?', [b.data, id, b.ate, b.de]);
    await auditar(req, 'Abriu na escala', b.data.split('-').reverse().join('/')); res.json({ ok: true });
  }));
  app.put('/api/admin/pedidos/:id/responsavel', auth, h(async (req, res) => {
    const k = await pedidoAberto(req.params.id); const [a, b2] = await idsEquipe(req.body || {});
    await db.run("UPDATE contratos SET cuidador_id=?, cuidador2_id=?, detalhe=jsonb_set(COALESCE(detalhe,'{}'::jsonb), '{decidido}', 'true') WHERE id=?", [a, b2, k.id]);
    const eq = await NOMES_EQ(); await auditar(req, 'Passou o pedido #' + k.id, [a, b2].filter(Boolean).map((x) => (eq[x] || {}).nome).join(' + ')); res.json({ ok: true });
  }));
  function semHoraExtra(k, b) {
    const d = k.detalhe || {}; const C = d.casa; if (!b.sem_hora_extra || !C || !(Number(C.valor_horas_extras) > 0)) return null;
    const ord = (C.chegadas || []).slice().sort(); const n = Math.max(1, Math.min(ord.length, Number(C.incluidas) || 2));
    let manter = Array.isArray(b.manter_horarios) ? [...new Set(b.manter_horarios.map(String))].filter((x) => ord.includes(x)).sort() : [];
    if (manter.length !== n) manter = ord.slice(0, n);
    const mi = (x) => { const [h1, m1] = x.split(':').map(Number); return h1 * 60 + m1; }; const hh = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const agenda = (C.agenda || []).filter((x) => manter.includes(x.hora)).map((x) => ({ ...x, minutos: 60 }));
    const dias = (C.dias || []).map((x) => ({ ...x, cuidado: Math.round((Number(x.cuidado) - Number(x.extra || 0)) * 100) / 100, valor: Math.round((Number(x.valor) - Number(x.extra || 0)) * 100) / 100, extra: 0, horas_extras: 0 }));
    const total = Math.round((Number(k.valor_total) - Number(C.valor_horas_extras)) * 100) / 100; const faixas = manter.map((x) => `${x} às ${hh(mi(x) + 60)}`);
    const casa = { ...C, horas: 1, chegadas: manter, chegada: manter[0], fim: hh(mi(manter[manter.length - 1]) + 60), faixas, visitas_dia: manter.length, incluidas: manter.length, extras: 0, horas_dia: manter.length, horas_extras_dia: 0, valor_horas_extras: 0, hora_extra_recusada: true, agenda, dias };
    const cuid = dias.reduce((a2, x) => a2 + Number(x.cuidado || 0), 0);
    const detalhe = { ...d, casa, total, bruto: Math.round(cuid * 100) / 100, visitas: agenda.length, valor_visita: agenda.length ? Math.round(cuid / agenda.length * 100) / 100 : 0, horario: { ...(d.horario || {}), id: manter[0], nome: manter.length > 1 ? `${manter.length} visitas por dia` : `Chegada às ${manter[0]}`, faixa: faixas.join(' e ') } };
    return { total, visitas: agenda.length, valor_visita: detalhe.valor_visita, detalhe, faixas };
  }
  app.post('/api/admin/pedidos/:id/aceitar', auth, h(async (req, res) => {
    const k = await pedidoAberto(req.params.id); const b = req.body || {}; const sug = ((k.detalhe || {}).sugestao) || [];   // (v5.0) pedido sem responsável: usa a sugestão se ninguém foi escolhido
    const [a, b2] = await idsEquipe({ cuidador_id: b.cuidador_id || k.cuidador_id || sug[0], cuidador2_id: 'cuidador2_id' in b ? b.cuidador2_id : (k.cuidador2_id || (k.cuidador_id ? null : sug[1] || null)) });
    // (v5.3) ⏱️ hora extra depende da agenda: o Administrador pode aceitar só a diária (2 horas) e o valor da hora extra sai do pedido
    const semExtra = semHoraExtra(k, b);
    const r = await db.tx(async (t) => {
      if (semExtra) await t.run('UPDATE contratos SET valor_total=?, visitas_total=?, valor_visita=?, detalhe=? WHERE id=? AND status=\'em_analise\'', [semExtra.total, semExtra.visitas, semExtra.valor_visita, JSON.stringify(semExtra.detalhe), k.id]);
      const ct = await t.get("UPDATE contratos SET cuidador_id=?, cuidador2_id=?, status='aguardando_pagamento', analisado_em=NOW(), atualizado_em=NOW() WHERE id=? AND status='em_analise' RETURNING *", [a, b2, k.id]);
      if (!ct) throw erro(400, 'Este pedido já foi respondido.');
      const ciclo = await criarCiclo(t, ct, String(ct.inicio).slice(0, 10));
      const cup = (ct.detalhe || {}).cupom;
      if (cup && c.validarCupom) { try { const v = await c.validarCupom(cup, ct.cliente_id, 'cuidado', Number(ct.valor_total)); await t.run('UPDATE pagamentos SET valor=GREATEST(0, valor - ?), cupom=?, desconto=? WHERE id=?', [v.desconto, v.cupom.codigo, v.desconto, ciclo.restante_id || ciclo.pagamento_id]); await c.usarCupom(t, v.cupom.id); } catch (e) { /* cupom venceu no meio do caminho: segue sem */ } }
      return { ct, pagamento_id: ciclo.pagamento_id, restante_id: ciclo.restante_id || null, entrada: ciclo.entrada, restante_vence: ciclo.restante_vence };
    });
    const eq = await NOMES_EQ(); const quem = [a, b2].filter(Boolean).map((x) => (eq[x] || {}).nome).filter(Boolean).join(' e ');
    const br = (v) => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
    if (semExtra) notificar(k.cliente_id, 'Sobre a hora extra ⏱️', `Desta vez a hora extra não coube na nossa agenda. Ficou a diária, com 2 horas por dia (${semExtra.faixas.join(' e ')}). O valor já foi ajustado: ${br(semExtra.total)}.`, '#/area');
    notificar(k.cliente_id, 'Pedido aceito! 🎉', r.restante_id ? `Quem vai cuidar: ${quem}. Pague a entrada de ${br(r.entrada)} para confirmar; o restante vence em ${String(r.restante_vence).split('-').reverse().join('/')}.` : `Quem vai cuidar: ${quem}. Pague pelo Pix ou TED para confirmar.`, '#/area/pagar/' + r.pagamento_id);
    await auditar(req, 'Aceitou o pedido #' + k.id, quem + (semExtra ? ' · sem a hora extra' : ''));
    // (v4.7) "pedir freelancer na Rodrigues" junto com o aceite: vai para as visitas deste pedido
    let rodrigues = null;
    if (b.rodrigues && c.Ponte && req.usuario.papel === 'dono') { try { const s = await c.Ponte.criar(req, { contrato_id: k.id, ...b.rodrigues }); const s2 = await c.Ponte.enviar(s.id); rodrigues = { id: s2.id, status: s2.status, ligada: c.Ponte.ligada() }; } catch (e) { rodrigues = { erro: e.message }; } }
    res.json({ ok: true, pagamento_id: r.pagamento_id, rodrigues });
  }));
  app.post('/api/admin/pedidos/:id/recusar', auth, h(async (req, res) => {
    const k = await pedidoAberto(req.params.id); const motivo = txt((req.body || {}).motivo, 300) || 'Não temos agenda para esses dias.';
    await db.run("UPDATE contratos SET status='recusado', motivo_recusa=?, analisado_em=NOW(), atualizado_em=NOW() WHERE id=?", [motivo, k.id]);
    notificar(k.cliente_id, 'Não conseguimos atender esse pedido', motivo + ' Fale com a gente pela conversa para achar outro dia.', '#/area/conversa');
    await auditar(req, 'Recusou o pedido #' + k.id, motivo); res.json({ ok: true });
  }));

  app.get('/api/admin/contratos', auth, h(async (req, res) => {
    const st = String(req.query.status || ''); const p = []; let onde = '1=1'; if (st) { onde = 'k.status=?'; p.push(st); }
    res.json(await db.all(`SELECT k.*, k.inicio::text AS inicio, c.nome AS cliente, c.foto AS cliente_foto, c.bairro, e.nome AS cuidador,
      (SELECT string_agg(p.nome, ', ') FROM pets p WHERE p.id IN (SELECT jsonb_array_elements_text(k.pets)::int)) AS pets_nomes,
      (SELECT COUNT(*) FROM visitas v WHERE v.contrato_id=k.id AND v.status='feita')::int AS feitas,
      (SELECT COUNT(*) FROM visitas v WHERE v.contrato_id=k.id AND v.status<>'cancelada')::int AS total_visitas,
      (SELECT MAX(v.data)::text FROM visitas v WHERE v.contrato_id=k.id) AS fim
      FROM contratos k JOIN clientes c ON c.id=k.cliente_id LEFT JOIN equipe e ON e.id=k.cuidador_id WHERE ${onde} ORDER BY k.id DESC LIMIT 400`, p));
  }));
  app.put('/api/admin/contratos/:id', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {}; const k = await db.get('SELECT * FROM contratos WHERE id=?', [id]); if (!k) throw erro(404, 'Contrato não encontrado.');
    const ST = ['aguardando_pagamento', 'ativo', 'pausado', 'concluido', 'cancelado'];
    await db.tx(async (t) => {
      if ('cuidador_id' in b) { const cid = b.cuidador_id ? Number(b.cuidador_id) : null; await t.run('UPDATE contratos SET cuidador_id=? WHERE id=?', [cid, id]); await t.run("UPDATE visitas SET cuidador_id=? WHERE contrato_id=? AND status='agendada' AND data>=?", [cid, id, hoje()]); }
      if ('cuidador2_id' in b) { const cid = b.cuidador2_id ? Number(b.cuidador2_id) : null; await t.run('UPDATE contratos SET cuidador2_id=? WHERE id=?', [cid, id]); await t.run("UPDATE visitas SET cuidador2_id=? WHERE contrato_id=? AND status='agendada' AND data>=?", [cid, id, hoje()]); }
      if ('obs' in b) await t.run('UPDATE contratos SET obs=? WHERE id=?', [txt(b.obs, 800), id]);
      if (b.status && ST.includes(b.status) && b.status !== k.status) {
        await t.run('UPDATE contratos SET status=?, atualizado_em=NOW() WHERE id=?', [b.status, id]);
        if (b.status === 'cancelado') { await t.run("UPDATE visitas SET status='cancelada' WHERE contrato_id=? AND status='agendada' AND data>=?", [id, hoje()]); await t.run("UPDATE pagamentos SET status='cancelado' WHERE contrato_id=? AND status IN ('pendente','em_analise')", [id]); }
      }
    });
    if (b.status && b.status !== k.status) {
      const nomes = { ativo: 'Cuidado confirmado ✅', pausado: 'Cuidado pausado', concluido: 'Cuidado concluído', cancelado: 'Cuidado cancelado' };
      if (nomes[b.status]) notificar(k.cliente_id, nomes[b.status], 'Veja os detalhes em Minha área.', '#/area');
      await auditar(req, 'Mudou o status do contrato #' + id, k.status + ' → ' + b.status);
    }
    res.json({ ok: true });
  }));
  app.post('/api/admin/contratos', auth, h(async (req, res) => {
    const b = req.body || {}; const cliente = await db.get('SELECT id, nome FROM clientes WHERE id=?', [Number(b.cliente_id)]); if (!cliente) throw erro(404, 'Escolha o cliente.');
    const ids = (Array.isArray(b.pets) ? b.pets : []).map(Number); const pets = await db.all('SELECT id, especie FROM pets WHERE cliente_id=? AND ativo AND id = ANY(?::int[])', [cliente.id, ids]);
    if (!pets.length) throw erro(400, 'Escolha os pets do cuidado.');
    const inicio = /^\d{4}-\d{2}-\d{2}$/.test(String(b.inicio || '')) ? b.inicio : hoje();
    const calc = Precos.calcular(await cfg('planos'), { plano: b.plano, recorrencia: b.recorrencia, horario: b.horario, inicio, dias_semana: b.dias_semana, pets, segunda_visita: !!b.segunda_visita, duracao: b.duracao, pacote: b.pacote });
    const r = await db.tx(async (t) => {
      const ct = await t.get(`INSERT INTO contratos (cliente_id, pets, plano, recorrencia, inicio, dias_semana, horario, segunda_visita, pet_extra, visitas_total, valor_visita, valor_total, detalhe, cuidador_id, status, obs)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *`, [cliente.id, JSON.stringify(pets.map((p) => p.id)), calc.plano.id, calc.recorrencia.id, inicio, JSON.stringify((b.dias_semana || []).map(Number)), calc.horario.id,
        !!b.segunda_visita, calc.pets_extras > 0, calc.visitas, calc.valor_visita, calc.total, JSON.stringify({ ...calc, datas: undefined, pelo_painel: true }), b.cuidador_id ? Number(b.cuidador_id) : null,
        b.ja_pago ? 'ativo' : 'aguardando_pagamento', txt(b.obs, 500)]);
      const ciclo = await criarCiclo(t, ct, inicio);
      if (b.ja_pago) await t.run("UPDATE pagamentos SET status='pago', pago_em=NOW(), obs='Marcado como pago ao criar' WHERE id=?", [ciclo.pagamento_id]);
      return ct;
    });
    notificar(cliente.id, 'Seu cuidado foi agendado', `${calc.plano.nome} · ${calc.visitas} visitas a partir de ${inicio.split('-').reverse().join('/')}.`, '#/area');
    await auditar(req, 'Criou contrato pelo painel', `${cliente.nome} · ${calc.plano.nome} · R$ ${calc.total.toFixed(2)}`); res.json(r);
  }));
  app.post('/api/admin/orcamento', auth, h(async (req, res) => {
    const b = req.body || {}; const pets = await db.all('SELECT id, especie FROM pets WHERE id = ANY(?::int[])', [(b.pets || []).map(Number)]);
    res.json(Precos.calcular(await cfg('planos'), { ...b, pets: pets.length ? pets : [{ especie: 'cao' }], inicio: b.inicio || hoje() }));
  }));

  // ------------------------------------------------ agenda / visitas
  app.get('/api/admin/visitas', auth, h(async (req, res) => {
    const de = /^\d{4}-\d{2}-\d{2}$/.test(req.query.de || '') ? req.query.de : hoje(); const ate = /^\d{4}-\d{2}-\d{2}$/.test(req.query.ate || '') ? req.query.ate : Precos.somaDias(de, 6);
    const p = [de, ate]; let extra = ''; if (req.query.cuidador) { extra = ' AND (v.cuidador_id=? OR v.cuidador2_id=?)'; p.push(Number(req.query.cuidador), Number(req.query.cuidador)); }
    res.json(semLocalEquipe(req, await db.all(`SELECT v.*, v.data::text AS data, c.nome AS cliente, c.foto AS cliente_foto, c.bairro, c.rua, c.numero, c.lat, c.lng, c.como_entrar, c.telefone,
        e.nome AS cuidador, e.cor AS cuidador_cor, e2.nome AS cuidador2, e2.cor AS cuidador2_cor,
        (SELECT json_agg(json_build_object('id', p.id, 'nome', p.nome, 'especie', p.especie, 'foto', p.foto)) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id
      WHERE v.data BETWEEN ? AND ? ${extra} ORDER BY v.data, CASE v.horario WHEN 'manha' THEN '08:00' WHEN 'tarde' THEN '13:00' WHEN 'noite' THEN '18:00' ELSE v.horario END, v.id`, p)));
  }));
  app.get('/api/admin/visitas/:id', auth, h(async (req, res) => {
    const v = await db.get(`SELECT v.*, v.data::text AS data, c.nome AS cliente, c.foto AS cliente_foto, c.telefone, c.rua, c.numero, c.complemento, c.bairro, c.lat, c.lng, c.como_entrar, c.observacoes, c.wifi_rede, c.wifi_senha, e.nome AS cuidador
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id WHERE v.id=?`, [Number(req.params.id)]);
    if (!v) throw erro(404, 'Visita não encontrada.');
    v.wifi_senha = v.wifi_senha ? decifrar(v.wifi_senha) : null;   // (v5.8.6) 📶 para o cuidador conseguir se comunicar na casa
    const pets = await db.all('SELECT * FROM pets WHERE cliente_id=? AND ativo', [v.cliente_id]);
    res.json(semLocalEquipe(req, { ...v, pets }));
  }));
  app.post('/api/admin/visitas', auth, h(async (req, res) => {
    const b = req.body || {}; const cli = await db.get('SELECT id, nome FROM clientes WHERE id=?', [Number(b.cliente_id)]); if (!cli) throw erro(400, 'Escolha o cliente.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.data || ''))) throw erro(400, 'Escolha o dia.');
    const tipo = ['visita', 'apresentacao', 'segunda'].includes(b.tipo) ? b.tipo : 'visita';
    const r = await db.get('INSERT INTO visitas (cliente_id, data, horario, tipo, cuidador_id, contrato_id) VALUES (?,?,?,?,?,?) RETURNING id', [cli.id, b.data, ['manha', 'tarde', 'noite'].includes(b.horario) ? b.horario : 'manha', tipo, b.cuidador_id ? Number(b.cuidador_id) : null, b.contrato_id ? Number(b.contrato_id) : null]);
    notificar(cli.id, tipo === 'apresentacao' ? 'Visita de apresentação marcada 🐾' : 'Visita marcada', `Dia ${b.data.split('-').reverse().join('/')}.`, '#/area');
    await auditar(req, 'Marcou uma visita', `${cli.nome} · ${b.data}`); res.json(r);
  }));
  app.put('/api/admin/visitas/:id', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {}; const v = await db.get('SELECT * FROM visitas WHERE id=?', [id]); if (!v) throw erro(404, 'Visita não encontrada.');
    const o = {};
    if ('data' in b && /^\d{4}-\d{2}-\d{2}$/.test(String(b.data))) o.data = b.data;
    if ('horario' in b && ['manha', 'tarde', 'noite'].includes(b.horario)) o.horario = b.horario;
    if ('cuidador_id' in b) o.cuidador_id = b.cuidador_id ? Number(b.cuidador_id) : null;
    if ('status' in b && ['agendada', 'em_andamento', 'feita', 'cancelada', 'falta'].includes(b.status)) o.status = b.status;
    for (const k of ['relatorio', 'comeu', 'humor', 'recado']) if (k in b) o[k] = txt(b[k], 2000);
    if ('passeio_min' in b) o.passeio_min = b.passeio_min === '' || b.passeio_min == null ? null : Math.max(0, Math.min(600, Number(b.passeio_min) || 0));
    if ('fotos' in b) o.fotos = JSON.stringify((Array.isArray(b.fotos) ? b.fotos : []).map(Number).filter(Boolean).slice(0, 12));
    if ('tarefas' in b) o.tarefas = JSON.stringify((Array.isArray(b.tarefas) ? b.tarefas : []).slice(0, 20).map((x) => ({ t: String(x.t || '').slice(0, 60), ok: !!x.ok })));
    const ks = Object.keys(o); if (ks.length) await db.run(`UPDATE visitas SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=?`, [...ks.map((k) => o[k]), id]);
    if (o.data && o.data !== v.data) notificar(v.cliente_id, 'Visita remarcada', `Nova data: ${o.data.split('-').reverse().join('/')}.`, '#/area');
    await auditar(req, 'Editou a visita #' + id, ks.join(', ')); res.json({ ok: true });
  }));
  app.post('/api/admin/visitas/:id/checkin', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {}; const v = await db.get('SELECT * FROM visitas WHERE id=?', [id]); if (!v) throw erro(404, 'Visita não encontrada.');
    if (v.status === 'feita') throw erro(400, 'Esta visita já foi concluída.');
    await db.run("UPDATE visitas SET status='em_andamento', checkin_em=NOW(), checkin_lat=?, checkin_lng=?, cuidador_id=COALESCE(cuidador_id, ?) WHERE id=?", [num(b.lat), num(b.lng), req.usuario.id, id]);
    const eu = await db.get('SELECT nome FROM equipe WHERE id=?', [req.usuario.id]);
    notificar(v.cliente_id, `${eu.nome.split(' ')[0]} chegou 🐾`, 'A visita de hoje começou. O relatório chega quando terminar.', '#/area');
    await auditar(req, 'Chegou na visita #' + id, b.lat ? `${b.lat},${b.lng}` : 'sem GPS'); res.json({ ok: true });
  }));
  app.post('/api/admin/visitas/:id/checkout', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {}; const v = await db.get('SELECT * FROM visitas WHERE id=?', [id]); if (!v) throw erro(404, 'Visita não encontrada.');
    // (v4.3) ponto: a saída respeita o fim do horário (ou registra o motivo)
    if (v.status !== 'feita') { const PC = Object.assign({ saida_antes_min: 5 }, (await cfg('ponto')) || {}); const LEG = { manha: ['08:00', 60], tarde: ['13:00', 60], noite: ['18:00', 60] };
      const [h0, d0] = LEG[v.horario] || [v.horario, 60]; const mm = /^(\d\d):(\d\d)$/.exec(h0 || ''); const sp = new Date(Date.now() - 3 * 3600e3);
      if (mm && String(v.data instanceof Date ? v.data.toISOString() : v.data).slice(0, 10) === sp.toISOString().slice(0, 10)) {
        let fimV = Number(mm[1]) * 60 + Number(mm[2]) + (Number(v.duracao_min) || d0);
        if (v.checkin_em) { const ch = new Date(new Date(v.checkin_em).getTime() - 3 * 3600e3); const cm = ch.getUTCHours() * 60 + ch.getUTCMinutes() + (Number(v.duracao_min) || d0); if (cm > fimV) fimV = cm; }   // (v5.8.7) conta a partir da chegada
        const falta = fimV - (sp.getUTCHours() * 60 + sp.getUTCMinutes());
        if (falta > Number(PC.saida_antes_min) && !b.forcar) throw erro(409, `Ainda faltam ${falta} min para o fim do horário. Cumpra o horário ou informe o motivo da saída antecipada.`);
        if (falta > Number(PC.saida_antes_min)) await db.run('UPDATE visitas SET ponto_obs=? WHERE id=?', [`Saiu ${falta} min antes: ${txt(b.motivo, 200) || 'sem motivo'}`, id]); } }
    const fotos = (Array.isArray(b.fotos) ? b.fotos : []).map(Number).filter(Boolean).slice(0, 12);
    if (fotos.length) await db.run("UPDATE arquivos SET dono_tipo='cliente', dono_id=? WHERE id = ANY(?::int[])", [v.cliente_id, fotos]);   // o cliente passa a ver as fotos
    let tarefas = (Array.isArray(b.tarefas) ? b.tarefas : []).slice(0, 20).map((x) => ({ t: String(x.t || '').slice(0, 60), ok: !!x.ok })).filter((x) => x.t);
    if (Array.isArray(v.rotina) && v.rotina.length) tarefas = v.rotina.map((x) => ({ t: String(x.t || '').slice(0, 80), ok: !!x.ok }));   // (v4.4) rotina ao vivo
    await db.run(`UPDATE visitas SET status='feita', checkout_em=NOW(), checkout_lat=?, checkout_lng=?, checkin_em=COALESCE(checkin_em, NOW()), relatorio=?, comeu=?, passeio_min=?, humor=?, recado=?, fotos=?, tarefas=?,
      cuidador_id=COALESCE(cuidador_id, ?) WHERE id=?`, [num(b.lat), num(b.lng), txt(b.relatorio, 2000), txt(b.comeu, 100), b.passeio_min ? Math.min(600, Number(b.passeio_min) || 0) : null, txt(b.humor, 60), txt(b.recado, 1000), JSON.stringify(fotos), JSON.stringify(tarefas), req.usuario.id, id]);
    if (v.status !== 'feita') await c.aoConcluirVisita(v).catch(() => {});
    notificar(v.cliente_id, 'Relatório novo 📸', (b.relatorio ? String(b.relatorio).slice(0, 120) : 'A visita terminou.') + (fotos.length ? ` · ${fotos.length} foto${fotos.length > 1 ? 's' : ''}` : ''), '#/area/relatorios');
    await auditar(req, 'Concluiu a visita #' + id, fotos.length + ' fotos'); res.json({ ok: true });
  }));
  const num = (x) => (x == null || x === '' || !isFinite(Number(x)) ? null : Number(x));

  // ------------------------------------------------ pagamentos e financeiro
  app.get('/api/admin/pagamentos', auth, h(async (req, res) => {
    const st = String(req.query.status || ''); const p = []; let onde = '1=1'; if (st) { onde = 'p.status=?'; p.push(st); }
    res.json(await db.all(`SELECT p.*, p.vencimento::text AS vencimento, c.nome AS cliente, c.foto AS cliente_foto, c.telefone FROM pagamentos p JOIN clientes c ON c.id=p.cliente_id WHERE ${onde}
      ORDER BY CASE p.status WHEN 'em_analise' THEN 0 WHEN 'pendente' THEN 1 ELSE 2 END, p.id DESC LIMIT 500`, p));
  }));
  app.post('/api/admin/pagamentos/:id/confirmar', auth, h(async (req, res) => {
    const p = await db.get('SELECT * FROM pagamentos WHERE id=?', [Number(req.params.id)]); if (!p) throw erro(404, 'Pagamento não encontrado.');
    if (p.status === 'pago') return res.json({ ok: true });
    const forma = ['pix', 'ted', 'dinheiro'].includes((req.body || {}).forma) ? req.body.forma : (p.forma || 'pix');
    await db.run("UPDATE pagamentos SET status='pago', pago_em=NOW(), forma=? WHERE id=?", [forma, p.id]);
    if (p.contrato_id) await db.run("UPDATE contratos SET status='ativo', atualizado_em=NOW() WHERE id=? AND status='aguardando_pagamento'", [p.contrato_id]);
    notificar(p.cliente_id, 'Pagamento confirmado ✅', `Recebemos R$ ${Number(p.valor).toFixed(2).replace('.', ',')}. Obrigado!`, p.pedido_id ? '#/loja/pedidos' : '#/area/pagamentos');
    await c.aoPagar(p).catch((e) => console.error('aoPagar', e.message));
    await auditar(req, 'Confirmou pagamento #' + p.id, 'R$ ' + Number(p.valor).toFixed(2)); res.json({ ok: true });
  }));
  app.post('/api/admin/pagamentos/:id/recusar', auth, h(async (req, res) => {
    const p = await db.get('SELECT * FROM pagamentos WHERE id=?', [Number(req.params.id)]); if (!p) throw erro(404, 'Pagamento não encontrado.');
    const motivo = txt((req.body || {}).motivo, 300) || 'Não encontramos o pagamento. Confira o comprovante e envie de novo.';
    await db.run("UPDATE pagamentos SET status='pendente', obs=? WHERE id=?", [motivo, p.id]);
    await db.run("INSERT INTO mensagens (cliente_id, de, equipe_id, texto) VALUES (?, 'equipe', ?, ?)", [p.cliente_id, req.usuario.id, `Sobre o pagamento #${p.id}: ${motivo}`]);
    await auditar(req, 'Recusou comprovante do pagamento #' + p.id, motivo); res.json({ ok: true });
  }));
  app.post('/api/admin/pagamentos/:id/cancelar', auth, h(async (req, res) => {
    const p = await db.get('SELECT * FROM pagamentos WHERE id=?', [Number(req.params.id)]); if (!p) throw erro(404, 'Pagamento não encontrado.');
    await db.run("UPDATE pagamentos SET status='cancelado' WHERE id=?", [p.id]); await c.aoCancelarPagamento(p).catch(() => {}); await auditar(req, 'Cancelou a cobrança #' + p.id, null); res.json({ ok: true });
  }));
  // (v5.8.20) ✏️ ajustar uma cobrança em aberto: valor, vencimento e descrição (o cliente é avisado se o valor mudar)
  app.put('/api/admin/pagamentos/:id', auth, h(async (req, res) => {
    if (req.usuario.papel !== 'dono') throw erro(403, 'Só o Administrador ajusta cobranças.');
    const p = await db.get('SELECT * FROM pagamentos WHERE id=?', [Number(req.params.id)]); if (!p) throw erro(404, 'Pagamento não encontrado.');
    if (!['pendente', 'em_analise'].includes(p.status)) throw erro(400, 'Só dá para ajustar cobrança em aberto. Pagamento confirmado: use o recibo; cancelado: crie outra cobrança.');
    const b = req.body || {}; const valor = b.valor == null || b.valor === '' ? Number(p.valor) : Math.round(Number(String(b.valor).replace(/\./g, '').replace(',', '.')) * 100) / 100;
    if (!(valor > 0)) throw erro(400, 'Valor inválido.');
    const venc = b.vencimento && /^\d{4}-\d{2}-\d{2}$/.test(String(b.vencimento)) ? b.vencimento : (p.vencimento || null);
    const desc = txt(b.descricao, 200) || p.descricao;
    await db.run('UPDATE pagamentos SET valor=?, vencimento=?, descricao=? WHERE id=?', [valor, venc, desc, p.id]);
    if (valor !== Number(p.valor)) notificar(p.cliente_id, 'Cobrança ajustada', `${desc} · agora R$ ${valor.toFixed(2).replace('.', ',')}`, '#/area/pagamentos');
    await auditar(req, 'Ajustou a cobrança #' + p.id, `R$ ${Number(p.valor).toFixed(2)} → R$ ${valor.toFixed(2)}${venc ? ' · vence ' + String(venc).slice(0, 10) : ''}`); res.json({ ok: true });
  }));
  app.post('/api/admin/pagamentos', auth, h(async (req, res) => {
    const b = req.body || {}; const cli = await db.get('SELECT id, nome FROM clientes WHERE id=?', [Number(b.cliente_id)]); if (!cli) throw erro(400, 'Escolha o cliente.');
    const valor = Math.round(Number(String(b.valor || '').replace(/\./g, '').replace(',', '.')) * 100) / 100; if (!(valor > 0)) throw erro(400, 'Valor inválido.');
    const r = await db.get('INSERT INTO pagamentos (cliente_id, descricao, valor, vencimento, status, pago_em) VALUES (?,?,?,?,?,?) RETURNING id', [cli.id, txt(b.descricao, 200) || 'Cobrança', valor, b.vencimento || null, b.ja_pago ? 'pago' : 'pendente', b.ja_pago ? new Date() : null]);
    await db.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + r.id, r.id]);
    if (!b.ja_pago) notificar(cli.id, 'Nova cobrança', `${txt(b.descricao, 120) || 'Cobrança'} · R$ ${valor.toFixed(2).replace('.', ',')}`, '#/area/pagamentos');
    await auditar(req, b.ja_pago ? 'Lançou um recebimento' : 'Criou uma cobrança', `${cli.nome} · R$ ${valor.toFixed(2)}`); res.json(r);
  }));
  app.get('/api/admin/pagamentos/:id/pix', auth, h(async (req, res) => {
    const p = await db.get('SELECT * FROM pagamentos WHERE id=?', [Number(req.params.id)]); if (!p) throw erro(404, 'Pagamento não encontrado.'); res.json(await cobrancaPix(p));
  }));
  app.get('/api/admin/financeiro', auth, h(async (req, res) => {
    const ano = Number(req.query.ano) || new Date().getFullYear();
    const meses = await db.all(`SELECT to_char(m, 'MM') AS mes,
        COALESCE((SELECT SUM(valor) FROM pagamentos p WHERE p.status='pago' AND date_trunc('month', p.pago_em)=m), 0)::float AS recebido,
        COALESCE((SELECT SUM(valor) FROM pagamentos p WHERE p.status IN ('pendente','em_analise') AND date_trunc('month', p.criado_em)=m), 0)::float AS a_receber,
        COALESCE((SELECT COUNT(*) FROM visitas v WHERE v.status='feita' AND date_trunc('month', v.data)=m), 0)::int AS visitas
      FROM generate_series(make_date(?::int, 1, 1), make_date(?::int, 12, 1), INTERVAL '1 month') AS m ORDER BY m`, [ano, ano]);
    const porPlano = await db.all(`SELECT k.plano, COUNT(DISTINCT k.id)::int AS contratos, COALESCE(SUM(p.valor) FILTER (WHERE p.status='pago'), 0)::float AS recebido
      FROM contratos k LEFT JOIN pagamentos p ON p.contrato_id=k.id WHERE EXTRACT(YEAR FROM k.criado_em)=? GROUP BY k.plano ORDER BY recebido DESC`, [ano]);
    res.json({ ano, meses, por_plano: porPlano });
  }));

  // ------------------------------------------------ conversas
  app.get('/api/admin/conversas', auth, h(async (req, res) => {
    res.json(await db.all(`SELECT c.id AS cliente_id, c.nome, c.foto, m.texto, m.de, m.criado_em, m.foto AS tem_foto,
        (SELECT COUNT(*) FROM mensagens x WHERE x.cliente_id=c.id AND x.de='cliente' AND NOT x.lida)::int AS nao_lidas
      FROM clientes c JOIN LATERAL (SELECT * FROM mensagens y WHERE y.cliente_id=c.id ORDER BY y.id DESC LIMIT 1) m ON TRUE ORDER BY m.id DESC LIMIT 300`));
  }));
  app.get('/api/admin/conversas/:id', auth, h(async (req, res) => {
    const id = Number(req.params.id);
    // (v5.8.29) perfil (TuTu/CARINA): só a conversa do trabalho de hoje com este cliente; o Administrador vê tudo
    const ePerfil = req.usuario.papel === 'perfil'; const jan = ePerfil && c.janelaConversa ? await c.janelaConversa(req.usuario.id, id) : null;
    if (ePerfil && !jan) throw erro(403, 'A conversa com o cliente abre só na hora do trabalho (30 min antes até a saída).');
    const l = ePerfil ? await db.all(`SELECT m.id, m.de, m.texto, m.foto, m.criado_em, CASE WHEN e.papel='dono' THEN 'Suporte' ELSE e.nome END AS equipe_nome FROM mensagens m LEFT JOIN equipe e ON e.id=m.equipe_id
          WHERE m.cliente_id=? AND m.criado_em::date = (NOW() AT TIME ZONE 'America/Sao_Paulo')::date AND (m.equipe_id=? OR m.para_equipe_id=?) ORDER BY m.id DESC LIMIT 200`, [id, req.usuario.id, req.usuario.id])
      : await db.all("SELECT m.id, m.de, m.texto, m.foto, m.criado_em, CASE WHEN e.papel='dono' THEN 'Suporte (você)' ELSE e.nome END AS equipe_nome, p.nome AS para_nome FROM mensagens m LEFT JOIN equipe e ON e.id=m.equipe_id LEFT JOIN equipe p ON p.id=m.para_equipe_id WHERE m.cliente_id=? ORDER BY m.id DESC LIMIT 300", [id]);
    if (ePerfil) { await db.run("UPDATE mensagens SET lida=TRUE WHERE cliente_id=? AND de='cliente' AND para_equipe_id=? AND NOT lida", [id, req.usuario.id]); return res.json({ cliente: await db.get('SELECT id, nome, foto FROM clientes WHERE id=?', [id]), mensagens: l.reverse(), trabalho: jan }); }
    await db.run("UPDATE mensagens SET lida=TRUE WHERE cliente_id=? AND de='cliente' AND NOT lida", [id]);
    res.json({ cliente: await db.get('SELECT id, nome, foto, telefone FROM clientes WHERE id=?', [id]), mensagens: l.reverse() });
  }));
  app.post('/api/admin/conversas/:id', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {}; const texto = txt(b.texto, 2000); const foto = b.foto ? Number(b.foto) : null;
    if (!texto && !foto) throw erro(400, 'Escreva a mensagem.');
    if (!(await db.get('SELECT id FROM clientes WHERE id=?', [id]))) throw erro(404, 'Cliente não encontrado.');
    if (foto) await db.run("UPDATE arquivos SET dono_tipo='cliente', dono_id=?, publico=FALSE WHERE id=?", [id, foto]);
    if (req.usuario.papel === 'perfil' && !(c.janelaConversa && await c.janelaConversa(req.usuario.id, id))) throw erro(403, 'A conversa fechou: só dá para falar com o cliente na hora do trabalho.');   // (v5.8.29)
    res.json(await db.get("INSERT INTO mensagens (cliente_id, de, equipe_id, texto, foto, para_equipe_id) VALUES (?, 'equipe', ?, ?, ?, ?) RETURNING id, de, texto, foto, criado_em", [id, req.usuario.id, texto, foto, req.usuario.papel === 'perfil' ? req.usuario.id : null]));
  }));

  // ------------------------------------------------ avisos para os clientes
  app.post('/api/admin/avisos', auth, h(async (req, res) => {
    const b = req.body || {}; const titulo = txt(b.titulo, 120); if (!titulo) throw erro(400, 'Escreva o título do aviso.');
    let alvo;
    if (b.para === 'ativos') alvo = await db.all("SELECT DISTINCT cliente_id AS id FROM contratos WHERE status IN ('ativo','aguardando_pagamento')");
    else if (b.para && Number(b.para)) alvo = [{ id: Number(b.para) }];
    else alvo = await db.all("SELECT id FROM clientes WHERE status<>'bloqueado'");
    for (const a of alvo) await notificar(a.id, titulo, txt(b.texto, 1500), null);
    await auditar(req, 'Mandou um aviso', `${titulo} · para ${alvo.length}`); res.json({ ok: true, enviados: alvo.length });
  }));
  app.get('/api/admin/avisos', auth, h(async (req, res) => {
    res.json(await db.all(`SELECT titulo, texto, date_trunc('minute', criado_em) AS em, COUNT(*)::int AS para, COUNT(*) FILTER (WHERE lida)::int AS lidos
      FROM notificacoes GROUP BY titulo, texto, date_trunc('minute', criado_em) ORDER BY em DESC LIMIT 60`));
  }));

  // ------------------------------------------------ configurações e site (tudo editável)
  app.get('/api/admin/config', auth, h(async (req, res) => {
    const R = await c.Distribuicao.regras();
    res.json({ site: await cfg('site'), planos: await cfg('planos'), geral: await cfg('geral'), pix: await cfg('pix'), loja: await cfg('loja'), fidelidade: await cfg('fidelidade'), tarefas: await cfg('tarefas'), escala: await c.Escala.conf(), pagamento: await cfg('pagamento'),
      distribuicao: { caes: R.caes, gatos: R.gatos, misto: R.misto, dupla: R.dupla, decide: ((await cfg('distribuicao')) || {}).decide === 'auto' ? 'auto' : 'tutu' }, feriados: [...Precos.feriados(new Date().getFullYear()), ...Precos.feriados(new Date().getFullYear() + 1)] });
  }));
  app.put('/api/admin/config/:chave', auth, h(async (req, res) => {
    const k = req.params.chave; if (!['site', 'planos', 'geral', 'pix', 'loja', 'fidelidade', 'tarefas', 'distribuicao', 'escala', 'pagamento'].includes(k)) throw erro(404, 'Configuração não encontrada.');
    let v = req.body || {};
    if (k === 'pix' && v.chave) {
      const d = so(v.chave); if ((v.tipo === 'cpf' && !validarCPF(d))) throw erro(400, 'CPF da chave Pix inválido.');
      const n = Pix.chaveNormal(v.chave, v.tipo || ''); v = { ...v, chave: n.chave, tipo: n.tipo };
    }
    if (k === 'planos') {
      const P = v.precos || {}; for (const x of ['visita_cao', 'visita_gato', 'segunda_visita', 'pet_adicional']) if (!(Number(P[x]) >= 0)) throw erro(400, 'Preço inválido: ' + x);
      if (!Array.isArray(v.planos) || !v.planos.length) throw erro(400, 'Deixe pelo menos um plano.');
      // (v4) cuidado em casa, passeio por hora, extras e datas festivas
      const num = (x, nome, max) => { if (!(Number(x) >= 0 && Number(x) <= (max || 100000))) throw erro(400, 'Valor inválido: ' + nome); return Number(x); };
      if (v.casa) { const K = Precos.casaNova(v.casa);   // (v5.3) diária (2 horas por dia) + hora extra
        K.valor_dia = { cao: num((K.valor_dia || {}).cao, 'diária do cão'), gato: num((K.valor_dia || {}).gato, 'diária do gato') };
        K.valor_dia_festivo = { cao: num((K.valor_dia_festivo || K.valor_dia).cao, 'diária festiva do cão'), gato: num((K.valor_dia_festivo || K.valor_dia).gato, 'diária festiva do gato') };
        K.valor_hora_extra = { cao: num((K.valor_hora_extra || {}).cao, 'hora extra do cão'), gato: num((K.valor_hora_extra || {}).gato, 'hora extra do gato') };
        K.horas_incluidas = Math.round(num(K.horas_incluidas == null ? 2 : K.horas_incluidas, 'horas da diária', 12)); if (K.horas_incluidas < 1) throw erro(400, 'A diária precisa de pelo menos 1 hora.');
        if (K.ultima_hora) { const U = K.ultima_hora; U.ativo = U.ativo !== false; U.valor_dia = { cao: num((U.valor_dia || {}).cao ?? 100, 'última hora do cão'), gato: num((U.valor_dia || {}).gato ?? 100, 'última hora do gato') }; U.dias = Math.max(0, Math.min(3, Math.round(Number(U.dias) || 0))); U.noite_desde = /^\d\d:\d\d$/.test(String(U.noite_desde || '')) ? U.noite_desde : '18:00'; U.noite_horas = Math.max(1, Math.min(4, Math.round(Number(U.noite_horas) || 1))); }
        if (K.saida_cao) { K.saida_cao.valor = num(K.saida_cao.valor, 'saída do cão'); K.saida_cao.inclusa = K.saida_cao.inclusa !== false; K.saida_cao.minutos = Math.max(5, Math.min(60, Math.round(Number(K.saida_cao.minutos) || 30))); }
        K.horas = [...new Set((K.horas || []).map(Number).filter((x) => x >= 1 && x <= 24))].sort((a, b) => a - b); if (!K.horas.length) throw erro(400, 'Cuidado em casa: deixe pelo menos uma opção de horas.');
        K.periodos = (K.periodos || []).filter((x) => x && x.id && Number(x.dias) >= 1 && Number(x.dias) <= 90).map((x) => ({ id: String(x.id).slice(0, 20), nome: txt(x.nome, 30) || x.id, dias: Math.round(Number(x.dias)) })); if (!K.periodos.length) throw erro(400, 'Cuidado em casa: deixe pelo menos um período.');
        K.grupos = (K.grupos || []).filter((g) => Number(g.pets) >= 1).map((g) => ({ ...g, pets: Math.round(Number(g.pets)), nome: txt(g.nome, 40) || ('Plano ' + g.pets), profissionais: Number(g.profissionais) >= 2 ? 2 : 1, texto: txt(g.texto, 140) })); if (!K.grupos.length) throw erro(400, 'Deixe pelo menos um plano por quantidade de pets.');
        K.max_pets = Math.max(1, Math.min(10, Math.round(Number(K.max_pets) || 5)));
        K.horarios_seguidos = K.horarios_seguidos !== false;   // (v5.6)
        { const AN = K.adicional_noturno || {}; K.adicional_noturno = { ativo: AN.ativo !== false, valor: num(AN.valor ?? 10, 'adicional noturno', 1000), desde: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(AN.desde || '')) ? AN.desde : '18:00' }; }   // (v5.8.24) 🌙
        const VD = K.visitas_dia || {}; const mx = Math.max(1, Math.min(6, Math.round(Number(VD.max) || 3))); K.visitas_dia = { min: Math.max(1, Math.min(mx, Math.round(Number(VD.min) || 2))), max: mx, padrao: Math.max(1, Math.min(6, Math.round(Number(VD.padrao) || 2))), texto: txt(VD.texto, 400) }; }
      if (v.passeio_hora) { const S = v.passeio_hora; S.valor_hora = num(S.valor_hora, 'hora do passeio'); S.valor_hora_festivo = num(S.valor_hora_festivo ?? S.valor_hora, 'hora festiva do passeio'); S.valor_meia = num(S.valor_meia ?? 50, 'saída de 30 min'); S.valor_meia_festivo = num(S.valor_meia_festivo ?? S.valor_meia, 'saída de 30 min festiva');
        S.horas = [...new Set((S.horas || []).map(Number).filter((x) => x >= 0.5 && x <= 6))]; if (S.ativo && !S.horas.length) throw erro(400, 'Passeio: deixe pelo menos uma duração.');
        S.semanas = [...new Set((S.semanas || []).map(Number).filter((x) => x >= 1 && x <= 12))].sort((a, b) => a - b); if (S.ativo && !S.semanas.length) throw erro(400, 'Passeio: deixe pelo menos uma opção de semanas.'); }
      if (v.extras) { const I = v.extras.itens_nossos || {}; I.valor_cao = num(I.valor_cao, 'item do cão'); I.valor_gato = num(I.valor_gato, 'item do gato'); const BA = v.extras.banho || {}; BA.valor = num(BA.valor || 0, 'banho'); if (BA.ativo && !(BA.valor > 0)) throw erro(400, 'Banho: coloque o valor antes de ligar.'); }
      if (v.festivas) { const D = /^\d{4}-\d{2}-\d{2}$/; v.festivas.extras = (v.festivas.extras || []).filter((x) => D.test(x.de || '')).map((x) => ({ de: x.de, ate: D.test(x.ate || '') && x.ate >= x.de ? x.ate : x.de, nome: txt(x.nome, 40) || 'Data festiva' })).slice(0, 60);
        v.festivas.ignorar = (v.festivas.ignorar || []).filter((x) => D.test(x)).slice(0, 60); }
      if (v.passeio) { if (v.passeio.ativo && (!(v.passeio.duracoes || []).length || !(v.passeio.pacotes || []).length)) throw erro(400, 'Passeio: deixe pelo menos uma duração e um pacote (ou desligue o passeio).'); for (const d of v.passeio.duracoes || []) if (!(Number(d.min) > 0 && Number(d.preco) >= 0)) throw erro(400, 'Passeio: duração ou preço inválido.'); for (const x of v.passeio.pacotes || []) if (!(Number(x.passeios) > 0)) throw erro(400, 'Passeio: pacote inválido.'); }
      for (const p of v.planos) { if (!p.id || !p.nome) throw erro(400, 'Todo plano precisa de nome.'); if (!(Number(p.visitas) > 0)) throw erro(400, `Plano ${p.nome}: número de visitas inválido.`); if (!(Number(p.desconto) >= 0 && Number(p.desconto) < 90)) throw erro(400, `Plano ${p.nome}: desconto inválido.`); }
    }
    if (JSON.stringify(v).length > 200000) throw erro(400, 'Conteúdo grande demais.');
    if (k === 'pagamento') {
      const T = v.ted || {}; const SN = v.sinal || {}; const R = v.recibo || {}; const F = v.formas || {};
      const ted = { banco: txt(T.banco, 60), agencia: txt(T.agencia, 12), conta: txt(T.conta, 24), tipo: txt(T.tipo, 30) || 'Conta corrente', titular: txt(T.titular, 80), documento: txt(T.documento, 20) };
      if (F.ted && !(ted.banco && ted.agencia && ted.conta && ted.titular)) throw erro(400, 'Para aceitar TED, preencha banco, agência, conta e titular.');
      const pct = Math.round(Number(SN.pct)); if (SN.ativo && !(pct >= 10 && pct <= 90)) throw erro(400, 'Entrada: escolha de 10% a 90%.');
      if (!F.pix && !F.ted) throw erro(400, 'Deixe pelo menos uma forma de pagamento (Pix ou TED).');
      v = { texto: txt(v.texto, 200), formas: { pix: !!F.pix, ted: !!F.ted }, ted,
        sinal: { ativo: !!SN.ativo, a_partir_dias: Math.max(1, Math.min(60, Math.round(Number(SN.a_partir_dias) || 1))), pct: SN.ativo ? pct : (pct >= 10 && pct <= 90 ? pct : 50), restante: ['inicio', 'meio', 'fim'].includes(SN.restante) ? SN.restante : 'meio' },
        recibo: { emissor: txt(R.emissor, 80), documento: txt(R.documento, 20), endereco: txt(R.endereco, 120), cidade: txt(R.cidade, 60) || 'São Paulo', assinatura: txt(R.assinatura, 60), mensagem: txt(R.mensagem, 120) } };
    }
    if (k === 'escala') {
      const HH = /^([01]\d|2[0-3]):[0-5]\d$/; const dias = {};
      for (let i = 0; i < 7; i++) { const d = (v.dias || {})[i] || {}; const de = HH.test(d.de || '') ? d.de : '07:00', ate = HH.test(d.ate || '') || d.ate === '24:00' ? d.ate : '22:00';
        if (d.ativo && de >= ate) throw erro(400, `${['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][i]}: o fim precisa ser depois do começo.`); dias[i] = { ativo: !!d.ativo, de, ate }; }
      const per = (Array.isArray(v.periodos) && v.periodos.length ? v.periodos : c.Escala.PADRAO.periodos).slice(0, 4).map((p, i) => ({ id: String(p.id || 'p' + i).replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'p' + i, nome: txt(p.nome, 20) || 'Período', de: HH.test(p.de || '') ? p.de : '00:00', ate: HH.test(p.ate || '') || p.ate === '24:00' ? p.ate : '24:00' }));
      for (const p of per) if (p.de >= (p.ate === '24:00' ? '24:00' : p.ate)) throw erro(400, `Período ${p.nome}: o fim precisa ser depois do começo.`);
      const n = (x, a, b, d) => { const y = Number(x); return y >= a && y <= b ? y : d; };
      const DS = v.deslocamento || {}; const nn = (x, a, b, d) => { const y = Number(x); return isFinite(y) && y >= a && y <= b ? y : d; };
      const desl = { ativo: DS.ativo !== false, velocidade_kmh: nn(DS.velocidade_kmh, 5, 60, 18), fator_ruas: nn(DS.fator_ruas, 1, 2.5, 1.4), folga_min: nn(DS.folga_min, 0, 60, 10), tolerancia_min: nn(DS.tolerancia_min, 0, 30, 10), mesmo_distrito_min: nn(DS.mesmo_distrito_min, 0, 120, 15), mesma_zona_min: nn(DS.mesma_zona_min, 0, 180, 35), outra_zona_min: nn(DS.outra_zona_min, 0, 240, 60) };
      v = { deslocamento: desl, dias, periodos: per, passo_min: [15, 30, 60, 90, 120].includes(Number(v.passo_min)) ? Number(v.passo_min) : 60, intervalo_min: n(v.intervalo_min, 0, 180, 30), antecedencia_horas: n(v.antecedencia_horas, 0, 72, 3), dias_a_frente: n(v.dias_a_frente, 7, 62, 60) };
    }
    if (k === 'distribuicao') { const ids = (await db.all('SELECT id FROM equipe WHERE ativo')).map((x) => x.id); const ok = (x) => (ids.includes(Number(x)) ? Number(x) : null);
      v = { caes: ok(v.caes), gatos: ok(v.gatos), misto: ok(v.misto), dupla: (Array.isArray(v.dupla) ? v.dupla : []).map(ok).filter(Boolean).slice(0, 2), decide: v.decide === 'auto' ? 'auto' : 'tutu' }; }
    if (k === 'fidelidade') {
      for (const x of ['por_visita', 'por_real_loja', 'resgate_pontos', 'resgate_valor', 'bonus_indicacao', 'bonus_aniversario', 'validade_cupom_dias', 'cashback_loja', 'uso_max_pct', 'uso_minimo_reais']) if (v[x] != null && !(Number(v[x]) >= 0)) throw erro(400, 'Número inválido: ' + x);
      // (v5.6) pontos fixos: cuidado contratado e compra na lojinha rendem X patinhas; N patinhas = R$ 1. Sem %.
      const inteiro = (x, nome, max) => { const n = Math.round(Number(x)); if (!(n >= 0 && n <= max)) throw erro(400, `${nome}: de 0 a ${max}.`); return n; };
      v.modelo = 'pontos';
      v.por_contratacao = inteiro(v.por_contratacao == null ? 2 : v.por_contratacao, 'Patinhas por cuidado contratado', 1000);
      v.por_compra_loja = inteiro(v.por_compra_loja == null ? 1 : v.por_compra_loja, 'Patinhas por compra na lojinha', 1000);
      v.patinhas_por_real = inteiro(v.patinhas_por_real == null ? 10 : v.patinhas_por_real, 'Quantas patinhas valem R$ 1', 1000); if (v.patinhas_por_real < 1) throw erro(400, 'Quantas patinhas valem R$ 1: pelo menos 1.');
      v.valor_patinha = Math.round(1 / v.patinhas_por_real * 10000) / 10000; v.cashback_planos = {}; v.cashback_loja = 0; v.bonus_aniversario = 0; v.por_real_loja = 0;
      v.bonus_indicacao = inteiro(v.bonus_indicacao || 0, 'Patinhas por indicação', 1000);
      if (v.resgate_pontos != null) { v.resgate_pontos = inteiro(v.resgate_pontos, 'Patinhas para trocar por cupom', 100000); v.resgate_valor = Math.round(v.resgate_pontos * v.valor_patinha * 100) / 100; }
      if (Number(v.uso_max_pct) > 50) throw erro(400, 'As patinhas podem cobrir no máximo 50% do pedido (para a lojinha sempre ter lucro).');
      if (v.niveis != null) { if (!Array.isArray(v.niveis) || !v.niveis.length || v.niveis.length > 8) throw erro(400, 'Deixe de 1 a 8 níveis.');
        v.niveis = v.niveis.map((n, i) => ({ id: String(n.id || 'n' + i).replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'n' + i, nome: txt(n.nome, 24) || 'Nível ' + (i + 1), pedidos: Math.max(0, Math.round(Number(n.pedidos) || 0)), bonus: 0, patinhas: Math.max(0, Math.min(1000, Math.round(Number(n.patinhas) || 0))), cor: /^#[0-9a-f]{6}$/i.test(n.cor || '') ? n.cor : '#C98B5B', beneficio: txt(n.beneficio, 120) || '' }))
          .sort((a, b) => a.pedidos - b.pedidos); v.niveis[0].pedidos = 0; }
    }
    if (k === 'geral' && v.site_url != null) { v.site_url = String(v.site_url).trim(); if (v.site_url && !/^https:\/\/[^\s<>"']+$/i.test(v.site_url)) throw erro(400, 'Endereço do site: comece com https:// (ex.: https://toca-pet.pages.dev).'); }
    if (k === 'loja') { if (!(Number(v.taxa_entrega || 0) >= 0) || !(Number(v.pedido_minimo || 0) >= 0)) throw erro(400, 'Valor inválido.'); v.retirar = false; if (!v.entrega_na_visita && !v.entrega_endereco) throw erro(400, 'Deixe pelo menos um jeito de entrega ligado.'); }
    await salvarCfg(k, v);
    await auditar(req, 'Editou: ' + { site: 'conteúdo do site', planos: 'planos e preços', geral: 'configurações gerais', pix: 'Pix', loja: 'lojinha', fidelidade: 'patinhas', tarefas: 'checklist da visita', escala: 'escala de horários', distribuicao: 'distribuição dos pedidos' }[k], k === 'loja' ? (v.visivel ? 'lojinha ligada no site' : 'lojinha desligada do site') : null);
    res.json(await cfg(k));
  }));

  // ------------------------------------------------ bairros atendidos
  app.get('/api/admin/bairros', auth, h(async (req, res) => {
    const l = await db.all('SELECT nome, zona, ativo, lat, lng, raio_m, apelidos, proprio FROM bairros ORDER BY zona, nome');
    const cli = await db.all("SELECT bairro, lat, lng FROM clientes WHERE bairro IS NOT NULL OR lat IS NOT NULL");
    const conta = {}; for (const x of cli) { const d = Bairros.distritoDe(x.bairro) || Bairros.porPonto(x.lat, x.lng); if (d) conta[d] = (conta[d] || 0) + 1; }
    const esp = await db.all('SELECT bairro FROM lista_espera WHERE NOT atendido'); const espera = {}; for (const x of esp) { const d = Bairros.distritoDe(x.bairro); if (d) espera[d] = (espera[d] || 0) + 1; }
    res.json(l.map((b) => ({ ...b, raio_m: b.raio_m || 1500, clientes: conta[b.nome] || 0, espera: espera[b.nome] || 0 })));
  }));
  app.put('/api/admin/bairros', auth, h(async (req, res) => {
    const b = req.body || {}; const nomes = (Array.isArray(b.nomes) ? b.nomes : [b.nome]).filter(Boolean).map(String);
    if (b.zona) { await db.run('UPDATE bairros SET ativo=? WHERE zona=?', [!!b.ativo, String(b.zona)]); await auditar(req, (b.ativo ? 'Ligou' : 'Desligou') + ' a zona inteira', b.zona); return res.json({ ok: true }); }
    await db.run('UPDATE bairros SET ativo=? WHERE nome = ANY(?::text[])', [!!b.ativo, nomes]);
    await auditar(req, (b.ativo ? 'Ligou' : 'Desligou') + ' bairro', nomes.join(', ')); res.json({ ok: true });
  }));
  // (v4.5) acrescentar / editar bairros marcando no mapa (ponto + raio + outros nomes que vêm no CEP)
  const nomeBairro = (x) => String(x == null ? '' : x).replace(/[<>"]/g, '').replace(/\s+/g, ' ').trim();
  const zonaOk = (x) => { const z = nomeBairro(x).slice(0, 40); if (z.length < 2) throw erro(400, 'Escolha a zona (ex.: Zona Sul).'); return z; };
  const pontoOk = (b, obrigatorio) => {
    if (b.lat == null || b.lat === '' || b.lng == null || b.lng === '') { if (obrigatorio) throw erro(400, 'Toque no mapa para marcar onde fica o bairro.'); return null; }
    const lat = Number(b.lat), lng = Number(b.lng);
    if (!isFinite(lat) || !isFinite(lng) || lat < -25.5 || lat > -22 || lng < -48.5 || lng > -44.5) throw erro(400, 'O ponto ficou fora da região de São Paulo. Marque de novo no mapa.');
    return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
  };
  const raioOk = (x) => Math.min(5000, Math.max(300, Math.round(Number(x) || 1500)));
  const apelidosOk = (x) => Bairros.listaApelidos(Array.isArray(x) ? x.join(',') : x).map((a) => nomeBairro(a).slice(0, 60)).filter(Boolean).join(', ') || null;
  const jaExiste = async (nome, menos) => { const t = Bairros.tirar(nome); const l = await db.all('SELECT nome FROM bairros'); return l.find((b) => Bairros.tirar(b.nome) === t && b.nome !== menos); };
  app.get('/api/admin/bairros/procurar', auth, h(async (req, res) => {
    const q = nomeBairro(req.query.q).slice(0, 120); if (q.length < 3) throw erro(400, 'Escreva o nome do bairro.');
    const p = await geocodificar(/s[aã]o paulo|\bsp\b/i.test(q) ? q + ', Brasil' : q + ', São Paulo, SP, Brasil');
    if (!p) throw erro(404, 'Não achei no mapa. Arraste o mapa e toque no lugar certo.');
    res.json(p);
  }));
  app.post('/api/admin/bairros/novo', auth, h(async (req, res) => {
    const b = req.body || {}; const nome = nomeBairro(b.nome).slice(0, 60);
    if (nome.length < 2) throw erro(400, 'Escreva o nome do bairro.');
    if (await jaExiste(nome)) throw erro(409, `"${nome}" já está na lista. Use o botão 📍 dele para marcar no mapa.`);
    const zona = zonaOk(b.zona); const p = pontoOk(b, true);
    await db.run('INSERT INTO bairros (nome, zona, ativo, lat, lng, raio_m, apelidos, proprio, atualizado_em) VALUES (?,?,?,?,?,?,?,TRUE,NOW())',
      [nome, zona, b.ativo !== false, p.lat, p.lng, raioOk(b.raio_m), apelidosOk(b.apelidos)]);
    await recarregarBairros(); await auditar(req, 'Acrescentou bairro', `${nome} (${zona})`);
    res.json({ ok: true, nome });
  }));
  app.put('/api/admin/bairros/item', auth, h(async (req, res) => {
    const b = req.body || {}; const atual = await db.get('SELECT * FROM bairros WHERE nome=?', [String(b.nome || '')]);
    if (!atual) throw erro(404, 'Bairro não encontrado.');
    const o = { raio_m: raioOk(b.raio_m), apelidos: apelidosOk(b.apelidos) };
    const p = pontoOk(b, atual.proprio); o.lat = p ? p.lat : null; o.lng = p ? p.lng : null;
    if (atual.proprio) {
      o.zona = zonaOk(b.zona || atual.zona);
      const novo = nomeBairro(b.novo_nome || atual.nome).slice(0, 60); if (novo.length < 2) throw erro(400, 'Escreva o nome do bairro.');
      if (novo !== atual.nome && (await jaExiste(novo, atual.nome))) throw erro(409, `"${novo}" já está na lista.`);
      o.nome = novo;
    }
    if ('ativo' in b) o.ativo = !!b.ativo;
    const campos = Object.keys(o);
    await db.run(`UPDATE bairros SET ${campos.map((k) => k + '=?').join(', ')}, atualizado_em=NOW() WHERE nome=?`, [...campos.map((k) => o[k]), atual.nome]);
    await recarregarBairros(); await auditar(req, 'Editou bairro no mapa', o.nome && o.nome !== atual.nome ? `${atual.nome} → ${o.nome}` : atual.nome);
    res.json({ ok: true, nome: o.nome || atual.nome });
  }));
  app.delete('/api/admin/bairros/item', auth, h(async (req, res) => {
    const nome = String(req.query.nome || ''); const atual = await db.get('SELECT nome, proprio FROM bairros WHERE nome=?', [nome]);
    if (!atual) throw erro(404, 'Bairro não encontrado.');
    if (!atual.proprio) throw erro(400, 'Os distritos de São Paulo não podem ser apagados: é só desligar.');
    await db.run('DELETE FROM bairros WHERE nome=? AND proprio', [nome]);
    await recarregarBairros(); await auditar(req, 'Apagou bairro acrescentado', nome); res.json({ ok: true });
  }));

  // ------------------------------------------------ equipe
  // (v5.5) com o Administrador separado, ele não aparece para escolher quem cuida (só em Perfis e equipe, com ?todos=1)
  app.get('/api/admin/equipe', auth, h(async (req, res) => res.json(semLocalEquipe(req, await db.all(`SELECT ${EQUIPE_CAMPOS} FROM equipe ${c.tutuId() && req.query.todos !== '1' ? "WHERE papel<>'dono'" : ''} ORDER BY ativo DESC, CASE papel WHEN 'dono' THEN 0 ELSE 1 END, id`)))));
  app.post('/api/admin/equipe', auth, somenteDono, h(async (req, res) => {
    const b = req.body || {}; const nome = txt(b.nome, 80); const soPerfil = !!b.so_perfil;
    // (v4) perfil sem login: fica dentro do mesmo painel (troca com um toque), não precisa de e-mail nem senha
    const email = soPerfil ? `perfil-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@perfil.local` : String(b.email || '').trim().toLowerCase();
    if (!nome) throw erro(400, 'Escreva o nome.'); if (!emailOk(email)) throw erro(400, 'E-mail inválido (é o login no painel).');
    if (await db.get('SELECT id FROM equipe WHERE lower(email)=?', [email])) throw erro(409, 'Já existe alguém da equipe com este e-mail.');
    const senha = senhaProvisoria() + senhaProvisoria().slice(-2);
    const r = await db.get('INSERT INTO equipe (nome, email, telefone, senha_hash, senha_prov, papel, especialidade, cor, bio, bio_caes, bio_gatos, frase, so_perfil) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id',
      [nome, email, telefoneBR(b.telefone), await bcrypt.hash(senha, 10), soPerfil ? null : cifrar(senha), ['dono', 'freelancer'].includes(b.papel) ? b.papel : 'cuidador', ['caes', 'gatos', 'ambos'].includes(b.especialidade) ? b.especialidade : 'ambos', /^#[0-9a-f]{6}$/i.test(b.cor || '') ? b.cor : '#8E7CC3',
        txt(b.bio, 600), txt(b.bio_caes, 600), txt(b.bio_gatos, 600), txt(b.frase, 160), soPerfil]);
    if (c.Perfis) await c.Perfis.darSlugs().catch(() => {});   // (v4.9) endereço da página no site (#/equipe/nome)
    await auditar(req, soPerfil ? 'Criou um perfil' : 'Cadastrou alguém na equipe', nome); res.json(soPerfil ? { id: r.id } : { id: r.id, senha });
  }));
  app.put('/api/admin/equipe/:id', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {};
    if (id !== req.usuario.id && req.usuario.papel !== 'dono') throw erro(403, 'Só o administrador principal edita outras pessoas.');
    const o = {}; const soMeu = ['perfil', 'freelancer'].includes(req.usuario.papel);   // (v4.9) perfil e freelancer: só foto, cor, frase e biografia
    if (soMeu) { delete b.nome; delete b.telefone; delete b.especialidade; delete b.email; }
    if ('nome' in b) o.nome = txt(b.nome, 80) || undefined; if ('telefone' in b) o.telefone = telefoneBR(b.telefone);
    if ('bio' in b) o.bio = txt(b.bio, 600); if ('bio_caes' in b) o.bio_caes = txt(b.bio_caes, 600); if ('bio_gatos' in b) o.bio_gatos = txt(b.bio_gatos, 600); if ('frase' in b) o.frase = txt(b.frase, 160); if ('foto' in b) o.foto = b.foto ? Number(b.foto) : null;
    if ('cor' in b && /^#[0-9a-f]{6}$/i.test(b.cor)) o.cor = b.cor;
    if ('especialidade' in b && ['caes', 'gatos', 'ambos'].includes(b.especialidade)) o.especialidade = b.especialidade;
    if (req.usuario.papel === 'dono' && id !== req.usuario.id) { if ('papel' in b) o.papel = ['dono', 'freelancer'].includes(b.papel) ? b.papel : 'cuidador'; if ('ativo' in b) o.ativo = !!b.ativo; }
    if ('email' in b && req.usuario.papel === 'dono') { const e = String(b.email || '').trim().toLowerCase(); if (!emailOk(e)) throw erro(400, 'E-mail inválido.'); if (await db.get('SELECT id FROM equipe WHERE lower(email)=? AND id<>?', [e, id])) throw erro(409, 'E-mail já usado.'); o.email = e; }
    for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
    const ks = Object.keys(o); if (ks.length) await db.run(`UPDATE equipe SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=?`, [...ks.map((k) => o[k]), id]);
    esquecerSessao('equipe', id); await auditar(req, 'Editou a equipe', ks.join(', ')); res.json({ ok: true });
  }));

  // ------------------------------------------------ senhas (gerar, definir, ver a provisória)
  app.get('/api/admin/senhas', auth, h(async (req, res) => {
    const cli = await db.all("SELECT 'cliente' AS tipo, id, nome, coalesce(telefone, email) AS login, email, telefone, foto, status, (senha_prov IS NOT NULL) AS provisoria, ultimo_acesso FROM clientes ORDER BY nome");
    const eq = req.usuario.papel === 'dono' ? await db.all("SELECT 'equipe' AS tipo, id, nome, email AS login, email, telefone, foto, CASE WHEN ativo THEN 'ativo' ELSE 'bloqueado' END AS status, (senha_prov IS NOT NULL) AS provisoria, ultimo_acesso FROM equipe ORDER BY nome") : [];
    res.json([...eq, ...cli]);
  }));
  function tabela(tipo, req) { if (tipo === 'cliente') return 'clientes'; if (tipo === 'equipe') { if (req.usuario.papel !== 'dono') throw erro(403, 'Só o administrador principal mexe na senha da equipe.'); return 'equipe'; } throw erro(404, 'Tipo inválido.'); }
  async function trocarSenha(req, senha) {
    const tb = tabela(req.params.tipo, req), id = Number(req.params.id);
    const r = await db.get(`UPDATE ${tb} SET senha_hash=?, senha_prov=?, sessao=sessao+1 WHERE id=? RETURNING nome, ${tb === 'clientes' ? 'coalesce(telefone, email)' : 'email'} AS login, telefone`, [await bcrypt.hash(senha, 10), cifrar(senha), id]);
    if (!r) throw erro(404, 'Conta não encontrada.');
    esquecerSessao(req.params.tipo, id);
    if (tb === 'clientes') notificar(id, 'Sua senha foi trocada', 'Entre com a senha nova que te passamos e, se quiser, troque por uma sua em Meus dados.', null);
    await auditar(req, 'Trocou a senha', `${req.params.tipo}: ${r.nome}`);
    return { senha, login: r.login, nome: r.nome, telefone: r.telefone };
  }
  app.post('/api/admin/senhas/:tipo/:id/gerar', auth, h(async (req, res) => res.json(await trocarSenha(req, senhaProvisoria()))));
  app.post('/api/admin/senhas/:tipo/:id/definir', auth, h(async (req, res) => {
    const s = String((req.body || {}).senha || ''); if (s.length < 6) throw erro(400, 'A senha precisa ter pelo menos 6 letras ou números.');
    if (req.params.tipo === 'equipe' && s.length < 8) throw erro(400, 'Senha do painel: pelo menos 8 letras ou números.');
    res.json(await trocarSenha(req, s));
  }));
  app.get('/api/admin/senhas/:tipo/:id/ver', auth, h(async (req, res) => {
    const tb = tabela(req.params.tipo, req); const r = await db.get(`SELECT nome, senha_prov FROM ${tb} WHERE id=?`, [Number(req.params.id)]);
    if (!r) throw erro(404, 'Conta não encontrada.');
    await auditar(req, 'Viu a senha', `${req.params.tipo}: ${r.nome}`);
    if (!r.senha_prov) return res.json({ senha: null, motivo: 'A pessoa escolheu uma senha só dela: ela fica guardada de um jeito que ninguém consegue ler (nem o sistema). Para ajudar, gere uma senha nova.' });
    res.json({ senha: decifrar(r.senha_prov) });
  }));

  // ------------------------------------------------ mapa ao vivo
  app.post('/api/admin/localizacao', auth, h(async (req, res) => {
    const b = req.body || {}; const lat = Number(b.lat), lng = Number(b.lng);
    // (v4.5) perfil sem login (ex.: Carina no mesmo login): o celular dela manda a posição para o perfil dela, não para o do TuTu
    let quem = req.usuario.id;
    if (b.perfil && Number(b.perfil) !== quem && ['dono', 'cuidador'].includes(req.usuario.papel)) { const p = await db.get('SELECT id FROM equipe WHERE id=? AND so_perfil AND ativo', [Number(b.perfil) || 0]); if (p) quem = p.id; }
    // (v5.5) Administrador separado: o celular no perfil Administrador é o do TuTu; a posição vai para o perfil dele (o Administrador não aparece no mapa)
    if (quem === req.usuario.id && req.usuario.papel === 'dono' && c.tutuId()) quem = c.tutuId();
    if ('em_servico' in b) await db.run('UPDATE equipe SET em_servico=? WHERE id=?', [!!b.em_servico, quem]);
    if (b.lat != null && b.lng != null && isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)) await db.run('UPDATE equipe SET lat=?, lng=?, local_em=NOW() WHERE id=?', [lat, lng, quem]);
    res.json({ ok: true });
  }));
  app.get('/api/admin/mapa', auth, somenteAdminMapa, h(async (req, res) => {
    const clientes = await db.all(`SELECT c.id, c.nome, c.foto, c.bairro, c.rua, c.numero, c.lat, c.lng, c.status,
        (SELECT json_agg(json_build_object('nome', p.nome, 'especie', p.especie)) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets,
        EXISTS (SELECT 1 FROM contratos k WHERE k.cliente_id=c.id AND k.status='ativo') AS ativo
      FROM clientes c WHERE c.lat IS NOT NULL`);
    const semPonto = Number((await db.get("SELECT COUNT(*) AS n FROM clientes WHERE lat IS NULL AND rua IS NOT NULL")).n);
    const equipe = await db.all("SELECT id, nome, foto, cor, em_servico, lat, lng, local_em FROM equipe WHERE ativo AND lat IS NOT NULL AND local_em > NOW() - INTERVAL '12 hours'");
    const visitas = await db.all("SELECT v.id, v.cliente_id, v.horario, v.status, v.cuidador_id FROM visitas v WHERE v.data=? AND v.status<>'cancelada'", [hoje()]);
    res.json({ clientes, equipe, visitas, sem_ponto: semPonto });
  }));
  app.post('/api/admin/mapa/localizar-todos', auth, somenteAdminMapa, h(async (req, res) => {
    const l = await db.all('SELECT id FROM clientes WHERE lat IS NULL AND rua IS NOT NULL LIMIT 15');
    let n = 0; for (const x of l) { await localizarCliente(x.id); const r = await db.get('SELECT lat FROM clientes WHERE id=?', [x.id]); if (r.lat != null) n++; await new Promise((ok) => setTimeout(ok, 1100)); }
    res.json({ tentados: l.length, achados: n });
  }));

  // ------------------------------------------------ avaliações, lista de espera, auditoria
  app.get('/api/admin/avaliacoes', auth, h(async (req, res) => res.json(await db.all('SELECT a.*, c.nome AS cliente, c.foto AS cliente_foto FROM avaliacoes a JOIN clientes c ON c.id=a.cliente_id ORDER BY a.id DESC LIMIT 300'))));
  app.put('/api/admin/avaliacoes/:id', auth, h(async (req, res) => { await db.run('UPDATE avaliacoes SET publicar=? WHERE id=?', [!!(req.body || {}).publicar, Number(req.params.id)]); await auditar(req, (req.body || {}).publicar ? 'Publicou avaliação no site' : 'Tirou avaliação do site', '#' + req.params.id); res.json({ ok: true }); }));
  app.get('/api/admin/espera', auth, h(async (req, res) => res.json(await db.all('SELECT * FROM lista_espera ORDER BY atendido, id DESC LIMIT 500'))));
  app.put('/api/admin/espera/:id', auth, h(async (req, res) => { await db.run('UPDATE lista_espera SET atendido=? WHERE id=?', [!!(req.body || {}).atendido, Number(req.params.id)]); res.json({ ok: true }); }));
  app.get('/api/admin/auditoria', auth, h(async (req, res) => {
    const pg = Math.max(0, Number(req.query.pagina) || 0); const q = String(req.query.busca || '').trim().toLowerCase();
    res.json(await db.all(`SELECT * FROM auditoria ${q ? "WHERE lower(acao || ' ' || coalesce(detalhe,'') || ' ' || coalesce(quem,'')) LIKE ?" : ''} ORDER BY id DESC LIMIT 100 OFFSET ?`, q ? ['%' + q + '%', pg * 100] : [pg * 100]));
  }));
};
