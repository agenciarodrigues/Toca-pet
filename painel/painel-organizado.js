// (v5.8.21) 🗂️ PAINEL ORGANIZADO
//  💰 Financeiro em 3 abas: 👥 Por cliente (foto + bolinha 🔴🟡🔵🟢, um toque abre o financeiro DELE) · 📊 Painel geral · 🧾 Cobranças
//  💰 Ficha do cliente › Financeiro: contratado, pago, em aberto, atrasado, cobranças separadas e os cuidados
//  👥 Equipe no mês (TuTu e CARINA): quantas escalas fizeram, horas, clientes e dias — sem valores de diária
//  ✏️ Folha de ponto: corrigir a entrada e a saída na própria linha
//  🔴🟢 a bolinha da conta também na lista de clientes
(function () {
  const P = window.P; if (!P) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const ehAdmin = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId()));
  const SIT = { devendo: ['🔴', 'Devendo', 'vermelho'], conferir: ['🔵', 'Comprovante para conferir', 'azul'], aberto: ['🟡', 'Em aberto (no prazo)', 'amarelo'], em_dia: ['🟢', 'Em dia', 'verde'] };
  const dBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
  const dCurta = (d) => dBR(d).slice(0, 5);
  const duracao = (m) => { m = Math.round(Number(m) || 0); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? String(r).padStart(2, '0') : ''}` : `${r} min`; };
  const MES_N = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  // ------------------------------------------------ cache da situação dos clientes (para as bolinhas)
  let sitCache = null, sitEm = 0;
  async function situacoes(forcar) {
    if (!ehAdmin()) return null;
    if (!forcar && sitCache && Date.now() - sitEm < 30000) return sitCache;
    try { sitCache = await P.api('GET', '/admin/financeiro/clientes'); sitEm = Date.now(); } catch (e) { return null; }
    return sitCache;
  }
  P.invalidarFinanceiro = () => { sitEm = 0; };

  // ================================================================== 💰 FINANCEIRO
  const finOrig = P.telas.financeiro;
  let abaF = 'clientes', filtroSit = '', buscaF = '';
  const ABAS_F = [['clientes', '👥 Por cliente'], ['painel', '📊 Painel geral'], ['cobrancas', '🧾 Cobranças']];
  const barraAbas = () => `<div class="abas fin-abas" role="tablist">${ABAS_F.map(([k, n]) => `<button role="tab" data-fa="${k}" aria-selected="${k === abaF}">${n}</button>`).join('')}</div>`;

  P.telas.financeiro = async function (el) {
    if (!ehAdmin()) { el.innerHTML = P.vazio('O financeiro fica no perfil Administrador.'); return; }
    if (abaF === 'cobrancas' && finOrig) {
      await finOrig.call(this, el); if (!el.isConnected) return;
      const t = el.querySelector('.titulo-tela'); if (t) t.insertAdjacentHTML('afterend', barraAbas());
      const o = el.onclick; el.onclick = (ev) => { const b = ev.target.closest('[data-fa]'); if (b) { abaF = b.dataset.fa; return P.telas.financeiro(el); } if (o) o(ev); };
      return;
    }
    el.innerHTML = `<div class="titulo-tela"><h2>Financeiro</h2><button class="bt peq laranja" id="nova-cob">+ Cobrança</button></div>${barraAbas()}<div id="fin-corpo">${P.carregando()}</div>`;
    const corpo = el.querySelector('#fin-corpo');
    el.onclick = (ev) => {
      const b = ev.target.closest('[data-fa]'); if (b) { abaF = b.dataset.fa; return P.telas.financeiro(el); }
      if (ev.target.closest('#nova-cob')) return P.novaCobranca(null, () => { P.invalidarFinanceiro(); P.telas.financeiro(el); });
      const c = ev.target.closest('[data-fc]'); if (c) return P.financeiroCliente(Number(c.dataset.fc), () => { P.invalidarFinanceiro(); if (el.isConnected) P.telas.financeiro(el); });
      const s = ev.target.closest('[data-sit]'); if (s) { filtroSit = filtroSit === s.dataset.sit ? '' : s.dataset.sit; return desenharClientes(corpo); }
      const ir = ev.target.closest('[data-ir-aba]'); if (ir) { ev.preventDefault(); abaF = ir.dataset.irAba; filtroSit = ir.dataset.filtro || ''; return P.telas.financeiro(el); }
    };
    try { if (abaF === 'painel') await painelGeral(corpo); else { await situacoes(true); desenharClientes(corpo); } }
    catch (e) { corpo.innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; }
  };
  P.telas.financeiro.titulo = (finOrig && finOrig.titulo) || 'Financeiro';

  function desenharClientes(corpo) {
    const r = sitCache || { clientes: [], contagem: {} }; const k = r.contagem || {};
    const q = buscaF.toLowerCase();
    const l = r.clientes.filter((c) => (!filtroSit || c.situacao === filtroSit) && (!q || String(c.nome).toLowerCase().includes(q) || String(c.telefone || '').includes(q)));
    const linha = (c) => { const [ic, nm, cor] = SIT[c.situacao];
      const det = c.situacao === 'devendo' ? `Deve <b>${P.brl(c.atrasado)}</b> atrasado${c.aberto > c.atrasado ? ` · ${P.brl(c.aberto)} em aberto` : ''}`
        : c.situacao === 'conferir' ? `Mandou comprovante · ${P.brl(c.aberto)} para conferir`
        : c.situacao === 'aberto' ? `${P.brl(c.aberto)} em aberto${c.prox_venc ? ' · vence ' + dCurta(c.prox_venc) : ''}`
        : `Em dia · já pagou ${P.brl0(c.pago)}`;
      return `<button type="button" class="fc-card sit-${cor}" data-fc="${c.id}" aria-label="${esc(c.nome)}: ${nm}"><span class="fc-ava">${P.ava(c.nome, c.foto)}<i class="fc-bol" title="${nm}"></i></span><span class="fc-txt"><b>${esc(c.nome)}</b><small>${det}</small></span><span class="fc-seta" aria-hidden="true">›</span></button>`; };
    corpo.innerHTML = `<div class="fc-filtros">${Object.entries(SIT).map(([s, [ic, nm]]) => `<button type="button" class="fc-filtro ${filtroSit === s ? 'on' : ''}" data-sit="${s}" aria-pressed="${filtroSit === s}"><i>${ic}</i><b>${k[s] || 0}</b><small>${nm}</small></button>`).join('')}</div>
      <div class="busca" style="margin:10px 0">${P.ICO.lupa}<input type="search" id="fc-busca" placeholder="Procurar cliente pelo nome ou telefone" value="${esc(buscaF)}"></div>
      ${l.length ? `<div class="fc-lista">${l.map(linha).join('')}</div>` : P.vazio(filtroSit ? 'Nenhum cliente nesta situação. 🎉' : 'Os clientes com cobrança aparecem aqui.')}
      <p class="sub" style="margin-top:10px">🔴 tem cobrança vencida · 🔵 mandou comprovante para você conferir · 🟡 tem cobrança em aberto, ainda no prazo · 🟢 tudo pago. Toque no cliente para ver tudo dele.</p>`;
    const bi = corpo.querySelector('#fc-busca'); let tm = null;
    bi.oninput = () => { buscaF = bi.value.trim(); clearTimeout(tm); tm = setTimeout(() => { const pos = bi.selectionStart; desenharClientes(corpo); const n = corpo.querySelector('#fc-busca'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* ok */ } } }, 250); };
  }

  // (v5.8.32) 📈 previsão do mês: já entrou + ainda vai entrar (+ atrasados se cobrar), trabalho marcado e quanto cada um gerou
  function previsaoHtml(v) {
    const pct = v.previsao_cobrando_atrasados ? Math.round((v.recebido / v.previsao_cobrando_atrasados) * 100) : 0;
    const pctVai = v.previsao_cobrando_atrasados ? Math.round((v.vai_entrar / v.previsao_cobrando_atrasados) * 100) : 0;
    const comp = v.mes_passado_ate_hoje ? Math.round(((v.recebido - v.mes_passado_ate_hoje) / v.mes_passado_ate_hoje) * 100) : null;
    const pessoas = v.pessoas.filter((p) => p.feitas || p.marcadas);
    return `<div class="cartao pv-box" style="margin-top:12px"><h3 style="margin:0 0 4px">📈 Previsão do mês</h3>
      <p class="sub" style="margin:0 0 10px">${v.dias_faltam ? `Faltam ${v.dias_faltam} dia${v.dias_faltam === 1 ? '' : 's'} para o fim do mês.` : 'Hoje é o último dia do mês.'}${comp != null ? ` Até hoje você recebeu <b class="${comp >= 0 ? 'pv-sobe' : 'pv-desce'}">${comp >= 0 ? '▲' : '▼'} ${Math.abs(comp)}%</b> ${comp >= 0 ? 'a mais' : 'a menos'} que no mesmo dia do mês passado.` : ''}</p>
      <div class="pv-grande"><b>${P.brl0(v.previsao)}</b><span>devem entrar neste mês</span>${v.atrasado ? `<small>${P.brl0(v.previsao_cobrando_atrasados)} se os atrasados pagarem</small>` : ''}</div>
      <div class="pv-barra" role="img" aria-label="${pct}% já recebido"><i class="pv-rec" style="width:${pct}%"></i><i class="pv-vai" style="width:${pctVai}%"></i></div>
      <div class="pv-leg"><span><i class="pv-rec"></i>Já entrou <b>${P.brl0(v.recebido)}</b></span><span><i class="pv-vai"></i>Ainda vai entrar <b>${P.brl0(v.vai_entrar)}</b>${v.n_vai_entrar ? ` <small>(${v.n_vai_entrar} cobrança${v.n_vai_entrar === 1 ? '' : 's'})</small>` : ''}</span>${v.atrasado ? `<span><i class="pv-atr"></i>Atrasado <b>${P.brl0(v.atrasado)}</b> <small>(${v.n_atrasados} cliente${v.n_atrasados === 1 ? '' : 's'})</small></span>` : ''}</div>
      ${v.marcado.visitas ? `<p class="sub" style="margin:8px 0 0">🗓️ Ainda tem <b>${v.marcado.visitas} visita${v.marcado.visitas === 1 ? '' : 's'}</b> marcada${v.marcado.visitas === 1 ? '' : 's'} até o fim do mês (${P.brl0(v.marcado.valor)} em trabalho).</p>` : ''}
      ${pessoas.length ? `<h4 style="margin:12px 0 6px">Quanto cada um gerou no mês</h4><div class="pv-pessoas">${pessoas.map((p) => `<div class="pv-p" style="--cor:${esc(p.cor || '#F28C38')}">${P.ava(p.nome, p.foto, 'peq')}<span><b>${esc(p.nome)}${p.freelancer ? ' <small>(freelancer)</small>' : ''}</b><small>${p.feitas} visita${p.feitas === 1 ? '' : 's'} feita${p.feitas === 1 ? '' : 's'}${p.marcadas ? ` · ${p.marcadas} marcada${p.marcadas === 1 ? '' : 's'}` : ''}</small></span><em>${P.brl0(p.gerado)}${p.a_gerar ? `<small>+ ${P.brl0(p.a_gerar)} marcado</small>` : ''}</em></div>`).join('')}</div>
        <small class="sub">Conta pelo valor da visita de cada pedido (visita feita em dupla conta metade para cada um).</small>` : ''}
      ${v.atrasados.length ? `<h4 style="margin:12px 0 6px">Para cobrar agora</h4><div class="fc-lista">${v.atrasados.map((c) => `<button type="button" class="fc-card sit-vermelho" data-fc="${c.id}"><span class="fc-ava">${P.ava(c.nome, c.foto)}<i class="fc-bol"></i></span><span class="fc-txt"><b>${esc(c.nome)}</b><small><b>${P.brl(c.atrasado)}</b> atrasado</small></span></button>`).join('')}</div>` : ''}
    </div>`;
  }
  async function painelGeral(corpo) {
    const [d, eq, pv] = await Promise.all([P.api('GET', '/admin/financeiro/painel'), P.api('GET', '/admin/equipe/mes').catch(() => null), P.api('GET', '/admin/financeiro/previsao').catch(() => null)]);
    const max = Math.max(1, ...d.meses.map((m) => Math.max(m.recebido, m.a_receber)));
    const W = 340, H = 170, base = 140, bw = 18, passo = W / d.meses.length;
    const barras = d.meses.map((m, i) => { const x = i * passo + passo / 2; const h1 = (m.recebido / max) * 110, h2 = (m.a_receber / max) * 110; const [a, mm] = m.mes.split('-');
      return `<g><title>${MES_N[Number(mm) - 1]}/${a}: recebido ${P.brl(m.recebido)} · a receber ${P.brl(m.a_receber)}</title>
        <rect x="${x - bw - 1}" y="${base - h1}" width="${bw}" height="${Math.max(h1, 1)}" rx="4" fill="#3FA266"></rect><rect x="${x + 1}" y="${base - h2}" width="${bw}" height="${Math.max(h2, 1)}" rx="4" fill="#E8A33D"></rect>
        <text x="${x}" y="${base + 16}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".75">${MES_N[Number(mm) - 1]}</text></g>`; }).join('');
    const kpi = (cls, v, t, extra) => `<div class="kpi ${cls}"><b>${v}</b><span>${t}</span>${extra ? `<small class="sub">${extra}</small>` : ''}</div>`;
    corpo.innerHTML = `<div class="kpis fin-kpis">
        ${kpi('menta', P.brl0(d.recebido_mes), 'Faturado neste mês', `${d.pagos_mes} pagamento${d.pagos_mes === 1 ? '' : 's'} · ${d.pagantes_mes} cliente${d.pagantes_mes === 1 ? '' : 's'}`)}
        ${kpi('mel', P.brl0(d.a_receber), 'A receber (em aberto)', d.vence_mes ? P.brl0(d.vence_mes) + ' vence neste mês' : '')}
        ${kpi('rosa', P.brl0(d.atrasado), 'Atrasado (vencido)', d.atrasado ? '<a href="#" data-ir-aba="clientes" data-filtro="devendo">ver quem deve ›</a>' : 'ninguém atrasado 🎉')}
        ${kpi('', P.brl0(d.recebido_ano), 'Faturado no ano', d.ticket_medio ? 'ticket médio ' + P.brl0(d.ticket_medio) : '')}
        ${d.conferir ? kpi('azul', P.brl0(d.conferir), 'Comprovantes para conferir', '<a href="#" data-ir-aba="clientes" data-filtro="conferir">conferir ›</a>') : ''}</div>
      ${pv ? previsaoHtml(pv) : ''}
      <div class="cartao" style="margin-top:12px"><h3 style="margin:0 0 6px">Últimos 6 meses</h3>
        <div class="fin-leg"><span><i style="background:#3FA266"></i>Recebido</span><span><i style="background:#E8A33D"></i>A receber</span></div>
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Recebido e a receber por mês" style="width:100%;max-width:560px;height:auto;display:block;margin:0 auto;color:var(--tinta)"><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="currentColor" opacity=".15"></line>${barras}</svg>
        <details class="fin-tabela"><summary>Ver em tabela</summary><table><thead><tr><th>Mês</th><th>Recebido</th><th>A receber</th></tr></thead><tbody>${d.meses.map((m) => `<tr><td>${MES_N[Number(m.mes.slice(5)) - 1]}/${m.mes.slice(0, 4)}</td><td>${P.brl(m.recebido)}</td><td>${P.brl(m.a_receber)}</td></tr>`).join('')}</tbody></table></details></div>
      <div class="cartao" style="margin-top:12px"><h3 style="margin:0 0 8px">Quem está devendo</h3>${d.devedores.length ? `<div class="fc-lista">${d.devedores.map((c) => { const [ic, nm, cor] = SIT[c.situacao];
          return `<button type="button" class="fc-card sit-${cor}" data-fc="${c.id}"><span class="fc-ava">${P.ava(c.nome, c.foto)}<i class="fc-bol"></i></span><span class="fc-txt"><b>${esc(c.nome)}</b><small>${c.atrasado ? `<b>${P.brl(c.atrasado)}</b> atrasado · ` : ''}${P.brl(c.aberto)} em aberto</small></span><span class="fc-seta">›</span></button>`; }).join('')}</div>` : '<p class="sub">Ninguém devendo. 🎉</p>'}</div>
      ${d.formas.length ? `<div class="cartao" style="margin-top:12px"><h3 style="margin:0 0 8px">Como pagaram neste mês</h3><div class="chips">${d.formas.map((f) => `<span class="etq">${esc({ pix: 'Pix', ted: 'Transferência', dinheiro: 'Dinheiro' }[f.forma] || f.forma)}: ${P.brl(f.total)}</span>`).join('')}</div></div>` : ''}
      ${eq && eq.equipe.length ? `<div class="cartao" style="margin-top:12px"><h3 style="margin:0 0 8px">👥 Escalas da equipe neste mês</h3>${cardsEquipe(eq.equipe)}<a class="bt peq claro" href="#/ponto" style="margin-top:8px">Abrir a folha de ponto</a></div>` : ''}`;
  }

  // ------------------------------------------------ 💰 o financeiro de UM cliente
  P.montarFinCliente = async function (box, id, depois) {
    box.innerHTML = P.carregando();
    let d; try { d = await P.api('GET', '/admin/financeiro/clientes/' + id); } catch (e) { box.innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; return; }
    const c = d.cliente; const [ic, nm, cor] = SIT[c.situacao] || SIT.em_dia;
    const grupos = [['⚠️ Atrasadas', d.pagamentos.filter((p) => p.atrasado)], ['🔎 Para conferir', d.pagamentos.filter((p) => p.status === 'em_analise')],
      ['⏳ Em aberto (no prazo)', d.pagamentos.filter((p) => p.status === 'pendente' && !p.atrasado)], ['✅ Pagas', d.pagamentos.filter((p) => p.status === 'pago')], ['✖️ Canceladas', d.pagamentos.filter((p) => p.status === 'cancelado')]].filter((g) => g[1].length);
    const pct = c.total ? Math.round((c.pago / c.total) * 100) : 100;
    const msgZap = c.aberto ? `Olá, ${String(c.nome).split(' ')[0]}! Tudo bem? Passando para lembrar ${c.atrasado ? `do valor em aberto de ${P.brl(c.atrasado)} (vencido)` : `do valor de ${P.brl(c.aberto)}${c.prox_venc ? ' com vencimento em ' + dBR(c.prox_venc) : ''}`}. Você paga pelo Pix no site, em Pagamentos. Qualquer dúvida, é só chamar. 🐾` : '';
    box.innerHTML = `<div class="fcd">
      <div class="fcd-topo sit-${cor}"><span class="fc-ava grande">${P.ava(c.nome, c.foto)}<i class="fc-bol"></i></span><div><b class="fcd-nome">${esc(c.nome)}</b><span class="fcd-sit">${ic} ${nm}</span>${c.prox_venc ? `<small class="sub">Próximo vencimento: ${dBR(c.prox_venc)}</small>` : ''}</div></div>
      <div class="kpis fin-kpis"><div class="kpi"><b>${P.brl0(c.total)}</b><span>Total cobrado</span></div><div class="kpi menta"><b>${P.brl0(c.pago)}</b><span>Já pagou</span></div>
        <div class="kpi mel"><b>${P.brl0(c.aberto)}</b><span>Em aberto</span></div><div class="kpi rosa"><b>${P.brl0(c.atrasado)}</b><span>Atrasado</span></div></div>
      <div class="fcd-prog" role="img" aria-label="${pct}% pago"><i style="width:${pct}%"></i></div><small class="sub">${pct}% do total já foi pago</small>
      <div class="linha-bts" style="margin:12px 0">${msgZap && c.telefone ? `<a class="bt peq verde" href="${P.zap(c.telefone, msgZap)}" target="_blank" rel="noopener">💬 Cobrar no WhatsApp</a>` : ''}<button type="button" class="bt peq laranja" data-fcd-nova>+ Cobrança</button><a class="bt peq claro" href="#/clientes/${c.id}/cuidados">🐾 Ficha do cliente</a></div>
      ${grupos.length ? grupos.map(([t, l]) => `<h4 class="fcd-g">${t} <small>${l.length} · ${P.brl(l.reduce((s, p) => s + Number(p.valor), 0))}</small></h4><div class="cartao lista" style="padding:4px 12px">${l.map((p) => P.itemPagamento(p)).join('')}</div>`).join('') : P.vazio('Nenhuma cobrança ainda.')}
      ${d.contratos.length ? `<h4 class="fcd-g">🗓️ Cuidados <small>${d.contratos.length}</small></h4><div class="fcd-cts">${d.contratos.map((k) => `<a class="fcd-ct" href="#/clientes/${c.id}/cuidados"><span><b>${esc(k.plano)}</b><small>#${k.id} · desde ${dBR(k.inicio)} · ${k.feitas}/${k.total_visitas} visitas · ${esc((P.ST_CT || {})[k.status] || k.status)}</small></span><span class="fcd-ct-v"><b>${P.brl(k.valor_total)}</b><small>${k.aberto ? `falta ${P.brl(k.aberto)}` : k.pago ? 'pago ✓' : ''}</small></span></a>`).join('')}</div>` : ''}</div>`;
    box.onclick = (ev) => {
      const b = ev.target.closest('[data-pag]'); if (b) { const p = d.pagamentos.find((x) => String(x.id) === b.dataset.pag); if (p) P.abrirPagamento(p, c, () => { P.invalidarFinanceiro(); P.montarFinCliente(box, id, depois); }); return; }
      if (ev.target.closest('[data-fcd-nova]')) P.novaCobranca(c, () => { P.invalidarFinanceiro(); P.montarFinCliente(box, id, depois); });
    };
  };
  P.financeiroCliente = function (id, depois) {
    const f = P.folha('💰 Financeiro do cliente', '<div id="fcd-box"></div>', { aoFechar: depois });
    P.montarFinCliente(f.querySelector('#fcd-box'), id);
    f.addEventListener('click', (ev) => { if (ev.target.closest('a[href^="#/clientes/"]')) { const h = ev.target.closest('a').getAttribute('href'); ev.preventDefault(); f.fechar(); setTimeout(() => { location.hash = h; }, 300); } });
  };

  // ================================================================== 👥 EQUIPE NO MÊS (escalas, sem valores)
  function cardsEquipe(l) {
    return `<div class="eqm">${l.map((e) => { const dif = e.feitas - ((e.mes_passado || {}).feitas || 0);
      return `<div class="eqm-card" style="--cor:${esc(e.cor || '#F28C38')}"><div class="eqm-topo">${P.ava(e.nome, e.foto, 'peq')}<b>${esc(e.nome)}</b><small>${e.especialidade === 'gatos' ? '🐱 gatos' : e.especialidade === 'caes' ? '🐶 cães' : '🐶🐱 cães e gatos'}</small></div>
        <div class="eqm-num"><b>${e.feitas}</b><span>escala${e.feitas === 1 ? '' : 's'} feita${e.feitas === 1 ? '' : 's'}</span>${(e.mes_passado || {}).feitas || e.feitas ? `<em class="${dif >= 0 ? 'sobe' : 'desce'}">${dif >= 0 ? '▲' : '▼'} ${Math.abs(dif)} vs mês passado</em>` : ''}</div>
        <div class="eqm-dados"><span><b>${duracao(e.minutos)}</b>no ponto</span><span><b>${e.clientes}</b>cliente${e.clientes === 1 ? '' : 's'}</span><span><b>${e.dias}</b>dia${e.dias === 1 ? '' : 's'}</span><span><b>${e.marcadas}</b>ainda marcada${e.marcadas === 1 ? '' : 's'}</span>${e.dispensadas ? `<span><b>${e.dispensadas}</b>dispensada${e.dispensadas === 1 ? '' : 's'}</span>` : ''}${e.corrigidos ? `<span><b>${e.corrigidos}</b>ponto corrigido</span>` : ''}</div></div>`; }).join('')}</div>`;
  }
  P.equipeMesCard = async function (el, mes) {
    const t = el.querySelector('.titulo-tela'); if (!t) return;
    const box = document.createElement('div'); box.className = 'cartao eqm-box'; box.innerHTML = '<p class="sub" style="margin:0">Contando as escalas do mês…</p>'; t.after(box);
    try { const r = await P.api('GET', '/admin/equipe/mes?mes=' + mes); if (!box.isConnected) return;
      if (!r.equipe.length) { box.remove(); return; }
      box.innerHTML = `<h3 style="margin:0 0 8px">${ehAdmin() ? '👥 Escalas da equipe no mês' : '🗓️ O meu mês'}</h3>${cardsEquipe(r.equipe)}<small class="sub">Conta as escalas do mês (não mostra valores). Corrija a entrada ou a saída tocando em ✏️ na linha da folha.</small>`;
    } catch (e) { box.remove(); }
  };

  // (o "Mais" já vem separado por assunto desde a v5.6: não mexe)

  // ================================================================== 🔴🟢 bolinha da conta na lista de clientes
  const cliOrig = P.telas.clientes;
  if (cliOrig) {
    P.telas.clientes = async function (el, partes) {
      const r = await cliOrig.apply(this, arguments); if (!el.isConnected || (partes && partes[0]) || !ehAdmin()) return r;
      const res = el.querySelector('#res'); if (!res) return r;
      const pintar = async () => { const s = await situacoes(); if (!s || !res.isConnected) return; const por = {}; s.clientes.forEach((c) => { por[c.id] = c; });
        res.querySelectorAll('[data-cli]').forEach((b) => { if (b.querySelector('.fc-bol-cli')) return; const c = por[b.dataset.cli]; const sit = c ? c.situacao : 'em_dia'; const [ic, nm, cor] = SIT[sit];
          const alvo = b.querySelector('.ava') || b; const i = document.createElement('i'); i.className = 'fc-bol-cli sit-' + cor; i.title = 'Conta: ' + nm; i.setAttribute('aria-label', 'Conta: ' + nm);
          if (alvo.parentElement) { alvo.parentElement.style.position = alvo.parentElement.style.position || 'relative'; alvo.insertAdjacentElement('afterend', i); } }); };
      pintar(); new MutationObserver(() => pintar()).observe(res, { childList: true });
      return r;
    };
    P.telas.clientes.titulo = cliOrig.titulo;
  }

  // ================================================================== 🔄 servidor ainda atualizando?
  //  O painel (Cloudflare) atualiza em 1 minuto; o servidor (Render) leva 3 a 5. Enquanto isso, um aviso claro em vez de "Endereço não encontrado".
  const BUILD = '5.8.40';
  async function conferirServidor(tent) {
    try { const base = P.api_base ? P.api_base() : ''; const r = await fetch(base.replace(/\/$/, '') + '/versao-sistema', { cache: 'no-store' }); const j = r.ok ? await r.json() : null;
      const ok = j && String(j.build || '') >= BUILD; let b = document.getElementById('aviso-servidor');
      if (ok) { if (b) { b.remove(); P.toast && P.toast('✅ Servidor atualizado. Pode usar tudo.'); } return; }
      if (!b) { b = document.createElement('div'); b.id = 'aviso-servidor'; b.setAttribute('role', 'status'); b.innerHTML = '⏳ <b>O servidor está terminando de atualizar</b> (leva de 3 a 5 minutos depois do envio). Algumas funções novas ainda dão erro: espere um pouquinho.'; document.body.appendChild(b); }
      if ((tent || 0) < 40) setTimeout(() => conferirServidor((tent || 0) + 1), 30000);
    } catch (e) { /* sem internet: o painel já avisa */ }
  }
  setTimeout(() => conferirServidor(0), 4000);

  // ================================================================== 👤 MINHA CONTA do TuTu e da CARINA (perfis de trabalho)
  //  Cada um com a sua conta: disponibilidade (folgas), o meu mês, corrigir horários, avisos, tema. O Administrador cuida do resto.
  const ehPerfil = () => !!(P.eu && P.eu.perfil_restrito);
  const mfOrig = P.modoFreela;
  if (mfOrig) P.modoFreela = function () {
    const r = mfOrig.apply(this, arguments);
    if (ehPerfil()) {
      if (!P.MENU.some((m) => m.k === 'disponibilidade')) { const i = P.MENU.findIndex((m) => m.k === 'ponto'); P.MENU.splice(i >= 0 ? i + 1 : P.MENU.length, 0, { k: 'disponibilidade', n: 'Minha disponibilidade', i: 'agenda', cor: '#FFE9B3' }); }
      const cfgOrig = P.telas.config;
      P.telas.config = async function (el) { await cfgOrig.apply(this, arguments); if (!el.isConnected) return; contaPerfil(el); };
      P.telas.config.titulo = 'Minha conta';
    }
    return r;
  };
  async function contaPerfil(el) {
    const ref = el.querySelector('.cartao'); if (!ref) return;
    const nome = String(P.eu.nome || '').split(' ')[0]; const esp = P.eu.especialidade === 'gatos' ? '🐱 cuida de gatos' : P.eu.especialidade === 'caes' ? '🐶 cuida de cães' : '🐶🐱 cuida de cães e gatos';
    ref.innerHTML = `<div class="mc-topo">${P.ava(P.eu.nome, P.eu.foto)}<div><b>${esc(P.eu.nome)}</b><small>${esp}</small></div></div>
      <p class="sub" style="margin:8px 0 0">Esta é a sua conta de trabalho, ${esc(nome)}: escalas, ponto, diário e fotos. Preços, equipe, clientes e financeiro ficam no perfil Administrador (botão lá embaixo).</p>`;
    const sec = document.createElement('div'); sec.className = 'mc-secoes';
    sec.innerHTML = `<div class="mc-atalhos">
        <a class="mc-at" href="#/disponibilidade"><i>🗓️</i><b>Minha disponibilidade</b><small>Fechar e abrir os meus dias e horários</small></a>
        <a class="mc-at" href="#/feitas"><i>✏️</i><b>Corrigir meus horários</b><small>Entrada e saída das escalas</small></a>
        <a class="mc-at" href="#/ponto"><i>🧾</i><b>Folha de ponto</b><small>Tudo do mês, com ✏️ em cada linha</small></a>
        <a class="mc-at" href="#/visitas"><i>📋</i><b>Minha escala</b><small>Hoje e todos os próximos dias</small></a></div>
      <div class="cartao" id="mc-mes"><div class="titulo-tela" style="margin:0"></div></div>
      <div class="cartao grade"><h3 style="margin:0">⚙️ Preferências deste aparelho</h3>
        <label class="interruptor"><span><b>🔔 Avisos neste aparelho</b><br><small class="sub">Escala nova, mudança de horário e lembretes.</small></span><input type="checkbox" class="chave" id="mc-push"></label>
        <label class="interruptor"><span><b>🌙 Tema escuro</b></span><input type="checkbox" class="chave" id="mc-tema" ${P.temaEscuro && P.temaEscuro() ? 'checked' : ''}></label>
        <div class="msg" id="mc-msg"></div></div>`;
    ref.after(sec);
    if (P.equipeMesCard) P.equipeMesCard(sec.querySelector('#mc-mes'), P.hoje().slice(0, 7)).then(() => { const c = sec.querySelector('#mc-mes'); const box = c.querySelector('.eqm-box'); if (box) { c.replaceWith(box); } else c.remove(); });
    const ps = sec.querySelector('#mc-push');
    if (P.pushPossivel && P.pushPossivel()) { P.pushEstado().then((on) => { ps.checked = !!on; }); ps.onchange = async () => { const m = sec.querySelector('#mc-msg'); if (!ps.checked) { m.className = 'msg'; m.textContent = 'Para desligar, use as configurações do navegador (cadeado ao lado do endereço).'; ps.checked = true; return; }
      try { await P.ligarPushAparelho(); m.className = 'msg ok'; m.textContent = 'Avisos ligados neste aparelho ✅'; } catch (e) { ps.checked = false; m.className = 'msg erro'; m.textContent = e.message; } }; }
    else { ps.disabled = true; ps.closest('.interruptor').querySelector('small').textContent = 'Neste aparelho os avisos chegam pelo app instalado.'; }
    const tm = sec.querySelector('#mc-tema'); tm.onchange = () => P.mudarTema && P.mudarTema(tm.checked);
  }

  // ------------------------------------------------ 🗓️ MINHA DISPONIBILIDADE (cada um a sua agenda)
  let dispMes = null;
  P.telas.disponibilidade = async function (el) {
    const hoje = P.hoje(); dispMes = dispMes || hoje.slice(0, 8) + '01';
    const d1 = new Date(dispMes + 'T12:00:00Z'); const ini = P.somaDias(dispMes, -d1.getUTCDay()); const mesNum = d1.getUTCMonth();
    const mes = await P.api('GET', `/admin/escala/mes?de=${ini}`); if (!el.isConnected) return;
    const nomeMes = d1.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    el.innerHTML = `<div class="titulo-tela"><h2>Minha disponibilidade</h2></div>
      <div class="cartao disp-como"><b>Como funciona a sua agenda</b><ul>
        <li><i>🗓️</i><span>Você trabalha todos os dias, no horário da <b>Semana fixa</b>.</span></li>
        <li><i>⏱️</i><span>Cada visita é <b>1 hora</b> na casa do cliente. Ex.: 09:00 na Vila Mariana, 12:00 em outro cliente… O site já conta o tempo para ir de uma casa até a outra.</span></li>
        <li><i>🌐</i><span>O cliente vê no site <b>só os horários em que você está livre</b>, com o seu nome, e pede a escala para os próximos dias.</span></li>
        <li><i>🔒</i><span>Não pode num horário? <b>Toque no dia e feche só aquela hora</b> (ou o dia todo, na folga). Abriu de novo, o site volta a mostrar na hora. A agenda do outro não muda.</span></li></ul></div>
      <div class="cartao cal-esc"><div class="cal-topo"><button class="bt peq claro" data-dm="-1" aria-label="Mês anterior">‹</button><b>${esc(nomeMes)}</b><button class="bt peq claro" data-dm="1" aria-label="Próximo mês">›</button></div>
        <div class="cal-sem">${P.DSEM.map((x) => `<span>${x}</span>`).join('')}</div>
        <div class="cal-grade">${mes.map((d) => { const m = new Date(d.data + 'T12:00:00Z').getUTCMonth(); const st = !d.trabalha ? 'folga' : d.fechado ? 'fechado' : '';
          return `<button type="button" data-dd="${d.data}" class="${st} ${m !== mesNum ? 'fora' : ''} ${d.data === hoje ? 'hoje' : ''} ${d.data < hoje ? 'passou' : ''}" ${d.data < hoje ? 'disabled' : ''} aria-label="${P.dataBR(d.data)}${d.fechado ? ', fechado' : ''}${d.visitas ? ', ' + d.visitas + ' escala(s)' : ''}"><b>${Number(d.data.slice(8))}</b><span>${d.visitas ? '<i class="pt v"></i>' : ''}${d.horas_fechadas ? '<i class="pt f"></i>' : ''}</span></button>`; }).join('')}</div>
        <div class="legenda"><span><i class="pt v"></i>tenho escala</span><span><i class="pt f"></i>horário fechado</span><span><i class="lg-f"></i>dia fechado</span></div></div>`;
    el.onclick = async (ev) => {
      const m = ev.target.closest('[data-dm]'); if (m) { const x = new Date(dispMes + 'T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() + Number(m.dataset.dm)); dispMes = x.toISOString().slice(0, 8) + '01'; return P.telas.disponibilidade(el); }
      const b = ev.target.closest('[data-dd]'); if (!b) return; abrirDia(b.dataset.dd, () => { if (el.isConnected) P.telas.disponibilidade(el); });
    };
  };
  P.telas.disponibilidade.titulo = 'Minha disponibilidade';
  // (v5.8.30) o dia em HORÁRIOS: cada hora com a situação (livre no site, visita, fechado); um toque fecha ou abre aquela hora
  async function abrirDia(data, depois) {
    const n1 = (x) => String(x || '').trim().split(/\s+/)[0];
    const titulo = new Date(data + 'T12:00:00Z').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    let f = null;
    const conteudo = async () => {
      const d = await P.api('GET', '/admin/escala/dia?data=' + data); const fat = d.fatias || [];
      const livres = fat.filter((x) => x.estado === 'livre').length, vis = fat.filter((x) => x.estado === 'visita' || x.estado === 'pedido').length, fech = fat.filter((x) => x.estado === 'fechado').length;
      const bt = (x) => x.estado === 'visita' || x.estado === 'pedido' ? `<button type="button" class="dh-h vis" disabled><b>${esc(x.hora)}</b><small>🐾 ${esc(n1(x.cliente) || 'cliente')}${x.estado === 'pedido' ? ' (pedido)' : ''}</small></button>`
        : x.estado === 'fechado' ? `<button type="button" class="dh-h fech" data-ac="${x.dia_todo ? 'abrir-dia' : 'abrir-bl'}" data-bl="${x.bloqueio_id || ''}" aria-label="${esc(x.hora)} fechado. Tocar para abrir"><b>${esc(x.hora)}</b><small>🔒 ${x.motivo ? esc(x.motivo) : 'fechado'}</small></button>`
        : `<button type="button" class="dh-h livre" data-ac="fechar-h" data-de="${esc(x.hora)}" data-ate="${esc(x.ate)}" aria-label="${esc(x.hora)} livre. Tocar para fechar"><b>${esc(x.hora)}</b><small>🟢 livre no site</small></button>`;
      const pers = (d.periodos || []).map((p) => ({ ...p, l: fat.filter((x) => x.periodo === p.id) })).filter((p) => p.l.length);
      const semPer = fat.filter((x) => !(d.periodos || []).some((p) => p.id === x.periodo));
      const ic = { manha: '🌅', tarde: '☀️', noite: '🌙' };
      return `<div class="grade disp-dia">
        <div class="dh-resumo"><span class="ok">🟢 ${livres} livre${livres === 1 ? '' : 's'}</span><span class="vi">🐾 ${vis} com cliente</span><span class="fe">🔒 ${fech} fechado${fech === 1 ? '' : 's'}</span></div>
        ${d.dia_fechado ? '<div class="cartao dh-aviso"><b>🔒 Dia todo fechado.</b> Os clientes não veem horários seus neste dia.<button class="bt verde cheio" data-ac="abrir-dia" style="margin-top:8px">🔓 Abrir o dia</button></div>'
          : `<p class="sub" style="margin:0">Toque numa hora <b>livre</b> para fechar. Toque numa hora <b>fechada</b> para abrir de novo. As horas com cliente continuam marcadas.</p>`}
        ${(pers.length ? pers : [{ id: 'x', nome: 'Horários', l: semPer }]).map((p) => { const lv = p.l.filter((x) => x.estado === 'livre');
          return `<section class="dh-per"><div class="dh-per-cab"><b>${ic[p.id] || '🕘'} ${esc(p.nome)}</b>${!d.dia_fechado && lv.length > 1 ? `<button type="button" class="bt peq claro" data-ac="fechar-h" data-de="${esc(lv[0].hora)}" data-ate="${esc(lv[lv.length - 1].ate)}">🔒 Fechar este período</button>` : ''}</div><div class="dh-grade">${p.l.map(bt).join('')}</div></section>`; }).join('')}
        ${d.dia_fechado ? '' : `<details class="dh-mais"><summary>Folga ou compromisso o dia todo</summary><label class="campo"><span>Motivo (só a equipe vê)</span><input type="text" id="dd-mot" maxlength="80" placeholder="Ex.: folga, médico"></label><button class="bt perigo cheio" data-ac="fechar-dia">🔒 Fechar o dia todo</button></details>`}
        <div class="msg" id="dd-msg"></div></div>`;
    };
    const html = await conteudo();
    f = P.folha(titulo.charAt(0).toUpperCase() + titulo.slice(1), html, { aoFechar: depois });
    const corpo = () => f.querySelector('.disp-dia');
    f.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-ac]'); if (!b || b.disabled) return; const msg = f.querySelector('#dd-msg'); b.disabled = true;
      try {
        if (b.dataset.ac === 'fechar-dia') await P.api('POST', '/admin/escala/fechar', { data, dia_todo: true, motivo: (f.querySelector('#dd-mot') || {}).value || '' });
        if (b.dataset.ac === 'abrir-dia') await P.api('POST', '/admin/escala/abrir', { data, dia_todo: true });
        if (b.dataset.ac === 'fechar-h') await P.api('POST', '/admin/escala/fechar', { data, de: b.dataset.de, ate: b.dataset.ate, motivo: (f.querySelector('#dd-mot') || {}).value || '' });
        if (b.dataset.ac === 'abrir-bl') await P.api('POST', '/admin/escala/abrir', { data, bloqueio_id: b.dataset.bl });
        P.toast(b.dataset.ac.startsWith('fechar') ? '🔒 Fechado: o site já não mostra' : '🔓 Aberto: o site já mostra de novo');
        const c = corpo(); if (c) c.outerHTML = await conteudo();
      } catch (e) { b.disabled = false; if (msg) { msg.className = 'msg erro'; msg.textContent = e.message; } } });
  }
  // (v5.8.30) 📅 Meu perfil › o link da MINHA agenda: as minhas escalas no Central TuTu, na TV e no Google Agenda (com lembretes)
  (function () {
    const orig = P.telas.meuperfil; if (!orig || orig.agenda) return;
    const novo = async function (el, partes) {
      await orig.call(this, el, partes); if (!el.isConnected) return;
      if (P.modoPainel && P.modoPainel() === 'admin') return;   // o Administrador não atende: o link é de quem trabalha (TuTu, CARINA…)
      let L; try { L = await P.api('GET', '/admin/minha-agenda/link'); } catch (e) { return; } if (!el.isConnected || el.querySelector('#mag')) return;
      const box = document.createElement('div'); box.className = 'cartao grade mag'; box.id = 'mag';
      const desenhar = () => { box.innerHTML = `<h2 style="margin:0">📅 Minha agenda no Central TuTu, na TV e no Google Agenda</h2>
        <p class="sub" style="margin:0">Cole este link uma vez e as <b>suas</b> escalas aparecem sozinhas lá (só as suas), com hora, cliente, bairro, pets e rota. Mudou ou saiu uma escala, muda lá também em poucos minutos.</p>
        <label class="campo"><span>Link da sua agenda</span><input type="text" readonly value="${esc(L.ics)}" id="mag-ics" onclick="this.select()"></label>
        <div class="linha-bts"><button type="button" class="bt laranja" data-mag="copiar">📋 Copiar link</button><button type="button" class="bt claro" data-mag="json">📋 Copiar link em lista (Central TuTu)</button>
          <a class="bt claro" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(L.webcal)}" target="_blank" rel="noopener">➕ Pôr no Google Agenda</a></div>
        <details class="mag-dica"><summary>Lembretes e despertador</summary><p class="sub" style="margin:6px 0">Já vem com lembrete <b>1 hora</b> e <b>15 minutos</b> antes. Para outros, acrescente no fim do link, por exemplo <code>?lembretes=240,180,60,15</code> (4 h, 3 h, 1 h e 15 min antes).
          No link em lista, cada dia com escala de manhã traz um <b>despertador sugerido</b> (1h30 antes da primeira escala; mude com <code>&acordar=120</code>).</p></details>
        <div class="linha-bts" style="justify-content:space-between;align-items:center"><small class="sub">🔒 O link funciona como uma senha: não mande para ninguém. Vazou? Troque.</small><button type="button" class="bt peq perigo" data-mag="trocar">🔄 Trocar link</button></div>
        <div class="mag-acoes"><h3 style="margin:0">🎙️ Comandos pelo Central TuTu</h3>
          <p class="sub" style="margin:4px 0 8px">Com o código de ações, o Central TuTu (voz ou botão) pode: <b>avisar o cliente "estou a caminho"</b>, <b>fechar ou abrir um horário seu</b>, dizer seus <b>horários livres</b> e o <b>resumo do dia</b>. Mexe só no que é seu.</p>
          ${A && A.ligado ? `<label class="campo"><span>Código de ações (termina em …${esc(A.codigo_fim)})</span><input type="text" readonly value="${esc(A.base)}" onclick="this.select()"></label>
            <div class="linha-bts"><button type="button" class="bt laranja" data-mag="acao-copiar">📋 Copiar código de ações</button><button type="button" class="bt claro" data-mag="acao-trocar">🔄 Trocar</button><button type="button" class="bt peq perigo" data-mag="acao-desligar">Desligar</button></div>`
            : '<button type="button" class="bt laranja" data-mag="acao-ligar">🎙️ Ligar comandos pelo Central TuTu</button>'}</div>`; };
      let A = null; try { A = await P.api('GET', '/admin/minha-agenda/acoes'); } catch (e) { A = null; }
      desenhar(); el.appendChild(box);
      const copiar = async (t) => { try { await navigator.clipboard.writeText(t); P.toast('Link copiado ✅'); } catch (e) { const i = box.querySelector('#mag-ics'); i.value = t; i.select(); document.execCommand('copy'); P.toast('Link copiado ✅'); i.value = L.ics; } };
      box.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-mag]'); if (!b) return;
        if (b.dataset.mag === 'copiar') return copiar(L.ics);
        if (b.dataset.mag === 'json') return copiar(L.json);
        if (b.dataset.mag === 'acao-copiar') return copiar(A.base);
        if (['acao-ligar', 'acao-trocar', 'acao-desligar'].includes(b.dataset.mag)) {
          if (b.dataset.mag !== 'acao-ligar' && !(await P.confirmar(b.dataset.mag === 'acao-desligar' ? 'Desligar os comandos? O Central TuTu para de conseguir avisar e fechar horários.' : 'Trocar o código? O antigo para de funcionar e você cola o novo no Central TuTu.', b.dataset.mag === 'acao-desligar' ? 'Desligar' : 'Trocar', true))) return;
          try { A = await P.api('POST', '/admin/minha-agenda/acoes', { desligar: b.dataset.mag === 'acao-desligar' }); desenhar(); P.toast(A.ligado ? '🎙️ Comandos ligados: copie o código e cole no Central TuTu' : 'Comandos desligados'); } catch (e) { P.toast(e.message); } return; }
        if (b.dataset.mag === 'trocar') { if (!(await P.confirmar('Trocar o link? O link antigo para de funcionar e você cola o novo no Central TuTu / Google Agenda.', 'Trocar', true))) return;
          try { L = await P.api('POST', '/admin/minha-agenda/trocar'); desenhar(); P.toast('Link trocado ✅ Cole o novo onde usava o antigo.'); } catch (e) { P.toast(e.message); } } });
    };
    novo.agenda = true; novo.titulo = orig.titulo || 'Meu perfil'; P.telas.meuperfil = novo;
  })();
  // (v5.8.31) 🛠️ Administrador › Configurações: o CÓDIGO DO ADMINISTRADOR para o Central TuTu (operação, pedidos, 💰 financeiro e avisos)
  (function () {
    const orig = P.telas.config; if (!orig || orig.central) return;
    const novo = async function (el, partes) {
      await orig.call(this, el, partes); if (!el.isConnected || !(P.modoPainel && P.modoPainel() === 'admin')) return;
      let K; try { K = await P.api('GET', '/admin/central-adm'); } catch (e) { return; } if (!el.isConnected || el.querySelector('#cadm')) return;
      const box = document.createElement('div'); box.className = 'cartao grade mag'; box.id = 'cadm';
      const desenhar = () => { box.innerHTML = `<h2 style="margin:0">📲 Central TuTu (Administrador)</h2>
        <p class="sub" style="margin:0">Com este código, o Central TuTu responde <b>"como está a operação hoje"</b>, <b>"tem pedido novo"</b>, <b>"quanto entrou hoje/no mês"</b>, <b>"tem pagamento atrasado"</b> e toca os <b>avisos do Administrador</b> (os mesmos do sininho). O financeiro fica só aqui: o código da CARINA e o do TuTu (perfis) não veem dinheiro.</p>
        ${K.ligado ? `<label class="campo"><span>Código do Administrador (termina em …${esc(K.codigo_fim)})</span><input type="text" readonly value="${esc(K.base)}" onclick="this.select()"></label>
          <div class="linha-bts"><button type="button" class="bt laranja" data-cadm="copiar">📋 Copiar código</button><button type="button" class="bt claro" data-cadm="trocar">🔄 Trocar</button><button type="button" class="bt peq perigo" data-cadm="desligar">Desligar</button></div>`
          : '<button type="button" class="bt laranja" data-cadm="ligar">📲 Ligar o Central TuTu do Administrador</button>'}
        <small class="sub">🔒 Este código mostra o financeiro: é como uma senha. Não mande para ninguém. Vazou? Troque.</small>`; };
      desenhar(); el.appendChild(box);
      box.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-cadm]'); if (!b) return; const a = b.dataset.cadm;
        if (a === 'copiar') { try { await navigator.clipboard.writeText(K.base); } catch (e) { const i = box.querySelector('input'); i.select(); document.execCommand('copy'); } return P.toast('Código copiado ✅'); }
        if (a !== 'ligar' && !(await P.confirmar(a === 'desligar' ? 'Desligar? O Central TuTu para de ver a operação, os pedidos e o financeiro.' : 'Trocar o código? O antigo para de funcionar.', a === 'desligar' ? 'Desligar' : 'Trocar', true))) return;
        try { K = await P.api('POST', '/admin/central-adm', { desligar: a === 'desligar' }); desenhar(); P.toast(K.ligado ? '📲 Ligado: copie o código e cole no Central TuTu' : 'Desligado'); } catch (e) { P.toast(e.message); } });
    };
    novo.central = true; novo.titulo = orig.titulo; P.telas.config = novo;
  })();
  // (v5.8.32) 🛡️ Administrador › Configurações: SEGURANÇA (acessos, aparelho novo, senhas erradas, cadastros falsos barrados, clientes suspeitos)
  (function () {
    const orig = P.telas.config; if (!orig || orig.seguranca) return;
    const quando = (d) => { try { return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
    const novo = async function (el, partes) {
      await orig.call(this, el, partes); if (!el.isConnected || !(P.modoPainel && P.modoPainel() === 'admin')) return;
      if (el.querySelector('#cseg')) return;
      const box = document.createElement('div'); box.className = 'cartao grade mag'; box.id = 'cseg'; box.innerHTML = '<h2 style="margin:0">🛡️ Segurança</h2><p class="sub" style="margin:0">Carregando…</p>'; el.appendChild(box);
      const desenhar = async () => {
        let d; try { d = await P.api('GET', '/admin/seguranca'); } catch (e) { box.innerHTML = `<h2 style="margin:0">🛡️ Segurança</h2><p class="msg erro">${esc(e.message)}</p>`; return; }
        if (!box.isConnected) return;
        box.innerHTML = `<h2 style="margin:0">🛡️ Segurança</h2>
          <p class="sub" style="margin:0">Cadastro com dados falsos não entra. Senha errada 5 vezes em 30 min trava a conta por 30 min (você é avisado na 3ª e na 5ª). Entrou de um aparelho novo → você recebe o aviso e o cliente também. Senha nova precisa ter 8+ letras e números, sem sequência, nome ou telefone.</p>
          ${d.suspeitos.length ? `<details ${d.suspeitos.length <= 5 ? 'open' : ''}><summary><b>🚩 Clientes com dados suspeitos (${d.suspeitos.length})</b> <small class="sub">confira e decida</small></summary>${d.suspeitos.map((x) => `<div class="seg-l"><span><b>${esc(x.nome)}</b><small>${esc(x.motivos.join(' · '))} · desde ${quando(x.criado_em)}</small></span><span class="linha-bts"><button type="button" class="bt peq claro" data-seg="confiavel" data-id="${x.id}">✅ É de verdade</button><button type="button" class="bt peq perigo" data-seg="bloquear" data-id="${x.id}">🚫 Bloquear</button></span></div>`).join('')}</details>` : '<p class="sub" style="margin:0">🚩 Nenhum cliente com dados suspeitos. 👍</p>'}
          <details><summary><b>📱 Últimos acessos (${d.acessos.length})</b></summary>${d.acessos.length ? d.acessos.map((a) => `<div class="seg-l"><span><b>${esc(a.nome || '#' + a.conta_id)}</b> <small>${a.tipo === 'cliente' ? 'cliente' : 'painel'}${a.novo ? ' · <b class="seg-novo">aparelho novo</b>' : ''}</small><small>${esc(a.aparelho || '')} · ${quando(a.criado_em)}${a.ip ? ` · <a href="https://ipinfo.io/${encodeURIComponent(a.ip)}" target="_blank" rel="noopener">${esc(a.ip)}</a>` : ''}</small></span>${a.tipo === 'cliente' ? `<button type="button" class="bt peq claro" data-seg="derrubar" data-id="${a.conta_id}" title="Tira essa conta de todos os aparelhos">🔒 Derrubar</button>` : ''}</div>`).join('') : '<p class="sub">Ainda sem acessos registrados.</p>'}</details>
          <details><summary><b>🔑 Senhas erradas (${d.erradas.length})</b></summary>${d.erradas.length ? d.erradas.map((a) => `<div class="seg-l"><span><b>${esc(a.acao)}</b><small>${esc(a.detalhe || '')} · ${quando(a.criado_em)}</small></span></div>`).join('') : '<p class="sub">Nenhuma. 👍</p>'}</details>
          <details><summary><b>⛔ Cadastros falsos barrados (${d.barrados.length})</b></summary>${d.barrados.length ? d.barrados.map((a) => `<div class="seg-l"><span><b>${esc(a.nome || '—')}</b><small>${esc(a.motivos || '')} · ${quando(a.criado_em)}</small><small>${esc(a.aparelho || '')}${a.ip ? ` · <a href="https://ipinfo.io/${encodeURIComponent(a.ip)}" target="_blank" rel="noopener">${esc(a.ip)}</a>` : ''}</small></span></div>`).join('') : '<p class="sub">Nenhum. 👍</p>'}</details>
          <small class="sub">Os avisos de segurança chegam no sininho e no celular (se os avisos do Administrador estiverem ligados).</small>`;
      };
      desenhar();
      box.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-seg]'); if (!b) return; const a = b.dataset.seg;
        const txt = { confiavel: 'Marcar como cliente de verdade? Ele sai da lista de suspeitos.', bloquear: 'Bloquear este cliente? Ele sai de todos os aparelhos e não entra mais (dá para liberar em Clientes).', derrubar: 'Tirar esta conta de todos os aparelhos? A pessoa entra de novo com a senha.' }[a];
        if (!(await P.confirmar(txt, a === 'confiavel' ? 'Confirmar' : a === 'bloquear' ? 'Bloquear' : 'Derrubar', a !== 'confiavel'))) return;
        try { await P.api('POST', `/admin/seguranca/cliente/${b.dataset.id}/${a}`); P.toast(a === 'confiavel' ? '✅ Marcado' : a === 'bloquear' ? '🚫 Bloqueado' : '🔒 Sessões derrubadas'); desenhar(); } catch (e) { P.toast(e.message); } });
    };
    novo.seguranca = true; novo.central = orig.central; novo.titulo = orig.titulo; P.telas.config = novo;
  })();
})();
