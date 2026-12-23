// Rotas abertas do site (sem login): conteúdo do site, CEP, lista de espera, simulação de preço.
'use strict';
module.exports = function (c) {
  const { app, db, h, erro, txt, so, cfg, buscarCep, bairroAtendido, Precos, telefoneBR, emailOk } = c;

  app.get('/api/publico/site', h(async (req, res) => {
    const [site, planos, geral, pix] = await Promise.all([cfg('site'), cfg('planos'), cfg('geral'), cfg('pix')]);
    const bairros = await db.all('SELECT nome, zona FROM bairros WHERE ativo ORDER BY zona, nome');
    const equipe = await db.all("SELECT id, nome, especialidade, foto, bio, bio_caes, bio_gatos, frase, cor FROM equipe WHERE ativo AND nome <> 'Administrador' ORDER BY CASE papel WHEN 'dono' THEN 0 ELSE 1 END, id");
    const depoimentos = await db.all(`SELECT a.nota, a.texto, split_part(c.nome, ' ', 1) AS nome,
        (SELECT string_agg(p.nome, ' e ') FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets
      FROM avaliacoes a JOIN clientes c ON c.id=a.cliente_id WHERE a.publicar AND a.texto IS NOT NULL ORDER BY a.id DESC LIMIT 12`);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      site, planos: { ...planos, planos: (planos.planos || []).filter((p) => p.ativo !== false) },
      bairros, equipe: equipe.map((e) => ({ ...e, foto: e.foto || null })), depoimentos,
      geral: { manutencao: !!geral.manutencao, mensagem_manutencao: geral.mensagem_manutencao, aceitando_clientes: geral.aceitando_clientes !== false,
        tema_padrao: geral.tema_padrao, temas_liberados: geral.temas_liberados, layout_padrao: geral.layout_padrao, cliente_escolhe_aparencia: geral.cliente_escolhe_aparencia !== false },
      ...(await c.extrasPublicos()),
      pix_configurado: !!pix.chave, versao: c.VERSAO
    });
  }));

  app.post('/api/publico/visita', h(async (req, res) => {
    await db.run('INSERT INTO acessos_site (dia, visitas) VALUES (CURRENT_DATE, 1) ON CONFLICT (dia) DO UPDATE SET visitas = acessos_site.visitas + 1');
    res.json({ ok: true });
  }));

  app.get('/api/publico/cep/:cep', h(async (req, res) => {
    const e = await buscarCep(req.params.cep);
    const b = await bairroAtendido(e.bairro);
    const sp = /s[aã]o paulo/i.test(e.cidade);
    res.json({ ...e, distrito: b.distrito, atendido: sp ? b.atendido : false, fora_da_cidade: !sp });
  }));

  app.post('/api/publico/espera', h(async (req, res) => {
    const b = req.body || {};
    const tel = telefoneBR(b.telefone), email = String(b.email || '').trim();
    if (!tel && !emailOk(email)) throw erro(400, 'Deixe um WhatsApp ou e-mail para a gente te avisar.');
    await db.run('INSERT INTO lista_espera (nome, telefone, email, bairro, cep, mensagem) VALUES (?,?,?,?,?,?)', [txt(b.nome, 80), tel, emailOk(email) ? email : null, txt(b.bairro, 80), so(b.cep).slice(0, 8) || null, txt(b.mensagem, 500)]);
    res.json({ ok: true });
  }));

  app.post('/api/publico/orcamento', h(async (req, res) => {
    const b = req.body || {};
    const pets = (Array.isArray(b.especies) ? b.especies : ['cao']).slice(0, 6).map((e) => ({ especie: e === 'gato' ? 'gato' : 'cao' }));
    res.json(Precos.calcular(await cfg('planos'), { ...b, pets, inicio: b.inicio || Precos.somaDias(Precos.iso(new Date()), 2) }));
  }));
};
