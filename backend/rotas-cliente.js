// Rotas da conta do cliente (site).
'use strict';
module.exports = function (c) {
  const { app, db, h, erro, so, txt, validarCPF, telefoneBR, emailOk, assinar, autenticar, travaLogin, esquecerSessao, guardarArquivo,
    localizarCliente, bairroAtendido, cobrancaPix, criarCiclo, cfg, Precos, bcrypt, auditar, cifrar, decifrar } = c;
  // (v5.8.6) 📶 Wi-Fi da casa: a senha fica cifrada no banco; o cliente vê a dele aberta
  const comWifi = (p) => { if (!p) return p; const x = { ...p }; x.wifi_senha = x.wifi_senha ? decifrar(x.wifi_senha) : null; return x; };
  const auth = autenticar('cliente');

  const PERFIL = `id, nome, email, telefone, cpf, rg, cep, rua, numero, complemento, bairro, cidade, uf, como_entrar, observacoes, foto, emergencia_nome, emergencia_tel, codigo_indicacao, preferencias, wifi_rede, wifi_senha,
    (senha_prov IS NOT NULL) AS senha_provisoria, aceite_termos_em, criado_em`;
  const PET_CAMPOS = ['nome', 'especie', 'raca', 'nascimento', 'aniversario', 'peso', 'sexo', 'porte', 'castrado', 'personalidade', 'mordeu', 'comportamento', 'racao',
    'refeicoes', 'vacinas', 'remedios', 'alergias', 'veterinario', 'limite_emergencia', 'rg_animal', 'microchip', 'foto', 'docs'];

  async function arquivoDoCliente(id, clienteId) {
    if (id == null || id === '') return null;
    const a = await db.get("SELECT id FROM arquivos WHERE id=? AND dono_tipo='cliente' AND dono_id=?", [Number(id), clienteId]);
    if (!a) throw erro(400, 'Foto inválida. Envie de novo.'); return a.id;
  }
  function limparPet(b) {
    const o = {};
    o.nome = txt(b.nome, 60); o.especie = b.especie === 'gato' ? 'gato' : 'cao'; o.raca = txt(b.raca, 60); o.nascimento = txt(b.nascimento, 30);
    o.peso = b.peso === '' || b.peso == null ? null : Math.max(0, Math.min(150, Number(String(b.peso).replace(',', '.')) || 0)) || null;
    o.sexo = ['macho', 'femea'].includes(b.sexo) ? b.sexo : null; o.porte = ['mini', 'pequeno', 'medio', 'grande', 'gigante'].includes(b.porte) ? b.porte : null;
    o.castrado = ['sim', 'nao', 'nao_sei'].includes(b.castrado) ? b.castrado : null;
    o.personalidade = JSON.stringify((Array.isArray(b.personalidade) ? b.personalidade : []).map((x) => String(x).slice(0, 30)).slice(0, 15));
    o.mordeu = ['nunca', 'ja_mordeu', 'nao_sei'].includes(b.mordeu) ? b.mordeu : null;
    for (const k of ['comportamento', 'racao', 'refeicoes', 'vacinas', 'remedios', 'alergias', 'veterinario']) o[k] = txt(b[k], 600);
    o.limite_emergencia = b.limite_emergencia === '' || b.limite_emergencia == null ? null : Math.max(0, Number(String(b.limite_emergencia).replace(/\./g, '').replace(',', '.')) || 0);
    o.rg_animal = txt(b.rg_animal, 40); o.microchip = txt(b.microchip, 40);
    o.aniversario = /^\d{4}-\d{2}-\d{2}$/.test(String(b.aniversario || '')) && b.aniversario <= Precos.iso(new Date()) ? b.aniversario : null;
    return o;
  }

  // ------------------------------------------------ conta
  app.post('/api/cliente/cadastro', h(async (req, res) => {
    const b = req.body || {}; const geral = await cfg('geral');
    if (geral.aceitando_clientes === false) throw erro(403, 'No momento não estamos aceitando cadastros novos. Deixe seu contato na lista de espera.');
    const nome = txt(b.nome, 80); if (!nome || nome.length < 3) throw erro(400, 'Escreva o seu nome.');
    const login = String(b.contato || '').trim();
    const email = emailOk(login) ? login.toLowerCase() : (emailOk(b.email) ? String(b.email).trim().toLowerCase() : null);
    const tel = telefoneBR(emailOk(login) ? b.telefone : login) || telefoneBR(b.telefone);
    if (!email && !tel) throw erro(400, 'Escreva um WhatsApp (com DDD) ou um e-mail.');
    const senha = String(b.senha || ''); if (senha.length < 6) throw erro(400, 'A senha precisa ter pelo menos 6 letras ou números.');
    if (!b.aceite) throw erro(400, 'Para criar a conta, aceite os termos.');
    if (c.Seg) {   // (v5.8.32) 🛡️ cadastro falso não entra + senha forte
      const falso = await c.Seg.conferirCadastro(req, { nome, email, telefone: tel }); if (falso) throw erro(400, falso);
      const ss = c.Seg.senhaSegura(senha, { nome, email, telefone: tel }); if (!ss.ok) throw erro(400, ss.erro);
    }
    if (email && await db.get('SELECT id FROM clientes WHERE lower(email)=?', [email])) throw erro(409, 'Este e-mail já tem conta. Toque em Entrar.');
    if (tel && await db.get('SELECT id FROM clientes WHERE telefone=?', [tel])) throw erro(409, 'Este WhatsApp já tem conta. Toque em Entrar.');
    let indicadoPor = null; const codInd = String(b.indicacao || '').trim().toUpperCase();
    if (codInd) { const q = await db.get('SELECT id FROM clientes WHERE upper(codigo_indicacao)=?', [codInd]); if (!q) throw erro(400, 'Código de indicação não encontrado. Confira ou deixe em branco.'); indicadoPor = q.id; }
    const r = await db.get('INSERT INTO clientes (nome, email, telefone, senha_hash, aceite_termos_em, indicado_por) VALUES (?,?,?,?,NOW(),?) RETURNING id, nome, sessao',
      [nome, email, tel, await bcrypt.hash(senha, 10), indicadoPor]);
    if (b.origem && c.Captacao) { const o = await c.Captacao.origemValida(b.origem).catch(() => null); if (o) await db.run('UPDATE clientes SET origem=? WHERE id=?', [o, r.id]); }   // (v5.2) veio de qual QR (condomínio, pet shop, flyer)
    await auditar({ usuario: { t: 'cliente', id: r.id, nome }, ip: req.ip }, 'Criou a conta no site', email || tel);
    if (c.Seg) { c.Seg.contouCadastro(req); c.Seg.registrarAcesso('cliente', r.id, req, nome).catch(() => {}); }
    res.json({ token: assinar({ t: 'cliente', id: r.id, s: r.sessao, nome }), perfil: comWifi(await db.get(`SELECT ${PERFIL} FROM clientes WHERE id=?`, [r.id])) });
  }));

  app.post('/api/cliente/entrar', h(async (req, res) => {
    const b = req.body || {}; const login = String(b.login || '').trim(); const senha = String(b.senha || '');
    if (!login || !senha) throw erro(400, 'Escreva o WhatsApp ou e-mail e a senha.');
    const trava = travaLogin('c:' + login.toLowerCase());
    const cli = emailOk(login) ? await db.get('SELECT * FROM clientes WHERE lower(email)=?', [login.toLowerCase()]) : await db.get('SELECT * FROM clientes WHERE telefone=?', [telefoneBR(login) || so(login)]);
    if (!cli || !(await bcrypt.compare(senha, cli.senha_hash))) { trava.falhou(); throw erro(401, 'WhatsApp/e-mail ou senha não conferem.'); }
    if (cli.status === 'bloqueado') throw erro(403, 'Esta conta está bloqueada. Fale conosco pelo WhatsApp.');
    trava.ok(); await db.run('UPDATE clientes SET ultimo_acesso=NOW() WHERE id=?', [cli.id]);
    res.json({ token: assinar({ t: 'cliente', id: cli.id, s: cli.sessao, nome: cli.nome }), perfil: comWifi(await db.get(`SELECT ${PERFIL} FROM clientes WHERE id=?`, [cli.id])) });
  }));

  app.post('/api/cliente/esqueci', h(async (req, res) => {
    const login = String((req.body || {}).login || '').trim();
    const cli = login && (emailOk(login) ? await db.get('SELECT id FROM clientes WHERE lower(email)=?', [login.toLowerCase()]) : await db.get('SELECT id FROM clientes WHERE telefone=?', [telefoneBR(login) || so(login)]));
    if (cli) await db.run("INSERT INTO mensagens (cliente_id, de, texto) VALUES (?, 'cliente', ?)", [cli.id, '🔑 Esqueci minha senha. Podem me mandar uma senha nova?']);
    const site = await cfg('site');
    res.json({ ok: true, whatsapp: site.contato && site.contato.whatsapp || null, mensagem: 'Pedido enviado. Você vai receber uma senha nova pelo WhatsApp ou e-mail cadastrado.' });
  }));

  app.get('/api/cliente/eu', auth, h(async (req, res) => {
    const id = req.usuario.id; await db.run('UPDATE clientes SET ultimo_acesso=NOW() WHERE id=?', [id]);
    const perfil = comWifi(await db.get(`SELECT ${PERFIL} FROM clientes WHERE id=?`, [id]));
    const pets = await db.all('SELECT * FROM pets WHERE cliente_id=? AND ativo ORDER BY id', [id]);
    const naoLidas = Number((await db.get("SELECT COUNT(*) AS n FROM mensagens WHERE cliente_id=? AND de='equipe' AND NOT lida", [id])).n);
    const avisos = Number((await db.get('SELECT COUNT(*) AS n FROM notificacoes WHERE cliente_id=? AND NOT lida', [id])).n);
    const pendentes = Number((await db.get("SELECT COUNT(*) AS n FROM pagamentos WHERE cliente_id=? AND status='pendente'", [id])).n);
    const b = perfil.bairro ? await bairroAtendido(perfil.bairro) : { distrito: null, atendido: null };
    res.json({ perfil: { ...perfil, distrito: b.distrito, atendido: b.atendido }, pets, mensagens_nao_lidas: naoLidas, avisos_nao_lidos: avisos, pagamentos_pendentes: pendentes });
  }));

  app.put('/api/cliente/eu', auth, h(async (req, res) => {
    const id = req.usuario.id, b = req.body || {}; const atual = await db.get('SELECT * FROM clientes WHERE id=?', [id]);
    const o = {};
    if ('nome' in b) { o.nome = txt(b.nome, 80); if (!o.nome || o.nome.length < 3) throw erro(400, 'Escreva o seu nome completo.'); }
    if ('email' in b) { const e = String(b.email || '').trim().toLowerCase(); if (e && !emailOk(e)) throw erro(400, 'E-mail inválido.'); if (e && await db.get('SELECT id FROM clientes WHERE lower(email)=? AND id<>?', [e, id])) throw erro(409, 'Este e-mail já está em outra conta.'); o.email = e || null; }
    if ('telefone' in b) { const t = b.telefone ? telefoneBR(b.telefone) : null; if (b.telefone && !t) throw erro(400, 'WhatsApp inválido: use DDD + número.'); if (t && await db.get('SELECT id FROM clientes WHERE telefone=? AND id<>?', [t, id])) throw erro(409, 'Este WhatsApp já está em outra conta.'); o.telefone = t; }
    if ('cpf' in b) { const d = so(b.cpf); if (d && !validarCPF(d)) throw erro(400, 'CPF inválido. Confira os números.'); if (d && c.Seg && c.Seg.dadosFalsos({ cpf: d }).length) throw erro(400, 'Esse CPF não é válido. Escreva o seu CPF de verdade.'); o.cpf = d || null; }
    if ('rg' in b) o.rg = txt(b.rg, 20);
    for (const k of ['rua', 'numero', 'complemento', 'bairro', 'cidade']) if (k in b) o[k] = txt(b[k], 120);
    if ('uf' in b) o.uf = txt(b.uf, 2) && String(b.uf).toUpperCase().slice(0, 2);
    if ('cep' in b) o.cep = so(b.cep).slice(0, 8) || null;
    if ('como_entrar' in b) o.como_entrar = txt(b.como_entrar, 400);
    if ('observacoes' in b) o.observacoes = txt(b.observacoes, 800);
    if ('foto' in b) o.foto = await arquivoDoCliente(b.foto, id);
    if ('emergencia_nome' in b) o.emergencia_nome = txt(b.emergencia_nome, 80);
    if ('emergencia_tel' in b) { const t = b.emergencia_tel ? telefoneBR(b.emergencia_tel) : null; if (b.emergencia_tel && !t) throw erro(400, 'Telefone de emergência inválido.'); o.emergencia_tel = t; }
    if ('wifi_rede' in b) o.wifi_rede = txt(b.wifi_rede, 64);
    if ('wifi_senha' in b) { const w = txt(b.wifi_senha, 128); o.wifi_senha = w ? cifrar(w) : null; }
    if ('preferencias' in b && b.preferencias && typeof b.preferencias === 'object') o.preferencias = JSON.stringify({ tema: txt(b.preferencias.tema, 20), layout: b.preferencias.layout === 'lateral' ? 'lateral' : 'topo' });
    const ks = Object.keys(o);
    const emailFinal = 'email' in o ? o.email : atual.email, telFinal = 'telefone' in o ? o.telefone : atual.telefone;
    if (!emailFinal && !telFinal) throw erro(400, 'Deixe pelo menos um WhatsApp ou e-mail.');
    if (ks.length) await db.run(`UPDATE clientes SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=?`, [...ks.map((k) => o[k]), id]);
    const mudouEnd = ['rua', 'numero', 'bairro', 'cidade', 'cep'].some((k) => k in o && String(o[k] || '') !== String(atual[k] || ''));
    if (mudouEnd) { await db.run('UPDATE clientes SET lat=NULL, lng=NULL WHERE id=?', [id]); localizarCliente(id).catch(() => {}); }
    const perfil = comWifi(await db.get(`SELECT ${PERFIL} FROM clientes WHERE id=?`, [id]));
    const bb = perfil.bairro ? await bairroAtendido(perfil.bairro) : { distrito: null, atendido: null };
    res.json({ perfil: { ...perfil, distrito: bb.distrito, atendido: bb.atendido } });
  }));

  app.put('/api/cliente/senha', auth, h(async (req, res) => {
    const b = req.body || {}; const cli = await db.get('SELECT senha_hash, sessao FROM clientes WHERE id=?', [req.usuario.id]);
    if (!(await bcrypt.compare(String(b.atual || ''), cli.senha_hash))) throw erro(400, 'A senha atual não confere.');
    if (String(b.nova || '').length < 6) throw erro(400, 'A senha nova precisa ter pelo menos 6 letras ou números.');
    if (c.Seg) { const eu = await db.get('SELECT nome, email, telefone, cpf FROM clientes WHERE id=?', [req.usuario.id]); const ss = c.Seg.senhaSegura(String(b.nova), eu || {}); if (!ss.ok) throw erro(400, ss.erro); }   // (v5.8.32)
    const r = await db.get('UPDATE clientes SET senha_hash=?, senha_prov=NULL, sessao=sessao+1 WHERE id=? RETURNING sessao, nome', [await bcrypt.hash(String(b.nova), 10), req.usuario.id]);
    esquecerSessao('cliente', req.usuario.id);
    res.json({ ok: true, token: assinar({ t: 'cliente', id: req.usuario.id, s: r.sessao, nome: r.nome }) });
  }));

  app.post('/api/cliente/arquivos', auth, h(async (req, res) => {
    const b = req.body || {}; const tipos = ['foto', 'pet', 'doc', 'comprovante', 'chat'];
    const id = await guardarArquivo({ dataUrl: b.dataUrl, tipo: tipos.includes(b.tipo) ? b.tipo : 'foto', dono_tipo: 'cliente', dono_id: req.usuario.id });
    res.json({ id });
  }));

  // ------------------------------------------------ pets
  // (v5.8.20) 💳 CARTÃO DO PET: cada pet tem o seu cartão, que sobe de nível com os pedidos e as visitas feitas DELE
  // (v5.8.22) pontos que NÃO sobem rápido demais: só conta cuidado pago, visita feita de verdade e 1 avaliação por cuidado
  //  pedido pago com o pet = +100 · cada visita feita = +10 (no máximo 2 por dia) · avaliação = +15 (1 por cuidado)
  const NIVEIS_PET = [
    { id: 'filhote', nome: 'Filhote', pts: 0, emoji: '🐾', premio: 'Cartão de boas-vindas' },
    { id: 'bronze', nome: 'Bronze', pts: 150, emoji: '🥉', premio: 'Selo Bronze no perfil do pet' },
    { id: 'prata', nome: 'Prata', pts: 500, emoji: '🥈', premio: 'Cartão Prata com brilho' },
    { id: 'ouro', nome: 'Ouro', pts: 1200, emoji: '🥇', premio: 'Cartão Ouro animado' },
    { id: 'platina', nome: 'Platina', pts: 2500, emoji: '💠', premio: 'Cartão Platina holográfico' },
    { id: 'diamante', nome: 'Diamante', pts: 4500, emoji: '💎', premio: 'Cartão Diamante com brilho de joia' },
    { id: 'lenda', nome: 'Lenda', pts: 8000, emoji: '👑', premio: 'Cartão Lenda: o mais raro da casa' },
  ];
  async function cartoesDe(clienteId) {
    const pets = await db.all('SELECT id, nome, especie, foto, criado_em FROM pets WHERE cliente_id=? AND ativo ORDER BY id', [clienteId]);
    const out = [];
    for (const p of pets) {
      const pj = JSON.stringify([p.id]);
      const k = await db.get(`SELECT COUNT(*)::int AS n FROM contratos k WHERE k.cliente_id=? AND k.pets @> ?::jsonb AND k.status IN ('ativo','concluido','pausado')
        AND EXISTS (SELECT 1 FROM pagamentos g WHERE g.contrato_id=k.id AND g.status='pago')`, [clienteId, pj]);
      const v = await db.get(`SELECT COALESCE(SUM(LEAST(n, 2)),0)::int AS n, COUNT(*)::int AS dias FROM (SELECT v.data, COUNT(*) AS n FROM visitas v JOIN contratos k ON k.id=v.contrato_id
        WHERE v.cliente_id=? AND v.status='feita' AND k.pets @> ?::jsonb GROUP BY v.data) x`, [clienteId, pj]);
      const a = await db.get(`SELECT COUNT(DISTINCT v.contrato_id)::int AS n FROM avaliacoes a JOIN visitas v ON v.id=a.visita_id JOIN contratos k ON k.id=v.contrato_id WHERE v.cliente_id=? AND k.pets @> ?::jsonb`, [clienteId, pj]).catch(() => ({ n: 0 }));
      const pts = (k.n || 0) * 100 + (v.n || 0) * 10 + ((a && a.n) || 0) * 15;
      let i = 0; NIVEIS_PET.forEach((x, j) => { if (pts >= x.pts) i = j; });
      const prox = NIVEIS_PET[i + 1] || null;
      out.push({ pet_id: p.id, nome: p.nome, especie: p.especie, foto: p.foto, desde: p.criado_em, pedidos: k.n || 0, visitas: v.n || 0, dias: v.dias || 0, avaliacoes: (a && a.n) || 0, pontos: pts, nivel: { ...NIVEIS_PET[i], i },
        proximo: prox ? { ...prox, faltam: prox.pts - pts, pct: Math.round(((pts - NIVEIS_PET[i].pts) / (prox.pts - NIVEIS_PET[i].pts)) * 100) } : null });
    }
    // 🏆 ranking dos pets do cliente: quem mais participa das escalas
    const rk = out.slice().sort((x, y) => y.pontos - x.pontos || y.visitas - x.visitas); rk.forEach((c, i) => { c.posicao = i + 1; });
    return out;
  }
  c.cartoesPetDe = cartoesDe; c.NIVEIS_PET = NIVEIS_PET;
  app.get('/api/cliente/pets/cartoes', auth, h(async (req, res) => {
    res.json({ niveis: NIVEIS_PET, cartoes: await cartoesDe(req.usuario.id), regras: [['📦', 'Cada cuidado pago com o pet', 100], ['✅', 'Cada visita feita (até 2 por dia)', 10], ['⭐', 'Uma avaliação por cuidado', 15]] });
  }));
  app.get('/api/cliente/pets', auth, h(async (req, res) => res.json(await db.all('SELECT * FROM pets WHERE cliente_id=? AND ativo ORDER BY id', [req.usuario.id]))));
  async function salvarPet(req, id) {
    const b = req.body || {}; const o = limparPet(b);
    if (!o.nome) throw erro(400, 'Escreva o nome do pet.');
    o.foto = await arquivoDoCliente(b.foto, req.usuario.id);
    const docs = []; for (const d of (Array.isArray(b.docs) ? b.docs : []).slice(0, 8)) { const aid = await arquivoDoCliente(d.id, req.usuario.id); if (aid) docs.push({ id: aid, nome: String(d.nome || 'Documento').slice(0, 40) }); }
    o.docs = JSON.stringify(docs);
    const ks = PET_CAMPOS.filter((k) => k in o);
    if (id) {
      const r = await db.get(`UPDATE pets SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=? AND cliente_id=? AND ativo RETURNING *`, [...ks.map((k) => o[k]), id, req.usuario.id]);
      if (!r) throw erro(404, 'Pet não encontrado.'); return r;
    }
    const n = Number((await db.get('SELECT COUNT(*) AS n FROM pets WHERE cliente_id=? AND ativo', [req.usuario.id])).n); if (n >= 10) throw erro(400, 'Limite de 10 pets por conta.');
    return db.get(`INSERT INTO pets (cliente_id, ${ks.join(', ')}) VALUES (?, ${ks.map(() => '?').join(', ')}) RETURNING *`, [req.usuario.id, ...ks.map((k) => o[k])]);
  }
  app.post('/api/cliente/pets', auth, h(async (req, res) => res.json(await salvarPet(req, null))));
  app.put('/api/cliente/pets/:id', auth, h(async (req, res) => res.json(await salvarPet(req, Number(req.params.id)))));
  app.delete('/api/cliente/pets/:id', auth, h(async (req, res) => {
    const ativo = await db.get("SELECT c.id FROM contratos c WHERE c.cliente_id=? AND c.status IN ('ativo','aguardando_pagamento') AND c.pets @> ?::jsonb", [req.usuario.id, JSON.stringify([Number(req.params.id)])]);
    if (ativo) throw erro(400, 'Este pet está num cuidado em andamento. Fale conosco para tirar.');
    await db.run('UPDATE pets SET ativo=FALSE WHERE id=? AND cliente_id=?', [Number(req.params.id), req.usuario.id]); res.json({ ok: true });
  }));

  // ------------------------------------------------ contratar
  async function montarPedido(req) {
    const b = req.body || {}; const planos = await cfg('planos');
    const ids = (Array.isArray(b.pets) ? b.pets : []).map(Number).filter(Boolean);
    const pets = ids.length ? await db.all('SELECT id, nome, especie FROM pets WHERE cliente_id=? AND ativo AND id = ANY(?::int[])', [req.usuario.id, ids]) : [];
    if (!pets.length) throw erro(400, 'Escolha pelo menos um pet (cadastre o pet primeiro).');
    const hoje = Precos.iso(new Date()); const min = Precos.somaDias(hoje, Number(planos.antecedencia_dias || 0));
    const livres = Array.isArray(b.datas) ? [...new Set(b.datas.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))].sort() : null;   // (v5.8.27) dias livres
    if (livres && livres.length && livres[livres.length - 1] > Precos.somaDias(hoje, 180)) throw erro(400, 'Escolha dias dentro dos próximos 6 meses.');
    const inicio = livres && livres.length ? livres[0] : /^\d{4}-\d{2}-\d{2}$/.test(String(b.inicio || '')) ? b.inicio : min;
    if (inicio < min) throw erro(400, 'Escolha um dia de começo a partir de ' + min.split('-').reverse().join('/') + '.');
    if (inicio > Precos.somaDias(hoje, 180)) throw erro(400, 'Escolha um começo dentro dos próximos 6 meses.');
    const dias = (Array.isArray(b.dias_semana) ? b.dias_semana : []).map(Number).filter((x) => x >= 0 && x <= 6);
    // (v4) o site contrata só o cuidado em casa (por pet e por hora) ou o passeio por hora; os planos antigos ficaram só no histórico
    if (!['casa', 'passeio'].includes(b.plano)) throw erro(400, 'Escolha o cuidado em casa ou o passeio.');
    const calc = b.plano === 'casa'
      ? Precos.calcularCasa(planos, { datas: livres && livres.length ? livres : undefined, pets, horas: b.horas, periodo: b.periodo, chegada: b.chegada, chegadas: Array.isArray(b.chegadas) ? b.chegadas : undefined, inicio, dias_semana: dias, saida_cao: !!b.saida_cao, itens_cao: b.itens_cao, itens_gato: b.itens_gato, banho: !!b.banho })
      : Precos.calcularPasseioHora(planos, { pets, horas: b.horas, periodos: b.periodos, dias_semana: dias, semanas: b.semanas, inicio });
    return { calc, pets, inicio, dias, b };
  }
  app.post('/api/cliente/orcamento', auth, h(async (req, res) => { const p = await montarPedido(req); res.json({ ...p.calc, pets: p.pets, cashback: c.cashbackPrevisto ? await c.cashbackPrevisto(req.usuario.id, p.calc.plano.id, p.calc.total) : null }); }));

  app.post('/api/cliente/contratar', auth, h(async (req, res) => {
    const id = req.usuario.id; const cli = await db.get('SELECT * FROM clientes WHERE id=?', [id]);
    if (!cli.rua || !cli.numero || !cli.bairro) throw erro(400, 'Complete o endereço onde o pet fica (Meus dados) antes de contratar.');
    if (c.Termos && !(await c.Termos.aceitou(id))) throw erro(428, 'Antes do primeiro pedido, leia e aceite o termo de uso (leva 1 minutinho).');
    const area = await bairroAtendido(cli.bairro, cli.lat, cli.lng);
    if (area.distrito && area.atendido === false) throw erro(400, `Ainda não atendemos ${area.distrito}. Deixe seu contato na lista de espera que avisamos quando chegar aí.`);
    const p = await montarPedido(req);
    // (v4) o pedido vai primeiro para a equipe conferir a agenda: cai no perfil certo (cão → TuTu, gato → Carina, cão + gato → TuTu,
    // 4 ou 5 pets → os dois). O Pix só aparece depois que alguém aceita, e só então o cliente vê quem vai cuidar.
    let cupom = null; if (p.b.cupom) cupom = (await c.validarCupom(p.b.cupom, id, 'cuidado', p.calc.total)).cupom.codigo;
    const prof = p.calc.casa ? p.calc.casa.grupo.profissionais : 1;
    const opsQuem = await c.Distribuicao.opcoes(p.pets.map((x) => x.especie), prof);   // (v5.8.20) a sugestão primeiro, depois quem mais pode
    // (v4.1) o horário ainda está livre? (alguém pode ter acabado de pegar, como no cinema)
    const ag = ((p.calc.casa || p.calc.passeio || {}).agenda) || [];
    const ori = await db.get('SELECT id AS cliente_id, lat, lng, bairro FROM clientes WHERE id=?', [req.usuario.id]);
    const melhorQuem = await c.Escala.melhor(opsQuem, ag, null, ori && (ori.lat != null || ori.bairro) ? ori : null);
    const sug = melhorQuem.ids; const choque = melhorQuem.choques;   // quem está livre vira a sugestão (CARINA ocupada → TuTu)
    if (choque.length) { const x = choque[0]; const d = x.data.split('-').reverse().slice(0, 2).join('/');
      throw erro(409, x.motivo === 'folga' || x.motivo === 'fora' ? `Não atendemos nesse horário em ${d}. Escolha outro horário.` : x.motivo === 'passou' ? `O horário de ${d} às ${x.hora} já passou ou está muito em cima. Escolha outro.`
        : x.motivo === 'deslocamento' ? `Às ${x.hora} de ${d} não dá tempo de chegar até você (estamos em outro cliente longe). Escolha outro horário.` : `O horário de ${d} às ${x.hora} acabou de ser reservado. Escolha outro horário livre.`); }
    // (v4.6) todo pedido cai primeiro no perfil do TuTu: ele faz ou passa (Carina, freelancer). A regra vira só sugestão.
    const resp = await c.Distribuicao.entrada(sug);
    const ct = await db.get(`INSERT INTO contratos (cliente_id, pets, plano, recorrencia, inicio, dias_semana, horario, segunda_visita, pet_extra, visitas_total, valor_visita, valor_total, detalhe, obs, status, cuidador_id, cuidador2_id)
      VALUES (?,?,?,?,?,?,?,FALSE,FALSE,?,?,?,?,?,'em_analise',?,?) RETURNING *`, [id, JSON.stringify(p.pets.map((x) => x.id)), p.calc.plano.id, p.calc.recorrencia.id, p.inicio, JSON.stringify(p.dias), p.calc.horario.id,
      p.calc.visitas, p.calc.valor_visita, p.calc.total, JSON.stringify({ ...p.calc, bairro_conferir: area.distrito ? null : cli.bairro, cupom, sugestao: sug }), txt(p.b.obs, 500), resp[0] || null, resp[1] || null]);
    await db.run('INSERT INTO notificacoes (cliente_id, titulo, texto, link) VALUES (?,?,?,?)', [id, 'Pedido recebido 🐾', 'Vamos conferir a agenda e confirmar rapidinho. Depois você paga pelo Pix e vê quem vai cuidar.', '#/area']);
    await auditar(req, 'Fez um pedido de cuidado', `${p.calc.plano.nome} · ${p.calc.recorrencia.nome} · R$ ${p.calc.total.toFixed(2)}`);
    res.json({ contrato: ct, analise: true, pagamento: null, cashback: c.cashbackPrevisto ? await c.cashbackPrevisto(id, p.calc.plano.id, p.calc.total) : null });
  }));

  app.get('/api/cliente/contratos', auth, h(async (req, res) => {
    const l = await db.all(`SELECT c.*, (SELECT COUNT(*) FROM visitas v WHERE v.contrato_id=c.id AND v.status='feita') AS feitas,
      (SELECT COUNT(*) FROM visitas v WHERE v.contrato_id=c.id) AS total_agendadas,
      (SELECT id FROM pagamentos g WHERE g.contrato_id=c.id AND g.status='pendente' ORDER BY g.id LIMIT 1) AS pagamento_pendente,
      split_part(e1.nome, ' ', 1) AS c1_nome, e1.foto AS c1_foto, split_part(e2.nome, ' ', 1) AS c2_nome, e2.foto AS c2_foto,   -- (v4.9) só o primeiro nome: dados pessoais da equipe não vão para o cliente
      e1.cor AS c1_cor, CASE WHEN e1.origem='rodrigues' THEN 'rodrigues' WHEN e1.id IS NOT NULL THEN 'equipe' END AS c1_selo, CASE WHEN COALESCE(e1.origem,'')<>'rodrigues' THEN e1.slug END AS c1_slug,
      e2.cor AS c2_cor, CASE WHEN e2.origem='rodrigues' THEN 'rodrigues' WHEN e2.id IS NOT NULL THEN 'equipe' END AS c2_selo, CASE WHEN COALESCE(e2.origem,'')<>'rodrigues' THEN e2.slug END AS c2_slug
      FROM contratos c LEFT JOIN equipe e1 ON e1.id=c.cuidador_id LEFT JOIN equipe e2 ON e2.id=c.cuidador2_id WHERE c.cliente_id=? ORDER BY c.id DESC`, [req.usuario.id]);
    // (v4) quem vai cuidar só aparece depois que o pedido foi aceito
    res.json(l.map(({ c1_nome, c1_foto, c2_nome, c2_foto, cuidador_id, cuidador2_id, ...k }) => ({ ...k,
      cuidadores: ['em_analise', 'recusado'].includes(k.status) ? [] : [c1_nome ? { nome: c1_nome, foto: c1_foto } : null, c2_nome ? { nome: c2_nome, foto: c2_foto } : null].filter(Boolean) })));
  }));
  app.post('/api/cliente/contratos/:id/cancelar', auth, h(async (req, res) => {
    const ct = await db.get('SELECT * FROM contratos WHERE id=? AND cliente_id=?', [Number(req.params.id), req.usuario.id]);
    if (!ct || ['cancelado', 'concluido', 'recusado'].includes(ct.status)) throw erro(404, 'Cuidado não encontrado ou já encerrado.');
    if (ct.status === 'em_analise') { await db.run("UPDATE contratos SET status='cancelado', atualizado_em=NOW() WHERE id=?", [ct.id]); await auditar(req, 'Cancelou um pedido em análise', '#' + ct.id); return res.json({ ok: true }); }
    const planos = await cfg('planos'); const prim = await db.get("SELECT MIN(data)::text AS d FROM visitas WHERE contrato_id=? AND status='agendada'", [ct.id]);
    const feitas = Number((await db.get("SELECT COUNT(*) AS n FROM visitas WHERE contrato_id=? AND status='feita'", [ct.id])).n);
    const horas = prim.d ? (new Date(prim.d + 'T08:00:00-03:00') - Date.now()) / 3600000 : 0;
    if (feitas > 0 || horas < Number(planos.cancelamento_horas || 48)) throw erro(400, `O cancelamento pelo site vale até ${planos.cancelamento_horas || 48} horas antes da primeira visita. Chame na Conversa.`);
    await db.tx(async (t) => {
      await t.run("UPDATE contratos SET status='cancelado', atualizado_em=NOW() WHERE id=?", [ct.id]);
      await t.run("UPDATE visitas SET status='cancelada' WHERE contrato_id=? AND status='agendada'", [ct.id]);
      await t.run("UPDATE pagamentos SET status='cancelado' WHERE contrato_id=? AND status IN ('pendente','em_analise')", [ct.id]);
    });
    await auditar(req, 'Cancelou um cuidado', '#' + ct.id); res.json({ ok: true });
  }));

  // ------------------------------------------------ visitas, carteirinha
  app.get('/api/cliente/visitas', auth, h(async (req, res) => {
    const de = /^\d{4}-\d{2}-\d{2}$/.test(req.query.de || '') ? req.query.de : Precos.somaDias(Precos.iso(new Date()), -60);
    const ate = /^\d{4}-\d{2}-\d{2}$/.test(req.query.ate || '') ? req.query.ate : Precos.somaDias(Precos.iso(new Date()), 120);
    res.json(await db.all(`SELECT v.id, v.contrato_id, v.data::text AS data, v.horario, v.tipo, v.status, v.checkin_em, v.checkout_em, v.relatorio, v.comeu, v.passeio_min, v.humor, v.fotos, v.recado, v.tarefas,
      split_part(e.nome, ' ', 1) AS cuidador, e.foto AS cuidador_foto, e.frase AS cuidador_frase, v.a_caminho_em, v.a_caminho_min, split_part(e2.nome, ' ', 1) AS cuidador2, e2.foto AS cuidador2_foto, v.duracao_min, v.rotina,
      e.cor AS cuidador_cor, e.especialidade AS cuidador_esp, CASE WHEN e.origem='rodrigues' THEN 'rodrigues' WHEN e.id IS NOT NULL THEN 'equipe' END AS cuidador_selo, CASE WHEN COALESCE(e.origem,'')<>'rodrigues' THEN e.slug END AS cuidador_slug,
      e2.cor AS cuidador2_cor, CASE WHEN e2.origem='rodrigues' THEN 'rodrigues' WHEN e2.id IS NOT NULL THEN 'equipe' END AS cuidador2_selo, CASE WHEN COALESCE(e2.origem,'')<>'rodrigues' THEN e2.slug END AS cuidador2_slug,
      (SELECT a.nota FROM avaliacoes a WHERE a.visita_id=v.id LIMIT 1) AS minha_nota
      FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id WHERE v.cliente_id=? AND v.data BETWEEN ? AND ? AND v.status <> 'cancelada' ORDER BY v.data, v.horario`, [req.usuario.id, de, ate]));
  }));

  // ------------------------------------------------ pagamentos
  app.get('/api/cliente/pagamentos', auth, h(async (req, res) => res.json(await db.all("SELECT g.*, (SELECT pontos FROM patinhas x WHERE x.ref = 'pag:' || g.id OR (g.contrato_id IS NOT NULL AND x.ref = 'ctr:' || g.contrato_id) OR (g.pedido_id IS NOT NULL AND x.ref = 'pedido:' || g.pedido_id) ORDER BY x.id LIMIT 1) AS cashback, (SELECT plano FROM contratos k WHERE k.id=g.contrato_id) AS plano FROM pagamentos g WHERE g.cliente_id=? ORDER BY g.id DESC", [req.usuario.id]))));
  app.get('/api/cliente/pagamentos/:id', auth, h(async (req, res) => {
    const p = await db.get('SELECT * FROM pagamentos WHERE id=? AND cliente_id=?', [Number(req.params.id), req.usuario.id]); if (!p) throw erro(404, 'Pagamento não encontrado.');
    const PG = (await cfg('pagamento')) || {}; const F = PG.formas || { pix: true }; const T = PG.ted || {};
    const ted = F.ted && T.banco && T.agencia && T.conta && T.titular ? T : null;
    res.json({ ...p, ...(p.status === 'pendente' && F.pix !== false ? await cobrancaPix(p) : {}), pix_ligado: F.pix !== false, ted, texto_pagamento: PG.texto || '' });
  }));
  app.post('/api/cliente/pagamentos/:id/comprovante', auth, h(async (req, res) => {
    const p = await db.get("SELECT * FROM pagamentos WHERE id=? AND cliente_id=? AND status IN ('pendente','em_analise')", [Number(req.params.id), req.usuario.id]);
    if (!p) throw erro(404, 'Pagamento não encontrado ou já confirmado.');
    const aid = await guardarArquivo({ dataUrl: (req.body || {}).dataUrl, tipo: 'comprovante', dono_tipo: 'cliente', dono_id: req.usuario.id });
    const forma = (req.body || {}).forma === 'ted' ? 'ted' : 'pix';
    await db.run("UPDATE pagamentos SET comprovante=?, status='em_analise', forma=? WHERE id=?", [aid, forma, p.id]);
    await db.run("INSERT INTO mensagens (cliente_id, de, texto, foto) VALUES (?, 'cliente', ?, ?)", [req.usuario.id, `🧾 Enviei o comprovante do pagamento #${p.id} (R$ ${Number(p.valor).toFixed(2).replace('.', ',')}) · ${forma === 'ted' ? 'TED' : 'Pix'}.`, aid]);
    await auditar(req, 'Enviou comprovante', 'Pagamento #' + p.id); res.json({ ok: true });
  }));

  // ------------------------------------------------ conversa, avisos, avaliação
  app.get('/api/cliente/mensagens', auth, h(async (req, res) => {
    // (v5.8.29) o Administrador aparece como "Suporte"; TuTu e CARINA com o primeiro nome (conversa do trabalho)
    const l = await db.all("SELECT m.id, m.de, m.texto, m.foto, m.criado_em, CASE WHEN e.papel='dono' THEN 'Suporte' ELSE split_part(e.nome, ' ', 1) END AS equipe_nome, split_part(p.nome, ' ', 1) AS para_nome FROM mensagens m LEFT JOIN equipe e ON e.id=m.equipe_id LEFT JOIN equipe p ON p.id=m.para_equipe_id WHERE m.cliente_id=? ORDER BY m.id DESC LIMIT 200", [req.usuario.id]);
    await db.run("UPDATE mensagens SET lida=TRUE WHERE cliente_id=? AND de='equipe' AND NOT lida", [req.usuario.id]);
    res.json(l.reverse());
  }));
  app.post('/api/cliente/mensagens', auth, h(async (req, res) => {
    const b = req.body || {}; const texto = txt(b.texto, 2000); const foto = b.foto ? await arquivoDoCliente(b.foto, req.usuario.id) : null;
    if (!texto && !foto) throw erro(400, 'Escreva a mensagem.');
    // (v5.8.29) "para" = quem está no trabalho agora (só enquanto a conversa do trabalho está aberta); senão vai para o Suporte
    let para = b.para ? Number(b.para) : null; if (para && !(c.janelaConversa && await c.janelaConversa(para, req.usuario.id))) throw erro(400, 'A conversa com a equipe fechou (o trabalho terminou). Sua mensagem pode ir para o Suporte.');
    res.json(await db.get("INSERT INTO mensagens (cliente_id, de, texto, foto, para_equipe_id) VALUES (?, 'cliente', ?, ?, ?) RETURNING id, de, texto, foto, criado_em", [req.usuario.id, texto, foto, para]));
    if (para && c.pushEquipe) c.pushEquipe([para], { titulo: '💬 Mensagem do cliente', texto: (texto || '📷 foto').slice(0, 120), link: '#/inicio', tag: 'chat-' + req.usuario.id }).catch(() => {});
  }));
  app.get('/api/cliente/avisos', auth, h(async (req, res) => {
    const l = await db.all('SELECT * FROM notificacoes WHERE cliente_id=? ORDER BY id DESC LIMIT 50', [req.usuario.id]);
    await db.run('UPDATE notificacoes SET lida=TRUE WHERE cliente_id=? AND NOT lida', [req.usuario.id]); res.json(l);
  }));
  app.post('/api/cliente/avaliacoes', auth, h(async (req, res) => {
    const b = req.body || {}; const nota = Math.round(Number(b.nota)); if (!(nota >= 1 && nota <= 5)) throw erro(400, 'Escolha de 1 a 5 estrelas.');
    let visita = null;
    if (b.visita_id) { visita = await db.get("SELECT id FROM visitas WHERE id=? AND cliente_id=? AND status='feita'", [Number(b.visita_id), req.usuario.id]); if (!visita) throw erro(404, 'Visita não encontrada.');
      if (await db.get('SELECT id FROM avaliacoes WHERE visita_id=?', [visita.id])) throw erro(409, 'Você já avaliou esta visita.'); }
    await db.run('INSERT INTO avaliacoes (cliente_id, visita_id, nota, texto) VALUES (?,?,?,?)', [req.usuario.id, visita ? visita.id : null, nota, txt(b.texto, 600)]);
    res.json({ ok: true });
  }));
};
