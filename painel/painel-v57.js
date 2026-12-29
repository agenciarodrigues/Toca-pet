// ======================================================================
// Painel v5.7 — 🏆 PET SHOPS PARCEIROS (anúncios no site) — só no perfil Administrador
//  • Lista: quem está no site, rascunhos, ordem das capas, visitas e cliques do mês (relatório para o parceiro).
//  • Pedidos de parceria: os pet shops que se cadastraram em "Seja parceiro" no site.
//  • Editor 100% completo com PRÉVIA AO VIVO ao lado (no celular: "Editar / Ver como fica"): o site de verdade num quadro.
//  • Textos da aba: alcance ("mais de 4.000 pessoas"), título e texto de "Seja parceiro".
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.ICO.vitrine = ic('<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M12 13.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z"/>');
  if (!P.MENU.some((m) => m.k === 'vitrine')) { const i = P.MENU.findIndex((m) => m.k === 'site'); const it = { k: 'vitrine', n: 'Pet shops parceiros', i: 'vitrine', cor: '#FDE7B0', bol: 'parcerias' }; if (i >= 0) P.MENU.splice(i + 1, 0, it); else P.MENU.push(it); }
  const ESTILOS = [['dourado', 'Dourado', '#17110B', '#E8C46A'], ['creme', 'Creme', '#F6EFE3', '#B8863B'], ['floresta', 'Floresta', '#12251C', '#D8B45A'], ['rosa', 'Rosa', '#F8E7E4', '#C8576E'], ['oceano', 'Oceano', '#0D2132', '#62CBD4'], ['noite', 'Noite', '#0C0B16', '#B9A1FF']];
  const LAYOUTS = [['revista', 'Revista', 'Nome grande no alto'], ['central', 'Central', 'Nome no meio, elegante'], ['lateral', 'Foto em cima', 'Foto no alto, texto embaixo']];
  const SECOES = [['historia', 'A história'], ['servicos', 'O que tem lá'], ['fotos', 'Fotos'], ['endereco', 'Onde fica (endereço, horário, mapa)']];
  const msg = (el, t, ok) => { if (!el) return; el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; };
  const zap = (tel, texto) => 'https://wa.me/55' + String(tel || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(texto);
  const siteUrl = () => String(P.site_url() || '').replace(/\/+$/, '');
  let aba = 'site';

  // ---------------------------------------------------------------- lista
  P.telas.vitrine = async (el, partes) => {
    if (partes && partes[0] && /^\d+$/.test(partes[0])) return editor(el, Number(partes[0]));
    if (partes && ['site', 'pedidos', 'textos'].includes(partes[0])) aba = partes[0];
    const d = await P.api('GET', '/admin/vitrine'); if (!el.isConnected) return;
    const pedidos = d.itens.filter((x) => x.pedido_site && x.status === 'novo');
    el.innerHTML = `<div class="titulo-tela com-acao"><h2>🏆 Pet shops parceiros</h2><button type="button" class="bt laranja peq" data-novo>+ Novo pet shop</button></div>
      <p class="sub" style="margin:-4px 0 12px">Anúncios dos parceiros no site: capa de revista na aba Parceiros e uma página para cada loja. É troca de divulgação: eles deixam os panfletos da Pata & Lar, nós anunciamos a loja.</p>
      <div class="abas vt-abas" role="tablist">${[['site', '🏆 Anúncios'], ['pedidos', `📥 Pedidos de parceria${pedidos.length ? ` <i class="bol">${pedidos.length}</i>` : ''}`], ['textos', '✍️ Textos da aba']].map(([k, n]) => `<button role="tab" data-aba="${k}" aria-selected="${aba === k}">${n}</button>`).join('')}</div>
      <div id="vt-corpo"></div>`;
    el.querySelector('.vt-abas').onclick = (ev) => { const b = ev.target.closest('[data-aba]'); if (!b) return; aba = b.dataset.aba; el.querySelectorAll('[data-aba]').forEach((x) => x.setAttribute('aria-selected', x === b)); desenhar(); };
    el.querySelector('[data-novo]').onclick = async () => { const nome = prompt('Nome do pet shop:'); if (!nome || !nome.trim()) return; try { const r = await P.api('POST', '/admin/vitrine', { nome: nome.trim() }); location.hash = '#/vitrine/' + r.id; } catch (e) { P.toast(e.message); } };
    const corpo = el.querySelector('#vt-corpo');
    function desenhar() { ({ site: anuncios, pedidos: listaPedidos, textos })[aba](); }
    function cartao(x) {
      const g = x.pagina || {}; const e = x.estat || {}; const m = e.mes || {};
      const cliques = ['whatsapp', 'instagram', 'facebook', 'tiktok', 'site', 'mapa', 'telefone'].reduce((s, k) => s + Number(m[k] || 0), 0);
      return `<article class="vt-item ${x.vitrine ? 'no-ar' : ''}" data-id="${x.id}">
        <a class="vt-thumb" href="#/vitrine/${x.id}" style="--a:${(ESTILOS.find((s) => s[0] === g.estilo) || ESTILOS[0])[3]};--f:${(ESTILOS.find((s) => s[0] === g.estilo) || ESTILOS[0])[2]}">${g.capa ? `<img src="${P.img(g.capa)}" alt="" loading="lazy">` : ''}<b>${esc(x.nome)}</b></a>
        <div class="vt-info"><div class="vt-linha1"><b>${esc(x.nome)}</b><span class="vt-st ${x.vitrine ? 'on' : ''}">${x.vitrine ? 'No site' : 'Rascunho'}</span></div>
          <small>${esc([x.bairro, x.previa && x.previa.zona].filter(Boolean).join(' · ') || 'Sem bairro')}</small>
          <div class="vt-num"><span title="Visitas na página este mês">👁 <b>${Number(m.visita || 0)}</b> visitas</span><span title="Cliques em WhatsApp, Instagram, mapa… este mês">👆 <b>${cliques}</b> cliques</span>${e.cadastros ? `<span title="Clientes que vieram pelo QR deste parceiro">📱 <b>${e.cadastros}</b> pelo QR</span>` : ''}</div></div>
        <div class="vt-bts"><a class="bt peq" href="#/vitrine/${x.id}">Editar</a>${x.vitrine ? `<button type="button" class="org-seta" data-sobe="${x.id}" aria-label="Subir ${esc(x.nome)}">↑</button><button type="button" class="org-seta" data-desce="${x.id}" aria-label="Descer ${esc(x.nome)}">↓</button>` : ''}</div>
      </article>`;
    }
    function anuncios() {
      const no = d.itens.filter((x) => x.vitrine), ras = d.itens.filter((x) => !x.vitrine && !(x.pedido_site && x.status === 'novo') && (x.status === 'parceiro' || x.slug || Object.keys(x.pagina || {}).length));
      corpo.innerHTML = `${no.length ? `<h3 class="vt-h">No site agora <small>${no.length}</small></h3><div class="vt-lista">${no.map(cartao).join('')}</div>` : `<div class="cartao vazio"><p>Nenhum parceiro no site ainda. Toque em <b>+ Novo pet shop</b> e monte o primeiro anúncio.</p></div>`}
        ${ras.length ? `<h3 class="vt-h">Rascunhos <small>${ras.length}</small></h3><div class="vt-lista">${ras.map(cartao).join('')}</div>` : ''}
        ${siteUrl() ? `<p class="sub" style="margin-top:14px">Aba no site: <a href="${esc(siteUrl())}/#/parceiros" target="_blank" rel="noopener">${esc(siteUrl())}/#/parceiros</a></p>` : ''}`;
      corpo.onclick = async (ev) => {
        const b = ev.target.closest('[data-sobe],[data-desce]'); if (!b) return; const id = Number(b.dataset.sobe || b.dataset.desce); const ids = no.map((x) => x.id); const i = ids.indexOf(id); const j = i + (b.dataset.sobe ? -1 : 1);
        if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; [no[i], no[j]] = [no[j], no[i]];
        try { await P.api('PUT', '/admin/vitrine-ordem', { ids }); anuncios(); P.toast('Ordem das capas salva ✅'); } catch (e) { P.toast(e.message); }
      };
    }
    function listaPedidos() {
      const l = d.itens.filter((x) => x.pedido_site).sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)));
      corpo.innerHTML = l.length ? `<div class="vt-lista">${l.map((x) => { const p = x.pedido_site || {}; return `<article class="vt-pedido ${x.status === 'novo' ? 'novo' : ''}" data-id="${x.id}">
          <div><b>${esc(x.nome)}</b><small>${esc([x.bairro, x.endereco].filter(Boolean).join(' · '))}</small><p>👤 ${esc(p.responsavel || '')} · 📱 ${esc(x.telefone || '')}${x.instagram ? ` · <a href="${esc(x.instagram)}" target="_blank" rel="noopener">Instagram</a>` : ''}</p>${p.mensagem ? `<p class="vt-msg">“${esc(p.mensagem)}”</p>` : ''}<small>Pediu em ${P.quando(p.em)}${x.status !== 'novo' ? ' · já respondido' : ''}</small></div>
          <div class="vt-bts">${x.telefone ? `<a class="bt peq verde" target="_blank" rel="noopener" href="${zap(x.telefone, `Olá, ${String(p.responsavel || '').split(' ')[0]}! Aqui é da Pata & Lar. Recebemos o cadastro da ${x.nome} para ser parceira. Podemos combinar uma visita para deixar os panfletos e montar o anúncio da loja no nosso site?`)}" data-respondi="${x.id}">💬 Chamar no WhatsApp</a>` : ''}
            <a class="bt peq" href="#/vitrine/${x.id}">Montar o anúncio</a>${x.status === 'novo' ? `<button type="button" class="bt peq claro" data-arquivar="${x.id}">Arquivar</button>` : ''}</div></article>`; }).join('')}</div>`
        : '<div class="cartao vazio"><p>Nenhum pedido ainda. Quando um pet shop se cadastrar em "Seja parceiro" no site, ele aparece aqui.</p></div>';
      corpo.onclick = async (ev) => {
        const a = ev.target.closest('[data-arquivar],[data-respondi]'); if (!a) return; const id = Number(a.dataset.arquivar || a.dataset.respondi);
        try { await P.api('PUT', '/admin/vitrine/' + id, { status: a.dataset.arquivar ? 'nao_quis' : 'contatado' }); const x = d.itens.find((y) => y.id === id); if (x) x.status = a.dataset.arquivar ? 'nao_quis' : 'contatado'; if (a.dataset.arquivar) listaPedidos(); P.contadores && P.contadores(); } catch (e) { P.toast(e.message); }
      };
    }
    async function textos() {
      corpo.innerHTML = P.carregando(); const t = await P.api('GET', '/admin/vitrine-textos'); const T = t.textos;
      corpo.innerHTML = `<form class="cartao grade" id="vt-txt"><h3 style="margin:0">Textos da aba de parceiros</h3>
        <label class="campo"><span>Quantas pessoas veem o site (aparece em "Seja parceiro")</span><input name="alcance" maxlength="60" value="${esc(T.alcance)}" placeholder="${esc(t.padrao.alcance)}"></label>
        <label class="campo"><span>Patinhas para o cliente que visita uma loja parceira (QR no balcão, 1 vez por mês; 0 = desliga)</span><input name="patinhas_visita" type="number" min="0" max="50" value="${Number(T.patinhas_visita) || 0}"></label>
        <label class="campo"><span>Texto sobre a divulgação (influenciadores, grupos…)</span><textarea name="divulgacao" rows="3" maxlength="400">${esc(T.divulgacao || '')}</textarea></label>
        <label class="campo"><span>Título de "Seja parceiro"</span><input name="seja_titulo" maxlength="60" value="${esc(T.seja_titulo)}"></label>
        <label class="campo"><span>Texto de "Seja parceiro"</span><textarea name="seja_texto" rows="4" maxlength="600">${esc(T.seja_texto)}</textarea></label>
        <p class="sub" style="margin:0">Os nomes das abas no menu do site (Parceiros, Seja parceiro…) você troca em Mais › ↕️ Organizar o menu.</p>
        <button class="bt laranja">Salvar textos</button><div class="msg" id="vt-txt-msg"></div></form>`;
      corpo.querySelector('#vt-txt').onsubmit = async (ev) => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); try { await P.api('PUT', '/admin/vitrine-textos', { textos: f }); msg(corpo.querySelector('#vt-txt-msg'), 'Textos salvos ✅', true); } catch (e) { msg(corpo.querySelector('#vt-txt-msg'), e.message); } };
    }
    desenhar();
  };
  P.telas.vitrine.titulo = 'Pet shops parceiros';

  // ---------------------------------------------------------------- editor com prévia ao vivo
  async function editor(el, id) {
    const x = await P.api('GET', '/admin/vitrine/' + id); if (!el.isConnected) return;
    const g0 = x.pagina || {};
    const D = { nome: x.nome || '', bairro: x.bairro || '', endereco: x.endereco || '', telefone: x.telefone || '', instagram: x.instagram || '', site: x.site || '', vitrine: !!x.vitrine, slug: x.slug || '',
      pagina: { estilo: g0.estilo || 'dourado', layout: g0.layout || 'revista', fonte: g0.fonte || 'serifa', cor: g0.cor || '', destaque: !!g0.destaque, chamada: g0.chamada || '', frase: g0.frase || '', edicao: g0.edicao || '', selo: g0.selo || '',
        historia: g0.historia || '', servicos: (g0.servicos || []).slice(), capa: g0.capa || null, logo: g0.logo || null, fotos: (g0.fotos || []).slice(), whatsapp: g0.whatsapp || (x.celular ? x.telefone : '') || '', facebook: g0.facebook || '', tiktok: g0.tiktok || '', maps: g0.maps || '',
        ocultar: (g0.ocultar || []).slice(), horarios: g0.horarios || { semana: { abre: '09:00', fecha: '19:00' }, sabado: { abre: '09:00', fecha: '14:00' }, domingo: null } } };
    let sujo = false; let modo = 'pagina';
    const G = D.pagina; const e = x.estat || {}; const m = e.mes || {};
    const swatch = ESTILOS.map(([k, n, f, a]) => `<label class="vt-sw"><input type="radio" name="estilo" value="${k}" ${G.estilo === k ? 'checked' : ''}><span style="--f:${f};--a:${a}"><i></i>${n}</span></label>`).join('');
    const lays = LAYOUTS.map(([k, n, d]) => `<label class="vt-lay"><input type="radio" name="layout" value="${k}" ${G.layout === k ? 'checked' : ''}><span><i class="vt-lay-${k}"></i><b>${n}</b><small>${d}</small></span></label>`).join('');
    const hora = (k, rot) => { const h = G.horarios[k]; return `<div class="vt-hora" data-hk="${k}"><b>${rot}</b><label class="vt-ab"><input type="checkbox" data-aberto ${h ? 'checked' : ''}> Abre</label><input type="time" data-abre value="${h ? h.abre : '09:00'}" ${h ? '' : 'disabled'} aria-label="${rot}: abre"><span>às</span><input type="time" data-fecha value="${h ? h.fecha : '18:00'}" ${h ? '' : 'disabled'} aria-label="${rot}: fecha"></div>`; };
    el.innerHTML = `<div class="vt-ed">
      <div class="vt-topo"><a class="bt peq claro" href="#/vitrine">‹ Parceiros</a><b class="vt-titulo">${esc(D.nome)}</b>
        <div class="vt-modos" role="tablist" aria-label="Editar ou ver"><button type="button" role="tab" data-painel="form" aria-selected="true">✏️ Editar</button><button type="button" role="tab" data-painel="previa" aria-selected="false">👁 Ver como fica</button></div></div>
      <div class="vt-cols">
      <form class="vt-form" id="vt-form" novalidate>
        <details open><summary>🎨 Visual do anúncio</summary><div class="vt-sec">
          <span class="vt-rot">Estilo</span><div class="vt-sws">${swatch}</div>
          <span class="vt-rot">Jeito da capa</span><div class="vt-lays">${lays}</div>
          <div class="grade g2"><div><span class="vt-rot">Letra do nome</span><div class="vt-seg"><label><input type="radio" name="fonte" value="serifa" ${G.fonte === 'serifa' ? 'checked' : ''}><span style="font-family:Fraunces,Georgia,serif;font-weight:700">Elegante</span></label><label><input type="radio" name="fonte" value="moderna" ${G.fonte === 'moderna' ? 'checked' : ''}><span style="font-weight:800">Moderna</span></label></div></div>
            <div><span class="vt-rot">Cor de destaque</span><div class="vt-cor"><input type="color" name="cor" value="${G.cor || '#E8C46A'}" aria-label="Cor de destaque"><label><input type="checkbox" data-cor-estilo ${G.cor ? '' : 'checked'}> Usar a cor do estilo</label></div></div></div>
          <label class="interruptor"><span><b>Parceiro em destaque</b><br><small class="sub">Capa maior na aba Parceiros</small></span><input type="checkbox" name="destaque" ${G.destaque ? 'checked' : ''}></label>
        </div></details>
        <details open><summary>🖼️ Fotos</summary><div class="vt-sec">
          <p class="sub vt-dica">Use fotos da própria loja (peça ao parceiro pelo WhatsApp) ou com autorização dele. Fotos deitadas ficam melhores na capa.</p>
          <div class="grade g2"><div class="vt-foto1" data-foto="capa"></div><div class="vt-foto1 logo" data-foto="logo"></div></div>
          <span class="vt-rot">Galeria (até 12)</span><div class="vt-gal" id="vt-gal"></div>
          <label class="bt peq claro vt-up">+ Adicionar fotos<input type="file" accept="image/*" multiple hidden data-up-gal></label>
        </div></details>
        <details open><summary>✍️ Textos do anúncio</summary><div class="vt-sec">
          <label class="campo"><span>Nome da loja *</span><input name="nome" maxlength="90" value="${esc(D.nome)}"></label>
          <label class="campo"><span>Frase de destaque (o slogan do anúncio)</span><input name="frase" maxlength="120" value="${esc(G.frase)}" placeholder="Ex.: O banho mais cheiroso da Vila Mariana"></label>
          <label class="campo"><span>Subtítulo</span><input name="chamada" maxlength="90" value="${esc(G.chamada)}" placeholder="Ex.: Banho, tosa e carinho desde 2009"></label>
          <div class="grade g2"><label class="campo"><span>Edição (no alto da capa)</span><input name="edicao" maxlength="40" value="${esc(G.edicao)}" placeholder="Edição ${esc(D.bairro || 'do bairro')}"></label>
            <label class="campo"><span>Selo</span><input name="selo" maxlength="40" value="${esc(G.selo)}" placeholder="Parceiro Pata & Lar"></label></div>
          <label class="campo"><span>A história da loja</span><textarea name="historia" rows="6" maxlength="3000" placeholder="Como começou, o que tem de especial, quem cuida…">${esc(G.historia)}</textarea></label>
          <span class="vt-rot">O que tem lá (toque Enter para cada um)</span><div class="vt-chips" id="vt-chips"></div><input class="vt-chip-in" data-chip-in maxlength="40" placeholder="Ex.: Banho e tosa">
          <div class="vt-sugs">${['Banho e tosa', 'Rações', 'Petiscos', 'Acessórios', 'Farmácia', 'Veterinário', 'Hotel', 'Creche', 'Adestramento', 'Táxi pet', 'Delivery', 'Aquarismo'].map((s) => `<button type="button" data-sug="${esc(s)}">+ ${esc(s)}</button>`).join('')}</div>
        </div></details>
        <details open><summary>📍 Contato, redes e horário</summary><div class="vt-sec">
          <div class="grade g2"><label class="campo"><span>WhatsApp da loja</span><input name="whatsapp" inputmode="tel" value="${esc(G.whatsapp)}" placeholder="(11) 90000-0000"></label><label class="campo"><span>Telefone fixo</span><input name="telefone" inputmode="tel" value="${esc(D.telefone)}"></label>
            <label class="campo"><span>Instagram</span><input name="instagram" value="${esc(D.instagram)}" placeholder="@loja"></label><label class="campo"><span>Facebook</span><input name="facebook" value="${esc(G.facebook)}" placeholder="facebook.com/loja"></label>
            <label class="campo"><span>TikTok</span><input name="tiktok" value="${esc(G.tiktok)}" placeholder="@loja"></label><label class="campo"><span>Site da loja</span><input name="site" value="${esc(D.site)}" placeholder="www.loja.com.br"></label>
            <label class="campo"><span>Endereço</span><input name="endereco" maxlength="160" value="${esc(D.endereco)}" placeholder="Rua, número"></label><label class="campo"><span>Bairro (define a região)</span><input name="bairro" maxlength="60" value="${esc(D.bairro)}"></label></div>
          <label class="campo"><span>Link do Google Maps (opcional: sem ele, o site monta pelo endereço)</span><input name="maps" value="${esc(G.maps)}" placeholder="Cole aqui o link do botão Compartilhar do Maps"></label>
          <span class="vt-rot">Horário (o site mostra "Aberto agora" e filtra por horário)</span>
          <div class="vt-horas">${hora('semana', 'Seg a sex')}${hora('sabado', 'Sábado')}${hora('domingo', 'Domingo')}</div>
        </div></details>
        <details><summary>👁️ Partes da página</summary><div class="vt-sec">${SECOES.map(([k, n]) => `<label class="vt-check"><input type="checkbox" data-secao="${k}" ${G.ocultar.includes(k) ? '' : 'checked'}> Mostrar ${n}</label>`).join('')}</div></details>
        <details open><summary>🚀 Publicação e números</summary><div class="vt-sec">
          <label class="interruptor"><span><b>Mostrar no site</b><br><small class="sub">Aparece na aba Parceiros, na faixa da página inicial e no menu</small></span><input type="checkbox" name="vitrine" ${D.vitrine ? 'checked' : ''}></label>
          <label class="campo"><span>Endereço da página</span><div class="vt-slug"><small>${esc(siteUrl())}/#/parceiros/</small><input name="slug" maxlength="60" value="${esc(D.slug)}" placeholder="nome-da-loja"></div></label>
          ${D.slug && siteUrl() ? `<div class="linha-bts"><a class="bt peq claro" target="_blank" rel="noopener" href="${esc(siteUrl())}/#/parceiros/${esc(D.slug)}">Abrir no site</a><button type="button" class="bt peq claro" data-copiar>Copiar link para o parceiro</button></div>` : ''}
          <div class="vt-qr"><b>📱 QR da Pata & Lar no balcão</b>${x.qr ? `<img src="${esc(P.api_base())}/publico/qr-local/${esc(x.qr)}.png?tam=400" alt="QR do balcão" width="140" height="140"><div><p class="sub" style="margin:0">Imprima e deixe no balcão. Quem lê: novo cliente fica marcado como vindo desta loja, e cliente com conta ganha patinhas pela visita (1 vez por mês). ${x.visitas_qr ? `<b>${x.visitas_qr}</b> visitas com patinhas até agora.` : ''}</p><a class="bt peq claro" href="${esc(P.api_base())}/publico/qr-local/${esc(x.qr)}.png?tam=1600" download="qr-${esc(x.qr)}.png" target="_blank" rel="noopener">⬇ Baixar o QR para imprimir</a></div>` : `<p class="sub" style="margin:0">Ainda não tem. O QR conta os clientes que esta loja trouxe e dá patinhas para quem visita.</p><button type="button" class="bt peq" data-criar-qr>Criar o QR do balcão</button>`}</div>
          <div class="vt-rel"><b>Este mês</b><span>👁 ${Number(m.visita || 0)} visitas</span><span>💬 ${Number(m.whatsapp || 0)} WhatsApp</span><span>📸 ${Number(m.instagram || 0)} Instagram</span><span>📍 ${Number(m.mapa || 0)} Como chegar</span><span>🌐 ${Number(m.site || 0)} Site</span>${e.cadastros ? `<span>📱 ${e.cadastros} clientes pelo QR</span>` : ''}</div>
        </div></details>
        <div class="vt-salvar"><button type="submit" class="bt laranja cheio" data-salvar>Salvar</button><div class="msg" id="vt-msg" role="status"></div></div>
      </form>
      <div class="vt-previa" id="vt-previa"><div class="vt-pv-bar"><div class="vt-seg pequeno" role="tablist"><button type="button" data-modo="pagina" aria-pressed="true">Página</button><button type="button" data-modo="capa" aria-pressed="false">Capa</button></div>
        <div class="vt-seg pequeno"><button type="button" data-tam="cel" aria-pressed="true">📱</button><button type="button" data-tam="pc" aria-pressed="false">💻</button></div></div>
        <div class="vt-quadro cel" id="vt-quadro">${siteUrl() ? `<iframe title="Prévia do anúncio" src="${esc(siteUrl())}/#/parceiros/previa" loading="eager"></iframe>` : '<p class="sub">Configure o endereço do site para ver a prévia.</p>'}</div></div>
      </div></div>`;
    const f = el.querySelector('#vt-form'); const ifr = el.querySelector('#vt-quadro iframe');
    // ---------- fotos
    const fotoBox = (k) => { const b = el.querySelector(`[data-foto="${k}"]`); const idf = G[k];
      b.innerHTML = `<span class="vt-rot">${k === 'capa' ? 'Foto da capa *' : 'Logo da loja'}</span><div class="vt-f ${idf ? 'tem' : ''}">${idf ? `<img src="${P.img(idf)}" alt="">` : `<span>${k === 'capa' ? '🖼️' : '🏷️'}</span>`}</div>
        <div class="linha-bts"><label class="bt peq claro">${idf ? 'Trocar' : 'Escolher'}<input type="file" accept="image/*" hidden data-up="${k}"></label>${idf ? `<button type="button" class="bt peq claro" data-tira="${k}">Tirar</button>` : ''}</div>`; };
    const galeria = () => { el.querySelector('#vt-gal').innerHTML = G.fotos.map((idf, i) => `<div class="vt-gf"><img src="${P.img(idf)}" alt="Foto ${i + 1}"><div><button type="button" data-gmv="${i}" data-d="-1" aria-label="Mover para a esquerda" ${i ? '' : 'disabled'}>‹</button><button type="button" data-gtira="${i}" aria-label="Tirar a foto">✕</button><button type="button" data-gmv="${i}" data-d="1" aria-label="Mover para a direita" ${i < G.fotos.length - 1 ? '' : 'disabled'}>›</button></div></div>`).join('') || '<p class="sub" style="margin:0">Nenhuma foto ainda.</p>'; };
    const chips = () => { el.querySelector('#vt-chips').innerHTML = G.servicos.map((s, i) => `<span class="vt-chip">${esc(s)}<button type="button" data-chip-tira="${i}" aria-label="Tirar ${esc(s)}">✕</button></span>`).join(''); };
    const subir = async (arq, max) => { const dataUrl = await P.lerFoto(arq, max); const r = await P.api('POST', '/admin/arquivos', { dataUrl, dono_tipo: 'site', tipo: 'foto' }); return r.id; };
    fotoBox('capa'); fotoBox('logo'); galeria(); chips();
    // ---------- prévia ao vivo
    const previaDe = () => {
      const s = D, g = G; const so = (v) => String(v || '').replace(/^@/, '').replace(/^(https?:\/\/)?(www\.)?(instagram|facebook|tiktok)\.com\/@?/i, '').replace(/[^\w.]/g, '');
      const dig = String(g.whatsapp || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
      const end = [s.endereco, s.bairro].filter(Boolean).join(' · ');
      const hs = {}; ['semana', 'sabado', 'domingo'].forEach((k) => { hs[k] = g.horarios[k]; });
      return { slug: s.slug || 'previa', nome: s.nome || 'Nome da loja', chamada: g.chamada, frase: g.frase, edicao: g.edicao || (s.bairro ? 'Edição ' + s.bairro : ''), selo: g.selo || 'Parceiro Pata & Lar',
        capa: g.capa, logo: g.logo, estilo: g.estilo, layout: g.layout, fonte: g.fonte, cor: g.cor || null, destaque: g.destaque, bairro: s.bairro, zona: x.previa && x.previa.zona, horarios: hs,
        historia: g.historia, servicos: g.servicos, fotos: g.fotos, ocultar: g.ocultar, endereco: end, telefone: s.telefone,
        mapa: g.maps || (end ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([s.nome, s.endereco, s.bairro, 'São Paulo'].filter(Boolean).join(', ')) : null),
        whatsapp: dig.length === 11 ? 'https://wa.me/55' + dig : null, instagram: s.instagram ? 'https://instagram.com/' + so(s.instagram) : null, facebook: g.facebook ? 'https://facebook.com/' + so(g.facebook) : null,
        tiktok: g.tiktok ? 'https://tiktok.com/@' + so(g.tiktok) : null, site: s.site ? (/^https?:/.test(s.site) ? s.site : 'https://' + s.site) : null };
    };
    // as fotos no quadro: o site carrega pelo endereço público do arquivo (id)
    let tmP = null; let pronta = false; const mandar = (manter) => { if (!ifr || !ifr.contentWindow) return; try { ifr.contentWindow.postMessage({ tipo: 'pet-previa-parceiro', modo, dados: previaDe(), manterRolagem: !!manter }, '*'); } catch (er) { /* ok */ } };
    const agendar = () => { clearTimeout(tmP); tmP = setTimeout(() => mandar(true), 180); };
    const ouvir = (ev) => { if (!ifr || ev.source !== ifr.contentWindow) return; if (ev.data && ev.data.tipo === 'pet-previa-pronta') { pronta = true; mandar(false); } };
    window.addEventListener('message', ouvir); const solta = () => { window.removeEventListener('message', ouvir); window.removeEventListener('hashchange', solta); }; window.addEventListener('hashchange', solta);
    if (ifr) ifr.addEventListener('load', () => setTimeout(() => { if (!pronta) mandar(false); }, 1200));
    // ---------- ler o formulário
    const ler = () => {
      const v = Object.fromEntries(new FormData(f));
      D.nome = (v.nome || '').trim(); D.bairro = (v.bairro || '').trim(); D.endereco = (v.endereco || '').trim(); D.telefone = (v.telefone || '').trim(); D.instagram = (v.instagram || '').trim(); D.site = (v.site || '').trim(); D.slug = (v.slug || '').trim(); D.vitrine = !!f.querySelector('[name=vitrine]').checked;
      G.estilo = v.estilo || 'dourado'; G.layout = v.layout || 'revista'; G.fonte = v.fonte || 'serifa'; G.cor = f.querySelector('[data-cor-estilo]').checked ? '' : v.cor; G.destaque = !!f.querySelector('[name=destaque]').checked;
      for (const k of ['chamada', 'frase', 'edicao', 'selo', 'historia', 'whatsapp', 'facebook', 'tiktok', 'maps']) G[k] = (v[k] || '').trim();
      G.ocultar = SECOES.map(([k]) => k).filter((k) => !f.querySelector(`[data-secao="${k}"]`).checked);
      el.querySelectorAll('.vt-hora').forEach((h) => { const k = h.dataset.hk; const on = h.querySelector('[data-aberto]').checked; h.querySelector('[data-abre]').disabled = !on; h.querySelector('[data-fecha]').disabled = !on; G.horarios[k] = on ? { abre: h.querySelector('[data-abre]').value, fecha: h.querySelector('[data-fecha]').value } : null; });
      el.querySelector('.vt-titulo').textContent = D.nome || 'Novo pet shop';
    };
    const mexeu = () => { sujo = true; el.querySelector('[data-salvar]').textContent = 'Salvar alterações •'; ler(); agendar(); };
    f.addEventListener('input', (ev) => { if (ev.target.matches('[data-chip-in]')) return; mexeu(); });
    f.addEventListener('change', async (ev) => {
      const t = ev.target;
      if (t.matches('[data-up]')) { const k = t.dataset.up; const a = t.files[0]; if (!a) return; P.toast('Enviando a foto…'); try { G[k] = await subir(a, k === 'logo' ? 600 : 1800); fotoBox(k); mexeu(); P.toast('Foto pronta ✅'); } catch (er) { P.toast(er.message); } return; }
      if (t.matches('[data-up-gal]')) { const l = [...t.files].slice(0, 12 - G.fotos.length); if (!l.length) return P.toast('A galeria já tem 12 fotos.'); P.toast(`Enviando ${l.length} foto(s)…`); for (const a of l) { try { G.fotos.push(await subir(a, 1600)); galeria(); } catch (er) { P.toast(er.message); } } t.value = ''; mexeu(); return; }
      mexeu();
    });
    const addChip = (s) => { s = String(s || '').trim().slice(0, 40); if (!s || G.servicos.includes(s) || G.servicos.length >= 12) return; G.servicos.push(s); chips(); mexeu(); };
    f.querySelector('[data-chip-in]').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ',') { ev.preventDefault(); addChip(ev.target.value); ev.target.value = ''; } });
    f.querySelector('[data-chip-in]').addEventListener('blur', (ev) => { if (ev.target.value.trim()) { addChip(ev.target.value); ev.target.value = ''; } });
    el.addEventListener('click', async (ev) => {
      const t = ev.target.closest('button,[data-painel]'); if (!t) return;
      if (t.dataset.painel) { el.querySelector('.vt-ed').dataset.ver = t.dataset.painel; el.querySelectorAll('[data-painel]').forEach((b) => b.setAttribute('aria-selected', b === t)); if (t.dataset.painel === 'previa') mandar(false); return; }
      if (t.dataset.modo) { modo = t.dataset.modo; el.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', b === t)); mandar(false); return; }
      if (t.dataset.tam) { el.querySelector('#vt-quadro').className = 'vt-quadro ' + t.dataset.tam; el.querySelectorAll('[data-tam]').forEach((b) => b.setAttribute('aria-pressed', b === t)); return; }
      if (t.dataset.sug) { addChip(t.dataset.sug); return; }
      if (t.dataset.chipTira != null) { G.servicos.splice(Number(t.dataset.chipTira), 1); chips(); mexeu(); return; }
      if (t.dataset.tira) { G[t.dataset.tira] = null; fotoBox(t.dataset.tira); mexeu(); return; }
      if (t.dataset.gtira != null) { G.fotos.splice(Number(t.dataset.gtira), 1); galeria(); mexeu(); return; }
      if (t.dataset.gmv != null) { const i = Number(t.dataset.gmv), j = i + Number(t.dataset.d); if (j < 0 || j >= G.fotos.length) return; [G.fotos[i], G.fotos[j]] = [G.fotos[j], G.fotos[i]]; galeria(); mexeu(); return; }
      if (t.dataset.criarQr != null) { t.disabled = true; try { await P.api('POST', '/admin/captacao/locais', { parceiro_id: id, nome: 'Balcão ' + (D.nome || '') }); P.toast('QR criado ✅'); if (!sujo || confirm('Recarregar a tela? (salve antes se mexeu em algo)')) P.rotear(); } catch (er) { P.toast(er.message); t.disabled = false; } return; }
      if (t.dataset.copiar != null) { const u = `${siteUrl()}/#/parceiros/${D.slug}`; try { await navigator.clipboard.writeText(u); P.toast('Link copiado ✅'); } catch (er) { prompt('Copie o link:', u); } }
    });
    f.onsubmit = async (ev) => {
      ev.preventDefault(); ler(); const b = el.querySelector('[data-salvar]'); const mm = el.querySelector('#vt-msg');
      if (!D.nome) return msg(mm, 'Escreva o nome da loja.');
      if (D.vitrine && !G.capa) return msg(mm, 'Para aparecer no site, escolha a foto da capa.');
      b.disabled = true; msg(mm, 'Salvando…', true);
      try {
        const body = { nome: D.nome, bairro: D.bairro, endereco: D.endereco, telefone: D.telefone, instagram: D.instagram, site: D.site, vitrine: D.vitrine, pagina: { ...G } };
        if (D.slug) body.slug = D.slug;
        const r = await P.api('PUT', '/admin/vitrine/' + id, body);
        D.slug = r.slug || D.slug; const sl = f.querySelector('[name=slug]'); if (sl) sl.value = D.slug || '';
        sujo = false; b.textContent = 'Salvar'; msg(mm, D.vitrine ? 'Salvo ✅ Já está no site.' : 'Salvo ✅ (rascunho: ainda não aparece no site)', true);
      } catch (er) { msg(mm, er.message); }
      b.disabled = false;
    };
    el.querySelector('.vt-topo a').addEventListener('click', (ev) => { if (sujo && !confirm('Tem alterações sem salvar. Sair mesmo assim?')) ev.preventDefault(); });
  }
})();
