// ======================================================================
// Painel v4.3 — ⏱️ Ponto de presença (sem localização) + alertas de entrada e saída.
// No APK os alertas ficam agendados no celular (tocam mesmo com o app fechado).
// No navegador, avisam enquanto o painel estiver aberto.
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const mins = (h) => { const [a, b] = String(h || '0:0').split(':').map(Number); return a * 60 + b; };
  const agoraMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const duracao = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`);
  const horaDe = (t) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
  const LN = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) || null;

  // ---------------- alertas agendados (APK) ou com o painel aberto (navegador)
  let timers = [];
  P.agendarAlertasPonto = async (dados) => {
    try {
      const d = dados || await P.api('GET', '/admin/ponto/hoje' + (P.perfilId() ? '?perfil=' + P.perfilId() : ''));
      const futuros = [];
      for (const v of d.proximas || []) {
        if (v.status === 'agendada') futuros.push({ id: v.id * 10 + 1, quando: new Date(`${v.data}T${v.inicio}:00`), titulo: '⏱️ Hora do ponto de entrada', corpo: `${v.cliente} · ${v.inicio} às ${v.termino}. Toque para bater o ponto.` });
        futuros.push({ id: v.id * 10 + 2, quando: new Date(`${v.data}T${v.termino}:00`), titulo: '⏱️ Hora do ponto de saída', corpo: `${v.cliente} · o horário termina às ${v.termino}. Bata o ponto de saída.` });
      }
      // (v4.6) quem não é o administrador: aviso 2h antes da 1ª visita do dia para ligar a localização (e um lembrete 30 min depois)
      if (P.eu && P.eu.papel !== 'dono') {
        const antes = Number((d.conf || {}).localizacao_antes_min) || 120; const prim = {};
        for (const v of d.proximas || []) if (v.status === 'agendada' && (!prim[v.data] || v.inicio < prim[v.data].inicio)) prim[v.data] = v;
        for (const v of Object.values(prim)) {
          const ini = new Date(`${v.data}T${v.inicio}:00`).getTime();
          futuros.push({ id: v.id * 10 + 3, quando: new Date(ini - antes * 60000), titulo: '🚗 Daqui a pouco tem visita', corpo: `${v.cliente} às ${v.inicio}. Abra o app: a localização liga sozinha e o administrador acompanha a partir de agora.` });
          futuros.push({ id: v.id * 10 + 4, quando: new Date(ini - antes * 60000 + 30 * 60000), titulo: '📍 Ligue a localização', corpo: `Visita às ${v.inicio} (${v.cliente}). Toque para abrir o app e ligar a localização.` });
        }
      }
      const vale = futuros.filter((x) => x.quando.getTime() > Date.now() + 15000).slice(0, 60);
      const L = LN();
      if (L) {
        let perm = await L.checkPermissions(); if (perm.display !== 'granted') perm = await L.requestPermissions();
        if (perm.display !== 'granted') return { ok: false, motivo: 'sem permissão' };
        const pend = await L.getPending(); const velhos = (pend.notifications || []).filter((n) => [1, 2, 3, 4].includes(n.id % 10));
        if (velhos.length) await L.cancel({ notifications: velhos.map((n) => ({ id: n.id })) });
        if (vale.length) await L.schedule({ notifications: vale.map((x) => ({ id: x.id, title: x.titulo, body: x.corpo, schedule: { at: x.quando, allowWhileIdle: true }, extra: { link: '#/inicio' } })) });
        if (!P.ouvindoAlerta) { P.ouvindoAlerta = true; L.addListener('localNotificationActionPerformed', () => { location.hash = '#/inicio'; }); }
        return { ok: true, agendados: vale.length, onde: 'celular' };
      }
      // navegador: só enquanto o painel está aberto
      timers.forEach(clearTimeout); timers = [];
      const hoje = vale.filter((x) => x.quando.getTime() - Date.now() < 12 * 3600e3);
      for (const x of hoje) timers.push(setTimeout(() => {
        P.toast(`${x.titulo} · ${x.corpo}`, 9000);
        try { if ('Notification' in window && Notification.permission === 'granted') new Notification(x.titulo, { body: x.corpo }); } catch (e) { /* sem aviso do sistema */ }
        if (location.hash.replace('#/', '') === 'inicio' || !location.hash) P.rotear();
      }, x.quando.getTime() - Date.now()));
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
      return { ok: true, agendados: hoje.length, onde: 'navegador' };
    } catch (e) { return { ok: false, motivo: e.message }; }
  };

  // ---------------- cartão do ponto no Início
  function cartao(d) {
    const ag = agoraMin(); const C = d.conf || { antes_min: 15, saida_antes_min: 5 };
    const lista = d.hoje || [];
    if (!lista.length) return `<div class="cartao ponto-card vazio-ponto"><div class="pc-topo"><b>⏱️ Ponto de presença</b><a href="#/ponto" class="sub">Folha de ponto ›</a></div><p class="sub" style="margin:6px 0 0">Nenhum horário hoje${P.perfilAtual() ? ' para ' + esc(P.perfilAtual().nome.split(' ')[0]) : ''}.</p></div>`;
    // a visita "da vez": em andamento, ou a próxima que ainda não terminou
    const atual = lista.find((v) => v.status === 'em_andamento') || lista.find((v) => v.status === 'agendada' && v.fim > ag - 60) || null;
    const linha = (v) => {
      const st = v.status === 'feita' ? `✅ ${horaDe(v.checkin_em)}–${horaDe(v.checkout_em)}${v.rotina_total ? ` · ${v.rotina_feitos}/${v.rotina_total}` : ''}` : v.status === 'em_andamento' ? `🟢 entrou ${horaDe(v.checkin_em)}${v.rotina_total ? ` · ${v.rotina_feitos}/${v.rotina_total}` : ''}` : v.fim < ag ? '⚠️ sem ponto' : 'a fazer';
      return `<button type="button" class="pc-linha ${v === atual ? 'atual' : ''} st-${v.status}" data-pv="${v.id}"><span class="pc-h">${v.inicio}<small>${v.termino}</small></span><span class="pc-c"><b>${esc(v.cliente)}</b><small>${(v.pets || []).map((p) => (p.especie === 'gato' ? '🐱 ' : '🐶 ') + esc(p.nome)).join(' ')}</small></span><span class="pc-st">${st}</span></button>`;
    };
    let acao = '';
    if (atual) {
      const libera = atual.ini - Number(C.antes_min);
      if (atual.status === 'agendada') {
        acao = ag >= libera ? `<button class="bt verde cheio ponto-bt" data-entrada="${atual.id}">🟢 Bater ponto de ENTRADA<small>${esc(atual.cliente)} · ${atual.inicio} às ${atual.termino}</small></button>`
          : `<button class="bt cheio ponto-bt" disabled>🟢 Ponto de entrada libera às ${String(Math.floor(libera / 60)).padStart(2, '0')}:${String(libera % 60).padStart(2, '0')}<small>${esc(atual.cliente)} · ${atual.inicio} às ${atual.termino}</small></button>`;
      } else {
        const entrou = new Date(atual.checkin_em); const passou = Math.max(0, Math.round((Date.now() - entrou) / 60000)); const total = Math.max(1, atual.fim - mins(horaDe(atual.checkin_em)));
        const falta = atual.fim - ag; const pct = Math.max(0, Math.min(100, Math.round(passou / total * 100)));
        acao = `<div class="pc-andamento"><div class="pc-tempo"><b>${falta > 0 ? 'Faltam ' + duracao(falta) : 'Horário cumprido ✅'}</b><small>entrou ${horaDe(atual.checkin_em)} · termina ${atual.termino}</small></div><div class="pc-barra"><i style="width:${pct}%"></i></div></div>
          <button class="bt ${falta > Number(C.saida_antes_min) ? 'claro' : 'perigo'} cheio ponto-bt" data-saida="${atual.id}">🔴 Bater ponto de SAÍDA<small>${falta > Number(C.saida_antes_min) ? 'ainda não é a hora' : 'pode sair: horário cumprido'}</small></button>`;
      }
    } else acao = '<p class="sub" style="margin:8px 0 0">Todos os horários de hoje já foram. 👏</p>';
    return `<div class="cartao ponto-card"><div class="pc-topo"><b>⏱️ Ponto de presença · hoje</b><span>${P.eu && P.eu.papel === 'dono' ? '<a href="#/aovivo" class="sub">📍 Equipe ›</a> ' : ''}<a href="#/ponto" class="sub">Folha ›</a></span></div>${acao}<div class="pc-lista">${lista.map(linha).join('')}</div>
      <small class="sub pc-alerta" id="pc-alerta"></small></div>`;
  }
  async function baterSaida(id, el) {
    try { await P.api('POST', `/admin/ponto/${id}/saida`, await P.posicaoRapida()); P.depoisDaSaida && P.depoisDaSaida(); P.toast('Ponto de saída registrado 🔴 O cliente foi avisado.'); return true; }
    catch (e) {
      if (!/Ainda faltam/.test(e.message)) { P.toast(e.message); return false; }
      const f = P.folha('Sair antes do horário?', `<p>${esc(e.message)}</p><label class="campo"><span>Motivo (fica registrado na folha de ponto)</span><input type="text" id="mot" maxlength="200" placeholder="Ex.: o cliente chegou e liberou"></label>
        <div class="linha-bts"><button class="bt perigo" id="sair-mesmo">Bater a saída mesmo assim</button><button class="bt claro" id="ficar">Vou cumprir o horário</button></div>`);
      return new Promise((ok) => {
        f.querySelector('#ficar').onclick = () => { f.fechar(); ok(false); };
        f.querySelector('#sair-mesmo').onclick = async () => { const m = f.querySelector('#mot').value.trim(); if (!m) { P.toast('Escreva o motivo.'); return; }
          try { await P.api('POST', `/admin/ponto/${id}/saida`, Object.assign({ forcar: true, motivo: m }, await P.posicaoRapida())); P.depoisDaSaida && P.depoisDaSaida(); P.toast('Ponto de saída registrado.'); f.fechar(); ok(true); } catch (e2) { P.toast(e2.message); } };
      });
    }
  }
  P.baterSaidaPonto = baterSaida;
  const inicioOrig = P.telas.inicio;
  P.telas.inicio = async (el, partes) => {
    await inicioOrig(el, partes); if (!el.isConnected) return;
    let d; try { d = await P.api('GET', '/admin/ponto/hoje' + (P.perfilId() ? '?perfil=' + P.perfilId() : '')); } catch (e) { return; }
    if (!el.isConnected) return;
    const box = document.createElement('div'); box.id = 'ponto-box'; box.innerHTML = cartao(d);
    const ref = el.querySelector('.saudacao'); if (ref) ref.after(box); else el.prepend(box);
    P.agendarAlertasPonto(d).then((r) => { const a = box.querySelector('#pc-alerta'); if (a && r && r.ok) a.textContent = r.onde === 'celular' ? `🔔 ${r.agendados} alerta${r.agendados === 1 ? '' : 's'} de ponto agendado${r.agendados === 1 ? '' : 's'} no celular (próximos 7 dias).` : '🔔 Os alertas tocam enquanto o painel estiver aberto.'; else if (a && r && r.motivo === 'sem permissão') a.textContent = '🔕 Libere as notificações do Pet Admin nas configurações do celular para receber os alertas.'; });
    const redesenhar = async () => { if (!el.isConnected) return; try { const n = await P.api('GET', '/admin/ponto/hoje' + (P.perfilId() ? '?perfil=' + P.perfilId() : '')); box.innerHTML = cartao(n); if (P.marcarSemEntrada) P.marcarSemEntrada(box); P.agendarAlertasPonto(n); } catch (e) { /* tenta de novo depois */ } };
    const tm = setInterval(redesenhar, 30000); const antes = P.limparTela; P.limparTela = () => { clearInterval(tm); if (antes) antes(); };
    box.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.entrada) { b.disabled = true; try { const r = await P.pontoEntrada(b.dataset.entrada); P.toast(`Ponto de entrada ${r.hora} 🟢 O cliente foi avisado.`); } catch (e) { P.toast(e.message); } redesenhar(); }
      if (b.dataset.saida) { b.disabled = true; const ok = await P.baterSaidaPonto(Number(b.dataset.saida)); await redesenhar(); if (ok) { const v = d.hoje.find((x) => x.id === Number(b.dataset.saida)); if (v && (await P.confirmar('Quer mandar as fotos e vídeos desta visita no Diário agora?', '📸 Abrir o Diário'))) (P.abrirVisita ? P.abrirVisita(v.id) : (location.hash = '#/diario/' + v.cliente_id)); } }
      if (b.dataset.pv && P.abrirVisita) P.abrirVisita(Number(b.dataset.pv), redesenhar);
    });
  };

  // ---------------- folha de ponto do mês
  let mesSel = null;
  P.telas.ponto = async (el) => {
    const $ = (x) => el.querySelector(x); const pf = P.perfilAtual();
    mesSel = mesSel || new Date().toISOString().slice(0, 7);
    const d = await P.api('GET', `/admin/ponto/folha?mes=${mesSel}${pf ? '&perfil=' + pf.id : ''}`); if (!el.isConnected) return;
    const podeEd = !!P.corrigirPonto && !(P.eu && P.eu.papel === 'freelancer');   // (v5.8.21) Administrador corrige todos; TuTu e CARINA, o próprio
    const nomeMes = new Date(mesSel + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    el.innerHTML = `<div class="titulo-tela"><h2>Folha de ponto${pf ? ' · ' + esc(pf.nome.split(' ')[0]) : ''}</h2></div>
      <div class="cartao"><div class="cal-topo"><button class="bt peq claro" data-m="-1" aria-label="Mês anterior">‹</button><b>${esc(nomeMes)}</b><button class="bt peq claro" data-m="1" aria-label="Próximo mês">›</button></div>
        <div class="kpis" style="margin-top:10px"><div class="kpi menta"><b>${duracao(d.total_min)}</b><span>trabalhadas</span></div><div class="kpi mel"><b>${d.visitas}</b><span>horários</span></div><div class="kpi ${d.sem_ponto ? 'laranja' : ''}"><b>${d.sem_ponto}</b><span>sem ponto</span></div></div></div>
      <div class="cartao folha-ponto">${d.linhas.length ? `<table><thead><tr><th>Dia</th><th>Cliente</th><th>Previsto</th><th>Entrada</th><th>Saída</th>${podeEd ? '<th><span class="sr">Corrigir</span></th>' : ''}</tr></thead><tbody>${d.linhas.map((x) => `<tr class="${!x.entrada && x.status !== 'agendada' ? 'falta' : ''}" data-pv="${x.id}">
        <td>${P.dataBR(x.data).slice(0, 5)}</td><td>${esc(x.cliente)}${x.rotina ? `<small>✅ rotina ${esc(x.rotina)}</small>` : ''}${x.obs ? `<small>${esc(x.obs)}</small>` : ''}</td><td>${esc(x.previsto)}</td>
        <td>${x.entrada ? esc(x.entrada) + (x.dist_entrada_m != null ? `<small class="${x.dist_entrada_m > 300 ? 'tarde' : ''}">${x.dist_entrada_m <= 150 ? '📍 no local' : '📍 ' + (x.dist_entrada_m >= 1000 ? (x.dist_entrada_m / 1000).toFixed(1).replace('.', ',') + ' km' : x.dist_entrada_m + ' m')}</small>` : '') + (x.atraso_min > 5 ? `<small class="tarde">+${x.atraso_min} min</small>` : '') : '—'}</td><td>${x.saida ? esc(x.saida) + (x.saiu_cedo_min > 5 ? `<small class="tarde">−${x.saiu_cedo_min} min</small>` : '') : '—'}</td>${podeEd ? `<td class="fp-ed">${['cancelada', 'dispensada'].includes(x.status) || (x.status === 'agendada' && x.data > P.hoje()) ? '' : `<button type="button" class="bt peq claro" data-pv-ed="${x.id}" aria-label="Corrigir entrada e saída de ${esc(x.cliente)} em ${P.dataBR(x.data)}">✏️</button>`}</td>` : ''}</tr>`).join('')}</tbody></table>` : P.vazio('Nenhum horário neste mês.', true)}</div>
      <details class="cfg-sec"><summary><span class="cfg-ic">⚙️</span><span><b>Regras do ponto</b><small>Quando libera a entrada e a saída</small></span></summary><div class="cfg-corpo"><form class="grade g2" id="fpc">
        <label class="campo"><span>Entrada libera quantos min antes</span><input type="number" min="0" max="60" name="antes_min" value="${(d.conf || {}).antes_min ?? 15}"></label>
        <label class="campo"><span>Saída sem aviso até quantos min antes do fim</span><input type="number" min="0" max="30" name="saida_antes_min" value="${(d.conf || {}).saida_antes_min ?? 5}"></label>
        <label class="campo"><span>Localização obrigatória (equipe e freelancers): quantas horas antes da 1ª visita</span><select name="loc_h">${[2, 2.5, 3, 4, 5, 6].map((h) => `<option value="${h * 60}" ${Number((d.conf || {}).localizacao_antes_min || 120) === h * 60 ? 'selected' : ''}>${String(h).replace('.', ',')}h antes</option>`).join('')}</select></label>
        <button class="bt peq">Salvar</button></form></div></details>`;
    if (P.equipeMesCard) P.equipeMesCard(el, mesSel);   // (v5.8.21) 👥 escalas do mês
    el.onclick = (ev) => { const ed = ev.target.closest('[data-pv-ed]'); if (ed) { const x = d.linhas.find((y) => String(y.id) === ed.dataset.pvEd); if (x && P.corrigirPonto) P.corrigirPonto({ id: x.id, data: x.data, horario: String(x.previsto || '').split('–')[0], cliente: x.cliente, entrada: x.entrada, saida: x.saida }, () => { if (el.isConnected) P.telas.ponto(el); }); return; }   // (v5.8.21) ✏️ corrigir na linha
      const b = ev.target.closest('[data-m]'); if (!b) return; const x = new Date(mesSel + '-15T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() + Number(b.dataset.m)); mesSel = x.toISOString().slice(0, 7); P.telas.ponto(el); };
    $('#fpc').onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('PUT', '/admin/ponto-config', { antes_min: ev.target.antes_min.value, saida_antes_min: ev.target.saida_antes_min.value, localizacao_antes_min: ev.target.loc_h.value }); P.toast('Regras salvas ✅'); } catch (e) { P.toast(e.message); } };
  };
  P.telas.ponto.titulo = 'Folha de ponto';

  // ---------------- freelancer: mesmo app, login próprio, só o que é dele
  P.modoFreela = () => {
    P.perfil = String(P.eu.id);
    const perf = !!P.eu.perfil_restrito; const dn = String(P.eu.dono_nome || 'administrador').split(' ')[0];
    P.MENU = [{ k: 'inicio', n: 'Início', i: 'inicio', base: true }, { k: 'agenda', n: 'Agenda', i: 'agenda', base: true }, ...(perf ? [{ k: 'pedidos', n: 'Pedidos', i: 'pedido', base: true }] : []), { k: 'diario', n: 'Diário', i: 'camera', base: true },
      { k: 'ponto', n: 'Folha de ponto', i: 'check', cor: '#D7ECFF' }, { k: 'config', n: 'Minha conta', i: 'engrenagem', cor: '#EFE6DA' }];
    P.contadores = async () => { P.cont = {}; };
    P.telas.inicio = async (el) => {
      const d = await P.api('GET', '/admin/ponto/hoje'); if (!el.isConnected) return;
      const h = new Date().getHours(); const ola = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
      el.innerHTML = `<section class="saudacao"><div><h2>${ola}, ${esc(String(P.eu.nome || '').split(' ')[0])}!</h2><p>${d.hoje.length ? `${d.hoje.length} horário${d.hoje.length > 1 ? 's' : ''} hoje` : 'Nenhum horário hoje'}</p></div></section>
        <div id="ponto-box">${cartao(d)}</div>
        <label class="cartao interruptor servico-f"><span><b>📍 Em serviço</b><br><small class="sub">Liga sozinho 2h antes da 1ª visita do dia (ou no ponto de entrada) e desliga depois da última visita.</small></span><input type="checkbox" class="chave" id="servico-f" ${(() => { try { return localStorage.getItem('pet_servico') === '1'; } catch (e) { return false; } })() ? 'checked' : ''}></label>
        <p class="sub" style="text-align:center">${perf ? `Perfil ${esc(String(P.eu.nome || '').split(' ')[0])}: o seu trabalho e o que o ${esc(dn)} passar para você. Sua localização vai só para o ${esc(dn)}.` : 'Acesso de freelancer: você vê só as suas visitas, o ponto e o diário dos seus clientes. Sua localização vai só para o administrador; você não vê a de ninguém.'}</p>`;
      if (P.cuidarJanela) P.cuidarJanela(d, el);
      el.querySelector('#servico-f').onchange = async (ev) => { const ok = await P.ligarServico(ev.target.checked); if (!ok) ev.target.checked = !ev.target.checked; };
      const box = el.querySelector('#ponto-box');
      P.agendarAlertasPonto(d).then((r) => { const a = box.querySelector('#pc-alerta'); if (a && r && r.ok) a.textContent = r.onde === 'celular' ? `🔔 ${r.agendados} alerta${r.agendados === 1 ? '' : 's'} de ponto agendado${r.agendados === 1 ? '' : 's'} no celular.` : '🔔 Os alertas tocam enquanto o app estiver aberto.'; });
      const redesenhar = async () => { if (!el.isConnected) return; try { const n = await P.api('GET', '/admin/ponto/hoje'); box.innerHTML = cartao(n); if (P.marcarSemEntrada) P.marcarSemEntrada(box); if (P.cuidarJanela) P.cuidarJanela(n, el); } catch (e) { /* depois */ } };
      const tm = setInterval(redesenhar, 30000); P.limparTela = () => clearInterval(tm);
      box.addEventListener('click', async (ev) => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.entrada) { b.disabled = true; try { const r = await P.pontoEntrada(b.dataset.entrada); P.toast(`Ponto de entrada ${r.hora} 🟢`); } catch (e) { P.toast(e.message); } redesenhar(); }
        if (b.dataset.saida) { b.disabled = true; const ok = await P.baterSaidaPonto(Number(b.dataset.saida)); await redesenhar(); if (ok) { const v = d.hoje.find((x) => x.id === Number(b.dataset.saida)); if (v && (await P.confirmar('Mandar as fotos e vídeos desta visita no Diário agora?', '📸 Abrir o Diário'))) (P.abrirVisita ? P.abrirVisita(v.id) : (location.hash = '#/diario/' + v.cliente_id)); } }
        if (b.dataset.pv && P.abrirVisita) P.abrirVisita(Number(b.dataset.pv), redesenhar); });
    };
    P.telas.config = async (el) => {
      if (perf) {
        el.innerHTML = `<div class="titulo-tela"><h2>Meu perfil</h2></div><div class="cartao"><b>${esc(P.eu.nome)}</b><p class="sub" style="margin:4px 0 0">Perfil dentro da conta do ${esc(dn)}. Quem decide pedidos, escala, preços e equipe é o perfil do ${esc(dn)}.</p></div>
          <button class="bt claro cheio" id="voltar-principal">🔒 Voltar ao perfil do ${esc(dn)}${P.eu.pin_definido ? ' (pede o PIN)' : ''}</button><button class="bt claro cheio" id="sair-f" style="margin-top:10px">Sair</button>`;
        el.querySelector('#voltar-principal').onclick = () => P.voltarPrincipal && P.voltarPrincipal();
        el.querySelector('#sair-f').onclick = () => P.sair();
        return;
      }
      el.innerHTML = `<div class="titulo-tela"><h2>Minha conta</h2></div><div class="cartao"><b>${esc(P.eu.nome)}</b><p class="sub" style="margin:4px 0 0">${esc(P.eu.email || '')} · Freelancer</p></div>
        <form class="cartao grade" id="fsenha"><h3 style="margin:0">Trocar a senha</h3><label class="campo"><span>Senha atual</span><input type="password" name="atual" autocomplete="current-password" required></label>
          <label class="campo"><span>Senha nova (8 ou mais)</span><input type="password" name="nova" minlength="8" autocomplete="new-password" required></label><div class="msg" id="fs-msg"></div><button class="bt laranja">Trocar a senha</button></form>
        <button class="bt claro cheio" id="sair-f">Sair</button>`;
      el.querySelector('#fsenha').onsubmit = async (ev) => { ev.preventDefault(); const m = el.querySelector('#fs-msg');
        try { await P.api('PUT', '/admin/senha', { atual: ev.target.atual.value, nova: ev.target.nova.value }); m.className = 'msg ok'; m.textContent = 'Senha trocada ✅'; ev.target.reset(); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
      el.querySelector('#sair-f').onclick = () => P.sair();
    };
    P.telas.config.titulo = 'Minha conta';
  };
})();
