// ======================================================================
// Painel v4.4 — ✅ rotina da visita marcada ao vivo, 📍 localização no ponto e 🗺️ equipe ao vivo.
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const FASE = { chegada: '🚪 Ao chegar', durante: '🐾 Durante', saida: '👋 Antes de sair' };
  const distTxt = (d) => (d == null ? '' : d <= 150 ? '📍 no local' : `📍 a ${d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m'}`);
  const haTxt = (m) => (m == null ? 'sem localização' : m < 1 ? 'agora' : m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)}h`);

  // ---------------- localização rápida (não trava o ponto se o GPS demorar)
  P.posicaoRapida = () => new Promise((ok) => {
    if (!navigator.geolocation) return ok({});
    const t = setTimeout(() => ok({}), 7000);
    navigator.geolocation.getCurrentPosition((p) => { clearTimeout(t); ok({ lat: p.coords.latitude, lng: p.coords.longitude, precisao: Math.round(p.coords.accuracy || 0) }); }, () => { clearTimeout(t); ok({}); }, { enableHighAccuracy: true, timeout: 6500, maximumAge: 60000 });
  });
  const servicoLigado = () => { try { return localStorage.getItem('pet_servico') === '1'; } catch (e) { return false; } };
  // entrada: manda onde estava e liga a localização ao vivo até a saída (se não estava ligada)
  P.pontoEntrada = async (id) => {
    const pos = await P.posicaoRapida(); const r = await P.api('POST', `/admin/ponto/${id}/entrada`, pos);
    if (!servicoLigado() && (pos.lat != null || (P.segundoPlano && P.segundoPlano())) && P.ligarServico) { try { localStorage.setItem('pet_servico_auto', P.hojeSP()); } catch (e) { /* ok */ } P.ligarServico(true).catch(() => {}); }
    if (r && r.dist_m != null && r.dist_m > 300) setTimeout(() => P.toast(`Atenção: o ponto foi batido ${distTxt(r.dist_m).replace('📍 ', '')} da casa do cliente.`, 7000), 1500);
    return r;
  };
  // saída: se a localização foi ligada pelo ponto, segue ligada até a última visita do dia (assim o admin vê "a caminho")
  P.depoisDaSaida = async () => {
    let auto = false; try { auto = !!localStorage.getItem('pet_servico_auto'); } catch (e) { /* ok */ }
    if (!auto || !P.ligarServico) return;
    let falta = 0;
    try { const pf = P.perfilId && P.perfilId(); const d = await P.api('GET', '/admin/ponto/hoje' + (pf ? '?perfil=' + pf : '')); falta = (d.hoje || []).filter((v) => !v.checkout_em && ['agendada', 'em_andamento'].includes(v.status)).length; } catch (e) { falta = 0; }
    if (falta) { P.toast(`Localização segue ligada até a última visita de hoje (falta${falta > 1 ? 'm' : ''} ${falta}).`, 5000); return; }
    try { localStorage.removeItem('pet_servico_auto'); } catch (e) { /* ok */ }
    P.ligarServico(false).catch(() => {});
  };

  // ---------------- lista de rotina (no cartão do ponto e na folha)
  function listaHtml(r, podeMarcar) {
    const pct = r.total ? Math.round(r.feitos / r.total * 100) : 0;
    return `<div class="rot-topo"><b>✅ Rotina ${r.feitos}/${r.total}</b><div class="rot-barra"><i style="width:${pct}%"></i></div></div>
      ${['chegada', 'durante', 'saida'].map((f) => { const l = r.itens.filter((x) => x.fase === f); if (!l.length) return ''; return `<div class="rot-fase"><small>${FASE[f]}</small>${l.map((x) => `<label class="rot-item ${x.ok ? 'ok' : ''}">
        <input type="checkbox" data-rot="${esc(x.id)}" ${x.ok ? 'checked' : ''} ${podeMarcar ? '' : 'disabled'}><span>${esc(x.t)}${x.cliente ? ' <em>do cliente</em>' : ''}</span>${x.ok && x.em ? `<time>${new Date(x.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${x.por ? ' · ' + esc(x.por) : ''}</time>` : ''}</label>`).join('')}</div>`; }).join('')}
      ${podeMarcar ? `<form class="rot-add" data-rot-add><input type="text" maxlength="80" placeholder="+ Item a mais só hoje (ex.: regar as plantas)" aria-label="Item a mais"><button class="bt peq claro">Pôr</button></form>` : ''}`;
  }
  P.montarRotina = async (box, visitaId, podeMarcar) => {
    if (!box) return; let r;
    try { r = await P.api('GET', `/admin/visitas/${visitaId}/rotina`); } catch (e) { box.innerHTML = `<p class="sub">${esc(e.message)}</p>`; return; }
    if (!box.isConnected) return; box.innerHTML = listaHtml(r, podeMarcar);
    if (box._ligada) return; box._ligada = true;
    box.addEventListener('change', async (ev) => { const i = ev.target.closest('[data-rot]'); if (!i) return; i.closest('.rot-item').classList.toggle('ok', i.checked);
      try { const n = await P.api('POST', `/admin/visitas/${visitaId}/rotina`, { item: i.dataset.rot, ok: i.checked }); box.innerHTML = listaHtml(n, podeMarcar); if (n.total && n.feitos === n.total) P.toast('Rotina completa ✅ O cliente foi avisado.'); }
      catch (e) { P.toast(e.message); i.checked = !i.checked; } });
    box.addEventListener('submit', async (ev) => { const f = ev.target.closest('[data-rot-add]'); if (!f) return; ev.preventDefault(); const t = f.querySelector('input').value.trim(); if (!t) return;
      try { const n = await P.api('POST', `/admin/visitas/${visitaId}/rotina/item`, { t, fase: 'durante' }); box.innerHTML = listaHtml(n, podeMarcar); } catch (e) { P.toast(e.message); } });
  };
  P.abrirRotina = (visitaId, titulo) => {
    const f = P.folha(titulo || 'Rotina da visita', '<div class="rot-box" id="rot-folha"></div><p class="sub" style="margin-top:8px">Atualiza sozinho a cada 10 segundos.</p>');
    const box = f.querySelector('#rot-folha'); P.montarRotina(box, visitaId, true);
    const tm = setInterval(() => { if (!box.isConnected) return clearInterval(tm); if (!box.contains(document.activeElement)) P.montarRotina(box, visitaId, true); }, 10000);
  };
  // no Início: a rotina da visita em andamento aparece dentro do cartão do ponto
  const obs = new MutationObserver(() => {
    const card = document.querySelector('.ponto-card'); if (!card || card.querySelector('.rot-box')) return;
    const bt = card.querySelector('[data-saida]'); if (!bt) return;
    const box = document.createElement('div'); box.className = 'rot-box'; bt.before(box); P.montarRotina(box, Number(bt.dataset.saida), true);
  });
  document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, { childList: true, subtree: true }));

  // ---------------- modelos de rotina (editáveis) + itens de cada cliente
  P.telas.rotinas = async (el) => {
    const $ = (x) => el.querySelector(x); const R = await P.api('GET', '/admin/rotinas'); if (!el.isConnected) return;
    const area = (tp, f) => `<label class="campo"><span>${FASE[f]}</span><textarea data-tp="${tp}" data-f="${f}" style="min-height:96px" placeholder="Um item por linha">${esc(((R[tp] || {})[f] || []).join('\n'))}</textarea></label>`;
    el.innerHTML = `<div class="titulo-tela"><h2>Rotinas</h2></div>
      <p class="sub" style="margin:-4px 0 12px">O que fazer em cada visita. Quem está no cliente vai marcando no celular, sem horário certo para cada coisa; você vê ao vivo e o cliente também. Sem fotos.</p>
      <form id="frot" class="grade">
        <label class="interruptor cartao" style="margin:0"><span><b>O cliente acompanha a rotina ao vivo</b><br><small class="sub">Ele vê o que já foi feito na área dele (sem notificação). Quando tudo fica pronto, recebe um aviso só.</small></span><input type="checkbox" class="chave" id="cli-ve" ${R.cliente_ve !== false ? 'checked' : ''}></label>
        ${[['cao', '🐶 Visita com cão'], ['gato', '🐱 Visita com gato'], ['passeio', '🦮 Só passeio']].map(([tp, n]) => `<details class="cfg-sec" ${tp === 'cao' ? 'open' : ''}><summary><span class="cfg-ic">${n.slice(0, 2)}</span><span><b>${n.slice(3)}</b><small>${['chegada', 'durante', 'saida'].reduce((a, f) => a + ((R[tp] || {})[f] || []).length, 0)} itens</small></span></summary><div class="cfg-corpo">${['chegada', 'durante', 'saida'].map((f) => area(tp, f)).join('')}</div></details>`).join('')}
        <div class="msg" id="rot-msg"></div><button class="bt laranja cheio barra-salvar">💾 Salvar as rotinas</button></form>
      <div class="cartao grade" style="margin-top:14px"><h3 style="margin:0">Itens de um cliente</h3><p class="sub" style="margin:0">Coisas só daquela casa (remédio do Thor, regar as plantas…). Entram sozinhos na rotina dele.</p>
        <label class="campo"><span>Cliente</span><select id="rot-cli"><option value="">Escolha…</option></select></label><div id="rot-cli-box"></div></div>`;
    P.api('GET', '/admin/clientes').then((l) => { const s = $('#rot-cli'); if (s) s.insertAdjacentHTML('beforeend', (Array.isArray(l) ? l : l.clientes || []).map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')); }).catch(() => {});
    $('#frot').onsubmit = async (ev) => { ev.preventDefault(); const v = { cliente_ve: $('#cli-ve').checked };
      for (const t of P.$$('[data-tp]', el)) { v[t.dataset.tp] = v[t.dataset.tp] || {}; v[t.dataset.tp][t.dataset.f] = t.value.split('\n').map((x) => x.trim()).filter(Boolean); }
      try { await P.api('PUT', '/admin/rotinas', v); const m = $('#rot-msg'); m.className = 'msg ok'; m.textContent = 'Salvo ✅ Vale para as próximas visitas.'; } catch (e) { const m = $('#rot-msg'); m.className = 'msg erro'; m.textContent = e.message; } };
    $('#rot-cli').onchange = async (ev) => {
      const id = ev.target.value; const box = $('#rot-cli-box'); if (!id) { box.innerHTML = ''; return; }
      const r = await P.api('GET', `/admin/clientes/${id}/rotina`);
      const linha = (x) => `<div class="trab-linha rc-l"><input type="text" maxlength="80" value="${esc(x.t || '')}" placeholder="Ex.: dar o remédio do Thor"><select>${Object.entries(FASE).map(([k, n]) => `<option value="${k}" ${x.fase === k ? 'selected' : ''}>${n}</option>`).join('')}</select><button type="button" class="bt peq perigo" data-tirar-rc>✕</button></div>`;
      box.innerHTML = `<div id="rc-lista">${(r.itens.length ? r.itens : [{ t: '', fase: 'durante' }]).map(linha).join('')}</div><div class="linha-bts" style="margin-top:8px"><button type="button" class="bt peq claro" id="rc-mais">+ Item</button><button type="button" class="bt peq laranja" id="rc-salvar">Salvar itens de ${esc(r.nome.split(' ')[0])}</button></div>`;
      box.querySelector('#rc-mais').onclick = () => box.querySelector('#rc-lista').insertAdjacentHTML('beforeend', linha({ t: '', fase: 'durante' }));
      box.onclick = (e2) => { const b = e2.target.closest('[data-tirar-rc]'); if (b) b.parentNode.remove(); };
      box.querySelector('#rc-salvar').onclick = async () => { const itens = P.$$('.rc-l', box).map((l) => ({ t: l.querySelector('input').value.trim(), fase: l.querySelector('select').value })).filter((x) => x.t);
        try { await P.api('PUT', `/admin/clientes/${id}/rotina`, { itens }); P.toast('Itens do cliente salvos ✅'); } catch (e) { P.toast(e.message); } };
    };
  };
  P.telas.rotinas.titulo = 'Rotinas';

  // ---------------- 🗺️ equipe ao vivo
  P.telas.aovivo = async (el) => {
    const $ = (x) => el.querySelector(x);
    el.innerHTML = `<div class="titulo-tela"><h2>Equipe ao vivo</h2><span class="sub" id="av-hora"></span></div>
      <div class="mapa" id="av-mapa"></div><div id="av-lista"></div>
      <p class="sub" style="text-align:center">A localização da equipe e dos freelancers é obrigatória a partir de 2h antes da 1ª visita do dia (muda em Folha de ponto › Regras) e desliga depois da última visita. Funciona com o app minimizado ou a tela apagada: no celular da pessoa aparece a notificação fixa "Em serviço". Só você, administrador, vê este mapa.</p>`;
    let mapa = null, camada = null, primeira = true;
    if (window.L) { mapa = L.map($('#av-mapa'), { zoomControl: true }).setView([-23.62, -46.68], 12); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '© OpenStreetMap' }).addTo(mapa); camada = L.layerGroup().addTo(mapa); }
    else $('#av-mapa').innerHTML = P.vazio('O mapa não carregou. Confira a internet.');
    const desenhar = async () => {
      let d; try { d = await P.api('GET', '/admin/ao-vivo'); } catch (e) { $('#av-lista').innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; return; }
      if (!el.isConnected) return; $('#av-hora').textContent = 'atualizado ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      $('#av-lista').innerHTML = d.equipe.map((e) => {
        const vivo = e.local_min != null && e.local_min < 15; const a = e.agora, p = e.proxima;
        const st = a ? (e.dist_m != null ? (e.dist_m <= 150 ? '🟢 Na casa do cliente' : `🟠 Longe da casa (${distTxt(e.dist_m).replace('📍 ', '')})`) : '🟢 Em visita') : p ? (vivo && e.dist_m != null ? `🟡 A caminho · ${distTxt(e.dist_m).replace('📍 ', '')} da próxima` : '⚪ Próxima visita') : '⚪ Sem visita agora';
        return `<div class="cartao av-pessoa" style="--pf:${esc(e.cor || '#FF8A3D')}"><div class="av-topo">${P.ava(e.nome, e.foto)}<div><b>${esc(e.nome)}</b>${e.papel === 'freelancer' ? ' <span class="etq">freelancer</span>' : ''}<small class="sub">${st} · ${haTxt(e.local_min)}</small></div></div>
          ${a ? `<div class="av-visita"><span>Agora: <b>${esc(a.cliente)}</b> · entrou ${a.entrada ? new Date(a.entrada).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}${a.dist_entrada_m != null ? ' · ponto ' + distTxt(a.dist_entrada_m) : ''}</span>
            ${a.total ? `<button class="bt peq claro" data-ver-rot="${a.id}" data-nome="${esc(a.cliente)}">✅ Rotina ${a.feitos}/${a.total}</button>` : `<button class="bt peq claro" data-ver-rot="${a.id}" data-nome="${esc(a.cliente)}">✅ Ver rotina</button>`}</div>` : ''}
          ${e.janela && e.papel !== 'dono' ? (e.janela.sem_local ? `<div class="alerta suave av-janela">⚠️ Sem localização · visita às ${esc(e.janela.inicio)} · obrigatória desde ${esc(e.janela.desde)}</div>` : e.janela.ativa ? `<small class="sub">📍 Localização na janela (desde ${esc(e.janela.desde)}) · visita às ${esc(e.janela.inicio)}</small>` : `<small class="sub">📍 Localização obrigatória a partir de ${esc(e.janela.desde)} (visita às ${esc(e.janela.inicio)})</small>`) : ''}
          ${p ? `<small class="sub">Próxima: ${esc(p.cliente)} · ${esc(P.horaDe(p.horario))}</small>` : ''}<small class="sub">Hoje: ${e.feitas} de ${e.visitas_hoje} visitas feitas</small></div>`;
      }).join('') || P.vazio('Ninguém da equipe ainda.', true);
      if (camada) {
        camada.clearLayers(); const pts = [];
        for (const v of d.visitas) if (v.lat != null) { pts.push([v.lat, v.lng]); L.circleMarker([v.lat, v.lng], { radius: 8, color: '#fff', weight: 2, fillColor: v.status === 'feita' ? '#9AA0A6' : v.status === 'em_andamento' ? '#2E7D4F' : '#FF8A3D', fillOpacity: 1 }).bindPopup(`<b>${esc(v.cliente)}</b><br>${esc(P.horaDe(v.horario))} · ${v.status === 'em_andamento' ? 'em andamento' : v.status === 'feita' ? 'feita' : 'a fazer'}${v.total ? ` · rotina ${v.feitos}/${v.total}` : ''}`).addTo(camada); }
        for (const e of d.equipe) if (e.lat != null && e.local_min != null && e.local_min < 720) { pts.push([e.lat, e.lng]);
          L.marker([e.lat, e.lng], { icon: L.divIcon({ className: 'av-pino', html: `<span style="--pf:${esc(e.cor || '#FF8A3D')};opacity:${e.local_min < 15 ? 1 : 0.5}">${esc(e.nome[0])}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] }) }).bindPopup(`<b>${esc(e.nome)}</b><br>${haTxt(e.local_min)}`).addTo(camada); }
        if (primeira && pts.length) { mapa.fitBounds(pts, { padding: [30, 30], maxZoom: 15 }); primeira = false; }
        setTimeout(() => mapa.invalidateSize(), 100);
      }
    };
    await desenhar();
    const tm = setInterval(() => { if (!el.isConnected) return clearInterval(tm); if (!document.hidden) desenhar(); }, 20000); P.limparTela = () => clearInterval(tm);
    el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-ver-rot]'); if (b) P.abrirRotina(Number(b.dataset.verRot), 'Rotina · ' + b.dataset.nome); });
  };
  P.telas.aovivo.titulo = 'Equipe ao vivo';
})();
