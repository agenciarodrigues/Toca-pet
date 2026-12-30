// ======================================================================
// (v5.8.5) 📲 INSTALAR O APP — o MESMO arquivo no site da Pata & Lar e no site do Flow.
//  • Android (Chrome, Samsung, Edge…): botão "Instalar" de um toque (vira app de verdade, com ícone).
//    Se o navegador não oferecer o toque único, mostra o caminho pelo menu ⋮ com desenho.
//  • iPhone/iPad: passo a passo ilustrado (Compartilhar › Adicionar à Tela de Início › Adicionar)
//    e, depois de instalado, como ligar as notificações.
//  • Faixa automática no topo convidando a instalar (some por 3 dias quando a pessoa fecha).
//  • Não aparece se já está aberto como app (instalado) nem dentro do APK.
//  Uso: InstalarApp.iniciar({ nome, icone, cor, cor2, escuro, apk, notificacoes, faixa }) e InstalarApp.abrir()
// ======================================================================
(function () {
  'use strict';
  const ua = navigator.userAgent || '';
  const IOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ANDROID = /Android/i.test(ua);
  const IOS_CHROME = IOS && /CriOS|EdgiOS|FxiOS/i.test(ua);
  const DENTRO_APP = /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat|Twitter/i.test(ua);
  const NATIVO = !!(window.Capacitor && (typeof window.Capacitor.isNativePlatform === 'function' ? window.Capacitor.isNativePlatform() : window.Capacitor.platform && window.Capacitor.platform !== 'web'));
  const instalado = () => { try { return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true; } catch (e) { return false; } };
  let pedido = null; let C = { nome: 'o app', icone: 'icone-192.png', cor: '#FF8A3D', cor2: '#FFD45C', escuro: false, apk: '', notificacoes: true, faixa: true };
  const ouvintes = [];
  addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); pedido = ev; ouvintes.forEach((f) => { try { f(); } catch (e) { /* ok */ } }); });
  addEventListener('appinstalled', () => { pedido = null; fechar(); tirarFaixa(); guardar('ia_instalado', '1'); });
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ok */ } };
  const guardarS = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* ok */ } };
  const ler = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- estilo (próprio, para funcionar igual nos dois sites)
  function estilo() {
    if (document.getElementById('ia-css')) return;
    const s = document.createElement('style'); s.id = 'ia-css';
    s.textContent = `
.ia-fundo{position:fixed;inset:0;z-index:2147483000;background:rgba(10,6,20,.62);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;animation:ia-f .2s ease}
.ia-folha{--ia-c:${C.cor};--ia-c2:${C.cor2};width:min(560px,100%);max-height:92vh;overflow:auto;background:${C.escuro ? '#171029' : '#FFFCF7'};color:${C.escuro ? '#F1ECFF' : '#2B1B12'};border-radius:26px 26px 0 0;padding:22px 18px calc(env(safe-area-inset-bottom) + 22px);box-shadow:0 -20px 60px rgba(0,0,0,.35);animation:ia-s .28s cubic-bezier(.2,.9,.3,1.2);font-family:inherit}
@media (min-width:700px){.ia-fundo{align-items:center}.ia-folha{border-radius:26px}}
.ia-folha *{box-sizing:border-box}
.ia-cab{display:flex;gap:14px;align-items:center;margin-bottom:14px}
.ia-cab img{width:58px;height:58px;border-radius:16px;box-shadow:0 6px 18px rgba(0,0,0,.25);flex:none;object-fit:cover}
.ia-cab h2{margin:0;font-size:21px;line-height:1.2}
.ia-cab p{margin:2px 0 0;font-size:14px;opacity:.75}
.ia-x{margin-left:auto;align-self:flex-start;background:none;border:0;font-size:22px;color:inherit;opacity:.6;cursor:pointer;padding:4px 8px}
.ia-vant{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 16px;padding:0;list-style:none}
.ia-vant li{font-size:13px;font-weight:700;padding:6px 10px;border-radius:99px;background:${C.escuro ? 'rgba(255,255,255,.07)' : 'rgba(43,27,18,.06)'}}
.ia-bt{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;border:0;border-radius:16px;padding:15px 18px;font:inherit;font-weight:800;font-size:16.5px;cursor:pointer;text-decoration:none;color:#fff;background:linear-gradient(135deg,var(--ia-c),var(--ia-c2));box-shadow:0 10px 26px rgba(0,0,0,.22)}
.ia-bt.sec{background:none;color:inherit;box-shadow:none;border:1px solid ${C.escuro ? 'rgba(255,255,255,.14)' : 'rgba(43,27,18,.16)'};font-weight:700;font-size:15px;margin-top:10px}
.ia-passos{display:grid;gap:12px;margin:6px 0 14px;padding:0;list-style:none;counter-reset:ia}
.ia-passo{display:grid;grid-template-columns:34px 1fr;gap:12px;align-items:start;padding:12px;border-radius:18px;background:${C.escuro ? 'rgba(255,255,255,.05)' : 'rgba(43,27,18,.045)'}}
.ia-n{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:900;color:#fff;background:linear-gradient(135deg,var(--ia-c),var(--ia-c2))}
.ia-passo .ia-tit{display:block;font-size:15.5px;margin-top:5px}
.ia-passo p{margin:3px 0 10px;font-size:14px;opacity:.8;line-height:1.45}
.ia-cel{grid-column:1/-1;margin:2px auto 0;width:min(260px,100%);border-radius:24px;background:#111;padding:8px;box-shadow:0 10px 26px rgba(0,0,0,.25)}
.ia-tela{border-radius:17px;overflow:hidden;background:#F2F2F7;color:#111;font-size:12.5px;position:relative;min-height:150px;display:flex;flex-direction:column}
.ia-tela.escura{background:#202124;color:#E8EAED}
.ia-url{margin:8px;padding:7px 10px;border-radius:10px;background:#fff;color:#555;display:flex;align-items:center;gap:6px;font-size:11.5px}
.ia-tela.escura .ia-url{background:#3C4043;color:#ccc}
.ia-corpo{flex:1;display:grid;place-items:center;padding:8px;opacity:.55;font-size:11px}
.ia-barra{display:flex;justify-content:space-around;align-items:center;padding:8px 6px 10px;background:rgba(255,255,255,.9);border-top:1px solid rgba(0,0,0,.08)}
.ia-barra span{width:22px;height:22px;display:grid;place-items:center;color:#0A84FF;border-radius:8px}
.ia-foco{outline:3px solid var(--ia-c);outline-offset:2px;animation:ia-p 1.2s ease-in-out infinite;border-radius:8px}
.ia-menu{position:absolute;right:8px;top:40px;width:72%;background:#fff;color:#111;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.25);padding:4px 0;font-size:12px}
.ia-tela.escura .ia-menu{background:#303134;color:#E8EAED}
.ia-menu div{padding:7px 12px;display:flex;gap:8px;align-items:center}
.ia-menu div.ia-foco{background:${C.escuro ? 'rgba(181,123,255,.18)' : 'rgba(255,138,61,.14)'};outline-offset:-3px}
.ia-folha-ios{position:absolute;left:0;right:0;bottom:0;background:#F2F2F7;border-radius:14px 14px 0 0;padding:8px;box-shadow:0 -6px 20px rgba(0,0,0,.15)}
.ia-folha-ios div{background:#fff;border-radius:10px;padding:8px 10px;margin-top:6px;display:flex;justify-content:space-between;align-items:center}
.ia-dlg{margin:auto 10px;background:#fff;color:#111;border-radius:14px;padding:12px;box-shadow:0 8px 24px rgba(0,0,0,.2);display:grid;gap:8px;text-align:center}
.ia-tela.escura .ia-dlg{background:#303134;color:#E8EAED}
.ia-dlg .ia-dlg-bts{display:flex;justify-content:flex-end;gap:14px;font-weight:700;color:#1A73E8}
.ia-ios-cab{display:flex;justify-content:space-between;padding:10px 12px;font-weight:700;background:#F2F2F7;border-bottom:1px solid rgba(0,0,0,.06)}
.ia-ios-cab span{color:#0A84FF}
.ia-ou{display:flex;align-items:center;gap:10px;margin:6px 0 12px;opacity:.65;font-size:13px}.ia-ou i{flex:1;height:1px;background:currentColor;opacity:.35}
.ia-selo{border-radius:20px;padding:16px;background:${C.escuro ? 'linear-gradient(160deg,rgba(51,214,159,.10),rgba(181,123,255,.08))' : 'linear-gradient(160deg,#EAF7EF,#FFF6EA)'};border:1px solid ${C.escuro ? 'rgba(51,214,159,.28)' : 'rgba(46,125,79,.22)'};display:grid;gap:12px}
.ia-selo-cab{display:flex;gap:12px;align-items:center}.ia-selo-cab b{display:block;font-size:16px}.ia-selo-cab small{font-size:13px;opacity:.72}
.ia-escudo{width:46px;height:46px;flex:none;display:grid;place-items:center;border-radius:14px;color:#fff;background:linear-gradient(135deg,#1FA855,#33D69F);box-shadow:0 8px 20px rgba(31,168,85,.3)}
.ia-selo-l{list-style:none;margin:0;padding:0;display:grid;gap:7px}.ia-selo-l li{display:flex;gap:9px;font-size:14px;line-height:1.4}.ia-selo-l li span{color:#1FA855;font-weight:900;flex:none}
.ia-porque{font-size:13.5px;line-height:1.5}.ia-porque summary{cursor:pointer;font-weight:700;opacity:.85}.ia-porque p{margin:8px 0 0;opacity:.85}
.ia-bt-apk{margin-top:0;font-weight:800}.ia-link{display:block;text-align:center;font-size:13.5px;font-weight:700;color:inherit;opacity:.8}
.ia-aviso{display:flex;gap:10px;align-items:flex-start;padding:12px;border-radius:14px;font-size:14px;line-height:1.45;background:${C.escuro ? 'rgba(255,181,71,.12)' : '#FFF3D6'};margin:0 0 12px}
.ia-faixa{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 10px);transform:translate(-50%,-140%);z-index:2147482000;width:min(520px,calc(100% - 20px));display:flex;align-items:center;gap:12px;padding:10px 10px 10px 12px;border-radius:18px;background:${C.escuro ? 'rgba(23,16,41,.96)' : 'rgba(255,252,247,.97)'};color:${C.escuro ? '#F1ECFF' : '#2B1B12'};border:1px solid ${C.escuro ? 'rgba(255,255,255,.1)' : 'rgba(43,27,18,.1)'};box-shadow:0 14px 40px rgba(0,0,0,.28);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:transform .45s cubic-bezier(.2,.9,.3,1.2);font-family:inherit}
.ia-faixa.on{transform:translate(-50%,0)}
.ia-faixa img{width:42px;height:42px;border-radius:12px;flex:none;object-fit:cover}
.ia-faixa div{flex:1;min-width:0;line-height:1.25}
.ia-faixa b{display:block;font-size:14.5px}
.ia-faixa small{font-size:12.5px;opacity:.75}
.ia-faixa .ia-bt{width:auto;padding:10px 14px;font-size:14px;border-radius:12px;box-shadow:none;--ia-c:${C.cor};--ia-c2:${C.cor2}}
.ia-faixa .ia-x{align-self:center;font-size:18px;padding:4px}
@keyframes ia-f{from{opacity:0}} @keyframes ia-s{from{transform:translateY(40px);opacity:0}} @keyframes ia-p{50%{outline-color:transparent}}
@media (prefers-reduced-motion:reduce){.ia-fundo,.ia-folha,.ia-foco{animation:none}.ia-faixa{transition:none}}`;
    document.head.appendChild(s);
  }

  // ---------- desenhos (telas de celular)
  const ICO = {
    share: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    mais: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    tres: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    cad: '🔒',
  };
  const host = () => esc(location.host || 'site');
  const icone = () => `<img src="${esc(C.icone)}" alt="" style="width:22px;height:22px;border-radius:6px">`;
  const celSafari = (foco) => `<div class="ia-cel" aria-hidden="true"><div class="ia-tela"><div class="ia-url">${ICO.cad} ${host()}</div><div class="ia-corpo">${esc(C.nome)}</div>
    <div class="ia-barra"><span>‹</span><span>›</span><span class="${foco ? 'ia-foco' : ''}">${ICO.share}</span><span>📖</span><span>⧉</span></div></div></div>`;
  const celChromeIos = () => `<div class="ia-cel" aria-hidden="true"><div class="ia-tela"><div class="ia-url">${ICO.cad} ${host()}<span style="margin-left:auto;color:#0A84FF" class="ia-foco">${ICO.share}</span></div><div class="ia-corpo">${esc(C.nome)}</div></div></div>`;
  const celFolhaIos = () => `<div class="ia-cel" aria-hidden="true"><div class="ia-tela" style="min-height:190px"><div class="ia-corpo">${esc(C.nome)}</div><div class="ia-folha-ios">
    <div><span>Copiar</span><span>⧉</span></div><div><span>Adicionar aos Favoritos</span><span>☆</span></div><div class="ia-foco"><b>Adicionar à Tela de Início</b><span style="color:#111">${ICO.mais}</span></div></div></div></div>`;
  const celAddIos = () => `<div class="ia-cel" aria-hidden="true"><div class="ia-tela" style="min-height:170px"><div class="ia-ios-cab"><span>Cancelar</span><b>Adicionar à Tela de Início</b><span class="ia-foco">Adicionar</span></div>
    <div style="display:flex;gap:10px;align-items:center;padding:12px">${icone()}<div><b>${esc(C.nome)}</b><div style="opacity:.6;font-size:11px">${host()}</div></div></div></div></div>`;
  const celIconeIos = () => `<div class="ia-cel" aria-hidden="true"><div class="ia-tela" style="min-height:150px;background:linear-gradient(160deg,#3a3f6b,#1d1f33);color:#fff"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:16px">
    ${'<i style="display:block;width:40px;height:40px;border-radius:11px;background:rgba(255,255,255,.18)"></i>'.repeat(6)}<div class="ia-foco" style="display:grid;justify-items:center;gap:3px"><img src="${esc(C.icone)}" alt="" style="width:40px;height:40px;border-radius:11px"><small style="font-size:9px">${esc(C.nome.slice(0, 12))}</small></div></div></div></div>`;
  const celChromeMenu = () => `<div class="ia-cel" aria-hidden="true"><div class="ia-tela escura" style="min-height:200px"><div class="ia-url">${ICO.cad} ${host()}<span style="margin-left:auto" class="ia-foco">${ICO.tres}</span></div><div class="ia-corpo">${esc(C.nome)}</div>
    <div class="ia-menu"><div>⭐ Favoritos</div><div>🕘 Histórico</div><div class="ia-foco">📲 <b>Instalar app</b></div><div style="opacity:.75">ou: Adicionar à tela inicial</div></div></div></div>`;
  const celDlgAndroid = () => `<div class="ia-cel" aria-hidden="true"><div class="ia-tela escura" style="min-height:150px;justify-content:center"><div class="ia-dlg"><div style="display:flex;gap:10px;align-items:center;justify-content:center">${icone()}<b>Instalar o app?</b></div><div style="opacity:.75">${esc(C.nome)} · ${host()}</div><div class="ia-dlg-bts"><span>Cancelar</span><span class="ia-foco">Instalar</span></div></div></div></div>`;

  // ---------- a folha "como instalar"
  let aberto = null;
  function fechar() { if (aberto) { aberto.remove(); aberto = null; document.documentElement.style.removeProperty('overflow'); } }
  const passo = (n, t, x, desenho) => `<li class="ia-passo"><span class="ia-n">${n}</span><div><b class="ia-tit">${t}</b><p>${x}</p></div>${desenho || ''}</li>`;
  async function temApk() { if (!C.apk || IOS) return false; try { const r = await fetch(C.apk, { method: 'HEAD', cache: 'no-store' }); return r.ok && !/text\/html/i.test(r.headers.get('content-type') || ''); } catch (e) { return false; } }

  function corpoIos() {
    const notif = C.notificacoes ? passo(4, 'Abra pelo ícone e ligue os avisos', `Abra o <b>${esc(C.nome)}</b> pelo ícone novo na tela do iPhone (não pelo Safari) e toque em <b>Permitir</b> quando pedir para enviar notificações. No iPhone, os avisos só funcionam pelo ícone.`, celIconeIos()) : '';
    if (DENTRO_APP) return `<div class="ia-aviso"><span>⚠️</span><span>Você abriu o link por dentro de outro app. Toque em <b>⋯</b> (no canto da tela) e escolha <b>Abrir no Safari</b>. Depois siga os passos abaixo.</span></div>
      <button class="ia-bt sec" type="button" data-ia-copiar>📋 Copiar o link para colar no Safari</button>`;
    if (IOS_CHROME) return `<ol class="ia-passos">${passo(1, 'Toque em Compartilhar', 'No Chrome do iPhone, o botão <b>Compartilhar</b> fica na barra de endereço, no alto (o quadradinho com a seta para cima).', celChromeIos())}
      ${passo(2, 'Toque em "Adicionar à Tela de Início"', 'Role a lista para baixo até achar a opção. Se não aparecer, abra este site no <b>Safari</b>.', celFolhaIos())}${passo(3, 'Toque em Adicionar', 'Pronto: o ícone aparece na tela do iPhone, igual a um app.', celAddIos())}${notif}</ol>`;
    return `<ol class="ia-passos">${passo(1, 'Toque em Compartilhar', 'No <b>Safari</b>, toque no botão <b>Compartilhar</b> (o quadradinho com a seta para cima) na barra de baixo. No iPad ele fica no alto.', celSafari(true))}
      ${passo(2, 'Toque em "Adicionar à Tela de Início"', 'Role a lista para baixo até achar <b>Adicionar à Tela de Início</b>.', celFolhaIos())}
      ${passo(3, 'Toque em Adicionar', 'Confira o nome e toque em <b>Adicionar</b>, no canto de cima. Se aparecer "Abrir como App Web", deixe ligado.', celAddIos())}${notif}</ol>`;
  }
  function corpoAndroid() {
    return `${pedido ? `<button class="ia-bt" type="button" data-ia-instalar>📲 Instalar agora (1 toque)</button><p style="text-align:center;font-size:13px;opacity:.7;margin:8px 0 14px">Sem Play Store, sem arquivo, sem aviso de segurança. Ocupa quase nada de espaço.</p>` : ''}
      <ol class="ia-passos">${pedido ? passo(1, 'Toque em "Instalar agora"', 'Vai aparecer a janela do Android: toque em <b>Instalar</b>. O ícone aparece na tela inicial.', celDlgAndroid())
        : passo(1, 'Abra o menu do navegador', 'Toque nos <b>três pontinhos ⋮</b> no canto de cima do Chrome (no Samsung Internet, no <b>☰</b> de baixo).', celChromeMenu())
          + passo(2, 'Toque em "Instalar app"', 'Pode estar escrito <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>. Depois confirme em <b>Instalar</b>.', celDlgAndroid())}
      ${C.notificacoes ? passo(pedido ? 2 : 3, 'Abra pelo ícone e ligue os avisos', `Abra o <b>${esc(C.nome)}</b> pelo ícone e toque em <b>Permitir</b> quando pedir para enviar notificações.`) : ''}</ol>
      <div data-ia-apk></div>`;
  }
  // (v5.8.8) 🛡️ APK com selo de confiança (muita gente tem medo do aviso do Android)
  function blocoApk() {
    const A = C.apkInfo || {};
    const itens = (A.itens && A.itens.length ? A.itens : ['Arquivo oficial, assinado digitalmente', 'Atualiza por cima, sem perder nada']).map((t) => `<li><span aria-hidden="true">✓</span>${esc(t)}</li>`).join('');
    const meta = [A.versao, A.tamanho].filter(Boolean).map(esc).join(' · ');
    return `<div class="ia-ou"><i></i>ou<i></i></div>
      <div class="ia-selo"><div class="ia-selo-cab"><span class="ia-escudo" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg></span>
        <div><b>APK oficial ${esc(C.nome)}</b><small>${meta ? meta + ' · ' : ''}para Android</small></div></div>
        <ul class="ia-selo-l">${itens}</ul>
        <details class="ia-porque"><summary>Por que o Android mostra um aviso?</summary><p>${A.porque ? esc(A.porque) : 'O aviso aparece para qualquer app instalado fora da Play Store, inclusive os oficiais. É um aviso padrão do Google e não quer dizer que o app tem problema. Basta tocar em "Baixar mesmo assim" e depois em "Instalar".'}</p></details>
        <a class="ia-bt sec ia-bt-apk" href="${esc(C.apk)}" download data-ia-baixar>⬇️ Baixar o APK oficial</a>
        ${C.apkAjuda ? `<a class="ia-link" href="${esc(C.apkAjuda)}" data-ia-fechar>Ver o passo a passo</a>` : ''}</div>`;
  }
  function abrir() {
    estilo(); fechar();
    const f = document.createElement('div'); f.className = 'ia-fundo'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', 'Instalar o app');
    const ja = instalado();
    const titulo = ja ? 'O app já está instalado ✅' : IOS ? 'Instale no seu iPhone' : 'Instale no seu Android';
    const corpo = ja ? `<p style="margin:0 0 14px">Você já está usando o app pelo ícone. Tudo certo!</p>` : IOS ? corpoIos() : corpoAndroid();
    f.innerHTML = `<div class="ia-folha"><div class="ia-cab"><img src="${esc(C.icone)}" alt=""><div><h2>${titulo}</h2><p>${esc(C.nome)} na tela do seu celular, como app.</p></div><button class="ia-x" type="button" data-ia-fechar aria-label="Fechar">✕</button></div>
      ${ja ? '' : `<ul class="ia-vant"><li>⚡ Abre em 1 toque</li>${C.notificacoes ? '<li>🔔 Avisos no celular</li>' : ''}<li>🔒 Login guardado</li><li>💾 Quase não ocupa espaço</li></ul>`}${corpo}
      <button class="ia-bt sec" type="button" data-ia-fechar>${ja ? 'Fechar' : 'Agora não'}</button></div>`;
    f.addEventListener('click', async (e) => {
      if (e.target === f || e.target.closest('[data-ia-fechar]')) { fechar(); return; }
      if (e.target.closest('[data-ia-instalar]')) { await instalarAgora(); return; }
      if (e.target.closest('[data-ia-baixar]') && C.apkAjuda) { guardarS('ia_baixando', '1'); setTimeout(() => { fechar(); location.hash = C.apkAjuda; }, 700); return; }   // (v5.8.8) baixou: já mostra o passo a passo
      if (e.target.closest('[data-ia-copiar]')) { try { await navigator.clipboard.writeText(location.href); e.target.textContent = '✅ Link copiado! Cole no Safari'; } catch (x) { prompt('Copie o link:', location.href); } }
    });
    document.body.appendChild(f); aberto = f; document.documentElement.style.overflow = 'hidden';
    const bx = f.querySelector('[data-ia-apk]');
    if (bx) temApk().then((ok) => { if (ok && aberto === f) bx.innerHTML = blocoApk(); });
    const foco = f.querySelector('[data-ia-instalar]') || f.querySelector('.ia-x'); if (foco) foco.focus();
  }
  async function instalarAgora() {
    if (!pedido) { abrir(); return false; }
    const p = pedido; pedido = null;
    try { p.prompt(); const r = await p.userChoice; if (r && r.outcome === 'accepted') { fechar(); tirarFaixa(); guardar('ia_instalado', '1'); return true; } } catch (e) { /* segue */ }
    return false;
  }

  // ---------- faixa automática no topo
  let faixa = null;
  function tirarFaixa() { if (faixa) { const x = faixa; faixa = null; x.classList.remove('on'); setTimeout(() => x.remove(), 500); } }
  function podeFaixa() {
    if (!C.faixa || NATIVO || instalado() || ler('ia_instalado') === '1') return false;
    const ate = Number(ler('ia_faixa_ate') || 0); if (Date.now() < ate) return false;
    return IOS || ANDROID;
  }
  function mostrarFaixa() {
    if (faixa || !podeFaixa() || document.querySelector('.ia-fundo')) return;
    estilo();
    const d = document.createElement('div'); d.className = 'ia-faixa'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Instalar o app');
    d.innerHTML = `<img src="${esc(C.icone)}" alt=""><div><b>Instale o app ${esc(C.nome)}</b><small>${IOS ? 'No iPhone: 3 toques, sem App Store' : 'Grátis, 1 toque, sem Play Store'}</small></div><button class="ia-bt" type="button">${IOS ? 'Como instalar' : 'Instalar'}</button><button class="ia-x" type="button" aria-label="Fechar">✕</button>`;
    d.querySelector('.ia-bt').onclick = async () => { tirarFaixa(); if (!IOS && pedido) { if (!(await instalarAgora())) abrir(); } else abrir(); };
    d.querySelector('.ia-x').onclick = () => { guardar('ia_faixa_ate', String(Date.now() + 3 * 86400000)); tirarFaixa(); };
    document.body.appendChild(d); faixa = d; requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('on')));
    setTimeout(() => { if (faixa === d) tirarFaixa(); }, 20000);
  }

  // ---------- (v5.8.13) 🔔 ATIVAR NOTIFICAÇÕES (obrigatório): tela na frente até a pessoa ligar os avisos
  //  ok: () => Promise<bool> (já está ligado?) · ligar: () => Promise<bool> · itens: o que ela vai receber · pular: deixa "continuar sem avisos" só quando o aparelho bloqueou
  const TUNE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" style="vertical-align:-2px"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg>';
  // desenho do Chrome (igual ao do celular): o botão ao lado do endereço › Permissões › Notificações
  const mockPermissoes = () => `<div class="ia-chrome" aria-hidden="true"><div class="ia-ch-barra"><span class="ia-ch-casa">⌂</span><span class="ia-ch-url"><span class="ia-ch-tune ia-foco">${TUNE}</span>${host()}</span><span class="ia-ch-pt">⋮</span></div>
    <div class="ia-ch-pop"><div class="ia-ch-top">${host()} <span>✕</span></div><div class="ia-ch-it">🔒 A conexão é segura</div><div class="ia-ch-it">🍪 Cookies e dados de sites</div>
    <div class="ia-ch-it ia-foco"><span class="ia-ch-ic">${TUNE}</span><div><b>Permissões</b><small>Notificações › <u>Permitir</u></small></div></div></div></div>`;
  let gate = null;
  async function exigirAvisos(o) {
    if (NATIVO || gate || (navigator.webdriver && !window.__iaGate)) return;   // testes automáticos não travam na tela
    try { if (await o.ok()) { sincronizar(o); return; } } catch (e) { /* segue */ }
    const temPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    if (IOS && !instalado()) { const k = 'ia_ios_aviso_' + new Date().toISOString().slice(0, 10); if (!ler(k)) { guardar(k, '1'); setTimeout(() => abrir(), 1200); } return; }   // iPhone: avisos só pelo ícone na tela de início
    if (!temPush) return;
    estilo(); estiloGate();
    const g = document.createElement('div'); g.className = 'ia-gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-label', 'Ativar notificações');
    let falhas = 0;
    const desenha = () => { const neg = Notification.permission === 'denied';
      g.innerHTML = `<div class="ia-gate-c"><div class="ia-sino" aria-hidden="true">🔔</div><img class="ia-gate-logo" src="${esc(C.icone)}" alt="">
        <h2>${neg ? 'Notificações bloqueadas' : 'Ative as notificações'}</h2>
        <p class="ia-gate-sub">${neg ? 'Este aparelho bloqueou os avisos. Libere em 3 toques:' : esc(o.texto || 'Para não perder nada importante, ative os avisos no celular.')}</p>
        ${neg ? (instalado() ? `<ol class="ia-gate-pass"><li>Segure o dedo no <b>ícone do app</b> na tela do celular</li><li>Toque em <b>ⓘ Informações do app</b> › <b>Notificações</b></li><li>Ligue <b>Permitir notificações</b> e volte aqui</li></ol>`
            : `<ol class="ia-gate-pass"><li>Toque no botão <b>${TUNE}</b> ao lado do endereço, lá em cima</li><li>Toque em <b>Permissões</b></li><li>Em <b>Notificações</b>, escolha <b>Permitir</b> e volte aqui</li></ol>${mockPermissoes()}`)
          : `<ul class="ia-gate-l">${(o.itens || []).map((t) => `<li><span>✓</span>${esc(t)}</li>`).join('')}</ul>`}
        <button class="ia-bt" type="button" id="ia-gate-bt">${neg ? '✅ Já liberei, conferir' : '🔔 Ativar notificações'}</button>
        <p class="ia-gate-msg" id="ia-gate-msg" role="alert"></p>
        ${(neg || falhas >= 2) && o.pular ? '<button class="ia-gate-pular" type="button" id="ia-gate-pular">Continuar sem avisos por agora</button>' : ''}</div>`;
      g.querySelector('#ia-gate-bt').onclick = async (e) => { const b = e.currentTarget; b.disabled = true; const m = g.querySelector('#ia-gate-msg'); m.textContent = '';
        try { if (await o.ligar()) { guardar('ia_avisos_sync', new Date().toISOString().slice(0, 10)); g.classList.add('ok'); g.querySelector('.ia-gate-c').innerHTML = '<div class="ia-sino ok" aria-hidden="true">✅</div><h2>Avisos ligados!</h2><p class="ia-gate-sub">Pronto. Você vai receber tudo no celular.</p>'; setTimeout(() => { g.remove(); gate = null; document.documentElement.style.removeProperty('overflow'); }, 1400); return; } } catch (x) { m.textContent = x.message || 'Não deu certo. Tente de novo.'; }
        falhas++; if (Notification.permission === 'denied' || falhas === 2) { const t = m.textContent; desenha(); const m2 = g.querySelector('#ia-gate-msg'); if (m2 && Notification.permission !== 'denied') m2.textContent = t; } else { b.disabled = false; if (!m.textContent) m.textContent = 'Toque em "Permitir" quando o celular perguntar.'; } };
      const pu = g.querySelector('#ia-gate-pular'); if (pu) pu.onclick = () => { g.remove(); gate = null; document.documentElement.style.removeProperty('overflow'); };
    };
    desenha(); document.body.appendChild(g); gate = g; document.documentElement.style.overflow = 'hidden';
  }
  // já ligado: 1x por dia confirma a inscrição no servidor (se ela se perdeu, volta sozinha)
  async function sincronizar(o) { const hoje = new Date().toISOString().slice(0, 10); if (ler('ia_avisos_sync') === hoje || !o.sync) return; try { if (await o.sync()) guardar('ia_avisos_sync', hoje); } catch (e) { /* tenta amanhã */ } }
  function estiloGate() {
    if (document.getElementById('ia-gate-css')) return; const s = document.createElement('style'); s.id = 'ia-gate-css';
    s.textContent = `.ia-gate{position:fixed;inset:0;z-index:2147483100;display:grid;place-items:center;padding:20px;background:${C.escuro ? 'radial-gradient(120% 80% at 50% 0%,#2A1758,#0B0716 70%)' : 'radial-gradient(120% 80% at 50% 0%,#FFE9D2,#FFF7EC 70%)'};color:${C.escuro ? '#F1ECFF' : '#2B1B12'};animation:ia-f .25s ease;font-family:inherit;overflow:auto}
.ia-gate-c{width:min(440px,100%);display:grid;gap:14px;justify-items:center;text-align:center}
.ia-gate-c h2{margin:0;font-size:25px;line-height:1.2}.ia-gate-sub{margin:0;font-size:15.5px;opacity:.82;line-height:1.5}
.ia-gate-logo{width:46px;height:46px;border-radius:14px;margin:-50px 0 0 84px;border:3px solid ${C.escuro ? '#1B1033' : '#FFF7EC'};box-shadow:0 8px 20px rgba(0,0,0,.3)}
.ia-sino{width:110px;height:110px;border-radius:50%;display:grid;place-items:center;font-size:52px;background:linear-gradient(135deg,${C.cor},${C.cor2});box-shadow:0 18px 50px ${C.escuro ? 'rgba(181,123,255,.45)' : 'rgba(255,138,61,.4)'};animation:ia-balanca 2.4s ease-in-out infinite}
.ia-sino.ok{background:linear-gradient(135deg,#1FA855,#33D69F);animation:none}
@keyframes ia-balanca{0%,60%,100%{transform:rotate(0)}10%{transform:rotate(14deg)}20%{transform:rotate(-12deg)}30%{transform:rotate(8deg)}40%{transform:rotate(-5deg)}}
.ia-gate-l{list-style:none;margin:0;padding:14px 16px;display:grid;gap:8px;text-align:left;width:100%;border-radius:18px;background:${C.escuro ? 'rgba(255,255,255,.06)' : 'rgba(43,27,18,.05)'}}
.ia-gate-l li{display:flex;gap:10px;font-size:14.5px;line-height:1.4}.ia-gate-l li span{color:#1FA855;font-weight:900}
.ia-gate-pass{margin:0;padding:14px 16px 14px 34px;text-align:left;width:100%;display:grid;gap:8px;font-size:14.5px;border-radius:18px;background:${C.escuro ? 'rgba(255,255,255,.06)' : 'rgba(43,27,18,.05)'}}
.ia-gate-mini{margin:0;font-size:13px;opacity:.7}.ia-gate-msg{margin:0;min-height:18px;font-size:14px;color:#FF5A6E}
.ia-gate .ia-bt{--ia-c:${C.cor};--ia-c2:${C.cor2};font-size:17px;padding:16px}
.ia-gate-pular{background:none;border:0;color:inherit;opacity:.6;font:inherit;font-size:13.5px;text-decoration:underline;cursor:pointer}
.ia-chrome{width:100%;border-radius:18px;overflow:hidden;background:#202124;color:#E8EAED;text-align:left;font-size:13px;box-shadow:0 12px 30px rgba(0,0,0,.35)}
.ia-ch-barra{display:flex;align-items:center;gap:8px;padding:10px;background:#35363A}.ia-ch-casa,.ia-ch-pt{opacity:.8;font-size:16px}
.ia-ch-url{flex:1;display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:99px;background:#202124;font-size:12.5px;white-space:nowrap;overflow:hidden}
.ia-ch-tune{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:rgba(255,255,255,.08)}
.ia-ch-pop{margin:8px;border-radius:14px;background:#2D2E31;padding:6px 0}.ia-ch-top{display:flex;justify-content:space-between;padding:8px 14px;font-weight:700;opacity:.9}
.ia-ch-it{display:flex;gap:10px;align-items:center;padding:9px 14px;border-top:1px solid rgba(255,255,255,.06)}.ia-ch-it b{display:block}.ia-ch-it small{opacity:.8}
.ia-ch-it.ia-foco{background:rgba(51,214,159,.14);outline:2px solid #33D69F;outline-offset:-2px;border-radius:10px;margin:2px 6px}
.ia-chrome .ia-foco{animation:ia-p 1.2s ease-in-out infinite}.ia-ch-tune.ia-foco{outline:3px solid #33D69F;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.ia-sino{animation:none}}`;
    document.head.appendChild(s);
  }

  window.InstalarApp = {
    iniciar(cfg) {
      C = Object.assign(C, cfg || {});
      if (NATIVO) return;
      const espera = Number(C.espera) || 3500;
      setTimeout(mostrarFaixa, espera);
      ouvintes.push(() => setTimeout(mostrarFaixa, 600));
    },
    abrir, instalarAgora, fechar, exigirAvisos,
    disponivel: () => !NATIVO && !instalado(),
    instalado, ios: IOS, android: ANDROID, nativo: NATIVO,
    temToqueUnico: () => !!pedido,
    aoMudar: (f) => ouvintes.push(f),
  };
})();
