// ======================================================================
// Site da pet sitter: apresentação + conta do cliente (pets, contratar, Pix, visitas, relatórios, conversa).
// Todo o conteúdo vem do servidor e é editado no painel (APK). Nada aqui é ligado a outro sistema.
// ======================================================================
(function () {
  'use strict';
  const CFG = window.PET_CONFIG || {};
  const API = (/\.onrender\.com$/.test(location.hostname) || location.port === '4800') ? '/api' : (CFG.API_BASE || '/api');
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (n) => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brl0 = (n) => 'R$ ' + Math.round(Number(n || 0)).toLocaleString('pt-BR');
  // (v5.3) 📅 a diária: o preço do pet cobre 2 horas por dia; ⏱️ hora extra à parte, se couber na agenda
  const diariaDe = (K) => ({ d: (K && (K.valor_dia || K.valor_hora)) || { cao: 0, gato: 0 }, x: (K && K.valor_hora_extra) || null, h: Number(K && K.horas_incluidas) || 2 });
  // (v5.4) o que o Administrador muda em Preços aparece no site na hora. Nos textos: {horas}, {diaria_cao}, {diaria_gato}, {extra_cao}, {extra_gato}, {horas_mais_1}
  function fichas() { const { d, x, h } = diariaDe(((S.site || {}).planos || {}).casa); return { horas: h, horas_mais_1: h + 1, diaria_cao: brl0(d.cao), diaria_gato: brl0(d.gato), extra_cao: x ? brl0(x.cao) : '', extra_gato: x ? brl0(x.gato) : '' }; }
  const trocaFichas = (t, F) => (typeof t === 'string' && t.indexOf('{') >= 0 ? t.replace(/\{(horas|horas_mais_1|diaria_cao|diaria_gato|extra_cao|extra_gato)\}/g, (m, k) => String(F[k] ?? m)) : t);
  function prepararSite(D) {
    const anda = (o, F) => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { if (typeof o[k] === 'string') o[k] = trocaFichas(o[k], F); else anda(o[k], F); } };
    const ant = S.site; S.site = D; const F = fichas(); S.site = ant;
    anda(D.site, F); if (D.planos && D.planos.casa) anda(D.planos.casa.visitas_dia, F); return D;
  }
  // abriu a página de planos ou o Contratar: confere se os preços mudaram (quem já estava com o site aberto também vê o valor novo)
  let siteEm = Date.now();
  async function renovarSite(forca) {
    if (!forca && Date.now() - siteEm < 30000) return; siteEm = Date.now();
    try { const novo = prepararSite(await api('GET', '/publico/site')); const mudou = JSON.stringify(novo.planos) !== JSON.stringify(S.site.planos) || JSON.stringify(novo.site) !== JSON.stringify(S.site.site); S.site = novo; if (mudou) rotear(); } catch (e) { /* sem internet: fica com o que já tinha */ }
  }
  // (v5.4) 🐶💬🐱 a conta que os pets fizeram: vende a diária mostrando quanto sai cada hora (valores de Preços, na hora)
  function falasConta(P) {
    const { d, x, h } = diariaDe(P.casa); const dc = Number(d.cao) || 0, dg = Number(d.gato) || 0, xc = x ? Number(x.cao) || 0 : 0;
    const hr = (v, n) => brl(Math.round(v / n * 100) / 100);
    const f = [['c', `Psiu, Mia! Viu quanto custa a minha diária aqui? <b>${brl0(dc)}</b>.`], ['g', `${brl0(dc)}? E isso dá quanto tempo de gente cuidando de você?`]];
    if (h > 1) f.push(['c', `Até <b>${h} horas por dia</b>. Faz a conta: ${brl0(dc)} ÷ ${h} = <b>${hr(dc, h)} por hora</b> de comida, água fresca, brincadeira e carinho.`]);
    else f.push(['c', `<b>1 hora por dia</b>, com comida, água fresca, brincadeira e carinho.`]);
    if (dg) f.push(['g', `E gato sai ainda mais em conta: a minha diária é <b>${brl0(dg)}</b>${h > 1 ? `, dá <b>${hr(dg, h)} a hora</b>` : ''}. E ainda limpam a caixinha. 😼`]);
    if (h > 1) f.push(['c', `Precisa só de 1 hora? Pode pedir, o valor é o mesmo. Por isso, usa as ${h} horas: é aí que compensa!`]);
    if (xc) { f.push(['g', `E se o humano demorar para voltar?`]); f.push(['c', `Tem hora extra: <b>+ ${brl0(xc)} por hora</b>, colada no horário, com o cuidador ainda aqui em casa. Pede já no pedido, que encaixa mais fácil!`]); }
    f.push(['g', `Fechou. Chama lá, humano! 🐾`]);
    const linhas = [[`1 hora`, dc, h > 1 ? 'mesmo valor da diária' : ''], ...(h > 1 ? [[`${h} horas`, dc, `${hr(dc, h)} a hora`, true]] : []), ...(xc ? [[`${h + 1} horas`, dc + xc, `diária + 1 hora extra`]] : [])];
    return { f, linhas };
  }
  function blocoConta(P) {
    const { f, linhas } = falasConta(P);
    return `<section class="sec revela" id="conta-pets" aria-label="Quanto sai cada hora"><div class="titulo-sec"><div><h2>A conta que o Pipoca fez</h2><p class="sub-sec">Quanto sai cada hora de cuidado com 1 cão. O valor é por pet.</p></div></div>
      <div class="conta-pets"><div class="cp-chat ${animOk('trilha') ? 'espera' : ''}" id="cp-chat" role="log" aria-live="off">${f.map(([q, t], i) => `<div class="cpm ${q === 'c' ? 'de-cao' : 'de-gato'}" data-i="${i}"><span class="cpm-ava" aria-hidden="true">${q === 'c' ? Ilustra.cao : Ilustra.gato}</span><div class="cpm-bal"><small>${q === 'c' ? 'Pipoca, o cão' : 'Mia, a gata'}</small><p>${t}</p></div></div>`).join('')}
</div>
        <div class="cp-tabela"><b>A conta do dia (1 cão)</b>${linhas.map(([n, v, obs, top]) => `<div class="cpt ${top ? 'top' : ''}"><span>${n}</span><b>${brl0(v)}</b><small>${top ? '⭐ ' : ''}${obs}</small></div>`).join('')}
          <a class="bt laranja" href="${S.token ? '#/area/contratar' : '#/criar'}">Ver horários livres</a><button type="button" class="bt claro peq" id="cp-denovo">▶ Ver a conversa de novo</button></div></div></section>`;
  }
  function ligarConta() {
    const ch = $('#cp-chat'); if (!ch) return; const ms = $$('.cpm', ch);
    const tudo = () => { clearTimeout(S.tmConta); ms.forEach((m) => { m.classList.remove('dig'); m.classList.add('on'); }); };
    const tocar = () => { clearTimeout(S.tmConta); ms.forEach((m) => m.classList.remove('on', 'dig')); ch.classList.add('tocando'); let i = 0;   // "digitando…" no lugar de cada fala, sem pular a tela
      ch.classList.add('espera');
      const prox = () => { if (!ch.isConnected) return; if (i >= ms.length) { ch.classList.remove('tocando'); return; } const m = ms[i]; m.classList.add('dig');
        S.tmConta = setTimeout(() => { m.classList.remove('dig'); m.classList.add('on'); i++; S.tmConta = setTimeout(prox, 700); }, 650 + Math.min(900, m.textContent.length * 12)); };
      prox(); };
    const denovo = $('#cp-denovo'); if (denovo) denovo.onclick = () => (animOk('trilha') ? tocar() : tudo());
    if (!animOk('trilha') || !('IntersectionObserver' in window)) { ch.classList.remove('espera'); return tudo(); }
    const ob = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { ob.disconnect(); tocar(); } }, { threshold: 0.35 }); ob.observe(ch);
  }
  const hTxt0 = (h) => { const [a, b] = String(h || '18:00').split(':'); return b === '00' ? Number(a) + 'h' : Number(a) + 'h' + b; };
  function blocoDiaria(P) {
    const K = P.casa; const { d, x, h } = diariaDe(K); const PS = P.passeio_hora;
    return `<div class="diaria">
      <div class="dia-card">
        <span class="dia-rot">📅 Diária, por pet</span>
        <div class="dia-precos"><div><span aria-hidden="true">🐶</span><b>${brl0(d.cao)}</b><small>por cão, por dia</small></div><div><span aria-hidden="true">🐱</span><b>${brl0(d.gato)}</b><small>por gato, por dia</small></div></div>
        <p class="dia-inclui">Cada diária dá direito a <b>até ${h} horas de cuidado no dia</b> (${h} horários de 1 hora).</p>
        <ul class="dia-regras">${K.horarios_seguidos === true ? `<li><i aria-hidden="true">⭐</i><span><b>Horários seguidos, no mesmo local:</b> ex.: das 9h às ${9 + h}h.</span></li>` : `<li><i aria-hidden="true">⏰</i><span><b>Você escolhe o 1º e o 2º horário.</b> O ideal é um perto do outro: um de manhã e outro à tarde (ex.: 9h e 14h). Pelo mesmo valor da diária.</span></li>`}
          ${(() => { const A = { ativo: true, valor: 10, desde: '18:00', ...(K.adicional_noturno || {}) }; return A.ativo !== false && Number(A.valor) > 0 ? `<li><i aria-hidden="true">🌙</i><span><b>Horário da noite</b> (a partir das ${hTxt0(A.desde)}): + ${brl0(A.valor)} por dia.</span></li>` : ''; })()}
          ${K.horarios_seguidos === true ? `<li><i aria-hidden="true">💬</i><span><b>Horários separados no mesmo dia?</b> Só combinando com o suporte, conforme a região. Cada horário separado conta como uma diária nova.</span></li>` : ''}
          ${K.saida_cao && K.saida_cao.ativo !== false && K.saida_cao.inclusa !== false ? `<li><i aria-hidden="true">🦮</i><span><b>Cães: saidinha de ${Number(K.saida_cao.minutos) || 30} min inclusa</b> em cada horário de 1 hora (na diária de ${h} horas são ${h} saidinhas).${PS && PS.ativo !== false ? ` Quer um passeio à parte? ${brl0(PS.valor_hora)} por hora, na opção Só passeio.` : ''}</span></li>` : ''}
          ${K.ultima_hora && K.ultima_hora.ativo !== false ? `<li><i aria-hidden="true">⚡</i><span><b>Pedido de última hora</b> (para hoje${Number(K.ultima_hora.dias) >= 1 ? ' ou amanhã' : ''}), se tiver horário livre: diária de 🐶 ${brl0((K.ultima_hora.valor_dia || {}).cao)} e 🐱 ${brl0((K.ultima_hora.valor_dia || {}).gato)} por pet, com ${h} horas por direito. Pedido feito à noite (a partir das ${hTxt0(K.ultima_hora.noite_desde)}) para o mesmo dia: só ${Number(K.ultima_hora.noite_horas) || 1} hora naquele dia.</span></li>` : `<li><i aria-hidden="true">⚡</i><span><b>Só 1 hora ou de última hora?</b> Pode pedir, se tiver horário livre: o valor é o mesmo da diária, sem taxa.</span></li>`}</ul>
      </div>
      ${x ? `<div class="dia-card extra">
        <span class="dia-rot">⏱️ Precisa de mais tempo? Hora extra</span>
        <div class="dia-precos"><div><span aria-hidden="true">🐶</span><b>+ ${brl0(x.cao)}</b><small>por hora, por cão</small></div><div><span aria-hidden="true">🐱</span><b>+ ${brl0(x.gato)}</b><small>por hora, por gato</small></div></div>
        <div class="dia-conta" aria-label="Exemplo de conta"><small>Exemplo: 1 cão, ${h + 1} horas no dia</small>
          <div><span>Diária (${h} horas)</span><b>${brl0(d.cao)}</b></div><div><span>+ 1 hora extra</span><b>${brl0(x.cao)}</b></div><div class="tot"><span>Total do dia</span><b>${brl0(Number(d.cao) + Number(x.cao))}</b></div></div>
        <p class="dia-aviso"><b>A hora extra é colada no seu horário</b>, com o cuidador de animais ainda na casa. Um horário separado no mesmo dia (ex.: de manhã e outro à noite) não é hora extra: é uma diária nova. Depende da nossa agenda: conferimos e confirmamos no app. Se não couber, você paga só a diária.</p>
      </div>` : ''}
    </div>
    ${PS && PS.ativo !== false ? `<p class="dia-passeio"><span aria-hidden="true">🦮</span> <b>Passeio por fora</b> (além da saidinha inclusa): ${(PS.horas || []).map(Number).includes(0.5) && PS.valor_meia ? `30 min ${brl0(PS.valor_meia)} · ` : ''}1 hora ${brl0(PS.valor_hora)}, por cão.</p>` : ''}`;
  }
  const dataBR = (s) => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
  const hojeISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const somaDias = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const DSEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const HOR = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
  const ST_VIS = { agendada: 'Agendada', em_andamento: 'Acontecendo agora', feita: 'Feita', cancelada: 'Cancelada', falta: 'Não aconteceu', dispensada: 'Dispensado por você' };
  const ST_PAG = { pendente: 'Aguardando pagamento', em_analise: 'Comprovante em análise', pago: 'Pago', cancelado: 'Cancelado' };
  const ST_CT = { em_analise: 'Esperando confirmação', recusado: 'Não deu desta vez', aguardando_pagamento: 'Aguardando pagamento', ativo: 'Ativo', pausado: 'Pausado', concluido: 'Concluído', cancelado: 'Cancelado' };
  const PERSONALIDADE = ['Brincalhão', 'Dócil', 'Tímido', 'Medroso', 'Agitado', 'Calmo', 'Carente', 'Independente', 'Late/mia muito', 'Puxa na guia', 'Foge', 'Ciumento', 'Come rápido', 'Destrói coisas', 'Bravo com estranhos'];

  const S = { site: null, token: null, perfil: null, pets: [], cont: {}, poll: null, carrinho: [] };
  try { S.carrinho = JSON.parse(localStorage.getItem('pet_carrinho') || '[]').filter((x) => x && x.id && x.qtd > 0); } catch (e) { S.carrinho = []; }
  const salvarCarrinho = () => { try { localStorage.setItem('pet_carrinho', JSON.stringify(S.carrinho)); } catch (e) {} };
  const TEMAS = { classico: { n: 'Clássico', c: ['#FFF7EC', '#FF8A3D', '#2B1B12'] }, noite: { n: 'Noite', c: ['#1A110B', '#FFC94A', '#FBEFE2'] }, menta: { n: 'Menta', c: ['#F1F8F3', '#2E9E6A', '#12352A'] },
    lavanda: { n: 'Lavanda', c: ['#F7F3FF', '#7E57C2', '#2A1E46'] }, oceano: { n: 'Oceano', c: ['#F1F7FB', '#1E88B6', '#10283A'] } };
  function preferencia(k) { let v = null; try { v = localStorage.getItem('pet_' + k); } catch (e) {} if (!v && S.perfil && S.perfil.preferencias) v = S.perfil.preferencias[k]; const g = (S.site && S.site.geral) || {};
    if (k === 'tema') { const lib = g.temas_liberados || Object.keys(TEMAS); if (!v || !lib.includes(v) || g.cliente_escolhe_aparencia === false) v = g.tema_padrao || 'classico'; return TEMAS[v] ? v : 'classico'; }
    if (k === 'layout') { if (!v || g.cliente_escolhe_aparencia === false) v = g.layout_padrao || 'topo'; return v === 'lateral' ? 'lateral' : 'topo'; } return v; }
  function aplicarAnimacoes() { const a = (S.site.site.animacoes) || {}; const h = document.documentElement; h.dataset.anim = a.nivel || 'completa';
    ['mascotes', 'trilha', 'faixa', 'confete', 'cartoes'].forEach((k) => { h.classList.toggle('sem-' + k, a[k] === false); }); }
  const animOk = (k) => { const a = (S.site && S.site.site.animacoes) || {}; return a.nivel !== 'nenhuma' && a[k] !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches; };
  function aplicarTema() { const t = preferencia('tema'); document.documentElement.dataset.tema = t; aplicarMarca(); const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = TEMAS[t].c[0]; }
  function confete() { if (!animOk('confete')) return; const c = document.createElement('div'); c.className = 'confete'; const cores = ['#FF8A3D', '#FFD45C', '#7E57C2', '#2E9E6A'];
    for (let i = 0; i < 26; i++) { const p = document.createElement('span'); p.innerHTML = Ilustra.pata; p.style.left = Math.random() * 100 + '%'; p.style.color = cores[i % 4]; p.style.animationDuration = (1.6 + Math.random() * 1.4) + 's'; p.style.animationDelay = Math.random() * 0.4 + 's'; c.appendChild(p); }
    document.body.appendChild(c); setTimeout(() => c.remove(), 3500); }
  function contar(el) { const alvo = Number(el.dataset.alvo || 0); const reais = !!el.dataset.brl; const dec = !reais && String(el.dataset.alvo).includes('.') ? 1 : 0; const t0 = performance.now(); const dur = 1200;
    const fmt = (v) => (reais ? brl(v) : dec ? v.toFixed(1).replace('.', ',') : Math.round(v).toLocaleString('pt-BR'));
    const passo = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = fmt(k >= 1 ? alvo : alvo * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(passo); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) el.textContent = fmt(alvo); else requestAnimationFrame(passo); }
  try { S.token = localStorage.getItem('pet_token'); } catch (e) { S.token = null; }
  const guardarToken = (t) => { S.token = t; try { t ? localStorage.setItem('pet_token', t) : localStorage.removeItem('pet_token'); } catch (e) {} };
  const img = (id) => id ? API + '/arquivos/' + id + (S.token ? '?t=' + encodeURIComponent(S.token) : '') : '';
  // (v5.8.36) 📎 arquivo do diário (PDF, documento, foto em outro formato): um cartãozinho que abre/baixa
  const arqChip = (id, nome, mime) => { const n = String(nome || 'arquivo'); const ic = /pdf/i.test(mime || n) ? '📄' : /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(n) || /^image\//.test(mime || '') ? '🖼️' : '📎';
    return `<a class="reg-arq" href="${img(id)}" target="_blank" rel="noopener" title="Abrir ${esc(n)}"><b>${ic}</b><small>${esc(n)}</small></a>`; };
  const imgPub = (id) => id ? API + '/arquivos/' + id : '';

  // ------------------------------------------------ comunicação com o servidor
  async function api(metodo, caminho, corpo) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 70000);
    const lento = setTimeout(() => toast('Ligando o servidor… pode levar até 1 minuto na primeira vez.', 9000), 4500);
    try {
      const r = await fetch(API + caminho, { method: metodo, headers: Object.assign({ 'Content-Type': 'application/json' }, S.token ? { Authorization: 'Bearer ' + S.token } : {}), body: corpo ? JSON.stringify(corpo) : undefined, signal: ctl.signal });
      let j = null; try { j = await r.json(); } catch (e) { j = null; }
      if (r.status === 401 && S.token && !/entrar|cadastro/.test(caminho)) { sair(true); throw new Error((j && j.erro) || 'Entre de novo.'); }
      if (!r.ok) throw new Error((j && j.erro) || 'Não deu certo. Tente de novo.');
      return j;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('O servidor demorou demais. Confira a internet e tente de novo.');
      if (e instanceof TypeError) throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.');
      throw e;
    } finally { clearTimeout(tm); clearTimeout(lento); }
  }
  let tmToast = null;
  function toast(t, ms) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tmToast); tmToast = setTimeout(() => el.classList.remove('on'), ms || 3200); }
  const carregando = (t) => `<div class="carregando">${Ilustra.pata}${Ilustra.pata}${Ilustra.pata} ${esc(t || 'Carregando…')}</div>`;
  function erroNa(el, e) { el.innerHTML = `<div class="vazio">${Ilustra.gato}<p>${esc(e.message)}</p><button class="bt claro" data-recarregar>Tentar de novo</button></div>`; }

  // ------------------------------------------------ fotos (diminui antes de enviar; funciona no iPhone)
  // (v5.8.4) ✂️ o cliente também enquadra a foto antes de enviar (arrastar, pinça, girar, formato)
  function lerFoto(arquivo, max = 1400, opc) {
    return (window.EditorFoto ? window.EditorFoto.deArquivo(arquivo, { max, ...(opc || {}) }) : Promise.resolve(undefined))
      .then((r) => { if (r === null) throw new Error('Foto não enviada: a edição foi cancelada.'); return r || lerFotoBase(arquivo, max); });
  }
  function lerFotoBase(arquivo, max = 1400) {
    return new Promise((ok, falhou) => {
      if (!arquivo) return falhou(new Error('Nenhuma foto escolhida.'));
      if (arquivo.type === 'application/pdf') { if (arquivo.size > 5.5e6) return falhou(new Error('PDF grande demais (máximo 5 MB).')); const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => falhou(new Error('Não deu para ler o arquivo.')); return fr.readAsDataURL(arquivo); }
      const url = URL.createObjectURL(arquivo); const im = new Image();
      const desistir = setTimeout(() => cru(), 15000);
      function cru() { clearTimeout(desistir); URL.revokeObjectURL(url); if (arquivo.size > 5.5e6) return falhou(new Error('Não deu para preparar esta foto. Tente outra (ou um print dela).')); const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => falhou(new Error('Não deu para ler a foto.')); fr.readAsDataURL(arquivo); }
      im.onload = () => {
        clearTimeout(desistir);
        try { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
          const x = c.getContext('2d'); if (!x) return cru(); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); const d = c.toDataURL('image/jpeg', 0.85); if (!d || d.length < 100) return cru(); ok(d); } catch (e) { cru(); }
      };
      im.onerror = () => cru(); im.src = url;
    });
  }
  async function enviarFoto(arquivo, tipo) { const dataUrl = await lerFoto(arquivo); return (await api('POST', '/cliente/arquivos', { dataUrl, tipo })).id; }

  // ------------------------------------------------ marca, menu e rodapé
  // logo animada: orelha de cão (caída) + orelha de gato (em pé) numa toca redondinha; pisca e mexe as orelhas
  const LOGO = `<svg class="logo-mark" viewBox="0 0 60 52" aria-hidden="true"><path class="lm-og" d="M37 18 L46 3 Q48 1 49 4 L52 22 Z"/><rect class="lm-cara" x="8" y="13" width="44" height="36" rx="18"/>
    <path class="lm-oc" d="M17 14 C9 11 3 16 4 26 C5 33 9 35 12 31 C14 27 15 22 19 19 Z"/><g class="lm-olhos"><ellipse cx="24" cy="30" rx="2.8" ry="3.2"/><ellipse cx="38" cy="30" rx="2.8" ry="3.2"/></g>
    <path class="lm-nariz" d="M28.6 35.2 h4.8 q.9 0 .4 .8 l-2.2 2.4 q-.6.6-1.2 0 l-2.2-2.4 q-.5-.8.4-.8z"/><path class="lm-boca" d="M27 40.5 q2.2 2 4 0 q1.8 2 4 0"/><circle class="lm-bochecha" cx="17" cy="37" r="3"/><circle class="lm-bochecha" cx="45" cy="37" r="3"/></svg>`;
  // desenho da logo escolhido no painel: toca (cão+gato), patinha ou a inicial do nome
  const PATA_LOGO = `<svg class="logo-mark logo-pata" viewBox="0 0 52 52" aria-hidden="true"><circle class="lm-cara" cx="26" cy="26" r="24"/><g class="lm-dedos"><ellipse cx="15.5" cy="21" rx="4.2" ry="5.4" transform="rotate(-20 15.5 21)"/><ellipse cx="22.5" cy="14.5" rx="4.2" ry="5.6"/><ellipse cx="30.5" cy="14.5" rx="4.2" ry="5.6"/><ellipse cx="37.5" cy="21" rx="4.2" ry="5.4" transform="rotate(20 37.5 21)"/></g><path class="lm-almofada" d="M26 24c5.5 0 10.5 5.2 10.5 10 0 4-3.3 5.3-6 5.3-1.9 0-3-.9-4.5-.9s-2.6.9-4.5.9c-2.7 0-6-1.3-6-5.3 0-4.8 5-10 10.5-10z"/></svg>`;
  const logoDe = (m) => { const e = m.estilo_logo || 'dupla'; if (e === 'patinha') return PATA_LOGO; if (e === 'dupla' && window.LogoDupla) return window.LogoDupla();
    if (e === 'inicial') return `<svg class="logo-mark logo-ini" viewBox="0 0 52 52" aria-hidden="true"><circle class="lm-cara" cx="26" cy="26" r="24"/><text x="26" y="35" text-anchor="middle">${esc(String(m.nome || 'P').trim().charAt(0).toUpperCase())}</text></svg>`;
    return LOGO; };
  function aplicarMarca() {
    const m = S.site.site.marca || {}; const r = document.documentElement.style; const classico = (document.documentElement.dataset.tema || 'classico') === 'classico';
    [['--laranja', m.cor_principal], ['--cacau', m.cor_escura], ['--creme', m.cor_fundo], ['--mel', m.cor_destaque]].forEach(([k, v]) => { if (classico && v) r.setProperty(k, v); else r.removeProperty(k); });
    const anim = m.animacao_logo || (m.logo_animada === false ? 'nenhuma' : 'orelhas');
    $('#marca').className = 'marca' + (anim !== 'nenhuma' ? ' animada anim-' + anim : '');
    $('#marca').innerHTML = m.logo ? `<span class="logo-img"><img src="${imgPub(m.logo)}" alt=""></span><span class="marca-txt"><b>${esc(m.nome || '')}</b>${m.slogan ? `<small>${esc(m.slogan)}</small>` : ''}</span>`
      : `${logoDe(m)}<span class="marca-txt"><b>${esc(m.nome || 'Pet')}</b>${m.slogan ? `<small>${esc(m.slogan)}</small>` : ''}</span>`;
    $('#marca').setAttribute('aria-label', (m.nome || 'Início') + ' — página inicial');
    document.title = `${m.nome || 'Pet sitter'} — ${m.slogan || 'cuidado com cães e gatos na casa deles'}`; S.tituloPadrao = document.title;
    montarLetreiro();
  }
  function montarLetreiro() {
    const L = S.site.site.letreiro || {}; const itens = (L.itens || []).filter(Boolean); const el = $('#letreiro');
    if (!L.ativo || !itens.length) { el.hidden = true; document.documentElement.style.setProperty('--alt-letreiro', '0px'); return; }
    el.hidden = false; document.documentElement.style.removeProperty('--alt-letreiro');
    const faixa = itens.map((t) => `<span>${esc(t)}</span><i aria-hidden="true">${Ilustra.pata}</i>`).join('');
    el.innerHTML = `<div class="letreiro-in" style="--dur:${Math.max(18, itens.join('').length * 0.32)}s"><div class="letreiro-faixa">${faixa}</div><div class="letreiro-faixa" aria-hidden="true">${faixa}</div></div>`;
  }
  const iniciais = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  // (v5.7) nomes das abas do site: o administrador troca no painel (Mais › Organizar › Abas do site)
  const ABAS_SITE = { area: 'Minha área', quanto: 'Quanto custa', como: 'Como funciona', parceiros: 'Parceiros', parceiros_titulo: 'Pet shops parceiros', seja: 'Seja parceiro', quem: 'Quem somos', bairros: 'Bairros', mural: 'Mural dos Tutores' };
  const nomeAba = (k) => { const m = (S.site && S.site.site && S.site.site.menu_nomes) || {}; return String(m[k] || '').trim() || ABAS_SITE[k] || k; };
  function montarMenu() {
    const logado = !!S.token;
    const bol = (n) => (n ? `<i class="bolinha">${n > 9 ? '9+' : n}</i>` : '');
    const L = S.site.loja || {}; const loja = !!L.visivel; const nCar = S.carrinho.reduce((s, x) => s + x.qtd, 0);
    const lojaBt = loja ? `<a href="#/loja" class="loja-bt" id="loja-bt" aria-label="${esc(L.titulo || 'Lojinha')}${nCar ? ', ' + nCar + ' no carrinho' : ''}"><span class="lb-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></svg></span><span class="lb-txt">${esc(L.titulo || 'Lojinha')}</span>${nCar ? `<i class="lb-cont">${nCar}</i>` : ''}<i class="lb-estrela e1" aria-hidden="true">✦</i><i class="lb-estrela e2" aria-hidden="true">✦</i><i class="lb-estrela e3" aria-hidden="true">✦</i></a>` : '';
    const aparencia = (S.site.geral || {}).cliente_escolhe_aparencia !== false;
    const p = S.perfil || {};
    const vip = PARC && PARC.length ? `<a href="#/parceiros" class="nav-vip">${ICP.estrela}<span>${esc(nomeAba('parceiros'))}</span></a>` : '';   // (v5.7) brilhando
    const n = (k) => esc(nomeAba(k));   // (v5.7) nomes das abas editáveis no painel
    const seja = `<a href="#/seja-parceiro">${n('seja')}</a>`;
    const mur = `<a href="#/mural" class="nav-mural">💛 ${n('mural')}</a>`;   // (v5.8.43)
    const links = logado ? `<a href="#/area">${n('area')}</a><a href="#/quanto-custa">${n('quanto')}</a><a href="#/como-funciona">${n('como')}</a>${mur}${vip}${seja}<a href="#/quem-somos">${n('quem')}</a>`
      : `<a href="#/quanto-custa">${n('quanto')}</a><a href="#/como-funciona">${n('como')}</a>${mur}${vip}${seja}<a href="#/quem-somos">${n('quem')}</a><a class="so-cel" href="#/" data-rolar="area-atendida">${n('bairros')}</a>`;
    const contaCel = logado ? `<div class="nav-conta so-cel"><a href="#/area/avisos">Avisos${bol(S.cont.avisos)}</a><a href="#/area/dados">Meus dados</a>${loja ? '<a href="#/loja/pedidos">Meus pedidos</a>' : ''}${aparencia ? '<a href="#/" data-aparencia>Cores do site</a>' : ''}<button class="bt claro cheio" data-sair>Sair</button></div>`
      : `<div class="nav-conta so-cel"><a class="bt claro cheio" href="#/entrar">Entrar</a><a class="bt cheio" href="#/criar">Criar conta</a></div>`;
    $('#nav').innerHTML = links + contaCel;
    const libT = (S.site.geral || {}).temas_liberados || Object.keys(TEMAS); const escuro = preferencia('tema') === 'noite';
    const temaBt = aparencia && libT.includes('noite') && libT.some((k) => k !== 'noite' && TEMAS[k]) ? `<button type="button" class="tema-bt" id="tema-bt" aria-label="${escuro ? 'Usar tema claro' : 'Usar tema escuro'}" title="${escuro ? 'Tema claro' : 'Tema escuro'}">${escuro
      ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>'}</button>` : '';
    $('#topo-acoes').innerHTML = lojaBt + temaBt + (logado
      ? `<a class="ico-topo so-pc" href="#/area/avisos" aria-label="Avisos"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>${bol(S.cont.avisos)}</a>
        <div class="conta so-pc"><button class="conta-bt" id="conta-bt" aria-haspopup="true" aria-expanded="false"><span class="ava-topo">${esc(iniciais(p.nome))}</span><span class="conta-nome">${esc((p.nome || 'Minha conta').split(' ')[0])}</span><svg class="seta" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>
          <div class="conta-menu" id="conta-menu" role="menu"><a href="#/area" role="menuitem">🏡 Minha área</a><a href="#/area/patinhas" role="menuitem">🐾 Minhas patinhas</a>${loja ? '<a href="#/loja/pedidos" role="menuitem">🛍️ Meus pedidos</a>' : ''}<a href="#/area/dados" role="menuitem">👤 Meus dados</a>${aparencia ? '<button data-aparencia role="menuitem">🎨 Cores do site</button>' : ''}<button data-sair role="menuitem">↩ Sair</button></div></div>`
      : `<a class="entrar-link so-pc" href="#/entrar">Entrar</a><a class="bt pequeno so-pc" href="#/criar">Criar conta</a>`);
    const c = S.site.site.contato || {}; const m = S.site.site.marca || {};
    $('#rodape').innerHTML = `<div class="rodape-in"><div class="rodape-marca">${m.logo ? `<img src="${imgPub(m.logo)}" alt="" style="height:34px">` : logoDe(m)}<div><b style="font:700 22px var(--serif);color:var(--cacau)">${esc(m.nome)}</b><br>${esc(c.rodape || '')} · ${esc(c.cidade || '')}</div></div>
      <div style="display:flex;gap:16px;flex-wrap:wrap">${loja ? `<a href="#/loja">${esc(L.titulo || 'Lojinha')}</a>` : ''}<a href="#/" data-instalar-app>📲 Baixar o app</a><a href="#/quem-somos">Quem somos</a><a href="#/mural">💛 ${esc(nomeAba('mural'))}</a><a href="#/parceiros">${esc(nomeAba('parceiros_titulo'))}</a><a href="#/seja-parceiro">${esc(nomeAba('seja'))}</a><a href="#/" data-rolar="area-atendida">${esc(nomeAba('bairros'))}</a>${zapPrincipal() ? `<a href="${zap('Olá! Vim pelo site.')}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${numerosZap().map((n) => `<a href="${zapPara(n.numero)}" target="_blank" rel="noopener">💬 ${esc(n.nome || 'WhatsApp')} ${esc(n.numero)}</a>`).join('')}${c.telefone ? `<a href="tel:${esc(String(c.telefone).replace(/[^\d+]/g, ''))}">📞 ${esc(c.telefone)}</a>` : ''}${linkRede(c.instagram, 'https://instagram.com/') ? `<a href="${esc(linkRede(c.instagram, 'https://instagram.com/'))}" target="_blank" rel="noopener">Instagram</a>` : ''}${linkRede(c.tiktok, 'https://www.tiktok.com/@') ? `<a href="${esc(linkRede(c.tiktok, 'https://www.tiktok.com/@'))}" target="_blank" rel="noopener">TikTok</a>` : ''}<a href="#/galeria">Galeria</a><a href="#/conversas">Conversas reais</a>${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}<a href="#/termos">Termos e privacidade</a></div></div>`;
    let f = $('#zap-flut'); if (zapPrincipal() && !f) { f = document.createElement('a'); f.id = 'zap-flut'; f.className = 'zap-flut'; f.target = '_blank'; f.rel = 'noopener'; f.setAttribute('aria-label', 'Falar no WhatsApp');
      f.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.7-1.2 2.2 2.2 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z"/></svg>';
      document.body.appendChild(f); }
    if (f) f.href = zap('Olá! Vim pelo site.');
  }
  // ------------------------------------------------ cashback (regras vêm do painel; o servidor é quem credita)
  const FID = () => (S.site && S.site.fidelidade && S.site.fidelidade.ativa ? S.site.fidelidade : null);
  // (v5.6) patinhas por PONTOS FIXOS: cuidado contratado = por_contratacao; compra na lojinha = por_compra_loja. Sem porcentagem.
  const pctPlano = () => { const F = FID(); return F ? Number(F.por_contratacao) || 0 : 0; };
  const bonusNivel = () => 0;
  const porReal = () => { const F = FID(); return F ? Number(F.patinhas_por_real) || Math.round(1 / (Number(F.valor_patinha) || 0.1)) : 10; };
  function cashbackDe(valor, pts) { const F = FID(); pts = Math.round(Number(pts) || 0); if (!F || !pts) return null; const v = Number(F.valor_patinha) || 0.1; return { pts, reais: pts * v, pct: 0 }; }
  const chipCb = (pct) => (pct && FID() ? `<span class="cb-chip">🐾 rende patinhas</span>` : '');
  // (v4.9) WhatsApp oficial (botão verde) + outros números com nome, todos editáveis no painel
  const numZap = (x) => { const n = String(x || '').replace(/\D/g, ''); return n.length >= 10 ? (n.length <= 11 ? '55' + n : n) : ''; };
  const numerosZap = () => { const c = (S.site && S.site.site.contato) || {}; return (Array.isArray(c.numeros) ? c.numeros : []).filter((x) => x && numZap(x.numero)).slice(0, 6); };
  const zapPrincipal = () => { const c = (S.site && S.site.site.contato) || {}; return numZap(c.whatsapp) || (numerosZap()[0] ? numZap(numerosZap()[0].numero) : ''); };
  const zapPara = (numero, t) => 'https://wa.me/' + numZap(numero) + '?text=' + encodeURIComponent(t || 'Olá! Vim pelo site da Pata & Lar 🐾');
  function contatoCard(titulo) {
    const c = (S.site && S.site.site.contato) || {}; const ns = numerosZap(); const ofi = numZap(c.whatsapp);
    if (!ofi && !ns.length && !c.email && !c.telefone) return '';
    return `<div class="cartao contato-card"><h2>${esc(titulo || 'Fale conosco')}</h2>${c.horario ? `<p class="ct-hor">🕘 ${esc(c.horario)}</p>` : ''}<div class="ct-lista">
      ${ofi ? `<a class="ct-zap ofi" target="_blank" rel="noopener" href="${zapPara(c.whatsapp)}"><i aria-hidden="true">💬</i><span><b>WhatsApp oficial</b><small>${esc(c.whatsapp)}</small></span></a>` : ''}
      ${ns.map((n) => `<a class="ct-zap" target="_blank" rel="noopener" href="${zapPara(n.numero)}"><i aria-hidden="true">💬</i><span><b>${esc(n.nome || 'WhatsApp')}</b><small>${esc(n.numero)}</small></span></a>`).join('')}
      ${c.telefone ? `<a class="ct-zap tel" href="tel:${esc(String(c.telefone).replace(/[^\d+]/g, ''))}"><i aria-hidden="true">📞</i><span><b>Telefone</b><small>${esc(c.telefone)}</small></span></a>` : ''}
      ${c.email ? `<a class="ct-zap mail" href="mailto:${esc(c.email)}"><i aria-hidden="true">✉️</i><span><b>E-mail</b><small>${esc(c.email)}</small></span></a>` : ''}</div></div>`;
  }
  const zap = (t) => { const n = zapPrincipal(); return 'https://wa.me/' + n + '?text=' + encodeURIComponent(t); };

  // ------------------------------------------------ quem cuida (por espécie)
  const cuidaDe = (e, esp) => e.especialidade === 'ambos' || (esp === 'cao' ? e.especialidade === 'caes' : e.especialidade === 'gatos');
  const bioDe = (e, esp) => (esp === 'cao' ? e.bio_caes : esp === 'gato' ? e.bio_gatos : null) || e.bio || '';
  // texto escuro em cor clara e texto branco em cor escura (sempre legível)
  const corSobre = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return '#2B1B12'; const n = parseInt(m[1], 16); const l = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const L = 0.2126 * l(n >> 16) + 0.7152 * l((n >> 8) & 255) + 0.0722 * l(n & 255); return (L + 0.05) / 0.0638 >= 1.05 / (L + 0.05) ? '#2B1B12' : '#FFFFFF'; };
  const avaEq = (e, tam) => e.foto ? `<img src="${imgPub(e.foto)}" alt="${esc(e.nome)}" style="width:${tam}px;height:${tam}px;border-radius:50%;object-fit:cover;flex:none">` : `<span style="width:${tam}px;height:${tam}px;border-radius:50%;background:${esc(e.cor || '#FFD45C')};display:flex;align-items:center;justify-content:center;font:700 ${Math.round(tam / 2.4)}px var(--serif);color:${corSobre(e.cor || '#FFD45C')};flex:none">${esc((e.nome || '?')[0])}</span>`;
  function quemCuida(esp, compacto) {
    const eq = (S.site.equipe || []).filter((e) => cuidaDe(e, esp)); if (!eq.length) return '';
    return `<div class="quem-cuida ${compacto ? 'compacto' : ''}">${eq.map((e) => `<div class="qc">${avaEq(e, compacto ? 44 : 56)}<div><b>${e.slug && e.tem_pagina !== false ? `<a href="#/equipe/${esc(e.slug)}">${esc(e.nome.split(' ')[0])}</a>` : esc(e.nome.split(' ')[0])}</b> <small>${e.especialidade === 'ambos' ? 'cães e gatos' : e.especialidade === 'caes' ? 'cães' : 'gatos'}</small>${bioDe(e, esp) ? `<p>${esc(bioDe(e, esp))}</p>` : ''}</div></div>`).join('')}</div>`;
  }

  // quem cuida quando há cão e gato juntos: cada pessoa aparece uma vez, com a bio da espécie que ela cuida
  function quemCuidaVarios(esps) {
    if (esps.length === 1) return quemCuida(esps[0], true);
    const eq = (S.site.equipe || []).filter((e) => esps.some((x) => cuidaDe(e, x))); if (!eq.length) return '';
    return `<div class="quem-cuida compacto">${eq.map((e) => { const bios = esps.filter((x) => cuidaDe(e, x)).map((x) => bioDe(e, x)).filter(Boolean); const uniq = [...new Set(bios)];
      return `<div class="qc">${avaEq(e, 44)}<div><b>${esc(e.nome.split(' ')[0])}</b> <small>${e.especialidade === 'ambos' ? 'cães e gatos' : e.especialidade === 'caes' ? 'cães' : 'gatos'}</small>${uniq.map((b) => `<p>${esc(b)}</p>`).join('')}</div></div>`; }).join('')}</div>`;
  }
  // ------------------------------------------------ início
  // (v4.8) "Como é a visita" (entrada · durante · saída), explicado para quem nunca contratou pet sitter
  const CV = [
    { ic: '🚪', nome: 'Entrada', lead: 'Chegamos no horário marcado e você fica sabendo na hora.', itens: ['Ponto de entrada: chega um aviso 🟢 no seu celular', 'Cumprimenta e acalma o seu pet', 'Confere se está tudo bem pela casa'] },
    { ic: '🐾', nome: 'Durante', lead: 'O tempo da visita é todo do seu pet, na rotina dele.', itens: ['Comida na medida e água fresca', 'Caixinha e xixi limpos', 'Passeio na guia para cães (serviço à parte, se estiver no pedido)', 'Brincadeira, carinho e remédio na hora certa', 'Fotos e vídeos para o Diário do pet'] },
    { ic: '👋', nome: 'Saída', lead: 'Antes de sair, tudo no lugar, e o diário chega para você.', itens: ['Água fresca de novo', 'Portas, janelas e portão conferidos', 'Chave no lugar combinado', 'Ponto de saída 🔴 e o Diário do pet com fotos, vídeos e o que foi feito'] }
  ];
  // (v5.5) a página inicial é montada em pedaços: o que é detalhe vai para as abas "Quanto custa" e "Como funciona"
  function montarInicio() {
    const s = S.site.site, P = S.site.planos, sec = s.secoes || {};
    const fotoHeroi = s.inicio.foto ? `<img src="${imgPub(s.inicio.foto)}" alt="">` : '';
    const eq = S.site.equipe || [];
    const ava = (e, i) => e.foto ? `<img src="${imgPub(e.foto)}" alt="${esc(e.nome)}">` : `<span style="color:#2B1B12;background:${['#FFD45C', '#E4D8FF', '#D4EBCF', '#BFE4F5'][i % 4]}">${esc((e.nome || '?')[0])}</span>`;
    const zonas = {}; for (const b of S.site.bairros) (zonas[b.zona] = zonas[b.zona] || []).push(b.nome);
    const planos = (P.planos || []);
    const depo = S.site.depoimentos || [];
    return `
    <section class="heroi">
      <div>
        <span class="selo">${Ilustra.pata} ${esc(s.inicio.selo)}</span>
        <h1>${esc(s.inicio.titulo)}<em>${esc(s.inicio.titulo2)}</em></h1>
        <p>${esc(s.inicio.texto)}</p>
        <div class="acoes"><a class="bt laranja" href="${S.token ? '#/area/contratar' : '#/criar'}">${esc(S.token ? 'Montar o cuidado' : s.inicio.botao)}</a><a class="bt claro" href="#/quanto-custa">Quanto custa</a></div>
      </div>
      <div class="palco" aria-hidden="${fotoHeroi ? 'false' : 'true'}">
        <div class="palco-fundo">${fotoHeroi}</div>
        ${fotoHeroi ? '' : `<div class="palco-bichos"><div>${Ilustra.cao}</div><div>${Ilustra.gato}</div></div>`}
        <div class="cartao-flut cf-1"><i></i><div><b>Chegamos · 09:02</b><small>Visita começou</small></div></div>
        <div class="cartao-flut cf-2"><small>Relatório de hoje</small><b>Comeu tudo, passeou 30 min e dormiu feliz.</b></div>
        <div class="trilha" id="trilha"></div>
      </div>
    </section>
    <div class="faixa" aria-hidden="true"><div class="faixa-in">${[0, 1].map(() => (s.faixa || []).map((t) => `<span>${esc(t)}</span>`).join('')).join('')}</div></div>
    <!--S:home-->
    <section class="sec revela" id="como-visita"><div class="viagem"><div><span class="selo">🧳 Vai viajar ou passar o dia fora?</span><h2>Seu pet fica em casa,<em>no cantinho dele, bem cuidado.</em></h2>
        <p>Cuidamos dos seus cães e gatos dentro da sua casa enquanto você viaja ou trabalha: comida, água, caixinha, remédio, carinho e companhia, com fotos no Diário.</p></div>
        <ul class="viagem-lista"><li><i aria-hidden="true">🏡</i><span><b>Sem estresse de hotelzinho</b>O pet fica no ambiente que conhece.</span></li><li><i aria-hidden="true">🦮</i><span><b>Passeio com o cão, à parte</b>É só incluir no pedido: levamos para passear na guia.</span></li><li><i aria-hidden="true">📸</i><span><b>Você acompanha de longe</b>Aviso de chegada e saída e o Diário com fotos e vídeos.</span></li></ul></div>
      <div class="titulo-sec"><h2>Como é a visita<em>Toque para ver cada parte</em></h2></div>
      <div class="cv"><div class="cv-abas" role="tablist">${CV.map((f, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-cv="${i}"><span>${f.ic}</span>${f.nome}</button>`).join('')}</div>
        ${CV.map((f, i) => `<div class="cv-painel" role="tabpanel" data-cvp="${i}" ${i ? 'hidden' : ''}><p class="cv-lead">${f.lead}</p><ul>${f.itens.map((t) => `<li><i aria-hidden="true">✓</i>${t}</li>`).join('')}</ul></div>`).join('')}
        <div class="cv-trilha" aria-hidden="true"><i data-cvt="0" class="on"></i><i data-cvt="1"></i><i data-cvt="2"></i></div></div></section>
    <!--S:home-->
    ${sec.casal !== false ? `<section class="sec revela"><div class="casal"><div class="casal-fotos">${eq.length ? eq.slice(0, 3).map(ava).join('') : (s.casal.foto ? `<img src="${imgPub(s.casal.foto)}" alt="">` : `<span style="background:#FFD45C">${Ilustra.pata}</span>`)}</div>
      <div><h2>${esc(s.casal.titulo)}</h2><p>${esc(s.casal.texto)}</p>${sec.quem_somos !== false ? `<p class="casal-links"><a class="bt pequeno claro" href="#/quem-somos">Conheça a equipe</a>${eq.filter((e) => e.slug && e.tem_pagina !== false).slice(0, 4).map((e) => `<a class="bt pequeno claro pessoa-bt" href="#/equipe/${esc(e.slug)}" style="--pc:${esc(e.cor || '#FF8A3D')}">${avaEq(e, 26)}${esc(e.nome.split(' ')[0])} <small>· ${e.especialidade === 'gatos' ? 'gatos' : e.especialidade === 'caes' ? 'cães' : 'cães e gatos'}</small> ›</a>`).join('')}</p>` : ''}${eq.length ? `${eq.some((e) => e.slug && e.tem_pagina !== false) ? '' : `<div class="equipe-lista">${eq.map((e) => `<span title="${esc(e.bio || '')}">${esc(e.nome.split(' ')[0])} · ${e.especialidade === 'gatos' ? 'gatos' : e.especialidade === 'caes' ? 'cães' : 'cães e gatos'}</span>`).join('')}</div>`}${eq.filter((e) => e.bio).map((e) => `<p style="margin-top:8px;font-size:15px"><b>${esc(e.nome.split(' ')[0])}:</b> ${esc(e.bio)}</p>`).join('')}` : ''}</div></div></section>` : ''}
    <!--S:como-->
    ${sec.frases !== false && (s.frases || []).length ? `<section class="sec revela frases-sec" aria-label="Frases"><div class="frase-rot" id="frase-rot">${s.frases.map((f, i) => `<blockquote class="${i ? '' : 'on'}">“${esc(f)}”</blockquote>`).join('')}</div></section>` : ''}
    <!--S:como-->
    ${sec.numeros !== false && S.site.numeros && (S.site.numeros.visitas || 0) >= 10 ? `<section class="sec revela"><div class="titulo-sec"><h2>${esc((s.numeros || {}).titulo || '')}</h2></div><div class="numeros">
      ${[['visitas', 'visitas feitas'], ['pets', 'pets cuidados'], ['fotos', 'fotos enviadas aos tutores'], ['nota', 'nota dos clientes']].filter(([k]) => S.site.numeros[k]).map(([k, n]) => `<div class="numero"><b class="contar" data-alvo="${S.site.numeros[k]}">0</b><span>${n}</span></div>`).join('')}</div></section>` : ''}
    <!--S:como-->
    ${sec.passos !== false ? `<section class="sec revela" id="passos"><div class="titulo-sec"><h2>${esc(s.passos.titulo)}<em>${esc(s.passos.subtitulo)}</em></h2><a class="bt" href="${S.token ? '#/area/contratar' : '#/criar'}">Começar agora</a></div>
      <div class="passos">${(s.passos.itens || []).map((p) => `<div class="passo"><h3>${esc(p.titulo)}</h3><p>${esc(p.texto)}</p></div>`).join('')}</div></section>` : ''}
    <!--S:como-->
    ${sec.dia !== false && s.dia ? `<section class="sec revela"><div class="titulo-sec"><h2>${esc(s.dia.titulo)}<em>${esc(s.dia.subtitulo)}</em></h2></div>
      <div class="linha-tempo">${(s.dia.itens || []).map((m) => `<div class="momento"><small>${esc(m.hora)}</small><h3>${esc(m.titulo)}</h3><p>${esc(m.texto)}</p></div>`).join('')}</div></section>` : ''}
    <!--S:home-->
    <section class="sec revela escondido" id="galeria-home"></section>
    <section class="sec revela escondido" id="conversas-home"></section>
    <!--S:como-->
    ${sec.especies !== false ? `<section class="sec revela"><div class="especies">
      ${['gatos', 'caes'].map((k) => { const e = s[k]; const eq = (S.site.equipe || []).filter((x) => cuidaDe(x, k === 'gatos' ? 'gato' : 'cao')); return `<article class="esp ${k} ${e.foto ? 'tem-foto' : ''}"><div class="esp-img">${e.foto ? `<img src="${imgPub(e.foto)}" alt="">` : (k === 'gatos' ? Ilustra.gato : Ilustra.cao)}</div><div><small>${esc(e.selo).toUpperCase()}</small><h3>${esc(e.titulo)}</h3><p>${esc(e.texto)}</p>${eq.length ? `<div class="esp-equipe">${eq.map((x) => `<span>${avaEq(x, 30)}${esc(x.nome.split(' ')[0])}</span>`).join('')}<a href="#/quem-somos">Quem cuida →</a></div>` : ''}</div></article>`; }).join('')}
    </div></section>` : ''}
    <!--S:como-->
    ${sec.acompanhe !== false ? `<section class="sec revela"><div class="acomp"><div><span class="selo">${esc(s.acompanhe.selo)}</span><div class="titulo-sec" style="margin:14px 0 0"><h2>${esc(s.acompanhe.titulo)}<em>${esc(s.acompanhe.subtitulo)}</em></h2></div>
      <ul>${(s.acompanhe.itens || []).map((it, i) => `<li><i aria-hidden="true">${['🕘', '📸', '🗓️'][i % 3]}</i><div><b>${esc(it.titulo)}</b><span>${esc(it.texto)}</span></div></li>`).join('')}</ul></div>
      <div class="celular" aria-hidden="true"><div class="celular-tela"><div class="cel-topo"><span>9:41</span><span>●●●</span></div>
        <div class="cel-card"><div class="linha"><div class="cel-ava">${Ilustra.cao}</div><div><b>Chegou na casa</b><br><small>09:02 · check-in</small></div></div></div>
        <div class="cel-card"><b>Relatório de hoje</b><div class="cel-fotos"><div>${Ilustra.cao}</div><div>${Ilustra.gato}</div><div>${Ilustra.cao}</div></div><small>Comeu tudo · passeio 30 min · feliz</small></div>
        <div class="cel-card"><b>Presença</b><div class="cel-pres">${Array.from({ length: 21 }, (_, i) => `<i class="${i < 12 ? 'f' : i === 12 ? 'h' : ''}"></i>`).join('')}</div></div>
      </div></div></div></section>` : ''}
    <!--S:preco-->
    ${sec.planos !== false && P.casa && P.casa.ativo !== false ? `<section class="sec revela" id="planos"><div class="titulo-sec"><div><h2>${esc(s.planos_chamada.titulo)}</h2><p class="sub-sec">${esc(s.planos_chamada.texto)}</p></div></div>
      ${blocoDiaria(P)}
      <div class="grupos-prev">${(P.casa.grupos || []).map((g) => `<div class="grupo-p" style="--g:${esc(g.cor || '#FFD45C')}"><span class="gp-n">${g.pets} pet${g.pets > 1 ? 's' : ''}</span><h3>${esc(g.nome)}</h3><p>${esc(g.texto || '')}</p>${Number(g.profissionais) > 1 ? '<small>👥 2 cuidadores de animais</small>' : ''}</div>`).join('')}</div>
      <p class="sub-sec" style="font-size:16px">Usamos os brinquedos e produtos da sua casa${(P.extras || {}).itens_nossos && P.extras.itens_nossos.ativo !== false ? `; se quiser os nossos, + ${brl0(P.extras.itens_nossos.valor_cao)} por item de cão e ${brl0(P.extras.itens_nossos.valor_gato)} por item de gato` : ''}.${P.casa.saida_cao && P.casa.saida_cao.ativo !== false ? (P.casa.saida_cao.inclusa !== false ? ` Para cães, a saidinha de ${Number(P.casa.saida_cao.minutos) || 30} min já vem inclusa em cada horário.` : ` Saída com o cão durante o cuidado: + ${brl0(P.casa.saida_cao.valor)} por dia.`) : ''} Em feriados e datas festivas a diária muda (o site já mostra na conta).</p>
      <p style="margin-top:18px"><a class="bt" href="${S.token ? '#/area/contratar' : '#/criar'}">Ver horários livres e o valor</a></p></section>` : ''}
    <!--S:conta-->
    ${sec.conta_pets !== false && P.casa && P.casa.ativo !== false ? blocoConta(P) : ''}
    <!--S:home-->
    ${sec.loja !== false && S.site.loja && S.site.loja.visivel && S.site.loja.vitrine.length ? `<section class="sec revela"><div class="titulo-sec"><div><h2>${esc((s.loja_chamada || {}).titulo || S.site.loja.titulo)}</h2><p class="sub-sec">${esc((s.loja_chamada || {}).texto || S.site.loja.subtitulo)}</p></div><a class="bt" href="#/loja">Ver a lojinha</a></div>
      <div class="vitrine2 vitrine-home">${S.site.loja.vitrine.slice(0, 4).map((p, i) => cardProduto({ cashback: FID() }, p, i)).join('')}</div></section>` : ''}
    <!--S:preco-->
    ${S.site.fidelidade && S.site.fidelidade.ativa ? `<section class="sec revela"><div class="patinhas-card" style="display:grid;grid-template-columns:auto 1fr auto"><span style="font-size:42px">🐾</span><div><b style="font:700 24px var(--serif)">${esc(S.site.fidelidade.nome)} em todo cuidado</b><div>${(() => { const F = S.site.fidelidade; const pc = Number(F.por_contratacao) || 0, pr = Number(F.patinhas_por_real) || 10;
      return [pc ? `${pc} ${esc(F.nome).toLowerCase()} a cada cuidado contratado` : '', `${pr} = ${brl0(1)} de desconto na lojinha`, F.bonus_indicacao ? `indique um amigo e ganhe ${F.bonus_indicacao}` : ''].filter(Boolean).join(' · '); })()}</div></div><a class="bt" href="${S.token ? '#/area/patinhas' : '#/criar'}">${S.token ? 'Ver minhas patinhas' : 'Quero participar'}</a></div></section>` : ''}
    <!--S:home-->
    ${sec.depoimentos !== false && depo.length ? `<section class="sec revela mt-sec"><div class="mt-cab"><div><span class="mt-selo">💛 ${esc(nomeAba('mural'))}</span><h2>${esc(s.depoimentos_titulo)}</h2></div><a class="bt claro" href="#/mural">Ver o mural completo</a></div>
      ${depo.length >= 3 ? `<div class="mt-trilho"><div class="mt-faixa">${depo.concat(depo).map((d, i) => cartaoTutor(d, i >= depo.length)).join('')}</div></div>` : `<div class="mt-grade">${depo.map((d) => cartaoTutor(d)).join('')}</div>`}</section>` : ''}
    <!--S:home-->
    <section class="sec revela" id="area-atendida"><div class="area-sec"><div><h2>Onde atendemos</h2><p>Começamos por estes bairros de São Paulo e vamos crescer aos poucos. Não achou o seu? Deixe o contato que avisamos quando chegar aí.</p>
      ${Object.entries(zonas).map(([z, l]) => `<div class="zona"><b>${esc(z.toUpperCase())}</b><div class="chips">${l.map((n) => `<span>${esc(n)}</span>`).join('')}</div></div>`).join('') || '<p>Em breve.</p>'}</div>
      <form class="cep-box" id="form-cep"><h3>Atendemos no seu bairro?</h3><label class="campo"><span>Seu CEP</span><div class="cep-linha"><input type="text" inputmode="numeric" id="cep-teste" placeholder="00000-000" maxlength="9" autocomplete="postal-code"><button class="bt" type="submit">Ver</button></div></label><div class="resp-cep" id="resp-cep" aria-live="polite"></div><div id="espera-box"></div></form></div></section>
    <!--S:home-->
    ${sec.faq !== false && (s.faq || []).length ? `<section class="sec revela faq"><div class="titulo-sec"><h2>Perguntas frequentes</h2></div>${s.faq.map((f) => `<details><summary>${esc(f.pergunta)}</summary><p>${esc(f.resposta)}</p></details>`).join('')}</section>` : ''}`;
  }
  function pedacosInicio() {
    const html = montarInicio(); const ps = html.split(/<!--S:(\w+)-->/); const out = { topo: ps[0], home: [], como: [], preco: [], conta: [] };
    for (let k = 1; k < ps.length; k += 2) (out[ps[k]] || out.home).push(ps[k + 1]);
    return out;
  }
  // 🐶💬🐱 chamada curta da conversa, logo depois do topo: os valores de Preços, um toque e abre a aba "Quanto custa"
  function chamadaQuantoCusta() {
    const P = S.site.planos || {}; if (!P.casa || P.casa.ativo === false) return '';
    const { d, x, h } = diariaDe(P.casa);
    return `<section class="sec qc-chamada revela"><a class="qc-card" href="#/quanto-custa"><div class="qc-bichos" aria-hidden="true"><span>${Ilustra.cao}</span><span>${Ilustra.gato}</span></div>
      <div class="qc-falas"><p class="de-cao"><small>Pipoca</small>Minha diária é <b>${brl0(d.cao)}</b>, com até ${h} horas de cuidado no dia.</p>
        <p class="de-gato"><small>Mia</small>E a minha é <b>${brl0(d.gato)}</b>!${x ? ` Hora extra só se precisar, a partir de <b>+ ${brl0(Math.min(Number(x.cao) || 0, Number(x.gato) || 0))}</b>.` : ''}</p></div>
      <span class="qc-bt">Quanto custa ›</span></a></section>`;
  }
  function telaInicio() {
    const p = pedacosInicio(); const s = S.site.site, sec = s.secoes || {};
    const comoTem = p.como.join('').trim();
    return fitaParceiros() + p.topo + faixaParceiros() + chamadaQuantoCusta() + p.home.slice(0, 2).join('')
      + (comoTem ? `<section class="sec revela abas-convite"><div class="convite-grade"><a class="convite" href="#/quanto-custa"><span aria-hidden="true">💬</span><b>Quanto custa</b><small>A conta do Pipoca e da Mia, a diária e a hora extra</small></a><a class="convite" href="#/como-funciona"><span aria-hidden="true">🧭</span><b>Como funciona</b><small>Os 3 passos, o dia da visita e o que você acompanha</small></a></div></section>` : '')
      + p.home.slice(2).join('');
  }
  function telaQuantoCusta() {
    const p = pedacosInicio(); const P = S.site.planos || {};
    if (!P.casa || P.casa.ativo === false) return `<div class="area"><div class="cartao vazio">${Ilustra.gato}<p>Os valores aparecem aqui em breve.</p><a class="bt" href="#/">Voltar</a></div></div>`;
    return `<div class="pagina-aba"><nav class="pp-volta" aria-label="Voltar"><a href="#/">‹ Início</a></nav><header class="aba-cab"><h1>Quanto custa</h1><p>O Pipoca e a Mia fizeram a conta. Os valores são por pet, por dia.</p></header>
      ${p.conta.join('').replace(/<div class="titulo-sec"><div><h2>A conta que o Pipoca fez<\/h2>[\s\S]*?<\/div><\/div>/, '')}${p.preco.join('')}</div>`;
  }
  function telaComoFunciona() {
    const p = pedacosInicio();
    return `<div class="pagina-aba"><nav class="pp-volta" aria-label="Voltar"><a href="#/">‹ Início</a></nav><header class="aba-cab"><h1>Como funciona</h1><p>Do pedido ao relatório, sem complicação.</p></header>
      ${p.como.join('') || '<div class="cartao vazio"><p>Em breve.</p></div>'}
      <p class="aba-cta"><a class="bt laranja" href="${S.token ? '#/area/contratar' : '#/criar'}">${S.token ? 'Montar o cuidado' : 'Criar conta e ver horários'}</a><a class="bt claro" href="#/quanto-custa">Quanto custa</a></p></div>`;
  }

  function ligarInicio() {
    const cv = $('#como-visita'); if (cv) { let i0 = 0; const ir = (i) => { i0 = i; $$('[data-cv]', cv).forEach((b) => b.setAttribute('aria-selected', String(Number(b.dataset.cv) === i))); $$('[data-cvp]', cv).forEach((p2) => { p2.hidden = Number(p2.dataset.cvp) !== i; }); $$('[data-cvt]', cv).forEach((t) => t.classList.toggle('on', Number(t.dataset.cvt) <= i)); };
      cv.addEventListener('click', (ev) => { const b = ev.target.closest('[data-cv]'); if (b) { ir(Number(b.dataset.cv)); clearInterval(S.tmCv); } });
      clearInterval(S.tmCv); if (animOk('trilha')) S.tmCv = setInterval(() => { if (!cv.isConnected) return clearInterval(S.tmCv); if (!document.hidden) ir((i0 + 1) % CV.length); }, 6000); }
    carregarGaleriaHome().catch(() => {}); carregarConversasHome().catch(() => {}); ligarConta();
    // trilha de patinhas: o único movimento de entrada da página
    const t = $('#trilha'); if (t && animOk('trilha')) { for (let i = 0; i < 7; i++) { const p = document.createElement('span'); p.innerHTML = Ilustra.pata; p.style.left = (6 + i * 13) + '%'; p.style.top = (i % 2 ? 10 : 0) + 'px'; p.style.animationDelay = (0.3 + i * 0.18) + 's'; t.appendChild(p); } }
    const obs = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('on'); obs.unobserve(e.target); } }), { threshold: 0.12 }) : null;
    $$('.revela').forEach((el) => obs ? obs.observe(el) : el.classList.add('on'));
    const obsN = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { contar(e.target); obsN.unobserve(e.target); } }), { threshold: 0.5 }) : null;
    $$('.contar').forEach((el) => obsN ? obsN.observe(el) : contar(el));
    const fr = $$('#frase-rot blockquote'); if (fr.length > 1) { let i = 0; clearInterval(S.tmFrase); S.tmFrase = setInterval(() => { if (!document.body.contains(fr[0])) return clearInterval(S.tmFrase); fr[i].classList.remove('on'); i = (i + 1) % fr.length; fr[i].classList.add('on'); }, 5200); }
    const cep = $('#cep-teste'); if (cep) cep.addEventListener('input', () => { const d = cep.value.replace(/\D/g, '').slice(0, 8); cep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; });
    const f = $('#form-cep'); if (f) f.onsubmit = async (ev) => {
      ev.preventDefault(); const r = $('#resp-cep'); r.className = 'resp-cep'; r.textContent = 'Procurando…'; $('#espera-box').innerHTML = '';
      try { const j = await api('GET', '/publico/cep/' + cep.value.replace(/\D/g, ''));
        if (j.atendido) { r.className = 'resp-cep sim'; r.innerHTML = `Sim! Atendemos ${esc(j.distrito)} 🎉 <a href="${S.token ? '#/area/contratar' : '#/criar'}">Criar minha conta</a>`; }
        else { r.className = 'resp-cep nao'; r.textContent = j.fora_da_cidade ? 'Por enquanto atendemos só a cidade de São Paulo.' : (j.distrito ? `Ainda não chegamos em ${j.distrito}.` : `Não achamos ${j.bairro || 'esse bairro'} na lista ainda.`); formEspera(j.bairro || j.distrito || '', cep.value); }
      } catch (e) { r.className = 'resp-cep nao'; r.textContent = e.message; }
    };
  }
  function formEspera(bairro, cep) {
    $('#espera-box').innerHTML = `<div class="grade" style="margin-top:12px"><p style="margin:0">Deixe seu contato: avisamos quando chegarmos aí.</p><input type="text" id="esp-nome" placeholder="Seu nome" autocomplete="name"><input type="tel" id="esp-tel" placeholder="WhatsApp com DDD" autocomplete="tel"><button class="bt laranja" type="button" id="esp-ok">Me avise</button><div class="msg" id="esp-msg"></div></div>`;
    $('#esp-ok').onclick = async () => { try { await api('POST', '/publico/espera', { nome: $('#esp-nome').value, telefone: $('#esp-tel').value, bairro, cep }); $('#espera-box').innerHTML = '<p class="msg ok">Pronto! Você está na lista. 🐾</p>'; } catch (e) { $('#esp-msg').className = 'msg erro'; $('#esp-msg').textContent = e.message; } };
  }

  // ------------------------------------------------ entrar / criar conta
  function telaEntrar(modo) {
    const s = S.site.site;
    return `<section class="entrar"><div class="entrar-arte"><div class="bichos" aria-hidden="true"><div>${Ilustra.cao}</div><div>${Ilustra.gato}</div></div><h2>${modo === 'criar' ? 'Bem-vindo à ' + esc(s.marca.nome) + '.' : 'Que bom te ver de volta.'}</h2></div>
      <div class="entrar-form"><form id="form-entrar" novalidate>
        <div class="abas" role="tablist"><button type="button" role="tab" aria-selected="${modo === 'criar'}" data-ir="#/criar">Criar conta</button><button type="button" role="tab" aria-selected="${modo !== 'criar'}" data-ir="#/entrar">Entrar</button></div>
        ${modo === 'criar' ? `<h1 style="font-size:32px">Crie sua conta</h1><p style="margin:-6px 0 0;color:var(--texto2)">Leva um minuto. Depois vem o perfil do seu pet.</p>
          <label class="campo"><span>Seu nome</span><input type="text" id="c-nome" autocomplete="name" required></label>
          <label class="campo"><span>WhatsApp ou e-mail</span><input type="text" id="c-contato" autocomplete="username" inputmode="email" required></label>
          <label class="campo"><span>Crie uma senha</span><input type="password" id="c-senha" autocomplete="new-password" minlength="8" required><small>Pelo menos 8, com letras e números. Não use sequência (1234), seu nome ou seu telefone — ex.: Bolinha!Azul47.</small></label>
          <label class="campo"><span>Código de indicação <small>(opcional)</small></span><input type="text" id="c-ind" autocomplete="off" value="${esc(indicacaoUrl())}" placeholder="Ex.: PATA-1A2B3C" style="text-transform:uppercase"><small>Se um amigo te indicou, vocês dois ganham patinhas.</small></label>
          <label class="check"><input type="checkbox" id="c-aceite"><span>Aceito os <a href="#/termos" target="_blank">termos de serviço e a política de privacidade</a>.</span></label>
          <div class="msg" id="msg-entrar" role="alert"></div><button class="bt laranja cheio" type="submit">Criar conta</button>`
        : `<h1 style="font-size:32px">Entrar</h1><p style="margin:-6px 0 0;color:var(--texto2)">Veja as visitas e os relatórios do seu pet.</p>
          <label class="campo"><span>WhatsApp ou e-mail</span><input type="text" id="e-login" autocomplete="username" required></label>
          <label class="campo"><span>Senha</span><input type="password" id="e-senha" autocomplete="current-password" required></label>
          <div class="msg" id="msg-entrar" role="alert"></div><button class="bt cheio" type="submit">Entrar</button><button class="bt-link" type="button" id="esqueci">Esqueci minha senha</button>`}
        <p style="font-size:13px;color:var(--texto2);margin:0">Seus dados ficam protegidos e nunca são compartilhados.</p>
      </form></div></section>`;
  }
  function indicacaoUrl() { const m = /[?&]ind=([A-Za-z0-9-]+)/.exec(location.hash) || /[?&]ind=([A-Za-z0-9-]+)/.exec(location.search); if (m) { try { localStorage.setItem('pet_ind', m[1]); } catch (e) {} return m[1].toUpperCase(); } try { return (localStorage.getItem('pet_ind') || '').toUpperCase(); } catch (e) { return ''; } }
  function ligarEntrar(modo) {
    const f = $('#form-entrar'), m = $('#msg-entrar');
    f.onsubmit = async (ev) => {
      ev.preventDefault(); m.className = 'msg'; m.textContent = ''; const bt = f.querySelector('[type=submit]'); bt.disabled = true;
      try {
        const j = modo === 'criar' ? await api('POST', '/cliente/cadastro', { nome: $('#c-nome').value, contato: $('#c-contato').value, senha: $('#c-senha').value, aceite: $('#c-aceite').checked, indicacao: $('#c-ind').value, origem: (() => { try { return localStorage.getItem('pet_origem') || undefined; } catch (e) { return undefined; } })() })
          : await api('POST', '/cliente/entrar', { login: $('#e-login').value, senha: $('#e-senha').value });
        guardarToken(j.token); S.perfil = j.perfil;
        if (modo === 'criar') { try { localStorage.setItem('pet_boas_vindas', '1'); } catch (e) { /* ok */ } }   // (v5.5) a conversa do Pipoca aparece na primeira vez na área
        let volta = null; try { volta = sessionStorage.getItem('pet_voltar'); sessionStorage.removeItem('pet_voltar'); } catch (e) {}
        location.hash = volta || (modo === 'criar' ? '#/area/dados?novo=1' : '#/area');
      } catch (e) { m.className = 'msg erro'; m.textContent = e.message; bt.disabled = false; }
    };
    const esq = $('#esqueci'); if (esq) esq.onclick = async () => {
      const login = $('#e-login').value.trim(); if (!login) { m.className = 'msg erro'; m.textContent = 'Escreva o seu WhatsApp ou e-mail no campo acima.'; return; }
      try { const j = await api('POST', '/cliente/esqueci', { login }); m.className = 'msg ok'; m.innerHTML = esc(j.mensagem) + (j.whatsapp ? ` <a href="${zap('Olá! Esqueci minha senha do site. Meu login: ' + login)}" target="_blank" rel="noopener">Falar no WhatsApp</a>` : ''); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; }
    };
  }
  function sair(expirou) { guardarToken(null); S.perfil = null; S.pets = []; S.nivel = null; S.fidCli = null; S.nivelEm = 0; clearInterval(S.poll); if (expirou) toast('Entre na sua conta de novo.'); location.hash = '#/entrar'; }

  // ------------------------------------------------ minha área
  async function carregarEu() { const j = await api('GET', '/cliente/eu'); setTimeout(() => { try { visitaParceiro(); } catch (e) { /* ok */ } }, 0); const antes = preferencia('tema'); S.perfil = j.perfil; if (preferencia('tema') !== antes) aplicarTema(); S.pets = j.pets; S.cont = { msgs: j.mensagens_nao_lidas, avisos: j.avisos_nao_lidos, pag: j.pagamentos_pendentes }; montarMenu();
    if (FID() && (!S.nivelEm || Date.now() - S.nivelEm > 60000)) { try { S.fidCli = await api('GET', '/cliente/patinhas'); S.nivel = S.fidCli.nivel; S.nivelEm = Date.now(); } catch (e) {} }
    return j; }
  const ABAS = [['', 'Início', '🏡'], ['pets', 'Meus pets', '🐾'], ['contratar', 'Contratar', '🗓️'], ['diario', 'Diário do pet', '📸'], ['visitas', 'Quem vem e quando', '🕘'], ['patinhas', 'Patinhas', '🐾'], ['pagamentos', 'Pagamentos', '💳'], ['conversa', 'Conversa', '💬'], ['dados', 'Meus dados', '👤']];
  const DICAS = {
    '': 'Aqui fica o resumo: a próxima visita, os seus pets e o que está pendente.',
    pets: 'Toque no pet para ver o passaporte, a presença, as vacinas e as fotos das visitas.',
    contratar: 'Escolha os pets, o dia e os horários livres da nossa agenda (ao vivo). A diária cobre até {horas} horas por dia. O valor aparece na hora. Você só paga depois da confirmação.',
    diario: 'Cada visita vira uma página do diário: quem foi, a hora que chegou e saiu, o que foi feito, fotos, vídeos e recado. As fotos ficam alguns dias: baixe as que quiser guardar.',
    visitas: 'Quem vai na sua casa, em que dia e horário. Precisa remarcar? É só chamar na Conversa.',
    relatorios: 'Depois de cada visita chega aqui o relatório: fotos, o que comeu, passeio, checklist e recado.',
    patinhas: 'Todo cuidado pago rende patinhas: pontos de carinho que viram desconto na lojinha. Patinha não é dinheiro e não volta como dinheiro.',
    pagamentos: 'Suas cobranças (Pix ou TED). Depois de pagar, envie o comprovante. Pagamento confirmado tem recibo em PDF para baixar.',
    conversa: 'Fale direto com quem cuida do seu pet: dúvidas, recados para a visita, fotos.',
    dados: 'Seus dados, o endereço onde o pet fica, contato de emergência, aparência do site e senha.'
  };
  function moldura(atual, corpo) {
    const p = S.perfil || {}; const lateral = preferencia('layout') === 'lateral';
    const bol = { conversa: S.cont.msgs, pagamentos: S.cont.pag };
    const abas = ABAS.filter(([k]) => k !== 'patinhas' || (S.site.fidelidade && S.site.fidelidade.ativa));
    const GRUPOS = [['Cuidado', ['', 'contratar', 'visitas', 'diario']], ['Pets', ['pets']], ['Benefícios', ['patinhas']], ['Conta', ['pagamentos', 'conversa', 'dados']]];
    const lk = ([k, n, i]) => `<a href="#/area${k ? '/' + k : ''}" class="${k === atual ? 'ativa' : ''}"><span class="ab-ico" aria-hidden="true">${i}</span><span>${n}</span>${bol[k] ? `<i class="bolinha">${bol[k]}</i>` : ''}</a>`;
    const links = lateral ? GRUPOS.map(([g, ks]) => { const it = abas.filter(([k]) => ks.includes(k)); return it.length ? `<div class="grupo-lado"><small>${g}</small>${it.map(lk).join('')}</div>` : ''; }).join('') : abas.map(lk).join('');
    const dica = DICAS[atual] ? `<div class="dica">${Ilustra.pata}<span>${esc(trocaFichas(DICAS[atual], fichas()))}</span></div>` : '';
    const aviso = p.senha_provisoria ? '<a class="bt pequeno mel" href="#/area/dados">Troque a senha provisória</a>' : '';
    const apar = ((S.site || {}).geral || {}).cliente_escolhe_aparencia !== false ? '<button type="button" class="bt pequeno claro bt-aparencia" data-aparencia aria-label="Escolher as cores do site e o lugar do menu">🎨 Cores e menu</button>' : '';   // (v4.9) bem à vista
    const nv = S.nivel && S.nivel.atual && FID() ? `<a class="nivel-mini" href="#/area/patinhas" style="--nv:${esc(S.nivel.atual.cor || '#C98B5B')}"><i></i>${esc(S.nivel.atual.nome)}</a>` : '';
    if (lateral) return `<div class="area lateral" id="area"><aside class="area-lado" aria-label="Minha área"><div class="ola"><small style="color:var(--texto2)">Olá,</small><b>${esc((p.nome || '').split(' ')[0])}</b>${nv}</div>${links}</aside>
      <div><div class="area-topo"><button class="bt pequeno claro abrir-menu-area" data-menu-area>☰ Menu</button>${apar}${aviso}</div>${dica}<div id="area-corpo" class="entra">${corpo}</div></div></div>`;
    return `<div class="area"><div class="area-topo"><h1>Olá, ${esc((p.nome || '').split(' ')[0])}!</h1>${nv}${apar}${aviso}</div>
      <nav class="area-abas" aria-label="Minha área">${links}</nav>${dica}<div id="area-corpo" class="entra">${corpo}</div></div>`;
  }
  const fotoPet = (p, cls) => p.foto ? `<img src="${img(p.foto)}" alt="${esc(p.nome)}">` : (p.especie === 'gato' ? Ilustra.gato : Ilustra.cao);
  // (v5.8.30) 🐱🐶 personagem animado com as cores do pet (o site olha a foto uma vez e guarda) + a foto de verdade do lado
  const PA = window.PetAnimado;
  const salvarCores = (p, cores) => api('POST', `/cliente/pets/${p.id}/cores`, { cores });
  const artePet = (p, tam) => (PA && p ? PA.arte(p, tam, { url: img, salvar: salvarCores }) : (p && p.especie === 'gato' ? Ilustra.gato : Ilustra.cao));
  const artePetFoto = (p, tam) => (PA && p ? PA.comFoto(p, tam, { url: img, salvar: salvarCores }) : fotoPet(p || {}));

  // (v5.3) lojinha ainda sem produtos = "em breve": as patinhas já contam e ficam guardadas até ela abrir
  const lojaAberta = () => !!(S.site.loja && S.site.loja.visivel && (S.site.loja.vitrine || []).length);
  const notaGuardadas = (F) => lojaAberta() ? '' : `<div class="fid-nota"><span aria-hidden="true">🐾</span><div><b>Suas ${esc((F && F.nome) || 'patinhas')} já estão sendo guardadas.</b><span>Cada cuidado pago soma pontos na sua conta. A ${esc((S.site.loja || {}).titulo || 'lojinha')} abre em breve: aí é só trocar por desconto. Até lá, elas ficam acumulando aqui.</span></div></div>`;
  // cartão de fidelidade (estilo cartão de milhas): nível, saldo em reais e quanto falta para o próximo
  function cartaoFidelidade(F, link) {
    const nv = F.nivel || {}; const at = nv.atual || { nome: 'Bronze', cor: '#C98B5B', bonus: 0 }; const px = nv.proximo; const base = Number(at.pedidos || 0);
    const prog = px ? Math.min(100, Math.round((nv.pedidos - base) / Math.max(1, Number(px.pedidos) - base) * 100)) : 100;
    const tag = link ? 'a' : 'div';
    return `<${tag} class="cartao-fid" ${link ? 'href="#/area/patinhas"' : ''} style="--nv:${esc(at.cor || '#C98B5B')}"><div class="cf-brilho" aria-hidden="true"></div>
      <div class="cf-topo"><span class="cf-marca">${S.site.site.marca.logo ? `<img src="${imgPub(S.site.site.marca.logo)}" alt="" style="height:28px;border-radius:8px">` : logoDe(S.site.site.marca)}<b>${esc(S.site.site.marca.nome || '')}</b></span><span class="cf-nivel">${esc(at.nome)}</span></div>
      <div class="cf-saldo"><small>Suas ${esc(F.nome)}</small><b class="contar" data-alvo="${Number(F.saldo || 0)}">${F.saldo || 0}</b><span>≈ ${brl(F.saldo_reais || 0)} de desconto na lojinha${lojaAberta() ? '' : ' · guardadas até ela abrir'}</span></div>
      <div class="cf-prog"><div class="barra"><i style="width:0" data-largura="${prog}"></i></div><small>${px ? `Faltam <b>${nv.faltam}</b> pedido${nv.faltam > 1 ? 's' : ''} pagos para <b>${esc(px.nome)}</b>${Number(px.patinhas) ? ` (+${px.patinhas} ${esc(F.nome).toLowerCase()} de bônus)` : ''}` : 'Você está no nível mais alto. 💎'}</small></div></${tag}>`;
  }
  // (v5.5) 🐶💬🐱 boas-vindas: logo depois de criar a conta, a conta do Pipoca e da Mia (uma vez só)
  function boasVindasConta() {
    let ok = false; try { ok = localStorage.getItem('pet_boas_vindas') === '1'; localStorage.removeItem('pet_boas_vindas'); } catch (e) { /* ok */ }
    const P = S.site.planos || {}; if (!ok || !P.casa || P.casa.ativo === false || ((S.site.site || {}).secoes || {}).conta_pets === false) return;
    const { f, linhas } = falasConta(P);
    const m = modal(`<div class="bv-conta"><h2>Bem-vindo! 🐾</h2><p class="sub">O Pipoca e a Mia já fizeram a conta para você:</p>
      <div class="cp-chat ${animOk('trilha') ? 'espera' : ''}" id="cp-chat">${f.map(([q, t], i) => `<div class="cpm ${q === 'c' ? 'de-cao' : 'de-gato'}" data-i="${i}"><span class="cpm-ava" aria-hidden="true">${q === 'c' ? Ilustra.cao : Ilustra.gato}</span><div class="cpm-bal"><small>${q === 'c' ? 'Pipoca, o cão' : 'Mia, a gata'}</small><p>${t}</p></div></div>`).join('')}</div>
      <div class="bv-linhas">${linhas.map(([n, v, obs, top]) => `<span class="${top ? 'top' : ''}"><b>${n}</b> ${brl0(v)}</span>`).join('')}</div>
      <div class="linha-bts"><a class="bt laranja" href="#/area/contratar" data-fecha>Montar o cuidado</a><a class="bt claro" href="#/quanto-custa" data-fecha>Ver quanto custa</a></div></div>`, 'bv-modal');
    m.addEventListener('click', (ev) => { if (ev.target.closest('[data-fecha]')) m.remove(); });
    S.bvAberto = true; const ob = new MutationObserver(() => { if (!m.isConnected) { S.bvAberto = false; ob.disconnect(); agendarTermos(); } }); ob.observe(document.body, { childList: true });
    setTimeout(() => { if (!animOk('trilha')) { $$('.cpm', m).forEach((x) => x.classList.add('on')); return; } const ms = $$('.cpm', m); let i = 0; const ch = $('#cp-chat', m);
      const prox = () => { if (!m.isConnected || i >= ms.length) return; ms[i].classList.add('dig'); setTimeout(() => { ms[i].classList.remove('dig'); ms[i].classList.add('on'); i++; setTimeout(prox, 600); }, 600); }; ch.classList.add('tocando'); prox(); }, 350);
  }
  // (v5.8.22) 💳 faixa de pagamento: entrada para confirmar, restante até o fim do último horário, atrasado ou conferindo
  function cobrancaFaixa(l) {
    if (!Array.isArray(l) || !l.length) return '';
    const ord = { atrasado: 0, hoje: 1, entrada: 2, aberto: 3, conferindo: 4 }; const p = l.slice().sort((a, b) => ord[a.urgencia] - ord[b.urgencia])[0];
    const tot = l.filter((x) => x.urgencia !== 'conferindo').reduce((s, x) => s + Number(x.valor), 0);
    const T = { atrasado: ['🔴', 'Pagamento em aberto', `Ficou em aberto ${brl(p.valor)}${p.ultimo_dia ? ' do cuidado de ' + dataBR(p.ultimo_dia) : ''}. Pague pelo Pix, por favor.`],
      hoje: ['⏳', p.parcela === 'restante' ? 'Hoje é o último dia: falta o restante' : 'Vence hoje', `${brl(p.valor)}${p.limite ? ` até o fim do último horário (<b>${esc(p.limite)}</b>)` : ''}. Pague antes de terminarmos: é rapidinho pelo Pix.`],
      entrada: ['🐾', 'Falta a entrada para confirmar', `Pague ${brl(p.valor)}${p.limite_entrada ? ` <b>${esc(p.limite_entrada)}</b>` : ''} para garantir o seu horário. Sem a entrada, a equipe não vai e o horário é liberado. O restante fica para o último dia.`],
      aberto: ['💳', 'Pagamento em aberto', `${brl(tot)} em aberto${p.vencimento ? ' · vence ' + dataBR(p.vencimento) : ''}.`],
      conferindo: ['🔎', 'Recebemos o seu comprovante', 'Estamos conferindo. Você recebe o aviso quando confirmar.'] }[p.urgencia];
    return `<div class="pg-faixa pg-${p.urgencia}" role="status"><span class="pg-ic" aria-hidden="true">${T[0]}</span><div><b>${T[1]}</b><small>${T[2]}</small></div>${p.urgencia === 'conferindo' ? '' : `<a class="bt pequeno ${p.urgencia === 'atrasado' ? 'laranja' : ''}" href="#/area/pagar/${p.id}">Pagar com Pix</a>`}</div>`;
  }
  async function areaRenovar(el, id) {   // (v5.8.22) 🔁 renovação com 1 toque
    const cts = await api('GET', '/cliente/contratos'); const c = cts.find((x) => String(x.id) === String(id));
    if (!c || !(c.detalhe || {}).casa) { location.hash = '#/area/contratar'; return; }
    toast('🔁 Montamos igual ao último cuidado. Confira os dias e envie.', 5000); repetirPedido(c);
  }
  async function areaInicio(el) {
    const [vis, cts, pts] = await Promise.all([api('GET', `/cliente/visitas?de=${hojeISO()}&ate=${somaDias(hojeISO(), 30)}`), api('GET', '/cliente/contratos'), S.site.fidelidade && S.site.fidelidade.ativa ? api('GET', '/cliente/patinhas').catch(() => null) : null]);
    const p = S.perfil, alertas = [];
    if (!p.rua || !p.bairro) alertas.push(`<div class="alerta"><span>📍 Complete o endereço onde o pet fica.</span><a class="bt pequeno" href="#/area/dados">Completar</a></div>`);
    if (!S.pets.length) alertas.push(`<div class="alerta"><span>🐾 Cadastre o seu pet para montar o cuidado.</span><a class="bt pequeno" href="#/area/pet/novo">Cadastrar pet</a></div>`);
    const cobr = await api('GET', '/cliente/cobranca-agora').catch(() => []);   // (v5.8.22) 💳 o que pagar agora, com o horário limite
    const faixaPg = cobrancaFaixa(cobr);
    if (!faixaPg && S.cont.pag) alertas.push(`<div class="alerta"><span>💳 Você tem ${S.cont.pag} pagamento${S.cont.pag > 1 ? 's' : ''} aguardando.</span><a class="bt pequeno" href="#/area/pagamentos">Pagar</a></div>`);
    if (faixaPg) alertas.unshift(faixaPg);
    if (p.atendido === false) alertas.push(`<div class="alerta suave"><span>Ainda não atendemos ${esc(p.distrito || p.bairro)}. Avisamos você quando chegarmos aí.</span></div>`);
    const agora = vis.find((v) => v.status === 'em_andamento');
    const prox = vis.filter((v) => v.status === 'agendada');
    const ativos = cts.filter((c) => ['em_analise', 'ativo', 'aguardando_pagamento', 'pausado'].includes(c.status) || (c.status === 'recusado' && c.inicio >= hojeISO()));
    const nomes = S.pets.map((x) => x.nome).join(' e ');
    let heroi = '';
    if (prox[0]) { const v = prox[0]; const dias = Math.round((new Date(v.data + 'T12:00:00') - new Date(hojeISO() + 'T12:00:00')) / 86400000); const d = new Date(v.data + 'T12:00:00');
      heroi = `<div class="prox ${S.pets.length ? 'com-pa' : ''}">${S.pets.length ? `<div class="prox-pa" aria-hidden="true">${S.pets.slice(0, 2).map((x) => artePet(x, 74)).join('')}</div>` : ''}<div><small>PRÓXIMA VISITA</small><h2>${DSEM[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}</h2><div style="color:#E6D2BC">${esc(HOR[v.horario] || '')}${v.cuidador ? ' · com ' + esc(v.cuidador.split(' ')[0]) : ''}${nomes ? ' · ' + esc(nomes) : ''}</div></div>
        <div class="contagem"><b>${dias <= 0 ? 'Hoje' : dias}</b><small>${dias <= 0 ? '' : dias === 1 ? 'dia' : 'dias'}</small></div></div>`; }
    const F = pts && pts.ativa ? pts : null; if (F) { S.fidCli = F; S.nivel = F.nivel; S.nivelEm = Date.now(); }
    el.innerHTML = alertas.join('') + cartaoInstalar() + `<div id="avaliar-box"></div><div id="agora-box">${agora ? `<div class="ao-vivo"><i></i><span>Visita acontecendo agora${agora.cuidador ? ': ' + esc(agora.cuidador.split(' ')[0]) + ' está com ' + esc(nomes || 'o seu pet') : ''}.</span></div>` : ''}</div>` + heroi + quemVaiCard(prox[0])
      + (F ? cartaoFidelidade(F, true) + notaGuardadas(F) : '')
      + (F && S.site.loja && S.site.loja.visivel && F.saldo_reais > 0 ? `<a class="usa-cb" href="#/loja"><span>🛍️ Você tem <b>${brl(F.saldo_reais)}</b> de desconto em patinhas para usar na ${esc(S.site.loja.titulo || 'lojinha')}.</span><b>Ver produtos</b></a>` : '')
      + `<div class="cartao"><h2>Meus pets</h2><div class="lista-pets">${S.pets.map(cardPet).join('')}<a class="pet-novo" href="#/area/pet/novo">${Ilustra.pata}<span>Cadastrar pet</span></a></div></div>
      <div class="cartao"><h2>Próximas visitas</h2>${prox.length ? diasVisitas(prox, 4) : `<div class="vazio"><p>Nenhuma visita marcada.</p>${S.pets.length ? '<a class="bt laranja" href="#/area/contratar">Montar o cuidado</a>' : ''}</div>`}</div>
      ${ativos.length ? `<div class="cartao"><h2>Seus pedidos e cuidados</h2>${ativos.map(cartaoContrato).join('')}</div>` : ''}
      ${(() => { const u = cts.find((c) => ['concluido', 'ativo', 'aguardando_pagamento'].includes(c.status) && (c.detalhe || {}).casa); if (!u || !S.pets.length) return ''; const d = u.detalhe; const nomesP = (u.pets || []).map((id) => (S.pets.find((p) => p.id === id) || {}).nome).filter(Boolean);
        return `<div class="cartao repetir-card"><div><b>🔁 Pedir de novo</b><small>${esc((d.plano || {}).nome || 'Cuidado em casa')} · ${esc(nomesP.join(' e ') || 'seus pets')} · ${(d.casa.chegadas || [d.casa.chegada]).filter(Boolean).map(esc).join(' e ')} · ${String(d.casa.horas).replace('.', ',')}h</small></div><button class="bt laranja pequeno" data-repetir="${u.id}">Escolher a data</button></div>`; })()}`;
    el.insertAdjacentHTML('beforeend', contatoCard());   // (v4.9) números atualizados no painel aparecem aqui na hora
    $$('.contar', el).forEach(contar); setTimeout(() => $$('[data-largura]', el).forEach((i) => { i.style.width = i.dataset.largura + '%'; }), 80);
    cartaoAvisos(el).catch(() => {}); ligarAgora(el, nomes);
    el.addEventListener('click', async (ev) => {
      const nt = ev.target.closest('.avaliar-card [data-nota]'); if (nt) { const box = nt.parentNode; box.dataset.nota = nt.dataset.nota; $$('button', box).forEach((x) => x.classList.toggle('on', Number(x.dataset.nota) <= Number(nt.dataset.nota))); el.querySelector('.av-mais').classList.remove('escondido'); return; }
      const ae = ev.target.closest('[data-av-enviar]'); if (ae) { const box = el.querySelector('.avaliar-card .estrelas-voto'); if (!box.dataset.nota) return toast('Escolha as estrelas.'); ae.disabled = true;
        try { await api('POST', '/cliente/avaliacoes', { visita_id: box.dataset.visita, nota: Number(box.dataset.nota), texto: el.querySelector('.av-mais textarea').value }); el.querySelector('#avaliar-box').innerHTML = `<div class="cartao avaliar-card ok"><b>Obrigado! 💛</b><small>Sua avaliação ajuda muito a nossa equipe.</small></div>`; } catch (e) { ae.disabled = false; toast(e.message); } return; }
      const rp = ev.target.closest('[data-repetir]'); if (rp) { const c = cts.find((x) => String(x.id) === rp.dataset.repetir); if (c) repetirPedido(c); return; }
      const ins = ev.target.closest('[data-instalar]'); if (ins) { instalarApp(ins); return; }
      const fi = ev.target.closest('[data-instalar-fechar]'); if (fi) { try { localStorage.setItem('pet_instalar_fechado', '1'); } catch (e2) { /* ok */ } fi.closest('.instalar-card').remove(); return; }
      const ag = ev.target.closest('[data-agenda-ct]'); if (ag) { agendaCliente(ag.dataset.agendaCt, ag); return; }   // (v5.8.20)
      const ph = ev.target.closest('[data-pedir-h]'); if (ph) { pedirHorario(ph); return; }   // (v5.8.33)
      const pd = ev.target.closest('[data-ped-desistir]'); if (pd) { if (!confirm('Desistir do pedido? O horário continua como está.')) return; try { await api('POST', `/cliente/pedidos-horario/${pd.dataset.pedDesistir}/desistir`); toast('Pedido retirado.'); recarregarAgenda(pd.dataset.ct); } catch (e) { toast(e.message); } return; }
      const dsp = ev.target.closest('[data-dispensar]'); if (dsp) { if (!confirm('Dispensar este horário? A equipe não vem nele. O outro horário do dia continua, e o valor não muda (o cuidado foi combinado com os 2 horários).')) return;   // (v5.8.27)
        dsp.disabled = true; try { await api('POST', `/cliente/visitas/${dsp.dataset.dispensar}/dispensar`); toast('🙅 Horário dispensado. Avisamos a equipe.', 4500); const bt = document.querySelector(`[data-agenda-ct="${dsp.dataset.ct}"]`); const box = document.getElementById('ag-cli-' + dsp.dataset.ct); if (box) box.hidden = true; if (bt) agendaCliente(dsp.dataset.ct, bt); } catch (e) { toast(e.message, 5000); dsp.disabled = false; } return; }
      const b = ev.target.closest('[data-cancelar-pedido]'); if (!b) return; if (!confirm('Cancelar este pedido?')) return;
      try { await api('POST', `/cliente/contratos/${b.dataset.cancelarPedido}/cancelar`); toast('Pedido cancelado.'); rotear(); } catch (e) { toast(e.message, 6000); } });
    boasVindasConta();
  }
  // (v5.8.27) 📄 RELATÓRIO FINAL do cuidado: dias, horários feitos (chegada e saída), fotos do diário e anotações + avaliar e pedir de novo
  async function areaRelatorio(el, id) {
    const r = await api('GET', `/cliente/contratos/${encodeURIComponent(id)}/relatorio`); const R = r.resumo; const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    const ST = { feita: '✅', dispensada: '🙅', falta: '⚠️', agendada: '🗓️', em_andamento: '🟢' };
    const dias = [...new Set(r.visitas.map((v) => v.data))];
    const midia = (m) => m.tipo === 'arquivo' ? arqChip(m.id, m.nome, '') : m.tipo === 'video' ? `<a class="rel-m video" href="${img(m.id)}" target="_blank" rel="noopener">${m.capa ? `<img src="${img(m.capa)}" alt="Vídeo do cuidado" loading="lazy">` : ''}<i aria-hidden="true">▶</i></a>` : `<a class="rel-m" href="${img(m.id)}" target="_blank" rel="noopener"><img src="${img(m.id)}" alt="Foto do cuidado" loading="lazy"></a>`;
    el.innerHTML = `<div class="rel">
      <div class="cartao rel-topo"><div class="rel-pets">${r.pets.map((p) => `<span class="ps-foto ${p.especie}">${fotoPet(p)}</span>`).join('')}</div><div><small>Relatório do cuidado #${r.contrato.id}</small><h2>${esc(r.pets.map((p) => p.nome).join(' e ') || 'Seu pet')}</h2><p>${dias.length ? `${dataBR(dias[0]).slice(0, 5)}${dias.length > 1 ? ' a ' + dataBR(dias[dias.length - 1]).slice(0, 5) : ''}` : ''}</p></div></div>
      <div class="rel-nums"><div><b>${R.dias}</b><small>dia${R.dias === 1 ? '' : 's'}</small></div><div><b>${R.feitas}</b><small>horário${R.feitas === 1 ? '' : 's'} feitos</small></div><div><b>${String(R.horas).replace('.', ',')}h</b><small>de cuidado</small></div><div><b>${R.fotos}</b><small>foto${R.fotos === 1 ? '' : 's'} e vídeo${R.fotos === 1 ? '' : 's'}</small></div></div>
      <div class="cartao"><h3>📅 Dia a dia</h3>${dias.map((d) => { const dd = new Date(d + 'T12:00:00'); const reg = r.diario.filter((x) => x.data === d);
        return `<div class="rel-dia"><span class="agc-data"><b>${dd.getDate()}</b><small>${DS[dd.getDay()]}</small></span><div class="rel-dc">${r.visitas.filter((v) => v.data === d).map((v) => `<div class="rel-h">${ST[v.status] || '•'} <b>${esc(v.horario)}</b>${v.chegou ? ` <small>chegou ${v.chegou}${v.saiu ? ' · saiu ' + v.saiu : ''}</small>` : ''}${v.status === 'dispensada' ? ' <small>você dispensou</small>' : ''}${v.quem ? ` <small>· ${esc(v.quem)}</small>` : ''}</div>`).join('')}
          ${reg.map((x) => `${x.texto ? `<p class="rel-txt">“${esc(x.texto)}”</p>` : ''}${(x.midias || []).length ? `<div class="rel-midias">${x.midias.map(midia).join('')}</div>` : ''}`).join('')}</div></div>`; }).join('') || '<p class="sub">Os dias aparecem aqui assim que o cuidado começar.</p>'}</div>
      <div class="rel-acoes"><a class="bt laranja" href="#/area/visitas">⭐ Avaliar os horários</a><a class="bt claro" href="#/area/contratar">🔁 Pedir de novo</a><a class="bt claro" href="#/area">Voltar</a></div>
      <p class="sub">As fotos e os vídeos ficam guardados por alguns dias. Quer guardar? Toque e salve no seu celular.</p></div>`;
  }
  // (v5.8.33) 🔁 pedir outro horário: o pedido vai para a equipe, que aceita ou responde (o horário só muda quando aceitarem)
  function pedHtml(v, ct) {
    const p = v.pedido; const dm = (d) => String(d || '').slice(0, 10).split('-').reverse().slice(0, 2).join('/');
    if (p && p.situacao === 'aberto') return `<div class="ped-h aberto">⏳ Você pediu <b>${dm(p.data_nova)} às ${esc(p.hora_nova)}</b>. Aguardando a equipe. <button type="button" class="ped-lnk" data-ped-desistir="${p.id}" data-ct="${ct}">Desistir</button></div>`;
    let h = '';
    if (p && p.situacao === 'recusado') h = `<div class="ped-h nao">Não deu para ${dm(p.data_nova)} às ${esc(p.hora_nova)}${p.resposta ? ': ' + esc(p.resposta) : ''}</div>`;
    if (v.pode_pedir) h += `<button type="button" class="agc-disp ped-bt" data-pedir-h="${v.id}" data-ct="${ct}" data-dia="${v.data}" data-hora="${esc(v.horario)}">🔁 Pedir outro horário</button>`;
    return h;
  }
  function pedirHorario(bt) {
    const f = modal(`<h3 style="margin-top:0">🔁 Pedir outro horário</h3>
      <p class="sub">Hoje está marcado <b>${String(bt.dataset.dia).split('-').reverse().join('/')} às ${esc(bt.dataset.hora)}</b>. Escolha o dia e a hora que você prefere. A equipe confere a agenda e responde aqui e no seu celular.</p>
      <form class="grade" id="ped-f"><label class="campo"><span>Novo dia</span><input type="date" name="data" value="${esc(bt.dataset.dia)}" min="${hojeISO()}" required></label>
      <label class="campo"><span>Nova hora de chegada</span><input type="time" name="horario" value="${esc(bt.dataset.hora)}" step="900" required></label>
      <label class="campo"><span>Recado (opcional)</span><input type="text" name="recado" maxlength="300" placeholder="Ex.: vou chegar mais tarde do trabalho"></label>
      <div class="msg" id="ped-msg"></div><button class="bt laranja cheio">Enviar pedido</button>
      <small class="sub">O horário só muda quando a equipe aceitar. Falta menos de 2 horas? Fale com a gente pelo WhatsApp.</small></form>`);
    f.querySelector('#ped-f').onsubmit = async (ev) => { ev.preventDefault(); const m = f.querySelector('#ped-msg'); const b = ev.target.querySelector('button'); b.disabled = true; m.className = 'msg'; m.textContent = 'Enviando…';
      try { await api('POST', `/cliente/visitas/${bt.dataset.pedirH}/pedir-horario`, Object.fromEntries(new FormData(ev.target).entries())); f.remove(); toast('🔁 Pedido enviado. A equipe vai responder.', 5000); recarregarAgenda(bt.dataset.ct); }
      catch (e) { m.className = 'msg erro'; m.textContent = e.message; b.disabled = false; } };
  }
  function recarregarAgenda(ct) { const bt = document.querySelector(`[data-agenda-ct="${ct}"]`); const box = document.getElementById('ag-cli-' + ct); if (box && bt) { box.hidden = true; agendaCliente(ct, bt); } }
  // (v5.8.20) 📅 agenda completa do cuidado: todos os dias e horários combinados, com o que já foi feito
  async function agendaCliente(id, bt) {
    const box = document.getElementById('ag-cli-' + id); if (!box) return;
    if (!box.hidden) { box.hidden = true; bt.textContent = '📅 Ver todos os dias e horários'; return; }
    box.hidden = false; bt.textContent = '📅 Esconder os dias'; box.innerHTML = '<p class="sub">Carregando…</p>';
    try {
      const r = await api('GET', `/cliente/contratos/${id}/agenda`); const l = r.visitas || []; const hj = hojeISO(); const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
      const ST = { agendada: '🗓️ Marcado', em_andamento: '🟢 Estamos aí agora', feita: '✅ Feito', dispensada: '🙅 Você dispensou', falta: '⚠️ Não aconteceu', cancelada: '✖️ Cancelado' };
      const hm = (t) => { if (!t) return ''; const d = new Date(new Date(t).getTime() - 3 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
      const dias = [...new Set(l.map((v) => v.data))];
      box.innerHTML = `${dias.map((d) => { const dd = new Date(d + 'T12:00:00'); return `<div class="agc-dia ${d === hj ? 'hoje' : d < hj ? 'passou' : ''}"><span class="agc-data"><b>${dd.getDate()}</b><small>${DS[dd.getDay()]}</small></span><div class="agc-hs">${l.filter((v) => v.data === d).map((v) =>
        `<div class="agc-h"><b>${esc(faixaVisita(v))}</b>${v.status === 'agendada' && d >= hj && l.filter((x) => x.data === d && !['cancelada', 'dispensada', 'falta'].includes(x.status)).length > 1 ? `<button type="button" class="agc-disp" data-dispensar="${v.id}" data-ct="${id}">🙅 Não precisa vir</button>` : ''}<small>${ST[v.status] || esc(v.status)}${v.cuidador ? ' · ' + esc([v.cuidador, v.cuidador2].filter(Boolean).join(' + ')) : ''}${v.checkin_em ? ` · chegou ${hm(v.checkin_em)}${v.checkout_em ? ', saiu ' + hm(v.checkout_em) : ''}` : ''}</small>${pedHtml(v, id)}</div>`).join('')}</div></div>`; }).join('') || '<p class="sub">Os dias aparecem aqui assim que o cuidado for confirmado.</p>'}
        <p class="agc-nota">⏱️ Todos os dias e horários ficam gravados. Se o trânsito ou o transporte atrasar alguns minutos, <b>o tempo começa a contar quando a gente chega</b> e você recebe o aviso no celular na chegada e na saída.</p>`;
    } catch (e) { box.innerHTML = `<p class="sub">${esc(e.message)}</p>`; }
  }
  // (v4) pedido em análise → aceito (aparece quem vai cuidar + Pix) → ativo; ou recusado com o motivo
  // (v5.8.20) horários do cuidado (também o montado pelo painel, que não tem "faixas")
  function faixasCasa(C) {
    if (Array.isArray(C.faixas) && C.faixas.length) return C.faixas.join(' e ');
    if (C.chegada && C.fim) return C.chegada + ' às ' + C.fim;
    const mm = (h) => { const m = /^(\d\d):(\d\d)$/.exec(h || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }; const hh = (x) => String(Math.floor(x / 60) % 24).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
    const hs = [...new Set((C.agenda || []).map((a) => a.hora + '|' + (a.minutos || 60)))].map((k) => { const [h, mi] = k.split('|'); const a = mm(h); return a == null ? h : hh(a) + ' às ' + hh(a + Number(mi)); });
    return hs.join(' e ') || '—';
  }
  function cartaoContrato(c) {
    const d = c.detalhe || {}; const C = d.casa, W = d.passeio; const nome = (d.plano && d.plano.nome) || nomePlano(c.plano);
    const quando = C ? `${dataBR(c.inicio)}${(C.agenda || []).length > 1 ? ' · ' + new Set(C.agenda.map((x) => x.data)).size + ' dias' : ''} · ${esc(faixasCasa(C))}` : W ? `${W.saidas} saídas de ${String(W.horas).replace('.', ',')}h · desde ${dataBR(c.inicio)}` : `Desde ${dataBR(c.inicio)} · ${c.feitas}/${c.total_agendadas} feitas`;
    const quem = (c.cuidadores || []).length ? `<div class="quem-vai">${c.cuidadores.map((e) => `${e.foto ? `<img src="${imgPub(e.foto)}" alt="">` : `<span>${esc((e.nome || '?')[0])}</span>`}<b>${esc(e.nome.split(' ')[0])}</b>`).join('<i>+</i>')}<small>vai na sua casa</small></div>` : '';
    const msg = c.status === 'em_analise' ? '<small class="linha-st">⏳ Estamos conferindo a agenda. Você recebe um aviso aqui assim que confirmarmos.</small>'
      : c.status === 'recusado' ? `<small class="linha-st">${esc(c.motivo_recusa || 'Não conseguimos atender nesse horário.')} <a href="#/area/contratar">Escolher outro horário</a></small>`
      : c.status === 'aguardando_pagamento' ? `<small class="linha-st">✅ Confirmado! Falta só o Pix.</small>` : '';
    const passos = [['Enviado', 1], ['Em verificação', c.status === 'em_analise' ? 0 : 1], ['Equipe definida', ['em_analise'].includes(c.status) ? -1 : 1], ['Pagamento', c.status === 'aguardando_pagamento' ? 0 : ['ativo', 'concluido', 'pausado'].includes(c.status) ? 1 : -1], ['Confirmado', ['ativo', 'concluido', 'pausado'].includes(c.status) ? 1 : -1]];
    const linhaTempo = ['recusado', 'cancelado'].includes(c.status) ? '' : `<ol class="ct-tempo">${passos.map(([n, st]) => `<li class="${st > 0 ? 'ok' : st === 0 ? 'agora' : ''}"><i></i><span>${n}</span></li>`).join('')}</ol>`;
    const ajuste = d.ajustado_em && c.status === 'em_analise' ? '<small class="linha-st ajustado">✏️ A equipe ajustou o seu pedido. Confira os detalhes e o valor.</small>' : '';
    return `<div class="visita ct-${c.status}"><div class="dia"><b>${C ? (C.visitas_dia || 1) + 'x' : c.visitas_total}</b><small>${C ? 'por dia' : 'visitas'}</small></div><div style="flex:1;min-width:0"><b>${esc(nome)}</b><br><small>${quando} · ${brl(c.valor_total)}</small>${linhaTempo}${quem}${ajuste}${msg}
      ${['aguardando_pagamento', 'ativo', 'pausado', 'concluido'].includes(c.status) && (C || W) ? `<div style="margin-top:8px"><button type="button" class="bt claro pequeno" data-agenda-ct="${c.id}">📅 Ver todos os dias e horários</button> <a class="bt claro pequeno" href="#/area/relatorio/${c.id}">📄 Relatório${c.status === 'concluido' ? ' final' : ' até agora'}</a></div><div class="ag-cli" id="ag-cli-${c.id}" hidden></div>` : ''}
      ${c.status === 'aguardando_pagamento' && c.pagamento_pendente ? `<div style="margin-top:8px"><a class="bt laranja pequeno" href="#/area/pagar/${c.pagamento_pendente}">Pagar com Pix</a></div>` : ''}
      ${c.status === 'em_analise' ? `<div style="margin-top:8px"><button class="bt claro pequeno" data-cancelar-pedido="${c.id}">Cancelar pedido</button></div>` : ''}</div><span class="st ${c.status === 'aguardando_pagamento' || c.status === 'em_analise' ? 'pendente' : ''}">${ST_CT[c.status] || c.status}</span></div>`;
  }
  const nomePlano = (id) => id === 'passeio' ? ((S.site.planos.passeio || {}).nome || 'Só passeio') : ((S.site.planos.planos || []).find((p) => p.id === id) || { nome: id }).nome;
  const nomeRec = (id) => ((S.site.planos.recorrencias || []).find((p) => p.id === id) || { nome: id }).nome;
  function faixaVisita(v) { const h = HOR[v.horario]; if (h) return h; const m = /^(\d\d):(\d\d)$/.exec(v.horario || ''); if (!m || !v.duracao_min) return v.horario || '';
    const t = Number(m[1]) * 60 + Number(m[2]) + Number(v.duracao_min); return `${v.horario} às ${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }
  // (v4.8) quem vai na sua casa: foto, nome, frase, dia e horário da próxima visita
  // (v4.9) quem vai: foto redondinha com o selo de verificado (equipe Pata & Lar ou parceiro verificado do Grupo Rodrigues). Só o primeiro nome.
  const seloEq = (selo) => (selo === 'rodrigues' ? '<span class="selo-v rod" title="Freelancer verificado pelo Grupo Rodrigues">✔ Parceiro verificado · Grupo Rodrigues</span>' : '<span class="selo-v" title="Faz parte da equipe Pata & Lar">✔ Equipe Pata & Lar</span>');
  const fotoRedonda = (foto, nome, cor, tam) => `<span class="foto-v" style="--pc:${esc(cor || '#FF8A3D')};--t:${tam || 76}px">${foto ? `<img src="${imgPub(foto)}" alt="Foto de ${esc(nome)}">` : `<b>${esc(String(nome || '?')[0])}</b>`}<i aria-hidden="true">✔</i></span>`;
  function quemVaiCard(v) {
    if (!v || !v.cuidador) return ''; const d = new Date(v.data + 'T12:00:00');
    const n1 = esc(String(v.cuidador).split(' ')[0]), n2 = v.cuidador2 ? esc(String(v.cuidador2).split(' ')[0]) : '';
    const esp = v.cuidador_esp === 'gatos' ? '🐱 Gatos' : v.cuidador_esp === 'caes' ? '🐶 Cães' : v.cuidador_esp ? '🐶 Cães e 🐱 gatos' : '';
    return `<div class="cartao quem-card"><div class="qc-foto${n2 ? ' dupla' : ''}">${fotoRedonda(v.cuidador_foto, v.cuidador, v.cuidador_cor, 84)}${n2 ? fotoRedonda(v.cuidador2_foto, v.cuidador2, v.cuidador2_cor, 60) : ''}</div>
      <div class="qc-txt"><small>QUEM VAI NA SUA CASA</small><b>${n1}${n2 ? ' e ' + n2 : ''}</b>${seloEq(v.cuidador_selo)}${esp ? `<span class="qc-esp">${esp}</span>` : ''}${v.cuidador_frase ? `<em>“${esc(v.cuidador_frase)}”</em>` : ''}
        <span>${DSEM[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} · ${esc(faixaVisita(v))}</span><span class="qc-ok">🟢 Você recebe um aviso quando chegar e quando sair</span>
        ${v.cuidador_slug ? `<a class="qc-link" href="#/equipe/${esc(v.cuidador_slug)}">Conhecer ${n1} ›</a>` : ''}</div></div>`;
  }
  // (v5.8.29) 📅 visitas AGRUPADAS POR DIA: um cartão por dia, com os horários dentro (sem repetir o dia e o nome)
  function diasVisitas(l, maxDias) {
    const dias = [...new Set(l.map((v) => v.data))].sort(); const mostra = maxDias ? dias.slice(0, maxDias) : dias; const hj = hojeISO();
    const html = mostra.map((dt) => { const vs = l.filter((v) => v.data === dt).sort((a, b) => String(faixaVisita(a)).localeCompare(String(faixaVisita(b)))); const d = new Date(dt + 'T12:00:00');
      const quem = [...new Set(vs.map((v) => v.cuidador).filter(Boolean))]; const q0 = vs.find((v) => v.cuidador);
      return `<div class="vd ${dt === hj ? 'hoje' : ''}"><div class="dia"><small>${dt === hj ? 'hoje' : DSEM[d.getDay()]}</small><b>${d.getDate()}</b><small>${MESES[d.getMonth()].slice(0, 3)}</small></div>
        <div class="vd-corpo">${quem.length ? `<span class="quem-mini">${q0 && q0.cuidador_foto ? `<img src="${imgPub(q0.cuidador_foto)}" alt="">` : `<i>${esc(quem[0][0])}</i>`}Com ${esc(quem.map((n) => n.split(' ')[0]).join(' e '))}</span>` : ''}
          ${vs.map((v) => `<div class="vd-h"><b>${esc(faixaVisita(v))}</b>${v.tipo === 'apresentacao' ? '<small>visita de apresentação</small>' : v.tipo === 'passeio' ? '<small>🦮 passeio</small>' : ''}<span class="st ${v.status}">${ST_VIS[v.status] || v.status}</span>${aCaminho(v)}</div>`).join('')}</div></div>`; }).join('');
    return html + (maxDias && dias.length > maxDias ? `<a class="vd-mais" href="#/area/visitas">Ver todos os ${dias.length} dias ›</a>` : '');
  }
  function linhaVisita(v) {
    const d = new Date(v.data + 'T12:00:00');
    return `<div class="visita"><div class="dia"><small>${DSEM[d.getDay()]}</small><b>${d.getDate()}</b><small>${MESES[d.getMonth()].slice(0, 3)}</small></div>
      <div style="flex:1;min-width:0"><b>${esc(faixaVisita(v))}${v.tipo === 'apresentacao' ? ' · visita de apresentação' : v.tipo === 'segunda' ? ' · 2ª visita' : v.tipo === 'passeio' ? ' · 🦮 passeio' : ''}</b><br>${v.cuidador ? `<span class="quem-mini">${v.cuidador_foto ? `<img src="${imgPub(v.cuidador_foto)}" alt="">` : `<i>${esc(v.cuidador[0])}</i>`}Com ${esc(v.cuidador.split(' ')[0])}${v.cuidador2 ? ' e ' + esc(v.cuidador2.split(' ')[0]) : ''}</span>` : '<small>Quem vai: a confirmar</small>'}</div>
      ${aCaminho(v)}<span class="st ${v.status}">${ST_VIS[v.status] || v.status}</span></div>`;
  }
  // (v5.8.22) 🚗 "a caminho": mostra a previsão de chegada até a equipe bater o ponto
  function aCaminho(v) {
    if (v.status !== 'agendada' || !v.a_caminho_em) return ''; const t = new Date(v.a_caminho_em).getTime(); if (Date.now() - t > 3 * 3600e3) return '';
    const ch = new Date(t + (Number(v.a_caminho_min) || 20) * 60000); const hm = String(ch.getHours()).padStart(2, '0') + ':' + String(ch.getMinutes()).padStart(2, '0');
    return `<span class="a-caminho" title="Previsão de chegada"><i aria-hidden="true">🚗</i> A caminho · chega por volta das ${hm}</span>`;
  }
  const cardPet = (p) => (agendarNiveis(), `<a class="pet-card" href="#/area/pet/${p.id}"><span class="pc-nv" data-pc-nv="${p.id}" hidden></span><div class="foto ${p.especie}">${fotoPet(p)}${p.foto ? `<span class="pc-pa" aria-hidden="true">${artePet(p, 92)}</span>` : ''}</div><div class="inf"><b>${esc(p.nome)}</b><small>${p.especie === 'gato' ? 'Gato' : 'Cão'}${p.raca ? ' · ' + esc(p.raca) : ''}</small></div></a>`);

  async function areaPets(el) {
    el.innerHTML = `<div class="cartao"><h2>Meus pets</h2><div class="lista-pets">${S.pets.map(cardPet).join('')}<a class="pet-novo" href="#/area/pet/novo">${Ilustra.pata}<span>Cadastrar pet</span></a></div></div><div id="rk-box"></div>`;
    rankingPets(el.querySelector('#rk-box')).catch(() => {});   // (v5.8.22) 🏆 quem mais vem para as escalas
  }
  async function rankingPets(box) {
    if (!box || S.pets.length < 2) return; const r = await cartoesPet(true); if (!r || !box.isConnected) return;
    const l = r.cartoes.slice().sort((a, b) => a.posicao - b.posicao); const top = l.slice(0, 3); const med = ['🥇', '🥈', '🥉'];
    const podio = [top[1], top[0], top[2]].filter(Boolean);
    box.innerHTML = `<div class="cartao rk"><h2>🏆 Quem mais vem para as escalas</h2><p class="sub" style="margin:-4px 0 12px">Cada cuidado pago, visita feita e avaliação conta pontos para o cartão do pet.</p>
      <div class="rk-podio">${podio.map((c) => { const pet = S.pets.find((p) => p.id === c.pet_id) || {}; return `<a class="rk-lugar l${c.posicao} nv-${c.nivel.id}" href="#/area/pet/${c.pet_id}"><span class="rk-med">${med[c.posicao - 1]}</span><span class="rk-foto ${c.especie}">${fotoPet(pet)}</span><b>${esc(c.nome)}</b><small>${c.pontos} pts · ${c.nivel.emoji} ${esc(c.nivel.nome)}</small><i class="rk-deg">${c.posicao}º</i></a>`; }).join('')}</div>
      ${l.length > 3 ? `<ol class="rk-resto" start="4">${l.slice(3).map((c) => `<li><a href="#/area/pet/${c.pet_id}"><b>${esc(c.nome)}</b><span>${c.pontos} pts · ${c.nivel.emoji} ${esc(c.nivel.nome)}</span></a></li>`).join('')}</ol>` : ''}</div>`;
  }

  // ====================================================================
  // (v5.8.20) 💳 CARTÃO DO PET — cada pet sobe de nível (Filhote → Bronze → Prata → Ouro → Platina → Diamante → Lenda)
  //  com os pedidos e as visitas feitas dele. Quanto mais alto, mais cor, brilho e animação. Toque para virar e ver como subir.
  // ====================================================================
  let cartoesCache = null, cartoesEm = 0, cartoesProm = null, nivTimer = null;
  async function cartoesPet(forcar) {
    if (!S.token) return null;
    if (!forcar && cartoesCache && Date.now() - cartoesEm < 60000) return cartoesCache;
    if (cartoesProm) return cartoesProm;
    cartoesProm = api('GET', '/cliente/pets/cartoes').then((r) => { cartoesCache = r; cartoesEm = Date.now(); return r; }).catch(() => null).finally(() => { cartoesProm = null; });
    return cartoesProm;
  }
  // (v5.8.22) na hora de montar a escala, cada pet aparece com o mini cartão do nível dele
  const petSel = (p, marcado) => (agendarNiveis(), `<label class="pet-sel" data-psel="${p.id}"><input type="checkbox" data-pet="${p.id}" ${marcado ? 'checked' : ''}><span class="ps-card"><span class="ps-foto ${p.especie}">${fotoPet(p)}</span><span class="ps-t"><b>${esc(p.nome)}</b><small data-psn>${p.especie === 'gato' ? '🐱 Gato' : '🐶 Cão'}</small></span><i class="ps-ok" aria-hidden="true">✓</i></span></label>`);
  function agendarNiveis() { clearTimeout(nivTimer); nivTimer = setTimeout(async () => {
    const r = await cartoesPet(); if (!r) return;
    document.querySelectorAll('[data-psel]').forEach((x) => { const c = r.cartoes.find((k) => String(k.pet_id) === x.dataset.psel); if (!c) return; x.classList.add('nv-' + c.nivel.id); const sm = x.querySelector('[data-psn]'); if (sm) sm.textContent = `${c.nivel.emoji} ${c.nivel.nome}${r.cartoes.length > 1 ? ` · ${c.posicao}º no ranking` : ''}`; });
    document.querySelectorAll('[data-pc-nv]').forEach((x) => { const c = r.cartoes.find((k) => String(k.pet_id) === x.dataset.pcNv); if (!c) return;
      x.hidden = false; x.className = 'pc-nv nv-' + c.nivel.id; x.textContent = c.nivel.emoji + ' ' + c.nivel.nome; x.title = `Cartão ${c.nivel.nome} · ${c.pontos} pontos`; });
  }, 30); }
  function cartaoPetHTML(c, p, r) {
    const n = c.nivel, px = c.proximo; const marca = esc((S.site.site.marca || {}).nome || 'Pata & Lar');
    const num = String(c.pet_id).padStart(6, '0').replace(/(\d{3})(\d{3})/, '$1 $2');
    const ladder = r.niveis.map((x, i) => `<li class="${i < n.i ? 'ok' : i === n.i ? 'agora' : ''} nv-${x.id}"><button type="button" data-cp-prev="${x.id}" data-cp-nome="${esc(x.nome)}" aria-label="Ver a prévia do cartão ${esc(x.nome)}"><i>${i <= n.i ? x.emoji : '🔒'}</i><span><b>${esc(x.nome)}</b><small>${x.pts} pts · ${esc(x.premio)}</small></span><em class="cp-ver">${i === n.i ? 'o seu' : 'ver ›'}</em></button></li>`).join('');
    return `<div class="cp-cena"><button type="button" class="cp-cartao nv-${n.id}" aria-label="Cartão ${esc(n.nome)} de ${esc(c.nome)}. Toque para virar e ver como subir de nível." data-cp-virar>
      <div class="cp-face cp-frente"><span class="cp-brilho" aria-hidden="true"></span><span class="cp-holo" aria-hidden="true"></span><span class="cp-faiscas" aria-hidden="true">${'<i></i>'.repeat(n.i >= 3 ? 8 : 0)}</span>
        <div class="cp-topo"><span class="cp-marca">${marca}</span><span class="cp-nivel">${n.emoji} ${esc(n.nome)}</span></div>
        <div class="cp-meio"><div class="cp-foto ${c.especie}">${fotoPet(p)}</div><div class="cp-nome"><small>Cartão ${esc(n.nome)}</small><b>${esc(c.nome)}</b><span class="cp-num">Nº ${num}</span></div></div>
        <div class="cp-base"><div class="cp-pts"><b>${c.pontos}</b><small>pontos</small></div>
          <div class="cp-prog">${px ? `<div class="cp-barra"><i style="width:${Math.max(4, Math.min(100, px.pct))}%"></i></div><small>Faltam <b>${px.faltam}</b> para ${px.emoji} ${esc(px.nome)}</small>` : '<small>👑 Nível máximo. Obrigado pela confiança!</small>'}</div></div>
        <span class="cp-dica" aria-hidden="true">toque para virar ↻</span></div>
      <div class="cp-face cp-verso"><div class="cp-v-topo"><b>Como ${esc(c.nome)} sobe de nível</b><span>↻</span></div>
        <ul class="cp-regras">${r.regras.map(([ic, t, pt]) => `<li><i>${ic}</i><span>${esc(t)}</span><b>+${pt}</b></li>`).join('')}</ul>
        <div class="cp-stats"><span><b>${c.pedidos}</b> pedido${c.pedidos === 1 ? '' : 's'}</span><span><b>${c.visitas}</b> visita${c.visitas === 1 ? '' : 's'}</span><span><b>${c.avaliacoes}</b> avaliaç${c.avaliacoes === 1 ? 'ão' : 'ões'}</span></div></div>
    </button></div>
    <div class="cp-escada"><h3>🏆 A jornada de ${esc(c.nome)}</h3>${r.cartoes.length > 1 ? `<p class="cp-rank">🏅 <b>${c.posicao}º lugar</b> entre os seus ${r.cartoes.length} pets</p>` : ''}<p class="sub" style="margin:-2px 0 10px">Toque num nível para ver como o cartão fica.</p><ol>${ladder}</ol>${px ? `<a class="bt laranja pequeno" href="#/area/contratar">Fazer um pedido para ${esc(c.nome)} (+100 pts)</a>` : ''}</div>`;
  }
  async function montarCartaoPet(box, p) {
    if (!box) return; box.innerHTML = '<div class="cp-carregando"></div>';
    const r = await cartoesPet(true); const c = r && r.cartoes.find((k) => String(k.pet_id) === String(p.id));
    if (!c || !box.isConnected) { box.remove(); return; }
    box.innerHTML = cartaoPetHTML(c, p, r);
    const cart = box.querySelector('.cp-cartao'); const mexe = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    cart.onclick = () => cart.classList.toggle('virado');
    // 👀 prévia dos próximos cartões: toca no nível e o cartão mostra como fica (volta sozinho)
    let tPrev = null; const classeReal = 'nv-' + c.nivel.id;
    box.querySelector('.cp-escada').addEventListener('click', (ev) => { const b = ev.target.closest('[data-cp-prev]'); if (!b) return;
      clearTimeout(tPrev); cart.classList.remove('virado'); [...cart.classList].filter((k) => k.startsWith('nv-')).forEach((k) => cart.classList.remove(k)); cart.classList.add('nv-' + b.dataset.cpPrev);
      const fr = cart.querySelector('.cp-faiscas'); const iNv = r.niveis.findIndex((x) => x.id === b.dataset.cpPrev); if (fr) fr.innerHTML = '<i></i>'.repeat(iNv >= 3 ? 8 : 0);
      let tag = box.querySelector('.cp-previa'); if (!tag) { tag = document.createElement('div'); tag.className = 'cp-previa'; box.querySelector('.cp-cena').prepend(tag); }
      const real = b.dataset.cpPrev === c.nivel.id; tag.textContent = real ? `Este é o seu cartão ${c.nivel.nome}` : `👀 Prévia: cartão ${b.dataset.cpNome}`; tag.classList.toggle('real', real);
      cart.classList.remove('previa-in'); void cart.offsetWidth; cart.classList.add('previa-in'); box.querySelector('.cp-cena').scrollIntoView({ behavior: 'smooth', block: 'center' });
      tPrev = setTimeout(() => { [...cart.classList].filter((k) => k.startsWith('nv-')).forEach((k) => cart.classList.remove(k)); cart.classList.add(classeReal); if (fr) fr.innerHTML = '<i></i>'.repeat(c.nivel.i >= 3 ? 8 : 0); if (tag) tag.remove(); }, 5000); });
    if (mexe) {
      cart.addEventListener('pointermove', (ev) => { const b = cart.getBoundingClientRect(); const x = (ev.clientX - b.left) / b.width, y = (ev.clientY - b.top) / b.height;
        cart.style.setProperty('--rx', ((0.5 - y) * 14).toFixed(1) + 'deg'); cart.style.setProperty('--ry', ((x - 0.5) * 18).toFixed(1) + 'deg'); cart.style.setProperty('--gx', (x * 100).toFixed(0) + '%'); cart.style.setProperty('--gy', (y * 100).toFixed(0) + '%'); });
      cart.addEventListener('pointerleave', () => { ['--rx', '--ry'].forEach((k) => cart.style.setProperty(k, '0deg')); });
    }
    // subiu de nível desde a última vez? festa!
    const k = 'pet_nv_' + c.pet_id; let antes = null; try { antes = localStorage.getItem(k); } catch (e) { /* ok */ }
    if (antes != null && Number(antes) < c.nivel.i) { cart.classList.add('subiu'); confete(); toast(`🎉 ${c.nome} subiu para o cartão ${c.nivel.emoji} ${c.nivel.nome}!`, 6000); }
    try { localStorage.setItem(k, String(c.nivel.i)); } catch (e) { /* ok */ }
  }

  // passaporte (carteirinha) + formulário do pet
  // (v5.5) presença do pet, organizada: próximas visitas e as últimas feitas, numa lista simples (sem o quadrado de números)
  function blocoPresenca(vis, p) {
    const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']; const hj = hojeISO();
    const linha = (v, st) => { const d = new Date(v.data + 'T12:00:00'); return `<li class="pr-${st}"><span class="pr-dia"><b>${d.getDate()}</b><small>${DS[d.getDay()]}</small></span><span class="pr-info"><b>${esc(faixaVisita(v))}</b><small>${st === 'feita' ? 'Visita feita ✅' : 'Marcada'}</small></span></li>`; };
    const prox = vis.filter((v) => v.status === 'agendada' && v.data >= hj).sort((a, b) => (a.data + (a.horario || '')).localeCompare(b.data + (b.horario || ''))).slice(0, 3);
    const feitas = vis.filter((v) => v.status === 'feita').sort((a, b) => (b.data + (b.horario || '')).localeCompare(a.data + (a.horario || '')));
    return `<div class="cartao presenca2" style="margin-top:14px"><h3>📋 Presença de ${esc(p.nome)}</h3>
      <div class="pr-resumo"><span>✅ <b>${feitas.length}</b> visita${feitas.length === 1 ? '' : 's'} feita${feitas.length === 1 ? '' : 's'} nas últimas 4 semanas</span><span>🗓️ <b>${prox.length}</b> marcada${prox.length === 1 ? '' : 's'} nos próximos dias</span></div>
      ${prox.length ? `<h4>Próximas</h4><ul class="pr-lista">${prox.map((v) => linha(v, 'marcada')).join('')}</ul>` : ''}
      ${feitas.length ? `<h4>Últimas feitas</h4><ul class="pr-lista">${feitas.slice(0, 4).map((v) => linha(v, 'feita')).join('')}</ul>` : ''}
      ${!prox.length && !feitas.length ? '<p class="sub" style="margin:8px 0 0">Ainda não teve visita. Quando tiver, aparece aqui.</p>' : ''}
      <a class="bt pequeno claro" href="#/area/visitas" style="margin-top:10px">Ver todas as visitas</a></div>`;
  }
  async function areaPet(el, id) {
    const p = id === 'novo' ? { especie: 'cao', personalidade: [], docs: [] } : S.pets.find((x) => String(x.id) === String(id));
    if (!p) { el.innerHTML = '<div class="vazio">Pet não encontrado.</div>'; return; }
    let pass = '';
    if (p.id) {
      const vis = await api('GET', `/cliente/visitas?de=${somaDias(hojeISO(), -27)}&ate=${somaDias(hojeISO(), 7)}`);
      const cts = await api('GET', '/cliente/contratos'); const elite = cts.some((c) => c.plano === 'elite' && c.status === 'ativo' && (c.pets || []).map(String).includes(String(p.id)));
      const idade = p.nascimento ? esc(p.nascimento) : '—';
      pass = `<div class="passaporte ${elite ? 'elite' : ''}"><div class="pp-foto">${fotoPet(p)}</div>${p.foto ? `<div class="pp-pa" aria-hidden="true">${artePet(p, 110)}</div>` : ''}<div><small>PASSAPORTE ${esc((S.site.site.marca.nome || '').toUpperCase())}${elite ? ' · ELITE' : ''}</small><h3>${esc(p.nome)}</h3>
        <div class="pp-dados"><div><span>Espécie</span>${p.especie === 'gato' ? 'Gato' : 'Cão'}</div><div><span>Raça</span>${esc(p.raca || '—')}</div><div><span>Idade</span>${idade}</div><div><span>Vacinas</span>${esc(p.vacinas || '—')}</div><div><span>Castrado</span>${({ sim: 'Sim', nao: 'Não', nao_sei: '?' })[p.castrado] || '—'}</div><div><span>Peso</span>${p.peso ? esc(String(p.peso).replace('.', ',')) + ' kg' : '—'}</div></div>
        ${(p.personalidade || []).length ? `<div class="tags" style="margin-top:10px">${p.personalidade.map((t) => `<span style="background:#3D2A1E;color:#FFF7EC">${esc(t)}</span>`).join('')}</div>` : ''}</div><div class="pp-pata" aria-hidden="true">${Ilustra.pata}</div></div>
        ${blocoPresenca(vis, p)}
        <div class="cartao"><h3>💉 Vacinas</h3><p style="margin:4px 0 8px;color:var(--texto2);font-size:14px">Cadastre a data da próxima dose: avisamos uma semana antes.</p><div id="vacinas">${carregando()}</div>
          <form id="form-vac" class="grade g3" style="margin-top:10px"><label class="campo"><span>Vacina</span><input type="text" name="nome" placeholder="Ex.: V10, antirrábica" required></label><label class="campo"><span>Tomou em</span><input type="date" name="data"></label><label class="campo"><span>Próxima dose</span><input type="date" name="proxima"></label><button class="bt pequeno claro" style="grid-column:1/-1;justify-self:start">+ Adicionar vacina</button></form></div>
        <div class="cartao"><h3>📸 Fotos das visitas</h3><div id="galeria">${carregando()}</div></div>`;
    }
    const v = (k) => esc(p[k] == null ? '' : p[k]);
    const sel = (k, val) => (p[k] === val ? 'selected' : '');
    el.innerHTML = (p.id ? '<div class="cp-box" id="cartao-pet-box"></div>' : '') + pass + `<form class="cartao" id="form-pet" style="margin-top:14px" novalidate><h2>${p.id ? 'Perfil de ' + esc(p.nome) : 'Agora, a estrela da casa.'}</h2>
      <p class="pet-intro">Só o <b>nome</b> é obrigatório. O resto é opcional: preencha agora ou depois, quando quiser. 💛</p>
      <div class="grade">
        <div class="pet-foto-top"><div id="pet-foto-pv" class="pet-foto-pv">${fotoPet(p)}</div><div><b>Foto do pet</b><small>Uma foto ajuda a equipe a reconhecer ${p.nome ? esc(p.nome) : 'o seu pet'} logo de cara.</small><label class="bt claro pequeno" style="position:relative;margin-top:8px">📷 Escolher foto<input type="file" accept="image/*" id="pet-foto" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div></div>
        <div class="campo"><span>É cão ou gato?</span><div class="opcoes"><label class="opcao"><input type="radio" name="especie" value="cao" ${p.especie !== 'gato' ? 'checked' : ''}><span>🐶 Cão</span></label><label class="opcao"><input type="radio" name="especie" value="gato" ${p.especie === 'gato' ? 'checked' : ''}><span>🐱 Gato</span></label></div></div>
        <div class="grade g3"><label class="campo"><span>Nome do pet *</span><input type="text" name="nome" value="${v('nome')}" maxlength="60" required></label><label class="campo"><span>Idade</span><input type="text" name="nascimento" value="${v('nascimento')}" placeholder="Ex.: 3 anos"></label><label class="campo"><span>Porte</span><select name="porte"><option value="">—</option>${['mini', 'pequeno', 'medio', 'grande', 'gigante'].map((x) => `<option value="${x}" ${sel('porte', x)}>${{ mini: 'Mini', pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande', gigante: 'Gigante' }[x]}</option>`).join('')}</select></label></div>
        <details class="pet-mais"><summary><b>🐾 Mais sobre o pet</b><small>opcional · raça, peso, personalidade…</small></summary><div class="grade">
        <div class="grade g3"><label class="campo"><span>Raça</span><input type="text" name="raca" value="${v('raca')}" placeholder="Ex.: vira-lata, golden, siamês"></label><label class="campo"><span>Peso (kg)</span><input type="text" inputmode="decimal" name="peso" value="${p.peso ? esc(String(p.peso).replace('.', ',')) : ''}"></label><label class="campo"><span>Sexo</span><select name="sexo"><option value="">—</option><option value="macho" ${sel('sexo', 'macho')}>Macho</option><option value="femea" ${sel('sexo', 'femea')}>Fêmea</option></select></label></div>
        <label class="campo"><span>Data de nascimento <small>(opcional)</small></span><input type="date" name="aniversario" value="${esc(String(p.aniversario || '').slice(0, 10))}" max="${hojeISO()}"></label>
        <div class="grade g2"><label class="campo"><span>Castrado?</span><select name="castrado"><option value="">—</option><option value="sim" ${sel('castrado', 'sim')}>Sim</option><option value="nao" ${sel('castrado', 'nao')}>Não</option><option value="nao_sei" ${sel('castrado', 'nao_sei')}>Não sei</option></select></label>
          <label class="campo"><span>Já mordeu alguém?</span><select name="mordeu"><option value="">—</option><option value="nunca" ${sel('mordeu', 'nunca')}>Nunca</option><option value="ja_mordeu" ${sel('mordeu', 'ja_mordeu')}>Já mordeu</option><option value="nao_sei" ${sel('mordeu', 'nao_sei')}>Não sei</option></select></label></div>
        <div class="campo"><span>Personalidade <small>(toque em tudo que combina)</small></span><div class="opcoes">${PERSONALIDADE.map((t) => `<label class="opcao"><input type="checkbox" name="personalidade" value="${esc(t)}" ${(p.personalidade || []).includes(t) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></div>
        <label class="campo"><span>Conte como ele é</span><textarea name="comportamento" placeholder="Manias, medos, do que gosta…">${v('comportamento')}</textarea></label>
        </div></details>
        <details class="pet-mais"><summary><b>🍽️ Rotina e saúde</b><small>opcional · se ele toma remédio ou tem alergia, conte aqui</small></summary><div class="grade">
        <div class="grade g2"><label class="campo"><span>Ração e quantidade</span><input type="text" name="racao" value="${v('racao')}"></label><label class="campo"><span>Horários das refeições</span><input type="text" name="refeicoes" value="${v('refeicoes')}" placeholder="Ex.: 8h e 18h"></label>
          <label class="campo"><span>Vacinas em dia?</span><input type="text" name="vacinas" value="${v('vacinas')}" placeholder="Ex.: sim, V10 e raiva em 2026"></label><label class="campo"><span>Remédios e horários</span><input type="text" name="remedios" value="${v('remedios')}"></label>
          <label class="campo"><span>Alergias</span><input type="text" name="alergias" value="${v('alergias')}"></label><label class="campo"><span>Veterinário de confiança</span><input type="text" name="veterinario" value="${v('veterinario')}" placeholder="Nome e telefone"></label>
          <label class="campo"><span>Limite para emergência (R$)</span><input type="text" inputmode="decimal" name="limite_emergencia" value="${p.limite_emergencia ? esc(String(p.limite_emergencia).replace('.', ',')) : ''}"></label></div>
        </div></details>
        <details class="pet-mais"><summary><b>📄 Documentos</b><small>opcional · RG animal, microchip, carteira de vacinação</small></summary><div class="grade">
        <div class="grade g2"><label class="campo"><span>RG animal / registro</span><input type="text" name="rg_animal" value="${v('rg_animal')}"></label><label class="campo"><span>Microchip</span><input type="text" name="microchip" value="${v('microchip')}"></label></div>
        <div class="campo"><span>Pedigree, carteira de vacinação…</span><div id="docs-lista" class="tags">${(p.docs || []).map((d) => `<span data-doc="${d.id}">📄 ${esc(d.nome)} <button type="button" class="bt-link" data-tirar-doc="${d.id}" aria-label="Tirar">✕</button></span>`).join('')}</div><label class="bt claro pequeno" style="position:relative;align-self:flex-start">+ Enviar documento<input type="file" accept="image/*,application/pdf" id="pet-doc" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>
        </div></details>
        <div class="msg" id="msg-pet" role="alert"></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="bt laranja" type="submit">${p.id ? 'Salvar' : 'Salvar o pet'}</button>${p.id ? `<button class="bt claro" type="button" id="pet-tirar">Tirar este pet</button>` : ''}</div>
      </div></form>`;
    let foto = p.foto || null; const docs = (p.docs || []).slice();
    if (p.id) {
      const desenharVac = async () => { const l = await api('GET', `/cliente/pets/${p.id}/vacinas`); const lim = somaDias(hojeISO(), 30);
        $('#vacinas').innerHTML = l.length ? l.map((x) => `<div class="vacina"><div><b>${esc(x.nome)}</b><br><small style="color:var(--texto2)">${x.data ? 'Tomou em ' + dataBR(x.data) : ''}${x.proxima ? ` · <span class="${x.proxima <= lim ? 'perto' : ''}">próxima ${dataBR(x.proxima)}</span>` : ''}</small></div><button class="bt-link" data-tirar-vac="${x.id}">Tirar</button></div>`).join('') : '<p style="color:var(--texto2);margin:0">Nenhuma vacina cadastrada.</p>'; };
      desenharVac().catch(() => {});
      $('#form-vac').onsubmit = async (ev) => { ev.preventDefault(); try { await api('POST', `/cliente/pets/${p.id}/vacinas`, Object.fromEntries(new FormData(ev.target).entries())); ev.target.reset(); toast('Vacina salva 💉'); desenharVac(); } catch (e) { toast(e.message); } };
      $('#vacinas').onclick = async (ev) => { const b = ev.target.closest('[data-tirar-vac]'); if (!b) return; await api('DELETE', '/cliente/vacinas/' + b.dataset.tirarVac); desenharVac(); };
      api('GET', '/cliente/galeria').then((g) => { $('#galeria').innerHTML = g.length ? `<div class="galeria">${g.map((x) => `<img src="${img(x.foto)}" alt="Foto de ${dataBR(x.data)}" loading="lazy" data-ampliar="${img(x.foto)}">`).join('')}</div>` : '<p style="color:var(--texto2);margin:0">As fotos das visitas aparecem aqui.</p>'; }).catch(() => {});
      $('#galeria').onclick = (ev) => { const a = ev.target.closest('[data-ampliar]'); if (a) modal(`<img src="${a.dataset.ampliar}" alt="" style="border-radius:16px;width:100%">`); };
    }
    $('#pet-foto').onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; $('#msg-pet').className = 'msg'; $('#msg-pet').textContent = 'Enviando a foto…';
      try { foto = await enviarFoto(f, 'pet'); $('#pet-foto-pv').innerHTML = `<img src="${img(foto)}" alt="" style="width:100%;height:100%;object-fit:cover">`; $('#msg-pet').textContent = ''; } catch (e) { $('#msg-pet').className = 'msg erro'; $('#msg-pet').textContent = e.message; } ev.target.value = ''; };
    $('#pet-doc').onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; try { const id2 = await enviarFoto(f, 'doc'); docs.push({ id: id2, nome: (f.name || 'Documento').slice(0, 40) }); $('#docs-lista').insertAdjacentHTML('beforeend', `<span data-doc="${id2}">📄 ${esc(f.name || 'Documento')} <button type="button" class="bt-link" data-tirar-doc="${id2}">✕</button></span>`); } catch (e) { toast(e.message); } ev.target.value = ''; };
    $('#docs-lista').onclick = (ev) => { const b = ev.target.closest('[data-tirar-doc]'); if (!b) return; const i = docs.findIndex((d) => String(d.id) === b.dataset.tirarDoc); if (i >= 0) docs.splice(i, 1); b.parentNode.remove(); };
    $('#form-pet').onsubmit = async (ev) => {
      ev.preventDefault(); const f = ev.target; const m = $('#msg-pet'); const fd = new FormData(f);
      const corpo = { foto, docs, personalidade: fd.getAll('personalidade') }; for (const [k, val] of fd.entries()) if (k !== 'personalidade') corpo[k] = val;
      const bt = f.querySelector('[type=submit]'); bt.disabled = true; m.className = 'msg'; m.textContent = 'Salvando…';
      try { const r = p.id ? await api('PUT', '/cliente/pets/' + p.id, corpo) : await api('POST', '/cliente/pets', corpo); await carregarEu(); toast('Pet salvo! 🐾'); location.hash = p.id ? '#/area/pet/' + r.id : (S.pets.length === 1 ? '#/area/contratar' : '#/area/pets'); if (p.id) rotear(); }
      catch (e) { m.className = 'msg erro'; m.textContent = e.message; bt.disabled = false; }
    };
    if (p.id) montarCartaoPet($('#cartao-pet-box'), p);   // (v5.8.20) 💳 cartão do pet
    const tirar = $('#pet-tirar'); if (tirar) tirar.onclick = async () => { if (!confirm(`Tirar ${p.nome} da sua conta?`)) return; try { await api('DELETE', '/cliente/pets/' + p.id); await carregarEu(); location.hash = '#/area/pets'; } catch (e) { toast(e.message, 5000); } };
  }

  // ------------------------------------------------ contratar
  async function areaContratar(el) {
    if (!S.pets.length) { el.innerHTML = `<div class="cartao vazio">${Ilustra.cao}<p>Primeiro cadastre o seu pet.</p><a class="bt laranja" href="#/area/pet/novo">Cadastrar pet</a></div>`; return; }
    // (v4) cuidado em casa por pet e por hora, ou só passeio (cães). Os horários vêm ao vivo da escala, como num cinema.
    const P = S.site.planos; const K = P.casa || {}; const PS = P.passeio_hora || {}; const X = P.extras || { itens_nossos: {}, banho: {} };
    const caes = () => S.pets.filter((p) => p.especie === 'cao');
    const E = S.ctE || { tipo: 'casa', pets: S.pets.slice(0, K.max_pets || 5).map((p) => p.id), periodo: ((K.periodos || [])[0] || {}).id || 'avulso', horas: Number((K.horas || [1])[0]) || 1,
      dias: [0, 1, 2, 3, 4, 5, 6], datas: [], chegadas: [], inicio: null, mes: null, saida: false, itens_cao: 0, itens_gato: 0, banho: false,
      ph: (PS.horas || [1]).map(Number).includes(1) ? 1 : (PS.horas || [1])[0], pper: [], pdias: [1, 3, 5], psem: (PS.semanas || [1])[0] };
    if (S.ctRepetir) { Object.assign(E, S.ctRepetir); S.ctRepetir = null; }
    S.ctE = E; if (!Array.isArray(E.chegadas)) E.chegadas = []; if (!Array.isArray(E.datas)) E.datas = [];   // (v5.8.27) 📅 dias livres
    E.horas = 1;   // (v5.3) cada horário é de 1 hora; mais tempo = mais um horário (hora extra)
    // (v5.3) minV = horários que a diária cobre (2). Basta 1 para pedir (mesmo valor). Do 3º em diante, hora extra.
    const VD = K.visitas_dia || { min: 2, max: 3, padrao: 2 }; const maxV = Math.max(1, Number(VD.max) || 3); const minV = Math.max(1, Math.min(maxV, Number(K.horas_incluidas) || 2));
    const amanhaISO = () => somaDias(hojeISO(), 1); const UHc = K.ultima_hora || {}; const ultimaHora = () => UHc.ativo !== false && !!E.inicio && E.inicio <= somaDias(hojeISO(), Math.max(0, Number(UHc.dias ?? 1))); const noiteHoje = () => ultimaHora() && E.inicio === hojeISO() && (new Date().getHours() * 60 + new Date().getMinutes()) >= mi(UHc.noite_desde || '18:00');
    const hTxt = (h) => { const [a, b] = String(h || '').split(':'); return b === '00' ? Number(a) + 'h' : Number(a) + 'h' + b; };
    const mi = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + b; };
    const sobrepoe = (h) => E.chegadas.some((c) => c !== h && Math.abs(mi(c) - mi(h)) < E.horas * 60);
    // (v5.6) horários SEGUIDOS no mesmo local: o cuidador já está na casa. Separados = combinar com o suporte (WhatsApp)
    const soSeguidos = K.horarios_seguidos === true;   // (v5.8.24) padrão: 1º e 2º horário livres, com aviso para ficarem perto
    const AN = () => ({ ativo: true, valor: 10, desde: '18:00', ...(K.adicional_noturno || {}) }); const ehNoite = (h) => AN().ativo !== false && Number(AN().valor) > 0 && mi(h) >= mi(AN().desde || '18:00');
    const noiteSel = () => E.chegadas.some(ehNoite); const longeSel = () => { const o = E.chegadas.slice().sort(); return o.length > 1 && mi(o[o.length - 1]) - mi(o[0]) > 8 * 60; };
    const coladoBloco = (h) => { const o = E.chegadas.slice().sort(); return !o.length || mi(h) === mi(o[o.length - 1]) + E.horas * 60 || mi(h) === mi(o[0]) - E.horas * 60; };
    const linkSuporte = () => zapPrincipal() ? `<a class="link-suporte" href="${zap('Olá! Preciso de horários separados no mesmo dia para o cuidado do meu pet. Podemos combinar?')}" target="_blank" rel="noopener">💬 Precisa de horários separados no mesmo dia? Combine com o suporte</a>` : '';
    if (soSeguidos && E.chegadas.length > 1) { const o = E.chegadas.slice().sort(); const b = [o[0]]; for (let i = 1; i < o.length && mi(o[i]) === mi(o[i - 1]) + E.horas * 60; i++) b.push(o[i]); E.chegadas = b; }
    let H = null, O = null, carregando = false, tmO = null, erroO = '';
    const petsSel = () => S.pets.filter((p) => E.pets.includes(p.id));
    const especies = () => petsSel().map((p) => p.especie);
    const grupoDe = (n) => (K.grupos || []).find((g) => Number(g.pets) === n) || null;
    const per = () => (K.periodos || []).find((p) => p.id === E.periodo) || { dias: 1, nome: 'Só um dia' };
    const multi = () => E.tipo === 'casa' ? E.datas.length > 1 : true;
    const corpoHor = () => E.tipo === 'casa' ? { plano: 'casa', especies: especies(), horas: E.horas, periodo: 'livre', datas: E.datas.length ? E.datas : undefined, inicio: E.datas[0] || E.inicio }
      : { plano: 'passeio', especies: ['cao'], horas: E.ph, dias_semana: E.pdias, semanas: E.psem, inicio: E.inicio };
    const corpoPedido = () => E.tipo === 'casa' ? { plano: 'casa', pets: E.pets, horas: E.horas, periodo: 'livre', datas: E.datas.slice().sort(), chegada: E.chegadas.slice().sort()[0], chegadas: E.chegadas.slice().sort(), inicio: E.datas[0] || E.inicio, dias_semana: [], saida_cao: E.saida, itens_cao: E.itens_cao, itens_gato: E.itens_gato, banho: E.banho }
      : { plano: 'passeio', pets: E.pets.filter((id) => caes().some((c) => c.id === id)), horas: E.ph, periodos: E.pper, dias_semana: E.pdias, semanas: E.psem, inicio: E.inicio };
    const pronto = () => E.inicio && petsSel().length && (E.tipo === 'casa' ? E.chegadas.length >= 1 && E.datas.length >= 1 : E.pper.length && E.pdias.length && corpoPedido().pets.length);
    async function buscarHorarios(silencioso) {
      if (!petsSel().length) { H = null; return desenhar(); }
      try {
        const r = await api('POST', S.token ? '/cliente/horarios' : '/publico/horarios', corpoHor()); if (!el.isConnected) return; H = r; H.em = new Date();
        if (E.tipo === 'casa') { const fora = E.datas.filter((d) => d < r.minimo); if (fora.length) E.datas = E.datas.filter((d) => d >= r.minimo);
          if (!E.datas.length) { const primeiro = (r.calendario.find((d) => d.status === 'livre' || d.status === 'poucos') || r.calendario[0] || {}).data || r.minimo; E.datas = [primeiro]; E.inicio = primeiro; E.mes = primeiro.slice(0, 7); return buscarHorarios(silencioso); }
          E.inicio = E.datas[0]; if (!E.mes) E.mes = E.inicio.slice(0, 7); }
        if (E.tipo !== 'casa' && (!E.inicio || E.inicio < r.minimo)) {
          // (v4.5) abre no primeiro dia que ainda tem horário livre (à noite, hoje já passou: vai para amanhã)
          const primeiro = (r.calendario.find((d) => d.status === 'livre' || d.status === 'poucos') || r.calendario[0] || {}).data || r.minimo;
          E.inicio = primeiro; E.mes = primeiro.slice(0, 7);
          if (primeiro !== r.inicio) return buscarHorarios(silencioso);
        }
        if (!E.mes) E.mes = E.inicio.slice(0, 7);
        if (E.tipo !== 'casa' && r.inicio !== E.inicio) { E.inicio = r.inicio; }
        if (E.tipo === 'casa' && E.chegadas.length) { const livres = (r.horarios || []).filter((h) => h.livre).map((h) => h.hora); const saiu = E.chegadas.filter((c) => !livres.includes(c));
          if (saiu.length) { E.chegadas = E.chegadas.filter((c) => livres.includes(c)); if (silencioso) toast(`O horário das ${saiu.join(' e ')} acabou de ser reservado. Escolha outro. 🎟️`, 5000); } }
        if (E.tipo === 'passeio') { const liv = (r.periodos_dia || []).filter((p) => p.livre).map((p) => p.id); const tirou = E.pper.filter((p) => !liv.includes(p)); E.pper = E.pper.filter((p) => liv.includes(p)); if (tirou.length && silencioso) toast('Uma das saídas acabou de ser reservada. Escolha outra. 🎟️', 5000); }
      } catch (e) { H = { erro: e.message }; }
      desenhar(); orcar();
    }
    function orcar() {
      clearTimeout(tmO); O = null; erroO = ''; if (!pronto()) return pintarResumo();
      tmO = setTimeout(async () => { carregando = true; pintarResumo();
        try { O = await api('POST', '/cliente/orcamento', corpoPedido()); erroO = ''; } catch (e) { O = null; erroO = e.message; }
        carregando = false; if (el.isConnected) pintarResumo(); }, 200);
    }
    const STC = { livre: 'livre', poucos: 'poucos', lotado: 'lotado', fechado: 'fechado', folga: 'folga' };
    function calendario() {
      const cal = H && H.calendario ? Object.fromEntries(H.calendario.map((d) => [d.data, d])) : {}; const minimo = H ? H.minimo : hojeISO();
      const [ano, mes] = (E.mes || minimo.slice(0, 7)).split('-').map(Number); const pri = new Date(Date.UTC(ano, mes - 1, 1)); const dm = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
      const ult = H && H.calendario && H.calendario.length ? H.calendario[H.calendario.length - 1].data : minimo;
      const out = []; for (let i = 0; i < pri.getUTCDay(); i++) out.push('<span></span>');
      for (let d = 1; d <= dm; d++) { const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`; const c = cal[iso]; const st = c ? STC[c.status] : iso < minimo || iso > ult ? 'fora' : '';
        const off = !c || ['lotado', 'fechado', 'folga'].includes(c.status);
        const esc1 = E.tipo === 'casa' ? E.datas.includes(iso) : iso === E.inicio;
        out.push(`<button type="button" data-dia="${iso}" class="${st} ${esc1 ? 'inicio' : ''}" ${off ? 'disabled' : ''} aria-pressed="${esc1}" aria-label="${d} de ${MESES[mes - 1]}${c ? ', ' + { livre: 'com horários', poucos: 'poucos horários', lotado: 'lotado', fechado: 'fechado', folga: 'sem atendimento' }[c.status] : ''}${c && !off && (c.com || []).length ? ', livre: ' + c.com.join(' e ') : ''}">${d}${c && !off && (c.com || []).length ? `<i class="cal-quem" aria-hidden="true">${c.com.map((n) => esc(n[0].toUpperCase())).join('·')}</i>` : ''}</button>`); }
      return `<div class="calendario cal-vivo"><div class="cal-cab"><button type="button" data-mes="-1" aria-label="Mês anterior">‹</button><b>${MESES[mes - 1]} ${ano}</b><button type="button" data-mes="1" aria-label="Próximo mês">›</button></div>
        <div class="cal-grade">${DSEM.map((d) => `<div class="dsem">${d[0]}</div>`).join('')}${out.join('')}</div>
        <div class="cal-leg"><span><i class="lv"></i>com horários</span><span><i class="pc"></i>últimos horários</span><span><i class="lt"></i>lotado</span></div></div>`;
    }
    function horariosCasa() {
      if (!H) return '<p class="carregando-hor">Carregando os horários…</p>'; if (H.erro) return `<p class="msg erro">${esc(H.erro)}</p>`;
      const hs = H.horarios || []; if (!hs.length) return '<p style="color:var(--texto2)">Não atendemos neste dia. Escolha outro no calendário.</p>';
      const ic = { manha: '🌅', tarde: '☀️', noite: '🌙' };
      // (v4.9) de preferência os 2 horários no mesmo período: marca os do mesmo período do 1º escolhido
      const perDe = (hh) => (hs.find((h) => h.hora === hh) || {}).periodo; const perSel = [...new Set(E.chegadas.map(perDe).filter(Boolean))];
      const nomePer = (id) => ((H.periodos || []).find((p) => p.id === id) || {}).nome || id;
      // (v5.3) o melhor: os horários seguidos (ex.: 9h e 10h). A estrela marca os que ficam colados nos já escolhidos
      const colado = (hh) => E.chegadas.some((c) => Math.abs(mi(c) - mi(hh)) === E.horas * 60);
      const temColado = E.chegadas.length > 0 && hs.some((h) => h.livre && !E.chegadas.includes(h.hora) && !sobrepoe(h.hora) && colado(h.hora));
      const ordSel = E.chegadas.slice().sort(); const seguidos = ordSel.slice(0, minV).every((c, i) => i === 0 || mi(c) - mi(ordSel[i - 1]) === E.horas * 60);
      const dicaPer = minV > 1 ? `<div class="dica-per ${E.chegadas.length >= minV && !seguidos ? 'aviso' : ''}"><span class="dica-txt">${E.chegadas.length >= minV ? (seguidos ? `✅ Horários seguidos, no mesmo local: perfeito.` : longeSel() ? `⚠️ <b>Seus horários estão longe um do outro</b>${perSel.length > 1 ? ` (${perSel.map(nomePer).join(' e ').toLowerCase()})` : ''}. Pode, sim! Mas o ideal é <b>um perto do outro</b>, como um de manhã e outro à tarde: o seu pet fica menos tempo sozinho entre uma visita e outra.` : `✅ Ótimo: horários perto um do outro${perSel.length > 1 ? ` (${perSel.map(nomePer).join(' e ').toLowerCase()})` : ''}.`) + (noiteSel() ? ` <span class="dica-noite">🌙 Horário da noite: <b>+ ${brl0(AN().valor)} por dia</b>.</span>` : '')
        : E.chegadas.length && temColado ? `⭐ A ${minV}ª hora já está paga na diária. Os horários com estrela ficam colados no que você escolheu (seguidos), o jeito que mais recomendamos. Se não precisar, pode enviar só com 1.`
        : E.chegadas.length ? (soSeguidos ? `⭐ A ${minV}ª hora já está paga na diária, mas não sobrou horário colado neste dia. Pode enviar só com 1 hora (mesmo valor) ou escolher outro dia.` : `⭐ A ${minV}ª hora já está paga na diária. Não sobrou horário colado neste dia: escolha outro${perSel.length === 1 ? ' (as estrelas marcam os do mesmo período)' : ''}, ou envie só com 1.`)
        : `⭐ ${esc(VD.texto || 'De preferência, escolha os horários seguidos (ex.: 9h e 10h). Também pode ser um de manhã e outro à tarde ou à noite.')}`}</span><small>Horário riscado = já está com outro cliente ou não dá tempo de chegar de uma casa até a outra. O site confere isso na hora.</small>${soSeguidos ? linkSuporte() : ''}</div>` : '';
      // (v5.8.30) 👥 a agenda livre de CADA UM (TuTu, CARINA…): quem está livre e em quais horários. A equipe confirma quem vai.
      const pessoasL = [...new Set(hs.flatMap((h) => (h.livre ? h.com || [] : [])))];
      const agendaCada = pessoasL.length ? `<div class="quem-livre"><h4>👥 Quem está livre ${E.datas && E.datas.length > 1 ? `nos ${E.datas.length} dias escolhidos` : 'neste dia'}</h4><small class="ql-exp">Cada visita é 1 hora na sua casa. O site já conta o tempo de ir de uma casa até a outra (🚗 = pode chegar alguns minutos depois). Toque num horário para escolher. A equipe confirma quem vai e avisa você.</small>
        ${pessoasL.map((n) => { const eq = (S.site.equipe || []).find((x) => String(x.nome || '').trim().split(/\s+/)[0].toLowerCase() === n.toLowerCase()); const hsP = hs.filter((h) => h.livre && (h.com || []).includes(n));
          return `<div class="ql-pessoa">${eq ? avaEq(eq, 40) : `<span class="ql-ini">${esc(n[0])}</span>`}<div class="ql-meio"><b>${esc(n)}</b><small>${hsP.length} horário${hsP.length > 1 ? 's' : ''} livre${hsP.length > 1 ? 's' : ''}</small><div class="ql-hs">${hsP.map((h) => { const sel = E.chegadas.includes(h.hora); const bloq = !sel && sobrepoe(h.hora);
            return `<button type="button" class="ql-h ${sel ? 'on' : ''} ${h.atraso_ate ? 'atraso' : ''}" data-hora="${h.hora}" ${bloq ? 'disabled' : ''} aria-pressed="${sel}" ${h.atraso_ate ? `title="Pode chegar até ${h.atraso_ate} min depois (vem de outra casa)"` : ''}>${h.hora}${h.atraso_ate ? '<i aria-hidden="true">🚗</i>' : ''}</button>`; }).join('')}</div></div></div>`; }).join('')}</div>` : '';
      return agendaCada + dicaPer + (H.periodos || []).map((p) => { const l = hs.filter((h) => h.periodo === p.id); if (!l.length) return ''; const n = l.filter((h) => h.livre).length;
        const ord = E.chegadas.slice().sort();
        return `<div class="per-bloco"><h4>${ic[p.id] || '🕘'} ${esc(p.nome)}${p.de ? ` <span class="per-faixa">${hTxt(p.de)} às ${hTxt(p.ate)}</span>` : ''} <small>${n ? n + ' livre' + (n > 1 ? 's' : '') : 'lotado'}</small></h4><div class="horas-vivo">${l.map((h) => { const sel = E.chegadas.includes(h.hora); const bloq = !sel && h.livre && sobrepoe(h.hora);
          const rec = !sel && h.livre && !bloq && E.chegadas.length > 0 && E.chegadas.length < minV && (soSeguidos ? coladoBloco(h.hora) : temColado ? colado(h.hora) : perSel.length === 1 && h.periodo === perSel[0]);
          return `<button type="button" class="hora-bt ${h.livre ? '' : 'ocupado'} ${bloq ? 'junto' : ''} ${rec ? 'recomendado' : ''}" data-hora="${h.hora}" ${h.livre && !bloq ? '' : 'disabled'} aria-pressed="${sel}" aria-label="${h.hora}${h.livre ? '' : ', ocupado'}${rec ? ', recomendado' : ''}">${rec ? '<i class="estrela-rec" aria-hidden="true">⭐</i>' : ''}${h.hora}${sel ? `<small>${ord.indexOf(h.hora) >= minV ? 'hora extra' : ord.indexOf(h.hora) + 1 + 'º horário'}</small>` : ''}${h.livre && ehNoite(h.hora) ? `<small class="hora-noite">🌙 + ${brl0(AN().valor)}</small>` : ''}${h.livre && (h.com || []).length ? `<small class="hora-com">com ${esc(h.com.join(' ou '))}</small>` : ''}${h.livre && h.atraso_ate ? `<small class="hora-atraso" title="Vem de outra casa: pode chegar até ${h.atraso_ate} min depois">🚗 até ${h.atraso_ate} min depois</small>` : ''}</button>`; }).join('')}</div></div>`; }).join('');
    }
    // (v5.3) ⏱️ hora extra sempre à vista: um toque põe 1 hora colada no último horário (se a agenda tiver)
    function livresExtra() {
      const hs = (H && H.horarios) || []; const ord = E.chegadas.slice().sort(); if (!ord.length) return [];
      const fim = mi(ord[ord.length - 1]) + E.horas * 60, ini = mi(ord[0]) - E.horas * 60;
      const ok = hs.filter((h) => h.livre && !E.chegadas.includes(h.hora) && !sobrepoe(h.hora) && (!soSeguidos || mi(h.hora) === fim || mi(h.hora) === ini));
      return ok.sort((a, b) => { const pa = mi(a.hora) === fim ? 0 : mi(a.hora) === ini ? 1 : mi(a.hora) > fim ? 2 : 3, pb = mi(b.hora) === fim ? 0 : mi(b.hora) === ini ? 1 : mi(b.hora) > fim ? 2 : 3; return pa - pb || mi(a.hora) - mi(b.hora); });
    }
    function cartaoHoraExtra(nC, nG) {
      const { x } = diariaDe(K); if (!x || maxV <= minV) return '';
      const n = Math.max(0, E.chegadas.length - minV), max = maxV - minV; const pode = E.chegadas.length >= minV && n < max && livresExtra().length > 0;
      const preco = [nC || !nG ? `+ ${brl0(x.cao)} por cão` : '', nG || !nC ? `+ ${brl0(x.gato)} por gato` : ''].filter(Boolean).join(' · ');
      return `<div class="he-card ${n ? 'on' : ''}" id="he-card"><div class="he-txt"><b>⏱️ Quer mais tempo? Hora extra</b><span>${preco}, por hora, colada no seu horário (o cuidador de animais já está na casa). <b>Peça já no pedido:</b> quanto antes, mais fácil de encaixar na agenda.</span>
          <small>${E.chegadas.length < minV ? `Primeiro escolha os ${minV} horários da diária (a ${minV}ª hora já está paga).` : n >= max ? `Máximo de ${max} hora${max > 1 ? 's' : ''} extra${max > 1 ? 's' : ''} por dia pelo site. Para mais, chame no WhatsApp.` : !livresExtra().length ? 'Neste dia não sobrou horário livre para a hora extra.' : 'Depende da agenda: a confirmação chega pelo app.'}</small></div>
        <div class="he-ctrl"><button type="button" data-he="-1" aria-label="Tirar 1 hora extra" ${n ? '' : 'disabled'}>−</button><b>${n ? `+${n}h` : '0h'}</b><button type="button" data-he="1" aria-label="Pôr 1 hora extra" ${pode ? '' : 'disabled'}>+</button></div></div>`;
    }
    function desenhar() {
      const esps = especies(); const nC = esps.filter((x) => x === 'cao').length, nG = esps.length - nC; const g = grupoDe(esps.length);
      const tabs = PS.ativo && caes().length ? `<div class="seg tipo-seg" role="group"><button type="button" data-tipo="casa" aria-pressed="${E.tipo === 'casa'}">🏡 ${esc(K.nome || 'Cuidado em casa')}</button><button type="button" data-tipo="passeio" aria-pressed="${E.tipo === 'passeio'}">🦮 Só passeio</button></div>` : '';
      const vivo = H && H.em ? `<span class="ao-vivo-mini"><i></i>ao vivo · ${H.em.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>` : '';
      const casa = `
        <div class="cartao passo-c"><h3>Quais pets vamos cuidar?</h3><div class="opcoes pets-sel">${S.pets.map((p) => petSel(p, E.pets.includes(p.id))).join('')}</div>
          ${g ? `<div class="grupo-chip" style="--g:${esc(g.cor || '#FFD45C')}"><b>${esc(g.nome)}</b><span>${esc(g.texto || '')}${Number(g.profissionais) > 1 ? ' · <b>2 cuidadores de animais</b>' : ''}</span></div>` : esps.length > (K.max_pets || 5) ? `<div class="alerta suave"><span>Mais de ${K.max_pets || 5} pets? Chame no WhatsApp que montamos junto.</span><a class="bt pequeno" href="${zap('Olá! Tenho ' + esps.length + ' pets e quero um orçamento.')}" target="_blank" rel="noopener">WhatsApp</a></div>` : ''}
          ${(() => { const { d, x, h } = diariaDe(K); return `<div class="nota-diaria"><b>📅 Diária: ${nC ? `🐶 ${brl0(d.cao)} por cão` : ''}${nC && nG ? ' · ' : ''}${nG ? `🐱 ${brl0(d.gato)} por gato` : ''}${!nC && !nG ? `🐶 ${brl0(d.cao)} por cão · 🐱 ${brl0(d.gato)} por gato` : ''}</b><span>Cada diária = até ${h} horas de cuidado no dia (com 1 hora, o valor é o mesmo). Todos os pets da casa juntos, como família.</span>
            ${x ? `<span class="nd-extra">⏱️ Hora extra: + ${nC || !nG ? `${brl0(x.cao)} por cão` : ''}${(nC && nG) || (!nC && !nG) ? ' · + ' : ''}${nG || !nC ? `${brl0(x.gato)} por gato` : ''}, por hora. Só se couber na nossa agenda.</span>` : ''}</div>`; })()}</div>
        <div class="cartao passo-c dias-livres"><h3>Quais dias?</h3><p class="sub-c">Toque nos dias no calendário: <b>1, 3, 10, 22… do jeito que você quiser</b>, seguidos ou salteados. Toque de novo para tirar.</p>
          <div class="dl-lista">${E.datas.length ? E.datas.slice().sort().map((d) => `<span class="dl-d">${DSEM[new Date(d + 'T12:00:00Z').getUTCDay()].slice(0, 3)} ${dataBR(d).slice(0, 5)}<button type="button" data-tira-dia="${d}" aria-label="Tirar o dia ${dataBR(d)}">✕</button></span>`).join('') : '<small>Nenhum dia escolhido ainda.</small>'}</div>
          <div class="dl-acoes"><b>${E.datas.length} dia${E.datas.length === 1 ? '' : 's'}</b>${E.datas.length ? `<button type="button" class="link-bt" data-dl="semana">+ 7 dias seguidos</button><button type="button" class="link-bt" data-dl="limpar">Limpar</button>` : ''}</div></div>
        <div class="cartao passo-c"><div class="h-vivo"><h3>Escolha os dias no calendário e os horários</h3>${vivo}</div>
          ${ultimaHora() ? (UHc.valor_dia ? `<div class="ultima-hora">⚡ <b>Pedido de última hora:</b> diária de ${nC ? `🐶 ${brl0(UHc.valor_dia.cao)}` : ''}${nC && nG ? ' e ' : ''}${nG ? `🐱 ${brl0(UHc.valor_dia.gato)}` : ''} por pet, ${diariaDe(K).h} horas por direito, se tiver horário livre.${noiteHoje() ? ` <b>Pedido feito à noite: hoje só dá ${Number(UHc.noite_horas) || 1} hora.</b> Escolha 1 horário ou comece amanhã.` : ''}</div>` : `<div class="ultima-hora">⚡ <b>Pedido de última hora, sem taxa:</b> mesmo valor da diária (promoção), se tiver horário livre.</div>`) : ''}
          <p class="sub-c">${minV > 1 ? `A diária cobre <b>até ${minV} horários de 1 hora</b>. Precisa só de 1 hora? Pode: o valor é o mesmo.` : 'Escolha o horário.'}${E.datas.length > 1 ? ` Aparecem só os horários livres <b>em todos os ${E.datas.length} dias</b>. Horário que sumiu? Um dos dias está cheio nessa hora: tire esse dia ou escolha outro horário.` : ''}</p>
          ${E.chegadas.length ? `<div class="vis-esc">${E.chegadas.slice().sort().map((c, i) => `<span class="${i >= minV ? 've-extra' : ''}">${i >= minV ? '⏱️ Hora extra' : i + 1 + 'º horário'} · <b>${c}</b> às ${String(Math.floor((mi(c) + E.horas * 60) / 60)).padStart(2, '0')}:${String((mi(c) + E.horas * 60) % 60).padStart(2, '0')}</span>`).join('')}</div>` : ''}
          <div class="dia-hora">${calendario()}<div class="horarios-vivo">${E.tipo === 'casa' && E.datas.length > 1 ? `<h4 class="dia-esc">${E.datas.length} dias · de ${dataBR(E.datas[0]).slice(0, 5)} a ${dataBR(E.datas[E.datas.length - 1]).slice(0, 5)}</h4>` : E.inicio ? `<h4 class="dia-esc">${new Date(E.inicio + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h4>` : ''}${horariosCasa()}</div></div>
          ${cartaoHoraExtra(nC, nG)}
          <div class="aviso-hora"><span class="ah-ic" aria-hidden="true">⏱️</span><div><b>Seu horário fica reservado só para você.</b> Às vezes o trânsito, o ônibus ou o atendimento anterior atrasam a chegada alguns minutos. Sem problema: <b>o tempo começa a contar quando a gente chega</b> e você recebe o horário completo. Ex.: marcou 9h por 1 hora e chegamos 9h30, ficamos até 10h30. Você recebe um aviso no celular na hora em que chegamos, com o horário de saída.</div></div></div>
          <div class="aviso-hora"><span class="ah-ic" aria-hidden="true">🏠</span><div><b>O cuidado em casa é feito quando você não está em casa</b> (viagem, trabalho, fim de semana fora). Só no <b>passeio com o cão</b> você pode estar em casa. Embaixo de cada horário livre aparece quem está disponível.</div></div>
        <details class="cartao passo-c extras-d" ${E.saida || E.itens_cao || E.itens_gato || E.banho || E.extrasAbertos ? 'open' : ''}><summary><h3>Extras (se quiser)</h3><small>${K.saida_cao && K.saida_cao.inclusa !== false ? 'Saidinha inclusa, ' : 'Saída com o cão, '}itens nossos${X.banho && X.banho.ativo ? ', banho' : ''}</small></summary>
          ${nC && K.saida_cao && K.saida_cao.ativo !== false && K.saida_cao.inclusa !== false ? `<div class="itens-box"><p><b>🦮 Saidinha inclusa:</b> ${Number(K.saida_cao.minutos) || 30} minutos com o cão em cada horário de 1 hora, sem custo a mais.</p></div>` : ''}
          ${nC && K.saida_cao && K.saida_cao.ativo !== false && K.saida_cao.inclusa === false ? `<label class="interruptor"><span><b>🦮 Saída com o cão</b><br><small style="color:var(--texto2)">${esc(K.saida_cao.texto || 'Passeio no quarteirão durante o cuidado')} · + ${brl0(K.saida_cao.valor)} por cão, por dia</small></span><input type="checkbox" id="saida" ${E.saida ? 'checked' : ''}></label>` : ''}
          ${X.itens_nossos && X.itens_nossos.ativo !== false ? `<div class="itens-box"><p><b>🧸 Usamos tudo da sua casa:</b> brinquedos, coleira, guia, ração e produtos do seu pet. ${esc(X.itens_nossos.texto || '')}</p>
            ${nC ? `<div class="passo-n"><span>Itens nossos para cães <small>+ ${brl0(X.itens_nossos.valor_cao)} cada</small></span><div class="n-ctrl"><button type="button" data-n="itens_cao" data-d="-1" aria-label="Menos">−</button><b>${E.itens_cao}</b><button type="button" data-n="itens_cao" data-d="1" aria-label="Mais">+</button></div></div>` : ''}
            ${nG ? `<div class="passo-n"><span>Itens nossos para gatos <small>+ ${brl0(X.itens_nossos.valor_gato)} cada</small></span><div class="n-ctrl"><button type="button" data-n="itens_gato" data-d="-1" aria-label="Menos">−</button><b>${E.itens_gato}</b><button type="button" data-n="itens_gato" data-d="1" aria-label="Mais">+</button></div></div>` : ''}</div>` : ''}
          ${X.banho && X.banho.ativo ? `<label class="interruptor"><span><b>🛁 Banho em casa</b><br><small style="color:var(--texto2)">${esc(X.banho.texto || 'Na área externa, com os produtos do seu pet')} · + ${brl0(X.banho.valor)} por pet</small></span><input type="checkbox" id="banho" ${E.banho ? 'checked' : ''}></label>` : ''}</details>`;
      const pd = H && H.periodos_dia ? H.periodos_dia : (PS.periodos_dia || []).map((p) => ({ ...p, livre: true }));
      const passeio = `
        <div class="cartao passo-c"><h3>Quais cães vão passear?</h3><div class="opcoes pets-sel">${caes().map((p) => petSel(p, E.pets.includes(p.id))).join('')}</div>
          <small class="nota-preco">${(PS.horas || []).map(Number).includes(0.5) && PS.valor_meia ? `30 min ${brl0(PS.valor_meia)} · ` : ''}1 hora ${brl0(PS.valor_hora)} por saída, por cão. ${esc(PS.texto || '')}</small></div>
        <div class="cartao passo-c"><h3>Cada saída dura</h3><div class="seg" role="group">${(PS.horas || [1]).map((h) => `<button type="button" data-ph="${h}" aria-pressed="${Number(E.ph) === Number(h)}">${Number(h) === 0.5 ? '30 min' : String(h).replace('.', ',') + 'h'}<small style="display:block;font-weight:400;opacity:.75">${brl0(Number(h) === 0.5 && PS.valor_meia ? PS.valor_meia : Number(h) * PS.valor_hora)}</small></button>`).join('')}</div>
          <h4 style="margin:14px 0 8px">Quantas vezes por semana? (escolha os dias)</h4><div class="opcoes">${DSEM.map((d, i) => `<label class="opcao"><input type="checkbox" data-pdow="${i}" ${E.pdias.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
          <h4 style="margin:14px 0 8px">Por quantas semanas?</h4><div class="seg" role="group">${(PS.semanas || [1]).map((w) => `<button type="button" data-psem="${w}" aria-pressed="${Number(E.psem) === Number(w)}">${w} semana${w > 1 ? 's' : ''}</button>`).join('')}</div></div>
        <div class="cartao passo-c"><div class="h-vivo"><h3>Começa quando? Quais saídas do dia?</h3>${vivo}</div><p class="sub-c">De 1 a ${pd.length} saídas por dia. Só aparecem as que estão livres em todas as semanas.</p>
          <div class="dia-hora">${calendario()}<div class="horarios-vivo"><div class="horas-vivo">${pd.map((p) => `<button type="button" class="hora-bt larga ${p.livre ? '' : 'ocupado'}" data-pper="${p.id}" ${p.livre ? '' : 'disabled'} aria-pressed="${E.pper.includes(p.id)}"><b>${esc(p.nome)}</b><small>${esc(p.hora)}${p.livre ? '' : ' · ocupado'}</small></button>`).join('')}</div></div></div></div>`;
      el.innerHTML = `<div class="contratar-grade"><div>${tabs}${E.tipo === 'casa' ? casa : passeio}</div><aside class="resumo" aria-live="polite" id="resumo"></aside></div>
        <button type="button" class="resumo-flut" id="resumo-flut"><span><small id="rf-nome"></small><b id="rf-total">—</b></span><span class="rf-ir">Ver resumo ↓</span></button>`;
      pintarResumo();
      const aside = el.querySelector('.resumo'); const fl = el.querySelector('#resumo-flut');
      if (aside && fl && 'IntersectionObserver' in window) { if (S.obsResumo) S.obsResumo.disconnect(); S.obsResumo = new IntersectionObserver((es) => fl.classList.toggle('some', es[0].isIntersecting), { threshold: 0.15 }); S.obsResumo.observe(aside); }
    }
    function pintarResumo() {
      const a = el.querySelector('#resumo'); if (!a) return; const rf = el.querySelector('#rf-total'), rn = el.querySelector('#rf-nome');
      const falta = !petsSel().length ? 'Escolha pelo menos um pet.' : !E.inicio ? 'Escolha o dia no calendário.' : E.tipo === 'casa' && !E.chegadas.length ? 'Escolha um horário livre.' : E.tipo === 'passeio' && !corpoPedido().pets.length ? 'Escolha pelo menos um cão.' : E.tipo === 'passeio' && !E.pdias.length ? 'Escolha os dias da semana.' : E.tipo === 'passeio' && !E.pper.length ? 'Escolha pelo menos uma saída do dia.' : '';
      if (rf) { rf.textContent = O ? brl(O.total) : '—'; rn.textContent = O ? O.plano.nome : falta; }
      if (falta || (!O && !carregando)) { a.innerHTML = `<small class="rs-tit">RESUMO</small><p style="margin:12px 0 0">${esc(falta || erroO || 'Calculando…')}</p>${erroO ? `<div class="msg erro" style="color:#FFB4A8">${esc(erroO)}</div>` : ''}`; return; }
      if (!O) { a.innerHTML = '<small class="rs-tit">RESUMO</small><p style="margin:12px 0 0">Calculando…</p>'; return; }
      const C = O.casa, W = O.passeio; const F = FID(); const cb = F ? cashbackDe(Math.max(0, O.total - (E.cupomOk ? E.cupomOk.desconto : 0)), pctPlano(E.tipo === 'casa' ? 'casa' : 'passeio'), bonusNivel()) : null;
      const dts = [...new Set(((C || W).agenda || []).map((x) => x.data))];
      a.innerHTML = `<small class="rs-tit">RESUMO</small>
        <dl><dt>Plano</dt><dd>${esc(O.plano.nome)}</dd><dt>Pets</dt><dd>${esc(petsSel().filter((p) => E.tipo === 'casa' || p.especie === 'cao').map((p) => p.nome).join(', '))}</dd>
          ${C ? `<dt>Dias</dt><dd>${dts.length === 1 ? dataBR(dts[0]) : `${dts.length} dias · ${dataBR(dts[0])} a ${dataBR(dts[dts.length - 1])}`}</dd><dt>${(C.visitas_dia || 1) > 1 ? C.visitas_dia + ' horários por dia' : 'Horário'}</dt><dd>${esc((C.faixas || [C.chegada + ' às ' + C.fim]).join(' e '))}</dd>
            ${C.grupo.profissionais > 1 ? '<dt>Cuidadores de animais</dt><dd>2</dd>' : ''}${C.valor_diarias != null ? `</dl><dl class="rs-valores"><dt>📅 ${Number(C.diarias_dia) > 1 ? `${C.diarias_dia} diárias por dia (horários separados)` : `Diária (${C.horas_incluidas} horas por dia)`} × ${dts.length} dia${dts.length > 1 ? 's' : ''}</dt><dd>${brl(C.valor_diarias)}</dd>
            ${C.valor_horas_extras ? `<dt>⏱️ Hora extra (+${C.horas_extras_dia}h por dia)</dt><dd>${brl(C.valor_horas_extras)}</dd>` : ''}${C.noturno && C.noturno.total ? `<dt>🌙 Adicional noturno (${brl0(C.noturno.valor_dia)} por dia)</dt><dd>${brl(C.noturno.total)}</dd>` : ''}` : `<dt>Cuidado</dt><dd>${brl(O.total - (C.valor_saida || 0) - (C.valor_itens || 0) - (C.valor_banho || 0))}</dd>`}
            ${(C.dias_ultima_hora || []).length ? `<dt>⚡ Última hora</dt><dd>${C.dias_ultima_hora.map(dataBR).join(', ')}</dd>` : ''}${C.valor_saida ? `<dt>Saída com o cão</dt><dd>${brl(C.valor_saida)}</dd>` : C.saida_inclusa ? `<dt>🦮 Saidinha ${C.saida_minutos || 30} min</dt><dd>inclusa</dd>` : ''}${C.valor_itens ? `<dt>Itens nossos</dt><dd>${brl(C.valor_itens)}</dd>` : ''}${C.valor_banho ? `<dt>Banho</dt><dd>${brl(C.valor_banho)}</dd>` : ''}
            ${(C.dias_festivos || []).length ? `<dt>🎉 Data festiva</dt><dd>${C.dias_festivos.map((x) => esc(x.nome)).join(', ')}</dd>` : ''}`
          : `<dt>Saídas</dt><dd>${W.saidas} de ${Number(W.horas) === 0.5 ? '30 min' : String(W.horas).replace('.', ',') + 'h'}</dd><dt>Dias</dt><dd>${esc((W.dias_semana || []).map((d) => DSEM[d]).join(', '))} · ${W.semanas} sem.</dd><dt>Começa</dt><dd>${dataBR(dts[0])}</dd>
            ${(W.dias_festivos || []).length ? `<dt>🎉 Data festiva</dt><dd>${W.dias_festivos.length} dia(s)</dd>` : ''}`}</dl>
        <div class="total"><span>Total</span><b>${brl(O.total)}</b></div>
        ${(() => { const R = S.site.regra_pagamento; const tot = Math.max(0, O.total - (E.cupomOk ? E.cupomOk.desconto : 0)); if (!R || !tot) return ''; const ent = Math.round(tot * R.entrada_pct) / 100;   // (v5.8.22) 💳 como paga
          return `<div class="rs-pg"><b>💳 Como você paga</b><div class="rs-pg-l"><span><i>1</i>Agora, para confirmar</span><b>${brl(ent)} <small>(${R.entrada_pct}%)</small></b></div><div class="rs-pg-l"><span><i>2</i>${R.restante === 'fim' ? 'No último dia, até o fim do último horário' : R.restante === 'inicio' ? 'No primeiro dia' : 'No meio do período'}</span><b>${brl(tot - ent)}</b></div><small>Pelo Pix. Sem a entrada, a equipe não vai: o horário fica reservado até 12h antes do primeiro horário. A gente avisa no celular na hora de pagar o restante.</small></div>`; })()}
        ${C && C.valor_horas_extras ? `<p class="rs-extra">⏱️ A hora extra depende da nossa agenda: a confirmação chega pelo app. Se não couber, fica só a diária e o valor cai ${brl(C.valor_horas_extras)}.</p>` : ''}
        ${E.cupomOk ? `<dl style="margin:8px 0"><dt>Cupom ${esc(E.cupomOk.codigo)}</dt><dd>- ${brl(E.cupomOk.desconto)}</dd></dl><div class="total"><span>Você paga</span><b>${brl(Math.max(0, O.total - E.cupomOk.desconto))}</b></div>` : ''}
        ${cb && cb.pts ? `<div class="cb-ganho"><span class="cb-ico">🐾</span><div><b>Você ganha ${cb.pts} ${esc(F.nome)}</b><small>Pontos para trocar por desconto na ${esc((S.site.loja || {}).titulo || 'lojinha')}${lojaAberta() ? '' : ' (ficam guardados até ela abrir)'}</small></div></div>` : ''}
        <label class="campo" style="margin-top:14px"><span style="color:#D9C7B5">Cupom (opcional)</span><div class="copia"><input type="text" id="cupom" value="${esc(E.cupom || '')}" placeholder="PATA-…" style="text-transform:uppercase"><button class="bt mel pequeno" type="button" id="aplicar-cupom">Aplicar</button></div></label>
        <label class="campo" style="margin-top:10px"><span style="color:#D9C7B5">Recado para a equipe (opcional)</span><textarea id="obs" style="min-height:70px">${esc(E.obs || '')}</textarea></label>
        <div class="msg erro" id="msg-contratar" role="alert" style="color:#FFB4A8"></div>
        <button class="bt laranja cheio" id="contratar" style="margin-top:8px">Enviar pedido</button>
        <small class="rs-nota">Você não paga nada agora. Conferimos a agenda, define quem vai cuidar e confirma; aí chega o Pix e você vê quem vai na sua casa. Cancelamento grátis até ${P.cancelamento_horas || 48}h antes.</small>`;
    }
    desenhar(); buscarHorarios(false);
    clearInterval(S.pollHor); S.pollHor = setInterval(() => { if (!el.isConnected) return clearInterval(S.pollHor); if (!document.hidden) buscarHorarios(true); }, 20000);
    const muda = (recarregarHorarios) => { E.cupomOk = null; if (recarregarHorarios) { H = null; desenhar(); buscarHorarios(false); } else { desenhar(); orcar(); } };
    if (!el._tgl) { el._tgl = 1; el.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('extras-d') && S.ctE) S.ctE.extrasAbertos = e.target.open; }, true); }
    el.onclick = async (ev) => {
      const t = ev.target.closest('button'); if (!t || t.disabled) return;
      if (t.id === 'resumo-flut') { el.querySelector('.resumo').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (t.dataset.tipo) { E.tipo = t.dataset.tipo; if (E.tipo === 'passeio') E.pets = E.pets.filter((id) => caes().some((c) => c.id === id)).concat(E.pets.length ? [] : caes().map((c) => c.id)); if (E.tipo === 'passeio' && !E.pets.length) E.pets = caes().map((c) => c.id); return muda(true); }
      if (t.dataset.per) { E.periodo = t.dataset.per; return muda(true); }
      if (t.dataset.horas) { E.horas = Number(t.dataset.horas); E.chegadas = []; return muda(true); }
      if (t.dataset.he) { if (Number(t.dataset.he) > 0) { const l = livresExtra(); if (!l.length) return toast('Neste dia não sobrou horário livre para a hora extra.', 4500); E.chegadas = E.chegadas.concat(l[0].hora); toast(`⏱️ Hora extra das ${l[0].hora}. Confirmamos pelo app.`, 3500); }
        else { const ord = E.chegadas.slice().sort(); if (ord.length > minV) E.chegadas = E.chegadas.filter((h) => h !== ord[ord.length - 1]); } return muda(false); }
      if (t.dataset.ph) { E.ph = Number(t.dataset.ph); return muda(true); }
      if (t.dataset.psem) { E.psem = Number(t.dataset.psem); return muda(true); }
      if (t.dataset.dia) { const d = t.dataset.dia;
        if (E.tipo === 'casa') { if (E.datas.includes(d)) { if (E.datas.length === 1) { toast('Escolha pelo menos 1 dia.', 2500); return; } E.datas = E.datas.filter((x) => x !== d); } else { if (E.datas.length >= 62) { toast('São no máximo 62 dias por pedido. Para mais, chame no WhatsApp.', 4000); return; } E.datas = E.datas.concat(d).sort(); } E.inicio = E.datas[0]; return muda(true); }
        E.inicio = d; return muda(true); }
      if (t.dataset.tiraDia) { if (E.datas.length > 1) { E.datas = E.datas.filter((x) => x !== t.dataset.tiraDia); E.inicio = E.datas[0]; return muda(true); } toast('Escolha pelo menos 1 dia.', 2500); return; }
      if (t.dataset.dl === 'limpar') { E.datas = [E.datas.slice().sort()[0]]; E.inicio = E.datas[0]; return muda(true); }
      if (t.dataset.dl === 'semana') { const cal = H && H.calendario ? Object.fromEntries(H.calendario.map((x) => [x.data, x])) : {}; let d = E.datas.slice().sort().pop(); const novo = new Set(E.datas);
        for (let i = 0, n = 0; i < 30 && n < 7; i++) { d = somaDias(d, 1); const c = cal[d]; if (c && ['livre', 'poucos'].includes(c.status)) { novo.add(d); n++; } } E.datas = [...novo].sort().slice(0, 62); E.inicio = E.datas[0]; return muda(true); }
      if (t.dataset.hora) { const h = t.dataset.hora;
        if (E.chegadas.includes(h)) { const o = E.chegadas.slice().sort(); const i = o.indexOf(h);
          // (v5.6) tirar um do meio deixaria horários separados: fica só o que vem antes dele
          E.chegadas = soSeguidos && i > 0 && i < o.length - 1 ? o.slice(0, i) : E.chegadas.filter((x) => x !== h); }
        else if (soSeguidos && E.chegadas.length && !coladoBloco(h)) { E.chegadas = [h]; toast(`Os horários do dia são seguidos, no mesmo local. Recomeçamos às ${h}. Precisa de horários separados? Combine com o suporte.`, 5500); }
        else { if (E.chegadas.length >= maxV) { toast(`São no máximo ${maxV} visitas por dia. Toque num horário marcado para trocar.`, 4500); return; } E.chegadas = E.chegadas.concat(h); } return muda(false); }
      if (t.dataset.pper) { const p = t.dataset.pper; E.pper = E.pper.includes(p) ? E.pper.filter((x) => x !== p) : E.pper.concat(p); return muda(false); }
      if (t.dataset.n) { const k = t.dataset.n; E[k] = Math.max(0, Math.min(5, (E[k] || 0) + Number(t.dataset.d))); return muda(false); }
      if (t.dataset.mes) { const [a, m] = (E.mes || hojeISO().slice(0, 7)).split('-').map(Number); const nv = new Date(Date.UTC(a, m - 1 + Number(t.dataset.mes), 1)).toISOString().slice(0, 7);
        const ult = H && H.calendario && H.calendario.length ? H.calendario[H.calendario.length - 1].data.slice(0, 7) : nv; if (nv >= ((H && H.minimo) || hojeISO()).slice(0, 7) && nv <= ult) { E.mes = nv; desenhar(); } return; }
      if (t.id === 'aplicar-cupom') { E.cupom = ($('#cupom').value || '').trim(); const m = $('#msg-contratar'); m.textContent = ''; if (!E.cupom || !O) { E.cupomOk = null; return pintarResumo(); }
        try { E.cupomOk = await api('POST', '/cliente/cupom', { codigo: E.cupom, onde: 'cuidado', valor: O.total }); pintarResumo(); toast('Cupom aplicado! 🎟️'); } catch (e) { E.cupomOk = null; m.textContent = e.message; } return; }
      if (t.id === 'contratar') {
        const m = $('#msg-contratar'); m.textContent = ''; t.disabled = true; t.textContent = 'Enviando…';
        try { await api('POST', '/cliente/contratar', Object.assign(corpoPedido(), { obs: ($('#obs') || {}).value, cupom: E.cupomOk ? E.cupomOk.codigo : '' }));
          S.ctE = null; clearInterval(S.pollHor); confete(); toast('Pedido enviado! 🐾 Vamos conferir a agenda e avisar você aqui.', 6000); location.hash = '#/area'; }
        catch (e) { m.textContent = e.message; t.disabled = false; t.textContent = 'Enviar pedido'; if (/termo de uso/i.test(e.message)) abrirTermos(true); if (/reservad|horário/i.test(e.message)) buscarHorarios(false); }
      }
    };
    el.onchange = (ev) => {
      const t = ev.target;
      if (t.dataset.pet) { const id = Number(t.dataset.pet); E.pets = t.checked ? E.pets.concat(id) : E.pets.filter((x) => x !== id); return muda(true); }
      if (t.dataset.dow) { const d = Number(t.dataset.dow); E.dias = t.checked ? E.dias.concat(d).sort() : E.dias.filter((x) => x !== d); if (!E.dias.length) E.dias = [d]; return muda(true); }
      if (t.dataset.pdow) { const d = Number(t.dataset.pdow); E.pdias = t.checked ? E.pdias.concat(d).sort() : E.pdias.filter((x) => x !== d); return muda(true); }
      if (t.id === 'saida') { E.saida = t.checked; return muda(false); }
      if (t.id === 'banho') { E.banho = t.checked; return muda(false); }
      if (t.id === 'obs') E.obs = t.value;
    };
  }

  // ------------------------------------------------ pagar (Pix)
  async function areaPagar(el, id) {
    const p = S.ultimoPix && String(S.ultimoPix.id) === String(id) ? S.ultimoPix : await api('GET', '/cliente/pagamentos/' + id); S.ultimoPix = null;
    const parc = p.parcela === 'entrada' ? '<span class="parc">Entrada</span>' : p.parcela === 'restante' ? '<span class="parc">Restante</span>' : '';
    if (p.status !== 'pendente') { el.innerHTML = `<div class="cartao"><h2>Pagamento #${p.id} ${parc}</h2><p><span class="st ${p.status}">${ST_PAG[p.status]}</span></p><p>${esc(p.descricao || '')} · <b>${brl(p.valor)}</b></p>${p.status === 'em_analise' ? '<p>Recebemos o seu comprovante. Assim que conferirmos, o cuidado fica confirmado e você recebe um aviso.</p>' : ''}
      ${p.status === 'pago' ? `<button class="bt laranja" data-recibo="${p.id}">🧾 Baixar recibo (PDF)</button> ` : ''}<a class="bt claro" href="#/area/pagamentos">Ver pagamentos</a></div>`; return; }
    const formas = [p.pix_ligado !== false ? 'pix' : null, p.ted ? 'ted' : null].filter(Boolean); let forma = S.formaPag && formas.includes(S.formaPag) ? S.formaPag : formas[0] || 'pix';
    const T = p.ted || {};
    const desenhar = () => {
      el.innerHTML = `<div class="cartao"><h2>Pagar ${parc}</h2><p style="margin-top:-6px;color:var(--texto2)">${esc(p.descricao || '')}${p.vencimento ? ' · vence em ' + dataBR(p.vencimento) : ''}</p>
        <div class="valor-pag"><small>Valor</small><b>${brl(p.valor)}</b></div>
        ${p.texto_pagamento ? `<p class="nota-pag">${esc(p.texto_pagamento)}</p>` : ''}
        ${formas.length > 1 ? `<div class="seg forma-seg" role="group"><button type="button" data-forma="pix" aria-pressed="${forma === 'pix'}">Pix</button><button type="button" data-forma="ted" aria-pressed="${forma === 'ted'}">Transferência (TED)</button></div>` : ''}
        ${forma === 'pix' ? (p.configurado ? `<div class="pix-box"><img src="${p.qr}" alt="QR Code do Pix"><div class="grade">${p.favorecido || p.banco ? `<div class="pix-dest">${p.favorecido ? `<span><small>Recebedor</small><b>${esc(p.favorecido)}</b></span>` : ''}${p.banco ? `<span><small>Banco</small><b>${esc(p.banco)}</b></span>` : ''}</div>` : ''}
            <label class="campo"><span>Pix copia e cola</span><div class="copia"><input type="text" readonly value="${esc(p.copia_cola)}" id="copia"><button class="bt" type="button" id="copiar">Copiar</button></div></label>
            <p style="margin:0;color:var(--texto2);font-size:14px">${esc(p.instrucoes || '')}</p></div></div>`
          : `<div class="alerta suave">O Pix ainda está sendo configurado. Chame na Conversa para combinar o pagamento.</div>`)
        : `<div class="ted-box">${[['Banco', T.banco], ['Agência', T.agencia], ['Conta', T.conta], ['Tipo', T.tipo], ['Titular', T.titular], [String(T.documento || '').replace(/\D/g, '').length === 14 ? 'CNPJ' : 'CPF', T.documento]].filter((x) => x[1]).map(([k, v]) => `<div class="ted-l"><small>${k}</small><b>${esc(v)}</b><button type="button" class="bt pequeno claro" data-copiar="${esc(v)}">Copiar</button></div>`).join('')}
            <p style="margin:6px 0 0;color:var(--texto2);font-size:14px">Transfira exatamente <b>${brl(p.valor)}</b> e envie o comprovante abaixo.</p></div>`}
        <h3 style="margin-top:22px">Já pagou? Envie o comprovante</h3><p style="margin:4px 0 10px;color:var(--texto2)">Foto, print ou PDF do comprovante do banco. Com ele, a confirmação sai mais rápido.</p>
        <label class="bt laranja" style="position:relative">📎 Enviar comprovante do ${forma === 'ted' ? 'TED' : 'Pix'}<input type="file" accept="image/*,application/pdf" id="comp" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label><div class="msg" id="msg-comp" role="alert"></div></div>`;
      const cp = $('#copiar'); if (cp) cp.onclick = async () => { const i = $('#copia'); try { await navigator.clipboard.writeText(i.value); } catch (e) { i.select(); document.execCommand('copy'); } toast('Código copiado! Cole no app do seu banco.'); };
      $('#comp').onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; const m = $('#msg-comp'); m.className = 'msg'; m.textContent = 'Enviando…';
        try { const dataUrl = f.type === 'application/pdf' ? await new Promise((ok, no) => { if (f.size > 6e6) return no(new Error('PDF muito grande (máximo 6 MB).')); const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('Não deu para ler o arquivo.')); r.readAsDataURL(f); }) : await lerFoto(f);
          await api('POST', `/cliente/pagamentos/${p.id}/comprovante`, { dataUrl, forma }); toast('Comprovante enviado! ✅'); await carregarEu(); rotear(); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } ev.target.value = ''; };
    };
    desenhar();
    el.onclick = async (ev) => { const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.forma) { forma = S.formaPag = b.dataset.forma; desenhar(); }
      if (b.dataset.copiar) { try { await navigator.clipboard.writeText(b.dataset.copiar); } catch (e) { /* sem área de transferência */ } toast('Copiado!'); } };
  }
  // 🧾 recibo: pede um link curto e abre (baixa) o PDF. Funciona no Android, no iPhone e no computador.
  async function baixarRecibo(id, bt) {
    const txt0 = bt ? bt.textContent : ''; if (bt) { bt.disabled = true; bt.textContent = 'Preparando…'; }
    const janela = /iPhone|iPad|iPod/.test(navigator.userAgent) ? window.open('', '_blank') : null;   // iPhone só abre aba nova se for na hora do toque
    try {
      const r = await api('POST', `/cliente/pagamentos/${id}/recibo`); const base = API.startsWith('http') ? API.replace(/\/api$/, '') : location.origin; const url = base + r.url;
      if (janela) { janela.location = url + '&ver=1'; }
      else { const a = document.createElement('a'); a.href = url; a.download = `recibo-${String(id).padStart(6, '0')}.pdf`; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
      toast('Recibo pronto! 🧾');
    } catch (e) { if (janela) janela.close(); toast(e.message, 6000); }
    finally { if (bt) { bt.disabled = false; bt.textContent = txt0; } }
  }
  document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-recibo]'); if (b) { ev.preventDefault(); baixarRecibo(b.dataset.recibo, b); } });
  async function areaPagamentos(el) {
    const l = await api('GET', '/cliente/pagamentos'); const F = FID();
    const pend = l.filter((p) => p.status === 'pendente' || p.status === 'em_analise'), resto = l.filter((p) => !(p.status === 'pendente' || p.status === 'em_analise'));
    const cartao = (p) => `<div class="pag-item st-${p.status}"><div class="pag-topo"><div><b class="pag-v">${brl(p.valor)}</b>${p.parcela ? `<span class="parc">${p.parcela === 'entrada' ? 'Entrada' : 'Restante'}</span>` : ''}</div><span class="st ${p.status}">${ST_PAG[p.status]}</span></div>
      <small class="pag-d">${esc(p.descricao || '')}</small>
      <small class="pag-d">${p.status === 'pago' ? `Pago em ${dataBR(String(p.pago_em).slice(0, 10))}${p.forma ? ' · ' + (p.forma === 'ted' ? 'TED' : p.forma === 'dinheiro' ? 'Dinheiro' : 'Pix') : ''}` : p.vencimento ? 'Vence em ' + dataBR(String(p.vencimento).slice(0, 10)) : ''}${p.obs && p.status === 'pendente' ? ' · ' + esc(p.obs) : ''}</small>
      ${F && Number(p.cashback) > 0 ? `<small class="cb-linha">🐾 +${p.cashback} ${esc(F.nome)}</small>` : ''}
      <div class="pag-bts">${p.status === 'pendente' ? `<a class="bt pequeno laranja" href="#/area/pagar/${p.id}">Pagar</a>` : ''}${p.status === 'pago' ? `<button class="bt pequeno" data-recibo="${p.id}">🧾 Baixar recibo</button>` : ''}</div></div>`;
    el.innerHTML = `<div class="cartao"><h2>Pagamentos</h2>${l.length ? `${pend.length ? `<h3 class="pag-h">Para pagar</h3>${pend.map(cartao).join('')}` : ''}${resto.length ? `<h3 class="pag-h">Histórico e recibos</h3>${resto.map(cartao).join('')}` : ''}` : '<div class="vazio">Nenhum pagamento ainda.</div>'}</div>`;
  }
  // 📷 diário: fotos e vídeos de cada visita, ao vivo
  // (v5.1) o que foi feito, item por item, com o ✔ de verificado (não precisa de foto)
  function listaVerificada(itens, v) {
    const FASE = { chegada: '🚪 Ao chegar', durante: '🐾 Durante', saida: '👋 Antes de sair' };
    const hora = (t) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
    const feitos = itens.filter((x) => x.ok).length; const tudo = feitos === itens.length;
    const quem = v && v.cuidador ? esc(String(v.cuidador).split(' ')[0]) : 'a equipe';
    const grupos = {}; for (const x of itens) (grupos[FASE[x.fase] ? x.fase : 'outros'] = grupos[FASE[x.fase] ? x.fase : 'outros'] || []).push(x);
    const ordem = ['chegada', 'durante', 'saida', 'outros'].filter((k) => grupos[k]);
    const selo = v && v.status === 'feita' ? (tudo ? `<div class="vf-selo ok">✔ Tudo feito e verificado por ${quem}${v.checkout_em ? ' às ' + hora(v.checkout_em) : ''}</div>` : `<div class="vf-selo">✔ ${feitos} de ${itens.length} itens feitos, verificados por ${quem}</div>`)
      : `<div class="vf-selo andamento">⏳ ${feitos} de ${itens.length} feitos até agora</div>`;
    return `<div class="vf">${selo}${ordem.map((k) => `<div class="vf-g">${ordem.length > 1 || k !== 'outros' ? `<small>${FASE[k] || 'O que fazer'}</small>` : ''}<ul>${grupos[k].map((x) => `<li class="${x.ok ? 'ok' : ''}"><i aria-hidden="true">${x.ok ? '✔' : ''}</i><span>${esc(x.t)}</span>${x.ok ? '<b class="vf-v">verificado</b>' : ''}</li>`).join('')}</ul></div>`).join('')}</div>`;
  }
  async function areaDiario(el) {
    // (v4.8) uma página por visita: quem foi, chegada e saída, o que foi feito, fotos, vídeos e recado (+ estrelas)
    const DS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const dia = (d) => { const x = new Date(d + 'T12:00:00'); return d === hojeISO() ? 'Hoje' : d === somaDias(hojeISO(), -1) ? 'Ontem' : `${DS[x.getDay()]}, ${dataBR(d).slice(0, 5)}`; };
    const hora = (t) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
    const nomes = S.pets.map((p) => p.nome); const titulo = nomes.length ? `Diário de ${nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0]}` : 'Diário do pet';
    let votando = null; let pagSel = null, pagAuto = true;   // (v5.8.30) 📔 caderno: uma página por dia
    const desenhar = async (silencioso) => {
      const [j, vis, IT] = await Promise.all([api('GET', '/cliente/diario'), api('GET', `/cliente/visitas?de=${somaDias(hojeISO(), -60)}&ate=${hojeISO()}`), api('GET', '/cliente/diario/interacoes').catch(() => ({ reacoes: {}, comentarios: {}, opcoes: [] }))]); if (!el.isConnected) return;
      S.diarioIT = IT;   // (v5.8.43) 💛 reações e 💬 comentários de cada página
      const assin = JSON.stringify([j.registros.map((r) => [r.id, r.midias.length, r.texto]), vis.map((v) => [v.id, v.status, (v.rotina || []).filter((x) => x.ok).length, v.minha_nota]), IT.reacoes, Object.values(IT.comentarios || {}).flat().map((x) => [x.id, !!x.resposta])]);
      if (silencioso && (assin === el._assin || votando)) return; const novo = silencioso && el._assin && assin !== el._assin; el._assin = assin;
      const porVisita = {}; const soltos = [];
      for (const r of j.registros) { if (r.visita_id) (porVisita[r.visita_id] = porVisita[r.visita_id] || []).push(r); else soltos.push(r); }
      const paginas = vis.filter((v) => ['feita', 'em_andamento'].includes(v.status) || porVisita[v.id]).map((v) => ({ v, regs: porVisita[v.id] || [], data: v.data, ord: v.data + ' ' + (v.checkin_em || '') }))
        .concat(soltos.map((r) => ({ v: null, regs: [r], data: r.data, ord: r.data + ' ' + (r.hora || '') }))).sort((a, b) => (a.ord < b.ord ? 1 : -1));
      const diasP = [...new Set(paginas.map((x) => x.data))].sort().reverse();
      if (pagAuto || (pagSel && !diasP.includes(pagSel))) pagSel = diasP[0] || null;
      const idx = pagSel ? diasP.indexOf(pagSel) : -1; const N = diasP.length;
      const L = []; const midiaBt = (m, quando) => { if (m.tipo === 'arquivo') return arqChip(m.arquivo_id, m.nome, m.mime);   // (v5.8.36) PDF/arquivo: abre ou baixa
        L.push({ ...m, quando }); return `<button type="button" class="reg-m ${m.tipo}" data-midia="${m.id}" aria-label="${m.tipo === 'video' ? 'Ver vídeo' : 'Ver foto'}"><img src="${img(m.tipo === 'video' ? m.capa_id || m.arquivo_id : m.arquivo_id)}" alt="" loading="lazy">${m.tipo === 'video' ? '<span class="reg-play">▶</span>' : ''}</button>`; };
      // (v5.8.43) 💛 uma reação animada por página (vale como "vi") + 💬 comentários com a resposta da equipe
      const reageHtml = (alvo, extras) => { if (!alvo) return ''; const IT = S.diarioIT || {}; const ops = IT.opcoes || []; if (!ops.length) return '';
        const todos = [alvo].concat((extras || []).filter((x) => x !== alvo)); const minha = todos.map((a) => (IT.reacoes || {})[a]).find(Boolean); const o = ops.find((x) => x.k === minha);
        const cms = todos.flatMap((a) => (IT.comentarios || {})[a] || []).sort((a, b) => a.id - b.id);
        return `<div class="dp-reage" data-alvo="${alvo}">
          ${o ? `<div class="rg-feito"><span class="rg-big rg-${o.k}" aria-hidden="true">${o.e}</span><span><b>Você reagiu: ${esc(o.n)}</b><small>A equipe já sabe que você viu esta página 💛</small></span><button type="button" class="rg-mudar" data-rg-mudar>mudar</button></div>` : '<small class="rg-pergunta">Como você se sentiu com esta página?</small>'}
          <div class="rg-ops ${o ? 'escondido' : ''}" role="group" aria-label="Reagir">${ops.map((x) => `<button type="button" class="rg-op ${x.k === minha ? 'on' : ''}" data-rg="${x.k}" aria-label="${esc(x.n)}"><span class="rg-e" aria-hidden="true">${x.e}</span><small>${esc(x.n)}</small></button>`).join('')}</div>
          ${cms.length ? `<div class="dp-coments">${cms.map((cm) => `<div class="cm"><p class="cm-eu">${esc(cm.texto)}</p>${cm.resposta ? `<p class="cm-resp"><b>${esc(cm.respondido_por || 'Equipe')}:</b> ${esc(cm.resposta)}</p>` : '<small class="cm-esp">A equipe vai responder aqui</small>'}</div>`).join('')}</div>` : ''}
          <button type="button" class="rg-comentar" data-cm-abrir>💬 ${cms.length ? 'Comentar de novo' : 'Deixar um comentário'}</button>
          <div class="cm-form escondido"><textarea maxlength="800" rows="2" placeholder="Escreva para a equipe…"></textarea><button type="button" class="bt laranja pequeno" data-cm-enviar>Enviar</button></div></div>`; };
      const pagina = ({ v, regs, data }) => {
        const quando = dia(data) + (v ? ' · ' + (HOR[v.horario] || v.horario || '') : regs[0].hora ? ' · ' + regs[0].hora : '');
        const midias = regs.flatMap((r) => r.midias); const fotosAntigas = v && Array.isArray(v.fotos) ? v.fotos : [];
        const itens = v ? (Array.isArray(v.rotina) && v.rotina.length ? v.rotina : (v.tarefas || [])) : [];
        const recados = regs.map((r) => r.texto).filter(Boolean).concat(v && v.relatorio ? [v.relatorio] : []).concat(v && v.recado ? ['Recado: ' + v.recado] : []);
        const quem = v && v.cuidador ? `<span class="dp-quem">${v.cuidador_foto ? `<img src="${imgPub(v.cuidador_foto)}" alt="">` : `<i>${esc(v.cuidador[0])}</i>`}com ${esc(v.cuidador.split(' ')[0])}${v.cuidador2 ? ' e ' + esc(v.cuidador2.split(' ')[0]) : ''}</span>` : regs[0] && regs[0].por ? `<span class="dp-quem"><i>${esc(regs[0].por[0])}</i>por ${esc(regs[0].por)}</span>` : '';
        const exp = regs.find((r) => r.expira_em);
        const horaTxt = v ? (HOR[v.horario] || v.horario || '') : regs[0].hora || '';
        return `<article class="dp ${v && v.status === 'em_andamento' ? 'agora' : ''}">
          <header class="dp-cab"><div><b>${esc(horaTxt || quando)}</b>${quem}</div>${v && v.status === 'em_andamento' ? '<span class="ao-vivo-mini"><i></i>agora</span>' : v && v.checkin_em ? `<small class="dp-hora">🟢 ${hora(v.checkin_em)}${v.checkout_em ? ' · 🔴 ' + hora(v.checkout_em) : ''}</small>` : ''}</header>
          ${itens.length ? listaVerificada(itens, v) : ''}
          ${midias.length || fotosAntigas.length ? `<div class="reg-midias">${midias.map((m) => midiaBt(m, quando)).join('')}${fotosAntigas.map((fid) => midiaBt({ id: -fid, tipo: 'foto', arquivo_id: fid }, quando)).join('')}</div>` : ''}
          ${v && (v.comeu || v.passeio_min || v.humor) ? `<div class="rel-dados">${v.comeu ? `<span>🍽️ ${esc(v.comeu)}</span>` : ''}${v.passeio_min ? `<span>🦮 ${v.passeio_min} min</span>` : ''}${v.humor ? `<span>💛 ${esc(v.humor)}</span>` : ''}</div>` : ''}
          ${recados.map((t) => `<p class="reg-txt">${esc(t)}</p>`).join('')}
          ${exp ? `<small class="dp-exp">Fotos e vídeos disponíveis até ${dataBR(String(exp.expira_em).slice(0, 10)).slice(0, 5)} · toque para ver e baixar</small>` : ''}
          ${v && v.status === 'feita' ? (v.minha_nota ? `<p class="estrelas dp-nota">${'★'.repeat(v.minha_nota)}<small> sua avaliação</small></p>` : `<div class="dp-votar" data-visita="${v.id}"><small>Como foi essa visita?</small><div class="estrelas-esc">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-nota="${n}" aria-label="${n} estrela${n > 1 ? 's' : ''}">★</button>`).join('')}</div>
            <div class="dp-coment escondido"><textarea maxlength="500" placeholder="Quer deixar um comentário? (opcional)"></textarea><button type="button" class="bt laranja pequeno" data-enviar-nota>Enviar avaliação</button></div></div>`) : ''}
          ${reageHtml(v ? 'v' + v.id : regs[0] ? 'd' + regs[0].id : '', regs.map((r) => 'd' + r.id))}
        </article>`;
      };
      const diaLongo = (d) => { const x = new Date(d + 'T12:00:00'); return `${DS[x.getDay()]}, ${x.getDate()} de ${MESES[x.getMonth()]}`; };
      const doDia = pagSel ? paginas.filter((x) => x.data === pagSel).sort((a2, b2) => (a2.ord < b2.ord ? -1 : 1)) : [];
      const indice = N > 1 ? `<div class="cd-indice" role="tablist" aria-label="Páginas do diário">${diasP.map((d) => { const x = new Date(d + 'T12:00:00'); const n = paginas.filter((y) => y.data === d).length;
        return `<button type="button" role="tab" class="cd-ix ${d === pagSel ? 'on' : ''}" data-cd-dia="${d}" aria-selected="${d === pagSel}"><small>${d === hojeISO() ? 'hoje' : DSEM[x.getDay()]}</small><b>${x.getDate()}/${String(x.getMonth() + 1).padStart(2, '0')}</b><i>${n} visita${n > 1 ? 's' : ''}</i></button>`; }).join('')}</div>` : '';
      const folha = pagSel ? `<section class="cd-folha"><header class="cd-folha-cab"><small>Página ${N - idx} de ${N}</small><h3>${esc(diaLongo(pagSel))}</h3>${pagSel === hojeISO() ? '<i class="cd-hj">hoje</i>' : ''}</header>${doDia.map(pagina).join('')}</section>
        ${N > 1 ? `<div class="cd-nav"><button type="button" class="bt claro pequeno" data-cd-pag="1" ${idx < N - 1 ? '' : 'disabled'}>‹ Dia anterior</button><button type="button" class="bt claro pequeno" data-cd-pag="-1" ${idx > 0 ? '' : 'disabled'}>Próximo dia ›</button></div>` : ''}` : '';
      const nomesCapa = nomes.length ? (nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0]) : 'seu pet';
      el.innerHTML = `<div class="cd-capa"><div class="cd-capa-arte" aria-hidden="true">${S.pets.slice(0, 3).map((p) => artePetFoto(p, 84)).join('')}</div>
        <div class="cd-capa-txt"><small>Diário de</small><h2>${esc(nomesCapa)}</h2><p>Cada dia é uma página: quem foi, o que foi feito, as fotos e os vídeos. As fotos ficam aqui por ${j.dias} dias. Baixe as que quiser guardar 💛</p>
          <span class="cd-info"><span class="ao-vivo-mini"><i></i>ao vivo</span>${N ? `📖 ${N} página${N > 1 ? 's' : ''}` : ''}</span></div></div>
        ${N ? indice + folha : `<div class="cartao vazio">${Ilustra.gato}<p>O diário começa na primeira visita. As fotos, os vídeos e o que foi feito chegam aqui na hora.</p></div>`}`;
      S.diarioMidias = L;
      if (novo) toast('O diário ganhou novidades! 📸', 5000);
    };
    await desenhar(false);
    const tm = setInterval(() => { if (!el.isConnected) return clearInterval(tm); if (!document.hidden) desenhar(true).catch(() => {}); }, 20000);
    el.onclick = async (ev) => {
      const b = ev.target.closest('[data-midia]'); if (b) return verMidia(Number(b.dataset.midia));
      const cd = ev.target.closest('[data-cd-dia]'); if (cd) { pagSel = cd.dataset.cdDia; pagAuto = false; el._assin = null; return desenhar(false); }
      const cp = ev.target.closest('[data-cd-pag]'); if (cp) { const ds = [...el.querySelectorAll('[data-cd-dia]')].map((x) => x.dataset.cdDia); const k = ds.indexOf(pagSel) + Number(cp.dataset.cdPag); if (ds[k]) { pagSel = ds[k]; pagAuto = false; el._assin = null; await desenhar(false); const fo = el.querySelector('.cd-folha'); if (fo) fo.scrollIntoView({ block: 'start', behavior: 'smooth' }); } return; }
      const rg = ev.target.closest('[data-rg]'); if (rg) { const box = rg.closest('.dp-reage'); const k = rg.dataset.rg; explodirReacao(rg, (rg.querySelector('.rg-e') || {}).textContent || '💛');
        try { await api('POST', '/cliente/diario/reagir', { alvo: box.dataset.alvo, reacao: k }); S.diarioIT.reacoes[box.dataset.alvo] = k; votando = null; setTimeout(() => { el._assin = null; desenhar(false); }, 900); } catch (er) { toast(er.message); } return; }
      if (ev.target.closest('[data-rg-mudar]')) { const box = ev.target.closest('.dp-reage'); box.querySelector('.rg-ops').classList.remove('escondido'); return; }
      if (ev.target.closest('[data-cm-abrir]')) { const box = ev.target.closest('.dp-reage'); votando = 'cm'; const f = box.querySelector('.cm-form'); f.classList.remove('escondido'); f.querySelector('textarea').focus(); return; }
      const ce = ev.target.closest('[data-cm-enviar]'); if (ce) { const box = ce.closest('.dp-reage'); const t = box.querySelector('.cm-form textarea').value.trim(); if (t.length < 2) return toast('Escreva o comentário.'); ce.disabled = true;
        try { await api('POST', '/cliente/diario/comentar', { alvo: box.dataset.alvo, texto: t }); toast('Comentário enviado! A equipe responde aqui 💬'); votando = null; el._assin = null; desenhar(false); } catch (er) { ce.disabled = false; toast(er.message); } return; }
      const n = ev.target.closest('button[data-nota]'); if (n) { const box = n.closest('.dp-votar'); box.dataset.escolha = n.dataset.nota; votando = box.dataset.visita; $$('[data-nota]', box).forEach((x) => x.classList.toggle('on', Number(x.dataset.nota) <= Number(n.dataset.nota))); box.querySelector('.dp-coment').classList.remove('escondido'); return; }
      const e = ev.target.closest('[data-enviar-nota]'); if (e) { const box = e.closest('.dp-votar'); e.disabled = true;
        try { await api('POST', '/cliente/avaliacoes', { visita_id: box.dataset.visita, nota: Number(box.dataset.escolha), texto: box.querySelector('textarea').value }); toast('Obrigado pela avaliação! 💛'); votando = null; el._assin = null; desenhar(false); } catch (er) { e.disabled = false; toast(er.message); } }
    };
  }
  // (v5.8.43) animação da reação: o emoji pula e solta uma chuva de mini-emojis
  function explodirReacao(bt, e) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = bt.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    bt.classList.remove('rg-pula'); void bt.offsetWidth; bt.classList.add('rg-pula');
    for (let i = 0; i < 12; i++) { const p = document.createElement('span'); p.className = 'rg-part'; p.textContent = e; const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.5; const d = 60 + Math.random() * 70;
      p.style.left = cx + 'px'; p.style.top = cy + 'px'; p.style.setProperty('--dx', Math.cos(ang) * d + 'px'); p.style.setProperty('--dy', Math.sin(ang) * d - 40 + 'px'); p.style.fontSize = 14 + Math.random() * 16 + 'px';
      document.body.appendChild(p); setTimeout(() => p.remove(), 1100); }
  }
  // (v5.8.43) ⭐ AVALIAÇÃO FINAL obrigatória: depois da última escala do cuidado aparece e não fecha até o tutor responder (cuidado + app)
  let avfUlt = 0;
  async function exigirAvaliacaoFinal(forcar) {
    if (!S.token || document.querySelector('.avf-fundo') || (!forcar && Date.now() - avfUlt < 60000)) return; avfUlt = Date.now();
    let r; try { r = await api('GET', '/cliente/avaliacao-final'); } catch (e) { return; } const p = r && r.pendente; if (!p || document.querySelector('.avf-fundo')) return;
    const pets = p.pets || []; const nomes = pets.map((x) => x.nome); const nomesTxt = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0] || 'seu pet';
    const estrelas = (q) => `<div class="avf-estrelas" data-q="${q}" role="radiogroup">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-n="${n}" role="radio" aria-checked="false" aria-label="${n} estrela${n > 1 ? 's' : ''}">★</button>`).join('')}</div>`;
    const f = document.createElement('div'); f.className = 'avf-fundo'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', 'Avalie o cuidado');
    f.innerHTML = `<div class="avf"><div class="avf-pets">${pets.slice(0, 3).map((x) => (x.foto ? `<img src="${img(x.foto)}" alt="">` : `<span>${x.especie === 'gato' ? '🐱' : '🐶'}</span>`)).join('')}</div>
      <h2>O cuidado de ${esc(nomesTxt)} terminou 💛</h2><p class="avf-sub">Leva 20 segundos. Sua opinião ajuda outras famílias a confiar na gente.</p>
      <section><h3>🐾 Como foi o cuidado?</h3>${estrelas('nota')}<textarea maxlength="600" rows="2" data-t="texto" placeholder="Quer contar mais? (opcional)"></textarea></section>
      <section><h3>📱 E o nosso app e site?</h3>${estrelas('nota_app')}<div class="avf-tags">${(p.tags || []).map((t) => `<button type="button" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
        <textarea maxlength="600" rows="2" data-t="texto_app" placeholder="Algo para melhorar no app? (opcional)"></textarea></section>
      <p class="avf-msg" role="alert"></p><button type="button" class="bt laranja cheio" data-avf-enviar disabled>Enviar avaliação</button></div>`;
    document.body.appendChild(f); document.body.classList.add('avf-aberto');
    const esc_ = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); } }; document.addEventListener('keydown', esc_, true);
    const V = { nota: 0, nota_app: 0, tags: new Set() }; const bt = f.querySelector('[data-avf-enviar]');
    const pode = () => { bt.disabled = !(V.nota && V.nota_app); };
    f.addEventListener('click', async (ev) => {
      const e = ev.target.closest('.avf-estrelas button'); if (e) { const q = e.parentNode.dataset.q; V[q] = Number(e.dataset.n); e.parentNode.querySelectorAll('button').forEach((b) => { const on = Number(b.dataset.n) <= V[q]; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(Number(b.dataset.n) === V[q])); }); pode(); return; }
      const t = ev.target.closest('[data-tag]'); if (t) { const k = t.dataset.tag; if (V.tags.has(k)) V.tags.delete(k); else V.tags.add(k); t.setAttribute('aria-pressed', String(V.tags.has(k))); return; }
      if (ev.target.closest('[data-avf-enviar]')) { bt.disabled = true;
        try { await api('POST', '/cliente/avaliacao-final', { contrato_id: p.contrato_id, nota: V.nota, nota_app: V.nota_app, app_tags: [...V.tags], texto: f.querySelector('[data-t="texto"]').value, texto_app: f.querySelector('[data-t="texto_app"]').value });
          f.querySelector('.avf').innerHTML = `<div class="avf-obrigado"><span aria-hidden="true">💛</span><h2>Obrigado!</h2><p>Sua avaliação chegou para a equipe.</p></div>`;
          setTimeout(() => { f.remove(); document.body.classList.remove('avf-aberto'); document.removeEventListener('keydown', esc_, true); avfUlt = Date.now(); exigirAvaliacaoFinal(true); }, 1600);
        } catch (er) { f.querySelector('.avf-msg').textContent = er.message; bt.disabled = false; } }
    });
  }
  function verMidia(id) {
    const L = S.diarioMidias || []; let i = Math.max(0, L.findIndex((m) => m.id === id));
    const f = modal('<div class="visor" id="visor"></div>', 'modal-visor');
    const mostrar = () => { const m = L[i]; const v = f.querySelector('#visor'); const nome = `pet-${m.quando.replace(/[^0-9a-zA-Z]+/g, '-')}-${m.id}.${m.tipo === 'video' ? 'mp4' : 'jpg'}`;
      v.innerHTML = `<div class="visor-m">${m.tipo === 'video' ? `<video src="${img(m.arquivo_id)}" controls playsinline autoplay preload="metadata" poster="${m.capa_id ? img(m.capa_id) : ''}"></video>` : `<img src="${img(m.arquivo_id)}" alt="Foto do pet">`}</div>
        <div class="visor-bar"><button type="button" class="bt claro pequeno" data-v="-1" ${i ? '' : 'disabled'} aria-label="Anterior">‹</button><small>${esc(m.quando)} · ${i + 1}/${L.length}</small>
          <button type="button" class="bt laranja pequeno" data-baixar="${esc(nome)}">⬇ Baixar</button><button type="button" class="bt claro pequeno" data-v="1" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Próxima">›</button></div>`; };
    mostrar();
    f.addEventListener('click', async (ev) => { const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.v) { i = Math.max(0, Math.min(L.length - 1, i + Number(b.dataset.v))); mostrar(); }
      if (b.dataset.baixar) { const m = L[i]; b.disabled = true; b.textContent = 'Baixando…';
        try { const r = await fetch(img(m.arquivo_id)); if (!r.ok) throw new Error('Não deu para baixar agora. Tente de novo.'); const blob = await r.blob();
          const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = b.dataset.baixar; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); toast('Salvo no seu aparelho ✅'); }
        catch (e) { toast(e.message, 5000); } finally { b.disabled = false; b.textContent = '⬇ Baixar'; } } });
    let x0 = null; f.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    f.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60 && !e.target.closest('video')) { const n = i + (dx < 0 ? 1 : -1); if (n >= 0 && n < L.length) { i = n; mostrar(); } } }, { passive: true });
  }
  // 🟢 visita acontecendo agora: quem está, desde quando e a rotina marcada ao vivo (sem notificação a cada item)
  // (v4.7) 🔁 pedir de novo: o mesmo cuidado (pets, horas, horários, extras), só escolher a data
  function repetirPedido(c) {
    const d = c.detalhe || {}; const C = d.casa; if (!C) return;
    const K = (S.site.planos || {}).casa || {}; const ids = (c.pets || []).filter((id) => S.pets.some((p) => p.id === id));
    S.ctE = null;
    S.ctRepetir = { tipo: 'casa', pets: ids.length ? ids : S.pets.map((p) => p.id), horas: Number(C.horas) || 1, chegadas: (C.chegadas || [C.chegada]).filter(Boolean),
      periodo: (K.periodos || []).some((x) => x.id === c.recorrencia) ? c.recorrencia : ((K.periodos || [])[0] || {}).id || 'avulso',
      dias: Array.isArray(c.dias_semana) && c.dias_semana.length ? c.dias_semana : [0, 1, 2, 3, 4, 5, 6], saida: !!C.saida_cao, itens_cao: Number(C.itens_cao) || 0, itens_gato: Number(C.itens_gato) || 0, banho: !!C.banho, inicio: null, mes: null };
    toast('Mesmo cuidado de antes 🐾 Agora é só escolher a data.', 5000); location.hash = '#/area/contratar';
  }
  // (v4.7) 📲 instalar o site como app (Android: um toque; iPhone: explica o caminho)
  let pedidoInstalar = null;
  addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); pedidoInstalar = ev; const c = document.querySelector('.instalar-card'); if (c) c.classList.remove('escondido'); });
  // (v5.8.5) 📲 instalar o site como app: Android 1 toque, iPhone passo a passo com desenho, e o APK se existir
  if (window.InstalarApp) {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    window.InstalarApp.iniciar({ nome: 'Pata & Lar', icone: 'icone-192.png', cor: '#FF8A3D', cor2: '#F2A93B', escuro: false, apk: '', notificacoes: true, espera: 5000 });
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-instalar-app]'); if (!b) return; e.preventDefault(); window.InstalarApp.abrir(); });
  }
  function cartaoInstalar() {
    let fechado = false; try { fechado = localStorage.getItem('pet_instalar_fechado') === '1'; } catch (e) { /* ok */ }
    if (instalado() || fechado) return '';
    const ios = ehIphone(); if (!ios && !('onbeforeinstallprompt' in window) && !pedidoInstalar) return '';
    return `<div class="cartao instalar-card ${ios || pedidoInstalar ? '' : 'escondido'}"><span class="ic-app">${logoDe(S.site.site.marca)}</span><div><b>Tenha a ${esc(S.site.site.marca.nome || 'Toca')} na tela do celular</b><small>${ios ? 'No Safari: toque em Compartilhar ⬆️ e depois em "Adicionar à Tela de Início".' : 'Abre num toque, como um app, e recebe os avisos de chegada e saída.'}</small></div>
      <button class="bt laranja pequeno" data-instalar>${ios ? 'Como instalar' : 'Instalar'}</button><button class="fechar-x" data-instalar-fechar aria-label="Fechar">✕</button></div>`;
  }
  async function instalarApp(bt) {
    if (window.InstalarApp) { bt.disabled = true; const ok = window.InstalarApp.temToqueUnico() ? await window.InstalarApp.instalarAgora() : (window.InstalarApp.abrir(), false); bt.disabled = false; if (ok) { toast('Instalado! 🎉'); const c = document.querySelector('.instalar-card'); if (c) c.remove(); } return; }   // (v5.8.5)
    if (!pedidoInstalar) { toast('No menu do navegador (⋮), toque em "Instalar app" ou "Adicionar à tela inicial".', 7000); return; }
    bt.disabled = true; pedidoInstalar.prompt(); const r = await pedidoInstalar.userChoice.catch(() => ({})); pedidoInstalar = null;
    if (r.outcome === 'accepted') { toast('Instalado! 🎉'); const c = document.querySelector('.instalar-card'); if (c) c.remove(); } else bt.disabled = false;
  }
  async function ligarAgora(el, nomes) {
    const box = el.querySelector('#agora-box'); if (!box) return;
    const FS = { chegada: '🚪 Ao chegar', durante: '🐾 Durante', saida: '👋 Antes de sair' };
    const hora = (t) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
    const desenhar = async () => {
      let j; try { j = await api('GET', '/cliente/agora'); } catch (e) { return; } if (!box.isConnected) return;
      const a = j.agora;
      // (v4.7) ⭐ avaliar a última visita (aparece uma vez; não some enquanto a pessoa escreve)
      const av = el.querySelector('#avaliar-box');
      if (av && j.avaliar && !av.dataset.feito) { av.dataset.feito = '1'; const x = j.avaliar;
        av.innerHTML = `<div class="cartao avaliar-card"><b>Como foi a visita${x.cuidador ? ' com ' + esc(x.cuidador) : ''}${x.data === hojeISO() ? ' hoje' : ' de ontem'}?</b><div class="estrelas-voto" data-visita="${x.id}">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-nota="${n}" aria-label="${n} estrela${n > 1 ? 's' : ''}">★</button>`).join('')}</div>
          <div class="av-mais escondido"><textarea maxlength="600" rows="2" placeholder="Quer contar algo? (opcional)"></textarea><button type="button" class="bt laranja pequeno" data-av-enviar>Enviar avaliação</button></div></div>`; }
      if (!a) {
        const p = j.proxima;
        if (!p || (p.status === 'hoje' && p.faltam_min > 240)) { box.innerHTML = ''; return; }
        const quem = esc(p.cuidador || 'Nossa equipe');
        const chega = p.eta_min ? new Date(Date.now() + p.eta_min * 60000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
        const corpo = p.status === 'a_caminho' ? `<b>${quem} está a caminho 🚗</b><small>Chega em ~${p.eta_min} min (por volta de ${chega}) · visita às ${esc(p.inicio)}</small><div class="ac-trilha" aria-hidden="true"><i style="--p:${Math.max(8, Math.min(92, 100 - p.eta_min * 2))}%"></i><span>🏠</span></div>`
          : p.status === 'chegando' ? `<b>${quem} está chegando 🐾</b><small>Já está pertinho da sua casa · visita às ${esc(p.inicio)}</small>`
            : p.status === 'em_outra' ? `<b>${quem} vem depois de outra visita</b><small>Termina lá às ${esc(p.livre_as)} e vem para cá · visita às ${esc(p.inicio)}</small>`
              : `<b>Hoje às ${esc(p.inicio)}${p.cuidador ? ' com ' + quem : ''}</b><small>Faltam ${p.faltam_min >= 60 ? Math.floor(p.faltam_min / 60) + 'h' + String(p.faltam_min % 60).padStart(2, '0') : p.faltam_min + ' min'}. Você recebe um aviso quando chegarmos.</small>`;
        box.innerHTML = `<div class="cartao a-caminho st-${p.status}"><div class="ac-ava">${p.cuidador_foto ? `<img src="${imgPub(p.cuidador_foto)}" alt="">` : Ilustra.pata}</div><div class="ac-txt">${corpo}</div></div>`;
        return;
      }
      const pct = a.total ? Math.round(a.feitos / a.total * 100) : 0;
      box.innerHTML = `<div class="cartao agora-card"><div class="ag-topo"><span class="ao-vivo-mini"><i></i>agora</span><b>${esc(a.cuidador || 'Nossa equipe')} está com ${esc(nomes || 'o seu pet')}</b><small>desde ${hora(a.entrada)} · até ${esc(a.termino)}</small></div>
        ${a.rotina && a.rotina.length ? `<div class="rot-topo"><b>Rotina ${a.feitos}/${a.total}</b><div class="rot-barra"><i style="width:${pct}%"></i></div></div>
          ${['chegada', 'durante', 'saida'].map((f) => { const l = a.rotina.filter((x) => x.fase === f); return l.length ? `<div class="rot-fase"><small>${FS[f]}</small>${l.map((x) => `<div class="rot-item ${x.ok ? 'ok' : ''}"><span class="rot-chk">${x.ok ? '✓' : ''}</span><span>${esc(x.t)}</span>${x.ok && x.em ? `<time>${hora(x.em)}</time>` : ''}</div>`).join('')}</div>` : ''; }).join('')}` : '<p style="margin:6px 0 0;color:var(--texto2)">O relatório chega quando a visita terminar.</p>'}</div>`;
    };
    await desenhar();
    const tm = setInterval(() => { if (!box.isConnected) return clearInterval(tm); if (!document.hidden) desenhar(); }, 15000);
  }
  // 🔔 avisos no celular/computador (Web Push): chegou, saiu, fotos novas, pagamento…
  const pushPossivel = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const ehIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
  const instalado = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  async function inscricaoAtual() { try { if (!pushPossivel()) return null; const r = await navigator.serviceWorker.getRegistration(); return r ? await r.pushManager.getSubscription() : null; } catch (e) { return null; } }
  function chaveBytes(b64) { const p = '='.repeat((4 - (b64.length % 4)) % 4); const s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...s].map((c) => c.charCodeAt(0))); }
  function exigirAvisosPet() {
    if (!window.InstalarApp) return;
    window.InstalarApp.exigirAvisos({ texto: 'Para saber na hora quando chegamos, saímos e o relatório do seu pet, ative as notificações.',
      ok: async () => !!(await inscricaoAtual()), ligar: async () => { const ok = await ativarAvisos(); const c = document.querySelector('.cartao-avisos'); if (ok && c) c.remove(); return ok; },
      sync: async () => { const sub = await inscricaoAtual(); if (!sub) return false; await api('POST', '/cliente/push', { inscricao: sub.toJSON() }); return true; },
      itens: ['Chegamos e saímos da sua casa', 'Relatório e fotos da visita', 'Confirmação do pedido e mensagens'], pular: true });
  }
  async function ativarAvisos(bt) {
    if (!pushPossivel() && ehIphone() && !instalado() && window.InstalarApp) { window.InstalarApp.abrir(); return false; }   // (v5.8.5) iPhone: só avisa pelo ícone → mostra o passo a passo
    if (!pushPossivel()) { toast(ehIphone() && !instalado() ? 'No iPhone: toque em Compartilhar › "Adicionar à Tela de Início", abra o site por esse ícone e ative os avisos.' : 'Este navegador não recebe avisos. Use o Chrome, o Edge ou o Safari atualizado.', 9000); return false; }
    if (bt) { bt.disabled = true; bt.textContent = 'Ativando…'; }
    try {
      const perm = await Notification.requestPermission(); if (perm !== 'granted') throw new Error('Os avisos ficaram bloqueados. Libere as notificações deste site nas configurações do navegador.');
      const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
      const { chave } = await api('GET', '/publico/push-chave');
      let sub = await reg.pushManager.getSubscription(); if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(chave) });
      await api('POST', '/cliente/push', { inscricao: sub.toJSON() }); await api('POST', '/cliente/push/teste').catch(() => {});
      toast('Avisos ligados! 🔔 Você vai saber quando chegarmos e sairmos.', 6000); return true;
    } catch (e) { toast(e.message || 'Não deu para ligar os avisos agora.', 8000); return false; }
    finally { if (bt) { bt.disabled = false; bt.textContent = '🔔 Ativar avisos'; } }
  }
  async function desligarAvisos() { const s = await inscricaoAtual(); if (s) { await api('POST', '/cliente/push/sair', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe().catch(() => {}); } toast('Avisos desligados neste aparelho.'); }
  document.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-avisos]'); if (!b) return; ev.preventDefault();
    if (b.dataset.avisos === 'ligar') { if (await ativarAvisos(b)) { const c = b.closest('.cartao-avisos'); if (c) c.remove(); } } else { await desligarAvisos(); rotear(); } });
  async function cartaoAvisos(el) {
    const ref = el.querySelector('.alerta, .cartao'); if (!ref || el.querySelector('.cartao-avisos')) return;
    if (await inscricaoAtual()) return;
    try { if (localStorage.getItem('pet_avisos_fechado') === '1') return; } catch (e) { /* sem armazenamento */ }
    const d = document.createElement('div'); d.className = 'cartao cartao-avisos';
    d.innerHTML = `<div><b>🔔 Saiba na hora quando chegamos e saímos</b><small>${ehIphone() && !instalado() ? 'No iPhone: Compartilhar › "Adicionar à Tela de Início", abra pelo ícone e ative.' : 'Aviso no celular ou no computador: ponto de entrada e saída, fotos novas e pagamentos.'}</small></div>
      <div class="ca-bts"><button class="bt laranja pequeno" data-avisos="ligar">🔔 Ativar avisos</button><button class="bt claro pequeno" id="ca-fechar" aria-label="Agora não">Agora não</button></div>`;
    ref.before(d); d.querySelector('#ca-fechar').onclick = () => { try { localStorage.setItem('pet_avisos_fechado', '1'); } catch (e) { /* ok */ } d.remove(); };
  }
  // conferir recibo pelo QR
  async function telaRecibo(app, codigo) {
    app.innerHTML = carregando();
    let r = { valido: false }; try { r = await api('GET', '/publico/recibo/' + encodeURIComponent(codigo || '')); } catch (e) { /* inválido */ }
    app.innerHTML = `<div class="area"><div class="cartao recibo-ok" style="max-width:520px;margin:30px auto;text-align:center">${r.valido ? `<div style="font-size:54px">✅</div><h1 style="font-size:30px">Recibo verdadeiro</h1>
      <p>Recibo nº <b>${esc(r.numero)}</b> · <b>${brl(r.valor)}</b><br>Pago em ${dataBR(String(r.pago_em).slice(0, 10))} por ${esc(r.cliente)}</p>` : `<div style="font-size:54px">⚠️</div><h1 style="font-size:30px">Recibo não encontrado</h1><p>Confira o código. Se a dúvida continuar, fale conosco.</p>`}
      <p style="color:var(--texto2);font-size:13px">Código ${esc(codigo || '')}</p><a class="bt claro" href="#/">Ir para o site</a></div></div>`;
  }


  // ------------------------------------------------ visitas e relatórios
  async function areaVisitas(el) {
    const l = await api('GET', `/cliente/visitas?de=${hojeISO()}&ate=${somaDias(hojeISO(), 120)}`);
    const cts = await api('GET', '/cliente/contratos');
    const canc = cts.filter((c) => ['aguardando_pagamento', 'ativo'].includes(c.status) && Number(c.feitas) === 0);
    el.innerHTML = quemVaiCard(l.find((v) => ['agendada', 'em_andamento'].includes(v.status))) + `<div class="cartao"><h2>Próximas visitas</h2>${l.length ? diasVisitas(l) : '<div class="vazio">Nenhuma visita marcada.</div>'}</div>
      ${canc.length ? `<div class="cartao"><h3>Precisa cancelar?</h3><p style="color:var(--texto2);margin:4px 0 10px">Grátis até ${S.site.planos.cancelamento_horas || 48}h antes da primeira visita.</p>${canc.map((c) => `<button class="bt claro pequeno" data-cancelar="${c.id}">Cancelar ${esc(nomePlano(c.plano))} de ${dataBR(c.inicio)}</button>`).join(' ')}</div>` : ''}`;
    el.onclick = async (ev) => { const b = ev.target.closest('[data-cancelar]'); if (!b) return; if (!confirm('Cancelar este cuidado?')) return; try { await api('POST', `/cliente/contratos/${b.dataset.cancelar}/cancelar`); toast('Cuidado cancelado.'); rotear(); } catch (e) { toast(e.message, 6000); } };
  }
  async function areaRelatorios(el) {
    const l = (await api('GET', `/cliente/visitas?de=${somaDias(hojeISO(), -180)}&ate=${hojeISO()}`)).filter((v) => v.status === 'feita' || v.status === 'em_andamento').reverse();
    const hora = (t) => t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    el.innerHTML = l.length ? l.map((v) => `<article class="relatorio"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b style="font:700 20px var(--serif)">${dataBR(v.data)} · ${esc(HOR[v.horario] || '')}</b><span class="st ${v.status}">${ST_VIS[v.status]}</span></div>
      <small style="color:var(--texto2)">${v.cuidador ? esc(v.cuidador) + ' · ' : ''}${v.checkin_em ? 'chegou ' + hora(v.checkin_em) : ''}${v.checkout_em ? ' · saiu ' + hora(v.checkout_em) : ''}</small>
      ${v.relatorio ? `<p style="margin:10px 0 0">${esc(v.relatorio)}</p>` : ''}
      ${(v.fotos || []).length ? `<div class="rel-fotos">${v.fotos.map((f) => `<img src="${img(f)}" alt="Foto da visita" data-ampliar="${img(f)}" loading="lazy">`).join('')}</div>` : ''}
      <div class="rel-dados">${v.comeu ? `<span>🍽️ ${esc(v.comeu)}</span>` : ''}${v.passeio_min ? `<span>🦮 ${v.passeio_min} min</span>` : ''}${v.humor ? `<span>💛 ${esc(v.humor)}</span>` : ''}</div>
      ${(v.tarefas || []).length ? `<div class="tarefas">${v.tarefas.map((t) => `<span class="${t.ok ? '' : 'nao'}">${t.ok ? '✓' : '–'} ${esc(t.t)}</span>`).join('')}</div>` : ''}
      ${v.recado ? `<p style="margin:10px 0 0"><b>Recado:</b> ${esc(v.recado)}</p>` : ''}
      ${v.status === 'feita' ? (v.minha_nota ? `<p class="estrelas" style="margin:10px 0 0">${'★'.repeat(v.minha_nota)}</p>` : `<div style="margin-top:12px"><small>Como foi essa visita?</small><div class="estrelas-esc" data-visita="${v.id}">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-nota="${n}" aria-label="${n} estrela${n > 1 ? 's' : ''}">★</button>`).join('')}</div></div>`) : ''}
    </article>`).join('') : `<div class="cartao vazio">${Ilustra.gato}<p>Os relatórios com foto aparecem aqui depois de cada visita.</p></div>`;
    el.onclick = async (ev) => {
      const a = ev.target.closest('[data-ampliar]'); if (a) { modal(`<img src="${a.dataset.ampliar}" alt="" style="border-radius:16px;width:100%">`); return; }
      const b = ev.target.closest('[data-nota]'); if (!b) return; const box = b.parentNode; const nota = Number(b.dataset.nota);
      $$('button', box).forEach((x) => x.classList.toggle('on', Number(x.dataset.nota) <= nota));
      const texto = prompt('Quer deixar um comentário? (opcional — pode aparecer no site, sem o seu sobrenome)') || '';
      try { await api('POST', '/cliente/avaliacoes', { visita_id: box.dataset.visita, nota, texto }); toast('Obrigado pela avaliação! 💛'); rotear(); } catch (e) { toast(e.message); }
    };
  }

  // ------------------------------------------------ conversa e avisos
  async function areaConversa(el) {
    el.innerHTML = `<div class="cartao chat"><h2>💬 Conversa com o Suporte</h2><p class="chat-sub">Dúvidas, recados e o que precisar, a qualquer hora.</p><div id="chat-trab"></div><div class="chat-lista" id="chat-lista">${carregando()}</div>
      <form class="chat-form" id="chat-form"><label class="bt-icone" aria-label="Enviar foto">📷<input type="file" accept="image/*" id="chat-foto"></label><textarea id="chat-txt" placeholder="Escreva aqui…" rows="1"></textarea><button class="bt" type="submit" aria-label="Enviar">Enviar</button></form></div>`;
    const lista = $('#chat-lista'); let ultimo = 0;
    async function puxar() {
      const l = await api('GET', '/cliente/mensagens'); const fim = l.length ? l[l.length - 1].id : 0; if (fim === ultimo && lista.dataset.ok) return; ultimo = fim; lista.dataset.ok = 1;
      lista.innerHTML = l.length ? l.map((m) => `<div class="bal ${m.de === 'cliente' ? 'eu' : ''}">${m.texto ? esc(m.texto) : ''}${m.foto ? `<img src="${img(m.foto)}" alt="Foto" data-ampliar="${img(m.foto)}">` : ''}<small>${m.de === 'equipe' ? esc(m.equipe_nome || 'Suporte') + ' · ' : m.para_nome ? 'para ' + esc(m.para_nome) + ' · ' : ''}${new Date(m.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></div>`).join('')
        : `<div class="vazio">${Ilustra.cao}<p>Mande uma mensagem: dúvidas, recados para a visita, o que precisar.</p></div>`;
      lista.scrollTop = lista.scrollHeight; S.cont.msgs = 0; montarMenu();
    }
    // (v5.8.29) 🟢 na hora do trabalho dá para falar direto com quem está na sua casa (TuTu ou CARINA); fora disso, com o Suporte
    let para = null; let abertos = [];
    async function trabalho() { try { abertos = (await api('GET', '/cliente/conversa/trabalho')).abertos || []; } catch (e) { abertos = []; } if (para && !abertos.some((a) => a.id === para)) para = null;
      const box = $('#chat-trab'); if (!box) return; box.innerHTML = abertos.length ? `<div class="chat-trab"><b>🟢 ${esc(abertos.map((a) => a.nome).join(' e '))} ${abertos[0].na_casa ? 'está na sua casa agora' : 'está a caminho'}</b><small>Na hora do trabalho você pode falar direto. Depois, a conversa volta para o Suporte.</small>
        <div class="chat-para"><span>Mandar para:</span><button type="button" data-para="" aria-pressed="${!para}">💬 Suporte</button>${abertos.map((a) => `<button type="button" data-para="${a.id}" aria-pressed="${para === a.id}">🐾 ${esc(a.nome)}</button>`).join('')}</div></div>` : ''; }
    await Promise.all([puxar(), trabalho()]); clearInterval(S.poll); S.poll = setInterval(() => { if (!document.hidden && location.hash.startsWith('#/area/conversa')) { puxar().catch(() => {}); trabalho(); } else clearInterval(S.poll); }, 8000);
    $('#chat-trab').onclick = (ev) => { const b = ev.target.closest('[data-para]'); if (!b) return; para = b.dataset.para ? Number(b.dataset.para) : null; trabalho(); };
    const enviar = async (corpo) => { await api('POST', '/cliente/mensagens', para ? { ...corpo, para } : corpo); await puxar(); };
    $('#chat-form').onsubmit = async (ev) => { ev.preventDefault(); const t = $('#chat-txt'); const v = t.value.trim(); if (!v) return; t.value = ''; try { await enviar({ texto: v }); } catch (e) { t.value = v; toast(e.message); } };
    $('#chat-txt').onkeydown = (ev) => { if (ev.key === 'Enter' && !ev.shiftKey && matchMedia('(min-width: 721px)').matches) { ev.preventDefault(); $('#chat-form').requestSubmit(); } };
    $('#chat-foto').onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; try { toast('Enviando a foto…'); const id = await enviarFoto(f, 'chat'); await enviar({ foto: id }); } catch (e) { toast(e.message); } ev.target.value = ''; };
    lista.onclick = (ev) => { const a = ev.target.closest('[data-ampliar]'); if (a) modal(`<img src="${a.dataset.ampliar}" alt="" style="border-radius:16px;width:100%">`); };
  }
  async function areaAvisos(el) {
    const l = await api('GET', '/cliente/avisos'); S.cont.avisos = 0; montarMenu();
    el.innerHTML = `<div class="cartao"><h2>Avisos</h2>${l.length ? l.map((a) => `<div class="visita" style="grid-template-columns:1fr auto"><div><b>${esc(a.titulo)}</b>${a.texto ? `<br><span style="color:var(--texto2)">${esc(a.texto)}</span>` : ''}<br><small style="color:var(--texto2)">${new Date(a.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></div>${a.link ? `<a class="bt pequeno claro" href="${esc(a.link)}">Ver</a>` : '<span></span>'}</div>`).join('') : '<div class="vazio">Nenhum aviso.</div>'}</div>`;
  }

  // ------------------------------------------------ meus dados
  async function areaDados(el, novo) {
    const p = S.perfil; const v = (k) => esc(p[k] || '');
    el.innerHTML = `${novo ? `<div class="alerta">Conta criada! 🎉 Agora conte quem é você e onde o pet fica.</div>` : ''}
      <form class="cartao" id="form-dados" novalidate><h2>Seus dados</h2><p style="margin:-6px 0 14px;color:var(--texto2)">RG e CPF são opcionais e ficam guardados com segurança, só para o contrato.</p>
      <div class="grade"><div class="grade g2"><label class="campo"><span>Nome completo</span><input type="text" name="nome" value="${v('nome')}" autocomplete="name"></label><label class="campo"><span>WhatsApp</span><input type="tel" name="telefone" value="${v('telefone')}" autocomplete="tel" placeholder="(11) 90000-0000"></label>
        <label class="campo"><span>E-mail</span><input type="email" name="email" value="${v('email')}" autocomplete="email"></label><div class="grade g2"><label class="campo"><span>CPF</span><input type="text" inputmode="numeric" name="cpf" value="${v('cpf')}"></label><label class="campo"><span>RG</span><input type="text" name="rg" value="${v('rg')}"></label></div></div>
      <div class="wifi-caixa"><div class="wifi-cab"><span class="wifi-ic" aria-hidden="true">📶</span><div><b>Wi-Fi da casa</b><small>Opcional. Se acontecer alguma coisa na visita, o cuidador de animais fica conectado para falar com você na hora, mandar foto e vídeo, sem ficar sem internet.</small></div></div>
        <div class="grade g2"><label class="campo"><span>Nome da rede (Wi-Fi)</span><input type="text" name="wifi_rede" value="${v('wifi_rede')}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Ex.: CasaSilva_5G" maxlength="64"></label>
        <label class="campo"><span>Senha do Wi-Fi</span><span class="wifi-senha"><input type="text" name="wifi_senha" id="d-wifi-senha" class="${p.wifi_senha ? 'mascara' : ''}" value="${v('wifi_senha')}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="A senha da rede" maxlength="128"><button type="button" class="wifi-olho" id="d-wifi-olho" aria-label="Mostrar ou esconder a senha do Wi-Fi">👁</button></span></label></div>
        <small class="wifi-seg">🔒 Guardada com criptografia. Só a equipe que vai na sua casa consegue ver. Dica: se o roteador tiver, use a rede de visitantes.</small></div>
      <h3 style="margin-top:6px">Onde o pet fica</h3>
      <div class="grade g3"><label class="campo"><span>CEP</span><input type="text" inputmode="numeric" name="cep" id="d-cep" value="${v('cep')}" autocomplete="postal-code" maxlength="9"><small id="cep-info">${p.atendido === true ? '✅ Atendemos o seu bairro' : p.atendido === false ? 'Ainda não atendemos ' + esc(p.distrito || '') : ''}</small></label><label class="campo"><span>Número</span><input type="text" name="numero" value="${v('numero')}"></label><label class="campo"><span>Complemento</span><input type="text" name="complemento" value="${v('complemento')}"></label></div>
      <div class="grade g3"><label class="campo"><span>Rua</span><input type="text" name="rua" value="${v('rua')}" autocomplete="address-line1"></label><label class="campo"><span>Bairro</span><input type="text" name="bairro" value="${v('bairro')}"></label><label class="campo"><span>Cidade</span><input type="text" name="cidade" value="${v('cidade') || 'São Paulo'}"></label></div>
      <input type="hidden" name="uf" value="${v('uf') || 'SP'}">
      <label class="campo"><span>Como entramos na casa?</span><textarea name="como_entrar" placeholder="Chave na portaria, fechadura com senha, vizinho…">${v('como_entrar')}</textarea><small>Pode mudar depois. Tudo é confirmado na visita de apresentação.</small></label>
      <label class="campo"><span>Algo mais sobre a casa?</span><textarea name="observacoes" placeholder="Alarme, outros animais, plantas…">${v('observacoes')}</textarea></label>
      <h3 style="margin-top:6px">Contato de emergência</h3><div class="grade g2"><label class="campo"><span>Nome</span><input type="text" name="emergencia_nome" value="${v('emergencia_nome')}" placeholder="Quem chamamos se não acharmos você"></label><label class="campo"><span>Telefone</span><input type="tel" name="emergencia_tel" value="${v('emergencia_tel')}"></label></div>
      <div class="msg" id="msg-dados" role="alert"></div><button class="bt laranja" type="submit">${novo ? 'Salvar e cadastrar o pet' : 'Salvar'}</button></div></form>
      <form class="cartao" id="form-senha"><h2>Trocar a senha</h2><div class="grade g2"><label class="campo"><span>Senha atual</span><input type="password" id="s-atual" autocomplete="current-password"></label><label class="campo"><span>Senha nova</span><input type="password" id="s-nova" autocomplete="new-password" minlength="8"><small>Pelo menos 8, com letras e números, sem sequência, nome ou telefone.</small></label></div><div class="msg" id="msg-senha"></div><button class="bt" type="submit">Trocar a senha</button></form>
      ${(S.site.geral || {}).cliente_escolhe_aparencia !== false ? `<div class="cartao"><h2>Aparência do site</h2>${htmlAparencia()}</div>` : ''}
      <div class="cartao"><button class="bt claro" data-sair>Sair da conta</button></div>`;
    const olho = $('#d-wifi-olho'); if (olho) olho.onclick = () => $('#d-wifi-senha').classList.toggle('mascara');   // (v5.8.6)
    const cep = $('#d-cep');
    cep.addEventListener('input', async () => { const d = cep.value.replace(/\D/g, '').slice(0, 8); cep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
      if (d.length === 8) { const i = $('#cep-info'); i.textContent = 'Procurando…'; try { const j = await api('GET', '/publico/cep/' + d); const f = $('#form-dados'); if (j.rua) f.rua.value = j.rua; if (j.bairro) f.bairro.value = j.bairro; if (j.cidade) f.cidade.value = j.cidade; if (j.uf) f.uf.value = j.uf;
        i.textContent = j.atendido ? `✅ Atendemos ${j.distrito}` : (j.fora_da_cidade ? 'Atendemos só a cidade de São Paulo por enquanto.' : `Ainda não atendemos ${j.distrito || j.bairro || 'este bairro'} — você pode salvar e avisamos quando chegarmos.`); f.numero.focus(); } catch (e) { i.textContent = e.message; } } });
    $('#form-dados').onsubmit = async (ev) => { ev.preventDefault(); const m = $('#msg-dados'); const corpo = Object.fromEntries(new FormData(ev.target).entries()); m.className = 'msg'; m.textContent = 'Salvando…';
      try { const j = await api('PUT', '/cliente/eu', corpo); S.perfil = j.perfil; m.className = 'msg ok'; m.textContent = 'Salvo! ✅'; if (novo) location.hash = '#/area/pet/novo'; } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
    cartaoImagem(el).catch(() => {});
    $('#form-senha').onsubmit = async (ev) => { ev.preventDefault(); const m = $('#msg-senha'); try { const j = await api('PUT', '/cliente/senha', { atual: $('#s-atual').value, nova: $('#s-nova').value }); guardarToken(j.token); S.perfil.senha_provisoria = false; m.className = 'msg ok'; m.textContent = 'Senha trocada! ✅'; ev.target.reset(); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
  }

  // ------------------------------------------------ aparência (tema e menu)
  function htmlAparencia() {
    const lib = (S.site.geral || {}).temas_liberados || Object.keys(TEMAS); const t = preferencia('tema'), l = preferencia('layout');
    return `<p style="margin:0 0 12px;color:var(--texto2)">Deixe do seu jeito: escolha as cores do site e onde fica o menu da sua área. Muda na hora e fica guardado na sua conta.</p>
      <h3 style="margin:0 0 8px">🎨 Cores</h3><div class="temas">${lib.filter((k) => TEMAS[k]).map((k) => `<button type="button" class="tema-op" data-tema="${k}" aria-pressed="${k === t}"><div class="amostra">${TEMAS[k].c.map((c) => `<i style="background:${c}"></i>`).join('')}</div>${TEMAS[k].n}</button>`).join('')}</div>
      <h3 style="margin:18px 0 8px">📱 Menu da minha área</h3><div class="layout-ops" role="group" aria-label="Menu da minha área">
        <button type="button" class="layout-op" data-layout="topo" aria-pressed="${l === 'topo'}"><span class="lo-mini topo" aria-hidden="true"><i></i><i></i><i></i><b></b></span><b>Abas em cima</b><small>Os botões ficam numa faixa no alto</small></button>
        <button type="button" class="layout-op" data-layout="lateral" aria-pressed="${l === 'lateral'}"><span class="lo-mini lateral" aria-hidden="true"><i></i><i></i><i></i><b></b></span><b>Menu ao lado</b><small>Uma coluna com tudo, do lado esquerdo</small></button></div>`;
  }
  async function salvarPreferencia(k, v) {
    try { localStorage.setItem('pet_' + k, v); } catch (e) {}
    if (k === 'tema') aplicarTema();
    if (S.token) { const pref = Object.assign({}, (S.perfil && S.perfil.preferencias) || {}, { tema: preferencia('tema'), layout: preferencia('layout') }); pref[k] = v; api('PUT', '/cliente/eu', { preferencias: pref }).then((j) => { S.perfil = j.perfil; }).catch(() => {}); }
  }
  function abrirAparencia() { modal(`<h2 style="font-size:26px;margin-bottom:12px">Aparência</h2>${htmlAparencia()}`); }

  // ------------------------------------------------ lojinha (área própria, aberta para todos; finalizar pede a conta)
  const LJ = { dados: null, em: 0, q: '', cat: '', esp: '', ord: 'destaque', fav: false };
  let FAVS = []; try { FAVS = JSON.parse(localStorage.getItem('pet_favs') || '[]'); } catch (e) { FAVS = []; }
  const salvarFavs = () => { try { localStorage.setItem('pet_favs', JSON.stringify(FAVS)); } catch (e) {} };
  async function dadosLoja(forcar) { if (!forcar && LJ.dados && Date.now() - LJ.em < 30000) return LJ.dados; LJ.dados = await api('GET', '/publico/loja'); LJ.em = Date.now(); return LJ.dados; }
  const nCarrinho = () => S.carrinho.reduce((a, x) => a + x.qtd, 0);
  const espTxt = { cao: '🐶 Cães', gato: '🐱 Gatos', ambos: '🐶🐱 Cães e gatos' };
  function cbProduto(L) { const C = L.cashback; if (!C || !Number(C.por_compra_loja)) return null; return cashbackDe(0, C.por_compra_loja); }
  function cardProduto(L, p, i) {
    const f = p.fotos || []; const esgot = p.estoque != null && p.estoque <= 0; const off = p.preco_de ? Math.round((1 - p.preco / p.preco_de) * 100) : 0; const cb = cbProduto(L, p.preco);
    return `<article class="pcard" data-produto="${p.id}" tabindex="0" aria-label="${esc(p.nome)}, ${brl(p.preco)}" style="--i:${Math.min(i, 12)}">
      <div class="pc-foto">${f[0] ? `<img src="${imgPub(f[0])}" alt="" loading="lazy">` : `<div class="pc-sem">${p.especie === 'gato' ? Ilustra.gato : Ilustra.cao}</div>`}${f[1] ? `<img class="pc-alt" src="${imgPub(f[1])}" alt="" loading="lazy">` : ''}
        <div class="pc-selos">${p.selo ? `<span class="pc-selo">${esc(p.selo)}</span>` : ''}${off >= 5 ? `<span class="pc-off">-${off}%</span>` : ''}</div>
        <button class="pc-fav ${FAVS.includes(p.id) ? 'on' : ''}" data-fav="${p.id}" aria-label="Favoritar ${esc(p.nome)}" aria-pressed="${FAVS.includes(p.id)}"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>
        ${esgot ? '<div class="pc-esgot">Esgotado</div>' : `<button class="pc-add" data-add="${p.id}" aria-label="Adicionar ${esc(p.nome)} ao carrinho"><span>+</span><em>Adicionar</em></button>`}</div>
      <div class="pc-inf"><small>${esc(p.categoria || '')}${p.especie && p.especie !== 'ambos' ? ' · ' + espTxt[p.especie] : ''}</small><h3>${esc(p.nome)}</h3>
        <div class="pc-preco"><b>${brl(p.preco)}</b>${p.preco_de ? `<s>${brl(p.preco_de)}</s>` : ''}</div>
        ${p.estoque != null && p.estoque > 0 && p.estoque <= 3 ? `<small class="pc-ult">Últimas ${p.estoque}</small>` : ''}</div></article>`;
  }
  function voarParaCarrinho(origem) {
    const alvo = $('#loja-bt'); if (!origem || !alvo || !animOk('confete') || !origem.getBoundingClientRect) return;
    const a = origem.getBoundingClientRect(), b = alvo.getBoundingClientRect(); const d = document.createElement('div'); d.className = 'voa'; d.innerHTML = Ilustra.pata; document.body.appendChild(d);
    const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
    d.animate([{ transform: `translate(${x0}px,${y0}px) scale(1)`, opacity: 1 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 90}px) scale(1.25)`, opacity: 1, offset: 0.45 }, { transform: `translate(${x1}px,${y1}px) scale(.4)`, opacity: .3 }], { duration: 720, easing: 'cubic-bezier(.5,0,.4,1)' }).onfinish = () => d.remove();
  }
  function porNoCarrinho(p, qtd, origem) {
    const it = S.carrinho.find((x) => x.id === p.id); const max = p.estoque == null ? 50 : p.estoque;
    if (it) it.qtd = Math.min(max, it.qtd + qtd); else S.carrinho.push({ id: p.id, qtd: Math.min(max, qtd), nome: p.nome, preco: Number(p.preco), foto: (p.fotos || [])[0] || null });
    salvarCarrinho(); voarParaCarrinho(origem);
    setTimeout(() => { montarMenu(); const b = $('#loja-bt'); if (b) { b.classList.remove('pulou'); void b.offsetWidth; b.classList.add('pulou'); } atualizarBarraCarrinho(); }, origem ? 650 : 0);
    toastAcao(`${p.nome} no carrinho`, 'Ver carrinho', abrirGaveta);
  }
  let tmToastA;
  function toastAcao(t, botao, fn) { let el = $('#toast-acao'); if (!el) { el = document.createElement('div'); el.id = 'toast-acao'; el.className = 'toast-acao'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.innerHTML = `<span>🛍️ ${esc(t)}</span><button type="button">${esc(botao)}</button>`; el.querySelector('button').onclick = () => { el.classList.remove('on'); fn(); }; el.classList.add('on'); clearTimeout(tmToastA); tmToastA = setTimeout(() => el.classList.remove('on'), 4200); }
  function atualizarBarraCarrinho() { const b = $('#barra-carrinho'); if (!b) return; const n = nCarrinho(); b.hidden = !n; b.querySelector('b').textContent = `${n} ${n === 1 ? 'item' : 'itens'}`; b.querySelector('span.v').textContent = brl(S.carrinho.reduce((a, x) => a + Number(x.preco) * x.qtd, 0)); }
  async function telaLoja(el, sub) {
    const L = await dadosLoja(sub === 'carrinho');
    if (!L.visivel) { el.innerHTML = `<div class="area"><div class="cartao vazio">${Ilustra.gato}<p>A lojinha está fechada no momento.</p><a class="bt" href="#/">Voltar</a></div></div>`; return; }
    if (!(L.produtos || []).length && sub !== 'pedidos') { const Fd = S.site.fidelidade || {};   // (v5.3) ainda sem produtos: "em breve", e as patinhas já contam
      el.innerHTML = `<div class="area"><div class="cartao loja-embreve"><div class="le-bichos" aria-hidden="true">${Ilustra.cao}${Ilustra.gato}</div><h2>A ${esc(L.titulo || 'lojinha')} abre em breve 🛍️</h2><p>Estamos escolhendo os mimos a dedo.</p>
        ${Fd.ativa ? `<p class="le-pts">🐾 <b>Enquanto isso, você já ganha ${esc(Fd.nome || 'patinhas')}</b> em todo cuidado pago. Elas ficam guardadas na sua conta e viram desconto quando a lojinha abrir.</p>` : ''}
        <div class="linha-bts">${S.token ? `<a class="bt laranja" href="#/area/patinhas">Ver minhas ${esc(Fd.nome || 'patinhas')}</a>` : `<a class="bt laranja" href="#/criar">Criar conta e começar a juntar</a>`}<a class="bt claro" href="#/">Voltar</a></div></div></div>`; return; }
    if (sub === 'carrinho') return telaCarrinho(el, L);
    if (sub === 'pedidos') return telaPedidos(el);
    const C = L.cashback; const saldo = S.fidCli && S.fidCli.saldo_reais;
    const destaques = L.produtos.filter((p) => p.destaque && (p.fotos || [])[0]).slice(0, 3);
    const cats = (L.categorias || []).filter((c) => L.produtos.some((p) => p.categoria === c)).concat([...new Set(L.produtos.map((p) => p.categoria).filter((c) => c && !(L.categorias || []).includes(c)))]);
    el.innerHTML = `<div class="loja">
      <section class="loja-heroi ${L.banner ? 'com-banner' : ''}">${L.banner ? `<img class="lh-fundo" src="${imgPub(L.banner)}" alt="">` : ''}<div class="lh-brilhos" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="lh-txt"><span class="lh-selo">✦ ${esc(L.titulo || 'Lojinha')}</span><h1>${esc(L.subtitulo || 'Mimos escolhidos a dedo')}</h1>
          ${C && Number(C.por_compra_loja) ? `<p>Toda compra paga rende <b>${C.por_compra_loja} ${esc(C.nome).toLowerCase()}</b> (${C.patinhas_por_real || 10} = ${brl0(1)})${C.uso_max_pct ? ` e você paga até <b>${C.uso_max_pct}%</b> do pedido com as suas patinhas` : ''}.</p>` : ''}
          <div class="lh-acoes"><button class="bt laranja" type="button" data-gaveta>🛒 Carrinho${nCarrinho() ? ` · ${nCarrinho()}` : ''}</button>${S.token ? '<a class="bt claro" href="#/loja/pedidos">Meus pedidos</a>' : '<a class="bt claro" href="#/criar">Criar conta e ganhar cashback</a>'}</div>
          ${saldo ? `<div class="lh-saldo">🐾 Suas patinhas valem: <b>${brl(saldo)}</b></div>` : ''}</div>
        <div class="lh-arte" aria-hidden="true">${destaques.length ? destaques.map((p, i) => `<div class="lh-prod p${i}"><img src="${imgPub(p.fotos[0])}" alt=""><span>${brl(p.preco)}</span></div>`).join('') : `<div class="lh-bichos">${Ilustra.cao}${Ilustra.gato}</div>`}</div></section>
      ${L.vendas_abertas ? '' : `<div class="alerta suave">${esc(L.aviso_fechada || '')}</div>`}
      <div class="loja-barra"><label class="lb-busca"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="lj-q" placeholder="Buscar petisco, brinquedo, cama…" value="${esc(LJ.q)}" aria-label="Buscar na lojinha"></label>
        <select id="lj-ord" aria-label="Ordenar">${[['destaque', 'Destaques'], ['vendidos', 'Mais vendidos'], ['menor', 'Menor preço'], ['maior', 'Maior preço'], ['novos', 'Novidades']].map(([k, n]) => `<option value="${k}" ${LJ.ord === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <button type="button" class="lb-fav" data-so-fav aria-pressed="${LJ.fav}">♥ Favoritos${FAVS.length ? ` (${FAVS.length})` : ''}</button></div>
      <div class="loja-chips" role="group" aria-label="Filtrar"><button data-esp="" aria-pressed="${!LJ.esp}">Todos</button><button data-esp="cao" aria-pressed="${LJ.esp === 'cao'}">🐶 Cães</button><button data-esp="gato" aria-pressed="${LJ.esp === 'gato'}">🐱 Gatos</button><span class="sep"></span>
        <button data-cat="" aria-pressed="${!LJ.cat}">Tudo</button>${cats.map((c) => `<button data-cat="${esc(c)}" aria-pressed="${LJ.cat === c}">${esc(c)}</button>`).join('')}</div>
      <div id="lj-lista"></div>
      <div class="loja-garantias"><div>🐾<b>${L.entrega.na_visita ? 'Entrega na próxima visita' : 'Entrega no seu endereço'}</b><small>${L.entrega.na_visita ? 'Sem custo, junto com o cuidado' : (L.entrega.taxa ? 'Taxa de ' + brl(L.entrega.taxa) : 'Grátis')}</small></div>
        <div>💠<b>Pix na hora</b><small>Pagamento simples e seguro</small></div>${C ? `<div>🎁<b>Patinhas em toda compra</b><small>Viram desconto nas próximas</small></div>` : ''}<div>💛<b>Escolhido por quem cuida</b><small>Produtos que usamos com os nossos</small></div></div></div>
      <button type="button" class="barra-carrinho" id="barra-carrinho" data-gaveta hidden><b></b><span class="v"></span><span>Ver carrinho →</span></button>`;
    const lista = () => {
      const q = LJ.q.trim().toLowerCase();
      let l = L.produtos.filter((p) => (!LJ.cat || p.categoria === LJ.cat) && (!LJ.esp || p.especie === LJ.esp || p.especie === 'ambos') && (!LJ.fav || FAVS.includes(p.id)) && (!q || (p.nome + ' ' + (p.descricao || '') + ' ' + (p.categoria || '')).toLowerCase().includes(q)));
      const ord = { vendidos: (a, b) => (b.vendidos || 0) - (a.vendidos || 0), menor: (a, b) => a.preco - b.preco, maior: (a, b) => b.preco - a.preco, novos: (a, b) => String(b.criado_em).localeCompare(String(a.criado_em)) }[LJ.ord];
      if (ord) l = l.slice().sort(ord);
      $('#lj-lista').innerHTML = l.length ? `<p class="lj-cont">${l.length} produto${l.length > 1 ? 's' : ''}</p><div class="vitrine2">${l.map((p, i) => cardProduto(L, p, i)).join('')}</div>`
        : `<div class="cartao vazio">${Ilustra.cao}<p>${LJ.fav ? 'Você ainda não favoritou nada. Toque no ♥ dos produtos.' : 'Nada encontrado com esses filtros.'}</p><button class="bt claro" data-limpar>Limpar filtros</button></div>`;
    };
    lista(); atualizarBarraCarrinho();
    let tmQ; $('#lj-q').oninput = (ev) => { LJ.q = ev.target.value; clearTimeout(tmQ); tmQ = setTimeout(lista, 140); };
    $('#lj-ord').onchange = (ev) => { LJ.ord = ev.target.value; lista(); };
    el.onclick = (ev) => {
      if (ev.target.closest('[data-gaveta]')) return abrirGaveta();
      const fv = ev.target.closest('[data-fav]'); if (fv) { ev.stopPropagation(); const id = Number(fv.dataset.fav); FAVS = FAVS.includes(id) ? FAVS.filter((x) => x !== id) : FAVS.concat(id); salvarFavs(); fv.classList.toggle('on'); fv.setAttribute('aria-pressed', FAVS.includes(id)); fv.classList.remove('bate'); void fv.offsetWidth; fv.classList.add('bate'); const bf = el.querySelector('[data-so-fav]'); bf.textContent = `♥ Favoritos${FAVS.length ? ` (${FAVS.length})` : ''}`; if (LJ.fav) lista(); return; }
      if (ev.target.closest('[data-so-fav]')) { LJ.fav = !LJ.fav; ev.target.closest('[data-so-fav]').setAttribute('aria-pressed', LJ.fav); return lista(); }
      if (ev.target.closest('[data-limpar]')) { Object.assign(LJ, { q: '', cat: '', esp: '', fav: false }); return telaLoja(el); }
      const c = ev.target.closest('[data-cat]'); if (c) { LJ.cat = c.dataset.cat; $$('[data-cat]', el).forEach((b) => b.setAttribute('aria-pressed', b === c)); return lista(); }
      const e = ev.target.closest('[data-esp]'); if (e) { LJ.esp = e.dataset.esp; $$('[data-esp]', el).forEach((b) => b.setAttribute('aria-pressed', b === e)); return lista(); }
      const a = ev.target.closest('[data-add]'); if (a) { ev.stopPropagation(); if (!L.vendas_abertas) return toast(L.aviso_fechada || 'Compras fechadas.'); return porNoCarrinho(L.produtos.find((p) => String(p.id) === a.dataset.add), 1, a); }
      const pr = ev.target.closest('[data-produto]'); if (pr) abrirProduto(L, L.produtos.find((p) => String(p.id) === pr.dataset.produto));
    };
  }
  function abrirProduto(L, p) {
    const fotos = p.fotos || []; let q = 1; const esgot = p.estoque != null && p.estoque <= 0; const cb = cbProduto(L, p.preco); const C = L.cashback; const off = p.preco_de ? Math.round((1 - p.preco / p.preco_de) * 100) : 0;
    modal(`<div class="prod-modal"><div class="galeria-prod"><div class="principal" id="gp-princ">${fotos[0] ? `<img src="${imgPub(fotos[0])}" alt="">` : `<div class="pc-sem grande">${p.especie === 'gato' ? Ilustra.gato : Ilustra.cao}</div>`}</div>
        ${fotos.length > 1 ? `<div class="mini">${fotos.map((f, i) => `<button type="button" data-ft="${f}" aria-pressed="${i === 0}" aria-label="Foto ${i + 1}"><img src="${imgPub(f)}" alt=""></button>`).join('')}</div>` : ''}</div>
      <div class="pm-inf"><small>${esc(p.categoria || '')}${p.especie ? ' · ' + espTxt[p.especie] : ''}</small><h2>${esc(p.nome)}</h2>
        <div class="pm-preco"><b>${brl(p.preco)}</b>${p.preco_de ? `<s>${brl(p.preco_de)}</s><span class="pc-off">-${off}%</span>` : ''}</div>
        ${cb && cb.pts ? `<div class="pm-cb">🐾 Cada compra paga rende <b>${cb.pts} ${esc(C.nome).toLowerCase()}</b></div>` : ''}
        ${C && C.uso_max_pct ? `<div class="pm-cb suave">${p.aceita_cashback === false ? 'Este produto não aceita desconto com patinhas.' : `Dá para pagar até ${C.uso_max_pct}% com as suas patinhas.`}</div>` : ''}
        ${p.descricao ? `<p class="pm-desc">${esc(p.descricao)}</p>` : ''}${p.estoque != null && p.estoque > 0 && p.estoque <= 5 ? `<p class="pm-ult">Só ${p.estoque} em estoque</p>` : ''}
        ${esgot ? '<p><b>Esgotado</b></p>' : `<div class="pm-comprar"><div class="qtd"><button type="button" data-q="-1" aria-label="Menos">−</button><span id="gp-q">1</span><button type="button" data-q="1" aria-label="Mais">+</button></div><button class="bt laranja" style="flex:1" id="gp-add">Adicionar ao carrinho</button></div>`}
        <button class="pm-fav ${FAVS.includes(p.id) ? 'on' : ''}" type="button" id="gp-fav">♥ ${FAVS.includes(p.id) ? 'Nos favoritos' : 'Favoritar'}</button></div></div>`, 'largo');
    const m = document.querySelector('.modal-fundo:last-child');
    m.addEventListener('click', (ev) => {
      const t = ev.target.closest('[data-ft]'); if (t) { $('#gp-princ').innerHTML = `<img src="${imgPub(t.dataset.ft)}" alt="">`; $$('[data-ft]', m).forEach((b) => b.setAttribute('aria-pressed', b === t)); }
      const d = ev.target.closest('[data-q]'); if (d) { q = Math.max(1, Math.min(p.estoque == null ? 50 : p.estoque, q + Number(d.dataset.q))); $('#gp-q').textContent = q; }
      if (ev.target.closest('#gp-fav')) { FAVS = FAVS.includes(p.id) ? FAVS.filter((x) => x !== p.id) : FAVS.concat(p.id); salvarFavs(); const b = $('#gp-fav'); b.classList.toggle('on', FAVS.includes(p.id)); b.textContent = '♥ ' + (FAVS.includes(p.id) ? 'Nos favoritos' : 'Favoritar'); const c = document.querySelector(`.pc-fav[data-fav="${p.id}"]`); if (c) c.classList.toggle('on', FAVS.includes(p.id)); }
      if (ev.target.closest('#gp-add')) { if (!L.vendas_abertas) return toast(L.aviso_fechada || 'Compras fechadas.'); const o = $('#gp-add'); porNoCarrinho(p, q, o); setTimeout(() => m.remove(), 120); }
    });
  }
  // gaveta do carrinho (abre do lado direito)
  async function abrirGaveta() {
    const L = await dadosLoja(); const prods = Object.fromEntries(L.produtos.map((p) => [p.id, p]));
    S.carrinho = S.carrinho.filter((x) => prods[x.id]); salvarCarrinho();
    let g = $('#gaveta'); if (!g) { g = document.createElement('div'); g.id = 'gaveta'; g.className = 'gaveta-fundo'; document.body.appendChild(g); }
    const desenhar = () => {
      const sub = S.carrinho.reduce((a, x) => a + Number(prods[x.id].preco) * x.qtd, 0); const cb = cbProduto(L);
      g.innerHTML = `<aside class="gaveta" role="dialog" aria-label="Carrinho"><div class="gv-topo"><h2>Seu carrinho</h2><button class="gv-x" data-fechar aria-label="Fechar">✕</button></div>
        ${S.carrinho.length ? `<div class="gv-itens">${S.carrinho.map((x) => { const p = prods[x.id]; const f = (p.fotos || [])[0]; return `<div class="gv-item"><div class="f">${f ? `<img src="${imgPub(f)}" alt="">` : Ilustra.pata}</div><div class="gv-meio"><b>${esc(p.nome)}</b><small>${brl(p.preco)}</small><div class="qtd peq"><button data-gq="-1" data-id="${p.id}" aria-label="Menos">−</button><span>${x.qtd}</span><button data-gq="1" data-id="${p.id}" aria-label="Mais">+</button></div></div><div class="gv-dir"><b>${brl(p.preco * x.qtd)}</b><button class="gv-tirar" data-gtirar="${p.id}">Tirar</button></div></div>`; }).join('')}</div>
          <div class="gv-fim">${cb && cb.pts ? `<div class="gv-cb">🐾 Esta compra rende <b>${cb.pts} ${esc(L.cashback.nome).toLowerCase()}</b></div>` : ''}${S.fidCli && S.fidCli.saldo_reais && L.cashback ? `<div class="gv-cb suave">Seu saldo: ${brl(S.fidCli.saldo_reais)} · use no próximo passo</div>` : ''}
            <div class="gv-total"><span>Subtotal</span><b>${brl(sub)}</b></div><a class="bt laranja cheio" href="#/loja/carrinho" data-fechar>Finalizar compra</a><button class="bt claro cheio" data-fechar>Continuar comprando</button></div>`
        : `<div class="gv-vazio">${Ilustra.cao}<p>O carrinho está vazio.</p><a class="bt" href="#/loja" data-fechar>Ver a ${esc(L.titulo || 'lojinha')}</a></div>`}</aside>`;
    };
    desenhar(); requestAnimationFrame(() => g.classList.add('on')); document.body.classList.add('sem-rolar');
    const fechar = () => { g.classList.remove('on'); document.body.classList.remove('sem-rolar'); setTimeout(() => g.remove(), 320); };
    g.onclick = (ev) => {
      if (ev.target === g || ev.target.closest('[data-fechar]')) return fechar();
      const b = ev.target.closest('[data-gq]'); if (b) { const it = S.carrinho.find((x) => String(x.id) === b.dataset.id); const p = prods[it.id]; it.qtd = Math.min(p.estoque == null ? 50 : p.estoque, it.qtd + Number(b.dataset.gq)); if (it.qtd <= 0) S.carrinho = S.carrinho.filter((x) => x !== it); salvarCarrinho(); montarMenu(); atualizarBarraCarrinho(); return desenhar(); }
      const t = ev.target.closest('[data-gtirar]'); if (t) { S.carrinho = S.carrinho.filter((x) => String(x.id) !== t.dataset.gtirar); salvarCarrinho(); montarMenu(); atualizarBarraCarrinho(); return desenhar(); }
    };
    const esc2 = (ev) => { if (ev.key === 'Escape') { fechar(); removeEventListener('keydown', esc2); } }; addEventListener('keydown', esc2);
  }
  async function telaCarrinho(el, L) {
    let entrega = L.entrega.na_visita ? 'na_visita' : 'endereco', cupom = '', resumo = null, erroMsg = '', usarCb = false;
    async function calcular() {
      if (!S.carrinho.length || !S.token) { resumo = null; return; }
      try { resumo = await api('POST', '/cliente/loja/carrinho', { itens: S.carrinho, entrega, cupom, usar_cashback: usarCb }); erroMsg = ''; } catch (e) { resumo = null; erroMsg = e.message; }
    }
    async function desenhar() {
      await calcular();
      const prods = Object.fromEntries(L.produtos.map((p) => [p.id, p]));
      S.carrinho = S.carrinho.filter((x) => prods[x.id]); salvarCarrinho();
      const sub = S.carrinho.reduce((a, x) => a + Number(prods[x.id].preco) * x.qtd, 0); const cb = resumo && resumo.cashback; const C = L.cashback;
      const podeUsar = cb && cb.saldo_reais >= (C ? Number(C.uso_minimo_reais || 0) : 0) && cb.max > 0;
      el.innerHTML = `<div class="area entra"><div class="loja-topo"><div><small class="passo-txt">Carrinho → Pagamento</small><h1>Finalizar compra</h1></div><a class="bt claro pequeno" href="#/loja">← Continuar comprando</a></div>
        ${S.carrinho.length ? `<div class="contratar-grade"><div><div class="cartao">${S.carrinho.map((x) => { const p = prods[x.id]; const f = (p.fotos || [])[0];
          return `<div class="carrinho-linha"><div class="f">${f ? `<img src="${imgPub(f)}" alt="">` : Ilustra.pata}</div><div><b>${esc(p.nome)}</b><br><small style="color:var(--texto2)">${brl(p.preco)} cada${p.aceita_cashback === false ? ' · não aceita patinhas' : ''}</small><div style="margin-top:6px"><div class="qtd"><button data-mq="-1" data-id="${p.id}" aria-label="Menos">−</button><span>${x.qtd}</span><button data-mq="1" data-id="${p.id}" aria-label="Mais">+</button></div></div></div><b>${brl(Number(p.preco) * x.qtd)}</b></div>`; }).join('')}</div>
          <div class="cartao"><h3>Entrega</h3><div class="opcoes">${[['na_visita', L.entrega.na_visita, '🐾 Na próxima visita (grátis)'], ['endereco', L.entrega.endereco, `No meu endereço${L.entrega.taxa ? ' (+ ' + brl(L.entrega.taxa) + ')' : ''}`]].filter((x) => x[1]).map(([k, , n]) => `<label class="opcao"><input type="radio" name="entrega" value="${k}" ${k === entrega ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
            <label class="campo" style="margin-top:12px"><span>Recado (opcional)</span><textarea id="obs-loja" style="min-height:60px"></textarea></label></div></div>
          <aside class="resumo"><small style="letter-spacing:.06em;font-weight:700;color:#D9C7B5">SEU PEDIDO</small>
            ${S.token && C ? `<div class="usar-cb ${podeUsar ? '' : 'off'}"><label class="interruptor"><span><b>🐾 Usar minhas patinhas</b><br><small>${cb ? `Saldo ${brl(cb.saldo_reais)}${podeUsar ? ` · até ${brl(cb.max)} neste pedido (${C.uso_max_pct}%)` : C.uso_minimo_reais && cb.saldo_reais < C.uso_minimo_reais ? ` · use a partir de ${brl(C.uso_minimo_reais)}` : ''}` : ''}</small></span><input type="checkbox" id="usar-cb" ${usarCb ? 'checked' : ''} ${podeUsar ? '' : 'disabled'}></label></div>` : ''}
            <label class="campo" style="margin-top:12px"><span style="color:#D9C7B5">Cupom</span><div class="copia"><input type="text" id="cup" value="${esc(cupom)}" placeholder="CÓDIGO" style="text-transform:uppercase"><button class="bt mel pequeno" type="button" id="cup-ok">Aplicar</button></div></label>
            <dl><dt>Produtos</dt><dd>${brl(resumo ? resumo.subtotal : sub)}</dd>${resumo && resumo.desconto ? `<dt>Cupom</dt><dd>- ${brl(resumo.desconto)}</dd>` : ''}${cb && cb.usado ? `<dt>Patinhas usadas</dt><dd>- ${brl(cb.usado)}</dd>` : ''}${resumo && resumo.taxa ? `<dt>Entrega</dt><dd>${brl(resumo.taxa)}</dd>` : ''}</dl>
            <div class="total"><span>Você paga</span><b>${brl(resumo ? resumo.total : sub)}</b></div>
            ${cb && cb.ganha ? `<div class="cb-ganho"><span class="cb-ico">🐾</span><div><b>Você ganha ${cb.ganha} ${esc(C.nome)}</b><small>${C.patinhas_por_real || 10} ${esc(C.nome).toLowerCase()} = ${brl0(1)} de desconto${cb.nivel ? ' · nível ' + esc(cb.nivel) : ''}</small></div></div>` : ''}
            <div class="msg erro" id="msg-loja" style="color:#FFB4A8">${esc(erroMsg)}</div>
            ${S.token ? `<button class="bt laranja cheio" id="finalizar" ${L.vendas_abertas ? '' : 'disabled'}>Pagar com Pix</button>` : `<p style="color:#E6D2BC;margin:10px 0">Para finalizar, entre na sua conta. O carrinho fica guardado.</p><a class="bt laranja cheio" href="#/entrar" data-voltar>Entrar</a><a class="bt claro cheio" style="margin-top:8px" href="#/criar" data-voltar>Criar conta e ganhar cashback</a>`}</aside></div>`
        : `<div class="cartao vazio">${Ilustra.cao}<p>O carrinho está vazio.</p><a class="bt" href="#/loja">Ver a lojinha</a></div>`}</div>`;
    }
    await desenhar();
    el.onclick = async (ev) => {
      if (ev.target.closest('[data-voltar]')) { try { sessionStorage.setItem('pet_voltar', '#/loja/carrinho'); } catch (e) {} return; }
      const b = ev.target.closest('[data-mq]'); if (b) { const it = S.carrinho.find((x) => String(x.id) === b.dataset.id); it.qtd += Number(b.dataset.mq); if (it.qtd <= 0) S.carrinho = S.carrinho.filter((x) => x !== it); salvarCarrinho(); montarMenu(); return desenhar(); }
      if (ev.target.closest('#cup-ok')) { cupom = $('#cup').value.trim(); await desenhar(); if (cupom && resumo && resumo.desconto) toast('Cupom aplicado! 🎟️'); return; }
      if (ev.target.closest('#finalizar')) { const bt = $('#finalizar'); bt.disabled = true; bt.textContent = 'Registrando…';
        try { const r = await api('POST', '/cliente/loja/pedido', { itens: S.carrinho, entrega, cupom, usar_cashback: usarCb, obs: $('#obs-loja').value }); S.carrinho = []; salvarCarrinho(); montarMenu(); confete(); LJ.em = 0; S.nivelEm = 0;
          if (r.pagamento.status === 'pendente') { S.ultimoPix = r.pagamento; location.hash = '#/area/pagar/' + r.pagamento.id; } else { toast('Pedido feito! 🎉'); location.hash = '#/loja/pedidos'; } }
        catch (e) { $('#msg-loja').textContent = e.message; bt.disabled = false; bt.textContent = 'Pagar com Pix'; } }
    };
    el.onchange = (ev) => { if (ev.target.name === 'entrega') { entrega = ev.target.value; desenhar(); } if (ev.target.id === 'usar-cb') { usarCb = ev.target.checked; desenhar(); } };
  }
  const ST_PED = { aguardando_pagamento: 'Aguardando pagamento', pago: 'Pago — vamos separar', separando: 'Separando', entregue: 'Entregue', cancelado: 'Cancelado' };
  async function telaPedidos(el) {
    if (!S.token) { try { sessionStorage.setItem('pet_voltar', '#/loja/pedidos'); } catch (e) {} location.hash = '#/entrar'; return; }
    const l = await api('GET', '/cliente/loja/pedidos'); const passos = ['aguardando_pagamento', 'pago', 'separando', 'entregue'];
    el.innerHTML = `<div class="area entra"><div class="loja-topo"><h1>Meus pedidos</h1><a class="bt claro pequeno" href="#/loja">← ${esc((S.site.loja || {}).titulo || 'Lojinha')}</a></div>${l.length ? l.map((p) => { const k = passos.indexOf(p.status); return `<div class="cartao pedido-c"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b style="font:700 20px var(--serif)">Pedido #${p.id}</b><span class="st ${p.status === 'entregue' ? 'pago' : p.status === 'cancelado' ? 'cancelado' : 'pendente'}">${ST_PED[p.status]}</span></div>
      ${p.status !== 'cancelado' ? `<div class="trilha-ped">${['Pagamento', 'Pago', 'Separando', 'Entregue'].map((n, i) => `<span class="${i <= k ? 'ok' : ''}"><i></i>${n}</span>`).join('')}</div>` : ''}
      <p style="margin:8px 0;color:var(--texto2)">${(p.itens || []).map((i) => `${i.qtd}× ${esc(i.nome)}`).join(' · ')}</p><b>${brl(p.total)}</b> <small style="color:var(--texto2)">· ${p.entrega === 'na_visita' ? 'entrega na próxima visita' : p.entrega === 'retirar' ? 'retirada' : 'entrega no endereço'}${Number(p.cashback_usado) ? ` · usou ${brl(p.cashback_usado)} em patinhas` : ''}</small>
      ${p.status === 'aguardando_pagamento' && p.pagamento_id ? `<div style="margin-top:10px"><a class="bt pequeno laranja" href="#/area/pagar/${p.pagamento_id}">Pagar com Pix</a></div>` : ''}</div>`; }).join('') : `<div class="cartao vazio">${Ilustra.gato}<p>Nenhum pedido ainda.</p><a class="bt" href="#/loja">Ver a lojinha</a></div>`}</div>`;
  }

  // ------------------------------------------------ cashback (patinhas)
  async function areaPatinhas(el) {
    const j = await api('GET', '/cliente/patinhas'); S.fidCli = j; S.nivel = j.nivel; S.nivelEm = Date.now(); const R = j.regras || {};
    const link = location.origin + location.pathname + '#/criar?ind=' + encodeURIComponent(j.codigo || '');
    const pn = esc(j.nome).toLowerCase(); const pr = Number(R.patinhas_por_real) || 10;
    const at = (j.nivel || {}).atual || {};
    el.innerHTML = cartaoFidelidade(j, false) + notaGuardadas(j) + `
      <div class="cb-passos"><div class="cartao"><span class="cbp-n">1</span><h3>Ganhe</h3><p>São pontos: cada cuidado contratado e pago rende patinhas. Elas viram desconto na lojinha (<b>${pr} ${pn} = ${brl0(1)}</b>), nunca dinheiro de volta.</p>
          <div class="cb-tabela">${Number(R.por_contratacao) ? `<div><span>Cada cuidado contratado</span><b>+${R.por_contratacao}</b></div>` : ''}${Number(R.por_compra_loja) ? `<div><span>Cada compra na ${esc((S.site.loja || {}).titulo || 'lojinha')}</span><b>+${R.por_compra_loja}</b></div>` : ''}${Number(R.bonus_indicacao) ? `<div><span>Amigo indicado que contratar</span><b>+${R.bonus_indicacao}</b></div>` : ''}${Number(R.por_visita) ? `<div><span>Cada visita feita</span><b>+${R.por_visita}</b></div>` : ''}</div></div>
        <div class="cartao"><span class="cbp-n">2</span><h3>Suba de nível</h3><p>Conta cada pedido pago nos últimos 12 meses (cuidado ou lojinha).</p>
          <div class="niveis-lista">${(R.niveis || []).map((n) => `<div class="nv-linha ${n.id === at.id ? 'atual' : ''}" style="--nv:${esc(n.cor || '#C98B5B')}"><i></i><div><b>${esc(n.nome)}</b><small>${n.pedidos ? n.pedidos + '+ pedidos' : 'Ao criar a conta'}${Number(n.patinhas) ? ` · ganha +${n.patinhas} ${pn} ao chegar` : ''}</small>${n.beneficio ? `<small>${esc(n.beneficio)}</small>` : ''}</div>${n.id === at.id ? '<span>Você</span>' : ''}</div>`).join('')}</div></div>
        <div class="cartao"><span class="cbp-n">3</span><h3>Use na ${esc((S.site.loja || {}).titulo || 'lojinha')}</h3><p>No carrinho, ligue "Usar minhas patinhas". Elas dão desconto de até <b>${R.uso_max_pct || 0}%</b> do pedido; o resto vai no Pix.${R.uso_minimo_reais ? ` Use a partir de ${brl(R.uso_minimo_reais)} de saldo.` : ''}</p>${S.site.loja && S.site.loja.visivel ? '<a class="bt laranja" href="#/loja">Ver produtos</a>' : '<small>A lojinha abre em breve.</small>'}</div></div>
      <div class="pts-topo"><div class="cartao"><h3>Indique e ganhe</h3><p style="margin:6px 0 10px;color:var(--texto2)">Quando o seu amigo fizer o primeiro pagamento, vocês dois ganham ${R.bonus_indicacao} ${esc(j.nome)}. Você já indicou ${j.indicados}.</p><div class="codigo">${esc(j.codigo || '')}</div>
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="bt pequeno" id="copiar-ind">Copiar link</button>${navigator.share ? '<button class="bt pequeno claro" id="partilhar">Compartilhar</button>' : ''}<a class="bt pequeno claro" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Conheça a ' + (S.site.site.marca.nome || '') + ', pet sitter que cuida do meu pet em casa! Crie sua conta pelo meu link: ' + link)}">WhatsApp</a></div></div>
        <div class="cartao"><h3>Seu total</h3><ul style="margin:8px 0 0;padding-left:20px;line-height:1.9"><li>Você já ganhou <b>${j.ganho_total}</b> ${pn} no total</li><li><b>${pr} ${pn}</b> valem <b>${brl0(1)}</b> de desconto</li>${Number(R.resgate_pontos) ? `<li>Com <b>${R.resgate_pontos}</b> dá para trocar por um cupom de <b>${brl(R.resgate_valor)}</b></li>` : ''}</ul></div></div>
      ${j.cupons.length ? `<div class="cartao"><h3>Meus cupons</h3>${j.cupons.map((c) => `<div class="cupom-card"><div><b style="font-family:ui-monospace,monospace;font-size:18px">${esc(c.codigo)}</b><br><small style="color:var(--texto2)">${c.tipo === 'percentual' ? c.valor + '%' : brl(c.valor)} de desconto${c.validade ? ' · até ' + dataBR(c.validade) : ''}${c.usos_max != null && c.usos >= c.usos_max ? ' · usado' : ''}</small></div><button class="bt pequeno claro" data-copiar="${esc(c.codigo)}">Copiar</button></div>`).join('')}</div>` : ''}
      <div class="cartao"><h3>Extrato</h3>${j.historico.length ? j.historico.map((h) => `<div class="vacina"><span>${esc(h.motivo)}<br><small style="color:var(--texto2)">${new Date(h.criado_em).toLocaleDateString('pt-BR')}</small></span><b style="color:${h.pontos > 0 ? 'var(--verde)' : 'var(--vermelho)'}">${h.pontos > 0 ? '+' : ''}${h.pontos}</b></div>`).join('') : '<p style="color:var(--texto2);margin:0">As patinhas aparecem aqui depois do primeiro pagamento confirmado.</p>'}</div>`;
    $$('.contar', el).forEach(contar); setTimeout(() => $$('[data-largura]', el).forEach((i) => { i.style.width = i.dataset.largura + '%'; }), 80);
    const copiar = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copiado!'); } catch (e) { prompt('Copie:', t); } };
    $('#copiar-ind').onclick = () => copiar(link);
    const pt = $('#partilhar'); if (pt) pt.onclick = () => navigator.share({ title: S.site.site.marca.nome, text: 'Crie sua conta pelo meu link e ganhe patinhas:', url: link }).catch(() => {});
    el.onclick = (ev) => { const b = ev.target.closest('[data-copiar]'); if (b) copiar(b.dataset.copiar); };
  }
  // (v5.8.43) 📰 MURAL DOS TUTORES: avaliações reais (cuidado e app) que o Administrador escolheu publicar
  const estrelasMt = (n) => `<span class="mt-est" aria-label="${n} de 5 estrelas">${'★'.repeat(n)}<s>${'★'.repeat(5 - n)}</s></span>`;
  function cartaoTutor(d, copia) {
    const av = d.foto ? `<img src="${imgPub(d.foto)}" alt="" loading="lazy">` : `<i>${esc(String(d.nome || '?')[0])}</i>`;
    const pet = d.pet_foto ? `<img src="${imgPub(d.pet_foto)}" alt="" loading="lazy">` : `<i>${d.pet_especie === 'gato' ? '🐱' : '🐶'}</i>`;
    return `<figure class="mt-card" ${copia ? 'aria-hidden="true"' : ''}>
      ${d.texto ? `<div class="mt-serv">${d.nota ? estrelasMt(d.nota) : ''}<blockquote>${esc(d.texto)}</blockquote></div>` : ''}
      ${d.nota_app ? `<div class="mt-app"><small>📱 Sobre o app</small>${estrelasMt(d.nota_app)}${d.texto_app ? `<p>${esc(d.texto_app)}</p>` : ''}${(d.app_tags || []).length ? `<div class="mt-tags">${d.app_tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div>` : ''}
      <figcaption><span class="mt-av">${av}<span class="mt-pet">${pet}</span></span><span><b>${esc(d.nome || 'Tutor')}</b><small>${d.pet ? 'tutor de ' + esc(d.pet) : 'tutor Pata & Lar'}</small></span></figcaption></figure>`;
  }
  async function telaMural(app) {
    const r = await api('GET', '/publico/mural'); const L = r.itens || []; let filtro = 'tudo';
    const num = (v) => (v ? String(v).replace('.', ',') : '—');
    const desenhar = () => { const l = L.filter((d) => filtro === 'tudo' || (filtro === 'cuidado' ? d.texto : d.nota_app));
      app.querySelector('.mt-grade').innerHTML = l.length ? l.map((d) => cartaoTutor(d)).join('') : `<div class="cartao vazio">${Ilustra.gato}<p>As primeiras avaliações aparecem aqui em breve.</p></div>`;
      app.querySelectorAll('[data-mt-f]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mtF === filtro))); };
    const fotos = L.filter((d) => d.foto || d.pet_foto).slice(0, 5);
    app.innerHTML = `<div class="entra mural">
      <header class="mt-capa"><div class="mt-capa-txt"><span class="mt-selo">Edição especial · ${esc((S.site.site.marca || {}).nome || 'Pata & Lar')}</span><h1>O que os tutores dizem</h1>
        <p>Avaliações reais de quem já confiou o pet à gente, escritas depois do cuidado: sobre o carinho com os bichinhos e sobre o nosso app.</p>
        <div class="mt-nums">${r.media ? `<span><b>★ ${num(r.media)}</b><small>o cuidado</small></span>` : ''}${r.media_app ? `<span><b>★ ${num(r.media_app)}</b><small>o app</small></span>` : ''}${r.total ? `<span><b>${r.total}</b><small>avaliações</small></span>` : ''}</div></div>
        ${fotos.length ? `<div class="mt-capa-fotos" aria-hidden="true">${fotos.map((d, i) => `<span class="mt-cf f${i}">${d.foto ? `<img src="${imgPub(d.foto)}" alt="">` : `<img src="${imgPub(d.pet_foto)}" alt="">`}</span>`).join('')}</div>` : ''}</header>
      <div class="mt-filtros" role="group" aria-label="Filtrar"><button type="button" data-mt-f="tudo">Tudo</button><button type="button" data-mt-f="cuidado">🐾 Sobre o cuidado</button><button type="button" data-mt-f="app">📱 Sobre o app</button></div>
      <div class="mt-grade"></div>
      <p class="mt-rodape">É nosso cliente? ${S.token ? 'Você avalia pelo diário do seu pet e no fim de cada cuidado.' : '<a href="#/entrar">Entre</a> e avalie pelo diário do seu pet.'}</p></div>`;
    app.onclick = (ev) => { const b = ev.target.closest('[data-mt-f]'); if (b) { filtro = b.dataset.mtF; desenhar(); } };
    desenhar();
  }
  function telaQuemSomos() {
    const q = S.site.site.quem_somos || {}; const eq = S.site.equipe || [];
    return `<div class="area entra quem">
      <section class="quem-heroi"><div class="quem-foto">${q.foto ? `<img src="${imgPub(q.foto)}" alt="Nós dois">` : `<div class="quem-bichos">${Ilustra.cao}${Ilustra.gato}</div>`}</div>
        <div><span class="selo">${Ilustra.pata} ${esc(S.site.site.marca.nome)}</span><h1>${esc(q.titulo || 'Quem somos')}</h1><p class="sub-sec">${esc(q.subtitulo || '')}</p>${q.frase_destaque ? `<blockquote class="frase-dest">“${esc(q.frase_destaque)}”</blockquote>` : ''}</div></section>
      ${q.historia ? `<section class="cartao quem-historia"><h2>Nossa história</h2>${String(q.historia).split(/\n\s*\n/).map((par) => `<p>${esc(par)}</p>`).join('')}</section>` : ''}
      ${(q.valores || []).length ? `<div class="valores">${q.valores.map((v) => `<div class="valor"><i>${esc(v.icone || '🐾')}</i><b>${esc(v.titulo)}</b><span>${esc(v.texto)}</span></div>`).join('')}</div>` : ''}
      ${eq.length ? `<h2 class="titulo-pessoas">Quem vai cuidar do seu pet</h2><div class="pessoas">${eq.map((e) => `<article class="pessoa"><div class="pessoa-topo">${avaEq(e, 96)}<div><h3>${esc(e.nome)}</h3><span class="tags">${e.especialidade !== 'gatos' ? '<span>🐶 Cães</span>' : ''}${e.especialidade !== 'caes' ? '<span>🐱 Gatos</span>' : ''}</span></div></div>
        ${e.frase ? `<blockquote class="frase-dest pequena">“${esc(e.frase)}”</blockquote>` : ''}${e.bio ? `<p>${esc(e.bio)}</p>` : ''}
        ${e.bio_caes && e.especialidade !== 'gatos' ? `<details open><summary>🐶 Com os cães</summary><p>${esc(e.bio_caes)}</p></details>` : ''}${e.bio_gatos && e.especialidade !== 'caes' ? `<details open><summary>🐱 Com os gatos</summary><p>${esc(e.bio_gatos)}</p></details>` : ''}${e.slug && e.tem_pagina !== false ? `<a class="bt laranja pequeno pessoa-ver" href="#/equipe/${esc(e.slug)}">Ver a página ${esc(doDa(e))} ›</a>` : ''}</article>`).join('')}</div>` : ''}
      <div class="cartao" style="text-align:center;margin-top:18px"><h2>Vamos cuidar do seu pet?</h2><p style="color:var(--texto2)">Crie a conta, cadastre o pet e escolha os dias. A primeira visita de apresentação é por nossa conta.</p><a class="bt laranja" href="${S.token ? '#/area/contratar' : '#/criar'}">Começar</a></div>${contatoCard()}</div>`;
  }
  function telaTermos() { return `<div class="area"><div class="cartao"><h1 style="font-size:34px;margin-bottom:12px">Termos e privacidade</h1><p style="white-space:pre-wrap">${esc(S.site.site.termos)}</p><a class="bt claro" href="#/">Voltar</a></div></div>`; }
  function modal(html, cls) { const f = document.createElement('div'); f.className = 'modal-fundo'; f.innerHTML = `<div class="modal ${cls || ''}" role="dialog" aria-modal="true"><button class="fechar" aria-label="Fechar">✕</button>${html}</div>`; document.body.appendChild(f); f.onclick = (ev) => { if (ev.target === f || ev.target.closest('.fechar')) f.remove(); }; return f; }

  // ------------------------------------------------ (v4.9) 🐾 a página de cada pessoa (#/equipe/tutu): bonita, só o que ela escolheu mostrar
  const artigoDe = (e) => { const a = (e.pagina || {}).artigo; if (a === 'o' || a === 'a') return a; if (a === '') return ''; return /a$/i.test(String(e.nome || '').trim()) ? 'a' : 'o'; };
  const comArtigo = (e) => { const a = artigoDe(e); return (a ? a + ' ' : '') + e.nome; };
  const doDa = (e) => { const a = artigoDe(e); return (a === 'a' ? 'da ' : a === 'o' ? 'do ' : 'de ') + e.nome; };
  function linkPessoa(e, txt) { return e && e.slug && e.tem_pagina !== false ? `<a class="link-pessoa" href="#/equipe/${esc(e.slug)}">${txt || 'Conhecer ' + esc(comArtigo(e))} ›</a>` : ''; }
  async function telaPessoa(app, slug) {
    const e = await api('GET', '/publico/equipe/' + encodeURIComponent(slug || ''));
    const p = e.pagina || {}; const N = e.numeros || {}; const cor = /^#[0-9a-f]{6}$/i.test(e.cor || '') ? e.cor : '#FF8A3D';
    const especies = e.especialidade === 'gatos' ? ['gato'] : e.especialidade === 'caes' ? ['cao'] : ['cao', 'gato'];
    const paras = (t) => String(t || '').split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('');
    const numeros = [
      N.visitas >= 5 ? [N.visitas, 'visitas feitas', '', 1] : null,
      N.clientes >= 3 ? [N.clientes, 'famílias atendidas', '', 1] : null,
      N.avaliacoes >= 3 && N.nota ? [N.nota, `nota em ${N.avaliacoes} avaliações`, '★', 0] : null,
      p.desde ? [p.desde, 'cuidando de pets desde', '', 0] : null,
    ].filter(Boolean);
    const icAma = ['🦴', '🧶', '🌳', '🛁', '🎾', '💛'];
    const fotos = (p.fotos || []).map((id) => ({ tipo: 'foto', url: '/api/arquivos/' + id }));
    document.title = `${e.nome} · ${(S.site.site.marca || {}).nome || 'Pata & Lar'}`;
    app.innerHTML = `<div class="pessoa-pg" style="--pc:${esc(cor)}">
      <div class="pp-progresso" aria-hidden="true"></div><div class="pp-trilha" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<span style="--i:${i}">${Ilustra.pata}</span>`).join('')}</div>
      <nav class="pp-volta" aria-label="Voltar"><a href="#/quem-somos">‹ Quem somos</a></nav>
      <header class="pp-heroi">
        <div class="pp-toca"><div class="pp-arco">${e.foto ? `<img src="${imgPub(e.foto)}" alt="Foto de ${esc(e.nome)}">` : `<div class="pp-sem-foto">${especies[0] === 'gato' ? Ilustra.gato : Ilustra.cao}</div>`}</div><span class="pp-selo">✔ Equipe ${esc((S.site.site.marca || {}).nome || 'Toca')} Pet</span></div>
        <div class="pp-nome"><small>${especies.map((x) => (x === 'gato' ? '🐱 Gatos' : '🐶 Cães')).join(' · ')}</small><h1>${esc(e.nome)}</h1>
          ${p.titulo ? `<p class="pp-titulo">${esc(p.titulo)}</p>` : ''}${e.frase ? `<blockquote class="pp-frase">“${esc(e.frase)}”</blockquote>` : ''}
          <div class="pp-acoes"><a class="bt laranja" href="${S.token ? '#/area/contratar' : '#/criar'}">Pedir um cuidado</a>${zapPrincipal() ? `<a class="bt claro" target="_blank" rel="noopener" href="${zap('Olá! Vi a página ' + doDa(e) + ' no site e queria saber mais 🐾')}">Conversar no WhatsApp</a>` : ''}</div></div>
      </header>
      ${numeros.length ? `<section class="pp-numeros revela">${numeros.map(([v, t, ic, ct]) => `<div><b class="${ct ? 'contar' : ''}" data-alvo="${esc(v)}">${ic ? String(v).replace('.', ',') : esc(v)}</b>${ic ? '<i>★</i>' : ''}<span>${esc(t)}</span></div>`).join('')}</section>` : ''}
      ${e.bio || p.historia ? `<section class="pp-bloco pp-historia revela"><h2>${p.historia ? 'Minha história' : 'Quem sou eu'}</h2>${e.bio ? `<p class="pp-lead">${esc(e.bio)}</p>` : ''}${paras(p.historia)}</section>` : ''}
      ${(p.ama || []).length ? `<section class="pp-bloco revela"><h2>O que eu mais amo fazer com os pets</h2><ul class="pp-ama">${p.ama.map((t, i) => `<li style="--d:${i * 90}ms"><i aria-hidden="true">${icAma[i % icAma.length]}</i><span>${esc(t)}</span></li>`).join('')}</ul></section>` : ''}
      ${(e.bio_caes && especies.includes('cao')) || (e.bio_gatos && especies.includes('gato')) ? `<section class="pp-bloco pp-esp revela">${e.bio_caes && especies.includes('cao') ? `<article class="cao"><div aria-hidden="true">${Ilustra.cao}</div><h3>Com os cães</h3><p>${esc(e.bio_caes)}</p></article>` : ''}${e.bio_gatos && especies.includes('gato') ? `<article class="gato"><div aria-hidden="true">${Ilustra.gato}</div><h3>Com os gatos</h3><p>${esc(e.bio_gatos)}</p></article>` : ''}</section>` : ''}
      ${(p.curiosidades || []).length ? `<section class="pp-bloco revela"><h2>Você sabia?</h2><p class="pp-dica">Toque nos cartões para descobrir.</p><div class="pp-curios">${p.curiosidades.map((t, i) => `<button type="button" class="pp-cur" aria-pressed="false"><span class="frente"><i>${Ilustra.pata}</i><b>Curiosidade ${i + 1}</b></span><span class="verso">${esc(t)}</span></button>`).join('')}</div></section>` : ''}
      ${(p.formacao || []).length ? `<section class="pp-bloco revela"><h2>Formação e cursos</h2><ul class="pp-form">${p.formacao.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
      ${fotos.length ? `<section class="pp-bloco revela"><h2>Momentos</h2><div class="pp-fotos">${fotos.map((f, i) => `<button type="button" data-ppf="${i}" aria-label="Abrir foto ${i + 1}"><img src="${urlGal(f.url)}" alt="" loading="lazy"></button>`).join('')}</div></section>` : ''}
      ${(e.depoimentos || []).length ? `<section class="pp-bloco revela"><h2>O que as famílias dizem</h2><div class="pp-depo">${e.depoimentos.map((d) => `<figure><div class="estrelas" aria-label="${d.nota} de 5">${'★'.repeat(d.nota)}${'☆'.repeat(5 - d.nota)}</div><blockquote>“${esc(d.texto)}”</blockquote><figcaption>${esc(d.nome)}${d.pets ? ', com ' + esc(d.pets) : ''}</figcaption></figure>`).join('')}</div></section>` : ''}
      <section class="pp-fim revela"><div><h2>Vamos combinar o cuidado do seu pet?</h2><p>Crie a conta, cadastre o pet e escolha os dias. A nossa equipe confere a agenda, define quem vai na sua casa e te mostra antes da visita.</p></div><a class="bt laranja" href="${S.token ? '#/area/contratar' : '#/criar'}">Pedir um cuidado</a></section>
      ${(e.outros || []).length ? `<section class="pp-outros revela"><h2>Conheça também</h2><div>${e.outros.map((o) => `<a href="#/equipe/${esc(o.slug)}" style="--pc:${esc(o.cor || '#FF8A3D')}">${fotoRedonda(o.foto, o.nome, o.cor, 64)}<b>${esc(o.nome)}</b><small>${o.especialidade === 'gatos' ? 'gatos' : o.especialidade === 'caes' ? 'cães' : 'cães e gatos'}</small></a>`).join('')}</div></section>` : ''}
    </div>`;
    // leitura: as patinhas vão acendendo conforme a pessoa desce a página
    const trilha = app.querySelectorAll('.pp-trilha span'); const anda = animOk('trilha');
    const rolar = () => { if (!app.querySelector('.pessoa-pg')) return window.removeEventListener('scroll', rolar); const h = document.documentElement; const f = Math.min(1, h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)); const n = Math.round(f * trilha.length); trilha.forEach((t, i) => t.classList.toggle('on', !anda || i < n)); const pr = app.querySelector('.pp-progresso'); if (pr) pr.style.transform = `scaleX(${f})`; };
    window.removeEventListener('scroll', S.rolarPessoa || (() => {})); S.rolarPessoa = rolar; window.addEventListener('scroll', rolar, { passive: true }); rolar();
    const obs = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('on'); obs.unobserve(x.target); x.target.querySelectorAll('.contar').forEach(contar); } }), { threshold: 0.12 }) : null;
    app.querySelectorAll('.revela').forEach((el) => (obs ? obs.observe(el) : el.classList.add('on')));
    app.onclick = (ev) => {
      const c = ev.target.closest('.pp-cur'); if (c) { const on = c.classList.toggle('virou'); c.setAttribute('aria-pressed', on ? 'true' : 'false'); return; }
      const f = ev.target.closest('[data-ppf]'); if (f) visorGaleria(fotos, Number(f.dataset.ppf));
    };
  }

  // ------------------------------------------------ rotas
  // ------------------------------------------------ (v4.8) 📜 termo de uso: aparece 5 s depois de entrar e volta até aceitar
  async function termoAtual() { if (!S.termo || Date.now() - (S.termoEm || 0) > 300000) { S.termo = await api('GET', '/publico/termos'); S.termoEm = Date.now(); } return S.termo; }
  function agendarTermos() {
    clearTimeout(S.tmTermo); if (!S.token || S.termoAberto) return;
    S.tmTermo = setTimeout(async () => {
      if (!S.token || S.termoAberto || !location.hash.startsWith('#/area')) return;
      if (S.bvAberto) return agendarTermos();   // (v5.5) a boas-vindas do Pipoca está aberta: o termo vem logo depois
      try { const st = await api('GET', '/cliente/termos'); S.termoSit = st; if (!st.aceito) abrirTermos(false); } catch (e) { /* tenta na próxima */ }
    }, 5000);
  }
  async function abrirTermos(doPedido) {
    if (S.termoAberto) return; S.termoAberto = true;
    let T; try { T = await termoAtual(); } catch (e) { S.termoAberto = false; toast(e.message); return; }
    const sit = S.termoSit || {}; const lidos = new Set();
    const escolha = { site: typeof sit.autoriza_site === 'boolean' ? sit.autoriza_site : null, redes: typeof sit.autoriza_redes === 'boolean' ? sit.autoriza_redes : null };
    const marca = S.site.site.marca || {}; const nome = marca.nome || 'Pata & Lar';
    const fundo = document.createElement('div'); fundo.className = 'termo-fundo';
    fundo.innerHTML = `<div class="termo" role="dialog" aria-modal="true" aria-labelledby="termo-tit"><div class="termo-brilho" aria-hidden="true"></div>
      <div class="termo-topo"><span class="termo-logo">${logoDe(marca)}</span><div><small>${esc(nome)}</small><h2 id="termo-tit">${esc(T.titulo)}</h2><p>${esc(T.chamada)}</p></div></div>
      ${doPedido ? '<div class="termo-aviso">Para enviar o seu pedido, falta só aceitar o termo. 🐾</div>' : ''}
      <div class="termo-prog"><div><i id="tp-barra"></i></div><span id="tp-txt"></span><button type="button" class="termo-tudo" id="tp-tudo">Abrir tudo</button></div>
      <div class="termo-lista">${T.secoes.map((sec, i) => `<section class="termo-sec" data-i="${i}"><button type="button" class="ts-cab" aria-expanded="false" data-abrir="${i}"><span class="ts-ic">${esc(sec.icone || '•')}</span><span class="ts-t"><b>${esc(sec.titulo)}</b><small>${esc(sec.resumo || '')}</small></span><span class="ts-ok" aria-hidden="true">✓</span></button>
        <div class="ts-txt" hidden>${esc(sec.texto).replace(/\n/g, '<br>')}</div>
        ${sec.id === 'redes' ? `<div class="termo-escolha" id="tp-escolha"><p><b>📸 Fotos do seu pet na galeria do site?</b></p><div class="ts-sn" data-q="site"><button type="button" data-v="1" class="${escolha.site === true ? 'on' : ''}">Pode sim 💛</button><button type="button" data-v="0" class="${escolha.site === false ? 'on' : ''}">Prefiro não</button></div>
          <p><b>📱 E nas nossas redes sociais (Instagram, TikTok)?</b></p><div class="ts-sn" data-q="redes"><button type="button" data-v="1" class="${escolha.redes === true ? 'on' : ''}">Pode sim 💛</button><button type="button" data-v="0" class="${escolha.redes === false ? 'on' : ''}">Prefiro não</button></div>
          <small>Você muda isso quando quiser em Meus dados. Não muda nada no atendimento.</small></div>` : ''}</section>`).join('')}</div>
      <label class="termo-li"><input type="checkbox" id="tp-li"><span>Li e aceito o ${esc(T.titulo)} <small>(versão ${esc(T.versao)})</small>, inclusive a entrada da equipe na minha casa nos horários do meu pedido.</span></label>
      <div class="termo-falta" id="tp-falta" aria-live="polite"></div>
      <button type="button" class="bt laranja termo-ok" id="tp-ok" disabled>Aceitar e continuar 🐾</button>
      <button type="button" class="termo-depois" id="tp-depois">Agora não (ele volta depois)</button>
      <a class="termo-link" href="#/termos" target="_blank" rel="noopener">Abrir o termo completo numa página</a></div>`;
    document.body.appendChild(fundo); document.body.classList.add('termo-aberto');
    const $t = (x) => fundo.querySelector(x);
    const atualizar = () => { const n = lidos.size, tot = T.secoes.length; $t('#tp-barra').style.width = Math.round(n / tot * 100) + '%'; $t('#tp-txt').textContent = `Você viu ${n} de ${tot}`;
      const falta = []; if (n < tot) falta.push(`abrir ${tot - n === 1 ? 'mais 1 parte' : `mais ${tot - n} partes`}`); if (escolha.site === null || escolha.redes === null) falta.push('responder sobre as fotos'); if (!$t('#tp-li').checked) falta.push('marcar que leu e aceita');
      $t('#tp-falta').textContent = falta.length ? 'Falta: ' + falta.join(', ') + '.' : 'Tudo certo! ✨'; $t('#tp-ok').disabled = falta.length > 0; };
    const abrir = (i, rolar) => { const sec = fundo.querySelector(`.termo-sec[data-i="${i}"]`); if (!sec) return; const b = sec.querySelector('.ts-cab'); const aberto = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!aberto)); sec.querySelector('.ts-txt').hidden = aberto; sec.classList.toggle('aberta', !aberto); if (!aberto) { lidos.add(i); sec.classList.add('lida'); if (rolar) sec.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } atualizar(); };
    fundo.addEventListener('click', async (ev) => {
      const a = ev.target.closest('[data-abrir]'); if (a) return abrir(Number(a.dataset.abrir), true);
      const sn = ev.target.closest('.ts-sn button'); if (sn) { const q = sn.parentNode.dataset.q; escolha[q] = sn.dataset.v === '1'; $$('button', sn.parentNode).forEach((x) => x.classList.toggle('on', x === sn)); atualizar(); return; }
      if (ev.target.closest('#tp-tudo')) { T.secoes.forEach((_, i) => { const sec = fundo.querySelector(`.termo-sec[data-i="${i}"]`); if (!sec.classList.contains('aberta')) abrir(i, false); }); return; }
      if (ev.target.closest('#tp-depois')) { fechar(); return; }
      if (ev.target.closest('#tp-ok')) { const b = $t('#tp-ok'); b.disabled = true; b.textContent = 'Registrando…';
        try { S.termoSit = await api('POST', '/cliente/termos/aceitar', { versao: T.versao, site: escolha.site, redes: escolha.redes, li: true }); fechar(); confete(); toast('Termo aceito! Obrigado pela confiança 💛', 5000); }
        catch (e) { b.textContent = 'Aceitar e continuar 🐾'; atualizar(); toast(e.message, 6000); if (/atualizado/.test(e.message)) { S.termo = null; fechar(); abrirTermos(doPedido); } } }
    });
    $t('#tp-li').onchange = atualizar;
    const tecla = (ev) => { if (ev.key === 'Escape') fechar(); }; document.addEventListener('keydown', tecla);
    function fechar() { fundo.remove(); document.body.classList.remove('termo-aberto'); document.removeEventListener('keydown', tecla); S.termoAberto = false; }
    atualizar(); setTimeout(() => { const b = fundo.querySelector('.ts-cab'); if (b) b.focus(); }, 60);
  }
  async function telaTermosV48() {
    const T = await termoAtual();
    return `<div class="area entra"><div class="cartao termo-pagina"><div class="termo-topo"><span class="termo-logo">${logoDe(S.site.site.marca || {})}</span><div><h1>${esc(T.titulo)}</h1><p>${esc(T.chamada)}</p><small>Versão ${esc(T.versao)}</small></div></div>
      <nav class="termo-indice">${T.secoes.map((sec, i) => `<a href="#/termos" data-ir-sec="${i}">${esc(sec.icone)} ${esc(sec.titulo)}</a>`).join('')}</nav>
      ${T.secoes.map((sec, i) => `<section class="termo-sec-p" id="tsec-${i}"><h2>${esc(sec.icone)} ${esc(sec.titulo)}</h2><p class="ts-resumo">${esc(sec.resumo || '')}</p><p>${esc(sec.texto).replace(/\n/g, '<br>')}</p></section>`).join('')}
      ${S.token ? '<p><a class="bt laranja" href="#/area/dados">Minhas escolhas sobre fotos</a></p>' : ''}</div></div>`;
  }
  document.addEventListener('click', (ev) => { const a = ev.target.closest('[data-ir-sec]'); if (!a) return; ev.preventDefault(); const s2 = document.getElementById('tsec-' + a.dataset.irSec); if (s2) s2.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  // Meus dados: mudar a autorização de fotos quando quiser
  async function cartaoImagem(el) {
    const st = await api('GET', '/cliente/termos'); S.termoSit = st; if (!el.isConnected) return;
    const box = document.createElement('div'); box.className = 'cartao img-aut';
    const sn = (q, v) => `<div class="ts-sn" data-q="${q}"><button type="button" data-v="1" class="${v === true ? 'on' : ''}">Pode sim 💛</button><button type="button" data-v="0" class="${v === false ? 'on' : ''}">Prefiro não</button></div>`;
    box.innerHTML = `<h2>📸 Fotos do seu pet</h2><p style="color:var(--texto2);margin-top:-4px">O Diário é sempre só seu. Aqui você escolhe se podemos mostrar o seu pet para outras pessoas.</p>
      <p><b>Na galeria do site</b></p>${sn('site', st.autoriza_site)}<p><b>Nas redes sociais (Instagram, TikTok)</b></p>${sn('redes', st.autoriza_redes)}
      <div class="msg" id="img-msg"></div><button class="bt laranja" id="img-salvar">Salvar minhas escolhas</button>
      <p style="margin:12px 0 0;color:var(--texto2);font-size:14px">${st.aceito ? `📜 Termo de uso aceito em ${dataBR(String(st.aceito_em).slice(0, 10))}.` : '📜 Você ainda não aceitou o termo de uso.'} <a href="#/termos">Ler o termo</a>${st.aceito ? '' : ' · <a href="#" id="img-aceitar">Aceitar agora</a>'}</p>`;
    el.appendChild(box); const esc2 = { site: st.autoriza_site, redes: st.autoriza_redes };
    box.addEventListener('click', async (ev) => {
      const b = ev.target.closest('.ts-sn button'); if (b) { esc2[b.parentNode.dataset.q] = b.dataset.v === '1'; $$('button', b.parentNode).forEach((x) => x.classList.toggle('on', x === b)); return; }
      if (ev.target.closest('#img-aceitar')) { ev.preventDefault(); abrirTermos(false); return; }
      if (ev.target.closest('#img-salvar')) { const m = box.querySelector('#img-msg'); if (typeof esc2.site !== 'boolean' || typeof esc2.redes !== 'boolean') { m.className = 'msg erro'; m.textContent = 'Responda as duas perguntas.'; return; }
        try { S.termoSit = await api('PUT', '/cliente/termos/imagem', esc2); m.className = 'msg ok'; m.textContent = 'Salvo! ✅'; } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } }
    });
  }
  // ------------------------------------------------ (v4.8) 🖼️ galeria do site (só o que a equipe escolheu mostrar)
  const urlGal = (u) => (u ? API.replace(/\/api$/, '') + u : '');
  async function dadosGaleria() { if (!S.gal || Date.now() - (S.galEm || 0) > 120000) { S.gal = await api('GET', '/publico/galeria'); S.galEm = Date.now(); } return S.gal; }
  const cardGal = (g, i) => `<figure class="gal-f"><button type="button" class="gal-c ${g.tipo}" data-gal="${i}" aria-label="${g.tipo === 'video' ? 'Ver vídeo' : 'Ver foto'}${g.legenda ? ': ' + esc(g.legenda) : ''}"><img src="${urlGal(g.tipo === 'video' ? g.capa || g.url : g.url)}" alt="${esc(g.legenda || '')}" loading="lazy">${g.tipo === 'video' ? '<span class="gal-play">▶</span>' : ''}</button>${g.legenda ? `<figcaption>${esc(g.legenda)}</figcaption>` : ''}</figure>`;
  async function carregarGaleriaHome() {
    const box = $('#galeria-home'); if (!box) return; const G = await dadosGaleria(); if (!box.isConnected || !G.ativo || !G.itens.length) return;
    box.innerHTML = `<div class="titulo-sec"><div><h2>${esc(G.titulo)}</h2>${G.subtitulo ? `<p class="sub-sec">${esc(G.subtitulo)}</p>` : ''}</div>${G.itens.length > 8 ? '<a class="bt claro" href="#/galeria">Ver tudo</a>' : ''}</div>
      <div class="gal-mosaico">${G.itens.slice(0, 8).map(cardGal).join('')}</div>${redesHtml()}`;
    box.classList.remove('escondido'); box.classList.add('on');
    box.onclick = (ev) => { const b = ev.target.closest('[data-gal]'); if (b) visorGaleria(G.itens, Number(b.dataset.gal)); };
  }
  // ------------------------------------------------ (v5.1) 💬 conversas reais com tutores (prints publicados pelo Administrador)
  async function dadosConversas() { if (!S.conv || Date.now() - (S.convEm || 0) > 60000) { S.conv = await api('GET', '/publico/conversas'); S.convEm = Date.now(); } return S.conv; }
  const ROT = [-2.2, 1.6, -1, 2, -1.6, 1];
  const celPrint = (x, i) => `<figure class="cel-print" style="--r:${ROT[i % ROT.length]}deg"><button type="button" class="cel-frame" data-conv="${i}" aria-label="Ampliar conversa${x.legenda ? ': ' + esc(x.legenda) : ''}"><span class="cel-notch" aria-hidden="true"></span><img src="${urlGal(x.url)}" alt="Print de conversa com tutor${x.legenda ? ': ' + esc(x.legenda) : ''}" loading="lazy"></button>${x.legenda ? `<figcaption>${esc(x.legenda)}</figcaption>` : ''}</figure>`;
  async function carregarConversasHome() {
    const box = $('#conversas-home'); if (!box) return; const C = await dadosConversas(); if (!box.isConnected || !C.ativo || !C.itens.length) return;
    box.innerHTML = `<div class="titulo-sec conv-tit"><div><span class="selo">💬 Do nosso WhatsApp</span><h2>${esc(C.titulo)}</h2>${C.subtitulo ? `<p class="sub-sec">${esc(C.subtitulo)}</p>` : ''}</div><a class="bt claro" href="#/conversas">Ver todas</a></div>
      <div class="conv-trilho">${C.itens.slice(0, 6).map(celPrint).join('')}</div>`;
    box.classList.remove('escondido'); box.classList.add('on');
    box.onclick = (ev) => { const b = ev.target.closest('[data-conv]'); if (b) visorGaleria(C.itens.map((x) => ({ tipo: 'foto', url: x.url, legenda: x.legenda })), Number(b.dataset.conv)); };
  }
  async function telaConversas(app) {
    const C = await dadosConversas();
    app.innerHTML = `<div class="area conv-pg"><div class="titulo-sec"><div><span class="selo">💬 Do nosso WhatsApp</span><h1 style="font:700 clamp(30px,5vw,46px)/1.05 var(--serif);margin:10px 0 6px">${esc(C.titulo)}</h1>${C.subtitulo ? `<p class="sub-sec">${esc(C.subtitulo)}</p>` : ''}</div></div>
      ${C.itens.length ? `<div class="conv-grade">${C.itens.map(celPrint).join('')}</div>` : `<div class="cartao vazio">${Ilustra.gato}<p>Em breve, conversas reais com os tutores por aqui. 🐾</p></div>`}
      <div class="cartao conv-fim"><div><h2>Quer receber fotos assim do seu pet?</h2><p>Durante cada visita você recebe aviso de chegada e saída, o que foi feito e o Diário com fotos e vídeos.</p></div><a class="bt laranja" href="${S.token ? '#/area/contratar' : '#/criar'}">Pedir um cuidado</a></div></div>`;
    app.onclick = (ev) => { const b = ev.target.closest('[data-conv]'); if (b) visorGaleria(C.itens.map((x) => ({ tipo: 'foto', url: x.url, legenda: x.legenda })), Number(b.dataset.conv)); };
  }
  async function telaGaleria(app) {
    const G = await dadosGaleria();
    app.innerHTML = `<div class="area entra"><div class="titulo-sec"><div><h1 style="font-size:clamp(30px,5vw,44px)">${esc(G.titulo || 'Galeria')}</h1>${G.subtitulo ? `<p class="sub-sec">${esc(G.subtitulo)}</p>` : ''}</div></div>
      ${G.itens.length ? `<div class="gal-mosaico grande">${G.itens.map(cardGal).join('')}</div>` : `<div class="cartao vazio">${Ilustra.cao}<p>A galeria ainda está sendo montada. Volte logo! 🐾</p></div>`}${redesHtml()}</div>`;
    app.onclick = (ev) => { const b = ev.target.closest('[data-gal]'); if (b) visorGaleria(G.itens, Number(b.dataset.gal)); };
  }
  function visorGaleria(L, i) {
    const f = modal('<div class="visor" id="visor"></div>', 'modal-visor');
    const mostrar = () => { const g = L[i]; f.querySelector('#visor').innerHTML = `<div class="visor-m">${g.tipo === 'video' ? `<video src="${urlGal(g.url)}" controls playsinline autoplay preload="metadata" poster="${urlGal(g.capa)}"></video>` : `<img src="${urlGal(g.url)}" alt="${esc(g.legenda || 'Foto da galeria')}">`}</div>
      ${g.legenda ? `<p class="visor-leg">${esc(g.legenda)}</p>` : ''}<div class="visor-bar"><button type="button" class="bt claro pequeno" data-v="-1" ${i ? '' : 'disabled'} aria-label="Anterior">‹</button><small>${i + 1}/${L.length}</small><button type="button" class="bt claro pequeno" data-v="1" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Próxima">›</button></div>`; };
    mostrar();
    f.addEventListener('click', (ev) => { const b = ev.target.closest('[data-v]'); if (b) { i = Math.max(0, Math.min(L.length - 1, i + Number(b.dataset.v))); mostrar(); } });
    const tecla = (ev) => { if (!f.isConnected) return document.removeEventListener('keydown', tecla); if (ev.key === 'ArrowRight' && i < L.length - 1) { i++; mostrar(); } if (ev.key === 'ArrowLeft' && i > 0) { i--; mostrar(); } }; document.addEventListener('keydown', tecla);
    let x0 = null; f.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    f.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60 && !e.target.closest('video')) { const n = i + (dx < 0 ? 1 : -1); if (n >= 0 && n < L.length) { i = n; mostrar(); } } }, { passive: true });
  }
  // redes sociais: aparecem só quando o painel preencher
  const linkRede = (v, base) => { const t = String(v || '').trim(); if (!t) return ''; if (/^https:\/\/[^\s<>"']+$/i.test(t)) return t; return base + encodeURIComponent(t.replace(/^@/, '').replace(/[^\w.]/g, '')); };
  const IG_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor"/></svg>';
  const TT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M14 3c.5 2.6 2.4 4.4 5 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function redesHtml() {
    const c = (S.site.site || {}).contato || {}; const ig = linkRede(c.instagram, 'https://instagram.com/'), tt = linkRede(c.tiktok, 'https://www.tiktok.com/@');
    if (!ig && !tt) return '';
    return `<div class="redes-box"><b>Siga nas redes e veja mais do dia a dia 🐾</b><div class="redes-bts">${ig ? `<a class="rede ig" href="${esc(ig)}" target="_blank" rel="noopener">${IG_SVG}Instagram</a>` : ''}${tt ? `<a class="rede tt" href="${esc(tt)}" target="_blank" rel="noopener">${TT_SVG}TikTok</a>` : ''}</div></div>`;
  }

  // ======================================================================
  // (v5.7) 🏆 PET SHOPS PARCEIROS — galeria de capas de revista + página de cada parceiro (banner com as redes,
  // história, fotos, mapa e benefício). Leve: sem biblioteca, animação só em CSS, fotos carregam quando aparecem.
  // A prévia do painel abre #/parceiros/previa num quadro e manda o rascunho por mensagem (postMessage).
  // ======================================================================
  let PARC = null; let PTXT = { alcance: 'mais de 4.000 pessoas por mês', divulgacao: '', seja_titulo: 'Seja nosso parceiro', seja_texto: '' }; let PERTO = null;
  async function carregarParceiros(forcar) {
    if (PARC && !forcar) return PARC;
    try { const j = await api('GET', '/publico/parceiros'); PARC = j.itens || []; if (j.textos) PTXT = { ...PTXT, ...j.textos }; } catch (e) { PARC = PARC || []; }
    // (v5.7) cliente com conta: do mais perto da casa dele para o mais longe
    if (S.token && PARC.length) { try { const k = {}; ((await api('GET', '/cliente/parceiros-perto')).itens || []).forEach((x) => { k[x.slug] = x.km; }); PERTO = k; PARC.forEach((p) => { p.km = k[p.slug]; }); PARC.sort((a, b) => (a.km ?? 9999) - (b.km ?? 9999)); } catch (e) { PERTO = null; } }
    return PARC;
  }
  // aberto agora? (hora de São Paulo)
  const agoraSP = () => { const d = new Date(Date.now() - 3 * 3600e3); return { dia: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
  const minDe = (h) => { const [a, b] = String(h || '0:0').split(':').map(Number); return a * 60 + b; };
  const horaDoDia = (hs, dia) => (hs ? (dia === 0 ? hs.domingo : dia === 6 ? hs.sabado : hs.semana) : null);
  function abertoAgora(hs) { const t = agoraSP(); const x = horaDoDia(hs, t.dia); if (!x) return false; const a = minDe(x.abre), f = minDe(x.fecha); return f > a ? t.min >= a && t.min < f : t.min >= a || t.min < f; }
  const temHorario = (hs) => !!(hs && (hs.semana || hs.sabado || hs.domingo));
  const hTxt = (h) => String(h).replace(/^0/, '').replace(':00', 'h').replace(':', 'h');
  // fechado: mostra quando abre (mais simpático para o anúncio do que "fechado")
  function proximaAbertura(hs) { const t = agoraSP(); const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    for (let i = 0; i < 8; i++) { const d = (t.dia + i) % 7; const x = horaDoDia(hs, d); if (!x) continue; if (i === 0 && t.min >= minDe(x.abre)) continue; return i === 0 ? `Abre hoje às ${hTxt(x.abre)}` : i === 1 ? `Abre amanhã às ${hTxt(x.abre)}` : `Abre ${DIAS[d]} às ${hTxt(x.abre)}`; }
    return ''; }
  const stHorario = (hs) => { if (!temHorario(hs)) return ''; const ab = abertoAgora(hs); const t = ab ? 'Aberto agora' : proximaAbertura(hs); return t ? `<i class="pk-st ${ab ? 'on' : ''}">${t}</i>` : ''; };
  const kmTxt = (k) => (k == null ? '' : k < 1 ? `${Math.max(100, Math.round(k * 10) * 100)} m de você` : `${String(k).replace('.', ',')} km de você`);
  const ICP = {
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" class="ch"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.6 2.8 2.4 4.4 5 4.6"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9.2 8.6c.3 2.6 2.4 4.9 5.2 5.6l1-1.2 1.8.8-.4 1.6c-3.8.3-8.2-3.6-8.6-8l1.6-.5.8 1.8z" class="ch"/></svg>',
    site: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.3 3 14.7 0 18M12 3c-3 3.3-3 14.7 0 18"/></svg>',
    mapa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    telefone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
    compartilhar: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.9l7.6-4.6M8.2 13.1l7.6 4.6"/></svg>',
    estrela: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>'
  };
  const estrelas = (n) => `<span class="parc-estrelas" aria-label="5 estrelas">${ICP.estrela.repeat(n || 5)}</span>`;
  const urlFoto = (x) => (x == null || x === '' ? '' : /^(https:|data:image\/)/.test(String(x)) ? String(x) : imgPub(x));
  const estiloDe = (p) => `data-estilo="${esc(p.estilo || 'dourado')}" data-fonte="${esc(p.fonte || 'serifa')}"${p.cor ? ` style="--pc-acento:${esc(p.cor)}"` : ''}`;
  function capaParceiro(p, i, mini) {
    const foto = urlFoto(p.capa);
    return `<a class="parc-capa${p.destaque && !mini ? ' destaque' : ''}${mini ? ' mini' : ''}" data-layout="${esc(p.layout || 'revista')}" ${estiloDe(p)} href="#/parceiros/${esc(p.slug)}" aria-label="${esc(p.nome)}: ver a página">
      <span class="pk-foto">${foto ? `<img src="${esc(foto)}" alt="" loading="${i < 2 && !mini ? 'eager' : 'lazy'}" decoding="async">` : `<span class="pk-sem">${Ilustra.pata}</span>`}</span>
      <span class="pk-brilho" aria-hidden="true"></span>
      <span class="pk-topo"><small>${esc(p.edicao || 'Pata & Lar')}</small>${mini ? '' : '<b class="pk-anuncio">Anúncio</b>'}</span>
      <span class="pk-nome">${esc(p.nome)}</span>
      <span class="pk-selo2">${ICP.estrela}${esc(p.selo || 'Parceiro Pata & Lar')}</span>
      <span class="pk-pe">${(() => { const sel = [stHorario(p.horarios), p.km != null ? `<i class="pk-st km">${esc(kmTxt(p.km))}</i>` : ''].join(''); return sel.trim() ? `<span class="pk-sts">${sel}</span>` : ''; })()}
        ${p.frase || p.chamada ? `<em>${esc(p.frase || p.chamada)}</em>` : ''}${mini ? '' : `<span class="pk-base"><b class="pk-ver">Ver a loja</b>${estrelas(5)}</span>`}</span>
    </a>`;
  }
  // faixa da home (fica logo abaixo do topo, brilhando)
  function faixaParceiros() {
    if (!PARC || !PARC.length) return '<div class="parc-ancora"></div>';
    return `<div class="parc-ancora"><section class="parc-faixa" aria-label="Pet shops parceiros"><div class="fx-in">
      <a class="fx-titulo" href="#/parceiros"><span class="fx-k">${estrelas(5)}</span><b>${esc(nomeAba('parceiros_titulo'))}</b><small>Os lugares que a Pata & Lar indica, vistos por ${esc(PTXT.alcance)}</small><span class="fx-bt">Conhecer</span></a>
      <div class="fx-capas">${PARC.slice(0, 8).map((p, i) => capaParceiro(p, i, true)).join('')}</div></div></section></div>`;
  }
  // (v5.7) no celular o menu fica escondido: uma fita dourada fina logo abaixo do topo leva aos parceiros
  const fitaParceiros = () => (PARC && PARC.length ? `<a class="parc-fita" href="#/parceiros">${ICP.estrela}<b>${esc(nomeAba('parceiros_titulo'))}</b><span>Conheça ›</span></a>` : '');
  function preencherAncora() { const a = $('#app .parc-ancora'); if (a && PARC && PARC.length && !a.querySelector('.parc-faixa')) { a.outerHTML = faixaParceiros(); const ini = $('#app .entra'); if (ini && !ini.querySelector('.parc-fita')) ini.insertAdjacentHTML('afterbegin', fitaParceiros()); } }

  const F_PARC = { zona: '', bairro: '', hora: '' };
  async function telaParceiros(app) {
    const l = await carregarParceiros(true); document.title = nomeAba('parceiros_titulo') + ' · ' + (S.tituloPadrao || 'Pata & Lar');
    const zonas = [...new Set(l.map((p) => p.zona).filter(Boolean))].sort(); const bairros = [...new Set(l.map((p) => p.bairro).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const temH = l.some((p) => temHorario(p.horarios));
    const chip = (grupo, v, rot) => `<button type="button" class="gq-chip" data-f="${grupo}" data-v="${esc(v)}" aria-pressed="${F_PARC[grupo] === v}">${esc(rot)}</button>`;
    app.innerHTML = `<div class="parc-galeria entra">
      <header class="gq-cab"><div class="gq-cab-in">${estrelas(5)}<h1>${esc(nomeAba('parceiros_titulo'))}</h1><p>Lojas que conhecemos de perto e indicamos. Toque numa capa para ver a loja por dentro: fotos, redes, horário e o caminho até lá.</p>
        <p class="gq-alcance">✨ Estes parceiros são vistos por <b>${esc(PTXT.alcance)}</b> no nosso site.${PTXT.divulgacao ? ' ' + esc(PTXT.divulgacao) : ''}</p>
        ${PERTO ? '<span class="gq-perto">📍 Do mais perto da sua casa para o mais longe</span>' : ''}</div></header>
      ${l.length ? `<div class="gq-filtros" role="search" aria-label="Filtrar parceiros">
        ${zonas.length > 1 ? `<div class="gq-linha"><span class="gq-rot">Região</span><div class="gq-chips">${chip('zona', '', 'Todas')}${zonas.map((z) => chip('zona', z, z)).join('')}</div></div>` : ''}
        ${bairros.length > 1 ? `<div class="gq-linha"><span class="gq-rot">Bairro</span><select class="gq-sel" data-bairro aria-label="Bairro"><option value="">Todos os bairros</option>${bairros.map((b) => `<option ${F_PARC.bairro === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div>` : ''}
        ${temH ? `<div class="gq-linha"><span class="gq-rot">Horário</span><div class="gq-chips">${chip('hora', '', 'Qualquer')}${chip('hora', 'agora', 'Aberto agora')}${chip('hora', 'sabado', 'Abre sábado')}${chip('hora', 'domingo', 'Abre domingo')}${chip('hora', 'tarde', 'Até tarde (20h+)')}</div></div>` : ''}
      </div><div id="gq-lista"></div>` : `<div class="vazio">${Ilustra.gato}<p>Em breve, os nossos pet shops parceiros aparecem aqui.</p></div>`}
      <aside class="gq-seja"><b>${esc(PTXT.seja_titulo)}</b><span>Tem um pet shop? Anuncie a sua loja aqui para ${esc(PTXT.alcance)} verem. É troca de divulgação.</span><a class="bt laranja" href="#/seja-parceiro">${esc(nomeAba('seja'))}</a></aside>
    </div>`;
    const lista = app.querySelector('#gq-lista'); if (!lista) return;
    const passa = (p) => { if (F_PARC.zona && p.zona !== F_PARC.zona) return false; if (F_PARC.bairro && p.bairro !== F_PARC.bairro) return false;
      const h = p.horarios; if (F_PARC.hora === 'agora') return abertoAgora(h); if (F_PARC.hora === 'sabado') return !!(h && h.sabado); if (F_PARC.hora === 'domingo') return !!(h && h.domingo);
      if (F_PARC.hora === 'tarde') return !!(h && [h.semana, h.sabado, h.domingo].some((x) => x && (minDe(x.fecha) >= 20 * 60 || minDe(x.fecha) < minDe(x.abre)))); return true; };
    const desenha = () => {
      const v = l.filter(passa); let i = 0;
      if (!v.length) { lista.innerHTML = `<div class="vazio gq-vazio">${Ilustra.gato}<p>Nenhum parceiro com esse filtro. Tente outra região ou horário.</p></div>`; return; }
      if (PERTO || F_PARC.zona || F_PARC.bairro || zonas.length < 2) { lista.innerHTML = `<div class="gq-grade">${v.map((p) => capaParceiro(p, i++)).join('')}</div>`; return; }
      const grupos = {}; v.forEach((p) => { const z = p.zona || 'Outras regiões'; (grupos[z] = grupos[z] || []).push(p); });
      lista.innerHTML = Object.keys(grupos).sort((a, b) => (a === 'Outras regiões') - (b === 'Outras regiões') || a.localeCompare(b)).map((z) => `<section class="gq-zona"><h2>${esc(z)}<small>${grupos[z].length} ${grupos[z].length > 1 ? 'lojas' : 'loja'}</small></h2><div class="gq-grade">${grupos[z].map((p) => capaParceiro(p, i++)).join('')}</div></section>`).join('');
    };
    app.onclick = (e) => { const c = e.target.closest('[data-f]'); if (!c) return; F_PARC[c.dataset.f] = c.dataset.v; app.querySelectorAll(`[data-f="${c.dataset.f}"]`).forEach((x) => x.setAttribute('aria-pressed', x === c)); desenha(); };
    const sb = app.querySelector('[data-bairro]'); if (sb) sb.onchange = () => { F_PARC.bairro = sb.value; desenha(); };
    desenha();
  }
  // "Seja nosso parceiro": explica a troca, mostra parceiros e recebe o cadastro da loja
  async function telaSejaParceiro(app) {
    const l = await carregarParceiros(); document.title = nomeAba('seja') + ' · ' + (S.tituloPadrao || 'Pata & Lar');
    app.innerHTML = `<div class="seja entra">
      <header class="gq-cab seja-cab"><div class="gq-cab-in">${estrelas(5)}<h1>${esc(PTXT.seja_titulo)}</h1><p>${esc(PTXT.seja_texto)}</p>
        <div class="seja-alcance"><b>${esc(PTXT.alcance)}</b><span>veem os nossos parceiros pelo site</span></div>
        ${PTXT.divulgacao ? `<p class="seja-divulga">📣 ${esc(PTXT.divulgacao)}</p>` : ''}
        <a class="bt laranja" href="#seja-form" data-ir-form>Cadastrar a minha loja</a></div></header>
      <section class="seja-passos" aria-label="Como funciona"><ol>
        <li><b>Cadastre a loja</b><span>Deixe o nome da loja e um WhatsApp aqui embaixo.</span></li>
        <li><b>Fazemos uma visita</b><span>Combinamos pelo WhatsApp, conhecemos a loja e deixamos os panfletos da Pata & Lar.</span></li>
        <li><b>Sua loja no ar</b><span>Montamos o anúncio com página própria: fotos, história, redes, horário e o caminho até a loja.</span></li>
      </ol><p class="seja-troca">Sem mensalidade: é troca de divulgação. Você divulga a Pata & Lar na loja, nós divulgamos a sua loja no site.</p>
      <p class="seja-troca leve">🐾 E tem mais: os clientes da Pata & Lar ganham patinhas quando visitam uma loja parceira e leem o nosso QR no balcão. Mais gente entrando na sua loja.</p></section>
      ${l.length ? `<section class="seja-vitrine"><h2>Alguns dos nossos parceiros</h2><div class="gq-grade">${l.slice(0, 3).map((p, i) => capaParceiro(p, i)).join('')}</div><p class="seja-ver"><a class="bt claro" href="#/parceiros">Ver todos os parceiros</a></p></section>` : ''}
      <section class="seja-form cartao" id="seja-form"><h2>Cadastre o seu pet shop</h2><p class="sub">Entramos em contato pelo WhatsApp para combinar a visita.</p>
        <form id="f-seja" novalidate>
          <div class="seja-grade"><label class="campo"><span>Nome da loja *</span><input name="loja" maxlength="90" required autocomplete="organization"></label>
          <label class="campo"><span>Seu nome *</span><input name="responsavel" maxlength="60" required autocomplete="name"></label>
          <label class="campo"><span>WhatsApp *</span><input name="whatsapp" inputmode="tel" maxlength="20" required placeholder="(11) 90000-0000" autocomplete="tel"></label>
          <label class="campo"><span>Bairro da loja *</span><input name="bairro" maxlength="60" required></label>
          <label class="campo"><span>Endereço</span><input name="endereco" maxlength="160" autocomplete="street-address"></label>
          <label class="campo"><span>Instagram da loja</span><input name="instagram" maxlength="80" placeholder="@sualoja"></label></div>
          <label class="campo"><span>Quer contar algo? (opcional)</span><textarea name="mensagem" maxlength="500" rows="3"></textarea></label>
          <label class="seja-hp" aria-hidden="true">Não preencha<input name="empresa_url" tabindex="-1" autocomplete="off"></label>
          <button class="bt laranja cheio" type="submit">Quero ser parceiro</button><div class="msg" id="seja-msg" role="status"></div>
        </form></section>
    </div>`;
    app.onclick = (e) => { if (e.target.closest('[data-ir-form]')) { e.preventDefault(); app.querySelector('#seja-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
    const f = app.querySelector('#f-seja'); const m = app.querySelector('#seja-msg');
    f.onsubmit = async (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const b = f.querySelector('[type=submit]');
      if (!d.loja.trim() || !d.responsavel.trim() || !d.whatsapp.trim() || !d.bairro.trim()) { m.className = 'msg erro'; m.textContent = 'Preencha os campos com *.'; return; }
      b.disabled = true; m.className = 'msg'; m.textContent = 'Enviando…';
      try { await api('POST', '/publico/parceria', d); app.querySelector('#seja-form').innerHTML = `<div class="seja-ok">${Ilustra.cao}<h2>Recebemos! 🎉</h2><p>Vamos chamar no WhatsApp para combinar a visita e montar o anúncio da sua loja.</p></div>`; }
      catch (er) { m.className = 'msg erro'; m.textContent = er.message; b.disabled = false; } };
  }
  function paginaParceiro(p, previa) {
    const esc2 = esc; const oc = new Set(p.ocultar || []); const foto = urlFoto(p.capa); const logo = urlFoto(p.logo);
    const bt = (tipo, href, rotulo) => (href ? `<a class="pq-rede" data-ev="${tipo}" href="${esc2(href)}" target="_blank" rel="noopener">${ICP[tipo]}<span>${rotulo}</span></a>` : '');
    const redes = [bt('instagram', p.instagram, 'Instagram'), bt('facebook', p.facebook, 'Facebook'), bt('tiktok', p.tiktok, 'TikTok'), bt('whatsapp', p.whatsapp, 'WhatsApp'), bt('site', p.site, 'Site'), bt('mapa', p.mapa, 'Como chegar')].join('');
    const hist = String(p.historia || '').split(/\n{2,}|\n/).map((t) => t.trim()).filter(Boolean);
    const fotos = (p.fotos || []).map(urlFoto).filter(Boolean);
    return `<article class="parc-perfil entra" ${estiloDe(p)} data-layout="${esc(p.layout || 'revista')}">
      <header class="pq-banner">
        <div class="pq-foto">${foto ? `<img src="${esc(foto)}" alt="Foto de ${esc(p.nome)}" fetchpriority="high" decoding="async">` : `<span class="pk-sem">${Ilustra.pata}</span>`}</div>
        <div class="pq-banner-in">
          ${previa ? '' : '<a class="pq-voltar" href="#/parceiros">‹ Todos os parceiros</a>'}
          <div class="pq-id">${logo ? `<img class="pq-logo" src="${esc(logo)}" alt="Logo de ${esc(p.nome)}" decoding="async">` : ''}<span class="pq-ed"><small>${esc(p.edicao || '')}</small>${estrelas(5)}</span></div>
          <h1>${esc(p.nome)}</h1>
          ${p.chamada ? `<p class="pq-chamada">${esc(p.chamada)}</p>` : ''}
          <div class="pq-redes">${redes}${previa ? '' : `<button type="button" class="pq-rede pq-share" data-compartilhar>${ICP.compartilhar}<span>Compartilhar</span></button>`}</div>
        </div>
        <span class="pq-selo" aria-hidden="true">${ICP.estrela}<b>${esc(p.selo || 'Parceiro Pata & Lar')}</b></span>
      </header>
      <div class="pq-corpo">
        ${(() => { const ab = temHorario(p.horarios) ? abertoAgora(p.horarios) : null; const acoes = [p.whatsapp ? `<a class="bt laranja" data-ev="whatsapp" href="${esc(p.whatsapp)}" target="_blank" rel="noopener">Chamar a loja no WhatsApp</a>` : '', p.mapa ? `<a class="bt claro" data-ev="mapa" href="${esc(p.mapa)}" target="_blank" rel="noopener">Como chegar</a>` : ''].join('');
          return `<section class="pq-anuncio"><div class="pa-txt"><small>Anúncio · ${esc(p.selo || 'Parceiro Pata & Lar')}</small><b>${esc(p.frase || p.chamada || p.nome)}</b><span>${stHorario(p.horarios)}${p.bairro ? (temHorario(p.horarios) ? ' · ' : '') + esc(p.bairro) : ''}</span></div>${acoes ? `<div class="pa-bts">${acoes}</div>` : ''}</section>`; })()}
        ${Number(p.patinhas_visita) > 0 ? `<section class="pq-patinhas"><span aria-hidden="true">🐾</span><div><b>Ganhe ${Number(p.patinhas_visita)} patinhas visitando a loja</b><span>No balcão tem o QR da Pata & Lar: leia com o celular, com a sua conta aberta. Vale uma vez por mês em cada loja parceira.</span>${S.token ? '' : '<a class="bt peq laranja" href="#/criar">Criar minha conta</a>'}</div></section>` : ''}
        ${hist.length && !oc.has('historia') ? `<section class="pq-hist"><h2>A história</h2>${hist.map((t) => `<p>${esc(t)}</p>`).join('')}</section>` : ''}
        ${(p.servicos || []).length && !oc.has('servicos') ? `<section class="pq-serv"><h2>O que tem lá</h2><ul>${p.servicos.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>` : ''}
        ${fotos.length && !oc.has('fotos') ? `<section class="pq-fotos"><h2>Fotos</h2><div class="pq-galeria">${fotos.map((u, i) => `<button type="button" class="pq-ft" data-foto="${i}" aria-label="Abrir a foto ${i + 1}"><img src="${esc(u)}" alt="Foto ${i + 1} de ${esc(p.nome)}" loading="lazy" decoding="async"></button>`).join('')}</div></section>` : ''}
        ${(p.endereco || p.horario || p.telefone || temHorario(p.horarios)) && !oc.has('endereco') ? `<section class="pq-onde"><h2>Onde fica</h2><div class="pq-onde-in">
          ${p.endereco ? `<p>${ICP.mapa}<span>${esc(p.endereco)}</span></p>` : ''}${temHorario(p.horarios) ? `<div class="pq-horas">🕘<ul>${[['Seg a sex', p.horarios.semana], ['Sábado', p.horarios.sabado], ['Domingo', p.horarios.domingo]].map(([d, x]) => `<li><span>${d}</span><b>${x ? `${esc(x.abre)} às ${esc(x.fecha)}` : 'Fechado'}</b></li>`).join('')}</ul></div>` : p.horario ? `<p>🕘<span>${esc(p.horario)}</span></p>` : ''}${p.telefone ? `<p>${ICP.telefone}<span>${esc(p.telefone)}</span></p>` : ''}
          <div class="pq-onde-bts">${p.mapa ? `<a class="bt laranja" data-ev="mapa" href="${esc(p.mapa)}" target="_blank" rel="noopener">Abrir no Google Maps</a>` : ''}${p.whatsapp ? `<a class="bt claro" data-ev="whatsapp" href="${esc(p.whatsapp)}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : ''}</div></div></section>` : ''}
        ${previa ? '' : `<p class="pq-fim"><a class="bt claro" href="#/parceiros">‹ Ver todos os parceiros</a> <a class="bt claro" href="#/seja-parceiro">${esc(nomeAba('seja'))}</a></p>`}
      </div>
      ${p.whatsapp || p.mapa ? `<div class="pq-fixo" aria-label="Contato da loja">${p.whatsapp ? `<a class="pq-fx-zap" data-ev="whatsapp" href="${esc(p.whatsapp)}" target="_blank" rel="noopener">${ICP.whatsapp}<span>WhatsApp</span></a>` : ''}${p.mapa ? `<a data-ev="mapa" href="${esc(p.mapa)}" target="_blank" rel="noopener">${ICP.mapa}<span>Como chegar</span></a>` : ''}</div>` : ''}
    </article>`;
  }
  function ligarParceiro(app, p, previa) {
    const fotos = (p.fotos || []).map(urlFoto).filter(Boolean);
    const ev = (tipo) => { if (previa) return; try { fetch(API + '/publico/parceiros/' + encodeURIComponent(p.slug) + '/evento', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo }) }).catch(() => {}); } catch (e) { /* ok */ } };
    if (!previa) { try { const k = 'pet_pv_' + p.slug; if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); ev('visita'); } } catch (e) { ev('visita'); } }
    app.onclick = async (e) => {
      const a = e.target.closest('[data-ev]'); if (a) ev(a.dataset.ev);
      if (e.target.closest('[data-compartilhar]')) { const u = location.href; try { if (navigator.share) await navigator.share({ title: p.nome, text: p.chamada || p.nome, url: u }); else { await navigator.clipboard.writeText(u); toast('Link copiado ✅'); } } catch (er) { /* cancelou */ } return; }
      const f = e.target.closest('[data-foto]'); if (f) visorFotos(fotos, Number(f.dataset.foto), p.nome);
    };
  }
  function visorFotos(l, i, nome) {
    const d = document.createElement('div'); d.className = 'modal-fundo pq-visor'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Fotos de ' + nome);
    const mostra = () => { d.innerHTML = `<button type="button" class="vz-x" aria-label="Fechar">✕</button>${l.length > 1 ? '<button type="button" class="vz-seta vz-ant" aria-label="Foto anterior">‹</button><button type="button" class="vz-seta vz-prox" aria-label="Próxima foto">›</button>' : ''}<img src="${esc(l[i])}" alt="Foto ${i + 1} de ${esc(nome)}"><small>${i + 1} de ${l.length}</small>`; };
    const fecha = () => { d.remove(); document.removeEventListener('keydown', tecla); };
    const vai = (n) => { i = (i + n + l.length) % l.length; mostra(); };
    const tecla = (e) => { if (e.key === 'Escape') fecha(); else if (e.key === 'ArrowRight') vai(1); else if (e.key === 'ArrowLeft') vai(-1); };
    d.onclick = (e) => { if (e.target.closest('.vz-prox')) return vai(1); if (e.target.closest('.vz-ant')) return vai(-1); if (e.target === d || e.target.closest('.vz-x')) fecha(); };
    let x0 = null; d.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true }); d.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) vai(dx < 0 ? 1 : -1); x0 = null; });
    document.addEventListener('keydown', tecla); mostra(); document.body.appendChild(d); const x = d.querySelector('.vz-x'); if (x) x.focus();
  }
  async function visitaParceiro() {
    let v = null; try { v = JSON.parse(localStorage.getItem('pet_visita_parc') || 'null'); } catch (e) { v = null; }
    if (!v || Date.now() - v.em > 6 * 3600e3) { try { localStorage.removeItem('pet_visita_parc'); } catch (e) { /* ok */ } return; }
    if (!S.token) return;   // entra/cria a conta e ganha depois
    try { const r = await api('POST', '/cliente/parceiro-visita', { o: v.o }); localStorage.removeItem('pet_visita_parc');
      if (r.ganhou) toast(`🐾 Você ganhou ${r.ganhou} patinhas pela visita à ${r.loja}!`, 6000); else if (r.ja && r.loja) toast(`🐾 As patinhas da ${r.loja} deste mês já estão na sua conta.`, 5000); } catch (e) { /* tenta na próxima */ }
  }
  async function telaParceiro(app, slug) {
    const p = await api('GET', '/publico/parceiros/' + encodeURIComponent(slug));
    document.title = p.nome + ' · Parceiro ' + (S.tituloPadrao || 'Pata & Lar');
    app.innerHTML = paginaParceiro(p, false); ligarParceiro(app, p, false);
  }
  // prévia do painel: o rascunho chega por mensagem e a tela se redesenha na hora
  function telaParceiroPrevia(app) {
    document.body.classList.add('modo-previa'); app.innerHTML = `<div class="vazio">${Ilustra.pata}<p>Preparando a prévia…</p></div>`;
    if (window.__previaParc) return; window.__previaParc = true;
    window.addEventListener('message', (e) => {
      const m = e.data; if (!m || m.tipo !== 'pet-previa-parceiro' || !m.dados || e.source !== window.parent) return;
      if (!/^#\/parceiros\/previa/.test(location.hash)) return;
      const p = m.dados; const a = $('#app'); const y = window.scrollY;
      if (m.modo === 'capa') a.innerHTML = `<div class="parc-previa-capas"><div class="gq-grade um">${capaParceiro(p, 0)}</div><p class="vz-leg">Assim fica a capa na aba Parceiros</p><div class="fx-capas so">${capaParceiro(p, 0, true)}</div><p class="vz-leg">e na faixa da página inicial</p></div>`;
      else { a.innerHTML = paginaParceiro(p, true); ligarParceiro(a, p, true); }
      if (m.manterRolagem) window.scrollTo(0, y);
    });
    try { window.parent.postMessage({ tipo: 'pet-previa-pronta' }, '*'); } catch (e) { /* ok */ }
  }

  async function rotear() {
    if (!S.site) return;   // (v5.6) o site ainda está carregando: o iniciar() abre a tela certa quando chegar
    const app = $('#app'); $('#topo').classList.remove('aberto'); app.onclick = null;
    $$('.modal-fundo').forEach((m) => m.remove());   // (v4.8) trocar de tela fecha a foto/vídeo aberto
    const h = location.hash || '#/'; const [caminho, qs] = h.slice(1).split('?'); const partes = caminho.split('/').filter(Boolean);
    if (S.site.geral.manutencao) { app.innerHTML = `<div class="manutencao">${Ilustra.gato}<h1>Voltamos já</h1><p>${esc(S.site.geral.mensagem_manutencao)}</p></div>`; return; }
    if (!partes.length || partes[1] === 'contratar' || partes[0] === 'planos' || partes[0] === 'quanto-custa') renovarSite();
    if (!partes.length) { app.innerHTML = `<div class="entra">${telaInicio()}</div>`; ligarInicio(); window.scrollTo(0, 0); if (S.token) exigirAvaliacaoFinal(); return; }
    if (partes[0] === 'termos') { app.innerHTML = carregando(); try { app.innerHTML = await telaTermosV48(); } catch (e) { app.innerHTML = telaTermos(); } window.scrollTo(0, 0); return; }
    if (partes[0] === 'recibo') { await telaRecibo(app, partes[1]); window.scrollTo(0, 0); return; }
    if (S.tituloPadrao && partes[0] !== 'equipe') document.title = S.tituloPadrao;
    if (partes[0] === 'equipe' && partes[1]) { app.innerHTML = carregando(); window.scrollTo(0, 0); try { await telaPessoa(app, partes[1]); } catch (e) { app.innerHTML = `<div class="area"><div class="cartao vazio">${Ilustra.gato}<p>${esc(e.message)}</p><a class="bt claro" href="#/quem-somos">Ver quem somos</a></div></div>`; } return; }
    if (partes[0] === 'parceiros' && partes[1] === 'previa') { telaParceiroPrevia(app); return; }
    document.body.classList.remove('modo-previa');
    if (partes[0] === 'seja-parceiro') { app.innerHTML = carregando(); window.scrollTo(0, 0); try { await telaSejaParceiro(app); } catch (e) { erroNa(app, e); } return; }
    if (partes[0] === 'parceiros') { app.innerHTML = carregando(); window.scrollTo(0, 0); try { if (partes[1]) await telaParceiro(app, partes[1]); else await telaParceiros(app); } catch (e) { erroNa(app, e); } window.scrollTo(0, 0); return; }
    if (partes[0] === 'quem-somos') { app.innerHTML = telaQuemSomos(); window.scrollTo(0, 0); return; }
    if (partes[0] === 'mural') { app.innerHTML = carregando(); window.scrollTo(0, 0); try { await telaMural(app); } catch (e) { erroNa(app, e); } return; }   // (v5.8.43) 📰 Mural dos Tutores
    if (partes[0] === 'quanto-custa' || partes[0] === 'precos') { app.innerHTML = `<div class="entra">${telaQuantoCusta()}</div>`; ligarInicio(); window.scrollTo(0, 0); return; }
    if (partes[0] === 'como-funciona') { app.innerHTML = `<div class="entra">${telaComoFunciona()}</div>`; ligarInicio(); window.scrollTo(0, 0); return; }
    if (partes[0] === 'conversas') { app.innerHTML = carregando(); try { await telaConversas(app); } catch (e) { erroNa(app, e); } window.scrollTo(0, 0); return; }
    if (partes[0] === 'galeria') { app.innerHTML = carregando(); try { await telaGaleria(app); } catch (e) { erroNa(app, e); } window.scrollTo(0, 0); return; }
    if (partes[0] === 'loja') { app.innerHTML = carregando(); try { await telaLoja(app, partes[1]); } catch (e) { erroNa(app, e); } window.scrollTo(0, 0); return; }
    if (partes[0] === 'entrar' || partes[0] === 'criar') { if (S.token) { let v = ''; try { v = sessionStorage.getItem('pet_voltar') || ''; sessionStorage.removeItem('pet_voltar'); } catch (e) { /* ok */ } location.hash = /^#\/area/.test(v) ? v : '#/area'; return; } app.innerHTML = telaEntrar(partes[0]); ligarEntrar(partes[0]); window.scrollTo(0, 0); return; }
    if (partes[0] === 'area') {
      if (!S.token) { try { sessionStorage.setItem('pet_voltar', location.hash); } catch (e) { /* ok */ } location.hash = '#/entrar'; return; }
      const sub = partes[1] || ''; const aba = sub === 'pet' ? 'pets' : sub === 'pagar' ? 'pagamentos' : sub === 'avisos' || sub === 'relatorio' ? '' : sub;
      app.innerHTML = moldura(aba, carregando());
      try {
        await carregarEu(); app.innerHTML = moldura(aba, carregando()); const el = $('#area-corpo');
        const mapa = { '': areaInicio, patinhas: areaPatinhas, pets: areaPets, contratar: areaContratar, diario: areaDiario, visitas: areaVisitas, relatorios: areaDiario, pagamentos: areaPagamentos, conversa: areaConversa, dados: async (e) => { await areaDados(e, /novo=1/.test(qs || '')); const on = !!(await inscricaoAtual()); e.insertAdjacentHTML('beforeend', `<div class="cartao"><h2>🔔 Avisos neste aparelho</h2><p style="color:var(--texto2)">${on ? 'Ligados: você recebe aqui quando batemos o ponto de entrada e de saída, fotos novas e pagamentos.' : 'Desligados. Ligue para saber na hora quando chegamos e saímos.'}</p><button class="bt ${on ? 'claro' : 'laranja'}" data-avisos="${on ? 'desligar' : 'ligar'}">${on ? 'Desligar neste aparelho' : '🔔 Ativar avisos'}</button></div>`); }, avisos: areaAvisos };
        if (sub === 'pet') await areaPet(el, partes[2]); else if (sub === 'pagar') await areaPagar(el, partes[2]); else if (sub === 'renovar') await areaRenovar(el, partes[2]); else if (sub === 'relatorio') await areaRelatorio(el, partes[2]); else await (mapa[sub] || areaInicio)(el);
        agendarTermos(); exigirAvisosPet(); exigirAvaliacaoFinal();   // (v5.8.13) 🔔 avisos obrigatórios para o cliente logado · (v5.8.43) ⭐ avaliação final obrigatória
      } catch (e) { const el = $('#area-corpo'); if (el) erroNa(el, e); }
      return;
    }
    location.hash = '#/';
  }

  document.addEventListener('click', (ev) => {
    const r = ev.target.closest('[data-rolar]'); if (r) { ev.preventDefault(); const alvo = r.dataset.rolar; const ir = () => { const el = document.getElementById(alvo); if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
      if ((location.hash || '#/') !== '#/') { location.hash = '#/'; setTimeout(ir, 250); } else ir(); $('#topo').classList.remove('aberto'); return; }
    const vh = ev.target.closest('.vitrine-home [data-produto]');
    if (vh) { ev.preventDefault(); const add = ev.target.closest('[data-add]'); const fv = ev.target.closest('[data-fav]'); const id = Number(vh.dataset.produto);
      if (fv) { FAVS = FAVS.includes(id) ? FAVS.filter((x) => x !== id) : FAVS.concat(id); salvarFavs(); fv.classList.toggle('on', FAVS.includes(id)); return; }
      dadosLoja().then((L) => { const p = L.produtos.find((x) => x.id === id); if (!p) return; if (add) { if (!L.vendas_abertas) return toast(L.aviso_fechada || 'Compras fechadas.'); porNoCarrinho(p, 1, add); } else abrirProduto(L, p); }).catch((e) => toast(e.message)); return; }
    const cb = ev.target.closest('#conta-bt'); const cm = $('#conta-menu');
    if (cb) { const ab = cm.classList.toggle('on'); cb.setAttribute('aria-expanded', ab); return; } else if (cm && cm.classList.contains('on')) { cm.classList.remove('on'); const b = $('#conta-bt'); if (b) b.setAttribute('aria-expanded', 'false'); }
    if (ev.target.closest('[data-sair]')) { sair(); return; }
    if (ev.target.closest('#tema-bt')) { ev.preventDefault(); const g = S.site.geral || {}; const lib = g.temas_liberados || Object.keys(TEMAS); const agora = preferencia('tema'); let claro = null;
      try { claro = localStorage.getItem('pet_tema_claro'); } catch (e) {}
      if (agora === 'noite') { if (!claro || claro === 'noite' || !lib.includes(claro)) claro = g.tema_padrao && g.tema_padrao !== 'noite' && lib.includes(g.tema_padrao) ? g.tema_padrao : (lib.find((k) => k !== 'noite' && TEMAS[k]) || 'classico'); salvarPreferencia('tema', claro); }
      else { try { localStorage.setItem('pet_tema_claro', agora); } catch (e) {} salvarPreferencia('tema', 'noite'); }
      $$('.tema-op').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tema === preferencia('tema'))); montarMenu(); return; }
    if (ev.target.closest('[data-aparencia]')) { ev.preventDefault(); $('#topo').classList.remove('aberto'); abrirAparencia(); return; }
    const tb = ev.target.closest('[data-tema]'); if (tb && tb.classList.contains('tema-op')) { salvarPreferencia('tema', tb.dataset.tema); if (tb.dataset.tema !== 'noite') { try { localStorage.setItem('pet_tema_claro', tb.dataset.tema); } catch (e) {} } $$('.tema-op').forEach((b) => b.setAttribute('aria-pressed', b === tb)); montarMenu(); return; }
    const lb = ev.target.closest('[data-layout]'); if (lb) { salvarPreferencia('layout', lb.dataset.layout); $$('[data-layout]').forEach((b) => b.setAttribute('aria-pressed', b === lb)); if (location.hash.startsWith('#/area')) { const m = document.querySelector('.modal-fundo'); if (m) m.remove(); rotear(); } return; }
    if (ev.target.closest('[data-menu-area]')) { const a = $('#area'); if (a) a.classList.add('menu-aberto'); return; }
    const aa = $('#area.menu-aberto'); if (aa && !ev.target.closest('.area-lado')) aa.classList.remove('menu-aberto');
    if (ev.target.closest('[data-recarregar]')) { rotear(); return; }
    const ir = ev.target.closest('[data-ir]'); if (ir) { location.hash = ir.dataset.ir; }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('.pcard[data-produto]')) ev.target.click(); if (ev.key === 'Escape') { const m = document.querySelector('.modal-fundo:last-child'); if (m) m.remove(); } });
  $('#menu-cel').onclick = () => { const t = $('#topo'); const ab = t.classList.toggle('aberto'); $('#menu-cel').setAttribute('aria-expanded', ab); };
  addEventListener('scroll', () => $('#topo').classList.toggle('rolou', scrollY > 10), { passive: true });
  const medirTopo = () => document.documentElement.style.setProperty('--alt-topo', ($('#topo').offsetHeight || 76) + 'px');
  addEventListener('resize', medirTopo); setTimeout(medirTopo, 300);
  addEventListener('hashchange', rotear);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.site && (location.hash === '' || location.hash === '#/' || /contratar|planos/.test(location.hash))) renovarSite(); });

  (async function iniciar() {
    $('#pc1').innerHTML = Ilustra.pata;
    try { S.site = prepararSite(await api('GET', '/publico/site')); siteEm = Date.now(); }
    catch (e) { $('#app').innerHTML = `<div class="manutencao">${Ilustra.cao}<h1>Não conseguimos carregar</h1><p>${esc(e.message)}</p><button class="bt" onclick="location.reload()">Tentar de novo</button></div>`; return; }
    aplicarTema(); aplicarAnimacoes(); montarMenu(); rotear();
    carregarParceiros().then(() => { montarMenu(); preencherAncora(); }).catch(() => {});   // (v5.7)
    try { if (!sessionStorage.getItem('pet_v')) { sessionStorage.setItem('pet_v', '1'); api('POST', '/publico/visita').catch(() => {}); } } catch (e) {}
    // (v5.2) veio por um QR de condomínio, pet shop ou flyer (?o=CODIGO): conta uma vez por aparelho e guarda para o cadastro
    try { const o = String(new URLSearchParams(location.search).get('o') || '').toUpperCase(); if (/^[A-Z0-9]{4,10}$/.test(o) && localStorage.getItem('pet_origem') !== o) { localStorage.setItem('pet_origem', o); api('POST', '/publico/origem', { codigo: o }).catch(() => {}); }
      // (v5.7) 🐾 leu o QR no balcão de um pet shop parceiro: quem tem conta ganha patinhas pela visita (guarda para depois de entrar)
      if (/^[A-Z0-9]{4,10}$/.test(o)) { localStorage.setItem('pet_visita_parc', JSON.stringify({ o, em: Date.now() })); visitaParceiro(); } } catch (e) {}
    if (S.token) carregarEu().catch(() => {});
  })();
})();
