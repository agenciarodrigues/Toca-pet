// Rotas do painel administrador (APK). Só a equipe (você, sua esposa e quem você cadastrar) entra aqui.
'use strict';
module.exports = function (c) {
  const { app, db, h, erro, so, txt, cifrar, decifrar, senhaProvisoria, validarCPF, telefoneBR, emailOk, auditar, cfg, salvarCfg, assinar,
    autenticar, somenteDono, travaLogin, esquecerSessao, guardarArquivo, localizarCliente, bairroAtendido, cobrancaPix, criarCiclo, Precos, Pix, Bairros, bcrypt } = c;
  const auth = autenticar('equipe');
  const hoje = () => Precos.iso(new Date(Date.now() - 3 * 3600000));   // dia de São Paulo
  const notificar = (cliente_id, titulo, texto, link) => db.run('INSERT INTO notificacoes (cliente_id, titulo, texto, link) VALUES (?,?,?,?)', [cliente_id, titulo, texto || null, link || null]).catch(() => {});
  const EQUIPE_CAMPOS = 'id, nome, email, telefone, papel, especialidade, foto, cor, bio, bio_caes, bio_gatos, frase, ativo, em_servico, lat, lng, local_em, ultimo_acesso, criado_em, (senha_prov IS NOT NULL) AS senha_provisoria';

  // ------------------------------------------------ entrar
  app.post('/api/admin/entrar', h(async (req, res) => {
    const b = req.body || {}; const email = String(b.email || '').trim().toLowerCase(); const senha = String(b.senha || '');
    if (!email || !senha) throw erro(400, 'Escreva o e-mail e a senha.');
    const trava = travaLogin('e:' + email);
    const u = await db.get('SELECT * FROM equipe WHERE lower(email)=?', [email]);
    if (!u || !u.ativo || !(await bcrypt.compare(senha, u.senha_hash))) { trava.falhou(); await auditar({ ip: req.ip }, 'Tentativa de entrar no painel (errou)', email); throw erro(401, 'E-mail ou senha não conferem.'); }
    trava.ok(); await db.run('UPDATE equipe SET ultimo_acesso=NOW() WHERE id=?', [u.id]);
    req.usuario = { t: 'equipe', id: u.id, nome: u.nome }; await auditar(req, 'Entrou no painel', null);
    res.json({ token: assinar({ t: 'equipe', id: u.id, s: u.sessao, nome: u.nome }), eu: await db.get(`SELECT ${EQUIPE_CAMPOS} FROM equipe WHERE id=?`, [u.id]) });
  }));
  app.get('/api/admin/eu', auth, h(async (req, res) => {
    await db.run('UPDATE equipe SET ultimo_acesso=NOW() WHERE id=?', [req.usuario.id]);
    res.json(await db.get(`SELECT ${EQUIPE_CAMPOS} FROM equipe WHERE id=?`, [req.usuario.id]));
  }));
  app.put('/api/admin/senha', auth, h(async (req, res) => {
    const b = req.body || {}; const u = await db.get('SELECT senha_hash FROM equipe WHERE id=?', [req.usuario.id]);
    if (!(await bcrypt.compare(String(b.atual || ''), u.senha_hash))) throw erro(400, 'A senha atual não confere.');
    if (String(b.nova || '').length < 8) throw erro(400, 'A senha nova do painel precisa ter pelo menos 8 letras ou números.');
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
      (SELECT COUNT(*) FROM loja_pedidos WHERE status IN ('pago','separando')) AS loja`, [hoje()]);
    res.json(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v)])));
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
    const hojeLista = await db.all(`SELECT v.id, v.horario, v.status, v.tipo, c.id AS cliente_id, c.nome AS cliente, c.bairro, c.foto AS cliente_foto, e.nome AS cuidador, e.cor AS cuidador_cor,
        (SELECT json_agg(json_build_object('nome', p.nome, 'especie', p.especie, 'foto', p.foto)) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id WHERE v.data=? AND v.status<>'cancelada'
      ORDER BY CASE v.horario WHEN 'manha' THEN 1 WHEN 'tarde' THEN 2 ELSE 3 END, v.id`, [d]);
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
    const cli = await db.get('SELECT id, nome, email, telefone, cpf, rg, cep, rua, numero, complemento, bairro, cidade, uf, lat, lng, como_entrar, observacoes, nota_interna, foto, status, emergencia_nome, emergencia_tel, codigo_indicacao, indicado_por, (SELECT nome FROM clientes x WHERE x.id=clientes.indicado_por) AS indicado_por_nome, aceite_termos_em, ultimo_acesso, criado_em, (senha_prov IS NOT NULL) AS senha_provisoria FROM clientes WHERE id=?', [id]);
    if (!cli) throw erro(404, 'Cliente não encontrado.');
    const area = cli.bairro ? await bairroAtendido(cli.bairro) : { distrito: null, atendido: null };
    const [pets, contratos, visitas, pagamentos, avaliacoes] = await Promise.all([
      db.all('SELECT * FROM pets WHERE cliente_id=? ORDER BY ativo DESC, id', [id]),
      db.all('SELECT * FROM contratos WHERE cliente_id=? ORDER BY id DESC', [id]),
      db.all(`SELECT v.*, v.data::text AS data, e.nome AS cuidador FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id WHERE v.cliente_id=? AND v.status<>'cancelada' ORDER BY v.data DESC, v.id DESC LIMIT 120`, [id]),
      db.all('SELECT * FROM pagamentos WHERE cliente_id=? ORDER BY id DESC', [id]),
      db.all('SELECT * FROM avaliacoes WHERE cliente_id=? ORDER BY id DESC', [id])
    ]);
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
    const p = [de, ate]; let extra = ''; if (req.query.cuidador) { extra = ' AND v.cuidador_id=?'; p.push(Number(req.query.cuidador)); }
    res.json(await db.all(`SELECT v.*, v.data::text AS data, c.nome AS cliente, c.foto AS cliente_foto, c.bairro, c.rua, c.numero, c.lat, c.lng, c.como_entrar, c.telefone,
        e.nome AS cuidador, e.cor AS cuidador_cor,
        (SELECT json_agg(json_build_object('id', p.id, 'nome', p.nome, 'especie', p.especie, 'foto', p.foto)) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id
      WHERE v.data BETWEEN ? AND ? ${extra} ORDER BY v.data, CASE v.horario WHEN 'manha' THEN 1 WHEN 'tarde' THEN 2 ELSE 3 END, v.id`, p));
  }));
  app.get('/api/admin/visitas/:id', auth, h(async (req, res) => {
    const v = await db.get(`SELECT v.*, v.data::text AS data, c.nome AS cliente, c.foto AS cliente_foto, c.telefone, c.rua, c.numero, c.complemento, c.bairro, c.lat, c.lng, c.como_entrar, c.observacoes, e.nome AS cuidador
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id WHERE v.id=?`, [Number(req.params.id)]);
    if (!v) throw erro(404, 'Visita não encontrada.');
    const pets = await db.all('SELECT * FROM pets WHERE cliente_id=? AND ativo', [v.cliente_id]);
    res.json({ ...v, pets });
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
    const fotos = (Array.isArray(b.fotos) ? b.fotos : []).map(Number).filter(Boolean).slice(0, 12);
    if (fotos.length) await db.run("UPDATE arquivos SET dono_tipo='cliente', dono_id=? WHERE id = ANY(?::int[])", [v.cliente_id, fotos]);   // o cliente passa a ver as fotos
    const tarefas = (Array.isArray(b.tarefas) ? b.tarefas : []).slice(0, 20).map((x) => ({ t: String(x.t || '').slice(0, 60), ok: !!x.ok })).filter((x) => x.t);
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
    await db.run("UPDATE pagamentos SET status='pago', pago_em=NOW() WHERE id=?", [p.id]);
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
    const l = await db.all('SELECT m.id, m.de, m.texto, m.foto, m.criado_em, e.nome AS equipe_nome FROM mensagens m LEFT JOIN equipe e ON e.id=m.equipe_id WHERE m.cliente_id=? ORDER BY m.id DESC LIMIT 300', [id]);
    await db.run("UPDATE mensagens SET lida=TRUE WHERE cliente_id=? AND de='cliente' AND NOT lida", [id]);
    res.json({ cliente: await db.get('SELECT id, nome, foto, telefone FROM clientes WHERE id=?', [id]), mensagens: l.reverse() });
  }));
  app.post('/api/admin/conversas/:id', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {}; const texto = txt(b.texto, 2000); const foto = b.foto ? Number(b.foto) : null;
    if (!texto && !foto) throw erro(400, 'Escreva a mensagem.');
    if (!(await db.get('SELECT id FROM clientes WHERE id=?', [id]))) throw erro(404, 'Cliente não encontrado.');
    if (foto) await db.run("UPDATE arquivos SET dono_tipo='cliente', dono_id=?, publico=FALSE WHERE id=?", [id, foto]);
    res.json(await db.get("INSERT INTO mensagens (cliente_id, de, equipe_id, texto, foto) VALUES (?, 'equipe', ?, ?, ?) RETURNING id, de, texto, foto, criado_em", [id, req.usuario.id, texto, foto]));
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
    res.json({ site: await cfg('site'), planos: await cfg('planos'), geral: await cfg('geral'), pix: await cfg('pix'), loja: await cfg('loja'), fidelidade: await cfg('fidelidade'), tarefas: await cfg('tarefas') });
  }));
  app.put('/api/admin/config/:chave', auth, h(async (req, res) => {
    const k = req.params.chave; if (!['site', 'planos', 'geral', 'pix', 'loja', 'fidelidade', 'tarefas'].includes(k)) throw erro(404, 'Configuração não encontrada.');
    let v = req.body || {};
    if (k === 'pix' && v.chave) {
      const d = so(v.chave); if ((v.tipo === 'cpf' && !validarCPF(d))) throw erro(400, 'CPF da chave Pix inválido.');
      const n = Pix.chaveNormal(v.chave, v.tipo || ''); v = { ...v, chave: n.chave, tipo: n.tipo };
    }
    if (k === 'planos') {
      const P = v.precos || {}; for (const x of ['visita_cao', 'visita_gato', 'segunda_visita', 'pet_adicional']) if (!(Number(P[x]) >= 0)) throw erro(400, 'Preço inválido: ' + x);
      if (!Array.isArray(v.planos) || !v.planos.length) throw erro(400, 'Deixe pelo menos um plano.');
      if (v.passeio) { if (v.passeio.ativo && (!(v.passeio.duracoes || []).length || !(v.passeio.pacotes || []).length)) throw erro(400, 'Passeio: deixe pelo menos uma duração e um pacote (ou desligue o passeio).'); for (const d of v.passeio.duracoes || []) if (!(Number(d.min) > 0 && Number(d.preco) >= 0)) throw erro(400, 'Passeio: duração ou preço inválido.'); for (const x of v.passeio.pacotes || []) if (!(Number(x.passeios) > 0)) throw erro(400, 'Passeio: pacote inválido.'); }
      for (const p of v.planos) { if (!p.id || !p.nome) throw erro(400, 'Todo plano precisa de nome.'); if (!(Number(p.visitas) > 0)) throw erro(400, `Plano ${p.nome}: número de visitas inválido.`); if (!(Number(p.desconto) >= 0 && Number(p.desconto) < 90)) throw erro(400, `Plano ${p.nome}: desconto inválido.`); }
    }
    if (JSON.stringify(v).length > 200000) throw erro(400, 'Conteúdo grande demais.');
    if (k === 'fidelidade') {
      for (const x of ['por_visita', 'por_real_loja', 'resgate_pontos', 'resgate_valor', 'bonus_indicacao', 'bonus_aniversario', 'validade_cupom_dias', 'cashback_loja', 'uso_max_pct', 'uso_minimo_reais']) if (v[x] != null && !(Number(v[x]) >= 0)) throw erro(400, 'Número inválido: ' + x);
      if (v.valor_patinha != null && !(Number(v.valor_patinha) >= 0.01 && Number(v.valor_patinha) <= 10)) throw erro(400, 'Valor da patinha: entre R$ 0,01 e R$ 10.');
      if (Number(v.uso_max_pct) > 50) throw erro(400, 'O cashback pode pagar no máximo 50% do pedido (para a lojinha sempre ter lucro).');
      if (Number(v.cashback_loja) > 20) throw erro(400, 'Cashback da lojinha: no máximo 20%.');
      for (const [pl, pct] of Object.entries(v.cashback_planos || {})) if (!(Number(pct) >= 0 && Number(pct) <= 20)) throw erro(400, `Cashback do plano ${pl}: de 0% a 20%.`);
      if (v.niveis != null) { if (!Array.isArray(v.niveis) || !v.niveis.length || v.niveis.length > 8) throw erro(400, 'Deixe de 1 a 8 níveis.');
        v.niveis = v.niveis.map((n, i) => ({ id: String(n.id || 'n' + i).replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'n' + i, nome: txt(n.nome, 24) || 'Nível ' + (i + 1), pedidos: Math.max(0, Math.round(Number(n.pedidos) || 0)), bonus: Math.max(0, Math.min(200, Number(n.bonus) || 0)), cor: /^#[0-9a-f]{6}$/i.test(n.cor || '') ? n.cor : '#C98B5B', beneficio: txt(n.beneficio, 120) || '' }))
          .sort((a, b) => a.pedidos - b.pedidos); v.niveis[0].pedidos = 0; }
    }
    if (k === 'geral' && v.site_url != null) { v.site_url = String(v.site_url).trim(); if (v.site_url && !/^https:\/\/[^\s<>"']+$/i.test(v.site_url)) throw erro(400, 'Endereço do site: comece com https:// (ex.: https://toca-pet.pages.dev).'); }
    if (k === 'loja') { if (!(Number(v.taxa_entrega || 0) >= 0) || !(Number(v.pedido_minimo || 0) >= 0)) throw erro(400, 'Valor inválido.'); v.retirar = false; if (!v.entrega_na_visita && !v.entrega_endereco) throw erro(400, 'Deixe pelo menos um jeito de entrega ligado.'); }
    await salvarCfg(k, v);
    await auditar(req, 'Editou: ' + { site: 'conteúdo do site', planos: 'planos e preços', geral: 'configurações gerais', pix: 'Pix', loja: 'lojinha', fidelidade: 'patinhas', tarefas: 'checklist da visita' }[k], k === 'loja' ? (v.visivel ? 'lojinha ligada no site' : 'lojinha desligada do site') : null);
    res.json(await cfg(k));
  }));

  // ------------------------------------------------ bairros atendidos
  app.get('/api/admin/bairros', auth, h(async (req, res) => {
    const l = await db.all('SELECT * FROM bairros ORDER BY zona, nome');
    const cli = await db.all("SELECT bairro FROM clientes WHERE bairro IS NOT NULL");
    const conta = {}; for (const x of cli) { const d = Bairros.distritoDe(x.bairro); if (d) conta[d] = (conta[d] || 0) + 1; }
    const esp = await db.all('SELECT bairro FROM lista_espera WHERE NOT atendido'); const espera = {}; for (const x of esp) { const d = Bairros.distritoDe(x.bairro); if (d) espera[d] = (espera[d] || 0) + 1; }
    res.json(l.map((b) => ({ ...b, clientes: conta[b.nome] || 0, espera: espera[b.nome] || 0 })));
  }));
  app.put('/api/admin/bairros', auth, h(async (req, res) => {
    const b = req.body || {}; const nomes = (Array.isArray(b.nomes) ? b.nomes : [b.nome]).filter(Boolean).map(String);
    if (b.zona) { await db.run('UPDATE bairros SET ativo=? WHERE zona=?', [!!b.ativo, String(b.zona)]); await auditar(req, (b.ativo ? 'Ligou' : 'Desligou') + ' a zona inteira', b.zona); return res.json({ ok: true }); }
    await db.run('UPDATE bairros SET ativo=? WHERE nome = ANY(?::text[])', [!!b.ativo, nomes]);
    await auditar(req, (b.ativo ? 'Ligou' : 'Desligou') + ' bairro', nomes.join(', ')); res.json({ ok: true });
  }));

  // ------------------------------------------------ equipe
  app.get('/api/admin/equipe', auth, h(async (req, res) => res.json(await db.all(`SELECT ${EQUIPE_CAMPOS} FROM equipe ORDER BY ativo DESC, CASE papel WHEN 'dono' THEN 0 ELSE 1 END, id`))));
  app.post('/api/admin/equipe', auth, somenteDono, h(async (req, res) => {
    const b = req.body || {}; const nome = txt(b.nome, 80), email = String(b.email || '').trim().toLowerCase();
    if (!nome) throw erro(400, 'Escreva o nome.'); if (!emailOk(email)) throw erro(400, 'E-mail inválido (é o login no painel).');
    if (await db.get('SELECT id FROM equipe WHERE lower(email)=?', [email])) throw erro(409, 'Já existe alguém da equipe com este e-mail.');
    const senha = senhaProvisoria() + senhaProvisoria().slice(-2);
    const r = await db.get('INSERT INTO equipe (nome, email, telefone, senha_hash, senha_prov, papel, especialidade, cor, bio, bio_caes, bio_gatos, frase) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id',
      [nome, email, telefoneBR(b.telefone), await bcrypt.hash(senha, 10), cifrar(senha), b.papel === 'dono' ? 'dono' : 'cuidador', ['caes', 'gatos', 'ambos'].includes(b.especialidade) ? b.especialidade : 'ambos', /^#[0-9a-f]{6}$/i.test(b.cor || '') ? b.cor : '#8E7CC3',
        txt(b.bio, 600), txt(b.bio_caes, 600), txt(b.bio_gatos, 600), txt(b.frase, 160)]);
    await auditar(req, 'Cadastrou alguém na equipe', nome); res.json({ id: r.id, senha });
  }));
  app.put('/api/admin/equipe/:id', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {};
    if (id !== req.usuario.id && req.usuario.papel !== 'dono') throw erro(403, 'Só o administrador principal edita outras pessoas.');
    const o = {};
    if ('nome' in b) o.nome = txt(b.nome, 80) || undefined; if ('telefone' in b) o.telefone = telefoneBR(b.telefone);
    if ('bio' in b) o.bio = txt(b.bio, 600); if ('bio_caes' in b) o.bio_caes = txt(b.bio_caes, 600); if ('bio_gatos' in b) o.bio_gatos = txt(b.bio_gatos, 600); if ('frase' in b) o.frase = txt(b.frase, 160); if ('foto' in b) o.foto = b.foto ? Number(b.foto) : null;
    if ('cor' in b && /^#[0-9a-f]{6}$/i.test(b.cor)) o.cor = b.cor;
    if ('especialidade' in b && ['caes', 'gatos', 'ambos'].includes(b.especialidade)) o.especialidade = b.especialidade;
    if (req.usuario.papel === 'dono' && id !== req.usuario.id) { if ('papel' in b) o.papel = b.papel === 'dono' ? 'dono' : 'cuidador'; if ('ativo' in b) o.ativo = !!b.ativo; }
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
    if ('em_servico' in b) await db.run('UPDATE equipe SET em_servico=? WHERE id=?', [!!b.em_servico, req.usuario.id]);
    if (isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) await db.run('UPDATE equipe SET lat=?, lng=?, local_em=NOW() WHERE id=?', [lat, lng, req.usuario.id]);
    res.json({ ok: true });
  }));
  app.get('/api/admin/mapa', auth, h(async (req, res) => {
    const clientes = await db.all(`SELECT c.id, c.nome, c.foto, c.bairro, c.rua, c.numero, c.lat, c.lng, c.status,
        (SELECT json_agg(json_build_object('nome', p.nome, 'especie', p.especie)) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets,
        EXISTS (SELECT 1 FROM contratos k WHERE k.cliente_id=c.id AND k.status='ativo') AS ativo
      FROM clientes c WHERE c.lat IS NOT NULL`);
    const semPonto = Number((await db.get("SELECT COUNT(*) AS n FROM clientes WHERE lat IS NULL AND rua IS NOT NULL")).n);
    const equipe = await db.all("SELECT id, nome, foto, cor, em_servico, lat, lng, local_em FROM equipe WHERE ativo AND lat IS NOT NULL AND local_em > NOW() - INTERVAL '12 hours'");
    const visitas = await db.all("SELECT v.id, v.cliente_id, v.horario, v.status, v.cuidador_id FROM visitas v WHERE v.data=? AND v.status<>'cancelada'", [hoje()]);
    res.json({ clientes, equipe, visitas, sem_ponto: semPonto });
  }));
  app.post('/api/admin/mapa/localizar-todos', auth, h(async (req, res) => {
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
