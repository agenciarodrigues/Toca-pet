// (v5.8.16) 🗓️ MONTAR O CUIDADO PELO PERFIL DO CLIENTE: pets, dias, horários, horas, local, quem vai, valor e pagamento → já vai para a escala
(function () {
  'use strict';
  const P = window.P; if (!P) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const dia = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay();
  // (v5.8.24) 🗓️ MONTAR CUIDADO — mais fácil: calendário de toque (vários dias, até virando o ano), 1º e 2º horário com aviso
  //  de horário longe e 🌙 noturno, preço do site calculado na hora e uma confirmação com TODOS os dias antes de criar.
  //  Também serve para ➕ pôr mais dias num cuidado que já existe (opc.contrato).
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const mm = (h) => { const x = /^(\d\d):(\d\d)$/.exec(h || ''); return x ? Number(x[1]) * 60 + Number(x[2]) : 0; };
  P.montarCuidado = async function (d, petId, depois, opc) {
    if (!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId()))) { P.toast('O cuidado combinado com o cliente é montado só no perfil Administrador.'); return; }   // (v5.8.25)
    opc = opc || {}; const K0 = opc.contrato || null;   // K0 = cuidado que já existe (modo "pôr mais dias")
    const c = d.cliente; const pets = (d.pets || []).filter((p) => p.ativo !== false);
    let equipe = [], cfg = null; try { [equipe, cfg] = await Promise.all([P.api('GET', '/admin/equipe').then((l) => l.filter((e) => e.ativo !== false)), P.api('GET', '/admin/config').catch(() => null)]); } catch (e) { /* segue */ }
    const AN = { ativo: true, valor: 10, desde: '18:00', ...((((cfg || {}).planos || {}).casa || {}).adicional_noturno || {}) };
    const ehNoite = (h) => AN.ativo !== false && Number(AN.valor) > 0 && mm(h) >= mm(AN.desde || '18:00');
    const hoje = P.hoje(); const endCli = [c.rua, c.numero, c.complemento, c.bairro].filter(Boolean).join(', ');
    // o que já existe no cuidado (modo "pôr mais dias")
    let ja = []; if (K0) { try { ja = ((await P.api('GET', `/admin/contratos/${K0.id}/agenda`)).visitas || []).filter((v) => v.status !== 'cancelada'); } catch (e) { /* segue */ } }
    const jaDias = new Set(ja.map((v) => v.data)); const jaHoras = [...new Set(ja.map((v) => v.horario))].sort();
    const ultimo = ja.length ? ja.map((v) => v.data).sort().pop() : null;
    const sel = new Set(K0 ? [P.somaDias(ultimo && ultimo >= hoje ? ultimo : P.somaDias(hoje, -1), 1)] : [hoje]);
    let mesVis = [...sel][0].slice(0, 7);
    const titulo = K0 ? `➕ Pôr mais dias · ${c.nome}` : '🗓️ Montar cuidado · ' + c.nome;
    const f = P.folha(titulo, `${opc.passos ? '<div class="me-passos"><span class="ok">1 · Cliente ✓</span><span class="sel">2 · Cuidado</span><span>3 · Enviar</span></div>' : ''}<form class="grade mc" id="mc">
      <div id="mc-dup"></div>
      ${K0 ? `<div class="mc-ja"><b>Este cuidado já tem ${ja.length} horário${ja.length === 1 ? '' : 's'}</b><small>${jaDias.size ? [...jaDias].sort().map((x) => P.dataBR(x).slice(0, 5)).join(', ') : 'nenhum dia ainda'}${jaHoras.length ? ' · ' + jaHoras.join(' e ') : ''}</small><small>Os dias com ✓ no calendário já estão nele. Toque nos dias que faltam.</small></div>` : ''}
      ${K0 ? '' : `<div class="mc-bloco"><b>🐾 Quais pets</b>${pets.length ? `<div class="chips">${pets.map((p) => `<label class="chip"><input type="checkbox" name="pet" value="${p.id}" ${!petId || petId === p.id ? 'checked' : ''}><span>${p.especie === 'gato' ? '🐱' : '🐶'} ${esc(p.nome)}</span></label>`).join('')}</div>`
        : '<p class="sub" style="margin:4px 0 0">Ainda sem pets cadastrados: o cuidado fica no nome do cliente e os pets entram depois.</p>'}</div>`}
      <div class="mc-bloco"><b>📅 1. Quais dias?</b><small class="sub">Preencha do dia até o dia (marca todos sozinho) e/ou toque nos dias no calendário para pôr ou tirar. Pode virar o mês e o ano.</small>
        <div class="mc-faixa"><label class="campo"><span>Do dia</span><input type="date" id="mc-de" value="${[...sel][0]}"></label><label class="campo"><span>Até o dia</span><input type="date" id="mc-ate" value="${[...sel][0]}"></label><button type="button" class="bt peq" id="mc-faixa">Marcar todos</button></div>
        <div class="mc-cal" id="mc-cal"></div>
        <div class="mc-cont" id="mc-cont"></div>
        <div class="linha-bts"><button type="button" class="bt peq claro" id="mc-limpa">Limpar os dias</button></div></div>
      <div class="mc-bloco"><b>⏰ 2. Que horas chega?</b><small class="sub">Vale para todos os dias marcados. O ideal é um horário perto do outro (ex.: um de manhã e outro à tarde).</small><div id="mc-horas" class="mc-horas"></div><button type="button" class="bt peq claro" id="mc-mais">+ Outro horário no mesmo dia</button><div class="mc-aviso" id="mc-aviso" hidden></div><div class="mc-hoje" id="mc-hoje" hidden></div>
        <label class="campo" style="margin-top:8px"><span>Horas em cada visita</span><select id="mc-dur">${[0.5, 1, 1.5, 2, 3, 4, 6, 8, 12].map((x) => `<option value="${x}" ${x === (ja[0] ? (Number(ja[0].duracao_min) || 60) / 60 : 1) ? 'selected' : ''}>${String(x).replace('.', ',')}h</option>`).join('')}</select></label></div>
      ${K0 ? '' : `<div class="mc-bloco"><b>📍 3. Onde</b><label class="chip-linha"><input type="radio" name="loc" value="cli" checked> Casa do cliente${endCli ? `: <small>${esc(endCli)}</small>` : ' <small>(sem endereço ainda)</small>'}</label>
        <label class="chip-linha"><input type="radio" name="loc" value="outro"> Outro endereço</label><input type="text" id="mc-local" placeholder="Rua, número, bairro (ex.: casa da praia, hotel…)" hidden></div>`}
      <div class="mc-bloco"><b>👤 ${K0 ? '3' : '4'}. Quem vai</b><div class="grade g2"><label class="campo"><span>Atendente</span><select id="mc-c1"><option value="">— Decidir depois (fica na escala sem nome) —</option>${equipe.map((e) => `<option value="${e.id}" ${K0 && K0.cuidador_id === e.id ? 'selected' : ''}>${esc(e.nome)}${e.papel === 'dono' ? ' (TuTu)' : ''}</option>`).join('')}</select></label>
        <label class="campo"><span>Junto (opcional)</span><select id="mc-c2"><option value="">— Ninguém —</option>${equipe.map((e) => `<option value="${e.id}" ${K0 && K0.cuidador2_id === e.id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select></label></div></div>
      <div class="mc-livre" id="mc-livre" hidden></div>
      <div class="mc-bloco"><b>💰 ${K0 ? '4. Valor a mais' : '5. Valor e pagamento'}</b>
        <div class="mc-preco" id="mc-preco"></div>
        ${K0 ? `<div class="chips" id="mc-am"><label class="chip"><input type="radio" name="am" value="0" checked><span>✅ Já está no valor combinado (${P.brl(K0.valor_total)})</span></label><label class="chip"><input type="radio" name="am" value="1"><span>➕ Cobrar a mais</span></label></div>
          <label class="campo" id="mc-amw" hidden><span>Quanto a mais (R$)</span><input type="text" inputmode="decimal" id="mc-total" placeholder="0,00"></label>`
        : `<label class="campo mc-valor"><span>Valor combinado com o cliente (R$) <b class="obrig">*</b></span><input type="text" inputmode="decimal" id="mc-total" placeholder="Ex.: 480,00"></label><small class="sub" id="mc-porvis">Você decide o valor: é o que combinou com o cliente. O preço do site acima é só referência.</small>
        <div class="chips" id="mc-pg"><label class="chip"><input type="radio" name="pg" value="nao" checked><span>⏳ Ainda não pagou</span></label><label class="chip"><input type="radio" name="pg" value="sim"><span>✅ Já pagou tudo</span></label><label class="chip"><input type="radio" name="pg" value="parcial"><span>➗ Pagou a entrada / uma parte</span></label></div><small class="sub" id="mc-regra">Regra da casa: 75% de entrada agora e o restante até o fim do último horário. O cliente recebe os lembretes sozinho.</small>
        <div class="grade g2" id="mc-pgx" hidden><label class="campo" id="mc-vpw"><span>Quanto já pagou (R$)</span><input type="text" inputmode="decimal" id="mc-vp"></label><label class="campo"><span>Como pagou</span><select id="mc-forma"><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Transferência</option></select></label></div>`}</div>
      ${K0 ? '' : '<label class="campo"><span>Observação (opcional)</span><textarea id="mc-obs" placeholder="Ex.: dar remédio às 10h, chave com o porteiro…"></textarea></label>'}
      <div class="mc-resumo" id="mc-res"></div><div class="msg" id="mc-msg"></div><button class="bt laranja cheio" id="mc-ok">${K0 ? '➕ Pôr estes dias na escala' : '🗓️ Conferir e mandar para a escala'}</button></form>`, { aoFechar: depois });
    const $ = (q) => f.querySelector(q);
    // (v5.8.28) já tem cuidado ativo? oferece pôr os dias nele (evita criar outro igual sem querer)
    if (!K0) P.api('GET', `/admin/clientes/${c.id}/cuidados`).then((l) => { const at = l.filter((k) => ['ativo', 'aguardando_pagamento', 'pausado', 'concluido'].includes(k.status)); if (!at.length) return;
      $('#mc-dup').innerHTML = `<div class="mc-dup"><b>💡 ${esc(c.nome.split(' ')[0])} já tem ${at.length === 1 ? 'um cuidado' : at.length + ' cuidados'}:</b>${at.slice(0, 3).map((k) => `<div class="mc-dup-l"><span>#${k.id} · ${k.dias} dia(s)${k.de ? ' · ' + P.dataBR(k.de).slice(0, 5) + (k.ate !== k.de ? ' a ' + P.dataBR(k.ate).slice(0, 5) : '') : ''} · ${esc(k.horarios.join(' e '))} · ${P.brl(k.valor_total)}</span><button type="button" class="bt peq laranja" data-dup="${k.id}">➕ Pôr os dias neste</button></div>`).join('')}<small>Só monte um novo se for outro combinado (outro valor ou outro período).</small></div>`;
      $('#mc-dup').onclick = (e) => { const b = e.target.closest('[data-dup]'); if (!b) return; const k = at.find((x) => String(x.id) === b.dataset.dup); f.fechar(); setTimeout(() => P.montarCuidado(d, null, depois, { contrato: { ...k, cliente_id: c.id } }), 300); }; }).catch(() => {});
    const horas = () => [...new Set([...f.querySelectorAll('.mc-h')].map((i) => i.value).filter(Boolean))].sort();
    const addHora = (v) => { const w = document.createElement('span'); w.className = 'mc-hw'; w.innerHTML = `<i class="mc-hn"></i><input type="time" class="mc-h" value="${v}" step="900"><button type="button" class="ico-bt" aria-label="Tirar horário">✕</button>`;
      w.querySelector('button').onclick = () => { if (f.querySelectorAll('.mc-h').length > 1) { w.remove(); resumo(); } }; w.querySelector('input').onchange = resumo; w.querySelector('input').oninput = resumo; $('#mc-horas').appendChild(w); };
    const datas = () => [...sel].sort();
    // calendário de toque
    const cal = () => { const [a, m] = mesVis.split('-').map(Number); const pri = new Date(Date.UTC(a, m - 1, 1)); const nd = new Date(Date.UTC(a, m, 0)).getUTCDate(); const out = [];
      for (let i = 0; i < pri.getUTCDay(); i++) out.push('<span></span>');
      for (let x = 1; x <= nd; x++) { const iso = `${a}-${String(m).padStart(2, '0')}-${String(x).padStart(2, '0')}`; const on = sel.has(iso), jaT = jaDias.has(iso);
        out.push(`<button type="button" data-cd="${iso}" class="${on ? 'on' : ''} ${jaT ? 'ja' : ''} ${iso === hoje ? 'hoje' : ''} ${iso < P.somaDias(hoje, -30) ? 'velho' : ''}" aria-pressed="${on}" aria-label="${x} de ${MES[m - 1]}${jaT ? ', já está no cuidado' : ''}">${x}${jaT ? '<i>✓</i>' : ''}</button>`); }
      $('#mc-cal').innerHTML = `<div class="mc-cal-cab"><button type="button" data-cm="-1" aria-label="Mês anterior">‹</button><b>${MES[m - 1]} ${a}</b><button type="button" data-cm="1" aria-label="Próximo mês">›</button></div><div class="mc-cal-g">${SEM.map((n) => `<small>${n[0]}</small>`).join('')}${out.join('')}</div>`; };
    $('#mc-cal').onclick = (e) => { const b = e.target.closest('[data-cd]'); if (b) { const x = b.dataset.cd; mexeuCal = true; faixaMarcada.delete(x); if (sel.has(x)) sel.delete(x); else if (sel.size < 120) sel.add(x); return resumo(); }
      const mv = e.target.closest('[data-cm]'); if (mv) { const [a, m] = mesVis.split('-').map(Number); const dt = new Date(Date.UTC(a, m - 1 + Number(mv.dataset.cm), 1)); mesVis = dt.toISOString().slice(0, 7); cal(); } };
    // (v5.8.25) "Do dia / Até o dia" marca SOZINHO (não depende de tocar no botão). O dia que vinha marcado de começo sai se você não mexeu nele.
    let mexeuCal = false; const ini0 = [...sel][0]; const faixaMarcada = new Set();
    const aplicarFaixa = (avisar) => { const de = $('#mc-de').value, ate = $('#mc-ate').value || de; if (!de) return; if (ate < de) { P.toast('O "Até o dia" está antes do "Do dia". Confira.'); return; }
      if (!mexeuCal && sel.size === 1 && sel.has(ini0)) sel.clear();
      for (const x of faixaMarcada) sel.delete(x); faixaMarcada.clear();
      for (let x = de, n = 0; x <= ate && n < 120; x = P.somaDias(x, 1), n++) { sel.add(x); faixaMarcada.add(x); } mesVis = de.slice(0, 7); resumo(); if (avisar) P.toast(`📅 ${datas().length} dia(s) marcados`); };
    $('#mc-faixa').onclick = () => { faixaMarcada.clear(); aplicarFaixa(true); };
    $('#mc-de').onchange = () => { if (!$('#mc-ate').value || $('#mc-ate').value < $('#mc-de').value) $('#mc-ate').value = $('#mc-de').value; aplicarFaixa(false); };
    $('#mc-ate').onchange = () => aplicarFaixa(true);
    $('#mc-limpa').onclick = () => { sel.clear(); resumo(); };
    // (v5.8.18) 🧠 hoje: "são os 2 horários ou só um?" — o que já passou vem desmarcado; o desmarcado fica como dispensado pelo cliente (pago, sem desconto)
    let hojeFora = null; const agoraMin = () => { const x = new Date(); return x.getHours() * 60 + x.getMinutes(); };
    const foraHoje = () => { if (K0) return []; const ds = datas(), hs = horas(); if (!ds.includes(hoje) || !hs.length) return [];
      if (hojeFora === null) return hs.filter((h) => mm(h) + 15 < agoraMin()).slice(0, Math.max(0, hs.length - 1));
      return hs.filter((h) => hojeFora.has(h)); };
    const desenharHoje = () => { const box = $('#mc-hoje'); const ds = datas(), hs = horas(); if (K0 || !ds.includes(hoje) || hs.length < 2) { box.hidden = true; box.innerHTML = ''; return; }
      const fora = foraHoje(); const passou = hs.filter((h) => mm(h) + 15 < agoraMin());
      box.hidden = false; box.innerHTML = `<b>📅 Hoje (${P.dataBR(hoje).slice(0, 5)}): são os ${hs.length} horários ou só um?</b>
        ${passou.length ? `<small class="sub">Já passou das ${passou.join(' e ')}: marquei só ${hs.length - passou.length > 1 ? 'os que faltam' : 'o que falta'}. Confira.</small>` : ''}
        <div class="chips">${hs.map((h) => `<label class="chip"><input type="checkbox" data-hoje-h="${h}" ${fora.includes(h) ? '' : 'checked'}><span>${fora.includes(h) ? '🙅' : '✅'} ${h}</span></label>`).join('')}</div>
        <small class="sub">Desmarcado = o cliente dispensou esse horário hoje. Fica registrado, já está pago e <b>o valor não muda</b>. A equipe não precisa ir.</small>`; };
    // 💲 preço do site
    let preco = null, tmP = null, totalMexido = false;
    const pedirPreco = () => { clearTimeout(tmP); tmP = setTimeout(async () => { const ds = datas().filter((x) => !(K0 && jaDias.has(x) && horas().every((h) => jaHoras.includes(h)))), hs = horas();
      const petsSel = K0 ? (Array.isArray(K0.pets) ? K0.pets : (() => { try { return JSON.parse(K0.pets || '[]'); } catch (e) { return []; } })()) : [...f.querySelectorAll('[name=pet]:checked')].map((i) => Number(i.value));
      if (!ds.length || !hs.length) { preco = null; return pintarPreco(); }
      try { preco = await P.api('POST', `/admin/clientes/${c.id}/cuidado/preco`, { pets: petsSel, datas: ds, horarios: hs, horas: $('#mc-dur').value, especies: petsSel.length ? undefined : ['gato'] }); } catch (e) { preco = null; }
      pintarPreco(); resumoTxt(); }, 250); };
    const pintarPreco = () => { const box = $('#mc-preco'); if (!preco || !preco.dias.length) { box.innerHTML = ''; return; }
      const fest = preco.dias.filter((x) => x.festivo);
      box.innerHTML = `<div class="mc-preco-c"><div><small>Pelo preço do site</small><b>${P.brl(preco.total)}</b></div><div class="mc-preco-d">
        <span>📅 ${preco.dias.length} diária${preco.dias.length > 1 ? 's' : ''}${preco.gatos ? ` · 🐱 ${P.brl0(preco.valor_dia.gato)}` : ''}${preco.caes ? ` · 🐶 ${P.brl0(preco.valor_dia.cao)}` : ''} por dia</span>
        ${fest.length ? `<span>🎉 Feriado: ${fest.map((x) => P.dataBR(x.data).slice(0, 5)).join(', ')} (diária festiva)</span>` : ''}
        ${preco.horas_extras ? `<span>⏱️ Hora extra: ${P.brl(preco.horas_extras)}</span>` : ''}
        ${preco.noturno ? `<span>🌙 Adicional noturno: ${P.brl0(preco.noturno_dia)} por dia = ${P.brl(preco.noturno)}</span>` : ''}</div>
        ${K0 ? '' : `<button type="button" class="bt peq claro" id="mc-usar">Usar este valor</button>`}</div><small class="sub">${K0 ? 'Se já combinou um valor fechado, deixe "Já está no valor combinado".' : 'Só referência. O valor que vale é o que você escrever abaixo (o combinado com o cliente).'}</small>`;
      const u = box.querySelector('#mc-usar'); if (u) u.onclick = () => { $('#mc-total').value = String(preco.total).replace('.', ','); totalMexido = false; resumoTxt(); }; };
    const resumoTxt = () => { const ds = datas(), hs = horas(); const novas = K0 ? ds.flatMap((x) => hs.filter((h) => !ja.some((v) => v.data === x && v.horario === h))).length : ds.length * hs.length; const nf = foraHoje().length;
      const tot = $('#mc-total') ? Number(String($('#mc-total').value || '0').replace(/\./g, '').replace(',', '.')) || 0 : 0;
      if ($('#mc-porvis')) $('#mc-porvis').textContent = novas && tot ? `${novas} visita(s) · ${P.brl(tot / novas)} por visita` : 'Você decide o valor: é o que combinou com o cliente. O preço do site acima é só referência.';
      $('#mc-res').innerHTML = novas ? `<b>${novas - nf} horário${novas - nf > 1 ? 's' : ''}${K0 ? ' novos' : ''}</b> · ${ds.length} dia(s)${ds.length ? ` (${P.dataBR(ds[0]).slice(0, 5)}${ds.length > 1 ? ' → ' + P.dataBR(ds[ds.length - 1]).slice(0, 5) : ''})` : ''} · ${hs.join(' e ')}${nf ? ` · <b>${nf} dispensada${nf > 1 ? 's' : ''} hoje</b> (valor mantido)` : ''}` : (K0 && ds.length ? 'Esses dias e horários já estão no cuidado.' : ''); };
    const resumo = () => { cal(); desenharHoje(); const ds = datas(), hs = horas();
      $('#mc-cont').innerHTML = ds.length ? `<b>${ds.length} dia${ds.length > 1 ? 's' : ''} marcado${ds.length > 1 ? 's' : ''}:</b> ${ds.map((x) => `<span class="mc-d">${SEM[dia(x)]} ${P.dataBR(x).slice(0, 5)}<button type="button" data-tira="${x}" aria-label="Tirar dia">✕</button></span>`).join('')}` : '<span class="sub">Nenhum dia marcado ainda. Toque no calendário.</span>';
      // 1º e 2º horário + avisos
      [...f.querySelectorAll('.mc-hw')].forEach((w, i) => { const v = w.querySelector('input').value; w.querySelector('.mc-hn').textContent = `${i + 1}º`; w.classList.toggle('noite', ehNoite(v)); });
      const longe = hs.length > 1 && mm(hs[hs.length - 1]) - mm(hs[0]) > 8 * 60; const noite = hs.some(ehNoite); const av = $('#mc-aviso');
      av.hidden = !(longe || noite); av.innerHTML = `${longe ? `<p>⚠️ <b>Horários longe um do outro</b> (${hs[0]} e ${hs[hs.length - 1]}). Pode, mas o ideal é um perto do outro (ex.: manhã e tarde): o pet fica menos tempo sozinho e a escala fica mais fácil.</p>` : ''}${noite ? `<p>🌙 <b>Horário da noite</b> (a partir das ${esc(AN.desde)}): + ${P.brl0(AN.valor)} por dia no preço do site.</p>` : ''}`;
      resumoTxt(); pedirPreco(); if (typeof conferirPessoa === 'function') conferirPessoa(); };
    // (v5.8.27) quem vai é decisão sua: aqui só avisa se a pessoa escolhida já tem outro cliente nesses dias e horários
    let tmL = null; const conferirPessoa = () => { clearTimeout(tmL); tmL = setTimeout(async () => { const box = $('#mc-livre'); const ids = [$('#mc-c1').value, $('#mc-c2').value].filter(Boolean); const ds = datas(), hs = horas();
      if (!ids.length || !ds.length || !hs.length) { box.hidden = true; return; }
      try { const r = await P.api('POST', '/admin/escala/conferir-pessoa', { ids, datas: ds, horarios: hs, horas: $('#mc-dur').value, contrato_id: K0 ? K0.id : null });
        box.hidden = false; box.className = 'mc-livre ' + (r.choques.length ? 'aviso' : 'ok');
        box.innerHTML = r.choques.length ? `<b>⚠️ Já tem compromisso nesses horários:</b><ul>${r.choques.slice(0, 6).map((x) => `<li>${esc(x)}</li>`).join('')}</ul><small>Você decide: pode trocar o horário, a pessoa, ou marcar mesmo assim.</small>` : '✅ Agenda livre nesses dias e horários para quem você escolheu.'; } catch (e) { box.hidden = true; } }, 400); };
    f.addEventListener('change', (e) => { if (['mc-c1', 'mc-c2', 'mc-dur'].includes(e.target.id) || e.target.classList.contains('mc-h')) conferirPessoa(); });
    $('#mc-cont').onclick = (e) => { const b = e.target.closest('[data-tira]'); if (b) { sel.delete(b.dataset.tira); resumo(); } };
    f.addEventListener('change', (e) => { const h = e.target.dataset && e.target.dataset.hojeH; if (!h) return; hojeFora = new Set(foraHoje()); if (e.target.checked) hojeFora.delete(h); else hojeFora.add(h); resumo(); });
    f.addEventListener('change', (e) => { if (e.target.name === 'loc') $('#mc-local').hidden = e.target.value !== 'outro'; if (e.target.name === 'pg') { $('#mc-pgx').hidden = e.target.value === 'nao'; $('#mc-vpw').hidden = e.target.value !== 'parcial'; } if (e.target.name === 'am') $('#mc-amw').hidden = e.target.value !== '1'; if (e.target.name === 'pet' || e.target.id === 'mc-dur') pedirPreco(); });
    if ($('#mc-total')) $('#mc-total').oninput = () => { totalMexido = true; resumoTxt(); };
    $('#mc-mais').onclick = () => { const hs = horas(); const ult = hs.length ? mm(hs[hs.length - 1]) : 8 * 60; const nx = Math.min(22 * 60, ult + 5 * 60); addHora(`${String(Math.floor(nx / 60)).padStart(2, '0')}:00`); resumo(); };
    if (K0 && jaHoras.length) jaHoras.forEach(addHora); else { addHora('09:00'); addHora('14:00'); }
    resumo();
    const enviar = async (forcar, confirmado) => { const m = $('#mc-msg'); const ds = datas(), hs = horas();
      if (!ds.length) { m.className = 'msg erro'; m.textContent = 'Marque pelo menos um dia no calendário.'; return; }
      if (!hs.length) { m.className = 'msg erro'; m.textContent = 'Escolha pelo menos um horário.'; return; }
      if (!K0 && pets.length && ![...f.querySelectorAll('[name=pet]:checked')].length) { m.className = 'msg erro'; m.textContent = 'Marque pelo menos um pet.'; return; }
      if (!K0 && !String($('#mc-total').value || '').trim()) { m.className = 'msg erro'; m.textContent = 'Escreva o valor combinado com o cliente (pode usar o preço do site, se quiser).'; $('#mc-total').focus(); return; }
      const vTxt = (() => { if (K0) { const am = (f.querySelector('[name=am]:checked') || {}).value === '1'; return am ? `+ ${P.brl(Number(String($('#mc-total').value || '0').replace(/\./g, '').replace(',', '.')) || 0)} a mais (vai para Pagamentos)` : `já está no valor combinado (${P.brl(K0.valor_total)})`; }
        const tot = Number(String($('#mc-total').value || '0').replace(/\./g, '').replace(',', '.')) || 0; const pg = (f.querySelector('[name=pg]:checked') || {}).value;
        return `${P.brl(tot)} · ${pg === 'sim' ? 'já pagou tudo' : pg === 'parcial' ? 'pagou ' + P.brl(Number(String($('#mc-vp').value || '0').replace(/\./g, '').replace(',', '.')) || 0) : 'ainda não pagou (75% de entrada + restante)'}`; })();
      // ✅ confirmação com todos os dias e horários (para não criar só um dia sem perceber)
      if (!confirmado) { const novos = K0 ? ds.map((x) => [x, hs.filter((h) => !ja.some((v) => v.data === x && v.horario === h))]).filter(([, l]) => l.length) : ds.map((x) => [x, hs]);
        if (!novos.length) { m.className = 'msg erro'; m.textContent = 'Esses dias e horários já estão no cuidado.'; return; }
        const n = novos.reduce((a, [, l]) => a + l.length, 0) - foraHoje().length;
        const q = P.folha('Confere a escala?', `<div class="mc-conf"><p><b>${n} horário${n > 1 ? 's' : ''}</b> em <b>${novos.length} dia${novos.length > 1 ? 's' : ''}</b>${$('#mc-c1').value ? ` com <b>${esc($('#mc-c1').selectedOptions[0].textContent)}</b>` : ''}:</p>
          <div class="mc-conf-l">${novos.map(([x, l]) => `<div><b>${SEM[dia(x)]} ${P.dataBR(x).slice(0, 5)}</b><span>${l.map((h) => `${h}${ehNoite(h) ? ' 🌙' : ''}`).join(' · ')}</span></div>`).join('')}</div>
          <p class="mc-conf-v">💰 <b>${esc(vTxt)}</b></p><p class="sub" style="margin:0">Aparece na hora para o cliente (área dele) e na agenda de quem vai.</p>
          ${novos.length === 1 ? '<p class="msg aviso">⚠️ Só 1 dia. Era isso mesmo? Para vários dias, volte e toque nos outros dias no calendário.</p>' : ''}
          <div class="linha-bts"><button type="button" class="bt claro" id="cf-volta">Voltar e mudar</button><button type="button" class="bt laranja" id="cf-ok">✅ Está certo, criar</button></div></div>`);
        q.querySelector('#cf-volta').onclick = () => q.fechar(); q.querySelector('#cf-ok').onclick = () => { q.fechar(); enviar(forcar, true); }; return; }
      m.className = 'msg'; m.textContent = 'Criando…';
      try {
        if (K0) { const am = (f.querySelector('[name=am]:checked') || {}).value === '1' ? ($('#mc-total').value || '0') : '0';
          const r = await P.api('POST', `/admin/contratos/${K0.id}/mais-dias`, { datas: ds, horarios: hs, horas: $('#mc-dur').value, cuidador_id: $('#mc-c1').value || null, cuidador2_id: $('#mc-c2').value || null, valor_a_mais: am, forcar });
          P.toast(`➕ ${r.visitas} horário(s) a mais · o cuidado agora tem ${r.total}`, 6000); f.fechar(); return; }
        const pg = f.querySelector('[name=pg]:checked').value;
        const corpo = { dispensar: foraHoje().map((h) => ({ data: hoje, hora: h })), pets: [...f.querySelectorAll('[name=pet]:checked')].map((i) => Number(i.value)), datas: ds, horarios: hs, horas: $('#mc-dur').value, local: f.querySelector('[name=loc]:checked').value === 'outro' ? $('#mc-local').value : '',
          cuidador_id: $('#mc-c1').value || null, cuidador2_id: $('#mc-c2').value || null, valor_total: $('#mc-total').value || '0', pago: pg, valor_pago: $('#mc-vp').value, forma: pg === 'nao' ? null : $('#mc-forma').value, obs: $('#mc-obs').value, forcar };
        const r = await P.api('POST', `/admin/clientes/${c.id}/cuidado`, corpo); P.toast(`🗓️ ${r.visitas} visita(s) na escala${r.falta > 0 ? ' · falta pagar ' + P.brl(r.falta) : ' · pago ✅'}`, 6000); if (opc.passos && P.montarDia) P.montarDia(corpo.datas[0]); f.fechar();
        setTimeout(async () => { if (await P.confirmar(`✅ Cuidado criado: ${r.visitas} horário(s). Já aparece para o cliente e para quem vai.\n\nMandar o resumo${r.falta > 0 ? ' e a cobrança (Pix)' : ''} pelo WhatsApp agora?`, '📲 Mandar no WhatsApp')) P.cobrancaZap(r.id); }, 400); }
      catch (e) { if (/cruzando na escala/.test(e.message) && !forcar) { if (await P.confirmar(e.message + '\n\nMarcar mesmo assim?', 'Marcar mesmo assim')) return enviar(true, true); m.textContent = ''; return; } m.className = 'msg erro'; m.textContent = e.message; } };
    $('#mc').onsubmit = (ev) => { ev.preventDefault(); enviar(false, false); };
  };
  // (v5.8.27) 📲 resumo + cobrança (Pix copia e cola) pronto para mandar no WhatsApp do cliente
  P.cobrancaZap = async function (kid) { try { const r = await P.api('GET', `/admin/contratos/${kid}/cobranca-zap`);
      const f = P.folha('📲 Mandar no WhatsApp', `<div class="cz"><p class="sub">Confira a mensagem. Ela vai com os dias, os horários, o valor combinado${r.pix ? ' e o Pix copia e cola' : ''}. Pode mudar o texto antes de mandar.</p>
        <textarea id="cz-t" rows="14">${esc(r.texto)}</textarea>${r.telefone ? '' : '<p class="msg erro">O cliente está sem WhatsApp no cadastro: copie a mensagem e mande pelo seu.</p>'}
        <div class="linha-bts">${r.telefone ? '<button type="button" class="bt verde" id="cz-zap">💬 Abrir no WhatsApp</button>' : ''}<button type="button" class="bt claro" id="cz-cop">📋 Copiar</button>${r.pix ? '<button type="button" class="bt claro" id="cz-pix">💠 Copiar só o Pix</button>' : ''}</div>
        <small class="sub">Quando o cliente pagar e mandar o comprovante, ele aparece em Financeiro para você conferir e marcar como pago.</small></div>`);
      const t = () => f.querySelector('#cz-t').value; const cop = async (x, ok) => { try { await navigator.clipboard.writeText(x); P.toast(ok); } catch (e) { P.toast('Não deu para copiar: segure no texto e copie.'); } };
      const z = f.querySelector('#cz-zap'); if (z) z.onclick = () => window.open(P.zap(r.telefone, t()), '_blank', 'noopener');
      f.querySelector('#cz-cop').onclick = () => cop(t(), '📋 Mensagem copiada'); const px = f.querySelector('#cz-pix'); if (px) px.onclick = () => cop(r.pix, '💠 Pix copiado');
    } catch (e) { P.toast(e.message); } };
  // ====================================================================
  // (v5.8.28) 🗂️ ABA CUIDADOS ORGANIZADA: cada cuidado num cartão com tudo à vista e os botões do que dá para fazer
  //  📅 Ver os dias · ➕ Pôr mais dias · 📲 WhatsApp · ✏️ Editar · 🗑️ Excluir de vez (cancelados ficam guardados embaixo)
  // ====================================================================
  const ehAdmP = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId()));
  const STC = { em_analise: ['🕓', 'Pedido do site (aceitar)', 'am'], aguardando_pagamento: ['⏳', 'Aguardando pagamento', 'am'], ativo: ['✅', 'Ativo', 'ok'], pausado: ['⏸️', 'Pausado', 'cin'], concluido: ['🏁', 'Concluído', 'cin'], cancelado: ['✖️', 'Cancelado', 'ver'], recusado: ['✖️', 'Recusado', 'ver'] };
  P.abaCuidadosNova = async function (el, d, recarregar) {
    el.innerHTML = '<p class="sub">Carregando os cuidados…</p>';
    let l = []; try { l = await P.api('GET', `/admin/clientes/${d.cliente.id}/cuidados`); } catch (e) { el.innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; return; }
    const adm = ehAdmP(); const mortos = l.filter((k) => ['cancelado', 'recusado'].includes(k.status));
    // (v5.8.28) na frente: o que está acontecendo ou vem pela frente (e pedidos/cobranças em aberto); o resto fica guardado embaixo
    const frente = (k) => k.faltam > 0 || ['em_analise'].includes(k.status) || k.aberto > 0;
    const vivos = l.filter((k) => !mortos.includes(k) && frente(k)), antigos = l.filter((k) => !mortos.includes(k) && !frente(k));
    const fx = (k) => k.de ? `${P.dataBR(k.de).slice(0, 5)}${k.ate !== k.de ? ' a ' + P.dataBR(k.ate).slice(0, 5) : ''}` : 'sem dias';
    const card = (k) => { const [ic, nm, cor] = STC[k.status] || ['•', k.status, 'cin']; const morto = ['cancelado', 'recusado'].includes(k.status);
      return `<article class="cc ${morto ? 'morto' : ''}" data-cc="${k.id}"><div class="cc-topo"><b>#${k.id} · ${esc(k.nome || 'Cuidado')}</b><span class="cc-st ${cor}">${ic} ${nm}</span></div>
        <div class="cc-info"><span>📅 <b>${k.dias} dia${k.dias === 1 ? '' : 's'}</b> · ${esc(fx(k))}</span><span>⏰ ${esc(k.horarios.join(' e ') || '—')}</span><span>👤 ${esc(k.quem.join(' + ') || 'ninguém definido')}</span>
          <span>💰 ${P.brl(k.valor_total)}${k.pago ? ` · <b class="ok">pago ${P.brl(k.pago)}</b>` : ''}${k.aberto ? ` · <b class="am">falta ${P.brl(k.aberto)}</b>` : ''}</span><span>✔️ ${k.feitas} feito${k.feitas === 1 ? '' : 's'} · ${k.faltam} pela frente</span></div>
        <div class="cc-bts">${morto ? '' : `<button type="button" class="bt peq claro" data-ccv="${k.id}">📅 Ver os dias</button>`}${adm && !morto ? `<button type="button" class="bt peq laranja" data-ccm="${k.id}">➕ Pôr mais dias</button><button type="button" class="bt peq verde" data-ccz="${k.id}">📲 Mandar cobrança</button>` : ''}
          <button type="button" class="bt peq claro" data-cce="${k.id}">✏️ ${morto ? 'Abrir' : 'Editar'}</button>${adm ? `<button type="button" class="bt peq perigo" data-ccx="${k.id}">🗑️ Excluir de vez</button>` : ''}</div><div class="cc-dias" id="cc-dias-${k.id}" hidden></div></article>`; };
    const tel = d.cliente.telefone; const nome1 = String(d.cliente.nome || '').trim().split(/\s+/)[0];
    const linkSite = `${P.site_url().replace(/\/$/, '')}/#/area/contratar`;
    const msgSite = `Oi, ${nome1}! 🐾 Para agendar o cuidado do seu pet é bem fácil: entre no nosso site, escolha os dias e os horários livres e já vê o valor na hora. O pagamento também é por lá (Pix). ${linkSite}`;
    el.innerHTML = `${tel ? `<div class="cc-cli"><a class="bt verde" href="${P.zap(tel)}" target="_blank" rel="noopener">💬 Chamar no WhatsApp</a><a class="bt claro" href="${P.zap(tel, msgSite)}" target="_blank" rel="noopener">🔗 Mandar o link para ele agendar pelo site</a></div>` : ''}
      <p class="sub cc-dica">💡 O melhor caminho: o cliente agenda e paga <b>pelo site</b>. Montar aqui é para o que você combinou por fora.</p>
      ${adm ? `<div class="cc-novo"><button type="button" class="bt laranja cheio" id="cc-montar">🗓️ Montar cuidado combinado</button><button type="button" class="bt borda" id="nova-vis">+ Visita avulsa ou de apresentação</button></div>` : ''}
      ${vivos.length ? vivos.map(card).join('') : P.vazio('Nenhum cuidado ativo. Toque em "Montar cuidado novo".')}
      ${antigos.length ? `<details class="cc-mortos"><summary>🏁 Anteriores e concluídos (${antigos.length})</summary>${antigos.map(card).join('')}</details>` : ''}
      ${mortos.length ? `<details class="cc-mortos"><summary>✖️ Cancelados (${mortos.length}) · ficam aqui até você excluir de vez</summary>${mortos.map(card).join('')}</details>` : ''}`;
    const achar = (id) => l.find((k) => String(k.id) === String(id));
    el.onclick = async (ev) => { const b = ev.target.closest('button'); if (!b) return;
      if (b.id === 'cc-montar') return P.montarCuidado(d, null, recarregar);
      if (b.id === 'nova-vis') return P.novaVisita && P.novaVisita(d.cliente.id, P.hoje(), recarregar);
      if (b.dataset.ccv) { const box = el.querySelector('#cc-dias-' + b.dataset.ccv); box.hidden = !box.hidden; if (!box.hidden && P.agendaCompleta) P.agendaCompleta(Number(b.dataset.ccv), box, 'admin'); return; }
      if (b.dataset.ccm) { const k = achar(b.dataset.ccm); return P.montarCuidado(d, null, recarregar, { contrato: { ...k, cliente_id: d.cliente.id } }); }
      if (b.dataset.ccz) return P.cobrancaZap(Number(b.dataset.ccz));
      if (b.dataset.cce) { try { const t = await P.api('GET', '/admin/contratos'); const k = (Array.isArray(t) ? t : []).find((x) => String(x.id) === b.dataset.cce); if (k) return P.editarContrato(k, recarregar); P.toast('Não achei este cuidado.'); } catch (e) { P.toast(e.message); } return; }
      if (b.dataset.ccx) return P.excluirCuidado(achar(b.dataset.ccx), recarregar);
    };
  };
  // 🗑️ excluir de vez (com confirmação; se já teve horário feito ou pagamento recebido, pergunta de novo)
  P.excluirCuidado = async function (k, depois) {
    if (!k) return;
    if (!(await P.confirmar(`Excluir de vez o cuidado #${k.id} (${k.dias} dia(s), ${P.brl(k.valor_total)})?\n\nSome do seu painel, da área do cliente, da agenda de quem ia e do financeiro. Não dá para desfazer.`, '🗑️ Excluir de vez', true))) return;
    const ir = async (forcar) => { try { const r = await P.api('DELETE', `/admin/contratos/${k.id}${forcar ? '?forcar=1' : ''}`); P.toast(`🗑️ Cuidado #${k.id} excluído · ${r.visitas} horário(s) e ${r.pagamentos} cobrança(s) removidos`, 6000); depois && depois(); }
      catch (e) { if (!forcar && /some do histórico/.test(e.message)) { if (await P.confirmar(e.message + '\n\nExcluir mesmo assim?', 'Excluir mesmo assim', true)) return ir(true); return; } P.toast(e.message, 6000); } };
    return ir(false);
  };
  // (v5.8.24) ➕ atalho: pôr mais dias num cuidado que já existe
  P.maisDias = async function (k, depois) { try { const d = await P.api('GET', '/admin/clientes/' + k.cliente_id); P.montarCuidado(d, null, depois, { contrato: k }); } catch (e) { P.toast(e.message); } };
})();
// (v5.8.25) nos perfis da CARINA e do TuTu (trabalho) os botões de montar cuidado combinado não aparecem: é só do Administrador
(function () {
  const P = window.P; if (!P) return;
  const ehAdm = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId()));
  const limpar = () => { if (!P.eu || ehAdm()) return; document.querySelectorAll('[data-montar-cuidado],[data-cuidado-pet],#novo-ct').forEach((b) => b.remove()); };
  let pend = 0; const obs = new MutationObserver(() => { if (!pend) pend = setTimeout(() => { pend = 0; limpar(); }, 120); });
  const ligar = () => obs.observe(document.body, { childList: true, subtree: true });
  if (document.body) ligar(); else document.addEventListener('DOMContentLoaded', ligar);
})();
