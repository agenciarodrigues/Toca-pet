// Painel: início (números do dia), agenda da semana e a visita (cheguei / relatório com fotos).
(function () {
  'use strict';
  const { $, $$, esc } = P;

  // ------------------------------------------------ em serviço: manda a localização para o mapa ao vivo
  // (v4.5) No APK a localização roda em SEGUNDO PLANO: app minimizado ou tela apagada. O Android mostra uma
  // notificação fixa "Em serviço" enquanto estiver ligada (é a regra do Android para localização em segundo plano).
  // Só o administrador vê o mapa. No navegador comum continua só com o app aberto.
  const BG = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BackgroundGeolocation) || null;
  let vigia = null, tmLoc = null, ultimoEnvio = 0, ultimo = null, bgId = null, bgLigando = false, querLigado = false;
  const perfilLoc = () => { const id = P.perfilId && P.perfilId(); return id && P.eu && Number(id) !== Number(P.eu.id) ? Number(id) : undefined; };
  P.posicaoServico = () => ultimo;
  function enviarXY(lat, lng, forcar) {
    if (lat == null || lng == null || !isFinite(lat) || !isFinite(lng)) return;
    const mudou = !ultimo || Math.abs(ultimo.lat - lat) + Math.abs(ultimo.lng - lng) > 0.00015;
    ultimo = { lat, lng, em: Date.now() };
    if (!forcar && !mudou && Date.now() - ultimoEnvio < 60000) return;
    if (!forcar && Date.now() - ultimoEnvio < 20000) return;
    ultimoEnvio = Date.now();
    P.api('POST', '/admin/localizacao', { lat, lng, perfil: perfilLoc() }).catch(() => {});
  }
  function enviar(pos, forcar) { enviarXY(pos.coords.latitude, pos.coords.longitude, forcar); }
  function avisarPermissao() {
    const bg = BG();
    P.toast('Para a localização funcionar com o app fechado: Configurações › Apps › Pet Admin › Localização › Permitir. E em Bateria, deixe "Sem restrições".', 9000);
    if (bg && bg.openSettings) setTimeout(() => { try { bg.openSettings(); } catch (e) { /* ok */ } }, 1500);
  }
  function usarNavegador() {
    if (!navigator.geolocation || vigia != null) return;
    vigia = navigator.geolocation.watchPosition((p) => enviar(p), () => {}, { enableHighAccuracy: true, maximumAge: 20000 });
  }
  function ligarSegundoPlano() {
    const bg = BG(); if (!bg || bgId != null || bgLigando) return !!bg;
    bgLigando = true;
    try {
      const r = bg.addWatcher({ backgroundTitle: 'Em serviço 🐾', backgroundMessage: 'Sua localização vai para o painel do administrador até o fim do serviço.', requestPermissions: true, stale: false, distanceFilter: 15 },
        (loc, err) => {
          if (err) { if (err.code === 'NOT_AUTHORIZED') avisarPermissao(); return; }
          if (loc) enviarXY(Number(loc.latitude), Number(loc.longitude));
        });
      Promise.resolve(r).then((id) => { bgLigando = false; bgId = id; if (!querLigado) desligarSegundoPlano(); })
        .catch(() => { bgLigando = false; bgId = null; usarNavegador(); });
    } catch (e) { bgLigando = false; bgId = null; usarNavegador(); }
    return true;
  }
  function desligarSegundoPlano() {
    const bg = BG(); if (!bg || bgId == null) return;
    const id = bgId; bgId = null;
    try { Promise.resolve(bg.removeWatcher({ id })).catch(() => {}); } catch (e) { /* ok */ }
  }
  P.segundoPlano = () => !!BG();
  P.hojeSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  P.ligarServico = async function (ligar) {
    if (!ligar) { P.pararServico(); await P.api('POST', '/admin/localizacao', { em_servico: false, perfil: perfilLoc() }).catch(() => {}); try { localStorage.removeItem('pet_servico'); localStorage.removeItem('pet_servico_auto'); } catch (e) {} P.toast('Fora de serviço: sua localização parou de ir para o painel.'); return true; }
    if (!navigator.geolocation && !BG()) { P.toast('Este aparelho não tem localização.'); return false; }
    const pos = P.posicaoRapida ? await P.posicaoRapida() : {};
    if (pos.lat == null && !BG()) { P.toast('Permita a localização para aparecer no mapa (Configurações do Android › Apps › este app › Localização).', 7000); return false; }
    await P.api('POST', '/admin/localizacao', { em_servico: true, lat: pos.lat, lng: pos.lng, perfil: perfilLoc() }).catch(() => {});
    if (pos.lat != null) { ultimo = { lat: pos.lat, lng: pos.lng, em: Date.now() }; ultimoEnvio = Date.now(); }
    try { localStorage.setItem('pet_servico', '1'); } catch (e) {}
    P.retomarServico();
    P.toast(BG() ? 'Em serviço 🐾 A localização segue mesmo com o app minimizado ou a tela apagada.' : 'Em serviço: sua localização aparece no mapa do administrador. 🐾', 6000);
    return true;
  };
  P.retomarServico = function () {
    let on = false; try { on = localStorage.getItem('pet_servico') === '1'; } catch (e) {}
    if (!on) return;
    let auto = null; try { auto = localStorage.getItem('pet_servico_auto'); } catch (e) { /* ok */ }
    if (auto && auto !== P.hojeSP()) { try { localStorage.removeItem('pet_servico'); localStorage.removeItem('pet_servico_auto'); } catch (e) { /* ok */ } P.api('POST', '/admin/localizacao', { em_servico: false, perfil: perfilLoc() }).catch(() => {}); return; }   // ligada pelo ponto ontem: desliga
    querLigado = true;
    if (!ligarSegundoPlano()) usarNavegador();
    if (tmLoc == null) tmLoc = setInterval(() => {   // parado na casa do cliente o GPS não manda nada novo: confirma a cada 90 s
      if (ultimo && Date.now() - ultimo.em < 10 * 60000) enviarXY(ultimo.lat, ultimo.lng, true);
      else if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => enviar(p, true), () => {}, { maximumAge: 60000, timeout: 20000 });
    }, 90000);
  };
  P.pararServico = function () { querLigado = false; desligarSegundoPlano(); if (vigia != null && navigator.geolocation) navigator.geolocation.clearWatch(vigia); vigia = null; clearInterval(tmLoc); tmLoc = null; };
  const emServico = () => { try { return localStorage.getItem('pet_servico') === '1'; } catch (e) { return false; } };

  // ------------------------------------------------ início
  P.telas.inicio = async (el) => {
    const [d, cfg] = await Promise.all([P.api('GET', '/admin/painel'), P.api('GET', '/admin/config')]); const n = d.numeros;
    const lembretes = [];
    if (P.eu && P.eu.nome === 'Administrador' && !P.eu.admin_separado) lembretes.push(['Coloque o seu nome e a sua foto: aparecem no site em "Quem cuida".', 'config', 'Meu perfil']);
    if ((P.cont.pedidos || 0) > 0) lembretes.unshift([`${P.cont.pedidos} pedido${P.cont.pedidos > 1 ? 's' : ''} esperando resposta. Aceite para o cliente poder pagar.`, 'pedidos', 'Ver pedidos']);
    if (!cfg.pix.chave) lembretes.push(['Cadastre a chave Pix para os clientes conseguirem pagar.', 'config', 'Pix']);
    if (!(cfg.site.contato || {}).whatsapp) lembretes.push(['Coloque o WhatsApp de contato do site.', 'site', 'Editar o site']);
    const h = new Date().getHours(); const ola = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const nome = ((P.perfilAtual() || P.eu || {}).nome || '').split(' ')[0];
    d.hoje = d.hoje.filter(P.meuPerfil); const pf = P.perfilAtual();   // (v4) cada perfil vê o seu dia
    const pend = d.hoje.filter((v) => v.status === 'agendada' || v.status === 'em_andamento').length;
    const nPed = pf ? ((P.cont.pedidos_por || {})[pf.id] || 0) : (P.cont.pedidos || 0);
    el.innerHTML = lembretes.map(([t, ir, bt]) => `<div class="lembrete"><span>${esc(t)}</span><button class="bt peq" data-ir="${ir}">${esc(bt)}</button></div>`).join('') + `
      <section class="saudacao"><div><h2>${ola}${nome && nome !== 'Administrador' ? ', ' + esc(nome) : ''}!</h2><p>${d.hoje.length ? `${d.hoje.length} visita${d.hoje.length > 1 ? 's' : ''} hoje · ${pend} pela frente` : 'Nenhuma visita hoje.'}</p>
        <label class="servico"><span>📍 Em serviço (aparecer no mapa)</span><input type="checkbox" class="chave" id="servico" ${emServico() ? 'checked' : ''}></label></div><div aria-hidden="true">${new Date().getDate() % 2 ? Ilustra.cao : Ilustra.gato}</div></section>
      <div class="kpis">
        <button class="kpi laranja" data-ir="pedidos"><i>📥</i><b>${nPed}</b><span>Pedidos para aceitar${pf ? ' · ' + esc(pf.nome.split(' ')[0]) : ''}</span></button>
        <button class="kpi mel" data-ir="agenda"><i>🗓️</i><b>${pf ? d.hoje.length : n.visitas_hoje}</b><span>${pf ? 'Seus cuidados hoje' : 'Visitas hoje'}</span></button>
        <button class="kpi menta" data-ir="financeiro"><i>💰</i><b>${P.brl0(n.recebido_mes)}</b><span>Recebido no mês</span></button>
        <button class="kpi lilas" data-ir="clientes"><i>🏡</i><b>${n.clientes}</b><span>Clientes · +${n.clientes_novos} no mês</span></button>
        <button class="kpi ceu" data-ir="clientes"><i>🐾</i><b>${n.caes} · ${n.gatos}</b><span>Cães · gatos</span></button>
        <button class="kpi rosa" data-ir="financeiro"><i>🧾</i><b>${P.brl0(n.a_receber)}</b><span>A receber${n.comprovantes ? ` · ${n.comprovantes} para conferir` : ''}</span></button>
        <button class="kpi" data-ir="contratos"><i>📋</i><b>${n.contratos_ativos}</b><span>Cuidados ativos${n.aguardando_pagamento ? ` · ${n.aguardando_pagamento} aguardando` : ''}</span></button>
        <button class="kpi" data-ir="avaliacoes"><i>⭐</i><b>${n.nota_media ? String(n.nota_media).replace('.', ',') : '—'}</b><span>Nota média</span></button>
        <button class="kpi" data-ir="espera"><i>⏳</i><b>${n.espera}</b><span>Lista de espera · ${n.acessos_7d} visitas no site (7 dias)</span></button>
      </div>
      <div class="cartao" style="margin-top:12px"><div class="titulo-tela" style="margin:0 0 6px"><h2 style="margin:0">Hoje</h2><button class="bt peq claro" data-ir="agenda">Agenda</button></div>
        ${d.hoje.length ? d.hoje.map(cardVisita).join('') : P.vazio('Dia livre. Que tal conferir a semana na agenda?')}</div>
      <div class="cartao"><h2>Recebido nos últimos 6 meses</h2><div class="grafico">${barras(d.receita)}</div></div>
      <div class="cartao"><h2>Visitas no site (14 dias)</h2><div class="grafico">${linha(d.acessos)}</div></div>
      ${d.novos.length ? `<div class="cartao"><h2>Clientes novos</h2><div class="bolhas">${d.novos.map((c, i) => `<button class="bolha" style="animation-delay:${i * 50}ms" data-cliente="${c.id}">${P.ava(c.nome, c.foto)}<b>${esc(c.nome)}</b><small>${esc(c.bairro || '')}</small></button>`).join('')}</div></div>` : ''}`;
    P.extrasInicio && P.extrasInicio(el, d, cfg);
    $('#servico').onchange = async (ev) => { const ok = await P.ligarServico(ev.target.checked); if (!ok) ev.target.checked = false; };
    el.onclick = (ev) => { const v = ev.target.closest('[data-visita]'); if (v) return P.abrirVisita(v.dataset.visita); const c = ev.target.closest('[data-cliente]'); if (c) location.hash = '#/clientes/' + c.dataset.cliente; };
  };
  P.telas.inicio.titulo = 'Início';

  function barras(l) {
    const max = Math.max(1, ...l.map((x) => x.valor)); const W = 320, H = 150, bw = 34, gap = (W - bw * l.length) / (l.length + 1);
    return `<svg viewBox="0 0 ${W} ${H + 34}" role="img" aria-label="Recebido por mês">${l.map((x, i) => { const h = Math.max(2, (x.valor / max) * H); const xx = gap + i * (bw + gap); const m = Number(x.mes.slice(5)) - 1;
      return `<g><title>${P.MESES[m]}: ${P.brl(x.valor)}</title><rect x="${xx}" y="${H - h + 14}" width="${bw}" height="${h}" rx="6" fill="${i === l.length - 1 ? '#FF8A3D' : '#FFC94A'}"/>${x.valor ? `<text x="${xx + bw / 2}" y="${H - h + 8}" text-anchor="middle">${Math.round(x.valor / 100) / 10}k</text>` : ''}<text x="${xx + bw / 2}" y="${H + 30}" text-anchor="middle">${P.MESES[m]}</text></g>`; }).join('')}</svg>`;
  }
  function linha(l) {
    const max = Math.max(1, ...l.map((x) => x.n)); const W = 320, H = 90; const pts = l.map((x, i) => [8 + i * ((W - 16) / (l.length - 1)), 8 + H - (x.n / max) * H]);
    return `<svg viewBox="0 0 ${W} ${H + 30}" role="img" aria-label="Visitas no site por dia"><path d="M${pts.map((p) => p.join(',')).join(' L')}" fill="none" stroke="#24160E" stroke-width="2.5" stroke-linejoin="round"/>
      ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 5 : 3}" fill="${i === pts.length - 1 ? '#FF8A3D' : '#24160E'}"><title>${P.dataBR(l[i].dia)}: ${l[i].n}</title></circle>`).join('')}
      <text x="8" y="${H + 26}">${P.dataBR(l[0].dia).slice(0, 5)}</text><text x="${W - 8}" y="${H + 26}" text-anchor="end">hoje · ${l[l.length - 1].n}</text></svg>`;
  }
  function cardVisita(v) {
    const pets = v.pets || [];
    return `<button class="visita-card" data-visita="${v.id}"><span class="cor" style="background:${esc(v.cuidador_cor || '#EADBC8')}"></span><div>
      <div class="cab"><span class="horario">${esc(P.horaDe(v.horario))}${v.duracao_min ? ' · ' + String(v.duracao_min / 60).replace('.', ',') + 'h' : ''}${v.tipo === 'apresentacao' ? ' · apresentação' : v.tipo === 'segunda' ? ' · 2ª visita' : v.tipo === 'passeio' ? ' · 🦮 passeio' : ''}</span><span class="etq ${v.status}">${P.ST_VIS[v.status]}</span></div>
      <b style="display:block;margin-top:4px">${esc(v.cliente)}</b><small class="sub">${esc(v.bairro || '')}${v.cuidador ? ' · ' + esc(v.cuidador.split(' ')[0]) + (v.cuidador2 ? ' + ' + esc(v.cuidador2.split(' ')[0]) : '') : ' · sem cuidador'}</small>
      <div class="pets">${pets.map((p) => `<span class="ava peq" style="background:${p.especie === 'gato' ? '#E6DDFF' : '#FFC94A'}">${P.fotoPet(p)}</span>`).join('')}<small class="sub">${esc(pets.map((p) => p.nome).join(', '))}</small></div></div></button>`;
  }
  P.cardVisita = cardVisita;

  // ------------------------------------------------ agenda
  let diaSel = null, cuidSel = null;   // (v4) null = segue o perfil escolhido
  P.aoTrocarPerfil = () => { cuidSel = null; };
  // (v5.8.24) 📅 PRÓXIMOS DIAS: a escala inteira de quem está selecionado (30 dias), dia por dia — toque para abrir
  const proxDias = (lista, hoje) => { const l = (Array.isArray(lista) ? lista : []).filter((v) => ['agendada', 'em_andamento'].includes(v.status)).sort((a, b) => (a.data + a.horario < b.data + b.horario ? -1 : 1));
    if (!l.length) return ''; const dias = [...new Set(l.map((v) => v.data))];
    return `<section class="prox-dias"><h3>📅 Próximos dias <small>${dias.length} dia${dias.length > 1 ? 's' : ''} · ${l.length} horário${l.length > 1 ? 's' : ''}</small></h3>${dias.map((d) => { const dd = new Date(d + 'T12:00:00Z');
      return `<div class="pd-dia ${d === hoje ? 'hoje' : ''}"><button type="button" class="pd-data" data-dia="${d}"><b>${dd.getUTCDate()}</b><small>${P.DSEM[dd.getUTCDay()]}</small></button><div class="pd-hs">${l.filter((v) => v.data === d).map((v) => `<button type="button" class="pd-h" data-visita="${v.id}"><b>${esc(P.HOR[v.horario] || v.horario)}</b><span>${esc(v.cliente || '')}${v.cuidador ? ' · ' + esc(String(v.cuidador).split(' ')[0]) : ''}</span></button>`).join('')}</div></div>`; }).join('')}</section>`; };
  P.telas.agenda = async (el) => {
    const hoje = P.hoje(); diaSel = diaSel || hoje;
    const d0 = new Date(diaSel + 'T12:00:00Z'); const ini = P.somaDias(diaSel, -d0.getUTCDay()); const fim = P.somaDias(ini, 6);
    if (cuidSel === null) cuidSel = P.perfilId() ? String(P.perfilId()) : '';
    const fimP = P.somaDias(hoje, 30);   // (v5.8.24) 📅 próximos dias: todos os horários marcados, não só o dia escolhido
    const [vis, eq, prox] = await Promise.all([P.api('GET', `/admin/visitas?de=${ini}&ate=${fim}${cuidSel ? '&cuidador=' + cuidSel : ''}`), P.api('GET', '/admin/equipe'), P.api('GET', `/admin/visitas?de=${hoje}&ate=${fimP}${cuidSel ? '&cuidador=' + cuidSel : ''}`).catch(() => [])]);
    const porDia = {}; vis.forEach((v) => { if (v.status !== 'cancelada') (porDia[v.data] = porDia[v.data] || []).push(v); });
    const fimV = (v) => ['feita', 'dispensada', 'falta'].includes(v.status);   // (v5.8.18) o que terminou fica em "Escalas feitas"
    const doDia = vis.filter((v) => v.data === diaSel && v.status !== 'cancelada' && !fimV(v)); const nFim = vis.filter((v) => v.data === diaSel && fimV(v)).length;
    el.innerHTML = `<div class="titulo-tela"><h2>${new Date(diaSel + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
        <div class="linha-bts"><a class="bt peq laranja" href="#/escala">🎟️ Escala</a><button class="bt peq claro" data-sem="-7" aria-label="Semana anterior">‹</button><button class="bt peq claro" data-hoje>Hoje</button><button class="bt peq claro" data-sem="7" aria-label="Próxima semana">›</button></div></div>
      <div class="semana">${Array.from({ length: 7 }, (_, i) => { const d = P.somaDias(ini, i); const n = (porDia[d] || []).length; return `<button data-dia="${d}" aria-pressed="${d === diaSel}" class="${d === hoje ? 'hoje' : ''}"><small>${P.DSEM[i]}</small><b>${Number(d.slice(8))}</b><i>${n || ''}</i></button>`; }).join('')}</div>
      <div class="chips" style="margin-bottom:12px"><label class="chip"><input type="radio" name="cuid" value="" ${!cuidSel ? 'checked' : ''}><span>Todos</span></label>${eq.filter((e) => e.ativo).map((e) => `<label class="chip"><input type="radio" name="cuid" value="${e.id}" ${String(cuidSel) === String(e.id) ? 'checked' : ''}><span><i style="width:10px;height:10px;border-radius:50%;background:${esc(e.cor)};display:inline-block"></i>${esc(e.nome.split(' ')[0])}</span></label>`).join('')}</div>
      <div>${doDia.length ? doDia.map(cardVisita).join('') : P.vazio(nFim ? 'Tudo feito neste dia! 🎉' : 'Nenhuma visita neste dia.', true)}</div>
      ${proxDias(prox, hoje)}
      ${nFim ? `<a class="fila-feitas" href="#/feitas"><span>📚 ${nFim} já ${nFim > 1 ? 'concluídas' : 'concluída'} neste dia</span><small>ver em Escalas feitas ›</small></a>` : ''}
      <button class="fab" id="nova-visita" aria-label="Marcar visita">${P.ICO.mais_um}</button>`;
    el.onclick = (ev) => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.dia) { diaSel = t.dataset.dia; P.telas.agenda(el); }
      else if (t.dataset.sem) { diaSel = P.somaDias(diaSel, Number(t.dataset.sem)); P.telas.agenda(el); }
      else if ('hoje' in t.dataset) { diaSel = P.hoje(); P.telas.agenda(el); }
      else if (t.dataset.visita) P.abrirVisita(t.dataset.visita, () => P.telas.agenda(el));
      else if (t.id === 'nova-visita') P.novaVisita(null, diaSel, () => P.telas.agenda(el));
    };
    el.onchange = (ev) => { if (ev.target.name === 'cuid') { cuidSel = ev.target.value; P.telas.agenda(el); } };
  };

  P.novaVisita = async function (clienteId, data, depois) {
    const [cli, eq] = await Promise.all([clienteId ? Promise.resolve(null) : P.api('GET', '/admin/clientes'), P.api('GET', '/admin/equipe')]);
    const f = P.folha('Marcar visita', `<form class="grade" id="fv">${clienteId ? `<input type="hidden" name="cliente_id" value="${clienteId}">` : `<label class="campo"><span>Cliente</span><select name="cliente_id" required><option value="">Escolha…</option>${cli.map((c) => `<option value="${c.id}">${esc(c.nome)}${c.bairro ? ' · ' + esc(c.bairro) : ''}</option>`).join('')}</select></label>`}
      <div class="grade g2"><label class="campo"><span>Dia</span><input type="date" name="data" value="${data || P.hoje()}" required></label><label class="campo"><span>Horário</span><select name="horario"><option value="manha">Manhã</option><option value="tarde">Tarde</option><option value="noite">Noite</option></select></label></div>
      <div class="grade g2"><label class="campo"><span>Tipo</span><select name="tipo"><option value="apresentacao">Visita de apresentação</option><option value="visita">Visita avulsa</option></select></label><label class="campo"><span>Quem vai</span><select name="cuidador_id"><option value="">A definir</option>${eq.filter((e) => e.ativo).map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join('')}</select></label></div>
      <div class="msg" id="fv-msg"></div><button class="bt laranja cheio">Marcar</button><small class="sub">O cliente recebe um aviso no site. Visita avulsa aqui não gera cobrança: use Financeiro › Nova cobrança se precisar.</small></form>`);
    f.querySelector('#fv').onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('POST', '/admin/visitas', Object.fromEntries(new FormData(ev.target).entries())); P.toast('Visita marcada! 🗓️'); f.fechar(); depois && depois(); } catch (e) { f.querySelector('#fv-msg').className = 'msg erro'; f.querySelector('#fv-msg').textContent = e.message; } };
  };

  // ------------------------------------------------ a visita
  const HUMOR = ['Feliz', 'Brincalhão', 'Calmo', 'Carente', 'Sonolento', 'Agitado', 'Tristinho', 'Arisco'];
  P.abrirVisita = async function (id, depois) {
    const [v, eq, cfgT] = await Promise.all([P.api('GET', '/admin/visitas/' + id), P.api('GET', '/admin/equipe'), P.api('GET', '/admin/config').then((c) => c.tarefas).catch(() => ({}))]);
    const pets = v.pets || [];
    const esps = new Set(pets.map((p) => p.especie)); const feitas = new Map((Array.isArray(v.tarefas) ? v.tarefas : []).map((t) => [t.t, !!t.ok]));
    const temRotina = Array.isArray(v.rotina) && v.rotina.length;   // (v4.4) a rotina marcada ao vivo substitui o checklist antigo
    const listaTarefas = temRotina ? [] : v.tipo === 'passeio' ? ['Buscou em casa', 'Passeio feito', 'Água na volta', 'Patas limpas', 'Devolveu em casa'] : [...new Set([...(esps.has('cao') ? cfgT.cao || [] : []), ...(esps.has('gato') ? cfgT.gato || [] : [])])];
    const alertas = (p) => [p.mordeu === 'ja_mordeu' ? '<span>Já mordeu</span>' : '', p.remedios ? `<span class="info">💊 ${esc(p.remedios)}</span>` : '', p.alergias ? `<span>Alergia: ${esc(p.alergias)}</span>` : ''].join('');
    const f = P.folha(`${v.tipo === 'passeio' ? '🦮 ' : ''}${v.cliente} · ${P.horaDe(v.horario)}${v.duracao_min ? ' · ' + (v.duracao_min / 60).toString().replace('.', ',') + 'h' : ''}`, `
      <div class="cartao"><div class="ficha-topo">${P.ava(v.cliente, v.cliente_foto)}<div style="flex:1;min-width:0"><b>${esc(v.cliente)}</b><div class="sub">${P.dataBR(v.data)} · ${esc(P.horaDe(v.horario))}${v.duracao_min ? ' (' + (v.duracao_min / 60).toString().replace('.', ',') + 'h)' : ''} · <span class="etq ${v.status}">${P.ST_VIS[v.status]}</span></div></div></div>
        <p style="margin:10px 0 4px">📍 ${v.local ? `<b>${esc(v.local)}</b> <small class="sub">(local deste cuidado)</small>` : esc([v.rua, v.numero, v.complemento, v.bairro].filter(Boolean).join(', ') || 'Endereço não preenchido')}</p>
        ${v.como_entrar ? `<p style="margin:4px 0">🔑 ${esc(v.como_entrar)}</p>` : ''}${P.wifiHtml(v)}${v.observacoes ? `<p style="margin:4px 0" class="sub">${esc(v.observacoes)}</p>` : ''}
        <div class="linha-bts" style="margin-top:10px"><a class="bt peq" href="${P.mapsLink(v)}" target="_blank" rel="noopener">${P.ICO.rota} Ir até lá</a>${v.telefone ? `<a class="bt peq verde" href="${P.zap(v.telefone)}" target="_blank" rel="noopener">WhatsApp</a><a class="bt peq claro" href="tel:${esc(v.telefone)}">${P.ICO.telefone} Ligar</a>` : ''}<button class="bt peq claro" data-ficha="${v.cliente_id}">Ficha</button></div></div>
      ${pets.map((p) => `<div class="cartao"><div class="pet-ficha"><div class="foto ${p.especie}">${P.fotoPet(p)}</div><div><b style="font:700 19px var(--serif)">${esc(p.nome)}</b><div class="sub">${p.especie === 'gato' ? 'Gato' : 'Cão'}${p.raca ? ' · ' + esc(p.raca) : ''}${p.peso ? ' · ' + esc(String(p.peso).replace('.', ',')) + ' kg' : ''}</div>
        <div class="alertas-pet">${alertas(p)}</div>${p.racao || p.refeicoes ? `<p style="margin:6px 0 0;font-size:14px">🍽️ ${esc([p.racao, p.refeicoes].filter(Boolean).join(' · '))}</p>` : ''}${p.comportamento ? `<p style="margin:4px 0 0;font-size:14px" class="sub">${esc(p.comportamento)}</p>` : ''}</div></div></div>`).join('')}
      <div class="cartao" id="acao-visita"></div>
      <div class="cartao"><h3>Ajustar</h3><form class="grade" id="aj"><div class="grade g2"><label class="campo"><span>Dia</span><input type="date" name="data" value="${v.data}"></label><label class="campo"><span>Horário</span><select name="horario">${['manha', 'tarde', 'noite'].map((h) => `<option value="${h}" ${h === v.horario ? 'selected' : ''}>${P.HOR[h]}</option>`).join('')}</select></label></div>
        <label class="campo"><span>Quem vai</span><select name="cuidador_id"><option value="">A definir</option>${eq.filter((e) => e.ativo).map((e) => `<option value="${e.id}" ${e.id === v.cuidador_id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select></label>
        <div class="linha-bts"><button class="bt peq">Salvar</button>${v.status !== 'feita' ? `<button type="button" class="bt peq claro" data-st="falta">Não aconteceu</button><button type="button" class="bt peq perigo" data-st="cancelada">Cancelar visita</button>` : ''}</div></form></div>`, { aoFechar: depois });
    const acao = f.querySelector('#acao-visita');
    const fotos = (v.fotos || []).slice();
    function desenharAcao() {
      if (v.status === 'agendada') { acao.innerHTML = `<h3>Ponto de presença</h3><p class="sub" style="margin:0 0 10px">Toque quando chegar: o cliente recebe o aviso com a hora certa. Não usa localização.</p><button class="bt verde cheio" id="cheguei">🟢 Bater ponto de entrada</button>`; acao.querySelector('#cheguei').onclick = cheguei; return; }
      acao.innerHTML = `<h3>${v.status === 'feita' ? 'Relatório enviado' : 'Relatório da visita'}</h3>${v.checkin_em ? `<p class="sub" style="margin:0 0 8px">Chegada ${P.hora(v.checkin_em)}${v.checkout_em ? ' · saída ' + P.hora(v.checkout_em) : ''}</p>` : ''}
        <form class="grade" id="rel"><label class="campo"><span>Como foi?</span><textarea name="relatorio" placeholder="Comeu tudo, passeou, brincou…">${esc(v.relatorio || '')}</textarea></label>
        <div class="grade g2"><label class="campo"><span>Comeu</span><select name="comeu">${['', 'Tudo', 'Metade', 'Pouco', 'Nada'].map((x) => `<option ${x === (v.comeu || '') ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="campo"><span>Passeio (min)</span><input type="number" name="passeio_min" min="0" max="600" value="${v.passeio_min || ''}"></label></div>
        ${listaTarefas.length ? `<div class="campo"><span>Checklist ${v.tipo === 'passeio' ? 'do passeio' : 'da visita'} (o cliente vê)</span><div class="chips tarefas-chk">${listaTarefas.map((t) => `<label class="chip"><input type="checkbox" data-tarefa="${esc(t)}" ${feitas.get(t) ? 'checked' : ''}><span>✓ ${esc(t)}</span></label>`).join('')}</div></div>` : ''}
        <div class="campo"><span>Humor</span><div class="chips">${HUMOR.map((hh) => `<label class="chip"><input type="radio" name="humor" value="${hh}" ${v.humor === hh ? 'checked' : ''}><span>${hh}</span></label>`).join('')}</div></div>
        <label class="campo"><span>Recado para o cliente</span><input type="text" name="recado" value="${esc(v.recado || '')}" placeholder="Ex.: a ração está acabando"></label>
        <div class="campo"><span>Fotos (o cliente vê no site)</span><div class="fotos-up" id="fotos">${fotos.map((id) => `<div class="f"><img src="${P.img(id)}" alt=""><button type="button" data-tirar="${id}" aria-label="Tirar foto">✕</button></div>`).join('')}<label class="add-foto">${P.ICO.camera}<span>Foto</span><input type="file" accept="image/*" multiple id="add-foto"></label></div></div>
        <div class="msg" id="rel-msg"></div><button class="bt ${v.status === 'feita' ? '' : 'laranja'} cheio">${v.status === 'feita' ? 'Salvar alterações' : 'Terminar e enviar o relatório'}</button></form>`;
      acao.querySelector('#add-foto').onchange = async (ev) => {
        const m = acao.querySelector('#rel-msg'); for (const arq of Array.from(ev.target.files).slice(0, 12 - fotos.length)) { m.className = 'msg'; m.textContent = 'Enviando foto…';
          try { const fid = await P.enviarFoto(arq, { dono_tipo: 'equipe', tipo: 'visita' }); fotos.push(fid); acao.querySelector('.add-foto').insertAdjacentHTML('beforebegin', `<div class="f"><img src="${P.img(fid)}" alt=""><button type="button" data-tirar="${fid}">✕</button></div>`); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } }
        if (!acao.querySelector('.msg.erro')) acao.querySelector('#rel-msg').textContent = ''; ev.target.value = '';
      };
      acao.querySelector('#fotos').onclick = (ev) => { const b = ev.target.closest('[data-tirar]'); if (!b) return; const i = fotos.indexOf(Number(b.dataset.tirar)); if (i >= 0) fotos.splice(i, 1); b.parentNode.remove(); };
      acao.querySelector('#rel').onsubmit = async (ev) => {
        ev.preventDefault(); const corpo = Object.fromEntries(new FormData(ev.target).entries()); corpo.fotos = fotos; corpo.tarefas = P.$$('[data-tarefa]', ev.target).map((i) => ({ t: i.dataset.tarefa, ok: i.checked })); const bt = ev.target.querySelector('.bt.cheio'); bt.disabled = true;
        try {
          if (v.status === 'feita') await P.api('PUT', '/admin/visitas/' + v.id, corpo);
          else { const pos = await posicao();
            try { await P.api('POST', `/admin/visitas/${v.id}/checkout`, Object.assign(corpo, pos)); }
            catch (e1) { if (!/Ainda faltam/.test(e1.message)) throw e1; const m = prompt(e1.message + '\n\nMotivo da saída antecipada:', ''); if (!m) throw new Error('Saída cancelada: cumpra o horário.'); await P.api('POST', `/admin/visitas/${v.id}/checkout`, Object.assign(corpo, pos, { forcar: true, motivo: m })); } }
          P.toast('Relatório enviado ao cliente! 📸'); f.fechar();
        } catch (e) { acao.querySelector('#rel-msg').className = 'msg erro'; acao.querySelector('#rel-msg').textContent = e.message; bt.disabled = false; }
      };
    }
    async function cheguei() { const b = acao.querySelector('#cheguei'); b.disabled = true; b.textContent = 'Registrando…'; try { const pos = await posicao(); await P.pontoEntrada(v.id); v.status = 'em_andamento'; v.checkin_em = new Date().toISOString(); P.toast('Ponto de entrada registrado 🟢 O cliente foi avisado.'); desenharAcao(); } catch (e) { P.toast(e.message); b.disabled = false; b.textContent = 'Bater ponto de entrada'; } }
    desenharAcao();
    f.querySelector('#aj').onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('PUT', '/admin/visitas/' + v.id, Object.fromEntries(new FormData(ev.target).entries())); P.toast('Visita atualizada.'); f.fechar(); } catch (e) { P.toast(e.message); } };
    f.querySelector('#aj').onclick = async (ev) => { const b = ev.target.closest('[data-st]'); if (!b) return; if (!(await P.confirmar(b.dataset.st === 'cancelada' ? 'Cancelar esta visita?' : 'Marcar que a visita não aconteceu?', 'Sim', true))) return; try { await P.api('PUT', '/admin/visitas/' + v.id, { status: b.dataset.st }); P.toast('Feito.'); f.fechar(); } catch (e) { P.toast(e.message); } };
    f.addEventListener('click', (ev) => { const b = ev.target.closest('[data-ficha]'); if (b) { location.hash = '#/clientes/' + b.dataset.ficha; } });
  };
  function posicao() { return P.posicaoRapida ? P.posicaoRapida() : Promise.resolve({}); }   // (v4.4) manda onde estava, se o celular deixar (não trava)
  function posicaoAntiga() {
    return new Promise((ok) => { if (!navigator.geolocation) return ok({}); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok({}), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }); });
  }
})();
