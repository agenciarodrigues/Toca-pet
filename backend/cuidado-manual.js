// ======================================================================
// (v5.8.16) 🗓️ MONTAR O CUIDADO PELO PERFIL DO CLIENTE (painel)
//  Você escolhe os pets (um, vários ou nenhum ainda), os dias, os horários, quantas horas, o local,
//  quem vai (você, a CARINA ou outra pessoa da equipe), o valor e se já pagou.
//  O sistema cria o cuidado, as visitas na escala de quem vai e a cobrança (paga, parcial ou pendente).
//  Quem vai atender já fica com esses horários ocupados na escala; o cliente recebe o aviso.
// ======================================================================
'use strict';
module.exports = function (c) {
  const { app, db, h, erro, txt, auditar, autenticar, avisar, enviarPush, tutuId } = c;
  const auth = autenticar('equipe');
  const adm = (req) => { if (!req.usuario || req.usuario.papel === 'freelancer') throw erro(403, 'Só a equipe do painel monta cuidados.'); };
  // (v5.8.25) cuidado COMBINADO com o cliente (dias, horários e valor por fora): só o perfil Administrador cria ou põe mais dias
  const soAdm = (req) => { if (!req.usuario || req.usuario.papel !== 'dono') throw erro(403, 'Só o perfil Administrador monta o cuidado combinado com o cliente.'); };
  const hojeSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const dataBR = (d) => String(d).slice(0, 10).split('-').reverse().join('/');
  const mins = (h) => { const LEG = { manha: '08:00', tarde: '13:00', noite: '18:00' }; const m = /^(\d\d):(\d\d)$/.exec(LEG[h] || h || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const brl = (v) => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
  const num = (v) => { const n = Number(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN; };
  db.run('ALTER TABLE visitas ADD COLUMN IF NOT EXISTS local TEXT').catch(() => {});
  db.run('ALTER TABLE visitas ADD COLUMN IF NOT EXISTS ponto_ajustado BOOLEAN NOT NULL DEFAULT FALSE').catch(() => {});
  // o TuTu usa o mesmo celular no Administrador e no perfil dele: o aviso da escala dele chega nos dois
  const alvos = async (ids) => { const l = [...new Set(ids.filter(Boolean).map(Number))]; if (!l.length) return [];
    const donos = (await db.all("SELECT id FROM equipe WHERE papel='dono'")).map((x) => Number(x.id)); const tt = tutuId && tutuId() ? Number(tutuId()) : null;
    const eTutu = l.some((i) => donos.includes(i) || i === tt); return [...new Set([...l, ...(eTutu ? [...donos, tt].filter(Boolean) : [])])]; };
  const pushEquipe = async (ids, dados) => { if (!enviarPush) return; const a = await alvos(ids); if (a.length) await enviarPush('equipe_id = ANY(?::int[])', [a], dados).catch(() => {}); };
  c.pushEquipe = pushEquipe;

  app.post('/api/admin/clientes/:id/cuidado', auth, h(async (req, res) => {
    soAdm(req); const b = req.body || {};
    const cli = await db.get('SELECT id, nome, rua, numero, bairro FROM clientes WHERE id=?', [Number(req.params.id)]); if (!cli) throw erro(404, 'Cliente não encontrado.');
    const ids = (Array.isArray(b.pets) ? b.pets : []).map(Number).filter(Boolean);
    const pets = ids.length ? await db.all('SELECT id, nome, especie FROM pets WHERE cliente_id=? AND ativo AND id = ANY(?::int[])', [cli.id, ids]) : [];
    const datas = [...new Set((Array.isArray(b.datas) ? b.datas : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))].sort().slice(0, 120);
    if (!datas.length) throw erro(400, 'Escolha pelo menos um dia.');
    const horas = [...new Set((Array.isArray(b.horarios) ? b.horarios : []).filter((x) => /^\d\d:\d\d$/.test(String(x))))].sort().slice(0, 6);
    if (!horas.length) throw erro(400, 'Escolha pelo menos um horário de chegada.');
    const dur = Math.round(Math.max(0.5, Math.min(12, Number(String(b.horas || 1).replace(',', '.')) || 1)) * 60);
    if (b.valor_total == null || String(b.valor_total).trim() === '') throw erro(400, 'Escreva o valor combinado com o cliente.');
    const total = num(b.valor_total); if (!(total >= 0)) throw erro(400, 'Valor total inválido.');
    const pago = ['sim', 'parcial', 'nao'].includes(b.pago) ? b.pago : 'nao';
    const vPago = pago === 'sim' ? total : pago === 'parcial' ? num(b.valor_pago) : 0;
    if (pago === 'parcial' && !(vPago > 0 && vPago < total)) throw erro(400, 'No pagamento parcial, o valor pago tem que ser maior que zero e menor que o total.');
    const c1 = b.cuidador_id ? Number(b.cuidador_id) : null, c2 = b.cuidador2_id ? Number(b.cuidador2_id) : null;
    for (const cid of [c1, c2].filter(Boolean)) if (!(await db.get('SELECT 1 AS x FROM equipe WHERE id=? AND ativo', [cid]))) throw erro(400, 'Pessoa da equipe não encontrada.');
    const local = txt(b.local, 300);
    // conflito na escala de quem vai: mesmo dia e horário que se cruza
    if (!b.forcar && (c1 || c2)) {
      const ex = await db.all(`SELECT v.data::text AS data, v.horario, v.duracao_min, c.nome AS cliente, e.nome AS cuidador FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id IN (v.cuidador_id, v.cuidador2_id)
        WHERE v.data = ANY(?::date[]) AND v.status NOT IN ('cancelada','falta') AND (v.cuidador_id = ANY(?::int[]) OR v.cuidador2_id = ANY(?::int[])) AND e.id = ANY(?::int[])`, [datas, [c1, c2].filter(Boolean), [c1, c2].filter(Boolean), [c1, c2].filter(Boolean)]);
      const choques = [];
      const dispK = new Set((Array.isArray(b.dispensar) ? b.dispensar : []).map((x) => `${x && x.data} ${x && x.hora}`));
      for (const d of datas) for (const hh of horas) { if (dispK.has(d + ' ' + hh)) continue; const a = mins(hh), z = a + dur;
        for (const v of ex.filter((x) => x.data === d)) { const va = mins(v.horario); if (va == null) continue; const vz = va + (Number(v.duracao_min) || 60); if (a < vz + 30 && va < z + 30) choques.push(`${dataBR(d)} ${hh}: ${String(v.cuidador || '').split(' ')[0]} já está com ${v.cliente} (${v.horario})`); } }
      if (choques.length) { const e = erro(409, 'Tem horário cruzando na escala:\n' + [...new Set(choques)].slice(0, 8).join('\n')); e.extra = { conflitos: [...new Set(choques)] }; throw e; }
    }
    const agenda = []; for (const d of datas) for (const hh of horas) agenda.push({ data: d, hora: hh, minutos: dur });
    // (v5.8.18) "Hoje são os 2 horários ou só um?": o horário que o cliente dispensou fica registrado (pago, sem desconto) e não ocupa a escala
    const dispensar = new Set((Array.isArray(b.dispensar) ? b.dispensar : []).map((x) => `${x && x.data} ${x && x.hora}`).filter((k) => agenda.some((a) => a.data + ' ' + a.hora === k)));
    if (dispensar.size >= agenda.length) throw erro(400, 'Deixe pelo menos um horário para a equipe ir.');
    const nVis = agenda.length; const vVis = nVis ? Math.round((total / nVis) * 100) / 100 : 0;
    const desc = `Cuidado em casa · ${nVis} visita${nVis > 1 ? 's' : ''} de ${String(dur / 60).replace('.', ',')}h · ${datas.length > 1 ? `${dataBR(datas[0])} a ${dataBR(datas[datas.length - 1])}` : dataBR(datas[0])}`;
    const r = await db.tx(async (t) => {
      const ct = await t.get(`INSERT INTO contratos (cliente_id, pets, plano, recorrencia, inicio, dias_semana, horario, visitas_total, valor_visita, valor_total, detalhe, cuidador_id, cuidador2_id, status, obs)
        VALUES (?,?, 'casa', 'avulso', ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`, [cli.id, JSON.stringify(pets.map((p) => p.id)), datas[0], horas[0], nVis, vVis, total,
        JSON.stringify({ pelo_painel: true, manual: true, plano: { nome: 'Cuidado em casa (montado pelo painel)' }, recorrencia: { nome: 'Avulso' }, casa: { agenda, horas: dur / 60, visitas_dia: horas.length }, local, pets_pendentes: !pets.length }),
        c1, c2, pago === 'nao' ? 'aguardando_pagamento' : 'ativo', txt(b.obs, 500)]);
      for (const a of agenda) { const disp = dispensar.has(a.data + ' ' + a.hora);
        await t.run('INSERT INTO visitas (contrato_id, cliente_id, data, horario, cuidador_id, cuidador2_id, tipo, duracao_min, local, status, ponto_obs) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
          [ct.id, cli.id, a.data, a.hora, c1, c2, 'visita', dur, local, disp ? 'dispensada' : 'agendada', disp ? 'Dispensado pelo cliente (já pago, o valor não muda)' : null]); }
      const forma = txt(b.forma, 30) || null;
      if (vPago > 0) { const p = await t.get("INSERT INTO pagamentos (cliente_id, contrato_id, descricao, valor, vencimento, status, pago_em, forma, obs, parcela) VALUES (?,?,?,?,?, 'pago', NOW(), ?, 'Lançado pelo painel', ?) RETURNING id",
        [cli.id, ct.id, (pago === 'parcial' ? 'Entrada · ' : '') + desc, vPago, hojeSP(), forma, pago === 'parcial' ? 'entrada' : null]); await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + p.id, p.id]); }
      // (v5.8.22) regra da casa: 75% de entrada agora e o restante até o fim do último horário (com lembretes automáticos)
      const falta = Math.round((total - vPago) * 100) / 100; const ultimoDia = datas[datas.length - 1] > hojeSP() ? datas[datas.length - 1] : hojeSP();
      const novaCob = async (descr, valor, venc, parcela) => { const p = await t.get("INSERT INTO pagamentos (cliente_id, contrato_id, descricao, valor, vencimento, parcela) VALUES (?,?,?,?,?,?) RETURNING id", [cli.id, ct.id, descr, valor, venc, parcela]); await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + p.id, p.id]); };
      if (falta > 0 && pago === 'parcial') await novaCob('Restante · ' + desc, falta, ultimoDia, 'restante');
      else if (falta > 0 && pago === 'nao') {
        const pctE = Math.round(Number(((await c.cfg('pagamento')) || {}).sinal && (await c.cfg('pagamento')).sinal.pct) || 75); const ent = Math.round(total * pctE) / 100; const resto = Math.round((total - ent) * 100) / 100;
        const h0 = Number(String(horas[0] || '12:00').slice(0, 2)); let vEnt = h0 >= 12 ? datas[0] : new Date(new Date(datas[0] + 'T12:00:00Z').getTime() - 864e5).toISOString().slice(0, 10); if (vEnt < hojeSP()) vEnt = hojeSP();   // (v5.8.23) vence no prazo de 12h antes
        if (resto > 0 && ent > 0) { await novaCob(`Entrada ${pctE}% · ` + desc, ent, vEnt, 'entrada'); await novaCob(`Restante ${100 - pctE}% · ` + desc, resto, ultimoDia, 'restante'); }
        else await novaCob(desc, falta, hojeSP(), null);
      }
      return { id: ct.id, visitas: nVis, falta };
    });
    const nVai = nVis - dispensar.size;
    avisar(cli.id, '🗓️ Seu cuidado foi agendado', `${nVai} visita${nVai > 1 ? 's' : ''} a partir de ${dataBR(datas[0])}.${dispensar.size ? ` ${dispensar.size === 1 ? 'O horário' : 'Os horários'} de ${[...dispensar].map((k) => k.split(' ')[1]).join(' e ')} hoje ${dispensar.size === 1 ? 'fica dispensado' : 'ficam dispensados'}, como você pediu (o valor não muda).` : ''}${r.falta > 0 ? ` Falta pagar ${brl(r.falta)}: é só abrir Pagamentos.` : ' Pagamento confirmado ✅'}`, '#/area');
    pushEquipe([c1, c2], { titulo: '🗓️ Escala nova: ' + cli.nome, texto: `${nVai} horário${nVai > 1 ? 's' : ''} · a partir de ${dataBR(datas[0])} às ${(agenda.find((a) => !dispensar.has(a.data + ' ' + a.hora)) || {}).hora || horas[0]}${local ? ' · ' + local : ''}`, link: '#/agenda', tag: 'escala-' + r.id });
    await auditar(req, 'Montou um cuidado pelo painel', `${cli.nome} · ${nVis} visita(s) · ${brl(total)} · ${pago === 'sim' ? 'pago' : pago === 'parcial' ? 'pagou ' + brl(vPago) : 'a pagar'}`);
    res.json({ ok: true, ...r, dispensados: dispensar.size, pets: pets.map((p) => p.nome) });
  }));

  // ====================================================================
  // (v5.8.24) 💲 PREÇO DO SITE para o cuidado montado no painel (dias escolhidos um a um)
  //  Diária por animal (feriado = festiva), hora extra a partir do 3º horário e 🌙 adicional noturno por dia.
  // ====================================================================
  const Precos = require('./precos'); const Pix = require('./pix');
  const precoSite = async (cliId, b) => {
    const ids = (Array.isArray(b.pets) ? b.pets : []).map(Number).filter(Boolean);
    let pets = ids.length ? await db.all('SELECT especie FROM pets WHERE cliente_id=? AND id = ANY(?::int[])', [cliId, ids]) : [];
    if (!pets.length && Array.isArray(b.especies)) pets = b.especies.filter((e) => ['cao', 'gato'].includes(e)).map((e) => ({ especie: e }));
    return Precos.calcularDatas(await c.cfg('planos'), { pets, datas: b.datas, horarios: b.horarios, horas: b.horas });
  };
  app.post('/api/admin/clientes/:id/cuidado/preco', auth, h(async (req, res) => { soAdm(req); res.json(await precoSite(Number(req.params.id), req.body || {})); }));

  // ====================================================================
  // (v5.8.24) ➕ PÔR MAIS DIAS / HORÁRIOS NUM CUIDADO QUE JÁ EXISTE
  //  Ex.: montou só o dia 30, mas o combinado era do dia 30 ao dia 4. Cria só o que falta (não duplica),
  //  mantém quem vai e o local. O valor a mais é opcional: 0 = já está no valor combinado.
  // ====================================================================
  app.post('/api/admin/contratos/:id/mais-dias', auth, h(async (req, res) => {
    soAdm(req); const b = req.body || {};
    const ct = await db.get('SELECT * FROM contratos WHERE id=?', [Number(req.params.id)]); if (!ct) throw erro(404, 'Cuidado não encontrado.');
    // (v5.8.28) cuidado concluído também aceita mais dias (volta a ficar ativo). Cancelado: só se você pedir para reabrir.
    if (ct.status === 'cancelado' && !b.reabrir) throw erro(400, 'Este cuidado foi cancelado. Ponha os dias no cuidado ativo, ou exclua este e monte de novo.');
    const datas = [...new Set((Array.isArray(b.datas) ? b.datas : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))].sort().slice(0, 120);
    const horas = [...new Set((Array.isArray(b.horarios) ? b.horarios : []).filter((x) => /^\d\d:\d\d$/.test(String(x))))].sort().slice(0, 6);
    if (!datas.length || !horas.length) throw erro(400, 'Escolha os dias e os horários.');
    const det = typeof ct.detalhe === 'string' ? JSON.parse(ct.detalhe || '{}') : (ct.detalhe || {});
    const ja = await db.all("SELECT data::text AS data, horario, duracao_min, local FROM visitas WHERE contrato_id=? AND status NOT IN ('cancelada')", [ct.id]);
    const dur = Math.round(Math.max(0.5, Math.min(12, Number(String(b.horas || ((ja[0] && ja[0].duracao_min) || 60) / 60).replace(',', '.')) || 1)) * 60);
    const local = b.local != null ? txt(b.local, 300) : ((ja[0] && ja[0].local) || det.local || '');
    const c1 = b.cuidador_id !== undefined ? (b.cuidador_id ? Number(b.cuidador_id) : null) : ct.cuidador_id, c2 = b.cuidador2_id !== undefined ? (b.cuidador2_id ? Number(b.cuidador2_id) : null) : ct.cuidador2_id;
    const tem = new Set(ja.map((v) => v.data + ' ' + v.horario));
    const novas = []; for (const d of datas) for (const hh of horas) if (!tem.has(d + ' ' + hh)) novas.push({ data: d, hora: hh, minutos: dur });
    if (!novas.length) throw erro(400, 'Esses dias e horários já estão neste cuidado.');
    if (!b.forcar && (c1 || c2)) {
      const pessoas = [c1, c2].filter(Boolean);
      const ex = await db.all(`SELECT v.data::text AS data, v.horario, v.duracao_min, c.nome AS cliente, e.nome AS cuidador FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id IN (v.cuidador_id, v.cuidador2_id)
        WHERE v.data = ANY(?::date[]) AND v.status NOT IN ('cancelada','falta','dispensada') AND v.contrato_id IS DISTINCT FROM ? AND (v.cuidador_id = ANY(?::int[]) OR v.cuidador2_id = ANY(?::int[])) AND e.id = ANY(?::int[])`, [datas, ct.id, pessoas, pessoas, pessoas]);
      const choques = []; for (const n of novas) { const a = mins(n.hora), z = a + dur; for (const v of ex.filter((x) => x.data === n.data)) { const va = mins(v.horario); if (va == null) continue; const vz = va + (Number(v.duracao_min) || 60); if (a < vz + 30 && va < z + 30) choques.push(`${dataBR(n.data)} ${n.hora}: ${String(v.cuidador || '').split(' ')[0]} já está com ${v.cliente} (${v.horario})`); } }
      if (choques.length) { const e = erro(409, 'Tem horário cruzando na escala:\n' + [...new Set(choques)].slice(0, 8).join('\n')); e.extra = { conflitos: [...new Set(choques)] }; throw e; }
    }
    const aMais = b.valor_a_mais == null || b.valor_a_mais === '' ? 0 : num(b.valor_a_mais); if (!(aMais >= 0)) throw erro(400, 'Valor a mais inválido.');
    const cli = await db.get('SELECT id, nome FROM clientes WHERE id=?', [ct.cliente_id]);
    const r = await db.tx(async (t) => {
      for (const a of novas) await t.run("INSERT INTO visitas (contrato_id, cliente_id, data, horario, cuidador_id, cuidador2_id, tipo, duracao_min, local, status) VALUES (?,?,?,?,?,?,'visita',?,?,'agendada')", [ct.id, ct.cliente_id, a.data, a.hora, c1, c2, dur, local]);
      const casa = det.casa || {}; casa.agenda = [...(Array.isArray(casa.agenda) ? casa.agenda : []), ...novas].sort((x, y) => (x.data + x.hora < y.data + y.hora ? -1 : 1)); det.casa = casa;
      const tot = await t.get("SELECT COUNT(*)::int AS n FROM visitas WHERE contrato_id=? AND status NOT IN ('cancelada')", [ct.id]);
      const novoTotal = Math.round((Number(ct.valor_total) + aMais) * 100) / 100;
      await t.run(`UPDATE contratos SET visitas_total=?, valor_total=?, valor_visita=?, detalhe=?, status=CASE WHEN status IN ('cancelado','concluido') THEN 'ativo' ELSE status END WHERE id=?`, [tot.n, novoTotal, tot.n ? Math.round(novoTotal / tot.n * 100) / 100 : 0, JSON.stringify(det), ct.id]);
      // o restante vence no fim do ÚLTIMO horário: com dias a mais, o vencimento anda junto (não fica "atrasado" no meio do cuidado)
      { const ultDia = (await t.get("SELECT MAX(data)::text AS d FROM visitas WHERE contrato_id=? AND status NOT IN ('cancelada')", [ct.id])).d;
        if (ultDia) await t.run("UPDATE pagamentos SET vencimento=? WHERE contrato_id=? AND status='pendente' AND parcela='restante' AND vencimento < ?", [ultDia, ct.id, ultDia]); }
      if (aMais > 0) { const ult = novas[novas.length - 1].data; const p = await t.get('INSERT INTO pagamentos (cliente_id, contrato_id, descricao, valor, vencimento, parcela) VALUES (?,?,?,?,?,?) RETURNING id',
        [ct.cliente_id, ct.id, `Dias a mais · ${novas.length} horário${novas.length > 1 ? 's' : ''} · ${dataBR(novas[0].data)} a ${dataBR(ult)}`, aMais, ult > hojeSP() ? ult : hojeSP(), 'restante']); await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + p.id, p.id]); }
      return { visitas: novas.length, total: tot.n, valor_total: novoTotal };
    });
    const dds = [...new Set(novas.map((n) => n.data))];
    avisar(ct.cliente_id, '🗓️ Mais dias no seu cuidado', `${novas.length} horário${novas.length > 1 ? 's' : ''} a mais: ${dds.length > 1 ? `${dataBR(dds[0])} a ${dataBR(dds[dds.length - 1])}` : dataBR(dds[0])}, às ${horas.join(' e ')}.${aMais > 0 ? ` Valor a mais: ${brl(aMais)} (está em Pagamentos).` : ''}`, '#/area');
    pushEquipe([c1, c2], { titulo: '🗓️ Escala: mais dias com ' + (cli ? cli.nome : 'cliente'), texto: `${novas.length} horário(s) · ${dataBR(dds[0])}${dds.length > 1 ? ' a ' + dataBR(dds[dds.length - 1]) : ''} · ${horas.join(' e ')}`, link: '#/agenda', tag: 'escala-' + ct.id });
    await auditar(req, 'Pôs mais dias num cuidado', `#${ct.id} ${cli ? cli.nome : ''} · ${novas.length} horário(s)${aMais > 0 ? ' · + ' + brl(aMais) : ' · sem valor a mais'}`);
    res.json({ ok: true, ...r });
  }));

  // ====================================================================
  // (v5.8.27) 📲 COBRANÇA PELO WHATSAPP: o resumo do cuidado combinado (dias, horários, valor) + o Pix copia e cola
  //  da próxima cobrança em aberto + o link do site para pagar e mandar o comprovante. Você só toca e envia.
  // ====================================================================
  const faixasDatas = (ds) => { const l = [...new Set(ds)].sort(); const out = []; let a = l[0], b = l[0];
    const prox = (x) => new Date(new Date(x + 'T12:00:00Z').getTime() + 864e5).toISOString().slice(0, 10);
    for (let i = 1; i <= l.length; i++) { if (l[i] && l[i] === prox(b)) { b = l[i]; continue; } out.push(a === b ? dataBR(a).slice(0, 5) : `${dataBR(a).slice(0, 5)} a ${dataBR(b).slice(0, 5)}`); a = b = l[i]; }
    return out.filter(Boolean).join(', '); };
  // (v5.8.27) só CONFERE a agenda de quem você escolheu (não sugere ninguém: quem vai é decisão do Administrador)
  app.post('/api/admin/escala/conferir-pessoa', auth, h(async (req, res) => {
    soAdm(req); const b = req.body || {};
    const pessoas = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Boolean).slice(0, 2);
    const datas = [...new Set((Array.isArray(b.datas) ? b.datas : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))].slice(0, 120);
    const horas = [...new Set((Array.isArray(b.horarios) ? b.horarios : []).filter((x) => /^\d\d:\d\d$/.test(String(x))))].slice(0, 6);
    if (!pessoas.length || !datas.length || !horas.length) return res.json({ choques: [] });
    const dur = Math.round(Math.max(0.5, Math.min(12, Number(String(b.horas || 1).replace(',', '.')) || 1)) * 60);
    const ex = await db.all(`SELECT v.data::text AS data, v.horario, v.duracao_min, c.nome AS cliente, e.nome AS cuidador FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id IN (v.cuidador_id, v.cuidador2_id)
      WHERE v.data = ANY(?::date[]) AND v.status NOT IN ('cancelada','falta','dispensada') AND v.contrato_id IS DISTINCT FROM ? AND (v.cuidador_id = ANY(?::int[]) OR v.cuidador2_id = ANY(?::int[])) AND e.id = ANY(?::int[])`, [datas, b.contrato_id ? Number(b.contrato_id) : null, pessoas, pessoas, pessoas]);
    const ch = []; for (const d of datas) for (const hh of horas) { const a = mins(hh), z = a + dur; for (const v of ex.filter((x) => x.data === d)) { const va = mins(v.horario); if (va == null) continue; const vz = va + (Number(v.duracao_min) || 60); if (a < vz + 30 && va < z + 30) ch.push(`${dataBR(d).slice(0, 5)} às ${hh}: ${String(v.cuidador || '').split(' ')[0]} já está com ${v.cliente} (${LEG[v.horario] || v.horario})`); } }
    res.json({ choques: [...new Set(ch)] });
  }));
  // ====================================================================
  // (v5.8.28) 🗂️ CUIDADOS DO CLIENTE com o resumo de cada um (dias, horários, quem vai, valor, pago e em aberto)
  // ====================================================================
  app.get('/api/admin/clientes/:id/cuidados', auth, h(async (req, res) => {
    adm(req); const cid = Number(req.params.id);
    const cts = await db.all(`SELECT k.id, k.status, k.plano, k.recorrencia, k.inicio::text AS inicio, k.valor_total, k.detalhe, k.criado_em, k.cuidador_id, k.cuidador2_id, k.pets,
        e1.nome AS c1, e2.nome AS c2 FROM contratos k LEFT JOIN equipe e1 ON e1.id=k.cuidador_id LEFT JOIN equipe e2 ON e2.id=k.cuidador2_id WHERE k.cliente_id=? ORDER BY k.id DESC`, [cid]);
    const ids = cts.map((k) => k.id);
    const vs = ids.length ? await db.all("SELECT contrato_id, data::text AS data, horario, status FROM visitas WHERE contrato_id = ANY(?::int[])", [ids]) : [];
    const pg = ids.length ? await db.all("SELECT contrato_id, valor, status FROM pagamentos WHERE contrato_id = ANY(?::int[])", [ids]) : [];
    res.json(cts.map((k) => { const v = vs.filter((x) => x.contrato_id === k.id); const vivos = v.filter((x) => x.status !== 'cancelada'); const ds = [...new Set(vivos.map((x) => x.data))].sort();
      const p = pg.filter((x) => x.contrato_id === k.id); const soma = (f) => Math.round(p.filter(f).reduce((a, x) => a + Number(x.valor), 0) * 100) / 100;
      const det = typeof k.detalhe === 'string' ? JSON.parse(k.detalhe || '{}') : (k.detalhe || {});
      return { id: k.id, status: k.status, nome: (det.plano && det.plano.nome) || (k.plano === 'casa' ? 'Cuidado em casa' : k.plano), pelo_painel: !!det.pelo_painel, inicio: k.inicio, valor_total: Number(k.valor_total),
        dias: ds.length, de: ds[0] || null, ate: ds[ds.length - 1] || null, horarios: [...new Set(vivos.map((x) => LEG[x.horario] || x.horario))].sort(), visitas: vivos.length,
        feitas: v.filter((x) => x.status === 'feita').length, faltam: v.filter((x) => ['agendada', 'em_andamento'].includes(x.status)).length,
        quem: [k.c1, k.c2].filter(Boolean).map((n) => String(n).split(' ')[0]), cuidador_id: k.cuidador_id, cuidador2_id: k.cuidador2_id, pets: k.pets,
        pago: soma((x) => x.status === 'pago'), aberto: soma((x) => ['pendente', 'atrasado', 'em_analise'].includes(x.status)) }; }));
  }));

  // ====================================================================
  // (v5.8.28) 🗑️ EXCLUIR DE VEZ um cuidado feito por engano: some do painel, da área do cliente, da escala de quem ia e do financeiro.
  //  Só o perfil Administrador. Se já teve horário feito ou pagamento recebido, pede confirmação a mais (vai junto).
  // ====================================================================
  app.delete('/api/admin/contratos/:id', auth, h(async (req, res) => {
    soAdm(req); const id = Number(req.params.id); const forcar = String(req.query.forcar || (req.body || {}).forcar || '') === '1' || (req.body || {}).forcar === true;
    const ct = await db.get('SELECT k.*, c.nome FROM contratos k JOIN clientes c ON c.id=k.cliente_id WHERE k.id=?', [id]); if (!ct) throw erro(404, 'Cuidado não encontrado (talvez já tenha sido excluído).');
    const feitas = Number((await db.get("SELECT COUNT(*) AS n FROM visitas WHERE contrato_id=? AND status IN ('feita','em_andamento')", [id])).n);
    const pago = Number((await db.get("SELECT COALESCE(SUM(valor),0) AS v FROM pagamentos WHERE contrato_id=? AND status='pago'", [id])).v);
    if ((feitas || pago > 0) && !forcar) { const e = erro(409, `Este cuidado já tem ${feitas ? `${feitas} horário(s) feito(s)` : ''}${feitas && pago > 0 ? ' e ' : ''}${pago > 0 ? `${brl(pago)} recebido(s)` : ''}. Excluindo, isso some do histórico e do financeiro também.`); e.extra = { feitas, pago }; throw e; }
    const r = await db.tx(async (t) => {
      const vids = (await t.all('SELECT id FROM visitas WHERE contrato_id=?', [id])).map((x) => x.id);
      if (vids.length) { await t.run('DELETE FROM avaliacoes WHERE visita_id = ANY(?::int[])', [vids]); await t.run('UPDATE diario SET visita_id=NULL WHERE visita_id = ANY(?::int[])', [vids]); }
      const np = (await t.all('DELETE FROM pagamentos WHERE contrato_id=? RETURNING id', [id])).length;
      await t.run('DELETE FROM visitas WHERE contrato_id=?', [id]); await t.run('DELETE FROM contratos WHERE id=?', [id]);
      return { visitas: vids.length, pagamentos: np };
    });
    pushEquipe([ct.cuidador_id, ct.cuidador2_id], { titulo: '🗑️ Escala removida: ' + ct.nome, texto: `O cuidado #${id} foi excluído pelo Administrador. Os horários saíram da sua agenda.`, link: '#/agenda', tag: 'escala-' + id }).catch(() => {});
    await auditar(req, 'Excluiu um cuidado de vez', `#${id} ${ct.nome} · ${brl(ct.valor_total)} · ${r.visitas} horário(s) · ${r.pagamentos} cobrança(s)${feitas ? ` · ${feitas} feito(s)` : ''}${pago > 0 ? ` · ${brl(pago)} recebido` : ''}`);
    res.json({ ok: true, ...r });
  }));

  app.get('/api/admin/contratos/:id/cobranca-zap', auth, h(async (req, res) => {
    soAdm(req);
    const ct = await db.get('SELECT ct.*, c.nome, c.telefone FROM contratos ct JOIN clientes c ON c.id=ct.cliente_id WHERE ct.id=?', [Number(req.params.id)]); if (!ct) throw erro(404, 'Cuidado não encontrado.');
    const vs = await db.all("SELECT data::text AS data, horario FROM visitas WHERE contrato_id=? AND status NOT IN ('cancelada') ORDER BY data, horario", [ct.id]);
    const pags = await db.all("SELECT id, descricao, valor, vencimento::text AS vencimento, status, parcela, txid FROM pagamentos WHERE contrato_id=? AND status <> 'cancelado' ORDER BY id", [ct.id]);
    const pago = pags.filter((p) => p.status === 'pago').reduce((a, p) => a + Number(p.valor), 0);
    const aberto = pags.filter((p) => ['pendente', 'atrasado'].includes(p.status)); const prox = aberto[0] || null;
    const conf = await c.cfg('pix'); const copia = prox && conf && conf.chave ? Pix.gerar(prox.valor, prox.txid || ('PET' + prox.id), conf) : null;
    const G = (await c.cfg('geral')) || {}; const u0 = String(G.site_url || '').trim(); const site = /^https:\/\/[^\s<>"']+$/i.test(u0) ? u0.replace(/\/$/, '') : '';
    const horas = [...new Set(vs.map((v) => v.horario))].sort();
    const nome = String(ct.nome || '').trim().split(/\s+/)[0] || '';
    const linhas = [`Olá${nome ? ', ' + nome : ''}! 🐾 Aqui está o resumo do cuidado combinado:`, '',
      `📅 Dias: ${faixasDatas(vs.map((v) => v.data)) || '—'} (${[...new Set(vs.map((v) => v.data))].length} dia${[...new Set(vs.map((v) => v.data))].length === 1 ? '' : 's'})`,
      `⏰ Horários: ${horas.join(' e ') || '—'}`, `💰 Valor combinado: ${brl(ct.valor_total)}`];
    if (pago > 0) linhas.push(`✅ Já recebido: ${brl(pago)}`);
    if (prox) { linhas.push('', `👉 Para pagar agora: ${brl(prox.valor)}${prox.parcela === 'entrada' ? ' (entrada)' : prox.parcela === 'restante' ? ' (restante)' : ''}${prox.vencimento ? ` · até ${dataBR(prox.vencimento)}` : ''}`);
      if (copia) linhas.push('', 'Pix copia e cola:', copia); }
    else if (pags.length && !aberto.length) linhas.push('', 'Tudo pago ✅ Obrigado!');
    if (site) linhas.push('', `No site você vê todos os dias e horários, paga e manda o comprovante: ${site}/#/area`);
    linhas.push('', 'Qualquer dúvida, é só chamar aqui. 💛');
    res.json({ telefone: ct.telefone || '', texto: linhas.join('\n'), pix: copia, aberto: prox ? Number(prox.valor) : 0 });
  }));

  // ====================================================================
  // (v5.8.17) ✏️ EDITAR UM HORÁRIO DA ESCALA (Administrador)
  //  Muda dia, hora, duração, local e quem vai; e acerta o ponto quando a pessoa chegou mas não conseguiu bater
  //  (sem internet, celular descarregado…). Quem vai e o cliente recebem o aviso na hora.
  // ====================================================================
  const HM = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const LEG = { manha: '08:00', tarde: '13:00', noite: '18:00' };
  const instante = (data, hm) => `${data}T${hm}:00-03:00`;
  const horaSP = (t) => { if (!t) return null; const d = new Date(new Date(t).getTime() - 3 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
  // (v5.8.33) a edição virou uma função: serve o ✏️ de um horário, a mudança em vários de uma vez e o "aceitar" do pedido do cliente
  async function editarVisita(req, id, b, op = {}) {
    if (!b) b = {};
    const v = await db.get('SELECT v.*, v.data::text AS data, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id=?', [id]); if (!v) throw erro(404, 'Horário não encontrado.');
    const o = {};
    if (b.data !== undefined) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.data))) throw erro(400, 'Dia inválido.'); o.data = b.data; }
    if (b.horario !== undefined) { if (!HM.test(String(b.horario))) throw erro(400, 'Horário inválido.'); o.horario = b.horario; }
    if (b.horas !== undefined) o.duracao_min = Math.round(Math.max(0.5, Math.min(12, Number(String(b.horas).replace(',', '.')) || 1)) * 60);
    if (b.local !== undefined) o.local = txt(b.local, 300) || null;
    for (const k of ['cuidador_id', 'cuidador2_id']) if (b[k] !== undefined) { const n = b[k] ? Number(b[k]) : null; if (n && !(await db.get('SELECT 1 AS x FROM equipe WHERE id=? AND ativo', [n]))) throw erro(400, 'Pessoa da equipe não encontrada.'); o[k] = n; }
    if (b.status !== undefined) { if (!['agendada', 'em_andamento', 'feita', 'falta', 'cancelada', 'dispensada'].includes(b.status)) throw erro(400, 'Situação inválida.'); o.status = b.status;
      if (b.status === 'dispensada' && v.status !== 'dispensada') o.ponto_obs = 'Dispensado pelo cliente (já pago, o valor não muda)'; }
    if (b.recado !== undefined) o.recado = txt(b.recado, 1000) || null;
    const dia = o.data || v.data; let ajustou = false;
    // ponto acertado à mão
    if (b.entrada !== undefined) { if (b.entrada && !HM.test(String(b.entrada))) throw erro(400, 'Hora de chegada inválida.'); o.checkin_em = b.entrada ? instante(dia, b.entrada) : null; ajustou = true; }
    if (b.saida !== undefined) { if (b.saida && !HM.test(String(b.saida))) throw erro(400, 'Hora de saída inválida.'); o.checkout_em = b.saida ? instante(dia, b.saida) : null; ajustou = true; }
    if (ajustou) {
      const en = 'checkin_em' in o ? o.checkin_em : v.checkin_em, sa = 'checkout_em' in o ? o.checkout_em : v.checkout_em;
      if (sa && !en) throw erro(400, 'Coloque também a hora em que chegou.');
      if (en && sa && new Date(sa) <= new Date(en)) throw erro(400, 'A saída tem que ser depois da chegada.');
      if (o.status === undefined) o.status = sa ? 'feita' : en ? 'em_andamento' : (['feita', 'em_andamento'].includes(v.status) ? 'agendada' : v.status);
      const motivo = txt(b.motivo, 200) || 'sem internet no local';
      o.ponto_obs = `Ponto acertado pelo Administrador (${motivo})`; o.ponto_ajustado = true;
    }
    const ks = Object.keys(o); if (!ks.length) return { ok: true, nada: true };
    // conflito: mesmo dia, mesma pessoa, horário que se cruza (pode marcar mesmo assim)
    const hNovo = o.horario || LEG[v.horario] || v.horario, durN = o.duracao_min || Number(v.duracao_min) || 60;
    const quem = [('cuidador_id' in o ? o.cuidador_id : v.cuidador_id), ('cuidador2_id' in o ? o.cuidador2_id : v.cuidador2_id)].filter(Boolean);
    if (!b.forcar && quem.length && (o.data || o.horario || o.duracao_min || 'cuidador_id' in o || 'cuidador2_id' in o) && !['cancelada', 'dispensada'].includes(o.status || v.status)) {
      const ex = await db.all(`SELECT v.id, v.horario, v.duracao_min, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.data=? AND v.id<>? AND v.status NOT IN ('cancelada','falta') AND (v.cuidador_id = ANY(?::int[]) OR v.cuidador2_id = ANY(?::int[]))`, [dia, id, quem, quem]);
      const a = mins(hNovo), z = a + durN; const ch = ex.filter((x) => { const va = mins(x.horario); return va != null && a < va + (Number(x.duracao_min) || 60) + 30 && va < z + 30; });
      if (ch.length) throw erro(409, 'Tem horário cruzando na escala:\n' + ch.map((x) => `${dataBR(dia)}: já está com ${x.cliente} (${LEG[x.horario] || x.horario})`).join('\n'));
    }
    await db.run(`UPDATE visitas SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=?`, [...ks.map((k) => o[k]), id]);
    // avisos: quem vai (antes e depois) e o cliente quando muda dia, hora, pessoa ou é cancelado
    const mudouAgenda = (o.data && o.data !== v.data) || (o.horario && o.horario !== v.horario) || (o.duracao_min && o.duracao_min !== Number(v.duracao_min));
    const mudouPessoa = ('cuidador_id' in o && o.cuidador_id !== v.cuidador_id) || ('cuidador2_id' in o && o.cuidador2_id !== v.cuidador2_id);
    const quando = `${dataBR(dia)} às ${hNovo}`;
    if (o.status === 'dispensada' && v.status !== 'dispensada') await avisoDispensa(v);
    else if (o.status === 'cancelada' && v.status !== 'cancelada') {
      avisar(v.cliente_id, '❌ Horário cancelado', `O horário de ${dataBR(v.data)} às ${LEG[v.horario] || v.horario} foi cancelado. Qualquer dúvida, fale com a gente.`, '#/area');
      pushEquipe([v.cuidador_id, v.cuidador2_id], { titulo: '❌ Saiu da sua escala: ' + v.cliente, texto: `${dataBR(v.data)} às ${LEG[v.horario] || v.horario}`, link: '#/agenda', tag: 'visita-' + id });
    } else if (mudouAgenda || mudouPessoa || 'local' in o) {
      if (mudouAgenda && !op.semAvisoCliente) avisar(v.cliente_id, '🗓️ Horário atualizado', `Seu cuidado agora é ${quando}${o.duracao_min ? ` (${String(durN / 60).replace('.', ',')}h)` : ''}.`, '#/area');
      else if (mudouPessoa && !op.semAvisoCliente) avisar(v.cliente_id, '🐾 Escala atualizada', `O cuidado de ${quando} está confirmado.`, '#/area');
      const saiu = [v.cuidador_id, v.cuidador2_id].filter((x) => x && !quem.includes(x));
      if (saiu.length && !op.semAvisoEquipe) pushEquipe(saiu, { titulo: '↩️ Saiu da sua escala: ' + v.cliente, texto: `${dataBR(v.data)} às ${LEG[v.horario] || v.horario}`, link: '#/agenda', tag: 'visita-' + id });
      if (quem.length && !op.semAvisoEquipe) pushEquipe(quem, { titulo: (mudouPessoa ? '🗓️ Escala nova: ' : '✏️ Escala mudou: ') + v.cliente, texto: `${quando}${(o.local || v.local) ? ' · ' + (o.local || v.local) : ''}`, link: '#/agenda', tag: 'visita-' + id });
    }
    await auditar(req, op.auditoria || 'Editou um horário da escala', `#${id} ${v.cliente} · ${ks.join(', ')}`);
    const nv = await db.get('SELECT v.*, v.data::text AS data FROM visitas v WHERE v.id=?', [id]);
    return { ok: true, visita: { ...nv, entrada: horaSP(nv.checkin_em), saida: horaSP(nv.checkout_em) } };
  }
  c.editarVisita = editarVisita;
  app.put('/api/admin/escala/visitas/:id', auth, h(async (req, res) => {
    adm(req); res.json(await editarVisita(req, Number(req.params.id), req.body || {}));
  }));

  // (v5.8.33) 🟢🔴 o Administrador bate o ponto AGORA por quem está na casa (sem internet, celular sem bateria…)
  //  Vale igual ao ponto normal: o cliente recebe "chegou" / "saiu" e fica marcado "batido pelo Administrador".
  app.post('/api/admin/escala/visitas/:id/ponto-agora', auth, h(async (req, res) => {
    soAdm(req); const id = Number(req.params.id); const tipo = (req.body || {}).tipo;
    const v = await db.get('SELECT v.*, v.data::text AS data, c.nome AS cliente, e.nome AS cuidador FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id WHERE v.id=?', [id]);
    if (!v) throw erro(404, 'Horário não encontrado.');
    const agora = horaSP(new Date()); const nome = String(v.cuidador || 'A equipe').split(' ')[0];
    if (tipo === 'entrada') {
      if (v.checkin_em) throw erro(400, `A entrada já foi batida às ${horaSP(v.checkin_em)}.`);
      if (!['agendada', 'em_andamento'].includes(v.status)) throw erro(400, 'Esse horário não está marcado para hoje.');
      if (v.data !== hojeSP()) throw erro(400, 'Só dá para bater a entrada de um horário de hoje. Para outro dia, use ✏️ Mudar horário › Ponto.');
      await db.run("UPDATE visitas SET status='em_andamento', checkin_em=NOW(), ponto_ajustado=TRUE, ponto_obs=? WHERE id=?", [`Entrada batida pelo Administrador às ${agora} (ajuda à distância)`, id]);
      avisar(v.cliente_id, `🟢 ${nome} chegou`, `Ponto de entrada às ${agora}.`, '#/area');
      pushEquipe([v.cuidador_id, v.cuidador2_id], { titulo: '🟢 Sua entrada foi batida', texto: `${v.cliente}: o Administrador bateu a sua entrada às ${agora}.`, link: '#/visitas', tag: 'visita-' + id });
    } else if (tipo === 'saida') {
      if (!v.checkin_em) throw erro(400, 'Bata a entrada primeiro.');
      if (v.checkout_em) throw erro(400, `A saída já foi batida às ${horaSP(v.checkout_em)}.`);
      await db.run("UPDATE visitas SET status='feita', checkout_em=NOW(), ponto_ajustado=TRUE, ponto_obs=? WHERE id=?", [`${v.ponto_obs ? v.ponto_obs + ' · ' : ''}Saída batida pelo Administrador às ${agora} (ajuda à distância)`.slice(0, 300), id]);
      const dur = Math.max(1, Math.round((Date.now() - new Date(v.checkin_em).getTime()) / 60000));
      avisar(v.cliente_id, `🔴 ${nome} saiu`, `Ponto de saída às ${agora}. Ficou ${dur >= 60 ? Math.floor(dur / 60) + 'h' + (dur % 60 ? String(dur % 60).padStart(2, '0') : '') : dur + ' min'} com o seu pet.`, '#/area');
      pushEquipe([v.cuidador_id, v.cuidador2_id], { titulo: '🔴 Sua saída foi batida', texto: `${v.cliente}: o Administrador bateu a sua saída às ${agora}.`, link: '#/visitas', tag: 'visita-' + id });
    } else throw erro(400, 'Escolha entrada ou saída.');
    await auditar(req, tipo === 'entrada' ? 'Bateu a entrada por quem está na casa' : 'Bateu a saída por quem está na casa', `#${id} ${v.cliente} · ${agora}`);
    res.json({ ok: true, hora: agora });
  }));

  // ====================================================================
  // (v5.8.33) 🔎 ESCALAS DE UM CLIENTE + MUDAR VÁRIOS HORÁRIOS DE UMA VEZ
  //  Acha tudo o que está marcado para o cliente (de hoje em diante) e muda a hora, as horas ou quem vai
  //  em todos os marcados. O cliente recebe UM aviso só; quem vai recebe um resumo.
  // ====================================================================
  app.get('/api/admin/escala/cliente/:id', auth, h(async (req, res) => {
    adm(req); const cid = Number(req.params.id);
    const cli = await db.get('SELECT id, nome, foto, telefone, bairro FROM clientes WHERE id=?', [cid]); if (!cli) throw erro(404, 'Cliente não encontrado.');
    const l = await db.all(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.status, v.cuidador_id, v.cuidador2_id, v.local, v.contrato_id, e.nome AS cuidador, e2.nome AS cuidador2,
        (SELECT json_build_object('id', ph.id, 'data', ph.data_nova::text, 'horario', ph.hora_nova, 'recado', ph.recado) FROM pedidos_horario ph WHERE ph.visita_id=v.id AND ph.situacao='aberto' ORDER BY ph.id DESC LIMIT 1) AS pedido
      FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id
      WHERE v.cliente_id=? AND v.data >= ?::date AND v.data <= ?::date + 180 AND v.status IN ('agendada','em_andamento')
      ORDER BY v.data, CASE v.horario WHEN 'manha' THEN '08:00' WHEN 'tarde' THEN '13:00' WHEN 'noite' THEN '18:00' ELSE v.horario END`, [cid, hojeSP(), hojeSP()]);
    res.json({ cliente: cli, visitas: l.map((v) => ({ ...v, horario: LEG[v.horario] || v.horario })) });
  }));
  app.post('/api/admin/escala/lote', auth, h(async (req, res) => {
    adm(req); const b = req.body || {};
    const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Boolean))].slice(0, 200); if (!ids.length) throw erro(400, 'Marque os horários que vão mudar.');
    const corpo = {};
    if (b.horario) { if (!HM.test(String(b.horario))) throw erro(400, 'Horário inválido.'); corpo.horario = b.horario; }
    if (b.horas) corpo.horas = b.horas;
    if (b.cuidador_id !== undefined && b.cuidador_id !== '') corpo.cuidador_id = b.cuidador_id ? Number(b.cuidador_id) : null;
    if (b.cuidador2_id !== undefined && b.cuidador2_id !== '') corpo.cuidador2_id = b.cuidador2_id ? Number(b.cuidador2_id) : null;
    if (!Object.keys(corpo).length) throw erro(400, 'Escolha o que vai mudar (hora, horas ou quem vai).');
    const vs = await db.all('SELECT v.id, v.cliente_id, v.data::text AS data, v.status, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id = ANY(?::int[]) ORDER BY v.data', [ids]);
    if (vs.length !== ids.length) throw erro(404, 'Algum horário não foi encontrado. Atualize a tela.');
    if (vs.some((v) => !['agendada', 'em_andamento'].includes(v.status))) throw erro(400, 'Só dá para mudar horários que ainda vão acontecer.');
    // confere cruzamento antes de mudar qualquer um (tudo ou nada)
    if (!b.forcar) {
      const cruz = [];
      for (const v of vs) { try { await conferirCruzamento(v.id, corpo); } catch (e) { if (e.status === 409) cruz.push(e.message.replace(/^Tem horário cruzando na escala:\n/, '')); else throw e; } }
      if (cruz.length) throw erro(409, 'Tem horário cruzando na escala:\n' + cruz.slice(0, 8).join('\n') + (cruz.length > 8 ? `\n… e mais ${cruz.length - 8}` : ''));
    }
    for (const v of vs) await editarVisita(req, v.id, { ...corpo, forcar: true }, { semAvisoCliente: true, semAvisoEquipe: true, auditoria: 'Mudou horários em lote' });
    // um aviso só para o cliente e um resumo para quem vai
    const porCli = {}; for (const v of vs) (porCli[v.cliente_id] = porCli[v.cliente_id] || []).push(v);
    const nh = corpo.horario ? ` às ${corpo.horario}` : '';
    for (const [cid, l] of Object.entries(porCli)) {
      const dias = l.map((v) => dataBR(v.data).slice(0, 5)); const txtDias = dias.length > 6 ? `${dias.slice(0, 6).join(', ')} e mais ${dias.length - 6}` : dias.join(', ');
      avisar(Number(cid), '🗓️ Horários atualizados', `${l.length} horário${l.length > 1 ? 's' : ''} do seu cuidado mudou${l.length > 1 ? 'aram' : ''}${nh}: ${txtDias}.`, '#/area');
    }
    const quem = [...new Set((await db.all('SELECT cuidador_id, cuidador2_id FROM visitas WHERE id = ANY(?::int[])', [ids])).flatMap((x) => [x.cuidador_id, x.cuidador2_id]).filter(Boolean))];
    if (quem.length) pushEquipe(quem, { titulo: '✏️ Escala mudou: ' + vs[0].cliente, texto: `${vs.length} horário${vs.length > 1 ? 's' : ''}${nh} (de ${dataBR(vs[0].data).slice(0, 5)} a ${dataBR(vs[vs.length - 1].data).slice(0, 5)})`, link: '#/agenda', tag: 'lote-' + ids[0] });
    res.json({ ok: true, mudados: vs.length });
  }));
  // checa cruzamento sem gravar (mesma regra do ✏️)
  async function conferirCruzamento(id, b) {
    const v = await db.get('SELECT v.*, v.data::text AS data FROM visitas v WHERE v.id=?', [id]); if (!v) return;
    const dia = b.data || v.data, hNovo = b.horario || LEG[v.horario] || v.horario;
    const durN = b.horas ? Math.round(Math.max(0.5, Math.min(12, Number(String(b.horas).replace(',', '.')) || 1)) * 60) : Number(v.duracao_min) || 60;
    const quem = [('cuidador_id' in b ? b.cuidador_id : v.cuidador_id), ('cuidador2_id' in b ? b.cuidador2_id : v.cuidador2_id)].filter(Boolean);
    if (!quem.length) return;
    const ex = await db.all(`SELECT v.id, v.horario, v.duracao_min, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.data=? AND v.id<>? AND v.status NOT IN ('cancelada','falta','dispensada') AND (v.cuidador_id = ANY(?::int[]) OR v.cuidador2_id = ANY(?::int[]))`, [dia, id, quem, quem]);
    const a = mins(hNovo), z = a + durN; const ch = ex.filter((x) => { const va = mins(x.horario); return va != null && a < va + (Number(x.duracao_min) || 60) + 30 && va < z + 30; });
    if (ch.length) throw erro(409, 'Tem horário cruzando na escala:\n' + ch.map((x) => `${dataBR(dia)}: já está com ${x.cliente} (${LEG[x.horario] || x.horario})`).join('\n'));
  }

  // ====================================================================
  // (v5.8.33) 🔁 O CLIENTE PEDE OUTRO HORÁRIO (pelo site) → o Administrador aceita ou recusa com um toque
  //  Aceitar muda a escala com a mesma regra do ✏️ (confere cruzamento e avisa quem vai e o cliente).
  //  Pedido com menos de 2 horas do horário: o site pede para falar no WhatsApp.
  // ====================================================================
  db.run(`CREATE TABLE IF NOT EXISTS pedidos_horario (id SERIAL PRIMARY KEY, visita_id INTEGER NOT NULL, cliente_id INTEGER NOT NULL, data_nova DATE NOT NULL, hora_nova TEXT NOT NULL,
    recado TEXT, situacao TEXT NOT NULL DEFAULT 'aberto', resposta TEXT, por TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), resolvido_em TIMESTAMPTZ)`).catch(() => {});
  const inicioVisita = (v) => new Date(`${v.data}T${LEG[v.horario] || v.horario}:00-03:00`);
  app.post('/api/cliente/visitas/:id/pedir-horario', autenticar('cliente'), h(async (req, res) => {
    const b = req.body || {}; const id = Number(req.params.id);
    const v = await db.get('SELECT v.*, v.data::text AS data, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id=? AND v.cliente_id=?', [id, req.usuario.id]); if (!v) throw erro(404, 'Horário não encontrado.');
    if (v.status !== 'agendada') throw erro(400, 'Esse horário não pode mais ser mudado por aqui.');
    if (inicioVisita(v).getTime() - Date.now() < 2 * 3600e3) throw erro(400, 'Falta menos de 2 horas para esse horário. Para mudar agora, fale com a gente pelo WhatsApp.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.data || ''))) throw erro(400, 'Escolha o novo dia.');
    if (!HM.test(String(b.horario || ''))) throw erro(400, 'Escolha o novo horário.');
    if (b.data < hojeSP()) throw erro(400, 'Escolha um dia de hoje em diante.');
    if (new Date(`${b.data}T${b.horario}:00-03:00`).getTime() - Date.now() < 2 * 3600e3) throw erro(400, 'O novo horário precisa ser daqui a pelo menos 2 horas.');
    if (b.data === v.data && b.horario === (LEG[v.horario] || v.horario)) throw erro(400, 'É o mesmo dia e horário de agora.');
    await db.run("UPDATE pedidos_horario SET situacao='substituido', resolvido_em=NOW() WHERE visita_id=? AND situacao='aberto'", [id]);
    const r = await db.get('INSERT INTO pedidos_horario (visita_id, cliente_id, data_nova, hora_nova, recado) VALUES (?,?,?,?,?) RETURNING id', [id, req.usuario.id, b.data, b.horario, txt(b.recado, 300) || null]);
    if (c.avisarAdmin) c.avisarAdmin('pedido', '🔁 Cliente pediu outro horário', `${v.cliente}: de ${dataBR(v.data)} às ${LEG[v.horario] || v.horario} para ${dataBR(b.data)} às ${b.horario}. Aceite ou recuse em Montar escala.`).catch(() => {});
    await auditar(req, 'Pediu outro horário', `${dataBR(v.data)} ${LEG[v.horario] || v.horario} → ${dataBR(b.data)} ${b.horario}`);
    res.json({ ok: true, id: r.id });
  }));
  app.post('/api/cliente/pedidos-horario/:id/desistir', autenticar('cliente'), h(async (req, res) => {
    const r = await db.run("UPDATE pedidos_horario SET situacao='desistiu', resolvido_em=NOW() WHERE id=? AND cliente_id=? AND situacao='aberto'", [Number(req.params.id), req.usuario.id]);
    res.json({ ok: true, mudou: !!(r && (r.changes || r.rowCount)) });
  }));
  app.get('/api/admin/escala/pedidos-horario', auth, h(async (req, res) => {
    adm(req);
    const l = await db.all(`SELECT ph.id, ph.visita_id, ph.data_nova::text AS data_nova, ph.hora_nova, ph.recado, ph.criado_em, v.data::text AS data, v.horario, v.duracao_min, v.status,
        c.id AS cliente_id, c.nome AS cliente, c.foto AS cliente_foto, c.telefone, e.nome AS cuidador
      FROM pedidos_horario ph JOIN visitas v ON v.id=ph.visita_id JOIN clientes c ON c.id=ph.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id
      WHERE ph.situacao='aberto' ORDER BY ph.id`);
    // horário que já passou ou saiu da escala: o pedido perde o sentido
    const vale = []; for (const p of l) { if (p.status !== 'agendada' || inicioVisita(p) < new Date()) await db.run("UPDATE pedidos_horario SET situacao='vencido', resolvido_em=NOW() WHERE id=?", [p.id]); else vale.push({ ...p, horario: LEG[p.horario] || p.horario }); }
    res.json(vale);
  }));
  app.post('/api/admin/escala/pedidos-horario/:id/:acao', auth, h(async (req, res) => {
    adm(req); const b = req.body || {}; const acao = req.params.acao;
    const p = await db.get("SELECT ph.*, ph.data_nova::text AS data_nova, v.data::text AS data, v.horario FROM pedidos_horario ph JOIN visitas v ON v.id=ph.visita_id WHERE ph.id=? AND ph.situacao='aberto'", [Number(req.params.id)]);
    if (!p) throw erro(404, 'Esse pedido já foi resolvido.');
    const por = (req.usuario && req.usuario.nome) || '';
    if (acao === 'aceitar') {
      await editarVisita(req, p.visita_id, { data: p.data_nova, horario: p.hora_nova, forcar: !!b.forcar }, { auditoria: 'Aceitou o pedido de outro horário' });
      await db.run("UPDATE pedidos_horario SET situacao='aceito', por=?, resolvido_em=NOW() WHERE id=?", [por, p.id]);
    } else if (acao === 'recusar') {
      const mot = txt(b.motivo, 300) || 'Não temos esse horário livre.';
      await db.run("UPDATE pedidos_horario SET situacao='recusado', resposta=?, por=?, resolvido_em=NOW() WHERE id=?", [mot, por, p.id]);
      avisar(p.cliente_id, '🔁 Sobre o seu pedido de horário', `Não deu para mudar para ${dataBR(p.data_nova)} às ${p.hora_nova}: ${mot} O horário de ${dataBR(p.data)} às ${LEG[p.horario] || p.horario} continua. Quer outro? Peça de novo ou fale com a gente.`, '#/area');
      await auditar(req, 'Recusou o pedido de outro horário', mot);
    } else throw erro(400, 'Ação inválida.');
    res.json({ ok: true });
  }));

  // ====================================================================
  // (v5.8.18) 🙅 HORÁRIO DISPENSADO PELO CLIENTE
  //  O cliente pagou os 2 horários, mas pediu para não irmos num deles: a escolha é dele, o valor não muda.
  //  O horário sai da frente de quem trabalha, libera a agenda e fica no histórico como "Dispensado pelo cliente".
  // ====================================================================
  async function avisoDispensa(v, quem) {
    const h0 = LEG[v.horario] || v.horario;
    avisar(v.cliente_id, '👍 Combinado', `O horário de ${dataBR(v.data)} às ${h0} fica dispensado, como você pediu. O valor do cuidado não muda.`, '#/area');
    pushEquipe([v.cuidador_id, v.cuidador2_id].filter((x) => x && Number(x) !== Number(quem)), { titulo: '🙅 Não precisa ir: ' + v.cliente, texto: `O cliente dispensou ${dataBR(v.data)} às ${h0} (valor mantido).`, link: '#/visitas', tag: 'visita-' + v.id });
    if (quem && c.avisarAdmin) c.avisarAdmin('pedido', '🙅 Horário dispensado pelo cliente', `${v.cliente} · ${dataBR(v.data)} às ${h0} (valor mantido).`);
  }
  app.post('/api/admin/escala/visitas/:id/dispensar', auth, h(async (req, res) => {
    const id = Number(req.params.id);
    const v = await db.get('SELECT v.*, v.data::text AS data, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id=?', [id]); if (!v) throw erro(404, 'Horário não encontrado.');
    const meu = [v.cuidador_id, v.cuidador2_id].map(Number).includes(Number(req.usuario.id));
    if (!meu && !(req.usuario.papel === 'dono')) throw erro(403, 'Este horário é de outra pessoa da equipe.');
    if (v.status !== 'agendada') throw erro(400, v.status === 'dispensada' ? 'Este horário já está dispensado.' : 'Só dá para dispensar um horário que ainda não começou.');
    await db.run("UPDATE visitas SET status='dispensada', ponto_obs=? WHERE id=?", [`Dispensado pelo cliente (já pago, o valor não muda) · registrado por ${String(req.usuario.nome || '').split(' ')[0]}`, id]);
    await avisoDispensa(v, req.usuario.id);
    await auditar(req, 'Horário dispensado pelo cliente', `#${id} ${v.cliente} · ${dataBR(v.data)} ${LEG[v.horario] || v.horario}`);
    res.json({ ok: true });
  }));

  // (v5.8.27) 🙅 o PRÓPRIO CLIENTE dispensa um horário do dia (o 2º é opcional dele): precisa ficar pelo menos 1 horário no dia,
  //  com 2 horas de antecedência. O valor não muda; quem ia recebe o aviso e o horário sai da frente.
  app.post('/api/cliente/visitas/:id/dispensar', autenticar('cliente'), h(async (req, res) => {
    const id = Number(req.params.id);
    const v = await db.get('SELECT v.*, v.data::text AS data, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id=? AND v.cliente_id=?', [id, req.usuario.id]); if (!v) throw erro(404, 'Horário não encontrado.');
    if (v.status !== 'agendada') throw erro(400, v.status === 'dispensada' ? 'Este horário já está dispensado.' : 'Só dá para dispensar um horário que ainda não começou.');
    const ini = new Date(instante(v.data, LEG[v.horario] || v.horario)).getTime(); if (!(ini - Date.now() >= 2 * 3600e3)) throw erro(400, 'Falta menos de 2 horas para este horário. Para mudar, chame no WhatsApp.');
    const irmas = await db.get("SELECT COUNT(*)::int AS n FROM visitas WHERE cliente_id=? AND data=? AND id<>? AND status NOT IN ('cancelada','dispensada','falta')", [req.usuario.id, v.data, id]);
    if (!irmas.n) throw erro(400, 'Fica pelo menos 1 horário por dia. Para tirar o dia inteiro, chame no WhatsApp.');
    await db.run("UPDATE visitas SET status='dispensada', ponto_obs=? WHERE id=?", ['Dispensado pelo cliente pelo site (já pago, o valor não muda)', id]);
    await avisoDispensa(v, null).catch(() => {});
    await auditar(req, 'Cliente dispensou um horário', `#${id} ${v.cliente} · ${dataBR(v.data)} ${LEG[v.horario] || v.horario}`);
    res.json({ ok: true });
  }));

  // ====================================================================
  // (v5.8.18) 📚 ESCALAS FEITAS (histórico)
  //  O que já terminou (feita, dispensada pelo cliente, não aconteceu) sai da frente e fica aqui, com fotos, recado e ponto.
  //  Perfil de trabalho: só o dele. Administrador: de todo mundo (com filtro por pessoa).
  // ====================================================================
  app.get('/api/admin/escala/feitas', auth, h(async (req, res) => {
    const admin = req.usuario.papel === 'dono';
    const quem = admin ? (req.query.quem ? Number(req.query.quem) : null) : Number(req.usuario.id);
    const antes = /^\d{4}-\d{2}-\d{2}$/.test(req.query.antes || '') ? req.query.antes : null;
    const q = String(req.query.busca || '').trim().toLowerCase();
    const p = []; let onde = "v.status IN ('feita','dispensada','falta')";
    if (quem) { onde += ' AND (v.cuidador_id=? OR v.cuidador2_id=?)'; p.push(quem, quem); }
    if (antes) { onde += ' AND v.data < ?'; p.push(antes); }
    if (q) { onde += ' AND (lower(c.nome) LIKE ? OR EXISTS (SELECT 1 FROM pets x WHERE x.cliente_id=c.id AND lower(x.nome) LIKE ?))'; p.push('%' + q + '%', '%' + q + '%'); }
    const l = await db.all(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.status, v.checkin_em, v.checkout_em, v.ponto_obs, v.ponto_ajustado, v.local, v.cuidador_id, v.cuidador2_id,
        c.nome AS cliente, c.foto AS cliente_foto, c.bairro, e.nome AS cuidador, e2.nome AS cuidador2,
        (SELECT json_agg(json_build_object('nome', x.nome, 'especie', x.especie) ORDER BY x.id) FROM pets x WHERE x.cliente_id=c.id AND x.ativo) AS pets,
        d.texto AS recado, (SELECT COUNT(*) FROM diario_midias m WHERE m.diario_id=d.id AND m.status='pronto')::int AS midias,
        (SELECT COALESCE(m.capa_id, m.arquivo_id) FROM diario_midias m WHERE m.diario_id=d.id AND m.status='pronto' ORDER BY m.ordem, m.id LIMIT 1) AS capa
      FROM visitas v JOIN clientes c ON c.id=v.cliente_id LEFT JOIN equipe e ON e.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id
      LEFT JOIN LATERAL (SELECT id, texto FROM diario WHERE visita_id=v.id ORDER BY id DESC LIMIT 1) d ON TRUE
      WHERE ${onde} ORDER BY v.data DESC, v.horario DESC, v.id DESC LIMIT 61`, p);
    const mais = l.length > 60; const itens = l.slice(0, 60).map((x) => ({ ...x, entrada: horaSP(x.checkin_em), saida: horaSP(x.checkout_em) }));
    res.json({ itens, mais, proximo: mais ? itens[itens.length - 1].data : null });
  }));

  // ====================================================================
  // (v5.8.20) ⏱️ CORRIGIR O PRÓPRIO PONTO — o TuTu e a CARINA (perfis de trabalho) e o Administrador
  //  Bateu o ponto na hora errada (sem querer) ou não conseguiu bater? Corrige a chegada e a saída.
  //  Fica marcado "acertado" com o motivo, e o Administrador recebe o aviso quando foi a própria pessoa.
  //  Freelancer não corrige (só o Administrador corrige o dele).
  // ====================================================================
  app.put('/api/admin/escala/visitas/:id/ponto', auth, h(async (req, res) => {
    const id = Number(req.params.id), b = req.body || {};
    const v = await db.get('SELECT v.*, v.data::text AS data, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id=v.cliente_id WHERE v.id=?', [id]); if (!v) throw erro(404, 'Horário não encontrado.');
    const papel = req.usuario.papel; const meu = [v.cuidador_id, v.cuidador2_id].map(Number).includes(Number(req.usuario.id));
    if (papel === 'freelancer') throw erro(403, 'Peça para o Administrador corrigir o seu horário.');
    if (papel !== 'dono' && !meu) throw erro(403, 'Este horário é de outra pessoa da equipe.');
    if (['cancelada', 'dispensada'].includes(v.status)) throw erro(400, 'Este horário foi cancelado ou dispensado.');
    const en = String(b.entrada || ''), sa = String(b.saida || '');
    if (!HM.test(en)) throw erro(400, 'Coloque a hora em que chegou.');
    if (sa && !HM.test(sa)) throw erro(400, 'Hora de saída inválida.');
    const iEn = instante(v.data, en), iSa = sa ? instante(v.data, sa) : null;
    if (iSa && new Date(iSa) <= new Date(iEn)) throw erro(400, 'A saída tem que ser depois da chegada.');
    if (new Date(iEn).getTime() > Date.now() + 10 * 60000) throw erro(400, 'A chegada não pode ser no futuro.');
    const motivo = txt(b.motivo, 120) || 'ajuste de horário';   // anotação interna: o cliente não vê
    const eu = await db.get('SELECT nome FROM equipe WHERE id=?', [Number(req.usuario.id) || 0]);
    const quem = papel === 'dono' ? 'Administrador' : (String((eu && eu.nome) || req.usuario.nome || '').split(' ')[0] || 'Equipe');
    const st = iSa ? 'feita' : 'em_andamento';
    await db.run('UPDATE visitas SET checkin_em=?, checkout_em=?, status=?, ponto_ajustado=TRUE, ponto_obs=? WHERE id=?',
      [iEn, iSa, v.status === 'feita' && !iSa ? 'feita' : st, `Ponto corrigido por ${quem} (${motivo})`, id]);
    if (papel !== 'dono' && c.avisarAdmin) c.avisarAdmin('pedido', `⏱️ ${quem} corrigiu o ponto`, `${v.cliente} · ${dataBR(v.data)}: chegou ${en}${sa ? ', saiu ' + sa : ''} (${motivo}).`);
    await auditar(req, 'Corrigiu o ponto', `#${id} ${v.cliente} · ${dataBR(v.data)} · chegou ${en}${sa ? ' · saiu ' + sa : ''} · ${motivo}`);
    res.json({ ok: true, entrada: en, saida: sa || null });
  }));

  // ====================================================================
  // (v5.8.20) 📅 AGENDA COMPLETA do cuidado: todos os dias e horários combinados, para o Administrador, a equipe e o cliente
  // ====================================================================
  const SELAG = `SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.status, v.checkin_em, v.checkout_em, v.ponto_ajustado, v.ponto_obs, v.cuidador_id, v.cuidador2_id,
      split_part(e.nome, ' ', 1) AS cuidador, split_part(e2.nome, ' ', 1) AS cuidador2
      FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id WHERE v.contrato_id=? ORDER BY v.data, v.horario`;
  app.get('/api/admin/contratos/:id/agenda', auth, h(async (req, res) => {
    const k = await db.get('SELECT k.id, k.cliente_id, k.status, k.detalhe, c.nome AS cliente FROM contratos k JOIN clientes c ON c.id=k.cliente_id WHERE k.id=?', [Number(req.params.id)]);
    if (!k) throw erro(404, 'Cuidado não encontrado.');
    let l = await db.all(SELAG, [k.id]);
    if (req.usuario.papel !== 'dono') { const eu = Number(req.usuario.id); l = l.filter((v) => [v.cuidador_id, v.cuidador2_id].map(Number).includes(eu)); if (!l.length) throw erro(403, 'Este cuidado é de outra pessoa da equipe.'); }
    res.json({ contrato: { id: k.id, status: k.status, cliente: k.cliente }, visitas: l, combinado: (((k.detalhe || {}).casa || (k.detalhe || {}).passeio || {}).agenda || []) });
  }));
  app.get('/api/cliente/contratos/:id/agenda', autenticar('cliente'), h(async (req, res) => {
    const k = await db.get('SELECT id, status, detalhe FROM contratos WHERE id=? AND cliente_id=?', [Number(req.params.id), req.usuario.id]); if (!k) throw erro(404, 'Cuidado não encontrado.');
    const l = (await db.all(SELAG, [k.id])).map(({ cuidador_id, cuidador2_id, ponto_obs, ...v }) => v);
    // (v5.8.33) pedido de outro horário em aberto / respondido por último
    const ps = l.length ? await db.all("SELECT DISTINCT ON (visita_id) id, visita_id, data_nova::text AS data_nova, hora_nova, situacao, resposta FROM pedidos_horario WHERE visita_id = ANY(?::int[]) AND (situacao='aberto' OR resolvido_em > NOW() - INTERVAL '3 days') ORDER BY visita_id, id DESC", [l.map((v) => v.id)]).catch(() => []) : [];
    for (const v of l) { const p = ps.find((x) => x.visita_id === v.id); if (p) v.pedido = p; v.pode_pedir = v.status === 'agendada' && (inicioVisita(v).getTime() - Date.now() >= 2 * 3600e3); }
    res.json({ visitas: l, combinado: (((k.detalhe || {}).casa || (k.detalhe || {}).passeio || {}).agenda || []) });
  }));
  return { pushEquipe };   // (v5.8.29) o servidor usa para avisar quem está no trabalho
};
