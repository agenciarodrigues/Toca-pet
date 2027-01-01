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
      COALESCE((SELECT json_agg(json_build_object('id', m.arquivo_id, 'tipo', m.tipo, 'capa', m.capa_id, 'nome', m.nome) ORDER BY m.ordem) FROM diario_midias m WHERE m.diario_id=d.id AND m.status='pronto'), '[]') AS midias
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
  // (v5.8.31) 🎙️ AÇÕES PELO CENTRAL TUTU (voz / botões): um CÓDIGO DE AÇÕES por pessoa, separado do link da agenda
  //  GET  /api/agenda/acao/<código>/livre?data=AAAA-MM-DD   → os meus horários do dia (livre / com cliente / fechado)
  //  GET  /api/agenda/acao/<código>/resumo?data=AAAA-MM-DD  → feitas, agora, faltam, atrasadas (sem dinheiro)
  //  POST /api/agenda/acao/<código>/a-caminho  { visita_id?, minutos? }      → avisa o cliente (sem visita_id: a próxima de hoje)
  //  POST /api/agenda/acao/<código>/fechar     { data, de?, ate?, dia_todo?, motivo? }  → fecha MEU horário/dia (o site para de mostrar)
  //  POST /api/agenda/acao/<código>/abrir      { data, de?, tudo? }          → abre de novo
  //  Só mexe no que é da própria pessoa. Até 30 ações por minuto. "Desligar" apaga o código.
  // ====================================================================
  db.run('ALTER TABLE equipe ADD COLUMN IF NOT EXISTS agenda_acao_token TEXT').then(() => db.run('CREATE UNIQUE INDEX IF NOT EXISTS equipe_agenda_acao_token ON equipe (agenda_acao_token)')).catch(() => {});
  const acaoDe = (req, tk) => ({ base: `${baseApi(req)}/api/agenda/acao/${tk}`, codigo_fim: tk.slice(-4) });
  app.get('/api/admin/minha-agenda/acoes', autenticar('equipe'), h(async (req, res) => {
    const e = await db.get('SELECT agenda_acao_token FROM equipe WHERE id=?', [Number(req.usuario.id)]); res.json(e && e.agenda_acao_token ? { ligado: true, ...acaoDe(req, e.agenda_acao_token) } : { ligado: false });
  }));
  app.post('/api/admin/minha-agenda/acoes', autenticar('equipe'), h(async (req, res) => {
    const desligar = !!(req.body || {}).desligar; const tk = desligar ? null : 'ac_' + crypto.randomBytes(20).toString('base64url');
    await db.run('UPDATE equipe SET agenda_acao_token=? WHERE id=?', [tk, Number(req.usuario.id)]);
    res.json(tk ? { ligado: true, ...acaoDe(req, tk) } : { ligado: false });
  }));
  const ritmo = new Map();
  const quemAcao = async (req) => {
    const tk = String(req.params.tk || ''); if (!/^ac_[A-Za-z0-9_-]{20,40}$/.test(tk)) throw erro(404, 'Código de ações inválido.');
    const e = await db.get('SELECT id, nome FROM equipe WHERE agenda_acao_token=? AND ativo', [tk]); if (!e) throw erro(404, 'Código de ações inválido ou desligado.');
    const t = Date.now(); const l = (ritmo.get(e.id) || []).filter((x) => t - x < 60000); if (l.length >= 30) throw erro(429, 'Muitas ações seguidas. Espere um minuto.'); l.push(t); ritmo.set(e.id, l);
    return { t: 'equipe', id: e.id, nome: e.nome, papel: 'perfil', via: 'central-tutu' };
  };
  const hojeSPx = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const diaOk = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? d : hojeSPx());
  const HHx = /^([01]\d|2[0-3]):[0-5]\d$/;
  app.get('/api/agenda/acao/:tk/livre', h(async (req, res) => {
    const u = await quemAcao(req); const data = diaOk(req.query.data); const d = await c.Escala.diaPainel(u.id, data);
    const fat = (d.fatias || []).map((x) => ({ hora: x.hora, ate: x.ate, estado: x.estado, cliente: x.cliente ? n1(x.cliente) : null, motivo: x.estado === 'fechado' ? x.motivo || null : null }));
    const livres = fat.filter((x) => x.estado === 'livre').map((x) => x.hora);
    res.json({ pessoa: n1(u.nome), data, dia_fechado: !!d.dia_fechado, livres, horarios: fat, frase: d.dia_fechado ? 'Dia todo fechado.' : livres.length ? `Livre às ${livres.join(', ')}.` : 'Sem horário livre neste dia.' });
  }));
  app.get('/api/agenda/acao/:tk/resumo', h(async (req, res) => {
    const u = await quemAcao(req); const data = diaOk(req.query.data); const agora = new Date(Date.now() - 3 * 3600e3).toISOString().slice(11, 16);
    const l = (await escalasDe(u.id)).filter((v) => v.data === data).map((v) => ({ id: v.id, inicio: /^\d\d:\d\d$/.test(v.horario || '') ? v.horario : HOR_PADRAO[v.horario] || '09:00', status: v.status, cliente: n1(v.cliente), pets: v.pets || '', bairro: v.bairro || '' }));
    const feitas = l.filter((v) => v.status === 'feita'), agoraL = l.filter((v) => v.status === 'em_andamento'), faltam = l.filter((v) => v.status === 'agendada');
    const atrasadas = data === hojeSPx() ? faltam.filter((v) => v.inicio < agora) : [];
    res.json({ pessoa: n1(u.nome), data, total: l.length, feitas: feitas.length, agora: agoraL, faltam: faltam.length, atrasadas, escalas: l,
      frase: !l.length ? 'Nenhuma escala neste dia.' : `${l.length} escala${l.length > 1 ? 's' : ''}: ${feitas.length} feita${feitas.length === 1 ? '' : 's'}${agoraL.length ? ', 1 acontecendo agora' : ''}, ${faltam.length} para fazer${atrasadas.length ? ` (${atrasadas.length} já passou da hora sem ponto de chegada)` : ''}.` });
  }));
  // próxima escala (com rota e contagem) — "qual a minha próxima?"
  app.get('/api/agenda/acao/:tk/proxima', h(async (req, res) => {
    const u = await quemAcao(req); const ag = new Date(Date.now() - 3 * 3600e3); const hj = ag.toISOString().slice(0, 10), hm = ag.toISOString().slice(11, 16);
    const l = (await escalasDe(u.id)).map((v) => ({ ...v, inicio: /^\d\d:\d\d$/.test(v.horario || '') ? v.horario : HOR_PADRAO[v.horario] || '09:00' }))
      .filter((v) => v.status === 'em_andamento' || (v.status === 'agendada' && (v.data > hj || (v.data === hj && v.inicio >= hm)))).sort((a, z) => (a.data + a.inicio).localeCompare(z.data + z.inicio));
    const v = l[0]; if (!v) return res.json({ pessoa: n1(u.nome), proxima: null, frase: 'Você não tem escala marcada nos próximos dias.' });
    const end = v.local || [v.rua, v.numero, v.bairro].filter(Boolean).join(', ');
    const rota = v.lat && v.lng ? `https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}` : end ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(end + ', São Paulo')}` : null;
    const falta = Math.round((Date.parse(`${v.data}T${v.inicio}:00-03:00`) - Date.now()) / 60000);
    const quando = v.status === 'em_andamento' ? 'agora (você está lá)' : v.data === hj ? `hoje às ${v.inicio}` : `${v.data.split('-').reverse().slice(0, 2).join('/')} às ${v.inicio}`;
    res.json({ pessoa: n1(u.nome), proxima: { id: v.id, data: v.data, inicio: v.inicio, status: v.status, cliente: n1(v.cliente), pets: v.pets || '', bairro: v.bairro || '', endereco: end, rota, junto: v.junto ? n1(v.junto) : null, faltam_min: v.status === 'em_andamento' ? 0 : Math.max(0, falta) },
      frase: `Sua próxima escala é ${quando}: ${v.pets || 'visita'} (${n1(v.cliente)}${v.bairro ? ', ' + v.bairro : ''})${v.status !== 'em_andamento' && falta > 0 && falta < 600 ? `, daqui a ${falta >= 60 ? Math.floor(falta / 60) + ' h ' + (falta % 60 ? (falta % 60) + ' min' : '') : falta + ' min'}` : ''}.` });
  }));
  // 🔔 avisos: o mesmo que chega no celular (sininho), para o Central TuTu tocar/falar. ?desde=<último id visto>
  const feed = async (alvo, desde) => db.all('SELECT id, titulo, texto, link, criado_em FROM central_avisos WHERE alvo=? AND id>? ORDER BY id DESC LIMIT 50', [alvo, Number(desde) || 0]);
  app.get('/api/agenda/acao/:tk/avisos', h(async (req, res) => { const u = await quemAcao(req); const l = await feed('eq:' + u.id, req.query.desde); res.json({ pessoa: n1(u.nome), ultimo_id: l.length ? l[0].id : Number(req.query.desde) || 0, avisos: l }); }));
  setInterval(() => db.run("DELETE FROM central_avisos WHERE criado_em < NOW() - INTERVAL '7 days'").catch(() => {}), 6 * 3600e3);

  // ====================================================================
  // (v5.8.31) 🛠️ CÓDIGO DO ADMINISTRADOR (só no modo Administrador): operação de hoje, pedidos, 💰 financeiro e avisos do Administrador.
  //  O código da CARINA e o do TuTu (perfis) nunca veem dinheiro: isso fica só aqui.
  // ====================================================================
  const soDono = (req) => { if (!(req.usuario && req.usuario.papel === 'dono')) throw erro(403, 'Só no perfil Administrador.'); };
  const admDe = (req, tk) => ({ base: `${baseApi(req)}/api/central/adm/${tk}`, codigo_fim: tk.slice(-4) });
  app.get('/api/admin/central-adm', autenticar('equipe'), h(async (req, res) => { soDono(req); const k = (await cfg('central_adm')) || {}; res.json(k.token ? { ligado: true, ...admDe(req, k.token) } : { ligado: false }); }));
  app.post('/api/admin/central-adm', autenticar('equipe'), h(async (req, res) => { soDono(req); const tk = (req.body || {}).desligar ? null : 'adm_' + crypto.randomBytes(22).toString('base64url');
    await salvarCfg('central_adm', { token: tk }); res.json(tk ? { ligado: true, ...admDe(req, tk) } : { ligado: false }); }));
  const ritmoAdm = []; const quemAdm = async (req) => { const tk = String(req.params.tk || ''); const k = (await cfg('central_adm')) || {};
    if (!k.token || !/^adm_[A-Za-z0-9_-]{20,40}$/.test(tk) || !crypto.timingSafeEqual(Buffer.from(tk.padEnd(60)), Buffer.from(String(k.token).padEnd(60)))) throw erro(404, 'Código do Administrador inválido ou desligado.');
    const t = Date.now(); while (ritmoAdm.length && t - ritmoAdm[0] > 60000) ritmoAdm.shift(); if (ritmoAdm.length >= 60) throw erro(429, 'Muitas consultas seguidas. Espere um minuto.'); ritmoAdm.push(t); };
  const brl = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  app.get('/api/central/adm/:tk/financeiro', h(async (req, res) => {
    await quemAdm(req); const hj = hojeSPx(); const mes = hj.slice(0, 7) + '-01';
    const r = await db.get(`SELECT COALESCE(SUM(valor) FILTER (WHERE status='pago' AND (pago_em AT TIME ZONE 'America/Sao_Paulo')::date = ?::date),0) AS hoje,
        COALESCE(SUM(valor) FILTER (WHERE status='pago' AND (pago_em AT TIME ZONE 'America/Sao_Paulo')::date >= ?::date),0) AS mes,
        COALESCE(SUM(valor) FILTER (WHERE status IN ('pendente','em_analise')),0) AS a_receber, COUNT(*) FILTER (WHERE status IN ('pendente','em_analise')) AS n_a_receber,
        COALESCE(SUM(valor) FILTER (WHERE status='pendente' AND vencimento < ?::date),0) AS atrasado, COUNT(*) FILTER (WHERE status='pendente' AND vencimento < ?::date) AS n_atrasado,
        COUNT(*) FILTER (WHERE status='em_analise') AS n_conferir FROM pagamentos`, [hj, mes, hj, hj]);
    const prox = await db.all(`SELECT p.valor, p.vencimento::text AS vencimento, c.nome FROM pagamentos p JOIN clientes c ON c.id=p.cliente_id WHERE p.status='pendente' AND p.vencimento >= ?::date ORDER BY p.vencimento LIMIT 5`, [hj]);
    const out = { hoje: Number(r.hoje), mes: Number(r.mes), a_receber: Number(r.a_receber), n_a_receber: Number(r.n_a_receber), atrasado: Number(r.atrasado), n_atrasado: Number(r.n_atrasado), comprovantes_para_conferir: Number(r.n_conferir),
      proximos: prox.map((x) => ({ valor: Number(x.valor), vencimento: x.vencimento, cliente: n1(x.nome) })) };
    res.json({ ...out, frase: `Hoje entrou ${brl(out.hoje)}; no mês, ${brl(out.mes)}. A receber: ${brl(out.a_receber)}${out.n_atrasado ? `, sendo ${brl(out.atrasado)} atrasado em ${out.n_atrasado} cobrança${out.n_atrasado > 1 ? 's' : ''}` : ''}.${out.comprovantes_para_conferir ? ` ${out.comprovantes_para_conferir} comprovante${out.comprovantes_para_conferir > 1 ? 's' : ''} para conferir.` : ''}` });
  }));
  app.get('/api/central/adm/:tk/pedidos', h(async (req, res) => {
    await quemAdm(req); const l = await db.all("SELECT k.id, k.inicio::text AS inicio, k.valor_total, c.nome FROM contratos k JOIN clientes c ON c.id=k.cliente_id WHERE k.status='em_analise' ORDER BY k.id DESC LIMIT 10");
    res.json({ total: l.length, pedidos: l.map((x) => ({ id: x.id, cliente: n1(x.nome), inicio: x.inicio, valor: Number(x.valor_total) || 0 })), frase: l.length ? `${l.length} pedido${l.length > 1 ? 's' : ''} do site esperando você: ${[...new Set(l.map((x) => n1(x.nome)))].slice(0, 3).join(', ')}.` : 'Nenhum pedido novo esperando.' });
  }));
  app.get('/api/central/adm/:tk/hoje', h(async (req, res) => {
    await quemAdm(req); const hj = hojeSPx(); const agora = new Date(Date.now() - 3 * 3600e3).toISOString().slice(11, 16);
    const l = await db.all(`SELECT v.id, v.horario, v.status, c.nome AS cliente, c.bairro, e.nome AS quem FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id
      WHERE v.data=?::date AND v.status IN ('agendada','em_andamento','feita') ORDER BY v.horario`, [hj]);
    const it = l.map((v) => ({ id: v.id, inicio: /^\d\d:\d\d$/.test(v.horario || '') ? v.horario : HOR_PADRAO[v.horario] || '09:00', status: v.status, cliente: n1(v.cliente), bairro: v.bairro || '', quem: v.quem ? n1(v.quem) : null }));
    const semNinguem = it.filter((v) => !v.quem && v.status === 'agendada'), atrasadas = it.filter((v) => v.status === 'agendada' && v.inicio < agora);
    const por = {}; for (const v of it) if (v.quem) por[v.quem] = (por[v.quem] || 0) + 1;
    res.json({ data: hj, total: it.length, feitas: it.filter((v) => v.status === 'feita').length, agora: it.filter((v) => v.status === 'em_andamento'), quem_trabalha: por, sem_ninguem: semNinguem, atrasadas, escalas: it,
      frase: !it.length ? 'Nenhuma escala hoje.' : `Hoje são ${it.length} horário${it.length > 1 ? 's' : ''}: ${Object.entries(por).map(([n, q]) => `${n} ${q}`).join(', ') || 'ninguém escalado ainda'}.${semNinguem.length ? ` ⚠️ ${semNinguem.length} sem ninguém.` : ''}${atrasadas.length ? ` ⚠️ ${atrasadas.length} passou da hora sem ponto de chegada.` : ''}` });
  }));
  // 📺 painel Flow: renovações (vencendo / vencidos), "paguei" esperando você confirmar, testes pedidos e quanto entrou no mês (sem senha de IPTV)
  app.get('/api/central/adm/:tk/flow', h(async (req, res) => {
    await quemAdm(req); const hj = hojeSPx(); const mes = hj.slice(0, 7) + '-01';
    const venc = await db.all(`SELECT nome, vencimento::text AS vencimento FROM flow_clientes WHERE ativo AND vencimento IS NOT NULL AND vencimento BETWEEN ?::date - 15 AND ?::date + 7 ORDER BY vencimento`, [hj, hj]).catch(() => []);
    const ped = await db.all(`SELECT p.tipo, p.status, p.valor_pedido, p.criado_em, k.nome FROM flow_pedidos p LEFT JOIN flow_clientes k ON k.id=p.cliente_id WHERE p.status='pendente' ORDER BY p.id DESC LIMIT 30`).catch(() => []);
    const rec = await db.get(`SELECT COALESCE(SUM(valor),0) AS v, COUNT(*) AS n FROM flow_pedidos WHERE tipo='renovacao' AND status='confirmado' AND (resolvido_em AT TIME ZONE 'America/Sao_Paulo')::date >= ?::date`, [mes]).catch(() => ({ v: 0, n: 0 }));
    const nm = (x) => n1(x) || 'cliente';
    const hoje = venc.filter((x) => x.vencimento === hj).map((x) => nm(x.nome)), prox = venc.filter((x) => x.vencimento > hj).map((x) => ({ cliente: nm(x.nome), vencimento: x.vencimento })), vencidos = venc.filter((x) => x.vencimento < hj).map((x) => ({ cliente: nm(x.nome), vencimento: x.vencimento }));
    const paguei = ped.filter((x) => x.tipo === 'renovacao').map((x) => ({ cliente: nm(x.nome), valor: Number(x.valor_pedido) || 0, desde: x.criado_em })), testes = ped.filter((x) => x.tipo === 'teste').length, outros = ped.filter((x) => !['renovacao', 'teste'].includes(x.tipo)).length;
    res.json({ vencem_hoje: hoje, vencem_7_dias: prox, vencidos_15_dias: vencidos, paguei_para_confirmar: paguei, testes_pedidos: testes, outros_pedidos: outros, renovacoes_mes: { total: Number(rec.v), quantidade: Number(rec.n) },
      frase: [paguei.length ? `💳 ${paguei.length} "paguei" esperando você confirmar no painel oficial (${paguei.slice(0, 3).map((x) => x.cliente).join(', ')}).` : '',
        hoje.length ? `📅 Vencem hoje: ${hoje.slice(0, 5).join(', ')}.` : 'Ninguém vence hoje.', prox.length ? `Nos próximos 7 dias: ${prox.length}.` : '', vencidos.length ? `⚠️ ${vencidos.length} vencido${vencidos.length > 1 ? 's' : ''} sem renovar.` : '',
        testes ? `🧪 ${testes} teste${testes > 1 ? 's' : ''} pedido${testes > 1 ? 's' : ''}.` : '', `Renovações no mês: ${brl(rec.v)}.`].filter(Boolean).join(' ') });
  }));
  app.get('/api/central/adm/:tk/avisos', h(async (req, res) => { await quemAdm(req); const l = await feed('adm', req.query.desde); res.json({ ultimo_id: l.length ? l[0].id : Number(req.query.desde) || 0, avisos: l }); }));
  app.get('/api/central/adm/:tk/comandos', h(async (req, res) => { await quemAdm(req); res.json({ versao: 1, comandos: [
    { id: 'hoje', metodo: 'GET', caminho: '/hoje', icone: '🛠️', titulo: 'Operação de hoje', falas: ['como está a operação hoje', 'quem trabalha hoje', 'tem escala sem ninguém'] },
    { id: 'pedidos', metodo: 'GET', caminho: '/pedidos', icone: '📥', titulo: 'Pedidos do site', falas: ['tem pedido novo', 'quantos pedidos estão esperando'] },
    { id: 'financeiro', metodo: 'GET', caminho: '/financeiro', icone: '💰', titulo: 'Financeiro', privado: true, falas: ['quanto entrou hoje', 'quanto entrou no mês', 'quanto tenho a receber', 'tem pagamento atrasado'] },
    { id: 'flow', metodo: 'GET', caminho: '/flow', icone: '📺', titulo: 'Painel Flow (renovações)', privado: true, falas: ['como está o Flow', 'quem vence hoje no Flow', 'tem paguei para confirmar', 'quanto entrou de renovação no mês'] },
    { id: 'avisos', metodo: 'GET', caminho: '/avisos', parametros: { desde: 'último id visto' }, icone: '🔔', titulo: 'Avisos do Administrador (Pata & Lar e Flow)', falas: ['tem aviso novo', 'o que aconteceu de novo'] }
  ], dicas: ['Financeiro é privado: só responda em voz alta se você pedir (não falar na TV).', 'Busque /avisos a cada 1 a 2 minutos com ?desde= o último id visto e toque/fale os novos.'] }); }));

  // a lista de falas/comandos: o Central TuTu monta a aba "Pata & Lar" sozinho a partir daqui
  app.get('/api/agenda/acao/:tk/comandos', h(async (req, res) => {
    const u = await quemAcao(req);
    res.json({ pessoa: n1(u.nome), versao: 1, comandos: [
      { id: 'proxima', metodo: 'GET', caminho: '/proxima', icone: '🐾', titulo: 'Próxima escala', falas: ['qual a minha próxima escala', 'onde é a próxima', 'a que horas é a próxima'] },
      { id: 'resumo', metodo: 'GET', caminho: '/resumo', parametros: { data: 'AAAA-MM-DD (opcional, padrão hoje)' }, icone: '📋', titulo: 'Resumo do dia', falas: ['resumo do dia', 'quantas escalas eu tenho hoje', 'como está o meu dia', 'resumo de amanhã'] },
      { id: 'livre', metodo: 'GET', caminho: '/livre', parametros: { data: 'AAAA-MM-DD' }, icone: '🟢', titulo: 'Meus horários livres', falas: ['estou livre sexta', 'quais horários livres eu tenho amanhã'] },
      { id: 'a-caminho', metodo: 'POST', caminho: '/a-caminho', corpo: { minutos: 'número (opcional)', visita_id: 'opcional: sem ele vai a próxima de hoje' }, icone: '🚗', titulo: 'Estou a caminho', confirmar: true, falas: ['estou a caminho', 'avisa o cliente que estou indo', 'chego em 20 minutos'] },
      { id: 'fechar', metodo: 'POST', caminho: '/fechar', corpo: { data: 'AAAA-MM-DD', de: 'HH:MM', ate: 'HH:MM', dia_todo: 'true para o dia inteiro', motivo: 'opcional' }, icone: '🔒', titulo: 'Fechar horário', confirmar: true, falas: ['fecha minha sexta à tarde', 'fecha amanhã das 14 às 18', 'tira o dia 10 da minha agenda'] },
      { id: 'avisos', metodo: 'GET', caminho: '/avisos', parametros: { desde: 'último id visto' }, icone: '🔔', titulo: 'Meus avisos', falas: ['tem aviso novo', 'o que chegou de novo'] },
      { id: 'abrir', metodo: 'POST', caminho: '/abrir', corpo: { data: 'AAAA-MM-DD', de: 'HH:MM (opcional)', tudo: 'true para abrir tudo do dia' }, icone: '🔓', titulo: 'Abrir horário', confirmar: true, falas: ['abre minha sexta de novo', 'libera amanhã às 14'] }
    ], dicas: ['Busque /avisos a cada 1 a 2 minutos com ?desde= o último id visto e toque/fale os novos.', 'Sempre fale a "frase" que vem na resposta.', 'Peça confirmação antes de a-caminho, fechar e abrir.', 'A agenda completa (para widgets e lembretes) está no link .json da agenda.'] });
  }));
  app.post('/api/agenda/acao/:tk/a-caminho', h(async (req, res) => {
    const u = await quemAcao(req); const b = req.body || {}; let vid = Number(b.visita_id) || 0;
    if (!vid) { const p = (await escalasDe(u.id)).filter((v) => v.data === hojeSPx() && v.status === 'agendada').sort((a, z) => String(a.horario).localeCompare(String(z.horario)))[0]; if (!p) throw erro(400, 'Você não tem mais horário marcado hoje.'); vid = p.id; }
    if (!c.raiz || !c.raiz.aCaminhoH) throw erro(503, 'Tente de novo em instantes.');
    const r = await c.raiz.aCaminhoH({ usuario: u, params: { id: String(vid) }, body: { minutos: b.minutos, lat: b.lat, lng: b.lng }, ip: 'central-tutu', get: () => '' });
    res.json({ ...r, visita_id: vid, frase: `Pronto: o cliente foi avisado. Você chega por volta das ${r.chega}.` });
  }));
  app.post('/api/agenda/acao/:tk/fechar', h(async (req, res) => {
    const u = await quemAcao(req); const b = req.body || {}; const data = String(b.data || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < hojeSPx()) throw erro(400, 'Escolha um dia de hoje em diante.');
    if (b.dia_todo) { await db.run('DELETE FROM escala_bloqueios WHERE data=? AND cuidador_id=?', [data, u.id]); await db.run('INSERT INTO escala_bloqueios (cuidador_id, data, motivo) VALUES (?,?,?)', [u.id, data, String(b.motivo || 'Central TuTu').slice(0, 120)]); }
    else { if (!HHx.test(b.de || '') || !HHx.test(b.ate || '') || b.de >= b.ate) throw erro(400, 'Diga de que horas até que horas (ex.: 14:00 às 18:00).');
      await db.run('INSERT INTO escala_bloqueios (cuidador_id, data, de, ate, motivo) VALUES (?,?,?,?,?)', [u.id, data, b.de, b.ate, String(b.motivo || 'Central TuTu').slice(0, 120)]); }
    if (c.auditar) await c.auditar({ usuario: u, ip: 'central-tutu' }, 'Fechou na escala (Central TuTu)', `${data} ${b.dia_todo ? 'dia todo' : b.de + '–' + b.ate}`);
    res.json({ ok: true, frase: `Fechado: ${data.split('-').reverse().slice(0, 2).join('/')} ${b.dia_todo ? 'o dia todo' : `das ${b.de} às ${b.ate}`}. O site já não mostra esse horário.` });
  }));
  app.post('/api/agenda/acao/:tk/abrir', h(async (req, res) => {
    const u = await quemAcao(req); const b = req.body || {}; const data = String(b.data || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw erro(400, 'Escolha o dia.');
    let n;
    if (b.tudo || !b.de) n = (await db.all('DELETE FROM escala_bloqueios WHERE data=? AND cuidador_id=? RETURNING id', [data, u.id])).length;
    else { if (!HHx.test(b.de)) throw erro(400, 'Horário inválido.'); n = (await db.all("DELETE FROM escala_bloqueios WHERE data=? AND cuidador_id=? AND (de IS NULL OR (de <= ? AND ate > ?)) RETURNING id", [data, u.id, b.de, b.de])).length; }
    if (c.auditar) await c.auditar({ usuario: u, ip: 'central-tutu' }, 'Abriu na escala (Central TuTu)', `${data} ${b.de || 'tudo'}`);
    res.json({ ok: true, abertos: n, frase: n ? 'Aberto de novo: o site já mostra.' : 'Não tinha nada fechado nesse horário.' });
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
