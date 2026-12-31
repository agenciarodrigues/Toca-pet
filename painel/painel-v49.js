// ======================================================================
// Painel v4.9 — 🎬 estilo Netflix
//  • tela de perfis em tela cheia ("Quem está usando?") com foto redondinha e selo de verificado; ✏️ Gerenciar perfis
//  • 👤 Meu perfil: foto, cor, frase, biografia e a página no site (#/equipe/nome) — cada um mexe no seu, o TuTu em todos
//  • Início com destaque (a visita de agora ou a próxima) e prateleiras: Hoje · Próximos dias · Esperando você · Atalhos
//  • visual Cinema (escuro) ou Claro, em Configurações
// Dados pessoais (telefone, e-mail, documentos, endereço) nunca vão para o site nem para o cliente.
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.ICO.perfil = ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/><path d="m15.5 4.5 1.5 1.5 3-3"/>');
  const nome1 = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const ehDono = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito);
  const msg = (el, t, ok) => { if (!el) return; el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; };
  const siteUrl = () => String((P.cfgGeral || {}).site_url || (P.site_url && P.site_url()) || 'https://toca-pet.pages.dev').replace(/\/+$/, '');
  const CORES = ['#FF8A3D', '#FFC94A', '#E85D75', '#9B7BD8', '#4C9BE8', '#2FA37A', '#C9A227', '#7A5C48'];

  // foto redondinha com o anel da cor da pessoa e o selo verde de verificado (igual ao Rodrigues Freelancers)
  P.fotoV = (pessoa, tam) => { const e = pessoa || {}; const t = tam || 64;
    return `<span class="foto-v" style="--pc:${esc(e.cor || '#FF8A3D')};--t:${t}px">${e.foto ? `<img src="${P.img(e.foto)}" alt="">` : `<b>${esc((nome1(e.nome) || '?')[0])}</b>`}<i aria-hidden="true">✔</i></span>`; };

  // ================================================================ visual: Cinema (escuro, o padrão) ou Claro — usa o tema escuro do painel
  const temaAtual = () => (P.temaEscuro && P.temaEscuro() ? 'cinema' : 'claro');

  // ================================================================ menu: 👤 Meu perfil para todo mundo
  function comMeuPerfil() {
    if (!P.MENU || P.MENU.some((m) => m.k === 'meuperfil')) return;
    const i = P.MENU.findIndex((m) => m.k === 'equipe'); const item = { k: 'meuperfil', n: 'Meu perfil', i: 'perfil', cor: '#FFE3CC' };
    if (i >= 0) P.MENU.splice(i, 0, item); else P.MENU.push(item);
  }
  comMeuPerfil();
  const freelaOrig = P.modoFreela;
  if (freelaOrig) P.modoFreela = function () { const r = freelaOrig.apply(this, arguments); comMeuPerfil(); instalarInicio(); if (P.desenharMenus) P.desenharMenus(); return r; };

  // ================================================================ tela de perfis (estilo Netflix)
  function gerenciar(fundo) {
    if (!fundo || fundo.querySelector('.nf-gerenciar')) return;
    fundo.classList.add('netflix');
    const corpo = fundo.querySelector('.folha-corpo'); if (!corpo) return;
    const grade = corpo.querySelector('.perfis-grade');
    // troca a bolinha da foto pela foto redondinha com selo
    if (grade) grade.querySelectorAll('[data-perfil],[data-quem]').forEach((b) => {
      const id = b.dataset.perfil || b.dataset.quem; const e = id === 'principal' ? P.eu : (P.equipe || []).find((x) => String(x.id) === String(id));
      const ava = b.querySelector('.ava'); if (e && ava && id !== 'todos') ava.outerHTML = P.fotoV(e, 96);
    });
    corpo.insertAdjacentHTML('beforeend', `<div class="nf-acoes"><button type="button" class="bt claro nf-gerenciar">✏️ Gerenciar perfis</button><button type="button" class="bt claro" data-nf-meu>👤 Meu perfil</button></div><p class="nf-dica escondido">Toque no perfil para trocar a foto, a frase e a página no site.</p>`);
    corpo.querySelector('.nf-gerenciar').onclick = () => { const on = fundo.classList.toggle('editando'); corpo.querySelector('.nf-gerenciar').textContent = on ? '✅ Pronto' : '✏️ Gerenciar perfis'; corpo.querySelector('.nf-dica').classList.toggle('escondido', !on); };
    corpo.querySelector('[data-nf-meu]').onclick = () => { fecharFundo(fundo); setTimeout(() => { location.hash = '#/meuperfil'; }, 180); };
    // no modo de editar, o toque abre o perfil em vez de trocar
    fundo.addEventListener('click', (ev) => {
      if (!fundo.classList.contains('editando')) return;
      const b = ev.target.closest('[data-perfil],[data-quem]'); if (!b) return;
      ev.stopImmediatePropagation(); ev.preventDefault();
      const id = b.dataset.perfil || b.dataset.quem; if (id === 'todos') return;
      const alvo = id === 'principal' ? P.eu.id : Number(id);
      if (!ehDono() && Number(alvo) !== Number(P.eu.id)) return P.toast('Você mexe só no seu perfil.');
      const destino = '#/meuperfil' + (Number(alvo) === Number(P.eu.id) ? '' : '/' + alvo);
      fecharFundo(fundo); setTimeout(() => { location.hash = destino; }, 180);   // depois do "voltar" que fecha a folha
    }, true);
  }
  P.nfGerenciar = (f) => gerenciar(f);
  function fecharFundo(f) { if (f.fechar) return f.fechar(); const fl = f.querySelector('.folha'); if (fl && fl.fechar) return fl.fechar(); if (history.state && history.state.folha) history.back(); f.remove(); }
  const escolherOrig = P.escolherPerfil;
  P.escolherPerfil = function () {
    const r = escolherOrig.apply(this, arguments);
    const fs = document.querySelectorAll('.folha-fundo'); if (fs.length) gerenciar(fs[fs.length - 1]);
    return r;
  };
  const depoisOrig = P.depoisDeEntrar;
  P.depoisDeEntrar = function () { const r = depoisOrig && depoisOrig.apply(this, arguments); const q = document.querySelector('.quem-usa'); if (q) gerenciar(q); return r; };

  // ================================================================ 👤 Meu perfil (estilo conta da Netflix)
  P.telas.meuperfil = async (el, partes) => {
    const id = partes && partes[0] && ehDono() ? Number(partes[0]) : Number(P.eu.id);
    const d = await P.api('GET', `/admin/equipe/${id}/pagina`); if (!el.isConnected) return;
    const pg = d.pagina || {}; const N = d.numeros || {}; let foto = d.foto || null; let cor = d.cor || '#FF8A3D'; let fotos = (pg.fotos || []).slice();
    const meu = id === Number(P.eu.id); const rod = d.origem === 'rodrigues';
    const linhas = (l) => (l || []).join('\n');
    const papel = d.papel === 'dono' ? 'Perfil principal · decide tudo' : d.so_perfil ? 'Perfil no mesmo login' : d.papel === 'freelancer' ? (rod ? 'Freelancer do Grupo Rodrigues' : 'Freelancer') : 'Equipe';
    const urlPag = d.slug ? siteUrl() + '/#/equipe/' + d.slug : '';
    el.innerHTML = `<div class="mp">
      <section class="mp-topo" style="--pc:${esc(cor)}">
        <div class="mp-foto" id="mp-foto">${P.fotoV({ nome: d.nome, foto, cor }, 128)}</div>
        <div class="mp-quem"><small>${esc(papel)}</small><h2>${esc(d.nome)}</h2><span class="selo-v ${rod ? 'rod' : ''}">${rod ? '✔ Parceiro verificado · Grupo Rodrigues' : '✔ Equipe Pata & Lar'}</span>
          <div class="mp-num"><span><b>${N.visitas || 0}</b> visitas feitas</span>${N.avaliacoes ? `<span><b>${String(N.nota).replace('.', ',')}★</b> em ${N.avaliacoes} avaliações</span>` : ''}</div>
          <div class="linha-bts"><label class="bt laranja peq mp-trocar">📷 Trocar a foto<input type="file" accept="image/*" id="mp-arq"></label>${urlPag && pg.publicada !== false && !rod ? `<a class="bt claro peq" href="${esc(urlPag)}" target="_blank" rel="noopener">👁 Ver a página no site</a>` : ''}</div></div>
      </section>
      <section class="cartao mp-previa"><h3>Assim o cliente vê ${meu ? 'você' : esc(nome1(d.nome))}</h3><div id="mp-previa"></div>
        <p class="sub">🔒 O cliente vê só o primeiro nome, a foto, a frase e a página. Telefone, e-mail, documentos e endereço nunca aparecem no site nem para o cliente.</p></section>
      <form id="mp-form" class="grade">
        <section class="cartao grade"><h3>🎨 Cor do perfil</h3><div class="mp-cores">${CORES.map((c) => `<button type="button" class="mp-cor ${c.toLowerCase() === String(cor).toLowerCase() ? 'on' : ''}" data-cor="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div>
          <label class="campo"><span>Frase (aparece embaixo da foto)</span><input type="text" name="frase" maxlength="160" value="${esc(d.frase || '')}" placeholder="Ex.: Cuido de cada pet como se fosse meu."></label>
          <label class="campo"><span>Sobre mim</span><textarea name="bio" maxlength="600" placeholder="Quem é você, em 2 ou 3 linhas.">${esc(d.bio || '')}</textarea></label>
          ${d.especialidade !== 'gatos' ? `<label class="campo"><span>🐶 Com os cães</span><textarea name="bio_caes" maxlength="600">${esc(d.bio_caes || '')}</textarea></label>` : ''}
          ${d.especialidade !== 'caes' ? `<label class="campo"><span>🐱 Com os gatos</span><textarea name="bio_gatos" maxlength="600">${esc(d.bio_gatos || '')}</textarea></label>` : ''}</section>
        ${rod ? '' : `<section class="cartao grade"><h3>🌐 Minha página no site</h3>
          <label class="interruptor"><span><b>Mostrar a minha página no site</b><br><small class="sub">${urlPag ? esc(urlPag.replace(/^https?:\/\//, '')) : ''}</small></span><input type="checkbox" class="chave" name="publicada" ${pg.publicada !== false ? 'checked' : ''}></label>
          <label class="campo"><span>Título (uma frase sua)</span><input type="text" name="titulo" maxlength="90" value="${esc(pg.titulo || '')}" placeholder="Ex.: Do salão dos grandes hotéis para a casa do seu pet"></label>
          <label class="campo"><span>Minha história</span><textarea name="historia" maxlength="2500" style="min-height:150px" placeholder="Conte como começou, o que te move… Pule uma linha para começar outro parágrafo.">${esc(pg.historia || '')}</textarea></label>
          <label class="campo"><span>O que eu mais amo fazer com os pets (um por linha, até 6)</span><textarea name="ama" placeholder="Passeios longos no fim da tarde">${esc(linhas(pg.ama))}</textarea></label>
          <label class="campo"><span>Curiosidades sobre mim (uma por linha, até 6)</span><textarea name="curiosidades" placeholder="Tenho um cachorro chamado Thor">${esc(linhas(pg.curiosidades))}</textarea></label>
          <label class="campo"><span>Formação e cursos (um por linha, até 6)</span><textarea name="formacao" placeholder="Primeiros socorros para pets">${esc(linhas(pg.formacao))}</textarea></label>
          <div class="g2"><label class="campo"><span>Cuido de pets desde (ano)</span><input name="desde" type="number" inputmode="numeric" min="1950" max="${new Date().getFullYear()}" value="${esc(pg.desde || '')}"></label>
            <label class="campo"><span>No site, chamar de</span><select name="artigo"><option value="">automático</option><option value="o" ${pg.artigo === 'o' ? 'selected' : ''}>o ${esc(nome1(d.nome))}</option><option value="a" ${pg.artigo === 'a' ? 'selected' : ''}>a ${esc(nome1(d.nome))}</option></select></label></div>
          ${ehDono() ? `<label class="campo"><span>Endereço da página (só letras e números)</span><input type="text" name="slug" maxlength="30" value="${esc(d.slug || '')}" pattern="[a-z0-9-]+"></label>` : ''}
          <div class="campo"><span>Fotos da página (até 6) — só fotos suas, nada de clientes sem autorização</span><div class="mp-fotos" id="mp-fotos"></div></div></section>`}
        <div class="mp-salvar"><div class="msg" id="mp-msg"></div><button class="bt laranja cheio">💾 Salvar perfil</button></div>
      </form></div>`;
    const $ = (x) => el.querySelector(x); const f = $('#mp-form');
    const previa = () => { $('#mp-previa').innerHTML = `<div class="mp-qc">${P.fotoV({ nome: d.nome, foto, cor }, 76)}<div><small>QUEM VAI NA SUA CASA</small><b>${esc(nome1(d.nome))}</b><span class="selo-v ${rod ? 'rod' : ''}">${rod ? '✔ Parceiro verificado · Grupo Rodrigues' : '✔ Equipe Pata & Lar'}</span>${f.frase.value.trim() ? `<em>“${esc(f.frase.value.trim())}”</em>` : ''}</div></div>`;
      $('#mp-foto').innerHTML = P.fotoV({ nome: d.nome, foto, cor }, 128); el.querySelector('.mp-topo').style.setProperty('--pc', cor); };
    const desenharFotos = () => { const box = $('#mp-fotos'); if (!box) return;
      box.innerHTML = fotos.map((id, i) => `<div class="mp-ft"><img src="${P.img(id)}" alt=""><button type="button" data-tirar="${i}" aria-label="Tirar foto">✕</button></div>`).join('') + (fotos.length < 6 ? `<label class="mp-ft novo">＋<input type="file" accept="image/*" id="mp-ft-arq"></label>` : ''); };
    previa(); desenharFotos();
    f.frase.addEventListener('input', previa);
    el.addEventListener('click', (ev) => {
      const c = ev.target.closest('[data-cor]'); if (c) { cor = c.dataset.cor; el.querySelectorAll('.mp-cor').forEach((x) => x.classList.toggle('on', x === c)); previa(); }
      const t = ev.target.closest('[data-tirar]'); if (t) { fotos.splice(Number(t.dataset.tirar), 1); desenharFotos(); }
    });
    el.addEventListener('change', async (ev) => {
      if (ev.target.id === 'mp-arq' && ev.target.files[0]) { try { P.toast('Enviando a foto…'); foto = await P.enviarFoto(ev.target.files[0], { dono_tipo: 'equipe', dono_id: id, tipo: 'equipe' }); previa(); P.toast('Foto pronta. Toque em Salvar perfil.'); } catch (e) { P.toast(e.message); } }
      if (ev.target.id === 'mp-ft-arq' && ev.target.files[0]) { try { P.toast('Enviando a foto…'); fotos.push(await P.enviarFoto(ev.target.files[0], { dono_tipo: 'equipe', dono_id: id, tipo: 'equipe' })); desenharFotos(); } catch (e) { P.toast(e.message); } }
    });
    f.onsubmit = async (ev) => {
      ev.preventDefault(); const m = $('#mp-msg'); const bt = f.querySelector('.mp-salvar .bt'); bt.disabled = true;
      const lista = (n) => (f[n] ? f[n].value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 6) : []);
      try {
        const b = { foto, cor, frase: f.frase.value.trim(), bio: f.bio.value.trim() }; if (f.bio_caes) b.bio_caes = f.bio_caes.value.trim(); if (f.bio_gatos) b.bio_gatos = f.bio_gatos.value.trim();
        await P.api('PUT', '/admin/equipe/' + id, b);
        if (!rod) {
          const pb = { pagina: { titulo: f.titulo.value.trim(), historia: f.historia.value.trim(), ama: lista('ama'), curiosidades: lista('curiosidades'), formacao: lista('formacao'), desde: f.desde.value ? Number(f.desde.value) : null, artigo: f.artigo.value, publicada: f.publicada.checked, fotos } };
          if (f.slug) pb.slug = f.slug.value.trim().toLowerCase();
          const r = await P.api('PUT', `/admin/equipe/${id}/pagina`, pb); d.slug = r.slug;
        }
        if (meu) Object.assign(P.eu, { foto, cor, frase: b.frase });
        const e = (P.equipe || []).find((x) => Number(x.id) === id); if (e) Object.assign(e, { foto, cor, frase: b.frase });
        P.desenharPerfil && P.desenharPerfil();
        msg(m, 'Perfil salvo ✅ O site e a área do cliente já mostram assim.', true); P.toast('Perfil salvo ✅');
      } catch (e) { msg(m, e.message); } finally { bt.disabled = false; }
    };
  };
  P.telas.meuperfil.titulo = 'Meu perfil';

  // ================================================================ 🎬 Início: destaque + prateleiras
  const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const petsTxt = (v) => (v.pets || []).map((p) => p.nome).join(' e ') || 'Visita';
  // (v5.8.30) 🐱 o personagem com as cores do pet de verdade (tirado da foto) + a foto no cantinho; sem foto: o desenho padrão com a cor da espécie
  const artePet = (v, tam) => { const p = (v.pets || [])[0]; if (p && P.petComFoto) return P.petComFoto(p, tam || 96); return (p || {}).especie === 'gato' ? Ilustra.gato : Ilustra.cao; };
  const pct = (v) => (v.rotina_total ? Math.round(v.rotina_feitos / v.rotina_total * 100) : 0);
  function heroi(d, pedidos) {
    const hoje = d.hoje || []; const agora = hoje.find((v) => v.status === 'em_andamento'); const prox = agora || hoje.find((v) => v.status === 'agendada');
    const eu = P.perfilAtual() || P.eu || {}; const h = new Date().getHours(); const ola = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const chip = `<button type="button" class="nf-eu" data-nf-perfis aria-label="Trocar de perfil">${P.fotoV(eu, 34)}<span>${esc(nome1(eu.nome))}</span><i aria-hidden="true">⇄</i></button>`;
    if (prox) {
      const rotulo = agora ? '● AGORA · em andamento' : `PRÓXIMA VISITA · ${esc(prox.inicio)}`;
      return `<section class="nf-heroi ${agora ? 'agora' : ''}"><div class="nf-arte" aria-hidden="true">${artePet(prox, 220)}</div><div class="nf-txt">${chip}<small class="nf-rot">${rotulo}</small>
        <h2>${esc(petsTxt(prox))}</h2><p>${esc(nome1(prox.cliente))}${prox.bairro ? ' · ' + esc(prox.bairro) : ''} · ${esc(prox.inicio)} às ${esc(prox.termino)}${prox.cuidador && !P.perfilId() ? ' · ' + esc(nome1(prox.cuidador)) : ''}</p>
        ${agora && prox.rotina_total ? `<div class="nf-barra"><i style="width:${pct(prox)}%"></i></div><small class="nf-sub">${prox.rotina_feitos} de ${prox.rotina_total} itens feitos</small>` : ''}
        <div class="nf-bts"><button type="button" class="nf-play" data-nf-visita="${prox.id}">▶ ${agora ? 'Continuar a visita' : 'Abrir a visita'}</button>${prox.cliente_id ? `<button type="button" class="nf-info" data-nf-ir="clientes/${prox.cliente_id}">ⓘ Ver o cliente</button>` : ''}</div></div></section>`;
    }
    if (pedidos.length && !(P.eu && P.eu.perfil_restrito)) return `<section class="nf-heroi"><div class="nf-arte" aria-hidden="true">${Ilustra.gato}</div><div class="nf-txt">${chip}<small class="nf-rot">ESPERANDO VOCÊ</small><h2>${pedidos.length} pedido${pedidos.length > 1 ? 's' : ''} para verificar</h2><p>Confira, ajuste se precisar e forme a equipe.</p><div class="nf-bts"><button type="button" class="nf-play" data-nf-ir="pedidos">▶ Verificar agora</button></div></div></section>`;
    return `<section class="nf-heroi"><div class="nf-arte" aria-hidden="true">${Ilustra.cao}</div><div class="nf-txt">${chip}<small class="nf-rot">${ola.toUpperCase()}</small><h2>Dia livre por aqui</h2><p>${(d.proximas || []).length ? 'Confira o que vem nos próximos dias.' : 'Nenhuma visita marcada para hoje.'}</p><div class="nf-bts"><button type="button" class="nf-play" data-nf-ir="agenda">▶ Abrir a agenda</button></div></div></section>`;
  }
  const fila = (titulo, itens, ver) => (itens ? `<section class="nf-fila"><div class="nf-fila-cab"><h3>${titulo}</h3>${ver ? `<button type="button" data-nf-ir="${ver}">Ver tudo ›</button>` : ''}</div><div class="nf-trilho-box"><button type="button" class="nf-seta esq" aria-label="Voltar">‹</button><div class="nf-trilho">${itens}</div><button type="button" class="nf-seta dir" aria-label="Avançar">›</button></div></section>` : '');
  const ST = { agendada: 'Agendada', em_andamento: 'Agora', feita: 'Feita ✅', dispensada: 'Dispensada', falta: 'Não aconteceu' };
  const cartaoHoje = (v) => `<button type="button" class="nf-card st-${esc(v.status)}" data-nf-visita="${v.id}"><span class="nf-capa">${artePet(v, 84)}<b class="nf-hora">${esc(v.inicio)}</b><i class="nf-st">${esc(ST[v.status] || v.status)}</i>${v.status === 'em_andamento' && v.rotina_total ? `<span class="nf-barra"><i style="width:${pct(v)}%"></i></span>` : ''}</span>
    <span class="nf-legenda"><b>${esc(petsTxt(v))}</b><small>${esc(nome1(v.cliente))}${v.bairro ? ' · ' + esc(v.bairro) : ''}</small></span></button>`;
  const cartaoProx = (v) => { const dt = new Date(v.data + 'T12:00:00'); return `<button type="button" class="nf-card mini" data-nf-visita="${v.id}"><span class="nf-capa dia"><b>${dt.getDate()}</b><small>${DSEM[dt.getDay()]} · ${esc(v.inicio)}</small></span><span class="nf-legenda"><b>${esc(nome1(v.cliente))}</b></span></button>`; };
  // (v5.8.29) próximos dias AGRUPADOS: um cartão por dia, com os horários e os clientes (sem repetir o mesmo dia várias vezes)
  const cartoesDias = (prox, adm) => { const dias = [...new Set(prox.map((v) => v.data))].slice(0, 10);
    return dias.map((dt) => { const vs = prox.filter((v) => v.data === dt); const dd = new Date(dt + 'T12:00:00'); const clis = [...new Set(vs.map((v) => nome1(v.cliente)))];
      return `<button type="button" class="nf-card mini" ${adm ? 'data-nf-ir="montar"' : 'data-nf-ir="agenda"'}><span class="nf-capa dia"><b>${dd.getDate()}</b><small>${DSEM[dd.getDay()]} · ${vs.length} horário${vs.length > 1 ? 's' : ''}</small><small class="nf-hs">${esc(vs.map((v) => v.inicio).join(' · '))}</small></span><span class="nf-legenda"><b>${esc(clis.slice(0, 2).join(' e '))}${clis.length > 2 ? ' +' + (clis.length - 2) : ''}</b></span></button>`; }).join(''); };
  const cartaoPedido = (k) => `<button type="button" class="nf-card pedido" data-nf-ir="pedidos"><span class="nf-capa ped">${P.ava(k.cliente, k.cliente_foto)}<i class="nf-st">${k.plano === 'passeio' ? 'Passeio' : 'Em casa'}</i></span><span class="nf-legenda"><b>${esc(nome1(k.cliente))}</b><small>a partir de ${esc(P.dataBR ? P.dataBR(k.inicio) : k.inicio)}${k.valor_total ? ' · ' + (P.brl0 ? P.brl0(k.valor_total) : k.valor_total) : ''}</small></span></button>`;
  const ATALHOS = [['agenda', '🗓️', 'Agenda', '#FF8A3D,#FFC94A'], ['clientes', '🏡', 'Clientes', '#9B7BD8,#E85D75'], ['visitas', '🐾', 'Visitas de hoje', '#2FA37A,#7BD3A8'], ['diario', '📸', 'Diário', '#4C9BE8,#9AD0FF'],
    ['financeiro', '💰', 'Dinheiro', '#C9A227,#FFE08A'], ['valores', '💲', 'Valores', '#FFC94A,#FF8A3D'], ['galeria', '🖼️', 'Galeria do site', '#E85D75,#FFB4C0'], ['site', '🌐', 'Editar o site', '#7A5C48,#D9B79A'], ['meuperfil', '👤', 'Meu perfil', '#FF8A3D,#E85D75'],
    ['equipe', '👥', 'Perfis e equipe', '#4C9BE8,#9B7BD8'], ['ponto', '⏱️', 'Folha de ponto', '#2FA37A,#4C9BE8'], ['termos', '📜', 'Termo de uso', '#9B7BD8,#CDB8FF'], ['montar', '🗓️', 'Montar escala', '#FF8A3D,#E85D75'], ['feitas', '📚', 'Escalas feitas', '#2FA37A,#9AD0FF']];
  // (v5.8.18) Administrador: o destaque é a escala da empresa (não uma visita para fazer)
  function heroiAdmin(todas, d) {
    const agoraMin = (d.agora && d.agora.min) || 0; const andando = todas.filter((v) => v.status === 'em_andamento').length; const feitas = todas.filter((v) => v.status === 'feita').length;
    const atras = todas.filter((v) => v.status === 'agendada' && v.ini != null && v.ini + 15 < agoraMin).length; const total = todas.length;
    return `<section class="nf-heroi"><div class="nf-arte" aria-hidden="true">${Ilustra.cao}</div><div class="nf-txt"><small class="nf-rot">🛠 ESCALA DE HOJE</small>
      <h2>${total ? `${total} horário${total > 1 ? 's' : ''} · ${feitas} feito${feitas === 1 ? '' : 's'}` : 'Nenhum horário hoje'}</h2>
      <p>${andando ? `● ${andando} acontecendo agora` : 'Ninguém em visita agora'}${atras ? ` · ⚠️ ${atras} sem ponto de entrada` : ''}</p>
      <div class="nf-bts"><button type="button" class="nf-play" data-nf-ir="montar">▶ Abrir Montar escala</button><button type="button" class="nf-info" data-nf-ir="feitas">📚 Escalas feitas</button></div></div></section>`;
  }
  async function montarNetflix(el) {
    if (!el.isConnected || el.querySelector('.nf')) return;
    const pf = P.perfilId ? P.perfilId() : null;
    const temPed = P.MENU.some((m) => m.k === 'pedidos');
    let [d, ped] = await Promise.all([P.api('GET', '/admin/ponto/hoje' + (pf ? '?perfil=' + pf : '')).catch(() => ({ hoje: [], proximas: [] })), temPed ? P.api('GET', '/admin/pedidos?status=em_analise').catch(() => []) : Promise.resolve([])]);
    if (!el.isConnected || el.querySelector('.nf')) return;
    // (v5.8.18) a frente mostra só o que falta fazer hoje, na ordem; o que terminou vai para "Escalas feitas"
    const todas = d.hoje || []; const hoje = todas.filter((v) => v.status === 'agendada' || v.status === 'em_andamento'); d = { ...d, hoje };
    const adm = !!(P.modoPainel && P.modoPainel() === 'admin');
    const prox = (d.proximas || []).filter((v) => !d.agora || v.data !== d.agora.data).slice(0, 14);
    const atalhos = ATALHOS.filter(([k]) => P.MENU.some((m) => m.k === k) || (k === 'visitas' && P.telas.visitas)).map(([k, e, n, g]) => `<button type="button" class="nf-atalho" data-nf-ir="${k}" style="--g1:${g.split(',')[0]};--g2:${g.split(',')[1]}"><i aria-hidden="true">${e}</i><b>${esc(n)}</b></button>`).join('');
    const box = document.createElement('div'); box.className = 'nf';
    // (v5.8.29) Administrador: a frente é OPERAÇÃO (quem trabalha, alertas, próximos dias da equipe). A escala com os clientes fica em "Escalas de hoje".
    if (adm && P.inicioAdmin) { box.innerHTML = '<div class="ia-wrap"><p class="sub">Carregando a operação de hoje…</p></div>' + fila('Pedidos do site para aceitar', (ped || []).length ? ped.map(cartaoPedido).join('') : '', 'pedidos') + fila('Atalhos', atalhos, null); P.inicioAdmin(box.querySelector('.ia-wrap')).catch(() => {}); }
    else box.innerHTML = (adm ? heroiAdmin(todas, d) : heroi(d, ped || [])) + (adm ? fila('Escala de hoje', hoje.length ? hoje.map((v) => cartaoHoje(v).replace(/data-nf-visita="\d+"/, 'data-nf-ir="montar"')).join('') : '', 'montar') : fila('Sua fila de hoje', hoje.length ? hoje.map(cartaoHoje).join('') : '', 'visitas')) + fila(P.eu && P.eu.perfil_restrito ? 'Pedidos que o Administrador passou para você' : 'Esperando você', (ped || []).length ? ped.slice(0, 12).map(cartaoPedido).join('') : '', 'pedidos')
      + fila('Próximos dias', prox.length ? cartoesDias(prox, adm) : '', adm ? 'montar' : 'agenda') + fila('Atalhos', atalhos, null);
    el.prepend(box);
    box.querySelectorAll('.nf-trilho-box').forEach((tb) => { const t = tb.querySelector('.nf-trilho'); const at = () => { tb.classList.toggle('no-inicio', t.scrollLeft < 8); tb.classList.toggle('no-fim', t.scrollLeft + t.clientWidth >= t.scrollWidth - 8); }; t.addEventListener('scroll', at, { passive: true }); at(); });
    box.addEventListener('click', (ev) => {
      const s = ev.target.closest('.nf-seta'); if (s) { const t = s.parentNode.querySelector('.nf-trilho'); t.scrollBy({ left: (s.classList.contains('dir') ? 1 : -1) * t.clientWidth * 0.85, behavior: 'smooth' }); return; }
      if (ev.target.closest('[data-nf-perfis]')) { ev.stopPropagation(); return P.escolherPerfil(); }
      const v = ev.target.closest('[data-nf-visita]'); if (v) { ev.stopPropagation(); return P.abrirVisita ? P.abrirVisita(Number(v.dataset.nfVisita)) : (location.hash = '#/visitas'); }
      const ir = ev.target.closest('[data-nf-ir]'); if (ir) { ev.stopPropagation(); location.hash = '#/' + ir.dataset.nfIr; }
    });
  }
  // embrulha a tela de Início que estiver valendo (a do TuTu ou a do perfil/freelancer)
  function instalarInicio() {
    const atual = P.telas.inicio; if (!atual || atual.nf) return;
    const novo = async function (el, partes) { await atual.call(this, el, partes); try { await montarNetflix(el); } catch (e) { /* o Início de sempre continua */ } };
    novo.nf = true; novo.titulo = atual.titulo || 'Início'; P.telas.inicio = novo;
  }
  instalarInicio();

  // ================================================================ Configurações: visual do painel
  const cfgOrig = P.telas.config;
  P.telas.config = async function (el, partes) {
    await cfgOrig.call(this, el, partes); if (!el.isConnected) return;
    const t = temaAtual();
    const card = `<div class="cartao grade" id="cfg-tema"><h2>🎬 Visual do painel</h2><div class="tema-ops"><button type="button" class="tema-op cinema ${t === 'cinema' ? 'on' : ''}" data-tema-p="cinema"><i></i><b>Cinema</b><small>escuro, estilo Netflix</small></button><button type="button" class="tema-op claro ${t === 'claro' ? 'on' : ''}" data-tema-p="claro"><i></i><b>Claro</b><small>creme, como antes</small></button></div>
      <button type="button" class="bt claro" data-ir="meuperfil">👤 Meu perfil, foto e página no site</button></div>`;
    const ref = el.querySelector('.titulo-tela'); if (ref) ref.insertAdjacentHTML('afterend', card); else el.insertAdjacentHTML('afterbegin', card);
    el.querySelector('#cfg-tema').addEventListener('click', (ev) => { const b = ev.target.closest('[data-tema-p]'); if (!b) return; P.mudarTema(b.dataset.temaP === 'cinema'); const ch = el.querySelector('#tema-escuro'); if (ch) ch.checked = b.dataset.temaP === 'cinema'; el.querySelectorAll('[data-tema-p]').forEach((x) => x.classList.toggle('on', x === b)); });
  };
  // o freelancer tem a própria tela de Minha conta: troca depois do modo freelancer
  const freela2 = P.modoFreela;
  if (freela2) P.modoFreela = function () { const r = freela2.apply(this, arguments); const c = P.telas.config; if (c && !c.nf) { const n = async function (el, partes) { await c.call(this, el, partes); if (!el.isConnected || el.querySelector('#cfg-tema')) return; el.insertAdjacentHTML('afterbegin', `<div class="cartao" id="cfg-tema"><button type="button" class="bt laranja cheio" data-ir="meuperfil">👤 Meu perfil: foto, frase e página</button></div>`); }; n.nf = true; n.titulo = c.titulo; P.telas.config = n; } return r; };
})();
