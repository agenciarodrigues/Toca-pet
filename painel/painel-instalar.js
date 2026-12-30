// (v5.8.11) 📲 INSTALAR O PAINEL NO CELULAR (sem APK): o site do painel vira app, com ícone, e se atualiza sozinho.
//  Android: 1 toque. iPhone: passo a passo com desenho. Dentro do APK não aparece (já é app).
(function () {
  'use strict';
  const P = window.P; if (!P || !window.InstalarApp) return;
  const IA = window.InstalarApp;
  IA.iniciar({ nome: 'Painel Pata & Lar', icone: 'icone-192.png', cor: '#FF8A3D', cor2: '#F2A93B', escuro: true, apk: '', notificacoes: true, espera: 6000 });
  try { if (!IA.nativo && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* ok */ }
  const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.ICO.instalar = ic('<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 7v7M9 11l3 3 3-3"/><path d="M10 18.5h4"/>');
  if (!P.MENU.some((m) => m.k === 'instalar')) P.MENU.push({ k: 'instalar', n: 'Instalar o painel', i: 'instalar', cor: '#FFE1C7' });
  // (v5.8.13) 🔔 avisos obrigatórios para o Administrador: o painel só libera depois de ligar as notificações neste aparelho
  const exigir = () => { if (!(P.eu && P.eu.papel === 'dono') || !P.pushPossivel || !P.pushPossivel()) return;
    IA.exigirAvisos({ texto: 'Ative as notificações para receber na hora os pedidos da Pata & Lar e tudo do Flow.', ok: P.pushEstado,
      ligar: async () => { await P.ligarPushAparelho(); return true; },
      sync: async () => { if (!(await P.pushEstado())) return false; await P.ligarPushAparelho(); return true; },
      itens: ['Flow: cadastro, teste grátis, renovação, comprovante, "já paguei", esqueci', 'Pata & Lar: pedido novo, cancelamento, comprovante, mensagem', 'Cliente novo, avaliação, lista de espera, parceria, lojinha'], pular: true }); };
  let tent = 0; const espera = setInterval(() => { if (P.eu) { clearInterval(espera); setTimeout(exigir, 1500); } else if (++tent > 120) clearInterval(espera); }, 2000);
  addEventListener('hashchange', () => { if (P.eu) exigir(); });
  // (v5.8.15) 🔊 painel aberto: quando chega aviso, toca um alarme ALTO e vibra (com o painel fechado, quem toca é o som de notificação do Android)
  let ctxAudio = null; const destravar = () => { try { if (!ctxAudio) ctxAudio = new (window.AudioContext || window.webkitAudioContext)(); if (ctxAudio.state === 'suspended') ctxAudio.resume(); } catch (e) { /* ok */ } };
  addEventListener('pointerdown', destravar, { passive: true }); addEventListener('keydown', destravar);
  P.tocarAlarme = (flow) => { try { navigator.vibrate && navigator.vibrate([400, 120, 400, 120, 600]); } catch (e) { /* ok */ }
    try { destravar(); if (!ctxAudio) return; const t0 = ctxAudio.currentTime; const notas = flow ? [988, 1319, 988, 1319, 1568] : [880, 1175, 880, 1175];
      notas.forEach((f, i) => { const o = ctxAudio.createOscillator(), g = ctxAudio.createGain(); o.type = 'square'; o.frequency.value = f; const t = t0 + i * 0.22;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(ctxAudio.destination); o.start(t); o.stop(t + 0.21); }); } catch (e) { /* ok */ } };
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { const d = e.data || {}; if (d.tipo === 'aviso-push') { P.tocarAlarme(d.flow); if (P.toast) P.toast('🔔 ' + (d.titulo || 'Aviso novo'), 6000); } }); } catch (e) { /* ok */ }
  P.telas.instalar = async (el) => {
    const ja = IA.instalado(), app = IA.nativo;
    el.innerHTML = `<div class="titulo-tela"><h2>📲 Painel no seu celular</h2></div>
      <div class="cartao inst-painel"><div class="inst-topo"><img src="icone-192.png" alt="" width="64" height="64"><div><b>Painel Pata &amp; Lar</b><span class="sub">Abre em 1 toque, como app, e se atualiza sozinho: nada de baixar APK de novo.</span></div></div>
        <ul class="inst-vant"><li>⚡ Ícone na tela inicial</li><li>🔄 Sempre na versão nova</li><li>🔔 Avisos no celular</li><li>🔒 Login guardado</li></ul>
        ${app ? '<p class="sub">Você está no APK. Para usar a versão que se atualiza sozinha, abra <b>pata-lar-painel.pages.dev</b> no Chrome e instale por lá.</p>'
          : ja ? '<p class="sub">✅ O painel já está instalado neste aparelho. Tudo certo!</p>'
          : `<button class="bt laranja cheio" id="inst-bt">📲 Instalar o painel ${IA.ios ? '(iPhone)' : 'agora'}</button><p class="sub" style="margin:6px 0 0">${IA.ios ? 'No iPhone: Safari › Compartilhar › Adicionar à Tela de Início.' : 'Android: 1 toque, sem Play Store.'}</p>`}
        <div class="inst-dica"><b>Depois de instalar</b><span class="sub">Abra pelo ícone novo e ligue os avisos em <a href="#/flow/avisos">Avisos no celular</a> › "Ligar avisos neste aparelho".</span></div>
        <p class="sub" style="margin:0">ℹ️ Cuidador que trabalha na rua: para a localização seguir com a tela apagada, continue usando o APK.</p></div>`;
    const b = el.querySelector('#inst-bt'); if (b) b.onclick = async () => { if (IA.temToqueUnico()) { const ok = await IA.instalarAgora(); if (ok) P.telas.instalar(el); } else IA.abrir(); };
  };
})();
