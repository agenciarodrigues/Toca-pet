// ======================================================================
// (v5.8.17) 🗓️ MONTAR ESCALA — aba própria do Administrador
//  • O Administrador não tem agenda nem visitas dele: ele monta e acerta a escala de quem trabalha (TuTu, CARINA…).
//  • "＋ Nova escala": escolhe o cliente (ou cadastra um rápido, sem pets ainda) → pets, dias, horários, local, quem vai, valor.
//  • A semana fica numa tira de dias; cada horário mostra quem vai, o local e o ponto (chegou / saiu).
//  • Tocar no horário abre a edição: dia, hora, horas, local, quem vai e o ponto acertado à mão
//    (quando a pessoa chegou e não conseguiu bater o ponto por falta de internet, por exemplo).
//  • Tudo o que muda avisa na hora quem vai atender e o cliente.
// ======================================================================
(function () {
  'use strict';
  const P = window.P; if (!P) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const ehAdmin = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId()));
  const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const LEG = { manha: '08:00', tarde: '13:00', noite: '18:00' };
  const diaS = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay();
  const hm = (h) => LEG[h] || h || '';
  const mins = (h) => { const m = /^(\d\d):(\d\d)$/.exec(hm(h)); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; };
  const hh = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const horaSP = (t) => { if (!t) return ''; const d = new Date(new Date(t).getTime() - 3 * 3600e3); return hh(d.getUTCHours() * 60 + d.getUTCMinutes()); };
  const nome1 = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const inicioSemana = (iso) => P.somaDias(iso, -diaS(iso));

  // ---------------- menu: o Administrador ganha "Montar escala" e perde Agenda / Visitas (essas ficam nos perfis de quem trabalha)
  P.ICO.montar = P.ICO.montar || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 10h18M12 13.5v4M10 15.5h4"/></svg>';
  P.ICO.feitas = P.ICO.feitas || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="m9 10 2 2 4-4"/></svg>';
  const itemFeitas = { k: 'feitas', n: 'Escalas feitas', i: 'feitas', cor: '#D8F3E6' };
  function ajustarMenu() {
    if (!Array.isArray(P.MENU)) return;
    if (!ehAdmin()) {   // perfis de trabalho (TuTu, CARINA, freelancers): o que terminou fica em "Escalas feitas"
      P.MENU = P.MENU.filter((m) => m.k !== 'montar');
      if (P.MENU.some((m) => ['agenda', 'visitas'].includes(m.k)) && !P.MENU.some((m) => m.k === 'feitas')) { const i = P.MENU.findIndex((m) => m.k === 'diario'); P.MENU.splice(i >= 0 ? i + 1 : P.MENU.length, 0, { ...itemFeitas }); }
      return; }
    // (v5.8.18) Administrador = só administração: nada de agenda, visitas, diário ou "meu perfil" de alguém
    P.MENU = P.MENU.filter((m) => !['agenda', 'visitas', 'diario'].includes(m.k));
    if (!P.MENU.some((m) => m.k === 'montar')) P.MENU.splice(1, 0, { k: 'montar', n: 'Montar escala', i: 'montar', base: true, cor: '#FFD9B8' });
    if (!P.MENU.some((m) => m.k === 'feitas')) P.MENU.splice(P.MENU.findIndex((m) => m.k === 'montar') + 1, 0, { ...itemFeitas });
    const e = P.MENU.find((m) => m.k === 'escala'); if (e && (!e.n0 || e.n0 === 'Escala')) { e.n = 'Horários do site'; e.n0 = 'Horários do site'; }
    const mp = P.MENU.find((m) => m.k === 'meuperfil'); if (mp && (!mp.n0 || mp.n0 === 'Meu perfil')) { mp.n = 'Perfis no site'; mp.n0 = 'Perfis no site'; }
  }
  const aplicarModoOrig = P.aplicarModo;
  if (aplicarModoOrig) P.aplicarModo = function () { const r = aplicarModoOrig.apply(this, arguments); ajustarMenu(); return r; };
  const desenharOrig = P.desenharMenus;
  if (desenharOrig) P.desenharMenus = function () { ajustarMenu(); return desenharOrig.apply(this, arguments); };
  // Horários do site no Administrador: sem o botão "Só a minha" (o Administrador não tem agenda própria)
  { const o = P.telas.escala; if (o) { const n = async function (el) { const r = await o.apply(this, arguments); if (ehAdmin()) { const b = el.querySelector('#esc-perfil'); if (b) b.remove(); const h = el.querySelector('.titulo-tela h2'); if (h) h.textContent = 'Horários do site'; } return r; }; n.titulo = o.titulo; P.telas.escala = n; } }
  // Início do Administrador: painel da empresa (sem "Em serviço", sem abrir visita como se fosse de quem trabalha)
  { const o = P.telas.inicio; if (o) { const n = async function (el) { const r = await o.apply(this, arguments); if (ehAdmin() && el.isConnected) {
      el.querySelectorAll('.servico').forEach((x) => x.remove());
      el.querySelectorAll('[data-visita]').forEach((x) => { x.removeAttribute('data-visita'); x.dataset.ir = 'montar'; });
      el.querySelectorAll('[data-ir="agenda"]').forEach((x) => { x.dataset.ir = 'montar'; if (/^\s*Agenda\s*$/.test(x.textContent)) x.textContent = 'Montar escala'; });
      el.querySelectorAll('[data-ir="meuperfil"], [data-atalho="meuperfil"]').forEach((x) => x.remove()); } return r; }; n.titulo = o.titulo; n.nf = o.nf; P.telas.inicio = n; } }
  // links antigos (Início › Próximos dias, atalhos) para a agenda ou as visitas: no Administrador abrem a escala
  for (const k of ['agenda', 'visitas', 'diario']) { const orig = P.telas[k]; if (!orig) continue;
    const novo = function (el) { if (ehAdmin()) { location.replace('#/montar'); return; } return orig.apply(this, arguments); }; novo.titulo = orig.titulo; P.telas[k] = novo; }

  // ---------------- tela
  let diaSel = null, quemSel = 'todos', equipe = null;
  async function carregarEquipe() { if (equipe) return equipe; try { equipe = (await P.api('GET', '/admin/equipe')).filter((e) => e.ativo !== false); } catch (e) { equipe = []; } return equipe; }
  const situacao = (v) => {
    const hoje = P.hoje(); const passou = v.data < hoje || (v.data === hoje && mins(v.horario) + (Number(v.duracao_min) || 60) < (new Date().getHours() * 60 + new Date().getMinutes()));
    if (v.status === 'feita') return ['feita', 'Feita ✓'];
    if (v.status === 'falta') return ['falta', 'Faltou'];
    if (v.status === 'dispensada') return ['dispensada', 'Cliente dispensou'];
    if (v.status === 'em_andamento') return ['agora', 'Agora'];
    if (passou && !v.checkin_em) return ['semponto', 'Sem ponto'];
    return ['agendada', 'Agendada'];
  };

  P.telas.montar = async function (el, partes) {
    if (!ehAdmin()) { el.innerHTML = P.vazio('A montagem da escala fica no perfil Administrador.'); return; }
    if (partes && /^\d{4}-\d{2}-\d{2}$/.test(partes[0] || '')) { diaSel = partes[0]; history.replaceState(history.state, '', '#/montar'); }   // #/montar/AAAA-MM-DD abre aquele dia
    diaSel = diaSel || P.hoje();
    const ini = inicioSemana(diaSel), fim = P.somaDias(ini, 6);
    const [lista, eq, peds] = await Promise.all([P.api('GET', `/admin/visitas?de=${ini}&ate=${fim}`), carregarEquipe(), P.api('GET', '/admin/escala/pedidos-horario').catch(() => [])]);
    const vis = lista.filter((v) => v.status !== 'cancelada');
    const doDia = vis.filter((v) => v.data === diaSel);
    const hoje = P.hoje(); const vHoje = vis.filter((v) => v.data === hoje);
    const semPonto = vis.filter((v) => situacao(v)[0] === 'semponto').length; const semNinguem = vis.filter((v) => !v.cuidador_id && v.data >= hoje && v.status === 'agendada').length;
    const pessoas = eq.filter((e) => vis.some((v) => v.cuidador_id === e.id || v.cuidador2_id === e.id) || e.papel !== 'freelancer');
    const filtra = (v) => quemSel === 'todos' ? true : quemSel === 'ninguem' ? !v.cuidador_id : (v.cuidador_id === Number(quemSel) || v.cuidador2_id === Number(quemSel));
    const grupos = []; const usados = new Set();
    for (const e of pessoas) { const l = doDia.filter((v) => (v.cuidador_id === e.id || v.cuidador2_id === e.id) && filtra(v)); if (l.length) { grupos.push({ e, l }); l.forEach((v) => usados.add(v.id)); } }
    const sem = doDia.filter((v) => !v.cuidador_id && filtra(v)); if (sem.length) grupos.push({ e: null, l: sem });
    const d0 = new Date(diaSel + 'T12:00:00Z');
    el.innerHTML = `<div class="me">
      <section class="me-topo"><div><h2>Montar escala</h2><p>Você monta e acerta. Quem vai atender e o cliente recebem o aviso na hora.</p><p class="me-dica">✏️ <b>Para mudar um horário já marcado</b> (dia, hora, quantas horas ou quem vai): escolha o dia e toque no horário. Para mudar <b>vários dias de um cliente</b> de uma vez: 🔎 Escalas de um cliente.</p></div>
        <div class="me-acoes"><button class="bt laranja me-nova" id="me-nova">＋ Nova escala</button><button class="bt claro" id="me-cli">🔎 Escalas de um cliente</button><label class="bt claro me-ir" title="Ir para um dia">📅 Ir para o dia<input type="date" id="me-ir" value="${diaSel}" aria-label="Ir para o dia"></label><a class="bt claro me-hist" href="#/feitas">📚 Escalas feitas</a></div></section>
      ${peds.length ? `<section class="me-pedidos"><h3>🔁 ${peds.length} pedido${peds.length > 1 ? 's' : ''} de outro horário</h3>${peds.map((p) => `<div class="me-ped"><span class="me-ped-txt"><b>${esc(p.cliente)}</b><small>de <s>${P.dataBR(p.data)} às ${esc(p.horario)}</s> para <b>${P.dataBR(p.data_nova)} às ${esc(p.hora_nova)}</b>${p.cuidador ? ' · com ' + esc(nome1(p.cuidador)) : ''}</small>${p.recado ? `<small>💬 “${esc(p.recado)}”</small>` : ''}</span><span class="linha-bts"><button class="bt peq laranja" data-ped-ok="${p.id}">✅ Aceitar</button><button class="bt peq claro" data-ped-nao="${p.id}">Recusar</button>${p.telefone ? `<a class="bt peq claro" href="${P.zap(p.telefone)}" target="_blank" rel="noopener">💬</a>` : ''}</span></div>`).join('')}</section>` : ''}
      <div class="me-numeros"><div><b>${vHoje.length}</b><span>horários hoje</span></div><div class="${semPonto ? 'alerta' : ''}"><b>${semPonto}</b><span>sem ponto na semana</span></div><div class="${semNinguem ? 'alerta' : ''}"><b>${semNinguem}</b><span>sem ninguém escalado</span></div></div>
      <div class="me-semana"><button class="ico-bt" data-sem="-7" aria-label="Semana anterior">‹</button><div class="me-dias">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = P.somaDias(ini, i); const n = vis.filter((v) => v.data === d).length;
        const alerta = vis.some((v) => v.data === d && situacao(v)[0] === 'semponto');
        return `<button class="me-dia ${d === diaSel ? 'sel' : ''} ${d === hoje ? 'hoje' : ''}" data-dia="${d}"><small>${SEM[diaS(d)]}</small><b>${Number(d.slice(8))}</b><i>${n ? n + (alerta ? ' !' : '') : '·'}</i></button>`; }).join('')}</div><button class="ico-bt" data-sem="7" aria-label="Próxima semana">›</button></div>
      <div class="me-cab"><h3>${SEM[diaS(diaSel)]}, ${d0.getUTCDate()} de ${MES[d0.getUTCMonth()]}${diaSel === hoje ? ' · hoje' : ''}</h3>${diaSel !== hoje ? '<button class="bt peq claro" data-hoje>Hoje</button>' : ''}</div>
      <div class="chips me-quem">${[['todos', 'Todos'], ...pessoas.map((e) => [String(e.id), nome1(e.nome)]), ['ninguem', 'Sem ninguém']].map(([k, n]) => `<button class="chip-bt ${quemSel === k ? 'sel' : ''}" data-quem="${k}">${esc(n)}</button>`).join('')}</div>
      ${grupos.length ? grupos.map((g) => `<section class="me-grupo"><div class="me-pessoa">${g.e ? P.ava(g.e.nome, g.e.foto, 'peq') : '<span class="ava peq">?</span>'}<b>${g.e ? esc(nome1(g.e.nome)) : 'Sem ninguém escalado'}</b><small>${g.l.length} horário${g.l.length > 1 ? 's' : ''}</small></div>
        ${g.l.map((v) => { const [st, stN] = situacao(v); const a = mins(v.horario), z = a + (Number(v.duracao_min) || 60);
          const pets = (v.pets || []).map((p) => (p.especie === 'gato' ? '🐱 ' : '🐶 ') + esc(p.nome)).join(' · ');
          const lugar = v.local || [v.rua, v.numero, v.bairro].filter(Boolean).join(', ');
          return `<button class="me-vis st-${st}" data-vis="${v.id}"><div class="me-hora"><b>${hh(a)}</b><small>${hh(z)}</small></div>
            <div class="me-info"><b>${esc(v.cliente)}</b>${pets ? `<small>${pets}</small>` : ''}${lugar ? `<small>📍 ${esc(lugar)}</small>` : ''}
              <small class="me-ponto">${v.checkin_em ? `🟢 chegou ${horaSP(v.checkin_em)}` : ''}${v.checkout_em ? ` · 🔴 saiu ${horaSP(v.checkout_em)}` : ''}${v.ponto_ajustado ? ' · <em>acertado</em>' : ''}${v.cuidador2 && g.e && v.cuidador2_id !== g.e.id ? ` · com ${esc(nome1(v.cuidador2))}` : v.cuidador && g.e && v.cuidador_id !== g.e.id ? ` · com ${esc(nome1(v.cuidador))}` : ''}</small></div>
            <span class="me-st">${stN}</span><span class="me-ed-ic" aria-hidden="true">✏️</span></button>`; }).join('')}</section>`).join('')
        : `<div class="me-vazio"><b>Nenhum horário neste dia.</b><p>Toque em "＋ Nova escala" para montar um cuidado.</p></div>`}
    </div>`;
    const recarregar = () => { if (el.isConnected && /^#\/montar/.test(location.hash || '#/montar')) P.telas.montar(el).catch(() => {}); };   // (v5.8.33) só se ainda estiver na Montar escala
    P.montarDia = (d) => { diaSel = d; recarregar(); };
    el.onclick = (ev) => { const t = ev.target.closest('button'); if (!t) return;
      if (t.id === 'me-nova') return novaEscala(recarregar);
      if (t.id === 'me-cli') return escalasCliente(null, recarregar);
      if (t.dataset.pedOk) return respPedido(t.dataset.pedOk, 'aceitar', recarregar, t);
      if (t.dataset.pedNao) return respPedido(t.dataset.pedNao, 'recusar', recarregar, t);
      if (t.dataset.dia) { diaSel = t.dataset.dia; return recarregar(); }
      if (t.dataset.sem) { diaSel = P.somaDias(diaSel, Number(t.dataset.sem)); return recarregar(); }
      if ('hoje' in t.dataset) { diaSel = P.hoje(); return recarregar(); }
      if (t.dataset.quem) { quemSel = t.dataset.quem; return recarregar(); }
      if (t.dataset.vis) { const v = vis.find((x) => x.id === Number(t.dataset.vis)); if (v) editar(v, eq, recarregar); } };
    const ir = el.querySelector('#me-ir'); if (ir) ir.onchange = () => { if (/^\d{4}-\d{2}-\d{2}$/.test(ir.value)) { diaSel = ir.value; recarregar(); } };
  };
  P.telas.montar.titulo = 'Montar escala';

  // ---------------- ＋ Nova escala: 1) cliente → 2) o montador (pets, dias, horários, local, quem vai, valor)
  async function novaEscala(depois) {
    const f = P.folha('＋ Nova escala', `<div class="me-passos"><span class="sel">1 · Cliente</span><span>2 · Cuidado</span><span>3 · Enviar</span></div>
      <label class="campo"><span>Para quem é?</span><input type="search" id="ne-busca" placeholder="Nome, WhatsApp, bairro ou nome do pet" autocomplete="off"></label>
      <div class="ne-lista" id="ne-lista"><p class="sub">Carregando…</p></div>
      <details class="ne-novo"><summary>＋ Cliente novo (sem cadastro ainda)</summary>
        <p class="sub" style="margin:6px 0 10px">Cria uma conta rápida no nome dele. Os pets e o resto do cadastro podem entrar depois, e ele recebe o login para acompanhar.</p>
        <div class="grade"><label class="campo"><span>Nome</span><input id="ne-nome" autocomplete="off"></label><label class="campo"><span>WhatsApp</span><input id="ne-tel" inputmode="tel" placeholder="(11) 9…"></label>
        <label class="campo"><span>Bairro (opcional)</span><input id="ne-bairro"></label><div class="msg" id="ne-msg"></div><button class="bt laranja cheio" id="ne-criar">Criar e continuar</button></div></details>`, { aoFechar: null });
    const lista = f.querySelector('#ne-lista'); let tm = null;
    const buscar = async () => { const q = f.querySelector('#ne-busca').value.trim();
      try { const l = (await P.api('GET', '/admin/clientes' + (q ? '?busca=' + encodeURIComponent(q) : ''))).filter((c) => c.status !== 'bloqueado').slice(0, 30);
        // (v5.8.28) cartão bonito: foto redonda (do cliente ou do 1º pet), pets com foto e espécie, bairro, cuidado ativo e WhatsApp num toque
        const fotoCli = (c) => { const p1 = (c.pets || []).find((p) => p.foto); return c.foto ? `<img src="${P.img(c.foto)}" alt="" loading="lazy">` : p1 ? `<img src="${P.img(p1.foto)}" alt="" loading="lazy">` : `<b>${esc((String(c.nome || '?').trim()[0] || '?').toUpperCase())}</b>`; };
        const petMini = (p) => `<span class="ne-pet">${p.foto ? `<img src="${P.img(p.foto)}" alt="" loading="lazy">` : `<i>${p.especie === 'gato' ? '🐱' : '🐶'}</i>`}${esc(p.nome)}</span>`;
        lista.innerHTML = l.length ? l.map((c) => `<div class="ne-cli" data-cli="${c.id}" role="button" tabindex="0"><span class="ne-foto">${fotoCli(c)}</span><span class="ne-txt"><b>${esc(c.nome)}</b><small>📍 ${esc(c.bairro || 'sem endereço ainda')}${c.ativos ? ` · <em>🗓️ ${c.ativos} cuidado${c.ativos > 1 ? 's' : ''} ativo${c.ativos > 1 ? 's' : ''}</em>` : ''}</small><span class="ne-pets">${(c.pets || []).length ? (c.pets || []).slice(0, 4).map(petMini).join('') : '<small>sem pets cadastrados ainda</small>'}</span></span>
          ${c.telefone ? `<a class="ne-zap" href="${P.zap(c.telefone)}" target="_blank" rel="noopener" aria-label="Chamar ${esc(c.nome)} no WhatsApp" data-zap>💬</a>` : ''}<i class="ne-seta" aria-hidden="true">›</i></div>`).join('')
          : '<p class="sub">Ninguém com esse nome. Use "Cliente novo" logo abaixo.</p>'; } catch (e) { lista.innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; } };
    f.querySelector('#ne-busca').oninput = () => { clearTimeout(tm); tm = setTimeout(buscar, 250); }; buscar();
    const seguir = async (id) => { const d = await P.api('GET', '/admin/clientes/' + id); f.fechar(); setTimeout(() => P.montarCuidado(d, null, depois, { passos: true }), 350); };
    lista.onclick = (ev) => { if (ev.target.closest('[data-zap]')) return; const b = ev.target.closest('[data-cli]'); if (b) seguir(Number(b.dataset.cli)).catch((e) => P.toast(e.message)); };
    lista.onkeydown = (ev) => { if (ev.key === 'Enter') { const b = ev.target.closest('[data-cli]'); if (b) seguir(Number(b.dataset.cli)).catch((e) => P.toast(e.message)); } };
    f.querySelector('#ne-criar').onclick = async () => { const m = f.querySelector('#ne-msg'); m.className = 'msg'; m.textContent = 'Criando…';
      try { const r = await P.api('POST', '/admin/clientes', { nome: f.querySelector('#ne-nome').value, telefone: f.querySelector('#ne-tel').value, bairro: f.querySelector('#ne-bairro').value }); P.toast(`Cliente criado · login ${r.login}`, 5000); seguir(r.id); }
      catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
  }

  // ---------------- (v5.8.33) 🔁 pedido de outro horário feito pelo cliente no site
  async function respPedido(id, acao, depois, bt) {
    let corpo = {};
    if (acao === 'recusar') { const mot = prompt('Por que não dá? (o cliente recebe este recado)', 'Não temos esse horário livre.'); if (mot == null) return; corpo.motivo = mot; }
    bt.disabled = true;
    const ir = async (forcar) => { try { await P.api('POST', `/admin/escala/pedidos-horario/${id}/${acao}`, { ...corpo, forcar }); P.toast(acao === 'aceitar' ? '✅ Horário mudado. O cliente e quem vai receberam o aviso.' : 'Pedido recusado. O cliente recebeu o recado.', 5000); depois(); }
      catch (e) { if (/cruzando na escala/.test(e.message) && !forcar) { if (await P.confirmar(e.message + '\n\nMudar mesmo assim?', 'Mudar mesmo assim')) return ir(true); } else P.toast(e.message, 6000); bt.disabled = false; } };
    ir(false);
  }
  // ---------------- (v5.8.33) 🔎 escalas de um cliente: tudo o que está marcado, ✏️ um por um ou mudar vários de uma vez
  async function escalasCliente(cid, depois) {
    const eq = await carregarEquipe();
    const f = P.folha('🔎 Escalas de um cliente', '<div id="ec-raiz"><p class="sub">Carregando…</p></div>', { aoFechar: depois });
    const raiz = f.querySelector('#ec-raiz');
    const escolher = () => {
      raiz.innerHTML = `<label class="campo"><span>De qual cliente?</span><input type="search" id="ec-busca" placeholder="Nome, WhatsApp, bairro ou nome do pet" autocomplete="off"></label><div class="ne-lista" id="ec-lista"><p class="sub">Carregando…</p></div>`;
      const lista = raiz.querySelector('#ec-lista'); let tm = null;
      const buscar = async () => { const q = raiz.querySelector('#ec-busca').value.trim();
        try { const l = (await P.api('GET', '/admin/clientes' + (q ? '?busca=' + encodeURIComponent(q) : ''))).filter((c) => c.status !== 'bloqueado').slice(0, 30);
          lista.innerHTML = l.length ? l.map((c) => `<div class="ne-cli" data-ec="${c.id}" role="button" tabindex="0"><span class="ne-foto">${c.foto ? `<img src="${P.img(c.foto)}" alt="">` : `<b>${esc((String(c.nome || '?').trim()[0] || '?').toUpperCase())}</b>`}</span><span class="ne-txt"><b>${esc(c.nome)}</b><small>📍 ${esc(c.bairro || 'sem endereço')}${c.ativos ? ` · 🗓️ ${c.ativos} cuidado${c.ativos > 1 ? 's' : ''}` : ''}</small></span><i class="ne-seta" aria-hidden="true">›</i></div>`).join('') : '<p class="sub">Ninguém com esse nome.</p>'; }
        catch (e) { lista.innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; } };
      raiz.querySelector('#ec-busca').oninput = () => { clearTimeout(tm); tm = setTimeout(buscar, 250); }; buscar();
      lista.onclick = (ev) => { const b = ev.target.closest('[data-ec]'); if (b) mostrar(Number(b.dataset.ec)); };
      lista.onkeydown = (ev) => { if (ev.key === 'Enter') { const b = ev.target.closest('[data-ec]'); if (b) mostrar(Number(b.dataset.ec)); } };
    };
    const mostrar = async (id) => {
      raiz.innerHTML = '<p class="sub">Carregando…</p>';
      let d; try { d = await P.api('GET', '/admin/escala/cliente/' + id); } catch (e) { raiz.innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; return; }
      const l = d.visitas; const dias = [...new Set(l.map((v) => v.data))];
      const ops = (vazio) => `<option value="">${vazio}</option><option value="0">— Ninguém —</option>` + eq.map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join('');
      raiz.innerHTML = `<div class="ec-cab"><button type="button" class="bt peq claro" data-ec-voltar>‹ Outro cliente</button><b>${esc(d.cliente.nome)}</b></div>
        ${l.length ? `<p class="sub">${l.length} horário${l.length > 1 ? 's' : ''} marcado${l.length > 1 ? 's' : ''} de hoje em diante. Toque em ✏️ para mudar um só, ou marque vários e mude todos de uma vez.</p>
        <label class="ec-todos"><input type="checkbox" id="ec-todos"> Marcar todos</label>
        <div class="ec-lista">${dias.map((dd) => { const d0 = new Date(dd + 'T12:00:00Z'); return `<div class="ec-dia"><span class="ec-data"><b>${d0.getUTCDate()}</b><small>${SEM[d0.getUTCDay()]}</small><small>${MES[d0.getUTCMonth()]}</small></span><div class="ec-hs">${l.filter((v) => v.data === dd).map((v) => { const a = mins(v.horario), z = a + (Number(v.duracao_min) || 60);
          return `<div class="ec-h"><label class="ec-marca"><input type="checkbox" data-ec-id="${v.id}"><b>${hh(a)}–${hh(z)}</b><small>${v.cuidador ? esc(nome1(v.cuidador)) + (v.cuidador2 ? ' + ' + esc(nome1(v.cuidador2)) : '') : '<em>sem ninguém</em>'}${v.pedido ? ` · 🔁 pediu ${P.dataBR(v.pedido.data).slice(0, 5)} às ${esc(v.pedido.horario)}` : ''}</small></label><button type="button" class="bt peq claro" data-ec-ed="${v.id}">✏️</button></div>`; }).join('')}</div></div>`; }).join('')}</div>
        <div class="mc-bloco ec-lote"><b>✏️ Mudar os marcados</b><small class="sub">Deixe em branco o que não muda.</small>
          <div class="grade g2"><label class="campo"><span>Nova hora de chegada</span><input type="time" id="ec-hora" step="900"></label><label class="campo"><span>Quantas horas</span><select id="ec-dur"><option value="">Não muda</option>${[0.5, 1, 1.5, 2, 3, 4, 6, 8, 12].map((x) => `<option value="${x}">${String(x).replace('.', ',')}h</option>`).join('')}</select></label></div>
          <div class="grade g2"><label class="campo"><span>Quem vai</span><select id="ec-c1">${ops('Não muda')}</select></label><label class="campo"><span>Junto</span><select id="ec-c2">${ops('Não muda')}</select></label></div>
          <div class="msg" id="ec-msg"></div><button type="button" class="bt laranja cheio" id="ec-aplicar">Mudar os marcados e avisar</button></div>`
        : '<p class="sub">Nada marcado de hoje em diante para este cliente. Para montar, use ＋ Nova escala.</p>'}`;
      raiz.querySelector('[data-ec-voltar]').onclick = escolher;
      const todos = raiz.querySelector('#ec-todos'); if (todos) todos.onchange = () => raiz.querySelectorAll('[data-ec-id]').forEach((c) => { c.checked = todos.checked; });
      raiz.onclick = async (ev) => {
        const ed = ev.target.closest('[data-ec-ed]'); if (ed) { const v = l.find((x) => x.id === Number(ed.dataset.ecEd)); const vv = await P.api('GET', '/admin/visitas/' + v.id).catch(() => null); if (vv) { f.fechar(); setTimeout(() => editar(vv, eq, () => escalasCliente(id, depois)), 350); } return; }
        if (ev.target.id !== 'ec-aplicar') return;
        const ids = [...raiz.querySelectorAll('[data-ec-id]:checked')].map((c) => Number(c.dataset.ecId)); const m = raiz.querySelector('#ec-msg');
        if (!ids.length) { m.className = 'msg erro'; m.textContent = 'Marque os horários que vão mudar.'; return; }
        const corpo = { ids }; const hv = raiz.querySelector('#ec-hora').value, dv = raiz.querySelector('#ec-dur').value, c1 = raiz.querySelector('#ec-c1').value, c2 = raiz.querySelector('#ec-c2').value;
        if (hv) corpo.horario = hv; if (dv) corpo.horas = dv; if (c1 !== '') corpo.cuidador_id = c1 === '0' ? null : Number(c1); if (c2 !== '') corpo.cuidador2_id = c2 === '0' ? null : Number(c2);
        if (Object.keys(corpo).length < 2) { m.className = 'msg erro'; m.textContent = 'Escolha o que vai mudar (hora, horas ou quem vai).'; return; }
        if (!(await P.confirmar(`Mudar ${ids.length} horário${ids.length > 1 ? 's' : ''} de ${d.cliente.nome}? O cliente recebe um aviso só e quem vai recebe o resumo.`, 'Mudar e avisar'))) return;
        const enviar = async (forcar) => { m.className = 'msg'; m.textContent = 'Mudando…';
          try { const r = await P.api('POST', '/admin/escala/lote', { ...corpo, forcar }); P.toast(`✅ ${r.mudados} horário${r.mudados > 1 ? 's' : ''} mudado${r.mudados > 1 ? 's' : ''}. Avisos enviados.`, 5000); mostrar(id); }
          catch (e) { if (/cruzando na escala/.test(e.message) && !forcar) { m.textContent = ''; if (await P.confirmar(e.message + '\n\nMudar mesmo assim?', 'Mudar mesmo assim')) return enviar(true); return; } m.className = 'msg erro'; m.textContent = e.message; } };
        enviar(false);
      };
    };
    if (cid) mostrar(cid); else escolher();
  }
  P.escalasCliente = escalasCliente;
  // (v5.8.33) ✏️ abrir o editor de um horário de qualquer tela (visita, Escalas de hoje, cliente)
  P.editarEscala = async (id, depois) => { try { const [v, eq] = await Promise.all([P.api('GET', '/admin/visitas/' + id), carregarEquipe()]); editar(v, eq, depois || (() => P.rotear && P.rotear())); } catch (e) { P.toast(e.message); } };

  // ---------------- ✏️ editar um horário (e acertar o ponto)
  function editar(v, eq, depois) {
    const ops = (sel, vazio) => `<option value="">${vazio}</option>` + eq.map((e) => `<option value="${e.id}" ${Number(sel) === e.id ? 'selected' : ''}>${esc(e.nome)}${e.papel === 'dono' ? ' (TuTu)' : ''}</option>`).join('');
    const dur = Number(v.duracao_min) || 60; const durs = [0.5, 1, 1.5, 2, 3, 4, 6, 8, 12]; if (!durs.includes(dur / 60)) durs.push(dur / 60);
    const lugarCli = [v.rua, v.numero, v.bairro].filter(Boolean).join(', ');
    const f = P.folha(`✏️ ${v.cliente}`, `<form class="grade me-ed" id="me-ed">
      <div class="mc-bloco"><b>🗓️ Quando</b><div class="grade g2"><label class="campo"><span>Dia</span><input type="date" id="ed-data" value="${v.data}"></label><label class="campo"><span>Chegada</span><input type="time" id="ed-hora" value="${hm(v.horario)}" step="900"></label></div>
        <label class="campo"><span>Horas</span><select id="ed-dur">${durs.sort((a, b) => a - b).map((x) => `<option value="${x}" ${x * 60 === dur ? 'selected' : ''}>${String(x).replace('.', ',')}h</option>`).join('')}</select></label></div>
      <div class="mc-bloco"><b>📍 Onde</b><input type="text" id="ed-local" value="${esc(v.local || '')}" placeholder="${esc(lugarCli || 'Casa do cliente')}"><small class="sub">Vazio = casa do cliente${lugarCli ? ' (' + esc(lugarCli) + ')' : ''}.</small></div>
      <div class="mc-bloco"><b>👤 Quem vai</b><div class="grade g2"><label class="campo"><span>Atendente</span><select id="ed-c1">${ops(v.cuidador_id, '— Ninguém ainda —')}</select></label><label class="campo"><span>Junto</span><select id="ed-c2">${ops(v.cuidador2_id, '— Ninguém —')}</select></label></div></div>
      <div class="mc-bloco me-ponto-ed"><b>⏱️ Ponto</b><small class="sub">Chegou e não conseguiu bater o ponto (sem internet, celular sem bateria…)? Coloque o horário aqui. Fica marcado como "acertado pelo Administrador".</small>
        <div class="grade g2"><label class="campo"><span>Chegou às</span><input type="time" id="ed-ent" value="${horaSP(v.checkin_em)}"></label><label class="campo"><span>Saiu às</span><input type="time" id="ed-sai" value="${horaSP(v.checkout_em)}"></label></div>
        <label class="campo"><span>Motivo</span><select id="ed-mot"><option>sem internet no local</option><option>celular sem bateria</option><option>esqueceu de bater o ponto</option><option>o app não abriu</option><option>outro motivo</option></select></label>
        ${v.ponto_obs ? `<small class="sub">${esc(v.ponto_obs)}</small>` : ''}</div>
      <div class="mc-bloco"><b>Situação</b><div class="chips">${[['agendada', 'Agendada'], ['feita', 'Feita'], ['dispensada', '🙅 Cliente dispensou'], ['falta', 'Faltou']].map(([k, n]) => `<label class="chip"><input type="radio" name="ed-st" value="${k}" ${(v.status === k || (k === 'agendada' && v.status === 'em_andamento')) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
      <small class="sub" style="margin-top:-6px">"Cliente dispensou" = ele pediu para a equipe não ir nesse horário. Já está pago e o valor não muda.</small>
      <div class="msg" id="ed-msg"></div><button class="bt laranja cheio">Salvar e avisar</button><button type="button" class="bt borda cheio perigo" id="ed-cancel">Cancelar este horário</button></form>`, { aoFechar: depois });
    const $ = (q) => f.querySelector(q);
    const enviar = async (corpo, forcar) => { const m = $('#ed-msg'); m.className = 'msg'; m.textContent = 'Salvando…';
      try { await P.api('PUT', '/admin/escala/visitas/' + v.id, { ...corpo, forcar }); P.toast('✅ Escala atualizada e avisos enviados'); f.fechar(); }
      catch (e) { if (/cruzando na escala/.test(e.message) && !forcar) { m.textContent = ''; if (await P.confirmar(e.message + '\n\nSalvar mesmo assim?', 'Salvar mesmo assim')) return enviar(corpo, true); return; } m.className = 'msg erro'; m.textContent = e.message; } };
    $('#me-ed').onsubmit = (ev) => { ev.preventDefault();
      const corpo = {}; const pega = (k, val, atual) => { if (String(val ?? '') !== String(atual ?? '')) corpo[k] = val; };
      pega('data', $('#ed-data').value, v.data); pega('horario', $('#ed-hora').value, hm(v.horario)); pega('horas', $('#ed-dur').value, String(dur / 60));
      pega('local', $('#ed-local').value.trim(), v.local || ''); pega('cuidador_id', $('#ed-c1').value ? Number($('#ed-c1').value) : null, v.cuidador_id || null); pega('cuidador2_id', $('#ed-c2').value ? Number($('#ed-c2').value) : null, v.cuidador2_id || null);
      const en = $('#ed-ent').value, sa = $('#ed-sai').value; if (en !== horaSP(v.checkin_em) || sa !== horaSP(v.checkout_em)) { corpo.entrada = en; corpo.saida = sa; corpo.motivo = $('#ed-mot').value; }
      const st = f.querySelector('[name=ed-st]:checked'); if (st && !('entrada' in corpo) && st.value !== (v.status === 'em_andamento' ? 'agendada' : v.status)) corpo.status = st.value;
      if (!Object.keys(corpo).length) { f.fechar(); return; } enviar(corpo, false); };
    $('#ed-cancel').onclick = async () => { if (await P.confirmar(`Cancelar o horário de ${P.dataBR(v.data)} às ${hm(v.horario)}? O cliente e quem ia atender recebem o aviso.`, 'Cancelar horário', true)) enviar({ status: 'cancelada' }, true); };
  }

  // ====================================================================
  // (v5.8.18) 📚 ESCALAS FEITAS — o histórico
  //  O que terminou sai da frente de quem trabalha e fica aqui: fotos, recado, rotina e o ponto (chegou / saiu).
  //  Perfil de trabalho vê o dele; o Administrador vê o de todo mundo, com filtro por pessoa.
  // ====================================================================
  const ROT_ST = { feita: ['feita', 'Feita ✓'], dispensada: ['dispensada', 'Cliente dispensou'], falta: ['falta', 'Não aconteceu'] };
  const diaTitulo = (iso) => { const hoje = P.hoje(); if (iso === hoje) return 'Hoje'; if (iso === P.somaDias(hoje, -1)) return 'Ontem'; const d = new Date(iso + 'T12:00:00Z'); return `${SEM[d.getUTCDay()]}, ${d.getUTCDate()} de ${MES[d.getUTCMonth()]}${iso.slice(0, 4) !== hoje.slice(0, 4) ? ' de ' + iso.slice(0, 4) : ''}`; };
  let hQuem = '', hBusca = '';
  P.telas.feitas = async function (el) {
    const adm = ehAdmin(); const eq = adm ? await carregarEquipe() : [];
    el.innerHTML = `<div class="hf"><section class="hf-topo"><div><h2>Escalas feitas</h2><p>${adm ? 'Tudo o que a equipe já concluiu, com fotos, recado e ponto.' : 'O que você já concluiu sai da frente e fica guardado aqui, com fotos e recado.'}</p></div></section>
      <input type="search" id="hf-busca" class="hf-busca" placeholder="Buscar cliente ou pet" value="${esc(hBusca)}">
      ${adm ? `<div class="chips me-quem">${[['', 'Todos'], ...eq.map((e) => [String(e.id), nome1(e.nome)])].map(([k, n]) => `<button class="chip-bt ${hQuem === k ? 'sel' : ''}" data-hq="${k}">${esc(n)}</button>`).join('')}</div>` : ''}
      <div id="hf-lista"><p class="sub">Carregando…</p></div></div>`;
    const lista = el.querySelector('#hf-lista'); let itens = []; let proximo = null;
    const card = (v) => { const [st, stN] = ROT_ST[v.status] || [v.status, v.status]; const a = mins(v.horario), z = a + (Number(v.duracao_min) || 60);
      const pets = (v.pets || []).map((p) => (p.especie === 'gato' ? '🐱 ' : '🐶 ') + esc(p.nome)).join(' · ');
      const podeEd = v.status === 'feita' && !(P.eu && P.eu.papel === 'freelancer');   // (v5.8.21) ✏️ corrigir direto da lista
      return `<div class="hf-linha">${podeEd ? `<button type="button" class="hf-ed" data-hf-ed="${v.id}" aria-label="Corrigir a entrada e a saída de ${esc(v.cliente)}">✏️ Horário</button>` : ''}<button class="hf-item st-${st}" data-hf="${v.id}"><span class="hf-capa">${v.capa ? `<img src="${P.img(v.capa)}" alt="" loading="lazy">` : `<i>${((v.pets || [])[0] || {}).especie === 'gato' ? '🐱' : '🐶'}</i>`}${v.midias ? `<em>📷 ${v.midias}</em>` : ''}</span>
        <span class="hf-meio"><b>${esc(v.cliente)}</b>${pets ? `<small>${pets}</small>` : ''}<small>${hh(a)}–${hh(z)}${adm && v.cuidador ? ' · ' + esc(nome1(v.cuidador)) + (v.cuidador2 ? ' + ' + esc(nome1(v.cuidador2)) : '') : ''}</small>
          ${v.entrada || v.saida ? `<small>🟢 ${v.entrada || '—'} · 🔴 ${v.saida || '—'}${v.ponto_ajustado ? ' · <em>acertado</em>' : ''}</small>` : ''}${v.recado ? `<small class="hf-rec">“${esc(String(v.recado).slice(0, 90))}${String(v.recado).length > 90 ? '…' : ''}”</small>` : ''}</span>
        <span class="me-st">${stN}</span></button></div>`; };
    const desenhar = () => { if (!itens.length) { lista.innerHTML = `<div class="me-vazio"><b>${hBusca ? 'Nada encontrado.' : 'Nenhuma escala concluída ainda.'}</b><p>${hBusca ? 'Tente outro nome.' : 'Quando uma visita termina (ponto de saída), ela vem para cá.'}</p></div>`; return; }
      const g = {}; itens.forEach((v) => (g[v.data] = g[v.data] || []).push(v));
      lista.innerHTML = Object.keys(g).sort().reverse().map((d) => `<section class="hf-dia"><h3>${diaTitulo(d)} <small>${g[d].length}</small></h3>${g[d].map(card).join('')}</section>`).join('') + (proximo ? '<button class="bt claro cheio" id="hf-mais">Ver mais antigas</button>' : ''); };
    const carregar = async (antes) => { const q = new URLSearchParams(); if (hQuem) q.set('quem', hQuem); if (hBusca) q.set('busca', hBusca); if (antes) q.set('antes', antes);
      const r = await P.api('GET', '/admin/escala/feitas?' + q); if (!el.isConnected) return; itens = antes ? itens.concat(r.itens) : r.itens; proximo = r.proximo; desenhar(); };
    await carregar();
    let tm = null; el.querySelector('#hf-busca').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { hBusca = e.target.value.trim(); carregar().catch((x) => P.toast(x.message)); }, 300); };
    el.onclick = (ev) => { const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.hq !== undefined) { hQuem = t.dataset.hq; return P.telas.feitas(el); }
      if (t.id === 'hf-mais') return carregar(proximo).catch((x) => P.toast(x.message));
      if (t.dataset.hfEd) { const v = itens.find((x) => String(x.id) === t.dataset.hfEd); if (v) P.corrigirPonto(v, () => { if (el.isConnected) carregar().catch(() => {}); }); return; }
      if (t.dataset.hf) abrirFeita(Number(t.dataset.hf)).catch((x) => P.toast(x.message)); };
  };
  P.telas.feitas.titulo = 'Escalas feitas';
  async function abrirFeita(id) {
    const r = await P.api('GET', '/admin/visita/' + id); const v = r.visita, c = r.cliente || {}; const d = r.diario; const midias = (d && d.midias || []).filter((m) => m.status === 'pronto');
    const [st, stN] = ROT_ST[v.status] || [v.status, v.status]; const a = mins(v.horario), z = a + (Number(v.duracao_min) || 60);
    const rot = r.rotina || []; const feitos = rot.filter((x) => x.ok);
    const podeCorrigir = v.status === 'feita' && (ehAdmin() || P.eu && P.eu.papel !== 'freelancer');
    const fh = P.folha(`${c.nome || 'Visita'} · ${P.dataBR(v.data)}`, `<div class="hf-det">${podeCorrigir ? '<button type="button" class="bt peq claro" data-hf-corrigir style="justify-self:start">✏️ Corrigir chegada/saída</button>' : ''}
      <div class="hf-cab st-${st}"><div><b>${hh(a)}–${hh(z)}</b><small>${esc((r.pets || []).map((p) => p.nome).join(', ') || 'sem pets cadastrados')}</small></div><span class="me-st">${stN}</span></div>
      <div class="dados">${[['Quem foi', [v.cuidador, v.cuidador2].filter(Boolean).map(nome1).join(' + ') || '—'], ['Chegou', horaSP(v.checkin_em) || '—'], ['Saiu', horaSP(v.checkout_em) || '—'], ['Local', v.local || [c.rua, c.numero, c.bairro].filter(Boolean).join(', ') || '—']]
        .map(([k, x]) => `<div class="linha-dado"><span>${k}</span><b>${esc(x)}</b></div>`).join('')}</div>
      ${v.ponto_obs ? `<p class="sub">ℹ️ ${esc(v.ponto_obs)}</p>` : ''}
      ${rot.length ? `<h3>O que foi feito <small class="sub">${feitos.length}/${rot.length}</small></h3><ul class="hf-rot">${rot.map((x) => `<li class="${x.ok ? 'ok' : ''}">${x.ok ? '✅' : '⬜'} ${esc(x.t)}</li>`).join('')}</ul>` : ''}
      ${d && d.texto ? `<h3>Recado para o cliente</h3><p class="hf-recado">${esc(d.texto)}</p>` : ''}
      <h3>Fotos e vídeos ${midias.length ? `<small class="sub">${midias.length}</small>` : ''}</h3>
      ${midias.length ? `<div class="hf-fotos">${midias.map((m) => m.tipo === 'video' ? `<video controls preload="none" playsinline ${m.capa_id ? `poster="${P.img(m.capa_id)}"` : ''} src="${P.img(m.arquivo_id)}"></video>` : `<a href="${P.img(m.arquivo_id)}" target="_blank" rel="noopener"><img src="${P.img(m.arquivo_id)}" alt="" loading="lazy"></a>`).join('')}</div>
        ${d.expira_em ? `<small class="sub">As fotos e vídeos ficam guardados até ${P.dataBR(String(d.expira_em).slice(0, 10))}.</small>` : ''}` : `<p class="sub">${v.status === 'dispensada' ? 'Horário dispensado pelo cliente: ninguém precisou ir.' : 'Nenhuma foto nesta visita.'}</p>`}
    </div>`);
    const bc = fh.querySelector('[data-hf-corrigir]'); if (bc) bc.onclick = () => { fh.fechar(); setTimeout(() => P.corrigirPonto({ ...v, cliente: c.nome }, () => { const t = document.getElementById('tela'); if (t && location.hash.startsWith('#/feitas')) P.telas.feitas(t); }), 350); };
  }

  // ====================================================================
  // (v5.8.20) ⏱️ CORRIGIR O PONTO (chegada e saída) — Administrador, TuTu e CARINA
  // ====================================================================
  P.corrigirPonto = function (v, depois) {
    const en = horaSP(v.checkin_em) || v.entrada || '', sa = horaSP(v.checkout_em) || v.saida || '';
    const f = P.folha('⏱️ Corrigir o horário', `<form class="grade cp-form" id="cp-f">
      <p class="sub" style="margin:0">${esc(v.cliente || '')} · ${P.dataBR(v.data)} · marcado às ${esc(hm(v.horario))}</p>
      <div class="grade g2"><label class="campo"><span>🟢 Chegou às</span><input type="time" id="cp-en" value="${en}" required></label><label class="campo"><span>🔴 Saiu às</span><input type="time" id="cp-sa" value="${sa}"></label></div>
      <label class="campo"><span>Anotação <small>(opcional · só o Administrador vê, o cliente não vê)</small></span><input type="text" id="cp-mot" maxlength="120" placeholder="Ex.: bati o ponto na hora errada"></label>
      <div class="msg" id="cp-msg"></div><button class="bt laranja cheio">Salvar o horário</button>
      <small class="sub">Deixe "Saiu às" vazio se ainda está na casa. O cliente vê só o horário certo, sem a anotação.</small></form>`, { aoFechar: depois });
    f.querySelector('#cp-f').onsubmit = async (ev) => { ev.preventDefault(); const m = f.querySelector('#cp-msg'); m.className = 'msg'; m.textContent = 'Salvando…';
      try { await P.api('PUT', `/admin/escala/visitas/${v.id}/ponto`, { entrada: f.querySelector('#cp-en').value, saida: f.querySelector('#cp-sa').value, motivo: f.querySelector('#cp-mot').value });
        P.toast('✅ Horário corrigido'); f.fechar(); }
      catch (e) { m.className = 'msg erro'; m.textContent = /endereço não encontrado/i.test(e.message) ? 'O servidor ainda está terminando de atualizar. Espere 2 a 3 minutos e toque em Salvar de novo.' : e.message; } };
  };


  // ====================================================================
  // (v5.8.20) 📅 AGENDA COMPLETA de um cuidado: cada dia, horário, quem vai, chegada e saída — toque para ajustar
  // ====================================================================
  const ST_AG = { agendada: ['🗓️', 'Marcado'], em_andamento: ['🟢', 'Na casa agora'], feita: ['✅', 'Feito'], dispensada: ['🙅', 'Cliente dispensou'], falta: ['⚠️', 'Não foi'], cancelada: ['✖️', 'Cancelado'] };
  P.agendaCompleta = async function (kid, box, modo) {
    box.innerHTML = '<p class="sub">Carregando os dias…</p>';
    let r; try { r = await P.api('GET', `/admin/contratos/${kid}/agenda`); } catch (e) { box.innerHTML = `<p class="sub">${esc(e.message)}</p>`; return; }
    const l = r.visitas || []; const dias = [...new Set(l.map((v) => v.data))]; const hoje = P.hoje();
    const feitas = l.filter((v) => v.status === 'feita').length, ativos = l.filter((v) => !['cancelada', 'dispensada'].includes(v.status)).length;
    box.innerHTML = `<div class="ag-comp"><div class="ag-topo"><b>📅 Agenda completa</b><small>${dias.length} dia${dias.length === 1 ? '' : 's'} · ${ativos} horário${ativos === 1 ? '' : 's'} · ${feitas} feito${feitas === 1 ? '' : 's'}</small></div>
      ${l.length ? dias.map((d) => { const dd = new Date(d + 'T12:00:00Z'); return `<div class="ag-dia ${d === hoje ? 'hoje' : d < hoje ? 'passou' : ''}"><div class="ag-data"><b>${dd.getUTCDate()}</b><small>${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][dd.getUTCDay()]} ${String(dd.getUTCMonth() + 1).padStart(2, '0')}</small></div><div class="ag-hs">${l.filter((v) => v.data === d).map((v) => {
          const [ic, nm] = ST_AG[v.status] || ['•', v.status]; const a = mins(v.horario), z = a + (Number(v.duracao_min) || 60);
          const ponto = v.checkin_em ? `chegou ${horaSP(v.checkin_em)}${v.checkout_em ? ' · saiu ' + horaSP(v.checkout_em) : ''}${v.ponto_ajustado ? ' ✏️' : ''}` : '';
          return `<button type="button" class="ag-h st-${v.status}" data-agv="${v.id}" data-agd="${v.data}"><span class="ag-hora">${hh(a)}–${hh(z)}</span><span class="ag-info">${ic} ${nm}${[v.cuidador, v.cuidador2].filter(Boolean).length ? ' · ' + esc([v.cuidador, v.cuidador2].filter(Boolean).join(' + ')) : ' · sem ninguém'}${ponto ? `<small>${esc(ponto)}</small>` : ''}</span><i aria-hidden="true">✏️</i></button>`; }).join('')}</div></div>`; }).join('') : '<p class="sub">Nenhum dia marcado neste cuidado.</p>'}
      <small class="sub">Toque num horário para ajustar o dia, a hora, quem vai, ou corrigir a chegada e a saída.</small></div>`;
    box.onclick = async (ev) => { const b = ev.target.closest('[data-agv]'); if (!b) return; const v = l.find((x) => x.id === Number(b.dataset.agv)); if (!v) return;
      const volta = () => P.agendaCompleta(kid, box, modo);
      if (['feita', 'em_andamento'].includes(v.status)) return P.corrigirPonto({ ...v, cliente: (r.contrato || {}).cliente }, volta);
      if (!ehAdmin()) return P.toast('Para mudar dia, hora ou quem vai, peça ao Administrador.');
      if (['cancelada'].includes(v.status)) return P.toast('Este horário foi cancelado.');
      try { const [lista, eq] = await Promise.all([P.api('GET', `/admin/visitas?de=${v.data}&ate=${v.data}`), carregarEquipe()]); const x = (Array.isArray(lista) ? lista : lista.visitas || []).find((y) => y.id === v.id);
        if (!x) return P.toast('Não achei este horário.'); editar(x, eq, volta); } catch (e) { P.toast(e.message); } };
  };
})();
