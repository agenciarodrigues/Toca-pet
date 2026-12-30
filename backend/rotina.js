// (v4.4) ✅ Rotina da visita (ao chegar · durante · antes de sair) marcada ao vivo, e 📍 equipe ao vivo.
// - A rotina sai do modelo (cão, gato ou passeio) + os itens próprios do cliente, e pode ganhar itens na hora.
// - Cada item marcado aparece na hora no painel e para o cliente (sem notificação). Quando tudo fica pronto,
//   o cliente recebe um aviso só. Sem fotos.
// - Localização: o ponto guarda onde a pessoa estava (se o celular deixar) e a distância até a casa do cliente.
'use strict';
const crypto = require('crypto');

const FASES = ['chegada', 'durante', 'saida'];
const PADRAO = {
  cliente_ve: true,
  cao: { chegada: ['Cumprimentar e acalmar o cão', 'Conferir se está tudo bem pela casa'], durante: [], saida: ['Deixar água fresca', 'Conferir portas, janelas e portão', 'Guardar a chave no lugar combinado'] },
  gato: { chegada: ['Cumprimentar e observar o gato', 'Conferir se está tudo bem pela casa'], durante: [], saida: ['Deixar água fresca', 'Conferir janelas e telas', 'Guardar a chave no lugar combinado'] },
  passeio: { chegada: ['Colocar a guia e conferir a coleira'], durante: ['Passeio', 'Recolher o cocô'], saida: ['Limpar as patas', 'Deixar água fresca'] },
};
const km = (a, b) => { const R = 6371, r = Math.PI / 180; const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r; return 2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2)); };
const numOk = (x) => x != null && x !== '' && isFinite(Number(x));

