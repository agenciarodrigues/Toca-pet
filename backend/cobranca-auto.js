// (v5.8.22) 💳 COBRANÇA NO AUTOMÁTICO — 75% de entrada no pedido e o restante até o fim do último horário
//  O cliente recebe os lembretes sozinho; quem está na casa (TuTu, CARINA ou freelancer) vê o aviso para pedir o Pix.
//  Econômico: não fica consultando o banco o tempo todo. Planeja os lembretes das próximas 3 horas (a cada 3 h)
//  e marca timers na memória; a chegada e a saída do último horário avisam na hora (gancho do ponto).
module.exports = (c) => {
  const { app, db, h, erro, avisar, Ponto, auditar } = c;
  const auth = c.autenticar('equipe'), authCli = c.autenticar('cliente');
  const LEG = { manha: ['08:00', 60], tarde: ['13:00', 60], noite: ['18:00', 60] };
  const agora = () => new Date();
  const sp = (d) => new Date(d.getTime() - 3 * 3600e3);
  const hojeSP = () => sp(agora()).toISOString().slice(0, 10);
  const instante = (data, min) => new Date(`${data}T00:00:00-03:00`).getTime() + min * 60000;
  const mins = (hm) => { const m = /^(\d\d):(\d\d)$/.exec(hm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const hh = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const brl = (n) => 'R$ ' + Number(n || 0).toFixed(2).replace('.', ',');
  const dataBR = (d) => String(d).slice(0, 10).split('-').reverse().join('/');
  const somaDias = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

  // último horário do cuidado (o que não foi cancelado nem dispensado)
  async function ultimoHorario(contratoId) {
    const v = await db.get(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.status, v.checkin_em FROM visitas v
      WHERE v.contrato_id=? AND v.status NOT IN ('cancelada','dispensada')
      ORDER BY v.data DESC, CASE v.horario WHEN 'manha' THEN '08:00' WHEN 'tarde' THEN '13:00' WHEN 'noite' THEN '18:00' ELSE v.horario END DESC LIMIT 1`, [contratoId]);
    if (!v) return null;
    const [hIni, dLeg] = LEG[v.horario] || [v.horario, 60]; const ini = mins(hIni) || 0; const dur = Number(v.duracao_min) || dLeg;
    let fim = ini + dur;
    if (v.checkin_em) { const c0 = sp(new Date(v.checkin_em)); const cMin = c0.getUTCHours() * 60 + c0.getUTCMinutes(); fim = Math.max(fim, cMin + dur); }   // o tempo conta da chegada
    return { ...v, ini, fim, inicio: hh(ini), termino: hh(Math.min(fim, 24 * 60 - 1)) };
  }
  async function restanteDe(contratoId) {
    return db.get("SELECT * FROM pagamentos WHERE contrato_id=? AND status IN ('pendente','em_analise') AND parcela='restante' ORDER BY id LIMIT 1", [contratoId]);
  }
  // ====================================================================
  // (v5.8.23) ⏳ ENTRADA OBRIGATÓRIA: sem os 75% pagos (ou o comprovante enviado), a equipe não vai.
  //  O Administrador pode liberar. Se não pagar até 12h antes do 1º horário, o horário é solto sozinho.
  // ====================================================================
  async function situacaoEntrada(contratoId) {
    const k = await db.get('SELECT id, status, liberado_sem_entrada FROM contratos WHERE id=?', [contratoId]); if (!k) return { ok: true };
    if (['ativo', 'concluido', 'pausado'].includes(k.status)) return { ok: true, pago: true };
    if (k.liberado_sem_entrada) return { ok: true, liberado: true };
    const l = await db.all("SELECT id, valor, status, parcela, criado_em FROM pagamentos WHERE contrato_id=? AND status <> 'cancelado' ORDER BY id", [contratoId]);
    if (!l.length) return { ok: true };
    const alvo = l.find((p) => p.parcela === 'entrada') || l[0];
    if (alvo.status === 'pago') return { ok: true, pago: true };
    if (alvo.status === 'em_analise') return { ok: true, conferindo: true, pagamento: alvo };
    return { ok: false, pagamento: alvo };
  }
  c.situacaoEntrada = situacaoEntrada;
  async function primeiroHorario(contratoId) {
    const v = await db.get(`SELECT v.data::text AS data, v.horario FROM visitas v WHERE v.contrato_id=? AND v.status NOT IN ('cancelada','dispensada')
      ORDER BY v.data, CASE v.horario WHEN 'manha' THEN '08:00' WHEN 'tarde' THEN '13:00' WHEN 'noite' THEN '18:00' ELSE v.horario END LIMIT 1`, [contratoId]);
    if (!v) return null; const [hIni] = LEG[v.horario] || [v.horario]; return { data: v.data, ini: mins(hIni) || 0, inicio: hh(mins(hIni) || 0) };
  }
  // prazo para pagar a entrada: 12h antes do 1º horário (pedido em cima da hora: pelo menos 2h depois do pedido e até 30 min antes)
  async function prazoEntrada(contratoId, criadoEm) {
    const pri = await primeiroHorario(contratoId); if (!pri) return null;
    const inicioMs = instante(pri.data, pri.ini); let lim = inicioMs - 12 * 3600e3;
    const cri = criadoEm ? new Date(criadoEm).getTime() : Date.now(); if (lim < cri + 2 * 3600e3) lim = cri + 2 * 3600e3; if (lim > inicioMs - 30 * 60000) lim = inicioMs - 30 * 60000;
    return { limite: lim, primeiro: pri };
  }
  c.prazoEntrada = prazoEntrada;
  const quando = (ms) => { const d = sp(new Date(ms)); const hj = hojeSP(); const dia = d.toISOString().slice(0, 10); const h = hh(d.getUTCHours() * 60 + d.getUTCMinutes());
    return dia === hj ? `hoje até as ${h}` : dia === somaDias(hj, 1) ? `amanhã até as ${h}` : `até ${dataBR(dia)} às ${h}`; };
  async function soltarSemEntrada(contratoId) {
    const st = await situacaoEntrada(contratoId); if (st.ok) return false;
    const k = await db.get("SELECT k.id, k.cliente_id, k.status, c.nome FROM contratos k JOIN clientes c ON c.id=k.cliente_id WHERE k.id=?", [contratoId]); if (!k || k.status !== 'aguardando_pagamento') return false;
    await db.tx(async (t) => {
      await t.run("UPDATE contratos SET status='cancelado', atualizado_em=NOW(), detalhe=jsonb_set(COALESCE(detalhe,'{}'::jsonb), '{cancelado_por}', '\"sem_entrada\"') WHERE id=? AND status='aguardando_pagamento'", [k.id]);
      await t.run("UPDATE visitas SET status='cancelada', ponto_obs='Horário liberado: a entrada não foi paga' WHERE contrato_id=? AND status='agendada'", [k.id]);
      await t.run("UPDATE pagamentos SET status='cancelado', obs='Cancelado: a entrada não foi paga no prazo' WHERE contrato_id=? AND status='pendente'", [k.id]);
    });
    await avisar(k.cliente_id, 'Horário liberado', 'A entrada não foi paga no prazo, então o horário foi liberado para outros clientes. Quer cuidar do seu pet? É só fazer um pedido novo.', '#/area/contratar');
    if (c.avisarAdmin) c.avisarAdmin('pedido', '⏳ Horário liberado sem entrada', `${k.nome}: a entrada não foi paga até 12h antes. O cuidado foi cancelado e a agenda liberada.`);
    if (auditar) await auditar({ usuario: { id: null, nome: 'Sistema', papel: 'sistema' }, ip: '', headers: {} }, 'Horário liberado sem entrada', `Cuidado #${k.id} · ${k.nome}`).catch(() => {});
    return true;
  }
  async function marcar(id, chave) { await db.run("UPDATE pagamentos SET lembretes = COALESCE(lembretes,'{}'::jsonb) || jsonb_build_object(?::text, NOW()) WHERE id=?", [chave, id]); }
  // manda o lembrete uma vez só (confere de novo na hora: se já pagou, não manda)
  async function lembrar(pid, chave, titulo, texto) {
    const p = await db.get('SELECT id, cliente_id, status, lembretes FROM pagamentos WHERE id=?', [pid]);
    if (!p || p.status !== 'pendente' || (p.lembretes || {})[chave]) return false;
    await marcar(p.id, chave);
    await avisar(p.cliente_id, titulo, texto, '#/area/pagar/' + p.id);
    return true;
  }
  const timers = new Map();
  function agendar(chaveTimer, quando, fn) {
    if (timers.has(chaveTimer)) return; const ms = quando - Date.now(); if (ms > 3.2 * 3600e3) return;
    const t = setTimeout(() => { timers.delete(chaveTimer); fn().catch((e) => console.warn('[cobrança]', e.message)); }, Math.max(0, ms)); if (t.unref) t.unref(); timers.set(chaveTimer, t);
  }

  // os momentos de cada cobrança em aberto
  async function momentos(p) {
    const l = []; const venc = p.vencimento ? String(p.vencimento instanceof Date ? p.vencimento.toISOString() : p.vencimento).slice(0, 10) : null; const v = brl(p.valor);
    if (p.parcela === 'restante' && p.contrato_id) {
      const u = await ultimoHorario(p.contrato_id); if (!u) return l;
      const ate = `até o fim do último horário (${u.termino})`;
      l.push({ k: 'dia', t: instante(u.data, Math.min(u.ini - 60, 8 * 60 + 30)), ti: '💳 Hoje é o último dia do cuidado', tx: `O restante de ${v} vence hoje, ${ate}. Já dá para pagar pelo Pix, é rapidinho.` });
      l.push({ k: 'fim30', t: instante(u.data, u.fim - 30), ti: '⏳ Faltam 30 minutos', tx: `Estamos terminando o último horário. Pague o restante de ${v} pelo Pix antes de sairmos (${u.termino}).` });
      l.push({ k: 'apos', t: instante(u.data, u.fim + 20), ti: '💳 Restante em aberto', tx: `O cuidado terminou e o restante de ${v} ficou em aberto. Pague pelo Pix, por favor.`, admin: true });
      l.push({ k: 'a1', t: instante(somaDias(u.data, 1), 10 * 60), ti: '💳 Pagamento em aberto', tx: `O restante de ${v} do cuidado de ${dataBR(u.data)} ainda está em aberto. Pague pelo Pix.` });
      l.push({ k: 'a3', t: instante(somaDias(u.data, 3), 10 * 60), ti: '💳 Lembrete de pagamento', tx: `Ainda consta em aberto ${v} do cuidado de ${dataBR(u.data)}. Qualquer dúvida, fale com a gente.` });
      return l;
    }
    if (p.parcela === 'entrada' || p.contrato_id) {
      const pz = p.contrato_id ? await prazoEntrada(p.contrato_id, p.criado_em) : null; const nome = p.parcela === 'entrada' ? 'a entrada' : 'o pagamento';
      const ate = pz ? quando(pz.limite) : null;
      l.push({ k: 'ent2h', t: Math.min(new Date(p.criado_em).getTime() + 60 * 60000, pz ? pz.limite - 60 * 60000 : Infinity), ti: '🐾 Falta a entrada para garantir', tx: `Seu horário está reservado. Pague ${nome} de ${v} pelo Pix${ate ? ' ' + ate : ''}. Sem a entrada, a equipe não vai e o horário é liberado.` });
      if (pz) {
        l.push({ k: 'ultimo', t: pz.limite - 3 * 3600e3, ti: '⏳ Último aviso: falta a entrada', tx: `Pague ${nome} de ${v} pelo Pix ${quando(pz.limite)}. Depois disso o horário é liberado para outros clientes.` });
        l.push({ k: 'soltar', t: pz.limite, soltar: true });
      }
    }
    if (venc && !p.contrato_id) {   // cobrança avulsa (lançada pelo painel)
      l.push({ k: 'd1', t: instante(somaDias(venc, -1), 10 * 60), ti: '💳 Vence amanhã', tx: `${p.descricao || 'Cobrança'}: ${v} vence amanhã. Pague pelo Pix.` });
      l.push({ k: 'd0', t: instante(venc, 10 * 60), ti: '💳 Vence hoje', tx: `${p.descricao || 'Cobrança'}: ${v} vence hoje. Pague pelo Pix.` });
      l.push({ k: 'a1', t: instante(somaDias(venc, 1), 10 * 60), ti: '💳 Pagamento em aberto', tx: `${p.descricao || 'Cobrança'}: ${v} venceu ontem. Pague pelo Pix, por favor.` });
      l.push({ k: 'a3', t: instante(somaDias(venc, 3), 10 * 60), ti: '💳 Lembrete de pagamento', tx: `${p.descricao || 'Cobrança'}: ${v} está em aberto desde ${dataBR(venc)}.` });
    }
    return l;
  }
  async function disparar(p, m) {
    if (m.soltar) { if (p.contrato_id) await soltarSemEntrada(p.contrato_id); return; }
    const ok = await lembrar(p.id, m.k, m.ti, m.tx);
    if (ok && m.admin && c.avisarAdmin) { const cli = await db.get('SELECT nome FROM clientes WHERE id=?', [p.cliente_id]); c.avisarAdmin('pedido', '💰 Restante em aberto', `${(cli || {}).nome || 'Cliente'} terminou o cuidado sem pagar o restante (${brl(p.valor)}).`); }
  }
  async function planejar() {
    const hj = hojeSP();
    const l = await db.all(`SELECT p.id, p.cliente_id, p.contrato_id, p.valor, p.parcela, p.descricao, p.vencimento::text AS vencimento, p.criado_em, p.lembretes FROM pagamentos p
      WHERE p.status='pendente' AND p.pedido_id IS NULL AND (p.vencimento IS NULL OR p.vencimento BETWEEN ?::date - 4 AND ?::date + 2 OR p.parcela='entrada' OR p.contrato_id IN (SELECT id FROM contratos WHERE status='aguardando_pagamento')) LIMIT 600`, [hj, hj]);
    const agoraMs = Date.now();
    for (const p of l) {
      const ms = await momentos(p);
      for (const m of ms) { if ((p.lembretes || {})[m.k]) continue; if ((!m.soltar && m.t < agoraMs - 3.5 * 3600e3) || m.t > agoraMs + 3.2 * 3600e3) continue; agendar(`${p.id}:${m.k}`, m.t, () => disparar(p, m)); }
    }
  }
  // uma vez só: passa a regra para 75% de entrada e o restante no último horário (o Administrador pode mudar depois em Configurações › Pagamento)
  (async () => { try { const r = await db.get("SELECT valor FROM config WHERE chave='pagamento'"); if (!r || !r.valor || r.valor.regra_v5822) return;
    const v = { ...r.valor, sinal: { ativo: true, a_partir_dias: 1, pct: 75, restante: 'fim' }, regra_v5822: true };
    await db.run("UPDATE config SET valor=?::jsonb WHERE chave='pagamento'", [JSON.stringify(v)]); console.log('[cobrança] regra 75% + restante no último horário aplicada'); } catch (e) { console.warn('[cobrança] regra', e.message); } })();
  setTimeout(() => planejar().catch((e) => console.warn('[cobrança] planejar', e.message)), 45000);
  setInterval(() => planejar().catch((e) => console.warn('[cobrança] planejar', e.message)), 3 * 3600e3).unref();
  c.planejarCobranca = () => planejar().catch(() => {});

  // na chegada do ÚLTIMO horário: lembra o cliente na hora e marca o "faltam 30 min" pelo horário real
  if (Ponto && Ponto.ganchos) {
    const comContrato = async (v) => (v.contrato_id ? v : { ...v, contrato_id: ((await db.get('SELECT contrato_id FROM visitas WHERE id=?', [v.id])) || {}).contrato_id });
    Ponto.ganchos.entrada.push(async (v0) => {
      const v = await comContrato(v0); if (!v.contrato_id) return; const u = await ultimoHorario(v.contrato_id); if (!u || u.id !== v.id) return;
      const r = await restanteDe(v.contrato_id); if (!r || r.status !== 'pendente') return;
      await lembrar(r.id, 'chegada', '🐾 Estamos aí: último horário', `Este é o último horário do cuidado. Pague o restante de ${brl(r.valor)} pelo Pix antes de terminarmos (até ${u.termino}).`);
      agendar(`${r.id}:fim30`, instante(u.data, u.fim - 30), () => lembrar(r.id, 'fim30', '⏳ Faltam 30 minutos', `Estamos terminando. Pague o restante de ${brl(r.valor)} pelo Pix antes de sairmos (${u.termino}).`));
    });
    if (Ponto.ganchos.antesEntrada) Ponto.ganchos.antesEntrada.push(async (v0) => {
      const v = await comContrato(v0); if (!v.contrato_id) return null; const se = await situacaoEntrada(v.contrato_id); if (se.ok) return null;
      return `⏳ Aguardando a entrada de 75%${se.pagamento ? ' (' + brl(se.pagamento.valor) + ')' : ''}. Sem a entrada, não vá: o cliente já foi avisado. Se for cliente de confiança, o Administrador pode liberar.`;
    });
    Ponto.ganchos.saida.push(async (v0) => {
      const v = await comContrato(v0); if (!v.contrato_id) return; const u = await ultimoHorario(v.contrato_id); if (!u || u.id !== v.id) return;
      const r = await restanteDe(v.contrato_id); if (!r || r.status !== 'pendente') return;
      await disparar(r, { k: 'apos', ti: '💳 Restante em aberto', tx: `O cuidado terminou e o restante de ${brl(r.valor)} ficou em aberto. Pague pelo Pix, por favor.`, admin: true });
    });
  }

  // 🧑‍🔧 para quem está na casa: "o cliente ainda deve o restante" (aparece na visita e na hora da saída)
  app.get('/api/admin/visitas/:id/cobranca', auth, h(async (req, res) => {
    const v = await db.get('SELECT id, contrato_id, cliente_id FROM visitas WHERE id=?', [Number(req.params.id)]); if (!v) throw erro(404, 'Horário não encontrado.');
    if (!v.contrato_id) return res.json({ ultimo: false });
    const u = await ultimoHorario(v.contrato_id); const ultimo = !!u && u.id === v.id;
    const ab = await db.all("SELECT id, valor, status, parcela FROM pagamentos WHERE contrato_id=? AND status IN ('pendente','em_analise') ORDER BY id", [v.contrato_id]);
    const deve = ab.reduce((s, p) => s + Number(p.valor), 0);
    const se = await situacaoEntrada(v.contrato_id); const pz = !se.ok ? await prazoEntrada(v.contrato_id, se.pagamento && se.pagamento.criado_em) : null;
    res.json({ entrada_ok: se.ok, entrada_conferindo: !!se.conferindo, liberado: !!se.liberado, entrada_valor: se.pagamento ? Number(se.pagamento.valor) : null, entrada_limite: pz ? pz.limite : null, contrato_id: v.contrato_id, ultimo, termino: u ? u.termino : null, deve: Math.round(deve * 100) / 100, conferir: ab.some((p) => p.status === 'em_analise'), restante: ab.find((p) => p.parcela === 'restante') || null, entrada: ab.find((p) => p.parcela === 'entrada') || null });
  }));

  // 🔓 o Administrador libera a ida sem a entrada (cliente de confiança)
  app.post('/api/admin/contratos/:id/liberar', auth, h(async (req, res) => {
    if (req.usuario.papel !== 'dono') throw erro(403, 'Só o Administrador libera.');
    const k = await db.get('SELECT k.id, c.nome FROM contratos k JOIN clientes c ON c.id=k.cliente_id WHERE k.id=?', [Number(req.params.id)]); if (!k) throw erro(404, 'Cuidado não encontrado.');
    const on = (req.body || {}).liberar !== false; await db.run('UPDATE contratos SET liberado_sem_entrada=? WHERE id=?', [on, k.id]);
    await auditar(req, on ? 'Liberou a ida sem a entrada' : 'Tirou a liberação sem entrada', `Cuidado #${k.id} · ${k.nome}`); res.json({ ok: true, liberado: on });
  }));
  // 🧑 para o cliente: o que precisa pagar agora (faixa no site com o horário limite)
  app.get('/api/cliente/cobranca-agora', authCli, h(async (req, res) => {
    const l = await db.all(`SELECT id, contrato_id, valor, parcela, descricao, status, vencimento::text AS vencimento, criado_em FROM pagamentos WHERE cliente_id=? AND status IN ('pendente','em_analise') AND pedido_id IS NULL ORDER BY vencimento NULLS LAST, id`, [req.usuario.id]);
    const hj = hojeSP(); const out = [];
    for (const p of l) {
      let limite = null, ultimoDia = null;
      if (p.parcela === 'restante' && p.contrato_id) { const u = await ultimoHorario(p.contrato_id); if (u) { ultimoDia = u.data; limite = u.termino; } }
      let limite_entrada = null; if (p.status === 'pendente' && p.contrato_id && p.parcela !== 'restante') { const pz = await prazoEntrada(p.contrato_id, null).catch(() => null); if (pz) limite_entrada = quando(pz.limite); }
      const urg = p.status === 'em_analise' ? 'conferindo' : (ultimoDia && ultimoDia < hj) || (!ultimoDia && p.vencimento && p.vencimento < hj) ? 'atrasado' : (ultimoDia === hj || p.vencimento === hj) ? 'hoje' : p.parcela === 'entrada' ? 'entrada' : 'aberto';
      const urg2 = limite_entrada && urg !== 'conferindo' ? 'entrada' : urg;   // (v5.8.23) entrada dentro do prazo: não está atrasada
      out.push({ ...p, limite, ultimo_dia: ultimoDia, urgencia: urg2, limite_entrada });
    }
    res.json(out);
  }));

  // ✏️ o Administrador vê quando cada lembrete saiu
  c.lembretesDe = async (pid) => ((await db.get('SELECT lembretes FROM pagamentos WHERE id=?', [pid])) || {}).lembretes || {};
  return { planejar, ultimoHorario, situacaoEntrada, prazoEntrada };
};
