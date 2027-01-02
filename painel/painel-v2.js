// Painel v2: lojinha, patinhas, lembretes no Início, ajuda em cada tela, tema escuro e animações.
(function () {
  'use strict';
  const { $, esc } = P;
  const msg = (el, t, ok) => { if (!el) return; el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; };
  const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.ICO.loja = ic('<path d="M4 9h16l-1 11H5z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/>');
  P.ICO.pata = ic('<circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="6" r="1.8"/><circle cx="15" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M8 17c0-3 2-5 4.5-5S17 14 17 17c0 2-2 2.5-4.5 2.5S8 19 8 17z"/>');
  P.ICO.qr = ic('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2"/>');
  P.ICO.ajuda = ic('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.1-2.5 3.6M12 17v.01"/>');

  // menu: lojinha e patinhas logo depois de Conversas
  const iConv = P.MENU.findIndex((m) => m.k === 'conversas');
  const iCfg = P.MENU.findIndex((m) => m.k === 'config'); P.MENU.splice(iCfg, 0, { k: 'qrcode', n: 'QR code do site', i: 'qr', cor: '#E6F4D8' });
  P.MENU.splice(iConv + 1, 0, { k: 'loja', n: 'Lojinha', i: 'loja', cor: '#FFD9B8', bol: 'loja' }, { k: 'patinhas', n: 'Patinhas', i: 'pata', cor: '#FFE9B3' });

  // ------------------------------------------------ tema escuro e animações do painel (fica no aparelho)
  const ler = (k, p) => { try { const v = localStorage.getItem(k); return v == null ? p : v; } catch (e) { return p; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  P.temaEscuro = () => ler('pet_adm_tema', 'escuro') === 'escuro';   // (v4.9) escuro estilo cinema é o padrão; quem escolheu o claro continua no claro
  P.animPainel = () => ler('pet_adm_anim', '1') === '1' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const aplicarAparencia = () => { const h = document.documentElement; h.dataset.tema = P.temaEscuro() ? 'escuro' : ''; h.classList.toggle('sem-anim', !P.animPainel());
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', P.temaEscuro() ? '#120C08' : '#24160E'); };
  P.mudarTema = (on) => { gravar('pet_adm_tema', on ? 'escuro' : ''); aplicarAparencia(); P.toast(on ? 'Tema escuro ligado 🌙' : 'Tema claro ☀️'); };
  P.mudarAnim = (on) => { gravar('pet_adm_anim', on ? '1' : '0'); aplicarAparencia(); };
  aplicarAparencia();
  // guarda o nome da marca para a abertura do app mostrar (troca sozinho quando você muda o nome no painel)
  try { fetch(P.api_base() + '/publico/site').then((r) => r.json()).then((j) => { const n = j && j.site && j.site.marca && j.site.marca.nome; if (n) localStorage.setItem('pet_marca_nome', n); }).catch(() => {}); } catch (e) {}

  // números que contam até o valor (KPIs)
  P.contar = (raiz) => {
    if (!P.animPainel()) return;
    P.$$('[data-contar]', raiz).forEach((elx) => {
      const alvo = Number(elx.dataset.contar) || 0; const fmt = elx.dataset.fmt; if (!alvo) return; const t0 = performance.now(); const dur = 900;
      const pinta = (v) => { elx.textContent = fmt === 'brl' ? P.brl0(v) : Math.round(v).toLocaleString('pt-BR'); };
      const passo = (t) => { const k = Math.min(1, (t - t0) / dur); pinta(alvo * (1 - Math.pow(1 - k, 3))); if (k < 1 && elx.isConnected) requestAnimationFrame(passo); else pinta(alvo); };
      pinta(0); requestAnimationFrame(passo);
    });
  };

  // ------------------------------------------------ ajuda: botão "?" na barra explica a tela aberta
  const AJUDA = {
    inicio: ['Início', 'O resumo do dia: visitas de hoje, dinheiro do mês, clientes e o que precisa da sua atenção (comprovantes, pedidos da lojinha, vacinas e aniversários chegando). Toque em qualquer número para abrir a tela dele.', ['Ligue "Em serviço" quando sair para as visitas: você aparece no mapa ao vivo.', 'O sino no alto mostra tudo que está pendente.']],
    agenda: ['Agenda', 'Todas as visitas do dia escolhido. Toque numa visita para ver endereço, pets, chave da casa e para fazer o check-in ("Cheguei") e o relatório.', ['O cliente recebe aviso na hora do check-in e do relatório.', 'O checklist (água, comida, caixinha…) aparece no relatório e dá para mudar em Planos e preços.']],
    clientes: ['Clientes', 'Fichas completas: pets, vacinas, dados, cuidados, visitas, pagamentos, patinhas e senha. Use a busca para achar rápido.', ['Na aba Dados fica o contato de emergência e quem indicou o cliente.']],
    mapa: ['Mapa ao vivo', 'Onde estão os clientes, as visitas de hoje e quem da equipe está em serviço agora.', ['Se um cliente não aparece, abra a ficha e toque em "Achar no mapa".']],
    financeiro: ['Financeiro', 'Pagamentos por Pix: confira os comprovantes e confirme. Quando confirma, o cuidado começa (ou o pedido da lojinha vai para separar).', ['Pagamento confirmado dá patinhas ao cliente e o bônus de indicação na primeira compra.']],
    contratos: ['Contratos', 'Cada cuidado contratado: plano, dias, valor e situação. Dá para pausar, cancelar ou montar um novo (inclusive Só passeio).', []],
    conversas: ['Conversas', 'O chat com os clientes que acontece dentro do site.', []],
    loja: ['Lojinha', 'Sua loja dentro do site. Cadastre produtos com foto, preço e estoque; os pedidos chegam aqui com Pix. Em Ajustes você liga ou desliga a lojinha do site a qualquer hora.', ['Pedido pago → "Separar" → "Entregue". O cliente é avisado em cada passo.', 'Produto que já foi vendido não some do histórico: ele só é desligado.', 'Cupons valem na lojinha, nos cuidados ou nos dois.']],
    patinhas: ['Patinhas', 'Pontos de carinho: o cliente ganha patinhas em todo pagamento confirmado. Patinha não é dinheiro e nunca volta como dinheiro: só vira desconto bônus na lojinha, até o teto que você definir. Quanto mais pedidos pagos nos últimos 12 meses, maior o nível e mais patinhas ele ganha.', ['Teto de uso: as patinhas cobrem no máximo a % que você escolher do pedido (até 50%), então você sempre recebe o resto no Pix.', 'Produto com margem baixa? Desligue "Aceita patinhas" nele.', 'Você pode dar ou tirar patinhas na ficha do cliente.']],
    avisos: ['Avisos', 'Mande uma notificação para todos os clientes ou só para quem tem cuidado ativo.', []],
    planos: ['Preços', 'Preço por pet e por hora (cão e gato), planos pela quantidade de pets, saída com o cão, Só passeio, extras (itens nossos, banho), datas festivas e o checklist. Tudo aparece no site na hora.', ['O valor do site é sempre calculado pelo servidor: não tem como o cliente mudar o preço.']],
    bairros: ['Bairros', 'Ligue os distritos de São Paulo que vocês atendem. Fora deles o cliente entra na lista de espera.', []],
    site: ['Editar o site', 'Tudo que aparece no site: nome, logo, cores, tema, animações, textos, frases, a página Quem somos com a foto de vocês, perguntas e quais partes aparecem.', ['As bios de cães e gatos de cada pessoa ficam em Equipe.', 'Depois de mudar, toque em "Salvar o site" no fim da tela.']],
    pedidos: ['Pedidos', 'Todo pedido do site chega aqui primeiro, na caixa de quem vai cuidar (cão → TuTu, gato → Carina, como você definir). Confira a agenda e aceite: só então o cliente recebe o Pix e vê quem vai.', ['"Passar para…" manda o pedido para a caixa do outro perfil.', 'Recusou? O cliente é avisado com o motivo que você escrever.']],
    escala: ['Escala', 'Como num cinema: o cliente escolhe o dia no site e vê só os horários livres de quem vai cuidar, ao vivo. Aqui você fecha um horário ou o dia inteiro com um toque, e define o horário de trabalho da semana.', ['Cada perfil tem a sua escala: troque o perfil no topo.', 'Em "Todos", o que você fechar vale para a equipe inteira.', 'Pedido esperando resposta já segura o horário, para ninguém pegar o mesmo.']],
    letreiro: ['Letreiro do site', 'As frases que passam na faixa lá em cima do site. Escreva, apague, troque a ordem: salvou, o site muda na hora.', []],
    equipe: ['Perfis e equipe', 'Perfis para usar neste mesmo painel (TuTu, Carina) e quem aparece no site. Cada pessoa tem foto, cor, frase e bio de cães e/ou gatos.', ['Cuida de "Gatos" → aparece só para quem tem gato. "Cães e gatos" → aparece para todos.']],
    senhas: ['Senhas', 'Gere ou escolha senha nova para cliente ou equipe. A senha que a pessoa escolheu ninguém consegue ver.', []],
    avaliacoes: ['Avaliações e diário', 'Avaliações dos tutores (cuidado e app), reações e comentários do diário. Escolha o que vai para o Mural dos Tutores no site.', []],
    espera: ['Lista de espera', 'Gente de bairros que ainda não atendem. Ligou o bairro? Avise pelo WhatsApp.', []],
    auditoria: ['Auditoria', 'Registro de tudo que foi feito no painel e no site. Não pode ser apagado.', []],
    qrcode: ['QR code do site', 'O QR code que leva as pessoas ao site, pronto para panfleto, cartão, adesivo e Instagram. Ele aponta para o ENDEREÇO do site; trocar o nome da marca não muda o QR. Se um dia vocês tiverem domínio próprio, troque o endereço aqui e o QR muda junto.', ['Imprima com pelo menos 3 cm de lado.', 'Antes de imprimir muitos, teste com a câmera de dois celulares.', 'Para a gráfica, mande o cartão (SVG): não perde qualidade em nenhum tamanho.']],
    config: ['Configurações', 'Pix para receber, manutenção do site, seu perfil, senha, tema escuro do painel e o endereço do servidor.', []]
  };
  P.abrirAjuda = (k) => {
    const a = AJUDA[k] || AJUDA.inicio;
    P.folha('Como funciona: ' + a[0], `<p style="margin:0 0 12px;font-size:16px;line-height:1.55">${esc(a[1])}</p>${a[2].length ? `<div class="dicas">${a[2].map((t) => `<div class="dica-p"><span>${Ilustra.pata}</span><p>${esc(t)}</p></div>`).join('')}</div>` : ''}
      <button class="bt claro cheio" style="margin-top:14px" data-guia>📖 Ver o guia rápido do painel</button>`).addEventListener('click', (ev) => { if (ev.target.closest('[data-guia]')) { history.back(); setTimeout(P.abrirGuia, 300); } });
  };
  P.abrirGuia = () => {
    const passos = [['🐾', 'Comece pelo perfil', 'Configurações → Meu perfil: seu nome e foto. Em Equipe, a Carina (Gatos) e você (Cães e gatos) com as bios.'],
      ['💠', 'Cadastre o Pix', 'Configurações → Pix. Sem isso o cliente não consegue pagar.'], ['📍', 'Ligue os bairros', 'Bairros: ligue onde vocês atendem.'],
      ['🏷️', 'Confira os preços', 'Planos e preços: visita de cão e de gato, planos, Só passeio e o checklist.'], ['🎨', 'Deixe o site com a cara de vocês', 'Editar o site: tema, animações, Quem somos com a foto do casal, frases.'],
      ['🛍️', 'Lojinha (quando quiser)', 'Cadastre produtos e ligue a lojinha em Lojinha → Ajustes.'], ['📸', 'No dia a dia', 'Agenda → visita → Cheguei → relatório com fotos e checklist. O cliente acompanha tudo.']];
    P.folha('Guia rápido', `<ol class="guia">${passos.map(([i, t, d]) => `<li><span>${i}</span><div><b>${esc(t)}</b><p>${esc(d)}</p></div></li>`).join('')}</ol>`);
  };
  // coloca o "?" na barra ao montar a moldura
  const montarOrig = P.montarMoldura;
  P.montarMoldura = function () {
    montarOrig(); const b = document.createElement('button'); b.className = 'ico-bt'; b.id = 'bt-ajuda'; b.setAttribute('aria-label', 'Ajuda desta tela'); b.innerHTML = P.ICO.ajuda;
    $('#bt-atualizar').before(b); b.onclick = () => P.abrirAjuda((location.hash.slice(2).split('/')[0]) || 'inicio');
  };

  // ------------------------------------------------ Início: lembretes (vacinas, aniversários, lojinha) e números contando
  P.extrasInicio = async (el, d, cfg) => {
    P.$$('.kpi b', el).forEach((b) => { const t = b.textContent.trim(); if (/^R\$\s?[\d.]+$/.test(t)) { b.dataset.contar = t.replace(/\D/g, ''); b.dataset.fmt = 'brl'; } else if (/^\d+$/.test(t)) b.dataset.contar = t; });
    P.contar(el);
    let lem = { vacinas: [], aniversarios: [] }, loja = null;
    try { [lem, loja] = await Promise.all([P.api('GET', '/admin/lembretes'), P.api('GET', '/admin/loja/resumo')]); } catch (e) { return; }
    if (!el.isConnected) return;
    const hoje = P.hoje(); const blocos = [];
    if (cfg.loja && cfg.loja.visivel && loja) blocos.push(`<button class="kpi" data-ir="loja" style="background:#FFF0E3;border-color:#FFD2AE"><i>🛍️</i><b data-contar="${loja.para_separar}">${loja.para_separar}</b><span>Pedidos para separar${loja.aguardando ? ` · ${loja.aguardando} aguardando Pix` : ''} · ${P.brl0(loja.vendido_mes)} no mês</span></button>`);
    const vac = lem.vacinas.map((v) => `<button class="item" data-cliente="${v.cliente_id}"><span class="ava peq" style="background:${v.especie === 'gato' ? '#E6DDFF' : '#FFC94A'}">${P.fotoPet({ foto: v.foto, especie: v.especie, nome: v.pet })}</span><span class="meio"><b>${esc(v.pet)} · ${esc(v.nome)}</b><small>${esc(v.cliente)} · ${v.proxima < hoje ? 'venceu em' : 'vence'} ${P.dataBR(v.proxima)}</small></span><span class="etq ${v.proxima < hoje ? 'bloqueado' : 'pendente'}">💉</span></button>`).join('');
    const ani = lem.aniversarios.map((a) => `<button class="item" data-cliente="${a.cliente_id}"><span class="ava peq" style="background:${a.especie === 'gato' ? '#E6DDFF' : '#FFC94A'}">${P.fotoPet(a)}</span><span class="meio"><b>${esc(a.nome)} faz aniversário ${a.faltam === 0 ? 'HOJE 🎉' : a.faltam === 1 ? 'amanhã' : `em ${a.faltam} dias`}</b><small>${esc(a.cliente)} · ${esc(a.dia)}</small></span>${a.faltam === 0 ? '<span class="etq ok">🎂</span>' : ''}</button>`).join('');
    const html = (blocos.length ? `<div class="kpis" style="margin-top:12px">${blocos.join('')}</div>` : '')
      + (vac || ani ? `<div class="cartao" style="margin-top:12px"><h2>Lembretes 💛</h2><p class="sub" style="margin:-6px 0 8px">O cliente recebe aviso sozinho; aqui é para você mandar um carinho também.</p>${ani ? `<h3 style="margin:4px 0">🎂 Aniversários</h3><div class="lista">${ani}</div>` : ''}${vac ? `<h3 style="margin:10px 0 4px">💉 Vacinas</h3><div class="lista">${vac}</div>` : ''}</div>` : '');
    if (!html) return;
    const kp = el.querySelector('.kpis'); if (kp) kp.insertAdjacentHTML('afterend', `<div id="extras-inicio">${html}</div>`); P.contar($('#extras-inicio'));
  };

  // ------------------------------------------------ QR CODE DO SITE (fixo no painel; sempre o endereço atual)
  P.telas.qrcode = async (el) => {
    const cfg = await P.api('GET', '/admin/config'); const G = cfg.geral; const url = G.site_url || 'https://toca-pet.pages.dev'; const base = P.api_base(); const t = Date.now();
    el.innerHTML = `<div class="titulo-tela"><h2>QR code do site</h2></div>
      <div class="cartao qr-cartao"><div class="qr-img"><img src="${base}/publico/qrcode-cartao.svg?t=${t}" alt="QR code do site para panfleto"></div>
        <div class="grade"><p class="sub" style="margin:0">Leva para <b>${esc(url)}</b>. Quem escaneia cai direto no site dos clientes.</p>
          <a class="bt laranja cheio" href="${base}/publico/qrcode-cartao.svg?t=${t}" target="_blank" rel="noopener">🖨️ Abrir o cartão para panfleto</a>
          <a class="bt claro cheio" href="${base}/publico/qrcode.png?tam=2000&t=${t}" target="_blank" rel="noopener">⬇️ Abrir só o QR (imagem grande)</a>
          <div class="linha-bts"><button class="bt peq claro" id="qr-copiar">Copiar o link do site</button>${navigator.share ? '<button class="bt peq claro" id="qr-partilhar">Compartilhar</button>' : ''}<a class="bt peq claro" href="${esc(url)}" target="_blank" rel="noopener">Abrir o site</a></div>
          <p class="sub" style="margin:0">Abriu no navegador? Segure o dedo na imagem e toque em <b>Baixar imagem</b>.</p></div></div>
      <form class="cartao grade" id="fqr"><h2>Endereço do site</h2><p class="sub" style="margin:-6px 0 0">Só mude se o endereço do site mudar (por exemplo, quando comprarem um domínio próprio). O QR code novo sai na hora; os panfletos já impressos continuam levando ao endereço antigo.</p>
        <label class="campo"><span>Endereço (começa com https://)</span><input type="url" name="site_url" value="${esc(url)}" required></label><div class="msg" id="fqr-msg"></div><button class="bt laranja">Salvar endereço</button></form>`;
    $('#qr-copiar').onclick = async () => { try { await navigator.clipboard.writeText(url); P.toast('Link copiado!'); } catch (e) { prompt('Copie o link:', url); } };
    const sh = $('#qr-partilhar'); if (sh) sh.onclick = () => navigator.share({ title: 'Nosso site', url }).catch(() => {});
    $('#fqr').onsubmit = async (ev) => { ev.preventDefault(); const u = ev.target.site_url.value.trim();
      try { await P.api('PUT', '/admin/config/geral', Object.assign({}, G, { site_url: u })); P.toast('Endereço salvo. QR code atualizado ✅'); P.telas.qrcode(el); } catch (e) { msg($('#fqr-msg'), e.message); } };
  };
  P.telas.qrcode.titulo = 'QR code do site';

  // ------------------------------------------------ LOJINHA
  const ST_PED = { aguardando_pagamento: 'Aguardando Pix', pago: 'Pago · separar', separando: 'Separando', entregue: 'Entregue', cancelado: 'Cancelado' };
  const ENTREGA = { na_visita: 'Na próxima visita', retirar: 'Retirar', endereco: 'Entrega no endereço' };
  let abaLoja = 'pedidos';
  P.telas.loja = async (el, partes) => {
    if (partes && partes[0]) abaLoja = partes[0];
    const [cfg, resumo] = await Promise.all([P.api('GET', '/admin/config'), P.api('GET', '/admin/loja/resumo')]); const L = cfg.loja; if (!el.isConnected) return;
    el.innerHTML = `<div class="titulo-tela"><h2>Lojinha</h2><label class="interruptor loja-chave"><span><b>${L.visivel ? 'No ar' : 'Desligada'}</b></span><input type="checkbox" class="chave" id="loja-on" ${L.visivel ? 'checked' : ''} aria-label="Lojinha no site"></label></div>
      ${L.visivel ? '' : '<div class="lembrete"><span>A lojinha está desligada: o site não mostra nada dela. Cadastre os produtos e ligue quando quiser.</span></div>'}
      <div class="kpis"><button class="kpi mel" data-aba-loja="pedidos"><i>📦</i><b data-contar="${resumo.para_separar}">${resumo.para_separar}</b><span>Para separar</span></button><button class="kpi menta"><i>💰</i><b data-contar="${Math.round(resumo.vendido_mes)}" data-fmt="brl">${P.brl0(resumo.vendido_mes)}</b><span>Vendido no mês</span></button>
        <button class="kpi lilas" data-aba-loja="produtos"><i>🛍️</i><b data-contar="${resumo.produtos}">${resumo.produtos}</b><span>Produtos no ar</span></button><button class="kpi ${resumo.estoque_baixo ? 'rosa' : 'ceu'}" data-aba-loja="produtos"><i>📉</i><b>${resumo.estoque_baixo}</b><span>Estoque baixo (≤ 2)</span></button>${resumo.comprar_fornecedor ? `<button class="kpi laranja" data-aba-loja="pedidos"><i>🛒</i><b>${resumo.comprar_fornecedor}</b><span>Comprar no fornecedor</span></button>` : ''}${resumo.lucro_mes ? `<button class="kpi menta"><i>📈</i><b>${P.brl0(resumo.lucro_mes)}</b><span>Lucro do mês</span></button>` : ''}</div>
      <div class="abas" role="tablist">${[['pedidos', 'Pedidos'], ['produtos', 'Produtos'], ['cupons', 'Cupons'], ['ajustes', 'Ajustes']].map(([k, n]) => `<button role="tab" data-aba-loja="${k}" aria-selected="${k === abaLoja}">${n}</button>`).join('')}</div><div id="loja-corpo"></div>`;
    P.contar(el);
    const corpo = el.querySelector('#loja-corpo'); if (!corpo || !el.isConnected) return; const recarregar = () => { if (el.isConnected) P.telas.loja(el).catch(() => {}); };
    const abrir = () => { corpo.onclick = null; corpo.onchange = null; ({ pedidos: lojaPedidos, produtos: lojaProdutos, cupons: lojaCupons, ajustes: lojaAjustes }[abaLoja] || lojaPedidos)(corpo, cfg, recarregar); };
    abrir();
    el.onclick = (ev) => { const b = ev.target.closest('[data-aba-loja]'); if (!b) return; abaLoja = b.dataset.abaLoja; P.$$('.abas [data-aba-loja]', el).forEach((x) => x.setAttribute('aria-selected', x.dataset.abaLoja === abaLoja)); abrir(); };
    $('#loja-on').onchange = async (ev) => { const on = ev.target.checked; try { await P.api('PUT', '/admin/config/loja', Object.assign({}, L, { visivel: on })); P.toast(on ? 'Lojinha no ar! 🛍️' : 'Lojinha desligada do site.'); recarregar(); } catch (e) { ev.target.checked = !on; P.toast(e.message); } };
  };
  P.telas.loja.titulo = 'Lojinha';

  async function lojaPedidos(el, cfg, recarregar) {
    let filtro = ''; const l = await P.api('GET', '/admin/loja/pedidos');
    const desenhar = () => {
      const vis = l.filter((p) => !filtro || p.status === filtro);
      el.innerHTML = `<div class="chips" style="margin-bottom:10px">${[['', 'Todos'], ['pago', 'Para separar'], ['separando', 'Separando'], ['aguardando_pagamento', 'Aguardando Pix'], ['entregue', 'Entregues'], ['cancelado', 'Cancelados']].map(([k, n]) => `<label class="chip"><input type="radio" name="fped" value="${k}" ${k === filtro ? 'checked' : ''}><span>${n} ${k ? `(${l.filter((p) => p.status === k).length})` : ''}</span></label>`).join('')}</div>
        ${vis.length ? vis.map((p, i) => `<div class="cartao pedido entra" style="animation-delay:${Math.min(i, 8) * 40}ms"><div class="ficha-topo">${P.ava(p.cliente, p.cliente_foto, 'peq')}<div style="flex:1;min-width:0"><b>#${p.id} · ${esc(p.cliente)}</b><div class="sub">${P.quando(p.criado_em)} · ${esc(ENTREGA[p.entrega] || p.entrega)}${p.bairro ? ' · ' + esc(p.bairro) : ''}</div></div><span class="etq ${p.status}">${ST_PED[p.status] || p.status}</span></div>
          <div class="itens-ped">${(p.itens || []).map((x) => `<div>${x.foto ? `<img src="${P.img(x.foto)}" alt="">` : '<span>🛍️</span>'}<b>${x.qtd}×</b> ${esc(x.nome)}<small>${P.brl(x.preco * x.qtd)}</small></div>`).join('')}</div>
          <div class="total-ped">${Number(p.desconto) ? `<small>Desconto ${esc(p.cupom || '')}: -${P.brl(p.desconto)}</small>` : ''}${Number(p.cashback_usado) ? `<small>🐾 Patinhas: -${P.brl(p.cashback_usado)}</small>` : ''}${Number(p.taxa) ? `<small>Entrega: ${P.brl(p.taxa)}</small>` : ''}<b>${P.brl(p.total)}</b></div>
          ${p.obs ? `<p class="sub" style="margin:6px 0 0">💬 ${esc(p.obs)}</p>` : ''}
          ${fornecedorBox(p)}
          <div class="linha-bts" style="margin-top:10px">${p.status === 'aguardando_pagamento' && p.pagamento_id ? `<button class="bt peq verde" data-pag-ped="${p.pagamento_id}">${p.pagamento_status === 'em_analise' ? 'Conferir comprovante' : 'Confirmar Pix'}</button>` : ''}
            ${p.status === 'pago' ? `<button class="bt peq laranja" data-st-ped="separando" data-ped="${p.id}">📦 Separar</button>` : ''}${['pago', 'separando'].includes(p.status) ? `<button class="bt peq verde" data-st-ped="entregue" data-ped="${p.id}">✅ Entregue</button>` : ''}
            ${p.telefone ? `<a class="bt peq claro" href="${P.zap(p.telefone, `Olá, ${(p.cliente || '').split(' ')[0]}! Sobre o seu pedido #${p.id} da lojinha 🛍️`)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
            ${!['entregue', 'cancelado'].includes(p.status) ? `<button class="bt peq perigo" data-st-ped="cancelado" data-ped="${p.id}">Cancelar</button>` : ''}</div></div>`).join('') : P.vazio(l.length ? 'Nada neste filtro.' : 'Os pedidos da lojinha aparecem aqui. 🛍️')}`;
    };
    desenhar();
    el.onchange = (ev) => { if (ev.target.name === 'fped') { filtro = ev.target.value; desenhar(); } };
    el.onclick = async (ev) => {
      if (await P.fornecedorAcoes(ev, recarregar)) return;
      const b = ev.target.closest('[data-st-ped]');
      if (b) { const st = b.dataset.stPed; if (st === 'cancelado' && !(await P.confirmar('Cancelar este pedido? O estoque volta para a loja.', 'Cancelar pedido', true))) return;
        b.disabled = true; try { await P.api('PUT', '/admin/loja/pedidos/' + b.dataset.ped, { status: st }); P.toast({ separando: 'Separando! O cliente foi avisado. 📦', entregue: 'Entregue! 🎉', cancelado: 'Pedido cancelado.' }[st]); P.contadores(); recarregar(); } catch (e) { P.toast(e.message); b.disabled = false; } return; }
      const pg = ev.target.closest('[data-pag-ped]');
      if (pg) { try { const lista = await P.api('GET', '/admin/pagamentos'); const p = (lista || []).find((x) => String(x.id) === pg.dataset.pagPed); if (p) P.abrirPagamento(p, { telefone: p.telefone }, recarregar); else location.hash = '#/financeiro'; } catch (e) { location.hash = '#/financeiro'; } }
    };
  }

  async function lojaProdutos(el, cfg, recarregar) {
    const l = await P.api('GET', '/admin/loja/produtos'); const L = cfg.loja; let q = '';
    const desenhar = () => {
      const vis = l.filter((p) => !q || (p.nome + ' ' + (p.categoria || '')).toLowerCase().includes(q));
      el.innerHTML = `<div class="linha-bts" style="margin-bottom:10px"><div class="busca" style="flex:1;margin:0">${P.ICO.lupa}<input type="search" id="bp" placeholder="Buscar produto" value="${esc(q)}"></div><button class="bt laranja" id="novo-prod">+ Produto</button></div>
        ${vis.length ? `<div class="prods">${vis.map((p, i) => `<button class="prod-card entra ${p.ativo ? '' : 'off'}" data-prod="${p.id}" style="animation-delay:${Math.min(i, 10) * 35}ms"><div class="prod-foto">${(p.fotos || [])[0] ? `<img src="${P.img(p.fotos[0])}" alt="" loading="lazy">` : '🛍️'}${p.selo ? `<i class="selo">${esc(p.selo)}</i>` : ''}${p.destaque ? '<i class="estrela">★</i>' : ''}</div>
          <b>${esc(p.nome)}</b><span class="preco">${p.preco_de ? `<s>${P.brl(p.preco_de)}</s> ` : ''}${P.brl(p.preco)}</span><small>${esc(p.categoria || 'Sem categoria')} · ${{ cao: '🐶', gato: '🐱', ambos: '🐶🐱' }[p.especie] || ''} · ${p.estoque == null ? 'estoque livre' : p.estoque + ' em estoque'}${p.vendidos ? ' · ' + p.vendidos + ' vendidos' : ''}</small>${p.ativo ? '' : '<span class="etq">Desligado</span>'}</button>`).join('')}</div>` : P.vazio(l.length ? 'Nada encontrado.' : 'Cadastre o primeiro produto: foto, preço e pronto.')}`;
      const bp = $('#bp'); bp.oninput = (ev) => { q = ev.target.value.trim().toLowerCase(); const pos = ev.target.selectionStart; desenhar(); const n = $('#bp'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} };
    };
    desenhar();
    el.onclick = (ev) => { if (ev.target.closest('#novo-prod')) return editarProduto({ ativo: true, especie: 'ambos', fotos: [] }, L, recarregar); const b = ev.target.closest('[data-prod]'); if (b) editarProduto(l.find((p) => String(p.id) === b.dataset.prod), L, recarregar); };
  }
  const FORN = { shopee: 'Shopee', mercadolivre: 'Mercado Livre', amazon: 'Amazon', aliexpress: 'AliExpress', magalu: 'Magalu', shein: 'Shein', temu: 'Temu', outro: 'fornecedor' };
  const FST = { comprar: '🛒 Falta comprar', comprado: '📦 Comprado, a caminho', chegou: '✅ Chegou' };
  function fornecedorBox(p) {
    const its = (p.itens || []).filter((x) => x.fornecedor_link); if (!its.length || ['cancelado', 'aguardando_pagamento'].includes(p.status)) return Number(p.lucro) ? `<p class="sub" style="margin:6px 0 0">Lucro: <b>${P.brl(p.lucro)}</b></p>` : '';
    const st = p.fornecedor_status || 'comprar';
    return `<div class="forn-box"><div class="forn-topo"><b>${FST[st] || st}</b>${p.lucro != null ? `<span>Lucro ${P.brl(p.lucro)}</span>` : ''}</div>
      <div class="linha-bts">${its.map((x) => `<a class="bt peq laranja" href="${esc(x.fornecedor_link)}" target="_blank" rel="noopener">🛒 Comprar ${x.qtd}× na ${esc(FORN[x.fornecedor] || 'loja')}</a>`).join('')}</div>
      <div class="chips" style="margin-top:8px">${Object.entries(FST).map(([k, n]) => `<button type="button" class="chip" data-forn="${k}" data-ped="${p.id}"><span style="${k === st ? 'background:var(--escuro);color:#FFF4E6' : ''}">${n}</span></button>`).join('')}</div>
      <label class="campo" style="margin-top:6px"><span>Rastreio do fornecedor</span><div style="display:flex;gap:6px"><input type="text" maxlength="80" value="${esc(p.fornecedor_rastreio || '')}" data-rastreio="${p.id}"><button type="button" class="bt peq claro" data-salvar-rastreio="${p.id}">Salvar</button></div></label></div>`;
  }
  P.fornecedorAcoes = async (ev, recarregar) => {
    const b = ev.target.closest('[data-forn]'); const r = ev.target.closest('[data-salvar-rastreio]'); if (!b && !r) return false;
    try { if (b) await P.api('PUT', '/admin/loja/pedidos/' + b.dataset.ped, { fornecedor_status: b.dataset.forn });
      else await P.api('PUT', '/admin/loja/pedidos/' + r.dataset.salvarRastreio, { fornecedor_rastreio: document.querySelector(`[data-rastreio="${r.dataset.salvarRastreio}"]`).value });
      P.toast('Salvo ✅'); recarregar && recarregar(); } catch (e) { P.toast(e.message); } return true;
  };
  function editarProduto(p, L, depois) {
    const fotos = (p.fotos || []).slice(); const cats = L.categorias || [];
    const f = P.folha(p.id ? 'Editar produto' : 'Novo produto', `<form class="grade" id="fprod">
      <div class="campo"><span>Fotos (a primeira é a capa · até 6)</span><div class="fotos-up" id="pf">${fotos.map((id) => `<div class="f"><img src="${P.img(id)}" alt=""><button type="button" data-tirar="${id}" aria-label="Tirar foto">✕</button></div>`).join('')}<label class="add-foto">${P.ICO.camera}<span>Foto</span><input type="file" accept="image/*" multiple id="pf-arq"></label></div></div>
      <label class="campo"><span>Nome</span><input type="text" name="nome" maxlength="90" value="${esc(p.nome || '')}" required></label>
      <label class="campo"><span>Descrição</span><textarea name="descricao" placeholder="Ingredientes, tamanho, para que serve…">${esc(p.descricao || '')}</textarea></label>
      <div class="grade g2"><label class="campo"><span>Preço (R$)</span><input type="text" inputmode="decimal" name="preco" value="${p.preco != null ? esc(String(p.preco).replace('.', ',')) : ''}" required></label><label class="campo"><span>Preço "de" (riscado, opcional)</span><input type="text" inputmode="decimal" name="preco_de" value="${p.preco_de ? esc(String(p.preco_de).replace('.', ',')) : ''}"></label>
        <label class="campo"><span>Categoria</span><input type="text" name="categoria" list="cats" value="${esc(p.categoria || '')}"><datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label><label class="campo"><span>Para</span><select name="especie"><option value="ambos" ${p.especie === 'ambos' ? 'selected' : ''}>Cães e gatos</option><option value="cao" ${p.especie === 'cao' ? 'selected' : ''}>Cães</option><option value="gato" ${p.especie === 'gato' ? 'selected' : ''}>Gatos</option></select></label>
        <label class="campo"><span>Estoque (vazio = sem limite)</span><input type="number" min="0" name="estoque" value="${p.estoque == null ? '' : p.estoque}"></label><label class="campo"><span>Selo (opcional)</span><input type="text" name="selo" maxlength="24" value="${esc(p.selo || '')}" placeholder="Novo, Natural, Mais vendido…"></label>
        <label class="campo"><span>Ordem (menor aparece antes)</span><input type="number" name="ordem" value="${p.ordem || 0}"></label></div>
      <div class="cartao grade" style="background:var(--fundo);margin:0"><h3 style="margin:0">🛒 De onde vem (só você vê)</h3><p class="sub" style="margin:0">Compra na Shopee, Mercado Livre… e revende? Cole o link: no pedido aparece o botão para comprar.</p>
        <label class="campo"><span>Link do produto no fornecedor</span><input type="url" name="fornecedor_link" value="${esc(p.fornecedor_link || '')}" placeholder="https://shopee.com.br/…"></label>
        <div class="grade g3"><label class="campo"><span>Custo (R$)</span><input type="text" inputmode="decimal" name="custo" value="${p.custo != null ? esc(String(p.custo).replace('.', ',')) : ''}"></label><label class="campo"><span>Frete do fornecedor (R$)</span><input type="text" inputmode="decimal" name="frete_custo" value="${p.frete_custo != null ? esc(String(p.frete_custo).replace('.', ',')) : ''}"></label><label class="campo"><span>Chega em (dias)</span><input type="number" min="0" max="90" name="prazo_dias" value="${p.prazo_dias == null ? '' : p.prazo_dias}" placeholder="0 = pronta entrega"></label></div>
        <div id="margem" class="sub" style="font-weight:700"></div></div>
      <label class="interruptor"><span><b>⭐ Destaque</b><br><small class="sub">Aparece primeiro e na vitrine da página inicial.</small></span><input type="checkbox" class="chave" name="destaque" ${p.destaque ? 'checked' : ''}></label>
      <label class="interruptor"><span><b>🐾 Aceita patinhas</b><br><small class="sub">Desligue em produto de margem baixa: o cliente paga tudo no Pix.</small></span><input type="checkbox" class="chave" name="aceita_cashback" ${p.aceita_cashback !== false ? 'checked' : ''}></label>
      <label class="interruptor"><span><b>À venda</b><br><small class="sub">Desligado: some do site, mas fica no histórico.</small></span><input type="checkbox" class="chave" name="ativo" ${p.ativo !== false ? 'checked' : ''}></label>
      <div class="msg" id="fprod-msg"></div><div class="linha-bts"><button class="bt laranja">Salvar produto</button>${p.id ? '<button type="button" class="bt perigo" id="apagar-prod">Apagar</button>' : ''}</div></form>`, { aoFechar: depois });
    const box = f.querySelector('#pf');
    const nr = (v) => Number(String(v || '').replace(/\./g, '').replace(',', '.')) || 0;
    const margem = () => { const fm = f.querySelector('#fprod'); const pr = nr(fm.preco.value), cu = nr(fm.custo.value) + nr(fm.frete_custo.value); const m = f.querySelector('#margem');
      if (!cu) { m.textContent = ''; return; } const l = pr - cu; m.style.color = l > 0 ? 'var(--ok)' : 'var(--erro)';
      m.textContent = pr ? `Lucro por venda: ${P.brl(l)} (${Math.round(l / pr * 100)}%) · sugestão de preço com 40%: ${P.brl(Math.ceil(cu / 0.6))}` : `Sugestão de preço com 40% de margem: ${P.brl(Math.ceil(cu / 0.6))}`; };
    f.querySelector('#fprod').addEventListener('input', margem); margem();
    f.querySelector('#pf-arq').onchange = async (ev) => { const m = f.querySelector('#fprod-msg'); for (const arq of Array.from(ev.target.files).slice(0, 6 - fotos.length)) { m.className = 'msg'; m.textContent = 'Enviando foto…';
      try { const id = await P.enviarFoto(arq, { dono_tipo: 'site', tipo: 'loja' }); fotos.push(id); box.querySelector('.add-foto').insertAdjacentHTML('beforebegin', `<div class="f"><img src="${P.img(id)}" alt=""><button type="button" data-tirar="${id}" aria-label="Tirar foto">✕</button></div>`); m.textContent = ''; } catch (e) { msg(m, e.message); } } ev.target.value = ''; };
    box.onclick = (ev) => { const b = ev.target.closest('[data-tirar]'); if (!b) return; const i = fotos.indexOf(Number(b.dataset.tirar)); if (i >= 0) fotos.splice(i, 1); b.parentNode.remove(); };
    f.querySelector('#fprod').onsubmit = async (ev) => { ev.preventDefault(); const fm = ev.target; const c = Object.fromEntries(new FormData(fm).entries()); c.fotos = fotos; c.destaque = fm.destaque.checked; c.ativo = fm.ativo.checked; c.aceita_cashback = fm.aceita_cashback.checked;
      try { if (p.id) await P.api('PUT', '/admin/loja/produtos/' + p.id, c); else await P.api('POST', '/admin/loja/produtos', c); P.toast('Produto salvo! 🛍️'); f.fechar(); } catch (e) { msg(f.querySelector('#fprod-msg'), e.message); } };
    const ap = f.querySelector('#apagar-prod'); if (ap) ap.onclick = async () => { if (!(await P.confirmar(`Apagar "${p.nome}"? Se já foi vendido, ele só é desligado (o histórico fica).`, 'Apagar', true))) return;
      try { const r = await P.api('DELETE', '/admin/loja/produtos/' + p.id); P.toast(r.desligado ? 'Já tinha vendas: ficou desligado.' : 'Produto apagado.'); f.fechar(); } catch (e) { P.toast(e.message); } };
  }

  async function lojaCupons(el, cfg, recarregar) {
    const l = await P.api('GET', '/admin/cupons'); const ONDE = { tudo: 'Lojinha e cuidados', loja: 'Só lojinha', cuidado: 'Só cuidados' };
    el.innerHTML = `<form class="cartao grade" id="fcup"><h2>Novo cupom</h2><div class="grade g2"><label class="campo"><span>Código (vazio = automático)</span><input type="text" name="codigo" maxlength="20" style="text-transform:uppercase" placeholder="BEMVINDO"></label>
        <label class="campo"><span>Tipo</span><select name="tipo"><option value="percentual">% de desconto</option><option value="valor">R$ de desconto</option></select></label><label class="campo"><span>Desconto</span><input type="text" inputmode="decimal" name="valor" required placeholder="10"></label>
        <label class="campo"><span>Vale em</span><select name="onde">${Object.entries(ONDE).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label><label class="campo"><span>Compra mínima (R$)</span><input type="text" inputmode="decimal" name="minimo" placeholder="0"></label>
        <label class="campo"><span>Vale até</span><input type="date" name="validade"></label><label class="campo"><span>Quantos usos (vazio = sem limite)</span><input type="number" min="1" name="usos_max"></label></div>
      <div class="msg" id="fcup-msg"></div><button class="bt laranja">Criar cupom</button></form>
      <div class="cartao lista" style="padding:4px 12px;margin-top:12px">${l.length ? l.map((k) => `<div class="item" style="cursor:default;${k.ativo ? '' : 'opacity:.5'}"><span class="ava peq" style="background:#FFE9B3">🎟️</span><span class="meio"><b>${esc(k.codigo)} · ${k.tipo === 'percentual' ? Number(k.valor) + '%' : P.brl(k.valor)}</b><small>${ONDE[k.onde] || k.onde}${Number(k.minimo) ? ' · mín. ' + P.brl(k.minimo) : ''}${k.validade ? ' · até ' + P.dataBR(k.validade) : ''} · ${k.usos}${k.usos_max ? '/' + k.usos_max : ''} uso(s)${k.cliente ? ' · ' + esc(k.cliente) : ''}${k.origem === 'patinhas' ? ' · 🐾 patinhas' : ''}</small></span><input type="checkbox" class="chave" data-cup="${k.id}" ${k.ativo ? 'checked' : ''} aria-label="Cupom ativo"></div>`).join('') : P.vazio('Nenhum cupom ainda.')}</div>`;
    el.querySelector('#fcup').onsubmit = async (ev) => { ev.preventDefault(); try { const r = await P.api('POST', '/admin/cupons', Object.fromEntries(new FormData(ev.target).entries())); P.toast('Cupom ' + r.codigo + ' criado! 🎟️'); lojaCupons(el, cfg, recarregar); } catch (e) { msg(el.querySelector('#fcup-msg'), e.message); } };
    el.onchange = async (ev) => { const t = ev.target; if (!t.dataset.cup) return; try { await P.api('PUT', '/admin/cupons/' + t.dataset.cup, { ativo: t.checked }); P.toast(t.checked ? 'Cupom ligado' : 'Cupom desligado'); } catch (e) { t.checked = !t.checked; P.toast(e.message); } };
  }

  function lojaAjustes(el, cfg, recarregar) {
    const L = cfg.loja; let banner = L.banner || null;
    el.innerHTML = `<form class="grade" id="fla"><div class="cartao grade"><h2>No site</h2>
        <label class="interruptor"><span><b>Lojinha visível no site</b><br><small class="sub">Desligada: nada da lojinha aparece (menu, vitrine, página).</small></span><input type="checkbox" class="chave" name="visivel" ${L.visivel ? 'checked' : ''}></label>
        <label class="interruptor"><span><b>Aceitando pedidos</b><br><small class="sub">Desligado: o cliente vê os produtos, mas não compra (mostra o aviso abaixo).</small></span><input type="checkbox" class="chave" name="vendas_abertas" ${L.vendas_abertas !== false ? 'checked' : ''}></label>
        <label class="campo"><span>Aviso quando não está vendendo</span><input type="text" name="aviso_fechada" value="${esc(L.aviso_fechada || '')}"></label>
        <label class="campo"><span>Título</span><input type="text" name="titulo" value="${esc(L.titulo || '')}"></label><label class="campo"><span>Subtítulo</span><input type="text" name="subtitulo" value="${esc(L.subtitulo || '')}"></label>
        <div class="campo"><span>Banner da lojinha (opcional)</span><div style="display:flex;gap:10px;align-items:center"><div class="ava" id="ban-prev" style="width:120px;height:64px;border-radius:12px">${banner ? `<img src="${P.img(banner)}" alt="">` : '🖼️'}</div><label class="bt peq claro" style="position:relative">Trocar<input type="file" accept="image/*" id="ban-arq" style="position:absolute;inset:0;opacity:0"></label><button type="button" class="bt peq perigo" id="ban-tirar">Tirar</button></div></div></div>
      <div class="cartao grade"><h2>Entrega</h2><p class="sub" style="margin:-6px 0 0">Sem retirada: vocês não têm loja nem endereço aberto. O produto vai junto na visita ou no endereço do cliente.</p>
        <label class="interruptor"><span><b>Levar na próxima visita</b><br><small class="sub">O jeito mais prático: vai junto com quem cuida.</small></span><input type="checkbox" class="chave" name="entrega_na_visita" ${L.entrega_na_visita ? 'checked' : ''}></label>
        <label class="interruptor"><span><b>Entrega no endereço</b></span><input type="checkbox" class="chave" name="entrega_endereco" ${L.entrega_endereco ? 'checked' : ''}></label>
        <div class="grade g2"><label class="campo"><span>Taxa de entrega no endereço (R$)</span><input type="number" min="0" step="0.5" name="taxa_entrega" value="${L.taxa_entrega || 0}"></label><label class="campo"><span>Pedido mínimo (R$)</span><input type="number" min="0" step="1" name="pedido_minimo" value="${L.pedido_minimo || 0}"></label></div></div>
      <div class="cartao grade"><h2>Categorias</h2><label class="campo"><span>Uma por linha (viram os filtros do site)</span><textarea name="categorias" style="min-height:120px">${esc((L.categorias || []).join('\n'))}</textarea></label></div>
      <div class="msg" id="fla-msg"></div><button class="bt laranja cheio">Salvar ajustes da lojinha</button></form>`;
    el.querySelector('#ban-arq').onchange = async (ev) => { try { banner = await P.enviarFoto(ev.target.files[0], { dono_tipo: 'site', tipo: 'loja' }); el.querySelector('#ban-prev').innerHTML = `<img src="${P.img(banner)}" alt="">`; } catch (e) { P.toast(e.message); } };
    el.querySelector('#ban-tirar').onclick = () => { banner = null; el.querySelector('#ban-prev').innerHTML = '🖼️'; };
    el.querySelector('#fla').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target;
      const v = Object.assign({}, L, { visivel: f.visivel.checked, vendas_abertas: f.vendas_abertas.checked, aviso_fechada: f.aviso_fechada.value.trim(), titulo: f.titulo.value.trim() || 'Lojinha', subtitulo: f.subtitulo.value.trim(), banner,
        entrega_na_visita: f.entrega_na_visita.checked, retirar: false, entrega_endereco: f.entrega_endereco.checked, taxa_entrega: Number(f.taxa_entrega.value) || 0, pedido_minimo: Number(f.pedido_minimo.value) || 0,
        categorias: f.categorias.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20) });
      try { await P.api('PUT', '/admin/config/loja', v); P.toast('Lojinha salva ✅'); recarregar(); } catch (e) { msg(el.querySelector('#fla-msg'), e.message); } };
  }

  // ------------------------------------------------ PATINHAS (pontos)
  P.telas.patinhas = async (el) => {
    const [cfg, rk] = await Promise.all([P.api('GET', '/admin/config'), P.api('GET', '/admin/patinhas')]); const F = cfg.fidelidade; const PL = cfg.planos;
    const vp = Number(F.valor_patinha) || 0.1; const total = rk.reduce((s, c) => s + Math.max(0, c.saldo), 0); const comPts = rk.filter((c) => c.saldo > 0);
    const n = (k, nome, dica, step) => `<label class="campo"><span>${nome}</span><input type="number" min="0" step="${step || 1}" name="${k}" value="${Number(F[k]) || 0}"><small class="sub">${dica}</small></label>`;
    const linhaNivel = (x) => `<div class="nivel-ed" data-nivel><input type="color" data-k="cor" value="${esc(x.cor || '#C98B5B')}" aria-label="Cor"><input type="text" data-k="nome" value="${esc(x.nome || '')}" placeholder="Nome" maxlength="24">
      <label><small>a partir de</small><input type="number" min="0" data-k="pedidos" value="${Number(x.pedidos) || 0}"><small>pedidos</small></label><label><small>ganha</small><input type="number" min="0" max="1000" data-k="patinhas" value="${Number(x.patinhas) || 0}"><small>patinhas</small></label>
      <input type="text" data-k="beneficio" value="${esc(x.beneficio || '')}" placeholder="Benefício extra (aparece no site)" maxlength="120"><input type="hidden" data-k="id" value="${esc(x.id || '')}"><button type="button" class="bt peq perigo" data-tirar-nivel>Tirar</button></div>`;
    el.innerHTML = `<div class="titulo-tela"><h2>🐾 ${esc(F.nome || 'Patinhas')}</h2><span class="etq ${F.ativa ? 'ok' : ''}">${F.ativa ? 'Ligado' : 'Desligado'}</span></div>
      <div class="patinhas-hero"><div><b data-contar="${total}">${total}</b><span>patinhas com os clientes (≈ ${P.brl(total * vp)} em desconto na lojinha)</span></div><div><b data-contar="${comPts.length}">${comPts.length}</b><span>clientes juntando</span></div><div><b>${F.uso_max_pct || 0}%</b><span>teto de uso por pedido</span></div></div>
      <form class="grade" id="ffid">
        <div class="cartao grade"><h2>Programa</h2><label class="interruptor"><span><b>Patinhas ligadas</b><br><small class="sub">Desligado: o site não mostra nem credita patinhas.</small></span><input type="checkbox" class="chave" name="ativa" ${F.ativa ? 'checked' : ''}></label>
          <div class="grade g2"><label class="campo"><span>Nome da moeda</span><input type="text" name="nome" maxlength="30" value="${esc(F.nome || 'Patinhas')}"></label>${n('patinhas_por_real', 'Quantas patinhas valem R$ 1', 'Ex.: 10 → 10 patinhas = R$ 1 de desconto na lojinha. Nunca vira dinheiro.')}</div></div>
        <div class="cartao grade"><h2>Quantas patinhas o cliente ganha</h2><p class="sub" style="margin:-6px 0 0">São pontos fixos, não porcentagem. Só entram depois do pagamento confirmado.</p>
          <div class="grade g3">${n('por_contratacao', 'Cada cuidado contratado', 'Ex.: 2 patinhas por contratação paga.')}${n('por_compra_loja', 'Cada compra na lojinha', 'Por pedido pago na lojinha.')}${n('por_visita', 'Extra por visita feita', 'Deixe 0 para não dar.')}</div></div>
        <div class="cartao grade"><h2>Usar na lojinha (só desconto, protege o lucro)</h2>
          <div class="grade g2"><label class="campo"><span>Patinhas cobrem no máximo</span><div class="pct-in"><input type="number" min="0" max="50" step="5" name="uso_max_pct" value="${Number(F.uso_max_pct) || 0}"><b>% do pedido</b></div><small class="sub">Nunca passa de 50%: o resto sempre vai no Pix.</small></label>
            ${n('uso_minimo_reais', 'Saldo mínimo para usar (R$)', 'Abaixo disso o botão fica desligado.', '1')}</div></div>
        <div class="cartao grade"><h2>Níveis (como os de milhas)</h2><p class="sub" style="margin:-6px 0 0">Conta os pedidos pagos dos últimos 12 meses (cuidados e lojinha). Ao chegar no nível, o cliente ganha as patinhas da linha (uma vez só).</p>
          <div id="niveis">${(F.niveis || []).map(linhaNivel).join('')}</div><button type="button" class="bt peq claro" id="mais-nivel">+ Nível</button></div>
        <div class="cartao grade"><h2>Indicação e cupom</h2><div class="grade g3">${n('bonus_indicacao', 'Indicação (patinhas)', 'Para os dois, no 1º pagamento do amigo.')}${n('resgate_pontos', 'Trocar por cupom com', 'Patinhas para gerar um cupom (o valor sai da conta acima).')}</div></div>
        <div class="cartao" id="fid-prev"></div>
        <div class="msg" id="ffid-msg"></div><button class="bt laranja cheio">Salvar as patinhas</button></form>
      <div class="cartao"><h2>Clientes</h2><div class="busca">${P.ICO.lupa}<input type="search" id="brk" placeholder="Buscar cliente"></div><div class="lista" id="lrk"></div></div>`;
    P.contar(el);
    const f = $('#ffid');
    const ler = () => { const v = Object.fromEntries(new FormData(f).entries()); const o = Object.assign({}, F, { ativa: f.ativa.checked, nome: (v.nome || '').trim() || 'Patinhas' });
      for (const k of ['patinhas_por_real', 'por_contratacao', 'por_compra_loja', 'uso_max_pct', 'uso_minimo_reais', 'bonus_indicacao', 'resgate_pontos', 'por_visita']) o[k] = Number(String(v[k]).replace(',', '.')) || 0;
      o.patinhas_por_real = Math.max(1, Math.round(o.patinhas_por_real || 10)); o.valor_patinha = 1 / o.patinhas_por_real; o.cashback_planos = {}; o.cashback_loja = 0; o.bonus_aniversario = 0;
      o.niveis = P.$$('[data-nivel]', f).map((d) => { const g = (k) => d.querySelector(`[data-k=${k}]`).value; return { id: g('id') || g('nome').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''), nome: g('nome'), pedidos: Number(g('pedidos')) || 0, bonus: 0, patinhas: Number(g('patinhas')) || 0, cor: g('cor'), beneficio: g('beneficio') }; });
      return o; };
    const prev = () => { const o = ler(); const pr = o.patinhas_por_real || 10; const pc = o.por_contratacao || 0; const prec = pc ? Math.ceil(pr / pc) : 0;
      const nv = (o.niveis || []).slice().sort((a, b) => a.pedidos - b.pedidos).filter((x) => x.patinhas > 0);
      $('#fid-prev').innerHTML = `<h3 style="margin:0 0 6px">Exemplo</h3><p class="sub" style="margin:0">Cada cuidado contratado dá <b>${pc} patinhas</b> (${P.brl(pc / pr)} de desconto). Para juntar <b>${P.brl0(1)}</b> o cliente precisa de <b>${pr} patinhas</b>${prec ? ` = <b>${prec} contratações</b>` : ''}.
        ${nv.length ? `Bônus de nível (uma vez só): ${nv.map((x) => `<b>+${x.patinhas}</b> no ${esc(x.nome)}`).join(', ')}.` : ''}
        ${o.resgate_pontos ? `Cupom: <b>${o.resgate_pontos} patinhas</b> = <b>${P.brl(o.resgate_pontos / pr)}</b>.` : ''}
        Numa compra de ${P.brl0(100)} na lojinha, as patinhas dão no máximo <b>${P.brl(100 * Math.min(50, o.uso_max_pct) / 100)}</b> de desconto e o cliente paga <b>${P.brl(100 - 100 * Math.min(50, o.uso_max_pct) / 100)}</b> no Pix.</p>`; };
    f.oninput = prev; prev();
    $('#mais-nivel').onclick = () => { $('#niveis').insertAdjacentHTML('beforeend', linhaNivel({ nome: 'Novo nível', pedidos: 20, patinhas: 30, cor: '#B48CF2' })); prev(); };
    f.addEventListener('click', (ev) => { const b = ev.target.closest('[data-tirar-nivel]'); if (b) { if (P.$$('[data-nivel]', f).length <= 1) return P.toast('Deixe pelo menos um nível.'); b.parentNode.remove(); prev(); } });
    f.onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('PUT', '/admin/config/fidelidade', ler()); P.toast('Patinhas salvas 🐾'); P.telas.patinhas(el); } catch (e) { msg($('#ffid-msg'), e.message); } };
    let q = '';
    const desenhar = () => { $('#lrk').innerHTML = rk.filter((c) => !q || c.nome.toLowerCase().includes(q)).slice(0, 80).map((c, i) => `<button class="item" data-pt="${c.id}">${P.ava(c.nome, c.foto, 'peq')}<span class="meio"><b>${i < 3 && !q && c.saldo > 0 ? ['🥇', '🥈', '🥉'][i] + ' ' : ''}${esc(c.nome)}</b><small>${esc(c.nivel || '')}${c.indicados ? ' · ' + c.indicados + ' indicado(s)' : ''} · ${c.movimentos} movimento(s)</small></span><span class="etq ${c.saldo > 0 ? 'ok' : ''}">${Math.max(0, c.saldo)} 🐾</span></button>`).join('') || P.vazio('Nenhum cliente encontrado.'); };
    desenhar(); $('#brk').oninput = (ev) => { q = ev.target.value.trim().toLowerCase(); desenhar(); };
    $('#lrk').onclick = (ev) => { const b = ev.target.closest('[data-pt]'); if (b) ajustarPatinhas(Number(b.dataset.pt), rk.find((c) => c.id === Number(b.dataset.pt)).nome, () => P.telas.patinhas(el)); };
  };
  P.telas.patinhas.titulo = 'Patinhas';
  async function ajustarPatinhas(id, nome, depois) {
    const d = await P.api('GET', '/admin/patinhas/' + id);
    const f = P.folha('Patinhas de ' + nome, `<div class="patinhas-hero" style="margin:0 0 12px"><div><b>${d.saldo}</b><span>patinhas</span></div>${d.nivel ? `<div><b>${esc(d.nivel.atual.nome)}</b><span>${d.nivel.pedidos} pedido(s) em 12 meses</span></div>` : ''}</div>
      <form class="grade" id="fpt"><div class="grade g2"><label class="campo"><span>Patinhas (use − para tirar)</span><input type="number" name="pontos" required placeholder="50"></label><label class="campo"><span>Motivo (o cliente vê)</span><input type="text" name="motivo" maxlength="120" placeholder="Presente de Natal 🎄"></label></div><div class="msg" id="fpt-msg"></div><button class="bt laranja">Lançar</button></form>
      <h3 style="margin:16px 0 6px">Extrato</h3><div class="lista">${d.historico.length ? d.historico.map((h) => `<div class="item" style="cursor:default"><span class="meio"><b>${esc(h.motivo || '')}</b><small>${P.quando(h.criado_em)}</small></span><span class="etq ${h.pontos > 0 ? 'ok' : 'bloqueado'}">${h.pontos > 0 ? '+' : ''}${h.pontos}</span></div>`).join('') : P.vazio('Sem movimentos ainda.')}</div>`, { aoFechar: depois });
    f.querySelector('#fpt').onsubmit = async (ev) => { ev.preventDefault(); try { const r = await P.api('POST', '/admin/patinhas/' + id, Object.fromEntries(new FormData(ev.target).entries())); P.toast(`Pronto! Saldo: ${r.saldo} 🐾`); f.fechar(); } catch (e) { msg(f.querySelector('#fpt-msg'), e.message); } };
  }
  // aba Patinhas na ficha do cliente
  P.abaPatinhas = async (el, d, recarregar) => {
    el.innerHTML = P.carregando(); const r = await P.api('GET', '/admin/patinhas/' + d.cliente.id); const c = d.cliente;
    el.innerHTML = `<div class="patinhas-hero"><div><b data-contar="${r.saldo}">${r.saldo}</b><span>patinhas</span></div>${r.nivel ? `<div><b style="font-size:22px">${esc(r.nivel.atual.nome)}</b><span>${r.nivel.pedidos} pedido(s) pagos em 12 meses</span></div>` : ''}<div><b>${esc(c.codigo_indicacao || '—')}</b><span>código de indicação</span></div>${c.indicado_por_nome ? `<div><b style="font-size:18px">${esc(c.indicado_por_nome)}</b><span>indicou este cliente</span></div>` : ''}</div>
      <div class="linha-bts" style="margin:12px 0"><button class="bt laranja" id="pt-lancar">🎁 Dar ou tirar patinhas</button><button class="bt claro" id="pt-cupom">🎟️ Dar cupom</button></div>
      <div class="cartao lista" style="padding:4px 12px">${r.historico.length ? r.historico.map((h) => `<div class="item" style="cursor:default"><span class="meio"><b>${esc(h.motivo || '')}</b><small>${P.quando(h.criado_em)}</small></span><span class="etq ${h.pontos > 0 ? 'ok' : 'bloqueado'}">${h.pontos > 0 ? '+' : ''}${h.pontos}</span></div>`).join('') : P.vazio('Sem patinhas ainda.')}</div>`;
    P.contar(el);
    el.onclick = (ev) => {
      if (ev.target.closest('#pt-lancar')) ajustarPatinhas(c.id, c.nome, recarregar);
      if (ev.target.closest('#pt-cupom')) { const f = P.folha('Cupom para ' + c.nome, `<form class="grade" id="fcc"><div class="grade g2"><label class="campo"><span>Tipo</span><select name="tipo"><option value="valor">R$ de desconto</option><option value="percentual">% de desconto</option></select></label><label class="campo"><span>Desconto</span><input type="text" inputmode="decimal" name="valor" required></label><label class="campo"><span>Vale em</span><select name="onde"><option value="tudo">Lojinha e cuidados</option><option value="loja">Só lojinha</option><option value="cuidado">Só cuidados</option></select></label><label class="campo"><span>Vale até</span><input type="date" name="validade"></label></div><div class="msg" id="fcc-msg"></div><button class="bt laranja">Dar cupom</button></form>`);
        f.querySelector('#fcc').onsubmit = async (e2) => { e2.preventDefault(); const v = Object.fromEntries(new FormData(e2.target).entries()); v.cliente_id = c.id; v.usos_max = 1; try { const k = await P.api('POST', '/admin/cupons', v); P.toast(`Cupom ${k.codigo} enviado ao cliente 🎟️`); f.fechar(); } catch (er) { msg(f.querySelector('#fcc-msg'), er.message); } }; }
    };
  };
})();
