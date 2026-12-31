// (v4.3) ⏱️ Ponto de presença + 🔔 avisos no celular/computador do cliente (Web Push, grátis).
// Ponto: sem localização. Entrada a partir de X min antes do horário; saída só no fim do horário
// (ou antes, confirmando o motivo). O cliente recebe "bateu o ponto de entrada/saída" na hora.
// Push: as chaves (VAPID) são criadas sozinhas no primeiro uso e guardadas no banco (a privada cifrada).
'use strict';
const webpush = require('web-push');

module.exports = function ({ app, db, cfg, salvarCfg, h, erro, txt, auth, authCli, cifrar, decifrar, auditar }) {
  const ganchos = { entrada: [], saida: [], antesEntrada: [] };   // (v5.8.22) quem quiser saber da chegada e da saída (cobrança do restante)
  // ------------------------------------------------ push
  let chaves = null;
  async function vapid() {
    if (chaves) return chaves;
    const r = await db.get("SELECT valor FROM config WHERE chave='webpush'");
    if (r && r.valor && r.valor.publica && r.valor.privada) { chaves = { publica: r.valor.publica, privada: decifrar(r.valor.privada) }; }
    else { const k = webpush.generateVAPIDKeys(); await salvarCfg('webpush', { publica: k.publicKey, privada: cifrar(k.privateKey), criado_em: new Date().toISOString() }); chaves = { publica: k.publicKey, privada: k.privateKey }; }
    webpush.setVapidDetails('mailto:contato@toca-pet.invalid', chaves.publica, chaves.privada);
    return chaves;
  }
  async function enviarPush(onde, valores, dados) {
    const subs = await db.all(`SELECT id, endpoint, chaves, equipe_id FROM push_inscricoes WHERE ${onde}`, valores);
    // (v5.8.31) 📲 o mesmo aviso fica no feed do Central TuTu de cada pessoa da equipe (avisos do Administrador vão no feed do Administrador)
    if (dados && !String(dados.tag || '').startsWith('adm-')) { const ids = [...new Set(subs.map((x) => x.equipe_id).filter(Boolean))];
      for (const id of ids) db.run('INSERT INTO central_avisos (alvo, titulo, texto, link) VALUES (?,?,?,?)', ['eq:' + id, String(dados.titulo || 'Pata & Lar').slice(0, 160), dados.texto ? String(dados.texto).slice(0, 400) : null, dados.link || null]).catch(() => {}); }
    if (!subs.length) return 0;
    await vapid(); let n = 0;
    await Promise.all(subs.map(async (s) => {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.chaves }, JSON.stringify(dados), { TTL: 86400, urgency: 'high' }); n++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await db.run('DELETE FROM push_inscricoes WHERE id=?', [s.id]).catch(() => {}); }
    }));
    return n;
  }
  // aviso para o cliente: fica na área (sininho) e chega no celular/computador se ele ativou
  async function avisar(cliente_id, titulo, texto, link) {
    await db.run('INSERT INTO notificacoes (cliente_id, titulo, texto, link) VALUES (?,?,?,?)', [cliente_id, titulo, texto || null, link || null]).catch(() => {});
    enviarPush('cliente_id=?', [cliente_id], { titulo, texto: texto || '', link: link || '#/area' }).catch(() => {});
  }
  app.get('/api/publico/push-chave', h(async (req, res) => res.json({ chave: (await vapid()).publica })));
  const guardar = async (req, quem) => {
    const s = (req.body || {}).inscricao || {}; const k = s.keys || {};
    if (!/^https:\/\/[^\s]{10,800}$/.test(String(s.endpoint || '')) || !k.p256dh || !k.auth) throw erro(400, 'Inscrição inválida.');
    await db.run(`INSERT INTO push_inscricoes (cliente_id, equipe_id, endpoint, chaves, aparelho) VALUES (?,?,?,?,?)
      ON CONFLICT (endpoint) DO UPDATE SET cliente_id=EXCLUDED.cliente_id, equipe_id=EXCLUDED.equipe_id, chaves=EXCLUDED.chaves, aparelho=EXCLUDED.aparelho`,
    [quem.c || null, quem.e || null, s.endpoint, JSON.stringify({ p256dh: String(k.p256dh).slice(0, 200), auth: String(k.auth).slice(0, 100) }), txt(req.get('user-agent'), 160)]);
  };
  app.post('/api/cliente/push', authCli, h(async (req, res) => { await guardar(req, { c: req.usuario.id }); res.json({ ok: true }); }));
  app.post('/api/cliente/push/sair', authCli, h(async (req, res) => { await db.run('DELETE FROM push_inscricoes WHERE endpoint=? AND cliente_id=?', [String((req.body || {}).endpoint || ''), req.usuario.id]); res.json({ ok: true }); }));
  app.post('/api/cliente/push/teste', authCli, h(async (req, res) => { const n = await enviarPush('cliente_id=?', [req.usuario.id], { titulo: 'Avisos ligados 🔔', texto: 'É assim que você vai saber quando chegamos e saímos.', link: '#/area' }); res.json({ enviados: n }); }));
  app.post('/api/admin/push', auth, h(async (req, res) => { await guardar(req, { e: req.usuario.id }); res.json({ ok: true }); }));

  // ------------------------------------------------ ponto
  const LEG = { manha: ['08:00', 60], tarde: ['13:00', 60], noite: ['18:00', 60] };
  const mins = (h) => { const m = /^(\d\d):(\d\d)$/.exec(h || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const hh = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const agoraSP = () => { const d = new Date(Date.now() - 3 * 3600e3); return { data: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes(), hora: d.toISOString().slice(11, 16) }; };
  const horaSP = (t) => new Date(new Date(t).getTime() - 3 * 3600e3).toISOString().slice(11, 16);
  // (v5.8.7) ⏱️ o tempo conta a partir da CHEGADA: chegou atrasado (trânsito, ônibus, outro cliente)? o cliente ganha o horário completo.
  //  fim = o mais tarde entre (horário marcado + duração) e (chegada + duração). Chegou antes do horário: termina no horário marcado.
  const janela = (v) => { const [h0, d0] = LEG[v.horario] || [v.horario, 60]; const a = mins(h0); const dur = Number(v.duracao_min) || d0;
    const fimPrev = a == null ? null : a + dur; let fim = fimPrev, cheg = null;
    if (v.checkin_em && a != null) { cheg = mins(horaSP(v.checkin_em)); if (cheg != null && cheg + dur > fimPrev) fim = cheg + dur; }
    return { ini: a, fim, inicio: hh(a), termino: hh(fim), dur, fim_previsto: fimPrev, termino_previsto: hh(fimPrev), atraso_chegada_min: cheg != null && a != null ? Math.max(0, cheg - a) : 0 }; };
  const conf = async () => { const C = Object.assign({ antes_min: 15, saida_antes_min: 5, localizacao_antes_min: 120 }, (await cfg('ponto')) || {});
    C.localizacao_antes_min = Math.max(120, Math.min(360, Number(C.localizacao_antes_min) || 120)); return C; };
  // (v4.6) janela de localização: a partir de X min (mínimo 2h) antes da 1ª visita do dia, até a saída da última
  async function janelasHoje() {
    const ag = agoraSP(); const C = await conf(); const por = {};
    const l = await db.all(`SELECT v.id, v.horario, v.duracao_min, v.status, v.cuidador_id, v.cuidador2_id, c.nome AS cliente, c.bairro FROM visitas v JOIN clientes c ON c.id=v.cliente_id
      WHERE v.data=? AND v.status IN ('agendada','em_andamento') AND v.checkout_em IS NULL`, [ag.data]);
    for (const v of l) {
      const j = janela(v); if (j.ini == null) continue;
      if (v.status === 'agendada' && j.fim < ag.min - 60) continue;   // horário que já passou faz tempo (falta): não segura a janela
      for (const id of [v.cuidador_id, v.cuidador2_id].filter(Boolean)) { const x = por[id]; if (!x || j.ini < x.ini) por[id] = { ini: j.ini, inicio: j.inicio, cliente: v.cliente, bairro: v.bairro, visita_id: v.id }; }
    }
    for (const x of Object.values(por)) { x.desde_min = x.ini - C.localizacao_antes_min; x.desde = hh(Math.max(0, x.desde_min)); x.ativa = ag.min >= x.desde_min; x.faltam_min = x.ini - ag.min; }
    return { agora: ag, antes_min: C.localizacao_antes_min, por };
  }
  const SEL = `SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.status, v.tipo, v.checkin_em, v.checkout_em, v.cuidador_id, v.cuidador2_id, v.ponto_obs, v.rotina, v.checkin_dist_m, v.checkout_dist_m,
      c.id AS cliente_id, c.lat AS cliente_lat, c.lng AS cliente_lng, c.nome AS cliente, c.foto AS cliente_foto, c.bairro, c.rua, c.numero, c.telefone AS cliente_telefone, e.nome AS cuidador, e2.nome AS cuidador2, v.local,
      (SELECT json_agg(json_build_object('id', p.id, 'nome', p.nome, 'especie', p.especie, 'foto', p.foto, 'cores', p.cores) ORDER BY p.id) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets
    FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id`;   // (v5.8.29) foto e cores do pet (personagem animado), WhatsApp do cliente e quem vai junto
  const comJanela = (v) => { Object.assign(v, janela(v)); const l = Array.isArray(v.rotina) ? v.rotina : []; v.rotina_feitos = l.filter((x) => x.ok).length; v.rotina_total = l.length; delete v.rotina; return v; };
  const okNum = (x) => x != null && x !== '' && isFinite(Number(x));
  const distM = (v, lat, lng) => { if (!okNum(lat) || !okNum(lng) || !okNum(v.cliente_lat)) return null; const R = 6371000, r = Math.PI / 180; const dLat = (v.cliente_lat - lat) * r, dLng = (v.cliente_lng - lng) * r;
    return Math.round(2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(lat * r) * Math.cos(v.cliente_lat * r) * Math.sin(dLng / 2) ** 2))); };
  const ondeTxt = (d) => (d == null ? '' : d <= 150 ? ' · 📍 no local' : ` · 📍 a ${d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m'} da casa`);
  async function visita(id) { const v = await db.get(SEL + ' WHERE v.id=?', [Number(id)]); if (!v) throw erro(404, 'Visita não encontrada.'); return comJanela(v); }
  const doPerfil = (perfil) => (perfil && perfil !== 'todos' ? ' AND (v.cuidador_id=? OR v.cuidador2_id=?)' : '');
  const valsPerfil = (perfil) => (perfil && perfil !== 'todos' ? [Number(perfil), Number(perfil)] : []);

  app.get('/api/admin/ponto/hoje', auth, h(async (req, res) => {
    const ag = agoraSP(); const pf = req.query.perfil;
    const hoje = (await db.all(SEL + ` WHERE v.data=? AND v.status NOT IN ('cancelada','falta','dispensada')` + doPerfil(pf), [ag.data, ...valsPerfil(pf)])).map(comJanela).sort((a, b) => a.ini - b.ini);
    const prox = (await db.all(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.status, v.cuidador_id, v.cuidador2_id, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id=v.cliente_id
      WHERE v.data BETWEEN ?::date AND ?::date + 90 AND v.status IN ('agendada','em_andamento')` + doPerfil(pf) + ' ORDER BY v.data, v.horario LIMIT 400', [ag.data, ag.data, ...valsPerfil(pf)])).map(comJanela);   // (v5.8.21) a escala inteira (90 dias), não só 7
    // (v5.8.23) ⏳ horários de cuidados sem a entrada paga (a equipe não vai até pagar ou o Administrador liberar)
    const ids = [...hoje.map((v) => v.id), ...prox.map((v) => v.id)]; const semE = new Set();
    if (ids.length) (await db.all(`SELECT v.id FROM visitas v JOIN contratos k ON k.id=v.contrato_id WHERE v.id = ANY(?::int[]) AND k.status='aguardando_pagamento' AND NOT COALESCE(k.liberado_sem_entrada, FALSE)
        AND EXISTS (SELECT 1 FROM pagamentos g3 WHERE g3.contrato_id=k.id AND g3.status <> 'cancelado')
        AND NOT EXISTS (SELECT 1 FROM pagamentos g WHERE g.contrato_id=k.id AND g.status IN ('pago','em_analise') AND (g.parcela='entrada' OR NOT EXISTS (SELECT 1 FROM pagamentos g2 WHERE g2.contrato_id=k.id AND g2.parcela='entrada' AND g2.status <> 'cancelado')))`, [ids]).catch(() => [])).forEach((x) => semE.add(x.id));
    hoje.forEach((v) => { v.sem_entrada = semE.has(v.id); });
    res.json({ agora: ag, conf: await conf(), hoje, proximas: prox.map((v) => ({ id: v.id, data: v.data, inicio: v.inicio, termino: v.termino, cliente: v.cliente, status: v.status, sem_entrada: semE.has(v.id), cuidador_id: v.cuidador_id, cuidador2_id: v.cuidador2_id })) });
  }));
  app.post('/api/admin/ponto/:id/entrada', auth, h(async (req, res) => {
    const v = await visita(req.params.id); const C = await conf(); const ag = agoraSP();
    if (v.status === 'feita') throw erro(400, 'Esta visita já foi concluída.');
    if (v.checkin_em) return res.json({ ok: true, ja: true, hora: horaSP(v.checkin_em) });
    if (v.data !== ag.data) throw erro(400, `Esta visita é do dia ${v.data.split('-').reverse().join('/')}. O ponto só pode ser batido no dia.`);
    if (ag.min < v.ini - Number(C.antes_min)) throw erro(400, `Ainda não é o horário: a visita começa às ${v.inicio}. Dá para bater o ponto a partir das ${hh(Math.max(0, v.ini - Number(C.antes_min)))}.`);
    for (const f of ganchos.antesEntrada) { const m = await f(v, req); if (m) throw erro(400, m); }   // (v5.8.23) ⏳ sem a entrada de 75% a equipe não vai
    const b0 = req.body || {}; const dEnt = distM(v, Number(b0.lat), Number(b0.lng));
    await db.run("UPDATE visitas SET status='em_andamento', checkin_em=NOW(), checkin_lat=?, checkin_lng=?, checkin_dist_m=?, cuidador_id=COALESCE(cuidador_id, ?) WHERE id=?", [okNum(b0.lat) ? Number(b0.lat) : null, okNum(b0.lng) ? Number(b0.lng) : null, dEnt, req.usuario.id, v.id]);
    const eu = await db.get('SELECT nome FROM equipe WHERE id=?', [req.usuario.id]); const nome = String((eu || {}).nome || 'A cuidadora').split(' ')[0];
    const fimReal = Math.max(v.fim_previsto, ag.min + v.dur); v.fim = fimReal; v.termino = hh(fimReal);   // (v5.8.7) conta a partir da chegada
    const atr = Math.max(0, ag.min - v.ini);
    await avisar(v.cliente_id, `🟢 ${nome} chegou`, `Ponto de entrada às ${ag.hora}. Fica até as ${v.termino}${atr >= 5 ? ` (o tempo conta a partir da chegada: você tem o horário completo)` : ''}.`, '#/area');
    await auditar(req, 'Ponto de entrada', `Visita #${v.id} · ${ag.hora}${ondeTxt(dEnt)}`); res.json({ ok: true, hora: ag.hora, termino: v.termino, dist_m: dEnt });
    for (const f of ganchos.entrada) Promise.resolve().then(() => f(v)).catch((e) => console.warn('[ponto] gancho entrada', e.message));
  }));
  app.post('/api/admin/ponto/:id/saida', auth, h(async (req, res) => {
    const v = await visita(req.params.id); const C = await conf(); const ag = agoraSP(); const b = req.body || {};
    if (!v.checkin_em) throw erro(400, 'Bata primeiro o ponto de entrada.');
    if (v.checkout_em) return res.json({ ok: true, ja: true, hora: horaSP(v.checkout_em) });
    const falta = v.data === ag.data ? v.fim - ag.min : 0;
    if (falta > Number(C.saida_antes_min) && !b.forcar) { const e = erro(409, `Ainda faltam ${falta} min para o fim do horário (${v.termino}). Cumpra o horário ou confirme o motivo da saída antecipada.`); e.extra = { faltam_min: falta }; throw e; }
    const obs = falta > Number(C.saida_antes_min) ? `Saiu ${falta} min antes: ${txt(b.motivo, 200) || 'sem motivo'}` : null;
    const dSai = distM(v, Number(b.lat), Number(b.lng));
    const rv = await db.get('SELECT rotina FROM visitas WHERE id=?', [v.id]); const rot = Array.isArray(rv && rv.rotina) ? rv.rotina : [];
    await db.run("UPDATE visitas SET status='feita', checkout_em=NOW(), checkout_lat=?, checkout_lng=?, checkout_dist_m=?, ponto_obs=COALESCE(?, ponto_obs), tarefas=CASE WHEN ?::jsonb = '[]'::jsonb THEN tarefas ELSE ?::jsonb END WHERE id=?",
      [okNum(b.lat) ? Number(b.lat) : null, okNum(b.lng) ? Number(b.lng) : null, dSai, obs, JSON.stringify(rot.map((x) => ({ t: x.t, ok: !!x.ok }))), JSON.stringify(rot.map((x) => ({ t: x.t, ok: !!x.ok }))), v.id]);
    const dur = Math.max(0, Math.round((Date.now() - new Date(v.checkin_em).getTime()) / 60000));
    const eu = await db.get('SELECT nome FROM equipe WHERE id=?', [req.usuario.id]); const nome = String((eu || {}).nome || 'A cuidadora').split(' ')[0];
    await avisar(v.cliente_id, `🔴 ${nome} saiu`, `Ponto de saída às ${ag.hora}. Ficou ${dur >= 60 ? Math.floor(dur / 60) + 'h' + (dur % 60 ? String(dur % 60).padStart(2, '0') : '') : dur + ' min'} com o seu pet.${rot.length ? ` Rotina: ${rot.filter((x) => x.ok).length} de ${rot.length} feitos.` : ''}`, '#/area/relatorios');
    await auditar(req, 'Ponto de saída', `Visita #${v.id} · ${ag.hora}${ondeTxt(dSai)}${obs ? ' · ' + obs : ''}`); res.json({ ok: true, hora: ag.hora, minutos: dur, dist_m: dSai });
    for (const f of ganchos.saida) Promise.resolve().then(() => f(v)).catch((e) => console.warn('[ponto] gancho saída', e.message));
  }));
  app.get('/api/admin/ponto/folha', auth, h(async (req, res) => {
    const mes = /^\d{4}-\d{2}$/.test(req.query.mes || '') ? req.query.mes : agoraSP().data.slice(0, 7); const pf = req.query.perfil;
    const l = (await db.all(SEL + ` WHERE to_char(v.data, 'YYYY-MM')=? AND v.status NOT IN ('cancelada')` + doPerfil(pf) + ' ORDER BY v.data, v.id', [mes, ...valsPerfil(pf)])).map(comJanela);
    const linhas = l.map((v) => { const en = v.checkin_em ? horaSP(v.checkin_em) : null, sa = v.checkout_em ? horaSP(v.checkout_em) : null;
      const atraso = en ? Math.max(0, mins(en) - v.ini) : null; const cedo = sa ? Math.max(0, v.fim - mins(sa)) : null; const dur = v.checkin_em && v.checkout_em ? Math.round((new Date(v.checkout_em) - new Date(v.checkin_em)) / 60000) : null;
      return { id: v.id, data: v.data, cliente: v.cliente, cuidador: v.cuidador, previsto: `${v.inicio}–${v.termino_previsto}`, termino_real: v.termino, entrada: en, saida: sa, minutos: dur, atraso_min: atraso, saiu_cedo_min: cedo, status: v.status, obs: v.ponto_obs,
        dist_entrada_m: v.checkin_dist_m, dist_saida_m: v.checkout_dist_m, rotina: v.rotina_total ? `${v.rotina_feitos}/${v.rotina_total}` : null }; });
    const tot = linhas.reduce((a, x) => a + (x.minutos || 0), 0);
    res.json({ mes, conf: await conf(), linhas, total_min: tot, visitas: linhas.length, sem_ponto: linhas.filter((x) => !x.entrada && x.status !== 'dispensada' && x.data < agoraSP().data).length });
  }));
  app.put('/api/admin/ponto-config', auth, h(async (req, res) => {
    const b = req.body || {}; const atual = await conf();
    const v = { antes_min: Math.max(0, Math.min(60, Math.round(Number(b.antes_min) || 0))), saida_antes_min: Math.max(0, Math.min(30, Math.round(Number(b.saida_antes_min) || 0))),
      localizacao_antes_min: 'localizacao_antes_min' in b ? Math.max(120, Math.min(360, Math.round(Number(b.localizacao_antes_min) || 120))) : atual.localizacao_antes_min };
    await salvarCfg('ponto', v); res.json(v);
  }));
  return { avisar, enviarPush, vapid, janelasHoje, ganchos };
};
