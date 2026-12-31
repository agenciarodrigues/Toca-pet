// ======================================================================
// (v5.8.27) 🧠 INTELIGÊNCIA DO DIA A DIA
//  ☀️ Roteiro do dia às 7h: cada pessoa da equipe recebe no celular os horários de hoje (endereço e "como entrar" no app).
//  🌙 Véspera às 20h: o aviso do que tem amanhã. O Administrador recebe o resumo de todo mundo.
//  📄 Relatório final do cuidado para o cliente: dias, horários feitos (chegada e saída), fotos do diário e anotações,
//     com "Avaliar" e "Pedir de novo". O cliente recebe o aviso quando o último horário termina.
//  Econômico: 2 consultas por dia (7h e 20h), sem acordar o banco o tempo todo.
// ======================================================================
'use strict';
module.exports = function (c) {
  const { app, db, h, erro, autenticar, avisar, enviarPush, cfg, salvarCfg } = c;
  const LEG = { manha: '08:00', tarde: '13:00', noite: '18:00' };
  const agoraSP = () => new Date(Date.now() - 3 * 3600e3);
  const hojeSP = () => agoraSP().toISOString().slice(0, 10);
  const somaDias = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dataBR = (d) => String(d).slice(0, 10).split('-').reverse().join('/');
  const DS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const hm = (h0) => LEG[h0] || h0;

  // ------------------------------------------------ ☀️ roteiro do dia / 🌙 véspera
  async function avisarDia(tipo) {
    const dia = tipo === 'manha' ? hojeSP() : somaDias(hojeSP(), 1);
    const marca = await cfg('roteiro_avisos').catch(() => ({})) || {};
    if (marca[tipo] === dia) return { pulou: true };
    const vs = await db.all(`SELECT v.id, v.horario, v.cuidador_id, v.cuidador2_id, c.nome AS cliente, c.bairro, COALESCE(v.local, '') AS local
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.data=? AND v.status='agendada' ORDER BY v.horario`, [dia]);
    await salvarCfg('roteiro_avisos', { ...marca, [tipo]: dia }).catch(() => {});
    if (!vs.length || !enviarPush) return { visitas: 0 };
    const porPessoa = {}; for (const v of vs) for (const id of [v.cuidador_id, v.cuidador2_id].filter(Boolean)) (porPessoa[id] = porPessoa[id] || []).push(v);
    const linha = (v) => `${hm(v.horario)} ${String(v.cliente || '').split(' ')[0]}${v.bairro ? ' (' + v.bairro + ')' : ''}`;
    const titulo = tipo === 'manha' ? '☀️ Bom dia! Seu roteiro de hoje' : `🌙 Amanhã (${DS[new Date(dia + 'T12:00:00Z').getUTCDay()]}) você tem`;
    let n = 0;
    for (const [id, l] of Object.entries(porPessoa)) {
      await enviarPush('equipe_id = ANY(?::int[])', [[Number(id)]], { titulo: `${titulo}: ${l.length} horário${l.length > 1 ? 's' : ''}`, texto: l.slice(0, 6).map(linha).join(' · '), link: '#/roteiro', tag: 'roteiro-' + tipo + '-' + dia }).catch(() => {}); n++;
    }
    const donos = (await db.all("SELECT id FROM equipe WHERE papel='dono'")).map((x) => Number(x.id));
    const semNome = vs.filter((v) => !v.cuidador_id && !v.cuidador2_id).length;
    if (donos.length) await enviarPush('equipe_id = ANY(?::int[])', [donos], { titulo: `${tipo === 'manha' ? '☀️ Hoje' : '🌙 Amanhã'}: ${vs.length} horário${vs.length > 1 ? 's' : ''} na escala`, texto: `${Object.keys(porPessoa).length} pessoa(s) trabalhando${semNome ? ` · ⚠️ ${semNome} sem ninguém definido` : ''}`, link: '#/escala', tag: 'resumo-' + tipo + '-' + dia }).catch(() => {});
    return { visitas: vs.length, pessoas: n };
  }
  // marca o próximo 7h e 20h (horário de São Paulo) com um timer só; não fica consultando o banco
  function proxima(horaSP, fn) {
    const a = agoraSP(); const alvo = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate(), horaSP, 0, 0));
    if (alvo <= a) alvo.setUTCDate(alvo.getUTCDate() + 1);
    const t = setTimeout(async () => { try { await fn(); } catch (e) { console.warn('[roteiro]', e.message); } proxima(horaSP, fn); }, alvo - a); if (t.unref) t.unref();
  }
  if (process.env.NODE_ENV !== 'test_sem_timers') { proxima(7, () => avisarDia('manha')); proxima(20, () => avisarDia('vespera')); }
  app.post('/api/admin/roteiro/avisar-agora', autenticar('equipe'), h(async (req, res) => {
    if (!req.usuario || req.usuario.papel !== 'dono') throw erro(403, 'Só o perfil Administrador.');
    const tipo = (req.body || {}).tipo === 'vespera' ? 'vespera' : 'manha'; const m = await cfg('roteiro_avisos').catch(() => ({})) || {}; delete m[tipo]; await salvarCfg('roteiro_avisos', m);
    res.json(await avisarDia(tipo));
  }));

  // ------------------------------------------------ 📄 relatório final do cuidado (cliente)
  app.get('/api/cliente/contratos/:id/relatorio', autenticar('cliente'), h(async (req, res) => {
    const ct = await db.get('SELECT id, cliente_id, inicio::text AS inicio, valor_total, status, detalhe, pets FROM contratos WHERE id=? AND cliente_id=?', [Number(req.params.id), req.usuario.id]);
    if (!ct) throw erro(404, 'Cuidado não encontrado.');
    const vs = await db.all(`SELECT v.id, v.data::text AS data, v.horario, v.status, v.checkin_em, v.checkout_em, v.duracao_min, split_part(e.nome, ' ', 1) AS quem,
      (SELECT a.nota FROM avaliacoes a WHERE a.visita_id=v.id LIMIT 1) AS nota
      FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id WHERE v.contrato_id=? AND v.status <> 'cancelada' ORDER BY v.data, v.horario`, [ct.id]);
    const ids = vs.map((v) => v.id);
    const dia = ids.length ? await db.all(`SELECT d.id, d.visita_id, d.data::text AS data, d.hora, d.texto,
      COALESCE((SELECT json_agg(json_build_object('id', m.arquivo_id, 'tipo', m.tipo, 'capa', m.capa_id) ORDER BY m.ordem) FROM diario_midias m WHERE m.diario_id=d.id AND m.status='pronto'), '[]') AS midias
      FROM diario d WHERE d.cliente_id=? AND d.status='publicado' AND (d.visita_id = ANY(?::int[]) OR (d.data BETWEEN ?::date AND ?::date)) AND (d.expira_em IS NULL OR d.expira_em > NOW()) ORDER BY d.data, d.hora`,
      [req.usuario.id, ids, vs[0].data, vs[vs.length - 1].data]) : [];
    const hora = (t) => { if (!t) return null; const d = new Date(new Date(t).getTime() - 3 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
    const feitas = vs.filter((v) => v.status === 'feita');
    const minutos = feitas.reduce((a, v) => a + (v.checkin_em && v.checkout_em ? Math.max(0, Math.round((new Date(v.checkout_em) - new Date(v.checkin_em)) / 60000)) : (Number(v.duracao_min) || 60)), 0);
    const pets = await db.all('SELECT id, nome, especie, foto FROM pets WHERE cliente_id=? AND id = ANY(?::int[])', [req.usuario.id, (Array.isArray(ct.pets) ? ct.pets : JSON.parse(ct.pets || '[]')).map(Number)]);
    res.json({ contrato: { id: ct.id, inicio: ct.inicio, status: ct.status, valor_total: Number(ct.valor_total) },
      resumo: { dias: [...new Set(vs.map((v) => v.data))].length, horarios: vs.length, feitas: feitas.length, dispensados: vs.filter((v) => v.status === 'dispensada').length, horas: Math.round(minutos / 6) / 10, fotos: dia.reduce((a, d) => a + (d.midias || []).length, 0), avaliados: vs.filter((v) => v.nota).length },
      pets: pets.map((p) => ({ nome: p.nome, especie: p.especie, foto: p.foto })),
      visitas: vs.map((v) => ({ id: v.id, data: v.data, horario: hm(v.horario), status: v.status, chegou: hora(v.checkin_em), saiu: hora(v.checkout_em), quem: v.quem, nota: v.nota })),
      diario: dia.map((d) => ({ data: d.data, hora: d.hora, texto: d.texto, midias: d.midias })) });
  }));
  // quando o ÚLTIMO horário do cuidado termina: avisa o cliente que o relatório está pronto
  if (c.Ponto && c.Ponto.ganchos && Array.isArray(c.Ponto.ganchos.saida)) c.Ponto.ganchos.saida.push(async (v) => {
    if (!v || !v.contrato_id) return;
    const r = await db.get("SELECT COUNT(*)::int AS n FROM visitas WHERE contrato_id=? AND status IN ('agendada','em_andamento')", [v.contrato_id]);
    if (r && r.n === 0) await avisar(v.cliente_id, '📄 O relatório do cuidado está pronto', 'Veja os dias, os horários, as fotos e as anotações. Se gostou, deixe sua avaliação 💛', '#/area/relatorio/' + v.contrato_id).catch(() => {});
  });
  // (v5.8.29) 🎨 cores da pelagem do pet (o painel tira da foto uma vez e guarda): o personagem animado fica com a cara dele
  app.post('/api/admin/pets/:id/cores', autenticar('equipe'), h(async (req, res) => {
    const b = (req.body || {}).cores || {}; const hex = (x) => (/^#[0-9a-f]{6}$/i.test(String(x || '')) ? String(x).toLowerCase() : null);
    const cores = { base: hex(b.base), manchas: hex(b.manchas), barriga: hex(b.barriga), padrao: ['liso', 'manchas', 'tricolor', 'listras'].includes(b.padrao) ? b.padrao : 'liso', foto: Number(b.foto) || null };
    if (!cores.base) throw erro(400, 'Cor inválida.');
    await db.run('UPDATE pets SET cores=?::jsonb WHERE id=?', [JSON.stringify(cores), Number(req.params.id)]); res.json({ ok: true, cores });
  }));
  // ====================================================================
  // (v5.8.29) 💬 CONVERSA: o Administrador fala como "Suporte" (a qualquer hora). TuTu e CARINA falam com o cliente
  //  SÓ durante o trabalho (de 30 min antes do horário até bater a saída). Fechou o trabalho, fecha a conversa.
  //  Freelancer da Rodrigues não conversa com cliente.
  // ====================================================================
  const minSP = () => { const a = agoraSP(); return a.getUTCHours() * 60 + a.getUTCMinutes(); };
  const mm = (h0) => { const m = /^(\d\d):(\d\d)$/.exec(hm(h0) || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  async function janelas(filtro, vals) {   // horários de hoje com a conversa aberta
    const l = await db.all(`SELECT v.id, v.cliente_id, v.horario, v.duracao_min, v.status, v.checkin_em, v.cuidador_id, v.cuidador2_id, e1.nome AS n1, e1.foto AS f1, e1.papel AS p1, e2.nome AS n2, e2.foto AS f2, e2.papel AS p2
      FROM visitas v LEFT JOIN equipe e1 ON e1.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id WHERE v.data=? AND v.status IN ('agendada','em_andamento') AND ${filtro}`, [hojeSP(), ...vals]);
    const agora = minSP(); const out = [];
    for (const v of l) { const ini = mm(v.horario); if (ini == null) continue; const fim = ini + (Number(v.duracao_min) || 60);
      const aberta = v.status === 'em_andamento' || (agora >= ini - 30 && agora <= fim + 15); if (!aberta) continue;
      for (const [id, n, f, pp] of [[v.cuidador_id, v.n1, v.f1, v.p1], [v.cuidador2_id, v.n2, v.f2, v.p2]]) if (id && pp !== 'freelancer') out.push({ visita_id: v.id, cliente_id: v.cliente_id, equipe_id: Number(id), nome: String(n || '').split(' ')[0], foto: f, desde: ini - 30, ate: v.status === 'em_andamento' ? null : fim + 15, na_casa: v.status === 'em_andamento' }); }
    return out;
  }
  c.janelaConversa = async (equipeId, clienteId) => (await janelas('(v.cuidador_id=? OR v.cuidador2_id=?) AND v.cliente_id=?', [equipeId, equipeId, clienteId]))[0] || null;
  app.get('/api/cliente/conversa/trabalho', autenticar('cliente'), h(async (req, res) => {
    const l = await janelas('v.cliente_id=?', [req.usuario.id]); const vistos = new Set();
    res.json({ abertos: l.filter((x) => !vistos.has(x.equipe_id) && vistos.add(x.equipe_id)).map((x) => ({ id: x.equipe_id, nome: x.nome, foto: x.foto, na_casa: x.na_casa })) });
  }));
  // TuTu e CARINA: com quais clientes a conversa está aberta agora
  app.get('/api/admin/conversa/trabalho', autenticar('equipe'), h(async (req, res) => {
    const l = await janelas('(v.cuidador_id=? OR v.cuidador2_id=?)', [req.usuario.id, req.usuario.id]); res.json({ abertas: l.filter((x) => x.equipe_id === Number(req.usuario.id)) });
  }));
  return { avisarDia, janelaConversa: c.janelaConversa };
};
