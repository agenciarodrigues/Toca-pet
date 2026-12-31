// (v5.8.22) 🚗 OPERAÇÃO DO DIA — para o TuTu, a CARINA e os freelancers
//  🗺️ roteiro do dia (ordem, deslocamento, Maps/Waze) · 🚗 "Estou a caminho" (o cliente recebe a previsão de chegada)
//  💳 "Lembrar o pagamento agora" (quem está na casa) · 🗓️ semana fixa de cada um
//  🔁 renovação com 1 toque (aviso 2 dias antes do fim) · 📊 fechamento do mês + 💾 cópia de segurança
module.exports = (c) => {
  const { app, db, h, erro, txt, avisar, auditar, Escala } = c;
  const auth = c.autenticar('equipe');
  const sp = (d) => new Date(d.getTime() - 3 * 3600e3);
  const hojeSP = () => sp(new Date()).toISOString().slice(0, 10);
  const LEG = { manha: ['08:00', 60], tarde: ['13:00', 60], noite: ['18:00', 60] };
  const mins = (hm) => { const m = /^(\d\d):(\d\d)$/.exec(hm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const hh = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const brl = (n) => 'R$ ' + Number(n || 0).toFixed(2).replace('.', ',');
  const nome1 = (s) => String(s || '').trim().split(/\s+/)[0];
  const ehDono = (req) => req.usuario.papel === 'dono';
  const meu = (req, v) => [v.cuidador_id, v.cuidador2_id].map(Number).includes(Number(req.usuario.id));
  const okNum = (x) => x !== null && x !== '' && x !== undefined && Number.isFinite(Number(x));

  // ------------------------------------------------ 🗺️ roteiro do dia
  app.get('/api/admin/roteiro', auth, h(async (req, res) => {
    const data = /^\d{4}-\d{2}-\d{2}$/.test(req.query.data || '') ? req.query.data : hojeSP();
    const quem = ehDono(req) ? (req.query.quem ? Number(req.query.quem) : null) : Number(req.usuario.id);
    const l = await db.all(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.status, v.cuidador_id, v.cuidador2_id, v.checkin_em, v.checkout_em, v.a_caminho_em, v.a_caminho_min, v.local, v.contrato_id,
        c.id AS cliente_id, c.nome AS cliente, c.foto AS cliente_foto, c.telefone, c.rua, c.numero, c.complemento, c.bairro, c.lat, c.lng, c.como_entrar,
        split_part(e.nome,' ',1) AS cuidador, split_part(e2.nome,' ',1) AS cuidador2,
        (SELECT json_agg(json_build_object('nome', p.nome, 'especie', p.especie, 'foto', p.foto)) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id
      WHERE v.data=? AND v.status NOT IN ('cancelada','dispensada') ${quem ? 'AND (v.cuidador_id=? OR v.cuidador2_id=?)' : ''}
      ORDER BY CASE v.horario WHEN 'manha' THEN '08:00' WHEN 'tarde' THEN '13:00' WHEN 'noite' THEN '18:00' ELSE v.horario END, v.id`, quem ? [data, quem, quem] : [data]);
    const entradaDe = {}; for (const cid of [...new Set(l.map((v) => v.contrato_id).filter(Boolean))]) entradaDe[cid] = c.situacaoEntrada ? await c.situacaoEntrada(cid) : { ok: true };   // (v5.8.23) ⏳
    let ant = null; const paradas = [];
    for (const v of l) {
      const [hi, dl] = LEG[v.horario] || [v.horario, 60]; const ini = mins(hi) || 0; const dur = Number(v.duracao_min) || dl;
      const lugar = { cliente_id: v.cliente_id, lat: v.lat, lng: v.lng, bairro: v.bairro };
      const desloc = ant ? Escala.viagem(ant.lugar, lugar) : null;
      const folga = ant ? ini - ant.fim - (desloc || 0) : null;
      const endereco = v.local || [v.rua, v.numero, v.complemento, v.bairro].filter(Boolean).join(', ');
      const destino = v.lat != null ? `${v.lat},${v.lng}` : encodeURIComponent([v.rua, v.numero, v.bairro, 'São Paulo'].filter(Boolean).join(', '));
      paradas.push({ id: v.id, status: v.status, inicio: hh(ini), termino: hh(ini + dur), cliente: v.cliente, cliente_foto: v.cliente_foto, telefone: ehDono(req) || meu(req, v) ? v.telefone : null, pets: v.pets || [],
        endereco, bairro: v.bairro, como_entrar: meu(req, v) || ehDono(req) ? v.como_entrar : null, quem: [v.cuidador, v.cuidador2].filter(Boolean).join(' + '),
        maps: v.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${destino}` : `https://www.google.com/maps/search/?api=1&query=${destino}`,
        waze: v.lat != null ? `https://waze.com/ul?ll=${v.lat},${v.lng}&navigate=yes` : `https://waze.com/ul?q=${destino}&navigate=yes`,
        chegou: v.checkin_em, saiu: v.checkout_em, a_caminho_em: v.a_caminho_em, a_caminho_min: v.a_caminho_min,
        desloc_min: desloc, folga_min: folga, apertado: folga != null && folga < 0, sem_entrada: v.contrato_id ? !(entradaDe[v.contrato_id] || {}).ok : false, contrato_id: v.contrato_id });
      ant = { lugar, fim: ini + dur };
    }
    const gmaps = paradas.length > 1 ? 'https://www.google.com/maps/dir/' + l.map((v) => (v.lat != null ? `${v.lat},${v.lng}` : encodeURIComponent([v.rua, v.numero, v.bairro, 'São Paulo'].filter(Boolean).join(', ')))).join('/') : null;
    res.json({ data, paradas, rota_completa: gmaps, total_desloc_min: paradas.reduce((s, p) => s + (p.desloc_min || 0), 0) });
  }));

  // ------------------------------------------------ 🚗 estou a caminho
  // (v5.8.30) a mesma regra serve para o botão do painel e para o Central TuTu (comando de voz)
  const aCaminhoH = async (req) => {
    const v = await db.get(`SELECT v.id, v.data::text AS data, v.status, v.horario, v.cliente_id, v.cuidador_id, v.cuidador2_id, v.a_caminho_em, c.lat, c.lng, c.bairro FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id=?`, [Number(req.params.id)]);
    if (!v) throw erro(404, 'Horário não encontrado.');
    if (!ehDono(req) && !meu(req, v)) throw erro(403, 'Este horário é de outra pessoa da equipe.');
    if (v.status !== 'agendada') throw erro(400, v.status === 'em_andamento' ? 'Você já bateu o ponto de chegada.' : 'Este horário não está mais marcado.');
    if (v.data !== hojeSP()) throw erro(400, 'O "estou a caminho" é para os horários de hoje.');
    { const cv = await db.get('SELECT contrato_id FROM visitas WHERE id=?', [v.id]); if (cv && cv.contrato_id && c.situacaoEntrada) { const se = await c.situacaoEntrada(cv.contrato_id); if (!se.ok) throw erro(400, '⏳ Aguardando a entrada de 75%. Sem a entrada, não vá (o Administrador pode liberar).'); } }
    if (v.a_caminho_em && Date.now() - new Date(v.a_caminho_em).getTime() < 10 * 60000) throw erro(400, 'O cliente já recebeu o aviso agora há pouco.');
    const b = req.body || {}; let eta = Number(b.minutos) > 0 ? Math.min(180, Math.round(Number(b.minutos))) : null;
    if (!eta && okNum(b.lat) && okNum(b.lng)) eta = Escala.viagem({ lat: Number(b.lat), lng: Number(b.lng) }, { lat: v.lat, lng: v.lng, bairro: v.bairro }) || null;
    if (!eta) eta = 20;
    const eu = await db.get('SELECT nome FROM equipe WHERE id=?', [req.usuario.id]); const nome = nome1((eu || {}).nome) || 'A equipe';
    const chega = hh(((sp(new Date()).getUTCHours() * 60 + sp(new Date()).getUTCMinutes()) + eta) % 1440);
    await db.run('UPDATE visitas SET a_caminho_em=NOW(), a_caminho_min=? WHERE id=?', [eta, v.id]);
    await avisar(v.cliente_id, `🚗 ${nome} está a caminho`, `Chega em uns ${eta} min (por volta das ${chega}). O tempo do cuidado conta a partir da chegada.`, '#/area');
    await auditar(req, 'Estou a caminho', `Visita #${v.id} · ~${eta} min`);
    return { ok: true, minutos: eta, chega };
  };
  app.post('/api/admin/visitas/:id/a-caminho', auth, h(async (req, res) => res.json(await aCaminhoH(req))));

  // ------------------------------------------------ 💳 lembrar o pagamento agora (quem está na casa)
  app.post('/api/admin/visitas/:id/lembrar-pagamento', auth, h(async (req, res) => {
    const v = await db.get('SELECT id, contrato_id, cliente_id, cuidador_id, cuidador2_id FROM visitas WHERE id=?', [Number(req.params.id)]); if (!v) throw erro(404, 'Horário não encontrado.');
    if (!ehDono(req) && !meu(req, v)) throw erro(403, 'Este horário é de outra pessoa da equipe.');
    const p = v.contrato_id ? await db.get("SELECT id, valor, lembretes FROM pagamentos WHERE contrato_id=? AND status='pendente' ORDER BY CASE parcela WHEN 'restante' THEN 0 ELSE 1 END, id LIMIT 1", [v.contrato_id]) : null;
    if (!p) throw erro(400, 'Não tem pagamento em aberto neste cuidado. 🎉');
    const ult = (p.lembretes || {}).manual; if (ult && Date.now() - new Date(ult).getTime() < 10 * 60000) throw erro(400, 'O lembrete foi enviado agora há pouco. Espere uns minutos.');
    await db.run("UPDATE pagamentos SET lembretes = COALESCE(lembretes,'{}'::jsonb) || jsonb_build_object('manual', NOW()) WHERE id=?", [p.id]);
    await avisar(v.cliente_id, '💳 Falta o pagamento', `Estamos aqui com o seu pet 🐾 Pague ${brl(p.valor)} pelo Pix antes de terminarmos, por favor.`, '#/area/pagar/' + p.id);
    await auditar(req, 'Lembrou o pagamento', `Visita #${v.id} · ${brl(p.valor)}`); res.json({ ok: true });
  }));

  // ------------------------------------------------ 🗓️ semana fixa (TuTu e CARINA a própria; o Administrador a de todos)
  const HH = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
  app.get('/api/admin/equipe/:id/semana', auth, h(async (req, res) => {
    const id = Number(req.params.id); if (!ehDono(req) && id !== Number(req.usuario.id)) throw erro(403, 'Cada um vê e muda só a própria semana.');
    const e = await db.get('SELECT id, nome, semana FROM equipe WHERE id=?', [id]); if (!e) throw erro(404, 'Pessoa não encontrada.');
    const E = await Escala.conf();
    res.json({ id: e.id, nome: nome1(e.nome), semana: e.semana || null, geral: E.dias });
  }));
  app.put('/api/admin/equipe/:id/semana', auth, h(async (req, res) => {
    const id = Number(req.params.id); if (!ehDono(req) && id !== Number(req.usuario.id)) throw erro(403, 'Cada um vê e muda só a própria semana.');
    const b = req.body || {};
    if (b.semana === null) { await db.run('UPDATE equipe SET semana=NULL WHERE id=?', [id]); await auditar(req, 'Semana fixa', `#${id} volta para o horário geral`); return res.json({ ok: true, semana: null }); }
    const out = {}; const NOM = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    for (let i = 0; i < 7; i++) { const d = (b.semana || {})[i] || {}; const de = HH.test(d.de || '') ? d.de : '08:00', ate = HH.test(d.ate || '') ? d.ate : '20:00';
      if (d.ativo && de >= ate) throw erro(400, `${NOM[i]}: o fim precisa ser depois do começo.`); out[i] = { ativo: !!d.ativo, de, ate }; }
    if (!Object.values(out).some((x) => x.ativo)) throw erro(400, 'Deixe pelo menos um dia de trabalho na semana (para um dia de folga, use "Fechar o dia").');
    await db.run('UPDATE equipe SET semana=?::jsonb WHERE id=?', [JSON.stringify(out), id]);
    await auditar(req, 'Semana fixa', `#${id} · ${Object.entries(out).filter(([, x]) => x.ativo).map(([i, x]) => NOM[i].slice(0, 3) + ' ' + x.de + '–' + x.ate).join(', ')}`);
    res.json({ ok: true, semana: out });
  }));

  // ------------------------------------------------ 🔁 renovação com 1 toque (2 dias antes do último horário)
  async function avisarRenovacoes() {
    const hj = hojeSP();
    const l = await db.all(`SELECT k.id, k.cliente_id, k.detalhe, cl.nome AS cliente, (SELECT MAX(data)::text FROM visitas v WHERE v.contrato_id=k.id AND v.status NOT IN ('cancelada','dispensada')) AS fim
      FROM contratos k JOIN clientes cl ON cl.id=k.cliente_id WHERE k.status='ativo' AND k.renovar_avisado_em IS NULL AND k.plano IN ('casa','passeio')`);
    for (const k of l) {
      if (!k.fim) continue; const falta = Math.round((new Date(k.fim + 'T12:00:00Z') - new Date(hj + 'T12:00:00Z')) / 864e5);
      if (falta < 0 || falta > 2) continue;
      const novo = await db.get("SELECT 1 AS x FROM contratos WHERE cliente_id=? AND id<>? AND status IN ('em_analise','aguardando_pagamento','ativo') AND inicio > ?::date", [k.cliente_id, k.id, k.fim]);
      if (novo) { await db.run('UPDATE contratos SET renovar_avisado_em=NOW() WHERE id=?', [k.id]); continue; }
      await db.run('UPDATE contratos SET renovar_avisado_em=NOW() WHERE id=?', [k.id]);
      await avisar(k.cliente_id, '🐾 Quer continuar o cuidado?', `O cuidado termina ${falta === 0 ? 'hoje' : falta === 1 ? 'amanhã' : 'depois de amanhã'}. Toque para repetir com os mesmos dias e horários, é só confirmar.`, '#/area/renovar/' + k.id);
    }
  }
  setTimeout(() => avisarRenovacoes().catch((e) => console.warn('[renovação]', e.message)), 90000);
  setInterval(() => avisarRenovacoes().catch((e) => console.warn('[renovação]', e.message)), 6 * 3600e3).unref();
  app.get('/api/admin/renovacoes', auth, h(async (req, res) => {
    if (!ehDono(req)) throw erro(403, 'Fica no Administrador.');
    const hj = hojeSP();
    const l = await db.all(`SELECT * FROM (SELECT k.id, k.cliente_id, k.valor_total, k.renovar_avisado_em, k.detalhe, cl.nome AS cliente, cl.foto, cl.telefone,
        (SELECT MAX(data)::text FROM visitas v WHERE v.contrato_id=k.id AND v.status NOT IN ('cancelada','dispensada')) AS fim,
        EXISTS (SELECT 1 FROM contratos n WHERE n.cliente_id=k.cliente_id AND n.id<>k.id AND n.status IN ('em_analise','aguardando_pagamento','ativo') AND n.id > k.id) AS renovou
      FROM contratos k JOIN clientes cl ON cl.id=k.cliente_id WHERE k.status='ativo' AND k.plano IN ('casa','passeio')) x WHERE fim::date BETWEEN ?::date AND ?::date + 7 ORDER BY fim`, [hj, hj]);
    res.json(l.map((k) => ({ id: k.id, cliente_id: k.cliente_id, cliente: k.cliente, foto: k.foto, telefone: k.telefone, fim: k.fim, valor_total: Number(k.valor_total), plano: ((k.detalhe || {}).plano || {}).nome || 'Cuidado', avisado_em: k.renovar_avisado_em, renovou: k.renovou })));
  }));

  // ------------------------------------------------ 📊 fechamento do mês + 💾 cópia de segurança
  const csv = (linhas) => '\ufeff' + linhas.map((l) => l.map((x) => { const s = x == null ? '' : String(x); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n');
  const num = (n) => Number(n || 0).toFixed(2).replace('.', ',');
  app.get('/api/admin/fechamento', auth, h(async (req, res) => {
    if (!ehDono(req)) throw erro(403, 'Fica no Administrador.');
    const mes = /^\d{4}-\d{2}$/.test(req.query.mes || '') ? req.query.mes : (() => { const d = sp(new Date()); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
    const recebidos = await db.all(`SELECT p.id, to_char(p.pago_em - interval '3 hours','DD/MM/YYYY') AS dia, c.nome AS cliente, p.descricao, p.forma, p.valor FROM pagamentos p JOIN clientes c ON c.id=p.cliente_id
      WHERE p.status='pago' AND to_char(p.pago_em - interval '3 hours','YYYY-MM')=? ORDER BY p.pago_em`, [mes]);
    const abertos = await db.all(`SELECT p.id, c.nome AS cliente, c.telefone, p.descricao, p.vencimento::text AS venc, p.valor, p.status FROM pagamentos p JOIN clientes c ON c.id=p.cliente_id
      WHERE p.status IN ('pendente','em_analise') ORDER BY p.vencimento NULLS LAST`);
    const escalas = await db.all(`SELECT split_part(e.nome,' ',1) AS pessoa, e.papel, COUNT(*) FILTER (WHERE v.status='feita')::int AS feitas, COUNT(*) FILTER (WHERE v.status='dispensada')::int AS dispensadas,
        COUNT(DISTINCT v.cliente_id) FILTER (WHERE v.status='feita')::int AS clientes, COUNT(DISTINCT v.data) FILTER (WHERE v.status='feita')::int AS dias,
        COALESCE(SUM(EXTRACT(EPOCH FROM (v.checkout_em - v.checkin_em))/60) FILTER (WHERE v.status='feita' AND v.checkin_em IS NOT NULL AND v.checkout_em IS NOT NULL),0)::int AS minutos
      FROM visitas v JOIN equipe e ON e.id IN (v.cuidador_id, v.cuidador2_id) WHERE to_char(v.data,'YYYY-MM')=? GROUP BY e.id, e.nome, e.papel ORDER BY feitas DESC`, [mes]);
    const clientes = await db.all(`SELECT c.nome, COUNT(*) FILTER (WHERE v.status='feita')::int AS visitas FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE to_char(v.data,'YYYY-MM')=? GROUP BY c.id, c.nome ORDER BY visitas DESC`, [mes]);
    const totRec = recebidos.reduce((s, p) => s + Number(p.valor), 0), totAb = abertos.reduce((s, p) => s + Number(p.valor), 0);
    if (req.query.formato === 'csv') {
      const L = [[`Fechamento ${mes.split('-').reverse().join('/')} — Pata & Lar`], [], ['RESUMO'], ['Recebido no mês', num(totRec)], ['Em aberto hoje', num(totAb)], ['Pagamentos recebidos', recebidos.length], ['Escalas feitas', escalas.reduce((s, x) => s + x.feitas, 0)], [],
        ['RECEBIDOS'], ['Dia', 'Cliente', 'Descrição', 'Forma', 'Valor'], ...recebidos.map((p) => [p.dia, p.cliente, p.descricao, p.forma || 'pix', num(p.valor)]), [],
        ['EM ABERTO (HOJE)'], ['Cliente', 'Telefone', 'Descrição', 'Vence', 'Situação', 'Valor'], ...abertos.map((p) => [p.cliente, p.telefone, p.descricao, p.venc ? p.venc.split('-').reverse().join('/') : '', p.status === 'em_analise' ? 'comprovante para conferir' : (p.venc && p.venc < hojeSP() ? 'atrasado' : 'no prazo'), num(p.valor)]), [],
        ['ESCALAS DA EQUIPE'], ['Pessoa', 'Tipo', 'Feitas', 'Dispensadas', 'Clientes', 'Dias', 'Horas no ponto'], ...escalas.map((x) => [x.pessoa, x.papel === 'freelancer' ? 'freelancer' : 'equipe', x.feitas, x.dispensadas, x.clientes, x.dias, (x.minutos / 60).toFixed(1).replace('.', ',')]), [],
        ['CLIENTES ATENDIDOS'], ['Cliente', 'Visitas feitas'], ...clientes.map((x) => [x.nome, x.visitas])];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename="fechamento-${mes}.csv"`);
      await auditar(req, 'Baixou o fechamento do mês', mes); return res.send(csv(L));
    }
    res.json({ mes, recebido: Math.round(totRec * 100) / 100, em_aberto: Math.round(totAb * 100) / 100, pagamentos: recebidos.length, escalas, clientes: clientes.length, visitas: clientes.reduce((s, x) => s + x.visitas, 0) });
  }));
  // 💾 cópia de segurança completa (sem senhas nem chaves): baixa um arquivo para guardar fora do banco
  app.get('/api/admin/copia-seguranca', auth, h(async (req, res) => {
    if (!ehDono(req)) throw erro(403, 'Fica no Administrador.');
    const tabelas = {
      clientes: "SELECT id, nome, email, telefone, cep, rua, numero, complemento, bairro, cidade, uf, como_entrar, observacoes, status, criado_em FROM clientes ORDER BY id",
      pets: 'SELECT id, cliente_id, nome, especie, raca, nascimento, vacinas, remedios, alergias, comportamento, ativo FROM pets ORDER BY id',
      contratos: 'SELECT id, cliente_id, pets, plano, recorrencia, inicio, status, valor_total, cuidador_id, cuidador2_id, detalhe, obs, criado_em FROM contratos ORDER BY id',
      visitas: 'SELECT id, contrato_id, cliente_id, data, horario, duracao_min, status, cuidador_id, cuidador2_id, checkin_em, checkout_em, ponto_obs, relatorio, recado FROM visitas ORDER BY id',
      pagamentos: 'SELECT id, cliente_id, contrato_id, pedido_id, descricao, valor, status, vencimento, pago_em, forma, parcela, criado_em FROM pagamentos ORDER BY id',
      equipe: 'SELECT id, nome, email, telefone, papel, especialidade, ativo, semana FROM equipe ORDER BY id',
      escala_bloqueios: 'SELECT id, cuidador_id, data, de, ate, motivo FROM escala_bloqueios ORDER BY id',
    };
    const out = { sistema: 'Pata & Lar', gerado_em: new Date().toISOString(), aviso: 'Cópia de segurança. Guarde num lugar seguro: tem dados pessoais de clientes (LGPD).' };
    for (const [k, q] of Object.entries(tabelas)) { try { out[k] = await db.all(q); } catch (e) { out[k] = { erro: e.message }; } }
    res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename="pata-e-lar-copia-${hojeSP()}.json"`);
    await auditar(req, 'Baixou a cópia de segurança', null); res.send(JSON.stringify(out));
  }));
  // dia 1: lembra o Administrador de baixar o fechamento e a cópia (aviso no celular)
  async function lembrarFechamento() {
    const hj = hojeSP(); if (hj.slice(8) !== '01') return;
    const r = await db.get("SELECT valor FROM config WHERE chave='fechamento_avisado'").catch(() => null); if (r && r.valor && r.valor.mes === hj.slice(0, 7)) return;
    await db.run("INSERT INTO config (chave, valor) VALUES ('fechamento_avisado', ?::jsonb) ON CONFLICT (chave) DO UPDATE SET valor=EXCLUDED.valor", [JSON.stringify({ mes: hj.slice(0, 7) })]);
    if (c.avisarAdmin) c.avisarAdmin('pedido', '📊 Fechamento do mês pronto', 'Abra Financeiro › Fechamento para baixar a planilha do mês passado e a cópia de segurança.');
  }
  setTimeout(() => lembrarFechamento().catch(() => {}), 120000);
  setInterval(() => lembrarFechamento().catch(() => {}), 6 * 3600e3).unref();

  // ------------------------------------------------ 💳 cartões para imprimir (frente e verso, com o QR do site)
  app.get('/api/admin/cartoes/imprimir', auth, h(async (req, res) => {
    if (!ehDono(req)) throw erro(403, 'Fica no Administrador.');
    const ids = String(req.query.clientes || '').split(',').map(Number).filter(Boolean);
    const cli = await db.all(`SELECT c.id, c.nome, c.criado_em FROM clientes c WHERE EXISTS (SELECT 1 FROM pets p WHERE p.cliente_id=c.id AND p.ativo) ${ids.length ? 'AND c.id = ANY(?::int[])' : ''} ORDER BY c.nome LIMIT 400`, ids.length ? [ids] : []);
    const out = [];
    for (const k of cli) { const cs = c.cartoesPetDe ? await c.cartoesPetDe(k.id) : []; for (const x of cs) out.push({ ...x, cliente_id: k.id, cliente: k.nome, cliente_desde: k.criado_em }); }
    const G = (await c.cfg('geral')) || {}; const u0 = String(G.site_url || '').trim(); const site = /^https:\/\/[^\s<>"']+$/i.test(u0) ? u0 : 'https://toca-pet.pages.dev'; const S = (await c.cfg('site')) || {};
    let qr = null; try { qr = await require('qrcode').toDataURL(site, { margin: 1, width: 360, errorCorrectionLevel: 'M', color: { dark: '#2B1B12', light: '#FFFFFF' } }); } catch (e) { qr = null; }
    const numeros = (((S.contato || {}).numeros) || []).filter((n) => n && n.numero).slice(0, 3).map((n) => ({ nome: n.nome || '', numero: n.numero }));
    res.json({ site, qr, marca: ((S.marca || {}).nome) || 'Pata & Lar', logo: (S.marca || {}).logo || null, numeros, niveis: c.NIVEIS_PET || [], cartoes: out });
  }));
  return { aCaminhoH };
};