module.exports = function ({ tutuId, app, db, cfg, salvarCfg, h, erro, txt, somenteAdminMapa, janelasHoje, auth, authCli, avisar, auditar }) {
  async function modelos() {
    const R = Object.assign({}, PADRAO, (await cfg('rotinas')) || {}); const T = (await cfg('tarefas')) || {};
    for (const k of ['cao', 'gato']) { R[k] = Object.assign({ chegada: [], durante: [], saida: [] }, R[k] || {}); if (!R[k].durante.length && Array.isArray(T[k])) R[k].durante = T[k].slice(); }
    R.passeio = Object.assign({ chegada: [], durante: [], saida: [] }, R.passeio || {});
    return R;
  }
  const novoId = () => crypto.randomBytes(4).toString('hex');
  // monta a rotina da visita (uma vez) e guarda nela
  async function rotinaDe(visitaId) {
    const v = await db.get('SELECT v.id, v.tipo, v.status, v.rotina, v.cliente_id, v.rotina_avisada, c.rotina_extra FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id=?', [Number(visitaId)]);
    if (!v) throw erro(404, 'Visita não encontrada.');
    if (Array.isArray(v.rotina) && v.rotina.length) return v;
    const M = await modelos(); const pets = await db.all('SELECT DISTINCT especie FROM pets WHERE cliente_id=? AND ativo', [v.cliente_id]);
    const tipos = v.tipo === 'passeio' ? ['passeio'] : (pets.length ? pets.map((p) => (p.especie === 'gato' ? 'gato' : 'cao')) : ['cao']);
    const itens = []; const visto = new Set();
    for (const f of FASES) {
      for (const tp of tipos) for (const t of (M[tp] || {})[f] || []) { const k = f + '|' + String(t).toLowerCase(); if (t && !visto.has(k)) { visto.add(k); itens.push({ id: novoId(), t: String(t).slice(0, 80), fase: f, ok: false }); } }
      for (const x of (Array.isArray(v.rotina_extra) ? v.rotina_extra : [])) if ((x.fase || 'durante') === f && x.t) { const k = f + '|' + String(x.t).toLowerCase(); if (!visto.has(k)) { visto.add(k); itens.push({ id: novoId(), t: String(x.t).slice(0, 80), fase: f, ok: false, cliente: true }); } }
    }
    await db.run('UPDATE visitas SET rotina=? WHERE id=?', [JSON.stringify(itens), v.id]); v.rotina = itens; return v;
  }
  const resumo = (l) => ({ feitos: (l || []).filter((x) => x.ok).length, total: (l || []).length });
  async function aoMudar(v, quem) {
    const r = resumo(v.rotina);
    if (r.total && r.feitos === r.total && !v.rotina_avisada) {
      await db.run('UPDATE visitas SET rotina_avisada=TRUE WHERE id=?', [v.id]);
      const M = await modelos(); if (M.cliente_ve !== false) await avisar(v.cliente_id, '✅ Rotina completa', `${quem} fez tudo da rotina de hoje (${r.total} de ${r.total}).`, '#/area');
    }
  }
  app.get('/api/admin/visitas/:id/rotina', auth, h(async (req, res) => { const v = await rotinaDe(req.params.id); res.json({ itens: v.rotina, ...resumo(v.rotina), status: v.status }); }));
  app.post('/api/admin/visitas/:id/rotina', auth, h(async (req, res) => {
    const v = await rotinaDe(req.params.id); const b = req.body || {};
    if (v.status === 'cancelada') throw erro(400, 'Visita cancelada.');
    const it = v.rotina.find((x) => x.id === String(b.item)); if (!it) throw erro(404, 'Item não encontrado.');
    const eu = await db.get('SELECT nome FROM equipe WHERE id=?', [req.usuario.id]); const nome = String((eu || {}).nome || '').split(' ')[0];
    it.ok = !!b.ok; if (it.ok) { it.em = new Date().toISOString(); it.por = nome; } else { delete it.em; delete it.por; }
    await db.run('UPDATE visitas SET rotina=? WHERE id=?', [JSON.stringify(v.rotina), v.id]);
    await aoMudar(v, nome || 'A cuidadora'); res.json({ itens: v.rotina, ...resumo(v.rotina) });
  }));
  app.post('/api/admin/visitas/:id/rotina/item', auth, h(async (req, res) => {
    const v = await rotinaDe(req.params.id); const b = req.body || {}; const t = txt(b.t, 80); if (!t) throw erro(400, 'Escreva o item.');
    if (v.rotina.length >= 40) throw erro(400, 'No máximo 40 itens.');
    v.rotina.push({ id: novoId(), t, fase: FASES.includes(b.fase) ? b.fase : 'durante', ok: false, extra: true });
    await db.run('UPDATE visitas SET rotina=?, rotina_avisada=FALSE WHERE id=?', [JSON.stringify(v.rotina), v.id]); res.json({ itens: v.rotina, ...resumo(v.rotina) });
  }));
  app.delete('/api/admin/visitas/:id/rotina/:item', auth, h(async (req, res) => {
    const v = await rotinaDe(req.params.id); v.rotina = v.rotina.filter((x) => x.id !== req.params.item);
    await db.run('UPDATE visitas SET rotina=? WHERE id=?', [JSON.stringify(v.rotina), v.id]); await aoMudar(v, 'A cuidadora'); res.json({ itens: v.rotina, ...resumo(v.rotina) });
  }));
  // modelos e itens do cliente
  app.get('/api/admin/rotinas', auth, h(async (req, res) => res.json(await modelos())));
  app.put('/api/admin/rotinas', auth, h(async (req, res) => {
    if (req.usuario.papel === 'freelancer') throw erro(403, 'Só a administração muda as rotinas.');
    const b = req.body || {}; const v = { cliente_ve: b.cliente_ve !== false };
    for (const k of ['cao', 'gato', 'passeio']) { v[k] = {}; for (const f of FASES) v[k][f] = [...new Set(((b[k] || {})[f] || []).map((x) => txt(x, 80)).filter(Boolean))].slice(0, 20); }
    await salvarCfg('rotinas', v); await auditar(req, 'Editou as rotinas', null); res.json(v);
  }));
  app.get('/api/admin/clientes/:id/rotina', auth, h(async (req, res) => { const c = await db.get('SELECT id, nome, rotina_extra FROM clientes WHERE id=?', [Number(req.params.id)]); if (!c) throw erro(404, 'Cliente não encontrado.'); res.json({ id: c.id, nome: c.nome, itens: c.rotina_extra || [] }); }));
  app.put('/api/admin/clientes/:id/rotina', auth, h(async (req, res) => {
    if (req.usuario.papel === 'freelancer') throw erro(403, 'Só a administração muda as rotinas.');
    const l = (Array.isArray((req.body || {}).itens) ? req.body.itens : []).map((x) => ({ t: txt(x.t, 80), fase: FASES.includes(x.fase) ? x.fase : 'durante' })).filter((x) => x.t).slice(0, 20);
    await db.run('UPDATE clientes SET rotina_extra=? WHERE id=?', [JSON.stringify(l), Number(req.params.id)]); res.json({ itens: l });
  }));

  // ------------------------------------------------ 📍 equipe ao vivo
  app.get('/api/admin/ao-vivo', auth, somenteAdminMapa, h(async (req, res) => {
    const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const equipe = await db.all(`SELECT id, nome, foto, cor, papel, em_servico, lat, lng, local_em FROM equipe WHERE ativo ${tutuId && tutuId() ? "AND papel<>'dono'" : ''} ORDER BY CASE papel WHEN 'dono' THEN 0 ELSE 1 END, nome`);   // (v5.5) o Administrador não aparece no mapa da equipe
    const vis = await db.all(`SELECT v.id, v.horario, v.duracao_min, v.status, v.cuidador_id, v.cuidador2_id, v.checkin_em, v.checkout_em, v.checkin_dist_m, v.rotina,
        c.id AS cliente_id, c.nome AS cliente, c.lat, c.lng, c.bairro FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.data=? AND v.status NOT IN ('cancelada','falta') ORDER BY v.horario`, [hoje]);
    // perfis sem login (ex.: Carina no mesmo celular do TuTu) também têm visitas: aparecem junto com quem tem login
    const perfis = await db.all('SELECT id, nome, cor FROM equipe WHERE ativo AND so_perfil');
    const J = janelasHoje ? await janelasHoje() : { por: {} };
    const lista = equipe.map((e) => {
      const minhas = vis.filter((v) => v.cuidador_id === e.id || v.cuidador2_id === e.id);
      const agora = minhas.find((v) => v.status === 'em_andamento') || null; const prox = minhas.find((v) => v.status === 'agendada') || null;
      const min = e.local_em ? Math.round((Date.now() - new Date(e.local_em)) / 60000) : null;
      const ref = agora || prox; const dist = ref && numOk(ref.lat) && numOk(e.lat) && min != null && min < 30 ? Math.round(km(e, ref) * 1000) : null;
      return { id: e.id, nome: e.nome, foto: e.foto, cor: e.cor, papel: e.papel, lat: e.lat, lng: e.lng, local_min: min, em_servico: e.em_servico,
        agora: agora && { id: agora.id, cliente: agora.cliente, cliente_id: agora.cliente_id, horario: agora.horario, entrada: agora.checkin_em, dist_entrada_m: agora.checkin_dist_m, ...resumo(agora.rotina), lat: agora.lat, lng: agora.lng },
        proxima: prox && { id: prox.id, cliente: prox.cliente, horario: prox.horario, lat: prox.lat, lng: prox.lng }, dist_m: dist,
        visitas_hoje: minhas.length, feitas: minhas.filter((v) => v.status === 'feita').length,
        // (v4.6) janela de 2h antes: a localização tem que estar chegando
        janela: J.por[e.id] ? Object.assign({}, J.por[e.id], { sem_local: J.por[e.id].ativa && (min == null || min > 15) }) : null };
    });
    res.json({ equipe: lista, perfis, visitas: vis.map((v) => ({ id: v.id, cliente: v.cliente, horario: v.horario, status: v.status, lat: v.lat, lng: v.lng, cuidador_id: v.cuidador_id, ...resumo(v.rotina) })) });
  }));

  // ------------------------------------------------ cliente: o que está acontecendo agora
  app.get('/api/cliente/agora', authCli, h(async (req, res) => {
    const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const v = await db.get(`SELECT v.id, v.horario, v.duracao_min, v.status, v.checkin_em, v.rotina, e.nome AS cuidador, e.foto AS cuidador_foto FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id
      WHERE v.cliente_id=? AND v.data=? AND v.status='em_andamento' ORDER BY v.checkin_em DESC LIMIT 1`, [req.usuario.id, hoje]);
    if (!v) return res.json({ agora: null, ...(await antesEDepois(req.usuario.id, hoje)) });
    const M = await modelos(); const l = Array.isArray(v.rotina) ? v.rotina : [];
    const LEG = { manha: ['08:00', 60], tarde: ['13:00', 60], noite: ['18:00', 60] }; const [h0, d0] = LEG[v.horario] || [v.horario, 60];
    const [a, b] = String(h0).split(':').map(Number); const durV = Number(v.duracao_min) || d0; let fim = a * 60 + b + durV;
    if (v.checkin_em) { const ch = new Date(new Date(v.checkin_em).getTime() - 3 * 3600e3); const chMin = ch.getUTCHours() * 60 + ch.getUTCMinutes(); if (chMin + durV > fim) fim = chMin + durV; }   // (v5.8.7) conta a partir da chegada
    res.json({ agora: { id: v.id, cuidador: String(v.cuidador || '').split(' ')[0], cuidador_foto: v.cuidador_foto, entrada: v.checkin_em, termino: String(Math.floor(fim / 60)).padStart(2, '0') + ':' + String(fim % 60).padStart(2, '0'),
      rotina: M.cliente_ve !== false ? l.map((x) => ({ t: x.t, fase: x.fase, ok: !!x.ok, em: x.em || null })) : null, ...resumo(l) } });
  }));

  // (v4.7) ⭐ cliente: "a caminho" com previsão de chegada (sem mostrar onde a pessoa está) e avaliar a última visita
  const LEGH = { manha: '08:00', tarde: '13:00', noite: '18:00' };
  const minDe = (h) => { const [a, b] = String(LEGH[h] || h || '').split(':').map(Number); return isFinite(a) ? a * 60 + (b || 0) : null; };
  async function antesEDepois(clienteId, hoje) {
    const agoraMin = (() => { const d = new Date(Date.now() - 3 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); })();
    const out = { proxima: null, avaliar: null };
    const lista = await db.all(`SELECT v.id, v.horario, v.duracao_min, v.cuidador_id, e.nome, e.foto, e.lat, e.lng, e.local_em, e.em_servico, c.lat AS clat, c.lng AS clng
      FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id JOIN clientes c ON c.id=v.cliente_id WHERE v.cliente_id=? AND v.data=? AND v.status='agendada' ORDER BY v.horario`, [clienteId, hoje]);
    const p = lista.find((x) => { const m = minDe(x.horario); return m != null && m + (Number(x.duracao_min) || 60) > agoraMin; });
    if (p) {
      const ini = minDe(p.horario); const hh = String(Math.floor(ini / 60)).padStart(2, '0') + ':' + String(ini % 60).padStart(2, '0');
      out.proxima = { id: p.id, inicio: hh, faltam_min: ini - agoraMin, cuidador: String(p.nome || '').split(' ')[0] || null, cuidador_foto: p.foto || null, status: 'hoje' };
      const fresco = p.local_em && (Date.now() - new Date(p.local_em)) / 60000 < 10;
      if (p.cuidador_id && ini - agoraMin <= 180) {
        const outra = await db.get("SELECT horario, duracao_min FROM visitas WHERE (cuidador_id=? OR cuidador2_id=?) AND data=? AND status='em_andamento' AND cliente_id<>? LIMIT 1", [p.cuidador_id, p.cuidador_id, hoje, clienteId]);
        if (outra) { const f = minDe(outra.horario) + (Number(outra.duracao_min) || 60); out.proxima.status = 'em_outra'; out.proxima.livre_as = String(Math.floor(f / 60)).padStart(2, '0') + ':' + String(f % 60).padStart(2, '0'); }
        else if (fresco && p.em_servico && numOk(p.lat) && numOk(p.clat)) {
          const dk = km({ lat: Number(p.lat), lng: Number(p.lng) }, { lat: Number(p.clat), lng: Number(p.clng) });
          out.proxima.status = dk < 0.15 ? 'chegando' : 'a_caminho'; out.proxima.eta_min = Math.max(1, Math.ceil(dk * 1.4 / 22 * 60) + (dk < 0.15 ? 0 : 3));
        }
      }
    }
    const ult = await db.get(`SELECT v.id, v.data::text AS data, e.nome FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id WHERE v.cliente_id=? AND v.status='feita' AND v.data >= ?::date - 1
      AND NOT EXISTS (SELECT 1 FROM avaliacoes a WHERE a.visita_id=v.id) ORDER BY v.checkout_em DESC NULLS LAST LIMIT 1`, [clienteId, hoje]);
    if (ult) out.avaliar = { id: ult.id, data: ult.data, cuidador: String(ult.nome || '').split(' ')[0] || null };
    return out;
  }

  // distância do ponto até a casa do cliente (usada na entrada e na saída)
  async function distancia(visitaId, lat, lng) {
    if (!numOk(lat) || !numOk(lng)) return null;
    const c = await db.get('SELECT c.lat, c.lng FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id=?', [Number(visitaId)]);
    if (!c || !numOk(c.lat)) return null; return Math.round(km({ lat: Number(lat), lng: Number(lng) }, c) * 1000);
  }
  return { rotinaDe, resumo, distancia, modelos };
};
module.exports.PADRAO = PADRAO;
