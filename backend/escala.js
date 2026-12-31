// (v4.1) Escala e agenda ao vivo: como num cinema, o cliente escolhe o dia e vê só os horários que ainda estão livres.
// Livre = dentro do horário de trabalho do dia da semana, sem bloqueio seu (dia ou horário fechado no painel),
// sem visita marcada e sem pedido esperando resposta de quem vai cuidar (com um intervalo para o deslocamento).
'use strict';
const PADRAO = {
  dias: { 0: { ativo: true, de: '09:00', ate: '21:00' }, 1: { ativo: true, de: '09:00', ate: '21:00' }, 2: { ativo: true, de: '09:00', ate: '21:00' }, 3: { ativo: true, de: '09:00', ate: '21:00' },
    4: { ativo: true, de: '09:00', ate: '21:00' }, 5: { ativo: true, de: '09:00', ate: '21:00' }, 6: { ativo: true, de: '09:00', ate: '21:00' } },
  // (v4.3) os horários só existem dentro dos períodos: manhã 9h–12h, tarde 12h30–17h, noite 17h–21h
  periodos: [{ id: 'manha', nome: 'Manhã', de: '09:00', ate: '12:00' }, { id: 'tarde', nome: 'Tarde', de: '12:30', ate: '17:00' }, { id: 'noite', nome: 'Noite', de: '17:00', ate: '21:00' }],
  passo_min: 60, intervalo_min: 0, antecedencia_horas: 3, dias_a_frente: 60,
  // (v4.3) tempo de deslocamento entre clientes: o sistema fecha sozinho o horário que não dá tempo de chegar
  deslocamento: { ativo: true, velocidade_kmh: 18, fator_ruas: 1.4, folga_min: 10, tolerancia_min: 10, mesmo_distrito_min: 15, mesma_zona_min: 35, outra_zona_min: 60 },
};
const HH = /^([01]\d|2[0-3]):([0-5]\d)$/;
const min = (h) => { if (h === '24:00') return 1440; const m = HH.exec(String(h || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const LEGADO = { manha: ['08:00', 60], tarde: ['13:00', 60], noite: ['18:00', 60] };
// agora em São Paulo (o servidor pode estar em UTC)
function agoraSP() { const d = new Date(Date.now() - 3 * 3600e3); return { data: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() }; }
const diaSemana = (data) => new Date(data + 'T12:00:00Z').getUTCDay();
// começos possíveis num dia: dentro de cada período (e do horário de trabalho do dia), de passo em passo
function comecos(E, dia, minutos) {
  const out = []; if (!dia || !dia.ativo) return out; const passo = Math.max(15, Number(E.passo_min) || 60); const d0 = min(dia.de), d1 = min(dia.ate);
  for (const p of E.periodos || []) { const a0 = Math.max(min(p.de), d0), a1 = Math.min(min(p.ate), d1); for (let a = a0; a + minutos <= a1; a += passo) out.push({ a, periodo: p.id }); }
  return out.sort((x, y) => x.a - y.a);
}

const Bairros = require('./bairros');
const zonaDe = (d) => Bairros.zonaDe(d);
// (v4.5) sem o endereço exato no mapa, usa o ponto do bairro marcado pelo administrador (fica bem mais preciso)
const comPonto = (x) => { if (!x || (x.lat != null && x.lng != null)) return x; const p = Bairros.pontoDe(Bairros.distritoDe(x.bairro || '')); return p ? Object.assign({}, x, p) : x; };
// minutos para ir de um cliente ao outro (linha reta × fator das ruas ÷ velocidade média em SP + folga)
function viagem(E, o, d) {
  const D = Object.assign({}, PADRAO.deslocamento, E.deslocamento || {}); if (D.ativo === false || !o || !d) return 0;
  if (o.cliente_id && d.cliente_id && o.cliente_id === d.cliente_id) return 0;
  o = comPonto(o); d = comPonto(d);
  let m;
  if (o.lat != null && o.lng != null && d.lat != null && d.lng != null) {
    const R = 6371, rad = Math.PI / 180, dLat = (d.lat - o.lat) * rad, dLng = (d.lng - o.lng) * rad;
    const km = 2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(o.lat * rad) * Math.cos(d.lat * rad) * Math.sin(dLng / 2) ** 2));
    m = km * Number(D.fator_ruas || 1.4) / Math.max(5, Number(D.velocidade_kmh) || 18) * 60;
    return Math.ceil((m + Number(D.folga_min || 0)) / 5) * 5;
  }
  const da = Bairros.distritoDe(o.bairro || ''), db2 = Bairros.distritoDe(d.bairro || '');
  m = da && db2 && da === db2 ? D.mesmo_distrito_min : da && db2 && zonaDe(da) && zonaDe(da) === zonaDe(db2) ? D.mesma_zona_min : D.outra_zona_min;
  return Math.ceil(Number(m || 0) / 5) * 5;
}
module.exports = function ({ db, cfg }) {
  async function conf() { const E = Object.assign({}, PADRAO, (await cfg('escala')) || {}); E.dias = Object.assign({}, PADRAO.dias, E.dias || {}); return E; }
  // tudo que ocupa alguém entre duas datas: { id: { data: [[ini, fim, rotulo]] } }  (null = vale para todos)
  const somaD = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  async function ocupacao(de, ate, ignorarContrato) {
    const occ = {}; const por = (id, data, a, b, rot, extra) => { const k = id == null ? 'todos' : String(id); ((occ[k] = occ[k] || {})[data] = occ[k][data] || []).push(Object.assign({ ini: a, fim: b, rotulo: rot }, extra || {})); };
    const vis = await db.all(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, v.cuidador_id, v.cuidador2_id, v.contrato_id, c.nome AS cliente, c.id AS cliente_id, c.lat, c.lng, c.bairro FROM visitas v JOIN clientes c ON c.id=v.cliente_id
      WHERE v.data BETWEEN ? AND ? AND v.status IN ('agendada','em_andamento','feita')`, [de, ate]);
    for (const v of vis) {
      if (ignorarContrato && v.contrato_id === ignorarContrato) continue;
      const [h, d] = LEGADO[v.horario] || [v.horario, 60]; const a = min(h); if (a == null) continue; const b = a + (Number(v.duracao_min) || d);
      const lug = { cliente_id: v.cliente_id, lat: v.lat, lng: v.lng, bairro: v.bairro };
      for (const id of [v.cuidador_id, v.cuidador2_id].filter(Boolean)) por(id, v.data, a, b, 'visita', { cliente: v.cliente, visita_id: v.id, lugar: lug });
      if (!v.cuidador_id) por(null, v.data, a, b, 'visita', { cliente: v.cliente, visita_id: v.id, lugar: lug });
    }
    const ped = await db.all("SELECT k.id, k.detalhe, k.cuidador_id, k.cuidador2_id, c.nome AS cliente, c.id AS cliente_id, c.lat, c.lng, c.bairro FROM contratos k JOIN clientes c ON c.id=k.cliente_id WHERE k.status='em_analise'");
    for (const k of ped) {
      if (ignorarContrato && k.id === ignorarContrato) continue;
      const ag = ((k.detalhe || {}).casa || (k.detalhe || {}).passeio || {}).agenda || [];
      for (const it of ag) { if (it.data < de || it.data > ate) continue; const a = min(it.hora); if (a == null) continue;
        // (v4.6) pedido ainda na caixa do TuTu (não decidido): segura o horário de quem a regra sugeriu, como antes
        const d = k.detalhe || {}; const quem = !d.decidido && Array.isArray(d.sugestao) && d.sugestao.length ? d.sugestao : [k.cuidador_id, k.cuidador2_id];
        for (const id of quem.filter(Boolean)) por(id, it.data, a, a + (Number(it.minutos) || 60), 'pedido', { cliente: k.cliente, pedido_id: k.id, lugar: { cliente_id: k.cliente_id, lat: k.lat, lng: k.lng, bairro: k.bairro } }); }
    }
    const bl = await db.all('SELECT id, cuidador_id, data::text AS data, de, ate, motivo FROM escala_bloqueios WHERE data BETWEEN ? AND ?', [de, ate]);
    for (const x of bl) por(x.cuidador_id, x.data, x.de ? min(x.de) : 0, x.ate ? min(x.ate) : 1440, 'fechado', { bloqueio_id: x.id, motivo: x.motivo, dia_todo: !x.de });
    // (v5.8.22) 🗓️ semana fixa de cada um: fora dos dias/horários da pessoa, ela está "fechada" (o site oferece o outro, se estiver livre)
    const sem = await db.all("SELECT id, semana FROM equipe WHERE ativo AND semana IS NOT NULL").catch(() => []);
    if (sem.length) { for (let d = de; d <= ate; d = somaD(d, 1)) { const dow = new Date(d + 'T12:00:00Z').getUTCDay();
      for (const e of sem) { const x = (e.semana || {})[dow] || (e.semana || {})[String(dow)]; if (!x) continue;
        if (!x.ativo) { por(e.id, d, 0, 1440, 'fechado', { motivo: 'fora da semana fixa', dia_todo: true, semana: true }); continue; }
        const a1 = min(x.de), z1 = min(x.ate === '24:00' ? '23:59' : x.ate); if (a1 != null && a1 > 0) por(e.id, d, 0, a1, 'fechado', { motivo: 'fora da semana fixa', semana: true }); if (z1 != null && z1 < 1439) por(e.id, d, x.ate === '24:00' ? 1440 : z1, 1440, 'fechado', { motivo: 'fora da semana fixa', semana: true }); } } }
    return occ;
  }
  // por que [a, b) não serve para essas pessoas nesse dia? null = serve
  // (v5.8.30) tolerância de atraso: se faltar só um pouquinho de tempo para ir de uma casa à outra (até X min), o horário continua livre
  //  e o site avisa "pode chegar até X min depois". estrito = sem a tolerância (para saber se o horário precisou dela)
  function motivo(E, occ, ids, data, a, b, origem, estrito) {
    const dia = E.dias[diaSemana(data)] || {}; if (!dia.ativo) return 'folga';
    if (a < min(dia.de) || b > min(dia.ate)) return 'fora';
    if ((E.periodos || []).length && !E.periodos.some((p) => a >= min(p.de) && b <= min(p.ate))) return 'fora';   // fora de manhã/tarde/noite
    const ag = agoraSP(); if (data < ag.data || (data === ag.data && a < ag.min + (Number(E.antecedencia_horas) || 0) * 60)) return 'passou';
    const gap = Number(E.intervalo_min) || 0;
    for (const id of ['todos', ...ids.map(String)]) for (const o of ((occ[id] || {})[data] || [])) {
      const folga = o.rotulo === 'fechado' ? 0 : gap; if (a < o.fim + folga && b + folga > o.ini) return o.rotulo === 'fechado' ? 'fechado' : 'ocupado';
      // não dá tempo de ir de um cliente ao outro (só entre visitas no mesmo dia)
      if (origem && o.lugar && o.rotulo !== 'fechado') {
        const tol = estrito ? 0 : Math.max(0, Number(Object.assign({}, PADRAO.deslocamento, E.deslocamento || {}).tolerancia_min) || 0);
        if (o.fim <= a && a - o.fim < Math.max(gap, viagem(E, o.lugar, origem) - tol)) return 'deslocamento';
        if (o.ini >= b && o.ini - b < Math.max(gap, viagem(E, origem, o.lugar) - tol)) return 'deslocamento';
      }
    }
    return null;
  }
  const periodoDe = (E, m) => (E.periodos.find((p) => m >= min(p.de) && m < min(p.ate)) || E.periodos[E.periodos.length - 1] || {}).id;
  // horários de começo de um dia para quem vai cuidar (minutos de serviço), conferindo todas as datas do pedido
  // (v5.8.20) ids pode ser uma lista de OPÇÕES ([[carina], [tutu]]): o horário é livre se ALGUMA pessoa (ou dupla) estiver livre
  const OPS = (ids) => (Array.isArray(ids) && Array.isArray(ids[0]) ? ids : [ids || []]);
  async function horarios(ids, datas, minutos, origem) {
    const E = await conf(); datas = [...new Set(datas)].sort(); if (!datas.length) return { periodos: E.periodos, horarios: [] };
    const occ = await ocupacao(datas[0], datas[datas.length - 1]);
    const d0 = E.dias[diaSemana(datas[0])] || {};
    const lista = [];
    for (const { a, periodo } of comecos(E, d0, minutos)) {
      let melhor = null; const livresCom = [];
      for (const op of OPS(ids)) { const ruins = datas.map((d) => [d, motivo(E, occ, op, d, a, a + minutos, origem)]).filter((x) => x[1]); if (!melhor || ruins.length < melhor.length) melhor = ruins; if (!ruins.length) livresCom.push(op); }
      // (v5.8.30) livre só com a tolerância? → avisa que a chegada pode atrasar um pouco
      const atraso = !melhor.length && origem && !OPS(ids).some((op) => datas.every((d) => !motivo(E, occ, op, d, a, a + minutos, origem, true)));
      lista.push({ hora: hhmm(a), periodo, livre: !melhor.length, motivo: melhor.length ? melhor[0][1] : null, dias_ocupados: melhor.length, quem: livresCom[0] || null, quem_todos: livresCom,
        atraso_ate: atraso ? Math.max(0, Number(Object.assign({}, PADRAO.deslocamento, E.deslocamento || {}).tolerancia_min) || 0) : 0 });
    }
    return { periodos: E.periodos, horarios: lista };
  }
  // calendário: próximos dias com quantos horários livres (para um dia só)
  async function calendario(ids, minutos, de, dias, origem) {
    const E = await conf(); const ate = new Date(Date.parse(de + 'T12:00:00Z') + (dias - 1) * 864e5).toISOString().slice(0, 10);
    const occ = await ocupacao(de, ate); const out = [];
    for (let i = 0; i < dias; i++) {
      const data = new Date(Date.parse(de + 'T12:00:00Z') + i * 864e5).toISOString().slice(0, 10); const dia = E.dias[diaSemana(data)] || {};
      const ops = OPS(ids);
      let livres = 0, total = 0; const fechadoTodo = ops.every((op) => ['todos', ...op.map(String)].some((id) => ((occ[id] || {})[data] || []).some((o) => o.rotulo === 'fechado' && o.dia_todo)));
      const com = new Set();   // (v5.8.30) quem tem pelo menos um horário livre neste dia (o site mostra a agenda de cada um)
      if (dia.ativo && !fechadoTodo) for (const { a } of comecos(E, dia, minutos)) { total++; let ok = false; for (const op of ops) if (!motivo(E, occ, op, data, a, a + minutos, origem)) { ok = true; op.forEach((x) => com.add(x)); } if (ok) livres++; }
      out.push({ data, livres, total, com: [...com], status: !dia.ativo ? 'folga' : fechadoTodo ? 'fechado' : !livres ? 'lotado' : livres <= 2 ? 'poucos' : 'livre' });
    }
    return out;
  }
  // confere um pedido inteiro antes de gravar; devolve a lista de choques
  async function melhor(ids, agenda, ignorarContrato, origem) {
    const E = await conf(); const ops = OPS(ids); if (!agenda.length) return { ids: ops[0], choques: [] };
    const ds = agenda.map((x) => x.data).sort(); const occ = await ocupacao(ds[0], ds[ds.length - 1], ignorarContrato);
    let best = null;
    for (const op of ops) {
      const ch = agenda.map((it) => { const a = min(it.hora); const m = motivo(E, occ, op, it.data, a, a + (Number(it.minutos) || 60), origem); return m ? { data: it.data, hora: it.hora, motivo: m } : null; }).filter(Boolean);
      if (!best || ch.length < best.choques.length) best = { ids: op, choques: ch }; if (!ch.length) break;
    }
    return best;
  }
  async function conferir(ids, agenda, ignorarContrato, origem) { return (await melhor(ids, agenda, ignorarContrato, origem)).choques; }
  // o dia no painel: cada horário com o que tem nele (para abrir e fechar com um toque)
  // (v5.8.20) pessoas = [{id, nome}] da agenda (TuTu, CARINA…): na visão "de todos" cada um tem a sua agenda —
  // o horário só fica ocupado/fechado quando TODOS estão ocupados; a CARINA com visita não tira o horário livre do TuTu
  async function diaPainel(id, data, pessoas) {
    const E = await conf(); const occ = await ocupacao(data, data); const dia = E.dias[diaSemana(data)] || {}; const passo = Math.max(15, Number(E.passo_min) || 60);
    if (!id && Array.isArray(pessoas) && pessoas.length) return diaTodos(E, occ, dia, passo, data, pessoas);
    const meus = id ? [...((occ.todos || {})[data] || []), ...((occ[String(id)] || {})[data] || [])] : Object.values(occ).flatMap((o) => o[data] || []);
    const fatias = []; const de = dia.ativo ? min(dia.de) : 9 * 60, ate = dia.ativo ? min(dia.ate) : 21 * 60;
    for (const { a } of comecos(E, dia.ativo ? dia : { ativo: true, de: '09:00', ate: '21:00' }, passo)) {
      const b = a + passo; const nele = meus.filter((o) => a < o.fim && b > o.ini);
      const fech = nele.find((o) => o.rotulo === 'fechado'); const vis = nele.find((o) => o.rotulo === 'visita'); const ped = nele.find((o) => o.rotulo === 'pedido');
      fatias.push({ hora: hhmm(a), ate: hhmm(b), periodo: periodoDe(E, a), estado: fech ? 'fechado' : vis ? 'visita' : ped ? 'pedido' : 'livre', cliente: (vis || ped || {}).cliente || null,
        bloqueio_id: fech ? fech.bloqueio_id : null, dia_todo: !!(fech && fech.dia_todo), motivo: fech ? fech.motivo : null });
    }
    return { data, dia_semana: diaSemana(data), trabalha: !!dia.ativo, de: hhmm(de), ate: hhmm(ate), periodos: E.periodos, fatias, dia_fechado: meus.some((o) => o.rotulo === 'fechado' && o.dia_todo) };
  }
  function diaTodos(E, occ, dia, passo, data, pessoas) {
    const geral = (occ.todos || {})[data] || []; const de = dia.ativo ? min(dia.de) : 9 * 60, ate = dia.ativo ? min(dia.ate) : 21 * 60; const fatias = [];
    const dele = (p) => [...geral, ...((occ[String(p.id)] || {})[data] || [])];
    for (const { a } of comecos(E, dia.ativo ? dia : { ativo: true, de: '09:00', ate: '21:00' }, passo)) {
      const b = a + passo; const est = (l) => { const n = l.filter((o) => a < o.fim && b > o.ini); const f = n.find((o) => o.rotulo === 'fechado'), v = n.find((o) => o.rotulo === 'visita'), q = n.find((o) => o.rotulo === 'pedido');
        return { estado: f ? 'fechado' : v ? 'visita' : q ? 'pedido' : 'livre', cliente: (v || q || {}).cliente || null, f }; };
      const g = est(geral); const ps = pessoas.map((p) => ({ nome: String(p.nome || '').split(' ')[0], ...est(dele(p)) }));
      const livres = ps.filter((x) => x.estado === 'livre');
      const fg = g.f; const todosIguais = ps.every((x) => x.estado === ps[0].estado);
      const estado = g.estado === 'fechado' ? 'fechado' : livres.length ? 'livre' : todosIguais ? ps[0].estado : (ps.find((x) => x.estado === 'visita') ? 'visita' : ps[0].estado);
      fatias.push({ hora: hhmm(a), ate: hhmm(b), periodo: periodoDe(E, a), estado, cliente: estado === 'livre' ? null : (ps.find((x) => x.cliente) || {}).cliente || g.cliente || null,
        bloqueio_id: fg ? fg.bloqueio_id : null, dia_todo: !!(fg && fg.dia_todo), motivo: fg ? fg.motivo : null,
        livre_com: g.estado === 'fechado' ? [] : livres.map((x) => x.nome), pessoas: ps.map(({ nome, estado: e, cliente }) => ({ nome, estado: e, cliente })) });
    }
    const fechTodos = geral.some((o) => o.rotulo === 'fechado' && o.dia_todo);
    return { data, dia_semana: diaSemana(data), trabalha: !!dia.ativo, de: hhmm(de), ate: hhmm(ate), periodos: E.periodos, fatias, dia_fechado: fechTodos, por_pessoa: true };
  }
  return { viagem: (o, d) => viagem(PADRAO, o, d), PADRAO, conf, ocupacao, horarios, calendario, conferir, melhor, diaPainel, min, hhmm, agoraSP };
};
module.exports.PADRAO = PADRAO;
