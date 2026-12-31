// ======================================================================
// Painel v4.8 — fluxo simples:
//  🐾 Visitas de hoje → uma tela só: Cheguei → o que fazer (entrada · durante · saída) → fotos e vídeos → Salvar e sair
//  ✏️ Ajustar pedido e 🏡 Montar cuidado com a simulação do valor na tela
//  🖼️ Galeria do site · 📜 Termo de uso · menu em grupos
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.ICO.visita = ic('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><circle cx="12" cy="15" r="2.2"/><path d="M9.6 12.3h.01M14.4 12.3h.01"/>');
  P.ICO.galeria = ic('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>');
  P.ICO.termo = ic('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h4"/>');
  const msg = (el, t, ok) => { if (!el) return; el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; };
  const DSEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const horaDe = (t) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
  const durTxt = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');
  const ehDono = () => !!(P.eu && P.eu.papel === 'dono');

  // ================================================================ menu em grupos
  const GRUPO = {
    inicio: 'Dia a dia', hoje: 'Dia a dia', visitas: 'Dia a dia', pedidos: 'Dia a dia', agenda: 'Dia a dia', diario: 'Dia a dia', escala: 'Dia a dia', ponto: 'Dia a dia', aovivo: 'Dia a dia', mapa: 'Dia a dia',
    clientes: 'Clientes', captacao: 'Clientes', conversas: 'Clientes', avisos: 'Clientes', avaliacoes: 'Clientes', espera: 'Clientes', patinhas: 'Clientes', termos: 'Clientes',
    financeiro: 'Dinheiro', contratos: 'Dinheiro', valores: 'Dinheiro', planos: 'Dinheiro', loja: 'Dinheiro',
    site: 'Site', galeria: 'Site', prints: 'Site', letreiro: 'Site', bairros: 'Site', qrcode: 'Site',
    equipe: 'Equipe', meuperfil: 'Equipe', rotinas: 'Equipe', rodrigues: 'Equipe',
    senhas: 'Sistema', auditoria: 'Sistema', config: 'Sistema'
  };
  const ORDEM_G = ['Dia a dia', 'Clientes', 'Dinheiro', 'Site', 'Equipe', 'Sistema', 'Mais'];
  const BASE = ['inicio', 'visitas', 'pedidos', 'agenda', 'clientes'];
  function arrumarMenu() {
    const M = P.MENU;
    if (!M.some((m) => m.k === 'visitas')) M.splice(1, 0, { k: 'visitas', n: 'Visitas', i: 'visita', cor: '#FFE3CC' });
    if (!M.some((m) => m.k === 'galeria') && M.some((m) => m.k === 'site')) M.splice(M.findIndex((m) => m.k === 'site') + 1, 0, { k: 'galeria', n: 'Galeria do site', i: 'galeria', cor: '#FFDCE2' });
    if (!M.some((m) => m.k === 'termos') && M.some((m) => m.k === 'clientes') && !(P.eu && (P.eu.papel === 'freelancer' || P.eu.perfil_restrito))) M.push({ k: 'termos', n: 'Termo de uso', i: 'termo', cor: '#E6DDFF' });
    const trabalha = !!(P.eu && (P.eu.papel === 'freelancer' || P.eu.perfil_restrito));   // (v5.8.22) TuTu, CARINA e freelancer: o Roteiro do dia fica na barra
    const base = (trabalha ? ['inicio', 'roteiro', 'visitas', 'agenda'] : BASE).filter((k) => M.some((m) => m.k === k));
    for (const m of M) m.base = base.includes(m.k);
    { const d = M.find((m) => m.k === 'diario'); if (d && M.filter((m) => m.base).length < 5) d.base = true; }   // freelancer e perfil: o Diário fica na barra
    // a barra de baixo segue a ordem: Início, Visitas, Pedidos, Agenda, Clientes (e o Diário no fim)
    const pos = (k) => { const i = base.indexOf(k); return i < 0 ? 99 : i; };
    M.sort((a, b) => (a.base && b.base ? pos(a.k) - pos(b.k) : a.base ? -1 : b.base ? 1 : 0));
  }
  arrumarMenu();
  const freelaOrig = P.modoFreela;
  if (freelaOrig) P.modoFreela = function () { const r = freelaOrig.apply(this, arguments); arrumarMenu(); if (P.desenharMenus) P.desenharMenus(); return r; };
  const bol = (n) => (n ? `<i class="bol">${n > 99 ? '99+' : n}</i>` : '');
  P.telas.mais = async (el) => {
    const grupos = {}; for (const m of P.MENU.filter((x) => !x.base)) (grupos[GRUPO[m.k] || 'Mais'] = grupos[GRUPO[m.k] || 'Mais'] || []).push(m);
    el.innerHTML = `<div class="titulo-tela"><h2>Tudo do painel</h2></div>${ORDEM_G.filter((g) => grupos[g]).map((g) => `<section class="mais-grupo"><h3>${esc(g)}</h3><div class="mais-grade">${grupos[g].map((m) => `<button data-ir="${m.k}"><span class="ic" style="background:${m.cor || '#F3E6D3'}">${P.ICO[m.i] || ''}</span>${esc(m.n)}${bol(m.bol ? (P.cont || {})[m.bol] : 0)}</button>`).join('')}</div></section>`).join('')}
      <div class="mais-grade" style="margin-top:8px"><button data-sair><span class="ic" style="background:#FBE3E0">${P.ICO.sair}</span>Sair</button></div>`;
  };
  P.telas.mais.titulo = 'Mais';
  // menu lateral (computador) também em grupos
  const desenharOrig = P.desenharMenus;
  P.desenharMenus = function () {
    desenharOrig.apply(this, arguments);
    const lado = document.getElementById('lado'); if (!lado) return; const atual = (location.hash.slice(2).split('/')[0]) || 'inicio';
    const grupos = {}; for (const m of P.MENU) (grupos[GRUPO[m.k] || 'Mais'] = grupos[GRUPO[m.k] || 'Mais'] || []).push(m);
    const cnt = (m) => (m.k === 'pedidos' ? ((P.perfilId && P.perfilId()) ? (((P.cont || {}).pedidos_por || {})[P.perfilId()] || 0) : ((P.cont || {}).pedidos || 0)) : m.bol ? ((P.cont || {})[m.bol] || 0) : 0);
    lado.innerHTML = ORDEM_G.filter((g) => grupos[g]).map((g) => `<small class="lado-grupo">${esc(g)}</small>${grupos[g].map((m) => `<button data-ir="${m.k}" class="${m.k === atual ? 'ativo' : ''}"><span class="ic">${P.ICO[m.i] || ''}</span>${esc(m.n)}${bol(cnt(m))}</button>`).join('')}`).join('')
      + `<button data-sair style="margin-top:auto"><span class="ic">${P.ICO.sair}</span>Sair</button>`;
  };

  // ================================================================ 🐾 visitas de hoje
  const ST = { agendada: ['Agendada', 'pendente'], em_andamento: ['Em andamento', 'hoje'], feita: ['Feita', 'ativo'], falta: ['Não aconteceu', 'cancelado'], cancelada: ['Cancelada', 'cancelado'], dispensada: ['Dispensado pelo cliente', 'cancelado'] };
  P.telas.visitas = async (el) => {
    const pf = P.perfilId ? P.perfilId() : null;
    const d = await P.api('GET', '/admin/ponto/hoje' + (pf ? '?perfil=' + pf : '')); if (!el.isConnected) return;
    // (v5.8.18) a frente mostra só o que falta fazer, na ordem certa (a fila do dia); o que terminou vai para "Escalas feitas"
    const todas = d.hoje || []; const lista = todas.filter((v) => v.status === 'agendada' || v.status === 'em_andamento').sort((a, b) => (a.status === 'em_andamento' ? -1 : 0) - (b.status === 'em_andamento' ? -1 : 0) || a.ini - b.ini);
    const nFeitas = todas.filter((v) => v.status === 'feita').length;
    const linha = (v) => { const s = ST[v.status] || [v.status, '']; const pct = v.rotina_total ? Math.round(v.rotina_feitos / v.rotina_total * 100) : 0;
      return `<button type="button" class="visita-card st-${v.status}" data-v="${v.id}"><span class="vc-hora"><b>${esc(v.inicio)}</b><small>${esc(String(v.termino || '').replace(/^24:/, '00:'))}</small></span>
        <span class="vc-meio"><b>${esc(v.cliente)}</b><small>${(v.pets || []).map((p) => (p.especie === 'gato' ? '🐱 ' : '🐶 ') + esc(p.nome)).join(' · ')}${v.bairro ? ' · ' + esc(v.bairro) : ''}${v.cuidador && !pf ? ' · ' + esc(String(v.cuidador).split(' ')[0]) : ''}</small>
          ${v.rotina_total ? `<span class="vc-barra"><i style="width:${pct}%"></i></span>` : ''}</span><span class="etq ${s[1]}">${v.status === 'em_andamento' ? '🟢 ' : v.status === 'feita' ? '✅ ' : ''}${s[0]}</span></button>`; };
    const prox = (d.proximas || []).filter((v) => v.data !== d.agora.data);
    el.innerHTML = `<div class="titulo-tela"><h2>Sua fila de hoje</h2><span class="sub">${lista.length ? `${lista.length} pela frente` : 'tudo feito'}</span></div>
      <p class="sub" style="margin:-4px 0 12px">Toque na visita: <b>Cheguei</b> → o que fazer → fotos e vídeos → <b>Salvar e sair</b>. O cliente recebe o Diário do pet na hora.</p>
      <div class="lista-visitas fila-dia">${lista.length ? lista.map((v, i) => (i === 0 ? '<small class="fila-prox">' + (v.status === 'em_andamento' ? '● Agora' : '▶ Próxima') + '</small>' : '') + linha(v)).join('') : P.vazio(nFeitas ? 'Tudo feito por hoje! 🎉' : 'Nenhuma visita hoje. 🐾', false)}</div>
      <a class="fila-feitas" href="#/feitas"><span>📚 Escalas feitas${nFeitas ? ` · <b>${nFeitas} hoje</b>` : ''}</span><small>fotos, recados e ponto ›</small></a>
      ${prox.length ? `<h3 style="margin:22px 0 8px">🗓️ Escala completa · próximos dias <small class="sub">${prox.length} horário${prox.length === 1 ? '' : 's'} em ${new Set(prox.map((x) => x.data)).size} dia${new Set(prox.map((x) => x.data)).size === 1 ? '' : 's'}</small></h3><div class="lista">${prox.map((v) => `<button class="item" data-v="${v.id}"><span class="ava peq" style="background:var(--mel)">${DSEM[new Date(v.data + 'T12:00:00Z').getUTCDay()]}</span><span class="meio"><b>${esc(v.cliente)}</b><small>${P.dataBR(v.data).slice(0, 5)} · ${esc(v.inicio)}–${esc(v.termino)}</small></span></button>`).join('')}</div>` : ''}`;
    el.onclick = (ev) => { const b = ev.target.closest('[data-v]'); if (b) P.abrirVisita(Number(b.dataset.v), () => { if (el.isConnected) P.telas.visitas(el); }); };
    const tm = setInterval(() => { if (!el.isConnected) return clearInterval(tm); if (!document.querySelector('.folha-fundo')) P.telas.visitas(el).catch(() => {}); }, 60000);
    const antes = P.limparTela; P.limparTela = () => { clearInterval(tm); if (antes) antes(); };
  };
  P.telas.visitas.titulo = 'Visitas de hoje';

  // ================================================================ a visita numa tela só
  const FASE = { chegada: ['🚪', 'Entrada'], durante: ['🐾', 'Durante'], saida: ['👋', 'Saída'] };
  const CHIPS = ['Comeu tudo 🍽️', 'Bebeu água 💧', 'Passeou 🦮', 'Fez as necessidades ✅', 'Brincou muito 🎾', 'Tomou o remédio 💊', 'Ganhou muito carinho 💛', 'Ficou tranquilo 😴'];
  P.abrirVisita = async function (id, depois) {
    let r = await P.api('GET', '/admin/visita/' + id);
    const v = r.visita, c = r.cliente; let rid = r.diario ? r.diario.id : null; let midias = r.diario ? r.diario.midias : []; let enviando = 0; let rotina = r.rotina || [];
    const nomes = r.pets.map((p) => p.nome); const titulo = nomes.length ? `Visita · ${nomes.join(', ')}` : 'Visita';
    const alertas = (p) => [p.mordeu && p.mordeu !== 'nao' ? '<span>⚠️ Já mordeu</span>' : '', p.remedios ? `<span class="info">💊 ${esc(p.remedios)}</span>` : '', p.alergias ? `<span>Alergia: ${esc(p.alergias)}</span>` : '', p.comportamento ? `<span class="info">${esc(p.comportamento)}</span>` : ''].join('');
    const f = P.folha(titulo, `<div class="vis" id="vis">
      <div class="cartao vis-topo"><div class="ficha-topo">${P.ava(c.nome, c.foto)}<div style="flex:1;min-width:0"><b>${esc(c.nome)}</b><div class="sub">${P.dataBR(v.data)} · ${esc(P.horaDe(v.horario))}${v.duracao_min ? ' · ' + String(v.duracao_min / 60).replace('.', ',') + 'h' : ''}${v.cuidador ? ' · ' + esc(String(v.cuidador).split(' ')[0]) : ''}${v.cuidador2 ? ' e ' + esc(String(v.cuidador2).split(' ')[0]) : ''}</div></div></div>
        <div class="vis-pets">${r.pets.map((p) => `<div class="vis-pet">${P.petArte ? `<div class="vis-pa" aria-hidden="true">${P.petArte(p, 64)}</div>` : ''}<div class="foto ${p.especie}">${P.fotoPet(p)}</div><div><b>${esc(p.nome)}</b><small class="sub">${p.especie === 'gato' ? 'Gato' : 'Cão'}${p.raca ? ' · ' + esc(p.raca) : ''}</small><div class="alertas-pet">${alertas(p)}</div>${p.racao || p.refeicoes ? `<small>🍽️ ${esc([p.racao, p.refeicoes].filter(Boolean).join(' · '))}</small>` : ''}</div></div>`).join('')}</div>
        <p style="margin:10px 0 4px">📍 ${v.local ? `<b>${esc(v.local)}</b>` : esc([c.rua, c.numero, c.complemento, c.bairro].filter(Boolean).join(', ') || 'Endereço não preenchido')}</p>${c.como_entrar ? `<p style="margin:4px 0">🔑 ${esc(c.como_entrar)}</p>` : ''}${P.wifiHtml(c)}${c.observacoes ? `<p class="sub" style="margin:4px 0">${esc(c.observacoes)}</p>` : ''}
        <div class="linha-bts" style="margin-top:8px"><a class="bt peq" href="${P.mapsLink(c)}" target="_blank" rel="noopener">${P.ICO.rota} Ir até lá</a>${c.telefone ? `<a class="bt peq verde" href="${P.zap(c.telefone, `Olá, ${String(c.nome).split(' ')[0]}! `)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${c.emergencia_tel ? `<a class="bt peq claro" href="tel:${esc(c.emergencia_tel)}">🚑 Emergência</a>` : ''}</div></div>
      <section class="cartao vis-passo" id="p1"></section>
      <section class="cartao vis-passo" id="p2"></section>
      <section class="cartao vis-passo" id="p3"></section>
      <section class="cartao vis-passo" id="p4"><div class="vis-n"><span>4</span><h3>Recado para o cliente <small class="sub">(opcional)</small></h3></div>
        <div class="chips vis-chips">${CHIPS.map((t) => `<button type="button" class="chip" data-chip="${esc(t)}"><span>${esc(t)}</span></button>`).join('')}</div>
        <textarea id="vis-txt" maxlength="1500" placeholder="Ex.: Comeu tudo, passeou e tirou um cochilo no sofá 😺">${esc((r.diario && r.diario.texto) || '')}</textarea></section>
      ${ehDono() || (P.eu && P.eu.papel !== 'freelancer' && !P.eu.perfil_restrito) ? `<details class="cartao vis-ajustar"><summary>⚙️ Remarcar ou trocar quem vai</summary><form class="grade" id="vis-aj" style="margin-top:10px"><div class="grade g2"><label class="campo"><span>Dia</span><input type="date" name="data" value="${v.data}"></label>
        <label class="campo"><span>Quem vai</span><select name="cuidador_id"><option value="">A definir</option>${(P.equipe || []).map((e) => `<option value="${e.id}" ${e.id === v.cuidador_id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select></label></div>
        <div class="linha-bts"><button class="bt peq">Salvar</button>${v.status !== 'feita' ? '<button type="button" class="bt peq claro" data-st="falta">Não aconteceu</button><button type="button" class="bt peq perigo" data-st="cancelada">Cancelar visita</button>' : ''}</div></form></details>` : ''}
      <div class="vis-rodape" id="vis-rodape"></div></div>`, { aoFechar: depois });
    const $ = (x) => f.querySelector(x);
    const temConteudo = () => midias.some((m) => m.status === 'pronto') || $('#vis-txt').value.trim();
    function passo1() {
      const p = $('#p1');
      if (v.status === 'agendada') p.innerHTML = `<div class="vis-n"><span>1</span><h3>Chegou na casa?</h3></div><button class="bt verde cheio vis-grande" id="cheguei">🟢 Cheguei<small>bate o ponto de entrada e avisa o cliente</small></button>
        <button type="button" class="bt borda cheio vis-dispensa" id="dispensou">🙅 O cliente dispensou este horário<small>ele pediu para não ir agora · já está pago, o valor não muda</small></button>`;
      else if (v.status === 'em_andamento') p.innerHTML = `<div class="vis-n feito"><span>✓</span><h3>Chegou às ${horaDe(v.checkin_em)}</h3></div><p class="sub" style="margin:0">O cliente já recebeu o aviso de chegada.</p>${P.corrigirPonto && !(P.eu && P.eu.papel === 'freelancer') ? '<button type="button" class="bt peq claro" id="corrigir-ponto" style="margin-top:8px">✏️ Corrigir horário de chegada</button>' : ''}`;
      else if (v.status === 'feita') p.innerHTML = `<div class="vis-n feito"><span>✓</span><h3>Visita concluída</h3></div><p class="sub" style="margin:0">Chegou ${horaDe(v.checkin_em)} · saiu ${horaDe(v.checkout_em)}. Dá para mandar mais fotos no diário.</p>${P.corrigirPonto && !(P.eu && P.eu.papel === 'freelancer') ? '<button type="button" class="bt peq claro" id="corrigir-ponto" style="margin-top:8px">✏️ Corrigir chegada/saída</button>' : ''}`;
      else p.innerHTML = `<div class="vis-n"><span>!</span><h3>${esc((ST[v.status] || [v.status])[0])}</h3></div>`;
      const bcp = $('#corrigir-ponto'); if (bcp) bcp.onclick = () => P.corrigirPonto({ ...v, cliente: c.nome }, async () => { try { r = await P.api('GET', '/admin/visita/' + id); Object.assign(v, r.visita); passo1(); rodape(); } catch (e) { /* ok */ } });   // (v5.8.20)
      const bd = $('#dispensou'); if (bd) bd.onclick = async () => {   // (v5.8.18)
        if (!(await P.confirmar(`O cliente pediu para não ir no horário das ${P.horaDe(v.horario)}?\n\nO horário sai da sua fila e vai para "Escalas feitas". O cliente e o Administrador recebem o aviso. O valor não muda.`, 'Sim, ele dispensou'))) return;
        try { await P.api('POST', `/admin/escala/visitas/${v.id}/dispensar`); P.toast('🙅 Horário dispensado pelo cliente. Saiu da sua fila.', 6000); f.fechar(); } catch (e) { P.toast(e.message, 7000); } };
      const b = $('#cheguei'); if (b) b.onclick = async () => { b.disabled = true; b.firstChild.textContent = 'Registrando…';
        try { const x = await P.pontoEntrada(v.id); v.status = 'em_andamento'; v.checkin_em = new Date().toISOString(); P.toast(`Ponto de entrada ${x.hora} 🟢 O cliente foi avisado.`); passo1(); passo2(); rodape(); }
        catch (e) { b.disabled = false; b.firstChild.textContent = '🟢 Cheguei'; P.toast(e.message, 7000); } };
    }
    function passo2() {
      const pode = v.status === 'em_andamento' || v.status === 'feita'; const p = $('#p2'); const feitos = rotina.filter((x) => x.ok).length;
      p.innerHTML = `<div class="vis-n ${rotina.length && feitos === rotina.length ? 'feito' : ''}"><span>${rotina.length && feitos === rotina.length ? '✓' : '2'}</span><h3>O que fazer <small class="sub">${feitos}/${rotina.length}</small></h3></div>
        ${!pode ? '<p class="sub" style="margin:0 0 8px">Toque em <b>Cheguei</b> para começar a marcar.</p>' : ''}
        ${['chegada', 'durante', 'saida'].map((fz) => { const l = rotina.filter((x) => x.fase === fz); return l.length ? `<div class="vis-fase"><small>${FASE[fz][0]} ${FASE[fz][1]}</small>${l.map((x) => `<label class="rot-item ${x.ok ? 'ok' : ''}"><input type="checkbox" data-rot="${esc(x.id)}" ${x.ok ? 'checked' : ''} ${pode ? '' : 'disabled'}><span>${esc(x.t)}${x.cliente ? ' <em>pedido do cliente</em>' : ''}</span></label>`).join('')}</div>` : ''; }).join('') || '<p class="sub">Sem itens.</p>'}
        ${pode ? `<form class="rot-add" id="rot-add"><select aria-label="Quando"><option value="durante">Durante</option><option value="chegada">Entrada</option><option value="saida">Saída</option></select><input type="text" maxlength="80" placeholder="+ Item a mais só hoje" aria-label="Item a mais"><button class="bt peq claro">Pôr</button></form>` : ''}`;
      const fa = $('#rot-add'); if (fa) fa.onsubmit = async (ev) => { ev.preventDefault(); const t = fa.querySelector('input').value.trim(); if (!t) return;
        try { const n = await P.api('POST', `/admin/visitas/${v.id}/rotina/item`, { t, fase: fa.querySelector('select').value }); rotina = n.itens; passo2(); } catch (e) { P.toast(e.message); } };
    }
    function passo3() {
      const p = $('#p3'); const proc = midias.some((m) => m.status === 'processando');
      p.innerHTML = `<div class="vis-n ${midias.length ? 'feito' : ''}"><span>${midias.length ? '✓' : '3'}</span><h3>Fotos e vídeos do dia</h3></div>
        <div class="vis-add"><label class="vis-add-bt">📷<span>Tirar foto</span><input type="file" accept="image/*" capture="environment" data-up="foto"></label>
          <label class="vis-add-bt">🎥<span>Gravar vídeo</span><input type="file" accept="video/*" capture="environment" data-up="video"></label>
          <label class="vis-add-bt">🖼️<span>Da galeria</span><input type="file" accept="image/*,video/*" multiple data-up="galeria"></label></div>
        <div class="dr-prog" id="vis-prog"></div>
        <div class="dia-midias">${midias.map((m) => `<div class="dia-m ${m.tipo} ${m.status}">${m.status === 'processando' ? '<span class="dm-proc"><i></i>Preparando vídeo…</span>' : m.status === 'erro' ? '<span class="dm-proc erro">Vídeo com erro. Envie de novo.</span>'
          : m.tipo === 'foto' ? `<img src="${P.img(m.arquivo_id)}" alt="" loading="lazy">` : `${m.capa_id ? `<img src="${P.img(m.capa_id)}" alt="" loading="lazy">` : '<span class="dm-proc">🎬</span>'}<span class="dm-play">▶ ${durTxt(m.duracao)}</span>`}
          <button type="button" class="dm-x" data-tirar-m="${m.id}" aria-label="Tirar">✕</button></div>`).join('')}</div>
        ${proc ? '<p class="sub" style="margin:6px 0 0">⏳ O vídeo fica pronto em alguns segundos.</p>' : ''}${r.video ? '' : '<p class="sub">Vídeos de até 15 MB.</p>'}`;
    }
    function rodape() {
      const ro = $('#vis-rodape');
      if (v.status === 'em_andamento') ro.innerHTML = `<button class="bt laranja cheio vis-grande" id="salvar-sair">💾 Salvar e sair<small>bate o ponto de saída e manda o Diário do pet</small></button><button class="bt claro cheio" id="so-fotos" style="margin-top:8px">📤 Mandar as fotos agora (sem sair)</button>`;
      else if (v.status === 'feita') ro.innerHTML = `<button class="bt laranja cheio" id="so-fotos">📤 Atualizar o Diário do pet</button>`;
      else ro.innerHTML = '';
      const ss = $('#salvar-sair'); if (ss) ss.onclick = salvarSair; const sf = $('#so-fotos'); if (sf) sf.onclick = () => publicar(true);
    }
    async function garantirRegistro() { if (rid) return rid; const x = await P.api('POST', `/admin/visita/${v.id}/diario`); rid = x.id; return rid; }
    async function publicar(avisar) {
      if (enviando) return P.toast('Espere terminar de enviar.');
      if (midias.some((m) => m.status === 'processando')) return P.toast('Espere o vídeo ficar pronto (alguns segundos).');
      if (!temConteudo()) { if (avisar) P.toast('Coloque uma foto, um vídeo ou um recado.'); return false; }
      const id2 = await garantirRegistro(); await P.api('PUT', '/admin/diario/' + id2, { texto: $('#vis-txt').value });
      await P.api('POST', `/admin/diario/${id2}/publicar`); if (avisar) P.toast(`Diário de ${nomes.join(' e ') || 'seu pet'} enviado ao cliente 📸`); return true;
    }
    async function salvarSair() {
      const b = $('#salvar-sair'); if (enviando) return P.toast('Espere terminar de enviar as fotos.');
      if (midias.some((m) => m.status === 'processando')) return P.toast('Espere o vídeo ficar pronto (alguns segundos).');
      const faltam = rotina.filter((x) => !x.ok).length;
      if (faltam && !(await P.confirmar(`Ainda ${faltam === 1 ? 'falta 1 item' : `faltam ${faltam} itens`} do que fazer. Sair mesmo assim?`, 'Sair assim mesmo'))) return;
      b.disabled = true;
      try {
        const saiu = await P.baterSaidaPonto(v.id); if (!saiu) { b.disabled = false; return; }
        let foi = false; try { foi = await publicar(false); } catch (e) { P.toast('Saída registrada, mas o diário não foi: ' + e.message, 8000); }
        P.toast((foi ? `Visita concluída ✅ O Diário de ${nomes.join(' e ') || 'seu pet'} já chegou para o cliente.` : 'Visita concluída ✅ O cliente foi avisado da saída.') + ' Ela foi para "Escalas feitas".', 6000);
        f.fechar();
      } catch (e) { b.disabled = false; P.toast(e.message); }
    }
    passo1(); passo2(); passo3(); rodape();
    // marcar o que fazer
    $('#p2').addEventListener('change', async (ev) => { const i = ev.target.closest('[data-rot]'); if (!i) return; i.closest('.rot-item').classList.toggle('ok', i.checked);
      try { const n = await P.api('POST', `/admin/visitas/${v.id}/rotina`, { item: i.dataset.rot, ok: i.checked }); rotina = n.itens; passo2(); } catch (e) { P.toast(e.message); i.checked = !i.checked; } });
    // recado rápido
    f.addEventListener('click', async (ev) => {
      const ch = ev.target.closest('[data-chip]'); if (ch) { const t = $('#vis-txt'); t.value = (t.value.trim() ? t.value.trim() + ' ' : '') + ch.dataset.chip; ch.classList.add('usado'); return; }
      const tm = ev.target.closest('[data-tirar-m]'); if (tm) { if (!(await P.confirmar('Tirar esta foto/vídeo?', 'Tirar', true))) return; try { await P.api('DELETE', '/admin/diario/midia/' + tm.dataset.tirarM); midias = midias.filter((m) => String(m.id) !== tm.dataset.tirarM); passo3(); } catch (e) { P.toast(e.message); } return; }
      const st = ev.target.closest('[data-st]'); if (st) { if (!(await P.confirmar(st.dataset.st === 'cancelada' ? 'Cancelar esta visita?' : 'Marcar que esta visita não aconteceu?', 'Confirmar', true))) return;
        try { await P.api('PUT', '/admin/visitas/' + v.id, { status: st.dataset.st }); P.toast('Visita atualizada.'); f.fechar(); } catch (e) { P.toast(e.message); } }
    });
    const aj = $('#vis-aj'); if (aj) aj.onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('PUT', '/admin/visitas/' + v.id, Object.fromEntries(new FormData(aj).entries())); P.toast('Visita atualizada.'); f.fechar(); } catch (e) { P.toast(e.message); } };
    // enviar fotos e vídeos
    f.addEventListener('change', async (ev) => {
      const t = ev.target; if (!t.dataset.up || !t.files.length) return; const arqs = [...t.files]; t.value = '';
      const prog = $('#vis-prog'); const linha = (tx, pc) => { prog.innerHTML = `<div class="pb"><i style="width:${Math.round(pc * 100)}%"></i></div><small>${esc(tx)}</small>`; };
      enviando++; let erros = 0;
      try {
        const id2 = await garantirRegistro();
        for (let i = 0; i < arqs.length; i++) { const a = arqs[i]; const ehVideo = /^video\//.test(a.type) || /\.(mp4|mov|m4v|3gp|webm)$/i.test(a.name || '');
          try {
            if (ehVideo) { linha(`Enviando vídeo ${arqs.length > 1 ? `${i + 1} de ${arqs.length}` : ''}…`, 0); const x = await P.enviarVideoDiario(id2, a, (pc) => linha(`Enviando vídeo… ${Math.round(pc * 100)}%`, pc)); midias.push({ id: x.id, tipo: 'video', status: x.status, arquivo_id: x.arquivo_id || null }); }
            else { linha(`Enviando foto ${i + 1} de ${arqs.length}…`, i / arqs.length); const rf = await P.reduzirFoto(a); const x = await P.api('POST', `/admin/diario/${id2}/foto`, rf); midias.push({ id: x.id, tipo: 'foto', status: 'pronto', arquivo_id: x.arquivo_id }); }
          } catch (e) { erros++; P.toast(e.message, 6000); }
        }
        linha(erros ? `${arqs.length - erros} de ${arqs.length} enviados · ${erros} não ${erros > 1 ? 'foram' : 'foi'} (veja o aviso)` : `Enviado ✅${arqs.length > 1 ? ` (${arqs.length})` : ''}`, 1); setTimeout(() => { if (prog.isConnected) prog.innerHTML = ''; }, erros ? 9000 : 2500);
        const s = await P.api('GET', `/admin/diario/${id2}/status`); midias = s.midias || midias;
      } catch (e) { P.toast(e.message); } finally { enviando--; passo3(); }
    });
    // vídeos convertendo: confere sozinho
    const tmv = setInterval(async () => { if (!f.isConnected) return clearInterval(tmv); if (!rid || enviando || !midias.some((m) => m.status === 'processando')) return;
      try { const s = await P.api('GET', `/admin/diario/${rid}/status`); midias = s.midias || midias; passo3(); } catch (e) { /* depois */ } }, 4000);
    return f;
  };

  // ================================================================ 🏡 formulário de cuidado (montar / ajustar) com simulação
  const horasTxt = (h) => (Number(h) < 1 ? `${Math.round(h * 60)} min` : `${String(h).replace('.', ',')}h`);
  P.formCuidado = async function (o) {
    const ajustar = o.modo === 'ajustar';
    const [op, ent] = await Promise.all([P.api('GET', '/admin/cuidado/opcoes'), ajustar ? P.api('GET', `/admin/pedidos/${o.pedidoId}/entradas`) : Promise.resolve(null)]);
    if (!P.equipe || !P.equipe.length) await (P.carregarEquipe ? P.carregarEquipe() : null);
    const clienteId = ajustar ? ent.cliente_id : o.cliente.id;
    const pets = ajustar ? ent.pets : (o.pets || []);
    if (!pets.length) return P.toast('Cadastre o pet do cliente primeiro.');
    const E = ajustar ? ent.entradas : { plano: op.casa.ativo ? 'casa' : 'passeio', pets: pets.map((p) => p.id), inicio: P.hoje(), dias_semana: [1, 2, 3, 4, 5], horas: (op.casa.horas || [1])[0], periodo: ((op.casa.periodos || [])[0] || {}).id, chegadas: ['09:00', '15:00'].slice(0, Math.max(1, Number((op.casa.visitas_dia || {}).min) || 1)), periodos: [], semanas: (op.passeio.semanas || [1])[0] };
    const chegs = (E.chegadas && E.chegadas.length ? E.chegadas : ['09:00']).slice();
    const selEq = (n, val, opc) => `<label class="campo"><span>${n}</span><select name="${opc ? 'cuidador2_id' : 'cuidador_id'}">${opc ? '<option value="">— ninguém —</option>' : '<option value="">Escolha…</option>'}${(P.equipe || []).map((e) => `<option value="${e.id}" ${Number(val) === e.id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select></label>`;
    const f = P.folha(ajustar ? `✏️ Ajustar pedido #${o.pedidoId}` : '🏡 Montar cuidado', `<form class="grade fc" id="fc">
      ${ajustar ? `<p class="sub" style="margin:0">Mude o que o cliente montou errado. O valor é recalculado na hora. Depois de salvar, o pedido continua esperando você formar a equipe e aceitar.</p>` : `<p class="sub" style="margin:0">Monte o cuidado do cliente. As visitas entram na agenda e o cliente recebe o Pix (ou marque que já pagou).</p>`}
      <div class="campo"><span>Pets</span><div class="chips">${pets.map((p) => `<label class="chip"><input type="checkbox" name="pets" value="${p.id}" ${E.pets.includes(p.id) ? 'checked' : ''}><span>${p.especie === 'gato' ? '🐱' : '🐶'} ${esc(p.nome)}</span></label>`).join('')}</div></div>
      <div class="campo"><span>Tipo de cuidado</span><div class="chips">${op.casa.ativo ? `<label class="chip"><input type="radio" name="plano" value="casa" ${E.plano === 'casa' ? 'checked' : ''}><span>🏡 Cuidado em casa</span></label>` : ''}${op.passeio.ativo ? `<label class="chip"><input type="radio" name="plano" value="passeio" ${E.plano === 'passeio' ? 'checked' : ''}><span>🦮 Só passeio (cães)</span></label>` : ''}</div></div>
      <div class="grade g2"><label class="campo"><span>Começa</span><input type="date" name="inicio" value="${esc(E.inicio || P.hoje())}" min="${P.hoje()}"></label>
        <label class="campo"><span>Horas de cada horário <small class="sub">(mais de 1h = hora extra)</small></span><select name="horas" data-casa>${(op.casa.horas || []).map((h) => `<option value="${h}" ${Number(E.horas) === Number(h) ? 'selected' : ''}>${horasTxt(h)}</option>`).join('')}</select>
          <select name="horas_p" data-passeio>${(op.passeio.horas || []).map((h) => `<option value="${h}" ${Number(E.horas) === Number(h) ? 'selected' : ''}>${horasTxt(h)} por saída</option>`).join('')}</select></label></div>
      <div data-casa><label class="campo"><span>Por quanto tempo</span><select name="periodo">${(op.casa.periodos || []).map((x) => `<option value="${esc(x.id)}" ${x.id === E.periodo ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
        <div class="campo"><span>Horários de chegada no dia <small class="sub">(até ${(op.casa.visitas_dia || {}).max || 3})</small></span><div class="fc-chegadas" id="fc-chegadas"></div><button type="button" class="bt peq claro" id="fc-mais">＋ Mais um horário</button></div>
        <div class="grade g2">${op.casa.saida_cao != null ? `<label class="interruptor"><span><b>🦮 Saída com o cão</b></span><input type="checkbox" class="chave" name="saida_cao" ${E.saida_cao ? 'checked' : ''}></label>` : ''}${op.banho != null ? `<label class="interruptor"><span><b>🛁 Banho</b></span><input type="checkbox" class="chave" name="banho" ${E.banho ? 'checked' : ''}></label>` : ''}</div>
        ${op.itens ? `<div class="grade g2"><label class="campo"><span>Itens nossos para cão</span><input type="number" min="0" max="20" name="itens_cao" value="${Number(E.itens_cao) || 0}"></label><label class="campo"><span>Itens nossos para gato</span><input type="number" min="0" max="20" name="itens_gato" value="${Number(E.itens_gato) || 0}"></label></div>` : ''}</div>
      <div data-passeio><div class="campo"><span>Saídas no dia</span><div class="chips">${(op.passeio.periodos || []).map((x) => `<label class="chip"><input type="checkbox" name="periodos" value="${esc(x.id)}" ${(E.periodos || []).includes(x.id) ? 'checked' : ''}><span>${esc(x.nome)} · ${esc(x.hora)}</span></label>`).join('')}</div></div>
        <label class="campo"><span>Por quantas semanas</span><select name="semanas">${(op.passeio.semanas || []).map((s) => `<option value="${s}" ${Number(E.semanas) === Number(s) ? 'selected' : ''}>${s} semana${s > 1 ? 's' : ''}</option>`).join('')}</select></label></div>
      <div class="campo" id="fc-dows"><span>Dias da semana</span><div class="chips">${DSEM.map((d, i) => `<label class="chip"><input type="checkbox" name="dias_semana" value="${i}" ${(E.dias_semana || []).map(Number).includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div><small class="sub">Vale quando o cuidado tem mais de um dia.</small></div>
      ${ajustar ? `<label class="campo"><span>Recado para o cliente (vai junto com o aviso)</span><input type="text" name="recado" maxlength="300" placeholder="Ex.: ajustamos para 2 visitas por dia, como combinamos."></label>`
        : `<div class="grade g2">${selEq('Quem vai cuidar', P.eu && P.eu.id)}${selEq('2º cuidador (se precisar)', null, true)}</div><label class="interruptor"><span><b>Já está pago</b><br><small class="sub">Senão, o cliente vê a cobrança Pix na área dele.</small></span><input type="checkbox" class="chave" name="ja_pago"></label>
          <label class="campo"><span>Observação interna</span><input type="text" name="obs" maxlength="300"></label>`}
      <label class="interruptor"><span><b>Avisar o cliente</b></span><input type="checkbox" class="chave" name="avisar" checked></label>
      <div class="cartao fc-resumo" id="fc-resumo">Calculando…</div><div class="msg" id="fc-msg"></div>
      <button class="bt laranja cheio" id="fc-ok">${ajustar ? '💾 Salvar o ajuste' : '✅ Montar o cuidado'}</button></form>`, { aoFechar: o.depois });
    const form = f.querySelector('#fc');
    const desenharChegadas = () => { const max = Number((op.casa.visitas_dia || {}).max) || 3;
      f.querySelector('#fc-chegadas').innerHTML = chegs.map((h, i) => `<span class="fc-cheg"><input type="time" value="${esc(h)}" data-ch="${i}" step="900" aria-label="Chegada ${i + 1}">${chegs.length > 1 ? `<button type="button" class="ico-bt" data-tira-ch="${i}" aria-label="Tirar horário">✕</button>` : ''}</span>`).join('');
      f.querySelector('#fc-mais').classList.toggle('escondido', chegs.length >= max); };
    desenharChegadas();
    const ler = () => { const fd = new FormData(form); const plano = fd.get('plano') || 'casa';
      const b = { cliente_id: clienteId, plano, pets: fd.getAll('pets').map(Number), inicio: fd.get('inicio'), dias_semana: fd.getAll('dias_semana').map(Number) };
      if (plano === 'casa') Object.assign(b, { horas: Number(fd.get('horas')), periodo: fd.get('periodo'), chegadas: chegs.slice(), saida_cao: !!fd.get('saida_cao'), banho: !!fd.get('banho'), itens_cao: Number(fd.get('itens_cao') || 0), itens_gato: Number(fd.get('itens_gato') || 0) });
      else Object.assign(b, { horas: Number(fd.get('horas_p')), periodos: fd.getAll('periodos'), semanas: Number(fd.get('semanas')) });
      if (ajustar) Object.assign(b, { recado: fd.get('recado') || '', contrato_id: o.pedidoId, cuidador_id: ent.cuidador_id, cuidador2_id: ent.cuidador2_id });
      else Object.assign(b, { cuidador_id: fd.get('cuidador_id'), cuidador2_id: fd.get('cuidador2_id') || null, ja_pago: !!fd.get('ja_pago'), obs: fd.get('obs') || '' });
      b.avisar = !!fd.get('avisar'); return b; };
    const mostrarTipo = () => { const pl = (new FormData(form)).get('plano') || 'casa'; P.$$('[data-casa]', form).forEach((x) => x.classList.toggle('escondido', pl !== 'casa')); P.$$('[data-passeio]', form).forEach((x) => x.classList.toggle('escondido', pl !== 'passeio')); };
    let tq = 0; let ultimo = null;
    async function simular() {
      mostrarTipo(); const n = ++tq; const box = f.querySelector('#fc-resumo'); box.classList.add('carregando');
      try { const s = await P.api('POST', '/admin/cuidado/orcamento', ler()); if (n !== tq) return; ultimo = s;
        const dif = ajustar ? s.total - ent.total : 0;
        box.innerHTML = `<div class="fc-total"><b>${P.brl(s.total)}</b>${ajustar && Math.abs(dif) >= 0.01 ? `<small class="${dif > 0 ? 'mais' : 'menos'}">${dif > 0 ? '+' : '−'} ${P.brl(Math.abs(dif))} do pedido original (${P.brl(ent.total)})</small>` : ''}</div>
          <div class="fc-linhas"><span>🗓️ ${s.visitas} ${s.plano.id === 'passeio' ? 'saída' : 'visita'}${s.visitas > 1 ? 's' : ''} · ${P.dataBR(s.primeiro).slice(0, 5)}${s.ultimo !== s.primeiro ? ' a ' + P.dataBR(s.ultimo).slice(0, 5) : ''}</span>${s.diaria ? `<span>📅 Diária de ${s.diaria.horas}h × ${s.diaria.dias} dia${s.diaria.dias > 1 ? 's' : ''} · ${P.brl(s.diaria.valor)}</span>${s.diaria.horas_extras_dia ? `<span>⏱️ Hora extra +${s.diaria.horas_extras_dia}h por dia · ${P.brl(s.diaria.valor_extras)}</span>` : ''}` : `<span>💵 ${P.brl(s.valor_visita)} por saída</span>`}
            ${s.faixas ? `<span>⏰ ${esc(s.faixas.join(' e '))}</span>` : ''}${s.profissionais > 1 ? '<span>👥 2 cuidadores de animais</span>' : ''}${(s.festivos || []).length ? `<span>🎉 ${s.festivos.length} data${s.festivos.length > 1 ? 's' : ''} festiva${s.festivos.length > 1 ? 's' : ''}</span>` : ''}</div>
          ${(s.conflitos || []).length ? `<div class="alerta suave" style="margin-top:8px">⚠️ Agenda: ${s.conflitos.slice(0, 4).map((x) => `${P.dataBR(x.data).slice(0, 5)} ${esc(x.hora)} (${esc(x.motivo)})`).join(', ')}${s.conflitos.length > 4 ? '…' : ''}</div>` : ''}`;
        f.querySelector('#fc-ok').disabled = false;
      } catch (e) { if (n !== tq) return; ultimo = null; box.innerHTML = `<b>Não dá para calcular ainda</b><p class="sub" style="margin:4px 0 0">${esc(e.message)}</p>`; f.querySelector('#fc-ok').disabled = true; }
      finally { box.classList.remove('carregando'); }
    }
    let tm = 0; const depois = () => { clearTimeout(tm); tm = setTimeout(simular, 250); };
    form.addEventListener('change', (ev) => { if (ev.target.dataset.ch != null) chegs[Number(ev.target.dataset.ch)] = ev.target.value; depois(); });
    form.addEventListener('click', (ev) => { const t = ev.target.closest('[data-tira-ch]'); if (t) { chegs.splice(Number(t.dataset.tiraCh), 1); desenharChegadas(); depois(); }
      if (ev.target.closest('#fc-mais')) { const ult = chegs[chegs.length - 1] || '09:00'; const [hh, mm] = ult.split(':').map(Number); const nh = Math.min(22, hh + Math.max(1, Math.ceil(Number(form.horas.value) || 1)) + 3); chegs.push(String(nh).padStart(2, '0') + ':' + String(mm).padStart(2, '0')); desenharChegadas(); depois(); } });
    form.onsubmit = async (ev) => { ev.preventDefault(); const b = ev.target.querySelector('#fc-ok'); if (!ultimo) return; b.disabled = true;
      try {
        if (ajustar) { const x = await P.api('PUT', `/admin/pedidos/${o.pedidoId}/ajustar`, ler()); P.toast(`Pedido ajustado ✏️ ${P.brl(x.de)} → ${P.brl(x.total)}${ler().avisar ? '. O cliente foi avisado.' : ''}`, 6000); }
        else { const x = await P.api('POST', '/admin/cuidado', ler()); P.toast(`Cuidado montado 🎉 ${P.brl(x.total)} · visitas na agenda.`, 6000); }
        f.fechar();
      } catch (e) { b.disabled = false; msg(f.querySelector('#fc-msg'), e.message); } };
    simular();
    return f;
  };
  // "Montar cuidado" da ficha do cliente usa o formulário novo (casa / passeio por hora)
  P.novoContrato = (cliente, pets, depois) => P.formCuidado({ modo: 'novo', cliente, pets, depois });

  // ================================================================ 🖼️ galeria do site
  P.telas.galeria = async (el) => {
    const r = await P.api('GET', '/admin/galeria'); if (!el.isConnected) return;
    let aut = null; try { aut = await P.api('GET', '/admin/termos'); } catch (e) { aut = null; }
    const C = r.conf, E = r.espaco; const pct = Math.min(100, Math.round(E.mb / C.limite_mb * 100));
    const item = (g, i) => `<div class="gal-item ${g.visivel ? '' : 'oculto'} ${g.status}" data-g="${g.id}">
      <div class="gal-img">${g.status === 'processando' ? '<span class="dm-proc"><i></i>Preparando vídeo…</span>' : g.status === 'erro' ? '<span class="dm-proc erro">Vídeo com erro</span>' : g.tipo === 'foto' ? `<img src="${P.api_base().replace(/\/api$/, '')}${g.url}" alt="" loading="lazy">` : `${g.capa ? `<img src="${P.api_base().replace(/\/api$/, '')}${g.capa}" alt="" loading="lazy">` : '🎬'}<span class="dm-play">▶ ${durTxt(g.duracao)}</span>`}${g.visivel ? '' : '<span class="gal-oculto">Escondido</span>'}</div>
      <input type="text" class="gal-leg" value="${esc(g.legenda)}" maxlength="200" placeholder="Legenda (opcional)" data-leg="${g.id}" aria-label="Legenda">
      <div class="gal-bts"><button type="button" class="ico-bt" data-sobe="${g.id}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button type="button" class="ico-bt" data-desce="${g.id}" ${i === r.itens.length - 1 ? 'disabled' : ''} aria-label="Descer">↓</button>
        <button type="button" class="bt peq claro" data-vis="${g.id}">${g.visivel ? '🙈 Esconder' : '👁️ Mostrar'}</button><button type="button" class="ico-bt perigo-txt" data-apaga="${g.id}" aria-label="Apagar">🗑️</button></div></div>`;
    el.innerHTML = `<div class="titulo-tela"><h2>Galeria do site</h2><a class="bt peq claro" href="${esc(((P.cfgGeral || {}).site_url) || 'https://toca-pet.pages.dev')}#/galeria" target="_blank" rel="noopener">Ver no site ↗</a></div>
      <p class="sub" style="margin:-4px 0 12px">Fotos e vídeos que <b>todo mundo</b> vê no site. É separado do Diário: o que é do cliente continua só do cliente.</p>
      ${aut ? `<details class="cartao gal-aut"><summary>✅ Quem autorizou fotos do pet no site: <b>${aut.numeros.site}</b> · nas redes: <b>${aut.numeros.redes}</b></summary><div class="lista" style="margin-top:8px">${aut.autorizados.length ? aut.autorizados.map((a) => `<div class="item"><span class="meio"><b>${esc(a.nome)}</b><small>${esc(a.pets || '')}</small></span><span class="etq ${a.autoriza_site ? 'ativo' : 'cancelado'}">site ${a.autoriza_site ? 'sim' : 'não'}</span><span class="etq ${a.autoriza_redes ? 'ativo' : 'cancelado'}">redes ${a.autoriza_redes ? 'sim' : 'não'}</span></div>`).join('') : '<p class="sub">Ninguém autorizou ainda. Só poste pets de quem disse sim no termo de uso.</p>'}</div></details>` : ''}
      <div class="cartao"><div class="gal-up"><label class="vis-add-bt">📷<span>Pôr fotos</span><input type="file" accept="image/*" multiple data-gup="foto"></label><label class="vis-add-bt">🎥<span>Pôr vídeo</span><input type="file" accept="video/*" data-gup="video"></label></div>
        <label class="campo" style="margin-top:10px"><span>Legenda dos próximos envios (opcional)</span><input type="text" id="gal-leg-nova" maxlength="200" placeholder="Ex.: Thor depois do passeio 🦮"></label><div class="dr-prog" id="gal-prog"></div>
        <div class="esp-topo" style="margin-top:10px"><b>Espaço da galeria</b><span>${String(E.mb).replace('.', ',')} de ${C.limite_mb} MB</span></div><div class="esp-barra"><i style="width:${pct}%;background:${pct > 85 ? 'var(--erro)' : pct > 60 ? '#E0A800' : 'var(--ok)'}"></i></div>
        <details class="esp-cfg"><summary>Ajustes da galeria</summary><form class="grade" id="gal-cfg" style="margin-top:8px"><label class="interruptor"><span><b>Mostrar a galeria no site</b></span><input type="checkbox" class="chave" name="ativo" ${C.ativo !== false ? 'checked' : ''}></label>
          <label class="campo"><span>Título</span><input name="titulo" value="${esc(C.titulo)}" maxlength="80"></label><label class="campo"><span>Frase</span><input name="subtitulo" value="${esc(C.subtitulo || '')}" maxlength="200"></label>
          <div class="grade g2"><label class="campo"><span>Limite de espaço (MB)</span><input type="number" min="30" max="400" step="10" name="limite_mb" value="${C.limite_mb}"></label><label class="campo"><span>Vídeo de até (segundos)</span><input type="number" min="5" max="90" step="5" name="video_max_s" value="${C.video_max_s}"></label></div>
          <button class="bt peq">Salvar ajustes</button></form></details></div>
      <div class="gal-grade">${r.itens.length ? r.itens.map(item).join('') : P.vazio('A galeria está vazia. Ponha a primeira foto! 📷', false)}</div>`;
    const recarregar = () => { if (el.isConnected) P.telas.galeria(el).catch((e) => P.toast(e.message)); };
    const ids = r.itens.map((g) => g.id);
    el.onclick = async (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      try {
        if (b.dataset.vis) { const g = r.itens.find((x) => String(x.id) === b.dataset.vis); await P.api('PUT', '/admin/galeria/' + g.id, { visivel: !g.visivel }); recarregar(); }
        if (b.dataset.apaga) { if (!(await P.confirmar('Apagar da galeria do site?', 'Apagar', true))) return; await P.api('DELETE', '/admin/galeria/' + b.dataset.apaga); P.toast('Apagado.'); recarregar(); }
        if (b.dataset.sobe || b.dataset.desce) { const id = Number(b.dataset.sobe || b.dataset.desce); const i = ids.indexOf(id); const j = b.dataset.sobe ? i - 1 : i + 1; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; await P.api('POST', '/admin/galeria/ordem', { ids }); recarregar(); }
      } catch (e) { P.toast(e.message); }
    };
    el.addEventListener('focusout', async (ev) => { const i = ev.target.closest('[data-leg]'); if (!i) return; const g = r.itens.find((x) => String(x.id) === i.dataset.leg); if (!g || g.legenda === i.value) return;
      try { await P.api('PUT', '/admin/galeria/' + g.id, { legenda: i.value }); g.legenda = i.value; P.toast('Legenda salva.'); } catch (e) { P.toast(e.message); } });
    el.querySelector('#gal-cfg').onsubmit = async (ev) => { ev.preventDefault(); const fm = ev.target;
      try { await P.api('PUT', '/admin/galeria-config', { ativo: fm.ativo.checked, titulo: fm.titulo.value, subtitulo: fm.subtitulo.value, limite_mb: fm.limite_mb.value, video_max_s: fm.video_max_s.value }); P.toast('Ajustes salvos ✅'); recarregar(); } catch (e) { P.toast(e.message); } };
    el.addEventListener('change', async (ev) => {
      const t = ev.target; if (!t.dataset.gup || !t.files.length) return; const arqs = [...t.files]; t.value = ''; const leg = el.querySelector('#gal-leg-nova').value;
      const prog = el.querySelector('#gal-prog'); const linha = (tx, pc) => { prog.innerHTML = `<div class="pb"><i style="width:${Math.round(pc * 100)}%"></i></div><small>${esc(tx)}</small>`; };
      let erros = 0;
      for (let i = 0; i < arqs.length; i++) {
        try {
          if (t.dataset.gup === 'foto') { linha(`Enviando foto ${i + 1} de ${arqs.length}…`, i / arqs.length); const rf = await P.reduzirFoto(arqs[i], 2000); await P.api('POST', '/admin/galeria/foto', { ...rf, legenda: leg }); }
          else { await new Promise((ok, falhou) => { const x = new XMLHttpRequest(); x.open('POST', P.api_base() + '/admin/galeria/video'); x.setRequestHeader('X-Painel', P.VERSAO_PAINEL || ''); x.setRequestHeader('Authorization', 'Bearer ' + P.token);
            x.setRequestHeader('Content-Type', /^video\//.test(arqs[i].type) ? arqs[i].type : 'video/mp4'); x.setRequestHeader('X-Legenda', encodeURIComponent(leg)); x.timeout = 15 * 60000;
            x.upload.onprogress = (e) => { if (e.lengthComputable) linha(`Enviando vídeo… ${Math.round(e.loaded / e.total * 100)}%`, e.loaded / e.total); };
            x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) { /* vazio */ } if (x.status >= 200 && x.status < 300) ok(j); else falhou(new Error(j.erro || 'O vídeo não subiu.')); };
            x.onerror = () => falhou(new Error('A internet caiu no meio do envio.')); x.ontimeout = () => falhou(new Error('O envio demorou demais.')); x.send(arqs[i]); }); }
        } catch (e) { erros++; P.toast(e.message, 6000); }
      }
      linha(erros ? `${arqs.length - erros} de ${arqs.length} enviados` : 'Na galeria ✅', 1); setTimeout(recarregar, 700);
    });
    const tm = setInterval(() => { if (!el.isConnected) return clearInterval(tm); if (el.querySelector('.gal-item.processando') && !el.contains(document.activeElement)) recarregar(); }, 5000);
    const antes = P.limparTela; P.limparTela = () => { clearInterval(tm); if (antes) antes(); };
  };
  P.telas.galeria.titulo = 'Galeria do site';

  // ================================================================ 📜 termo de uso
  P.telas.termos = async (el) => {
    const r = await P.api('GET', '/admin/termos'); if (!el.isConnected) return;
    const T = r.termo, N = r.numeros; const dono = ehDono(); let secoes = T.secoes.map((s) => ({ ...s }));
    const desenharSecoes = () => el.querySelector('#tm-secoes').innerHTML = secoes.map((s, i) => `<div class="cartao tm-sec" data-i="${i}"><div class="grade g2" style="grid-template-columns:70px 1fr"><label class="campo"><span>Ícone</span><input data-k="icone" value="${esc(s.icone)}" maxlength="8"></label><label class="campo"><span>Título</span><input data-k="titulo" value="${esc(s.titulo)}" maxlength="80"></label></div>
      <label class="campo"><span>Resumo (1 linha)</span><input data-k="resumo" value="${esc(s.resumo)}" maxlength="200"></label><label class="campo"><span>Texto completo</span><textarea data-k="texto" rows="6" maxlength="4000">${esc(s.texto)}</textarea></label>
      <div class="linha-bts"><button type="button" class="ico-bt" data-sobe="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button type="button" class="ico-bt" data-desce="${i}" ${i === secoes.length - 1 ? 'disabled' : ''} aria-label="Descer">↓</button><button type="button" class="bt peq perigo" data-tira="${i}">Tirar esta parte</button></div></div>`).join('');
    el.innerHTML = `<div class="titulo-tela"><h2>Termo de uso</h2><span class="etq ativo">versão ${esc(T.versao)}</span></div>
      <div class="grade g4 tm-num"><div class="cartao"><b>${N.aceitaram}</b><small>já aceitaram esta versão</small></div><div class="cartao"><b>${N.faltam}</b><small>ainda vão ver o termo</small></div><div class="cartao"><b>${N.site}</b><small>autorizam o site</small></div><div class="cartao"><b>${N.redes}</b><small>autorizam as redes</small></div></div>
      <p class="sub">O cliente vê o termo 5 segundos depois de entrar no site, com a logo, e ele volta até ser aceito. Sem aceite, não dá para fazer pedido. Fotos no site e nas redes são uma escolha separada (sim/não), que o cliente muda quando quiser em Meus dados.</p>
      <details class="cartao"><summary>✅ Quem autorizou fotos do pet (${r.autorizados.length})</summary><div class="lista" style="margin-top:8px">${r.autorizados.length ? r.autorizados.map((a) => `<div class="item"><span class="meio"><b>${esc(a.nome)}</b><small>${esc(a.pets || '')}</small></span><span class="etq ${a.autoriza_site ? 'ativo' : 'cancelado'}">site ${a.autoriza_site ? 'sim' : 'não'}</span><span class="etq ${a.autoriza_redes ? 'ativo' : 'cancelado'}">redes ${a.autoriza_redes ? 'sim' : 'não'}</span></div>`).join('') : '<p class="sub">Ninguém ainda.</p>'}</div></details>
      ${dono ? `<form class="grade" id="tm-form"><div class="cartao grade"><label class="campo"><span>Título</span><input name="titulo" value="${esc(T.titulo)}" maxlength="80"></label><label class="campo"><span>Chamada</span><input name="chamada" value="${esc(T.chamada)}" maxlength="200"></label></div>
        <div id="tm-secoes"></div><button type="button" class="bt claro" id="tm-add">＋ Pôr uma parte</button>
        <div class="cartao grade"><p class="sub" style="margin:0">⚖️ Este texto é um modelo em linguagem simples. Vale a pena um advogado de confiança dar uma olhada.</p>
          <button type="button" class="bt cheio" data-salvar="corrigir">💾 Salvar correção (sem pedir novo aceite)</button><button type="button" class="bt laranja cheio" data-salvar="nova">📣 Publicar nova versão (todos aceitam de novo)</button>
          <button type="button" class="bt peq claro" id="tm-padrao">Voltar ao texto original</button><div class="msg" id="tm-msg"></div></div></form>`
        : `<div class="cartao">${T.secoes.map((s) => `<h3>${esc(s.icone)} ${esc(s.titulo)}</h3><p style="white-space:pre-line">${esc(s.texto)}</p>`).join('')}</div>`}`;
    if (!dono) return;
    desenharSecoes();
    const ler = () => { P.$$('.tm-sec', el).forEach((box) => { const i = Number(box.dataset.i); P.$$('[data-k]', box).forEach((x) => { secoes[i][x.dataset.k] = x.value; }); }); };
    el.onclick = async (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.sobe || b.dataset.desce || b.dataset.tira) { ler(); const i = Number(b.dataset.sobe || b.dataset.desce || b.dataset.tira);
        if (b.dataset.tira) secoes.splice(i, 1); else { const j = b.dataset.sobe ? i - 1 : i + 1; [secoes[i], secoes[j]] = [secoes[j], secoes[i]]; } desenharSecoes(); return; }
      if (b.id === 'tm-add') { ler(); secoes.push({ id: 's' + Date.now(), icone: '•', titulo: '', resumo: '', texto: '' }); desenharSecoes(); return; }
      if (b.id === 'tm-padrao') { if (!(await P.confirmar('Voltar ao texto original do termo? Todos os clientes vão aceitar de novo se a versão mudar.', 'Voltar ao original', true))) return; try { await P.api('POST', '/admin/termos/padrao'); P.toast('Texto original de volta.'); P.telas.termos(el); } catch (e) { P.toast(e.message); } return; }
      if (b.dataset.salvar) { ler(); const nova = b.dataset.salvar === 'nova';
        if (nova && !(await P.confirmar('Publicar nova versão? Todos os clientes vão ver o termo de novo e precisam aceitar.', 'Publicar nova versão'))) return;
        const fm = el.querySelector('#tm-form');
        try { const x = await P.api('PUT', '/admin/termos', { titulo: fm.titulo.value, chamada: fm.chamada.value, secoes, nova_versao: nova }); P.toast(nova ? `Nova versão publicada (${x.versao}) 📣` : 'Correção salva ✅'); P.telas.termos(el); }
        catch (e) { msg(el.querySelector('#tm-msg'), e.message); } }
    };
  };
  P.telas.termos.titulo = 'Termo de uso';
})();
