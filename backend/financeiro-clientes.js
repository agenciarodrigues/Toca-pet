// (v5.8.21) 💰 FINANCEIRO ORGANIZADO
//  - por cliente: cada cliente com foto e a bolinha da conta (🔴 devendo / 🟡 em aberto ou para conferir / 🟢 em dia)
//  - o financeiro de UM cliente: quanto contratou, pagou, deve e o que está atrasado, cobranças e cuidados
//  - painel geral: faturado no mês, a receber, atrasado, mês a mês (recebido x a receber), quem mais deve
//  - equipe no mês (TuTu e CARINA): quantas escalas fizeram, horas, clientes e dias (sem valores de diária)
module.exports = (c) => {
  const { app, db, h, erro, autenticar } = c;
  const auth = autenticar('equipe');
  const soAdm = (req) => { if (req.usuario.papel !== 'dono') throw erro(403, 'Só o Administrador vê o financeiro.'); };
  const hojeSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const n = (x) => Math.round(Number(x || 0) * 100) / 100;

  // versão do servidor: o painel avisa quando o Render ainda não terminou de atualizar
  app.get('/api/versao-sistema', (req, res) => res.json({ build: '5.8.44' }));

  // situação da conta de cada cliente (uma consulta só)
  const SQL_CLI = `SELECT c.id, c.nome, c.foto, c.telefone, c.bairro,
      COALESCE(SUM(p.valor) FILTER (WHERE p.status <> 'cancelado'), 0) AS total,
      COALESCE(SUM(p.valor) FILTER (WHERE p.status = 'pago'), 0) AS pago,
      COALESCE(SUM(p.valor) FILTER (WHERE p.status IN ('pendente','em_analise')), 0) AS aberto,
      COALESCE(SUM(p.valor) FILTER (WHERE p.status = 'pendente' AND p.vencimento < ?::date), 0) AS atrasado,
      COUNT(p.id) FILTER (WHERE p.status = 'em_analise') AS conferir,
      COUNT(p.id) FILTER (WHERE p.status IN ('pendente','em_analise')) AS n_aberto,
      MIN(p.vencimento) FILTER (WHERE p.status = 'pendente') AS prox_venc,
      MAX(p.pago_em) AS ultimo_pago
    FROM clientes c JOIN pagamentos p ON p.cliente_id = c.id`;
  const situacao = (x) => (Number(x.atrasado) > 0 ? 'devendo' : Number(x.conferir) > 0 ? 'conferir' : Number(x.aberto) > 0 ? 'aberto' : 'em_dia');
  const limpo = (x) => ({ id: x.id, nome: x.nome, foto: x.foto, telefone: x.telefone, bairro: x.bairro, total: n(x.total), pago: n(x.pago), aberto: n(x.aberto), atrasado: n(x.atrasado),
    conferir: Number(x.conferir) || 0, n_aberto: Number(x.n_aberto) || 0, prox_venc: x.prox_venc ? String(x.prox_venc instanceof Date ? x.prox_venc.toISOString() : x.prox_venc).slice(0, 10) : null,
    ultimo_pago: x.ultimo_pago || null, situacao: situacao(x) });

  app.get('/api/admin/financeiro/clientes', auth, h(async (req, res) => {
    soAdm(req); const hj = hojeSP();
    const l = (await db.all(SQL_CLI + ' GROUP BY c.id ORDER BY c.nome', [hj])).map(limpo);
    const ordem = { devendo: 0, conferir: 1, aberto: 2, em_dia: 3 };
    l.sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || b.atrasado - a.atrasado || a.nome.localeCompare(b.nome, 'pt-BR'));
    res.json({ clientes: l, contagem: { devendo: l.filter((x) => x.situacao === 'devendo').length, conferir: l.filter((x) => x.situacao === 'conferir').length, aberto: l.filter((x) => x.situacao === 'aberto').length, em_dia: l.filter((x) => x.situacao === 'em_dia').length } });
  }));

  app.get('/api/admin/financeiro/clientes/:id', auth, h(async (req, res) => {
    soAdm(req); const id = Number(req.params.id); const hj = hojeSP();
    const cli = await db.get('SELECT id, nome, foto, telefone, bairro, email FROM clientes WHERE id=?', [id]); if (!cli) throw erro(404, 'Cliente não encontrado.');
    const r = await db.get(SQL_CLI + ' WHERE c.id=? GROUP BY c.id', [hj, id]);
    const pagamentos = await db.all(`SELECT p.*, p.vencimento::text AS vencimento FROM pagamentos p WHERE p.cliente_id=?
      ORDER BY CASE WHEN p.status='pendente' AND p.vencimento < ?::date THEN 0 WHEN p.status='em_analise' THEN 1 WHEN p.status='pendente' THEN 2 ELSE 3 END, COALESCE(p.vencimento, p.criado_em::date) DESC, p.id DESC`, [id, hj]);
    const contratos = await db.all(`SELECT k.id, k.plano, k.status, k.inicio::text AS inicio, k.valor_total, k.detalhe, k.visitas_total,
        (SELECT COUNT(*) FROM visitas v WHERE v.contrato_id=k.id AND v.status='feita')::int AS feitas,
        (SELECT COUNT(*) FROM visitas v WHERE v.contrato_id=k.id AND v.status NOT IN ('cancelada'))::int AS total_visitas,
        (SELECT COALESCE(SUM(valor),0) FROM pagamentos g WHERE g.contrato_id=k.id AND g.status='pago') AS pago,
        (SELECT COALESCE(SUM(valor),0) FROM pagamentos g WHERE g.contrato_id=k.id AND g.status IN ('pendente','em_analise')) AS aberto
      FROM contratos k WHERE k.cliente_id=? ORDER BY k.id DESC LIMIT 60`, [id]);
    const base = r ? limpo(r) : { ...cli, total: 0, pago: 0, aberto: 0, atrasado: 0, conferir: 0, n_aberto: 0, prox_venc: null, ultimo_pago: null, situacao: 'em_dia' };
    res.json({ cliente: { ...cli, ...base, nome: cli.nome, foto: cli.foto }, pagamentos: pagamentos.map((p) => ({ ...p, atrasado: p.status === 'pendente' && p.vencimento && p.vencimento < hj })),
      contratos: contratos.map((k) => ({ id: k.id, plano: ((k.detalhe || {}).plano || {}).nome || k.plano, status: k.status, inicio: k.inicio, valor_total: n(k.valor_total), feitas: k.feitas, total_visitas: k.total_visitas, pago: n(k.pago), aberto: n(k.aberto) })) });
  }));

  // painel geral
  app.get('/api/admin/financeiro/painel', auth, h(async (req, res) => {
    soAdm(req); const hj = hojeSP(); const mes = hj.slice(0, 7); const ano = Number(hj.slice(0, 4));
    const t = await db.get(`SELECT
        COALESCE(SUM(valor) FILTER (WHERE status='pago' AND to_char(pago_em - interval '3 hours','YYYY-MM')=?), 0) AS rec_mes,
        COALESCE(SUM(valor) FILTER (WHERE status='pago' AND to_char(pago_em - interval '3 hours','YYYY')=?), 0) AS rec_ano,
        COALESCE(SUM(valor) FILTER (WHERE status IN ('pendente','em_analise')), 0) AS a_receber,
        COALESCE(SUM(valor) FILTER (WHERE status='pendente' AND vencimento < ?::date), 0) AS atrasado,
        COALESCE(SUM(valor) FILTER (WHERE status IN ('pendente','em_analise') AND to_char(vencimento,'YYYY-MM')=?), 0) AS vence_mes,
        COALESCE(SUM(valor) FILTER (WHERE status='em_analise'), 0) AS conferir,
        COUNT(*) FILTER (WHERE status='pago' AND to_char(pago_em - interval '3 hours','YYYY-MM')=?) AS n_pagos_mes
      FROM pagamentos`, [mes, String(ano), hj, mes, mes]);
    const meses = await db.all(`SELECT to_char(m, 'YYYY-MM') AS mes,
        COALESCE((SELECT SUM(valor) FROM pagamentos WHERE status='pago' AND to_char(pago_em - interval '3 hours','YYYY-MM')=to_char(m,'YYYY-MM')), 0) AS recebido,
        COALESCE((SELECT SUM(valor) FROM pagamentos WHERE status IN ('pendente','em_analise') AND to_char(COALESCE(vencimento, criado_em::date),'YYYY-MM')=to_char(m,'YYYY-MM')), 0) AS a_receber
      FROM generate_series(date_trunc('month', ?::date) - interval '5 months', date_trunc('month', ?::date), interval '1 month') m ORDER BY m`, [hj, hj]);
    const devedores = (await db.all(SQL_CLI + " GROUP BY c.id HAVING SUM(p.valor) FILTER (WHERE p.status IN ('pendente','em_analise')) > 0 ORDER BY SUM(p.valor) FILTER (WHERE p.status = 'pendente' AND p.vencimento < ?::date) DESC NULLS LAST, SUM(p.valor) FILTER (WHERE p.status IN ('pendente','em_analise')) DESC LIMIT 8", [hj, hj])).map(limpo);
    const cli = await db.get(`SELECT COUNT(DISTINCT cliente_id) FILTER (WHERE status='pago' AND to_char(pago_em - interval '3 hours','YYYY-MM')=?) AS pagantes_mes FROM pagamentos`, [mes]);
    const formas = await db.all(`SELECT LOWER(COALESCE(NULLIF(forma,''),'pix')) AS forma, SUM(valor) AS total FROM pagamentos WHERE status='pago' AND to_char(pago_em - interval '3 hours','YYYY-MM')=? GROUP BY 1 ORDER BY 2 DESC`, [mes]);
    res.json({ mes, recebido_mes: n(t.rec_mes), recebido_ano: n(t.rec_ano), a_receber: n(t.a_receber), atrasado: n(t.atrasado), vence_mes: n(t.vence_mes), conferir: n(t.conferir), pagos_mes: Number(t.n_pagos_mes) || 0,
      pagantes_mes: Number(cli.pagantes_mes) || 0, ticket_medio: Number(t.n_pagos_mes) ? n(t.rec_mes / t.n_pagos_mes) : 0,
      meses: meses.map((m) => ({ mes: m.mes, recebido: n(m.recebido), a_receber: n(m.a_receber) })), devedores, formas: formas.map((f) => ({ forma: f.forma, total: n(f.total) })) });
  }));

  // (v5.8.32) 📈 PREVISÃO DO MÊS (só o Administrador): o que já entrou, o que ainda vai entrar até o fim do mês,
  //  o que está atrasado (pode entrar se cobrar), o trabalho ainda marcado e quanto cada pessoa gerou (pelo valor da visita do pedido)
  app.get('/api/admin/financeiro/previsao', auth, h(async (req, res) => {
    soAdm(req); const hj = hojeSP(); const mes = hj.slice(0, 7);
    const fim = (() => { const d = new Date(mes + '-01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); })();
    const ant = (() => { const d = new Date(mes + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
    const diaHoje = Number(hj.slice(8, 10));
    const t = await db.get(`SELECT
        COALESCE(SUM(valor) FILTER (WHERE status='pago' AND to_char(pago_em - interval '3 hours','YYYY-MM')=?), 0) AS recebido,
        COALESCE(SUM(valor) FILTER (WHERE status IN ('pendente','em_analise') AND COALESCE(vencimento, criado_em::date) BETWEEN ?::date AND ?::date), 0) AS vai_entrar,
        COUNT(*) FILTER (WHERE status IN ('pendente','em_analise') AND COALESCE(vencimento, criado_em::date) BETWEEN ?::date AND ?::date) AS n_vai_entrar,
        COALESCE(SUM(valor) FILTER (WHERE status='pendente' AND vencimento < ?::date), 0) AS atrasado,
        COUNT(DISTINCT cliente_id) FILTER (WHERE status='pendente' AND vencimento < ?::date) AS n_atrasados,
        COALESCE(SUM(valor) FILTER (WHERE status='em_analise'), 0) AS conferir,
        COALESCE(SUM(valor) FILTER (WHERE status='pago' AND to_char(pago_em - interval '3 hours','YYYY-MM')=?), 0) AS mes_passado,
        COALESCE(SUM(valor) FILTER (WHERE status='pago' AND to_char(pago_em - interval '3 hours','YYYY-MM')=? AND EXTRACT(DAY FROM pago_em - interval '3 hours') <= ?), 0) AS mes_passado_ate_hoje
      FROM pagamentos`, [mes, hj, fim, hj, fim, hj, hj, ant, ant, diaHoje]);
    const marcado = await db.get(`SELECT COUNT(*)::int AS visitas, COALESCE(SUM(k.valor_visita), 0) AS valor FROM visitas v LEFT JOIN contratos k ON k.id=v.contrato_id
      WHERE v.data BETWEEN ?::date AND ?::date AND v.status IN ('agendada','em_andamento')`, [hj, fim]);
    const pessoas = await db.all(`SELECT e.id, e.nome, e.foto, e.cor, e.papel,
        COUNT(v.id) FILTER (WHERE v.status='feita')::int AS feitas,
        COALESCE(SUM(k.valor_visita / CASE WHEN v.cuidador2_id IS NOT NULL THEN 2 ELSE 1 END) FILTER (WHERE v.status='feita'), 0) AS gerado,
        COUNT(v.id) FILTER (WHERE v.status IN ('agendada','em_andamento') AND v.data >= ?::date)::int AS marcadas,
        COALESCE(SUM(k.valor_visita / CASE WHEN v.cuidador2_id IS NOT NULL THEN 2 ELSE 1 END) FILTER (WHERE v.status IN ('agendada','em_andamento') AND v.data >= ?::date), 0) AS a_gerar
      FROM equipe e JOIN visitas v ON e.id IN (v.cuidador_id, v.cuidador2_id) LEFT JOIN contratos k ON k.id=v.contrato_id
      WHERE to_char(v.data,'YYYY-MM')=? GROUP BY e.id ORDER BY gerado DESC`, [hj, hj, mes]);
    const atrasados = (await db.all(SQL_CLI + " GROUP BY c.id HAVING SUM(p.valor) FILTER (WHERE p.status='pendente' AND p.vencimento < ?::date) > 0 ORDER BY SUM(p.valor) FILTER (WHERE p.status='pendente' AND p.vencimento < ?::date) DESC LIMIT 8", [hj, hj, hj])).map(limpo);
    const recebido = n(t.recebido), vai = n(t.vai_entrar), atr = n(t.atrasado);
    res.json({ mes, hoje: hj, fim, dias_faltam: Number(fim.slice(8, 10)) - diaHoje,
      recebido, vai_entrar: vai, n_vai_entrar: Number(t.n_vai_entrar) || 0, atrasado: atr, n_atrasados: Number(t.n_atrasados) || 0, conferir: n(t.conferir),
      previsao: n(recebido + vai), previsao_cobrando_atrasados: n(recebido + vai + atr),
      mes_passado: n(t.mes_passado), mes_passado_ate_hoje: n(t.mes_passado_ate_hoje),
      marcado: { visitas: marcado.visitas, valor: n(marcado.valor) },
      pessoas: pessoas.map((p) => ({ id: p.id, nome: String(p.nome || '').split(' ')[0], foto: p.foto, cor: p.cor, freelancer: p.papel === 'freelancer', feitas: p.feitas, gerado: n(p.gerado), marcadas: p.marcadas, a_gerar: n(p.a_gerar) })),
      atrasados });
  }));

  // 👥 equipe no mês: quantas escalas cada um fez (sem valores). O perfil vê só o dele.
  app.get('/api/admin/equipe/mes', auth, h(async (req, res) => {
    const mes = /^\d{4}-\d{2}$/.test(req.query.mes || '') ? req.query.mes : hojeSP().slice(0, 7);
    const papel = req.usuario.papel;   // (v5.8.22) o freelancer também vê o mês dele
    const eu = Number(req.usuario.id);
    // TuTu, CARINA… (o Administrador não tem agenda própria quando o TuTu tem perfil; freelancer tem a folha dele)
    const todos = (c.Distribuicao ? await c.Distribuicao.equipeAtiva() : await db.all("SELECT id, nome, foto, cor, especialidade, papel FROM equipe WHERE ativo ORDER BY id")).filter((e) => e.papel !== 'freelancer');
    // freelancers que trabalharam com a gente no mês também aparecem para o Administrador
    if (papel === 'dono') { const fr = await db.all("SELECT DISTINCT e.id, e.nome, e.foto, e.cor, e.especialidade, e.papel FROM equipe e JOIN visitas v ON e.id IN (v.cuidador_id, v.cuidador2_id) WHERE e.papel='freelancer' AND to_char(v.data,'YYYY-MM')=? ORDER BY e.id", [mes]); todos.push(...fr); }
    const eq = papel === 'dono' ? todos : todos.filter((e) => Number(e.id) === eu).concat(todos.some((e) => Number(e.id) === eu) ? [] : [await db.get('SELECT id, nome, foto, cor, especialidade FROM equipe WHERE id=?', [eu])].filter(Boolean));
    const ant = (() => { const d = new Date(mes + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
    const out = [];
    for (const e of eq) {
      const q = async (m) => db.get(`SELECT COUNT(*) FILTER (WHERE status='feita')::int AS feitas, COUNT(*) FILTER (WHERE status IN ('agendada','em_andamento'))::int AS marcadas,
          COUNT(*) FILTER (WHERE status='dispensada')::int AS dispensadas, COUNT(*) FILTER (WHERE status='falta')::int AS faltas,
          COUNT(DISTINCT cliente_id) FILTER (WHERE status='feita')::int AS clientes, COUNT(DISTINCT data) FILTER (WHERE status='feita')::int AS dias,
          COALESCE(SUM(EXTRACT(EPOCH FROM (checkout_em - checkin_em)) / 60) FILTER (WHERE status='feita' AND checkin_em IS NOT NULL AND checkout_em IS NOT NULL), 0)::int AS minutos,
          COUNT(*) FILTER (WHERE status='feita' AND ponto_ajustado)::int AS corrigidos
        FROM visitas WHERE (cuidador_id=? OR cuidador2_id=?) AND to_char(data,'YYYY-MM')=?`, [e.id, e.id, m]);
      const [a, b] = await Promise.all([q(mes), q(ant)]);
      out.push({ id: e.id, nome: String(e.nome || '').split(' ')[0], foto: e.foto, cor: e.cor, especialidade: e.especialidade, freelancer: e.papel === 'freelancer', ...a, mes_passado: { feitas: b.feitas, minutos: b.minutos } });
    }
    res.json({ mes, equipe: out });
  }));
};
