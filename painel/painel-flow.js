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
  // (v5.8.35) 📋 DADOS DA LISTA — igual ao do painel IPTV: a mensagem muda conforme o tipo (IPTV, Uni-Flow, Lótus…)
  const TIPO_DE_APP = [[/l[oó]tus/i, 'LÓTUS'], [/bolt/i, 'BOLT'], [/hd ?player/i, 'HD PLAYER tvs'], [/zuxo/i, 'ZUXO'], [/flex/i, 'FLEX PLAYER'], [/brasil/i, 'BRASIL IPTV'], [/uni/i, 'UNI - FLOW'], [/p2p/i, 'P2P AMERICANO']];
  const tipoDe = (k) => k.tipo_painel || (k.app_escolhido || null) || (TIPO_DE_APP.find(([re]) => (k.apps || []).some((a) => re.test(a))) || [0, 'IPTV'])[1];
  const dataBR2 = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  // (v5.8.40) nomes para diferenciar: IPTV = "IPTV Flow" (apps FLOW) · UNI - FLOW = "Uni-Flow" (o app Uni Flow só funciona com acesso Uni-Flow)
  const NOME_TIPO = { 'IPTV': 'IPTV Flow', 'UNI - FLOW': 'Uni Flow', 'LÓTUS': 'Lótus Player', 'ZUXO': 'Zuxo Player', 'HD PLAYER tvs': 'HD Player', 'FLEX PLAYER': 'Flex Player', 'BOLT': 'Bolt Player', 'BRASIL IPTV': 'Brasil IPTV', 'P2P AMERICANO': 'P2P Americano' };   // (v5.8.44) nomes organizados = nome do app que o cliente instala
  const nomeTipo = (t) => NOME_TIPO[t] || t;
  // (v5.8.45) catálogo de apps (o mesmo da Central Flow IPTV): id, nome, logo que já vem
  const APPS_CAT = [['flow-user', 'FLOW User', ''], ['flow-ibo', 'FLOW IBO PRO', ''], ['uni-flow', 'Uni Flow', ''], ['xciptv', 'XCIPTV (Ottrun)', 'apps/xciptv.webp'], ['smarters', 'IPTV Smarters Pro Lite', 'apps/smarters.webp'], ['lotus', 'Lótus Player', 'apps/lotus.webp'], ['zuxo', 'Zuxo Player', 'apps/zuxo.webp'], ['hdplayer', 'HD Player', 'apps/hdplayer.webp'], ['flex', 'Flex Player', 'apps/flex.webp'], ['brasil', 'Brasil IPTV', 'apps/brasil.webp'], ['lumia', 'Lumia Play', 'apps/lumia.webp'], ['bolt', 'Bolt Play', '']];
  const siteFlow = () => SITE + '/';
  const opcoesTipo = (lista, sel) => lista.map((t) => `<option value="${esc(t)}" ${t === sel ? 'selected' : ''}>${esc(nomeTipo(t))}${nomeTipo(t) !== t ? ' (' + esc(t) + ')' : ''}</option>`).join('');
  const soDownloader = (t) => { const l = String(t).split('\n').filter((x) => !/ntdown|ntdev\.in/i.test(x)); return l.filter((x, i) => !(/^\W*\s*Link direto:\s*$/i.test(x.trim()) && !String(l[i + 1] || '').trim())).join('\n').replace(/\n{3,}/g, '\n\n'); };
  function textoLista(k, cfg, tipo) {
    const t = soDownloader((cfg.modelos || {})[tipo] || (tipo === 'IPTV' ? (cfg.modelos || {}).IPTV : (cfg.modelos || {})['P2P AMERICANO']) || '');
    const v = { usuario: k.usuario || '', senha: k.senha_iptv || '', validade: dataBR2(k.vencimento), criado: dataBR2(k.criado_painel || k.criado_em), conexoes: String(k.conexoes || 1), codigo: k.codigo || '', nome: String(k.nome || '').split(' ')[0], app: nomeTipo(tipo), whatsapp: k.whatsapp || '', marca: cfg.marca || 'Flow Connection' };
    return t.replace(/\{(usuario|senha|validade|criado|conexoes|codigo|nome|app|whatsapp|marca)\}/g, (m, x) => v[x]);
  }
  function dadosLista(k, cfg) {
    if (!k.usuario) return P.toast('Preencha o usuário do IPTV e salve.');
    let tipo = tipoDe(k);
    const f = P.folha('📋 Dados da lista', `<label class="campo"><span>Tipo no painel IPTV</span><select id="dl-tipo">${opcoesTipo(cfg.tipos || [], tipo)}</select></label>
      ${k.senha_iptv ? '' : '<p class="msg erro">⚠️ A senha do IPTV está vazia. Escreva a senha no campo "Senha do IPTV", salve e abra de novo.</p>'}
      <textarea id="dl-txt" class="fl-lista-txt" rows="18" spellcheck="false"></textarea>
      <div class="linha-bts"><button class="bt claro" type="button" data-fechar>Fechar</button><button class="bt" type="button" id="dl-cp">Copiar</button><a class="bt verde" id="dl-zap" target="_blank" rel="noopener">WhatsApp</a></div>
      <small class="sub">Você pode mexer no texto antes de mandar. Para mudar o modelo de vez: ⚙️ Configurações › 📋 Dados da lista.</small>`);
    const tx = f.querySelector('#dl-txt'), z = f.querySelector('#dl-zap');
    const pinta = () => { tx.value = textoLista(k, cfg, tipo); z.href = P.zap(k.whatsapp, tx.value); };
    f.querySelector('#dl-tipo').onchange = (e) => { tipo = e.target.value; pinta(); };
    tx.oninput = () => { z.href = P.zap(k.whatsapp, tx.value); };
    f.querySelector('#dl-cp').onclick = () => copiar(tx.value, 'Dados copiados! ✅');
    pinta();
  }
  const diasTxt = (d) => (d == null ? 'sem vencimento' : d < 0 ? `EXPIRADO há ${-d}d` : d === 0 ? 'vence hoje' : `${d}d`);
  const corDias = (d) => (d == null ? 'cin' : d < 0 ? 'ver' : d <= 5 ? 'am' : 'ok');
  const SITE = 'https://flow-connection.pages.dev';   // mesmo endereço do flow-site/config.js
  const ABAS = [['', '📥 Pedidos'], ['testes', '🎯 Testes para fechar'], ['saude', '📊 Saúde'], ['recuperar', '💬 Recuperar'], ['trocas', '🔄 Troca de app'], ['guias', '📲 Guias dos apps'], ['manutencao', '🛠️ Manutenção'], ['sync', '🔄 Painel IPTV'], ['clientes', '👥 Clientes'], ['pagamentos', '💵 Pagamentos'], ['indicacoes', '🎁 Indicações'], ['outros', '🔑 Esqueci / teste'], ['base', '🗂️ Base'], ['parceiros', '🤝 Parceiros'], ['avisos', '🔔 Avisos'], ['config', '🎨 Aparência e preços']];
  const ini = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  const ha = (d) => { if (!d) return ''; const m = Math.round((Date.now() - new Date(d)) / 60000); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
  const estado = (d) => (d == null ? ['cin', 'Sem vencimento'] : d < 0 ? ['ver', `Expirado há ${-d} dia${d === -1 ? '' : 's'}`] : d === 0 ? ['ver', 'Vence hoje'] : d <= 5 ? ['am', `Vence em ${d} dia${d === 1 ? '' : 's'}`] : ['ok', `Ativo · ${d} dias`]);
  const cab = (at, r) => `<div class="fl-hero"><img class="fl-hero-et" src="flow-et.webp" alt=""><div class="fl-hero-txt"><img class="fl-hero-logo" src="flow-logo.webp" alt="Flow Connection"><p>Central dos seus clientes IPTV: pedidos, renovações, indicações e avisos. Só o Administrador vê esta aba.</p></div>
    <a class="fl-hero-bt" href="#/flow/avisos">🔔 Avisos no celular</a></div>
    ${r ? `<div class="fl-kpis">${[['👥', 'Clientes', r.clientes, 'clientes', ''], ['⏳', 'Vencem em 5 dias', r.vencem, 'clientes?f=vencem', r.vencem ? 'am' : ''], ['⛔', 'Expirados', r.vencidos, 'clientes?f=vencidos', r.vencidos ? 'ver' : ''], ['💰', 'Recebido no mês', brl(r.recebido_mes), 'pagamentos', ''], ['📥', 'Pedidos esperando', r.pendentes, '', r.pendentes ? 'pulsa' : '']].map(([i, t, v, ir, c]) => `<a href="#/flow/${ir}" class="${c}"><i>${i}</i><small>${t}</small><b>${esc(v)}</b></a>`).join('')}</div>` : ''}
    <nav class="fl-abas">${ABAS.map(([k, t]) => `<a href="#/flow/${k}" class="${at === k ? 'on' : ''}">${t}</a>`).join('')}</nav>`;
  const zona = (el) => { el.dataset.zona = 'flow'; };
  addEventListener('hashchange', () => { if (!location.hash.startsWith('#/flow')) document.querySelectorAll('[data-zona="flow"]').forEach((x) => delete x.dataset.zona); });

  P.telas.flow = async (el, partes) => {
    zona(el); const [sub, id] = [(partes[0] || '').split('?')[0], partes[1]];
    if (sub === 'clientes' && id) return telaCliente(el, Number(id));
    if (P.flowExtra && P.flowExtra[sub]) { el.innerHTML = cab(sub, null) + '<div id="fx"></div>'; return P.flowExtra[sub](el.querySelector('#fx'), el); }   // (v5.8.22)
    const f = { clientes: telaClientes, historico: telaPagamentos, pagamentos: telaPagamentos, indicacoes: telaIndicacoes, outros: telaOutros, base: telaBase, sync: telaSync, parceiros: telaParceiros, config: telaConfig, avisos: telaAvisos }[sub] || telaPedidos;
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
    <div class="fl-dicas"><div><b>💵 Pagou por fora?</b><span>Vá em 💵 Pagamentos › "Registrar pagamento por fora" (ou na ficha do cliente). Lá ficam todas as pessoas que pagaram, pelo app e por fora.</span></div>
      <div><b>🎁 Mês grátis por indicação</b><span>É separado do pagamento. Fica em 🎁 Indicações: quando um indicado paga a 1ª renovação, quem indicou aparece para você dar o mês grátis com 1 toque.</span></div>
      <div><b>⏰ Lembretes</b><span>No fim desta tela aparecem os que vencem em até 5 dias ou já venceram, com o lembrete pronto no WhatsApp.</span></div></div></details>`;
  async function telaPedidos(el) {
    const r = await P.api('GET', '/admin/flow/resumo'); const ren = r.pedidos.filter((p) => p.tipo === 'renovacao'); const trocas = r.pedidos.filter((p) => p.tipo === 'troca_app').length; const out = r.pedidos.length - ren.length - trocas; const B = r.bonus_pendentes || [];
    el.innerHTML = cab('', r) + GUIA(r) + `${r.conferir ? `<a class="fl-alerta" href="#/flow/clientes?f=conferir">⚠️ <b>${r.conferir} cliente(s)</b> ligaram um usuário que não está na sua base. Toque para conferir.</a>` : ''}
      ${trocas ? `<a class="fl-alerta" href="#/flow/trocas">🔄 <b>${trocas} pedido(s) de troca de aplicativo</b> esperando você chamar no WhatsApp.</a>` : ''}
      ${out ? `<a class="fl-alerta roxo" href="#/flow/outros">🔑 <b>${out} pedido(s)</b> de "esqueci" ou teste grátis esperando resposta.</a>` : ''}
      ${B.length ? `<a class="fl-alerta ouro" href="#/flow/indicacoes">🎁 <b>${B.length} mês(es) grátis por indicação</b> para dar. Toque para ver em 🎁 Indicações.</a>` : ''}
      <section class="fl-bloco"><h3 class="fl-h">📥 Renovações esperando (${ren.length})</h3>${ren.length ? `<div class="fl-peds">${ren.map((p) => cartaoPedido(p, r)).join('')}</div>` : '<div class="fl-vazio">✨ Nenhuma renovação esperando. Quando um cliente pedir, ela aparece aqui e o seu celular avisa (se os avisos estiverem ligados).</div>'}</section>`;
    el.querySelector('.fl-guia').addEventListener('toggle', () => localStorage.setItem('fl_guia_visto', '1'));
    // ⏰ vencendo e expirados (sem pedido aberto): lembrete pronto no WhatsApp
    P.api('GET', '/admin/flow/lembretes').then((lm) => { if (!lm.itens.length) return; const box = document.createElement('section'); box.className = 'fl-bloco';
      const txt = (k) => String(lm.modelo).replace(/\{nome\}/g, k.nome.split(' ')[0]).replace(/\{marca\}/g, lm.marca || 'Flow').replace(/\{link\}/g, SITE).replace(/\{quando\}/g, k.dias < 0 ? `venceu em ${dataBR(k.vencimento)}` : k.dias === 0 ? 'vence hoje' : `vence em ${k.dias} dia${k.dias === 1 ? '' : 's'} (${dataBR(k.vencimento)})`);
      box.innerHTML = `<h3 class="fl-h">⏰ Vencendo e expirados (${lm.itens.length})</h3><p class="sub">Quem vence nos próximos 5 dias ou venceu há pouco e ainda não pediu renovação. Um toque abre o WhatsApp com o lembrete pronto.</p><div class="lista">${lm.itens.map((k) => { const [c, t] = estado(k.dias); return `<div class="item"><div class="fl-av">${esc(ini(k.nome))}</div><span class="meio"><b>${esc(k.nome)}</b><small>${esc(k.usuario || 'sem usuário')} · ${dataBR(k.vencimento)}</small></span><span class="fl-selo ${c}">${t}</span>${k.whatsapp ? `<a class="bt verde peq" target="_blank" rel="noopener" href="${P.zap(k.whatsapp, txt(k))}">Lembrar</a>` : ''}<a class="fl-lk" href="#/flow/clientes/${k.id}">abrir</a></div>`; }).join('')}</div>`;
      el.appendChild(box); }).catch(() => {});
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
  // (v5.8.39) ✅ Renovado: mensagem da renovação + 📋 resumo da conta JÁ renovada (Dados da lista do tipo dele, igual ao painel IPTV) + 📥 como instalar
  function renovado(r, whats) {
    const k = r.cliente || {}; let tipo = k.tipo_painel || (r.dados_lista || {}).tipo || 'IPTV'; let cfg = null;
    const f = P.folha('Renovado ✅', `<p class="sub">Vence em <b>${dataBR(r.vencimento)}</b> · recibo nº ${String(r.recibo).padStart(6, '0')}. A mensagem e os dados já estão no app do cliente (Meus dados de acesso).</p>
      <h3 class="fl-rv-h">💬 Mensagem da renovação</h3><div class="fl-msgtxt">${esc(r.mensagem)}</div>
      <div class="linha-bts"><button class="bt claro" type="button" data-cpm>Copiar</button>${whats ? `<a class="bt verde" target="_blank" rel="noopener" href="${P.zap(whats, r.mensagem)}">WhatsApp</a>` : ''}</div>
      ${r.dados_lista ? `<h3 class="fl-rv-h">📋 Dados da conta (renovada)</h3>
      <label class="campo"><span>Tipo no painel IPTV (o app que ele usa)</span><select id="rv-tipo">${opcoesTipo(['IPTV', 'P2P AMERICANO', 'BRASIL IPTV', 'HD PLAYER tvs', 'UNI - FLOW', 'FLEX PLAYER', 'BOLT', 'LÓTUS', 'ZUXO'], tipo)}</select></label>
      <label class="fl-check"><input type="checkbox" id="rv-inst" checked> Mandar junto o 📥 Como instalar (do tipo dele)</label>
      <textarea id="rv-txt" class="fl-lista-txt" rows="16" spellcheck="false"></textarea>
      <div class="linha-bts"><button class="bt" type="button" data-cpd>Copiar dados</button>${whats ? '<a class="bt verde" id="rv-zap" target="_blank" rel="noopener">Mandar dados no WhatsApp</a>' : ''}</div>`
      : '<p class="msg erro">Esse cliente ainda não tem usuário do IPTV no cadastro: abra o cliente, preencha e salve para sair o resumo da conta.</p>'}`);
    f.querySelector('[data-cpm]').onclick = () => copiar(r.mensagem, 'Mensagem copiada!');
    if (!r.dados_lista) return;
    const tx = f.querySelector('#rv-txt'), inst = f.querySelector('#rv-inst'), z = f.querySelector('#rv-zap'); let base = r.dados_lista.texto;
    const pinta = () => { const ins = (r.instalar_tipos || {})[tipo] || r.instalar; tx.value = base + (inst.checked && ins ? '\n\n' + ins : ''); if (z) z.href = P.zap(whats, tx.value); };
    inst.onchange = pinta; tx.oninput = () => { if (z) z.href = P.zap(whats, tx.value); };
    f.querySelector('#rv-tipo').onchange = async (e) => { tipo = e.target.value; try { cfg = cfg || await P.api('GET', '/admin/flow/config'); base = textoLista(k, cfg, tipo); pinta(); } catch (x) { P.toast(x.message); } };
    f.querySelector('[data-cpd]').onclick = () => copiar(tx.value, 'Dados copiados! ✅'); pinta();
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
        renovado(r, p.whatsapp); telaPedidos(el);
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
    el.innerHTML = cab('clientes', r) + `<div class="fl-novo-bar"><button class="bt" id="fl-novo">➕ Cadastrar cliente</button><span class="sub">Igual ao cadastro do painel IPTV: depois de salvar, abre o 📋 Dados da lista para mandar.</span></div><div class="fl-filtros"><input type="search" placeholder="Buscar nome, usuário, WhatsApp ou código" id="fb">
      <div class="fl-chips" id="fc">${[['', 'Todos'], ['vencem', 'Vencem em 5 dias'], ['vencidos', 'Vencidos'], ['conferir', 'Conferir'], ['sem_conta', 'Sem usuário']].map(([k, t]) => `<button data-f="${k}" class="${filtro === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <select id="fa"><option value="">Todos os apps</option>${(cfg.apps || []).map((a) => `<option>${esc(a)}</option>`).join('')}</select></div><div id="fl-l">${P.carregando()}</div>`;
    let L = [];
    el.querySelector('#fl-novo').onclick = () => novoCliente(cfg, (id) => { location.hash = '#/flow/clientes/' + id; });
    el.querySelector('#fl-l').onclick = (e) => { const b = e.target.closest('[data-dl]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const k = L.find((x) => x.id === Number(b.dataset.dl)); if (k) dadosLista(k, cfg); };   // (v5.8.37) 📋 direto da lista
    const carregar = async () => { const l = (await P.api('GET', `/admin/flow/clientes?filtro=${filtro}&busca=${encodeURIComponent(busca)}&app=${encodeURIComponent(el.querySelector('#fa').value)}`)).itens;
      el.querySelector('#fl-l').innerHTML = l.length ? `<p class="sub">${l.length} cliente(s)</p><div class="lista">${l.map((k) => `<a class="item" href="#/flow/clientes/${k.id}"><span class="meio"><b>${esc(k.nome)}${k.usuario && !k.reconhecido ? ' <span class="fl-selo ver">conferir</span>' : ''}</b>
        <small>${esc(k.usuario || 'sem usuário')} · ${esc(k.senha_iptv || '—')} · ${esc((k.apps || []).join(', ') || 'sem app')}</small></span><span class="fl-selo ${corDias(k.dias)}">${diasTxt(k.dias)}${k.vencimento ? '<br>' + dataBR(k.vencimento) : ''}</span>${k.usuario ? `<button type="button" class="fl-dl" data-dl="${k.id}" title="Dados da lista" aria-label="Dados da lista de ${esc(k.nome)}">📋</button>` : ''}</a>`).join('')}</div>` : '<div class="cartao vazio"><p>Ninguém neste filtro.</p></div>'; L = l; };
    let tm; el.querySelector('#fb').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { busca = e.target.value.trim(); carregar(); }, 350); };
    el.querySelector('#fc').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filtro = b.dataset.f; el.querySelectorAll('#fc button').forEach((x) => x.classList.toggle('on', x === b)); carregar(); };
    el.querySelector('#fa').onchange = carregar; carregar();
  }
  // (v5.8.37) ➕ CADASTRAR CLIENTE — igual ao cadastro do painel IPTV (usuário, senha, nome, WhatsApp, tipo/app, conexões, criação, expiração, observações)
  function novoCliente(cfg, depois) {
    const gera = (n) => { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from({ length: n }, () => c[Math.floor(Math.random() * c.length)]).join(''); };
    const hj = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); const mais30 = new Date(Date.now() - 3 * 3600e3 + 30 * 864e5).toISOString().slice(0, 10);
    const f = P.folha('➕ Cadastrar cliente', `<form id="nc" class="fl-form">
      <p class="sub fl-larga">Crie primeiro no seu painel IPTV e copie aqui o <b>mesmo usuário e senha</b>. Ou gere aqui (🎲) e use os mesmos lá.</p>
      <label class="campo"><span>*Usuário do IPTV</span><div class="fl-passo"><input name="usuario" required autocapitalize="off" autocomplete="off"><button type="button" data-gera="usuario" title="Gerar">🎲</button></div></label>
      <label class="campo"><span>*Senha do IPTV</span><div class="fl-passo"><input name="senha_iptv" required autocapitalize="off" autocomplete="off"><button type="button" data-gera="senha_iptv" title="Gerar">🎲</button></div></label>
      <label class="campo"><span>*Nome</span><input name="nome" required></label>
      <label class="campo"><span>*WhatsApp</span><input name="whatsapp" required inputmode="tel" placeholder="(11) 98888-7777"></label>
      <label class="campo"><span>Tipo no painel IPTV (app)</span><select name="tipo_painel">${opcoesTipo(cfg.tipos || [], 'IPTV')}</select></label>
      <label class="campo"><span>Conexões (telas)</span><input type="number" name="conexoes" min="1" max="10" value="1"></label>
      <label class="campo"><span>Criação</span><input type="date" name="criado_painel" value="${hj}"></label>
      <label class="campo"><span>*Expiração (vencimento)</span><input type="date" name="vencimento" value="${mais30}" required></label>
      <div class="campo fl-larga"><span>Onde assiste (até 2)</span><div class="fl-chips" id="nc-aps">${(cfg.apps || []).map((a) => `<button type="button" data-a="${esc(a)}">${esc(a)}</button>`).join('')}</div></div>
      <label class="campo fl-larga"><span>Observações (o cliente não vê)</span><input name="obs" placeholder="Ex.: indicado pela Karlinha · 25 reais"></label>
      <div class="msg fl-larga"></div><button class="bt fl-larga" type="submit">Salvar</button></form>`);
    const fm = f.querySelector('#nc'); const aps = f.querySelector('#nc-aps');
    f.querySelectorAll('[data-gera]').forEach((b) => (b.onclick = () => { fm[b.dataset.gera].value = gera(b.dataset.gera === 'usuario' ? 6 : 6); }));
    aps.onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (!b.classList.contains('on') && aps.querySelectorAll('.on').length >= 2) return P.toast('No máximo 2.'); b.classList.toggle('on'); };
    fm.onsubmit = async (ev) => { ev.preventDefault(); const o = Object.fromEntries(new FormData(fm)); o.apps = [...aps.querySelectorAll('.on')].map((x) => x.dataset.a); const bt = fm.querySelector('[type=submit]'); bt.disabled = true;
      try { const r = await P.api('POST', '/admin/flow/clientes', o); f.fechar(); setTimeout(() => cadastrado(r.cliente, r.senha_app, cfg, depois), 350); } catch (e) { msg(fm.querySelector('.msg'), e.message); bt.disabled = false; } };
  }
  function cadastrado(k, senhaApp, cfg, depois) {
    const p1 = String(k.nome || '').split(' ')[0];
    const central = `Olá, ${p1}! 💜 Sua *Central Flow IPTV* já está pronta:\n\n📲 ${SITE}\nEntre com o seu WhatsApp e a senha: *${senhaApp}*\n\nLá você vê quantos dias faltam, renova no Pix, pega o recibo e todos os seus dados de acesso. Pode trocar a senha em "Conta".`;
    const f = P.folha('✅ Cliente cadastrado', `<p class="sub"><b>${esc(k.nome)}</b> · usuário <b>${esc(k.usuario)}</b> · vence ${dataBR(k.vencimento)}</p>
      <div class="linha-bts"><button class="bt" type="button" id="cd-dl">📋 Dados da lista (IPTV)</button></div>
      <h3 style="margin:14px 0 4px">📲 Acesso à Central Flow IPTV</h3><p class="sub">Senha do app (Central): <b class="senha-mostra" style="display:inline-block">${esc(senhaApp)}</b></p>
      <div class="linha-bts"><a class="bt verde" target="_blank" rel="noopener" href="${P.zap(k.whatsapp, central)}">Mandar no WhatsApp</a><button class="bt claro" type="button" id="cd-cp">Copiar</button><button class="bt claro" type="button" id="cd-ficha">Abrir ficha</button></div>`, { aoFechar: () => depois && depois(k.id) });
    f.querySelector('#cd-dl').onclick = () => dadosLista(k, cfg);
    f.querySelector('#cd-cp').onclick = () => copiar(central, 'Copiado ✅');
    f.querySelector('#cd-ficha').onclick = () => f.fechar();
  }
  // 💵 registrar pagamento (pelo app já entra sozinho; aqui é o que ele pagou POR FORA). Mês grátis NÃO é aqui: fica em 🎁 Indicações.
  function abrirPagouFora(k, cfg, depois) {
    const f = P.folha('💵 Registrar pagamento', `<p class="sub"><b>${esc(k.nome)}</b> pagou direto para você (Pix, dinheiro…). Aqui você coloca os meses que ele <b>pagou</b>: o vencimento muda, sai o recibo, a mensagem vai para o app e entra em 💵 Pagamentos.<br>🎁 Mês grátis por indicação não é aqui: é em 🎁 Indicações.</p>
      <div class="fl-conf"><label class="campo"><span>Meses que ele pagou</span><input type="number" min="1" max="60" value="1" id="pm"></label><label class="campo"><span>Valor recebido (R$)</span><input inputmode="decimal" id="pv" value="${String(cfg.preco_mes).replace('.', ',')}"></label>
      <label class="campo"><span>Como pagou</span><select id="pf"><option>Pix direto</option><option>Dinheiro</option><option>Transferência</option><option>Cartão</option><option>Outro</option></select></label><label class="campo fl-larga"><span>Observação (vai na mensagem)</span><input id="po" maxlength="600"></label></div>
      <p class="fl-prev" id="pp"></p><div class="msg"></div><button class="bt verde" id="pok">✅ Confirmar pagamento</button>`);
    const pm = f.querySelector('#pm'), pv = f.querySelector('#pv'), pp = f.querySelector('#pp'); let mexeu = false;
    const base = k.vencimento && k.vencimento > new Date().toISOString().slice(0, 10) ? k.vencimento : new Date().toISOString().slice(0, 10);
    const soma = (iso, n) => { const [y, mo, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + n, 1)); const u = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(d, u)); return t.toISOString().slice(0, 10); };
    const pinta = () => { const m = Math.max(1, Number(pm.value) || 1); if (!mexeu) pv.value = (cfg.preco_mes * m).toFixed(2).replace('.', ','); pp.innerHTML = `📅 Vencimento: ${dataBR(k.vencimento)} → <b>${dataBR(soma(base, m))}</b>`; };
    pv.oninput = () => (mexeu = true); pm.oninput = pinta; pinta();
    f.querySelector('#pok').onclick = async (ev) => { ev.currentTarget.disabled = true; try { const r = await P.api('POST', `/admin/flow/clientes/${k.id}/pagamento`, { meses: Number(pm.value), valor: pv.value, forma: f.querySelector('#pf').value, obs: f.querySelector('#po').value });
      f.querySelector('.msg').className = 'msg ok'; f.querySelector('.msg').innerHTML = `Pronto ✅ Vence em <b>${dataBR(r.vencimento)}</b>. Lembre de renovar também no painel IPTV.`; if (depois) setTimeout(depois, 300); f.fechar(); setTimeout(() => renovado(r, k.whatsapp), 450);
    } catch (e) { msg(f.querySelector('.msg'), e.message); ev.currentTarget.disabled = false; } };
  }
  const ORIG = { app: ['📲', 'Pelo app'], fora: ['💵', 'Por fora'], bonus: ['🎁', 'Mês grátis'] };
  async function telaCliente(el, id) {
    const [l, cfg, ind] = await Promise.all([P.api('GET', '/admin/flow/clientes?busca='), P.api('GET', '/admin/flow/config'), P.api('GET', '/admin/flow/indicacoes')]); let k = l.itens.find((x) => x.id === id);
    if (!k) { const t = await P.api('GET', '/admin/flow/clientes?filtro=sem_conta'); k = t.itens.find((x) => x.id === id); } if (!k) throw new Error('Cliente não encontrado.');
    const hist = (await P.api('GET', '/admin/flow/historico?de=2020-01-01&ate=2100-01-01')).itens.filter((x) => (x.usuario === k.usuario && k.usuario) || (x.nome === k.nome && !k.usuario));
    const dados = `Usuário: ${k.usuario || '—'}\nSenha: ${k.senha_iptv || '—'}`; const [ec, et] = estado(k.dias);
    const quem = k.indicado_por ? ind.clientes.find((c) => c.codigo === k.indicado_por) : null; const meus = ind.links.filter((x) => x.dono_id === k.id); const pend = ind.pendentes.filter((x) => x.dono_id === k.id); const M = ind.meses > 1 ? ind.meses + ' meses' : '1 mês';
    el.innerHTML = cab('clientes') + `<div class="fl-cli"><div class="fl-cli-hero ${ec}"><div class="fl-av g">${esc(ini(k.nome))}</div><div class="meio"><h2>${esc(k.nome)}</h2><p><a href="${P.zap(k.whatsapp)}" target="_blank" rel="noopener">📱 ${esc(k.whatsapp)}</a> · usuário <b>${esc(k.usuario || '—')}</b> · desde ${dataBR(String(k.criado_em || '').slice(0, 10))}</p></div>
        <div class="fl-venc"><small>Vencimento</small><b>${dataBR(k.vencimento)}</b><span class="fl-selo ${ec}">${et}</span></div></div>
      ${k.usuario && !k.reconhecido ? `<div class="fl-alerta">⚠️ Este usuário não estava na sua base. Confira no seu painel IPTV e marque "Conferido" embaixo.</div>` : ''}
      <div class="fl-duas">
        <section class="fl-caixa pag"><h3>💵 Pagamento</h3><p class="sub">Use quando ele <b>pagou</b> (por fora do app). Pelo app, o pagamento chega em 📥 Pedidos.</p><button class="bt verde" id="pfora">💵 Registrar pagamento</button>
          <p class="sub" style="margin-top:8px">Pagou ${hist.filter((x) => x.status === 'confirmado' && x.origem !== 'bonus').length} vez(es) · total ${brl(hist.filter((x) => x.status === 'confirmado' && x.origem !== 'bonus').reduce((a, x) => a + Number(x.valor || 0), 0))}</p></section>
        <section class="fl-caixa ind"><h3>🎁 Indicação</h3>
          <div class="fl-codigo"><small>Código dele</small><b>${esc(k.codigo)}</b><button class="fl-cp" data-c="${esc(k.codigo)}">copiar</button></div>
          <p class="sub" style="margin:8px 0 4px"><b>Quem indicou ele:</b> ${quem ? `${esc(quem.nome)} · código <b>${esc(quem.codigo)}</b>` : 'ninguém'}</p>
          <div class="fl-passo" style="max-width:360px"><input id="vcod" placeholder="Código de quem indicou (ex.: MARIA-7K)" value="${esc(k.indicado_por || '')}" style="text-transform:uppercase"><button type="button" id="vok" class="bt peq">Salvar</button></div>
          <p class="sub" style="margin:10px 0 4px"><b>Quem ele indicou (${meus.length}):</b></p>
          ${meus.length ? `<div class="lista">${meus.map((x) => { const pb = pend.find((y) => y.indicado_id === x.indicado_id); return `<div class="item"><span class="meio"><b>${esc(x.indicado)}</b><small>${x.bonus_em ? `🎁 ele ganhou ${M} grátis em ${dataBR(String(x.bonus_em).slice(0, 10))}` : x.renovou ? 'renovou: mês grátis liberado' : 'aguardando a 1ª renovação paga'}</small></span>${pb ? `<button class="bt verde peq" data-bon2="${x.indicado_id}">🎁 Dar ${M} grátis</button>` : x.bonus_em ? '<span class="fl-selo ok">ganhou ✓</span>' : '<span class="fl-selo cin">aguardando</span>'}</div>`; }).join('')}</div>` : '<p class="sub">Ainda não indicou ninguém.</p>'}</section></div>
      <div class="fl-acoes"><button class="bt" id="dlista">📋 Dados da lista</button><button class="bt claro" id="msgapp">💬 Mensagem no app</button><a class="bt claro" target="_blank" rel="noopener" href="${P.zap(k.whatsapp)}">WhatsApp</a><button class="bt claro" id="cpd">Copiar usuário e senha</button><a class="bt claro" target="_blank" rel="noopener" href="${P.zap(k.whatsapp, `Olá, ${k.nome.split(' ')[0]}! Seus dados ${cfg.marca}:\n${dados}`)}">Reenviar dados no WhatsApp</a></div>
      <section class="fl-caixa"><h3>✏️ Dados do cliente</h3><form id="fe" class="fl-form"><label class="campo"><span>Nome</span><input name="nome" value="${esc(k.nome)}"></label><label class="campo"><span>WhatsApp</span><input name="whatsapp" value="${esc(k.whatsapp)}"></label>
        <label class="campo"><span>Usuário do IPTV</span><input name="usuario" value="${esc(k.usuario || '')}" autocapitalize="off"></label>
        <label class="campo"><span>Senha do IPTV</span><div class="fl-passo"><input name="senha_iptv" value="${esc(k.senha_iptv || '')}" autocapitalize="off"><button type="button" id="gs" title="Gerar outra">🎲</button></div></label>
        <label class="campo"><span>Vencimento (só para corrigir um erro)</span><input type="date" name="vencimento" value="${esc(k.vencimento || '')}"></label>
        <label class="campo"><span>Tipo no painel IPTV (muda a mensagem)</span><select name="tipo_painel">${opcoesTipo(cfg.tipos || [], tipoDe(k))}</select></label>${k.app_escolhido && k.app_escolhido !== k.tipo_painel ? `<p class="fl-dica-app">📲 O cliente disse na Central que usa o <b>${esc(nomeTipo(k.app_escolhido))}</b>.${k.tipo_painel ? ' Se trocou o acesso no painel IPTV, mude o tipo aqui e salve.' : ''}</p>` : ''}
        <label class="campo"><span>Conexões (telas)</span><input type="number" name="conexoes" min="1" max="10" value="${Number(k.conexoes) || 1}"></label>
        <label class="campo"><span>Criado no painel IPTV</span><input type="date" name="criado_painel" value="${esc(k.criado_painel || '')}"></label>
        <div class="campo fl-larga"><span>Apps (até 2)</span><div class="fl-chips" id="aps">${(cfg.apps || []).map((a) => `<button type="button" data-a="${esc(a)}" class="${(k.apps || []).includes(a) ? 'on' : ''}">${esc(a)}</button>`).join('')}</div></div>
        <label class="campo fl-larga"><span>Anotação sua (o cliente não vê)</span><input name="obs" value="${esc(k.obs || '')}"></label>
        <label class="fl-check fl-larga"><input type="checkbox" name="reconhecido" ${k.reconhecido ? 'checked' : ''}> Conferido no meu painel IPTV</label>
        <div class="msg fl-larga"></div><div class="linha-bts fl-larga"><button class="bt" type="submit">Salvar dados</button><button class="bt peq claro" type="button" id="ns">🔑 Senha nova do app</button><button class="bt peq claro" type="button" id="des">${k.ativo ? 'Desativar conta' : 'Reativar conta'}</button></div></form></section>
      <h3 class="fl-h">🧾 Histórico (pagamentos e meses grátis)</h3>${hist.length ? `<div class="lista">${hist.map((x) => `<div class="item"><span class="fl-orig ${x.origem}">${ORIG[x.origem][0]}</span><span class="meio"><b>${x.status === 'confirmado' ? '' : '❌ '}${esc(mesesTxt(x.meses || x.meses_pedidos))} · ${x.origem === 'bonus' ? `mês grátis (indicou ${esc(x.bonus_de || '')})` : x.valor != null ? brl(x.valor) : '—'}</b><small>${ORIG[x.origem][1]}${x.origem === 'fora' ? ' · ' + esc(x.forma) : ''} · ${quando(x.resolvido_em)} · ${dataBR(x.venc_antes)} → ${dataBR(x.venc_depois)}${x.recibo ? ' · recibo ' + String(x.recibo).padStart(6, '0') : ''}</small></span></div>`).join('')}</div>` : '<p class="sub">Nada ainda.</p>'}</div>`;
    const fe = el.querySelector('#fe'); const aps = el.querySelector('#aps');
    aps.onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (!b.classList.contains('on') && aps.querySelectorAll('.on').length >= 2) return P.toast('No máximo 2.'); b.classList.toggle('on'); };
    el.querySelector('#gs').onclick = () => { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; fe.senha_iptv.value = Array.from({ length: 8 }, () => c[Math.floor(Math.random() * c.length)]).join(''); P.toast('Senha nova gerada. Troque também no seu painel IPTV e salve.'); };
    el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => copiar(b.dataset.c)));
    el.querySelector('#vok').onclick = async () => { try { await P.api('PUT', '/admin/flow/clientes/' + id, { indicado_por: el.querySelector('#vcod').value }); P.toast('Indicação salva ✅'); telaCliente(el, id); } catch (e) { P.toast(e.message); } };
    el.querySelector('#cpd').onclick = () => copiar(dados, 'Dados copiados!');
    fe.onsubmit = async (ev) => { ev.preventDefault(); const o = Object.fromEntries(new FormData(fe)); o.reconhecido = fe.reconhecido.checked; o.apps = [...aps.querySelectorAll('.on')].map((x) => x.dataset.a);
      try { const r = await P.api('PUT', '/admin/flow/clientes/' + id, o); msg(fe.querySelector('.msg'), 'Salvo ✅', true); Object.assign(k, r.cliente || {}); if (k.usuario) dadosLista(k, cfg); } catch (e) { msg(fe.querySelector('.msg'), e.message); } };   // (v5.8.35) salvou → abre os Dados da lista
    el.querySelector('#dlista').onclick = () => dadosLista(k, cfg);
    el.querySelector('#ns').onclick = async () => { if (!(await P.confirmar('Gerar uma senha nova para o app do cliente? A antiga para de funcionar.', 'Gerar'))) return; const r = await P.api('PUT', '/admin/flow/clientes/' + id, { nova_senha_app: true });
      const t = `Olá, ${k.nome.split(' ')[0]}! Sua senha nova do app ${cfg.marca}: ${r.nova_senha_app}\nEntre com o seu WhatsApp e troque a senha em "Conta".`; const f = P.folha('Senha nova do app', `<div class="senha-mostra">${esc(r.nova_senha_app)}</div><div class="linha-bts"><a class="bt verde" target="_blank" rel="noopener" href="${P.zap(k.whatsapp, t)}">Mandar no WhatsApp</a><button class="bt claro" data-cp>Copiar</button></div>`); f.querySelector('[data-cp]').onclick = () => copiar(t); };
    el.querySelectorAll('[data-bon2]').forEach((b) => (b.onclick = async () => { b.disabled = true; try { const x = await P.api('POST', `/admin/flow/clientes/${id}/bonus`, { indicado_id: Number(b.dataset.bon2) }); P.toast(`🎁 Mês grátis dado! Vence em ${dataBR(x.vencimento)}. Some também no painel IPTV.`); telaCliente(el, id); } catch (e) { P.toast(e.message); b.disabled = false; } }));
    el.querySelector('#pfora').onclick = () => abrirPagouFora(k, cfg, () => telaCliente(el, id));
    el.querySelector('#msgapp').onclick = () => { const f = P.folha('Mensagem no app', `<label class="campo"><span>Título</span><input id="mt" value="💬 Mensagem da Flow"></label><label class="campo"><span>Texto</span><textarea id="mx" rows="5">${esc(dados)}</textarea></label><div class="msg"></div><button class="bt" id="me">Enviar</button>`);
      f.querySelector('#me').onclick = async () => { try { await P.api('POST', '/admin/flow/mensagem', { cliente_id: id, titulo: f.querySelector('#mt').value, texto: f.querySelector('#mx').value }); P.toast('Enviada ✅'); f.remove(); } catch (e) { msg(f.querySelector('.msg'), e.message); } }; };
    el.querySelector('#des').onclick = async () => { if (!(await P.confirmar(k.ativo ? 'Desativar a conta deste cliente no app? (não apaga nada)' : 'Reativar a conta?', k.ativo ? 'Desativar' : 'Reativar', k.ativo))) return; await P.api('PUT', '/admin/flow/clientes/' + id, { ativo: !k.ativo }); P.toast('Feito.'); location.hash = '#/flow/clientes'; };
  }

  // ---------------------------------------------------------------- 💵 PAGAMENTOS: só quem pagou (pelo app e por fora). Mês grátis fica em 🎁 Indicações.
  async function telaPagamentos(el) {
    const hj = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); let de = hj.slice(0, 7) + '-01', ate = hj, orig = '';
    const [r0, cfg, cli] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/flow/config'), P.api('GET', '/admin/flow/clientes?busca=')]);
    el.innerHTML = cab('pagamentos', r0) + `<div class="fl-explica"><b>💵 Aqui ficam todas as pessoas que PAGARAM</b><span>📲 <b>Pelo app</b>: entram sozinhas quando você confirma o pedido em 📥 Pedidos. 💵 <b>Por fora</b>: você registra aqui embaixo (ou na ficha do cliente). 🎁 Mês grátis por indicação não é pagamento: fica em 🎁 Indicações.</span></div>
      <section class="fl-caixa pag"><h3>➕ Registrar pagamento por fora</h3><div class="fl-passo" style="max-width:520px"><input list="fl-cli-lista" id="rq" placeholder="Digite o nome, usuário ou WhatsApp do cliente"><button class="bt verde peq" id="rok">Continuar</button></div>
        <datalist id="fl-cli-lista">${cli.itens.map((k) => `<option value="${esc(k.nome)} · ${esc(k.usuario || k.whatsapp)}" data-id="${k.id}"></option>`).join('')}</datalist></section>
      <div class="fl-filtros"><div class="fl-chips" id="per"><button data-p="mes" class="on">Este mês</button><button data-p="ant">Mês passado</button><button data-p="7">7 dias</button><button data-p="ano">Este ano</button></div>
        <div class="fl-anos"><label>De<input type="date" id="hd" value="${de}"></label><label>Até<input type="date" id="ha" value="${ate}"></label></div>
        <div class="fl-chips" id="org"><button data-o="" class="on">Todos</button><button data-o="app">📲 Pelo app</button><button data-o="fora">💵 Por fora</button></div></div><div id="hl">${P.carregando()}</div>`;
    el.querySelector('#rok').onclick = () => { const v = el.querySelector('#rq').value.trim().toLowerCase(); const k = cli.itens.find((c) => `${c.nome} · ${c.usuario || c.whatsapp}`.toLowerCase() === v) || cli.itens.find((c) => v && (c.nome.toLowerCase().includes(v) || String(c.usuario || '').toLowerCase() === v || c.whatsapp.includes(v.replace(/\D/g, '') || '§')));
      if (!k) return P.toast('Não achei esse cliente. Confira o nome ou cadastre na Base.'); abrirPagouFora(k, cfg, carregar); };
    const carregar = async () => { de = el.querySelector('#hd').value; ate = el.querySelector('#ha').value; const r = await P.api('GET', `/admin/flow/historico?de=${de}&ate=${ate}`);
      const L = r.itens.filter((x) => x.origem !== 'bonus' && (!orig || x.origem === orig)); const okL = L.filter((x) => x.status === 'confirmado');
      const tot = okL.reduce((a, x) => a + Number(x.valor || 0), 0), app = okL.filter((x) => x.origem === 'app').reduce((a, x) => a + Number(x.valor || 0), 0);
      const linhas = L.map((x) => [quando(x.resolvido_em), x.nome || '', x.usuario || '', x.whatsapp || '', ORIG[x.origem][1], x.forma || '', x.meses_pedidos, x.status === 'confirmado' ? x.meses : 0, x.valor != null ? String(x.valor).replace('.', ',') : '', x.status, dataBR(x.venc_antes), dataBR(x.venc_depois), x.recibo || '', (x.obs || '').replace(/[\t\n;]/g, ' ')]);
      const csv = ['Data;Cliente;Usuário;WhatsApp;Origem;Forma;Meses pedidos;Meses pagos;Valor;Situação;Vencia;Vence;Recibo;Observação'].concat(linhas.map((l) => l.join(';'))).join('\n');
      el.querySelector('#hl').innerHTML = `<div class="fl-kpis"><div><i>💰</i><small>Recebido</small><b>${brl(tot)}</b></div><div><i>📲</i><small>Pelo app</small><b>${brl(app)}</b></div><div><i>💵</i><small>Por fora</small><b>${brl(tot - app)}</b></div><div><i>🧾</i><small>Pagamentos</small><b>${okL.length}</b></div><div><i>📅</i><small>Meses vendidos</small><b>${okL.reduce((a, x) => a + Number(x.meses || 0), 0)}</b></div></div>
        <div class="linha-bts"><button class="bt peq claro" id="hc">📋 Copiar para planilha</button><button class="bt peq claro" id="hb">⬇️ Baixar planilha (CSV)</button></div>
        ${L.length ? `<div class="lista">${L.map((x) => `<div class="item"><span class="fl-orig ${x.origem}">${ORIG[x.origem][0]}</span><span class="meio"><b>${esc(x.nome || '—')} · ${x.status === 'confirmado' ? esc(mesesTxt(x.meses)) + (x.meses !== x.meses_pedidos ? ` <span class="fl-selo am">pediu ${esc(mesesTxt(x.meses_pedidos))}</span>` : '') : '❌ recusado'}</b><small>${ORIG[x.origem][1]}${x.origem === 'fora' ? ' · ' + esc(x.forma) : ''} · ${quando(x.resolvido_em)} · ${dataBR(x.venc_antes)} → ${dataBR(x.venc_depois)}${x.recibo ? ' · recibo ' + String(x.recibo).padStart(6, '0') : ''}${x.obs ? ' · ' + esc(x.obs) : ''}</small></span><b class="fl-val">${x.valor != null ? brl(x.valor) : '—'}</b></div>`).join('')}</div>` : '<div class="fl-vazio">Nenhum pagamento neste período.</div>'}`;
      el.querySelector('#hc').onclick = () => copiar(csv.replace(/;/g, '\t'), 'Copiado! Cole na planilha.');
      el.querySelector('#hb').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = `flow-pagamentos-${de}-a-${ate}.csv`; document.body.appendChild(a); a.click(); a.remove(); }; };
    el.querySelector('#per').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; el.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('on', x === b)); const [y, m] = hj.split('-').map(Number);
      if (b.dataset.p === 'mes') { de = hj.slice(0, 7) + '-01'; ate = hj; } if (b.dataset.p === 'ant') { de = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10); ate = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10); }
      if (b.dataset.p === '7') { de = new Date(Date.parse(hj) - 6 * 864e5).toISOString().slice(0, 10); ate = hj; } if (b.dataset.p === 'ano') { de = y + '-01-01'; ate = hj; } el.querySelector('#hd').value = de; el.querySelector('#ha').value = ate; carregar(); };
    el.querySelector('#org').onclick = (e) => { const b = e.target.closest('[data-o]'); if (!b) return; orig = b.dataset.o; el.querySelectorAll('[data-o]').forEach((x) => x.classList.toggle('on', x === b)); carregar(); };
    el.querySelector('#hd').onchange = carregar; el.querySelector('#ha').onchange = carregar; carregar();
  }

  // ---------------------------------------------------------------- 🎁 INDICAÇÕES: códigos, quem indicou quem e o mês grátis
  async function telaIndicacoes(el) {
    const [r0, d] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/flow/indicacoes')]); const M = d.meses > 1 ? d.meses + ' meses' : '1 mês';
    el.innerHTML = cab('indicacoes', r0) + `<div class="fl-explica"><b>🎁 Como funciona a indicação</b><span>Cada cliente tem um <b>código</b> (aparece no app dele, em "Indique e ganhe"). O amigo cria a conta com esse código. Quando o amigo faz a <b>1ª renovação paga</b>, quem indicou ganha <b>${M} grátis</b>: você dá com 1 toque aqui. O vencimento dele aumenta, sai um recibo de R$ 0 e o app dele mostra "🎁 Você ganhou ${M} grátis por indicar fulano". Lembre de somar também no painel IPTV.</span></div>
      <section class="fl-bloco"><h3 class="fl-h">🎁 Para dar agora (${d.pendentes.length})</h3>${d.pendentes.length ? `<div class="fl-bonus">${d.pendentes.map((x) => `<div class="fl-bon"><div class="fl-av">${esc(ini(x.dono))}</div><div class="meio"><b>${esc(x.dono)}</b><small>indicou <b>${esc(x.indicado)}</b>, que pagou a 1ª renovação ${ha(x.renovou_em)}${x.dono_usuario ? ' · usuário ' + esc(x.dono_usuario) : ''}</small></div><button class="bt verde peq" data-bon="${x.dono_id}" data-ind="${x.indicado_id}">🎁 Dar ${M} grátis</button></div>`).join('')}</div>` : '<div class="fl-vazio">Nenhum mês grátis para dar agora.</div>'}</section>
      <section class="fl-caixa ind"><h3>🔗 Ligar uma indicação na mão</h3><p class="sub">Se o amigo esqueceu de colocar o código ao criar a conta: escolha o amigo e coloque o código de quem indicou.</p>
        <div class="fl-form"><label class="campo"><span>Amigo (quem foi indicado)</span><select id="li">${d.clientes.map((c) => `<option value="${c.id}">${esc(c.nome)}${c.indicado_por ? ' (já tem: ' + esc(c.indicado_por) + ')' : ''}</option>`).join('')}</select></label>
        <label class="campo"><span>Código de quem indicou</span><input id="lc" list="fl-cods" placeholder="ex.: MARIA-7K" style="text-transform:uppercase"></label><datalist id="fl-cods">${d.clientes.map((c) => `<option value="${esc(c.codigo)}">${esc(c.nome)}</option>`).join('')}</datalist>
        <div class="linha-bts fl-larga"><button class="bt" id="lok">Salvar indicação</button></div></div></section>
      <section class="fl-bloco"><h3 class="fl-h">🔗 Todas as indicações (${d.links.length})</h3>${d.links.length ? `<div class="lista">${d.links.map((x) => `<div class="item"><span class="meio"><b>${esc(x.dono)} → ${esc(x.indicado)}</b><small>código <b>${esc(x.codigo)}</b> · ${x.bonus_em ? `🎁 ${esc(String(x.dono).split(' ')[0])} ganhou ${M} em ${dataBR(String(x.bonus_em).slice(0, 10))}` : x.renovou ? '💚 pagou a 1ª renovação: mês grátis liberado' : '⏳ aguardando a 1ª renovação paga'}</small></span><span class="fl-selo ${x.bonus_em ? 'ok' : x.renovou ? 'am' : 'cin'}">${x.bonus_em ? 'ganhou' : x.renovou ? 'para dar' : 'aguardando'}</span></div>`).join('')}</div>` : '<div class="fl-vazio">Ninguém indicou ainda.</div>'}</section>
      <section class="fl-bloco"><h3 class="fl-h">✅ Meses grátis já dados (${d.dados.length})</h3>${d.dados.length ? `<div class="lista">${d.dados.map((x) => `<div class="item"><span class="fl-orig bonus">🎁</span><span class="meio"><b>${esc(x.dono)} ganhou ${esc(mesesTxt(x.meses))}</b><small>por indicar ${esc(x.indicado || '')} · ${quando(x.resolvido_em)}${x.recibo ? ' · recibo ' + String(x.recibo).padStart(6, '0') : ''}</small></span><a class="fl-lk" href="#/flow/clientes/${x.dono_id}">abrir</a></div>`).join('')}</div>` : '<div class="fl-vazio">Nenhum ainda.</div>'}</section>`;
    el.querySelectorAll('[data-bon]').forEach((b) => (b.onclick = async () => { b.disabled = true; try { const x = await P.api('POST', `/admin/flow/clientes/${b.dataset.bon}/bonus`, { indicado_id: Number(b.dataset.ind) }); P.toast(`🎁 Pronto! Vence em ${dataBR(x.vencimento)}. Some também no painel IPTV.`); telaIndicacoes(el); } catch (e) { P.toast(e.message); b.disabled = false; } }));
    el.querySelector('#lok').onclick = async () => { try { await P.api('PUT', '/admin/flow/clientes/' + el.querySelector('#li').value, { indicado_por: el.querySelector('#lc').value }); P.toast('Indicação salva ✅'); telaIndicacoes(el); } catch (e) { P.toast(e.message); } };
  }

  async function telaOutros(el) {
    const [r0, r, cf] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/flow/pedidos'), P.api('GET', '/admin/flow/config')]); const TH = Number(cf.teste_horas) || 4;
    el.innerHTML = cab('outros', r0) + (r.itens.length ? `<div class="fl-peds">${r.itens.map((x) => { const d = x.dados || {}; const oq = { usuario: 'Esqueci o usuário', senha_iptv: 'Esqueci a senha do IPTV', senha_app: 'Esqueci a senha do app' }[d.oque] || 'Esqueci';
      const pronto = x.tipo === 'teste' ? `Olá, ${(x.nome || '').split(' ')[0]}! Seu teste grátis Flow de ${TH} horas está liberado:\nUsuário: \nSenha: \nVale por ${TH} horas a partir de agora. Gostou? É só renovar pelo app.` : `Olá, ${(x.nome || '').split(' ')[0]}! Seus dados Flow:\nUsuário: ${x.usuario || ''}\nSenha: ${x.senha_iptv || ''}`;
      return `<article class="fl-ped" data-o="${x.id}"><header><div><b>${x.tipo === 'teste' ? `🎁 Teste grátis (${TH} horas)` : '🔑 ' + oq} · ${esc(x.nome || '—')}</b><small>${quando(x.criado_em)} · ${esc(x.whatsapp || '')}${d.app ? ' · ' + esc(d.app) : ''}${x.cliente_id ? '' : ' · sem conta no app'}</small></div><span class="fl-selo ${x.status === 'pendente' ? 'am' : 'ok'}">${x.status}</span></header>
        ${x.usuario ? `<p class="sub">Conta no app: usuário <b>${esc(x.usuario)}</b> · senha <b>${esc(x.senha_iptv)}</b>${x.cliente_id ? ` · <a href="#/flow/clientes/${x.cliente_id}">abrir cliente</a>` : ''}</p>` : ''}
        ${x.status === 'pendente' ? `<label class="campo"><span>Resposta (vai para o app${x.cliente_id ? '' : ' — esta pessoa não tem conta, mande no WhatsApp'})</span><textarea rows="4" data-t>${esc(pronto)}</textarea></label>
        <div class="linha-bts"><button class="bt verde" data-r>Responder e fechar</button>${x.whatsapp ? `<button class="bt peq claro" data-w="${esc(x.whatsapp)}">Mandar no WhatsApp</button>` : ''}</div>` : `<p class="sub">${esc(x.obs || '')}</p>`}</article>`; }).join('')}</div>` : '<div class="cartao vazio"><p>Nenhum pedido.</p></div>');
    el.querySelectorAll('[data-o]').forEach((c) => { const t = c.querySelector('[data-t]'); const r1 = c.querySelector('[data-r]'); const w = c.querySelector('[data-w]');
      if (r1) r1.onclick = async () => { await P.api('POST', `/admin/flow/pedidos/${c.dataset.o}/responder`, { texto: t.value }); P.toast('Respondido ✅'); P.contadores(); telaOutros(el); };
      if (w) w.onclick = () => window.open(P.zap(w.dataset.w, t.value), '_blank'); });
  }

  // ---------------------------------------------------------------- base do painel IPTV (pré-cadastro)
  // ---------------------------------------------------------------- 🔄 (v5.8.16) sincronizar com o painel IPTV oficial (copiar e colar, sem API)
  async function telaSync(el) {
    const [r0, sc] = await Promise.all([P.api('GET', '/admin/flow/resumo'), P.api('GET', '/admin/flow/sincronizar/sem-conta').catch(() => ({ itens: [] }))]);
    let clientes = null; const listaCli = async () => clientes || (clientes = (await P.api('GET', '/admin/flow/clientes')).itens || []);
    el.innerHTML = cab('sync', r0) + `<section class="fl-bloco sync-c"><h3 class="fl-h">🔄 Painel IPTV → app Flow</h3>
      <p class="sub">Trocou a senha, renovou ou criou uma conta no painel oficial? <b>Copie o que o painel mostrou e cole aqui.</b> Pode ser a mensagem da conta (Usuário / Senha / Vencimento), o link M3U ou a lista de clientes. Pode colar <b>várias contas de uma vez</b>.</p>
      <textarea id="sy-t" rows="7" placeholder="Usuário: joao123&#10;Senha: 8x7k2m&#10;Vencimento: 15/01/2027&#10;&#10;(ou o link M3U, ou: joao123; 8x7k2m; 15/01/2027; João; 11988887777)"></textarea>
      <div class="linha-bts"><button class="bt" id="sy-c">🔍 Conferir</button><button class="bt claro" id="sy-cola">📋 Colar do celular</button></div><div class="msg" id="sy-m"></div><div id="sy-r"></div></section>
      <section class="fl-bloco"><h3 class="fl-h">📲 App Flow → Painel IPTV</h3><p class="sub">Quem se cadastrou no app e ainda não tem conta (ou não foi conferido) no painel oficial. Copie e crie lá; depois volte e cole a mensagem da conta acima.</p>
      <div class="lista">${sc.itens.length ? sc.itens.map((k) => `<div class="item"><span class="meio"><b>${esc(k.nome)}</b><small>${esc(k.whatsapp)}${k.usuario ? ' · usuário ' + esc(k.usuario) + ' (conferir)' : ' · sem usuário'}</small></span><button class="bt peq claro" data-cp="${k.id}">📋 Copiar</button></div>`).join('') : '<p class="sub">Ninguém esperando. ✅</p>'}</div></section>`;
    el.querySelector('#sy-cola').onclick = async () => { try { el.querySelector('#sy-t').value = await navigator.clipboard.readText(); } catch (e) { P.toast('Segure dentro da caixa e toque em Colar.'); } };
    el.querySelectorAll('[data-cp]').forEach((b) => (b.onclick = () => { const k = sc.itens.find((x) => String(x.id) === b.dataset.cp); copiar(`Nome: ${k.nome}\nWhatsApp: ${k.whatsapp}\nUsuário sugerido: ${k.usuario || k.sugestao}`, 'Copiado! Cole no painel IPTV.'); }));
    let contas = [];
    const desenha = async () => {
      const cl = await listaCli(); const opc = (sel) => `<option value="">— Não é cliente do app: só guardar na base —</option>` + cl.map((k) => `<option value="${k.id}" ${String(sel) === String(k.id) ? 'selected' : ''}>${esc(k.nome)} · ${esc(k.usuario || 'sem usuário')} · ${esc(k.whatsapp)}</option>`).join('');
      el.querySelector('#sy-r').innerHTML = `<div class="sync-l">${contas.map((c, i) => `<article class="sync-it ${c.cliente ? '' : 'novo'}"><label class="sync-ok"><input type="checkbox" data-i="${i}" checked> <b>${esc(c.usuario)}</b></label>
        <div class="sync-d"><span>🔑 ${esc(c.senha || '— (sem senha no texto)')}</span><span>📅 ${c.vencimento ? dataBR(c.vencimento) : '—'}</span>${c.whatsapp ? `<span>📱 ${esc(c.whatsapp)}</span>` : ''}${c.nome ? `<span>👤 ${esc(c.nome)}</span>` : ''}</div>
        <div class="sync-cli">${c.cliente ? `✅ Cliente: <b>${esc(c.cliente.nome)}</b> <small>(achei pelo ${c.achado_por})</small>` : '⚠️ Não achei no app. Escolha quem é:'}<select data-s="${i}">${opc(c.cliente ? c.cliente.id : '')}</select></div>
        ${c.mudancas && c.mudancas.length ? `<div class="sync-mud">${c.mudancas.map((m) => `<span>${esc(m)}</span>`).join('')}</div>` : (c.cliente ? '<div class="sync-mud igual"><span>Já está igual no app</span></div>' : '')}</article>`).join('')}</div>
        <label class="interruptor"><span><b>Avisar o cliente no app</b><br><small class="sub">Mensagem com os dados novos + notificação (a notificação não mostra a senha)</small></span><input type="checkbox" class="chave" id="sy-av" checked></label>
        <button class="bt verde" id="sy-ap">✅ Aplicar ${contas.length} conta(s)</button>`;
      el.querySelector('#sy-ap').onclick = async (e) => { const b = e.currentTarget; const itens = contas.map((c, i) => ({ ...c, cliente_id: el.querySelector(`[data-s="${i}"]`).value || null, on: el.querySelector(`[data-i="${i}"]`).checked })).filter((x) => x.on);
        if (!itens.length) return P.toast('Marque pelo menos uma conta.'); b.disabled = true;
        try { const r = await P.api('POST', '/admin/flow/sincronizar/aplicar', { itens, avisar: el.querySelector('#sy-av').checked }); clientes = null;
          el.querySelector('#sy-r').innerHTML = `<div class="aviso-ok">✅ ${r.atualizados} cliente(s) atualizado(s) no app · ${r.base} na base${r.avisados ? ` · ${r.avisados} avisado(s) no celular` : ''}</div>${r.erros.length ? `<div class="aviso-erro">⚠️ ${r.erros.map(esc).join('<br>')}</div>` : ''}`; el.querySelector('#sy-t').value = ''; }
        catch (x) { msg(el.querySelector('#sy-m'), x.message); b.disabled = false; } };
    };
    el.querySelector('#sy-c').onclick = async (e) => { const b = e.currentTarget; b.disabled = true; msg(el.querySelector('#sy-m'), ''); el.querySelector('#sy-m').className = 'msg';
      try { contas = (await P.api('POST', '/admin/flow/sincronizar/conferir', { texto: el.querySelector('#sy-t').value })).contas; await desenha(); } catch (x) { msg(el.querySelector('#sy-m'), x.message); } b.disabled = false; };
  }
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
        const dataUrl = await P.lerFoto(f, 800, { png: f.type === 'image/png', formato: 'quadrado' });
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
      <label class="campo"><span>🎁 Teste grátis: quantas horas</span><input name="teste_horas" type="number" min="1" max="72" value="${Number(c.teste_horas) || 4}"></label>
      <label class="campo fl-larga"><span>⏰ Mensagem do lembrete de vencimento — use {nome} {marca} {quando} {link}</span><textarea name="lembrete" rows="3">${esc(c.lembrete || '')}</textarea></label>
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
      <div class="msg fl-larga"></div><button class="bt fl-larga" type="submit">Salvar</button></form>
      <section class="fl-caixa" id="fmod"><h3>📋 Dados da lista (mensagem por tipo de app)</h3>
        <p class="sub">É a mensagem que abre depois de salvar o cliente (igual ao "Dados da lista" do painel IPTV). Use {usuario} {senha} {validade} {criado} {conexoes} {codigo} {nome} {app}.</p>
        <label class="campo"><span>Tipo</span><select id="fm-tipo">${opcoesTipo(c.tipos || [], 'IPTV')}</select></label>
        <textarea id="fm-txt" class="fl-lista-txt" rows="16" spellcheck="false"></textarea>
        <div class="msg"></div><div class="linha-bts"><button class="bt" type="button" id="fm-ok">Salvar modelos</button><button class="bt claro" type="button" id="fm-pad">Voltar ao modelo padrão deste tipo</button></div></section>
      <section class="fl-caixa" id="finst"><h3>📥 Como instalar (vai na renovação e aparece na Central do cliente)</h3>
        <p class="sub">📱 Android = <b>Downloader</b> (IPTV Flow: apps FLOW · Uni-Flow: só o app Uni Flow). 📺 Smart TV comum (Samsung, LG…) = <b>Lótus</b> (acesso Lótus).</p>
        <div class="fl-conf"><label class="campo"><span>IPTV Flow: código do Downloader</span><input id="fi-dli" inputmode="numeric" value="${esc((c.instalar || {}).downloader_iptv || '')}"></label>
          <label class="campo"><span>IPTV Flow: app desse código</span><input id="fi-appi" maxlength="40" value="${esc((c.instalar || {}).app_iptv || '')}"></label>
          <label class="campo"><span>Uni-Flow: código do Downloader</span><input id="fi-dl" inputmode="numeric" value="${esc((c.instalar || {}).downloader || '')}"></label>
          <label class="campo"><span>Uni-Flow: app desse código</span><input id="fi-app" maxlength="40" value="${esc((c.instalar || {}).app || '')}"></label>
          <label class="campo"><span>Código de parceria (Lótus e Zuxo)</span><input id="fi-lt" inputmode="numeric" value="${esc((c.instalar || {}).lotus || '')}"></label>
          <label class="campo"><span>FLOW IBO PRO: código do Downloader</span><input id="fi-ibo" inputmode="numeric" value="${esc((c.instalar || {}).ibo || '')}"></label>
          <label class="campo"><span>DNS / URL (XCIPTV, Smarters)</span><input id="fi-dns" value="${esc((c.instalar || {}).dns || '')}"></label>
          <label class="campo"><span>Página de ativação (HD, Flex, Brasil, Lumia)</span><input id="fi-atv" value="${esc((c.instalar || {}).ativacao || '')}"></label>
          <label class="campo"><span>Bolt Play: provedor</span><input id="fi-bp" maxlength="40" value="${esc((c.instalar || {}).bolt_provedor || '')}"></label>
          <label class="campo"><span>Bolt Play: link da lista</span><input id="fi-bl" value="${esc((c.instalar || {}).bolt_link || '')}"></label></div>
        <div class="msg"></div><button class="bt" type="button" id="fi-ok">Salvar como instalar</button>
        <h4 style="margin:18px 0 6px">🏷️ Logo de cada app</h4><p class="sub">Já vêm as logos que você mandou. Para trocar, toque no app e escolha a imagem (quadrada). Tirar volta para a logo padrão.</p>
        <div class="fl-imgs fl-fotos-tipo">${APPS_CAT.map(([id, n, pad]) => { const m = (c.logos_app || {})[id]; return `<div class="campo"><span>${esc(n)}</span><label class="fl-img" data-la="${id}">${m ? `<img src="${P.img(m)}" alt="">` : pad ? `<img src="${esc(siteFlow() + pad)}" alt="">` : '<em>Toque para escolher</em>'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label>${m ? `<button type="button" class="fl-lk" data-la-tira="${id}">Tirar</button>` : ''}</div>`; }).join('')}</div>
        <h4 style="margin:18px 0 6px">📷 Foto do app de cada tipo</h4><p class="sub">Um print da tela do aplicativo. Aparece no passo a passo do cliente (Início, Renovado e Meus dados de acesso), só para quem usa aquele tipo.</p>
        <div class="fl-imgs fl-fotos-tipo">${(c.tipos || []).map((t) => { const id = (c.fotos_tipo || {})[t]; return `<div class="campo"><span>${esc(nomeTipo(t))}</span><label class="fl-img" data-ft="${esc(t)}">${id ? `<img src="${P.img(id)}" alt="">` : '<em>Toque para escolher</em>'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label>${id ? `<button type="button" class="fl-lk" data-ft-tira="${esc(t)}">Tirar</button>` : ''}</div>`; }).join('')}</div></section>`;
    { const mods = { ...(c.modelos || {}) }; const sel = el.querySelector('#fm-tipo'), tx = el.querySelector('#fm-txt'); let atual = sel.value; tx.value = mods[atual] || '';   // (v5.8.35)
      sel.onchange = () => { mods[atual] = tx.value; atual = sel.value; tx.value = mods[atual] || ''; };
      el.querySelector('#fm-pad').onclick = () => { mods[atual] = ''; tx.value = ''; P.toast('Salve para voltar ao padrão.'); };
      el.querySelector('#fm-ok').onclick = async () => { mods[atual] = tx.value; const m = el.querySelector('#fmod .msg'); try { const r = await P.api('PUT', '/admin/flow/config', { modelos: mods }); Object.assign(mods, r.modelos); tx.value = mods[atual]; msg(m, 'Modelos salvos ✅', true); } catch (e) { msg(m, e.message); } }; }
    el.querySelectorAll('[data-la]').forEach((l) => { const inp = l.querySelector('input'); inp.onchange = async () => { const f = inp.files[0]; if (!f) return;   // (v5.8.45) 🏷️ logo de cada app do catálogo
      try { P.toast('Enviando…'); const dataUrl = await P.lerFoto(f, 512, { png: f.type === 'image/png' }); const r = await P.api('POST', '/admin/arquivos', { dataUrl, dono_tipo: 'site', tipo: 'foto' });
        await P.api('PUT', '/admin/flow/config', { logos_app: { [l.dataset.la]: r.id } }); P.toast('Logo salva ✅'); telaConfig(el); } catch (e) { P.toast(e.message); } }; });
    el.querySelectorAll('[data-la-tira]').forEach((b) => (b.onclick = async () => { await P.api('PUT', '/admin/flow/config', { logos_app: { [b.dataset.laTira]: null } }); telaConfig(el); }));
    el.querySelectorAll('[data-lt]').forEach((l) => { const inp = l.querySelector('input'); inp.onchange = async () => { const f = inp.files[0]; if (!f) return;   // (v5.8.44) 🏷️ logo do app
      try { P.toast('Enviando…'); const dataUrl = await P.lerFoto(f, 512, { png: f.type === 'image/png' }); const r = await P.api('POST', '/admin/arquivos', { dataUrl, dono_tipo: 'site', tipo: 'foto' });
        await P.api('PUT', '/admin/flow/config', { logos_tipo: { [l.dataset.lt]: r.id } }); P.toast('Logo salva ✅'); telaConfig(el); } catch (e) { P.toast(e.message); } }; });
    el.querySelectorAll('[data-lt-tira]').forEach((b) => (b.onclick = async () => { await P.api('PUT', '/admin/flow/config', { logos_tipo: { [b.dataset.ltTira]: null } }); telaConfig(el); }));
    el.querySelectorAll('[data-ft]').forEach((l) => { const inp = l.querySelector('input'); inp.onchange = async () => { const f = inp.files[0]; if (!f) return;   // (v5.8.42)
      try { P.toast('Enviando…'); const dataUrl = await P.lerFoto(f, 1200, { png: f.type === 'image/png' }); const r = await P.api('POST', '/admin/arquivos', { dataUrl, dono_tipo: 'site', tipo: 'foto' });
        await P.api('PUT', '/admin/flow/config', { fotos_tipo: { [l.dataset.ft]: r.id } }); P.toast('Foto salva ✅'); telaConfig(el); } catch (e) { P.toast(e.message); } }; });
    el.querySelectorAll('[data-ft-tira]').forEach((b) => (b.onclick = async () => { await P.api('PUT', '/admin/flow/config', { fotos_tipo: { [b.dataset.ftTira]: null } }); telaConfig(el); }));
    el.querySelector('#fi-ok').onclick = async () => { const m = el.querySelector('#finst .msg');   // (v5.8.39)
      try { const r = await P.api('PUT', '/admin/flow/config', { instalar: { downloader_iptv: el.querySelector('#fi-dli').value, app_iptv: el.querySelector('#fi-appi').value, downloader: el.querySelector('#fi-dl').value, app: el.querySelector('#fi-app').value, lotus: el.querySelector('#fi-lt').value, ibo: el.querySelector('#fi-ibo').value, dns: el.querySelector('#fi-dns').value, ativacao: el.querySelector('#fi-atv').value, bolt_provedor: el.querySelector('#fi-bp').value, bolt_link: el.querySelector('#fi-bl').value } }); ['ibo', 'dns', 'ativacao', 'bolt_provedor', 'bolt_link'].forEach((k, n) => { el.querySelector(['#fi-ibo', '#fi-dns', '#fi-atv', '#fi-bp', '#fi-bl'][n]).value = r.instalar[k] || ''; }); el.querySelector('#fi-dli').value = r.instalar.downloader_iptv; el.querySelector('#fi-appi').value = r.instalar.app_iptv; el.querySelector('#fi-dl').value = r.instalar.downloader; el.querySelector('#fi-app').value = r.instalar.app; el.querySelector('#fi-lt').value = r.instalar.lotus; msg(m, 'Salvo ✅', true); } catch (e) { msg(m, e.message); } };
    const fc = el.querySelector('#fc'); const imgs = { logo: c.logo, personagem: c.personagem };
    fc.querySelectorAll('.fl-img').forEach((l) => { const inp = l.querySelector('input'); inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { P.toast('Enviando…');
      const dataUrl = await P.lerFoto(f, 1200, { png: f.type === 'image/png' });   // PNG fica PNG: o fundo transparente do ET não some
      const r = await P.api('POST', '/admin/arquivos', { dataUrl, dono_tipo: 'site', tipo: 'foto' }); imgs[l.dataset.k] = r.id; await P.api('PUT', '/admin/flow/config', { [l.dataset.k]: r.id }); P.toast('Imagem salva ✅'); telaConfig(el); } catch (e) { P.toast(e.message); } }; });
    fc.querySelectorAll('[data-tira]').forEach((b) => (b.onclick = async () => { await P.api('PUT', '/admin/flow/config', { [b.dataset.tira]: null }); telaConfig(el); }));
    el.querySelector('#dmais').onclick = () => el.querySelector('#ds').insertAdjacentHTML('beforeend', '<div class="fl-anos"><label>A partir de (meses)<input data-dm inputmode="numeric"></label><label>Desconto (R$)<input data-dv inputmode="decimal"></label></div>');
    const num = (v) => Number(String(v || '').replace(/\./g, '').replace(',', '.'));
    fc.onsubmit = async (ev) => { ev.preventDefault(); const o = Object.fromEntries(new FormData(fc)); const precos_ano = {}; fc.querySelectorAll('[data-ano]').forEach((i) => { if (i.value.trim()) precos_ano[i.dataset.ano] = num(i.value); });
      const descontos = [...el.querySelectorAll('#ds .fl-anos')].map((d) => ({ meses: Number(d.querySelector('[data-dm]').value), desconto: num(d.querySelector('[data-dv]').value) })).filter((d) => d.meses && d.desconto);
      try { await P.api('PUT', '/admin/flow/config', { teste_horas: Number(o.teste_horas) || 4, lembrete: o.lembrete, painel_iptv_url: o.painel_iptv_url, marca: o.marca, contato_whatsapp: o.contato_whatsapp, preco_mes: num(o.preco_mes), precos_ano, descontos, apps: o.apps.split('\n').map((x) => x.trim()).filter(Boolean), mensagem: o.mensagem, indicacao_meses: Number(o.indicacao_meses), vitrine: o.vitrine.split('\n').map((x) => x.trim()).filter(Boolean), mostrar_adulto: fc.mostrar_adulto.checked, pix: { chave: o.pix_chave.trim(), nome: o.pix_nome, cidade: o.pix_cidade } });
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
        <li><i>4</i><div><b>Teste</b><span><button class="bt peq" id="tst">🔔 Enviar aviso de teste</button> Se não descer na tela: no Android, Configurações › Apps › ntfy › Notificações: deixe ligadas e tire o ntfy da economia de bateria.</span></div></li>
      </ol>
      <details class="fl-aparelho" style="background:rgba(255,181,71,.10);border-color:rgba(255,181,71,.35)"><summary><b>📳 Chega, mas não vibra e não aparece na tela?</b></summary>
        <span class="sub">Quem decide isso é o Android, não o site. Faça 1 vez:<br>1) Quando chegar um aviso, <b>segure o dedo em cima dele</b> (na barra de notificações).<br>2) Escolha <b>Alertar</b> (ou <b>Padrão</b> / <b>Prioridade</b>), não "Silencioso".<br>3) Toque na <b>engrenagem ⚙</b> e ligue <b>Mostrar como pop-up</b> (ou "Pop-up na tela"), <b>Som</b> e <b>Vibração</b>.<br>4) Para tocar <b>alto</b>: na mesma tela, toque em <b>Som</b> e escolha um toque forte (pode ser o mesmo do despertador).<br>5) Confira se o celular não está no <b>Não perturbe</b> e se o volume de notificação está alto.<br>💡 Com o painel aberto na tela, ele mesmo toca um alarme alto quando chega aviso.<br>Depois toque em "Enviar aviso de teste" de novo.</span></details>
      ${P.pushPossivel() ? `<div class="fl-aparelho" id="aparelho"><b>📲 Ou sem app nenhum: avisos neste aparelho</b><span class="sub">O próprio painel manda a notificação neste celular/tablet (Android ou computador). Funciona junto com o ntfy ou no lugar dele.</span><div><button class="bt verde peq" id="ap-lig">🔔 Ligar avisos neste aparelho</button> <span class="sub" id="ap-st"></span></div></div>` : (P.ehApp() ? `<p class="sub" style="margin-top:10px">💡 Abra o painel pelo site (pata-lar-painel.pages.dev) para também poder receber avisos sem o app ntfy.</p>` : '')}</section>
      <section class="fl-bloco"><h3 class="fl-h">O que avisar</h3><label class="interruptor"><span><b>Avisos ligados</b></span><input type="checkbox" class="chave" id="lig" ${cc.ligado ? 'checked' : ''}></label>
        <div class="fl-cats">${Object.entries(cc.nomes).map(([k, t]) => `<label class="fl-check"><input type="checkbox" data-cat="${k}" ${cc.cats[k] !== false ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>
        <p class="sub">🔒 O canal funciona como uma senha: não mande para ninguém. Os avisos levam só o primeiro nome do cliente e o que aconteceu (nada de senha, telefone ou dados de pagamento). Os da Flow chegam como urgentes.</p><div class="msg" id="am"></div></section>`;
      const ger = el.querySelector('#ger'); if (ger) ger.onclick = async () => { if (cc.topico && !(await P.confirmar('Gerar outro canal? O antigo para de receber e você precisa assinar o novo no ntfy.', 'Gerar outro'))) return; const r = await P.api('POST', '/admin/avisos-celular/gerar'); cc.topico = r.topico; desenha(cc); };
      const cpc = el.querySelector('#cpc'); if (cpc) cpc.onclick = () => copiar(cc.topico, 'Canal copiado! Cole no ntfy.');
      const tst = el.querySelector('#tst'); if (tst) tst.onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { const r = await P.api('POST', '/admin/avisos-celular/teste'); msg(el.querySelector('#am'), '🔔 Enviado! Olhe a tela do celular. ' + (r.detalhe || ''), true); } catch (x) { msg(el.querySelector('#am'), x.message); } b.disabled = !cc.topico && !P._pushLigado; };
      const apl = el.querySelector('#ap-lig'), aps = el.querySelector('#ap-st');
      if (apl) { P.pushEstado().then((on) => { P._pushLigado = on; if (on) { apl.textContent = '✅ Ligado neste aparelho'; aps.textContent = 'Toque de novo para reativar.'; if (tst) tst.disabled = false; } });
        apl.onclick = async () => { apl.disabled = true; aps.textContent = 'Ligando…'; try { await P.ligarPushAparelho(); P._pushLigado = true; apl.textContent = '✅ Ligado neste aparelho'; aps.textContent = 'Pronto! Toque em "Enviar aviso de teste".'; if (tst) tst.disabled = false; } catch (x) { aps.textContent = x.message; } apl.disabled = false; }; }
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
