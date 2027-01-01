// (v5.6) ↕️ Menu do painel organizado: do mais importante para o menos importante, em grupos.
// E cada perfil arruma do jeito que quiser: em Mais › "Organizar", arrastando pelo ⠿ ou com as setas ↑ ↓.
// Dá para mudar o que fica na barra de baixo (até 5), mudar a ordem dos grupos, renomear e criar grupos.
// A arrumação fica salva no servidor (vale no celular e no tablet) e também no aparelho (abre rápido, mesmo sem internet).
(function () {
  const P = window.P; if (!P) return;
  const esc = P.esc || ((s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  // ordem recomendada: o que mais se usa no dia primeiro; o que quase não se mexe por último
  const RECOMENDADO = [
    ['Dia a dia', ['inicio', 'hoje', 'montar', 'feitas', 'pedidos', 'visitas', 'agenda', 'escala', 'diario', 'ponto', 'aovivo', 'mapa']],
    ['Clientes', ['clientes', 'conversas', 'avisos', 'captacao', 'avaliacoes', 'espera', 'patinhas', 'termos']],
    ['Dinheiro', ['financeiro', 'valores', 'contratos', 'planos', 'loja']],
    ['Site', ['site', 'vitrine', 'galeria', 'prints', 'bairros', 'letreiro', 'qrcode']],
    ['Equipe', ['equipe', 'meuperfil', 'rotinas', 'rodrigues']],
    ['Flow IPTV', ['flow']],   // (v5.8) o negócio do IPTV: separado da pet, só no Administrador
    ['Sistema', ['instalar', 'avisoscel', 'config', 'senhas', 'auditoria']]
  ];
  // (v5.8.33) Administrador: menu reorganizado por assunto (tudo de escala junto, depois clientes, dinheiro…)
  const RECOMENDADO_ADM = [
    ['🗓️ Escalas', ['montar', 'hoje', 'feitas', 'escala', 'ponto', 'aovivo', 'mapa', 'cartoes']],
    ['🐾 Clientes', ['clientes', 'pedidos', 'conversas', 'avisos', 'avaliacoes', 'espera', 'patinhas', 'captacao', 'termos']],
    ['💰 Dinheiro', ['financeiro', 'contratos', 'valores', 'planos', 'loja']],
    ['👥 Equipe', ['equipe', 'rotinas', 'rodrigues', 'meuperfil']],
    ['🌐 Site dos clientes', ['site', 'galeria', 'vitrine', 'prints', 'bairros', 'letreiro', 'qrcode']],
    ['📺 Flow IPTV', ['flow']],
    ['⚙️ Sistema', ['config', 'senhas', 'auditoria', 'instalar', 'avisoscel']]
  ];
  const VERSAO_MENU = 2;   // arrumação salva antes disso: o Administrador recebe a nova ordem (os nomes trocados continuam)
  const ehAdmMenu = () => chave() === 'admin';
  const recomendado = () => (ehAdmMenu() ? RECOMENDADO_ADM : RECOMENDADO);
  const MAX_BARRA = 5;
  const chave = () => { const e = P.eu || {}; if (e.papel === 'freelancer') return 'freela:' + e.id; if (e.perfil_restrito) return 'perfil:' + e.id;
    const pf = P.perfilId && P.perfilId(); return pf ? 'perfil:' + pf : 'admin'; };
  const LAY = {}; const buscado = {};
  const lerLocal = (k) => { try { const v = JSON.parse(localStorage.getItem('pet_menu:' + k) || 'null'); return v && Array.isArray(v.barra) ? v : null; } catch (e) { return null; } };
  const gravarLocal = (k, v) => { try { if (v) localStorage.setItem('pet_menu:' + k, JSON.stringify(v)); else localStorage.removeItem('pet_menu:' + k); } catch (e) { /* sem espaço: fica só no servidor */ } };
  const layout = () => { const k = chave(); if (!(k in LAY)) LAY[k] = lerLocal(k); const L = LAY[k];
    if (L && k === 'admin' && (Number(L.v) || 1) < VERSAO_MENU) return L.nomes ? { nomes: L.nomes, velho: true } : null;   // (v5.8.33)
    return L; };

  // monta barra + grupos com os itens que este perfil tem (item novo, que ainda não estava na arrumação, entra no grupo dele)
  function montar(L) {
    const M = P.MENU || []; const por = {}; for (const m of M) por[m.k] = m;
    const usados = new Set(); const pega = (k) => { const m = por[k]; if (!m || usados.has(k)) return null; usados.add(k); return m; };
    const trabalha = !!(P.eu && (P.eu.papel === 'freelancer' || P.eu.perfil_restrito));   // (v5.8.22) TuTu, CARINA e freelancer: Roteiro do dia na barra
    const padraoBarra = () => { const b = (trabalha ? ['inicio', 'roteiro', 'visitas', 'agenda', 'diario'] : ehAdmMenu() ? ['inicio', 'montar', 'pedidos', 'clientes', 'financeiro'] : ['inicio', 'visitas', 'pedidos', 'agenda', 'clientes']).filter((k) => por[k]); if (b.length < 5 && por.montar && por.financeiro) b.push('financeiro'); else if (b.length < 5 && por.diario) b.push('diario'); return b; };   // (v5.8.17) Administrador: dinheiro na barra, não o diário   // a mesma barra de sempre
    if (L && !Array.isArray(L.barra)) L = null;   // (v5.8.33) só os nomes (arrumação antiga)
    let barra = (L ? L.barra : padraoBarra()).map(pega).filter(Boolean);
    if (por.montar && !barra.includes(por.montar)) { usados.add('montar'); barra.splice(Math.min(1, barra.length), 0, por.montar); if (barra.length > MAX_BARRA) { const fora = barra.pop(); usados.delete(fora.k); } }   // (v5.8.17) Administrador: "Montar escala" sempre na barra de baixo
    if (!barra.length && M.length) barra = [pega(M[0].k)];
    const REC = recomendado();
    const grupos = (L ? L.grupos : REC.map(([n, itens]) => ({ n, itens }))).map((g) => ({ n: g.n, itens: (g.itens || []).map(pega).filter(Boolean) }));
    for (const m of M) if (!usados.has(m.k)) { const r = REC.find(([, it]) => it.includes(m.k)); const nome = r ? r[0] : 'Mais';
      let g = grupos.find((x) => x.n === nome); if (!g) { g = { n: nome, itens: [] }; grupos.push(g); } g.itens.push(m); usados.add(m.k); }
    return { barra, grupos };
  }
  function aplicar() {
    if (!Array.isArray(P.MENU) || !P.MENU.length) return null;
    const L = layout(); const nomes = (L && L.nomes) || {};
    for (const m of P.MENU) { if (m.n0 == null) m.n0 = m.n; m.n = String(nomes[m.k] || '').trim() || m.n0; }   // nomes das abas que o administrador trocou
    const o = montar(L); const ordem = o.barra.concat(...o.grupos.map((g) => g.itens));
    for (const m of P.MENU) m.base = o.barra.includes(m);
    P.MENU.sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b)); return o;
  }
  P.organizarMenu = aplicar;

  const bol = (n) => (n ? `<i class="bol">${n > 99 ? '99+' : n}</i>` : '');
  const cnt = (m) => (m.k === 'pedidos' ? ((P.perfilId && P.perfilId()) ? (((P.cont || {}).pedidos_por || {})[P.perfilId()] || 0) : ((P.cont || {}).pedidos || 0)) : m.bol ? ((P.cont || {})[m.bol] || 0) : 0);

  // ---------------- barra de baixo e menu lateral (computador) na ordem arrumada
  const desenharOrig = P.desenharMenus;
  if (desenharOrig) P.desenharMenus = function () {
    const o = aplicar(); const r = desenharOrig.apply(this, arguments); buscarServidor();
    // (v5.7) outra parte do painel pode ter trocado a lista: os nomes trocados valem na barra de baixo também
    { const L = layout(); const nomes = (L && L.nomes) || {};
      for (const m of (P.MENU || [])) { if (m.n0 == null) m.n0 = m.n; m.n = String(nomes[m.k] || '').trim() || m.n0; }
      document.querySelectorAll('#base [data-ir]').forEach((b) => { const m = (P.MENU || []).find((x) => x.k === b.dataset.ir); if (!m) return; const t = [...b.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); if (t) t.textContent = m.n; }); }
    const lado = document.getElementById('lado'); if (!lado || !o) return r;
    const atual = (location.hash.slice(2).split('/')[0]) || 'inicio';
    const bt = (m) => `<button data-ir="${m.k}" class="${m.k === atual ? 'ativo' : ''}"><span class="ic">${P.ICO[m.i] || ''}</span>${esc(m.n)}${bol(cnt(m))}</button>`;
    lado.innerHTML = `<label class="lado-busca"><span aria-hidden="true">🔎</span><input type="search" id="lado-busca" placeholder="Procurar no menu" aria-label="Procurar no menu" autocomplete="off"></label><small class="lado-grupo">Principais</small>${o.barra.map(bt).join('')}`
      + o.grupos.filter((g) => g.itens.some((m) => !m.base)).map((g) => `<small class="lado-grupo">${esc(g.n)}</small>${g.itens.filter((m) => !m.base).map(bt).join('')}`).join('')
      + `<button data-ir="organizar" class="lado-org${atual === 'organizar' ? ' ativo' : ''}"><span class="ic" aria-hidden="true">↕️</span>Organizar o menu</button>`
      + `<button data-sair style="margin-top:auto"><span class="ic">${P.ICO.sair}</span>Sair</button>`;
    ligarBusca(lado.querySelector('#lado-busca'), lado, '[data-ir]', '.lado-grupo');
    return r;
  };
  // (v5.8.33) 🔎 procurar no menu: escreve "escala", "preço", "senha"… e só fica o que combina
  const SINON = { montar: 'escala montar horario remarcar mudar editar agenda', hoje: 'escala hoje dia', feitas: 'escala historico feitas', escala: 'horarios site livres agenda', ponto: 'ponto folha chegada saida', aovivo: 'equipe ao vivo localizacao', mapa: 'mapa', clientes: 'clientes tutores', pedidos: 'pedidos novos', financeiro: 'dinheiro pagamento cobranca pix previsao', contratos: 'cuidados contratos', valores: 'valores precos', planos: 'precos planos', config: 'configuracoes seguranca central tutu', senhas: 'senhas login', equipe: 'perfis equipe carina tutu freelancer', flow: 'flow iptv' };
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function ligarBusca(inp, raiz, selItem, selGrupo) {
    if (!inp) return;
    inp.oninput = () => { const q = norm(inp.value.trim());
      raiz.querySelectorAll(selItem).forEach((b) => { const m = (P.MENU || []).find((x) => x.k === b.dataset.ir); const alvo = norm(b.textContent + ' ' + (m ? m.n0 || '' : '') + ' ' + (SINON[b.dataset.ir] || ''));
        b.style.display = !q || alvo.includes(q) ? '' : 'none'; });
      raiz.querySelectorAll(selGrupo).forEach((g) => { g.style.display = q ? 'none' : ''; });
      raiz.querySelectorAll('.mais-grupo').forEach((g) => { g.style.display = !q || [...g.querySelectorAll(selItem)].some((b) => b.style.display !== 'none') ? '' : 'none'; });
    };
    inp.onkeydown = (ev) => { if (ev.key === 'Enter') { const b = [...raiz.querySelectorAll(selItem)].find((x) => x.style.display !== 'none'); if (b) b.click(); } };
  }
  // a arrumação salva no servidor (uma vez por perfil, ao abrir)
  async function buscarServidor() {
    if (!P.eu || !P.api) return; const k = chave(); if (buscado[k]) return; buscado[k] = true;
    try { const j = await P.api('GET', '/admin/menu?chave=' + encodeURIComponent(k)); const v = j && j.layout;
      if (v && JSON.stringify(v) !== JSON.stringify(LAY[k])) { LAY[k] = v; gravarLocal(k, v); if (chave() === k) { P.desenharMenus(); const t = document.getElementById('tela'); if (t && t.querySelector('.mais-org-bt')) P.rotear(); } }
    } catch (e) { buscado[k] = false; }
  }

  // ---------------- tela Mais: grupos na ordem + botão "Organizar"
  const maisOrig = P.telas.mais;
  if (maisOrig) {
    P.telas.mais = async function (el, partes) {
      await maisOrig.call(this, el, partes); if (!el.isConnected) return;
      const o = aplicar(); if (!o) return;
      el.querySelectorAll('.mais-grupo').forEach((s) => s.remove());
      const sair = [...el.querySelectorAll('.mais-grade')].find((g) => g.querySelector('[data-sair]'));
      const html = o.grupos.map((g) => ({ n: g.n, itens: g.itens.filter((m) => !m.base) })).filter((g) => g.itens.length)
        .map((g) => `<section class="mais-grupo"><h3>${esc(g.n)}</h3><div class="mais-grade">${g.itens.map((m) => `<button data-ir="${m.k}"><span class="ic" style="background:${m.cor || '#F3E6D3'}">${P.ICO[m.i] || ''}</span>${esc(m.n)}${bol(cnt(m))}</button>`).join('')}</div></section>`).join('');
      const box = document.createElement('div'); box.className = 'mais-grupos'; box.innerHTML = `<label class="lado-busca mais-busca"><span aria-hidden="true">🔎</span><input type="search" placeholder="Procurar (ex.: escala, preço, senha)" aria-label="Procurar no menu" autocomplete="off"></label>` + html;
      if (sair) sair.before(box); else el.appendChild(box);
      ligarBusca(box.querySelector('.mais-busca input'), box, '[data-ir]', 'h3');
      const tt = el.querySelector('.titulo-tela');
      if (tt && !tt.querySelector('.mais-org-bt')) { tt.insertAdjacentHTML('beforeend', '<button type="button" class="bt peq claro mais-org-bt" data-organizar>↕️ Organizar</button>'); tt.classList.add('com-acao'); }
      const b = el.querySelector('[data-organizar]'); if (b) b.onclick = () => { location.hash = '#/organizar'; };
    };
    P.telas.mais.titulo = maisOrig.titulo;
  }

  // ---------------- tela Organizar (#/organizar): funciona no celular, no tablet e no computador
  P.telas.organizar = async function (el) {
    el.innerHTML = `<div class="titulo-tela"><h1>↕️ Organizar o menu</h1></div><div class="org-raiz"></div>`;
    if (!P.MENU || !P.MENU.length) return; organizar(el.querySelector('.org-raiz'));
    if (P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId())) abasSite(el.querySelector('.org-raiz'));
  };
  P.telas.organizar.titulo = 'Organizar o menu';
  // nomes das abas do SITE (menu de cima do site dos clientes)
  async function abasSite(raiz) {
    const box = document.createElement('section'); box.className = 'cartao org-site'; raiz.appendChild(box);
    let d; try { d = await P.api('GET', '/admin/site-abas'); } catch (e) { box.innerHTML = `<p class="msg">${esc(e.message)}</p>`; return; }
    const NOMES = { area: 'Minha área (cliente com conta)', quanto: 'Quanto custa', como: 'Como funciona', parceiros: 'Parceiros (no menu)', parceiros_titulo: 'Título da página de parceiros', quem: 'Quem somos', bairros: 'Bairros' };
    box.innerHTML = `<h2>🌐 Nomes das abas do site</h2><p class="sub">O que aparece no menu do site dos clientes. Deixe em branco para usar o nome padrão.</p>
      <div class="org-site-grade">${Object.keys(d.padrao).map((k) => `<label class="campo"><span>${esc(NOMES[k] || k)}</span><input type="text" maxlength="30" data-aba-site="${k}" value="${esc(d.nomes[k] || '')}" placeholder="${esc(d.padrao[k])}"></label>`).join('')}</div>
      <button type="button" class="bt laranja" data-salvar-abas-site>Salvar nomes do site</button><div class="msg" id="org-site-msg"></div>`;
    box.querySelector('[data-salvar-abas-site]').onclick = async (ev) => {
      const nomes = {}; box.querySelectorAll('[data-aba-site]').forEach((i) => { nomes[i.dataset.abaSite] = i.value.trim(); });
      ev.target.disabled = true; try { await P.api('PUT', '/admin/site-abas', { nomes }); P.toast('Nomes das abas do site salvos ✅'); } catch (e) { P.toast(e.message); } ev.target.disabled = false;
    };
  }

  // ---------------- modo Organizar (arrastar ou setas)
  function organizar(el) {
    const o = montar(layout());
    const E = { barra: o.barra.map((m) => m.k), grupos: o.grupos.map((g) => ({ n: g.n, itens: g.itens.map((m) => m.k) })), nomes: { ...((layout() || {}).nomes || {}) } };
    const por = {}; for (const m of P.MENU) por[m.k] = m;
    const sair = [...el.querySelectorAll('.mais-grade')].find((g) => g.querySelector('[data-sair]'));
    el.querySelectorAll('.mais-grupos, .mais-grupo').forEach((s) => s.remove()); if (sair) sair.style.display = 'none';
    const bt0 = el.querySelector('[data-organizar]'); if (bt0) bt0.hidden = true;
    let box = el.querySelector('.org'); if (!box) { box = document.createElement('div'); box.className = 'org'; if (sair) sair.before(box); else el.appendChild(box); }
    const listas = () => [E.barra, ...E.grupos.map((g) => g.itens)];
    const linha = (k) => { const m = por[k]; if (!m) return ''; return `<div class="org-item" data-k="${esc(k)}"><span class="org-mao" aria-hidden="true" title="Arraste">⠿</span><span class="ic" style="background:${m.cor || '#F3E6D3'}">${P.ICO[m.i] || ''}</span><input class="org-nome-item" type="text" maxlength="24" data-renomear="${esc(k)}" value="${esc(E.nomes[k] || m.n0 || m.n)}" placeholder="${esc(m.n0 || m.n)}" aria-label="Nome da aba ${esc(m.n0 || m.n)}">
      <button type="button" class="org-seta" data-sobe aria-label="Subir ${esc(m.n)}">↑</button><button type="button" class="org-seta" data-desce aria-label="Descer ${esc(m.n)}">↓</button></div>`; };
    const desenhar = () => {
      box.innerHTML = `<div class="cartao org-dica"><b>↕️ Organize do seu jeito</b><span>Arraste pelo <b>⠿</b> ou use as setas ↑ ↓. Dá para levar um item de um grupo para outro, mudar o que fica na <b>barra de baixo</b> (até ${MAX_BARRA}) e <b>trocar o nome de qualquer aba ou grupo</b>: é só tocar no nome e escrever.</span></div>
        <section class="org-g org-barra"><div class="org-cab"><b>⬇️ Barra de baixo</b><small>${E.barra.length} de ${MAX_BARRA}</small></div><div class="org-lista" data-lista="0">${E.barra.map(linha).join('')}</div></section>
        ${E.grupos.map((g, i) => `<section class="org-g" data-g="${i}"><div class="org-cab"><input class="org-nome" data-nome="${i}" value="${esc(g.n)}" maxlength="30" aria-label="Nome do grupo">
          <button type="button" class="org-seta" data-gsobe="${i}" aria-label="Subir o grupo" ${i ? '' : 'disabled'}>↑</button><button type="button" class="org-seta" data-gdesce="${i}" aria-label="Descer o grupo" ${i < E.grupos.length - 1 ? '' : 'disabled'}>↓</button>
          ${g.itens.length ? '' : `<button type="button" class="org-seta" data-gtira="${i}" aria-label="Tirar o grupo vazio">✕</button>`}</div>
          <div class="org-lista" data-lista="${i + 1}">${g.itens.map(linha).join('') || '<p class="org-vazio">Arraste um item para cá</p>'}</div></section>`).join('')}
        <button type="button" class="bt peq claro" data-gnovo>+ Novo grupo</button>
        <div class="org-acoes"><button type="button" class="bt laranja cheio" data-org-salvar>✅ Pronto, salvar</button><button type="button" class="bt claro" data-org-cancelar>Cancelar</button>
          <button type="button" class="bt claro" data-org-padrao>↺ Voltar à ordem recomendada</button></div><div class="msg" id="org-msg"></div>`;
    };
    const lerNomes = () => { box.querySelectorAll('[data-nome]').forEach((i) => { const g = E.grupos[Number(i.dataset.nome)]; if (g) g.n = i.value.trim().slice(0, 30) || 'Grupo'; });
      box.querySelectorAll('[data-renomear]').forEach((i) => { const k = i.dataset.renomear; const m = por[k]; const v = i.value.trim().slice(0, 24); if (!v || (m && v === (m.n0 || m.n))) delete E.nomes[k]; else E.nomes[k] = v; }); };
    const mover = (k, dir) => {
      lerNomes(); const ls = listas(); const j = ls.findIndex((l) => l.includes(k)); if (j < 0) return; const l = ls[j]; const i = l.indexOf(k);
      if (dir < 0 && i > 0) { l.splice(i, 1); l.splice(i - 1, 0, k); }
      else if (dir > 0 && i < l.length - 1) { l.splice(i, 1); l.splice(i + 1, 0, k); }
      else { const d = ls[j + dir]; if (!d) return; if (d === E.barra && E.barra.length >= MAX_BARRA) return P.toast(`A barra de baixo tem no máximo ${MAX_BARRA}. Tire um de lá antes.`);
        if (l === E.barra && E.barra.length <= 1) return P.toast('Deixe pelo menos 1 item na barra de baixo.');
        l.splice(i, 1); if (dir < 0) d.push(k); else d.unshift(k); }
      desenhar(); const n = box.querySelector(`.org-item[data-k="${k}"] [data-${dir < 0 ? 'sobe' : 'desce'}]`); if (n) n.focus();
    };
    box.onclick = async (ev) => {
      const t = ev.target.closest('button'); if (!t) return;
      const it = t.closest('.org-item');
      if (it && t.dataset.sobe != null) return mover(it.dataset.k, -1);
      if (it && t.dataset.desce != null) return mover(it.dataset.k, 1);
      lerNomes();
      if (t.dataset.gsobe != null) { const i = Number(t.dataset.gsobe); if (i > 0) { const [g] = E.grupos.splice(i, 1); E.grupos.splice(i - 1, 0, g); } return desenhar(); }
      if (t.dataset.gdesce != null) { const i = Number(t.dataset.gdesce); if (i < E.grupos.length - 1) { const [g] = E.grupos.splice(i, 1); E.grupos.splice(i + 1, 0, g); } return desenhar(); }
      if (t.dataset.gtira != null) { E.grupos.splice(Number(t.dataset.gtira), 1); return desenhar(); }
      if (t.dataset.gnovo != null) { if (E.grupos.length >= 12) return P.toast('No máximo 12 grupos.'); E.grupos.push({ n: 'Novo grupo', itens: [] }); desenhar(); const i = box.querySelector(`[data-nome="${E.grupos.length - 1}"]`); if (i) { i.focus(); i.select(); } return; }
      if (t.dataset.orgCancelar != null) { location.hash = '#/mais'; return; }
      if (t.dataset.orgPadrao != null) { if (!confirm('Voltar o menu para a ordem recomendada?')) return; await salvar(null); return; }
      if (t.dataset.orgSalvar != null) { const L = { v: VERSAO_MENU, barra: E.barra.slice(), grupos: E.grupos.filter((g) => g.itens.length || g.n !== 'Novo grupo').map((g) => ({ n: g.n, itens: g.itens.slice() })), nomes: { ...E.nomes } }; await salvar(L); }
    };
    async function salvar(L) {
      const k = chave(); const m = box.querySelector('#org-msg'); const b = box.querySelector('[data-org-salvar]'); if (b) b.disabled = true;
      LAY[k] = L; gravarLocal(k, L);
      try { await P.api('PUT', '/admin/menu', { chave: k, layout: L }); P.toast(L ? 'Menu organizado ✅' : 'Ordem recomendada de volta ✅'); }
      catch (e) { P.toast('Salvo neste aparelho. No servidor: ' + e.message); }
      P.desenharMenus(); P.rotear(); if (m) m.textContent = '';
    }
    // arrastar (dedo ou mouse) pelo ⠿
    box.addEventListener('pointerdown', (ev) => {
      const mao = ev.target.closest('.org-mao'); if (!mao) return; ev.preventDefault(); lerNomes();
      const it = mao.closest('.org-item'); const r0 = it.getBoundingClientRect(); const dy = ev.clientY - r0.top;
      const ph = document.createElement('div'); ph.className = 'org-lugar'; ph.style.height = r0.height + 'px'; it.before(ph);
      it.classList.add('arrastando'); Object.assign(it.style, { position: 'fixed', left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', zIndex: 50 });
      try { mao.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ }
      const mexe = (e) => {
        it.style.top = (e.clientY - dy) + 'px';
        if (e.clientY < 70) window.scrollBy(0, -12); else if (e.clientY > innerHeight - 90) window.scrollBy(0, 12);
        const alvo = document.elementFromPoint(e.clientX, e.clientY); const lista = alvo && alvo.closest && alvo.closest('.org-lista'); if (!lista || !box.contains(lista)) return;
        const vz = lista.querySelector('.org-vazio'); if (vz) vz.remove();
        const irmaos = [...lista.querySelectorAll('.org-item:not(.arrastando)')]; const antes = irmaos.find((x) => { const b = x.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
        if (antes) antes.before(ph); else lista.appendChild(ph);
      };
      const solta = () => {
        mao.removeEventListener('pointermove', mexe); mao.removeEventListener('pointerup', solta); mao.removeEventListener('pointercancel', solta);
        ph.replaceWith(it); it.classList.remove('arrastando'); it.removeAttribute('style');
        const novas = [...box.querySelectorAll('.org-lista')].map((l) => [...l.querySelectorAll('.org-item')].map((x) => x.dataset.k));
        if (!novas[0].length) { P.toast('Deixe pelo menos 1 item na barra de baixo.'); return desenhar(); }
        while (novas[0].length > MAX_BARRA) { const k = novas[0].pop(); (novas[1] || (novas[1] = [])).unshift(k); P.toast(`A barra de baixo tem no máximo ${MAX_BARRA}.`); }
        E.barra = novas[0]; E.grupos.forEach((g, i) => { g.itens = novas[i + 1] || []; }); desenhar();
      };
      mao.addEventListener('pointermove', mexe); mao.addEventListener('pointerup', solta); mao.addEventListener('pointercancel', solta);
    });
    desenhar(); box.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  // ---------------- atalhos do Início na mesma ordem do menu
  const ordenarAtalhos = (raiz) => {
    const l = raiz.querySelector('.nf-fila .nf-atalho') && raiz.querySelector('.nf-atalho').parentNode; if (!l || l.dataset.ord === '1') return;
    const ordem = (P.MENU || []).map((m) => m.k); const pos = (b) => { const i = ordem.indexOf(b.dataset.nfIr); return i < 0 ? 999 : i; };
    const por = {}; for (const m of (P.MENU || [])) por[m.k] = m;
    [...l.querySelectorAll('.nf-atalho')].sort((a, b) => pos(a) - pos(b)).forEach((b) => { const m = por[b.dataset.nfIr]; const t = b.querySelector('b'); if (m && t && m.n0 && m.n !== m.n0) t.textContent = m.n; l.appendChild(b); }); l.dataset.ord = '1';
  };
  try { new MutationObserver(() => { const t = document.getElementById('tela'); if (t && t.querySelector('.nf-atalho')) ordenarAtalhos(t); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { /* navegador antigo */ }
})();
