// Painel (v4.6): perfil principal (TuTu) decide tudo; perfil da Carina só com o trabalho dela; janela de 2h de localização.
(function () {
  'use strict';
  const { esc } = P;
  const nome1 = (n) => String(n || '').split(' ')[0];
  const ehDono = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito);
  const LN = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) || null;

  // ------------------------------------------------ trocar de acesso (token novo) e recomeçar o app
  P.usarToken = (tok, perfil) => {
    P.token = tok; try { localStorage.setItem('pet_adm_token', tok); if (perfil) localStorage.setItem('pet_perfil', String(perfil)); localStorage.removeItem('pet_escolher'); } catch (e) { /* ok */ }
    P.pararServico && P.pararServico(); clearInterval(P.tmCont);
    location.hash = '#/inicio'; setTimeout(() => location.reload(), 50);
  };
  P.entrarComoPerfil = async (id) => {
    try { const r = await P.api('POST', '/admin/perfil/entrar', { perfil: id }); P.usarToken(r.token, r.perfil); } catch (e) { P.toast(e.message); }
  };
  // volta do perfil da Carina para o do TuTu (pede o PIN se ele cadastrou)
  P.voltarPrincipal = async () => {
    const dn = nome1(P.eu && P.eu.dono_nome) || 'administrador';
    if (!(P.eu && P.eu.pin_definido)) { try { const r = await P.api('POST', '/admin/perfil/entrar', { perfil: 'principal' }); P.usarToken(r.token, r.perfil); } catch (e) { P.toast(e.message); } return; }
    const f = P.folha(`Perfil do ${dn}`, `<form class="grade" id="fpin"><p class="sub" style="margin:0">Digite o PIN do ${esc(dn)} para entrar no perfil principal.</p>
      <label class="campo"><span>PIN</span><input name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" required></label>
      <div class="msg" id="pin-msg"></div><button class="bt laranja cheio">Entrar</button></form>`);
    const fm = f.querySelector('#fpin'); setTimeout(() => fm.pin.focus(), 100);
    fm.onsubmit = async (ev) => { ev.preventDefault(); const m = f.querySelector('#pin-msg');
      try { const r = await P.api('POST', '/admin/perfil/entrar', { perfil: 'principal', pin: fm.pin.value.trim() }); P.usarToken(r.token, r.perfil); }
      catch (e) { m.className = 'msg erro'; m.textContent = e.message; fm.pin.value = ''; fm.pin.focus(); } };
  };

  // ------------------------------------------------ botão do perfil (topo)
  const escolherOrig = P.escolherPerfil;
  P.escolherPerfil = () => {
    if (P.eu && P.eu.perfil_restrito) {
      const dn = nome1(P.eu.dono_nome);
      const f = P.folha('Perfil ' + nome1(P.eu.nome), `<p class="sub" style="margin:0 0 12px">Aqui aparecem o seu trabalho e o que o ${esc(dn)} passar para você. Pedidos, escala, preços e equipe são decididos no perfil do ${esc(dn)}.</p>
        <button class="bt claro cheio" id="pp-voltar">🔒 Ir para o perfil do ${esc(dn)}${P.eu.pin_definido ? ' (pede o PIN)' : ''}</button>`);
      f.querySelector('#pp-voltar').onclick = () => { f.fechar(); setTimeout(() => P.voltarPrincipal(), 80); };
      return;
    }
    escolherOrig();
    if (!ehDono()) return;
    const outros = P.equipe.filter((e) => e.so_perfil);
    const fs = document.querySelectorAll('.folha-fundo'); const corpo = fs.length ? fs[fs.length - 1].querySelector('.folha-corpo') : null; if (!corpo || !outros.length) return;
    corpo.insertAdjacentHTML('beforeend', `<div class="cartao" style="margin-top:14px"><b>📱 Este celular é de outra pessoa?</b><p class="sub" style="margin:4px 0 10px">Entrando no perfil dela, ela vê só o trabalho dela e o que você passar.${P.eu.pin_definido ? ' Para voltar ao seu, só com o seu PIN.' : ' Cadastre um PIN (Perfis e equipe) para ela não voltar ao seu perfil.'}</p>
      <div class="linha-bts">${outros.map((e) => `<button class="bt peq claro" data-celular="${e.id}">Entrar como ${esc(nome1(e.nome))}</button>`).join('')}</div></div>`);
    corpo.querySelectorAll('[data-celular]').forEach((b) => { b.onclick = async () => { const e = P.equipe.find((x) => String(x.id) === b.dataset.celular); if (await P.confirmar(`Este celular passa a ser da ${nome1(e.nome)}: ela vê só o trabalho dela.${P.eu.pin_definido ? ' Para voltar ao seu perfil, você digita o seu PIN.' : ''}`, `Entrar como ${nome1(e.nome)}`)) P.entrarComoPerfil(e.id); }; });
  };

  // ------------------------------------------------ logo depois de entrar: quem vai usar este celular?
  P.depoisDeEntrar = () => {
    let pedir = false; try { pedir = localStorage.getItem('pet_escolher') === '1'; } catch (e) { /* ok */ }
    if (!pedir) return;
    const outros = P.equipe.filter((e) => e.so_perfil);
    if (!ehDono() || !outros.length) { try { localStorage.removeItem('pet_escolher'); } catch (e) { /* ok */ } return; }
    const fundo = document.createElement('div'); fundo.className = 'folha-fundo quem-usa';
    fundo.innerHTML = `<div class="folha" role="dialog" aria-modal="true" aria-label="Quem vai usar este celular?"><div class="folha-cab"><h2>Quem vai usar este celular?</h2></div><div class="folha-corpo">
      <div class="perfis-grade"><button class="perfil-op" data-quem="principal" style="--pf:${esc(P.eu.cor || '#FF8A3D')}">${P.ava(P.eu.nome, P.eu.foto)}<b>${esc(nome1(P.eu.nome))}</b><small>perfil principal${P.eu.pin_definido ? ' · PIN' : ''}</small></button>
      ${outros.map((e) => `<button class="perfil-op" data-quem="${e.id}" style="--pf:${esc(e.cor || '#9B7BD8')}">${P.ava(e.nome, e.foto)}<b>${esc(nome1(e.nome))}</b><small>o trabalho ${/a$/i.test(nome1(e.nome)) ? 'dela' : 'dele'}</small></button>`).join('')}</div>
      <div id="quem-pin"></div></div></div>`;
    document.body.appendChild(fundo);
    fundo.addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-quem]'); if (!b) return;
      if (b.dataset.quem !== 'principal') { fundo.remove(); return P.entrarComoPerfil(b.dataset.quem); }
      if (!P.eu.pin_definido) { fundo.remove(); try { localStorage.removeItem('pet_escolher'); } catch (e) { /* ok */ } P.toast('Dica: cadastre um PIN em Perfis e equipe para ninguém entrar no seu perfil por este login.', 7000); return; }
      const box = fundo.querySelector('#quem-pin');
      box.innerHTML = `<form class="grade" id="fq" style="margin-top:14px"><label class="campo"><span>Seu PIN</span><input name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" required></label><div class="msg" id="fq-msg"></div><button class="bt laranja cheio">Entrar</button></form>`;
      const fq = box.querySelector('#fq'); fq.pin.focus();
      fq.onsubmit = async (e2) => { e2.preventDefault(); try { await P.api('POST', '/admin/perfil/entrar', { perfil: 'principal', pin: fq.pin.value.trim() }); fundo.remove(); try { localStorage.removeItem('pet_escolher'); } catch (e) { /* ok */ } P.toast('Perfil principal 🐾'); }
        catch (er) { const m = box.querySelector('#fq-msg'); m.className = 'msg erro'; m.textContent = er.message; } };
    });
  };

  // ------------------------------------------------ PIN do perfil principal (Perfis e equipe) + "o TuTu decide"
  const equipeOrig = P.telas.equipe;
  P.telas.equipe = async (el) => {
    await equipeOrig(el); if (!el.isConnected || !ehDono()) return;
    const temPin = !!P.eu.pin_definido; const D = ((await P.api('GET', '/admin/config')).distribuicao) || {};
    el.querySelector('.titulo-tela').insertAdjacentHTML('afterend', `<form class="cartao grade" id="fpin-dono"><h3 style="margin:0">🔒 PIN do seu perfil (principal)</h3>
      <p class="sub" style="margin:0">A Carina usa a mesma conta. Com o PIN, no celular dela fica só o perfil dela: para entrar no seu (e ver tudo, decidir pedidos, escala, preços, equipe e o mapa), só com o PIN.</p>
      ${temPin ? '<label class="campo"><span>PIN atual (ou a senha do painel)</span><input name="atual" type="password" autocomplete="off" required></label>' : ''}
      <label class="campo"><span>${temPin ? 'PIN novo (deixe vazio para tirar)' : 'PIN (4 a 8 números)'}</span><input name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" ${temPin ? '' : 'required'}></label>
      <div class="msg" id="fpd-msg"></div><button class="bt">${temPin ? 'Trocar o PIN' : 'Cadastrar o PIN'}</button></form>`);
    const fp = el.querySelector('#fpin-dono');
    fp.onsubmit = async (ev) => { ev.preventDefault(); const m = el.querySelector('#fpd-msg');
      try { const r = await P.api('PUT', '/admin/perfil/pin', { pin: fp.pin.value.trim(), atual: fp.atual ? fp.atual.value : undefined }); P.eu.pin_definido = r.pin_definido; m.className = 'msg ok'; m.textContent = r.pin_definido ? 'PIN salvo ✅' : 'PIN tirado.'; fp.reset(); }
      catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
    const fd = el.querySelector('#fdist');
    if (fd) {
      fd.querySelector('h3').insertAdjacentHTML('afterend', `<label class="interruptor"><span><b>Todo pedido chega primeiro para você decidir</b><br><small class="sub">Você faz ou passa para a Carina ou um freelancer. As regras abaixo viram só a sugestão.</small></span><input type="checkbox" class="chave" name="decide" ${D.decide !== 'auto' ? 'checked' : ''}></label>`);
      fd.onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target; const m = el.querySelector('#dist-msg');
        try { await P.api('PUT', '/admin/config/distribuicao', { caes: f.caes.value, gatos: f.gatos.value, misto: f.misto.value, dupla: [f.d1.value, f.d2.value], decide: f.decide.checked ? 'tutu' : 'auto' }); m.className = 'msg ok'; m.textContent = 'Salvo ✅ Os próximos pedidos já seguem isso.'; }
        catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
    }
  };
  P.telas.equipe.titulo = 'Perfis e equipe';

  // ------------------------------------------------ pedidos: sugestão no cartão (TuTu) e lista só de leitura (Carina)
  const pedidosOrig = P.telas.pedidos;
  P.telas.pedidos = async (el) => {
    if (P.eu && P.eu.perfil_restrito) {
      const l = await P.api('GET', '/admin/pedidos?status=em_analise'); if (!el.isConnected) return;
      const dn = nome1(P.eu.dono_nome);
      el.innerHTML = `<div class="titulo-tela"><h2>Pedidos</h2></div><p class="sub" style="margin-top:-6px">Pedidos que o ${esc(dn)} passou para você. Quem confirma com o cliente é o ${esc(dn)}; quando ele aceitar, as visitas aparecem na sua agenda.</p>
        ${l.length ? l.map((k) => { const ag = ((k.detalhe || {}).casa || (k.detalhe || {}).passeio || {}).agenda || []; const dias = [...new Set(ag.map((a) => a.data))];
          return `<div class="cartao pedido-card"><div class="ficha-topo">${P.ava(k.cliente, k.cliente_foto)}<div style="flex:1;min-width:0"><b>${esc(k.cliente)}</b><div class="sub">${esc(k.bairro || '')} · pedido #${k.id}</div></div></div>
            <div class="ped-pets">${(k.pets_info || []).map((p) => `<span class="ped-pet ${p.especie}">${p.especie === 'gato' ? '🐱' : '🐶'} ${esc(p.nome)}</span>`).join('')}</div>
            <div class="ped-linhas"><div>🗓️ ${dias.slice(0, 6).map((x) => P.dataBR(x).slice(0, 5)).join(' · ')}${dias.length > 6 ? ` … (${dias.length} dias)` : ''}</div>${ag[0] ? `<div>⏰ ${esc([...new Set(ag.map((a) => a.hora))].join(' e '))}</div>` : ''}${k.obs ? `<div>💬 “${esc(k.obs)}”</div>` : ''}</div>
            <p class="sub" style="margin:8px 0 0">⏳ Esperando o ${esc(dn)} confirmar.</p></div>`; }).join('') : P.vazio(`Nenhum pedido passado para você agora. 🎉`, true)}`;
      return;
    }
    await pedidosOrig(el); if (!el.isConnected) return;
    // mostra a sugestão (cão → TuTu, gato → Carina…) em cada pedido esperando
    el.querySelectorAll('.pedido-card[data-pedido]').forEach((c) => {
      const r = c.querySelector('.ped-resp'); if (!r || r.querySelector('.ped-sug')) return;
      const k = (P._ultPedidos || []).find((x) => String(x.id) === c.dataset.pedido); if (!k || !(k.sugestao || []).length) return;
      const mesmo = (k.sugestao || []).map((e) => e.id).join() === [k.cuidador_id, k.cuidador2_id].filter(Boolean).join();
      if (!mesmo) r.insertAdjacentHTML('beforeend', `<span class="sub ped-sug">· sugestão: ${k.sugestao.map((e) => esc(nome1(e.nome))).join(' + ')}</span>`);
    });
  };
  P.telas.pedidos.titulo = 'Pedidos';
  // guarda a última lista de pedidos para ler a sugestão (sem buscar de novo)
  const apiOrig = P.api;
  P.api = async function (m, c, b) { const r = await apiOrig(m, c, b); if (m === 'GET' && /^\/admin\/pedidos\?/.test(c) && Array.isArray(r)) P._ultPedidos = r; return r; };

  // ------------------------------------------------ janela de localização (2h antes da 1ª visita): quem não é o administrador
  P._janela = null;
  P.janelaDe = (d) => {
    if (!d || !d.agora) return null; const antes = Number((d.conf || {}).localizacao_antes_min) || 120;
    const pend = (d.hoje || []).filter((v) => !v.checkout_em && (v.status === 'em_andamento' || (v.status === 'agendada' && v.fim >= d.agora.min - 60)));
    if (!pend.length) return null;
    const prim = pend.reduce((a, v) => (v.ini < a.ini ? v : a), pend[0]);
    return { ativa: d.agora.min >= prim.ini - antes, desde_min: prim.ini - antes, primeira: prim, antes };
  };
  const hhmm = (m) => String(Math.floor(Math.max(0, m) / 60)).padStart(2, '0') + ':' + String(Math.max(0, m) % 60).padStart(2, '0');
  P.cuidarJanela = (d, el) => {
    if (!P.eu || P.eu.papel === 'dono' && !P.eu.perfil_restrito) return;
    const j = P._janela = P.janelaDe(d);
    const ch = el && el.querySelector('#servico-f'); let on = false; try { on = localStorage.getItem('pet_servico') === '1'; } catch (e) { /* ok */ }
    const aviso = el && el.querySelector('.janela-aviso'); if (aviso) aviso.remove();
    if (!j) { if (ch) ch.disabled = false; return; }
    const txt = j.ativa ? `📍 Localização obrigatória agora: visita às ${j.primeira.inicio} (${esc(j.primeira.cliente)}). Ela fica ligada até a saída da última visita.` : `📍 A localização liga sozinha às ${hhmm(j.desde_min)} (${j.antes / 60 >= 2 && j.antes % 60 === 0 ? j.antes / 60 + 'h' : j.antes + ' min'} antes da visita das ${j.primeira.inicio}).`;
    if (el) { const alvo = el.querySelector('#ponto-box'); if (alvo) alvo.insertAdjacentHTML('afterend', `<div class="alerta suave janela-aviso">${txt}</div>`); }
    if (ch) ch.disabled = j.ativa;
    if (j.ativa && !on && P.ligarServico && Date.now() - (P._tentouJanela || 0) > 5 * 60000) {
      P._tentouJanela = Date.now();
      try { localStorage.setItem('pet_servico_auto', P.hojeSP ? P.hojeSP() : '1'); } catch (e) { /* ok */ }
      P.ligarServico(true).then((ok) => { if (ok && ch) ch.checked = true; }).catch(() => {});
    }
  };
  // não deixa desligar dentro da janela (o administrador precisa saber se a pessoa está indo)
  const ligarOrig = P.ligarServico;
  if (ligarOrig) P.ligarServico = async (ligar) => {
    if (!ligar && P.eu && (P.eu.papel !== 'dono' || P.eu.perfil_restrito)) {
      try { const d = await P.api('GET', '/admin/ponto/hoje'); P._janela = P.janelaDe(d); } catch (e) { /* usa a última */ }
      if (P._janela && P._janela.ativa) { P.toast(`A localização fica ligada desde ${P._janela.antes / 60}h antes da visita das ${P._janela.primeira.inicio} até a saída da última visita.`, 7000); return false; }
    }
    const r = await ligarOrig(ligar);
    if (ligar && r && P._janela && LN()) { const id = P._janela.primeira.id; LN().cancel({ notifications: [{ id: id * 10 + 3 }, { id: id * 10 + 4 }] }).catch(() => {}); }
    return r;
  };

  // ------------------------------------------------ administrador: alerta de quem está sem localização na janela
  const contOrig = P.contadores;
  P.contadores = async () => {
    await contOrig(); if (!ehDono()) return;
    const l = (P.cont && P.cont.alerta_local) || [];
    const box = document.querySelector('#tela'); const velho = document.querySelector('.alerta-local'); if (velho) velho.remove();
    if (l.length && box && (location.hash === '' || location.hash === '#/' || location.hash === '#/inicio')) {
      box.insertAdjacentHTML('afterbegin', `<a class="cartao alerta-local" href="#/aovivo"><b>⚠️ Sem localização ${l.length > 1 ? `(${l.length})` : ''}</b>${l.map((x) => `<span>${esc(nome1(x.nome))} · visita às ${esc(x.inicio)} (${esc(x.cliente)}) · janela desde ${esc(x.desde)}</span>`).join('')}<small>Toque para ver a equipe ao vivo ›</small></a>`);
    }
    // aviso no celular uma vez por pessoa por dia
    const L = LN(); if (!L || !l.length) return;
    const hoje = P.hojeSP ? P.hojeSP() : new Date().toISOString().slice(0, 10); let ja = {}; try { ja = JSON.parse(localStorage.getItem('pet_alerta_local') || '{}'); } catch (e) { ja = {}; }
    if (ja.dia !== hoje) ja = { dia: hoje, ids: [] };
    const novos = l.filter((x) => !ja.ids.includes(x.id)); if (!novos.length) return;
    ja.ids.push(...novos.map((x) => x.id)); try { localStorage.setItem('pet_alerta_local', JSON.stringify(ja)); } catch (e) { /* ok */ }
    L.schedule({ notifications: novos.map((x, i) => ({ id: 900000 + (x.id % 9000) * 10 + i, title: `⚠️ ${nome1(x.nome)} sem localização`, body: `Visita às ${x.inicio} (${x.cliente}). A janela de localização começou às ${x.desde}.`, schedule: { at: new Date(Date.now() + 1500) }, extra: { link: '#/aovivo' } })) }).catch(() => {});
  };
  const pendOrig = P.abrirPendencias;
  P.abrirPendencias = () => {
    pendOrig(); const l = (P.cont && P.cont.alerta_local) || []; if (!l.length) return;
    const fs = document.querySelectorAll('.folha-fundo'); const corpo = fs.length ? fs[fs.length - 1].querySelector('.folha-corpo') : null; if (!corpo) return;
    corpo.insertAdjacentHTML('afterbegin', `<button class="item" data-ir="aovivo"><span class="ava peq" style="background:#FFDCE2">${l.length}</span><span class="meio"><b>⚠️ ${l.length} sem localização</b><small>${l.map((x) => esc(nome1(x.nome)) + ' às ' + esc(x.inicio)).join(', ')}</small></span></button>`);
  };
})();
