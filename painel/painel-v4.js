// ======================================================================
// Painel v4 — 📥 Pedidos (caem no perfil certo: cão → TuTu, gato → Carina…) e 💰 Preços por pet e por hora.
// ======================================================================
(function () {
  'use strict';
  const { $, $$, esc } = P;
  const msg = (el, t, ok) => { if (!el) return; el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; };
  const DSEM = P.DSEM;
  const horasTxt = (h) => String(h).replace('.', ',') + 'h';
  const nomeEq = (id) => (P.equipe.find((e) => e.id === Number(id)) || {}).nome || '—';

  // ------------------------------------------------ 📥 pedidos
  let abaPed = 'em_analise';
  P.telas.pedidos = async (el) => {
    const $ = (x) => el.querySelector(x);   // só dentro desta tela (se mudar de tela no meio, não mexe na outra)
    const pf = P.perfilAtual();
    const l = await P.api('GET', `/admin/pedidos?status=${abaPed}${pf ? '&perfil=' + pf.id : ''}`);
    el.innerHTML = `<div class="titulo-tela"><h2>Pedidos${pf ? ` · ${esc(pf.nome.split(' ')[0])}` : ''}</h2><button class="bt peq claro" id="ped-perfil">${pf ? '👀 Ver de todos' : '🙋 Só os meus'}</button></div>
      <div class="chips" style="margin-bottom:12px"><label class="chip"><input type="radio" name="aba-ped" value="em_analise" ${abaPed === 'em_analise' ? 'checked' : ''}><span>📥 Esperando resposta</span></label><label class="chip"><input type="radio" name="aba-ped" value="recusado" ${abaPed === 'recusado' ? 'checked' : ''}><span>✖ Recusados</span></label></div>
      ${abaPed === 'em_analise' ? '<p class="sub" style="margin:-4px 0 12px">Todo pedido passa pela sua verificação: confira, <b>✏️ ajuste</b> se o cliente montou errado e <b>👥 forme a equipe</b>. Só depois disso o cliente vê quem vai na casa dele e paga.</p>' : ''}
      ${l.length ? l.map(cardPedido).join('') : P.vazio(abaPed === 'em_analise' ? (pf ? `Nenhum pedido para ${pf.nome.split(' ')[0]} agora. 🎉` : 'Nenhum pedido esperando. 🎉') : 'Nenhum pedido recusado.', true)}`;
    $('#ped-perfil').onclick = () => P.trocarPerfil(pf ? 'todos' : (P.eu ? P.eu.id : 'todos'));
    el.onchange = (ev) => { if (ev.target.name === 'aba-ped') { abaPed = ev.target.value; P.telas.pedidos(el); } };
    el.onclick = async (ev) => {
      const b = ev.target.closest('[data-acao]'); if (!b) return; const k = l.find((x) => String(x.id) === b.dataset.id); if (!k) return;
      if (b.dataset.acao === 'ajustar' && P.formCuidado) return P.formCuidado({ modo: 'ajustar', pedidoId: k.id, depois: () => { P.contadores(); P.telas.pedidos(el); } });
      if (b.dataset.acao === 'aceitar') return aceitar(k, () => { P.contadores(); P.telas.pedidos(el); });
      if (b.dataset.acao === 'passar') return passar(k, () => { P.contadores(); P.telas.pedidos(el); });
      if (b.dataset.acao === 'recusar') return recusar(k, () => { P.contadores(); P.telas.pedidos(el); });
      if (b.dataset.acao === 'zap') return;
    };
  };
  P.telas.pedidos.titulo = 'Pedidos';
  function resumoPedido(k) {
    const d = k.detalhe || {}; const C = d.casa, S = d.passeio;
    const pets = k.pets_info || [];
    const linhas = [];
    if (C) {
      linhas.push(`🏡 <b>${esc((d.plano || {}).nome || 'Cuidado em casa')}</b> · ${esc((d.recorrencia || {}).nome || '')} · ${(C.visitas_dia || 1) > 1 ? C.visitas_dia + ' horários' : '1 horário'} de ${horasTxt(C.horas)} por dia · ${esc((C.faixas || [C.chegada + ' às ' + C.fim]).join(' e '))}`);
      if (C.horas_incluidas) linhas.push(`📅 Diária: ${C.horas_incluidas} horas por dia${C.valor_diarias ? ` · ${P.brl(C.valor_diarias)}` : ''}`);
      if (Number(C.horas_extras_dia) > 0) linhas.push(`<span class="ped-extra">⏱️ <b>Hora extra: +${C.horas_extras_dia}h por dia</b> · ${P.brl(C.valor_horas_extras)} · <i>confira a agenda: dá para aceitar só a diária</i></span>`);
      if (C.hora_extra_recusada) linhas.push('⏱️ Hora extra não coube na agenda: ficou só a diária.');
      const ag0 = ((C.agenda || [])[0] || {}).data; const pedidoEm = k.criado_em ? new Date(new Date(k.criado_em).getTime() - 3 * 3600e3).toISOString().slice(0, 10) : null;
      if (ag0 && pedidoEm && (new Date(ag0 + 'T12:00:00Z') - new Date(pedidoEm + 'T12:00:00Z')) / 864e5 <= 1) linhas.push('⚡ <b>Pedido de última hora</b> (sem taxa, mesmo valor da diária)');
      if (C.grupo && C.grupo.profissionais > 1) linhas.push('👥 <b>Dois cuidadores de animais</b> (4 ou mais pets)');
      if (C.saida_cao) linhas.push(C.saida_inclusa || !C.valor_saida ? `🦮 Saidinha de ${C.saida_minutos || 30} min inclusa` : `🦮 Saída com o cão · ${P.brl(C.valor_saida)}`);
      if (C.itens_cao || C.itens_gato) linhas.push(`🧸 Levar itens nossos: ${[C.itens_cao ? C.itens_cao + ' de cão' : '', C.itens_gato ? C.itens_gato + ' de gato' : ''].filter(Boolean).join(' + ')} · ${P.brl(C.valor_itens)}`);
      if (C.banho) linhas.push(`🛁 Banho em casa · ${P.brl(C.valor_banho)}`);
      if ((C.dias_festivos || []).length) linhas.push(`🎉 Datas festivas: ${C.dias_festivos.map((x) => `${P.dataBR(x.data).slice(0, 5)} ${esc(x.nome)}`).join(', ')}`);
    } else if (S) {
      linhas.push(`🦮 <b>${esc((d.plano || {}).nome || 'Só passeio')}</b> · ${S.saidas} saídas de ${horasTxt(S.horas)} · ${esc((d.horario || {}).nome || '')} · ${esc((S.dias_semana || []).map((x) => DSEM[x]).join(', '))} · ${esc((d.recorrencia || {}).nome || '')}`);
      if ((S.dias_festivos || []).length) linhas.push(`🎉 Datas festivas: ${S.dias_festivos.map((x) => `${P.dataBR(x.data).slice(0, 5)} ${esc(x.nome)}`).join(', ')}`);
    }
    const datas = ((C || S || {}).agenda || []).map((a) => a.data); const uni = [...new Set(datas)];
    return { pets, linhas, uni };
  }
  function cardPedido(k) {
    const { pets, linhas, uni } = resumoPedido(k);
    const resp = (k.responsaveis || []);
    const dias = uni.length <= 6 ? uni.map((x) => `${DSEM[new Date(x + 'T12:00:00Z').getUTCDay()]} ${P.dataBR(x).slice(0, 5)}`).join(' · ') : `${P.dataBR(uni[0])} a ${P.dataBR(uni[uni.length - 1])} · ${uni.length} dias`;
    return `<div class="cartao pedido-card" data-pedido="${k.id}">
      <div class="ficha-topo">${P.ava(k.cliente, k.cliente_foto)}<div style="flex:1;min-width:0"><b>${esc(k.cliente)}</b><div class="sub">${esc(k.bairro || '')} · pedido #${k.id} · ${P.quando(k.criado_em)}</div></div><b class="ped-valor">${P.brl(k.valor_total)}</b></div>
      <div class="ped-pets">${pets.map((p) => `<span class="ped-pet ${p.especie}">${p.especie === 'gato' ? '🐱' : '🐶'} ${esc(p.nome)}${p.mordeu && p.mordeu !== 'nao' ? ' ⚠️' : ''}</span>`).join('')}</div>
      <div class="ped-linhas">${linhas.map((x) => `<div>${x}</div>`).join('')}<div>🗓️ ${esc(dias)}</div>${k.obs ? `<div>💬 “${esc(k.obs)}”</div>` : ''}${k.motivo_recusa ? `<div>✖ ${esc(k.motivo_recusa)}</div>` : ''}</div>
      ${k.status === 'em_analise' ? `<div class="ped-resp"><span class="sub">Vai cuidar:</span>${resp.length ? resp.map((e) => `<span class="ped-eq" style="--pf:${esc(e.cor || '#FF8A3D')}">${P.ava(e.nome, e.foto, 'peq')}${esc(e.nome.split(' ')[0])}</span>`).join('') : '<b>ninguém ainda</b>'}</div>
        ${(k.conflitos || []).length ? `<div class="alerta suave" style="margin:8px 0 0">⚠️ Já tem cuidado marcado: ${k.conflitos.map((x) => `${esc(x.nome.split(' ')[0])} ${P.dataBR(x.data).slice(0, 5)} ${esc(P.horaDe(x.horario))}`).join(', ')}</div>` : ''}
        <div class="linha-bts" style="margin-top:12px"><button class="bt claro" data-acao="ajustar" data-id="${k.id}">✏️ Ajustar pedido</button><button class="bt verde" data-acao="aceitar" data-id="${k.id}">👥 Formar equipe e aceitar</button><button class="bt claro" data-acao="passar" data-id="${k.id}">🔁 Passar para…</button><button class="bt perigo peq" data-acao="recusar" data-id="${k.id}">✖ Recusar</button>
          ${k.telefone ? `<a class="bt peq claro" href="${P.zap(k.telefone, `Olá, ${(k.cliente || '').split(' ')[0]}! Recebemos o seu pedido #${k.id}.`)}" target="_blank" rel="noopener" data-acao="zap" data-id="${k.id}">WhatsApp</a>` : ''}</div>` : ''}
    </div>`;
  }
  function seletorEquipe(k, nome, valor, opcional) {
    return `<label class="campo"><span>${esc(nome)}</span><select data-sel="${opcional ? 2 : 1}">${opcional ? '<option value="">— ninguém —</option>' : ''}${P.equipe.map((e) => `<option value="${e.id}" ${Number(valor) === e.id ? 'selected' : ''}>${esc(e.nome)} · ${{ caes: 'cães', gatos: 'gatos', ambos: 'cães e gatos' }[e.especialidade] || ''}</option>`).join('')}</select></label>`;
  }
  function folhaResp(titulo, k, botao, acao, depois) {
    const dois = !!(k.detalhe && k.detalhe.casa && k.detalhe.casa.grupo && k.detalhe.casa.grupo.profissionais > 1) || !!k.cuidador2_id;
    const sug = (k.detalhe && k.detalhe.sugestao) || [];   // (v5.0) pedido sem responsável: já vem com a sugestão marcada
    const f = P.folha(titulo, `<div class="grade">${seletorEquipe(k, dois ? '1º cuidador' : 'Quem vai cuidar', k.cuidador_id || sug[0])}${dois ? seletorEquipe(k, '2º cuidador', k.cuidador2_id || sug[1], true) : ''}
      <p class="sub" style="margin:0">${acao === 'aceitar' ? 'Ao aceitar, as visitas entram na agenda de quem vai cuidar e o cliente recebe o Pix para pagar. Só agora ele vê quem vai.' : 'O pedido vai para a caixa de quem você escolher.'}</p>
      ${acao === 'aceitar' && k.detalhe && k.detalhe.casa && Number(k.detalhe.casa.valor_horas_extras) > 0 ? (() => { const C = k.detalhe.casa; const ord = (C.chegadas || []).slice().sort(); const n = Math.min(ord.length, Number(C.incluidas) || 2);
        return `<div class="cartao he-box"><label class="interruptor"><span><b>⏱️ Aceitar a hora extra (+${C.horas_extras_dia}h por dia · ${P.brl(C.valor_horas_extras)})</b><br><small class="sub">Só se couber na agenda. Desmarque para aceitar só a diária (${C.horas_incluidas || 2} horas por dia): o valor cai para ${P.brl(Number(k.valor_total) - Number(C.valor_horas_extras))} e o cliente é avisado.</small></span><input type="checkbox" class="chave" id="fr-he" checked></label>
          <div class="escondido" id="fr-he-hor"><small class="sub">Quais ${n} horários ficam?</small><div class="chips">${ord.map((h, i) => `<label class="chip"><input type="checkbox" data-he-h="${h}" ${i < n ? 'checked' : ''}><span>${h}</span></label>`).join('')}</div></div></div>`; })() : ''}
      ${acao === 'aceitar' && P.eu && P.eu.papel === 'dono' ? `<label class="interruptor rd-junto"><span><b>🤝 Pedir também um freelancer na Rodrigues</b><br><small class="sub">Para as visitas deste pedido. Quem aceitar no app Rodrigues Freelancers assume (até lá fica com quem você escolheu acima).</small></span><input type="checkbox" class="chave" id="fr-rd"></label>
        <label class="campo escondido" id="fr-rd-valor"><span>Valor por hora para o freelancer (R$)</span><input type="number" min="10" max="500" step="1" placeholder="Ex.: 35"></label>` : ''}
      <div class="msg" id="fr-msg"></div><button class="bt ${acao === 'aceitar' ? 'verde' : 'laranja'} cheio" id="fr-ok">${esc(botao)}</button></div>`, { aoFechar: depois });
    const he = f.querySelector('#fr-he'); if (he) { const nMax = Math.min(((k.detalhe.casa.chegadas) || []).length, Number(k.detalhe.casa.incluidas) || 2);
      he.onchange = () => f.querySelector('#fr-he-hor').classList.toggle('escondido', he.checked);
      f.querySelectorAll('[data-he-h]').forEach((i) => { i.onchange = () => { const on = f.querySelectorAll('[data-he-h]:checked'); if (on.length > nMax) { i.checked = false; P.toast(`São ${nMax} horários na diária.`); } }; }); }
    const rdc = f.querySelector('#fr-rd'); if (rdc) rdc.onchange = () => f.querySelector('#fr-rd-valor').classList.toggle('escondido', !rdc.checked);
    f.querySelector('#fr-ok').onclick = async (ev) => {
      const corpo = { cuidador_id: f.querySelector('[data-sel="1"]').value, cuidador2_id: f.querySelector('[data-sel="2"]') ? f.querySelector('[data-sel="2"]').value || null : null };
      if (he && !he.checked) { corpo.sem_hora_extra = true; corpo.manter_horarios = [...f.querySelectorAll('[data-he-h]:checked')].map((i) => i.dataset.heH); }
      const rd = f.querySelector('#fr-rd'); if (rd && rd.checked) corpo.rodrigues = { valor_hora: f.querySelector('#fr-rd-valor input').value };
      ev.target.disabled = true;
      try { let rr = null; if (acao === 'aceitar') rr = await P.api('POST', `/admin/pedidos/${k.id}/aceitar`, corpo); else await P.api('PUT', `/admin/pedidos/${k.id}/responsavel`, corpo);
        P.toast(acao === 'aceitar' ? (rr && rr.rodrigues ? (rr.rodrigues.erro ? 'Pedido aceito. Rodrigues: ' + rr.rodrigues.erro : `Pedido aceito 🎉 e pedido #${rr.rodrigues.id} na Rodrigues ${rr.rodrigues.status === 'enviada' ? 'enviado' : 'na fila'}.`) : 'Pedido aceito! O cliente já pode pagar. 🎉') : `Pedido passado para ${nomeEq(corpo.cuidador_id).split(' ')[0]}.`, 6000); f.fechar(); }
      catch (e) { ev.target.disabled = false; msg(f.querySelector('#fr-msg'), e.message); }
    };
  }
  const aceitar = (k, depois) => folhaResp('Formar equipe · pedido #' + k.id, k, '✅ Confirmar a equipe e mandar o Pix', 'aceitar', depois);
  const passar = (k, depois) => folhaResp('Passar pedido #' + k.id, k, '🔁 Passar', 'passar', depois);
  function recusar(k, depois) {
    const f = P.folha('Recusar pedido #' + k.id, `<div class="grade"><div class="chips">${['Não temos agenda para esses dias.', 'Esse bairro ainda não é atendido.', 'Precisamos conversar antes de confirmar.'].map((t) => `<button type="button" class="chip" data-m="${esc(t)}"><span>${esc(t)}</span></button>`).join('')}</div>
      <label class="campo"><span>Motivo (o cliente vê)</span><textarea id="rc-motivo">Não temos agenda para esses dias.</textarea></label><div class="msg" id="rc-msg"></div><button class="bt perigo cheio" id="rc-ok">✖ Recusar e avisar o cliente</button></div>`, { aoFechar: depois });
    f.addEventListener('click', (ev) => { const c = ev.target.closest('[data-m]'); if (c) f.querySelector('#rc-motivo').value = c.dataset.m; });
    f.querySelector('#rc-ok').onclick = async (ev) => { ev.target.disabled = true; try { await P.api('POST', `/admin/pedidos/${k.id}/recusar`, { motivo: f.querySelector('#rc-motivo').value }); P.toast('Pedido recusado. O cliente foi avisado.'); f.fechar(); } catch (e) { ev.target.disabled = false; msg(f.querySelector('#rc-msg'), e.message); } };
  }

  // ------------------------------------------------ 💰 preços (v4)
  P.telas.planos = async (el) => {
    const $ = (x) => el.querySelector(x);   // só dentro desta tela (se mudar de tela no meio, não mexe na outra)
    const todo = await P.api('GET', '/admin/config'); const cfg = todo.planos; const TF = todo.tarefas || { cao: [], gato: [] };
    const K = cfg.casa, S = cfg.passeio_hora, X = cfg.extras, F = cfg.festivas || { auto: true, extras: [], ignorar: [] };
    const VD = K.valor_dia || K.valor_hora || { cao: 90, gato: 80 }, VDF = K.valor_dia_festivo || K.valor_hora_festivo || VD, VX = K.valor_hora_extra || { cao: 80, gato: 70 }, HI = Number(K.horas_incluidas) || 2;
    const hoje = P.hoje(); const prox = (todo.feriados || []).filter((x) => x.data >= hoje).slice(0, 24);
    const sec = (id, ic, titulo, sub, corpo, aberto) => `<details class="cfg-sec" id="sec-${id}" ${aberto ? 'open' : ''}><summary><span class="cfg-ic">${ic}</span><span><b>${esc(titulo)}</b><small>${esc(sub)}</small></span></summary><div class="cfg-corpo">${corpo}</div></details>`;
    const n = (id, v, extra) => `<input type="number" min="0" step="1" id="${id}" value="${v == null ? '' : v}" ${extra || ''}>`;
    el.innerHTML = `<div class="titulo-tela"><h2>Preços</h2></div>
      <div class="cartao exemplo-preco" id="exemplo"></div>
      <form id="fpl">
      ${sec('casa', '🏡', 'Cuidado em casa', `Diária (${HI} horas) 🐶 R$ ${VD.cao} · 🐱 R$ ${VD.gato} · hora extra 🐶 R$ ${VX.cao} · 🐱 R$ ${VX.gato}`, `
        <div class="cartao preco-diaria"><b>📅 Diária, por pet</b><p class="sub" style="margin:4px 0 10px">É o que o cliente paga por dia por pet. Dá direito a <b>${HI} horas por dia</b> (${HI} horários de 1 hora), de preferência seguidos (ex.: 9h e 10h). O site e o app falam assim.</p>
          <div class="grade g2"><label class="campo"><span>🐶 Diária do cão · R$</span>${n('k-cao', VD.cao)}</label><label class="campo"><span>🐱 Diária do gato · R$</span>${n('k-gato', VD.gato)}</label>
          <label class="campo"><span>🎉 Diária do cão em data festiva · R$</span>${n('k-fcao', VDF.cao)}</label><label class="campo"><span>🎉 Diária do gato em data festiva · R$</span>${n('k-fgato', VDF.gato)}</label>
          <label class="campo"><span>Horas que a diária cobre</span>${n('k-hinc', HI, 'min="1" max="12"')}</label></div></div>
        <div class="cartao" style="background:var(--areia);border:0;margin-top:4px"><b>⏱️ Hora extra, por pet</b><p class="sub" style="margin:4px 0 10px">Cada hora além das ${HI} da diária (um horário a mais no dia). Depende da agenda: ao aceitar o pedido, você pode aceitar só a diária. Em data festiva, a hora extra sobe a mesma diferença da diária.</p>
          <div class="grade g2"><label class="campo"><span>🐶 Hora extra do cão · R$</span>${n('k-xcao', VX.cao)}</label><label class="campo"><span>🐱 Hora extra do gato · R$</span>${n('k-xgato', VX.gato)}</label></div></div>
        <div class="cartao" style="background:var(--areia);border:0;margin-top:4px"><b>⚡ Pedido de última hora</b><p class="sub" style="margin:4px 0 10px">Pedido para hoje (ou até amanhã) com horário livre: a diária muda para o valor abaixo, por pet, com as mesmas ${HI} horas por direito. Pedido feito à noite para o mesmo dia: só a quantidade de horas abaixo naquele dia.</p>
          <label class="interruptor"><span><b>Cobrar valor de última hora</b></span><input type="checkbox" class="chave" id="k-uh-on" ${(K.ultima_hora || {}).ativo !== false ? 'checked' : ''}></label>
          <div class="grade g2"><label class="campo"><span>🐶 Diária de última hora · R$</span>${n('k-uh-cao', ((K.ultima_hora || {}).valor_dia || {}).cao ?? 100)}</label><label class="campo"><span>🐱 Diária de última hora · R$</span>${n('k-uh-gato', ((K.ultima_hora || {}).valor_dia || {}).gato ?? 100)}</label>
          <label class="campo"><span>Vale para pedidos para</span><select id="k-uh-dias"><option value="0" ${Number((K.ultima_hora || {}).dias ?? 1) === 0 ? 'selected' : ''}>Só hoje</option><option value="1" ${Number((K.ultima_hora || {}).dias ?? 1) === 1 ? 'selected' : ''}>Hoje e amanhã</option></select></label>
          <label class="campo"><span>"À noite" começa às</span><input type="time" id="k-uh-noite" value="${esc((K.ultima_hora || {}).noite_desde || '18:00')}"></label><label class="campo"><span>Horas no dia, se pedir à noite</span><input type="number" min="1" max="4" id="k-uh-h" value="${(K.ultima_hora || {}).noite_horas || 1}"></label></div></div>
        <div class="cartao" style="background:var(--areia);border:0;margin-top:4px"><b>🦮 Saidinha do cão durante o cuidado</b><p class="sub" style="margin:4px 0 10px">Incluída: todo cão ganha a saidinha em cada horário de 1 hora, sem custo (o site mostra isso). Cobrada à parte: o cliente marca se quiser e paga o valor por cão/dia. O passeio sozinho (Só passeio) continua com o valor por hora lá embaixo.</p>
          <div class="grade g2"><label class="campo"><span>Como funciona</span><select id="k-saida-modo"><option value="inclusa" ${K.saida_cao.ativo !== false && K.saida_cao.inclusa !== false ? 'selected' : ''}>Incluída no cuidado</option><option value="cobrada" ${K.saida_cao.ativo !== false && K.saida_cao.inclusa === false ? 'selected' : ''}>Cobrada à parte</option><option value="desligada" ${K.saida_cao.ativo === false ? 'selected' : ''}>Desligada</option></select></label>
          <label class="campo"><span>Minutos de saidinha por horário</span><input type="number" min="5" max="60" step="5" id="k-saida-min" value="${Number(K.saida_cao.minutos) || 30}"></label><label class="campo"><span>Se cobrada à parte · R$ por cão/dia</span>${n('k-saida', K.saida_cao.valor)}</label></div></div>
        <div class="grade g2"><label class="campo"><span>Máximo de pets pelo site</span>${n('k-max', K.max_pets, 'max="10"')}</label>
          <label class="campo"><span>Horários por dia (máximo, contando os extras)</span><input type="number" min="1" max="6" id="k-maxv" value="${(K.visitas_dia || {}).max || 3}"></label></div>
        <label class="campo"><span>Explicação das visitas no site</span><input type="text" id="k-vtexto" maxlength="300" value="${esc((K.visitas_dia || {}).texto || '')}"></label>
        <h3 style="margin:14px 0 6px">Por quanto tempo</h3><div id="k-per">${(K.periodos || []).map(linhaPer).join('')}</div><button type="button" class="bt peq claro" id="k-per-mais">+ Período</button>
        <label class="campo" style="margin-top:10px"><span>Texto no site</span><textarea id="k-texto">${esc(K.texto || '')}</textarea></label>`, true)}
      ${sec('grupos', '👨‍👩‍👧', 'Planos por quantidade de pets', (K.grupos || []).map((g) => g.nome).join(' · '), `
        <p class="sub" style="margin:0 0 10px">Todos os pets da casa entram juntos, como família. O plano sai sozinho pela quantidade de pets. A partir de quantos pets vão 2 cuidadores de animais, você escolhe em cada um.</p>
        <div id="k-grupos">${(K.grupos || []).map(linhaGrupo).join('')}</div>`)}
      ${sec('passeio', '🦮', 'Só passeio (cães)', S.ativo ? `R$ ${S.valor_hora} por hora de saída` : 'desligado', `
        <label class="interruptor"><span><b>Mostrar a aba "Só passeio" no site</b></span><input type="checkbox" class="chave" id="s-on" ${S.ativo !== false ? 'checked' : ''}></label>
        <div class="grade g2"><label class="campo"><span>R$ por hora de saída (por cão)</span>${n('s-valor', S.valor_hora)}</label><label class="campo"><span>🎉 Em data festiva (R$/hora)</span>${n('s-festivo', S.valor_hora_festivo)}</label>
          <label class="campo"><span>🕧 Saída de 30 min · R$ por cão</span>${n('s-meia', S.valor_meia ?? 50)}</label><label class="campo"><span>🎉 30 min em data festiva · R$</span>${n('s-meia-f', S.valor_meia_festivo ?? S.valor_meia ?? 50)}</label>
          <label class="campo"><span>Durações que o cliente escolhe (0.5 = 30 min)</span><input type="text" id="s-horas" value="${esc((S.horas || []).join(' '))}" placeholder="0.5 1 2"></label><label class="campo"><span>Opções de semanas</span><input type="text" id="s-semanas" value="${esc((S.semanas || []).join(', '))}" placeholder="1, 2, 4"></label>
          <label class="campo"><span>Máximo de cães por passeio</span>${n('s-max', S.max_caes, 'max="6"')}</label></div>
        <h3 style="margin:14px 0 6px">Saídas do dia (o cliente escolhe de 1 a ${(S.periodos_dia || []).length})</h3><div id="s-per">${(S.periodos_dia || []).map(linhaSaida).join('')}</div><button type="button" class="bt peq claro" id="s-per-mais">+ Saída</button>
        <label class="campo" style="margin-top:10px"><span>Texto no site</span><textarea id="s-texto">${esc(S.texto || '')}</textarea></label>`)}
      ${sec('extras', '🧸', 'Extras', `Itens nossos: cão R$ ${X.itens_nossos.valor_cao} · gato R$ ${X.itens_nossos.valor_gato}${X.banho.ativo ? ' · banho R$ ' + X.banho.valor : ''}`, `
        <label class="interruptor"><span><b>Levar itens nossos (brinquedo, coleira…)</b><br><small class="sub">O padrão é usar tudo do cliente. Se ele quiser os seus, paga por item, uma vez por pedido.</small></span><input type="checkbox" class="chave" id="x-itens-on" ${X.itens_nossos.ativo !== false ? 'checked' : ''}></label>
        <div class="grade g2"><label class="campo"><span>🐶 Por item de cão (R$)</span>${n('x-cao', X.itens_nossos.valor_cao)}</label><label class="campo"><span>🐱 Por item de gato (R$)</span>${n('x-gato', X.itens_nossos.valor_gato)}</label></div>
        <label class="campo"><span>Explicação no site</span><textarea id="x-itens-texto">${esc(X.itens_nossos.texto || '')}</textarea></label>
        <label class="interruptor"><span><b>🛁 Banho em casa (área externa, produtos do cliente)</b><br><small class="sub">Valor por pet. Só liga com o valor preenchido.</small></span><input type="checkbox" class="chave" id="x-banho-on" ${X.banho.ativo ? 'checked' : ''}></label>
        <div class="grade g2"><label class="campo"><span>Banho · R$ por pet</span>${n('x-banho', X.banho.valor)}</label></div>`)}
      ${sec('festivas', '🎉', 'Datas festivas', `${F.auto !== false ? 'Feriados automáticos' : 'Só as datas que você colocar'} · ${(F.extras || []).length} extra(s)`, `
        <label class="interruptor"><span><b>Feriados nacionais e de São Paulo automáticos</b><br><small class="sub">Natal, Ano Novo, Carnaval, Páscoa… Desmarque uma data abaixo para ela valer o preço normal.</small></span><input type="checkbox" class="chave" id="f-auto" ${F.auto !== false ? 'checked' : ''}></label>
        <div class="festivas-lista">${prox.map((x) => `<label class="opcao-f"><input type="checkbox" data-fer="${x.data}" ${(F.ignorar || []).includes(x.data) ? '' : 'checked'}><span><b>${P.dataBR(x.data).slice(0, 5)}</b> ${esc(x.nome)}</span></label>`).join('')}</div>
        <h3 style="margin:14px 0 6px">Datas suas (temporada, férias…)</h3><div id="f-extras">${(F.extras || []).map(linhaFest).join('')}</div><button type="button" class="bt peq claro" id="f-mais">+ Data festiva</button>`)}
      ${sec('regras', '📋', 'Regras e checklist', `Cancelamento até ${cfg.cancelamento_horas}h antes · antecedência ${cfg.antecedencia_dias} dia(s)`, `
        <div class="grade g2"><label class="campo"><span>Cancelamento grátis até (horas antes)</span><input type="number" min="0" max="240" id="canc" value="${cfg.cancelamento_horas}"></label><label class="campo"><span>Antecedência mínima (dias)</span><input type="number" min="0" max="30" id="antec" value="${cfg.antecedencia_dias}"></label></div>
        <label class="interruptor"><span><b>Visita de apresentação grátis</b></span><input type="checkbox" class="chave" id="apres" ${cfg.visita_apresentacao_gratis ? 'checked' : ''}></label>
        <div class="grade g2"><label class="campo"><span>✅ Checklist 🐶 cães (uma por linha)</span><textarea id="tf-cao" style="min-height:130px">${esc((TF.cao || []).join('\n'))}</textarea></label><label class="campo"><span>✅ Checklist 🐱 gatos</span><textarea id="tf-gato" style="min-height:130px">${esc((TF.gato || []).join('\n'))}</textarea></label></div>`)}
      <div class="msg" id="fpl-msg"></div><button class="bt laranja cheio barra-salvar">💾 Salvar preços</button></form>`;
    function linhaPer(p) { return `<div class="grade g3 linha-ps" data-per="${esc(p.id || '')}"><label class="campo"><span>Nome</span><input type="text" data-k="nome" value="${esc(p.nome || '')}"></label><label class="campo"><span>Dias</span><input type="number" min="1" max="90" data-k="dias" value="${p.dias || 1}"></label><button type="button" class="bt peq perigo" data-tirar-linha aria-label="Tirar">✕</button></div>`; }
    function linhaGrupo(g) { return `<div class="grupo-ed" data-grupo="${g.pets}" style="border-left:6px solid ${esc(g.cor || '#FFD45C')}"><b class="grupo-n">${g.pets} pet${g.pets > 1 ? 's' : ''}</b><div class="grade g2"><label class="campo"><span>Nome do plano</span><input type="text" data-k="nome" value="${esc(g.nome)}"></label>
      <label class="campo"><span>Cuidadores de animais</span><select data-k="profissionais"><option value="1" ${Number(g.profissionais) < 2 ? 'selected' : ''}>1 cuidador</option><option value="2" ${Number(g.profissionais) >= 2 ? 'selected' : ''}>2 cuidadores</option></select></label></div><label class="campo"><span>Frase</span><input type="text" data-k="texto" value="${esc(g.texto || '')}"></label><input type="hidden" data-k="cor" value="${esc(g.cor || '')}"><input type="hidden" data-k="id" value="${esc(g.id)}"></div>`; }
    function linhaSaida(p) { return `<div class="grade g3 linha-ps" data-saida="${esc(p.id || '')}"><label class="campo"><span>Nome</span><input type="text" data-k="nome" value="${esc(p.nome || '')}"></label><label class="campo"><span>Hora</span><input type="time" data-k="hora" value="${esc(p.hora || '08:00')}"></label><button type="button" class="bt peq perigo" data-tirar-linha aria-label="Tirar">✕</button></div>`; }
    function linhaFest(x) { return `<div class="grade g3 linha-ps" data-fest><label class="campo"><span>De</span><input type="date" data-k="de" value="${esc(x.de || '')}"></label><label class="campo"><span>Até</span><input type="date" data-k="ate" value="${esc(x.ate || x.de || '')}"></label><label class="campo"><span>Nome</span><input type="text" data-k="nome" value="${esc(x.nome || '')}"></label><button type="button" class="bt peq perigo" data-tirar-linha aria-label="Tirar">✕</button></div>`; }
    $('#k-per-mais').onclick = () => $('#k-per').insertAdjacentHTML('beforeend', linhaPer({ id: 'p' + Date.now().toString(36), nome: '2 semanas', dias: 14 }));
    $('#s-per-mais').onclick = () => $('#s-per').insertAdjacentHTML('beforeend', linhaSaida({ id: 's' + Date.now().toString(36), nome: 'Fim da tarde', hora: '18:00' }));
    $('#f-mais').onclick = () => $('#f-extras').insertAdjacentHTML('beforeend', linhaFest({ de: hoje, ate: hoje, nome: 'Temporada' }));
    el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-tirar-linha]'); if (b) { b.parentNode.remove(); previa(); }  });
    const lista = (id) => $(id).value.split(/[;\s]+|,(?!\d)/).map((x) => Number(x.replace(',', '.'))).filter((x) => x > 0);
    const ler = () => {
      const c = JSON.parse(JSON.stringify(cfg));
      c.casa = { ...K, valor_dia: { cao: Number($('#k-cao').value), gato: Number($('#k-gato').value) }, valor_dia_festivo: { cao: Number($('#k-fcao').value), gato: Number($('#k-fgato').value) }, valor_hora_extra: { cao: Number($('#k-xcao').value), gato: Number($('#k-xgato').value) }, horas_incluidas: Number($('#k-hinc').value) || 2,
        ultima_hora: { ativo: $('#k-uh-on').checked, valor_dia: { cao: Number($('#k-uh-cao').value), gato: Number($('#k-uh-gato').value) }, dias: Number($('#k-uh-dias').value), noite_desde: $('#k-uh-noite').value || '18:00', noite_horas: Number($('#k-uh-h').value) || 1 }, saida_cao: { ...K.saida_cao, ativo: $('#k-saida-modo').value !== 'desligada', inclusa: $('#k-saida-modo').value === 'inclusa', minutos: Math.max(5, Math.min(60, Number($('#k-saida-min').value) || 30)), valor: Number($('#k-saida').value) }, max_pets: Number($('#k-max').value) || 5, horas: (K.horas && K.horas.length ? K.horas : [1]),
        visitas_dia: { ...(K.visitas_dia || {}), max: Math.max(1, Math.min(6, Number($('#k-maxv').value) || 3)), texto: $('#k-vtexto').value.trim() }, texto: $('#k-texto').value.trim(),
        periodos: $$('[data-per]', el).map((d, i) => ({ id: d.dataset.per || 'p' + i, nome: d.querySelector('[data-k=nome]').value.trim(), dias: Number(d.querySelector('[data-k=dias]').value) })).filter((p) => p.dias > 0),
        grupos: $$('[data-grupo]', el).map((d) => ({ pets: Number(d.dataset.grupo), id: d.querySelector('[data-k=id]').value, nome: d.querySelector('[data-k=nome]').value.trim(), profissionais: Number(d.querySelector('[data-k=profissionais]').value), texto: d.querySelector('[data-k=texto]').value.trim(), cor: d.querySelector('[data-k=cor]').value })) };
      c.passeio_hora = { ...S, ativo: $('#s-on').checked, valor_hora: Number($('#s-valor').value), valor_hora_festivo: Number($('#s-festivo').value), valor_meia: Number($('#s-meia').value), valor_meia_festivo: Number($('#s-meia-f').value), horas: lista('#s-horas'), semanas: lista('#s-semanas'), max_caes: Number($('#s-max').value) || 3, texto: $('#s-texto').value.trim(),
        periodos_dia: $$('[data-saida]', el).map((d, i) => ({ id: d.dataset.saida || 's' + i, nome: d.querySelector('[data-k=nome]').value.trim() || 'Saída', hora: d.querySelector('[data-k=hora]').value || '08:00' })) };
      c.extras = { itens_nossos: { ...X.itens_nossos, ativo: $('#x-itens-on').checked, valor_cao: Number($('#x-cao').value), valor_gato: Number($('#x-gato').value), texto: $('#x-itens-texto').value.trim() },
        banho: { ...X.banho, ativo: $('#x-banho-on').checked, valor: Number($('#x-banho').value) || 0 } };
      c.festivas = { auto: $('#f-auto').checked, ignorar: $$('[data-fer]', el).filter((i) => !i.checked).map((i) => i.dataset.fer).concat((F.ignorar || []).filter((d) => !prox.some((x) => x.data === d))),
        extras: $$('[data-fest]', el).map((d) => ({ de: d.querySelector('[data-k=de]').value, ate: d.querySelector('[data-k=ate]').value, nome: d.querySelector('[data-k=nome]').value.trim() })).filter((x) => x.de) };
      c.cancelamento_horas = Number($('#canc').value); c.antecedencia_dias = Number($('#antec').value); c.visita_apresentacao_gratis = $('#apres').checked;
      return c;
    };
    const previa = () => {
      const c = ler(); const k = c.casa; const hi = k.horas_incluidas;
      const soma = (e, o) => e.reduce((a, x) => a + (x === 'cao' ? o.cao : o.gato), 0);
      const ex = [[['cao'], 'Só um cão', 0], [['cao'], `1 cão + 1 hora extra (${hi + 1}h no dia)`, 1], [['cao', 'gato'], 'Cão + gato (Irmãos)', 0], [['cao', 'cao', 'gato', 'gato'], '4 pets (Família, 2 cuidadores)', 0]];
      $('#exemplo').innerHTML = `<b>Como o cliente vê: diária de ${hi} horas, num dia comum</b><div class="ex-grade">${ex.map(([e, t, x]) => { const v = soma(e, k.valor_dia) + x * soma(e, k.valor_hora_extra); return `<div><small>${esc(t)}</small><b>${P.brl(v)}</b>${x ? `<small>${P.brl(soma(e, k.valor_dia))} + ${P.brl(soma(e, k.valor_hora_extra))}</small>` : ''}</div>`; }).join('')}
        ${c.passeio_hora.ativo ? `<div><small>Passeio: 1 cão, 1h, 1 saída</small><b>${P.brl(c.passeio_hora.valor_hora)}</b></div>` : ''}</div><small class="sub">Em data festiva: diária do cão ${P.brl(k.valor_dia_festivo.cao)} · do gato ${P.brl(k.valor_dia_festivo.gato)}${k.saida_cao.ativo ? ` · saída com o cão + ${P.brl(k.saida_cao.valor)}` : ''}</small>`;
    };
    el.oninput = previa; el.onchange = previa; previa();
    $('#fpl').onsubmit = async (ev) => {
      ev.preventDefault(); const bt = ev.submitter || ev.target.querySelector('.barra-salvar'); if (bt) bt.disabled = true;
      try { await P.api('PUT', '/admin/config/planos', ler()); const lin = (id) => $(id).value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 15); await P.api('PUT', '/admin/config/tarefas', { cao: lin('#tf-cao'), gato: lin('#tf-gato') });
        msg($('#fpl-msg'), 'Salvo! O site já mostra os preços novos. ✅', true); P.toast('Preços salvos ✅'); }
      catch (e) { msg($('#fpl-msg'), e.message); } finally { if (bt) bt.disabled = false; }
    };
  };
  P.telas.planos.titulo = 'Preços';

  // ------------------------------------------------ 👥 perfis e equipe
  const eqOrig = P.telas.equipe;
  P.telas.equipe = async (el) => {
    const $ = (x) => el.querySelector(x);   // só dentro desta tela (se mudar de tela no meio, não mexe na outra)
    await eqOrig(el); await P.carregarEquipe();
    const todo = await P.api('GET', '/admin/config'); const D = todo.distribuicao || {}; const dono = P.eu && P.eu.papel === 'dono';
    const h2 = el.querySelector('.titulo-tela h2'); if (h2) h2.textContent = 'Perfis e equipe';
    $$('.item small', el).forEach((s) => { s.innerHTML = s.innerHTML.replace(/ · [^·]*@perfil\.local/, ' · perfil sem login'); });
    const op = (v) => P.equipe.map((e) => `<option value="${e.id}" ${Number(v) === e.id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('');
    const atual = P.perfil || 'todos';
    el.querySelector('.titulo-tela').insertAdjacentHTML('afterend', `
      <div class="cartao"><h3 style="margin:0 0 4px">Quem está usando o painel</h3><p class="sub" style="margin:0 0 10px">Um toque troca o perfil, sem sair da conta. Cada perfil vê os próprios pedidos e a própria agenda.</p>
        <div class="perfis-grade">${P.equipe.map((e) => `<button type="button" class="perfil-op ${String(e.id) === String(atual) ? 'ativo' : ''}" data-usar="${e.id}" style="--pf:${esc(e.cor || '#FF8A3D')}">${P.ava(e.nome, e.foto)}<span class="pf-nome">${esc(e.nome.split(' ')[0])}</span><small>${{ caes: 'cães', gatos: 'gatos', ambos: 'cães e gatos' }[e.especialidade] || ''}</small></button>`).join('')}
          <button type="button" class="perfil-op ${atual === 'todos' ? 'ativo' : ''}" data-usar="todos" style="--pf:#7A6A5A"><span class="ava">👀</span><span class="pf-nome">Todos</span><small>visão geral</small></button></div>
        ${dono ? '<div class="linha-bts" style="margin-top:12px"><button type="button" class="bt peq laranja" id="novo-perfil">+ Perfil (sem login)</button></div><p class="sub" style="margin:6px 0 0">"+ Pessoa" lá em cima cria alguém com login e senha próprios (para entrar de outro celular).</p>' : ''}</div>
      ${dono ? `<form class="cartao grade" id="fdist"><h3 style="margin:0">Para quem cai cada pedido</h3><p class="sub" style="margin:0">Na hora de aceitar você ainda pode trocar.</p>
        <div class="grade g2"><label class="campo"><span>🐶 Só cães</span><select name="caes">${op(D.caes)}</select></label><label class="campo"><span>🐱 Só gatos</span><select name="gatos">${op(D.gatos)}</select></label>
          <label class="campo"><span>🐶+🐱 Cão e gato</span><select name="misto">${op(D.misto)}</select></label><label class="campo"><span>👥 4 ou 5 pets (dupla)</span><div style="display:flex;gap:6px"><select name="d1">${op((D.dupla || [])[0])}</select><select name="d2">${op((D.dupla || [])[1])}</select></div></label></div>
        <div class="msg" id="dist-msg"></div><button class="bt">Salvar distribuição</button></form>` : ''}`);
    if (!el._v4eq) el._v4eq = true, el.addEventListener('click', (ev) => { const u = ev.target.closest('[data-usar]'); if (u) { P.trocarPerfil(u.dataset.usar); P.toast('Perfil: ' + (u.dataset.usar === 'todos' ? 'visão geral' : nomeEq(u.dataset.usar).split(' ')[0])); P.telas.equipe(el); }
      if (ev.target.closest('#novo-perfil')) novoPerfil(() => P.telas.equipe(el)); });
    const fd = $('#fdist'); if (fd) fd.onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target;
      try { await P.api('PUT', '/admin/config/distribuicao', { caes: f.caes.value, gatos: f.gatos.value, misto: f.misto.value, dupla: [f.d1.value, f.d2.value] }); msg($('#dist-msg'), 'Salvo ✅ Os próximos pedidos já seguem isso.', true); } catch (e) { msg($('#dist-msg'), e.message); } };
  };
  P.telas.equipe.titulo = 'Perfis e equipe';
  function novoPerfil(depois) {
    const f = P.folha('Novo perfil', `<form class="grade" id="fnp"><p class="sub" style="margin:0">Perfil para usar neste mesmo painel (sem senha). Os pedidos dele caem na caixa dele.</p>
      <label class="campo"><span>Nome</span><input type="text" name="nome" required maxlength="80" placeholder="Ex.: Carina"></label>
      <div class="grade g2"><label class="campo"><span>Cuida de</span><select name="especialidade"><option value="gatos">Gatos</option><option value="caes">Cães</option><option value="ambos">Cães e gatos</option></select></label><label class="campo"><span>Cor</span><input type="color" name="cor" value="#9B7BD8"></label></div>
      <label class="campo"><span>WhatsApp (opcional)</span><input type="tel" name="telefone"></label><div class="msg" id="np-msg"></div><button class="bt laranja cheio">Criar perfil</button></form>`, { aoFechar: depois });
    f.querySelector('#fnp').onsubmit = async (ev) => { ev.preventDefault(); const c = Object.fromEntries(new FormData(ev.target).entries()); c.so_perfil = true;
      try { await P.api('POST', '/admin/equipe', c); await P.carregarEquipe(); P.toast('Perfil criado! 🎉'); f.fechar(); } catch (e) { msg(f.querySelector('#np-msg'), e.message); } };
  }

  // ------------------------------------------------ ⚙️ configurações mais simples
  const cfgOrig = P.telas.config;
  P.telas.config = async (el) => {
    const $ = (x) => el.querySelector(x);   // só dentro desta tela (se mudar de tela no meio, não mexe na outra)
    await cfgOrig(el);
    const todo = await P.api('GET', '/admin/config').catch(() => ({}));
    const px = todo.pix || {}, eu = P.eu || {};
    const passos = [[!!px.chave, 'Cadastre a chave Pix', 'sec-pix'], [!!(eu.admin_separado || (eu.foto && eu.nome && eu.nome !== 'Administrador')), 'Coloque o seu nome e foto', 'sec-meu'], [P.equipe.length > 1, 'Crie o perfil da Carina', 'equipe'], [true, 'Confira os preços', 'planos']];
    const ic = { 'Pix para receber': ['💸', 'Chave, nome e banco'], Site: ['🌐', 'Manutenção e clientes novos'], 'Meu perfil': ['🙂', 'Nome, foto, cor e senha'], 'Aparência do painel': ['🎨', 'Tema escuro e animações'], Aparelho: ['📱', 'Versão, servidor e sair'] };
    const cartoes = [...el.children].filter((c) => c.matches('.cartao') && c.querySelector('h2'));
    cartoes.forEach((c) => {
      const h = c.querySelector('h2'); const t = h.textContent.trim(); const [i, sub] = ic[t] || ['⚙️', ''];
      const d = document.createElement('details'); d.className = 'cfg-sec'; d.id = 'sec-' + ({ 'Pix para receber': 'pix', 'Meu perfil': 'meu' }[t] || t.toLowerCase().split(' ')[0]);
      d.innerHTML = `<summary><span class="cfg-ic">${i}</span><span><b>${esc(t)}</b><small>${esc(t === 'Pix para receber' && px.chave ? 'Chave ' + (px.tipo || '') + ' cadastrada ✅' : sub)}</small></span></summary>`;
      const corpo = document.createElement('div'); corpo.className = 'cfg-corpo'; c.parentNode.insertBefore(d, c); h.remove(); corpo.appendChild(c); c.classList.add('sem-borda'); d.appendChild(corpo);
    });
    // 💳 pagamento: Pix, TED, entrada e recibo
    const PG = todo.pagamento || {}; const SN = PG.sinal || {}, TD = PG.ted || {}, RC = PG.recibo || {}, FM = PG.formas || { pix: true };
    const secPag = document.createElement('details'); secPag.className = 'cfg-sec'; secPag.id = 'sec-pag';
    secPag.innerHTML = `<summary><span class="cfg-ic">💳</span><span><b>Pagamento, entrada e recibo</b><small>${[FM.pix !== false ? 'Pix' : '', FM.ted ? 'TED' : ''].filter(Boolean).join(' e ')} · ${SN.ativo ? `entrada de ${SN.pct}% a partir de ${SN.a_partir_dias} dias` : 'tudo antecipado'}</small></span></summary>
      <div class="cfg-corpo"><form class="grade" id="fpag">
        <label class="campo"><span>Frase na tela de pagar</span><input type="text" name="texto" maxlength="200" value="${esc(PG.texto || '')}"></label>
        <div class="grade g2"><label class="opcao-f"><input type="checkbox" name="pix" ${FM.pix !== false ? 'checked' : ''}><span><b>Pix</b> (chave na seção Pix)</span></label><label class="opcao-f"><input type="checkbox" name="ted" ${FM.ted ? 'checked' : ''}><span><b>Transferência (TED)</b></span></label></div>
        <div class="grade g2"><label class="campo"><span>Banco</span><input type="text" name="banco" maxlength="60" value="${esc(TD.banco || '')}"></label><label class="campo"><span>Tipo de conta</span><input type="text" name="tipo" maxlength="30" value="${esc(TD.tipo || 'Conta corrente')}"></label>
          <label class="campo"><span>Agência</span><input type="text" name="agencia" maxlength="12" inputmode="numeric" value="${esc(TD.agencia || '')}"></label><label class="campo"><span>Conta</span><input type="text" name="conta" maxlength="24" value="${esc(TD.conta || '')}"></label>
          <label class="campo"><span>Titular</span><input type="text" name="titular" maxlength="80" value="${esc(TD.titular || '')}"></label><label class="campo"><span>CPF ou CNPJ do titular</span><input type="text" name="documento" maxlength="20" value="${esc(TD.documento || '')}"></label></div>
        <h3 style="margin:8px 0 0">Entrada + restante</h3>
        <label class="interruptor"><span><b>Cobrar entrada + restante</b><br><small class="sub">O cliente paga a entrada no pedido e o restante até o fim do último horário (lembretes automáticos).</small></span><input type="checkbox" class="chave" name="sinal" ${SN.ativo ? 'checked' : ''}></label>
        <div class="grade g3"><label class="campo"><span>A partir de (dias de cuidado)</span><input type="number" min="1" max="60" name="a_partir" value="${SN.a_partir_dias || 1}"></label><label class="campo"><span>Entrada (%)</span><input type="number" min="10" max="90" step="5" name="pct" value="${SN.pct || 75}"></label>
          <label class="campo"><span>O restante vence</span><select name="restante"><option value="inicio" ${SN.restante === 'inicio' ? 'selected' : ''}>no primeiro dia</option><option value="meio" ${!SN.restante || SN.restante === 'meio' ? 'selected' : ''}>no meio do período</option><option value="fim" ${SN.restante === 'fim' ? 'selected' : ''}>no último dia (até o fim do último horário)</option></select></label></div>
        <h3 style="margin:8px 0 0">🧾 Recibo</h3>
        <div class="grade g2"><label class="campo"><span>Nome no recibo (você ou a empresa)</span><input type="text" name="emissor" maxlength="80" value="${esc(RC.emissor || '')}"></label><label class="campo"><span>CPF ou CNPJ (opcional)</span><input type="text" name="rdoc" maxlength="20" value="${esc(RC.documento || '')}"></label>
          <label class="campo"><span>Assinatura</span><input type="text" name="assinatura" maxlength="60" value="${esc(RC.assinatura || '')}" placeholder="Ex.: TuTu Rodrigues"></label><label class="campo"><span>Cidade</span><input type="text" name="cidade" maxlength="60" value="${esc(RC.cidade || 'São Paulo')}"></label></div>
        <label class="campo"><span>Endereço (opcional)</span><input type="text" name="endereco" maxlength="120" value="${esc(RC.endereco || '')}"></label>
        <label class="campo"><span>Mensagem no rodapé</span><input type="text" name="mensagem" maxlength="120" value="${esc(RC.mensagem || '')}"></label>
        <div class="msg" id="pag-msg"></div><div class="linha-bts"><button class="bt laranja">Salvar</button><button type="button" class="bt claro" id="recibo-ex">🧾 Ver recibo de exemplo</button></div></form></div>`;
    const ultSec = [...el.querySelectorAll('details.cfg-sec')].find((d) => d.id === 'sec-pix'); if (ultSec) ultSec.after(secPag); else el.appendChild(secPag);
    secPag.querySelector('#fpag').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target;
      const v = { texto: f.texto.value, formas: { pix: f.pix.checked, ted: f.ted.checked }, ted: { banco: f.banco.value, agencia: f.agencia.value, conta: f.conta.value, tipo: f.tipo.value, titular: f.titular.value, documento: f.documento.value },
        sinal: { ativo: f.sinal.checked, a_partir_dias: Number(f.a_partir.value), pct: Number(f.pct.value), restante: f.restante.value },
        recibo: { emissor: f.emissor.value, documento: f.rdoc.value, assinatura: f.assinatura.value, cidade: f.cidade.value, endereco: f.endereco.value, mensagem: f.mensagem.value } };
      try { await P.api('PUT', '/admin/config/pagamento', v); msg(secPag.querySelector('#pag-msg'), 'Salvo ✅', true); } catch (e) { msg(secPag.querySelector('#pag-msg'), e.message); } };
    secPag.querySelector('#recibo-ex').onclick = async () => { try { const r = await P.api('POST', '/admin/recibo/exemplo'); const l = document.createElement('a'); l.href = P.api_base().replace(/\/api\/?$/, '') + r.url; l.target = '_blank'; l.rel = 'noopener'; document.body.appendChild(l); l.click(); l.remove(); } catch (e) { P.toast(e.message); } };
    const falta = passos.filter((x) => !x[0]);
    el.querySelector('.titulo-tela').insertAdjacentHTML('afterend', `${falta.length ? `<div class="cartao comece"><b>Comece por aqui</b>${passos.map(([ok, t, alvo]) => `<button type="button" class="passo ${ok ? 'feito' : ''}" data-alvo="${alvo}"><i>${ok ? '✓' : '○'}</i>${esc(t)}</button>`).join('')}</div>` : ''}
      <div class="atalhos">${[['planos', '💰', 'Preços'], ['escala', '🎟️', 'Escala'], ['letreiro', '📣', 'Letreiro'], ['equipe', '👥', 'Perfis e equipe'], ['site', '🌐', 'Textos do site'], ['bairros', '📍', 'Bairros'], ['loja', '🛍️', 'Lojinha'], ['patinhas', '🐾', 'Patinhas'], ['qrcode', '🔳', 'QR Code']].map(([k, i, n]) => `<a class="atalho" href="#/${k}"><i>${i}</i><span>${n}</span></a>`).join('')}</div>`);
    if (!el._v4cfg) el._v4cfg = true, el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-alvo]'); if (!b) return; const a = b.dataset.alvo; if (a.startsWith('sec-')) { const d = $('#' + a); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } else location.hash = '#/' + a; });
  };
  P.telas.config.titulo = 'Configurações';

  // ------------------------------------------------ 🎟️ escala (como num cinema: o site mostra só o que está livre)
  let escDia = null, escMes = null;
  P.telas.escala = async (el) => {
    const $ = (x) => el.querySelector(x);
    const hoje = P.hoje(); escDia = escDia || hoje; escMes = escMes || hoje.slice(0, 8) + '01';
    const pf = P.perfilAtual(); const pid = pf ? pf.id : 'todos';
    const d1 = new Date(escMes + 'T12:00:00Z'); const ini = P.somaDias(escMes, -d1.getUTCDay());
    const [mes, dia, todo] = await Promise.all([P.api('GET', `/admin/escala/mes?perfil=${pid}&de=${ini}`), P.api('GET', `/admin/escala/dia?perfil=${pid}&data=${escDia}`), P.api('GET', '/admin/config')]);
    if (!el.isConnected) return;
    const E = todo.escala; const mesNum = d1.getUTCMonth();
    const nomeMes = d1.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const fat = (f) => `<button type="button" class="fatia ${f.estado}" data-fatia="${f.hora}" data-ate="${f.ate}" ${f.bloqueio_id ? `data-bl="${f.bloqueio_id}"` : ''} aria-label="${f.hora} ${f.estado}"><b>${f.hora}</b><small>${{ livre: 'Livre', fechado: f.dia_todo ? 'Dia fechado' : 'Fechado', visita: esc((f.cliente || 'Visita').split(' ')[0]), pedido: 'Pedido · ' + esc((f.cliente || '').split(' ')[0]) }[f.estado]}</small>${f.pessoas && f.pessoas.length > 1 && f.estado !== 'fechado' && f.pessoas.some((x) => x.estado !== f.pessoas[0].estado) ? `<span class="fat-pess">${f.pessoas.map((x) => `<i class="fp ${x.estado}" title="${esc(x.nome)}: ${x.estado === 'livre' ? 'livre' : x.estado === 'visita' ? 'visita ' + esc((x.cliente || '').split(' ')[0]) : x.estado}">${esc(x.nome)}${x.estado === 'livre' ? ' ✓' : x.estado === 'visita' ? ' · ' + esc((x.cliente || '').split(' ')[0]) : x.estado === 'fechado' ? ' 🔒' : ' ⏳'}</i>`).join('')}</span>` : ''}</button>`;   // (v5.8.20) cada um com a sua agenda
    const porPer = dia.periodos.map((p) => [p, dia.fatias.filter((f) => f.periodo === p.id)]).filter((x) => x[1].length);
    const livres = dia.fatias.filter((f) => f.estado === 'livre').length;
    el.innerHTML = `<div class="titulo-tela"><h2>Escala${pf ? ' · ' + esc(pf.nome.split(' ')[0]) : ''}</h2><button class="bt peq claro" id="esc-perfil">${pf ? '👀 De todos' : '🙋 Só a minha'}</button></div>
      <p class="sub" style="margin:-4px 0 12px">Toque num horário para fechar ou abrir. O site mostra ao cliente, ao vivo, só os horários livres${pf ? ` de ${esc(pf.nome.split(' ')[0])}` : ''}.${pf ? '' : ' <b>Em "todos", o que você fechar vale para a equipe inteira.</b>'}</p>
      <div class="cartao cal-esc"><div class="cal-topo"><button class="bt peq claro" data-mes="-1" aria-label="Mês anterior">‹</button><b>${esc(nomeMes)}</b><button class="bt peq claro" data-mes="1" aria-label="Próximo mês">›</button></div>
        <div class="cal-sem">${P.DSEM.map((x) => `<span>${x}</span>`).join('')}</div>
        <div class="cal-grade">${mes.map((d) => { const m = new Date(d.data + 'T12:00:00Z').getUTCMonth(); const st = !d.trabalha ? 'folga' : d.fechado ? 'fechado' : '';
          return `<button type="button" data-dia="${d.data}" class="${st} ${m !== mesNum ? 'fora' : ''} ${d.data === escDia ? 'sel' : ''} ${d.data === hoje ? 'hoje' : ''} ${d.data < hoje ? 'passou' : ''}" aria-pressed="${d.data === escDia}"><b>${Number(d.data.slice(8))}</b><span>${d.visitas ? `<i class="pt v"></i>` : ''}${d.pedidos ? `<i class="pt p"></i>` : ''}${d.horas_fechadas || (d.fechado_de || []).length ? `<i class="pt f"></i>` : ''}</span>${(d.fechado_de || []).length ? `<em class="dia-folga-de">${esc(d.fechado_de.join(', '))} 🔒</em>` : ''}</button>`; }).join('')}</div>
        <div class="legenda"><span><i class="pt v"></i>visita</span><span><i class="pt p"></i>pedido esperando</span><span><i class="pt f"></i>horário fechado</span><span><i class="lg-f"></i>dia fechado</span></div></div>
      <div class="cartao"><div class="dia-topo"><div><h3 style="margin:0">${new Date(escDia + 'T12:00:00Z').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}</h3>
          <small class="sub">${dia.trabalha ? `Trabalho das ${dia.de} às ${dia.ate} · ${livres} horário${livres === 1 ? '' : 's'} livre${livres === 1 ? '' : 's'}` : 'Dia de folga na escala da semana'}</small></div>
          ${dia.dia_fechado ? '<button class="bt peq verde" id="abrir-dia">🔓 Abrir o dia</button>' : '<button class="bt peq perigo" id="fechar-dia">🔒 Fechar o dia</button>'}</div>
        ${dia.trabalha ? porPer.map(([p, l]) => `<h4 class="per-tit">${{ manha: '🌅', tarde: '☀️', noite: '🌙' }[p.id] || '🕘'} ${esc(p.nome)}</h4><div class="fatias">${l.map(fat).join('')}</div>`).join('') : '<p class="sub">Para atender neste dia da semana, ligue-o em "Horário de trabalho" abaixo.</p>'}
        <div class="legenda"><span><i class="lg livre"></i>livre (aparece no site)</span><span><i class="lg fechado"></i>fechado por você</span><span><i class="lg visita"></i>visita</span><span><i class="lg pedido"></i>pedido esperando</span></div></div>
      <details class="cfg-sec" id="sec-trab"><summary><span class="cfg-ic">🗓️</span><span><b>Horário de trabalho</b><small>Dias da semana, de que horas até que horas, intervalo entre clientes</small></span></summary><div class="cfg-corpo"><form class="grade" id="ftrab">
        ${[1, 2, 3, 4, 5, 6, 0].map((i) => { const d = E.dias[i] || {}; return `<div class="trab-linha"><label class="opcao-f"><input type="checkbox" data-dia-on="${i}" ${d.ativo ? 'checked' : ''}><span><b>${['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][i]}</b></span></label><input type="time" data-dia-de="${i}" value="${esc(d.de || '07:00')}" aria-label="Começa"><input type="time" data-dia-ate="${i}" value="${esc(d.ate === '24:00' ? '23:59' : d.ate || '22:00')}" aria-label="Termina"></div>`; }).join('')}
        <h3 style="margin:10px 0 0">🚗 Tempo para chegar no próximo cliente</h3>
        <label class="interruptor"><span><b>Fechar sozinho o horário que não dá tempo de chegar</b><br><small class="sub">Usa o endereço dos clientes: Vila Mariana → Campo Limpo, por exemplo, não cabe em 0 minutos. Sem endereço, usa o bairro.</small></span><input type="checkbox" class="chave" name="desl" ${(E.deslocamento || {}).ativo !== false ? 'checked' : ''}></label>
        <div class="grade g3"><label class="campo"><span>Velocidade média (km/h)</span><input type="number" min="5" max="60" name="vel" value="${(E.deslocamento || {}).velocidade_kmh || 18}"></label><label class="campo"><span>Folga extra (min)</span><input type="number" min="0" max="60" step="5" name="folga" value="${(E.deslocamento || {}).folga_min ?? 10}"></label><label class="campo"><span>Tolerância de atraso (min)</span><input type="number" min="0" max="30" step="5" name="tol" value="${(E.deslocamento || {}).tolerancia_min ?? 10}"><small class="sub">Se faltar só isso de tempo, o horário fica livre e o cliente vê "pode chegar até X min depois".</small></label><label class="campo"><span>Sem endereço, bairros diferentes (min)</span><input type="number" min="0" max="240" step="5" name="outra" value="${(E.deslocamento || {}).outra_zona_min ?? 60}"></label></div>
        <h3 style="margin:10px 0 0">Períodos do dia</h3><p class="sub" style="margin:0">Os horários do site só aparecem dentro destes períodos.</p>
        ${(E.periodos || []).map((p, i) => `<div class="trab-linha" data-per-i="${i}"><input type="text" data-p-nome value="${esc(p.nome)}" maxlength="20" aria-label="Nome do período"><input type="time" data-p-de value="${esc(p.de)}" aria-label="Começa"><input type="time" data-p-ate value="${esc(p.ate === '24:00' ? '23:59' : p.ate)}" aria-label="Termina"><input type="hidden" data-p-id value="${esc(p.id)}"></div>`).join('')}
        <div class="grade g3"><label class="campo"><span>Horários de</span><select name="passo">${[30, 60, 90, 120].map((x) => `<option value="${x}" ${Number(E.passo_min) === x ? 'selected' : ''}>${x < 60 ? x + ' em ' + x + ' min' : x / 60 + 'h em ' + x / 60 + 'h'}</option>`).join('')}</select></label>
          <label class="campo"><span>Intervalo entre clientes (min)</span><input type="number" min="0" max="180" step="5" name="intervalo" value="${E.intervalo_min}"></label>
          <label class="campo"><span>Aceitar com antecedência de (horas)</span><input type="number" min="0" max="72" name="antec" value="${E.antecedencia_horas}"></label></div>
        <div class="msg" id="trab-msg"></div><button class="bt laranja">Salvar horário de trabalho</button></form></div></details>`;
    const recarregar = () => { if (el.isConnected) P.telas.escala(el).catch(() => {}); };
    $('#esc-perfil').onclick = () => P.trocarPerfil(pf ? 'todos' : (P.eu ? P.eu.id : 'todos'));
    el.onclick = async (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.dia) { escDia = b.dataset.dia; return recarregar(); }
      if (b.dataset.mes) { const d = new Date(escMes + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + Number(b.dataset.mes)); escMes = d.toISOString().slice(0, 8) + '01'; return recarregar(); }
      try {
        if (b.dataset.fatia) {
          if (b.classList.contains('visita')) return P.toast('Tem visita marcada nesse horário. Para mudar, abra a visita na Agenda.');
          if (b.classList.contains('pedido')) return P.toast('Tem um pedido esperando resposta nesse horário. Veja em Pedidos.');
          if (escDia < hoje) return P.toast('Esse dia já passou.');
          b.disabled = true;
          if (b.classList.contains('fechado')) { await P.api('POST', '/admin/escala/abrir', { perfil: pid, data: escDia, bloqueio_id: b.dataset.bl, de: b.dataset.fatia, ate: b.dataset.ate }); P.toast(`${b.dataset.fatia} aberto ✅ (já aparece no site)`); }
          else { await P.api('POST', '/admin/escala/fechar', { perfil: pid, data: escDia, de: b.dataset.fatia, ate: b.dataset.ate }); P.toast(`${b.dataset.fatia} fechado 🔒`); }
          return recarregar();
        }
        if (b.id === 'fechar-dia') { if (!(await P.confirmar('Fechar o dia inteiro? Ninguém consegue marcar nele pelo site. As visitas que já existem continuam.', 'Fechar o dia', true))) return;
          await P.api('POST', '/admin/escala/fechar', { perfil: pid, data: escDia, dia_todo: true }); P.toast('Dia fechado 🔒'); return recarregar(); }
        if (b.id === 'abrir-dia') { await P.api('POST', '/admin/escala/abrir', { perfil: pid, data: escDia, dia_todo: true }); P.toast('Dia aberto ✅'); return recarregar(); }
      } catch (e) { b.disabled = false; P.toast(e.message); }
    };
    $('#ftrab').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target; const dias = {};
      for (let i = 0; i < 7; i++) { const ate = f.querySelector(`[data-dia-ate="${i}"]`).value; dias[i] = { ativo: f.querySelector(`[data-dia-on="${i}"]`).checked, de: f.querySelector(`[data-dia-de="${i}"]`).value, ate: ate === '23:59' ? '24:00' : ate }; }
      const periodos = P.$$('[data-per-i]', f).map((r) => ({ id: r.querySelector('[data-p-id]').value, nome: r.querySelector('[data-p-nome]').value.trim() || 'Período', de: r.querySelector('[data-p-de]').value, ate: r.querySelector('[data-p-ate]').value === '23:59' ? '24:00' : r.querySelector('[data-p-ate]').value }));
      if (periodos.some((p) => !p.de || !p.ate || p.de >= p.ate)) return msg($('#trab-msg'), 'Em cada período, o fim precisa ser depois do começo.');
      const deslocamento = Object.assign({}, E.deslocamento || {}, { ativo: f.desl.checked, velocidade_kmh: Number(f.vel.value), folga_min: Number(f.folga.value), tolerancia_min: Number(f.tol.value), outra_zona_min: Number(f.outra.value) });
      try { await P.api('PUT', '/admin/config/escala', Object.assign({}, E, { deslocamento, dias, periodos, passo_min: Number(f.passo.value), intervalo_min: Number(f.intervalo.value), antecedencia_horas: Number(f.antec.value) })); msg($('#trab-msg'), 'Salvo ✅ O site já usa o horário novo.', true); setTimeout(recarregar, 700); }
      catch (e) { msg($('#trab-msg'), e.message); } };
  };
  P.telas.escala.titulo = 'Escala';

  // ------------------------------------------------ 📣 letreiro do site (as frases que passam lá em cima)
  P.telas.letreiro = async (el) => {
    const $ = (x) => el.querySelector(x);
    const todo = await P.api('GET', '/admin/config'); if (!el.isConnected) return; const S = todo.site; const L = S.letreiro || { ativo: true, itens: [] };
    const linha = (t) => `<div class="let-linha"><input type="text" maxlength="90" value="${esc(t)}" placeholder="Ex.: 🐾 Agenda de janeiro aberta!"><button type="button" class="bt peq perigo" data-tirar-let aria-label="Tirar">✕</button></div>`;
    el.innerHTML = `<div class="titulo-tela"><h2>Letreiro do site</h2></div>
      <form class="grade" id="flet">
        <div class="cartao grade"><h3 style="margin:0">✨ Letreiro do topo</h3><p class="sub" style="margin:0">A faixa escura que corre bem no alto do site, acima da logo.</p>
          <div class="letreiro-prev" aria-hidden="true"><div class="trilho" id="prev-topo"></div></div>
          <label class="interruptor"><span><b>Mostrar o letreiro do topo</b></span><input type="checkbox" class="chave" id="let-on" ${L.ativo !== false ? 'checked' : ''}></label>
          <div class="let-lista" data-lista="topo">${(L.itens || []).map(linha).join('')}</div><button type="button" class="bt peq claro" data-mais="topo">+ Frase</button></div>
        <div class="cartao grade"><h3 style="margin:0">〰️ Faixa do meio da página</h3><p class="sub" style="margin:0">A faixa colorida que corre logo abaixo da abertura.</p>
          <div class="letreiro-prev" aria-hidden="true"><div class="trilho" id="prev-meio"></div></div>
          <div class="let-lista" data-lista="meio">${(S.faixa || []).map(linha).join('')}</div><button type="button" class="bt peq claro" data-mais="meio">+ Frase</button></div>
        <p class="sub" style="margin:0">Dica: frases curtas, com emoji, até 12 em cada. Promoção, agenda aberta, feriado, novidade da lojinha…</p>
        <div class="msg" id="let-msg"></div><button class="bt laranja cheio barra-salvar">💾 Salvar</button></form>`;
    const ler = (k) => P.$$(`[data-lista="${k}"] input`, el).map((i) => i.value.trim()).filter(Boolean).slice(0, 12);
    const prev = () => { for (const k of ['topo', 'meio']) { const t = ler(k); $('#prev-' + k).textContent = t.length ? t.join('   ✦   ') : 'Nenhuma frase ainda'; } };
    prev(); el.oninput = prev;
    el.onclick = (ev) => { const b = ev.target.closest('[data-tirar-let]'); if (b) { b.parentNode.remove(); prev(); return; }
      const m = ev.target.closest('[data-mais]'); if (m) { const l = $(`[data-lista="${m.dataset.mais}"]`); if (l.children.length >= 12) return P.toast('No máximo 12 frases.'); l.insertAdjacentHTML('beforeend', linha('')); l.lastElementChild.querySelector('input').focus(); } };
    $('#flet').onsubmit = async (ev) => { ev.preventDefault();
      try { const novo = Object.assign({}, S, { letreiro: Object.assign({}, L, { ativo: $('#let-on').checked, itens: ler('topo') }), faixa: ler('meio') }); await P.api('PUT', '/admin/config/site', novo); msg($('#let-msg'), 'Salvo ✅ O site já mostra as frases novas.', true); P.toast('Letreiro salvo 📣'); }
      catch (e) { msg($('#let-msg'), e.message); } };
  };
  P.telas.letreiro.titulo = 'Letreiro do site';
})();
