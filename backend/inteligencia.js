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
  const limpaCores = (b) => { b = b || {}; const hex = (x) => (/^#[0-9a-f]{6}$/i.test(String(x || '')) ? String(x).toLowerCase() : null);
    const cores = { base: hex(b.base), manchas: hex(b.manchas), barriga: hex(b.barriga), padrao: ['liso', 'manchas', 'tricolor', 'listras'].includes(b.padrao) ? b.padrao : 'liso', foto: Number(b.foto) || null };
    if (!cores.base) throw erro(400, 'Cor inválida.'); return cores; };
  app.post('/api/admin/pets/:id/cores', autenticar('equipe'), h(async (req, res) => {
    const cores = limpaCores((req.body || {}).cores);
    await db.run('UPDATE pets SET cores=?::jsonb WHERE id=?', [JSON.stringify(cores), Number(req.params.id)]); res.json({ ok: true, cores });
  }));
  // (v5.8.30) o site do cliente também tira as cores da foto do pet dele (só do próprio pet)
  app.post('/api/cliente/pets/:id/cores', autenticar('cliente'), h(async (req, res) => {
    const cores = limpaCores((req.body || {}).cores);
    const r = await db.get('UPDATE pets SET cores=?::jsonb WHERE id=? AND cliente_id=? RETURNING id', [JSON.stringify(cores), Number(req.params.id), req.usuario.id]);
    if (!r) throw erro(404, 'Pet não encontrado.'); res.json({ ok: true, cores });
  }));
  // ====================================================================
  // (v5.8.30) 📅 LINK DE AGENDA DE CADA UM (TuTu, CARINA…): as escalas da pessoa no Central TuTu, na TV ou no Google Agenda
  //  .ics = formato de agenda (Google, iPhone, Central TuTu) · .json = o mesmo em lista simples. Lembretes 1 h e 15 min antes.
  //  O link funciona como senha: só mostra as escalas daquela pessoa, sem telefone nem pagamento. "Trocar link" invalida o antigo.
  // ====================================================================
  db.run('ALTER TABLE equipe ADD COLUMN IF NOT EXISTS agenda_token TEXT').then(() => db.run('CREATE UNIQUE INDEX IF NOT EXISTS equipe_agenda_token ON equipe (agenda_token)')).catch(() => {});
  const crypto = require('crypto');
  const HOR_PADRAO = { manha: '09:00', tarde: '14:00', noite: '19:00' };
  const baseApi = (req) => { const pr = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0]; return `${pr}://${req.get('host')}`; };
  const linkDe = (req, tk) => ({ ics: `${baseApi(req)}/api/agenda/${tk}.ics`, json: `${baseApi(req)}/api/agenda/${tk}.json`, webcal: `${baseApi(req)}/api/agenda/${tk}.ics`.replace(/^https?:/, 'webcal:') });
  app.get('/api/admin/minha-agenda/link', autenticar('equipe'), h(async (req, res) => {
    const e = await db.get('SELECT id, agenda_token FROM equipe WHERE id=?', [Number(req.usuario.id)]); if (!e) throw erro(404, 'Perfil não encontrado.');
    let tk = e.agenda_token; if (!tk) { tk = crypto.randomBytes(18).toString('base64url'); await db.run('UPDATE equipe SET agenda_token=? WHERE id=?', [tk, e.id]); }
    res.json({ ...linkDe(req, tk), nome: req.usuario.nome });
  }));
  app.post('/api/admin/minha-agenda/trocar', autenticar('equipe'), h(async (req, res) => {
    const tk = crypto.randomBytes(18).toString('base64url'); await db.run('UPDATE equipe SET agenda_token=? WHERE id=?', [tk, Number(req.usuario.id)]);
    res.json({ ...linkDe(req, tk), trocado: true });
  }));
  async function escalasDe(eqId) {
    return db.all(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.status, v.tipo, v.local, c.nome AS cliente, c.rua, c.numero, c.bairro, c.lat, c.lng,
        (SELECT string_agg(p.nome, ' e ' ORDER BY p.id) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets, e2.nome AS junto
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e2 ON e2.id = CASE WHEN v.cuidador_id=? THEN v.cuidador2_id ELSE v.cuidador_id END
      WHERE (v.cuidador_id=? OR v.cuidador2_id=?) AND v.status IN ('agendada','em_andamento','feita')
        AND v.data BETWEEN (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - 7 AND (NOW() AT TIME ZONE 'America/Sao_Paulo')::date + 120 ORDER BY v.data, v.horario`, [eqId, eqId, eqId]);
  }
  const n1 = (x) => String(x || '').trim().split(/\s+/)[0];
  const icsTxt = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const dobra = (l) => { const out = []; let x = l; while (Buffer.byteLength(x) > 74) { let k = 74; while (Buffer.byteLength(x.slice(0, k)) > 74) k--; out.push(x.slice(0, k)); x = ' ' + x.slice(k); } out.push(x); return out.join('\r\n'); };
  const utc = (data, hhmm, somaMin) => { const d = new Date(`${data}T${hhmm}:00-03:00`); d.setMinutes(d.getMinutes() + (somaMin || 0)); return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
  app.get(/^\/api\/agenda\/([A-Za-z0-9_-]{20,40})\.(ics|json)$/, h(async (req, res) => {
    const tk = req.params[0], fmt = req.params[1];
    const e = await db.get('SELECT id, nome FROM equipe WHERE agenda_token=? AND ativo', [tk]); if (!e) return res.status(404).send('Link de agenda inválido ou trocado.');
    const l = (await escalasDe(e.id)).map((v) => { const hh = /^\d\d:\d\d$/.test(v.horario || '') ? v.horario : HOR_PADRAO[v.horario] || '09:00';
      const end = v.local || [v.rua, v.numero, v.bairro].filter(Boolean).join(', ');
      const rota = v.lat && v.lng ? `https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}` : end ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(end + ', São Paulo')}` : '';
      return { id: v.id, data: v.data, inicio: hh, minutos: Number(v.duracao_min) || 60, status: v.status, titulo: `🐾 ${v.pets || 'Visita'} · ${n1(v.cliente)}${v.tipo === 'passeio' ? ' (passeio)' : ''}`, cliente: n1(v.cliente), bairro: v.bairro || '', endereco: end, rota, pets: v.pets || '', junto: v.junto ? n1(v.junto) : null }; });
    // lembretes: ?lembretes=240,180,60,15 (minutos antes; padrão 1 h e 15 min) · despertador: ?acordar=90 (minutos antes da 1ª escala do dia)
    const lemb = [...new Set(String(req.query.lembretes || '60,15').split(',').map((x) => Math.round(Number(x))).filter((x) => x >= 5 && x <= 1440))].sort((a, b) => b - a).slice(0, 6);
    const acordar = Math.max(15, Math.min(300, Math.round(Number(req.query.acordar) || 90)));
    const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; const mi = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
    const dias = [...new Set(l.map((v) => v.data))].map((d) => { const vs = l.filter((v) => v.data === d && v.status !== 'feita'); const p1 = vs.length ? vs.map((v) => v.inicio).sort()[0] : null;
      return { data: d, escalas: l.filter((v) => v.data === d).length, primeira: p1, despertador_sugerido: p1 && mi(p1) < 12 * 60 ? hm(Math.max(0, mi(p1) - acordar)) : null }; });
    res.setHeader('Cache-Control', 'private, max-age=300');
    // resumo pronto para assistente (Central TuTu): próxima escala, hoje, amanhã e os próximos 7 dias, já em frase
    const agSP = new Date(Date.now() - 3 * 3600e3); const hojeS = agSP.toISOString().slice(0, 10); const agoraS = agSP.toISOString().slice(11, 16);
    const somaS = (n) => new Date(Date.parse(hojeS + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
    const futuras = l.filter((v) => v.status !== 'feita' && (v.data > hojeS || (v.data === hojeS && v.inicio >= agoraS)));
    const DS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
    const frase = (v) => `${v.data === hojeS ? 'hoje' : v.data === somaS(1) ? 'amanhã' : DS[new Date(v.data + 'T12:00:00Z').getUTCDay()] + ' ' + v.data.slice(8) + '/' + v.data.slice(5, 7)} às ${v.inicio}: ${v.pets || 'visita'} (${v.cliente}${v.bairro ? ', ' + v.bairro : ''})`;
    const resumo = { agora: `${hojeS} ${agoraS}`, proxima: futuras[0] ? { ...futuras[0], frase: frase(futuras[0]) } : null, hoje: l.filter((v) => v.data === hojeS).length, amanha: l.filter((v) => v.data === somaS(1)).length,
      semana: l.filter((v) => v.data >= hojeS && v.data <= somaS(6)).length, proximas_frases: futuras.slice(0, 10).map(frase) };
    if (fmt === 'json') return res.json({ pessoa: n1(e.nome), atualizado_em: new Date().toISOString(), lembretes_min: lemb.length ? lemb : [60, 15], acordar_min: acordar, resumo, dias, escalas: l });
    const agora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pata e Lar//Escalas//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsTxt('Pata & Lar · ' + n1(e.nome))}`, 'X-WR-TIMEZONE:America/Sao_Paulo', 'REFRESH-INTERVAL;VALUE=DURATION:PT15M', 'X-PUBLISHED-TTL:PT15M'];
    for (const v of l) {
      L.push('BEGIN:VEVENT', `UID:visita-${v.id}@patalar`, `DTSTAMP:${agora}`, `DTSTART:${utc(v.data, v.inicio)}`, `DTEND:${utc(v.data, v.inicio, v.minutos)}`, `SUMMARY:${icsTxt(v.titulo)}`,
        `DESCRIPTION:${icsTxt([`Cliente: ${v.cliente}`, v.pets ? `Pets: ${v.pets}` : '', v.junto ? `Junto com: ${v.junto}` : '', v.rota ? `Rota: ${v.rota}` : ''].filter(Boolean).join('\n'))}`);
      if (v.endereco) L.push(`LOCATION:${icsTxt(v.endereco)}`);
      L.push(`STATUS:${v.status === 'feita' ? 'CONFIRMED' : 'CONFIRMED'}`);
      if (v.status === 'agendada') for (const m of (lemb.length ? lemb : [60, 15])) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTxt(`${v.titulo} em ${m >= 60 && m % 60 === 0 ? m / 60 + ' h' : m + ' min'}`)}`, `TRIGGER:-PT${m}M`, 'END:VALARM');
      L.push('END:VEVENT');
    }
    L.push('END:VCALENDAR');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8'); res.setHeader('Content-Disposition', `inline; filename="pata-e-lar-${n1(e.nome).toLowerCase()}.ics"`);
    res.send(L.map(dobra).join('\r\n') + '\r\n');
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
