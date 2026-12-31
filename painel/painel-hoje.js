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

  // ------------------------------------------------ 🎨 cores da pelagem a partir da foto
  const hex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const dist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  const sat = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
  function coresDosPixels(px) {   // px: [[r,g,b,peso]...] → k-means simples (k=4), o centro da foto pesa mais
    let cs = [px[0], px[Math.floor(px.length / 3)], px[Math.floor(px.length * 2 / 3)], px[px.length - 1]].map((p) => p.slice(0, 3));
    for (let it = 0; it < 8; it++) {
      const soma = cs.map(() => [0, 0, 0, 0]);
      for (const p of px) { let k = 0, m = Infinity; cs.forEach((c, i) => { const d = dist(p, c); if (d < m) { m = d; k = i; } }); const w = p[3]; soma[k][0] += p[0] * w; soma[k][1] += p[1] * w; soma[k][2] += p[2] * w; soma[k][3] += w; }
      cs = soma.map((s, i) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cs[i]));
      cs.peso = soma.map((s) => s[3]);
    }
    const tot = cs.peso.reduce((a, b) => a + b, 0) || 1;
    const l = cs.map((c, i) => ({ c, w: cs.peso[i] / tot })).filter((x) => x.w > 0.04).sort((a, b) => b.w - a.w);
    const base = l[0].c;
    const claros = l.filter((x) => x !== l[0] && lum(x.c) > lum(base) + 45 && lum(x.c) > 150 && x.w > 0.08);
    const barriga = claros.length ? claros[0].c : null;
    const outras = l.filter((x) => x !== l[0] && (!barriga || x.c !== barriga) && dist(x.c, base) > 60 && x.w > 0.1);
    const manchas = outras.length ? outras[0].c : null;
    const padrao = manchas && barriga && sat(manchas) > 0.25 ? 'tricolor' : manchas ? 'manchas' : 'liso';
    return { base: hex(...base), manchas: manchas ? hex(...manchas) : null, barriga: barriga ? hex(...barriga) : null, padrao };
  }
  P.coresDaFoto = (url) => new Promise((ok, falhou) => {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async';
    im.onload = () => { try {
      const N = 56; const cv = document.createElement('canvas'); cv.width = N; cv.height = N; const cx = cv.getContext('2d', { willReadFrequently: true });
      const lado = Math.min(im.naturalWidth, im.naturalHeight); cx.drawImage(im, (im.naturalWidth - lado) / 2, (im.naturalHeight - lado) / 2, lado, lado, 0, 0, N, N);
      const d = cx.getImageData(0, 0, N, N).data; const px = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; if (d[i + 3] < 200) continue; const dx = (x - N / 2) / (N / 2), dy = (y - N / 2) / (N / 2); const w = Math.max(0.05, 1 - Math.sqrt(dx * dx + dy * dy)); px.push([d[i], d[i + 1], d[i + 2], w * w]); }
      ok(coresDosPixels(px));
    } catch (e) { falhou(e); } };
    im.onerror = () => falhou(new Error('foto não abriu')); im.src = url;
  });

  // ------------------------------------------------ 🐱🐶 personagem animado (SVG) com as cores do pet
  let nSvg = 0;
  P.petAnimado = function (pet, tam) {
    const c = (pet && pet.cores) || {}; const gato = (pet && pet.especie) === 'gato'; const id = 'pa' + (++nSvg);
    const base = c.base || (gato ? '#B9A89A' : '#C98B5B'), manchas = c.manchas || null, barriga = c.barriga || '#F6EBDD';
    const escuro = lum([parseInt(base.slice(1, 3), 16), parseInt(base.slice(3, 5), 16), parseInt(base.slice(5, 7), 16)]) < 90;
    const traco = escuro ? '#0d0806' : '#3a2414'; const olho = gato ? '#8BC34A' : '#3a2414';
    const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; const tri = c.padrao === 'tricolor' && manchas; const segunda = tri ? (lum(rgb(manchas)) > 110 ? '#2b2220' : '#E8893A') : null;
    const patchCorpo = manchas ? `<ellipse cx="58" cy="78" rx="16" ry="11" fill="${manchas}" clip-path="url(#${id}c)"/>${tri ? `<ellipse cx="38" cy="86" rx="11" ry="8" fill="${segunda}" clip-path="url(#${id}c)"/>` : ''}` : '';
    const patchCab = manchas ? `<path d="M36 30 Q50 22 60 32 Q52 40 40 40 Z" fill="${manchas}" clip-path="url(#${id}h)"/>` : '';
    const svg = gato
      ? `<svg viewBox="0 0 100 110" class="pa pa-gato" aria-hidden="true"><defs><clipPath id="${id}c"><ellipse cx="50" cy="82" rx="26" ry="22"/></clipPath><clipPath id="${id}h"><circle cx="50" cy="42" r="23"/></clipPath></defs>
          <path class="pa-rabo" d="M74 92 Q96 86 90 62 Q88 54 82 58 Q88 70 76 82" fill="${base}" stroke="${traco}" stroke-width="1.6"/>
          <ellipse cx="50" cy="82" rx="26" ry="22" fill="${base}" stroke="${traco}" stroke-width="1.6"/>${patchCorpo}<ellipse cx="50" cy="88" rx="13" ry="14" fill="${barriga}"/>
          <g class="pa-cab"><path class="pa-orelha e" d="M29 33 L31 12 L46 24 Z" fill="${base}" stroke="${traco}" stroke-width="1.6"/><path class="pa-orelha d" d="M71 33 L69 12 L54 24 Z" fill="${base}" stroke="${traco}" stroke-width="1.6"/>
            <path d="M33 28 L34 18 L42 25 Z M67 28 L66 18 L58 25 Z" fill="#F4B6C2"/><circle cx="50" cy="42" r="23" fill="${base}" stroke="${traco}" stroke-width="1.6"/>${patchCab}
            <ellipse cx="50" cy="52" rx="11" ry="8" fill="${barriga}"/><g class="pa-olhos"><ellipse cx="41" cy="40" rx="4.2" ry="5.2" fill="${olho}"/><ellipse cx="59" cy="40" rx="4.2" ry="5.2" fill="${olho}"/><ellipse cx="41" cy="40" rx="1.4" ry="4" fill="#111"/><ellipse cx="59" cy="40" rx="1.4" ry="4" fill="#111"/></g>
            <path d="M47.5 49 L52.5 49 L50 52 Z" fill="#E88A9A"/><path d="M50 52 Q47 55 44 54 M50 52 Q53 55 56 54" stroke="${traco}" stroke-width="1.2" fill="none"/>
            <path d="M30 48 L40 50 M30 53 L40 52 M70 48 L60 50 M70 53 L60 52" stroke="${escuro ? '#bbb' : '#6b5040'}" stroke-width="0.9"/></g></svg>`
      : `<svg viewBox="0 0 100 110" class="pa pa-cao" aria-hidden="true"><defs><clipPath id="${id}c"><ellipse cx="50" cy="82" rx="27" ry="22"/></clipPath><clipPath id="${id}h"><circle cx="50" cy="42" r="23"/></clipPath></defs>
          <path class="pa-rabo" d="M75 80 Q92 70 90 56" fill="none" stroke="${base}" stroke-width="7" stroke-linecap="round"/>
          <ellipse cx="50" cy="82" rx="27" ry="22" fill="${base}" stroke="${traco}" stroke-width="1.6"/>${patchCorpo}<ellipse cx="50" cy="88" rx="14" ry="14" fill="${barriga}"/>
          <g class="pa-cab"><circle cx="50" cy="42" r="23" fill="${base}" stroke="${traco}" stroke-width="1.6"/>${patchCab}
            <path class="pa-orelha e" d="M30 28 Q18 34 22 56 Q30 52 34 36 Z" fill="${manchas || base}" stroke="${traco}" stroke-width="1.6"/><path class="pa-orelha d" d="M70 28 Q82 34 78 56 Q70 52 66 36 Z" fill="${manchas || base}" stroke="${traco}" stroke-width="1.6"/>
            <ellipse cx="50" cy="53" rx="13" ry="10" fill="${barriga}"/><g class="pa-olhos"><circle cx="41" cy="39" r="3.6" fill="${olho}"/><circle cx="59" cy="39" r="3.6" fill="${olho}"/><circle cx="42" cy="38" r="1.1" fill="#fff"/><circle cx="60" cy="38" r="1.1" fill="#fff"/></g>
            <ellipse cx="50" cy="48.5" rx="4.5" ry="3.2" fill="#2a1a12"/><path d="M50 51.5 Q50 55 46 56 M50 51.5 Q50 55 54 56" stroke="${traco}" stroke-width="1.2" fill="none"/><path class="pa-lingua" d="M47 56 Q50 63 53 56 Z" fill="#E86A7A"/></g></svg>`;
    return `<span class="pa-box" style="--pa:${tam || 96}px">${svg}</span>`;
  };
  // arte do pet: personagem com as cores dele; tem foto e ainda não tem cores → tira as cores agora (uma vez) e guarda
  const fila = new Set();
  P.petArte = function (pet, tam) {
    if (pet && pet.foto && !pet.cores && pet.id && !fila.has(pet.id)) { fila.add(pet.id);
      P.coresDaFoto(P.img(pet.foto)).then((cores) => { cores.foto = pet.foto; pet.cores = cores; document.querySelectorAll(`[data-pa-pet="${pet.id}"]`).forEach((el) => { el.innerHTML = P.petAnimado(pet, tam); });
        P.api('POST', `/admin/pets/${pet.id}/cores`, { cores }).catch(() => {}); }).catch(() => {}); }
    return `<span class="pa-arte" data-pa-pet="${pet && pet.id ? pet.id : ''}">${P.petAnimado(pet || {}, tam)}</span>`;
  };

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
          <div class="eh-bts">${v.cliente_telefone ? `<a class="bt peq verde" href="${P.zap(v.cliente_telefone)}" target="_blank" rel="noopener">💬 Cliente</a>` : ''}${rota(v) ? `<a class="bt peq claro" href="${rota(v)}" target="_blank" rel="noopener">🗺️ Rota</a>` : ''}<button type="button" class="bt peq laranja" data-eh-v="${v.id}">▶ Abrir</button></div></div></article>`; };
    const cabPessoa = (k) => { if (k === 'ninguem') return `<div class="eh-p sem"><span class="eh-pfoto">⚠️</span><div><b>Sem ninguém definido</b><small>Escolha quem vai em Montar escala</small></div></div>`;
      const e = pessoa[k] || { nome: (grupos[k][0] || {}).cuidador, id: k }; const vs = grupos[k]; const agora = vs.find((v) => v.status === 'em_andamento');
      return `<div class="eh-p"><span class="eh-pfoto">${P.fotoV ? P.fotoV(e, 48) : P.ava(e.nome, e.foto)}</span><div><b>${esc(e.nome || 'Equipe')}${e.origem === 'rodrigues' ? ' <i class="eh-rod">Rodrigues</i>' : ''}</b><small>${vs.length} horário${vs.length > 1 ? 's' : ''} hoje${agora ? ` · 🟢 na casa de ${esc(nome1(agora.cliente))}` : ''}</small></div>${e.telefone ? `<a class="eh-zap" href="${P.zap(e.telefone)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(nome1(e.nome))}">💬</a>` : ''}</div>`; };
    const ordem = Object.keys(grupos).sort((a, b) => (a === 'ninguem' ? -1 : b === 'ninguem' ? 1 : 0));
    const feitas = l.filter((v) => v.status === 'feita').length, andando = l.filter((v) => v.status === 'em_andamento').length, atras = l.filter(atrasado).length;
    el.innerHTML = `<div class="titulo-tela"><h2>📋 Escalas de hoje</h2><p class="sub">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · quem vai em cada casa</p></div>
      <div class="eh-kpis"><div><b>${l.length}</b><small>horários</small></div><div class="ok"><b>${andando}</b><small>acontecendo</small></div><div><b>${feitas}</b><small>feitos</small></div><div class="${atras ? 'ver' : ''}"><b>${atras}</b><small>sem ponto</small></div></div>
      ${l.length ? ordem.map((k) => `<section class="eh-grupo">${cabPessoa(k)}${grupos[k].map(cartao).join('')}</section>`).join('') : P.vazio('Nenhum horário hoje. 🎉')}
      <div class="linha-bts" style="margin-top:12px"><a class="bt laranja" href="#/montar">🗓️ Montar escala</a><a class="bt claro" href="#/feitas">📚 Escalas feitas</a></div>`;
    el.onclick = (ev) => { const b = ev.target.closest('[data-eh-v]'); if (b && P.abrirVisita) P.abrirVisita(Number(b.dataset.ehV), () => P.telas.hoje(el)); };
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
