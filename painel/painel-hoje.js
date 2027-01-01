// ======================================================================
// (v5.8.29) 📋 ESCALAS DE HOJE (Administrador) + 🐱 PERSONAGEM ANIMADO DO PET
//  • O Início do Administrador é operação: quem da equipe trabalha hoje, alertas (atraso, sem ninguém, sem entrada) e atalhos.
//    Não mostra mais os cartões dos clientes como se o Administrador fosse a uma visita.
//  • Aba nova "Escalas de hoje": o que está acontecendo hoje, separado por quem vai (TuTu, CARINA, freelancer da Rodrigues),
//    com o pet, o cliente, o endereço, a hora, a situação e os botões 💬 WhatsApp, 🗺️ Rota e ▶ Abrir.
//  • Personagem animado: o painel olha a foto do pet uma vez, tira as cores da pelagem (base, manchas, barriga) e desenha
//    um gatinho ou cachorrinho com essas cores, piscando e mexendo o rabo. Sem foto: o personagem padrão.
// ======================================================================
(function () {
  'use strict';
  const P = window.P; if (!P) return;
  const esc = P.esc || ((s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const ehAdmin = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId()));
  const nome1 = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  // ------------------------------------------------ 🎨🐱 personagem animado: o desenho e as cores ficam em pet-animado.js (o mesmo do site)
  const PA = window.PetAnimado;
  P.coresDaFoto = (url) => PA.cores(url);
  P.petAnimado = (pet, tam) => PA.svg(pet, tam);
  // arte do pet: personagem com as cores dele; tem foto e ainda não tem cores → tira as cores agora (uma vez) e guarda
  const salvarCores = (pet, cores) => P.api('POST', `/admin/pets/${pet.id}/cores`, { cores });
  P.petArte = (pet, tam) => PA.arte(pet, tam, { url: P.img, salvar: salvarCores });
  P.petComFoto = (pet, tam) => PA.comFoto(pet, tam, { url: P.img, salvar: salvarCores });

  // ------------------------------------------------ 📋 aba "Escalas de hoje"
  const ST = { agendada: ['🗓️', 'Marcado', 'am'], em_andamento: ['🟢', 'Na casa agora', 'ok'], feita: ['✅', 'Feito', 'ok'] };
  if (!P.ICO.hoje) P.ICO.hoje = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/><circle cx="12" cy="15" r="2.2"/></svg>';
  async function dadosHoje() {
    const [d, eq] = await Promise.all([P.api('GET', '/admin/ponto/hoje'), P.api('GET', '/admin/equipe').catch(() => [])]);
    const pessoa = {}; for (const e of eq) pessoa[e.id] = e;
    return { d, eq, pessoa };
  }
  const endereco = (v) => v.local || [v.rua, v.numero, v.bairro].filter(Boolean).join(', ');
  const rota = (v) => { const e = endereco(v); return v.cliente_lat && v.cliente_lng ? `https://www.google.com/maps/dir/?api=1&destination=${v.cliente_lat},${v.cliente_lng}` : e ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(e + ', São Paulo')}` : ''; };
  P.telas.hoje = async function (el) {
    if (!ehAdmin()) { location.hash = '#/visitas'; return; }
    el.innerHTML = '<p class="sub">Carregando as escalas de hoje…</p>';
    const { d, pessoa } = await dadosHoje();
    const l = (d.hoje || []).slice().sort((a, b) => (a.ini || 0) - (b.ini || 0)); const agoraMin = (d.agora && d.agora.min) || 0;
    const grupos = {}; for (const v of l) { const k = v.cuidador_id ? String(v.cuidador_id) : 'ninguem'; (grupos[k] = grupos[k] || []).push(v); }
    const atrasado = (v) => v.status === 'agendada' && v.ini != null && v.ini + 15 < agoraMin;
    const cartao = (v) => { const [ic, nm, cor] = atrasado(v) ? ['⚠️', 'Sem ponto de entrada', 'ver'] : (ST[v.status] || ['•', v.status, 'cin']); const pets = v.pets || [];
      return `<article class="eh-v ${v.status}"><div class="eh-arte">${pets.slice(0, 2).map((p) => P.petArte(p, pets.length > 1 ? 70 : 96)).join('')}${pets[0] && pets[0].foto ? `<img class="eh-foto" src="${P.img(pets[0].foto)}" alt="Foto de ${esc(pets[0].nome)}" loading="lazy" onerror="this.remove()">` : ''}</div>
        <div class="eh-info"><div class="eh-h"><b>${esc(v.inicio)} – ${esc(v.termino)}</b><span class="eh-st ${cor}">${ic} ${nm}</span></div>
          <h3>${esc(pets.map((p) => p.nome).join(' e ') || 'Visita')}</h3><p>🏡 ${esc(v.cliente)}${v.bairro ? ' · ' + esc(v.bairro) : ''}</p>${endereco(v) ? `<p class="eh-end">📍 ${esc(endereco(v))}</p>` : ''}
          <p class="eh-quem">👤 Vai: <b>${esc(nome1(v.cuidador) || 'ninguém definido')}</b>${v.cuidador2 ? ` + <b>${esc(nome1(v.cuidador2))}</b>` : ''}</p>${v.sem_entrada ? '<p class="eh-alerta">⏳ Sem a entrada de 75% paga</p>' : ''}
          <div class="eh-bts">${['agendada', 'em_andamento'].includes(v.status) ? `<button type="button" class="bt peq laranja eh-mudar" data-eh-mudar="${v.id}">✏️ Mudar horário</button>` : ''}${v.status === 'agendada' && v.cuidador_id ? `<button type="button" class="bt peq claro eh-ponto" data-eh-ponto="entrada" data-id="${v.id}" data-nome="${esc(nome1(v.cuidador))}">🟢 Bater entrada${v.cuidador ? ' de ' + esc(nome1(v.cuidador)) : ''}</button>` : ''}${v.status === 'em_andamento' ? `<button type="button" class="bt peq claro eh-ponto" data-eh-ponto="saida" data-id="${v.id}" data-nome="${esc(nome1(v.cuidador))}">🔴 Bater saída${v.cuidador ? ' de ' + esc(nome1(v.cuidador)) : ''}</button>` : ''}${v.cliente_telefone ? `<a class="bt peq verde" href="${P.zap(v.cliente_telefone)}" target="_blank" rel="noopener">💬 Cliente</a>` : ''}${rota(v) ? `<a class="bt peq claro" href="${rota(v)}" target="_blank" rel="noopener">🗺️ Rota</a>` : ''}<button type="button" class="bt peq claro" data-eh-v="${v.id}">▶ Abrir</button></div></div></article>`; };
    const cabPessoa = (k) => { if (k === 'ninguem') return `<div class="eh-p sem"><span class="eh-pfoto">⚠️</span><div><b>Sem ninguém definido</b><small>Escolha quem vai em Montar escala</small></div></div>`;
      const e = pessoa[k] || { nome: (grupos[k][0] || {}).cuidador, id: k }; const vs = grupos[k]; const agora = vs.find((v) => v.status === 'em_andamento');
      return `<div class="eh-p"><span class="eh-pfoto">${P.fotoV ? P.fotoV(e, 48) : P.ava(e.nome, e.foto)}</span><div><b>${esc(e.nome || 'Equipe')}${e.origem === 'rodrigues' ? ' <i class="eh-rod">Rodrigues</i>' : ''}</b><small>${vs.length} horário${vs.length > 1 ? 's' : ''} hoje${agora ? ` · 🟢 na casa de ${esc(nome1(agora.cliente))}` : ''}</small></div>${e.telefone ? `<a class="eh-zap" href="${P.zap(e.telefone)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(nome1(e.nome))}">💬</a>` : ''}</div>`; };
    const ordem = Object.keys(grupos).sort((a, b) => (a === 'ninguem' ? -1 : b === 'ninguem' ? 1 : 0));
    const feitas = l.filter((v) => v.status === 'feita').length, andando = l.filter((v) => v.status === 'em_andamento').length, atras = l.filter(atrasado).length;
    el.innerHTML = `<div class="titulo-tela"><h2>📋 Escalas de hoje</h2><p class="sub">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · quem vai em cada casa</p></div>
      ${l.some((v) => ['agendada', 'em_andamento'].includes(v.status)) ? '<p class="eh-dica">✏️ <b>O horário mudou?</b> Toque em <b>Mudar horário</b> no cartão: muda a hora, o dia, quantas horas ou quem vai. Vale na hora (sem pedir autorização) e só avisa o cliente e quem vai. <b>Ela está lá e não consegue bater o ponto?</b> Use 🟢 Bater entrada / 🔴 Bater saída.</p>' : ''}
      <div class="eh-kpis"><div><b>${l.length}</b><small>horários</small></div><div class="ok"><b>${andando}</b><small>acontecendo</small></div><div><b>${feitas}</b><small>feitos</small></div><div class="${atras ? 'ver' : ''}"><b>${atras}</b><small>sem ponto</small></div></div>
      ${l.length ? ordem.map((k) => `<section class="eh-grupo">${cabPessoa(k)}${grupos[k].map(cartao).join('')}</section>`).join('') : P.vazio('Nenhum horário hoje. 🎉')}
      <div class="linha-bts" style="margin-top:12px"><a class="bt laranja" href="#/montar">🗓️ Montar escala</a><a class="bt claro" href="#/feitas">📚 Escalas feitas</a></div>`;
    el.onclick = (ev) => { const m = ev.target.closest('[data-eh-mudar]'); if (m && P.editarEscala) { P.editarEscala(Number(m.dataset.ehMudar), () => { if (/^#\/hoje/.test(location.hash)) P.telas.hoje(el); }); return; }   // (v5.8.33)
      const pt = ev.target.closest('[data-eh-ponto]'); if (pt) { const ent = pt.dataset.ehPonto === 'entrada';   // (v5.8.33) ponto por quem está na casa (sem internet…)
        P.confirmar(`${ent ? 'Bater a ENTRADA' : 'Bater a SAÍDA'} de ${pt.dataset.nome || 'quem está na casa'} agora (${new Date().toTimeString().slice(0, 5)})? Use quando ela estiver lá e não conseguir bater (sem internet, sem bateria). O cliente recebe o aviso de ${ent ? 'chegada' : 'saída'}.`, ent ? '🟢 Bater entrada' : '🔴 Bater saída').then(async (sim) => { if (!sim) return;
          pt.disabled = true; try { const r = await P.api('POST', `/admin/escala/visitas/${pt.dataset.id}/ponto-agora`, { tipo: pt.dataset.ehPonto }); P.toast(`${ent ? '🟢 Entrada' : '🔴 Saída'} batida às ${r.hora}. O cliente foi avisado.`, 5000); if (/^#\/hoje/.test(location.hash)) P.telas.hoje(el); } catch (e) { P.toast(e.message, 6000); pt.disabled = false; } }); return; }
      const b = ev.target.closest('[data-eh-v]'); if (b && P.abrirVisita) P.abrirVisita(Number(b.dataset.ehV), () => P.telas.hoje(el)); };
  };
  P.telas.hoje.titulo = 'Escalas de hoje';

  // menu do Administrador: "Escalas de hoje" logo depois do Início
  function poeNoMenu() { if (!Array.isArray(P.MENU) || !ehAdmin()) return; if (P.MENU.some((m) => m.k === 'hoje')) return;
    const i = P.MENU.findIndex((m) => m.k === 'inicio'); P.MENU.splice(i >= 0 ? i + 1 : 0, 0, { k: 'hoje', n: 'Escalas de hoje', i: 'hoje', cor: '#FFE3C2' }); }
  const apOrig = P.aplicarModo; if (apOrig) P.aplicarModo = function () { const r = apOrig.apply(this, arguments); poeNoMenu(); return r; };
  const dmOrig = P.desenharMenus; if (dmOrig) P.desenharMenus = function () { poeNoMenu(); return dmOrig.apply(this, arguments); };
  poeNoMenu();

  // ------------------------------------------------ 🛠 Início do Administrador: operação (equipe e alertas), sem cartões de cliente
  P.inicioAdmin = async function (box) {
    const { d, pessoa } = await dadosHoje(); const l = d.hoje || []; const agoraMin = (d.agora && d.agora.min) || 0;
    const porP = {}; for (const v of l) for (const id of [v.cuidador_id, v.cuidador2_id].filter(Boolean)) (porP[id] = porP[id] || []).push(v);
    const semNinguem = l.filter((v) => !v.cuidador_id && !v.cuidador2_id && ['agendada', 'em_andamento'].includes(v.status)).length;
    const atras = l.filter((v) => v.status === 'agendada' && v.ini != null && v.ini + 15 < agoraMin);
    const semEnt = l.filter((v) => v.sem_entrada && v.status === 'agendada').length;
    const pessoas = Object.keys(porP).map((id) => { const e = pessoa[id] || { nome: (porP[id][0] || {}).cuidador, id }; const vs = porP[id]; const agora = vs.find((v) => v.status === 'em_andamento');
      const prox = vs.filter((v) => v.status === 'agendada').sort((a, b) => a.ini - b.ini)[0]; const feitos = vs.filter((v) => v.status === 'feita').length;
      return `<a class="ia-p" href="#/hoje"><span class="ia-pfoto">${P.fotoV ? P.fotoV(e, 52) : P.ava(e.nome, e.foto)}</span><b>${esc(nome1(e.nome))}</b><small>${vs.length} horário${vs.length > 1 ? 's' : ''} · ${feitos} feito${feitos === 1 ? '' : 's'}</small><i class="${agora ? 'ok' : prox ? 'am' : 'cin'}">${agora ? '🟢 em visita agora' : prox ? `próximo às ${esc(prox.inicio)}` : '✅ terminou'}</i></a>`; }).join('');
    const alertas = [atras.length ? `<a href="#/hoje" class="ia-al ver">⚠️ ${atras.length} horário${atras.length > 1 ? 's' : ''} sem ponto de entrada</a>` : '', semNinguem ? `<a href="#/montar" class="ia-al ver">👤 ${semNinguem} horário${semNinguem > 1 ? 's' : ''} hoje sem ninguém definido</a>` : '', semEnt ? `<a href="#/hoje" class="ia-al am">⏳ ${semEnt} horário${semEnt > 1 ? 's' : ''} sem a entrada paga</a>` : ''].filter(Boolean).join('');
    const dias = {}; for (const v of (d.proximas || []).filter((x) => !d.agora || x.data !== d.agora.data)) (dias[v.data] = dias[v.data] || { n: 0, p: new Set() }), dias[v.data].n++, [v.cuidador_id, v.cuidador2_id].filter(Boolean).forEach((id) => dias[v.data].p.add(id));
    const proxDias = Object.keys(dias).sort().slice(0, 10).map((dt) => { const x = dias[dt]; const dd = new Date(dt + 'T12:00:00'); return `<a class="ia-d" href="#/montar"><b>${dd.getDate()}</b><small>${DSEM[dd.getDay()]}</small><span>${x.n} horário${x.n > 1 ? 's' : ''}</span><i>${[...x.p].map((id) => esc(nome1((pessoa[id] || {}).nome))).filter(Boolean).join(' + ') || '⚠️ sem ninguém'}</i></a>`; }).join('');
    box.innerHTML = `<section class="ia">
      <div class="ia-topo"><div><small>🛠 OPERAÇÃO DE HOJE</small><h2>${l.length ? `${Object.keys(porP).length} pessoa${Object.keys(porP).length === 1 ? '' : 's'} trabalhando · ${l.length} horário${l.length > 1 ? 's' : ''}` : 'Nenhum horário hoje'}</h2></div>
        <div class="ia-bts"><a class="bt laranja" href="#/hoje">📋 Escalas de hoje</a><a class="bt claro" href="#/montar">🗓️ Montar escala</a></div></div>
      ${alertas ? `<div class="ia-alertas">${alertas}</div>` : l.length ? '<p class="ia-tudo">✅ Tudo em ordem: todo horário tem alguém e ninguém está atrasado.</p>' : ''}
      ${pessoas ? `<h3>👥 Quem trabalha hoje</h3><div class="ia-pessoas">${pessoas}</div>` : ''}
      ${proxDias ? `<h3>📅 Próximos dias da equipe</h3><div class="ia-dias">${proxDias}</div>` : ''}</section>`;
  };

  // ------------------------------------------------ 💬 conversa do trabalho (perfis TuTu e CARINA)
  //  Abre só na hora do trabalho (30 min antes até a saída). Fechou o trabalho, fecha a conversa. Freelancer não conversa.
  const ehPerfil = () => !!(P.eu && P.eu.papel !== 'freelancer' && (P.eu.perfil_restrito || (P.perfilId && P.perfilId())));
  P.conversaTrabalho = async function (clienteId) {
    const f = P.folha('💬 Conversa com o cliente', `<div class="ct"><p class="sub" id="ct-sub">Carregando…</p><div class="ct-lista" id="ct-lista"></div><form class="ct-form" id="ct-form"><textarea id="ct-txt" rows="2" placeholder="Escreva para o cliente…"></textarea><button class="bt laranja">Enviar</button></form></div>`);
    let timer = null; const pintar = async () => { if (!f.isConnected && !document.body.contains(f)) { clearInterval(timer); return; }
      try { const r = await P.api('GET', `/admin/conversas/${clienteId}`); f.querySelector('#ct-sub').innerHTML = `Conversa com <b>${esc(r.cliente.nome)}</b> aberta enquanto durar o trabalho de hoje.`;
        const l = f.querySelector('#ct-lista'); l.innerHTML = (r.mensagens || []).map((m) => `<div class="ct-bal ${m.de === 'cliente' ? '' : 'eu'}">${m.texto ? esc(m.texto) : ''}${m.foto ? `<img src="${P.img(m.foto)}" alt="Foto">` : ''}<small>${m.de === 'cliente' ? esc(nome1(r.cliente.nome)) : 'Você'} · ${new Date(m.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small></div>`).join('') || '<p class="sub">Nenhuma mensagem ainda hoje.</p>'; l.scrollTop = l.scrollHeight; }
      catch (e) { clearInterval(timer); f.querySelector('#ct-sub').textContent = e.message; f.querySelector('#ct-form').hidden = true; } };
    await pintar(); timer = setInterval(pintar, 8000);
    f.querySelector('#ct-form').onsubmit = async (ev) => { ev.preventDefault(); const t = f.querySelector('#ct-txt'); const v = t.value.trim(); if (!v) return; t.value = '';
      try { await P.api('POST', `/admin/conversas/${clienteId}`, { texto: v }); pintar(); } catch (e) { t.value = v; P.toast(e.message, 5000); } };
  };
  async function faixaConversa() {
    if (!ehPerfil() || !/^#\/(inicio|visitas|roteiro|agenda)?$/.test(location.hash.split('?')[0] || '#/')) return;
    let r; try { r = await P.api('GET', '/admin/conversa/trabalho'); } catch (e) { return; }
    const main = document.querySelector('#conteudo, main, .conteudo'); if (!main) return; let b = document.getElementById('ct-faixa');
    const ab = (r.abertas || []).filter((x, i, a) => a.findIndex((y) => y.cliente_id === x.cliente_id) === i);
    if (!ab.length) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'ct-faixa'; b.className = 'ct-faixa'; main.prepend(b); }
    b.innerHTML = `<b>💬 Conversa aberta na hora do trabalho</b>${ab.map((x) => `<button type="button" class="bt peq verde" data-ct="${x.cliente_id}">Falar com o cliente da visita das ${String(Math.floor((x.desde + 30) / 60)).padStart(2, '0')}:${String((x.desde + 30) % 60).padStart(2, '0')}</button>`).join('')}<small>Fecha quando você bate a saída.</small>`;
    b.onclick = (ev) => { const bt = ev.target.closest('[data-ct]'); if (bt) P.conversaTrabalho(Number(bt.dataset.ct)); };
  }
  addEventListener('hashchange', () => { setTimeout(faixaConversa, 900); setTimeout(faixaConversa, 2600); }); setTimeout(faixaConversa, 2500); setInterval(() => { if (!document.hidden) faixaConversa(); }, 120000);
  P.faixaConversa = faixaConversa;
})();
