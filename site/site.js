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
  const dataBR = (s) => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
  const hojeISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const somaDias = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const DSEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const HOR = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
  const ST_VIS = { agendada: 'Agendada', em_andamento: 'Acontecendo agora', feita: 'Feita', cancelada: 'Cancelada', falta: 'Não aconteceu' };
  const ST_PAG = { pendente: 'Aguardando pagamento', em_analise: 'Comprovante em análise', pago: 'Pago', cancelado: 'Cancelado' };
  const ST_CT = { aguardando_pagamento: 'Aguardando pagamento', ativo: 'Ativo', pausado: 'Pausado', concluido: 'Concluído', cancelado: 'Cancelado' };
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
  function lerFoto(arquivo, max = 1400) {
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
    document.title = `${m.nome || 'Pet sitter'} — ${m.slogan || 'cuidado com cães e gatos na casa deles'}`;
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
  function montarMenu() {
    const logado = !!S.token;
    const bol = (n) => (n ? `<i class="bolinha">${n > 9 ? '9+' : n}</i>` : '');
    const L = S.site.loja || {}; const loja = !!L.visivel; const nCar = S.carrinho.reduce((s, x) => s + x.qtd, 0);
    const lojaBt = loja ? `<a href="#/loja" class="loja-bt" id="loja-bt" aria-label="${esc(L.titulo || 'Lojinha')}${nCar ? ', ' + nCar + ' no carrinho' : ''}"><span class="lb-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></svg></span><span class="lb-txt">${esc(L.titulo || 'Lojinha')}</span>${nCar ? `<i class="lb-cont">${nCar}</i>` : ''}<i class="lb-estrela e1" aria-hidden="true">✦</i><i class="lb-estrela e2" aria-hidden="true">✦</i><i class="lb-estrela e3" aria-hidden="true">✦</i></a>` : '';
    const aparencia = (S.site.geral || {}).cliente_escolhe_aparencia !== false;
    const p = S.perfil || {};
    const links = logado ? `<a href="#/area">Minha área</a><a href="#/quem-somos">Quem somos</a><a href="#/" data-rolar="planos">Planos</a>`
      : `<a href="#/quem-somos">Quem somos</a><a href="#/" data-rolar="passos">Como funciona</a><a href="#/" data-rolar="planos">Planos</a><a href="#/" data-rolar="area-atendida">Bairros</a>`;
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
          <div class="conta-menu" id="conta-menu" role="menu"><a href="#/area" role="menuitem">🏡 Minha área</a><a href="#/area/patinhas" role="menuitem">🐾 Meu cashback</a>${loja ? '<a href="#/loja/pedidos" role="menuitem">🛍️ Meus pedidos</a>' : ''}<a href="#/area/dados" role="menuitem">👤 Meus dados</a>${aparencia ? '<button data-aparencia role="menuitem">🎨 Cores do site</button>' : ''}<button data-sair role="menuitem">↩ Sair</button></div></div>`
      : `<a class="entrar-link so-pc" href="#/entrar">Entrar</a><a class="bt pequeno so-pc" href="#/criar">Criar conta</a>`);
    const c = S.site.site.contato || {}; const m = S.site.site.marca || {};
    $('#rodape').innerHTML = `<div class="rodape-in"><div class="rodape-marca">${m.logo ? `<img src="${imgPub(m.logo)}" alt="" style="height:34px">` : logoDe(m)}<div><b style="font:700 22px var(--serif);color:var(--cacau)">${esc(m.nome)}</b><br>${esc(c.rodape || '')} · ${esc(c.cidade || '')}</div></div>
      <div style="display:flex;gap:16px;flex-wrap:wrap">${loja ? `<a href="#/loja">${esc(L.titulo || 'Lojinha')}</a>` : ''}<a href="#/quem-somos">Quem somos</a>${c.whatsapp ? `<a href="${zap('Olá! Vim pelo site.')}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${c.instagram ? `<a href="https://instagram.com/${esc(String(c.instagram).replace(/^@/, ''))}" target="_blank" rel="noopener">Instagram</a>` : ''}${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}<a href="#/termos">Termos e privacidade</a></div></div>`;
    let f = $('#zap-flut'); if (c.whatsapp && !f) { f = document.createElement('a'); f.id = 'zap-flut'; f.className = 'zap-flut'; f.target = '_blank'; f.rel = 'noopener'; f.setAttribute('aria-label', 'Falar no WhatsApp');
      f.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.7-1.2 2.2 2.2 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z"/></svg>';
      document.body.appendChild(f); }
    if (f) f.href = zap('Olá! Vim pelo site.');
  }
  // ------------------------------------------------ cashback (regras vêm do painel; o servidor é quem credita)
  const FID = () => (S.site && S.site.fidelidade && S.site.fidelidade.ativa ? S.site.fidelidade : null);
  const pctPlano = (id) => { const F = FID(); return F ? Number((F.cashback_planos || {})[id] || 0) : 0; };
  const bonusNivel = () => (S.nivel && S.nivel.atual ? Number(S.nivel.atual.bonus) || 0 : 0);
  function cashbackDe(valor, pct, bonus) { const F = FID(); if (!F || !pct) return null; const v = Number(F.valor_patinha) || 0.1; const pts = Math.floor(Number(valor || 0) * pct / 100 * (1 + (bonus || 0) / 100) / v + 1e-6); return { pts, reais: pts * v, pct }; }
  const chipCb = (pct) => (pct && FID() ? `<span class="cb-chip">🐾 ${String(pct).replace('.', ',')}% cashback</span>` : '');
  const zap = (t) => { const n = String((S.site.site.contato || {}).whatsapp || '').replace(/\D/g, ''); return 'https://wa.me/' + (n.length <= 11 ? '55' + n : n) + '?text=' + encodeURIComponent(t); };

  // ------------------------------------------------ quem cuida (por espécie)
  const cuidaDe = (e, esp) => e.especialidade === 'ambos' || (esp === 'cao' ? e.especialidade === 'caes' : e.especialidade === 'gatos');
  const bioDe = (e, esp) => (esp === 'cao' ? e.bio_caes : esp === 'gato' ? e.bio_gatos : null) || e.bio || '';
  // texto escuro em cor clara e texto branco em cor escura (sempre legível)
  const corSobre = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return '#2B1B12'; const n = parseInt(m[1], 16); const l = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const L = 0.2126 * l(n >> 16) + 0.7152 * l((n >> 8) & 255) + 0.0722 * l(n & 255); return (L + 0.05) / 0.0638 >= 1.05 / (L + 0.05) ? '#2B1B12' : '#FFFFFF'; };
  const avaEq = (e, tam) => e.foto ? `<img src="${imgPub(e.foto)}" alt="${esc(e.nome)}" style="width:${tam}px;height:${tam}px;border-radius:50%;object-fit:cover;flex:none">` : `<span style="width:${tam}px;height:${tam}px;border-radius:50%;background:${esc(e.cor || '#FFD45C')};display:flex;align-items:center;justify-content:center;font:700 ${Math.round(tam / 2.4)}px var(--serif);color:${corSobre(e.cor || '#FFD45C')};flex:none">${esc((e.nome || '?')[0])}</span>`;
  function quemCuida(esp, compacto) {
    const eq = (S.site.equipe || []).filter((e) => cuidaDe(e, esp)); if (!eq.length) return '';
    return `<div class="quem-cuida ${compacto ? 'compacto' : ''}">${eq.map((e) => `<div class="qc">${avaEq(e, compacto ? 44 : 56)}<div><b>${esc(e.nome.split(' ')[0])}</b> <small>${e.especialidade === 'ambos' ? 'cães e gatos' : e.especialidade === 'caes' ? 'cães' : 'gatos'}</small>${bioDe(e, esp) ? `<p>${esc(bioDe(e, esp))}</p>` : ''}</div></div>`).join('')}</div>`;
  }

  // quem cuida quando há cão e gato juntos: cada pessoa aparece uma vez, com a bio da espécie que ela cuida
  function quemCuidaVarios(esps) {
    if (esps.length === 1) return quemCuida(esps[0], true);
    const eq = (S.site.equipe || []).filter((e) => esps.some((x) => cuidaDe(e, x))); if (!eq.length) return '';
    return `<div class="quem-cuida compacto">${eq.map((e) => { const bios = esps.filter((x) => cuidaDe(e, x)).map((x) => bioDe(e, x)).filter(Boolean); const uniq = [...new Set(bios)];
      return `<div class="qc">${avaEq(e, 44)}<div><b>${esc(e.nome.split(' ')[0])}</b> <small>${e.especialidade === 'ambos' ? 'cães e gatos' : e.especialidade === 'caes' ? 'cães' : 'gatos'}</small>${uniq.map((b) => `<p>${esc(b)}</p>`).join('')}</div></div>`; }).join('')}</div>`;
  }
  // ------------------------------------------------ início
  function telaInicio() {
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
        <div class="acoes"><a class="bt laranja" href="${S.token ? '#/area/contratar' : '#/criar'}">${esc(S.token ? 'Montar o cuidado' : s.inicio.botao)}</a><a class="bt claro" href="#/" data-rolar="passos">${esc(s.inicio.botao2 || 'Como funciona')}</a></div>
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
    ${sec.casal !== false ? `<section class="sec revela"><div class="casal"><div class="casal-fotos">${eq.length ? eq.slice(0, 3).map(ava).join('') : (s.casal.foto ? `<img src="${imgPub(s.casal.foto)}" alt="">` : `<span style="background:#FFD45C">${Ilustra.pata}</span>`)}</div>
      <div><h2>${esc(s.casal.titulo)}</h2><p>${esc(s.casal.texto)}</p>${sec.quem_somos !== false ? '<p style="margin-top:10px"><a class="bt pequeno claro" href="#/quem-somos">Conheça a gente</a></p>' : ''}${eq.length ? `<div class="equipe-lista">${eq.map((e) => `<span title="${esc(e.bio || '')}">${esc(e.nome.split(' ')[0])} · ${e.especialidade === 'gatos' ? 'gatos' : e.especialidade === 'caes' ? 'cães' : 'cães e gatos'}</span>`).join('')}</div>${eq.filter((e) => e.bio).map((e) => `<p style="margin-top:8px;font-size:15px"><b>${esc(e.nome.split(' ')[0])}:</b> ${esc(e.bio)}</p>`).join('')}` : ''}</div></div></section>` : ''}
    ${sec.frases !== false && (s.frases || []).length ? `<section class="sec revela frases-sec" aria-label="Frases"><div class="frase-rot" id="frase-rot">${s.frases.map((f, i) => `<blockquote class="${i ? '' : 'on'}">“${esc(f)}”</blockquote>`).join('')}</div></section>` : ''}
    ${sec.numeros !== false && S.site.numeros && (S.site.numeros.visitas || 0) >= 10 ? `<section class="sec revela"><div class="titulo-sec"><h2>${esc((s.numeros || {}).titulo || '')}</h2></div><div class="numeros">
      ${[['visitas', 'visitas feitas'], ['pets', 'pets cuidados'], ['fotos', 'fotos enviadas aos tutores'], ['nota', 'nota dos clientes']].filter(([k]) => S.site.numeros[k]).map(([k, n]) => `<div class="numero"><b class="contar" data-alvo="${S.site.numeros[k]}">0</b><span>${n}</span></div>`).join('')}</div></section>` : ''}
    ${sec.passos !== false ? `<section class="sec revela" id="passos"><div class="titulo-sec"><h2>${esc(s.passos.titulo)}<em>${esc(s.passos.subtitulo)}</em></h2><a class="bt" href="${S.token ? '#/area/contratar' : '#/criar'}">Começar agora</a></div>
      <div class="passos">${(s.passos.itens || []).map((p) => `<div class="passo"><h3>${esc(p.titulo)}</h3><p>${esc(p.texto)}</p></div>`).join('')}</div></section>` : ''}
    ${sec.dia !== false && s.dia ? `<section class="sec revela"><div class="titulo-sec"><h2>${esc(s.dia.titulo)}<em>${esc(s.dia.subtitulo)}</em></h2></div>
      <div class="linha-tempo">${(s.dia.itens || []).map((m) => `<div class="momento"><small>${esc(m.hora)}</small><h3>${esc(m.titulo)}</h3><p>${esc(m.texto)}</p></div>`).join('')}</div></section>` : ''}
    ${sec.especies !== false ? `<section class="sec revela"><div class="especies">
      ${['gatos', 'caes'].map((k) => { const e = s[k]; const eq = (S.site.equipe || []).filter((x) => cuidaDe(x, k === 'gatos' ? 'gato' : 'cao')); return `<article class="esp ${k} ${e.foto ? 'tem-foto' : ''}"><div class="esp-img">${e.foto ? `<img src="${imgPub(e.foto)}" alt="">` : (k === 'gatos' ? Ilustra.gato : Ilustra.cao)}</div><div><small>${esc(e.selo).toUpperCase()}</small><h3>${esc(e.titulo)}</h3><p>${esc(e.texto)}</p>${eq.length ? `<div class="esp-equipe">${eq.map((x) => `<span>${avaEq(x, 30)}${esc(x.nome.split(' ')[0])}</span>`).join('')}<a href="#/quem-somos">Quem cuida →</a></div>` : ''}</div></article>`; }).join('')}
    </div></section>` : ''}
    ${sec.acompanhe !== false ? `<section class="sec revela"><div class="acomp"><div><span class="selo">${esc(s.acompanhe.selo)}</span><div class="titulo-sec" style="margin:14px 0 0"><h2>${esc(s.acompanhe.titulo)}<em>${esc(s.acompanhe.subtitulo)}</em></h2></div>
      <ul>${(s.acompanhe.itens || []).map((it, i) => `<li><i aria-hidden="true">${['🕘', '📸', '🗓️'][i % 3]}</i><div><b>${esc(it.titulo)}</b><span>${esc(it.texto)}</span></div></li>`).join('')}</ul></div>
      <div class="celular" aria-hidden="true"><div class="celular-tela"><div class="cel-topo"><span>9:41</span><span>●●●</span></div>
        <div class="cel-card"><div class="linha"><div class="cel-ava">${Ilustra.cao}</div><div><b>Chegou na casa</b><br><small>09:02 · check-in</small></div></div></div>
        <div class="cel-card"><b>Relatório de hoje</b><div class="cel-fotos"><div>${Ilustra.cao}</div><div>${Ilustra.gato}</div><div>${Ilustra.cao}</div></div><small>Comeu tudo · passeio 30 min · feliz</small></div>
        <div class="cel-card"><b>Presença</b><div class="cel-pres">${Array.from({ length: 21 }, (_, i) => `<i class="${i < 12 ? 'f' : i === 12 ? 'h' : ''}"></i>`).join('')}</div></div>
      </div></div></div></section>` : ''}
    ${sec.planos !== false && planos.length ? `<section class="sec revela" id="planos"><div class="titulo-sec"><div><h2>${esc(s.planos_chamada.titulo)}</h2><p class="sub-sec">${esc(s.planos_chamada.texto)}</p></div></div>
      <div class="planos-prev">${planos.map((p) => `<div class="plano-p ${p.id === 'elite' ? 'elite' : ''}">${p.destaque ? `<span class="dest">${esc(p.destaque)}</span>` : ''}<div class="faixa-plano" style="background:${esc(p.cor || '#FFD45C')}"></div><h3>${esc(p.nome)}</h3><div class="cham">${esc(p.chamada || '')}</div><ul>${(p.itens || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>${chipCb(pctPlano(p.id))}</div>`).join('')}</div>${FID() && (FID().niveis || []).length > 1 ? `<div class="niveis-faixa">${FID().niveis.map((n) => `<div class="nv-item" style="--nv:${esc(n.cor || '#C98B5B')}"><i></i><b>${esc(n.nome)}</b><small>${n.pedidos ? `a partir de ${n.pedidos} pedidos` : 'ao criar a conta'}${n.bonus ? ` · +${n.bonus}% de cashback` : ''}</small></div>`).join('')}</div>` : ''}
      <p style="margin-top:18px"><a class="bt" href="${S.token ? '#/area/contratar' : '#/criar'}">Ver o valor para o meu pet</a></p></section>` : ''}
    ${sec.loja !== false && S.site.loja && S.site.loja.visivel && S.site.loja.vitrine.length ? `<section class="sec revela"><div class="titulo-sec"><div><h2>${esc((s.loja_chamada || {}).titulo || S.site.loja.titulo)}</h2><p class="sub-sec">${esc((s.loja_chamada || {}).texto || S.site.loja.subtitulo)}</p></div><a class="bt" href="#/loja">Ver a lojinha</a></div>
      <div class="vitrine2 vitrine-home">${S.site.loja.vitrine.slice(0, 4).map((p, i) => cardProduto({ cashback: FID() }, p, i)).join('')}</div></section>` : ''}
    ${S.site.fidelidade && S.site.fidelidade.ativa ? `<section class="sec revela"><div class="patinhas-card" style="display:grid;grid-template-columns:auto 1fr auto"><span style="font-size:42px">🐾</span><div><b style="font:700 24px var(--serif)">Cashback em ${esc(S.site.fidelidade.nome)} em todo cuidado</b><div>${(() => { const F = S.site.fidelidade; const pcts = Object.values(F.cashback_planos || {}).map(Number).filter((x) => x > 0); const mx = pcts.length ? Math.max(...pcts) : 0; const v = Number(F.valor_patinha) || 0.1;
      return [mx ? `até ${String(mx).replace('.', ',')}% de volta em cada pagamento` : '', (F.niveis || []).length > 1 ? `suba de nível e ganhe mais` : '', F.bonus_indicacao ? `indique um amigo e ganhe ${brl0(F.bonus_indicacao * v)}` : ''].filter(Boolean).join(' · '); })()}</div></div><a class="bt" href="${S.token ? '#/area/patinhas' : '#/criar'}">${S.token ? 'Ver meu cashback' : 'Quero participar'}</a></div></section>` : ''}
    ${sec.depoimentos !== false && depo.length ? `<section class="sec revela"><div class="titulo-sec"><h2>${esc(s.depoimentos_titulo)}</h2></div><div class="depo">${depo.map((d) => `<figure><div class="estrelas" aria-label="${d.nota} de 5">${'★'.repeat(d.nota)}${'☆'.repeat(5 - d.nota)}</div><blockquote>${esc(d.texto)}</blockquote><figcaption>${esc(d.nome)}${d.pets ? ', com ' + esc(d.pets) : ''}</figcaption></figure>`).join('')}</div></section>` : ''}
    <section class="sec revela" id="area-atendida"><div class="area-sec"><div><h2>Onde a gente atende</h2><p>Começamos por estes bairros de São Paulo e vamos crescer aos poucos. Não achou o seu? Deixe o contato que avisamos quando chegar aí.</p>
      ${Object.entries(zonas).map(([z, l]) => `<div class="zona"><b>${esc(z.toUpperCase())}</b><div class="chips">${l.map((n) => `<span>${esc(n)}</span>`).join('')}</div></div>`).join('') || '<p>Em breve.</p>'}</div>
      <form class="cep-box" id="form-cep"><h3>A gente atende você?</h3><label class="campo"><span>Seu CEP</span><div class="cep-linha"><input type="text" inputmode="numeric" id="cep-teste" placeholder="00000-000" maxlength="9" autocomplete="postal-code"><button class="bt" type="submit">Ver</button></div></label><div class="resp-cep" id="resp-cep" aria-live="polite"></div><div id="espera-box"></div></form></div></section>
    ${sec.faq !== false && (s.faq || []).length ? `<section class="sec revela faq"><div class="titulo-sec"><h2>Perguntas frequentes</h2></div>${s.faq.map((f) => `<details><summary>${esc(f.pergunta)}</summary><p>${esc(f.resposta)}</p></details>`).join('')}</section>` : ''}`;
  }
  function ligarInicio() {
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
          <label class="campo"><span>Crie uma senha</span><input type="password" id="c-senha" autocomplete="new-password" minlength="6" required><small>Pelo menos 6 letras ou números.</small></label>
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
        const j = modo === 'criar' ? await api('POST', '/cliente/cadastro', { nome: $('#c-nome').value, contato: $('#c-contato').value, senha: $('#c-senha').value, aceite: $('#c-aceite').checked, indicacao: $('#c-ind').value })
          : await api('POST', '/cliente/entrar', { login: $('#e-login').value, senha: $('#e-senha').value });
        guardarToken(j.token); S.perfil = j.perfil;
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
  async function carregarEu() { const j = await api('GET', '/cliente/eu'); const antes = preferencia('tema'); S.perfil = j.perfil; if (preferencia('tema') !== antes) aplicarTema(); S.pets = j.pets; S.cont = { msgs: j.mensagens_nao_lidas, avisos: j.avisos_nao_lidos, pag: j.pagamentos_pendentes }; montarMenu();
    if (FID() && (!S.nivelEm || Date.now() - S.nivelEm > 60000)) { try { S.fidCli = await api('GET', '/cliente/patinhas'); S.nivel = S.fidCli.nivel; S.nivelEm = Date.now(); } catch (e) {} }
    return j; }
  const ABAS = [['', 'Início', '🏡'], ['pets', 'Meus pets', '🐾'], ['contratar', 'Contratar', '🗓️'], ['visitas', 'Visitas', '🕘'], ['relatorios', 'Relatórios', '📸'], ['patinhas', 'Cashback', '🐾'], ['pagamentos', 'Pagamentos', '💳'], ['conversa', 'Conversa', '💬'], ['dados', 'Meus dados', '👤']];
  const DICAS = {
    '': 'Aqui fica o resumo: a próxima visita, os seus pets e o que está pendente.',
    pets: 'Toque no pet para ver o passaporte, a lista de presença, as vacinas e as fotos das visitas.',
    contratar: 'Escolha os pets, o plano e o começo. O valor aparece na hora; você paga com Pix e o cuidado é confirmado.',
    visitas: 'As próximas visitas marcadas. Precisa remarcar? Fale com a gente pela Conversa.',
    relatorios: 'Depois de cada visita chega aqui o relatório: fotos, o que comeu, passeio, checklist e recado.',
    patinhas: 'Todo cuidado e toda compra devolvem patinhas de cashback. Use para pagar parte das compras na lojinha. Quanto mais pedidos, maior o seu nível.',
    pagamentos: 'Suas cobranças. As pendentes têm o Pix pronto; depois de pagar, envie o comprovante.',
    conversa: 'Fale direto com quem cuida do seu pet: dúvidas, recados para a visita, fotos.',
    dados: 'Seus dados, o endereço onde o pet fica, contato de emergência, aparência do site e senha.'
  };
  function moldura(atual, corpo) {
    const p = S.perfil || {}; const lateral = preferencia('layout') === 'lateral';
    const bol = { conversa: S.cont.msgs, pagamentos: S.cont.pag };
    const abas = ABAS.filter(([k]) => k !== 'patinhas' || (S.site.fidelidade && S.site.fidelidade.ativa));
    const GRUPOS = [['Cuidado', ['', 'contratar', 'visitas', 'relatorios']], ['Pets', ['pets']], ['Benefícios', ['patinhas']], ['Conta', ['pagamentos', 'conversa', 'dados']]];
    const lk = ([k, n, i]) => `<a href="#/area${k ? '/' + k : ''}" class="${k === atual ? 'ativa' : ''}"><span class="ab-ico" aria-hidden="true">${i}</span><span>${n}</span>${bol[k] ? `<i class="bolinha">${bol[k]}</i>` : ''}</a>`;
    const links = lateral ? GRUPOS.map(([g, ks]) => { const it = abas.filter(([k]) => ks.includes(k)); return it.length ? `<div class="grupo-lado"><small>${g}</small>${it.map(lk).join('')}</div>` : ''; }).join('') : abas.map(lk).join('');
    const dica = DICAS[atual] ? `<div class="dica">${Ilustra.pata}<span>${esc(DICAS[atual])}</span></div>` : '';
    const aviso = p.senha_provisoria ? '<a class="bt pequeno mel" href="#/area/dados">Troque a senha provisória</a>' : '';
    const nv = S.nivel && S.nivel.atual && FID() ? `<a class="nivel-mini" href="#/area/patinhas" style="--nv:${esc(S.nivel.atual.cor || '#C98B5B')}"><i></i>${esc(S.nivel.atual.nome)}</a>` : '';
    if (lateral) return `<div class="area lateral" id="area"><aside class="area-lado" aria-label="Minha área"><div class="ola"><small style="color:var(--texto2)">Olá,</small><b>${esc((p.nome || '').split(' ')[0])}</b>${nv}</div>${links}</aside>
      <div><div class="area-topo"><button class="bt pequeno claro abrir-menu-area" data-menu-area>☰ Menu</button>${aviso}</div>${dica}<div id="area-corpo" class="entra">${corpo}</div></div></div>`;
    return `<div class="area"><div class="area-topo"><h1>Olá, ${esc((p.nome || '').split(' ')[0])}!</h1>${nv}${aviso}</div>
      <nav class="area-abas" aria-label="Minha área">${links}</nav>${dica}<div id="area-corpo" class="entra">${corpo}</div></div>`;
  }
  const fotoPet = (p, cls) => p.foto ? `<img src="${img(p.foto)}" alt="${esc(p.nome)}">` : (p.especie === 'gato' ? Ilustra.gato : Ilustra.cao);

  // cartão de fidelidade (estilo cartão de milhas): nível, saldo em reais e quanto falta para o próximo
  function cartaoFidelidade(F, link) {
    const nv = F.nivel || {}; const at = nv.atual || { nome: 'Bronze', cor: '#C98B5B', bonus: 0 }; const px = nv.proximo; const base = Number(at.pedidos || 0);
    const prog = px ? Math.min(100, Math.round((nv.pedidos - base) / Math.max(1, Number(px.pedidos) - base) * 100)) : 100;
    const tag = link ? 'a' : 'div';
    return `<${tag} class="cartao-fid" ${link ? 'href="#/area/patinhas"' : ''} style="--nv:${esc(at.cor || '#C98B5B')}"><div class="cf-brilho" aria-hidden="true"></div>
      <div class="cf-topo"><span class="cf-marca">${S.site.site.marca.logo ? `<img src="${imgPub(S.site.site.marca.logo)}" alt="" style="height:28px;border-radius:8px">` : logoDe(S.site.site.marca)}<b>${esc(S.site.site.marca.nome || '')}</b></span><span class="cf-nivel">${esc(at.nome)}${at.bonus ? ` · +${at.bonus}%` : ''}</span></div>
      <div class="cf-saldo"><small>Seu cashback</small><b class="contar" data-alvo="${Number(F.saldo_reais || 0).toFixed(2)}" data-brl="1">${brl(F.saldo_reais || 0)}</b><span>${F.saldo} ${esc(F.nome)}</span></div>
      <div class="cf-prog"><div class="barra"><i style="width:0" data-largura="${prog}"></i></div><small>${px ? `Faltam <b>${nv.faltam}</b> pedido${nv.faltam > 1 ? 's' : ''} pagos para <b>${esc(px.nome)}</b>${px.bonus ? ` (+${px.bonus}% de cashback)` : ''}` : 'Você está no nível mais alto. 💎'}</small></div></${tag}>`;
  }
  async function areaInicio(el) {
    const [vis, cts, pts] = await Promise.all([api('GET', `/cliente/visitas?de=${hojeISO()}&ate=${somaDias(hojeISO(), 30)}`), api('GET', '/cliente/contratos'), S.site.fidelidade && S.site.fidelidade.ativa ? api('GET', '/cliente/patinhas').catch(() => null) : null]);
    const p = S.perfil, alertas = [];
    if (!p.rua || !p.bairro) alertas.push(`<div class="alerta"><span>📍 Complete o endereço onde o pet fica.</span><a class="bt pequeno" href="#/area/dados">Completar</a></div>`);
    if (!S.pets.length) alertas.push(`<div class="alerta"><span>🐾 Cadastre o seu pet para montar o cuidado.</span><a class="bt pequeno" href="#/area/pet/novo">Cadastrar pet</a></div>`);
    if (S.cont.pag) alertas.push(`<div class="alerta"><span>💳 Você tem ${S.cont.pag} pagamento${S.cont.pag > 1 ? 's' : ''} aguardando.</span><a class="bt pequeno" href="#/area/pagamentos">Pagar</a></div>`);
    if (p.atendido === false) alertas.push(`<div class="alerta suave"><span>Ainda não atendemos ${esc(p.distrito || p.bairro)}. A gente te avisa quando chegar aí.</span></div>`);
    const agora = vis.find((v) => v.status === 'em_andamento');
    const prox = vis.filter((v) => v.status === 'agendada');
    const ativos = cts.filter((c) => ['ativo', 'aguardando_pagamento', 'pausado'].includes(c.status));
    const nomes = S.pets.map((x) => x.nome).join(' e ');
    let heroi = '';
    if (prox[0]) { const v = prox[0]; const dias = Math.round((new Date(v.data + 'T12:00:00') - new Date(hojeISO() + 'T12:00:00')) / 86400000); const d = new Date(v.data + 'T12:00:00');
      heroi = `<div class="prox"><div><small>PRÓXIMA VISITA</small><h2>${DSEM[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}</h2><div style="color:#E6D2BC">${esc(HOR[v.horario] || '')}${v.cuidador ? ' · com ' + esc(v.cuidador.split(' ')[0]) : ''}${nomes ? ' · ' + esc(nomes) : ''}</div></div>
        <div class="contagem"><b>${dias <= 0 ? 'Hoje' : dias}</b><small>${dias <= 0 ? '' : dias === 1 ? 'dia' : 'dias'}</small></div></div>`; }
    const F = pts && pts.ativa ? pts : null; if (F) { S.fidCli = F; S.nivel = F.nivel; S.nivelEm = Date.now(); }
    el.innerHTML = alertas.join('') + (agora ? `<div class="ao-vivo"><i></i><span>Visita acontecendo agora${agora.cuidador ? ': ' + esc(agora.cuidador.split(' ')[0]) + ' está com ' + esc(nomes || 'o seu pet') : ''}. O relatório chega quando terminar.</span></div>` : '') + heroi
      + (F ? cartaoFidelidade(F, true) : '')
      + (F && S.site.loja && S.site.loja.visivel && F.saldo_reais > 0 ? `<a class="usa-cb" href="#/loja"><span>🛍️ Você tem <b>${brl(F.saldo_reais)}</b> de cashback para usar na ${esc(S.site.loja.titulo || 'lojinha')}.</span><b>Ver produtos</b></a>` : '')
      + `<div class="cartao"><h2>Meus pets</h2><div class="lista-pets">${S.pets.map(cardPet).join('')}<a class="pet-novo" href="#/area/pet/novo">${Ilustra.pata}<span>Cadastrar pet</span></a></div></div>
      <div class="cartao"><h2>Próximas visitas</h2>${prox.length ? prox.slice(0, 5).map(linhaVisita).join('') : `<div class="vazio"><p>Nenhuma visita marcada.</p>${S.pets.length ? '<a class="bt laranja" href="#/area/contratar">Montar o cuidado</a>' : ''}</div>`}</div>
      ${ativos.length ? `<div class="cartao"><h2>Cuidados contratados</h2>${ativos.map((c) => { const cb = cashbackDe(c.valor_total, pctPlano(c.plano), bonusNivel()); return `<div class="visita"><div class="dia"><b>${c.visitas_total}</b><small>visitas</small></div><div><b>${esc(nomePlano(c.plano))}</b> · ${esc(nomeRec(c.recorrencia))}<br><small>Desde ${dataBR(c.inicio)} · ${c.feitas}/${c.total_agendadas} feitas · ${brl(c.valor_total)}</small>${cb && cb.pts ? `<br><small class="cb-linha">🐾 Rende ${cb.pts} ${esc(FID().nome)} (${brl(cb.reais)}) de cashback ${c.recorrencia === 'avulso' ? '' : 'a cada mês pago'}</small>` : ''}</div><span class="st ${c.status === 'aguardando_pagamento' ? 'pendente' : ''}">${ST_CT[c.status]}</span></div>`; }).join('')}</div>` : ''}`;
    $$('.contar', el).forEach(contar); setTimeout(() => $$('[data-largura]', el).forEach((i) => { i.style.width = i.dataset.largura + '%'; }), 80);
  }
  const nomePlano = (id) => id === 'passeio' ? ((S.site.planos.passeio || {}).nome || 'Só passeio') : ((S.site.planos.planos || []).find((p) => p.id === id) || { nome: id }).nome;
  const nomeRec = (id) => ((S.site.planos.recorrencias || []).find((p) => p.id === id) || { nome: id }).nome;
  function linhaVisita(v) {
    const d = new Date(v.data + 'T12:00:00');
    return `<div class="visita"><div class="dia"><small>${DSEM[d.getDay()]}</small><b>${d.getDate()}</b><small>${MESES[d.getMonth()].slice(0, 3)}</small></div>
      <div><b>${esc(HOR[v.horario] || v.horario)}${v.tipo === 'apresentacao' ? ' · visita de apresentação' : v.tipo === 'segunda' ? ' · 2ª visita' : v.tipo === 'passeio' ? ' · 🦮 passeio' : ''}</b><br><small>${v.cuidador ? 'Com ' + esc(v.cuidador.split(' ')[0]) : 'Cuidador a confirmar'}</small></div>
      <span class="st ${v.status}">${ST_VIS[v.status] || v.status}</span></div>`;
  }
  const cardPet = (p) => `<a class="pet-card" href="#/area/pet/${p.id}"><div class="foto ${p.especie}">${fotoPet(p)}</div><div class="inf"><b>${esc(p.nome)}</b><small>${p.especie === 'gato' ? 'Gato' : 'Cão'}${p.raca ? ' · ' + esc(p.raca) : ''}</small></div></a>`;

  async function areaPets(el) {
    el.innerHTML = `<div class="cartao"><h2>Meus pets</h2><div class="lista-pets">${S.pets.map(cardPet).join('')}<a class="pet-novo" href="#/area/pet/novo">${Ilustra.pata}<span>Cadastrar pet</span></a></div></div>`;
  }

  // passaporte (carteirinha) + formulário do pet
  async function areaPet(el, id) {
    const p = id === 'novo' ? { especie: 'cao', personalidade: [], docs: [] } : S.pets.find((x) => String(x.id) === String(id));
    if (!p) { el.innerHTML = '<div class="vazio">Pet não encontrado.</div>'; return; }
    let pass = '';
    if (p.id) {
      const vis = await api('GET', `/cliente/visitas?de=${somaDias(hojeISO(), -27)}&ate=${somaDias(hojeISO(), 7)}`);
      const feitas = new Set(vis.filter((v) => v.status === 'feita').map((v) => v.data)); const agend = new Set(vis.filter((v) => v.status === 'agendada').map((v) => v.data));
      const ini = somaDias(hojeISO(), -27); const dias = []; for (let i = 0; i < 35; i++) { const d = somaDias(ini, i); dias.push(`<div class="${feitas.has(d) ? 'f' : agend.has(d) ? 'a' : ''}" title="${dataBR(d)}">${Number(d.slice(8))}</div>`); }
      const cts = await api('GET', '/cliente/contratos'); const elite = cts.some((c) => c.plano === 'elite' && c.status === 'ativo' && (c.pets || []).map(String).includes(String(p.id)));
      const idade = p.nascimento ? esc(p.nascimento) : '—';
      pass = `<div class="passaporte ${elite ? 'elite' : ''}"><div class="pp-foto">${fotoPet(p)}</div><div><small>PASSAPORTE ${esc((S.site.site.marca.nome || '').toUpperCase())}${elite ? ' · ELITE' : ''}</small><h3>${esc(p.nome)}</h3>
        <div class="pp-dados"><div><span>Espécie</span>${p.especie === 'gato' ? 'Gato' : 'Cão'}</div><div><span>Raça</span>${esc(p.raca || '—')}</div><div><span>Idade</span>${idade}</div><div><span>Vacinas</span>${esc(p.vacinas || '—')}</div><div><span>Castrado</span>${({ sim: 'Sim', nao: 'Não', nao_sei: '?' })[p.castrado] || '—'}</div><div><span>Peso</span>${p.peso ? esc(String(p.peso).replace('.', ',')) + ' kg' : '—'}</div></div>
        ${(p.personalidade || []).length ? `<div class="tags" style="margin-top:10px">${p.personalidade.map((t) => `<span style="background:#3D2A1E;color:#FFF7EC">${esc(t)}</span>`).join('')}</div>` : ''}</div><div class="pp-pata" aria-hidden="true">${Ilustra.pata}</div></div>
        <div class="cartao" style="margin-top:14px"><h3>Lista de presença</h3><p style="margin:4px 0 0;color:var(--texto2);font-size:14px">Últimas 4 semanas e a próxima. Escuro: visita feita · amarelo: marcada.</p><div class="presenca">${dias.join('')}</div></div>
        <div class="cartao"><h3>💉 Vacinas</h3><p style="margin:4px 0 8px;color:var(--texto2);font-size:14px">Cadastre a data da próxima dose: a gente te avisa uma semana antes.</p><div id="vacinas">${carregando()}</div>
          <form id="form-vac" class="grade g3" style="margin-top:10px"><label class="campo"><span>Vacina</span><input type="text" name="nome" placeholder="Ex.: V10, antirrábica" required></label><label class="campo"><span>Tomou em</span><input type="date" name="data"></label><label class="campo"><span>Próxima dose</span><input type="date" name="proxima"></label><button class="bt pequeno claro" style="grid-column:1/-1;justify-self:start">+ Adicionar vacina</button></form></div>
        <div class="cartao"><h3>📸 Fotos das visitas</h3><div id="galeria">${carregando()}</div></div>`;
    }
    const v = (k) => esc(p[k] == null ? '' : p[k]);
    const sel = (k, val) => (p[k] === val ? 'selected' : '');
    el.innerHTML = pass + `<form class="cartao" id="form-pet" style="margin-top:14px" novalidate><h2>${p.id ? 'Perfil de ' + esc(p.nome) : 'Agora, a estrela da casa.'}</h2>
      <p style="margin:-4px 0 16px;color:var(--texto2)">A conta é sua, mas o perfil é todo dele. Quanto mais a gente souber, melhor o cuidado. Só o nome é obrigatório.</p>
      <div class="grade">
        <div class="campo"><span>É cão ou gato?</span><div class="opcoes"><label class="opcao"><input type="radio" name="especie" value="cao" ${p.especie !== 'gato' ? 'checked' : ''}><span>🐶 Cão</span></label><label class="opcao"><input type="radio" name="especie" value="gato" ${p.especie === 'gato' ? 'checked' : ''}><span>🐱 Gato</span></label></div></div>
        <div class="campo"><span>Foto do pet</span><div style="display:flex;gap:12px;align-items:center"><div id="pet-foto-pv" style="width:84px;height:84px;border-radius:18px;overflow:hidden;background:var(--mel);flex:none">${fotoPet(p)}</div><label class="bt claro pequeno" style="position:relative">Escolher foto<input type="file" accept="image/*" id="pet-foto" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div></div>
        <div class="grade g2"><label class="campo"><span>Nome do pet *</span><input type="text" name="nome" value="${v('nome')}" maxlength="60" required></label><label class="campo"><span>Raça</span><input type="text" name="raca" value="${v('raca')}" placeholder="Ex.: vira-lata, golden, siamês"></label></div>
        <div class="grade g4"><label class="campo"><span>Idade</span><input type="text" name="nascimento" value="${v('nascimento')}" placeholder="Ex.: 3 anos"></label><label class="campo"><span>Peso (kg)</span><input type="text" inputmode="decimal" name="peso" value="${p.peso ? esc(String(p.peso).replace('.', ',')) : ''}"></label>
          <label class="campo"><span>Sexo</span><select name="sexo"><option value="">—</option><option value="macho" ${sel('sexo', 'macho')}>Macho</option><option value="femea" ${sel('sexo', 'femea')}>Fêmea</option></select></label>
          <label class="campo"><span>Porte</span><select name="porte"><option value="">—</option>${['mini', 'pequeno', 'medio', 'grande', 'gigante'].map((x) => `<option value="${x}" ${sel('porte', x)}>${{ mini: 'Mini', pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande', gigante: 'Gigante' }[x]}</option>`).join('')}</select></label></div>
        <label class="campo"><span>Data de nascimento <small>(opcional — no aniversário ele ganha patinhas 🎂)</small></span><input type="date" name="aniversario" value="${esc(String(p.aniversario || '').slice(0, 10))}" max="${hojeISO()}"></label>
        <div class="grade g2"><label class="campo"><span>Castrado?</span><select name="castrado"><option value="">—</option><option value="sim" ${sel('castrado', 'sim')}>Sim</option><option value="nao" ${sel('castrado', 'nao')}>Não</option><option value="nao_sei" ${sel('castrado', 'nao_sei')}>Não sei</option></select></label>
          <label class="campo"><span>Já mordeu alguém?</span><select name="mordeu"><option value="">—</option><option value="nunca" ${sel('mordeu', 'nunca')}>Nunca</option><option value="ja_mordeu" ${sel('mordeu', 'ja_mordeu')}>Já mordeu</option><option value="nao_sei" ${sel('mordeu', 'nao_sei')}>Não sei</option></select></label></div>
        <div class="campo"><span>Personalidade <small>(toque em tudo que combina)</small></span><div class="opcoes">${PERSONALIDADE.map((t) => `<label class="opcao"><input type="checkbox" name="personalidade" value="${esc(t)}" ${(p.personalidade || []).includes(t) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></div>
        <label class="campo"><span>Conte como ele é</span><textarea name="comportamento" placeholder="Manias, medos, do que gosta…">${v('comportamento')}</textarea></label>
        <h3 style="margin-top:8px">Rotina e saúde</h3>
        <div class="grade g2"><label class="campo"><span>Ração e quantidade</span><input type="text" name="racao" value="${v('racao')}"></label><label class="campo"><span>Horários das refeições</span><input type="text" name="refeicoes" value="${v('refeicoes')}" placeholder="Ex.: 8h e 18h"></label>
          <label class="campo"><span>Vacinas em dia?</span><input type="text" name="vacinas" value="${v('vacinas')}" placeholder="Ex.: sim, V10 e raiva em 2026"></label><label class="campo"><span>Remédios e horários</span><input type="text" name="remedios" value="${v('remedios')}"></label>
          <label class="campo"><span>Alergias</span><input type="text" name="alergias" value="${v('alergias')}"></label><label class="campo"><span>Veterinário de confiança</span><input type="text" name="veterinario" value="${v('veterinario')}" placeholder="Nome e telefone"></label>
          <label class="campo"><span>Limite para emergência (R$)</span><input type="text" inputmode="decimal" name="limite_emergencia" value="${p.limite_emergencia ? esc(String(p.limite_emergencia).replace('.', ',')) : ''}"></label></div>
        <h3 style="margin-top:8px">Documentos <small style="font:400 14px var(--sans);color:var(--texto2)">(opcional)</small></h3>
        <div class="grade g2"><label class="campo"><span>RG animal / registro</span><input type="text" name="rg_animal" value="${v('rg_animal')}"></label><label class="campo"><span>Microchip</span><input type="text" name="microchip" value="${v('microchip')}"></label></div>
        <div class="campo"><span>Pedigree, carteira de vacinação…</span><div id="docs-lista" class="tags">${(p.docs || []).map((d) => `<span data-doc="${d.id}">📄 ${esc(d.nome)} <button type="button" class="bt-link" data-tirar-doc="${d.id}" aria-label="Tirar">✕</button></span>`).join('')}</div><label class="bt claro pequeno" style="position:relative;align-self:flex-start">+ Enviar documento<input type="file" accept="image/*,application/pdf" id="pet-doc" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>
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
    const tirar = $('#pet-tirar'); if (tirar) tirar.onclick = async () => { if (!confirm(`Tirar ${p.nome} da sua conta?`)) return; try { await api('DELETE', '/cliente/pets/' + p.id); await carregarEu(); location.hash = '#/area/pets'; } catch (e) { toast(e.message, 5000); } };
  }

  // ------------------------------------------------ contratar
  async function areaContratar(el) {
    if (!S.pets.length) { el.innerHTML = `<div class="cartao vazio">${Ilustra.cao}<p>Primeiro cadastre o seu pet.</p><a class="bt laranja" href="#/area/pet/novo">Cadastrar pet</a></div>`; return; }
    const P = S.site.planos; const planos = P.planos || [];
    const min = somaDias(hojeISO(), Number(P.antecedencia_dias || 0));
    const E = { pets: S.pets.map((p) => p.id), plano: (planos.find((p) => p.destaque) || planos[0]).id, recorrencia: 'avulso', horario: (P.horarios[0] || {}).id, inicio: min, dias: [1, 3, 5], segunda: false, mes: min.slice(0, 7) };
    const precos = P.precos; const PS = P.passeio || {}; E.tipo = 'visitas'; E.duracao = ((PS.duracoes || [])[0] || {}).min; E.pacote = ((PS.pacotes || [])[1] || (PS.pacotes || [])[0] || {}).id;
    const temCao = () => S.pets.some((p) => E.pets.includes(p.id) && p.especie === 'cao');
    const PASSEIO = () => { const d = (PS.duracoes || []).find((x) => Number(x.min) === Number(E.duracao)) || (PS.duracoes || [])[0] || { min: 30, preco: 0 }; const k = (PS.pacotes || []).find((x) => x.id === E.pacote) || (PS.pacotes || [])[0] || { passeios: 1, desconto: 0, nome: '' };
      return { id: 'passeio', nome: `${PS.nome || 'Só passeio'} · ${d.min} min`, por_semana: Number(k.passeios) > 1, visitas: Number(k.passeios), pacote: k, dur: d, itens: [] }; };
    function calcLocal(pl) {
      if (pl.id === 'passeio') { const pets = S.pets.filter((p) => E.pets.includes(p.id)); if (!pets.length || pets.some((p) => p.especie !== 'cao')) return null;
        const pv = Math.round(Number(pl.dur.preco) * (1 - Number(pl.pacote.desconto || 0) / 100) * 100) / 100; const N = pl.visitas; const extra = Math.max(0, pets.length - 1) * precos.pet_adicional * N;
        return { N, pv, bruto: pv * N, desc: 0, extra, seg: 0, total: pv * N + extra }; }
      const pets = S.pets.filter((p) => E.pets.includes(p.id)); if (!pets.length) return null;
      const base = pets.some((p) => p.especie === 'cao') ? precos.visita_cao : precos.visita_gato; const rec = P.recorrencias.find((r) => r.id === E.recorrencia) || { desconto: 0 };
      const N = pl.por_semana ? (E.recorrencia === 'avulso' ? pl.visitas : (pl.visitas_mes || pl.visitas * 4)) : pl.visitas;
      const pv = Math.round(base * (1 - (pl.desconto || 0) / 100)); const bruto = pv * N; const desc = bruto * (rec.desconto || 0) / 100;
      const extra = Math.max(0, pets.length - 1) * precos.pet_adicional * N; const seg = E.segunda ? precos.segunda_visita * N : 0;
      return { N, pv, bruto, desc, extra, seg, total: bruto - desc + extra + seg, porVisita: pv * (1 - (rec.desconto || 0) / 100) };
    }
    function datas(pl, N) { const out = []; if (pl.por_semana) { for (let i = 0; out.length < N && i < 400; i++) { const d = somaDias(E.inicio, i); if (E.dias.includes(new Date(d + 'T12:00:00Z').getUTCDay())) out.push(d); } } else for (let i = 0; i < N; i++) out.push(somaDias(E.inicio, i)); return out; }
    function desenhar() {
      if (E.tipo === 'passeio' && !temCao()) E.tipo = 'visitas';
      const pl = E.tipo === 'passeio' ? PASSEIO() : (planos.find((p) => p.id === E.plano) || planos[0]); const c = calcLocal(pl); const ds = c ? datas(pl, c.N) : [];
      const rec = E.tipo === 'passeio' ? { nome: pl.pacote.nome, desconto: 0 } : P.recorrencias.find((r) => r.id === E.recorrencia);
      const petsSel = S.pets.filter((p) => E.pets.includes(p.id)); const esps = [...new Set(petsSel.map((p) => p.especie))];
      const quem = esps.length ? [quemCuidaVarios(esps)].filter(Boolean) : []; const hor = P.horarios.find((h) => h.id === E.horario) || {};
      const marc = new Set(ds); const [ano, mes] = E.mes.split('-').map(Number); const primeiro = new Date(Date.UTC(ano, mes - 1, 1)); const diasMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
      const cal = []; for (let i = 0; i < primeiro.getUTCDay(); i++) cal.push('<span></span>');
      for (let d = 1; d <= diasMes; d++) { const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`; cal.push(`<button type="button" data-dia="${iso}" ${iso < min ? 'disabled' : ''} class="${iso === E.inicio ? 'inicio' : marc.has(iso) ? 'marcado' : ''}" aria-label="${d} de ${MESES[mes - 1]}${marc.has(iso) ? ', com visita' : ''}">${d}</button>`); }
      const cbR = c ? cashbackDe(Math.max(0, c.total - (E.cupomOk ? E.cupomOk.desconto : 0)), pctPlano(pl.id), bonusNivel()) : null;
      el.innerHTML = `<div class="contratar-grade"><div>
        <div class="cartao passo-c"><h3>Para quem é o cuidado?</h3><div class="opcoes">${S.pets.map((p) => `<label class="opcao"><input type="checkbox" data-pet="${p.id}" ${E.pets.includes(p.id) ? 'checked' : ''}><span>${p.especie === 'gato' ? '🐱' : '🐶'} ${esc(p.nome)}</span></label>`).join('')}</div>${E.pets.length > 1 ? `<small style="display:block;margin-top:8px;color:var(--texto2)">Mais um pet na mesma casa: + ${brl0(precos.pet_adicional)} por visita.</small>` : ''}</div>
        ${PS.ativo && temCao() ? `<div class="cartao passo-c"><h3>Que tipo de cuidado?</h3><div class="seg" role="group"><button type="button" data-tipo="visitas" aria-pressed="${E.tipo === 'visitas'}">🏡 Visitas em casa</button><button type="button" data-tipo="passeio" aria-pressed="${E.tipo === 'passeio'}">🦮 Só passeio</button></div>
          ${E.tipo === 'passeio' ? `<p style="margin:10px 0 0;color:var(--texto2)">${esc(PS.texto || '')} ${petsSel.some((p) => p.especie !== 'cao') ? '<b>Tire os gatos da seleção: o passeio é só para cães.</b>' : ''}</p>` : ''}</div>` : ''}
        ${quem.length ? `<div class="cartao passo-c"><h3>Quem vai cuidar</h3>${quem.join('')}</div>` : ''}
        ${E.tipo === 'passeio' ? `<div class="cartao passo-c"><h3>Duração do passeio</h3><div class="seg" role="group">${(PS.duracoes || []).map((d) => `<button type="button" data-dur="${d.min}" aria-pressed="${Number(E.duracao) === Number(d.min)}">${d.min} min · ${brl0(d.preco)}</button>`).join('')}</div>
          <h3 style="margin:16px 0 10px">Quantos passeios?</h3><div class="planos-esc">${(PS.pacotes || []).map((k) => { const pv = Number(pl.dur.preco) * (1 - Number(k.desconto || 0) / 100); return `<button type="button" class="plano-e" data-pac="${k.id}" aria-pressed="${k.id === E.pacote}"><div class="cor" style="background:var(--mel)"></div><b>${esc(k.nome)}</b><span class="preco">${brl0(pv * k.passeios)}</span><small>${brl(pv)} cada${k.desconto ? ' · -' + k.desconto + '%' : ''}</small>${chipCb(pctPlano('passeio'))}</button>`; }).join('')}</div></div>` : `
        <div class="cartao passo-c"><h3>Como você quer contratar?</h3><div class="seg" role="group">${P.recorrencias.map((r) => `<button type="button" data-rec="${r.id}" aria-pressed="${r.id === E.recorrencia}">${esc(r.nome)}${r.desconto ? `<em>-${r.desconto}%</em>` : ''}</button>`).join('')}</div></div>
        <div class="cartao passo-c"><h3>Escolha o plano</h3><div class="planos-esc">${planos.map((p) => { const cc = calcLocal(p); return `<button type="button" class="plano-e" data-plano="${p.id}" aria-pressed="${p.id === E.plano}">${p.destaque ? `<span class="dest">${esc(p.destaque)}</span>` : ''}<div class="cor" style="background:${esc(p.cor)}"></div><b>${esc(p.nome)}</b><small>${esc(p.chamada || '')}</small><span class="preco">${cc ? brl0(cc.total) : '—'}${E.recorrencia === 'avulso' ? '' : '<small>/mês</small>'}</span><small>${cc ? cc.N + (p.por_semana ? ' visitas' + (E.recorrencia === 'avulso' ? ' na semana' : ' no mês') : ' dias seguidos') : ''}</small>${chipCb(pctPlano(p.id))}</button>`; }).join('')}</div>
          <div class="beneficios"><div><h4>🐶 Para o seu pet</h4><ul>${(pl.itens || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>
            ${FID() ? `<div><h4>💛 Para você</h4><ul><li><b>${String(pctPlano(pl.id)).replace('.', ',')}% de cashback</b> em patinhas a cada pagamento${bonusNivel() ? ` (+${bonusNivel()}% do seu nível ${esc(S.nivel.atual.nome)})` : ''}</li><li>Use o cashback para pagar parte das compras na lojinha</li><li>Cada pedido pago conta para subir de nível</li></ul></div>` : ''}</div></div>`}
        <div class="cartao passo-c"><h3>Quando começa?</h3><div class="calendario"><div class="cal-cab"><button type="button" data-mes="-1" aria-label="Mês anterior">‹</button><b>${MESES[mes - 1]} ${ano}</b><button type="button" data-mes="1" aria-label="Próximo mês">›</button></div>
          <div class="cal-grade">${DSEM.map((d) => `<div class="dsem">${d[0]}</div>`).join('')}${cal.join('')}</div></div>
          ${pl.por_semana ? `<h3 style="margin:16px 0 8px">Quais dias da semana?</h3><div class="opcoes">${DSEM.map((d, i) => `<label class="opcao"><input type="checkbox" data-dow="${i}" ${E.dias.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>` : ''}</div>
        <div class="cartao passo-c"><h3>Horário e extras</h3><div class="opcoes">${P.horarios.map((h) => `<label class="opcao"><input type="radio" name="hor" data-hor="${h.id}" ${h.id === E.horario ? 'checked' : ''}><span>${esc(h.nome)} · ${esc(h.faixa)}</span></label>`).join('')}</div>
          ${E.tipo === 'passeio' ? '' : `<label class="interruptor"><span><b>2ª visita no mesmo dia</b><br><small style="color:var(--texto2)">+ ${brl0(precos.segunda_visita)} por dia</small></span><input type="checkbox" id="segunda" ${E.segunda ? 'checked' : ''}></label>`}</div>
      </div>
      <aside class="resumo" aria-live="polite"><small style="letter-spacing:.06em;font-weight:700;color:#D9C7B5">RESUMO</small>
        ${c ? `<dl><dt>Pets</dt><dd>${esc(S.pets.filter((p) => E.pets.includes(p.id)).map((p) => p.nome).join(', '))}</dd><dt>Plano</dt><dd>${esc(pl.nome)} · ${esc(rec.nome)}</dd>
          <dt>Começa</dt><dd>${dataBR(E.inicio)}</dd><dt>Horário</dt><dd>${esc(hor.nome || '')}, ${esc(hor.faixa || '')}</dd><dt>${E.tipo === 'passeio' ? 'Passeios' : 'Visitas'}</dt><dd>${c.N} × ${brl(c.pv)}</dd>
          ${c.desc ? `<dt>Desconto ${esc(rec.nome.toLowerCase())}</dt><dd>- ${brl(c.desc)}</dd>` : ''}${c.extra ? `<dt>Pet a mais</dt><dd>${brl(c.extra)}</dd>` : ''}${c.seg ? `<dt>2ª visita no dia</dt><dd>${brl(c.seg)}</dd>` : ''}
          ${P.visita_apresentacao_gratis ? '<dt>Visita de apresentação</dt><dd>Grátis</dd>' : ''}</dl>
          <div class="total"><span>${E.tipo === 'passeio' || E.recorrencia === 'avulso' ? 'Total' : 'Por mês'}</span><b>${brl(c.total)}</b></div>
          ${E.tipo !== 'passeio' && E.recorrencia === 'semestral' ? `<small style="color:#D9C7B5">6 meses de ${brl(c.total)} · total ${brl(c.total * 6)}</small>` : ''}
          ${E.cupomOk ? `<dl style="margin:0 0 8px"><dt>Cupom ${esc(E.cupomOk.codigo)}</dt><dd>- ${brl(E.cupomOk.desconto)}</dd></dl><div class="total"><span>Você paga agora</span><b>${brl(Math.max(0, c.total - E.cupomOk.desconto))}</b></div>` : ''}
          ${cbR && cbR.pts ? `<div class="cb-ganho"><span class="cb-ico">🐾</span><div><b>Você ganha ${cbR.pts} ${esc(FID().nome)}</b><small>${brl(cbR.reais)} de cashback · ${String(cbR.pct).replace('.', ',')}%${bonusNivel() ? ` + ${bonusNivel()}% ${esc(S.nivel.atual.nome)}` : ''}${E.tipo !== 'passeio' && E.recorrencia !== 'avulso' ? ' · todo mês' : ''}</small></div></div>` : ''}
          <label class="campo" style="margin-top:14px"><span style="color:#D9C7B5">Cupom (opcional)</span><div class="copia"><input type="text" id="cupom" value="${esc(E.cupom || '')}" placeholder="PATA-…" style="text-transform:uppercase"><button class="bt mel pequeno" type="button" id="aplicar-cupom">Aplicar</button></div></label>
          <label class="campo" style="margin-top:10px"><span style="color:#D9C7B5">Recado para a gente (opcional)</span><textarea id="obs" style="min-height:70px">${esc(E.obs || '')}</textarea></label>
          <div class="msg erro" id="msg-contratar" role="alert" style="color:#FFB4A8"></div>
          <button class="bt laranja cheio" id="contratar" style="margin-top:8px">Contratar e pagar com Pix</button>
          <small style="display:block;margin-top:10px;color:#D9C7B5">Cancelamento grátis até ${P.cancelamento_horas || 48}h antes da primeira visita.</small>` : `<p>${E.tipo === 'passeio' && E.pets.length ? 'O passeio é só para cães: tire os gatos da seleção.' : 'Escolha pelo menos um pet.'}</p>`}
      </aside></div>
      ${c ? `<button type="button" class="resumo-flut" id="resumo-flut"><span><small>${esc(pl.nome)}</small><b>${brl(Math.max(0, c.total - (E.cupomOk ? E.cupomOk.desconto : 0)))}</b></span>${cbR && cbR.pts ? `<span class="rf-cb">🐾 +${brl(cbR.reais)}</span>` : ''}<span class="rf-ir">Ver resumo ↓</span></button>` : ''}`;
      const aside = el.querySelector('.resumo'); const fl = el.querySelector('#resumo-flut');
      if (aside && fl && 'IntersectionObserver' in window) { if (S.obsResumo) S.obsResumo.disconnect(); S.obsResumo = new IntersectionObserver((es) => fl.classList.toggle('some', es[0].isIntersecting), { threshold: 0.15 }); S.obsResumo.observe(aside); }
    }
    desenhar();
    el.onclick = async (ev) => {
      const t = ev.target.closest('button,input'); if (!t) return;
      if (t.id === 'resumo-flut') { el.querySelector('.resumo').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (t.dataset.tipo) { E.tipo = t.dataset.tipo; E.cupomOk = null; desenhar(); }
      else if (t.dataset.dur) { E.duracao = Number(t.dataset.dur); E.cupomOk = null; desenhar(); }
      else if (t.dataset.pac) { E.pacote = t.dataset.pac; E.cupomOk = null; desenhar(); }
      else if (t.dataset.rec) { E.recorrencia = t.dataset.rec; E.cupomOk = null; desenhar(); }
      else if (t.dataset.plano) { E.plano = t.dataset.plano; E.cupomOk = null; desenhar(); }
      else if (t.dataset.dia) { E.inicio = t.dataset.dia; desenhar(); }
      else if (t.id === 'aplicar-cupom') { E.cupom = ($('#cupom').value || '').trim(); const m = $('#msg-contratar'); m.textContent = '';
        const pl = E.tipo === 'passeio' ? PASSEIO() : planos.find((x) => x.id === E.plano); const c = calcLocal(pl); if (!E.cupom) { E.cupomOk = null; return desenhar(); }
        try { E.cupomOk = await api('POST', '/cliente/cupom', { codigo: E.cupom, onde: 'cuidado', valor: c ? c.total : 0 }); desenhar(); toast('Cupom aplicado! 🎟️'); } catch (e) { E.cupomOk = null; m.textContent = e.message; } }
      else if (t.dataset.mes) { const [a, m] = E.mes.split('-').map(Number); const d = new Date(Date.UTC(a, m - 1 + Number(t.dataset.mes), 1)); const nv = d.toISOString().slice(0, 7); if (nv >= min.slice(0, 7)) { E.mes = nv; desenhar(); } }
      else if (t.id === 'contratar') {
        const m = $('#msg-contratar'); m.textContent = ''; t.disabled = true; t.textContent = 'Registrando…';
        try { const r = await api('POST', '/cliente/contratar', { pets: E.pets, plano: E.tipo === 'passeio' ? 'passeio' : E.plano, recorrencia: E.tipo === 'passeio' ? 'avulso' : E.recorrencia, duracao: E.duracao, pacote: E.pacote, horario: E.horario, inicio: E.inicio, dias_semana: E.dias, segunda_visita: E.segunda, obs: ($('#obs') || {}).value, cupom: E.cupomOk ? E.cupomOk.codigo : '' });
          S.ultimoPix = r.pagamento; confete(); location.hash = '#/area/pagar/' + r.pagamento.id; }
        catch (e) { m.textContent = e.message; t.disabled = false; t.textContent = 'Contratar e pagar com Pix'; }
      }
    };
    el.onchange = (ev) => {
      const t = ev.target;
      if (t.dataset.pet) { const id = Number(t.dataset.pet); E.pets = t.checked ? E.pets.concat(id) : E.pets.filter((x) => x !== id); desenhar(); }
      else if (t.dataset.dow) { const d = Number(t.dataset.dow); E.dias = t.checked ? E.dias.concat(d).sort() : E.dias.filter((x) => x !== d); desenhar(); }
      else if (t.dataset.hor) { E.horario = t.dataset.hor; desenhar(); }
      else if (t.id === 'segunda') { E.segunda = t.checked; desenhar(); }
      else if (t.id === 'obs') E.obs = t.value;
    };
  }

  // ------------------------------------------------ pagar (Pix)
  async function areaPagar(el, id) {
    const p = S.ultimoPix && String(S.ultimoPix.id) === String(id) ? S.ultimoPix : await api('GET', '/cliente/pagamentos/' + id); S.ultimoPix = null;
    if (p.status !== 'pendente') { el.innerHTML = `<div class="cartao"><h2>Pagamento #${p.id}</h2><p><span class="st ${p.status}">${ST_PAG[p.status]}</span></p><p>${esc(p.descricao || '')} · <b>${brl(p.valor)}</b></p>${p.status === 'em_analise' ? '<p>Recebemos o seu comprovante. Assim que conferirmos, o cuidado fica confirmado e você recebe um aviso.</p>' : ''}<a class="bt claro" href="#/area/pagamentos">Ver pagamentos</a></div>`; return; }
    el.innerHTML = `<div class="cartao"><h2>Pague com Pix</h2><p style="margin-top:-6px;color:var(--texto2)">${esc(p.descricao || '')}</p>
      ${p.configurado ? `<div class="pix-box"><img src="${p.qr}" alt="QR Code do Pix"><div class="grade"><div><small style="color:var(--texto2)">Valor</small><div style="font:700 38px/1 var(--serif)">${brl(p.valor)}</div>${p.favorecido || p.banco ? `<div class="pix-dest">${p.favorecido ? `<span><small>Recebedor</small><b>${esc(p.favorecido)}</b></span>` : ''}${p.banco ? `<span><small>Banco</small><b>${esc(p.banco)}</b></span>` : ''}</div>` : ''}<small style="color:var(--texto2)">O valor certo já vai dentro do QR code.</small></div>
        <label class="campo"><span>Pix copia e cola</span><div class="copia"><input type="text" readonly value="${esc(p.copia_cola)}" id="copia"><button class="bt" type="button" id="copiar">Copiar</button></div></label>
        <p style="margin:0;color:var(--texto2);font-size:14px">${esc(p.instrucoes || '')}</p></div></div>`
      : `<div class="alerta suave">O Pix ainda está sendo configurado. Fale com a gente pela conversa para combinar o pagamento.</div>`}
      <h3 style="margin-top:22px">Já pagou? Envie o comprovante</h3><p style="margin:4px 0 10px;color:var(--texto2)">Foto ou print da tela do banco. Com ele a gente confirma mais rápido.</p>
      <label class="bt laranja" style="position:relative">📎 Enviar comprovante<input type="file" accept="image/*,application/pdf" id="comp" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label><div class="msg" id="msg-comp" role="alert"></div></div>`;
    const cp = $('#copiar'); if (cp) cp.onclick = async () => { const i = $('#copia'); try { await navigator.clipboard.writeText(i.value); } catch (e) { i.select(); document.execCommand('copy'); } toast('Código copiado! Cole no app do seu banco.'); };
    $('#comp').onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; const m = $('#msg-comp'); m.className = 'msg'; m.textContent = 'Enviando…';
      try { const dataUrl = await lerFoto(f); await api('POST', `/cliente/pagamentos/${p.id}/comprovante`, { dataUrl }); toast('Comprovante enviado! ✅'); await carregarEu(); rotear(); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } ev.target.value = ''; };
  }
  async function areaPagamentos(el) {
    const l = await api('GET', '/cliente/pagamentos');
    el.innerHTML = `<div class="cartao"><h2>Pagamentos</h2>${l.length ? l.map((p) => `<div class="visita"><div class="dia"><small>#</small><b>${p.id}</b></div><div><b>${brl(p.valor)}</b><br><small>${esc(p.descricao || '')}${p.obs && p.status === 'pendente' ? ' · ' + esc(p.obs) : ''}</small>${FID() ? (Number(p.cashback) > 0 ? `<br><small class="cb-linha">🐾 +${p.cashback} ${esc(FID().nome)} (${brl(p.cashback * (FID().valor_patinha || 0.1))}) de cashback</small>` : p.status === 'pendente' && p.plano ? (() => { const cb = cashbackDe(p.valor, pctPlano(p.plano), bonusNivel()); return cb && cb.pts ? `<br><small class="cb-linha">🐾 Rende ${brl(cb.reais)} de cashback quando pagar</small>` : ''; })() : '') : ''}</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="st ${p.status}">${ST_PAG[p.status]}</span>${p.status === 'pendente' ? `<a class="bt pequeno laranja" href="#/area/pagar/${p.id}">Pagar</a>` : ''}</div></div>`).join('') : '<div class="vazio">Nenhum pagamento ainda.</div>'}</div>`;
  }

  // ------------------------------------------------ visitas e relatórios
  async function areaVisitas(el) {
    const l = await api('GET', `/cliente/visitas?de=${hojeISO()}&ate=${somaDias(hojeISO(), 120)}`);
    const cts = await api('GET', '/cliente/contratos');
    const canc = cts.filter((c) => ['aguardando_pagamento', 'ativo'].includes(c.status) && Number(c.feitas) === 0);
    el.innerHTML = `<div class="cartao"><h2>Próximas visitas</h2>${l.length ? l.map(linhaVisita).join('') : '<div class="vazio">Nenhuma visita marcada.</div>'}</div>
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
    el.innerHTML = `<div class="cartao chat"><h2>Conversa com a equipe</h2><div class="chat-lista" id="chat-lista">${carregando()}</div>
      <form class="chat-form" id="chat-form"><label class="bt-icone" aria-label="Enviar foto">📷<input type="file" accept="image/*" id="chat-foto"></label><textarea id="chat-txt" placeholder="Escreva aqui…" rows="1"></textarea><button class="bt" type="submit" aria-label="Enviar">Enviar</button></form></div>`;
    const lista = $('#chat-lista'); let ultimo = 0;
    async function puxar() {
      const l = await api('GET', '/cliente/mensagens'); const fim = l.length ? l[l.length - 1].id : 0; if (fim === ultimo && lista.dataset.ok) return; ultimo = fim; lista.dataset.ok = 1;
      lista.innerHTML = l.length ? l.map((m) => `<div class="bal ${m.de === 'cliente' ? 'eu' : ''}">${m.texto ? esc(m.texto) : ''}${m.foto ? `<img src="${img(m.foto)}" alt="Foto" data-ampliar="${img(m.foto)}">` : ''}<small>${m.de === 'equipe' ? esc((m.equipe_nome || 'Equipe').split(' ')[0]) + ' · ' : ''}${new Date(m.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></div>`).join('')
        : `<div class="vazio">${Ilustra.cao}<p>Mande uma mensagem: dúvidas, recados para a visita, o que precisar.</p></div>`;
      lista.scrollTop = lista.scrollHeight; S.cont.msgs = 0; montarMenu();
    }
    await puxar(); clearInterval(S.poll); S.poll = setInterval(() => { if (!document.hidden && location.hash.startsWith('#/area/conversa')) puxar().catch(() => {}); else clearInterval(S.poll); }, 8000);
    const enviar = async (corpo) => { await api('POST', '/cliente/mensagens', corpo); await puxar(); };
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
      <h3 style="margin-top:6px">Onde o pet fica</h3>
      <div class="grade g3"><label class="campo"><span>CEP</span><input type="text" inputmode="numeric" name="cep" id="d-cep" value="${v('cep')}" autocomplete="postal-code" maxlength="9"><small id="cep-info">${p.atendido === true ? '✅ Atendemos o seu bairro' : p.atendido === false ? 'Ainda não atendemos ' + esc(p.distrito || '') : ''}</small></label><label class="campo"><span>Número</span><input type="text" name="numero" value="${v('numero')}"></label><label class="campo"><span>Complemento</span><input type="text" name="complemento" value="${v('complemento')}"></label></div>
      <div class="grade g3"><label class="campo"><span>Rua</span><input type="text" name="rua" value="${v('rua')}" autocomplete="address-line1"></label><label class="campo"><span>Bairro</span><input type="text" name="bairro" value="${v('bairro')}"></label><label class="campo"><span>Cidade</span><input type="text" name="cidade" value="${v('cidade') || 'São Paulo'}"></label></div>
      <input type="hidden" name="uf" value="${v('uf') || 'SP'}">
      <label class="campo"><span>Como a gente entra?</span><textarea name="como_entrar" placeholder="Chave na portaria, fechadura com senha, vizinho…">${v('como_entrar')}</textarea><small>Pode mudar depois. A gente confirma tudo na visita de apresentação.</small></label>
      <label class="campo"><span>Algo mais sobre a casa?</span><textarea name="observacoes" placeholder="Alarme, outros animais, plantas…">${v('observacoes')}</textarea></label>
      <h3 style="margin-top:6px">Contato de emergência</h3><div class="grade g2"><label class="campo"><span>Nome</span><input type="text" name="emergencia_nome" value="${v('emergencia_nome')}" placeholder="Quem a gente chama se não achar você"></label><label class="campo"><span>Telefone</span><input type="tel" name="emergencia_tel" value="${v('emergencia_tel')}"></label></div>
      <div class="msg" id="msg-dados" role="alert"></div><button class="bt laranja" type="submit">${novo ? 'Salvar e cadastrar o pet' : 'Salvar'}</button></div></form>
      <form class="cartao" id="form-senha"><h2>Trocar a senha</h2><div class="grade g2"><label class="campo"><span>Senha atual</span><input type="password" id="s-atual" autocomplete="current-password"></label><label class="campo"><span>Senha nova</span><input type="password" id="s-nova" autocomplete="new-password" minlength="6"></label></div><div class="msg" id="msg-senha"></div><button class="bt" type="submit">Trocar a senha</button></form>
      ${(S.site.geral || {}).cliente_escolhe_aparencia !== false ? `<div class="cartao"><h2>Aparência do site</h2>${htmlAparencia()}</div>` : ''}
      <div class="cartao"><button class="bt claro" data-sair>Sair da conta</button></div>`;
    const cep = $('#d-cep');
    cep.addEventListener('input', async () => { const d = cep.value.replace(/\D/g, '').slice(0, 8); cep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
      if (d.length === 8) { const i = $('#cep-info'); i.textContent = 'Procurando…'; try { const j = await api('GET', '/publico/cep/' + d); const f = $('#form-dados'); if (j.rua) f.rua.value = j.rua; if (j.bairro) f.bairro.value = j.bairro; if (j.cidade) f.cidade.value = j.cidade; if (j.uf) f.uf.value = j.uf;
        i.textContent = j.atendido ? `✅ Atendemos ${j.distrito}` : (j.fora_da_cidade ? 'Atendemos só a cidade de São Paulo por enquanto.' : `Ainda não atendemos ${j.distrito || j.bairro || 'este bairro'} — você pode salvar e a gente avisa.`); f.numero.focus(); } catch (e) { i.textContent = e.message; } } });
    $('#form-dados').onsubmit = async (ev) => { ev.preventDefault(); const m = $('#msg-dados'); const corpo = Object.fromEntries(new FormData(ev.target).entries()); m.className = 'msg'; m.textContent = 'Salvando…';
      try { const j = await api('PUT', '/cliente/eu', corpo); S.perfil = j.perfil; m.className = 'msg ok'; m.textContent = 'Salvo! ✅'; if (novo) location.hash = '#/area/pet/novo'; } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
    $('#form-senha').onsubmit = async (ev) => { ev.preventDefault(); const m = $('#msg-senha'); try { const j = await api('PUT', '/cliente/senha', { atual: $('#s-atual').value, nova: $('#s-nova').value }); guardarToken(j.token); S.perfil.senha_provisoria = false; m.className = 'msg ok'; m.textContent = 'Senha trocada! ✅'; ev.target.reset(); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
  }

  // ------------------------------------------------ aparência (tema e menu)
  function htmlAparencia() {
    const lib = (S.site.geral || {}).temas_liberados || Object.keys(TEMAS); const t = preferencia('tema'), l = preferencia('layout');
    return `<p style="margin:0 0 10px;color:var(--texto2)">Escolha as cores do site e onde fica o menu da sua área.</p><div class="temas">${lib.filter((k) => TEMAS[k]).map((k) => `<button type="button" class="tema-op" data-tema="${k}" aria-pressed="${k === t}"><div class="amostra">${TEMAS[k].c.map((c) => `<i style="background:${c}"></i>`).join('')}</div>${TEMAS[k].n}</button>`).join('')}</div>
      <h3 style="margin:16px 0 8px">Menu da minha área</h3><div class="seg" role="group"><button type="button" data-layout="topo" aria-pressed="${l === 'topo'}">Abas em cima</button><button type="button" data-layout="lateral" aria-pressed="${l === 'lateral'}">Menu lateral</button></div>`;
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
  function cbProduto(L, preco) { const C = L.cashback; if (!C || !C.cashback_loja) return null; return cashbackDe(preco, C.cashback_loja, bonusNivel()); }
  function cardProduto(L, p, i) {
    const f = p.fotos || []; const esgot = p.estoque != null && p.estoque <= 0; const off = p.preco_de ? Math.round((1 - p.preco / p.preco_de) * 100) : 0; const cb = cbProduto(L, p.preco);
    return `<article class="pcard" data-produto="${p.id}" tabindex="0" aria-label="${esc(p.nome)}, ${brl(p.preco)}" style="--i:${Math.min(i, 12)}">
      <div class="pc-foto">${f[0] ? `<img src="${imgPub(f[0])}" alt="" loading="lazy">` : `<div class="pc-sem">${p.especie === 'gato' ? Ilustra.gato : Ilustra.cao}</div>`}${f[1] ? `<img class="pc-alt" src="${imgPub(f[1])}" alt="" loading="lazy">` : ''}
        <div class="pc-selos">${p.selo ? `<span class="pc-selo">${esc(p.selo)}</span>` : ''}${off >= 5 ? `<span class="pc-off">-${off}%</span>` : ''}</div>
        <button class="pc-fav ${FAVS.includes(p.id) ? 'on' : ''}" data-fav="${p.id}" aria-label="Favoritar ${esc(p.nome)}" aria-pressed="${FAVS.includes(p.id)}"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>
        ${esgot ? '<div class="pc-esgot">Esgotado</div>' : `<button class="pc-add" data-add="${p.id}" aria-label="Adicionar ${esc(p.nome)} ao carrinho"><span>+</span><em>Adicionar</em></button>`}</div>
      <div class="pc-inf"><small>${esc(p.categoria || '')}${p.especie && p.especie !== 'ambos' ? ' · ' + espTxt[p.especie] : ''}</small><h3>${esc(p.nome)}</h3>
        <div class="pc-preco"><b>${brl(p.preco)}</b>${p.preco_de ? `<s>${brl(p.preco_de)}</s>` : ''}</div>
        ${cb && cb.pts ? `<small class="pc-cb">🐾 ${brl(cb.reais)} de volta</small>` : ''}${p.estoque != null && p.estoque > 0 && p.estoque <= 3 ? `<small class="pc-ult">Últimas ${p.estoque}</small>` : ''}</div></article>`;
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
    if (sub === 'carrinho') return telaCarrinho(el, L);
    if (sub === 'pedidos') return telaPedidos(el);
    const C = L.cashback; const saldo = S.fidCli && S.fidCli.saldo_reais;
    const destaques = L.produtos.filter((p) => p.destaque && (p.fotos || [])[0]).slice(0, 3);
    const cats = (L.categorias || []).filter((c) => L.produtos.some((p) => p.categoria === c)).concat([...new Set(L.produtos.map((p) => p.categoria).filter((c) => c && !(L.categorias || []).includes(c)))]);
    el.innerHTML = `<div class="loja">
      <section class="loja-heroi ${L.banner ? 'com-banner' : ''}">${L.banner ? `<img class="lh-fundo" src="${imgPub(L.banner)}" alt="">` : ''}<div class="lh-brilhos" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="lh-txt"><span class="lh-selo">✦ ${esc(L.titulo || 'Lojinha')}</span><h1>${esc(L.subtitulo || 'Mimos escolhidos a dedo')}</h1>
          ${C && C.cashback_loja ? `<p>Toda compra devolve <b>${String(C.cashback_loja).replace('.', ',')}% em patinhas</b>${C.uso_max_pct ? ` e você paga até <b>${C.uso_max_pct}%</b> do pedido com o seu cashback` : ''}.</p>` : ''}
          <div class="lh-acoes"><button class="bt laranja" type="button" data-gaveta>🛒 Carrinho${nCarrinho() ? ` · ${nCarrinho()}` : ''}</button>${S.token ? '<a class="bt claro" href="#/loja/pedidos">Meus pedidos</a>' : '<a class="bt claro" href="#/criar">Criar conta e ganhar cashback</a>'}</div>
          ${saldo ? `<div class="lh-saldo">🐾 Seu cashback: <b>${brl(saldo)}</b></div>` : ''}</div>
        <div class="lh-arte" aria-hidden="true">${destaques.length ? destaques.map((p, i) => `<div class="lh-prod p${i}"><img src="${imgPub(p.fotos[0])}" alt=""><span>${brl(p.preco)}</span></div>`).join('') : `<div class="lh-bichos">${Ilustra.cao}${Ilustra.gato}</div>`}</div></section>
      ${L.vendas_abertas ? '' : `<div class="alerta suave">${esc(L.aviso_fechada || '')}</div>`}
      <div class="loja-barra"><label class="lb-busca"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="lj-q" placeholder="Buscar petisco, brinquedo, cama…" value="${esc(LJ.q)}" aria-label="Buscar na lojinha"></label>
        <select id="lj-ord" aria-label="Ordenar">${[['destaque', 'Destaques'], ['vendidos', 'Mais vendidos'], ['menor', 'Menor preço'], ['maior', 'Maior preço'], ['novos', 'Novidades']].map(([k, n]) => `<option value="${k}" ${LJ.ord === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <button type="button" class="lb-fav" data-so-fav aria-pressed="${LJ.fav}">♥ Favoritos${FAVS.length ? ` (${FAVS.length})` : ''}</button></div>
      <div class="loja-chips" role="group" aria-label="Filtrar"><button data-esp="" aria-pressed="${!LJ.esp}">Todos</button><button data-esp="cao" aria-pressed="${LJ.esp === 'cao'}">🐶 Cães</button><button data-esp="gato" aria-pressed="${LJ.esp === 'gato'}">🐱 Gatos</button><span class="sep"></span>
        <button data-cat="" aria-pressed="${!LJ.cat}">Tudo</button>${cats.map((c) => `<button data-cat="${esc(c)}" aria-pressed="${LJ.cat === c}">${esc(c)}</button>`).join('')}</div>
      <div id="lj-lista"></div>
      <div class="loja-garantias"><div>🐾<b>${L.entrega.na_visita ? 'Entrega na próxima visita' : 'Entrega no seu endereço'}</b><small>${L.entrega.na_visita ? 'Sem custo, junto com o cuidado' : (L.entrega.taxa ? 'Taxa de ' + brl(L.entrega.taxa) : 'Grátis')}</small></div>
        <div>💠<b>Pix na hora</b><small>Pagamento simples e seguro</small></div>${C ? `<div>🎁<b>Cashback em patinhas</b><small>Use em compras futuras</small></div>` : ''}<div>💛<b>Escolhido por quem cuida</b><small>Produtos que usamos com os nossos</small></div></div></div>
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
        ${cb && cb.pts ? `<div class="pm-cb">🐾 Você ganha <b>${brl(cb.reais)}</b> de volta em patinhas</div>` : ''}
        ${C && C.uso_max_pct ? `<div class="pm-cb suave">${p.aceita_cashback === false ? 'Este produto não pode ser pago com cashback.' : `Dá para pagar até ${C.uso_max_pct}% com o seu cashback.`}</div>` : ''}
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
      const sub = S.carrinho.reduce((a, x) => a + Number(prods[x.id].preco) * x.qtd, 0); const cb = cbProduto(L, sub);
      g.innerHTML = `<aside class="gaveta" role="dialog" aria-label="Carrinho"><div class="gv-topo"><h2>Seu carrinho</h2><button class="gv-x" data-fechar aria-label="Fechar">✕</button></div>
        ${S.carrinho.length ? `<div class="gv-itens">${S.carrinho.map((x) => { const p = prods[x.id]; const f = (p.fotos || [])[0]; return `<div class="gv-item"><div class="f">${f ? `<img src="${imgPub(f)}" alt="">` : Ilustra.pata}</div><div class="gv-meio"><b>${esc(p.nome)}</b><small>${brl(p.preco)}</small><div class="qtd peq"><button data-gq="-1" data-id="${p.id}" aria-label="Menos">−</button><span>${x.qtd}</span><button data-gq="1" data-id="${p.id}" aria-label="Mais">+</button></div></div><div class="gv-dir"><b>${brl(p.preco * x.qtd)}</b><button class="gv-tirar" data-gtirar="${p.id}">Tirar</button></div></div>`; }).join('')}</div>
          <div class="gv-fim">${cb && cb.pts ? `<div class="gv-cb">🐾 Esta compra devolve <b>${brl(cb.reais)}</b> em patinhas</div>` : ''}${S.fidCli && S.fidCli.saldo_reais && L.cashback ? `<div class="gv-cb suave">Seu saldo: ${brl(S.fidCli.saldo_reais)} · use no próximo passo</div>` : ''}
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
          return `<div class="carrinho-linha"><div class="f">${f ? `<img src="${imgPub(f)}" alt="">` : Ilustra.pata}</div><div><b>${esc(p.nome)}</b><br><small style="color:var(--texto2)">${brl(p.preco)} cada${p.aceita_cashback === false ? ' · não aceita cashback' : ''}</small><div style="margin-top:6px"><div class="qtd"><button data-mq="-1" data-id="${p.id}" aria-label="Menos">−</button><span>${x.qtd}</span><button data-mq="1" data-id="${p.id}" aria-label="Mais">+</button></div></div></div><b>${brl(Number(p.preco) * x.qtd)}</b></div>`; }).join('')}</div>
          <div class="cartao"><h3>Entrega</h3><div class="opcoes">${[['na_visita', L.entrega.na_visita, '🐾 Na próxima visita (grátis)'], ['endereco', L.entrega.endereco, `No meu endereço${L.entrega.taxa ? ' (+ ' + brl(L.entrega.taxa) + ')' : ''}`]].filter((x) => x[1]).map(([k, , n]) => `<label class="opcao"><input type="radio" name="entrega" value="${k}" ${k === entrega ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
            <label class="campo" style="margin-top:12px"><span>Recado (opcional)</span><textarea id="obs-loja" style="min-height:60px"></textarea></label></div></div>
          <aside class="resumo"><small style="letter-spacing:.06em;font-weight:700;color:#D9C7B5">SEU PEDIDO</small>
            ${S.token && C ? `<div class="usar-cb ${podeUsar ? '' : 'off'}"><label class="interruptor"><span><b>🐾 Usar meu cashback</b><br><small>${cb ? `Saldo ${brl(cb.saldo_reais)}${podeUsar ? ` · até ${brl(cb.max)} neste pedido (${C.uso_max_pct}%)` : C.uso_minimo_reais && cb.saldo_reais < C.uso_minimo_reais ? ` · use a partir de ${brl(C.uso_minimo_reais)}` : ''}` : ''}</small></span><input type="checkbox" id="usar-cb" ${usarCb ? 'checked' : ''} ${podeUsar ? '' : 'disabled'}></label></div>` : ''}
            <label class="campo" style="margin-top:12px"><span style="color:#D9C7B5">Cupom</span><div class="copia"><input type="text" id="cup" value="${esc(cupom)}" placeholder="CÓDIGO" style="text-transform:uppercase"><button class="bt mel pequeno" type="button" id="cup-ok">Aplicar</button></div></label>
            <dl><dt>Produtos</dt><dd>${brl(resumo ? resumo.subtotal : sub)}</dd>${resumo && resumo.desconto ? `<dt>Cupom</dt><dd>- ${brl(resumo.desconto)}</dd>` : ''}${cb && cb.usado ? `<dt>Cashback usado</dt><dd>- ${brl(cb.usado)}</dd>` : ''}${resumo && resumo.taxa ? `<dt>Entrega</dt><dd>${brl(resumo.taxa)}</dd>` : ''}</dl>
            <div class="total"><span>Você paga</span><b>${brl(resumo ? resumo.total : sub)}</b></div>
            ${cb && cb.ganha ? `<div class="cb-ganho"><span class="cb-ico">🐾</span><div><b>Você ganha ${cb.ganha} ${esc(C.nome)}</b><small>${brl(cb.ganha * (C.valor_patinha || 0.1))} de volta${cb.nivel ? ' · nível ' + esc(cb.nivel) : ''}</small></div></div>` : ''}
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
      <p style="margin:8px 0;color:var(--texto2)">${(p.itens || []).map((i) => `${i.qtd}× ${esc(i.nome)}`).join(' · ')}</p><b>${brl(p.total)}</b> <small style="color:var(--texto2)">· ${p.entrega === 'na_visita' ? 'entrega na próxima visita' : p.entrega === 'retirar' ? 'retirada' : 'entrega no endereço'}${Number(p.cashback_usado) ? ` · usou ${brl(p.cashback_usado)} de cashback` : ''}</small>
      ${p.status === 'aguardando_pagamento' && p.pagamento_id ? `<div style="margin-top:10px"><a class="bt pequeno laranja" href="#/area/pagar/${p.pagamento_id}">Pagar com Pix</a></div>` : ''}</div>`; }).join('') : `<div class="cartao vazio">${Ilustra.gato}<p>Nenhum pedido ainda.</p><a class="bt" href="#/loja">Ver a lojinha</a></div>`}</div>`;
  }

  // ------------------------------------------------ cashback (patinhas)
  async function areaPatinhas(el) {
    const j = await api('GET', '/cliente/patinhas'); S.fidCli = j; S.nivel = j.nivel; S.nivelEm = Date.now(); const R = j.regras || {};
    const link = location.origin + location.pathname + '#/criar?ind=' + encodeURIComponent(j.codigo || '');
    const planos = (S.site.planos.planos || []).filter((p) => p.ativo !== false).map((p) => [p.nome, (R.cashback_planos || {})[p.id] || 0]).concat((S.site.planos.passeio || {}).ativo ? [[(S.site.planos.passeio.nome || 'Só passeio'), (R.cashback_planos || {}).passeio || 0]] : []);
    const at = (j.nivel || {}).atual || {};
    el.innerHTML = cartaoFidelidade(j, false) + `
      <div class="cb-passos"><div class="cartao"><span class="cbp-n">1</span><h3>Ganhe</h3><p>Todo pagamento confirmado devolve patinhas. 1 ${esc(j.nome.replace(/s$/, ''))} = ${brl(R.valor_patinha || 0.1)}.</p>
          <div class="cb-tabela">${planos.map(([n, pct]) => `<div><span>${esc(n)}</span><b>${String(pct).replace('.', ',')}%</b></div>`).join('')}${R.cashback_loja ? `<div><span>${esc((S.site.loja || {}).titulo || 'Lojinha')}</span><b>${String(R.cashback_loja).replace('.', ',')}%</b></div>` : ''}</div></div>
        <div class="cartao"><span class="cbp-n">2</span><h3>Suba de nível</h3><p>Conta cada pedido pago nos últimos 12 meses (cuidado ou lojinha).</p>
          <div class="niveis-lista">${(R.niveis || []).map((n) => `<div class="nv-linha ${n.id === at.id ? 'atual' : ''}" style="--nv:${esc(n.cor || '#C98B5B')}"><i></i><div><b>${esc(n.nome)}</b><small>${n.pedidos ? n.pedidos + '+ pedidos' : 'Ao criar a conta'}${n.bonus ? ` · +${n.bonus}% de cashback` : ''}</small>${n.beneficio ? `<small>${esc(n.beneficio)}</small>` : ''}</div>${n.id === at.id ? '<span>Você</span>' : ''}</div>`).join('')}</div></div>
        <div class="cartao"><span class="cbp-n">3</span><h3>Use na ${esc((S.site.loja || {}).titulo || 'lojinha')}</h3><p>No carrinho, ligue "Usar meu cashback". Ele paga até <b>${R.uso_max_pct || 0}%</b> do pedido; o resto vai no Pix.${R.uso_minimo_reais ? ` Use a partir de ${brl(R.uso_minimo_reais)} de saldo.` : ''}</p>${S.site.loja && S.site.loja.visivel ? '<a class="bt laranja" href="#/loja">Ver produtos</a>' : '<small>A lojinha abre em breve.</small>'}</div></div>
      <div class="pts-topo"><div class="cartao"><h3>Indique e ganhe</h3><p style="margin:6px 0 10px;color:var(--texto2)">Quando o seu amigo fizer o primeiro pagamento, vocês dois ganham ${R.bonus_indicacao} ${esc(j.nome)} (${brl((R.bonus_indicacao || 0) * (R.valor_patinha || 0.1))}). Você já indicou ${j.indicados}.</p><div class="codigo">${esc(j.codigo || '')}</div>
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="bt pequeno" id="copiar-ind">Copiar link</button>${navigator.share ? '<button class="bt pequeno claro" id="partilhar">Compartilhar</button>' : ''}<a class="bt pequeno claro" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Conheça a ' + (S.site.site.marca.nome || '') + ', pet sitter que cuida do meu pet em casa! Crie sua conta pelo meu link: ' + link)}">WhatsApp</a></div></div>
        <div class="cartao"><h3>Presentes</h3><ul style="margin:8px 0 0;padding-left:20px;line-height:1.9"><li><b>${R.bonus_aniversario}</b> ${esc(j.nome)} no aniversário do seu pet 🎂</li>${Number(R.por_visita) ? `<li><b>${R.por_visita}</b> a cada visita feita</li>` : ''}<li>Você já ganhou <b>${j.ganho_total}</b> ${esc(j.nome)} no total</li></ul></div></div>
      ${j.cupons.length ? `<div class="cartao"><h3>Meus cupons</h3>${j.cupons.map((c) => `<div class="cupom-card"><div><b style="font-family:ui-monospace,monospace;font-size:18px">${esc(c.codigo)}</b><br><small style="color:var(--texto2)">${c.tipo === 'percentual' ? c.valor + '%' : brl(c.valor)} de desconto${c.validade ? ' · até ' + dataBR(c.validade) : ''}${c.usos_max != null && c.usos >= c.usos_max ? ' · usado' : ''}</small></div><button class="bt pequeno claro" data-copiar="${esc(c.codigo)}">Copiar</button></div>`).join('')}</div>` : ''}
      <div class="cartao"><h3>Extrato</h3>${j.historico.length ? j.historico.map((h) => `<div class="vacina"><span>${esc(h.motivo)}<br><small style="color:var(--texto2)">${new Date(h.criado_em).toLocaleDateString('pt-BR')}</small></span><b style="color:${h.pontos > 0 ? 'var(--verde)' : 'var(--vermelho)'}">${h.pontos > 0 ? '+' : ''}${h.pontos}</b></div>`).join('') : '<p style="color:var(--texto2);margin:0">O cashback aparece aqui depois do primeiro pagamento confirmado.</p>'}</div>`;
    $$('.contar', el).forEach(contar); setTimeout(() => $$('[data-largura]', el).forEach((i) => { i.style.width = i.dataset.largura + '%'; }), 80);
    const copiar = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copiado!'); } catch (e) { prompt('Copie:', t); } };
    $('#copiar-ind').onclick = () => copiar(link);
    const pt = $('#partilhar'); if (pt) pt.onclick = () => navigator.share({ title: S.site.site.marca.nome, text: 'Crie sua conta pelo meu link e ganhe cashback:', url: link }).catch(() => {});
    el.onclick = (ev) => { const b = ev.target.closest('[data-copiar]'); if (b) copiar(b.dataset.copiar); };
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
        ${e.bio_caes && e.especialidade !== 'gatos' ? `<details open><summary>🐶 Com os cães</summary><p>${esc(e.bio_caes)}</p></details>` : ''}${e.bio_gatos && e.especialidade !== 'caes' ? `<details open><summary>🐱 Com os gatos</summary><p>${esc(e.bio_gatos)}</p></details>` : ''}</article>`).join('')}</div>` : ''}
      <div class="cartao" style="text-align:center;margin-top:18px"><h2>Vamos cuidar do seu pet?</h2><p style="color:var(--texto2)">Crie a conta, cadastre o pet e escolha os dias. A primeira visita de apresentação é por nossa conta.</p><a class="bt laranja" href="${S.token ? '#/area/contratar' : '#/criar'}">Começar</a></div></div>`;
  }
  function telaTermos() { return `<div class="area"><div class="cartao"><h1 style="font-size:34px;margin-bottom:12px">Termos e privacidade</h1><p style="white-space:pre-wrap">${esc(S.site.site.termos)}</p><a class="bt claro" href="#/">Voltar</a></div></div>`; }
  function modal(html, cls) { const f = document.createElement('div'); f.className = 'modal-fundo'; f.innerHTML = `<div class="modal ${cls || ''}" role="dialog" aria-modal="true"><button class="fechar" aria-label="Fechar">✕</button>${html}</div>`; document.body.appendChild(f); f.onclick = (ev) => { if (ev.target === f || ev.target.closest('.fechar')) f.remove(); }; }

  // ------------------------------------------------ rotas
  async function rotear() {
    const app = $('#app'); $('#topo').classList.remove('aberto'); app.onclick = null;
    const h = location.hash || '#/'; const [caminho, qs] = h.slice(1).split('?'); const partes = caminho.split('/').filter(Boolean);
    if (S.site.geral.manutencao) { app.innerHTML = `<div class="manutencao">${Ilustra.gato}<h1>Voltamos já</h1><p>${esc(S.site.geral.mensagem_manutencao)}</p></div>`; return; }
    if (!partes.length) { app.innerHTML = `<div class="entra">${telaInicio()}</div>`; ligarInicio(); window.scrollTo(0, 0); return; }
    if (partes[0] === 'termos') { app.innerHTML = telaTermos(); return; }
    if (partes[0] === 'quem-somos') { app.innerHTML = telaQuemSomos(); window.scrollTo(0, 0); return; }
    if (partes[0] === 'loja') { app.innerHTML = carregando(); try { await telaLoja(app, partes[1]); } catch (e) { erroNa(app, e); } window.scrollTo(0, 0); return; }
    if (partes[0] === 'entrar' || partes[0] === 'criar') { if (S.token) { location.hash = '#/area'; return; } app.innerHTML = telaEntrar(partes[0]); ligarEntrar(partes[0]); window.scrollTo(0, 0); return; }
    if (partes[0] === 'area') {
      if (!S.token) { location.hash = '#/entrar'; return; }
      const sub = partes[1] || ''; const aba = sub === 'pet' ? 'pets' : sub === 'pagar' ? 'pagamentos' : sub === 'avisos' ? '' : sub;
      app.innerHTML = moldura(aba, carregando());
      try {
        await carregarEu(); app.innerHTML = moldura(aba, carregando()); const el = $('#area-corpo');
        const mapa = { '': areaInicio, patinhas: areaPatinhas, pets: areaPets, contratar: areaContratar, visitas: areaVisitas, relatorios: areaRelatorios, pagamentos: areaPagamentos, conversa: areaConversa, dados: (e) => areaDados(e, /novo=1/.test(qs || '')), avisos: areaAvisos };
        if (sub === 'pet') await areaPet(el, partes[2]); else if (sub === 'pagar') await areaPagar(el, partes[2]); else await (mapa[sub] || areaInicio)(el);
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

  (async function iniciar() {
    $('#pc1').innerHTML = Ilustra.pata;
    try { S.site = await api('GET', '/publico/site'); }
    catch (e) { $('#app').innerHTML = `<div class="manutencao">${Ilustra.cao}<h1>Não conseguimos carregar</h1><p>${esc(e.message)}</p><button class="bt" onclick="location.reload()">Tentar de novo</button></div>`; return; }
    aplicarTema(); aplicarAnimacoes(); montarMenu(); rotear();
    try { if (!sessionStorage.getItem('pet_v')) { sessionStorage.setItem('pet_v', '1'); api('POST', '/publico/visita').catch(() => {}); } } catch (e) {}
    if (S.token) carregarEu().catch(() => {});
  })();
})();
