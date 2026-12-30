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
  function ajustarMenu() {
    if (!Array.isArray(P.MENU)) return;
    if (!ehAdmin()) { P.MENU = P.MENU.filter((m) => m.k !== 'montar'); return; }
    P.MENU = P.MENU.filter((m) => !['agenda', 'visitas'].includes(m.k));
    if (!P.MENU.some((m) => m.k === 'montar')) P.MENU.splice(1, 0, { k: 'montar', n: 'Montar escala', i: 'montar', base: true, cor: '#FFD9B8' });
    const e = P.MENU.find((m) => m.k === 'escala'); if (e && (!e.n0 || e.n0 === 'Escala')) { e.n = 'Horários do site'; e.n0 = 'Horários do site'; }
  }
  const aplicarModoOrig = P.aplicarModo;
  if (aplicarModoOrig) P.aplicarModo = function () { const r = aplicarModoOrig.apply(this, arguments); ajustarMenu(); return r; };
  const desenharOrig = P.desenharMenus;
  if (desenharOrig) P.desenharMenus = function () { ajustarMenu(); return desenharOrig.apply(this, arguments); };
  // links antigos (Início › Próximos dias, atalhos) para a agenda ou as visitas: no Administrador abrem a escala
  for (const k of ['agenda', 'visitas']) { const orig = P.telas[k]; if (!orig) continue;
    const novo = function (el) { if (ehAdmin()) { location.replace('#/montar'); return; } return orig.apply(this, arguments); }; novo.titulo = orig.titulo; P.telas[k] = novo; }

  // ---------------- tela
  let diaSel = null, quemSel = 'todos', equipe = null;
  async function carregarEquipe() { if (equipe) return equipe; try { equipe = (await P.api('GET', '/admin/equipe')).filter((e) => e.ativo !== false); } catch (e) { equipe = []; } return equipe; }
  const situacao = (v) => {
    const hoje = P.hoje(); const passou = v.data < hoje || (v.data === hoje && mins(v.horario) + (Number(v.duracao_min) || 60) < (new Date().getHours() * 60 + new Date().getMinutes()));
    if (v.status === 'feita') return ['feita', 'Feita ✓'];
    if (v.status === 'falta') return ['falta', 'Faltou'];
    if (v.status === 'em_andamento') return ['agora', 'Agora'];
    if (passou && !v.checkin_em) return ['semponto', 'Sem ponto'];
    return ['agendada', 'Agendada'];
  };

  P.telas.montar = async function (el, partes) {
    if (!ehAdmin()) { el.innerHTML = P.vazio('A montagem da escala fica no perfil Administrador.'); return; }
    if (partes && /^\d{4}-\d{2}-\d{2}$/.test(partes[0] || '')) { diaSel = partes[0]; history.replaceState(history.state, '', '#/montar'); }   // #/montar/AAAA-MM-DD abre aquele dia
    diaSel = diaSel || P.hoje();
    const ini = inicioSemana(diaSel), fim = P.somaDias(ini, 6);
    const [lista, eq] = await Promise.all([P.api('GET', `/admin/visitas?de=${ini}&ate=${fim}`), carregarEquipe()]);
    const vis = lista.filter((v) => v.status !== 'cancelada');
    const doDia = vis.filter((v) => v.data === diaSel);
    const hoje = P.hoje(); const vHoje = vis.filter((v) => v.data === hoje);
    const semPonto = vis.filter((v) => situacao(v)[0] === 'semponto').length; const semNinguem = vis.filter((v) => !v.cuidador_id && v.data >= hoje).length;
    const pessoas = eq.filter((e) => vis.some((v) => v.cuidador_id === e.id || v.cuidador2_id === e.id) || e.papel !== 'freelancer');
    const filtra = (v) => quemSel === 'todos' ? true : quemSel === 'ninguem' ? !v.cuidador_id : (v.cuidador_id === Number(quemSel) || v.cuidador2_id === Number(quemSel));
    const grupos = []; const usados = new Set();
    for (const e of pessoas) { const l = doDia.filter((v) => (v.cuidador_id === e.id || v.cuidador2_id === e.id) && filtra(v)); if (l.length) { grupos.push({ e, l }); l.forEach((v) => usados.add(v.id)); } }
    const sem = doDia.filter((v) => !v.cuidador_id && filtra(v)); if (sem.length) grupos.push({ e: null, l: sem });
    const d0 = new Date(diaSel + 'T12:00:00Z');
    el.innerHTML = `<div class="me">
      <section class="me-topo"><div><h2>Montar escala</h2><p>Você monta e acerta. Quem vai atender e o cliente recebem o aviso na hora.</p></div>
        <button class="bt laranja me-nova" id="me-nova">＋ Nova escala</button></section>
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
            <span class="me-st">${stN}</span></button>`; }).join('')}</section>`).join('')
        : `<div class="me-vazio"><b>Nenhum horário neste dia.</b><p>Toque em "＋ Nova escala" para montar um cuidado.</p></div>`}
    </div>`;
    const recarregar = () => { if (el.isConnected) P.telas.montar(el).catch(() => {}); };
    P.montarDia = (d) => { diaSel = d; recarregar(); };
    el.onclick = (ev) => { const t = ev.target.closest('button'); if (!t) return;
      if (t.id === 'me-nova') return novaEscala(recarregar);
      if (t.dataset.dia) { diaSel = t.dataset.dia; return recarregar(); }
      if (t.dataset.sem) { diaSel = P.somaDias(diaSel, Number(t.dataset.sem)); return recarregar(); }
      if ('hoje' in t.dataset) { diaSel = P.hoje(); return recarregar(); }
      if (t.dataset.quem) { quemSel = t.dataset.quem; return recarregar(); }
      if (t.dataset.vis) { const v = vis.find((x) => x.id === Number(t.dataset.vis)); if (v) editar(v, eq, recarregar); } };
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
        lista.innerHTML = l.length ? l.map((c) => `<button class="ne-cli" data-cli="${c.id}">${P.ava(c.nome, c.foto, 'peq')}<span><b>${esc(c.nome)}</b><small>${(c.pets || []).map((p) => esc(p.nome)).join(', ') || 'sem pets ainda'}${c.bairro ? ' · ' + esc(c.bairro) : ''}</small></span><i>›</i></button>`).join('')
          : '<p class="sub">Ninguém com esse nome. Use "Cliente novo" logo abaixo.</p>'; } catch (e) { lista.innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; } };
    f.querySelector('#ne-busca').oninput = () => { clearTimeout(tm); tm = setTimeout(buscar, 250); }; buscar();
    const seguir = async (id) => { const d = await P.api('GET', '/admin/clientes/' + id); f.fechar(); setTimeout(() => P.montarCuidado(d, null, depois, { passos: true }), 350); };
    lista.onclick = (ev) => { const b = ev.target.closest('[data-cli]'); if (b) seguir(Number(b.dataset.cli)).catch((e) => P.toast(e.message)); };
    f.querySelector('#ne-criar').onclick = async () => { const m = f.querySelector('#ne-msg'); m.className = 'msg'; m.textContent = 'Criando…';
      try { const r = await P.api('POST', '/admin/clientes', { nome: f.querySelector('#ne-nome').value, telefone: f.querySelector('#ne-tel').value, bairro: f.querySelector('#ne-bairro').value }); P.toast(`Cliente criado · login ${r.login}`, 5000); seguir(r.id); }
      catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
  }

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
      <div class="mc-bloco"><b>Situação</b><div class="chips">${[['agendada', 'Agendada'], ['feita', 'Feita'], ['falta', 'Faltou']].map(([k, n]) => `<label class="chip"><input type="radio" name="ed-st" value="${k}" ${(v.status === k || (k === 'agendada' && v.status === 'em_andamento')) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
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
})();
