// (v4.7) 🤝 Ponte com o Grupo Rodrigues Freelancers.
// A Pata & Lar entra na Rodrigues como uma EMPRESA que pede freelancers (igual a um restaurante pede garçom).
// - O TuTu pede um freelancer para uma ou mais visitas: a solicitação vai assinada para a Rodrigues
//   (ou fica na fila + texto pronto para o WhatsApp, enquanto a ponte não estiver ligada).
// - O freelancer usa SÓ o app Rodrigues Freelancers: aceita, manda localização, bate entrada/saída e marca a rotina.
//   Cada coisa volta para cá como "evento" assinado e passa pelas MESMAS regras do ponto, da rotina e do mapa da pet
//   (o cliente recebe "chegou/saiu", o TuTu vê no mapa ao vivo e recebe alerta se ele estiver sem localização).
// - Antes de aceitar, a Rodrigues só recebe bairro, zona, horários, pets e valor. Endereço e "como entrar"
//   só vão para quem aceitou (LGPD).
// Ligar: no Render, RODRIGUES_PONTE_URL (endereço do servidor da Rodrigues) e RODRIGUES_PONTE_SEGREDO (o mesmo dos dois lados).
'use strict';
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

// funções de pet (as mesmas ids vão existir na Rodrigues, para os freelancers marcarem e provarem experiência)
const AREAS = {
  pet_cuidador: 'Cuidador(a) de pets (cães e gatos)',
  pet_cuidador_caes: 'Cuidador(a) de cães',
  pet_cuidador_gatos: 'Cuidador(a) de gatos',
  pet_passeador: 'Passeador(a) de cães'
};
const ST = { na_fila: 'Na fila', enviada: 'Enviada', aceita: 'Aceita', sem_freelancer: 'Ninguém aceitou', cancelada: 'Cancelada', concluida: 'Concluída', erro: 'Erro no envio' };

