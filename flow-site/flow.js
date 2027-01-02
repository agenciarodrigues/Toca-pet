// Flow Connection — app do cliente (o mesmo código roda no site e no APK). Mesma conta nos dois.
(function () {
  'use strict';
  const API = (window.FLOW_CFG && window.FLOW_CFG.API_BASE) || '/api';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (n) => 'R$ ' + Number(n || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const quando = (d) => { if (!d) return ''; const x = new Date(d); return x.toLocaleDateString('pt-BR') + ' ' + x.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  const mesesTxt = (n) => { n = Number(n); const a = Math.floor(n / 12), m = n % 12; return [a ? `${a} ${a > 1 ? 'anos' : 'ano'}` : '', m ? `${m} ${m > 1 ? 'meses' : 'mês'}` : ''].filter(Boolean).join(' e '); };
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  const S = { token: ls.get('flow_token'), cfg: null, eu: null, pix: null };
  const nativo = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  // (v5.8.12) 📲 instalar o site como app (Android 1 toque / iPhone passo a passo). Sem APK.
  if (!nativo && window.InstalarApp) {
    window.InstalarApp.iniciar({ nome: 'Central Flow IPTV', icone: 'icone-192.png', cor: '#B57BFF', cor2: '#6A3BFF', escuro: true, apk: '', notificacoes: true });
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-instalar-app]'); if (!b) return; e.preventDefault(); window.InstalarApp.abrir(); });
  }
  const SITE = String((window.FLOW_CFG && window.FLOW_CFG.SITE_URL) || (/^https?:$/.test(location.protocol) && !/localhost/.test(location.host) ? location.origin : 'https://flow-connection.pages.dev')).replace(/\/+$/, '');   // link de indicação

  // indicação por link (?ind=CODIGO) fica guardada até criar a conta
  (function () { const m = /[?&]ind=([A-Za-z0-9-]{3,20})/.exec(location.search + location.hash); if (m) ls.set('flow_ind', m[1].toUpperCase()); })();
  (function () { const m = /[?&]u=([A-Za-z0-9._-]{2,40})/.exec(location.search + location.hash); if (m) ls.set('flow_u', m[1]); })();   // convite do pré-cadastro: já vem com o usuário

  async function api(caminho, opc) {
    opc = opc || {}; const h = { 'Content-Type': 'application/json' }; if (S.token) h.Authorization = 'Bearer ' + S.token;
    const met = opc.method || (opc.body ? 'POST' : 'GET'); const guarda = met === 'GET' && /^\/flow\/(eu|guias)$/.test(caminho);   // (v5.8.22) 📴 sem internet: mostra os últimos dados
    let r; try { r = await fetch(API + caminho, { method: met, headers: h, body: opc.body ? JSON.stringify(opc.body) : undefined }); }
    catch (e) { if (guarda) { try { const g = JSON.parse(ls.get('flow_off' + caminho) || 'null'); if (g) { setTimeout(() => toast('📴 Sem internet: mostrando os últimos dados guardados.'), 300); return g; } } catch (x) { /* ok */ } }
      throw new Error('Sem internet ou o servidor está acordando. Tente de novo em alguns segundos.'); }
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (r.status === 401 && S.token) { sair(true); throw new Error(j.erro || 'Entre de novo.'); }
    if (!r.ok) throw new Error(j.erro || 'Não deu certo. Tente de novo.');
    if (guarda) { try { const c0 = { ...j }; delete c0.senha_iptv; delete c0.dados_lista; ls.set('flow_off' + caminho, JSON.stringify(c0)); } catch (x) { /* cheio */ } }   // a senha do IPTV não fica guardada no aparelho
    return j;
  }
  let tt; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3200); }
  async function copiar(t, aviso) { try { await navigator.clipboard.writeText(t); } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (x) {} a.remove(); } toast(aviso || 'Copiado!'); }
  async function compartilhar(texto, titulo) { if (navigator.share) { try { await navigator.share({ title: titulo || NOME_APP, text: texto }); return; } catch (e) { if (e && e.name === 'AbortError') return; } } copiar(texto, 'Copiado! Agora é só colar.'); }
  const zap = (texto) => 'https://wa.me/?text=' + encodeURIComponent(texto);
  const img = (id) => (id ? API + '/arquivos/' + id : '');
  const marca = () => (S.cfg && S.cfg.marca) || 'Flow Connection';
  const NOME_APP = 'Central Flow IPTV';   // (v5.8.35) nome do site/app instalado: o cliente não confunde com o app de TV da Flow

  // mascote: a imagem do ET enviada no painel; enquanto não houver, um ET desenhado
  const ET_SVG_ANTIGO = (cls) => `<svg class="alien ${cls || ''}" viewBox="0 0 200 230" aria-hidden="true"><defs><linearGradient id="etg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C79BFF"/><stop offset="1" stop-color="#7B46F0"/></linearGradient></defs>
    <path d="M70 52 52 14M130 52l18-38" stroke="#9D6BFF" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="12" r="10" fill="#FFE08A"/><circle cx="150" cy="12" r="10" fill="#FFE08A"/>
    <ellipse cx="100" cy="100" rx="70" ry="64" fill="url(#etg)"/><ellipse cx="72" cy="98" rx="20" ry="25" fill="#160B30" transform="rotate(-14 72 98)"/><ellipse cx="128" cy="98" rx="20" ry="25" fill="#160B30" transform="rotate(14 128 98)"/>
    <circle cx="78" cy="90" r="6" fill="#fff"/><circle cx="134" cy="90" r="6" fill="#fff"/><path d="M84 132q16 12 32 0" stroke="#160B30" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M52 160q48 -18 96 0l10 70H42z" fill="#0F0A1C"/><text x="100" y="205" font-family="DM,sans-serif" font-weight="700" font-size="22" fill="#fff" text-anchor="middle" letter-spacing="2">FLOW</text></svg>`;
  const mascote = (cls) => `<img class="et ${cls || ''}" src="${esc(S.cfg && S.cfg.personagem ? img(S.cfg.personagem) : 'et-flow.webp')}" alt="ET da Flow">`;
  const logoSrc = () => (S.cfg && S.cfg.logo ? img(S.cfg.logo) : 'logo-flow.webp');
  const logo = () => `<img class="logo-flow" src="${esc(logoSrc())}" alt="${esc(marca())}">`;
  // (v5.8.1) 🤝 empresas parceiras: só logo + nome, não clicável. Faixa passando devagar e logos no fundo (aparecem e somem).
  const PO = () => ({ cor: 'colorido', forma: 'quadrado', tamanho: 64, velocidade: 'devagar', entrada: true, fundo: true, conta: true, nomes: true, ...((S.cfg && S.cfg.parc) || {}) });
  const parcs = () => ((S.cfg && S.cfg.parceiros) || []).filter((x) => x && x.img);
  function faixaParceiros(lugar) {
    const l = parcs(), o = PO(); if (!l.length || !o[lugar]) return '';
    const seg = { devagar: 5, normal: 3.2, rapido: 2 }[o.velocidade] || 5; const rep = l.length < 6 ? Math.ceil(6 / l.length) : 1; const base = Array.from({ length: rep }, () => l).flat();
    const it = base.map((x) => `<figure class="pf-item"><span class="pf-img"><img src="${esc(img(x.img))}" alt="" loading="lazy" decoding="async"></span>${o.nomes && x.nome ? `<figcaption>${esc(x.nome)}</figcaption>` : ''}</figure>`).join('');
    return `<section class="parc-faixa pf-${o.forma} ${o.cor === 'cinza' ? 'pf-cinza' : ''}" style="--pt:${o.tamanho}px;--pd:${Math.round(base.length * seg)}s" aria-label="Empresas parceiras: ${esc(l.map((x) => x.nome).filter(Boolean).join(', '))}">
      <h3>Empresas parceiras</h3><div class="pf-janela"><div class="pf-trilho" aria-hidden="true">${it}${it}</div></div></section>`;
  }
  function fundoParceiros(ligar) {
    let f = document.getElementById('fundo-parc'); const l = parcs(), o = PO();
    if (!ligar || !l.length || !o.fundo) { if (f) f.remove(); return; }
    if (f && f.dataset.k === JSON.stringify([l, o.cor, o.forma])) return; if (f) f.remove();
    f = document.createElement('div'); f.id = 'fundo-parc'; f.dataset.k = JSON.stringify([l, o.cor, o.forma]); f.className = `pf-${o.forma} ${o.cor === 'cinza' ? 'pf-cinza' : ''}`; f.setAttribute('aria-hidden', 'true');
    const n = Math.min(18, Math.max(8, l.length * 2)); let h = ''; let sem = 7;
    const rnd = () => ((sem = (sem * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < n; i++) { const x = l[i % l.length]; const lado = i % 2 ? 62 + rnd() * 30 : 2 + rnd() * 26; const t = 40 + rnd() * 50;
      h += `<span style="left:${lado.toFixed(1)}%;top:${(4 + (i / n) * 88 + rnd() * 4).toFixed(1)}%;--tam:${Math.round(t)}px;animation-delay:${(rnd() * 12).toFixed(1)}s;animation-duration:${(9 + rnd() * 6).toFixed(1)}s"><img src="${esc(img(x.img))}" alt="" loading="lazy"></span>`; }
    f.innerHTML = h; document.body.prepend(f);
  }
  // faixa animada com o que tem na Flow (filmes, séries, futebol, canais ao vivo, +18…)
  const faixa = () => { const l = (S.cfg && S.cfg.vitrine) || []; if (!l.length) return ''; const it = l.map((x) => `<span>${esc(x)}</span>`).join('');
    return `<div class="faixa" aria-label="O que tem na Flow: ${esc(l.join(', '))}"><div class="faixa-trilho" aria-hidden="true">${it}${it}</div></div>`; };

  function sair(silencio) { S.token = null; S.eu = null; ls.set('flow_token', null); if (!silencio) toast('Você saiu da conta.'); location.hash = '#/'; }
  function entrarCom(t) { S.token = t; ls.set('flow_token', t); }

  const RT = {};
  async function rotear() {
    const [rota, arg] = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
    const livres = ['', 'entrar', 'criar', 'esqueci', 'teste', 'baixar', 'instalar', 'apps'];   // (v5.8.45) 🧭 apps e aparelhos abre sem entrar
    app().onclick = null;
    if (!S.token && !livres.includes(rota || '')) { location.hash = '#/'; return; }
    if (S.token && !S.eu) { try { S.eu = await api('/flow/eu'); avisosLocais(); } catch (e) { if (!S.token) return; return erroTela(e.message); } }
    if (S.token && S.eu && (rota === '' || rota === 'entrar' || rota === 'criar')) { if (!S.eu.usuario && !S.eu.sem_conta) return (location.hash = '#/ligar'); }
    const f = RT[S.token ? (rota || 'inicio') : (rota || 'boas')] || RT[S.token ? 'inicio' : 'boas'];
    desenharNav(S.token ? rota || 'inicio' : null); window.scrollTo(0, 0);
    fundoParceiros(!S.token && ['', 'entrar', 'criar'].includes(rota || ''));
    try { await f(arg); } catch (e) { erroTela(e.message); }
    if (S.token && S.eu && !nativo && window.InstalarApp) exigirAvisosFlow();   // (v5.8.13) 🔔 avisos obrigatórios para o cliente logado
  }
  const app = () => $('#app');
  function erroTela(m) { app().innerHTML = `<div class="pilha" style="padding-top:40px"><h2>Ops!</h2><p class="sub">${esc(m)}</p><button class="bt" id="denovo">Tentar de novo</button></div>`; $('#denovo').onclick = () => { S.eu = null; rotear(); }; }
  function desenharNav(at) {
    const n = $('#nav'); if (!at) { n.hidden = true; return; } n.hidden = false; const nl = (S.eu && S.eu.mensagens || []).filter((x) => !x.lida).length;
    const it = [['inicio', '🏠', 'Início'], ['renovar', '🔄', 'Renovar'], ['indique', '🎁', 'Indique'], ['mensagens', '💬', 'Mensagens', nl], ['conta', '👤', 'Conta']];
    n.innerHTML = it.map(([r, i, t, b]) => `<a href="#/${r}" class="${r === 'indique' ? 'ind ' : ''}${at === r ? 'on' : ''}"><i>${i}</i>${t}${b ? `<span class="bol">${b}</span>` : ''}</a>`).join('');
  }
  const topo = (titulo, voltar) => `<div class="topo">${voltar ? `<button class="voltar" onclick="history.length>1?history.back():location.hash='#/'">‹ Voltar</button>` : `<div class="marca">${logo()}<small class="nome-central mini">Central Flow IPTV</small></div>`}${titulo ? '' : ''}</div>${titulo ? `<h2>${esc(titulo)}</h2>` : ''}`;
  function form(el, fn) { el.addEventListener('submit', async (ev) => { ev.preventDefault(); const b = el.querySelector('[type=submit]'); const m = el.querySelector('.msg'); if (m) { m.className = 'msg'; m.textContent = ''; } if (b) b.disabled = true; try { await fn(new FormData(el)); } catch (e) { if (m) { m.className = 'msg erro'; m.textContent = e.message; } else toast(e.message); } finally { if (b) b.disabled = false; } }); }

  // ---------------- sem conta
  RT.boas = async () => {
    app().innerHTML = `<div class="boas"><div class="logo-grande">${logo()}</div><p class="nome-central">Central <b>Flow IPTV</b></p><div class="heroi">${mascote()}</div>${faixa()}
      <h1>Sua TV, seu vencimento e sua renovação <b>na palma da mão</b>.</h1><p class="sub">Veja quantos dias faltam, renove no Pix e receba o recibo e os dados de acesso aqui mesmo.</p>
      <a class="bt" href="#/criar">Criar minha conta</a><a class="bt sec" href="#/entrar">Já tenho conta: entrar</a>
      ${nativo ? '' : '<button class="bt sec" type="button" data-instalar-app>📲 Instalar o app no celular</button>'}
      <div class="linha"><a class="bt sec peq" href="#/teste">🎁 Teste grátis de ${Number(S.cfg.teste_horas) || 4}h</a>${S.cfg.contato ? `<a class="bt sec peq" href="${esc(S.cfg.contato)}" target="_blank" rel="noopener">💬 Falar com a Flow</a>` : ''}</div>${faixaParceiros('entrada')}</div>`;
  };
  RT.criar = async () => {
    const ind = ls.get('flow_ind') || '';
    app().innerHTML = `<div class="pilha">${topo('Criar conta', true)}<p class="sub">Leva 30 segundos. Use o seu WhatsApp de verdade: é por ele que a Flow fala com você.</p>
      <form id="f" class="pilha" autocomplete="on"><label class="campo"><span>Seu nome</span><input name="nome" required autocomplete="name" maxlength="80"></label>
      <label class="campo"><span>WhatsApp com DDD</span><input name="whatsapp" required inputmode="tel" autocomplete="tel" placeholder="11 98888-7777"></label>
      <label class="campo"><span>Crie uma senha</span><input name="senha" type="password" required minlength="6" autocomplete="new-password"></label>
      <label class="campo"><span>Código de quem indicou (se tiver)</span><input name="indicacao" value="${esc(ind)}" maxlength="20" style="text-transform:uppercase"></label>
      <p class="msg"></p><button class="bt" type="submit">Criar conta</button></form><p class="sub" style="text-align:center">Já tem conta? <a href="#/entrar">Entrar</a></p>${faixaParceiros('entrada')}</div>`;
    form($('#f'), async (d) => { const r = await api('/flow/cadastro', { body: Object.fromEntries(d) }); entrarCom(r.token); ls.set('flow_ind', null); S.eu = null; location.hash = '#/ligar'; });
  };
  RT.entrar = async () => {
    app().innerHTML = `<div class="pilha">${topo('Entrar', true)}<div class="logo-grande peq">${logo()}</div><p class="nome-central">Central <b>Flow IPTV</b></p>${faixa()}<form id="f" class="pilha"><label class="campo"><span>WhatsApp ou usuário do IPTV</span><input name="login" required autocomplete="username"></label>
      <label class="campo"><span>Senha</span><input name="senha" type="password" required autocomplete="current-password"></label><p class="msg"></p><button class="bt" type="submit">Entrar</button></form>
      <button class="link" onclick="location.hash='#/esqueci'">Esqueci a senha ou o usuário</button>${faixaParceiros('entrada')}</div>`;
    form($('#f'), async (d) => { const r = await api('/flow/entrar', { body: Object.fromEntries(d) }); entrarCom(r.token); S.eu = null; location.hash = '#/inicio'; });
  };
  RT.esqueci = async () => {
    app().innerHTML = `<div class="pilha">${topo('Esqueci', true)}<p class="sub">Mande o pedido: a Flow confere e te responde no WhatsApp${S.token ? ' e aqui em Mensagens' : ''}.</p>
      <form id="f" class="pilha"><div class="opcoes" id="oq">${[['usuario', '📺', 'Esqueci o usuário do IPTV'], ['senha_iptv', '🔑', 'Esqueci a senha do IPTV'], ['senha_app', '📱', 'Esqueci a senha deste app']].map(([v, i, t], k) => `<button type="button" class="opt" data-v="${v}" aria-pressed="${k === 0}"><i>${i}</i><b>${t}</b></button>`).join('')}</div>
      <label class="campo"><span>Seu nome</span><input name="nome" value="${esc(S.eu ? S.eu.nome : '')}" required></label><label class="campo"><span>WhatsApp da conta</span><input name="whatsapp" inputmode="tel" value="${esc(S.eu ? S.eu.whatsapp : '')}" required></label>
      <p class="msg"></p><button class="bt" type="submit">Enviar pedido</button></form></div>`;
    let oq = 'usuario'; $('#oq').onclick = (e) => { const b = e.target.closest('.opt'); if (!b) return; oq = b.dataset.v; $('#oq').querySelectorAll('.opt').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    form($('#f'), async (d) => { await api('/flow/esqueci', { body: { ...Object.fromEntries(d), oque: oq } }); app().innerHTML = `<div class="pilha" style="padding-top:30px"><h2>Pedido enviado ✅</h2><p class="sub">A Flow vai conferir e te chamar no WhatsApp.</p><a class="bt" href="#/">Voltar</a></div>`; });
  };
  RT.teste = async () => {
    app().innerHTML = `<div class="pilha">${topo('Teste grátis de ${Number(S.cfg.teste_horas) || 4} horas', true)}<div class="heroi" style="min-height:200px">${mascote()}</div><div class="aviso"><span>⏱️</span><span><b>O teste dura ${Number(S.cfg.teste_horas) || 4} horas</b>, contadas a partir de quando a Flow liberar. Dá para conhecer os canais, filmes e séries no seu aparelho.</span></div><p class="sub">Peça aqui: a Flow libera e te manda o usuário e a senha no WhatsApp.</p>
      <form id="f" class="pilha"><label class="campo"><span>Seu nome</span><input name="nome" value="${esc(S.eu ? S.eu.nome : '')}" required></label><label class="campo"><span>WhatsApp</span><input name="whatsapp" inputmode="tel" value="${esc(S.eu ? S.eu.whatsapp : '')}" required></label>
      <label class="campo"><span>Onde vai assistir?</span><select name="app">${(S.cfg.apps || []).map((a) => `<option>${esc(a)}</option>`).join('')}</select></label><p class="msg"></p><button class="bt" type="submit">Pedir teste grátis de ${Number(S.cfg.teste_horas) || 4} horas</button></form>
      ${S.cfg.contato ? `<a class="bt sec" href="${esc(S.cfg.contato)}" target="_blank" rel="noopener">💬 Falar com a Flow agora</a>` : ''}</div>`;
    form($('#f'), async (d) => { await api('/flow/teste', { body: Object.fromEntries(d) }); app().innerHTML = `<div class="pilha" style="padding-top:30px"><h2>Pedido enviado 🎁</h2><p class="sub">Assim que liberar, a Flow te manda o usuário e a senha. O teste vale por ${Number(S.cfg.teste_horas) || 4} horas.</p><a class="bt" href="#/">Voltar</a></div>`; });
  };

  // ---------------- ligar a conta do IPTV
  RT.ligar = async () => {
    const eu = S.eu;
    app().innerHTML = `<div class="pilha">${topo('Você já é cliente Flow?', !!eu.usuario)}<div class="opcoes" id="sn"><button class="opt" data-v="sim" aria-pressed="true"><i>✅</i><span><b>Sim, já sou cliente</b><small>Vou ligar o meu usuário do IPTV</small></span></button>
      <button class="opt" data-v="nao" aria-pressed="false"><i>✨</i><span><b>Ainda não</b><small>Quero testar ou contratar</small></span></button></div>${faixa()}<div id="corpo"></div></div>`;
    const sim = () => {
      $('#corpo').innerHTML = `<form id="f" class="pilha"><p class="sub">É o usuário e a senha que você coloca no app da TV.</p><label class="campo"><span>Usuário do IPTV</span><input name="usuario" required autocapitalize="off" autocomplete="off" value="${esc(eu.usuario || ls.get('flow_u') || '')}"></label>
        <label class="campo"><span>Senha do IPTV</span><input name="senha" required autocapitalize="off" autocomplete="off" value="${esc(eu.senha_iptv || '')}"></label>
        <label class="campo"><span>Vencimento (se souber)</span><input name="vencimento" type="date" value="${esc(eu.vencimento || '')}"></label>
        <div class="campo"><span>Onde você assiste? (até 2)</span><div class="apps" id="aps">${(S.cfg.apps || []).map((a) => `<button type="button" class="app" aria-pressed="${(eu.apps || []).includes(a)}" data-a="${esc(a)}"><b>✓</b>${esc(a)}</button>`).join('')}</div></div>
        <p class="msg"></p><button class="bt" type="submit">Ligar minha conta</button><button type="button" class="link" onclick="location.hash='#/esqueci'">Esqueci o meu usuário</button></form>`;
      const aps = $('#aps'); aps.onclick = (e) => { const b = e.target.closest('.app'); if (!b) return; const on = b.getAttribute('aria-pressed') === 'true'; if (!on && aps.querySelectorAll('[aria-pressed=true]').length >= 2) return toast('Escolha no máximo 2.'); b.setAttribute('aria-pressed', !on); };
      form($('#f'), async (d) => { const o = Object.fromEntries(d); o.apps = [...aps.querySelectorAll('[aria-pressed=true]')].map((x) => x.dataset.a); const r = await api('/flow/ligar', { body: o }); S.eu = null;
        ls.set('flow_u', null); toast(r.reconhecido ? 'Conta reconhecida! ✅' : 'Conta ligada. A Flow vai conferir os seus dados.'); location.hash = '#/inicio'; });
    };
    const nao = () => { $('#corpo').innerHTML = `<div class="pilha"><a class="bt" href="#/teste">🎁 Pedir teste grátis</a>${S.cfg.contato ? `<a class="bt sec" href="${esc(S.cfg.contato)}" target="_blank" rel="noopener">💬 Falar com a Flow para contratar</a>` : ''}<button class="bt sec" id="semc">Continuar sem conta por enquanto</button></div>`;
      $('#semc').onclick = async () => { await api('/flow/ligar', { body: { sem_conta: true } }); S.eu = null; location.hash = '#/inicio'; }; };
    $('#sn').onclick = (e) => { const b = e.target.closest('.opt'); if (!b) return; $('#sn').querySelectorAll('.opt').forEach((x) => x.setAttribute('aria-pressed', x === b)); b.dataset.v === 'sim' ? sim() : nao(); };
    sim();
  };

  // ---------------- início
  function estadoDe(d) { if (d == null) return ['cin', 'Sem vencimento']; if (d < 0) return ['ver', 'Expirado']; if (d <= 5) return ['am', 'Vence logo']; return ['ok', 'Ativo']; }
  RT.inicio = async () => {
    const eu = S.eu; const d = eu.dias; const [cl, tx] = estadoDe(d); const pend = (eu.pedidos || []).find((p) => p.status === 'pendente');
    const prop = d == null ? 0 : Math.max(0, Math.min(1, d / 30)); const R = 98, C = 2 * Math.PI * R; const cor = cl === 'ver' ? '#FF5A6E' : cl === 'am' ? '#FFB547' : 'url(#ag)';
    app().innerHTML = `<div class="pilha">${topo()}<div class="ola">Olá,<b>${esc(eu.nome.split(' ')[0])} 👋</b></div>
      ${eu.sem_conta && !eu.usuario ? `<div class="aviso am"><span>📺</span><span>Você ainda não ligou um usuário do IPTV. <a href="#/ligar">Ligar agora</a> ou <a href="#/teste">pedir teste grátis</a>.</span></div>` : ''}
      ${d != null && d < 0 && !pend ? `<div class="expirado"><b>⛔ Sua assinatura expirou</b><span>Venceu em ${dataBR(eu.vencimento)}. Renove para voltar a assistir.</span><div class="linha"><a class="bt" href="#/renovar">Renovar</a><a class="bt sec" href="#/paguei">✅ Já paguei</a></div></div>` : ''}
      ${pend ? `<a class="aviso am" href="#/pix/${pend.id}" style="text-decoration:none;color:inherit"><span>⏳</span><span><b>Renovação de ${esc(mesesTxt(pend.meses_pedidos))} aguardando</b><br><small>${pend.comprovante ? 'Comprovante enviado. A Flow está conferindo.' : 'Toque para pagar no Pix e mandar o comprovante.'}</small></span></a>` : ''}
      ${(() => { const b = (eu.pedidos || []).find((p) => p.origem === 'bonus' && p.status === 'confirmado' && Date.now() - new Date(p.resolvido_em) < 45 * 864e5); return b ? `<a class="aviso" href="#/indique" style="text-decoration:none;color:inherit"><span>🎁</span><span><b>Você ganhou ${esc(mesesTxt(b.meses))} grátis!</b><br><small>Por indicar ${esc(b.bonus_de || 'um amigo')}. Já está no seu vencimento. Obrigado! 💜</small></span></a>` : ''; })()}
      ${(() => { const r = ultimoRenovado(eu); return r && eu.usuario && ls.get('flow_rv_visto') !== String(r.id) && Date.now() - new Date(r.resolvido_em) < 7 * 864e5 ? `<a class="rv-faixa" href="#/renovado/${r.id}"><span class="rv-ok peq" aria-hidden="true">✓</span><span><b>Renovado! Válido até ${dataBR(eu.vencimento)}</b><small>Toque para ver e copiar os seus dados de acesso</small></span><span aria-hidden="true">›</span></a>` : ''; })()}
      <div class="anel"><svg width="230" height="230" viewBox="0 0 230 230"><defs><linearGradient id="ag" x1="0" x2="1"><stop offset="0" stop-color="#B57BFF"/><stop offset="1" stop-color="#6A3BFF"/></linearGradient></defs>
        <circle cx="115" cy="115" r="${R}" stroke="#22183E" stroke-width="16" fill="none"/><circle cx="115" cy="115" r="${R}" stroke="${cor}" stroke-width="16" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - prop)}"/></svg>
        <div class="c"><b>${d == null ? '—' : Math.max(0, d)}</b><span>${d == null ? 'sem vencimento' : d < 0 ? `venceu há ${-d} dia${d === -1 ? '' : 's'}` : d === 1 ? 'dia restante' : 'dias restantes'}</span></div></div>
      <span class="estado ${cl}">${tx}${eu.vencimento ? ' · vence ' + dataBR(eu.vencimento) : ''}</span>
      ${eu.usuario ? cartaoMembro(eu, cl) : ''}
      <div class="linha"><a class="bt" href="#/renovar">🔄 Renovar agora</a>${pend ? '' : '<a class="bt sec" href="#/paguei" style="flex:.7">✅ Já paguei</a>'}</div>
      ${cartaoAvisos()}
      <button class="brilho" onclick="location.hash='#/indique'"><b>🎁 Indique e ganhe 1 mês</b><span>Seu amigo assina e você ganha ${S.cfg.indicacao_meses > 1 ? S.cfg.indicacao_meses + ' meses' : '1 mês'} grátis. Sem limite!</span><em>Ver meu código</em></button>
      ${eu.usuario ? `<div class="grade2"><div class="dado"><small>Usuário</small><b>${esc(eu.usuario)}</b><button data-c="${esc(eu.usuario)}">copiar</button></div><div class="dado"><small>Senha</small><b id="sv">••••••</b><button id="vs">ver</button></div></div>
      <div class="dado"><small>Onde você assiste</small><b>${esc((eu.apps || []).join(' e ') || '—')}</b> <button onclick="location.hash='#/conta'">mudar</button></div>
      <a class="item acesso-bt" href="#/acesso"><span><b>📺 Meus dados de acesso</b><small>DNS, links, códigos dos apps e tudo para configurar a TV</small></span><span>›</span></a>` : ''}
      <a class="item" href="#/apps"><span><b>🧭 Apps e aparelhos</b><small>Logos, aparelhos e o passo a passo de cada app parceiro</small></span><span>›</span></a>
      <a class="item" href="#/recibos"><span><b>🧾 Meus recibos</b><small>${(eu.pedidos || []).filter((p) => p.status === 'confirmado').length} renovação(ões)</small></span><span>›</span></a>${faixaParceiros('conta')}</div>`;
    app().querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => copiar(b.dataset.c, 'Usuário copiado!')));
    const vs = $('#vs'); if (vs) vs.onclick = () => { const s = $('#sv'); const on = s.textContent.startsWith('•'); s.textContent = on ? eu.senha_iptv || '—' : '••••••'; vs.textContent = on ? 'esconder' : 'ver'; };
  };

  // (v5.8.37) 💳 cartão de assinante (premium) + 📺 "Meus dados de acesso" (o mesmo "Dados da lista" que a Flow manda no WhatsApp)
  function cartaoMembro(eu, cl) {
    return `<a class="membro ${cl}" href="#/acesso" aria-label="Meus dados de acesso"><span class="m-brilho" aria-hidden="true"></span>
      <span class="m-top"><img src="${esc(logoSrc())}" alt="" class="m-logo"><em class="m-app">${logoApp(eu.tipo_painel, 'mini')}${esc((appPrincipal(eu.tipo_painel || 'IPTV') || {}).nome || nomeTipo(eu.tipo_painel))}</em></span>
      <span class="m-chip" aria-hidden="true"></span>
      <span class="m-user">${esc(eu.usuario)}</span>
      <span class="m-base"><span><small>Assinante</small><b>${esc(String(eu.nome || '').split(' ').slice(0, 2).join(' '))}</b></span><span><small>Telas</small><b>${Number(eu.conexoes) || 1}</b></span><span><small>Válido até</small><b>${eu.vencimento ? dataBR(eu.vencimento) : '—'}</b></span></span></a>`;
  }
  // (v5.8.40) 📥 COMO INSTALAR, do jeito certo para cada acesso:
  //  IPTV Flow = apps FLOW pelo Downloader · Uni-Flow = só o app Uni Flow (Downloader) · Lótus = Smart TV (Samsung, LG…) com o código de parceria
  const NOME_TIPO = { 'IPTV': 'IPTV Flow', 'UNI - FLOW': 'Uni Flow', 'LÓTUS': 'Lótus Player', 'ZUXO': 'Zuxo Player', 'HD PLAYER tvs': 'HD Player', 'FLEX PLAYER': 'Flex Player', 'BOLT': 'Bolt Player', 'BRASIL IPTV': 'Brasil IPTV', 'P2P AMERICANO': 'P2P Americano' };   // (v5.8.44) nomes organizados = nome do app que o cliente instala
  const nomeTipo = (t) => NOME_TIPO[t] || t || 'IPTV Flow';
  // (v5.8.44) 🏷️ logo do app ao lado do nome (a Flow sobe em Config › Como instalar); sem logo: sigla colorida
  const COR_APP = { 'IPTV': ['FL', '#8E44FF'], 'UNI - FLOW': ['UF', '#00A8E8'], 'LÓTUS': ['LÓ', '#E84393'], 'ZUXO': ['ZX', '#F39C12'], 'HD PLAYER tvs': ['HD', '#27AE60'], 'FLEX PLAYER': ['FX', '#E74C3C'], 'BOLT': ['BT', '#D4AC0D'], 'BRASIL IPTV': ['BR', '#16A085'], 'P2P AMERICANO': ['P2', '#2E86DE'] };
  const logoApp = (t, cl) => { const a = (typeof appPrincipal === 'function' && (appPrincipal(t) || appsDoTipo(t)[0])) || null; if (a) return logoDe(a, cl);   // (v5.8.45) logo do catálogo
    const id = (S.cfg.logos_tipo || {})[t]; const [sg, cor] = COR_APP[t] || [String(nomeTipo(t)).slice(0, 2).toUpperCase(), '#8E44FF'];
    return id ? `<img class="app-logo ${cl || ''}" src="${esc(img(id))}" alt="">` : `<span class="app-logo sig ${cl || ''}" style="--c:${cor}" aria-hidden="true">${esc(sg)}</span>`; };
  const SUB_APP = { 'IPTV': 'Apps oficiais FLOW · TV Android, TV Box, Fire Stick e celular', 'UNI - FLOW': 'Funciona só com acesso Uni Flow · Android', 'LÓTUS': 'Smart TV Samsung, LG e outras · código 654', 'ZUXO': 'Smart TV Samsung, LG e outras · código 654' };
  // ================================================================ (v5.8.45) 🧭 CATÁLOGO DE APPS: cada app com logo, aparelhos, qual acesso funciona e o jeito certo de ativar
  const DISP = { samsung: '📺 Samsung', lg: '📺 LG', roku: '📺 Roku', androidtv: '📺 TV Android / TV Box', firestick: '🔥 Fire Stick', android: '📱 Celular Android', iphone: '🍎 iPhone' };
  const APPS = [
    { id: 'flow-user', nome: 'FLOW User', tipo: 'IPTV', oficial: true, disp: ['androidtv', 'firestick', 'android'], como: 'downloader', cod: (I) => I.downloader_iptv },
    { id: 'flow-ibo', nome: 'FLOW IBO PRO', tipo: 'IPTV', oficial: true, disp: ['androidtv', 'firestick', 'android'], como: 'downloader', cod: (I) => I.ibo },
    { id: 'uni-flow', nome: 'Uni Flow', tipo: 'UNI - FLOW', oficial: true, disp: ['androidtv', 'firestick', 'android'], como: 'downloader', cod: (I) => I.downloader, aviso: 'O Uni Flow funciona só com acesso Uni Flow.' },
    { id: 'xciptv', nome: 'XCIPTV', empresa: 'Ottrun', tipo: 'IPTV', logo: 'apps/xciptv.webp', disp: ['androidtv'], como: 'xc', loja: 'Play Store da TV Android', aviso: 'Só para TV Android e TV Box.' },
    { id: 'smarters', nome: 'IPTV Smarters Pro Lite', tipo: 'IPTV', logo: 'apps/smarters.webp', disp: ['iphone', 'androidtv'], como: 'xc', loja: 'App Store (iPhone) ou Play Store (TV Android)', aviso: 'No iPhone, use só o IPTV Smarters Pro Lite.' },
    { id: 'lotus', nome: 'Lótus Player', tipo: 'LÓTUS', alt: ['ZUXO'], logo: 'apps/lotus.webp', disp: ['samsung', 'lg', 'roku', 'firestick'], como: 'parceria' },
    { id: 'zuxo', nome: 'Zuxo Player', tipo: 'ZUXO', alt: ['LÓTUS'], logo: 'apps/zuxo.webp', disp: ['samsung', 'lg', 'roku'], como: 'parceria' },
    { id: 'hdplayer', nome: 'HD Player', tipo: 'HD PLAYER tvs', logo: 'apps/hdplayer.webp', disp: ['samsung', 'lg', 'roku'], como: 'central' },
    { id: 'flex', nome: 'Flex Player', tipo: 'FLEX PLAYER', logo: 'apps/flex.webp', disp: ['samsung', 'lg', 'roku'], como: 'central' },
    { id: 'brasil', nome: 'Brasil IPTV', tipo: 'BRASIL IPTV', logo: 'apps/brasil.webp', disp: ['samsung', 'lg', 'roku'], como: 'central' },
    { id: 'lumia', nome: 'Lumia Play', tipo: null, logo: 'apps/lumia.webp', disp: ['roku', 'samsung', 'lg', 'androidtv'], como: 'central', aviso: 'Ativado pelo código do aparelho.' },
    { id: 'bolt', nome: 'Bolt Play', tipo: 'BOLT', disp: [], como: 'provedor' },
  ];
  const cfgI = () => ({ downloader_iptv: '5674782', app_iptv: 'FLOW User', downloader: '5164777', app: 'Uni Flow', lotus: '654', ibo: '5045726', dns: 'http://floww.dcpro.top', ativacao: 'https://ativaflow.devpluss.top', bolt_provedor: 'conexao', bolt_link: '', ...(S.cfg.instalar || {}) });
  const meuTipo = () => (S.eu && S.eu.usuario ? S.eu.tipo_painel || 'IPTV' : null);
  const serve = (a, t) => !!t && (a.tipo === t || (a.alt || []).includes(t));
  const appsDoTipo = (t) => APPS.filter((a) => serve(a, t));
  const appPrincipal = (t) => { const l = appsDoTipo(t); const pref = ls.get('flow_meu_app'); return l.find((a) => a.id === pref) || l[0] || null; };
  const logoDe = (a, cl) => { const id = (S.cfg.logos_app || {})[a.id] || (a === appPrincipal(a.tipo) || appsDoTipo(a.tipo)[0] === a ? (S.cfg.logos_tipo || {})[a.tipo] : null);
    if (id) return `<img class="app-logo ${cl || ''}" src="${esc(img(id))}" alt="">`; if (a.logo) return `<img class="app-logo ${cl || ''}" src="${esc(a.logo)}" alt="">`;
    if (a.oficial) return `<img class="app-logo of ${cl || ''}" src="${esc(logoSrc())}" alt="">`;
    const [sg, cor] = COR_APP[a.tipo] || [a.nome.slice(0, 2).toUpperCase(), '#8E44FF']; return `<span class="app-logo sig ${cl || ''}" style="--c:${cor}" aria-hidden="true">${esc(sg)}</span>`; };
  const cp = (v, r) => `<span class="in-cod"><b>${esc(v)}</b><button type="button" data-cp="${esc(v)}" aria-label="Copiar ${esc(r)}">copiar</button></span>`;
  const cpLin = (r, v) => `<span class="ap-cp"><small>${esc(r)}</small><b>${esc(v)}</b><button type="button" data-cp="${esc(v)}" aria-label="Copiar ${esc(r)}">copiar</button></span>`;
  const zapFlow = (t) => (S.cfg.contato ? `<a href="${esc(S.cfg.contato)}" target="_blank" rel="noopener">${t || 'chame a Flow no WhatsApp'}</a>` : 'fale com a Flow em 💬 Mensagens');
  // passo a passo do jeito certo de cada app
  function passos(a) { const I = cfgI(); const eu = S.eu && S.eu.usuario ? S.eu : null; const L = [];
    const naInicio = /^#?\/?(inicio)?$/.test(location.hash);
    const dados = eu && naInicio ? '<li><b>Entre com o seu usuário e senha</b><span>Estão logo acima, em 🔐 Dados para entrar no app.</span></li>' : eu ? `<li><b>Entre com o seu usuário e senha</b><span>${cpLin('Usuário', eu.usuario)}${eu.senha_iptv ? cpLin('Senha', eu.senha_iptv) : ''}</span></li>` : '<li><b>Entre com o seu usuário e senha</b><span>Estão na mensagem da Flow.</span></li>';
    if (a.como === 'downloader') L.push(`<li><b>Baixe o app "Downloader"</b><span>Na loja de apps (Play Store). É o ícone laranja com a seta.</span></li>`, `<li><b>Digite o código</b><span>Abra o Downloader, toque no campo e digite:</span>${cp(a.cod(I), 'código do Downloader')}</li>`, `<li><b>Instale o ${esc(a.nome)}</b><span>Toque em Instalar. Se o aparelho pedir, permita "instalar apps desta fonte".</span></li>`, dados);
    else if (a.como === 'xc') L.push(`<li><b>Instale o ${esc(a.nome)}</b><span>Pela ${esc(a.loja)}.</span></li>`, `<li><b>Escolha entrar com "Xtream Codes"</b><span>Em nome da lista, pode colocar Flow.</span></li>`, `<li><b>Em URL / Servidor, coloque</b>${cp(I.dns, 'URL do servidor')}</li>`, dados);
    else if (a.como === 'parceria') L.push(`<li><b>Procure "${esc(a.nome)}"</b><span>Na loja de apps da sua Smart TV (Samsung, LG e outras). Não precisa ser Android.</span></li>`, `<li><b>Código de parceria</b><span>Abra o ${esc(a.nome)} e digite:</span>${cp(I.lotus, 'código de parceria')}</li>`, dados);
    else if (a.como === 'central') L.push(`<li><b>Instale o ${esc(a.nome)}</b><span>Pela loja de apps da sua TV (${a.disp.map((d) => DISP[d].replace(/^\S+\s/, '')).join(', ')}).</span></li>`,
      `<li><b>Abra o app e entre na área "Listas"</b><span>Deixe essa tela aberta: você não precisa preencher nada lá, a lista é enviada sozinha.</span></li>`,
      `<li><b>Anote o ${a.id === 'lumia' ? 'código do aparelho' : 'MAC e a Device Key'}</b><span>Eles aparecem na tela do app.</span></li>`,
      `<li><b>Ative pela página da Flow</b><span>Toque no botão abaixo, escolha o ${esc(a.nome)}, digite ${a.id === 'lumia' ? 'o código' : 'o MAC e a Device Key'} e confirme. A lista aparece no app.</span><a class="bt ap-ativar" href="${esc(I.ativacao)}" target="_blank" rel="noopener">🔑 Ativar agora</a></li>`);
    else if (a.como === 'provedor') L.push(`<li><b>Instale o Bolt Play</b><span>Pela loja de apps do seu aparelho.</span></li>`, `<li><b>Em Provedor, escolha</b>${cp(I.bolt_provedor, 'provedor')}</li>`, dados, ...(I.bolt_link ? [`<li><b>Ou adicione a sua lista pelo link</b><a class="bt sec ap-ativar" href="${esc(I.bolt_link)}" target="_blank" rel="noopener">🔗 Abrir o link do Bolt</a></li>`] : []));
    return `<ol class="in-passos">${L.join('')}</ol>`; }
  // 📷 foto do app (Config) ou a TV desenhada mostrando onde digita o código
  const tela = (a) => { const I = cfgI(); const f = (S.cfg.fotos_tipo || {})[a.tipo]; if (f) return `<figure class="in-foto"><img src="${esc(img(f))}" alt="Tela do aplicativo ${esc(a.nome)}" loading="lazy"><figcaption>Assim é o aplicativo ${esc(a.nome)}</figcaption></figure>`;
    const c = a.como === 'parceria' ? [a.nome, 'Código de parceria', I.lotus, 'Entrar'] : a.como === 'downloader' ? ['Downloader', 'Digite o código', a.cod(I), 'Ir'] : a.como === 'xc' ? [a.nome, 'URL do servidor', I.dns.replace(/^https?:\/\//, ''), 'Entrar'] : null; if (!c) return '';
    return `<div class="in-tv" aria-hidden="true"><div class="in-tv-tela"><small>${esc(c[0])}</small><span>${c[1]}</span><b class="${c[2].length > 9 ? 'lg' : ''}">${esc(c[2])}</b><i>${c[3]}</i></div><div class="in-tv-pe"></div></div><p class="in-legenda">Exemplo da tela onde você digita ${a.como === 'xc' ? 'o servidor' : 'o código'}</p>`; };
  const chips = (a) => (a.disp.length ? `<span class="ap-disp">${a.disp.map((d) => `<i>${DISP[d]}</i>`).join('')}</span>` : '<span class="ap-disp"><i>Pergunte à Flow em qual aparelho</i></span>');
  const selo = (a, t) => (serve(a, t) ? '<span class="ap-selo ok">✓ seu acesso</span>' : a.oficial ? '<span class="ap-selo of">Oficial Flow</span>' : '<span class="ap-selo">Parceiro</span>');
  // cartão de um app (abre e mostra o passo a passo)
  function cartaoApp(a, o) { o = o || {}; const t = meuTipo();
    const acao = t && !serve(a, t) ? `<p class="ap-outro">Esse app precisa de outro tipo de acesso. ${a.tipo ? `<button type="button" class="link" data-quero="${esc(a.tipo)}">Quero usar o ${esc(a.nome)}</button>` : zapFlow('Peça para a Flow')}</p>`
      : t && serve(a, t) && appPrincipal(t) !== a ? `<button type="button" class="link ap-usar" data-usar="${a.id}">Usar este como o meu app</button>` : '';
    return `<details class="ap" data-ap="${a.id}" ${o.aberto ? 'open' : ''}><summary>${logoDe(a, 'g')}<span class="ap-t"><b>${esc(a.nome)}</b>${a.empresa ? `<small>da ${esc(a.empresa)}</small>` : ''}${chips(a)}</span>${selo(a, t)}</summary>
      <div class="ap-corpo">${tela(a)}${passos(a)}${a.aviso ? `<p class="in-dica">💡 ${esc(a.aviso)}</p>` : ''}${a.como === 'parceria' ? `<p class="in-dica">🔢 O código ${esc(cfgI().lotus)} é só do Lótus Player e do Zuxo Player. Quem tem um, pode usar o outro.</p>` : ''}${acao}</div></details>`; }
  // 📥 Como instalar (Renovado, Meus dados, Início): o app dele aberto + os outros que funcionam no mesmo acesso
  const instalarHtml = () => { const t = meuTipo(); const p = t ? appPrincipal(t) : null;
    if (!t) return `<section class="instalar" id="instalar"><h3>📥 Como instalar</h3><p class="sub">Veja qual app usar no seu aparelho.</p><a class="bt" href="#/apps">🧭 Ver os apps e aparelhos</a></section>`;
    if (!p) return `<section class="instalar" id="instalar"><h3>📥 Como instalar <small>· ${esc(nomeTipo(t))}</small></h3><ol class="in-passos"><li><b>Instale o app ${esc(nomeTipo(t))}</b><span>No seu aparelho. Na dúvida, ${zapFlow()}.</span></li></ol></section>`;
    const outros = appsDoTipo(t).filter((a) => a !== p); const soAndroid = p.disp.length && !p.disp.some((d) => ['samsung', 'lg', 'roku'].includes(d));
    return `<section class="instalar" id="instalar"><h3>📥 Como instalar <small>· ${esc(p.nome)}</small></h3>${tela(p)}${passos(p)}${p.aviso ? `<p class="in-dica">💡 ${esc(p.aviso)}</p>` : ''}${p.como === 'parceria' ? `<p class="in-dica">🔢 O código ${esc(cfgI().lotus)} é só do Lótus Player e do Zuxo Player. Quem tem um, pode usar o outro.</p>` : ''}
      ${outros.length ? `<h4 class="ap-h">Também funciona no seu acesso</h4>${outros.map((a) => cartaoApp(a)).join('')}` : ''}
      ${soAndroid ? `<a class="in-nota" href="#/apps?d=samsung"><b>📺 Tem Smart TV Samsung, LG ou Roku?</b><span>Veja os apps para TV e como pedir o acesso certo ›</span></a>` : ''}
      <p class="in-ajuda">Travou em algum passo? ${zapFlow('Chame a Flow no WhatsApp')}.</p></section>`; };
  // 🧭 página Apps e aparelhos: escolha o aparelho e veja quais apps usar (funciona com ou sem entrar)
  RT.apps = async () => { const t = meuTipo(); let d = (location.hash.split('?d=')[1] || ls.get('flow_aparelho') || '').replace(/[^a-z]/g, '');
    const desenhar = () => { const l = APPS.filter((a) => !d || a.disp.includes(d)); const meus = l.filter((a) => serve(a, t)), outros = l.filter((a) => !serve(a, t));
      app().innerHTML = `<div class="pilha">${topo('Apps e aparelhos', true)}
        <section class="ap-hero"><h2>Em qual aparelho você vai assistir?</h2><div class="ap-dev" role="group">${Object.entries(DISP).map(([k, n]) => `<button type="button" data-dev="${k}" aria-pressed="${k === d}">${n}</button>`).join('')}<button type="button" data-dev="" aria-pressed="${!d}">Todos</button></div></section>
        ${t ? `<h3 class="ap-h">✓ Funcionam no seu acesso <small>· ${esc(nomeTipo(t))}</small></h3>${meus.length ? meus.map((a, i) => cartaoApp(a, { aberto: i === 0 && !!d })).join('') : `<div class="aviso am"><span>📺</span><span>Nenhum app do seu acesso roda nesse aparelho. Veja abaixo os que rodam e peça para a Flow liberar o acesso certo.</span></div>`}` : ''}
        ${outros.length ? `<h3 class="ap-h">${t ? 'Outros apps (precisam de outro acesso)' : 'Apps da Flow e parceiros'}</h3>${outros.map((a) => cartaoApp(a)).join('')}` : ''}
        <a class="ap-central" href="${esc(cfgI().ativacao)}" target="_blank" rel="noopener"><span>🔑</span><span><b>Ativar HD Player, Flex Player, Brasil IPTV ou Lumia Play sozinho</b><small>Página de ativação da Flow: escolha o app, digite o MAC e a Device Key da sua TV</small></span><span>›</span></a>
        <p class="in-ajuda">Ficou em dúvida de qual usar? ${zapFlow('Chame a Flow no WhatsApp')}.</p></div>`;
      ligarCopiar(app()); ligarApps(app(), desenhar); };
    app().onclick = (e) => { const b = e.target.closest('[data-dev]'); if (!b) return; d = b.dataset.dev; ls.set('flow_aparelho', d || null); desenhar(); };
    desenhar(); };
  // botões dos cartões: usar este app (entre os do mesmo acesso) / quero usar outro (pede para a Flow)
  function ligarApps(raiz, depois) {
    raiz.querySelectorAll('[data-usar]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); ls.set('flow_meu_app', b.dataset.usar); toast('Pronto! Esse agora é o seu app ✅'); depois ? depois() : rotear(); }));
    raiz.querySelectorAll('[data-quero]').forEach((b) => (b.onclick = async (e) => { e.preventDefault();
      try { const r = await api('/flow/meu-app', { body: { tipo: b.dataset.quero } }); if (r.vale) { toast('Pronto! Agora mostramos o passo a passo dele ✅'); S.eu = null; rotear(); } else toast('A Flow foi avisada: ela troca o seu acesso e chama você 💬'); } catch (x) { toast(x.message); } })); }
  // (v5.8.40) linhas dos dados com botão copiar (usuário, senha, links, códigos do Downloader…)
  const linhaHtml = (l) => { const t = l.trim(); if (!t) return '<div class="ac-esp"></div>'; if (/^[_—–━-]{6,}$/.test(t)) return '<hr class="ac-hr">';
    const url = /(https?:\/\/\S+|\b[a-z0-9-]+\.(?:news|in|top|live|xyz)\/\S*|\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b)/i.exec(t); const campo = /^(?:\W*\s*)?(Usuário|Senha|Código de parceria|Downloader|DNS|Link direto)\s*:\s*(\S.*)$/i.exec(t);
    const val = url ? url[1] : campo ? campo[2].trim() : null;
    const rot = !val && /:\s*$/.test(t); const tit = !val && !rot && !/:/.test(t) && !/[.!?]$/.test(t);
    const abrir = url && !/^\d/.test(url[1]) ? (/^https?:/i.test(url[1]) ? url[1] : 'https://' + url[1]) : null;   // (v5.8.44) link que abre certinho (aftv.news sem https também)
    return `<div class="ac-l${tit ? ' tit' : ''}${rot ? ' rot' : ''}${val ? ' com' : ''}"><span>${esc(t)}</span>${abrir ? `<a class="ac-abrir" href="${esc(abrir)}" target="_blank" rel="noopener">abrir</a>` : ''}${val ? `<button type="button" data-cp="${esc(val)}" aria-label="Copiar">copiar</button>` : ''}</div>`; };
  const caixaDados = (dl) => `<div class="ac-caixa">${dl.texto.split('\n').map(linhaHtml).join('')}</div>`;
  const ligarCopiar = (raiz) => raiz.querySelectorAll('[data-cp]').forEach((b) => (b.onclick = () => { copiar(b.dataset.cp, 'Copiado! ✅'); b.textContent = '✓'; setTimeout(() => { b.textContent = 'copiar'; }, 1500); }));
  const ligarInstalar = () => { const box = $('#instalar'); if (!box) return; ligarCopiar(box); ligarApps(box); };
  RT.instalar = async () => { if (meuTipo()) { app().innerHTML = `<div class="pilha">${topo('Como instalar', true)}${instalarHtml()}<a class="bt sec" href="#/apps">🧭 Ver todos os apps e aparelhos</a></div>`; ligarInstalar(); } else RT.apps(); };
  // (v5.8.40) ✅ RENOVADO dentro do app: o resumo da conta renovada (igual ao "Dados da lista" do painel IPTV) para o cliente copiar o que quiser
  const ultimoRenovado = (eu) => (eu.pedidos || []).filter((p) => p.status === 'confirmado').sort((a, b) => new Date(b.resolvido_em) - new Date(a.resolvido_em))[0];
  RT.renovado = async (id) => {
    try { S.eu = await api('/flow/eu'); } catch (e) {}
    const eu = S.eu; const p = (eu.pedidos || []).find((x) => String(x.id) === String(id) && x.status === 'confirmado') || ultimoRenovado(eu); const dl = eu.dados_lista;
    if (p) ls.set('flow_rv_visto', String(p.id));
    app().innerHTML = `<div class="pilha">${topo('', true)}
      <div class="rv-hero"><span class="rv-ok" aria-hidden="true">✓</span><h2>Renovado!</h2>
        ${p ? `<p>${esc(mesesTxt(p.meses || p.meses_pedidos))}${p.valor != null ? ' · ' + brl(p.valor) : ''}</p>` : ''}
        <div class="rv-venc"><small>Válido até</small><b>${eu.vencimento ? dataBR(eu.vencimento) : '—'}</b></div>
        ${p && p.obs ? `<p class="rv-obs">📝 ${esc(p.obs)}</p>` : ''}
        ${p && p.recibo ? `<a class="rv-rec" href="#/recibo/${p.id}">🧾 Ver recibo nº ${String(p.recibo).padStart(6, '0')}</a>` : ''}</div>
      ${dl ? `<h3 class="ac-h">🔐 Seus dados de acesso <small>· ${esc(dl.nome || nomeTipo(dl.tipo))}</small></h3>
        <p class="sub">Toque em <b>copiar</b> ao lado do que precisar: usuário, senha, códigos do Downloader… ou copie tudo.</p>
        <div class="linha"><button class="bt" id="rv-tudo">📋 Copiar tudo</button><button class="bt sec" id="rv-env">📤 Mandar para mim</button></div>
        ${caixaDados(dl)}${instalarHtml()}`
      : `<div class="aviso am"><span>📺</span><span>Seus dados aparecem aqui assim que a Flow terminar o seu cadastro.</span></div>`}
      <a class="bt sec" href="#/inicio">🏠 Voltar ao início</a></div>`;
    app().querySelectorAll('.ac-caixa [data-cp]').forEach((b) => (b.onclick = () => { copiar(b.dataset.cp, 'Copiado! ✅'); b.textContent = '✓'; setTimeout(() => { b.textContent = 'copiar'; }, 1500); })); ligarInstalar();
    const t = $('#rv-tudo'); if (t) t.onclick = () => copiar(dl.texto, 'Tudo copiado! ✅');
    const e = $('#rv-env'); if (e) e.onclick = () => compartilhar(dl.texto, 'Meus dados de acesso · Central Flow IPTV');
  };
  RT.acesso = async () => {
    const eu = S.eu; const dl = eu.dados_lista;
    app().innerHTML = `<div class="pilha">${topo('Meus dados de acesso', true)}
      ${dl ? `<p class="sub">Tudo para configurar o seu aparelho (<b>${esc(dl.nome || nomeTipo(dl.tipo))}</b>). Toque em <b>copiar</b> ao lado do que precisar.</p>
        <div class="linha"><button class="bt" id="ac-tudo">📋 Copiar tudo</button><button class="bt sec" id="ac-env">📤 Mandar para mim</button></div>
        ${instalarHtml()}
        <h3 class="ac-h">🔐 Seus dados</h3>
        ${caixaDados(dl)}
        <p class="sub" style="text-align:center">Não coloque esses dados em grupos: eles são só seus. Dúvida? Fale com a Flow em 💬 Mensagens.</p>`
      : `<div class="aviso am"><span>📺</span><span>Seus dados de acesso aparecem aqui assim que a Flow terminar de cadastrar a sua conta. ${S.cfg.contato ? `<a href="${esc(S.cfg.contato)}" target="_blank" rel="noopener">Chamar a Flow no WhatsApp</a>` : ''}</span></div>${instalarHtml()}`}</div>`;
    app().querySelectorAll('.ac-caixa [data-cp]').forEach((b) => (b.onclick = () => { copiar(b.dataset.cp, 'Copiado! ✅'); b.textContent = '✓'; setTimeout(() => { b.textContent = 'copiar'; }, 1500); })); ligarInstalar();
    const tudo = $('#ac-tudo'); if (tudo) tudo.onclick = () => copiar(dl.texto, 'Tudo copiado! ✅');
    const env = $('#ac-env'); if (env) env.onclick = () => compartilhar(dl.texto, 'Meus dados de acesso · Flow IPTV');
  };

  // ---------------- renovar
  RT.renovar = async () => {
    const pm = Number(S.cfg.preco_mes) || 0; const desc = S.cfg.descontos || []; let m = 1;
    const valor = (n) => { let v = pm * n; const d = desc.filter((x) => n >= Number(x.meses)).sort((a, b) => b.meses - a.meses)[0]; if (d) v = Math.max(0, v - Number(d.desconto)); return Math.round(v * 100) / 100; };
    const ch = [1, 2, 3, 4, 5, 6, 12];
    app().innerHTML = `<div class="pilha">${topo('Renovar', true)}<p class="sub">Escolha quanto tempo. ${brl(pm)} por mês.</p>
      <div class="chips" id="ch">${ch.map((n) => `<button class="chip" data-n="${n}" aria-pressed="${n === 1}">${n === 12 ? '1 ano' : n}<small>${n === 12 ? '12 meses' : n === 1 ? 'mês' : 'meses'}</small></button>`).join('')}<button class="chip" data-n="outro" aria-pressed="false">Outro<small>você escolhe</small></button></div>
      <div id="livre" hidden class="pilha"><div class="passo"><button id="me" aria-label="Menos um mês">−</button><div><b id="mn">1</b><small id="mt">mês</small></div><button id="ma" aria-label="Mais um mês">+</button></div>
        <div class="anos">${[24, 36, 48, 60].map((n) => `<button data-n="${n}">${n / 12} anos</button>`).join('')}</div></div>
      <div class="total"><small>Total</small><b id="tv">${brl(valor(1))}</b><span id="tn"></span></div>
      <p class="sub" id="nv"></p><p class="msg"></p><button class="bt" id="ir">Pagar no Pix</button></div>`;
    const hoje = new Date().toISOString().slice(0, 10); const base = S.eu.vencimento && S.eu.vencimento > hoje ? S.eu.vencimento : hoje;
    const soma = (iso, n) => { const [y, mo, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + n, 1)); const u = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(d, u)); return t.toISOString().slice(0, 10); };
    const pinta = () => { $('#tv').textContent = brl(valor(m)); const eco = pm * m - valor(m); $('#tn').textContent = eco > 0 ? `Você economiza ${brl(eco)}` : mesesTxt(m); $('#mn').textContent = m; $('#mt').textContent = m === 1 ? 'mês' : 'meses' + (m >= 12 ? ` (${mesesTxt(m)})` : ''); $('#nv').textContent = 'Novo vencimento previsto: ' + dataBR(soma(base, m)); };
    $('#ch').onclick = (e) => { const b = e.target.closest('.chip'); if (!b) return; $('#ch').querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', x === b)); if (b.dataset.n === 'outro') { $('#livre').hidden = false; } else { $('#livre').hidden = true; m = Number(b.dataset.n); } pinta(); };
    $('#me').onclick = () => { m = Math.max(1, m - 1); pinta(); }; $('#ma').onclick = () => { m = Math.min(60, m + 1); pinta(); };
    $('.anos').onclick = (e) => { const b = e.target.closest('button'); if (b) { m = Number(b.dataset.n); pinta(); } };
    $('#ir').onclick = async () => { const b = $('#ir'); b.disabled = true; try { const r = await api('/flow/renovar', { body: { meses: m } }); S.pix = r; S.eu = null; location.hash = '#/pix/' + r.pedido.id; } catch (e) { $('.msg').className = 'msg erro'; $('.msg').textContent = e.message; } finally { b.disabled = false; } };
    pinta();
  };

  // ---------------- pix + comprovante + andamento
  RT.pix = async (id) => {
    const r = S.pix && S.pix.pedido && String(S.pix.pedido.id) === String(id) ? S.pix : await api('/flow/pedidos/' + Number(id) + '/pix'); S.pix = r; const p = r.pedido;
    const passos = [['ok', 'Pedido feito', quando(p.criado_em)], [p.comprovante || p.paguei || p.status !== 'pendente' ? 'ok' : 'ag', 'Pagamento no Pix', p.comprovante ? 'Comprovante enviado' : p.paguei ? 'Você avisou que pagou' : 'Aguardando você pagar'],
      [p.status === 'confirmado' ? 'ok' : p.comprovante || p.paguei ? 'ag' : '', 'Flow confere', p.status === 'confirmado' ? quando(p.resolvido_em) : 'Normalmente em poucos minutos'], [p.status === 'confirmado' ? 'ok' : '', 'Renovado', p.status === 'confirmado' ? 'Até ' + dataBR(p.venc_depois) : '']];
    const fim = p.status !== 'pendente';
    app().innerHTML = `<div class="pilha">${topo(fim ? 'Pedido de renovação' : 'Pague no Pix', true)}
      <div class="total"><small>${esc(mesesTxt(p.meses_pedidos))}</small><b>${brl(p.status === 'confirmado' ? p.valor : r.valor)}</b><span>${p.status === 'confirmado' ? '✅ Renovado até ' + dataBR(p.venc_depois) : 'Vencimento previsto: ' + dataBR(r.previsto)}</span></div>
      ${!fim ? (r.qr ? `<div class="qr"><img src="${r.qr}" alt="QR Code do Pix"></div><div class="copia"><code>${esc(r.pix)}</code><button id="cp">Copiar</button></div><p class="sub" style="text-align:center">Abra o app do seu banco → Pix → Ler QR ou Copia e Cola.</p>`
        : `<div class="aviso am"><span>⚠️</span><span>O Pix ainda não foi configurado. Fale com a Flow no WhatsApp para pagar.</span></div>`) : ''}
      ${p.status === 'recusado' ? `<div class="aviso ver"><span>❌</span><span>${esc(p.obs || 'Pagamento não encontrado. Fale com a Flow.')}</span></div>` : ''}
      <div class="cartao"><div class="linhat">${passos.map(([c, t, s]) => `<div class="${c}"><span><b>${t}</b>${s ? `<small>${esc(s)}</small>` : ''}</span></div>`).join('')}</div></div>
      ${!fim ? `<label class="bt ${p.comprovante ? 'sec' : 'verde'}" for="cf">📎 ${p.comprovante ? 'Trocar comprovante' : 'Enviar comprovante'}</label><input type="file" id="cf" accept="image/*,application/pdf" class="esconde">
        ${S.cfg.contato ? `<a class="bt sec" target="_blank" rel="noopener" href="${esc(S.cfg.contato)}?text=${encodeURIComponent(`Oi! Paguei a renovação de ${mesesTxt(p.meses_pedidos)} (${brl(r.valor)}). Pedido ${p.id}.`)}">💬 Avisar a Flow no WhatsApp</a>` : ''}
        ${p.paguei ? '<div class="aviso"><span>✅</span><span>Você avisou que pagou. A Flow está conferindo.</span></div>' : '<button class="bt verde" id="pg">✅ Já paguei</button>'}
        <button class="bt sec" id="at">Atualizar andamento</button><button class="link" id="cc">Cancelar este pedido</button>` : ''}
      ${p.status === 'confirmado' ? `<a class="bt" href="#/renovado/${p.id}">✅ Ver meus dados (renovado)</a><a class="bt sec" href="#/recibo/${p.id}">🧾 Ver recibo</a>` : ''}</div>`;
    const cp = $('#cp'); if (cp) cp.onclick = () => copiar(r.pix, 'Pix copiado! Cole no app do banco.');
    const cf = $('#cf'); if (cf) cf.onchange = async () => { const f = cf.files[0]; if (!f) return; try { toast('Enviando…'); const dataUrl = await lerArquivo(f); await api('/flow/pedidos/' + p.id + '/comprovante', { body: { dataUrl } }); toast('Comprovante enviado ✅'); S.pix = null; S.eu = null; RT.pix(id); } catch (e) { toast(e.message); } };
    const pg = $('#pg'); if (pg) pg.onclick = async () => { pg.disabled = true; try { await api('/flow/pedidos/' + p.id + '/paguei', { body: {} }); toast('Avisamos a Flow ✅'); S.pix = null; S.eu = null; RT.pix(id); } catch (e) { toast(e.message); pg.disabled = false; } };
    const at = $('#at'); if (at) at.onclick = () => { S.pix = null; S.eu = null; RT.pix(id); };
    const cc = $('#cc'); if (cc) cc.onclick = async () => { if (!confirm('Cancelar este pedido de renovação?')) return; await api('/flow/pedidos/' + p.id + '/cancelar', { body: {} }); S.eu = null; location.hash = '#/inicio'; };
  };
  function lerArquivo(f) { return new Promise((ok, falha) => { if (f.size > 12e6) return falha(new Error('Arquivo grande demais.')); if (f.type === 'application/pdf') { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => falha(new Error('Não deu para ler.')); return fr.readAsDataURL(f); }
    const u = URL.createObjectURL(f); const im = new Image(); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.85)); };
    im.onerror = () => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(f); }; im.src = u; }); }

  // ---------------- ✅ Já paguei (pagou por fora / direto para a Flow): avisa a Flow, que confere e confirma
  RT.paguei = async () => {
    const pm = Number(S.cfg.preco_mes) || 0; let m = 1;
    app().innerHTML = `<div class="pilha">${topo('Já paguei', true)}<p class="sub">Pagou direto para a Flow (Pix, dinheiro ou outro jeito)? Avise aqui: a Flow confere e o seu vencimento muda.</p>
      <div class="chips" id="ch">${[1, 2, 3, 6, 12].map((n) => `<button class="chip" data-n="${n}" aria-pressed="${n === 1}">${n === 12 ? '1 ano' : n}<small>${n === 12 ? '12 meses' : n === 1 ? 'mês' : 'meses'}</small></button>`).join('')}<button class="chip" data-n="outro" aria-pressed="false">Outro<small>meses</small></button></div>
      <label class="campo" id="lo" hidden><span>Quantos meses?</span><input type="number" min="1" max="60" value="1" id="mo"></label>
      <label class="campo"><span>Como pagou? (opcional)</span><input id="ob" maxlength="300" placeholder="Ex.: Pix no dia 10, R$ 35"></label>
      <label class="bt sec" for="cf">📎 Anexar comprovante (opcional)</label><input type="file" id="cf" accept="image/*,application/pdf" class="esconde"><p class="sub" id="cn"></p>
      <p class="msg"></p><button class="bt verde" id="ir">✅ Avisar que paguei</button></div>`;
    let arq = null;
    $('#ch').onclick = (e) => { const b = e.target.closest('.chip'); if (!b) return; $('#ch').querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#lo').hidden = b.dataset.n !== 'outro'; if (b.dataset.n !== 'outro') m = Number(b.dataset.n); };
    $('#cf').onchange = async () => { const f = $('#cf').files[0]; if (!f) return; try { arq = await lerArquivo(f); $('#cn').textContent = '📎 ' + f.name; } catch (e) { toast(e.message); } };
    $('#ir').onclick = async () => { const b = $('#ir'); b.disabled = true; try { if (!$('#lo').hidden) m = Math.max(1, Math.min(60, Number($('#mo').value) || 1));
        const r = await api('/flow/renovar', { body: { meses: m, paguei: true, obs: $('#ob').value } }); if (arq) await api('/flow/pedidos/' + r.pedido.id + '/comprovante', { body: { dataUrl: arq } });
        S.eu = null; S.pix = null; toast('Pronto! A Flow vai conferir ✅'); location.hash = '#/pix/' + r.pedido.id; } catch (e) { $('.msg').className = 'msg erro'; $('.msg').textContent = e.message; b.disabled = false; } };
  };

  // ---------------- recibos
  RT.recibos = async () => {
    const l = (S.eu.pedidos || []).filter((p) => p.tipo === 'renovacao' && ['confirmado', 'pendente', 'recusado'].includes(p.status));
    app().innerHTML = `<div class="pilha">${topo('Recibos e pedidos', true)}${l.length ? `<div class="lista">${l.map((p) => `<a class="item" href="#/${p.status === 'confirmado' ? 'recibo' : 'pix'}/${p.id}"><span><b>${p.status === 'confirmado' ? (p.origem === 'bonus' ? '🎁 ' : '') + 'Recibo nº ' + String(p.recibo).padStart(6, '0') : 'Pedido ' + p.id}</b><small>${esc(mesesTxt(p.meses || p.meses_pedidos))} · ${dataBR(String(p.resolvido_em || p.criado_em).slice(0, 10))}</small></span>
      <span class="selo ${p.status === 'confirmado' ? '' : p.status === 'pendente' ? 'am' : 'ver'}">${p.status === 'confirmado' ? (p.origem === 'bonus' ? 'grátis' : brl(p.valor)) : p.status === 'pendente' ? 'aguardando' : 'recusado'}</span></a>`).join('')}</div>` : '<p class="sub">Nenhuma renovação ainda. Quando a Flow confirmar, o recibo aparece aqui.</p>'}</div>`;
  };
  RT.recibo = async (id) => {
    const p = (S.eu.pedidos || []).find((x) => String(x.id) === String(id) && x.status === 'confirmado'); if (!p) throw new Error('Recibo não encontrado.');
    const n = String(p.recibo).padStart(6, '0'); const t = `🧾 Recibo ${marca()} nº ${n}\nCliente: ${S.eu.nome}\nUsuário: ${S.eu.usuario || '—'}\nRenovação: ${mesesTxt(p.meses)}\nValor: ${brl(p.valor)}\nPago em: ${dataBR(String(p.resolvido_em).slice(0, 10))}\nVencimento: ${dataBR(p.venc_antes)} → ${dataBR(p.venc_depois)}`;
    app().innerHTML = `<div class="pilha">${topo('Recibo', true)}<div class="recibo"><h3>${esc(marca())}<small>Recibo nº ${n}</small></h3>
      ${[['Cliente', S.eu.nome], ['Usuário', S.eu.usuario || '—'], ['Renovação', mesesTxt(p.meses) + (p.origem === 'bonus' ? ' (🎁 mês grátis)' : '')], p.origem === 'bonus' ? ['Motivo', 'Indicou ' + (p.bonus_de || 'um amigo')] : ['Valor pago', brl(p.valor)], ['Forma', p.origem === 'bonus' ? 'Prêmio de indicação' : p.origem === 'fora' ? 'Pago direto à Flow' : 'Pix pelo app'], ['Confirmado em', quando(p.resolvido_em)], ['Vencimento anterior', dataBR(p.venc_antes)], ['Novo vencimento', dataBR(p.venc_depois)]].map(([a, b]) => `<div class="l"><span>${a}</span><b>${esc(b)}</b></div>`).join('')}</div>
      <div class="linha nao-imprime"><button class="bt sec" id="cm">📤 Compartilhar</button>${nativo ? '' : '<button class="bt sec" id="pr">⬇️ Salvar PDF</button>'}</div></div>`;
    $('#cm').onclick = () => compartilhar(t, 'Recibo ' + n); const pr = $('#pr'); if (pr) pr.onclick = () => window.print();
  };

  // ---------------- mensagens
  RT.mensagens = async () => {
    const l = S.eu.mensagens || [];
    app().innerHTML = `<div class="pilha">${topo('Mensagens', true)}${l.length ? l.map((m, i) => `<div class="cartao pilha"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(m.titulo)}</b><small class="sub">${quando(m.criado_em)}</small></div><div class="mensagem">${esc(m.texto)}</div>
      <div class="linha"><button class="bt sec peq" data-cp="${i}">📋 Copiar</button><button class="bt sec peq" data-sh="${i}">📤 Enviar</button></div></div>`).join('') : '<p class="sub">Nenhuma mensagem ainda. Quando a Flow confirmar uma renovação, os seus dados de acesso chegam aqui.</p>'}</div>`;
    app().onclick = (e) => { const c = e.target.closest('[data-cp]'), s = e.target.closest('[data-sh]'); if (c) copiar(l[c.dataset.cp].texto, 'Mensagem copiada!'); if (s) compartilhar(l[s.dataset.sh].texto); };
    if (l.some((m) => !m.lida)) { api('/flow/mensagens/lidas', { body: {} }).then(() => { l.forEach((m) => (m.lida = true)); desenharNav('mensagens'); }).catch(() => {}); }
  };
  window.addEventListener('hashchange', () => { app().onclick = null; });

  // ---------------- indique e ganhe (anúncio de venda com o ET)
  RT.indique = async () => {
    const eu = S.eu; const link = SITE + '/?ind=' + encodeURIComponent(eu.codigo); const mm = S.cfg.indicacao_meses > 1 ? S.cfg.indicacao_meses + ' meses' : '1 mês';
    const convite = `📺 Assisto TV com a *${marca()}* e recomendo!\n\n✅ Filmes, séries, esportes e canais ao vivo\n✅ Funciona na Smart TV, TV Box, celular e computador\n✅ Renovação fácil no Pix, direto pelo app\n✅ Atendimento pelo WhatsApp\n\nUse o meu código *${eu.codigo}* ao criar a sua conta:\n${link}`;
    const ok = (eu.indicados || []).filter((x) => x.renovou).length;
    app().innerHTML = `<div class="pilha">${topo('', true)}<div class="anuncio"><span class="tag">Indique e ganhe</span><h1>Indicou,<br>assinou,<br><b>ganhou ${mm}.</b></h1>
      <ul><li>Seu amigo cria a conta com o seu código</li><li>Na primeira renovação dele, você ganha ${mm} grátis</li><li>Sem limite: 5 amigos, 5 meses</li></ul><div style="height:150px"></div>${mascote('mascote')}</div>
      <div class="codigo"><span><small class="sub">Seu código</small><br><b>${esc(eu.codigo)}</b></span><button id="cc">Copiar</button></div>
      <a class="bt verde" target="_blank" rel="noopener" href="${esc(zap(convite))}">💬 Mandar no WhatsApp</a><div class="linha"><button class="bt sec" id="cl">🔗 Copiar link</button><button class="bt sec" id="sh">📤 Outros apps</button></div>
      <p class="sub">Dica: mande nos seus grupos de família, do trabalho e do futebol. Quanto mais gente, mais meses grátis.</p>
      <div class="cartao pilha"><h3>Seus amigos (${(eu.indicados || []).length})</h3>${(eu.indicados || []).length ? `<div class="lista">${eu.indicados.map((x) => `<div class="item"><span><b>${esc(x.nome)}</b><small>${x.bonus_em ? `🎁 Você ganhou ${mm} grátis em ${dataBR(String(x.bonus_em).slice(0, 10))}` : x.renovou ? 'Renovou! Seu mês grátis está a caminho' : 'Aguardando a 1ª renovação dele'} · desde ${dataBR(String(x.desde).slice(0, 10))}</small></span><span class="selo ${x.bonus_em ? '' : x.renovou ? 'am' : 'cin'}">${x.bonus_em ? '🎁 você ganhou' : x.renovou ? 'liberado' : 'aguardando'}</span></div>`).join('')}</div>`
        : '<p class="sub">Ninguém ainda. Mande o seu código agora!</p>'}${ok ? `<p class="sub">🎉 ${ok} indicação(ões) valendo prêmio. A Flow confirma e coloca os meses no seu vencimento.</p>` : ''}${eu.indicado_por ? `<p class="sub">Você entrou com o código <b>${esc(eu.indicado_por)}</b>.</p>` : ''}</div></div>`;
    $('#cc').onclick = () => copiar(eu.codigo, 'Código copiado!'); $('#cl').onclick = () => copiar(link, 'Link copiado!'); $('#sh').onclick = () => compartilhar(convite, 'Indique e ganhe');
  };

  // ---------------- conta
  RT.conta = async () => {
    const eu = S.eu;
    app().innerHTML = `<div class="pilha">${topo('Minha conta', true)}<div class="cartao"><b>${esc(eu.nome)}</b><p class="sub">WhatsApp ${esc(eu.whatsapp)}${eu.usuario ? ' · usuário ' + esc(eu.usuario) : ''}</p></div>
      <div class="campo"><span>Onde você assiste (até 2)</span><div class="apps" id="aps">${(S.cfg.apps || []).map((a) => `<button type="button" class="app" aria-pressed="${(eu.apps || []).includes(a)}" data-a="${esc(a)}"><b>✓</b>${esc(a)}</button>`).join('')}</div></div>
      <a class="bt sec" href="#/ligar">📺 ${eu.usuario ? 'Trocar usuário do IPTV' : 'Ligar usuário do IPTV'}</a><a class="bt sec" href="#/esqueci">🔑 Esqueci usuário/senha</a><a class="bt sec" href="#/teste">🎁 Teste grátis</a>
      ${S.cfg.contato ? `<a class="bt sec" href="${esc(S.cfg.contato)}" target="_blank" rel="noopener">💬 Falar com a Flow</a>` : ''}
      <details class="cartao"><summary><b>Trocar a senha</b></summary><form id="fs" class="pilha" style="margin-top:12px"><label class="campo"><span>Senha atual</span><input type="password" name="atual" required></label><label class="campo"><span>Nova senha</span><input type="password" name="nova" minlength="6" required></label><p class="msg"></p><button class="bt" type="submit">Salvar nova senha</button></form></details>
      ${nativo ? '' : `<button class="bt sec" type="button" data-instalar-app>📲 Instalar o app no celular</button><p class="sub">Android: 1 toque. iPhone: passo a passo com desenho.</p>`}<button class="bt sec" id="sair">Sair da conta</button></div>`;
    const aps = $('#aps'); aps.onclick = async (e) => { const b = e.target.closest('.app'); if (!b) return; const on = b.getAttribute('aria-pressed') === 'true'; if (!on && aps.querySelectorAll('[aria-pressed=true]').length >= 2) return toast('Escolha no máximo 2.'); b.setAttribute('aria-pressed', !on);
      try { const r = await api('/flow/apps', { method: 'PUT', body: { apps: [...aps.querySelectorAll('[aria-pressed=true]')].map((x) => x.dataset.a) } }); eu.apps = r.apps; toast('Salvo.'); } catch (x) { toast(x.message); } };
    form($('#fs'), async (d) => { const r = await api('/flow/senha', { method: 'PUT', body: Object.fromEntries(d) }); entrarCom(r.token); toast('Senha trocada ✅'); $('#fs').reset(); });
    $('#sair').onclick = () => sair();
  };

  // ---------------- (v5.8.12) 🔔 avisos no celular do cliente (sem APK): vencimento chegando, renovação confirmada, mensagens
  const pushPossivel = () => { try { return !nativo && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && (location.protocol === 'https:' || location.hostname === 'localhost'); } catch (e) { return false; } };
  const b64bytes = (b64) => { const p = '='.repeat((4 - (b64.length % 4)) % 4); const t = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...t].map((c) => c.charCodeAt(0))); };
  async function avisosLigados() { try { if (!pushPossivel() || Notification.permission !== 'granted') return false; const r = await navigator.serviceWorker.getRegistration(); return !!(r && await r.pushManager.getSubscription()); } catch (e) { return false; } }
  async function ligarAvisos() {
    const ios = window.InstalarApp && window.InstalarApp.ios, inst = window.InstalarApp && window.InstalarApp.instalado();
    if (ios && !inst) { toast('No iPhone, primeiro coloque o app na tela de início.'); if (window.InstalarApp) window.InstalarApp.abrir(); return false; }
    if (!pushPossivel()) { toast('Este navegador não aceita avisos. Use o Chrome ou instale o app pelo site.'); return false; }
    const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Os avisos ficaram bloqueados. Libere as notificações deste site nas configurações do navegador.'); return false; }
    const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    const { chave } = await fetch(API.replace(/\/$/, '') + '/publico/push-chave').then((r) => r.json());
    let sub = await reg.pushManager.getSubscription();
    if (!sub) { try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64bytes(chave) }); } catch (e) { toast('Não consegui ligar os avisos neste navegador. Tente pelo Chrome.'); return false; } }
    await api('/flow/push', { method: 'POST', body: { inscricao: sub.toJSON() } }); toast('🔔 Avisos ligados!'); return true;
  }
  const cartaoAvisos = () => (pushPossivel() || (window.InstalarApp && window.InstalarApp.ios)) && !nativo ? `<div class="cartao avisos-cel" id="avisos-cel"><span class="ac-ic" aria-hidden="true">🔔</span><div><b>Avisar antes de vencer</b><small>No celular: 5, 3 e 1 dia antes, e quando a renovação for confirmada.</small></div><button class="bt peq" id="ac-lig" type="button">Ligar</button></div>` : '';
  function exigirAvisosFlow() {
    window.InstalarApp.exigirAvisos({ texto: 'Para receber o aviso antes do seu plano vencer, ative as notificações.', ok: avisosLigados,
      ligar: async () => { const ok = await ligarAvisos(); const c = $('#avisos-cel'); if (ok && c) c.remove(); return ok; },
      sync: async () => { const r = await navigator.serviceWorker.getRegistration(); const sub = r && await r.pushManager.getSubscription(); if (!sub) return false; await api('/flow/push', { method: 'POST', body: { inscricao: sub.toJSON(), silencioso: true } }); return true; },
      itens: ['Aviso 5, 3 e 1 dia antes de vencer', 'Renovação confirmada na hora', 'Mensagens e respostas da Flow'], pular: true });
  }
  { const _ini = RT.inicio; RT.inicio = async (...a) => { await _ini(...a); prepararAvisos().catch(() => {}); }; }
  // ====================================================================
  // (v5.8.22) 📲 passo a passo do aplicativo que o cliente usa + 🔄 pedir troca de aplicativo
  // ====================================================================
  const mdTxt = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const iniApp = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  async function guiasDoCliente() {
    const box = document.createElement('div'); box.className = 'guias-box'; const ref = app().querySelector('.brilho'); if (!ref) return; ref.before(box);
    let G = []; try { G = (await api('/flow/guias')).guias || []; ls.set('flow_guias', JSON.stringify(G)); } catch (e) { try { G = JSON.parse(ls.get('flow_guias') || '[]'); } catch (x) { G = []; } }
    const tipo = S.eu.tipo_painel || 'IPTV'; const eu = S.eu;
    // (v5.8.44) 📲 SEU APLICATIVO, organizado: o app dele (logo + nome), os dados para entrar (usuário, senha e o código 654 só no Lótus/Zuxo) e o passo a passo daquele app
    const lin = (r, v, cp) => `<div class="ma-l"><small>${r}</small><b>${esc(v)}</b>${cp !== false ? `<button type="button" data-cp="${esc(v)}" aria-label="Copiar ${esc(r)}">copiar</button>` : ''}</div>`;
    const i_ = { lotus: '654', ...(S.cfg.instalar || {}) };
    const dadosApp = eu.usuario ? `<div class="ma-dados"><h4>🔐 Dados para entrar no app</h4>
        ${tipo === 'LÓTUS' || tipo === 'ZUXO' ? lin('Código de parceria', i_.lotus) : ''}${lin('Usuário', eu.usuario)}${eu.senha_iptv ? lin('Senha', eu.senha_iptv) : '<div class="ma-l"><small>Senha</small><b>na mensagem da Flow</b></div>'}
        ${eu.dados_lista ? '<a class="ma-mais" href="#/acesso">📺 Ver todos os dados (links, DNS, M3U) ›</a>' : ''}</div>` : '';
    const guia = !['IPTV', 'UNI - FLOW', 'LÓTUS', 'ZUXO'].includes(tipo) ? G.find((g) => [nomeTipo(tipo), tipo].some((n) => String(g.nome).toLowerCase() === String(n).toLowerCase())) : null;
    const pa = appPrincipal(tipo);   // (v5.8.45) o app dele no catálogo (ex.: Uni Flow, FLOW User, Lótus Player)
    const topo = `<div class="ma-topo">${logoApp(tipo, 'g')}<div class="ma-nome"><b>${esc(pa ? pa.nome : nomeTipo(tipo))}</b><small>Seu acesso: ${esc(nomeTipo(tipo))}${pa && pa.disp.length ? ' · ' + pa.disp.map((d) => DISP[d].replace(/^\S+\s/, '')).join(', ') : ''}</small></div>${eu.tipo_definido ? '<span class="ma-ok">✓ confirmado</span>' : ''}</div>`;
    // (v5.8.44) 🆘 travou? dicas rápidas antes de chamar a Flow
    const ajuda = `<details class="ma-ajuda"><summary>🆘 Travou ou não carrega? Resolva em 1 minuto</summary><ol>
        <li><b>Feche e abra o app</b> de novo (tire ele dos apps abertos).</li>
        <li><b>Confira a validade</b>: ${eu.vencimento ? `a sua vai até <b>${dataBR(eu.vencimento)}</b>` : 'veja no cartão acima'}.</li>
        <li><b>Desligue o roteador da tomada</b> por 30 segundos e ligue de novo.</li>
        <li><b>Confira usuário e senha</b> no app: use o botão copiar acima para não errar nenhuma letra.</li>
        <li>Na TV Box ou Fire Stick: <b>reinicie o aparelho</b>.</li></ol>
        ${S.cfg.contato ? `<a class="bt sec" href="${esc(S.cfg.contato)}" target="_blank" rel="noopener">💬 Ainda não foi? Chamar a Flow</a>` : ''}</details>`;
    box.innerHTML = `<h3 class="g-h">📲 Seu aplicativo</h3><section class="ma">${topo}${dadosApp}${guia ? '' : instalarHtml()}${ajuda}</section>
      <div id="ma-guia"></div>
      <a class="item" href="#/apps"><span><b>🧭 Apps e aparelhos</b><small>Veja qual app usar na sua TV, TV Box, Fire Stick ou celular</small></span><span>›</span></a>
      <button class="item g-troca" type="button" id="g-troca"><span><b>📲 Uso outro aplicativo</b><small>Escolha o app que você usa: mostramos o passo a passo dele</small></span><span>›</span></button>`;
    ligarInstalar(); ligarCopiar(box.querySelector('.ma')); $('#g-troca').onclick = () => escolherApp();
    if (!guia) return;
    const gbox = $('#ma-guia');
    const meus = [guia];
    const card = (g, aberto) => `<details class="guia" style="--c:${esc(g.cor)}" ${aberto ? 'open' : ''}><summary><span class="g-logo">${g.logo ? `<img src="${esc(img(g.logo))}" alt="">` : `<span>${esc(iniApp(g.nome))}</span>`}</span><span class="g-t"><b>${esc(g.nome)}</b><small>Como assistir na sua TV · ${g.passos.length} passos</small></span><i class="g-seta">›</i></summary>
      <ol class="g-passos">${g.passos.map((p, i) => `<li><span>${i + 1}</span><p>${mdTxt(p)}</p></li>`).join('')}</ol>
      ${g.link || g.video ? `<div class="linha">${g.link ? `<a class="bt" href="${esc(g.link)}" target="_blank" rel="noopener">${esc(g.link_rotulo || 'Baixar o aplicativo')}</a>` : ''}${g.video ? `<a class="bt sec" href="${esc(g.video)}" target="_blank" rel="noopener">▶️ Ver o vídeo</a>` : ''}</div>` : ''}
      ${g.dica ? `<p class="g-dica">💡 ${esc(g.dica)}</p>` : ''}</details>`;
    gbox.innerHTML = card(guia, true);
  }
  // (v5.8.44) 📲 o cliente escolhe o app que usa (com logo). Se a Flow não marcou o tipo do acesso, já passa a valer; se é outro, a Flow é avisada para trocar.
  function escolherApp() {
    const atual = S.eu.tipo_painel || 'IPTV'; const ordem = ['UNI - FLOW', 'IPTV', 'LÓTUS', 'ZUXO', 'HD PLAYER tvs', 'FLEX PLAYER', 'BOLT', 'BRASIL IPTV', 'P2P AMERICANO'];
    const fundo = document.createElement('div'); fundo.className = 'folha-f';
    fundo.innerHTML = `<div class="folha-c"><div class="folha-pega"></div><h2>📲 Qual aplicativo você usa?</h2><p class="sub">Toque no app que está na sua TV ou no celular.</p>
      <div class="ea-grade">${ordem.map((t) => `<button type="button" class="ea-op ${t === atual ? 'on' : ''}" data-ea="${esc(t)}">${logoApp(t, 'g')}<b>${esc(nomeTipo(t))}</b><small>${esc(SUB_APP[t] || 'App parceiro')}</small></button>`).join('')}</div>
      <p class="msg"></p><button class="link" type="button" id="ea-x">Fechar</button></div>`;
    document.body.appendChild(fundo); const fechar = () => fundo.remove();
    fundo.addEventListener('click', async (e) => { if (e.target === fundo || e.target.id === 'ea-x') return fechar();
      const b = e.target.closest('[data-ea]'); if (!b) return; if (b.dataset.ea === atual) return fechar();
      try { const r = await api('/flow/meu-app', { body: { tipo: b.dataset.ea } }); fechar();
        if (r.vale) { toast(`Pronto! Agora mostramos o passo a passo do ${nomeTipo(b.dataset.ea)} ✅`); S.eu = null; rotear(); }
        else { toast(`A Flow foi avisada: o seu acesso é ${nomeTipo(atual)}. Para usar o ${nomeTipo(b.dataset.ea)} ela troca o acesso e chama você 💬`); }
      } catch (x) { const m = fundo.querySelector('.msg'); m.className = 'msg erro'; m.textContent = x.message; } });
  }
  function trocaApp(G) {
    const atual = S.eu.apps || []; const ops = (S.cfg.apps || []).filter((a) => !atual.includes(a));
    const fundo = document.createElement('div'); fundo.className = 'folha-f';
    fundo.innerHTML = `<form class="folha-c" id="tf"><div class="folha-pega"></div><h2>🔄 Trocar de aplicativo</h2><p class="sub">Hoje você usa: <b>${esc(atual.join(' e ') || 'nenhum marcado')}</b></p>
      <div class="g-ops">${ops.map((a, i) => { const g = G.find((x) => x.nome === a) || { cor: '#8E44FF' }; return `<label class="g-op" style="--c:${esc(g.cor)}"><input type="radio" name="para" value="${esc(a)}" ${i === 0 ? 'checked' : ''}><span class="g-logo">${g.logo ? `<img src="${esc(img(g.logo))}" alt="">` : `<span>${esc(iniApp(a))}</span>`}</span><b>${esc(a)}</b></label>`; }).join('')}</div>
      <label class="campo"><span>Em qual aparelho? (opcional)</span><input name="aparelho" maxlength="60" placeholder="Ex.: TV Samsung da sala, TV Box"></label>
      <label class="campo"><span>Quer contar algo? (opcional)</span><textarea name="obs" maxlength="300" rows="2" placeholder="Ex.: o app atual está travando"></textarea></label>
      <p class="msg"></p><button class="bt" type="submit">Pedir a troca</button><button class="link" type="button" id="tf-x">Agora não</button></form>`;
    document.body.appendChild(fundo); const fechar = () => fundo.remove();
    fundo.addEventListener('click', (e) => { if (e.target === fundo || e.target.id === 'tf-x') fechar(); });
    fundo.querySelector('#tf').onsubmit = async (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); const m = fundo.querySelector('.msg');
      try { await api('/flow/troca-app', { body: d }); fechar(); toast('Pedido enviado! A Flow chama você no WhatsApp 💬'); S.eu = null; } catch (x) { m.className = 'msg erro'; m.textContent = x.message; } };
  }
  { const _ini2 = RT.inicio; RT.inicio = async (...a) => { await _ini2(...a); if (S.eu && S.eu.usuario) guiasDoCliente().catch(() => {}); }; }

  // ====================================================================
  // (v5.8.22) 🛠️ aviso de manutenção: faixa em todas as telas e um aviso na tela na primeira vez
  // ====================================================================
  let manutEm = 0, manutDado = null;
  async function manutencao() {
    if (Date.now() - manutEm > 60000) { try { manutDado = await api('/flow/manutencao'); manutEm = Date.now(); ls.set('flow_manut', JSON.stringify(manutDado)); } catch (e) { try { manutDado = JSON.parse(ls.get('flow_manut') || 'null'); } catch (x) { manutDado = null; } } }
    let f = document.getElementById('manut-faixa');
    if (!manutDado || !manutDado.ativo) { if (f) f.remove(); document.body.classList.remove('em-manut'); return; }
    if (!f) { f = document.createElement('div'); f.id = 'manut-faixa'; f.setAttribute('role', 'status'); document.body.prepend(f); }
    document.body.classList.add('em-manut');
    f.innerHTML = `<span class="mf-ic">🛠️</span><span><b>${esc(manutDado.titulo)}</b><small>${esc(manutDado.texto)}${manutDado.previsao ? ` · Previsão: ${esc(manutDado.previsao)}` : ''}</small></span>`;
    const visto = ls.get('flow_manut_visto'); if (visto !== String(manutDado.desde)) { ls.set('flow_manut_visto', String(manutDado.desde));
      const m = document.createElement('div'); m.className = 'folha-f'; m.innerHTML = `<div class="folha-c manut-c"><div class="manut-ic">🛠️</div><h2>${esc(manutDado.titulo)}</h2><p>${esc(manutDado.texto)}</p>${manutDado.previsao ? `<p><b>Previsão: ${esc(manutDado.previsao)}</b></p>` : ''}<p class="sub">Não precisa reinstalar nem mudar nada. Assim que voltar, avisamos aqui.</p><button class="bt" type="button">Entendi</button></div>`;
      document.body.appendChild(m); m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('button')) m.remove(); }); }
  }
  { const _rot = rotear; window.addEventListener('hashchange', () => manutencao().catch(() => {})); setTimeout(() => manutencao().catch(() => {}), 800); setInterval(() => { if (!document.hidden) manutencao().catch(() => {}); }, 120000); }
  async function prepararAvisos() { const c = $('#avisos-cel'); if (!c) return; if (await avisosLigados()) { c.remove(); return; } $('#ac-lig').onclick = async (e) => { e.currentTarget.disabled = true; try { if (await ligarAvisos()) c.remove(); } catch (x) { toast(x.message); } const b = $('#ac-lig'); if (b) b.disabled = false; }; }

  // ---------------- 📲 instalar o app pelo site (sem APK): Android 1 toque, iPhone passo a passo
  RT.baixar = async () => {
    app().innerHTML = `<div class="pilha">${topo('Instalar o app', true)}
      <div class="apk-hero"><div class="apk-hero-et">${mascote()}</div><div><h2>Flow no seu celular</h2><div class="apk-chips"><span>⚡ Abre em 1 toque</span><span>🔄 Sempre atualizado</span><span>🔔 Avisa do vencimento</span></div></div></div>
      <div class="cartao alt-app"><b>Sem baixar arquivo, sem aviso de segurança</b><p class="sub">Funciona no Android e no iPhone. O ícone vai para a tela do celular e o app se atualiza sozinho.</p><button class="bt" type="button" data-instalar-app>📲 Instalar o app agora</button></div>
      ${S.cfg.contato ? `<a class="bt sec" href="${esc(S.cfg.contato)}" target="_blank" rel="noopener">💬 Ajuda no WhatsApp</a>` : ''}</div>`;
  };

  // ---------------- avisos de vencimento (APK: notificação 5, 3 e 1 dia antes, às 10h)
  async function avisosLocais() {
    const LN = nativo && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications; if (!LN || !S.eu || !S.eu.vencimento) return;
    try {
      const p = await LN.checkPermissions(); if (p.display !== 'granted') { const q = await LN.requestPermissions(); if (q.display !== 'granted') return; }
      const ids = [5101, 5103, 5105, 5100]; await LN.cancel({ notifications: ids.map((id) => ({ id })) }).catch(() => {});
      const [y, m, d] = S.eu.vencimento.split('-').map(Number); const lista = [];
      for (const [dias, id] of [[5, 5105], [3, 5103], [1, 5101], [0, 5100]]) { const at = new Date(y, m - 1, d - dias, 10, 0, 0); if (at > new Date()) lista.push({ id, title: dias ? `Sua ${marca()} vence em ${dias} dia${dias > 1 ? 's' : ''}` : `Sua ${marca()} vence hoje`, body: 'Toque para renovar no Pix em 1 minuto.', schedule: { at, allowWhileIdle: true } }); }
      if (lista.length) await LN.schedule({ notifications: lista });
    } catch (e) {}
  }

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.token) { S.eu = null; const r = location.hash.replace(/^#\/?/, '').split('/')[0]; if (['inicio', 'mensagens', 'recibos', ''].includes(r)) rotear(); } });
  window.addEventListener('hashchange', rotear);
  (async function () {
    // (v5.8.4) a configuração (parceiros, faixa, logo, preços) fica guardada no aparelho: se o servidor estiver acordando
    // depois de uma atualização, o site mostra a última que veio e tenta de novo sozinho — nada some.
    let guardada = null; try { guardada = JSON.parse(ls.get('flow_cfg') || 'null'); } catch (e) {}
    const buscar = async (n) => { for (let i = 0; i < n; i++) { try { const c = await api('/flow/config'); ls.set('flow_cfg', JSON.stringify(c)); return c; } catch (e) { await new Promise((r) => setTimeout(r, 2500 + i * 2500)); } } return null; };
    if (guardada) { S.cfg = guardada; buscar(1).then((c) => { if (c && JSON.stringify(c) !== JSON.stringify(guardada)) { S.cfg = c; rotear(); } else if (!c) buscar(6).then((c2) => { if (c2) { S.cfg = c2; rotear(); } }); }); }
    else { S.cfg = (await buscar(3)) || { marca: 'Flow Connection', apps: [], preco_mes: 0 }; if (!S.cfg.parceiros) buscar(6).then((c2) => { if (c2) { S.cfg = c2; rotear(); } }); }
    document.title = NOME_APP; rotear();
    if (!nativo && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  })();
})();
