// ======================================================================
// Painel da pet sitter — base: servidor, login, moldura (barra, menu), utilidades.
// ======================================================================
(function () {
  'use strict';
  const P = window.P = {};
  const VERSAO_APK = '5.8.4';   // o GitHub troca este número a cada APK gerado
  P.versao = VERSAO_APK;
  // (v5.6) versão do código do painel: vai em todo pedido ao servidor (X-Painel). Painel antigo para de funcionar depois de cada atualização.
  const VERSAO_PAINEL = '5.8.4'; P.VERSAO_PAINEL = VERSAO_PAINEL;
  const cmpV = (a, b) => { const x = String(a || '0').split('.').map((n) => parseInt(n, 10) || 0), y = String(b || '0').split('.').map((n) => parseInt(n, 10) || 0); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
  // (v5.8.4b) aberto como APK (Capacitor) ou pelo navegador (site do painel)?
  P.ehApp = () => !!(window.Capacitor && (typeof window.Capacitor.isNativePlatform === 'function' ? window.Capacitor.isNativePlatform() : window.Capacitor.platform && window.Capacitor.platform !== 'web'));
  // (v5.8.6) 📶 Wi-Fi da casa do cliente (na visita e na ficha), com botão de copiar a senha
  P.wifiHtml = (o) => { if (!o || (!o.wifi_rede && !o.wifi_senha)) return ''; const e = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    return `<p class="wifi-linha" style="margin:4px 0;display:flex;flex-wrap:wrap;gap:6px;align-items:center">📶 <span>Wi-Fi${o.wifi_rede ? ` <b>${e(o.wifi_rede)}</b>` : ''}${o.wifi_senha ? ` · senha <b style="font-family:ui-monospace,monospace">${e(o.wifi_senha)}</b>` : ''}</span>${o.wifi_senha ? `<button type="button" class="bt peq claro" data-copiar-wifi="${e(o.wifi_senha)}">Copiar senha</button>` : ''}</p>`; };
  document.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-copiar-wifi]'); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.copiarWifi); P.toast('Senha do Wi-Fi copiada 📶'); } catch (e) { P.toast('Segure a senha para copiar.'); } });
  // (v5.8.9) 📲 avisos direto neste aparelho (Web Push), sem o app ntfy — só no site do painel (no APK o Android não deixa)
  P.pushPossivel = () => { try { return !P.ehApp() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && (location.protocol === 'https:' || location.hostname === 'localhost'); } catch (e) { return false; } };
  const b64bytes = (b64) => { const p = '='.repeat((4 - (b64.length % 4)) % 4); const s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...s].map((c) => c.charCodeAt(0))); };
  P.pushEstado = async () => { try { if (!P.pushPossivel() || Notification.permission !== 'granted') return false; const r = await navigator.serviceWorker.getRegistration(); return !!(r && await r.pushManager.getSubscription()); } catch (e) { return false; } };
  P.ligarPushAparelho = async () => {
    if (!P.pushPossivel()) throw new Error('Este aparelho não aceita avisos pelo navegador. Use o app ntfy.');
    const perm = await Notification.requestPermission(); if (perm !== 'granted') throw new Error('As notificações ficaram bloqueadas. Libere nas configurações do navegador (cadeado ao lado do endereço › Notificações › Permitir).');
    const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    const { chave } = await P.api('GET', '/publico/push-chave');
    let sub = await reg.pushManager.getSubscription(); if (!sub) { try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64bytes(chave) }); } catch (e) { throw new Error('Este navegador não deixou ligar os avisos. Use o Chrome atualizado (ou o painel instalado na tela inicial) e confira se as notificações do Chrome estão permitidas no Android.'); } }
    await P.api('POST', '/admin/push', { inscricao: sub.toJSON() }); return true;
  };
  try { if (P.pushPossivel() && Notification.permission === 'granted') navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* ok */ }
  P.telaAtualizar = (j) => {
    if (document.getElementById('atualizar-painel')) return;
    // (v5.8.4b) 🌐 painel aberto pelo SITE: não tem APK para baixar, é só recarregar a página (pega a versão nova sozinho)
    if (!P.ehApp()) {
      const chave = 'pet_recarreguei_' + String((j && j.versao) || '');
      try { if (!sessionStorage.getItem(chave)) { sessionStorage.setItem(chave, '1'); location.reload(); return; } } catch (e) { /* segue */ }
      const w = document.createElement('div'); w.id = 'atualizar-painel'; w.className = 'atualizar-fundo'; w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-label', 'Painel novo');
      w.innerHTML = `<div class="atualizar-caixa"><div class="atualizar-ico" aria-hidden="true">🐾</div><h2>Painel novo disponível</h2>
        <p>Saiu uma atualização${j && j.versao ? ` (${String(j.versao).replace(/[^0-9.]/g, '')})` : ''}. Toque em recarregar para usar a versão nova. Nada se perde: os dados ficam no servidor.</p>
        <button class="bt laranja cheio" id="atualizar-recarregar" type="button">🔄 Recarregar o painel</button>
        <small>Acabou de subir no Cloudflare? Espere 1 minuto e toque de novo.</small></div>`;
      document.body.appendChild(w); w.querySelector('#atualizar-recarregar').onclick = () => { try { sessionStorage.removeItem(chave); } catch (e) { /* ok */ } location.reload(); };
      return;
    }
    const link = (j && j.link) || '';
    const d = document.createElement('div'); d.id = 'atualizar-painel'; d.className = 'atualizar-fundo'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-label', 'Painel novo');
    d.innerHTML = `<div class="atualizar-caixa"><div class="atualizar-ico" aria-hidden="true">🐾</div><h2>Painel novo disponível</h2>
      <p>Este painel (${P.VERSAO_PAINEL}) é antigo e parou de funcionar. Baixe o painel novo${j && j.versao ? ` (${String(j.versao).replace(/[^0-9.]/g, '')})` : ''} e instale por cima deste. Nada se perde: os dados ficam no servidor.</p>
      ${link ? `<a class="bt laranja cheio" id="atualizar-link" href="${String(link).replace(/"/g, '')}" target="_blank" rel="noopener">⬇ Baixar o painel novo</a>` : ''}
      <small>Acabou de subir a atualização? O GitHub leva uns 6 minutos para gerar o APK. Se baixar o antigo, espere um pouco e toque de novo.</small></div>`;
    document.body.appendChild(d);
  };
  P.conferirVersao = async () => {
    try { const r = await fetch(P.api_base() + '/publico/painel-versao?v=' + encodeURIComponent(VERSAO_PAINEL), { cache: 'no-store' }); const j = await r.json();
      if (j && cmpV(j.versao, VERSAO_PAINEL) > 0) { if (j.bloqueado) P.telaAtualizar(j); else if (P.toast) P.toast(P.ehApp() ? '🐾 Tem painel novo: baixe e instale por cima. Este para de funcionar em alguns minutos.' : '🐾 Tem painel novo: recarregue a página para usar a versão nova.', 9000); }
      return j; } catch (e) { return null; }
  };
  const CFG = window.PET_PAINEL || {};
  P.api_base = () => { try { return localStorage.getItem('pet_api') || CFG.API_BASE; } catch (e) { return CFG.API_BASE; } };
  P.site_url = () => { try { return localStorage.getItem('pet_site') || CFG.SITE_URL || ''; } catch (e) { return CFG.SITE_URL || ''; } };
  P.token = null; try { P.token = localStorage.getItem('pet_adm_token'); } catch (e) {}
  P.eu = null; P.cont = {};
  const $ = P.$ = (s, r) => (r || document).querySelector(s);
  P.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = P.esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  P.brl = (n) => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  P.brl0 = (n) => 'R$ ' + Math.round(Number(n || 0)).toLocaleString('pt-BR');
  P.dataBR = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');
  P.hora = (t) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
  P.quando = (t) => (t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  P.hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  P.somaDias = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  P.DSEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  P.MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  P.HOR = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
  P.ST_VIS = { agendada: 'Agendada', em_andamento: 'Em andamento', feita: 'Feita', cancelada: 'Cancelada', falta: 'Não aconteceu', dispensada: 'Cliente dispensou' };   // (v5.8.24) sem 'undefined'
  P.ST_PAG = { pendente: 'Pendente', em_analise: 'Para conferir', pago: 'Pago', cancelado: 'Cancelado' };
  P.ST_CT = { em_analise: 'Pedido para analisar', recusado: 'Recusado', aguardando_pagamento: 'Aguardando pagamento', ativo: 'Ativo', pausado: 'Pausado', concluido: 'Concluído', cancelado: 'Cancelado' };
  P.horaDe = (h) => P.HOR[h] || h || '';   // (v4) cuidado por hora guarda "09:00"
  // (v4) PERFIS no mesmo login (TuTu, Carina…): troca com um toque, sem sair. 'todos' = visão geral.
  P.equipe = [];
  P.perfil = (() => { try { return localStorage.getItem('pet_perfil') || ''; } catch (e) { return ''; } })();
  P.perfilAtual = () => (P.perfil && P.perfil !== 'todos' ? P.equipe.find((e) => String(e.id) === String(P.perfil)) || null : null);
  P.perfilId = () => { const p = P.perfilAtual(); return p ? p.id : null; };
  P.meuPerfil = (v) => { const id = P.perfilId(); return !id || Number(v.cuidador_id) === id || Number(v.cuidador2_id) === id; };
  P.carregarEquipe = async () => { try { P.equipe = (await P.api('GET', '/admin/equipe')).filter((e) => e.ativo); } catch (e) { P.equipe = P.equipe || []; }
    if (!P.perfil && P.eu) P.perfil = String(P.eu.id); if (P.perfil !== 'todos' && !P.perfilAtual()) P.perfil = 'todos'; };
  P.trocarPerfil = (id) => { P.perfil = String(id); P.aoTrocarPerfil && P.aoTrocarPerfil(); P.agendarAlertasPonto && setTimeout(() => P.agendarAlertasPonto(), 500); try { localStorage.setItem('pet_perfil', P.perfil); } catch (e) {} P.desenharPerfil(); P.rotear(); const p = P.perfilAtual(); P.toast(p ? `Perfil ${p.nome.split(' ')[0]} 🐾` : 'Visão geral: tudo de todos'); };
  P.desenharPerfil = () => {
    const b = $('#perfil-bt'); if (!b) return; const p = P.perfilAtual(); const n = p ? ((P.cont.pedidos_por || {})[p.id] || 0) : (P.cont.pedidos || 0);
    b.innerHTML = `${p ? P.ava(p.nome, p.foto, 'peq') : '<span class="ava peq" style="background:#24160E;color:#FFF1DE">👀</span>'}<span class="pf-nome">${esc(p ? p.nome.split(' ')[0] : 'Todos')}</span>${n ? `<i class="bol">${n}</i>` : ''}`;
    b.style.setProperty('--pf', p ? p.cor || '#FF8A3D' : '#24160E'); b.setAttribute('aria-label', 'Trocar de perfil (agora: ' + (p ? p.nome : 'visão geral') + ')');
  };
  P.escolherPerfil = () => {
    if (P.eu && P.eu.papel === 'freelancer') return P.toast('Seu acesso é de freelancer: aqui aparecem só as suas visitas.');
    const c = P.cont || {};
    const f = P.folha('Quem está usando?', `<p class="sub" style="margin:0 0 12px">Cada perfil vê os próprios pedidos e a própria agenda. Troque com um toque, sem sair da conta.</p>
      <div class="perfis-grade">${P.equipe.map((e) => { const n = (c.pedidos_por || {})[e.id] || 0, hj = (c.hoje_por || {})[e.id] || 0; return `<button class="perfil-op ${String(e.id) === String(P.perfil) ? 'ativo' : ''}" data-perfil="${e.id}" style="--pf:${esc(e.cor || '#FF8A3D')}">${P.ava(e.nome, e.foto)}${n ? `<i class="bol">${n}</i>` : ''}<b>${esc(e.nome.split(' ')[0])}</b><small>${{ caes: 'Cães', gatos: 'Gatos', ambos: 'Cães e gatos' }[e.especialidade] || ''}${hj ? ` · ${hj} hoje` : ''}</small></button>`; }).join('')}
        <button class="perfil-op ${P.perfil === 'todos' ? 'ativo' : ''}" data-perfil="todos" style="--pf:#24160E"><span class="ava" style="background:#24160E;color:#FFF1DE">👀</span>${c.pedidos ? `<i class="bol">${c.pedidos}</i>` : ''}<b>Todos</b><small>Visão geral</small></button></div>
      <button class="bt peq claro" data-ir="equipe" style="margin-top:14px">⚙️ Criar ou editar perfis</button>`);
    f.addEventListener('click', (ev) => { const b = ev.target.closest('[data-perfil]'); if (b) { f.fechar(); setTimeout(() => P.trocarPerfil(b.dataset.perfil), 60); } if (ev.target.closest('[data-ir]')) f.remove(); });
  };
  P.zap = (tel, texto) => { let n = String(tel || '').replace(/\D/g, ''); if (n.length <= 11) n = '55' + n; return 'https://wa.me/' + n + (texto ? '?text=' + encodeURIComponent(texto) : ''); };
  P.mapsLink = (c) => (c.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}` : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([c.rua, c.numero, c.bairro, 'São Paulo'].filter(Boolean).join(', ')));
  P.img = (id) => (id ? P.api_base() + '/arquivos/' + id + '?t=' + encodeURIComponent(P.token || '') : '');
  const CORES = ['#FFC94A', '#E6DDFF', '#CFEBD6', '#CBE8F6', '#FFDCE2', '#F3E6D3'];
  P.ava = (nome, foto, cls) => `<span class="ava ${cls || ''}" style="background:${CORES[(String(nome || '?').charCodeAt(0) || 0) % CORES.length]}">${foto ? `<img src="${P.img(foto)}" alt="" loading="lazy">` : esc((String(nome || '?').trim()[0] || '?').toUpperCase())}</span>`;
  P.fotoPet = (p) => (p && p.foto ? `<img src="${P.img(p.foto)}" alt="${esc(p.nome)}" loading="lazy">` : (p && p.especie === 'gato' ? Ilustra.gato : Ilustra.cao));
  P.carregando = (t) => `<div class="carregando">${Ilustra.pata}${Ilustra.pata}${Ilustra.pata} ${esc(t || 'Carregando…')}</div>`;
  P.vazio = (t, gato) => `<div class="vazio">${gato ? Ilustra.gato : Ilustra.cao}<p>${esc(t)}</p></div>`;

  // ícones (traço simples)
  const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.ICO = {
    inicio: ic('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>'),
    agenda: ic('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    camera: ic('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    clientes: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 14.6c2.6-.3 4.8 1.4 5.5 4.4"/>'),
    mapa: ic('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    mais: ic('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
    sino: ic('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    pedido: ic('<path d="M4 13l2.5-8h11L20 13v6H4z"/><path d="M4 13h4.5a3.5 3.5 0 0 0 7 0H20"/>'),
    loja: ic('<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
    dinheiro: ic('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9v.01M18 15v.01"/>'),
    contrato: ic('<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>'),
    conversa: ic('<path d="M4 5h16v11H9l-5 4z"/>'),
    aviso: ic('<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M17 9a4 4 0 0 1 0 6"/>'),
    etiqueta: ic('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>'),
    pino: ic('<path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z"/><path d="M9.5 11h5"/>'),
    pincel: ic('<path d="M14 4l6 6-9 9H5v-6z"/><path d="M12 6l6 6"/>'),
    equipe: ic('<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.5 19c.6-3 2.8-5 5.5-5s4.9 2 5.5 5M10.5 19c.6-3 2.8-5 5.5-5s4.9 2 5.5 5"/>'),
    chave: ic('<circle cx="8" cy="14" r="4"/><path d="M11 11l9-9M17 5l2 2M14 8l2 2"/>'),
    estrela: ic('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    espera: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    olho: ic('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    engrenagem: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    voltar: ic('<path d="M15 5l-7 7 7 7"/>'),
    mais_um: ic('<path d="M12 5v14M5 12h14"/>'),
    telefone: ic('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
    camera: ic('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    check: ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    rota: ic('<path d="M4 19l7-14 2 7 7 2-14 7"/>'),
    sair: ic('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'),
    lixo: ic('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    lupa: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    atualizar: ic('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>')
  };

  // ------------------------------------------------ servidor
  P.api = async function (metodo, caminho, corpo) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 75000);
    const lento = setTimeout(() => P.toast('Acordando o servidor… (até 1 minuto na primeira vez)', 9000), 5000);
    try {
      const r = await fetch(P.api_base() + caminho, { method: metodo, headers: Object.assign({ 'Content-Type': 'application/json', 'X-Painel': VERSAO_PAINEL }, P.token ? { Authorization: 'Bearer ' + P.token } : {}), body: corpo ? JSON.stringify(corpo) : undefined, signal: ctl.signal });
      let j = null; try { j = await r.json(); } catch (e) { j = null; }
      if (r.status === 426 && j && j.atualizar) { P.telaAtualizar(j); throw new Error(j.erro || 'Baixe o painel novo.'); }
      if (r.status === 401 && P.token && caminho !== '/admin/entrar') { P.sair(); throw new Error((j && j.erro) || 'Entre de novo.'); }
      if (!r.ok) throw new Error((j && j.erro) || 'Não deu certo (' + r.status + ').');
      return j;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('O servidor demorou demais. Confira a internet.');
      if (e instanceof TypeError) throw new Error('Sem conexão com o servidor. Confira a internet ou o endereço do servidor.');
      throw e;
    } finally { clearTimeout(tm); clearTimeout(lento); }
  };
  let tmT = null;
  P.toast = (t, ms) => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tmT); tmT = setTimeout(() => el.classList.remove('on'), ms || 3000); };

  // foto: diminui no aparelho antes de enviar
  // (v5.8.4) ✂️ antes de enviar, abre o editor (enquadrar, zoom com os dedos, girar, formato). Cancelou = não envia.
  P.lerFoto = (arquivo, max = 1400, opc) => (window.EditorFoto && !(opc && opc.semEditor) ? window.EditorFoto.deArquivo(arquivo, { max, ...(opc || {}) }) : Promise.resolve(undefined))
    .then((r) => { if (r === null) throw new Error('Foto não enviada: a edição foi cancelada.'); return r || P._lerFotoBase(arquivo, max); });
  P._lerFotoBase = (arquivo, max = 1400) => new Promise((ok, falhou) => {
    if (!arquivo) return falhou(new Error('Nenhuma foto.'));
    if (arquivo.type === 'application/pdf') { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => falhou(new Error('Não deu para ler.')); return fr.readAsDataURL(arquivo); }
    const url = URL.createObjectURL(arquivo); const im = new Image(); const t = setTimeout(cru, 15000);
    function cru() { clearTimeout(t); URL.revokeObjectURL(url); if (arquivo.size > 5.5e6) return falhou(new Error('Foto grande demais. Tente outra.')); const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => falhou(new Error('Não deu para ler a foto.')); fr.readAsDataURL(arquivo); }
    im.onload = () => { clearTimeout(t); try { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const x = c.getContext('2d'); if (!x) return cru(); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.85)); } catch (e) { cru(); } };
    im.onerror = cru; im.src = url;
  });
  P.enviarFoto = async (arquivo, opc) => (await P.api('POST', '/admin/arquivos', Object.assign({ dataUrl: await P.lerFoto(arquivo), tipo: 'foto', dono_tipo: 'site' }, opc || {}))).id;

  // ------------------------------------------------ folha (janela que sobe) — o botão voltar do Android fecha
  const pilha = [];
  P.folha = function (titulo, html, opc) {
    const f = document.createElement('div'); f.className = 'folha-fundo';
    f.innerHTML = `<div class="folha" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="pega"></div><div class="folha-cab"><h2>${esc(titulo)}</h2><button class="ico-bt" data-fechar aria-label="Fechar" style="color:var(--tinta)">✕</button></div><div class="folha-corpo">${html}</div></div>`;
    document.body.appendChild(f); pilha.push(f); history.pushState({ folha: pilha.length }, '');
    const fechar = () => { if (!f.isConnected) return; history.back(); };
    f.addEventListener('click', (ev) => { if (ev.target === f || ev.target.closest('[data-fechar]')) fechar(); });
    f.fechar = fechar; if (opc && opc.aoFechar) f.aoFechar = opc.aoFechar;
    return f;
  };
  addEventListener('popstate', () => { const f = pilha.pop(); if (f) { f.remove(); if (f.aoFechar) f.aoFechar(); } });
  P.confirmar = (texto, sim, perigo) => new Promise((ok) => {
    const f = P.folha('Confirmar', `<p style="margin:0 0 16px;font-size:16px">${esc(texto)}</p><div class="linha-bts"><button class="bt ${perigo ? 'perigo' : ''}" data-sim>${esc(sim || 'Sim')}</button><button class="bt claro" data-nao>Voltar</button></div>`, { aoFechar: () => ok(resp) });
    let resp = false; f.querySelector('[data-sim]').onclick = () => { resp = true; f.fechar(); }; f.querySelector('[data-nao]').onclick = () => f.fechar();
  });
  P.mostrarSenha = (r, titulo) => {
    const msg = `Olá, ${(r.nome || '').split(' ')[0]}! Sua senha nova: ${r.senha}\nLogin: ${r.login || ''}`;
    P.folha(titulo || 'Senha nova', `<p class="sub" style="margin:0 0 8px">Anote ou envie para a pessoa. Ela pode trocar depois.</p><div class="senha-mostra">${esc(r.senha)}</div>
      <p style="margin:10px 0">Login: <b>${esc(r.login || '')}</b></p><div class="linha-bts"><button class="bt claro" data-copiar>Copiar</button>${r.telefone ? `<a class="bt verde" href="${P.zap(r.telefone, msg)}" target="_blank" rel="noopener">Mandar no WhatsApp</a>` : ''}</div>`)
      .querySelector('[data-copiar]').onclick = async () => { try { await navigator.clipboard.writeText(r.senha); P.toast('Copiada!'); } catch (e) { P.toast('Segure a senha para copiar.'); } };
  };

  // ------------------------------------------------ menu
  P.MENU = [
    { k: 'inicio', n: 'Início', i: 'inicio', base: true }, { k: 'pedidos', n: 'Pedidos', i: 'pedido', base: true, bol: 'pedidos' }, { k: 'agenda', n: 'Agenda', i: 'agenda', base: true }, { k: 'clientes', n: 'Clientes', i: 'clientes', base: true }, { k: 'diario', n: 'Diário', i: 'camera', base: true },
    { k: 'mapa', n: 'Mapa', i: 'mapa', cor: '#CBE8F6' },
    { k: 'financeiro', n: 'Financeiro', i: 'dinheiro', cor: '#CFEBD6', bol: 'comprovantes' }, { k: 'contratos', n: 'Contratos', i: 'contrato', cor: '#FFE9B3', bol: 'aguardando' },
    { k: 'conversas', n: 'Conversas', i: 'conversa', cor: '#CBE8F6', bol: 'mensagens' }, { k: 'avisos', n: 'Avisos', i: 'aviso', cor: '#FFDCE2' },
    { k: 'aovivo', n: 'Equipe ao vivo', i: 'mapa', cor: '#CFEBD6' }, { k: 'rotinas', n: 'Rotinas', i: 'check', cor: '#E6F4D8' },     { k: 'ponto', n: 'Folha de ponto', i: 'check', cor: '#D7ECFF' }, { k: 'escala', n: 'Escala', i: 'agenda', cor: '#CFEBD6' },
 { k: 'planos', n: 'Preços', i: 'etiqueta', cor: '#FFC94A' }, { k: 'letreiro', n: 'Letreiro do site', i: 'aviso', cor: '#FFE9B3' }, { k: 'bairros', n: 'Bairros', i: 'pino', cor: '#CFEBD6' },
    { k: 'site', n: 'Editar o site', i: 'pincel', cor: '#E6DDFF' }, { k: 'equipe', n: 'Perfis e equipe', i: 'equipe', cor: '#CBE8F6' }, { k: 'rodrigues', n: 'Freelancers Rodrigues', i: 'equipe', cor: '#F3E3B0', bol: 'rodrigues' },
    { k: 'senhas', n: 'Senhas', i: 'chave', cor: '#FFE9B3' }, { k: 'avaliacoes', n: 'Avaliações', i: 'estrela', cor: '#FFDCE2', bol: 'avaliacoes' },
    { k: 'espera', n: 'Lista de espera', i: 'espera', cor: '#F3E6D3', bol: 'espera' }, { k: 'auditoria', n: 'Auditoria', i: 'olho', cor: '#E6DDFF' },
    { k: 'config', n: 'Configurações', i: 'engrenagem', cor: '#F3E6D3' }
  ];
  P.telas = {};
  const bolDe = (m) => { if (m.k === 'mais') { const n = P.MENU.filter((x) => !x.base && x.bol).reduce((s, x) => s + (P.cont[x.bol] || 0), 0); return n; }
    if (m.k === 'pedidos') { const id = P.perfilId(); return id ? ((P.cont.pedidos_por || {})[id] || 0) : (P.cont.pedidos || 0); } return m.bol ? (P.cont[m.bol] || 0) : 0; };
  const bolHtml = (n) => (n ? `<i class="bol">${n > 99 ? '99+' : n}</i>` : '');
  P.montarMoldura = function () {
    document.body.innerHTML = `<div class="app"><header class="barra"><button class="ico-bt escondido" id="voltar" aria-label="Voltar">${P.ICO.voltar}</button><h1 id="titulo"><span class="marca">${Ilustra.pata}<span>Painel</span></span></h1>
        <button class="perfil-bt" id="perfil-bt" aria-label="Trocar de perfil"></button><button class="ico-bt" id="bt-atualizar" aria-label="Atualizar">${P.ICO.atualizar}</button><button class="ico-bt" id="bt-sino" aria-label="Pendências">${P.ICO.sino}<span id="sino-bol"></span></button></header>
      <nav class="lado" id="lado" aria-label="Menu"></nav><main class="conteudo" id="tela"></main>
      <nav class="base" id="base" aria-label="Menu principal"></nav></div><div class="toast" id="toast" role="status" aria-live="polite"></div>`;
    $('#bt-atualizar').onclick = () => P.rotear(); $('#bt-sino').onclick = () => P.abrirPendencias(); $('#perfil-bt').onclick = () => P.escolherPerfil(); P.desenharPerfil();
    $('#voltar').onclick = () => history.back();
    P.desenharMenus();
  };
  P.desenharMenus = function () {
    const atual = (location.hash.slice(2).split('/')[0]) || 'inicio';
    const naBase = P.MENU.filter((m) => m.base).concat([{ k: 'mais', n: 'Mais', i: 'mais' }]);
    const atualBase = naBase.some((m) => m.k === atual) ? atual : 'mais';
    const base = $('#base'); if (!base) return;
    base.innerHTML = naBase.map((m) => `<button data-ir="${m.k}" class="${m.k === atualBase ? 'ativo' : ''}" aria-current="${m.k === atualBase ? 'page' : 'false'}"><span class="ic">${P.ICO[m.i]}</span>${esc(m.n)}${bolHtml(bolDe(m))}</button>`).join('');
    $('#lado').innerHTML = P.MENU.map((m) => `<button data-ir="${m.k}" class="${m.k === atual ? 'ativo' : ''}"><span class="ic">${P.ICO[m.i]}</span>${esc(m.n)}${bolHtml(bolDe(m))}</button>`).join('') + `<button data-sair style="margin-top:auto"><span class="ic">${P.ICO.sair}</span>Sair</button>`;
    const total = ['mensagens', 'comprovantes', 'aguardando', 'espera', 'loja', 'pedidos'].reduce((s, k) => s + (P.cont[k] || 0), 0);
    $('#sino-bol').innerHTML = bolHtml(total); P.desenharPerfil();
  };
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ir]'); if (b) {
      const k = b.dataset.ir;
      if (b.closest('#base') && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const c = document.createElement('span'); c.className = 'carimbo'; c.innerHTML = Ilustra.pata; b.appendChild(c); setTimeout(() => c.remove(), 600); }
      if (location.hash !== '#/' + k) location.hash = '#/' + k; else P.rotear();
      return;
    }
    if (ev.target.closest('[data-sair]')) P.sairConfirmar();
  });
  P.sairConfirmar = async () => { if (await P.confirmar('Sair do painel neste aparelho?', 'Sair')) P.sair(); };
  P.sair = () => { P.token = null; try { localStorage.removeItem('pet_adm_token'); } catch (e) {} P.pararServico && P.pararServico(); clearInterval(P.tmCont); location.hash = ''; P.telaLogin(); };

  P.contadores = async () => { try { P.cont = await P.api('GET', '/admin/contadores'); P.desenharMenus(); } catch (e) {} };
  P.abrirPendencias = () => {
    const c = P.cont; const l = [['pedidos', 'pedidos para aceitar', 'pedidos'], ['mensagens', 'mensagens sem resposta', 'conversas'], ['comprovantes', 'comprovantes para conferir', 'financeiro'], ['aguardando', 'contratos aguardando pagamento', 'contratos'], ['espera', 'pessoas na lista de espera', 'espera'], ['loja', 'pedidos da lojinha para separar', 'loja'], ['avaliacoes', 'avaliações novas', 'avaliacoes'], ['visitas_hoje', 'visitas ainda hoje', 'agenda']].filter((x) => c[x[0]]);
    const f = P.folha('Pendências', l.length ? `<div class="lista">${l.map(([k, t, ir]) => `<button class="item" data-ir="${ir}"><span class="ava peq" style="background:var(--mel)">${c[k]}</span><span class="meio"><b>${c[k]} ${t}</b></span></button>`).join('')}</div>` : P.vazio('Tudo em dia! 🐾'));
    f.addEventListener('click', (ev) => { if (ev.target.closest('[data-ir]')) f.remove(); });
  };

  // ------------------------------------------------ rotas
  P.telaSoAdmin = async (el) => { el.innerHTML = `<div class="vazio"><b>🔒 Só o administrador vê o mapa</b><p class="sub">A localização da equipe aparece só no painel do administrador.</p><a class="bt claro" href="#/inicio">Voltar ao início</a></div>`; };
  P.telaSoAdmin.titulo = 'Mapa';
  P.rotear = async function () {
    if (!P.token) return P.telaLogin();
    if (!$('#tela')) P.montarMoldura();
    while (pilha.length) { const f = pilha.pop(); f.remove(); }
    const partes = location.hash.slice(2).split('/').filter(Boolean); const k = partes[0] || 'inicio';
    const soAdmin = ['mapa', 'aovivo', 'rodrigues', 'flow', 'avisoscel'].includes(k) && !(P.eu && P.eu.papel === 'dono');   // (v4.5) mapa e localização: só o administrador
    const tela = soAdmin ? P.telaSoAdmin : (P.telas[k] || P.telas.inicio); const m = P.MENU.find((x) => x.k === k);
    $('#titulo').innerHTML = k === 'inicio' ? `<span class="marca">${Ilustra.pata}<span>${esc(P.marca || 'Painel')}</span></span>` : esc((m && m.n0 && m.n !== m.n0 ? m.n : '') || tela.titulo || (m && m.n) || '');   // (v5.7) aba renomeada: o título acompanha
    $('#voltar').classList.toggle('escondido', !(partes.length > 1 || (!m || !m.base) && k !== 'inicio' && k !== 'mais'));
    P.desenharMenus(); const velho = $('#tela'); const el = velho.cloneNode(false); velho.replaceWith(el); el.innerHTML = P.carregando(); window.scrollTo(0, 0);   // tela nova = sem ouvintes da tela anterior
    P.limparTela && P.limparTela(); P.limparTela = null;
    try { await tela(el, partes.slice(1)); } catch (e) { el.innerHTML = `<div class="vazio">${Ilustra.gato}<p>${esc(e.message)}</p><button class="bt" onclick="P.rotear()">Tentar de novo</button></div>`; }
  };
  addEventListener('hashchange', () => { if (!history.state || !history.state.folha) P.rotear(); });

  P.telas.mais = async (el) => {
    el.innerHTML = `<div class="titulo-tela"><h2>Tudo do painel</h2></div><div class="mais-grade">${P.MENU.filter((m) => !m.base).map((m) => `<button data-ir="${m.k}"><span class="ic" style="background:${m.cor}">${P.ICO[m.i]}</span>${esc(m.n)}${bolHtml(bolDe(m))}</button>`).join('')}
      <button data-sair><span class="ic" style="background:#FBE3E0">${P.ICO.sair}</span>Sair</button></div>`;
  };
  P.telas.mais.titulo = 'Mais';

  // ------------------------------------------------ entrar
  P.telaLogin = function () {
    document.body.innerHTML = `<div class="login"><div class="login-arte"><div class="login-sol"></div><div>${Ilustra.cao}</div><div>${Ilustra.gato}</div></div>
      <div class="login-caixa"><div class="trilha-login" id="trilha">${Array.from({ length: 8 }, (_, i) => `<span style="left:${6 + i * 12}%;top:${i % 2 ? 6 : 0}px;animation-delay:${i * 0.18}s">${Ilustra.pata}</span>`).join('')}</div>
        <h1>Painel da pet sitter</h1><p>Só para a equipe. Entre com o seu e-mail e senha.</p>
        <form id="form-login" novalidate><label class="campo"><span>E-mail</span><input type="email" id="l-email" autocomplete="username" required></label>
          <label class="campo"><span>Senha</span><input type="password" id="l-senha" autocomplete="current-password" required></label>
          <div class="msg" id="l-msg" role="alert"></div><button class="bt laranja cheio" type="submit">Entrar</button>
          <button type="button" class="bt borda peq" id="l-servidor">⚙️ Endereço do servidor</button></form></div></div><div class="toast" id="toast"></div>`;
    $('#form-login').onsubmit = async (ev) => {
      ev.preventDefault(); const m = $('#l-msg'); m.textContent = ''; const bt = ev.target.querySelector('[type=submit]'); bt.disabled = true; document.querySelector('.login').classList.add('entrando');
      try { const j = await P.api('POST', '/admin/entrar', { email: $('#l-email').value, senha: $('#l-senha').value }); P.token = j.token; P.eu = j.eu; try { localStorage.setItem('pet_adm_token', j.token); localStorage.setItem('pet_escolher', '1'); } catch (e) {} P.iniciarApp(); }
      catch (e) { m.className = 'msg erro'; m.textContent = e.message; bt.disabled = false; document.querySelector('.login').classList.remove('entrando'); }
    };
    $('#l-servidor').onclick = () => {
      const f = P.folha('Endereço do servidor', `<p class="sub" style="margin-top:0">É o endereço do serviço da pet no Render, terminando em <b>/api</b>.</p><div class="grade"><label class="campo"><span>Servidor</span><input type="url" id="srv" value="${esc(P.api_base())}"></label><label class="campo"><span>Site dos clientes (para o botão Ver o site)</span><input type="url" id="srv-site" value="${esc(P.site_url())}"></label><div class="msg" id="srv-msg"></div><div class="linha-bts"><button class="bt" id="srv-ok">Salvar e testar</button><button class="bt claro" id="srv-padrao">Voltar ao padrão</button></div></div>`);
      f.querySelector('#srv-ok').onclick = async () => { const v = f.querySelector('#srv').value.trim().replace(/\/+$/, ''); try { localStorage.setItem('pet_api', v); localStorage.setItem('pet_site', f.querySelector('#srv-site').value.trim()); } catch (e) {} const m = f.querySelector('#srv-msg');
        try { const r = await fetch(v + '/health'); const j = await r.json(); m.className = 'msg ok'; m.textContent = '✅ Conectado: ' + j.servico + ' ' + j.versao; } catch (e) { m.className = 'msg erro'; m.textContent = 'Não respondeu. Confira o endereço (e se o serviço está ligado no Render).'; } };
      f.querySelector('#srv-padrao').onclick = () => { try { localStorage.removeItem('pet_api'); localStorage.removeItem('pet_site'); } catch (e) {} f.querySelector('#srv').value = CFG.API_BASE; f.querySelector('#srv-site').value = CFG.SITE_URL || ''; };
    };
  };

  P.iniciarApp = async function () {
    P.montarMoldura(); $('#tela').innerHTML = P.carregando('Abrindo o painel…');
    try { P.eu = await P.api('GET', '/admin/eu'); } catch (e) { if (!P.token) return; }
    if (P.eu && (P.eu.papel === 'freelancer' || P.eu.perfil_restrito) && P.modoFreela) P.modoFreela();   // (v4.6) perfil da Carina: só o trabalho dela
    if (!(P.eu && P.eu.papel === 'dono')) P.MENU = P.MENU.filter((m) => !['mapa', 'aovivo', 'rodrigues', 'flow', 'avisoscel'].includes(m.k));   // (v4.5) mapa só para o administrador
    await P.carregarEquipe(); P.desenharPerfil();
    try { const s = await P.api('GET', '/publico/site'); P.marca = s.site.marca.nome; } catch (e) {}
    P.contadores(); clearInterval(P.tmCont); P.tmCont = setInterval(() => { if (!document.hidden) P.contadores(); }, 30000);
    P.retomarServico && P.retomarServico();
    P.rotear();
    P.depoisDeEntrar && P.depoisDeEntrar();
  };
  document.addEventListener('DOMContentLoaded', () => { if (P.token) P.iniciarApp(); else P.telaLogin(); P.conferirVersao(); });
  // (v5.6) o app fica aberto dias: ao voltar para ele, confere de novo se tem painel novo (no máximo a cada 10 min)
  let conferidoEm = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - conferidoEm > 600000) { conferidoEm = Date.now(); P.conferirVersao(); } });
})();
