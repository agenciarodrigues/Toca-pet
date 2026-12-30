  async function areaContratar(el) {
    if (!S.pets.length) { el.innerHTML = `<div class="cartao vazio">${Ilustra.cao}<p>Primeiro cadastre o seu pet.</p><a class="bt laranja" href="#/area/pet/novo">Cadastrar pet</a></div>`; return; }
    // (v4) cuidado em casa por pet e por hora, ou só passeio (cães). Os horários vêm ao vivo da escala, como num cinema.
    const P = S.site.planos; const K = P.casa || {}; const PS = P.passeio_hora || {}; const X = P.extras || { itens_nossos: {}, banho: {} };
    const caes = () => S.pets.filter((p) => p.especie === 'cao');
    const E = S.ctE || { tipo: 'casa', pets: S.pets.slice(0, K.max_pets || 5).map((p) => p.id), periodo: ((K.periodos || [])[0] || {}).id || 'avulso', horas: (K.horas || [2])[Math.min(1, (K.horas || [2]).length - 1)],
      dias: [0, 1, 2, 3, 4, 5, 6], hora: null, inicio: null, mes: null, saida: false, itens_cao: 0, itens_gato: 0, banho: false,
      ph: (PS.horas || [1])[0], pper: [], pdias: [1, 3, 5], psem: (PS.semanas || [1])[0] };
    S.ctE = E;
    let H = null, O = null, carregando = false, tmO = null, erroO = '';
    const petsSel = () => S.pets.filter((p) => E.pets.includes(p.id));
    const especies = () => petsSel().map((p) => p.especie);
    const grupoDe = (n) => (K.grupos || []).find((g) => Number(g.pets) === n) || null;
    const per = () => (K.periodos || []).find((p) => p.id === E.periodo) || { dias: 1, nome: 'Só um dia' };
    const multi = () => E.tipo === 'casa' ? Number(per().dias) > 1 : true;
    const corpoHor = () => E.tipo === 'casa' ? { plano: 'casa', especies: especies(), horas: E.horas, periodo: E.periodo, dias_semana: multi() ? E.dias : [], inicio: E.inicio }
      : { plano: 'passeio', especies: ['cao'], horas: E.ph, dias_semana: E.pdias, semanas: E.psem, inicio: E.inicio };
    const corpoPedido = () => E.tipo === 'casa' ? { plano: 'casa', pets: E.pets, horas: E.horas, periodo: E.periodo, chegada: E.hora, inicio: E.inicio, dias_semana: multi() ? E.dias : [], saida_cao: E.saida, itens_cao: E.itens_cao, itens_gato: E.itens_gato, banho: E.banho }
      : { plano: 'passeio', pets: E.pets.filter((id) => caes().some((c) => c.id === id)), horas: E.ph, periodos: E.pper, dias_semana: E.pdias, semanas: E.psem, inicio: E.inicio };
    const pronto = () => E.inicio && petsSel().length && (E.tipo === 'casa' ? !!E.hora : E.pper.length && E.pdias.length && corpoPedido().pets.length);
    async function buscarHorarios(silencioso) {
      if (!petsSel().length) { H = null; return desenhar(); }
      try {
        const antes = E.hora; const r = await api('POST', '/publico/horarios', corpoHor()); if (!el.isConnected) return; H = r; H.em = new Date();
        if (!E.inicio || E.inicio < r.minimo) E.inicio = (r.calendario.find((d) => d.status === 'livre' || d.status === 'poucos') || r.calendario[0] || {}).data || r.minimo;
        if (!E.mes) E.mes = E.inicio.slice(0, 7);
        if (r.inicio !== E.inicio) { E.inicio = r.inicio; }
        if (E.tipo === 'casa' && antes && !(r.horarios || []).some((h) => h.hora === antes && h.livre)) { E.hora = null; if (silencioso) toast(`O horário das ${antes} acabou de ser reservado. Escolha outro. 🎟️`, 5000); }
        if (E.tipo === 'passeio') { const liv = (r.periodos_dia || []).filter((p) => p.livre).map((p) => p.id); const tirou = E.pper.filter((p) => !liv.includes(p)); E.pper = E.pper.filter((p) => liv.includes(p)); if (tirou.length && silencioso) toast('Uma das saídas acabou de ser reservada. Escolha outra. 🎟️', 5000); }
      } catch (e) { H = { erro: e.message }; }
      desenhar(); orcar();
    }
    function orcar() {
      clearTimeout(tmO); O = null; erroO = ''; if (!pronto()) return pintarResumo();
      tmO = setTimeout(async () => { carregando = true; pintarResumo();
        try { O = await api('POST', '/cliente/orcamento', corpoPedido()); erroO = ''; } catch (e) { O = null; erroO = e.message; }
        carregando = false; if (el.isConnected) pintarResumo(); }, 200);
    }
    const STC = { livre: 'livre', poucos: 'poucos', lotado: 'lotado', fechado: 'fechado', folga: 'folga' };
    function calendario() {
      const cal = H && H.calendario ? Object.fromEntries(H.calendario.map((d) => [d.data, d])) : {}; const minimo = H ? H.minimo : hojeISO();
      const [ano, mes] = (E.mes || minimo.slice(0, 7)).split('-').map(Number); const pri = new Date(Date.UTC(ano, mes - 1, 1)); const dm = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
      const ult = H && H.calendario && H.calendario.length ? H.calendario[H.calendario.length - 1].data : minimo;
      const out = []; for (let i = 0; i < pri.getUTCDay(); i++) out.push('<span></span>');
      for (let d = 1; d <= dm; d++) { const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`; const c = cal[iso]; const st = c ? STC[c.status] : iso < minimo || iso > ult ? 'fora' : '';
        const off = !c || ['lotado', 'fechado', 'folga'].includes(c.status);
        out.push(`<button type="button" data-dia="${iso}" class="${st} ${iso === E.inicio ? 'inicio' : ''}" ${off ? 'disabled' : ''} aria-pressed="${iso === E.inicio}" aria-label="${d} de ${MESES[mes - 1]}${c ? ', ' + { livre: 'com horários', poucos: 'poucos horários', lotado: 'lotado', fechado: 'fechado', folga: 'sem atendimento' }[c.status] : ''}">${d}</button>`); }
      return `<div class="calendario cal-vivo"><div class="cal-cab"><button type="button" data-mes="-1" aria-label="Mês anterior">‹</button><b>${MESES[mes - 1]} ${ano}</b><button type="button" data-mes="1" aria-label="Próximo mês">›</button></div>
        <div class="cal-grade">${DSEM.map((d) => `<div class="dsem">${d[0]}</div>`).join('')}${out.join('')}</div>
        <div class="cal-leg"><span><i class="lv"></i>com horários</span><span><i class="pc"></i>últimos horários</span><span><i class="lt"></i>lotado</span></div></div>`;
    }
    function horariosCasa() {
      if (!H) return '<p class="carregando-hor">Carregando os horários…</p>'; if (H.erro) return `<p class="msg erro">${esc(H.erro)}</p>`;
      const hs = H.horarios || []; if (!hs.length) return '<p style="color:var(--texto2)">Não atendemos neste dia. Escolha outro no calendário.</p>';
      const ic = { manha: '🌅', tarde: '☀️', noite: '🌙' };
      return (H.periodos || []).map((p) => { const l = hs.filter((h) => h.periodo === p.id); if (!l.length) return ''; const n = l.filter((h) => h.livre).length;
        return `<div class="per-bloco"><h4>${ic[p.id] || '🕘'} ${esc(p.nome)} <small>${n ? n + ' livre' + (n > 1 ? 's' : '') : 'lotado'}</small></h4><div class="horas-vivo">${l.map((h) => `<button type="button" class="hora-bt ${h.livre ? '' : 'ocupado'}" data-hora="${h.hora}" ${h.livre ? '' : 'disabled'} aria-pressed="${E.hora === h.hora}" aria-label="${h.hora}${h.livre ? '' : ', ocupado'}">${h.hora}</button>`).join('')}</div></div>`; }).join('');
    }
    function desenhar() {
      const esps = especies(); const nC = esps.filter((x) => x === 'cao').length, nG = esps.length - nC; const g = grupoDe(esps.length);
      const tabs = PS.ativo && caes().length ? `<div class="seg tipo-seg" role="group"><button type="button" data-tipo="casa" aria-pressed="${E.tipo === 'casa'}">🏡 ${esc(K.nome || 'Cuidado em casa')}</button><button type="button" data-tipo="passeio" aria-pressed="${E.tipo === 'passeio'}">🦮 Só passeio</button></div>` : '';
      const vivo = H && H.em ? `<span class="ao-vivo-mini"><i></i>ao vivo · ${H.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>` : '';
      const casa = `
        <div class="cartao passo-c"><h3>Quais pets ficam com a gente?</h3><div class="opcoes">${S.pets.map((p) => `<label class="opcao"><input type="checkbox" data-pet="${p.id}" ${E.pets.includes(p.id) ? 'checked' : ''}><span>${p.especie === 'gato' ? '🐱' : '🐶'} ${esc(p.nome)}</span></label>`).join('')}</div>
          ${g ? `<div class="grupo-chip" style="--g:${esc(g.cor || '#FFD45C')}"><b>${esc(g.nome)}</b><span>${esc(g.texto || '')}${Number(g.profissionais) > 1 ? ' · <b>2 profissionais</b>' : ''}</span></div>` : esps.length > (K.max_pets || 5) ? `<div class="alerta suave"><span>Mais de ${K.max_pets || 5} pets? Fale com a gente no WhatsApp que montamos junto.</span><a class="bt pequeno" href="${zap('Olá! Tenho ' + esps.length + ' pets e quero um orçamento.')}" target="_blank" rel="noopener">WhatsApp</a></div>` : ''}
          <small class="nota-preco">${nC ? `🐶 ${brl0(K.valor_hora.cao)} por hora por cão` : ''}${nC && nG ? ' · ' : ''}${nG ? `🐱 ${brl0(K.valor_hora.gato)} por hora por gato` : ''}. Todos os pets da casa juntos, como família.</small></div>
        <div class="cartao passo-c"><h3>Por quanto tempo?</h3><div class="seg" role="group">${(K.periodos || []).map((p) => `<button type="button" data-per="${p.id}" aria-pressed="${p.id === E.periodo}">${esc(p.nome)}</button>`).join('')}</div>
          ${multi() ? `<h4 style="margin:14px 0 8px">Em quais dias da semana?</h4><div class="opcoes">${DSEM.map((d, i) => `<label class="opcao"><input type="checkbox" data-dow="${i}" ${E.dias.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>` : ''}
          <h4 style="margin:14px 0 8px">Quantas horas por dia?</h4><div class="seg" role="group">${(K.horas || []).map((h) => `<button type="button" data-horas="${h}" aria-pressed="${Number(E.horas) === Number(h)}">${String(h).replace('.', ',')}h</button>`).join('')}</div></div>
        <div class="cartao passo-c"><div class="h-vivo"><h3>${multi() ? 'Começa quando? E a que horas?' : 'Que dia? E a que horas?'}</h3>${vivo}</div>
          <p class="sub-c">Como no cinema: aparecem só os horários que ainda estão livres na nossa agenda.${multi() ? ' O horário vale para todos os dias do período.' : ''}</p>
          <div class="dia-hora">${calendario()}<div class="horarios-vivo">${E.inicio ? `<h4 class="dia-esc">${new Date(E.inicio + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h4>` : ''}${horariosCasa()}</div></div></div>
        <div class="cartao passo-c"><h3>Extras (se quiser)</h3>
          ${nC && K.saida_cao && K.saida_cao.ativo !== false ? `<label class="interruptor"><span><b>🦮 Saída com o cão</b><br><small style="color:var(--texto2)">${esc(K.saida_cao.texto || 'Passeio no quarteirão durante o cuidado')} · + ${brl0(K.saida_cao.valor)} por cão, por dia</small></span><input type="checkbox" id="saida" ${E.saida ? 'checked' : ''}></label>` : ''}
          ${X.itens_nossos && X.itens_nossos.ativo !== false ? `<div class="itens-box"><p><b>🧸 Usamos tudo da sua casa:</b> brinquedos, coleira, guia, ração e produtos do seu pet. ${esc(X.itens_nossos.texto || '')}</p>
            ${nC ? `<div class="passo-n"><span>Itens nossos para cães <small>+ ${brl0(X.itens_nossos.valor_cao)} cada</small></span><div class="n-ctrl"><button type="button" data-n="itens_cao" data-d="-1" aria-label="Menos">−</button><b>${E.itens_cao}</b><button type="button" data-n="itens_cao" data-d="1" aria-label="Mais">+</button></div></div>` : ''}
            ${nG ? `<div class="passo-n"><span>Itens nossos para gatos <small>+ ${brl0(X.itens_nossos.valor_gato)} cada</small></span><div class="n-ctrl"><button type="button" data-n="itens_gato" data-d="-1" aria-label="Menos">−</button><b>${E.itens_gato}</b><button type="button" data-n="itens_gato" data-d="1" aria-label="Mais">+</button></div></div>` : ''}</div>` : ''}
          ${X.banho && X.banho.ativo ? `<label class="interruptor"><span><b>🛁 Banho em casa</b><br><small style="color:var(--texto2)">${esc(X.banho.texto || 'Na área externa, com os produtos do seu pet')} · + ${brl0(X.banho.valor)} por pet</small></span><input type="checkbox" id="banho" ${E.banho ? 'checked' : ''}></label>` : ''}</div>`;
      const pd = H && H.periodos_dia ? H.periodos_dia : (PS.periodos_dia || []).map((p) => ({ ...p, livre: true }));
      const passeio = `
        <div class="cartao passo-c"><h3>Quais cães vão passear?</h3><div class="opcoes">${caes().map((p) => `<label class="opcao"><input type="checkbox" data-pet="${p.id}" ${E.pets.includes(p.id) ? 'checked' : ''}><span>🐶 ${esc(p.nome)}</span></label>`).join('')}</div>
          <small class="nota-preco">${brl0(PS.valor_hora)} por hora de saída, por cão. ${esc(PS.texto || '')}</small></div>
        <div class="cartao passo-c"><h3>Cada saída dura</h3><div class="seg" role="group">${(PS.horas || [1]).map((h) => `<button type="button" data-ph="${h}" aria-pressed="${Number(E.ph) === Number(h)}">${String(h).replace('.', ',')}h</button>`).join('')}</div>
          <h4 style="margin:14px 0 8px">Quantas vezes por semana? (escolha os dias)</h4><div class="opcoes">${DSEM.map((d, i) => `<label class="opcao"><input type="checkbox" data-pdow="${i}" ${E.pdias.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
          <h4 style="margin:14px 0 8px">Por quantas semanas?</h4><div class="seg" role="group">${(PS.semanas || [1]).map((w) => `<button type="button" data-psem="${w}" aria-pressed="${Number(E.psem) === Number(w)}">${w} semana${w > 1 ? 's' : ''}</button>`).join('')}</div></div>
        <div class="cartao passo-c"><div class="h-vivo"><h3>Começa quando? Quais saídas do dia?</h3>${vivo}</div><p class="sub-c">De 1 a ${pd.length} saídas por dia. Só aparecem as que estão livres em todas as semanas.</p>
          <div class="dia-hora">${calendario()}<div class="horarios-vivo"><div class="horas-vivo">${pd.map((p) => `<button type="button" class="hora-bt larga ${p.livre ? '' : 'ocupado'}" data-pper="${p.id}" ${p.livre ? '' : 'disabled'} aria-pressed="${E.pper.includes(p.id)}"><b>${esc(p.nome)}</b><small>${esc(p.hora)}${p.livre ? '' : ' · ocupado'}</small></button>`).join('')}</div></div></div></div>`;
      el.innerHTML = `<div class="contratar-grade"><div>${tabs}${E.tipo === 'casa' ? casa : passeio}</div><aside class="resumo" aria-live="polite" id="resumo"></aside></div>
        <button type="button" class="resumo-flut" id="resumo-flut"><span><small id="rf-nome"></small><b id="rf-total">—</b></span><span class="rf-ir">Ver resumo ↓</span></button>`;
      pintarResumo();
      const aside = el.querySelector('.resumo'); const fl = el.querySelector('#resumo-flut');
      if (aside && fl && 'IntersectionObserver' in window) { if (S.obsResumo) S.obsResumo.disconnect(); S.obsResumo = new IntersectionObserver((es) => fl.classList.toggle('some', es[0].isIntersecting), { threshold: 0.15 }); S.obsResumo.observe(aside); }
    }
    function pintarResumo() {
      const a = el.querySelector('#resumo'); if (!a) return; const rf = el.querySelector('#rf-total'), rn = el.querySelector('#rf-nome');
      const falta = !petsSel().length ? 'Escolha pelo menos um pet.' : !E.inicio ? 'Escolha o dia no calendário.' : E.tipo === 'casa' && !E.hora ? 'Escolha um horário livre.' : E.tipo === 'passeio' && !corpoPedido().pets.length ? 'Escolha pelo menos um cão.' : E.tipo === 'passeio' && !E.pdias.length ? 'Escolha os dias da semana.' : E.tipo === 'passeio' && !E.pper.length ? 'Escolha pelo menos uma saída do dia.' : '';
      if (rf) { rf.textContent = O ? brl(O.total) : '—'; rn.textContent = O ? O.plano.nome : falta; }
      if (falta || (!O && !carregando)) { a.innerHTML = `<small class="rs-tit">RESUMO</small><p style="margin:12px 0 0">${esc(falta || erroO || 'Calculando…')}</p>${erroO ? `<div class="msg erro" style="color:#FFB4A8">${esc(erroO)}</div>` : ''}`; return; }
      if (!O) { a.innerHTML = '<small class="rs-tit">RESUMO</small><p style="margin:12px 0 0">Calculando…</p>'; return; }
      const C = O.casa, W = O.passeio; const F = FID(); const cb = F ? cashbackDe(Math.max(0, O.total - (E.cupomOk ? E.cupomOk.desconto : 0)), pctPlano(E.tipo === 'casa' ? 'casa' : 'passeio'), bonusNivel()) : null;
      const dts = [...new Set(((C || W).agenda || []).map((x) => x.data))];
      a.innerHTML = `<small class="rs-tit">RESUMO</small>
        <dl><dt>Plano</dt><dd>${esc(O.plano.nome)}</dd><dt>Pets</dt><dd>${esc(petsSel().filter((p) => E.tipo === 'casa' || p.especie === 'cao').map((p) => p.nome).join(', '))}</dd>
          ${C ? `<dt>Dias</dt><dd>${dts.length === 1 ? dataBR(dts[0]) : `${dts.length} dias · ${dataBR(dts[0])} a ${dataBR(dts[dts.length - 1])}`}</dd><dt>Horário</dt><dd>${esc(C.chegada)} às ${esc(C.fim)} (${String(C.horas).replace('.', ',')}h)</dd>
            ${C.grupo.profissionais > 1 ? '<dt>Profissionais</dt><dd>2</dd>' : ''}<dt>Cuidado</dt><dd>${brl(O.total - (C.valor_saida || 0) - (C.valor_itens || 0) - (C.valor_banho || 0))}</dd>
            ${C.valor_saida ? `<dt>Saída com o cão</dt><dd>${brl(C.valor_saida)}</dd>` : ''}${C.valor_itens ? `<dt>Itens nossos</dt><dd>${brl(C.valor_itens)}</dd>` : ''}${C.valor_banho ? `<dt>Banho</dt><dd>${brl(C.valor_banho)}</dd>` : ''}
            ${(C.dias_festivos || []).length ? `<dt>🎉 Data festiva</dt><dd>${C.dias_festivos.map((x) => esc(x.nome)).join(', ')}</dd>` : ''}`
          : `<dt>Saídas</dt><dd>${W.saidas} de ${String(W.horas).replace('.', ',')}h</dd><dt>Dias</dt><dd>${esc((W.dias_semana || []).map((d) => DSEM[d]).join(', '))} · ${W.semanas} sem.</dd><dt>Começa</dt><dd>${dataBR(dts[0])}</dd>
            ${(W.dias_festivos || []).length ? `<dt>🎉 Data festiva</dt><dd>${W.dias_festivos.length} dia(s)</dd>` : ''}`}</dl>
        <div class="total"><span>Total</span><b>${brl(O.total)}</b></div>
        ${E.cupomOk ? `<dl style="margin:8px 0"><dt>Cupom ${esc(E.cupomOk.codigo)}</dt><dd>- ${brl(E.cupomOk.desconto)}</dd></dl><div class="total"><span>Você paga</span><b>${brl(Math.max(0, O.total - E.cupomOk.desconto))}</b></div>` : ''}
        ${cb && cb.pts ? `<div class="cb-ganho"><span class="cb-ico">🐾</span><div><b>Você ganha ${cb.pts} ${esc(F.nome)}</b><small>Pontos para trocar por desconto na ${esc((S.site.loja || {}).titulo || 'lojinha')}</small></div></div>` : ''}
        <label class="campo" style="margin-top:14px"><span style="color:#D9C7B5">Cupom (opcional)</span><div class="copia"><input type="text" id="cupom" value="${esc(E.cupom || '')}" placeholder="PATA-…" style="text-transform:uppercase"><button class="bt mel pequeno" type="button" id="aplicar-cupom">Aplicar</button></div></label>
        <label class="campo" style="margin-top:10px"><span style="color:#D9C7B5">Recado para a gente (opcional)</span><textarea id="obs" style="min-height:70px">${esc(E.obs || '')}</textarea></label>
        <div class="msg erro" id="msg-contratar" role="alert" style="color:#FFB4A8"></div>
        <button class="bt laranja cheio" id="contratar" style="margin-top:8px">Enviar pedido</button>
        <small class="rs-nota">Você não paga nada agora. A gente confere a agenda e confirma; aí chega o Pix e você vê quem vai cuidar. Cancelamento grátis até ${P.cancelamento_horas || 48}h antes.</small>`;
    }
    desenhar(); buscarHorarios(false);
    clearInterval(S.pollHor); S.pollHor = setInterval(() => { if (!el.isConnected) return clearInterval(S.pollHor); if (!document.hidden) buscarHorarios(true); }, 20000);
    const muda = (recarregarHorarios) => { E.cupomOk = null; if (recarregarHorarios) { H = null; desenhar(); buscarHorarios(false); } else { desenhar(); orcar(); } };
    el.onclick = async (ev) => {
      const t = ev.target.closest('button'); if (!t || t.disabled) return;
      if (t.id === 'resumo-flut') { el.querySelector('.resumo').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (t.dataset.tipo) { E.tipo = t.dataset.tipo; if (E.tipo === 'passeio') E.pets = E.pets.filter((id) => caes().some((c) => c.id === id)).concat(E.pets.length ? [] : caes().map((c) => c.id)); if (E.tipo === 'passeio' && !E.pets.length) E.pets = caes().map((c) => c.id); return muda(true); }
      if (t.dataset.per) { E.periodo = t.dataset.per; return muda(true); }
      if (t.dataset.horas) { E.horas = Number(t.dataset.horas); return muda(true); }
      if (t.dataset.ph) { E.ph = Number(t.dataset.ph); return muda(true); }
      if (t.dataset.psem) { E.psem = Number(t.dataset.psem); return muda(true); }
      if (t.dataset.dia) { E.inicio = t.dataset.dia; return muda(true); }
      if (t.dataset.hora) { E.hora = E.hora === t.dataset.hora ? null : t.dataset.hora; return muda(false); }
      if (t.dataset.pper) { const p = t.dataset.pper; E.pper = E.pper.includes(p) ? E.pper.filter((x) => x !== p) : E.pper.concat(p); return muda(false); }
      if (t.dataset.n) { const k = t.dataset.n; E[k] = Math.max(0, Math.min(5, (E[k] || 0) + Number(t.dataset.d))); return muda(false); }
      if (t.dataset.mes) { const [a, m] = (E.mes || hojeISO().slice(0, 7)).split('-').map(Number); const nv = new Date(Date.UTC(a, m - 1 + Number(t.dataset.mes), 1)).toISOString().slice(0, 7);
        const ult = H && H.calendario && H.calendario.length ? H.calendario[H.calendario.length - 1].data.slice(0, 7) : nv; if (nv >= ((H && H.minimo) || hojeISO()).slice(0, 7) && nv <= ult) { E.mes = nv; desenhar(); } return; }
      if (t.id === 'aplicar-cupom') { E.cupom = ($('#cupom').value || '').trim(); const m = $('#msg-contratar'); m.textContent = ''; if (!E.cupom || !O) { E.cupomOk = null; return pintarResumo(); }
        try { E.cupomOk = await api('POST', '/cliente/cupom', { codigo: E.cupom, onde: 'cuidado', valor: O.total }); pintarResumo(); toast('Cupom aplicado! 🎟️'); } catch (e) { E.cupomOk = null; m.textContent = e.message; } return; }
      if (t.id === 'contratar') {
        const m = $('#msg-contratar'); m.textContent = ''; t.disabled = true; t.textContent = 'Enviando…';
        try { await api('POST', '/cliente/contratar', Object.assign(corpoPedido(), { obs: ($('#obs') || {}).value, cupom: E.cupomOk ? E.cupomOk.codigo : '' }));
          S.ctE = null; clearInterval(S.pollHor); confete(); toast('Pedido enviado! 🐾 A gente confere a agenda e te avisa aqui.', 6000); location.hash = '#/area'; }
        catch (e) { m.textContent = e.message; t.disabled = false; t.textContent = 'Enviar pedido'; if (/reservad|horário/i.test(e.message)) buscarHorarios(false); }
      }
    };
    el.onchange = (ev) => {
      const t = ev.target;
      if (t.dataset.pet) { const id = Number(t.dataset.pet); E.pets = t.checked ? E.pets.concat(id) : E.pets.filter((x) => x !== id); return muda(true); }
      if (t.dataset.dow) { const d = Number(t.dataset.dow); E.dias = t.checked ? E.dias.concat(d).sort() : E.dias.filter((x) => x !== d); if (!E.dias.length) E.dias = [d]; return muda(true); }
      if (t.dataset.pdow) { const d = Number(t.dataset.pdow); E.pdias = t.checked ? E.pdias.concat(d).sort() : E.pdias.filter((x) => x !== d); return muda(true); }
      if (t.id === 'saida') { E.saida = t.checked; return muda(false); }
      if (t.id === 'banho') { E.banho = t.checked; return muda(false); }
      if (t.id === 'obs') E.obs = t.value;
    };
  }

