// Rotas abertas do site (sem login): conteúdo do site, CEP, lista de espera, simulação de preço.
'use strict';
module.exports = function (c) {
  const { app, db, h, erro, txt, so, cfg, buscarCep, bairroAtendido, Precos, telefoneBR, emailOk } = c;

  app.get('/api/publico/site', h(async (req, res) => {
    const [site, planos, geral, pix, pgto] = await Promise.all([cfg('site'), cfg('planos'), cfg('geral'), cfg('pix'), cfg('pagamento')]);
    const bairros = await db.all('SELECT nome, zona FROM bairros WHERE ativo ORDER BY zona, nome');
    const equipe = await db.all("SELECT id, split_part(nome, ' ', 1) AS nome, slug, especialidade, foto, bio, bio_caes, bio_gatos, frase, cor, COALESCE((pagina->>'publicada')::boolean, TRUE) AS tem_pagina FROM equipe WHERE ativo AND nome <> 'Administrador' AND COALESCE(origem, '') <> 'rodrigues' ORDER BY CASE papel WHEN 'dono' THEN 0 ELSE 1 END, id");
    const depoimentos = c.muralTutores ? (await c.muralTutores(16)).map((d) => ({ ...d, pets: d.pet })) : await db.all(`SELECT a.nota, a.texto, split_part(c.nome, ' ', 1) AS nome,
        (SELECT string_agg(p.nome, ' e ') FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets
      FROM avaliacoes a JOIN clientes c ON c.id=a.cliente_id WHERE a.publicar AND a.texto IS NOT NULL ORDER BY a.id DESC LIMIT 12`);   // (v5.8.43) 📰 com foto do tutor, do pet e a opinião sobre o app
    res.setHeader('Cache-Control', 'no-store');
    const SN = (pgto || {}).sinal || {}; const regraPg = SN.ativo ? { entrada_pct: Math.round(Number(SN.pct) || 75), restante: SN.restante || 'fim', a_partir_dias: Number(SN.a_partir_dias) || 1 } : null;   // (v5.8.22)
    res.json({ regra_pagamento: regraPg,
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
    if (!tel && !emailOk(email)) throw erro(400, 'Deixe um WhatsApp ou e-mail para avisarmos você.');
    await db.run('INSERT INTO lista_espera (nome, telefone, email, bairro, cep, mensagem) VALUES (?,?,?,?,?,?)', [txt(b.nome, 80), tel, emailOk(email) ? email : null, txt(b.bairro, 80), so(b.cep).slice(0, 8) || null, txt(b.mensagem, 500)]);
    res.json({ ok: true });
  }));

  app.post('/api/publico/orcamento', h(async (req, res) => {
    const b = req.body || {};
    const pets = (Array.isArray(b.especies) ? b.especies : ['cao']).slice(0, 8).map((e) => ({ especie: e === 'gato' ? 'gato' : 'cao' }));
    const inicio = /^\d{4}-\d{2}-\d{2}$/.test(String(b.inicio || '')) ? b.inicio : Precos.somaDias(Precos.iso(new Date()), 2);
    const planos = await cfg('planos');
    if (b.plano === 'casa') return res.json(Precos.calcularCasa(planos, { datas: Array.isArray(b.datas) && b.datas.length ? b.datas : undefined, pets, horas: b.horas, periodo: b.periodo, chegada: b.chegada, chegadas: Array.isArray(b.chegadas) ? b.chegadas : undefined, inicio, dias_semana: b.dias_semana, saida_cao: !!b.saida_cao, itens_cao: b.itens_cao, itens_gato: b.itens_gato, banho: !!b.banho }));
    if (b.plano === 'passeio' && b.periodos) return res.json(Precos.calcularPasseioHora(planos, { pets, horas: b.horas, periodos: b.periodos, dias_semana: b.dias_semana, semanas: b.semanas, inicio }));
    res.json(Precos.calcular(planos, { ...b, pets, inicio }));
  }));
  // (v4.1) agenda ao vivo, como num cinema: dias com vaga e horários livres de quem vai cuidar (sem nomes, sem dados de ninguém)
  const horariosDe = (pegarOrigem) => h(async (req, res) => {
    const b = req.body || {}; const planos = await cfg('planos'); const E = await c.Escala.conf();
    const origem = await pegarOrigem(req);
    const pets = (Array.isArray(b.especies) ? b.especies : ['cao']).slice(0, 8).map((e) => ({ especie: e === 'gato' ? 'gato' : 'cao' }));
    const hoje = c.Escala.agoraSP().data; const minIni = Precos.somaDias(hoje, Number(planos.antecedencia_dias || 0));
    const inicio = /^\d{4}-\d{2}-\d{2}$/.test(String(b.inicio || '')) && b.inicio >= minIni ? b.inicio : minIni;
    const horas = Math.max(0.5, Math.min(12, Number(b.horas) || 1)); const minutos = Math.round(horas * 60);
    const dias = Math.min(62, Number(E.dias_a_frente) || 60);
    if (b.plano === 'passeio') {
      const pp = planos.passeio_hora || {}; const ids = await c.Distribuicao.opcoes(['cao'], 1);   // (v5.8.20) qualquer pessoa livre serve
      const per = [];
      for (const p of pp.periodos_dia || []) {
        let calc = null; try { calc = Precos.calcularPasseioHora(planos, { pets: pets.filter((x) => x.especie === 'cao').length ? pets : [{ especie: 'cao' }], horas, periodos: [p.id], dias_semana: b.dias_semana, semanas: b.semanas, inicio }); } catch (e) { per.push({ id: p.id, nome: p.nome, hora: p.hora, livre: false, motivo: e.message }); continue; }
        const ch = await c.Escala.conferir(ids, calc.passeio.agenda, null, origem); per.push({ id: p.id, nome: p.nome, hora: p.hora, livre: !ch.length, dias_ocupados: [...new Set(ch.map((x) => x.data))].length });
      }
      return res.json({ inicio, minimo: minIni, periodos_dia: per, calendario: (await c.Escala.calendario(ids, minutos, minIni, dias, origem)).map((d) => ({ ...d, com: undefined })) });
    }
    const datasL = Array.isArray(b.datas) ? [...new Set(b.datas.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d)) && d >= minIni && d <= Precos.somaDias(hoje, dias)))].sort() : null;   // (v5.8.27) dias livres
    let calc; try { calc = Precos.calcularCasa(planos, { pets, horas, periodo: b.periodo, chegada: '12:00', sem_minimo: true, inicio: datasL && datasL.length ? datasL[0] : inicio, dias_semana: b.dias_semana, datas: datasL && datasL.length ? datasL : undefined }); }
    catch (e) { throw erro(400, e.message); }
    const ids = await c.Distribuicao.opcoes(pets.map((x) => x.especie), calc.casa.grupo.profissionais);   // (v5.8.20)
    const hs = await c.Escala.horarios(ids, calc.casa.agenda.map((x) => x.data), minutos, origem);
    const nomeDe = {}; for (const e of await c.Distribuicao.equipeAtiva()) nomeDe[e.id] = String(e.nome || '').trim().split(/\s+/)[0];
    res.json({ inicio: datasL && datasL.length ? datasL[0] : inicio, datas: datasL && datasL.length ? datasL : undefined, minimo: minIni, dias: [...new Set(calc.casa.agenda.map((x) => x.data))].length, periodos: hs.periodos.map((p) => ({ id: p.id, nome: p.nome, de: p.de, ate: p.ate })),
      // (v5.8.20) quem está livre naquele horário (só o primeiro nome): TuTu, CARINA…
      horarios: hs.horarios.map((x) => ({ hora: x.hora, periodo: x.periodo, livre: x.livre, atraso_ate: x.atraso_ate || 0, motivo: x.livre ? null : ['fechado', 'ocupado', 'deslocamento'].includes(x.motivo) ? 'ocupado' : x.motivo,
        com: x.livre ? [...new Set([...new Set((x.quem_todos || []).flat())].map((id) => nomeDe[id]).filter(Boolean))].slice(0, 6) : [] })),   // (v5.8.30) sem nome repetido
      calendario: (await c.Escala.calendario(ids, minutos, minIni, dias, origem)).map((d) => ({ ...d, com: [...new Set((d.com || []).map((id) => nomeDe[id]).filter(Boolean))] })) });   // (v5.8.30) quem tem horário em cada dia
  });
  // público: sem saber onde o cliente mora (pode mandar o bairro); logado: usa o endereço dele para contar o deslocamento
  app.post('/api/publico/horarios', horariosDe(async (req) => (req.body && req.body.bairro ? { bairro: String(req.body.bairro).slice(0, 60) } : null)));
  app.post('/api/cliente/horarios', c.autenticar('cliente'), horariosDe(async (req) => { const x = await db.get('SELECT id AS cliente_id, lat, lng, bairro FROM clientes WHERE id=?', [req.usuario.id]); return x && (x.lat != null || x.bairro) ? x : null; }));
};
