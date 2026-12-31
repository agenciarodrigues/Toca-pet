// Painel: financeiro (conferir comprovantes, cobranças), contratos, conversas e avisos.
(function () {
  'use strict';
  const { $, esc } = P;

  // ------------------------------------------------ pagamentos
  P.itemPagamento = (p) => `<button class="item" data-pag="${p.id}">${p.cliente ? P.ava(p.cliente, p.cliente_foto, 'peq') : `<span class="ava peq" style="background:var(--areia)">#</span>`}<span class="meio"><b>${P.brl(p.valor)}${p.cliente ? ' · ' + esc(p.cliente) : ''}</b><small>#${p.id} · ${esc(p.descricao || '')}</small></span><span class="etq ${p.status}">${P.ST_PAG[p.status]}</span></button>`;
  P.abrirPagamento = async function (p, cliente, depois) {
    const f = P.folha(`Pagamento #${p.id}`, `<div class="cartao"><div style="font:700 32px/1 var(--serif)">${P.brl(p.valor)}</div><p class="sub" style="margin:6px 0">${esc(p.descricao || '')}</p>
      <p style="margin:4px 0"><span class="etq ${p.status}">${P.ST_PAG[p.status]}</span> ${p.pago_em ? '· pago em ' + P.quando(p.pago_em) : ''}</p>${p.obs ? `<p class="sub">${esc(p.obs)}</p>` : ''}</div>
      ${p.comprovante ? `<div class="cartao"><h3>Comprovante</h3><a href="${P.img(p.comprovante)}" target="_blank" rel="noopener"><img src="${P.img(p.comprovante)}" alt="Comprovante" style="border-radius:12px;max-height:420px;margin:0 auto" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'Abrir o arquivo (PDF)'}))"></a></div>` : ''}
      ${['pendente', 'em_analise'].includes(p.status) ? `<label class="campo" style="margin-bottom:10px"><span>Recebido por</span><select id="forma-conf"><option value="pix" ${p.forma !== 'ted' ? 'selected' : ''}>Pix</option><option value="ted" ${p.forma === 'ted' ? 'selected' : ''}>Transferência (TED)</option><option value="dinheiro">Dinheiro</option></select></label>` : ''}
      <div class="linha-bts">${p.status === 'pago' ? '<button class="bt laranja" data-a="recibo">🧾 Recibo (PDF)</button>' : ''}${['pendente', 'em_analise'].includes(p.status) ? `<button class="bt verde" data-a="confirmar">${P.ICO.check} Confirmar pagamento</button>` : ''}${p.status === 'em_analise' ? '<button class="bt claro" data-a="recusar">Não encontrei o Pix</button>' : ''}
        ${p.status === 'pendente' ? '<button class="bt claro" data-a="pix">Ver o Pix (QR)</button><button class="bt perigo" data-a="cancelar">Cancelar cobrança</button>' : ''}${['pendente', 'em_analise'].includes(p.status) && P.eu && P.eu.papel === 'dono' ? '<button class="bt claro" data-a="ajustar">✏️ Ajustar cobrança</button>' : ''}</div>`, { aoFechar: depois });
    f.addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      try {
        if (a === 'confirmar') { if (!(await P.confirmar(`Confirmar que recebeu ${P.brl(p.valor)}? O cliente é avisado e o cuidado fica ativo.`, 'Confirmar'))) return; await P.api('POST', `/admin/pagamentos/${p.id}/confirmar`, { forma: (f.querySelector('#forma-conf') || {}).value }); P.toast('Pagamento confirmado! ✅ O recibo já está disponível para o cliente.'); P.contadores(); setTimeout(() => f.fechar(), 300); }
        if (a === 'recusar') { const motivo = prompt('O que dizer ao cliente?', 'Não encontramos o seu Pix. Confira o comprovante e envie de novo, por favor.'); if (motivo == null) return; await P.api('POST', `/admin/pagamentos/${p.id}/recusar`, { motivo }); P.toast('Cliente avisado.'); P.contadores(); f.fechar(); }
        if (a === 'recibo') { const r = await P.api('POST', `/admin/pagamentos/${p.id}/recibo`); const url = P.api_base().replace(/\/api\/?$/, '') + r.url;
          const l = document.createElement('a'); l.href = url; l.target = '_blank'; l.rel = 'noopener'; document.body.appendChild(l); l.click(); l.remove(); P.toast('Abrindo o recibo… 🧾'); }
        if (a === 'ajustar') {   // (v5.8.20)
          const g = P.folha('✏️ Ajustar cobrança', `<form class="grade" id="aj-f"><label class="campo"><span>Valor (R$)</span><input id="aj-v" inputmode="decimal" value="${String(Number(p.valor).toFixed(2)).replace('.', ',')}" required></label>
            <label class="campo"><span>Vence em</span><input type="date" id="aj-d" value="${esc(String(p.vencimento || '').slice(0, 10))}"></label><label class="campo"><span>Descrição</span><input id="aj-t" maxlength="200" value="${esc(p.descricao || '')}"></label>
            <small class="sub">Se o valor mudar, o cliente recebe o aviso. Fica registrado no histórico.</small><div class="msg" id="aj-m"></div><button class="bt laranja cheio">Salvar</button></form>`);
          g.querySelector('#aj-f').onsubmit = async (e2) => { e2.preventDefault(); try { await P.api('PUT', `/admin/pagamentos/${p.id}`, { valor: g.querySelector('#aj-v').value, vencimento: g.querySelector('#aj-d').value, descricao: g.querySelector('#aj-t').value }); P.toast('✅ Cobrança ajustada'); g.fechar(); setTimeout(() => f.fechar(), 300); } catch (x) { const m = g.querySelector('#aj-m'); m.className = 'msg erro'; m.textContent = x.message; } };
          return;
        }
        if (a === 'cancelar') { if (!(await P.confirmar('Cancelar esta cobrança?', 'Cancelar cobrança', true))) return; await P.api('POST', `/admin/pagamentos/${p.id}/cancelar`); setTimeout(() => f.fechar(), 300); }
        if (a === 'pix') { const r = await P.api('GET', `/admin/pagamentos/${p.id}/pix`); P.folha('Pix', r.configurado ? `<img src="${r.qr}" alt="QR Pix" style="width:240px;margin:0 auto;border-radius:12px"><p style="word-break:break-all;font-size:13px" class="sub">${esc(r.copia_cola)}</p>${cliente && cliente.telefone ? `<a class="bt verde cheio" target="_blank" rel="noopener" href="${P.zap(cliente.telefone, `Olá! Segue o Pix de ${P.brl(p.valor)}:\n${r.copia_cola}`)}">Mandar no WhatsApp</a>` : ''}` : '<p>Configure a chave Pix em Configurações › Pix.</p>'); }
      } catch (e) { P.toast(e.message); }
    });
  };
  P.novaCobranca = async function (cliente, depois) {
    const clientes = cliente ? null : await P.api('GET', '/admin/clientes');
    const f = P.folha('Nova cobrança', `<form class="grade" id="fc">${cliente ? `<input type="hidden" name="cliente_id" value="${cliente.id}">` : `<label class="campo"><span>Cliente</span><select name="cliente_id" required><option value="">Escolha…</option>${clientes.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>`}
      <label class="campo"><span>Descrição</span><input type="text" name="descricao" placeholder="Ex.: visita extra de domingo" required></label><div class="grade g2"><label class="campo"><span>Valor (R$)</span><input type="text" inputmode="decimal" name="valor" required></label><label class="campo"><span>Vencimento</span><input type="date" name="vencimento"></label></div>
      <label class="interruptor"><span><b>Já recebi</b><br><small class="sub">Lança como pago (dinheiro na mão, Pix direto…)</small></span><input type="checkbox" class="chave" name="ja_pago"></label><div class="msg" id="fc-msg"></div><button class="bt laranja cheio">Salvar</button></form>`, { aoFechar: depois });
    f.querySelector('#fc').onsubmit = async (ev) => { ev.preventDefault(); const c = Object.fromEntries(new FormData(ev.target).entries()); c.ja_pago = !!ev.target.ja_pago.checked; try { await P.api('POST', '/admin/pagamentos', c); P.toast(c.ja_pago ? 'Recebimento lançado.' : 'Cobrança criada: o cliente vê no site.'); f.fechar(); } catch (e) { f.querySelector('#fc-msg').className = 'msg erro'; f.querySelector('#fc-msg').textContent = e.message; } };
  };

  let abaFin = 'em_analise';
  P.telas.financeiro = async (el) => {
    const ano = new Date().getFullYear();
    const [fin, lista] = await Promise.all([P.api('GET', '/admin/financeiro?ano=' + ano), P.api('GET', '/admin/pagamentos' + (abaFin ? '?status=' + abaFin : ''))]);
    const tot = fin.meses.reduce((s, m) => s + m.recebido, 0); const max = Math.max(1, ...fin.meses.map((m) => m.recebido));
    const mesAtual = new Date().getMonth();
    el.innerHTML = `<div class="titulo-tela"><h2>Financeiro</h2><button class="bt peq laranja" id="nova-cob">+ Cobrança</button></div>
      <div class="kpis"><div class="kpi menta"><b>${P.brl0(fin.meses[mesAtual].recebido)}</b><span>Recebido neste mês</span></div><div class="kpi mel"><b>${P.brl0(tot)}</b><span>Recebido em ${ano}</span></div></div>
      <div class="cartao" style="margin-top:12px"><h2>${ano} mês a mês</h2><div class="grafico"><svg viewBox="0 0 340 170" role="img" aria-label="Recebido por mês">${fin.meses.map((m, i) => { const h = (m.recebido / max) * 120; return `<g><title>${P.MESES[i]}: ${P.brl(m.recebido)} · ${m.visitas} visitas</title><rect x="${8 + i * 27.5}" y="${130 - h + 6}" width="20" height="${Math.max(2, h)}" rx="5" fill="${i === mesAtual ? '#FF8A3D' : '#FFC94A'}"/><text x="${18 + i * 27.5}" y="160" text-anchor="middle">${P.MESES[i][0].toUpperCase()}</text></g>`; }).join('')}</svg></div>
        ${fin.por_plano.length ? `<div class="chips" style="margin-top:8px">${fin.por_plano.map((x) => `<span class="etq">${esc(x.plano)}: ${x.contratos} · ${P.brl0(x.recebido)}</span>`).join('')}</div>` : ''}</div>
      <div class="abas" role="tablist">${[['em_analise', 'Para conferir'], ['pendente', 'Pendentes'], ['pago', 'Pagos'], ['', 'Todos']].map(([k, n]) => `<button role="tab" data-fin="${k}" aria-selected="${k === abaFin}">${n}${k === 'em_analise' && P.cont.comprovantes ? ' · ' + P.cont.comprovantes : ''}</button>`).join('')}</div>
      ${lista.length ? `<div class="cartao lista" style="padding:4px 12px">${lista.map(P.itemPagamento).join('')}</div>` : P.vazio(abaFin === 'em_analise' ? 'Nenhum comprovante esperando. 🎉' : 'Nada aqui.')}`;
    el.onclick = (ev) => {
      const t = ev.target.closest('[data-fin]'); if (t) { abaFin = t.dataset.fin; return P.telas.financeiro(el); }
      const p = ev.target.closest('[data-pag]'); if (p) { const pg = lista.find((x) => String(x.id) === p.dataset.pag); return P.abrirPagamento(pg, { telefone: pg.telefone }, () => P.telas.financeiro(el)); }
      if (ev.target.closest('#nova-cob')) P.novaCobranca(null, () => P.telas.financeiro(el));
    };
  };

  // ------------------------------------------------ contratos
  P.cardContrato = (k) => `<button class="item" data-contrato="${k.id}" style="border-bottom:1px solid var(--linha)"><span class="ava peq" style="background:var(--mel)">${(k.plano || '?')[0].toUpperCase()}</span><span class="meio"><b>${esc(k.cliente ? k.cliente + ' · ' : '')}${esc(k.plano)} · ${esc(k.recorrencia)}</b>
    <small>#${k.id} · desde ${P.dataBR(k.inicio)}${k.fim ? ' até ' + P.dataBR(k.fim) : ''} · ${k.feitas != null ? k.feitas + '/' + (k.total_visitas || k.visitas_total) + ' visitas · ' : ''}${P.brl(k.valor_total)}${k.pets_nomes ? ' · ' + esc(k.pets_nomes) : ''}${k.cuidador ? ' · ' + esc(k.cuidador) : ''}</small></span><span class="etq ${k.status}">${P.ST_CT[k.status]}</span></button>`;
  P.editarContrato = async function (k, depois) {
    const eq = await P.api('GET', '/admin/equipe');
    const f = P.folha(`Contrato #${k.id}`, `<div class="cartao"><b style="font:700 20px var(--serif)">${esc(k.plano)} · ${esc(k.recorrencia)}</b><p class="sub" style="margin:6px 0">Começou ${P.dataBR(k.inicio)} · ${k.visitas_total} visitas por ciclo · ${P.brl(k.valor_visita)} por visita · total ${P.brl(k.valor_total)}${k.segunda_visita ? ' · com 2ª visita' : ''}</p>${k.obs ? `<p>📝 ${esc(k.obs)}</p>` : ''}</div>
      <form class="grade" id="fk"><label class="campo"><span>Situação</span><select name="status">${Object.entries(P.ST_CT).map(([s, n]) => `<option value="${s}" ${s === k.status ? 'selected' : ''}>${n}</option>`).join('')}</select><small>Cancelar tira as visitas futuras e as cobranças em aberto.</small></label>
        <label class="campo"><span>Cuidador fixo</span><select name="cuidador_id"><option value="">A definir</option>${eq.filter((e) => e.ativo).map((e) => `<option value="${e.id}" ${e.id === k.cuidador_id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select><small>Vale para as próximas visitas deste cuidado.</small></label>
        <label class="campo"><span>Observação interna</span><textarea name="obs">${esc(k.obs || '')}</textarea></label><div class="msg" id="fk-msg"></div><button class="bt laranja cheio">Salvar</button></form>`, { aoFechar: depois });
    { const box = document.createElement('div'); box.className = 'cartao ag-comp-box'; f.querySelector('#fk').before(box); if (P.agendaCompleta) P.agendaCompleta(k.id, box, 'admin'); }   // (v5.8.20) 📅 todos os dias e horários
    if (P.maisDias && !['cancelado'].includes(k.status) && P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId())) { const b = document.createElement('button'); b.type = 'button'; b.className = 'bt laranja cheio'; b.style.margin = '0 0 12px'; b.textContent = '➕ Pôr mais dias ou horários neste cuidado'; b.onclick = () => { f.fechar(); setTimeout(() => P.maisDias(k, depois), 300); }; f.querySelector('.ag-comp-box').after(b); }   // (v5.8.24)
    if (P.cobrancaZap && P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId())) { const z = document.createElement('button'); z.type = 'button'; z.className = 'bt verde cheio'; z.style.margin = '0 0 12px'; z.textContent = '📲 Mandar resumo e cobrança no WhatsApp'; z.onclick = () => P.cobrancaZap(k.id); f.querySelector('.ag-comp-box').after(z); }   // (v5.8.27)
    if (P.excluirCuidado && P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId())) { const x = document.createElement('button'); x.type = 'button'; x.className = 'bt perigo cheio'; x.style.marginTop = '12px'; x.textContent = '🗑️ Excluir este cuidado de vez'; x.onclick = async () => { const l = await P.api('GET', `/admin/clientes/${k.cliente_id}/cuidados`).catch(() => []); const kk = l.find((y) => y.id === k.id) || { id: k.id, dias: k.visitas_total, valor_total: k.valor_total }; f.fechar(); setTimeout(() => P.excluirCuidado(kk, depois), 300); }; f.querySelector('#fk').after(x); }   // (v5.8.28)
    f.querySelector('#fk').onsubmit = async (ev) => { ev.preventDefault(); const c = Object.fromEntries(new FormData(ev.target).entries());
      if (c.status === 'cancelado' && k.status !== 'cancelado' && !(await P.confirmar('Cancelar este cuidado? As visitas futuras e cobranças em aberto serão canceladas.', 'Cancelar cuidado', true))) return;
      try { await P.api('PUT', '/admin/contratos/' + k.id, c); P.toast('Contrato atualizado.'); f.fechar(); } catch (e) { f.querySelector('#fk-msg').className = 'msg erro'; f.querySelector('#fk-msg').textContent = e.message; } };
  };
  P.novoContrato = async function (cliente, pets, depois) {
    if (!pets.length) return P.toast('Cadastre o pet do cliente primeiro.');
    const [cfg, eq] = await Promise.all([P.api('GET', '/admin/config'), P.api('GET', '/admin/equipe')]); const pl = cfg.planos;
    const f = P.folha('Montar cuidado', `<form class="grade" id="nc"><div class="campo"><span>Pets</span><div class="chips">${pets.map((p) => `<label class="chip"><input type="checkbox" name="pets" value="${p.id}" checked><span>${p.especie === 'gato' ? '🐱' : '🐶'} ${esc(p.nome)}</span></label>`).join('')}</div></div>
      <div class="grade g2"><label class="campo"><span>Plano</span><select name="plano">${pl.planos.filter((p) => p.ativo !== false).map((p) => `<option value="${p.id}">${esc(p.nome)}</option>`).join('')}${pl.passeio && pl.passeio.ativo ? `<option value="passeio">🦮 ${esc(pl.passeio.nome || 'Só passeio')} (cães)</option>` : ''}</select></label><label class="campo" id="nc-como"><span>Como</span><select name="recorrencia">${pl.recorrencias.map((r) => `<option value="${r.id}">${esc(r.nome)}</option>`).join('')}</select></label>
        <label class="campo"><span>Começa</span><input type="date" name="inicio" value="${P.hoje()}"></label><label class="campo"><span>Horário</span><select name="horario">${pl.horarios.map((h) => `<option value="${h.id}">${esc(h.nome)}</option>`).join('')}</select></label></div>
      <div class="grade g2 escondido" id="nc-passeio"><label class="campo"><span>Duração do passeio</span><select name="duracao">${((pl.passeio || {}).duracoes || []).map((d) => `<option value="${d.min}">${d.min} min · ${P.brl0(d.preco)}</option>`).join('')}</select></label><label class="campo"><span>Pacote</span><select name="pacote">${((pl.passeio || {}).pacotes || []).map((k) => `<option value="${esc(k.id)}">${esc(k.nome)}${k.desconto ? ' (-' + k.desconto + '%)' : ''}</option>`).join('')}</select></label></div>
      <div class="campo" id="dows"><span>Dias da semana</span><div class="chips">${P.DSEM.map((d, i) => `<label class="chip"><input type="checkbox" name="dias_semana" value="${i}" ${[1, 3, 5].includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></div>
      <label class="interruptor"><span><b>2ª visita no dia</b></span><input type="checkbox" class="chave" name="segunda_visita"></label>
      <label class="campo"><span>Cuidador</span><select name="cuidador_id"><option value="">A definir</option>${eq.filter((e) => e.ativo).map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join('')}</select></label>
      <label class="interruptor"><span><b>Já está pago</b><br><small class="sub">Senão, o cliente vê a cobrança Pix no site.</small></span><input type="checkbox" class="chave" name="ja_pago"></label>
      <div class="cartao" id="nc-resumo" style="background:var(--escuro);color:#FFF4E6">…</div><div class="msg" id="nc-msg"></div><button class="bt laranja cheio">Criar cuidado</button></form>`, { aoFechar: depois });
    const form = f.querySelector('#nc');
    const ler = () => { const fd = new FormData(form); return { cliente_id: cliente.id, pets: fd.getAll('pets').map(Number), plano: fd.get('plano'), recorrencia: fd.get('recorrencia'), inicio: fd.get('inicio'), horario: fd.get('horario'), dias_semana: fd.getAll('dias_semana').map(Number), segunda_visita: fd.get('plano') !== 'passeio' && !!form.segunda_visita.checked, cuidador_id: fd.get('cuidador_id'), ja_pago: !!form.ja_pago.checked, duracao: Number(fd.get('duracao')) || null, pacote: fd.get('pacote') }; };
    async function resumo() { const c = ler(); const plano = pl.planos.find((p) => p.id === c.plano); const passeio = c.plano === 'passeio'; f.querySelector('#nc-passeio').classList.toggle('escondido', !passeio); f.querySelector('#nc-como').classList.toggle('escondido', passeio); form.segunda_visita.closest('.interruptor').classList.toggle('escondido', passeio);
      f.querySelector('#dows').classList.toggle('escondido', !(passeio || (plano && plano.por_semana)));
      try { const r = await P.api('POST', '/admin/orcamento', c); f.querySelector('#nc-resumo').innerHTML = `<b style="font:700 26px var(--serif)">${P.brl(r.total)}</b><div style="color:#E9D6C2">${r.visitas} ${c.plano === 'passeio' ? 'passeio' : 'visita'}${r.visitas > 1 ? 's' : ''} × ${P.brl(r.valor_visita)} · ${P.dataBR(r.datas[0])} a ${P.dataBR(r.datas[r.datas.length - 1])}</div>`; } catch (e) { f.querySelector('#nc-resumo').textContent = e.message; } }
    form.onchange = resumo; resumo();
    form.onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('POST', '/admin/contratos', ler()); P.toast('Cuidado criado e visitas na agenda! 🗓️'); f.fechar(); } catch (e) { f.querySelector('#nc-msg').className = 'msg erro'; f.querySelector('#nc-msg').textContent = e.message; } };
  };
  let filtroCt = '';
  P.telas.contratos = async (el) => {
    const l = await P.api('GET', '/admin/contratos' + (filtroCt ? '?status=' + filtroCt : ''));
    el.innerHTML = `<div class="titulo-tela"><h2>Contratos</h2></div><div class="abas" role="tablist">${[['', 'Todos'], ['aguardando_pagamento', 'Aguardando'], ['ativo', 'Ativos'], ['pausado', 'Pausados'], ['concluido', 'Concluídos'], ['cancelado', 'Cancelados']].map(([k, n]) => `<button role="tab" data-f="${k}" aria-selected="${k === filtroCt}">${n}</button>`).join('')}</div>
      ${l.length ? `<div class="cartao lista" style="padding:4px 12px">${l.map(P.cardContrato).join('')}</div>` : P.vazio('Nenhum contrato aqui.')}`;
    el.onclick = (ev) => { const f = ev.target.closest('[data-f]'); if (f) { filtroCt = f.dataset.f; return P.telas.contratos(el); } const b = ev.target.closest('[data-contrato]'); if (b) P.editarContrato(l.find((k) => String(k.id) === b.dataset.contrato), () => P.telas.contratos(el)); };
  };

  // ------------------------------------------------ conversas
  P.telas.conversas = async (el, partes) => {
    if (partes[0]) return conversa(el, Number(partes[0]));
    const l = await P.api('GET', '/admin/conversas');
    el.innerHTML = `<div class="titulo-tela"><h2>Conversas</h2></div>${l.length ? `<div class="cartao lista" style="padding:4px 12px">${l.map((c) => `<button class="item" data-ir="conversas/${c.cliente_id}">${P.ava(c.nome, c.foto)}<span class="meio"><b>${esc(c.nome)}</b><small>${c.de === 'equipe' ? 'Você: ' : ''}${c.texto ? esc(c.texto) : '📷 Foto'}</small></span><span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px"><small class="sub">${P.quando(c.criado_em)}</small>${c.nao_lidas ? `<i class="bol" style="position:static">${c.nao_lidas}</i>` : ''}</span></button>`).join('')}</div>` : P.vazio('As mensagens dos clientes aparecem aqui.')}`;
  };
  P.telas.conversas.titulo = 'Conversas';
  async function conversa(el, id) {
    el.innerHTML = `<div class="cartao chat"><div class="chat-lista" id="cl">${P.carregando()}</div><form class="chat-form" id="cf"><label class="bt-anexo" aria-label="Foto">${P.ICO.camera}<input type="file" accept="image/*" id="cf-foto"></label><textarea id="cf-txt" placeholder="Escreva…" rows="1"></textarea><button class="bt">Enviar</button></form></div>`;
    let ult = -1;
    async function puxar() {
      const r = await P.api('GET', '/admin/conversas/' + id); const lista = $('#cl'); if (!lista) return; $('#titulo').textContent = r.cliente ? r.cliente.nome : 'Conversa';
      const fim = r.mensagens.length ? r.mensagens[r.mensagens.length - 1].id : 0; if (fim === ult) return; ult = fim;
      lista.innerHTML = r.mensagens.length ? r.mensagens.map((m) => `<div class="bal ${m.de === 'equipe' ? 'eu' : ''}">${m.texto ? esc(m.texto) : ''}${m.foto ? `<a href="${P.img(m.foto)}" target="_blank" rel="noopener"><img src="${P.img(m.foto)}" alt="Foto"></a>` : ''}<small>${m.de === 'equipe' ? esc(/^Suporte/.test(m.equipe_nome || '') ? m.equipe_nome : (m.equipe_nome || '').split(' ')[0]) + ' · ' : m.para_nome ? '→ para ' + esc(String(m.para_nome).split(' ')[0]) + ' · ' : ''}${P.quando(m.criado_em)}</small></div>`).join('') : P.vazio('Comece a conversa.');
      lista.scrollTop = lista.scrollHeight; P.contadores();
    }
    await puxar(); const tm = setInterval(() => { if (!document.hidden) puxar().catch(() => {}); }, 7000); P.limparTela = () => clearInterval(tm);
    const enviar = async (c) => { await P.api('POST', '/admin/conversas/' + id, c); await puxar(); };
    $('#cf').onsubmit = async (ev) => { ev.preventDefault(); const t = $('#cf-txt'); const v = t.value.trim(); if (!v) return; t.value = ''; try { await enviar({ texto: v }); } catch (e) { t.value = v; P.toast(e.message); } };
    $('#cf-foto').onchange = async (ev) => { try { P.toast('Enviando foto…'); const fid = await P.enviarFoto(ev.target.files[0], { dono_tipo: 'cliente', dono_id: id, tipo: 'chat' }); await enviar({ foto: fid }); } catch (e) { P.toast(e.message); } ev.target.value = ''; };
  }

  // ------------------------------------------------ avisos
  P.telas.avisos = async (el) => {
    const [hist, cli] = await Promise.all([P.api('GET', '/admin/avisos'), P.api('GET', '/admin/clientes')]);
    el.innerHTML = `<div class="titulo-tela"><h2>Avisos para os clientes</h2></div><form class="cartao grade" id="fa"><p class="sub" style="margin:0">O aviso aparece no site, em "Avisos", com uma bolinha para o cliente ver.</p>
      <label class="campo"><span>Para quem</span><select name="para"><option value="todos">Todos os clientes</option><option value="ativos">Só quem tem cuidado ativo</option>${cli.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>
      <label class="campo"><span>Título</span><input type="text" name="titulo" maxlength="120" required placeholder="Ex.: Agenda de Natal aberta"></label><label class="campo"><span>Texto</span><textarea name="texto" maxlength="1500"></textarea></label>
      <div class="msg" id="fa-msg"></div><button class="bt laranja">Mandar aviso</button></form>
      <div class="cartao"><h2>Enviados</h2>${hist.length ? `<div class="lista">${hist.map((a) => `<div class="item" style="cursor:default"><span class="meio"><b>${esc(a.titulo)}</b><small>${P.quando(a.em)} · para ${a.para} · ${a.lidos} viram</small></span></div>`).join('')}</div>` : P.vazio('Nenhum aviso ainda.', true)}</div>`;
    $('#fa').onsubmit = async (ev) => { ev.preventDefault(); const c = Object.fromEntries(new FormData(ev.target).entries()); try { const r = await P.api('POST', '/admin/avisos', c); P.toast(`Aviso enviado para ${r.enviados} cliente${r.enviados === 1 ? '' : 's'}.`); P.telas.avisos(el); } catch (e) { $('#fa-msg').className = 'msg erro'; $('#fa-msg').textContent = e.message; } };
  };
})();
