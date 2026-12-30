// ======================================================================
// Painel v5.8 — 📺 FLOW IPTV (só no perfil Administrador). Separado da pet: clientes, pedidos e dinheiro próprios.
//  • Pedidos: cada renovação com TODOS os detalhes (cliente, usuário, senha, apps, vencimento, comprovante, indicação).
//    Dá para mudar os meses e o valor (pediu 3 e pagou 1) e apertar um OK só: vence de novo, recibo e mensagem prontos.
//  • Clientes: busca, filtros (vencem em 5 dias, vencidos, conferir), senha do IPTV visível, trocar, senha nova do app.
//  • Histórico: tudo que foi confirmado, com totais, para bater com o banco (copiar/baixar planilha).
//  • Base: cole as linhas do seu painel IPTV (usuário, senha, vencimento, nome): o app reconhece quem ligar a conta.
//  • Aparência e preços: marca, logo, ET, preço por mês e por ano, descontos, apps, Pix, mensagem, WhatsApp.
//  • 🧮 Calculadora flutuante em todas as telas do painel (administrador).
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.ICO.flow = ic('<rect x="2.5" y="5" width="19" height="13" rx="2.5"/><path d="M8 21h8M12 18v3"/><path d="M10 9.2v5.6l4.8-2.8z"/>');
  if (!P.MENU.some((m) => m.k === 'avisoscel')) { P.ICO.sino = ic('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'); P.MENU.push({ k: 'avisoscel', n: 'Avisos no celular', i: 'sino', cor: '#E3D2FF' }); }   // (v5.8.2) atalho do menu para a aba 🔔 Avisos
  if (!P.MENU.some((m) => m.k === 'flow')) { const i = P.MENU.findIndex((m) => m.k === 'rodrigues'); const it = { k: 'flow', n: 'Flow IPTV', i: 'flow', cor: '#E3D2FF', bol: 'flow' }; if (i >= 0) P.MENU.splice(i + 1, 0, it); else P.MENU.push(it); }
  const brl = P.brl; const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const quando = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  const mesesTxt = (n) => { n = Number(n); const a = Math.floor(n / 12), m = n % 12; return [a ? `${a} ${a > 1 ? 'anos' : 'ano'}` : '', m ? `${m} ${m > 1 ? 'meses' : 'mês'}` : ''].filter(Boolean).join(' e ') || '—'; };
  const msg = (el, t, ok) => { if (el) { el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; } };
  const copiar = async (t, a) => { try { await navigator.clipboard.writeText(t); P.toast(a || 'Copiado!'); } catch (e) { P.toast('Segure para copiar.'); } };
  const diasTxt = (d) => (d == null ? 'sem vencimento' : d < 0 ? `EXPIRADO há ${-d}d` : d === 0 ? 'vence hoje' : `${d}d`);
  const corDias = (d) => (d == null ? 'cin' : d < 0 ? 'ver' : d <= 5 ? 'am' : 'ok');
  const SITE = 'https://flow-connection.pages.dev';   // mesmo endereço do flow-site/config.js
  const ABAS = [['', '📥 Pedidos'], ['clientes', 'Clientes'], ['historico', 'Histórico'], ['outros', 'Esqueci / teste'], ['base', 'Base do painel'], ['parceiros', 'Parceiros'], ['avisos', '🔔 Avisos'], ['config', 'Aparência e preços']];
  const ini = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  const ha = (d) => { if (!d) return ''; const m = Math.round((Date.now() - new Date(d)) / 60000); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
  const estado = (d) => (d == null ? ['cin', 'Sem vencimento'] : d < 0 ? ['ver', `Expirado há ${-d} dia${d === -1 ? '' : 's'}`] : d === 0 ? ['ver', 'Vence hoje'] : d <= 5 ? ['am', `Vence em ${d} dia${d === 1 ? '' : 's'}`] : ['ok', `Ativo · ${d} dias`]);
  const cab = (at, r) => `<div class="fl-hero"><img class="fl-hero-et" src="flow-et.webp" alt=""><div class="fl-hero-txt"><img class="fl-hero-logo" src="flow-logo.webp" alt="Flow Connection"><p>Central dos seus clientes IPTV: pedidos, renovações, indicações e avisos. Só o Administrador vê esta aba.</p></div>
    <a class="fl-hero-bt" href="#/flow/avisos">🔔 Avisos no celular</a></div>
    ${r ? `<div class="fl-kpis">${[['👥', 'Clientes', r.clientes, 'clientes', ''], ['⏳', 'Vencem em 5 dias', r.vencem, 'clientes?f=vencem', r.vencem ? 'am' : ''], ['⛔', 'Expirados', r.vencidos, 'clientes?f=vencidos', r.vencidos ? 'ver' : ''], ['💰', 'Recebido no mês', brl(r.recebido_mes), 'historico', ''], ['📥', 'Pedidos esperando', r.pendentes, '', r.pendentes ? 'pulsa' : '']].map(([i, t, v, ir, c]) => `<a href="#/flow/${ir}" class="${c}"><i>${i}</i><small>${t}</small><b>${esc(v)}</b></a>`).join('')}</div>` : ''}
    <nav class="fl-abas">${ABAS.map(([k, t]) => `<a href="#/flow/${k}" class="${at === k ? 'on' : ''}">${t}</a>`).join('')}</nav>`;
  const zona = (el) => { el.dataset.zona = 'flow'; };
  addEventListener('hashchange', () => { if (!location.hash.startsWith('#/flow')) document.querySelectorAll('[data-zona="flow"]').forEach((x) => delete x.dataset.zona); });

  P.telas.flow = async (el, partes) => {
    zona(el); const [sub, id] = [(partes[0] || '').split('?')[0], partes[1]];
    if (sub === 'clientes' && id) return telaCliente(el, Number(id));
    const f = { clientes: telaClientes, historico: telaHistorico, outros: telaOutros, base: telaBase, parceiros: telaParceiros, config: telaConfig, avisos: telaAvisos }[sub] || telaPedidos;
    return f(el, sub);
  };
  P.telas.flow.titulo = 'Flow IPTV';

  // ---------------------------------------------------------------- pedidos de renovação
  const GUIA = (r) => `<details class="fl-guia" ${localStorage.getItem('fl_guia_visto') ? '' : 'open'}><summary><b>📘 Como funciona a renovação</b><small>toque para ${localStorage.getItem('fl_guia_visto') ? 'ver' : 'esconder'}</small></summary>
    <ol class="fl-passos">
      <li><i>📲</i><div><b>O cliente pede no app</b><span>Escolhe os meses e paga no Pix pelo app, ou toca em "Já paguei" se pagou direto para você. O pedido aparece aqui com todos os detalhes.</span></div></li>
      <li><i>🔎</i><div><b>Você confere o pagamento</b><span>Veja no seu banco se o Pix caiu (valor e nome). Se tiver comprovante, ele aparece no pedido.</span></div></li>
      <li><i>🖥️</i><div><b>Renova no seu painel IPTV</b><span>Toque em "Abrir painel IPTV", procure o usuário (o botão "Copiar" ajuda) e dê os meses lá. É lá que o sinal do cliente renova de verdade.</span></div></li>
      <li><i>✅</i><div><b>Volta aqui e confirma</b><span>Marque "Já renovei no painel IPTV" e toque em Confirmar. Se ele pediu 3 e pagou 1, mude os meses e o valor antes.</span></div></li>
      <li><i>📩</i><div><b>O cliente recebe na hora</b><span>O app dele mostra o vencimento novo, o recibo numerado e a mensagem com usuário e senha. Se quiser, mande também no WhatsApp.</span></div></li>
    </ol>
    <div class="fl-dicas"><div><b>🎁 Mês grátis por indicação</b><span>Quando um indicado renova pela 1ª vez, quem indicou aparece em "Bônus para dar". Toque em "Dar ${r && r.indicacao_meses > 1 ? r.indicacao_meses + ' meses' : '1 mês'} grátis": soma no vencimento dele, sai recibo de R$ 0 e ele é avisado no app. Lembre de somar também no painel IPTV.</span></div>
      <div><b>💵 Pagou por fora</b><span>Abra Clientes › o cliente › "Pagou por fora". Muda o vencimento, gera recibo e entra no histórico.</span></div></div></details>`;
  async function telaPedidos(el) {
    const r = await P.api('GET', '/admin/flow/resumo'); const ren = r.pedidos.filter((p) => p.tipo === 'renovacao'); const out = r.pedidos.length - ren.length; const B = r.bonus_pendentes || [];
    el.innerHTML = cab('', r) + GUIA(r) + `${r.conferir ? `<a class="fl-alerta" href="#/flow/clientes?f=conferir">⚠️ <b>${r.conferir} cliente(s)</b> ligaram um usuário que não está na sua base. Toque para conferir.</a>` : ''}
      ${out ? `<a class="fl-alerta roxo" href="#/flow/outros">🔑 <b>${out} pedido(s)</b> de "esqueci" ou teste grátis esperando resposta.</a>` : ''}
      ${B.length ? `<section class="fl-bloco"><h3 class="fl-h">🎁 Bônus de indicação para dar (${B.length})</h3><div class="fl-bonus">${B.map((x) => `<div class="fl-bon"><div class="fl-av">${esc(ini(x.dono))}</div><div class="meio"><b>${esc(x.dono)}</b><small>indicou <b>${esc(x.indicado)}</b>, que renovou ${ha(x.renovou_em)}${x.dono_usuario ? ' · usuário ' + esc(x.dono_usuario) : ''}</small></div><button class="bt verde peq" data-bon="${x.dono_id}" data-ind="${x.indicado_id}">🎁 Dar ${r.indicacao_meses > 1 ? r.indicacao_meses + ' meses' : '1 mês'} grátis</button></div>`).join('')}</div></section>` : ''}
      <section class="fl-bloco"><h3 class="fl-h">📥 Renovações esperando (${ren.length})</h3>${ren.length ? `<div class="fl-peds">${ren.map((p) => cartaoPedido(p, r)).join('')}</div>` : '<div class="fl-vazio">✨ Nenhuma renovação esperando. Quando um cliente pedir, ela aparece aqui e o seu celular avisa (se os avisos estiverem ligados).</div>'}</section>`;
    el.querySelector('.fl-guia').addEventListener('toggle', () => localStorage.setItem('fl_guia_visto', '1'));
    el.querySelectorAll('[data-ped]').forEach((c) => ligarPedido(c, ren.find((p) => String(p.id) === c.dataset.ped), r.preco_mes, el, r));
    el.querySelectorAll('[data-bon]').forEach((b) => (b.onclick = async () => { b.disabled = true; try { const x = await P.api('POST', `/admin/flow/clientes/${b.dataset.bon}/bonus`, { indicado_id: Number(b.dataset.ind) }); P.toast(`🎁 Pronto! Vence em ${dataBR(x.vencimento)}. Some também no painel IPTV.`); telaPedidos(el); } catch (e) { P.toast(e.message); b.disabled = false; } }));
  }
  function cartaoPedido(p, r) {
    const fora = p.reconhecido === false && p.usuario; const d = p.dados || {}; const dv = p.venc_atual ? Math.round((Date.parse(p.venc_atual + 'T12:00:00Z') - Date.parse(new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10) + 'T12:00:00Z')) / 864e5) : null; const [ec, et] = estado(dv);
    return `<article class="fl-ped" data-ped="${p.id}">
      <header><div class="fl-av">${esc(ini(p.nome))}</div><div class="meio"><b>${esc(p.nome || '—')}</b><small>Pedido nº ${p.id} · ${ha(p.criado_em)}</small></div>
        <div class="fl-selos">${d.paguei_em ? '<span class="fl-selo ok">✅ disse que pagou</span>' : ''}<span class="fl-selo ${p.comprovante ? 'ok' : 'am'}">${p.comprovante ? '📎 comprovante' : 'sem comprovante'}</span></div></header>
      <div class="fl-sec3">
        <section><h4>👤 Cliente</h4><dl><dt>WhatsApp</dt><dd>${p.whatsapp ? `<a href="${P.zap(p.whatsapp)}" target="_blank" rel="noopener">${esc(p.whatsapp)}</a>` : '—'}</dd><dt>Indicado por</dt><dd>${p.indicado_por ? `<button class="fl-lk" data-cod="${esc(p.indicado_por)}">${esc(p.indicado_por)}</button>` : '—'}</dd><dt>Apps</dt><dd>${esc((p.apps || []).join(', ') || '—')}</dd></dl></section>
        <section><h4>🔐 Acesso IPTV</h4><dl><dt>Usuário</dt><dd><b>${esc(p.usuario || '—')}</b>${p.usuario ? ` <button class="fl-cp" data-c="${esc(p.usuario)}">copiar</button>` : ''}${fora ? ' <span class="fl-selo ver">fora da base</span>' : ''}</dd><dt>Senha</dt><dd><b>${esc(p.senha_iptv || '—')}</b>${p.senha_iptv ? ` <button class="fl-cp" data-c="${esc(p.senha_iptv)}">copiar</button>` : ''}</dd><dt>Vencimento</dt><dd><b>${dataBR(p.venc_atual)}</b> <span class="fl-selo ${ec}">${et}</span></dd></dl></section>
        <section><h4>💰 Pagamento</h4><dl><dt>Pediu</dt><dd><b>${esc(mesesTxt(p.meses_pedidos))}</b></dd><dt>Valor</dt><dd><b>${brl(p.valor_pedido)}</b></dd>${d.obs_cliente ? `<dt>Cliente escreveu</dt><dd>💬 ${esc(d.obs_cliente)}</dd>` : ''}</dl>
          ${p.comprovante_id ? `<a class="fl-comp" href="${P.img(p.comprovante_id)}" target="_blank" rel="noopener"><img src="${P.img(p.comprovante_id)}" alt="Comprovante" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'📄 Abrir comprovante (PDF)'}))"></a>` : ''}</section></div>
      <div class="fl-confirma"><h4>Confirmar renovação</h4>
        <div class="fl-etapas">${r.painel_iptv_url ? `<a class="bt peq claro" href="${esc(r.painel_iptv_url)}" target="_blank" rel="noopener">🖥️ 1. Abrir painel IPTV</a>` : '<span class="fl-selo cin">1. Renove no seu painel IPTV</span>'}<label class="fl-check"><input type="checkbox" data-feito> 2. Já renovei no painel IPTV</label></div>
        <div class="fl-conf"><label class="campo"><span>Meses confirmados</span><div class="fl-passo"><button type="button" data-m="-1">−</button><input type="number" min="1" max="60" value="${p.meses_pedidos}" data-meses><button type="button" data-m="1">+</button></div></label>
          <label class="campo"><span>Valor recebido (R$)</span><input inputmode="decimal" value="${Number(p.valor_pedido).toFixed(2).replace('.', ',')}" data-valor></label>
          <label class="campo fl-larga"><span>Observação para o cliente (vai na mensagem)</span><input maxlength="600" data-obs placeholder="Ex.: Pagou 1 mês; os outros 2 ficam para quando pagar."></label></div>
        <p class="fl-prev" data-prev></p><div class="msg"></div>
        <div class="linha-bts"><button class="bt verde" data-ok disabled>✅ 3. Confirmar renovação</button><button class="bt peq claro" data-rec>Recusar</button></div></div></article>`;
  }
  function ligarPedido(c, p, pm, el) {
    const im = c.querySelector('[data-meses]'), iv = c.querySelector('[data-valor]'), prev = c.querySelector('[data-prev]'); let mexeuValor = false;
    const base = p.venc_atual && p.venc_atual > new Date().toISOString().slice(0, 10) ? p.venc_atual : new Date().toISOString().slice(0, 10);
    const soma = (iso, n) => { const [y, mo, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + n, 1)); const u = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(d, u)); return t.toISOString().slice(0, 10); };
    const pinta = () => { const m = Math.max(1, Math.min(60, Number(im.value) || 1)); if (!mexeuValor) iv.value = (m === p.meses_pedidos ? Number(p.valor_pedido) : (p.preco_mes || pm) * m).toFixed(2).replace('.', ',');
      prev.innerHTML = `📅 Novo vencimento: <b>${dataBR(soma(base, m))}</b> (${esc(mesesTxt(m))})${m !== p.meses_pedidos ? ` · <b class="fl-dif">diferente do pedido (${esc(mesesTxt(p.meses_pedidos))})</b>` : ''}`; };
    c.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { im.value = Math.max(1, Math.min(60, (Number(im.value) || 1) + Number(b.dataset.m))); pinta(); }));
    im.oninput = pinta; iv.oninput = () => (mexeuValor = true); pinta();
    c.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => copiar(b.dataset.c, 'Copiado! Cole no painel IPTV.')));
    const feito = c.querySelector('[data-feito]'), ok = c.querySelector('[data-ok]'); feito.onchange = () => { ok.disabled = !feito.checked; };
    const cod = c.querySelector('[data-cod]'); if (cod) cod.onclick = () => verCodigo(cod.dataset.cod);
    ok.onclick = async (ev) => { const b = ev.currentTarget; b.disabled = true;
      try { const r = await P.api('POST', `/admin/flow/pedidos/${p.id}/confirmar`, { meses: Number(im.value), valor: iv.value, obs: c.querySelector('[data-obs]').value }); P.contadores();
        const f = P.folha('Renovado ✅', `<p class="sub">Vence em <b>${dataBR(r.vencimento)}</b> · recibo nº ${String(r.recibo).padStart(6, '0')}. A mensagem já está no app do cliente. Se quiser, mande também no WhatsApp:</p>
          <div class="fl-msgtxt">${esc(r.mensagem)}</div><div class="linha-bts"><button class="bt claro" data-cp>Copiar</button>${p.whatsapp ? `<a class="bt verde" target="_blank" rel="noopener" href="${P.zap(p.whatsapp, r.mensagem)}">Mandar no WhatsApp</a>` : ''}</div>`);
        f.querySelector('[data-cp]').onclick = () => copiar(r.mensagem, 'Mensagem copiada!'); telaPedidos(el);
      } catch (e) { msg(c.querySelector('.msg'), e.message); b.disabled = false; } };
    c.querySelector('[data-rec]').onclick = async () => { const mot = prompt('Motivo (vai para o cliente):', 'Não encontramos o pagamento. Fale com a gente no WhatsApp.'); if (mot === null) return;
      try { await P.api('POST', `/admin/flow/pedidos/${p.id}/recusar`, { motivo: mot }); P.toast('Pedido recusado.'); P.contadores(); telaPedidos(el); } catch (e) { P.toast(e.message); } };
  }
  async function verCodigo(cod) {
    try { const r = await P.api('GET', '/admin/flow/indicacao/' + encodeURIComponent(cod)); const d = r.dono;
      P.folha('Código ' + cod, `<p>Dono do código: <b>${esc(d.nome)}</b> · ${esc(d.usuario || 'sem usuário')} · <a href="${P.zap(d.whatsapp)}" target="_blank" rel="noopener">${esc(d.whatsapp)}</a></p>
        <p class="sub">Indicou ${r.indicados.length} pessoa(s). Quando um indicado renova pela 1ª vez, dê o mês grátis ao dono (abra o cliente dele e some no vencimento).</p>
        <div class="lista">${r.indicados.map((x) => `<a class="item" href="#/flow/clientes/${x.id}"><span class="meio"><b>${esc(x.nome)}</b><small>${esc(x.usuario || 'sem usuário')} · desde ${dataBR(x.criado_em)}</small></span><span class="fl-selo ${x.renovou ? 'ok' : 'cin'}">${x.renovou ? 'renovou ✓' : 'ainda não'}</span></a>`).join('')}</div>
        <a class="bt claro" href="#/flow/clientes/${d.id}">Abrir ${esc(d.nome.split(' ')[0])}</a>`);
    } catch (e) { P.toast(e.message); }
  }

  // ---------------------------------------------------------------- clientes
  async function telaClientes(el) {
    const q = new URLSearchParams((location.hash.split('?')[1]) || ''); let filtro = q.get('f') || '', busca = '';
    const [r, cfg] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/flow/config')]);
    el.innerHTML = cab('clientes', r) + `<div class="fl-filtros"><input type="search" placeholder="Buscar nome, usuário, WhatsApp ou código" id="fb">
      <div class="fl-chips" id="fc">${[['', 'Todos'], ['vencem', 'Vencem em 5 dias'], ['vencidos', 'Vencidos'], ['conferir', 'Conferir'], ['sem_conta', 'Sem usuário']].map(([k, t]) => `<button data-f="${k}" class="${filtro === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <select id="fa"><option value="">Todos os apps</option>${(cfg.apps || []).map((a) => `<option>${esc(a)}</option>`).join('')}</select></div><div id="fl-l">${P.carregando()}</div>`;
    const carregar = async () => { const l = (await P.api('GET', `/admin/flow/clientes?filtro=${filtro}&busca=${encodeURIComponent(busca)}&app=${encodeURIComponent(el.querySelector('#fa').value)}`)).itens;
      el.querySelector('#fl-l').innerHTML = l.length ? `<p class="sub">${l.length} cliente(s)</p><div class="lista">${l.map((k) => `<a class="item" href="#/flow/clientes/${k.id}"><span class="meio"><b>${esc(k.nome)}${k.usuario && !k.reconhecido ? ' <span class="fl-selo ver">conferir</span>' : ''}</b>
        <small>${esc(k.usuario || 'sem usuário')} · ${esc(k.senha_iptv || '—')} · ${esc((k.apps || []).join(', ') || 'sem app')}</small></span><span class="fl-selo ${corDias(k.dias)}">${diasTxt(k.dias)}${k.vencimento ? '<br>' + dataBR(k.vencimento) : ''}</span></a>`).join('')}</div>` : '<div class="cartao vazio"><p>Ninguém neste filtro.</p></div>'; };
    let tm; el.querySelector('#fb').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { busca = e.target.value.trim(); carregar(); }, 350); };
    el.querySelector('#fc').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filtro = b.dataset.f; el.querySelectorAll('#fc button').forEach((x) => x.classList.toggle('on', x === b)); carregar(); };
    el.querySelector('#fa').onchange = carregar; carregar();
  }
  async function telaCliente(el, id) {
    const [l, cfg] = await Promise.all([P.api('GET', '/admin/flow/clientes?busca='), P.api('GET', '/admin/flow/config')]); let k = l.itens.find((x) => x.id === id);
    if (!k) { const t = await P.api('GET', '/admin/flow/clientes?filtro=sem_conta'); k = t.itens.find((x) => x.id === id); } if (!k) throw new Error('Cliente não encontrado.');
    const hist = (await P.api('GET', '/admin/flow/historico?de=2020-01-01&ate=2100-01-01')).itens.filter((x) => x.usuario === k.usuario && k.usuario || x.nome === k.nome && !k.usuario);
    const dados = `Usuário: ${k.usuario || '—'}\nSenha: ${k.senha_iptv || '—'}`;
    const [ec, et] = estado(k.dias); const bon = ((await P.api('GET', '/admin/flow/bonus-pendentes')).itens || []).filter((x) => x.dono_id === k.id);
    el.innerHTML = cab('clientes') + `<div class="fl-cli"><div class="fl-cli-hero ${ec}"><div class="fl-av g">${esc(ini(k.nome))}</div><div class="meio"><h2>${esc(k.nome)}</h2><p><a href="${P.zap(k.whatsapp)}" target="_blank" rel="noopener">📱 ${esc(k.whatsapp)}</a> · código <b>${esc(k.codigo)}</b>${k.indicado_por ? ` · indicado por <button class="fl-lk" data-cod="${esc(k.indicado_por)}">${esc(k.indicado_por)}</button>` : ''}</p></div>
        <div class="fl-venc"><small>Vencimento</small><b>${dataBR(k.vencimento)}</b><span class="fl-selo ${ec}">${et}</span></div></div>
      <div class="fl-acoes"><button class="bt verde" id="pfora">💵 Pagou por fora</button>${bon.map((x) => `<button class="bt" data-bon2="${x.indicado_id}">🎁 Dar mês grátis (indicou ${esc(String(x.indicado).split(' ')[0])})</button>`).join('')}<button class="bt claro" id="msgapp">💬 Mensagem no app</button><a class="bt claro" target="_blank" rel="noopener" href="${P.zap(k.whatsapp)}">WhatsApp</a></div>
      ${k.usuario && !k.reconhecido ? `<div class="fl-alerta">⚠️ Este usuário não estava na sua base. Confira no seu painel IPTV e marque como conferido.</div>` : ''}
      <form id="fe" class="fl-form"><label class="campo"><span>Nome</span><input name="nome" value="${esc(k.nome)}"></label><label class="campo"><span>WhatsApp</span><input name="whatsapp" value="${esc(k.whatsapp)}"></label>
        <label class="campo"><span>Usuário do IPTV</span><input name="usuario" value="${esc(k.usuario || '')}" autocapitalize="off"></label>
        <label class="campo"><span>Senha do IPTV</span><div class="fl-passo"><input name="senha_iptv" value="${esc(k.senha_iptv || '')}" autocapitalize="off"><button type="button" id="gs" title="Gerar outra">🎲</button></div></label>
        <label class="campo"><span>Vencimento</span><input type="date" name="vencimento" value="${esc(k.vencimento || '')}"></label>
        <div class="campo"><span>Somar ao vencimento (ex.: mês grátis de indicação)</span><div class="fl-chips">${[1, 2, 3, 6, 12].map((n) => `<button type="button" data-soma="${n}">+${n === 12 ? '1 ano' : n + (n > 1 ? ' meses' : ' mês')}</button>`).join('')}</div></div>
        <div class="campo fl-larga"><span>Apps (até 2)</span><div class="fl-chips" id="aps">${(cfg.apps || []).map((a) => `<button type="button" data-a="${esc(a)}" class="${(k.apps || []).includes(a) ? 'on' : ''}">${esc(a)}</button>`).join('')}</div></div>
        <label class="campo fl-larga"><span>Anotação sua (o cliente não vê)</span><input name="obs" value="${esc(k.obs || '')}"></label>
        <label class="interruptor fl-larga"><input type="checkbox" name="reconhecido" ${k.reconhecido ? 'checked' : ''}> Conferido no meu painel IPTV</label>
        <div class="msg fl-larga"></div><div class="linha-bts fl-larga"><button class="bt" type="submit">Salvar</button><button class="bt peq claro" type="button" id="cpd">Copiar usuário e senha</button>
        <a class="bt peq verde" target="_blank" rel="noopener" href="${P.zap(k.whatsapp, `Olá, ${k.nome.split(' ')[0]}! Seus dados ${cfg.marca}:\n${dados}`)}">Reenviar no WhatsApp</a></div></form>
      <div class="linha-bts"><button class="bt peq claro" id="ns">🔑 Senha nova do app</button><button class="bt peq claro" id="des">${k.ativo ? 'Desativar conta' : 'Reativar conta'}</button></div>
      <h3 class="fl-h">🧾 Renovações e recibos</h3>${hist.length ? `<div class="lista">${hist.map((x) => `<div class="item"><span class="meio"><b>${x.status === 'confirmado' ? '✅' : '❌'} ${esc(mesesTxt(x.meses || x.meses_pedidos))} · ${x.valor != null ? brl(x.valor) : '—'}</b><small>${quando(x.resolvido_em)} · pediu ${esc(mesesTxt(x.meses_pedidos))} · ${dataBR(x.venc_antes)} → ${dataBR(x.venc_depois)}${x.recibo ? ' · recibo ' + String(x.recibo).padStart(6, '0') : ''}</small></span></div>`).join('')}</div>` : '<p class="sub">Nenhuma ainda.</p>'}</div>`;
    const fe = el.querySelector('#fe'); const aps = el.querySelector('#aps');
    aps.onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (!b.classList.contains('on') && aps.querySelectorAll('.on').length >= 2) return P.toast('No máximo 2.'); b.classList.toggle('on'); };
    el.querySelector('#gs').onclick = () => { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; fe.senha_iptv.value = Array.from({ length: 8 }, () => c[Math.floor(Math.random() * c.length)]).join(''); P.toast('Senha nova gerada. Troque também no seu painel IPTV e salve.'); };
    el.querySelectorAll('[data-soma]').forEach((b) => (b.onclick = () => { const hj = new Date().toISOString().slice(0, 10); const v = fe.vencimento.value && fe.vencimento.value > hj ? fe.vencimento.value : hj; const [y, m, d] = v.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + Number(b.dataset.soma), 1)); const u = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(d, u)); fe.vencimento.value = t.toISOString().slice(0, 10); P.toast('Vencimento mudou. Aperte Salvar.'); }));
    const cod = el.querySelector('[data-cod]'); if (cod) cod.onclick = () => verCodigo(cod.dataset.cod);
    el.querySelector('#cpd').onclick = () => copiar(`Usuário: ${fe.usuario.value}\nSenha: ${fe.senha_iptv.value}`, 'Dados copiados!');
    fe.onsubmit = async (ev) => { ev.preventDefault(); const o = Object.fromEntries(new FormData(fe)); o.reconhecido = fe.reconhecido.checked; o.apps = [...aps.querySelectorAll('.on')].map((x) => x.dataset.a);
      try { await P.api('PUT', '/admin/flow/clientes/' + id, o); msg(fe.querySelector('.msg'), 'Salvo ✅', true); } catch (e) { msg(fe.querySelector('.msg'), e.message); } };
    el.querySelector('#ns').onclick = async () => { if (!(await P.confirmar('Gerar uma senha nova para o app do cliente? A antiga para de funcionar.', 'Gerar'))) return; const r = await P.api('PUT', '/admin/flow/clientes/' + id, { nova_senha_app: true });
      const t = `Olá, ${k.nome.split(' ')[0]}! Sua senha nova do app ${cfg.marca}: ${r.nova_senha_app}\nEntre com o seu WhatsApp e troque a senha em "Conta".`; const f = P.folha('Senha nova do app', `<div class="senha-mostra">${esc(r.nova_senha_app)}</div><div class="linha-bts"><a class="bt verde" target="_blank" rel="noopener" href="${P.zap(k.whatsapp, t)}">Mandar no WhatsApp</a><button class="bt claro" data-cp>Copiar</button></div>`); f.querySelector('[data-cp]').onclick = () => copiar(t); };
    el.querySelectorAll('[data-bon2]').forEach((b) => (b.onclick = async () => { b.disabled = true; try { const x = await P.api('POST', `/admin/flow/clientes/${id}/bonus`, { indicado_id: Number(b.dataset.bon2) }); P.toast(`🎁 Mês grátis dado! Vence em ${dataBR(x.vencimento)}. Some também no painel IPTV.`); telaCliente(el, id); } catch (e) { P.toast(e.message); b.disabled = false; } }));
    el.querySelector('#pfora').onclick = () => { const f = P.folha('Pagou por fora', `<p class="sub">Registra o pagamento direto no cadastro: o vencimento muda, sai o recibo, a mensagem vai para o app e entra no histórico.</p>
      <div class="fl-conf"><label class="campo"><span>Meses</span><input type="number" min="1" max="60" value="1" id="pm"></label><label class="campo"><span>Valor recebido (R$)</span><input inputmode="decimal" id="pv" value="${String(cfg.preco_mes).replace('.', ',')}"></label>
      <label class="campo"><span>Como pagou</span><select id="pf"><option>Pix direto</option><option>Dinheiro</option><option>Transferência</option><option>Outro</option></select></label><label class="campo fl-larga"><span>Observação (vai na mensagem)</span><input id="po" maxlength="600"></label></div>
      <p class="sub" id="pp"></p><div class="msg"></div><button class="bt verde" id="pok">✅ Confirmar pagamento</button>`);
      const pm = f.querySelector('#pm'), pv = f.querySelector('#pv'); let mexeu = false; pv.oninput = () => (mexeu = true); pm.oninput = () => { if (!mexeu) pv.value = (cfg.preco_mes * Math.max(1, Number(pm.value) || 1)).toFixed(2).replace('.', ','); };
      f.querySelector('#pok').onclick = async (ev) => { ev.currentTarget.disabled = true; try { const r = await P.api('POST', `/admin/flow/clientes/${id}/pagamento`, { meses: Number(pm.value), valor: pv.value, forma: f.querySelector('#pf').value, obs: f.querySelector('#po').value });
        f.querySelector('.msg').className = 'msg ok'; f.querySelector('.msg').innerHTML = `Pronto ✅ Vence em <b>${dataBR(r.vencimento)}</b>. ${k.whatsapp ? `<a class="bt peq verde" target="_blank" rel="noopener" href="${P.zap(k.whatsapp, r.mensagem)}">Mandar no WhatsApp</a>` : ''}`; setTimeout(() => telaCliente(el, id), 400);
      } catch (e) { msg(f.querySelector('.msg'), e.message); ev.currentTarget.disabled = false; } }; };
    el.querySelector('#msgapp').onclick = () => { const f = P.folha('Mensagem no app', `<label class="campo"><span>Título</span><input id="mt" value="💬 Mensagem da Flow"></label><label class="campo"><span>Texto</span><textarea id="mx" rows="5">${esc(dados)}</textarea></label><div class="msg"></div><button class="bt" id="me">Enviar</button>`);
      f.querySelector('#me').onclick = async () => { try { await P.api('POST', '/admin/flow/mensagem', { cliente_id: id, titulo: f.querySelector('#mt').value, texto: f.querySelector('#mx').value }); P.toast('Enviada ✅'); f.remove(); } catch (e) { msg(f.querySelector('.msg'), e.message); } }; };
    el.querySelector('#des').onclick = async () => { if (!(await P.confirmar(k.ativo ? 'Desativar a conta deste cliente no app? (não apaga nada)' : 'Reativar a conta?', k.ativo ? 'Desativar' : 'Reativar', k.ativo))) return; await P.api('PUT', '/admin/flow/clientes/' + id, { ativo: !k.ativo }); P.toast('Feito.'); location.hash = '#/flow/clientes'; };
  }

  // ---------------------------------------------------------------- histórico (bater com o banco)
  async function telaHistorico(el) {
    const hj = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); let de = hj.slice(0, 7) + '-01', ate = hj;
    const r0 = await P.api('GET', '/admin/flow/resumo');
    el.innerHTML = cab('historico', r0) + `<div class="fl-filtros"><label class="campo"><span>De</span><input type="date" id="hd" value="${de}"></label><label class="campo"><span>Até</span><input type="date" id="ha" value="${ate}"></label>
      <div class="fl-chips"><button data-p="mes" class="on">Este mês</button><button data-p="ant">Mês passado</button><button data-p="7">7 dias</button><button data-p="ano">Este ano</button></div></div><div id="hl">${P.carregando()}</div>`;
    const carregar = async () => { de = el.querySelector('#hd').value; ate = el.querySelector('#ha').value; const r = await P.api('GET', `/admin/flow/historico?de=${de}&ate=${ate}`);
      const linhas = r.itens.map((x) => [quando(x.resolvido_em), x.nome || '', x.usuario || '', x.whatsapp || '', x.meses_pedidos, x.status === 'confirmado' ? x.meses : 0, String(x.valor_pedido).replace('.', ','), x.valor != null ? String(x.valor).replace('.', ',') : '', x.status, dataBR(x.venc_antes), dataBR(x.venc_depois), x.recibo || '', (x.obs || '').replace(/[\t\n;]/g, ' '), x.por || '']);
      const csv = ['Data;Cliente;Usuário;WhatsApp;Meses pedidos;Meses confirmados;Valor pedido;Valor recebido;Situação;Vencia;Vence;Recibo;Observação;Por'].concat(linhas.map((l) => l.join(';'))).join('\n');
      el.querySelector('#hl').innerHTML = `<div class="fl-kpis"><div><small>Recebido</small><b>${brl(r.total)}</b></div><div><small>Renovações</small><b>${r.quantidade}</b></div><div><small>Meses vendidos</small><b>${r.meses}</b></div></div>
        <div class="linha-bts"><button class="bt peq claro" id="hc">📋 Copiar para planilha</button><button class="bt peq claro" id="hb">⬇️ Baixar planilha (CSV)</button></div>
        ${r.itens.length ? `<div class="fl-tab"><table><thead><tr><th>Data</th><th>Cliente</th><th>Pediu</th><th>Deu</th><th>Valor</th><th>Vencimento</th><th>Recibo</th></tr></thead><tbody>${r.itens.map((x) => `<tr class="${x.status}"><td>${quando(x.resolvido_em)}</td><td><b>${esc(x.nome || '—')}</b><br><small>${esc(x.usuario || '')}</small></td><td>${esc(mesesTxt(x.meses_pedidos))}<br><small>${brl(x.valor_pedido)}</small></td>
          <td>${x.status === 'confirmado' ? esc(mesesTxt(x.meses)) + (x.meses !== x.meses_pedidos ? ' ⚠️' : '') : '❌ recusado'}</td><td><b>${x.valor != null ? brl(x.valor) : '—'}</b></td><td>${dataBR(x.venc_antes)} → ${dataBR(x.venc_depois)}</td><td>${x.recibo ? String(x.recibo).padStart(6, '0') : ''}${x.obs ? `<br><small>${esc(x.obs)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="cartao vazio"><p>Nada neste período.</p></div>'}`;
      el.querySelector('#hc').onclick = () => copiar(csv.replace(/;/g, '\t'), 'Copiado! Cole na planilha.');
      el.querySelector('#hb').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = `flow-renovacoes-${de}-a-${ate}.csv`; document.body.appendChild(a); a.click(); a.remove(); };
    };
    el.querySelector('.fl-filtros .fl-chips').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; el.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('on', x === b)); const [y, m] = hj.split('-').map(Number);
      if (b.dataset.p === 'mes') { de = hj.slice(0, 7) + '-01'; ate = hj; } if (b.dataset.p === 'ant') { const d0 = new Date(Date.UTC(y, m - 2, 1)); de = d0.toISOString().slice(0, 10); ate = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10); }
      if (b.dataset.p === '7') { de = new Date(Date.parse(hj) - 6 * 864e5).toISOString().slice(0, 10); ate = hj; } if (b.dataset.p === 'ano') { de = y + '-01-01'; ate = hj; } el.querySelector('#hd').value = de; el.querySelector('#ha').value = ate; carregar(); };
    el.querySelector('#hd').onchange = carregar; el.querySelector('#ha').onchange = carregar; carregar();
  }

  // ---------------------------------------------------------------- esqueci / teste grátis
  async function telaOutros(el) {
    const [r0, r] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/flow/pedidos')]);
    el.innerHTML = cab('outros', r0) + (r.itens.length ? `<div class="fl-peds">${r.itens.map((x) => { const d = x.dados || {}; const oq = { usuario: 'Esqueci o usuário', senha_iptv: 'Esqueci a senha do IPTV', senha_app: 'Esqueci a senha do app' }[d.oque] || 'Esqueci';
      const pronto = x.tipo === 'teste' ? `Olá, ${(x.nome || '').split(' ')[0]}! Seu teste grátis Flow está liberado:\nUsuário: \nSenha: \nVale por 24 horas.` : `Olá, ${(x.nome || '').split(' ')[0]}! Seus dados Flow:\nUsuário: ${x.usuario || ''}\nSenha: ${x.senha_iptv || ''}`;
      return `<article class="fl-ped" data-o="${x.id}"><header><div><b>${x.tipo === 'teste' ? '🎁 Teste grátis' : '🔑 ' + oq} · ${esc(x.nome || '—')}</b><small>${quando(x.criado_em)} · ${esc(x.whatsapp || '')}${d.app ? ' · ' + esc(d.app) : ''}${x.cliente_id ? '' : ' · sem conta no app'}</small></div><span class="fl-selo ${x.status === 'pendente' ? 'am' : 'ok'}">${x.status}</span></header>
        ${x.usuario ? `<p class="sub">Conta no app: usuário <b>${esc(x.usuario)}</b> · senha <b>${esc(x.senha_iptv)}</b>${x.cliente_id ? ` · <a href="#/flow/clientes/${x.cliente_id}">abrir cliente</a>` : ''}</p>` : ''}
        ${x.status === 'pendente' ? `<label class="campo"><span>Resposta (vai para o app${x.cliente_id ? '' : ' — esta pessoa não tem conta, mande no WhatsApp'})</span><textarea rows="4" data-t>${esc(pronto)}</textarea></label>
        <div class="linha-bts"><button class="bt verde" data-r>Responder e fechar</button>${x.whatsapp ? `<button class="bt peq claro" data-w="${esc(x.whatsapp)}">Mandar no WhatsApp</button>` : ''}</div>` : `<p class="sub">${esc(x.obs || '')}</p>`}</article>`; }).join('')}</div>` : '<div class="cartao vazio"><p>Nenhum pedido.</p></div>');
    el.querySelectorAll('[data-o]').forEach((c) => { const t = c.querySelector('[data-t]'); const r1 = c.querySelector('[data-r]'); const w = c.querySelector('[data-w]');
      if (r1) r1.onclick = async () => { await P.api('POST', `/admin/flow/pedidos/${c.dataset.o}/responder`, { texto: t.value }); P.toast('Respondido ✅'); P.contadores(); telaOutros(el); };
      if (w) w.onclick = () => window.open(P.zap(w.dataset.w, t.value), '_blank'); });
  }

  // ---------------------------------------------------------------- base do painel IPTV (pré-cadastro)
  async function telaBase(el) {
    const [r0, b] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/flow/base')]);
    el.innerHTML = cab('base', r0) + `<div class="cartao"><h3>Colar linhas do seu painel IPTV</h3><p class="sub">Uma pessoa por linha: <b>usuário; senha; vencimento; nome; WhatsApp; anotação</b>. Pode deixar campo vazio (ex.: <b>abc123;;10/01/2027;Maria;11999998888</b>). Quem já está na base é atualizado. Quem tiver WhatsApp entra reconhecido sozinho ao criar a conta; os outros você confere.</p>
      <textarea id="bt" rows="7" placeholder="joao123; 8x7k2m; 15/01/2027; João Silva; 11988887777&#10;maria.tv; m4r1a; 03/02/2027; Maria"></textarea><div class="msg"></div><button class="bt" id="bs">Gravar na base</button></div>
      <h3 class="fl-h">Na base (${b.itens.length})</h3><input type="search" id="bf" placeholder="Filtrar"><div class="lista" id="bl"></div>`;
    const pinta = (f) => { el.querySelector('#bl').innerHTML = b.itens.filter((x) => !f || `${x.usuario} ${x.nome || ''} ${x.whatsapp || ''}`.toLowerCase().includes(f)).slice(0, 300).map((x) => `<div class="item"><span class="meio"><b>${esc(x.nome || '—')}</b><small>${esc(x.usuario)} · ${esc(x.senha || 'sem senha')} · vence ${dataBR(x.vencimento)}${x.whatsapp ? ' · ' + esc(x.whatsapp) : ''}${x.obs ? ' · ' + esc(x.obs) : ''}</small></span>${x.cliente_id ? `<a class="fl-selo ok" href="#/flow/clientes/${x.cliente_id}">no app ✓</a>` : `<span class="linha-bts" style="margin:0">${x.whatsapp ? `<a class="bt peq verde" target="_blank" rel="noopener" href="${P.zap(x.whatsapp, convite(x))}">Convidar</a>` : `<button class="bt peq claro" data-cv="${x.id}">Copiar convite</button>`}<button class="fl-lk" data-del="${x.id}">apagar</button></span>`}</div>`).join(''); };
    const convite = (x) => `Olá${x.nome ? ', ' + x.nome.split(' ')[0] : ''}! 👽📺 A Flow Connection agora tem app: veja quantos dias faltam, renove no Pix e receba o recibo na hora.\n\n1) Abra: ${SITE}/?u=${encodeURIComponent(x.usuario)}\n2) Crie a sua conta com este WhatsApp\n3) Toque em "Sim, já sou cliente" (o seu usuário ${x.usuario} já vem preenchido)\n\nQualquer dúvida, é só chamar aqui.`;
    el.querySelector('#bl').onclick = async (e) => { const cv = e.target.closest('[data-cv]'), dl = e.target.closest('[data-del]');
      if (cv) copiar(convite(b.itens.find((x) => String(x.id) === cv.dataset.cv)), 'Convite copiado! Cole no WhatsApp do cliente.');
      if (dl && await P.confirmar('Apagar esta linha da base? (o cliente no app não é apagado)', 'Apagar', true)) { await P.api('DELETE', '/admin/flow/base/' + dl.dataset.del); telaBase(el); } };
    pinta(''); el.querySelector('#bf').oninput = (e) => pinta(e.target.value.trim().toLowerCase());
    el.querySelector('#bs').onclick = async () => { try { const r = await P.api('POST', '/admin/flow/base', { texto: el.querySelector('#bt').value }); P.toast(`${r.gravados} gravado(s) ✅`); if (r.nao_entendi.length) alert('Não entendi estas linhas:\n' + r.nao_entendi.join('\n')); telaBase(el); } catch (e) { msg(el.querySelector('.msg'), e.message); } };
  }

  // ---------------------------------------------------------------- 🤝 empresas parceiras (logo + nome, não clicável) — aparecem no app/site do cliente
  async function telaParceiros(el) {
    const [r0, c] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/flow/config')]);
    let L = (c.parceiros || []).map((x) => ({ ...x })); const o = { cor: 'colorido', forma: 'quadrado', tamanho: 64, velocidade: 'devagar', entrada: true, fundo: true, conta: true, nomes: true, ...(c.parc || {}) };
    el.innerHTML = cab('parceiros', r0) + `<div class="cartao"><h3>Empresas parceiras</h3><p class="sub">Coloque a logo e o nome de cada empresa que trabalha com a Flow. Elas ficam passando devagar no app e no site dos clientes (não são clicáveis). Pode colocar quantas quiser. Use só logos de empresas parceiras de verdade, que autorizaram.</p>
      <div class="fl-form"><label class="campo"><span>Cor</span><select id="pc"><option value="colorido">Colorido</option><option value="cinza">Cinza (preto e branco)</option></select></label>
      <label class="campo"><span>Formato</span><select id="pf"><option value="quadrado">Quadrado</option><option value="retangulo">Retângulo</option><option value="redondo">Redondo</option></select></label>
      <label class="campo"><span>Velocidade</span><select id="pv"><option value="devagar">Devagar</option><option value="normal">Normal</option><option value="rapido">Rápido</option></select></label>
      <label class="campo"><span>Tamanho: <b id="tt">${o.tamanho}</b> px</span><input type="range" min="36" max="140" step="2" id="pt" value="${o.tamanho}"></label>
      <div class="campo fl-larga"><span>Onde aparece</span><div class="fl-chips" id="onde">${[['entrada', 'Entrada (embaixo do usuário e senha)'], ['fundo', 'Fundo da entrada (aparece e some)'], ['conta', 'Dentro da conta do cliente'], ['nomes', 'Mostrar o nome embaixo']].map(([k, t]) => `<button type="button" data-k="${k}" class="${o[k] !== false ? 'on' : ''}">${t}</button>`).join('')}</div></div></div></div>
      <h3 class="fl-h">Prévia</h3><div class="fl-pv-caixa" id="prev"></div>
      <div class="linha-bts"><label class="bt verde" for="pa">➕ Adicionar logos</label><input type="file" id="pa" accept="image/png,image/jpeg,image/webp" multiple hidden><button class="bt" id="ps">Salvar</button></div><div class="msg" id="pm"></div>
      <div class="lista" id="pl"></div>`;
    ['pc', 'pf', 'pv'].forEach((i) => (el.querySelector('#' + i).value = { pc: o.cor, pf: o.forma, pv: o.velocidade }[i]));
    const ler = () => { o.cor = el.querySelector('#pc').value; o.forma = el.querySelector('#pf').value; o.velocidade = el.querySelector('#pv').value; o.tamanho = Number(el.querySelector('#pt').value); el.querySelector('#tt').textContent = o.tamanho; };
    const prev = () => { ler(); const t = o.tamanho, w = o.forma === 'retangulo' ? t * 1.7 : t, rr = o.forma === 'redondo' ? '50%' : o.forma === 'retangulo' ? '12px' : '16px';
      const it = L.map((x) => `<figure style="margin:0;display:grid;justify-items:center;gap:6px;width:${Math.max(w, t * 1.5)}px"><span style="width:${w}px;height:${t}px;border-radius:${rr};background:#fff;display:grid;place-items:center;overflow:hidden;box-shadow:0 0 0 1px #B57BFF55"><img src="${P.img(x.img)}" style="width:86%;height:86%;object-fit:contain;${o.cor === 'cinza' ? 'filter:grayscale(1)' : ''}"></span>${o.nomes !== false && x.nome ? `<figcaption style="font-size:12px;font-weight:700;color:#C9BCEB;text-align:center">${esc(x.nome)}</figcaption>` : ''}</figure>`).join('');
      el.querySelector('#prev').innerHTML = L.length ? `<small>Empresas parceiras</small><div class="fl-pv-jan"><div class="fl-pv-tri" style="animation-duration:${Math.max(8, L.length * ({ devagar: 5, normal: 3.2, rapido: 2 }[o.velocidade]))}s">${it}${it}</div></div>` : '<p class="sub" style="color:#C9BCEB">Adicione logos para ver a prévia.</p>'; };
    const lista = () => { el.querySelector('#pl').innerHTML = L.map((x, i) => `<div class="item"><img src="${P.img(x.img)}" alt="" style="width:46px;height:46px;object-fit:contain;background:#fff;border-radius:10px;border:1px solid var(--linha)"><span class="meio"><input data-n="${i}" value="${esc(x.nome || '')}" placeholder="Nome da empresa" maxlength="40" style="width:100%;padding:9px;border-radius:10px;border:1px solid var(--linha);background:var(--cartao);color:var(--tinta);font:inherit"></span>
      <span class="linha-bts" style="margin:0"><button class="bt peq claro" data-up="${i}" ${i ? '' : 'disabled'}>↑</button><button class="bt peq claro" data-dn="${i}" ${i < L.length - 1 ? '' : 'disabled'}>↓</button><button class="fl-lk" data-rm="${i}">tirar</button></span></div>`).join('') || '<div class="cartao vazio"><p>Nenhuma empresa ainda. Toque em "Adicionar logos".</p></div>'; prev(); };
    el.querySelector('#pl').oninput = (e) => { const i = e.target.dataset.n; if (i != null) { L[i].nome = e.target.value; prev(); } };
    el.querySelector('#pl').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.up) [L[d.up - 1], L[d.up]] = [L[d.up], L[d.up - 1]]; if (d.dn) [L[+d.dn + 1], L[d.dn]] = [L[d.dn], L[+d.dn + 1]]; if (d.rm) L.splice(+d.rm, 1); lista(); };
    ['pc', 'pf', 'pv', 'pt'].forEach((i) => (el.querySelector('#' + i).oninput = prev));
    el.querySelector('#onde').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; b.classList.toggle('on'); o[b.dataset.k] = b.classList.contains('on'); prev(); };
    el.querySelector('#pa').onchange = async (e) => { const fs = [...e.target.files]; for (const f of fs) { try { P.toast('Enviando ' + f.name + '…');
        const dataUrl = f.type === 'image/png' ? await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(f); }) : await P.lerFoto(f, 800);
        const r = await P.api('POST', '/admin/arquivos', { dataUrl, dono_tipo: 'site', tipo: 'foto' }); L.push({ img: r.id, nome: f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').slice(0, 40) }); lista(); } catch (x) { P.toast(x.message); } }
      e.target.value = ''; P.toast('Confira os nomes e toque em Salvar.'); };
    el.querySelector('#ps').onclick = async () => { ler(); try { await P.api('PUT', '/admin/flow/config', { parceiros: L, parc: o }); msg(el.querySelector('#pm'), 'Salvo ✅ Já aparece no app e no site dos clientes.', true); } catch (x) { msg(el.querySelector('#pm'), x.message); } };
    lista();
  }

  // ---------------------------------------------------------------- aparência e preços
  async function telaConfig(el) {
    const [r0, c] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/flow/config')]); const ano = new Date().getFullYear();
    el.innerHTML = cab('config', r0) + `<form id="fc" class="fl-form">
      <div class="fl-larga fl-imgs">${[['logo', 'Logo'], ['personagem', 'Personagem (o ET, PNG sem fundo)']].map(([k, t]) => `<div class="campo"><span>${t}</span><label class="fl-img" data-k="${k}">${c[k] ? `<img src="${P.img(c[k])}" alt="">` : '<em>Toque para escolher</em>'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label>${c[k] ? `<button type="button" class="fl-lk" data-tira="${k}">tirar</button>` : ''}</div>`).join('')}</div>
      <label class="campo fl-larga"><span>Endereço do seu painel IPTV (botão "Abrir painel IPTV" nos pedidos)</span><input name="painel_iptv_url" value="${esc(c.painel_iptv_url || '')}" placeholder="https://..." autocapitalize="off"></label>
      <label class="campo"><span>Nome da marca</span><input name="marca" value="${esc(c.marca)}"></label><label class="campo"><span>WhatsApp da Flow (contato e comprovantes)</span><input name="contato_whatsapp" value="${esc(c.contato_whatsapp || '')}" inputmode="tel"></label>
      <label class="campo"><span>Preço por mês (R$)</span><input name="preco_mes" inputmode="decimal" value="${String(c.preco_mes).replace('.', ',')}"></label>
      <div class="campo"><span>Reajuste por ano (preço do mês a partir do ano)</span><div class="fl-anos">${[ano, ano + 1, ano + 2].map((a) => `<label>${a}<input data-ano="${a}" inputmode="decimal" placeholder="—" value="${(c.precos_ano || {})[a] ? String(c.precos_ano[a]).replace('.', ',') : ''}"></label>`).join('')}</div></div>
      <div class="campo fl-larga"><span>Descontos por tempo (ex.: 12 meses = R$ 60 de desconto)</span><div id="ds">${(c.descontos || []).concat([{}]).map((d) => `<div class="fl-anos"><label>A partir de (meses)<input data-dm value="${d.meses || ''}" inputmode="numeric"></label><label>Desconto (R$)<input data-dv value="${d.desconto ? String(d.desconto).replace('.', ',') : ''}" inputmode="decimal"></label></div>`).join('')}</div><button type="button" class="fl-lk" id="dmais">+ outro desconto</button></div>
      <label class="campo"><span>Chave Pix</span><input name="pix_chave" value="${esc(c.pix.chave || '')}" autocapitalize="off"></label><label class="campo"><span>Nome no Pix (até 25 letras)</span><input name="pix_nome" maxlength="25" value="${esc(c.pix.nome || '')}"></label>
      <label class="campo"><span>Cidade do Pix</span><input name="pix_cidade" maxlength="15" value="${esc(c.pix.cidade || '')}"></label><label class="campo"><span>Meses grátis por indicação</span><input name="indicacao_meses" type="number" min="0" max="12" value="${c.indicacao_meses}"></label>
      <label class="campo fl-larga"><span>Faixa animada do app (um item por linha: o que tem na Flow)</span><textarea name="vitrine" rows="6">${esc((c.vitrine || []).join('\n'))}</textarea></label>
      <label class="interruptor fl-larga"><input type="checkbox" name="mostrar_adulto" ${c.mostrar_adulto !== false ? 'checked' : ''}> Mostrar o item "+18" na faixa</label>
      <label class="campo fl-larga"><span>Apps (um por linha — o cliente escolhe até 2)</span><textarea name="apps" rows="6">${esc((c.apps || []).join('\n'))}</textarea></label>
      <label class="campo fl-larga"><span>Mensagem da renovação — use {nome} {marca} {meses_txt} {valor} {vencimento} {usuario} {senha} {obs} {recibo}</span><textarea name="mensagem" rows="11">${esc(c.mensagem)}</textarea></label>
      <div class="msg fl-larga"></div><button class="bt fl-larga" type="submit">Salvar</button></form>`;
    const fc = el.querySelector('#fc'); const imgs = { logo: c.logo, personagem: c.personagem };
    fc.querySelectorAll('.fl-img').forEach((l) => { const inp = l.querySelector('input'); inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { P.toast('Enviando…');
      const dataUrl = f.type === 'image/png' ? await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(f); }) : await P.lerFoto(f, 1200);   // PNG fica PNG: o fundo transparente do ET não some
      const r = await P.api('POST', '/admin/arquivos', { dataUrl, dono_tipo: 'site', tipo: 'foto' }); imgs[l.dataset.k] = r.id; await P.api('PUT', '/admin/flow/config', { [l.dataset.k]: r.id }); P.toast('Imagem salva ✅'); telaConfig(el); } catch (e) { P.toast(e.message); } }; });
    fc.querySelectorAll('[data-tira]').forEach((b) => (b.onclick = async () => { await P.api('PUT', '/admin/flow/config', { [b.dataset.tira]: null }); telaConfig(el); }));
    el.querySelector('#dmais').onclick = () => el.querySelector('#ds').insertAdjacentHTML('beforeend', '<div class="fl-anos"><label>A partir de (meses)<input data-dm inputmode="numeric"></label><label>Desconto (R$)<input data-dv inputmode="decimal"></label></div>');
    const num = (v) => Number(String(v || '').replace(/\./g, '').replace(',', '.'));
    fc.onsubmit = async (ev) => { ev.preventDefault(); const o = Object.fromEntries(new FormData(fc)); const precos_ano = {}; fc.querySelectorAll('[data-ano]').forEach((i) => { if (i.value.trim()) precos_ano[i.dataset.ano] = num(i.value); });
      const descontos = [...el.querySelectorAll('#ds .fl-anos')].map((d) => ({ meses: Number(d.querySelector('[data-dm]').value), desconto: num(d.querySelector('[data-dv]').value) })).filter((d) => d.meses && d.desconto);
      try { await P.api('PUT', '/admin/flow/config', { painel_iptv_url: o.painel_iptv_url, marca: o.marca, contato_whatsapp: o.contato_whatsapp, preco_mes: num(o.preco_mes), precos_ano, descontos, apps: o.apps.split('\n').map((x) => x.trim()).filter(Boolean), mensagem: o.mensagem, indicacao_meses: Number(o.indicacao_meses), vitrine: o.vitrine.split('\n').map((x) => x.trim()).filter(Boolean), mostrar_adulto: fc.mostrar_adulto.checked, pix: { chave: o.pix_chave.trim(), nome: o.pix_nome, cidade: o.pix_cidade } });
        msg(fc.querySelector('.msg'), 'Salvo ✅ O app e o site do Flow já mostram o novo.', true); } catch (e) { msg(fc.querySelector('.msg'), e.message); } };
  }

  // ---------------------------------------------------------------- 🔔 avisos no celular (ntfy): notificação que desce na tela, mesmo com o painel fechado
  async function telaAvisos(el) {
    const [r0, c] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/avisos-celular')]);
    const desenha = (cc) => { el.innerHTML = cab('avisos', r0) + `<section class="fl-bloco"><h3 class="fl-h">🔔 Avisos no seu celular</h3>
      <p class="sub">Chega notificação de verdade, que desce na tela, mesmo com o painel fechado: Flow (cadastro, teste grátis, renovação, comprovante, "já paguei", esqueci) e Pata & Lar (cliente novo, pedido, comprovante, mensagem, avaliação, lista de espera, parceria, lojinha). Usa o app grátis <b>ntfy</b>.</p>
      <ol class="fl-passos">
        <li><i>1</i><div><b>Instale o app ntfy</b><span><a href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noopener">Abrir na Play Store</a> · iPhone: <a href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noopener">App Store</a>. Não precisa criar conta.</span></div></li>
        <li><i>2</i><div><b>Gere o seu canal secreto</b><span>${cc.topico ? `Seu canal: <code class="fl-code">${esc(cc.topico)}</code> <button class="fl-cp" id="cpc">copiar</button> · <button class="fl-lk" id="ger">gerar outro</button>` : '<button class="bt verde peq" id="ger">Gerar meu canal</button>'}</span></div></li>
        <li><i>3</i><div><b>Assine o canal no ntfy</b><span>Abra o ntfy › toque em <b>+</b> › cole o canal › <b>Subscribe</b> (Inscrever). ${cc.topico ? `<a class="bt peq claro" href="ntfy://ntfy.sh/${esc(cc.topico)}">Abrir no ntfy</a>` : ''}</span></div></li>
        <li><i>4</i><div><b>Teste</b><span><button class="bt peq" id="tst" ${cc.topico ? '' : 'disabled'}>🔔 Enviar aviso de teste</button> Se não descer na tela: no Android, Configurações › Apps › ntfy › Notificações: deixe ligadas e tire o ntfy da economia de bateria.</span></div></li>
      </ol></section>
      <section class="fl-bloco"><h3 class="fl-h">O que avisar</h3><label class="interruptor"><span><b>Avisos ligados</b></span><input type="checkbox" class="chave" id="lig" ${cc.ligado ? 'checked' : ''}></label>
        <div class="fl-cats">${Object.entries(cc.nomes).map(([k, t]) => `<label class="fl-check"><input type="checkbox" data-cat="${k}" ${cc.cats[k] !== false ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>
        <p class="sub">🔒 O canal funciona como uma senha: não mande para ninguém. Os avisos levam só o primeiro nome do cliente e o que aconteceu (nada de senha, telefone ou dados de pagamento). Os da Flow chegam como urgentes.</p><div class="msg" id="am"></div></section>`;
      const ger = el.querySelector('#ger'); if (ger) ger.onclick = async () => { if (cc.topico && !(await P.confirmar('Gerar outro canal? O antigo para de receber e você precisa assinar o novo no ntfy.', 'Gerar outro'))) return; const r = await P.api('POST', '/admin/avisos-celular/gerar'); cc.topico = r.topico; desenha(cc); };
      const cpc = el.querySelector('#cpc'); if (cpc) cpc.onclick = () => copiar(cc.topico, 'Canal copiado! Cole no ntfy.');
      el.querySelector('#tst').onclick = async (e) => { e.currentTarget.disabled = true; try { await P.api('POST', '/admin/avisos-celular/teste'); msg(el.querySelector('#am'), '🔔 Enviado! Olhe a tela do celular.', true); } catch (x) { msg(el.querySelector('#am'), x.message); } e.currentTarget.disabled = false; };
      const salvar = async () => { const cats = {}; el.querySelectorAll('[data-cat]').forEach((i) => (cats[i.dataset.cat] = i.checked)); try { await P.api('PUT', '/admin/avisos-celular', { ligado: el.querySelector('#lig').checked, cats }); msg(el.querySelector('#am'), 'Salvo ✅', true); } catch (x) { msg(el.querySelector('#am'), x.message); } };
      el.querySelector('#lig').onchange = salvar; el.querySelectorAll('[data-cat]').forEach((i) => (i.onchange = salvar)); };
    desenha(c);
  }
  P.telas.avisoscel = async (el) => { location.hash = '#/flow/avisos'; };

  // ---------------------------------------------------------------- 🧮 calculadora flutuante (administrador, em todas as telas)
  function calculadora() {
    if (document.getElementById('fl-calc-bt') || !(P.eu && P.eu.papel === 'dono')) return;
    const bt = document.createElement('button'); bt.id = 'fl-calc-bt'; bt.className = 'fl-calc-bt'; bt.setAttribute('aria-label', 'Calculadora'); bt.textContent = '🧮'; document.body.appendChild(bt);
    let caixa = null, expr = '';
    const calc = (s) => { if (!/^[\d+\-*/().,%\s]*$/.test(s)) return null; const t = s.replace(/,/g, '.').replace(/(\d+(?:\.\d+)?)%/g, '($1/100)'); try { const v = Function('"use strict";return (' + (t || '0') + ')')(); return Number.isFinite(v) ? Math.round(v * 100) / 100 : null; } catch (e) { return null; } };
    bt.onclick = () => { if (caixa) { caixa.remove(); caixa = null; return; } caixa = document.createElement('div'); caixa.className = 'fl-calc'; caixa.innerHTML = `<div class="fl-calc-v"><small id="ce"></small><b id="cr">0</b></div><div class="fl-calc-k">${['C', '(', ')', '/', '7', '8', '9', '*', '4', '5', '6', '-', '1', '2', '3', '+', '0', ',', '⌫', '='].map((k) => `<button data-k="${k}" class="${'/*-+='.includes(k) ? 'op' : ''}">${k === '*' ? '×' : k === '/' ? '÷' : k}</button>`).join('')}</div><button class="fl-calc-cp" id="cc">Copiar resultado</button>`;
      document.body.appendChild(caixa); const pinta = () => { caixa.querySelector('#ce').textContent = expr.replace(/\*/g, '×').replace(/\//g, '÷'); const v = calc(expr); caixa.querySelector('#cr').textContent = v == null ? '…' : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }); };
      caixa.onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; if (k === 'C') expr = ''; else if (k === '⌫') expr = expr.slice(0, -1); else if (k === '=') { const v = calc(expr); expr = v == null ? expr : String(v).replace('.', ','); } else expr += k; pinta(); };
      caixa.querySelector('#cc').onclick = () => { const v = calc(expr); if (v != null) copiar(String(v).replace('.', ','), 'Resultado copiado!'); }; pinta(); };
  }
  const antes = P.depoisDeEntrar; P.depoisDeEntrar = function () { if (antes) antes.apply(this, arguments); calculadora(); };
  addEventListener('hashchange', () => setTimeout(calculadora, 0));   // o painel remonta a tela às vezes: o botão volta sozinho
})();