module.exports = function ({ app, db, h, erro, txt, auth, somenteDono, auditar, avisar, assinar, Bairros, guardarArquivo }) {
  const URL_R = () => String(process.env.RODRIGUES_PONTE_URL || '').trim().replace(/\/+$/, '');
  const SEG = () => String(process.env.RODRIGUES_PONTE_SEGREDO || '');
  let temFila = true;   // (v5.8.19) ao ligar o servidor confere a fila 1 vez; depois só quando entra pedido
  const ligada = () => /^https?:\/\//.test(URL_R()) && SEG().length >= 24;
  const assinatura = (tempo, corpo) => crypto.createHmac('sha256', SEG()).update(`${tempo}.${corpo}`).digest('hex');
  const LEG = { manha: ['08:00', 60], tarde: ['13:00', 60], noite: ['18:00', 60] };
  const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const faixa = (v) => { const [h0, d0] = LEG[v.horario] || [v.horario, 60]; const [a, b] = String(h0).split(':').map(Number); const ini = a * 60 + b; return { inicio: hhmm(ini), termino: hhmm(ini + (Number(v.duracao_min) || d0)) }; };
  let callbackBase = String(process.env.PET_API_URL || '').trim().replace(/\/+$/, '');

  async function areasDe(visitaIds) {
    const l = await db.all(`SELECT DISTINCT v.tipo, p.especie FROM visitas v JOIN contratos k ON k.id=v.contrato_id, LATERAL jsonb_array_elements_text(k.pets) AS x(pid) JOIN pets p ON p.id=x.pid::int WHERE v.id = ANY(?::int[])`, [visitaIds]);
    const passeio = l.some((x) => x.tipo === 'passeio'); const caes = l.some((x) => x.especie === 'cao'); const gatos = l.some((x) => x.especie === 'gato');
    if (passeio && !gatos) return ['pet_passeador'];
    return [caes && gatos ? 'pet_cuidador' : gatos ? 'pet_cuidador_gatos' : 'pet_cuidador_caes'];
  }
  async function montar(s) {
    const vis = await db.all(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.tipo, c.bairro, c.lat, c.lng FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id = ANY(?::int[]) ORDER BY v.data, v.horario`, [s.visitas]);
    const pets = s.contrato_id ? await db.all("SELECT p.nome, p.especie FROM contratos k, LATERAL jsonb_array_elements_text(k.pets) AS x(pid) JOIN pets p ON p.id=x.pid::int WHERE k.id=?", [s.contrato_id]) : [];
    const c0 = vis[0] || {}; const dist = Bairros.distritoDe(c0.bairro || '') || c0.bairro || '';
    // ponto aproximado (~1 km): dá para a Rodrigues ver a distância sem saber a casa
    const ap = Bairros.pontoDe(dist) || (c0.lat != null ? { lat: Math.round(c0.lat * 100) / 100, lng: Math.round(c0.lng * 100) / 100 } : null);
    const nC = pets.filter((p) => p.especie === 'cao').length, nG = pets.filter((p) => p.especie === 'gato').length;
    const petsTxt = [nC ? `${nC} cão${nC > 1 ? 'es' : ''}` : '', nG ? `${nG} gato${nG > 1 ? 's' : ''}` : ''].filter(Boolean).join(' e ');
    const area = (s.areas || [])[0];
    return {
      tipo: 'solicitacao', versao: 1, origem: 'toca-pet', solicitacao_id: s.id,
      titulo: `Pet · ${AREAS[area] || 'Cuidador(a) de pets'} · ${dist || 'São Paulo'}`.slice(0, 80),
      areas: s.areas, vagas_detalhe: s.areas.map((a) => ({ area: a, sexo: s.sexo || 'tanto_faz', qtd: 1 })), quantidade: 1,
      datas: vis.map((v) => ({ visita_id: v.id, data: v.data, hora_inicio: faixa(v).inicio, hora_fim: faixa(v).termino })),
      bairro: dist, zona: Bairros.zonaDe(dist) || null, latitude: ap ? ap.lat : null, longitude: ap ? ap.lng : null,
      valor_hora_oferecido: s.valor_hora != null ? Number(s.valor_hora) : null, pets: petsTxt,
      observacoes: [petsTxt ? `Cuidar de ${petsTxt} na casa do cliente.` : '', s.observacoes || ''].filter(Boolean).join(' '),
      exige_funcao_verificada: true, callback_url: callbackBase ? callbackBase + '/api/ponte/rodrigues/eventos' : null
    };
  }
  function textoZap(p) {
    const br = (v) => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
    return [`🐾 *Pedido de freelancer — Pata & Lar* (#${p.solicitacao_id})`, `Função: ${p.areas.map((a) => AREAS[a] || a).join(', ')}`, `Onde: ${p.bairro || 'São Paulo'}${p.zona ? ' · ' + p.zona : ''}`,
      ...p.datas.map((d) => `📅 ${d.data.split('-').reverse().join('/')} das ${d.hora_inicio} às ${d.hora_fim}`), p.pets ? `Pets: ${p.pets}` : '', p.valor_hora_oferecido ? `Valor: ${br(p.valor_hora_oferecido)} por hora` : '',
      'Precisa ter experiência comprovada na função.', p.observacoes && !p.observacoes.startsWith('Cuidar de') ? `Obs.: ${p.observacoes}` : ''].filter(Boolean).join('\n');
  }
  async function enviar(id) {
    const s = await db.get('SELECT * FROM ponte_solicitacoes WHERE id=?', [id]); if (!s || !['na_fila', 'erro'].includes(s.status)) return s;
    if (!ligada()) return s;
    const corpo = JSON.stringify(await montar(s)); const tempo = String(Math.floor(Date.now() / 1000));
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(URL_R() + '/api/ponte/pet/solicitacoes', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'X-Ponte-Tempo': tempo, 'X-Ponte-Assinatura': assinatura(tempo, corpo) }, body: corpo });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || 'A Rodrigues respondeu ' + r.status);
      await db.run("UPDATE ponte_solicitacoes SET status='enviada', rodrigues_pedido_id=?, ultimo_erro=NULL, tentativas=tentativas+1, atualizado_em=NOW() WHERE id=?", [j.rodrigues_pedido_id != null ? String(j.rodrigues_pedido_id) : null, id]);
    } catch (e) {
      temFila = true; await db.run("UPDATE ponte_solicitacoes SET status=CASE WHEN tentativas >= 20 THEN 'erro' ELSE 'na_fila' END, ultimo_erro=?, tentativas=tentativas+1, atualizado_em=NOW() WHERE id=?", [String(e.name === 'AbortError' ? 'A Rodrigues demorou para responder.' : e.message).slice(0, 200), id]);
    } finally { clearTimeout(tm); }
    return db.get('SELECT * FROM ponte_solicitacoes WHERE id=?', [id]);
  }
  // fila: tenta de novo o que não foi (a cada 5 min)
  // (v5.8.19) 💤 economia do Neon: só pergunta ao banco quando sabe que tem pedido na fila (antes perguntava a cada 5 min e o banco nunca dormia)
  setInterval(async () => { if (!ligada() || !temFila) return; try { const l = await db.all("SELECT id FROM ponte_solicitacoes WHERE status='na_fila' AND tentativas < 20 ORDER BY id LIMIT 10"); if (!l.length) { temFila = false; return; } for (const x of l) await enviar(x.id); } catch (e) { /* tenta depois */ } }, 5 * 60000).unref();

  async function criar(req, b) {
    let ids = (Array.isArray(b.visitas) ? b.visitas : []).map(Number).filter(Boolean);
    if (!ids.length && b.contrato_id) ids = (await db.all("SELECT id FROM visitas WHERE contrato_id=? AND status='agendada' AND data >= CURRENT_DATE - 1 ORDER BY data, horario", [Number(b.contrato_id)])).map((x) => x.id);
    if (!ids.length) throw erro(400, 'Escolha pelo menos uma visita agendada.');
    if (ids.length > 60) throw erro(400, 'No máximo 60 visitas por pedido.');
    const vis = await db.all("SELECT id, contrato_id, cliente_id, status FROM visitas WHERE id = ANY(?::int[])", [ids]);
    if (vis.length !== ids.length || vis.some((v) => v.status !== 'agendada')) throw erro(400, 'Só dá para pedir freelancer para visitas agendadas.');
    if (new Set(vis.map((v) => v.cliente_id)).size > 1) throw erro(400, 'Um pedido por cliente (as visitas são de clientes diferentes).');
    const ja = await db.get("SELECT id FROM ponte_solicitacoes s WHERE status IN ('na_fila','enviada','aceita') AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(s.visitas) x WHERE x::int = ANY(?::int[]))", [ids]);
    if (ja) throw erro(409, `Já existe o pedido #${ja.id} para uma dessas visitas.`);
    const vh = b.valor_hora == null || b.valor_hora === '' ? null : Math.round(Number(b.valor_hora) * 100) / 100;
    if (vh != null && !(vh >= 10 && vh <= 500)) throw erro(400, 'Valor por hora entre R$ 10 e R$ 500.');
    const areas = await areasDe(ids);
    const s = await db.get(`INSERT INTO ponte_solicitacoes (contrato_id, cliente_id, visitas, areas, valor_hora, sexo, observacoes, criado_por) VALUES (?,?,?,?,?,?,?,?) RETURNING *`,
      [vis[0].contrato_id, vis[0].cliente_id, JSON.stringify(ids), JSON.stringify(areas), vh, ['feminino', 'masculino'].includes(b.sexo) ? b.sexo : 'tanto_faz', txt(b.observacoes, 400), req.usuario.id]);
    temFila = true;   // (v5.8.19) entrou pedido novo: o relógio volta a olhar a fila
    await auditar(req, 'Pediu freelancer na Rodrigues', `#${s.id} · ${ids.length} visita(s) · ${areas.map((a) => AREAS[a]).join(', ')}`);
    return s;
  }
  const lembrarCallback = (req) => { if (callbackBase) return; const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0]; const host = req.get('x-forwarded-host') || req.get('host'); if (host && !/^(localhost|127\.)/.test(host)) callbackBase = `${proto}://${host}`; };

  // ------------------------------------------------ painel (só o administrador principal)
  app.get('/api/admin/rodrigues', auth, somenteDono, h(async (req, res) => {
    lembrarCallback(req);
    const l = await db.all(`SELECT s.*, c.nome AS cliente, c.bairro, e.nome AS freelancer_nome, e.foto AS freelancer_foto, e.cor AS freelancer_cor FROM ponte_solicitacoes s LEFT JOIN clientes c ON c.id=s.cliente_id LEFT JOIN equipe e ON e.id=s.equipe_id ORDER BY s.id DESC LIMIT 100`);
    const out = [];
    for (const s of l) { const p = await montar(s); out.push({ ...s, status_nome: ST[s.status] || s.status, datas: p.datas, texto_whatsapp: textoZap(p), areas_nomes: s.areas.map((a) => AREAS[a] || a) }); }
    await db.run('UPDATE ponte_solicitacoes SET visto=TRUE WHERE NOT visto');
    res.json({ ligada: ligada(), url_definida: !!URL_R(), callback: callbackBase ? callbackBase + '/api/ponte/rodrigues/eventos' : null, areas: AREAS, solicitacoes: out });
  }));
  app.post('/api/admin/rodrigues/solicitar', auth, somenteDono, h(async (req, res) => {
    lembrarCallback(req); const s = await criar(req, req.body || {}); const s2 = await enviar(s.id); const p = await montar(s2);
    res.json({ solicitacao: { ...s2, status_nome: ST[s2.status] }, ligada: ligada(), texto_whatsapp: textoZap(p) });
  }));
  app.post('/api/admin/rodrigues/:id/reenviar', auth, somenteDono, h(async (req, res) => {
    temFila = true; await db.run("UPDATE ponte_solicitacoes SET status='na_fila', tentativas=0 WHERE id=? AND status IN ('erro','na_fila')", [Number(req.params.id)]);
    const s = await enviar(Number(req.params.id)); if (!s) throw erro(404, 'Pedido não encontrado.'); res.json({ ...s, status_nome: ST[s.status], ligada: ligada() });
  }));
  app.post('/api/admin/rodrigues/:id/cancelar', auth, somenteDono, h(async (req, res) => {
    const s = await db.get('SELECT * FROM ponte_solicitacoes WHERE id=?', [Number(req.params.id)]); if (!s) throw erro(404, 'Pedido não encontrado.');
    if (['cancelada', 'concluida'].includes(s.status)) return res.json({ ok: true });
    if (s.status === 'enviada' || s.status === 'aceita') {
      if (ligada()) { const corpo = JSON.stringify({ tipo: 'cancelar', solicitacao_id: s.id, rodrigues_pedido_id: s.rodrigues_pedido_id, motivo: txt((req.body || {}).motivo, 200) || 'Cancelado pela Pata & Lar' }); const tempo = String(Math.floor(Date.now() / 1000));
        await fetch(URL_R() + '/api/ponte/pet/solicitacoes/cancelar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Ponte-Tempo': tempo, 'X-Ponte-Assinatura': assinatura(tempo, corpo) }, body: corpo }).catch(() => {}); }
      if (s.equipe_id) await devolver(s);
    }
    await db.run("UPDATE ponte_solicitacoes SET status='cancelada', atualizado_em=NOW() WHERE id=?", [s.id]);
    await auditar(req, 'Cancelou o pedido na Rodrigues', '#' + s.id); res.json({ ok: true });
  }));
  // visitas que ainda não aconteceram voltam para o administrador principal
  async function devolver(s) {
    const dono = await db.get("SELECT id FROM equipe WHERE papel='dono' ORDER BY id LIMIT 1");
    await db.run("UPDATE visitas SET cuidador_id=? WHERE id = ANY(?::int[]) AND status='agendada' AND cuidador_id=?", [dono ? dono.id : null, s.visitas, s.equipe_id]);
  }

  // ------------------------------------------------ eventos que chegam da Rodrigues (assinados)
  // reaproveita as rotas da pet "como o freelancer" (mesmas regras do ponto, da rotina e da localização)
  async function comoFreelancer(fr, metodo, caminho, corpo) {
    const tok = assinar({ t: 'equipe', id: fr.id, s: fr.sessao, nome: fr.nome });
    const r = await fetch(`http://127.0.0.1:${Number(process.env.PORT) || 4800}/api` + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: corpo ? JSON.stringify(corpo) : undefined });
    const j = await r.json().catch(() => ({})); return { status: r.status, j };
  }
  async function freelancerDe(f) {
    const rid = String(f.id || '').slice(0, 60); if (!rid) throw erro(400, 'Falta o freelancer.');
    const nome = txt(f.nome, 80) || 'Freelancer Rodrigues'; const tel = String(f.telefone || '').replace(/\D/g, '').slice(0, 13) || null;
    let e = await db.get('SELECT id, nome, sessao FROM equipe WHERE rodrigues_id=?', [rid]);
    if (!e) {
      // sem login na pet (entra só pelo app da Rodrigues): senha aleatória que ninguém conhece
      e = await db.get(`INSERT INTO equipe (nome, email, telefone, senha_hash, papel, especialidade, cor, origem, rodrigues_id, ativo) VALUES (?,?,?,?, 'freelancer', 'ambos', '#C9A227', 'rodrigues', ?, TRUE) RETURNING id, nome, sessao`,
        [nome, `rodrigues-${rid.replace(/[^a-z0-9_-]/gi, '')}@ponte.local`, tel, await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10), rid]);
    } else await db.run('UPDATE equipe SET nome=?, telefone=COALESCE(?, telefone), ativo=TRUE WHERE id=?', [nome, tel, e.id]);
    return db.get('SELECT id, nome, sessao FROM equipe WHERE id=?', [e.id]);
  }
  // (v4.9) a foto do freelancer vem da Rodrigues (só do servidor da Rodrigues, só imagem, até 5 MB) e fica guardada aqui:
  // o cliente vê o rosto de quem vai na casa dele, sem depender do servidor da Rodrigues para abrir a foto.
  async function fotoDaRodrigues(eqId, caminho) {
    const cam = String(caminho || '');
    if (!guardarArquivo || !/^\/uploads\/[A-Za-z0-9._-]{1,140}$/.test(cam) || /^\/uploads\/privado-/i.test(cam) || !/^https?:\/\//.test(URL_R())) return false;
    const e = await db.get('SELECT foto, foto_origem FROM equipe WHERE id=?', [eqId]); if (!e || (e.foto && e.foto_origem === cam)) return false;
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 10000);
    try {
      const r = await fetch(URL_R() + cam, { signal: ctl.signal, redirect: 'follow' });
      const tipo = String(r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!r.ok || !['image/jpeg', 'image/png', 'image/webp'].includes(tipo)) return false;
      let buf = Buffer.from(await r.arrayBuffer()); if (buf.length < 200 || buf.length > 5 * 1024 * 1024) return false;
      let mime = tipo;
      try {   // reduz para 480 px (fica leve no site e no celular); se não der, guarda como veio
        const D = require('./diario'); const ff = D.ffmpeg && D.ffmpeg();
        if (ff) { const os = require('os'), fs = require('fs'), path = require('path'); const ent = path.join(os.tmpdir(), `rf-${eqId}-${Date.now()}`), sai = ent + '.jpg'; fs.writeFileSync(ent, buf);
          await D.rodar(['-hide_banner', '-y', '-i', ent, '-vf', "scale='min(480,iw)':-2", '-frames:v', '1', '-q:v', '4', sai], 20000);
          if (fs.existsSync(sai) && fs.statSync(sai).size > 200) { buf = fs.readFileSync(sai); mime = 'image/jpeg'; } fs.rmSync(ent, { force: true }); fs.rmSync(sai, { force: true }); }
      } catch (er) { /* guarda o original */ }
      const id = await guardarArquivo({ dataUrl: `data:${mime};base64,${buf.toString('base64')}`, tipo: 'foto', dono_tipo: 'equipe', dono_id: eqId, publico: true });
      await db.run('UPDATE equipe SET foto=?, foto_origem=? WHERE id=?', [id, cam, eqId]);
      return true;
    } catch (er) { console.error('foto da Rodrigues:', er.message); return false; } finally { clearTimeout(tm); }
  }
  async function servico(s) {
    const vis = await db.all(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min FROM visitas v WHERE v.id = ANY(?::int[]) AND v.status IN ('agendada','em_andamento') ORDER BY v.data, v.horario`, [s.visitas]);
    const c = await db.get('SELECT nome, rua, numero, complemento, bairro, cidade, uf, cep, lat, lng, como_entrar FROM clientes WHERE id=?', [s.cliente_id]);
    const pets = s.contrato_id ? await db.all("SELECT p.nome, p.especie, p.raca, p.remedios, p.alergias, p.comportamento, p.racao, p.refeicoes FROM contratos k, LATERAL jsonb_array_elements_text(k.pets) AS x(pid) JOIN pets p ON p.id=x.pid::int WHERE k.id=?", [s.contrato_id]).catch(() => []) : [];
    return { visitas: vis.map((v) => ({ visita_id: v.id, data: v.data, ...faixa(v) })), cliente: String((c || {}).nome || '').split(' ')[0],
      endereco: c ? { rua: c.rua, numero: c.numero, complemento: c.complemento, bairro: c.bairro, cidade: c.cidade || 'São Paulo', uf: c.uf || 'SP', cep: c.cep, lat: c.lat, lng: c.lng } : null,
      como_entrar: c ? c.como_entrar : null, pets: pets.map((p) => ({ nome: p.nome, especie: p.especie, raca: p.raca || null, remedios: p.remedios || null, alergias: p.alergias || null, comportamento: p.comportamento || null, racao: p.racao || null, refeicoes: p.refeicoes || null })) };
  }
  app.post('/api/ponte/rodrigues/eventos', h(async (req, res) => {
    if (!ligada()) throw erro(503, 'A ponte com a Rodrigues não está ligada.');
    const tempo = String(req.get('x-ponte-tempo') || ''); const sig = String(req.get('x-ponte-assinatura') || ''); const bruto = req.corpoBruto || '';
    const certo = assinatura(tempo, bruto);
    if (!/^\d{10}$/.test(tempo) || Math.abs(Date.now() / 1000 - Number(tempo)) > 300 || sig.length !== certo.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(certo))) throw erro(401, 'Assinatura inválida.');
    const b = req.body || {}; const evId = String(b.id || '').slice(0, 80); if (!evId) throw erro(400, 'Falta o id do evento.');
    const novo = await db.get('INSERT INTO ponte_eventos (id, tipo, solicitacao_id) VALUES (?,?,?) ON CONFLICT (id) DO NOTHING RETURNING id', [evId, txt(b.tipo, 30), Number(b.solicitacao_id) || null]);
    if (!novo) return res.json({ ok: true, repetido: true });
    const s = await db.get('SELECT * FROM ponte_solicitacoes WHERE id=?', [Number(b.solicitacao_id) || 0]);
    if (!s) throw erro(404, 'Pedido não encontrado.');
    const quem = { usuario: { t: 'equipe', id: s.criado_por, nome: 'Ponte Rodrigues' }, ip: req.ip };
    switch (b.tipo) {
      case 'recebida': {
        await db.run("UPDATE ponte_solicitacoes SET status=CASE WHEN status IN ('na_fila','erro') THEN 'enviada' ELSE status END, rodrigues_pedido_id=COALESCE(?, rodrigues_pedido_id), atualizado_em=NOW() WHERE id=?", [b.rodrigues_pedido_id != null ? String(b.rodrigues_pedido_id) : null, s.id]);
        return res.json({ ok: true });
      }
      case 'aceita': {
        if (['cancelada', 'concluida'].includes(s.status)) throw erro(409, 'Este pedido foi cancelado.');
        const fr = await freelancerDe(b.freelancer || {});
        const fotoOk = fotoDaRodrigues(fr.id, (b.freelancer || {}).foto).catch(() => false);   // não segura a resposta
        await db.run("UPDATE visitas SET cuidador_id=? WHERE id = ANY(?::int[]) AND status='agendada'", [fr.id, s.visitas]);
        await db.run("UPDATE ponte_solicitacoes SET status='aceita', equipe_id=?, freelancer=?, visto=FALSE, atualizado_em=NOW() WHERE id=?", [fr.id, JSON.stringify({ id: String(b.freelancer.id), nome: fr.nome }), s.id]);
        const sv = await servico(s);
        if (sv.visitas[0]) await avisar(s.cliente_id, `🐾 ${String(fr.nome).split(' ')[0]} vai cuidar de vocês`, `Da nossa equipe parceira, a partir de ${sv.visitas[0].data.split('-').reverse().join('/')} às ${sv.visitas[0].inicio}.`, '#/area');
        await auditar(quem, 'Freelancer Rodrigues aceitou', `#${s.id} · ${fr.nome}`);
        res.json({ ok: true, servico: sv }); await fotoOk; return;
      }
      case 'sem_freelancer': case 'recusada': {
        await db.run("UPDATE ponte_solicitacoes SET status='sem_freelancer', visto=FALSE, ultimo_erro=?, atualizado_em=NOW() WHERE id=?", [txt(b.motivo, 200), s.id]);
        await auditar(quem, 'Rodrigues: ninguém aceitou', '#' + s.id); return res.json({ ok: true });
      }
      case 'cancelada': {
        if (s.equipe_id) await devolver(s);
        await db.run("UPDATE ponte_solicitacoes SET status='cancelada', visto=FALSE, ultimo_erro=?, atualizado_em=NOW() WHERE id=?", [txt(b.motivo, 200) || 'Cancelado pela Rodrigues', s.id]);
        await auditar(quem, 'Rodrigues cancelou', `#${s.id} · ${txt(b.motivo, 120) || ''}`); return res.json({ ok: true });
      }
      case 'localizacao': case 'entrada': case 'saida': case 'rotina': case 'rotina_ver': {
        if (s.status !== 'aceita' || !s.equipe_id) throw erro(409, 'Pedido ainda não aceito.');
        const fr = await db.get('SELECT id, nome, sessao FROM equipe WHERE id=?', [s.equipe_id]);
        const vid = Number(b.visita_id) || 0;
        if (b.tipo !== 'localizacao' && !s.visitas.includes(vid)) throw erro(400, 'Visita fora deste pedido.');
        const pos = { lat: b.lat, lng: b.lng };
        const r = b.tipo === 'localizacao' ? await comoFreelancer(fr, 'POST', '/admin/localizacao', { em_servico: b.em_servico !== false, ...pos })
          : b.tipo === 'entrada' ? await comoFreelancer(fr, 'POST', `/admin/ponto/${vid}/entrada`, pos)
            : b.tipo === 'saida' ? await comoFreelancer(fr, 'POST', `/admin/ponto/${vid}/saida`, { ...pos, forcar: !!b.motivo, motivo: b.motivo })
              : b.tipo === 'rotina' ? await comoFreelancer(fr, 'POST', `/admin/visitas/${vid}/rotina`, { item: b.item, ok: b.ok !== false })
                : await comoFreelancer(fr, 'GET', `/admin/visitas/${vid}/rotina`);
        if (b.tipo === 'saida' && r.status === 200) {
          const resta = await db.get("SELECT COUNT(*)::int AS n FROM visitas WHERE id = ANY(?::int[]) AND status IN ('agendada','em_andamento')", [s.visitas]);
          if (!resta.n) await db.run("UPDATE ponte_solicitacoes SET status='concluida', atualizado_em=NOW() WHERE id=?", [s.id]);
        }
        return res.status(r.status).json(r.j);
      }
      default: throw erro(400, 'Evento desconhecido.');
    }
  }));
  return { AREAS, ligada, criar, enviar };
};
