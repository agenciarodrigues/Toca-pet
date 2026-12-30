// ======================================================================
// (v5.8.16) 🗓️ MONTAR O CUIDADO PELO PERFIL DO CLIENTE (painel)
//  Você escolhe os pets (um, vários ou nenhum ainda), os dias, os horários, quantas horas, o local,
//  quem vai (você, a CARINA ou outra pessoa da equipe), o valor e se já pagou.
//  O sistema cria o cuidado, as visitas na escala de quem vai e a cobrança (paga, parcial ou pendente).
//  Quem vai atender já fica com esses horários ocupados na escala; o cliente recebe o aviso.
// ======================================================================
'use strict';
module.exports = function (c) {
  const { app, db, h, erro, txt, auditar, autenticar, avisar, enviarPush } = c;
  const auth = autenticar('equipe');
  const adm = (req) => { if (!req.usuario || req.usuario.papel === 'freelancer') throw erro(403, 'Só a equipe do painel monta cuidados.'); };
  const hojeSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const dataBR = (d) => String(d).slice(0, 10).split('-').reverse().join('/');
  const mins = (h) => { const LEG = { manha: '08:00', tarde: '13:00', noite: '18:00' }; const m = /^(\d\d):(\d\d)$/.exec(LEG[h] || h || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const brl = (v) => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
  const num = (v) => { const n = Number(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN; };
  db.run('ALTER TABLE visitas ADD COLUMN IF NOT EXISTS local TEXT').catch(() => {});

  app.post('/api/admin/clientes/:id/cuidado', auth, h(async (req, res) => {
    adm(req); const b = req.body || {};
    const cli = await db.get('SELECT id, nome, rua, numero, bairro FROM clientes WHERE id=?', [Number(req.params.id)]); if (!cli) throw erro(404, 'Cliente não encontrado.');
    const ids = (Array.isArray(b.pets) ? b.pets : []).map(Number).filter(Boolean);
    const pets = ids.length ? await db.all('SELECT id, nome, especie FROM pets WHERE cliente_id=? AND ativo AND id = ANY(?::int[])', [cli.id, ids]) : [];
    const datas = [...new Set((Array.isArray(b.datas) ? b.datas : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))].sort().slice(0, 120);
    if (!datas.length) throw erro(400, 'Escolha pelo menos um dia.');
    const horas = [...new Set((Array.isArray(b.horarios) ? b.horarios : []).filter((x) => /^\d\d:\d\d$/.test(String(x))))].sort().slice(0, 6);
    if (!horas.length) throw erro(400, 'Escolha pelo menos um horário de chegada.');
    const dur = Math.round(Math.max(0.5, Math.min(12, Number(String(b.horas || 1).replace(',', '.')) || 1)) * 60);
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
      for (const d of datas) for (const hh of horas) { const a = mins(hh), z = a + dur;
        for (const v of ex.filter((x) => x.data === d)) { const va = mins(v.horario); if (va == null) continue; const vz = va + (Number(v.duracao_min) || 60); if (a < vz + 30 && va < z + 30) choques.push(`${dataBR(d)} ${hh}: ${String(v.cuidador || '').split(' ')[0]} já está com ${v.cliente} (${v.horario})`); } }
      if (choques.length) { const e = erro(409, 'Tem horário cruzando na escala:\n' + [...new Set(choques)].slice(0, 8).join('\n')); e.extra = { conflitos: [...new Set(choques)] }; throw e; }
    }
    const agenda = []; for (const d of datas) for (const hh of horas) agenda.push({ data: d, hora: hh, minutos: dur });
    const nVis = agenda.length; const vVis = nVis ? Math.round((total / nVis) * 100) / 100 : 0;
    const desc = `Cuidado em casa · ${nVis} visita${nVis > 1 ? 's' : ''} de ${String(dur / 60).replace('.', ',')}h · ${datas.length > 1 ? `${dataBR(datas[0])} a ${dataBR(datas[datas.length - 1])}` : dataBR(datas[0])}`;
    const r = await db.tx(async (t) => {
      const ct = await t.get(`INSERT INTO contratos (cliente_id, pets, plano, recorrencia, inicio, dias_semana, horario, visitas_total, valor_visita, valor_total, detalhe, cuidador_id, cuidador2_id, status, obs)
        VALUES (?,?, 'casa', 'avulso', ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`, [cli.id, JSON.stringify(pets.map((p) => p.id)), datas[0], horas[0], nVis, vVis, total,
        JSON.stringify({ pelo_painel: true, manual: true, plano: { nome: 'Cuidado em casa (montado pelo painel)' }, recorrencia: { nome: 'Avulso' }, casa: { agenda, horas: dur / 60, visitas_dia: horas.length }, local, pets_pendentes: !pets.length }),
        c1, c2, pago === 'nao' ? 'aguardando_pagamento' : 'ativo', txt(b.obs, 500)]);
      for (const a of agenda) await t.run('INSERT INTO visitas (contrato_id, cliente_id, data, horario, cuidador_id, cuidador2_id, tipo, duracao_min, local) VALUES (?,?,?,?,?,?,?,?,?)', [ct.id, cli.id, a.data, a.hora, c1, c2, 'visita', dur, local]);
      const forma = txt(b.forma, 30) || null;
      if (vPago > 0) { const p = await t.get("INSERT INTO pagamentos (cliente_id, contrato_id, descricao, valor, vencimento, status, pago_em, forma, obs, parcela) VALUES (?,?,?,?,?, 'pago', NOW(), ?, 'Lançado pelo painel', ?) RETURNING id",
        [cli.id, ct.id, (pago === 'parcial' ? 'Entrada · ' : '') + desc, vPago, hojeSP(), forma, pago === 'parcial' ? 'entrada' : null]); await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + p.id, p.id]); }
      const falta = Math.round((total - vPago) * 100) / 100;
      if (falta > 0) { const venc = datas[0] > hojeSP() ? datas[0] : hojeSP(); const p = await t.get("INSERT INTO pagamentos (cliente_id, contrato_id, descricao, valor, vencimento, parcela) VALUES (?,?,?,?,?,?) RETURNING id",
        [cli.id, ct.id, (pago === 'parcial' ? 'Restante · ' : '') + desc, falta, venc, pago === 'parcial' ? 'restante' : null]); await t.run('UPDATE pagamentos SET txid=? WHERE id=?', ['PET' + p.id, p.id]); }
      return { id: ct.id, visitas: nVis, falta };
    });
    avisar(cli.id, '🗓️ Seu cuidado foi agendado', `${nVis} visita${nVis > 1 ? 's' : ''} a partir de ${dataBR(datas[0])}.${r.falta > 0 ? ` Falta pagar ${brl(r.falta)}: é só abrir Pagamentos.` : ' Pagamento confirmado ✅'}`, '#/area');
    if (enviarPush) for (const cid of [c1, c2].filter(Boolean)) enviarPush('equipe_id=?', [cid], { titulo: '🗓️ Escala nova: ' + cli.nome, texto: `${nVis} visita${nVis > 1 ? 's' : ''} · a partir de ${dataBR(datas[0])} às ${horas[0]}`, link: '#/escala', tag: 'escala-' + r.id }).catch(() => {});
    await auditar(req, 'Montou um cuidado pelo painel', `${cli.nome} · ${nVis} visita(s) · ${brl(total)} · ${pago === 'sim' ? 'pago' : pago === 'parcial' ? 'pagou ' + brl(vPago) : 'a pagar'}`);
    res.json({ ok: true, ...r, pets: pets.map((p) => p.nome) });
  }));
};
