// (v5.8.22) 💳 CARTÕES DOS PETS PARA IMPRIMIR (Administrador)
//  Cada pet com o cartão do nível dele (Filhote → Lenda), frente e verso, tamanho de cartão de crédito (85,6 × 54 mm),
//  8 por folha A4, com o QR code do site no verso. Imprime, recorta, cola frente com verso e plastifica.
(function () {
  const P = window.P; if (!P) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const ehAdmin = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId()));
  if (!P.MENU.some((m) => m.k === 'cartoes')) { const i = P.MENU.findIndex((m) => m.k === 'clientes'); P.MENU.splice(i >= 0 ? i + 1 : P.MENU.length, 0, { k: 'cartoes', n: 'Cartões dos pets', i: 'estrela', cor: '#FFE29A' }); }
  let D = null, sel = new Set(), fNv = '', fBusca = '';
  const num = (id) => String(id).padStart(6, '0').replace(/(\d{3})(\d{3})/, '$1 $2');
  const desde = (d) => (d ? new Date(d).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '') : '');

  const frente = (c) => `<div class="pc pc-f nv-${c.nivel.id}"><span class="pc-brilho"></span>
    <div class="pc-topo"><span class="pc-marca">${esc(D.marca)}</span><span class="pc-nivel">${c.nivel.emoji} ${esc(c.nivel.nome)}</span></div>
    <div class="pc-meio"><div class="pc-foto">${P.fotoPet({ foto: c.foto, especie: c.especie, nome: c.nome })}</div><div class="pc-nome"><small>Cartão ${esc(c.nivel.nome)}</small><b>${esc(c.nome)}</b><span>Tutor: ${esc(String(c.cliente).split(' ').slice(0, 2).join(' '))}</span></div></div>
    <div class="pc-base"><span class="pc-num">Nº ${num(c.pet_id)}</span><span class="pc-desde">membro desde ${esc(desde(c.cliente_desde))}</span></div></div>`;
  const verso = (c) => `<div class="pc pc-v nv-${c.nivel.id}">
    <div class="pc-v-esq"><b class="pc-v-marca">${esc(D.marca)}</b><small>Cuidado com cães e gatos na casa deles</small>
      <ul class="pc-v-lista"><li>📸 Fotos e diário de cada visita</li><li>🗓️ Agenda e horários</li><li>🏆 ${esc(c.nome)} sobe de nível a cada cuidado</li></ul>
      ${D.numeros.length ? `<div class="pc-v-zap">${D.numeros.map((n) => `<span>💬 ${esc(n.nome)} ${esc(n.numero)}</span>`).join('')}</div>` : ''}</div>
    <div class="pc-v-qr">${D.qr ? `<img src="${D.qr}" alt="QR code do site">` : ''}<small>Aponte a câmera</small><span>${esc(D.site.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</span></div></div>`;

  P.telas.cartoes = async function (el) {
    if (!ehAdmin()) { el.innerHTML = P.vazio('Os cartões ficam no perfil Administrador.'); return; }
    el.innerHTML = P.carregando('Montando os cartões…');
    D = await P.api('GET', '/admin/cartoes/imprimir'); if (!el.isConnected) return;
    if (!sel.size) D.cartoes.forEach((c) => sel.add(c.pet_id));
    desenhar(el);
  };
  P.telas.cartoes.titulo = 'Cartões dos pets';
  function desenhar(el) {
    const q = fBusca.toLowerCase();
    const l = D.cartoes.filter((c) => (!fNv || c.nivel.id === fNv) && (!q || `${c.nome} ${c.cliente}`.toLowerCase().includes(q)));
    const nSel = D.cartoes.filter((c) => sel.has(c.pet_id)).length;
    const cont = {}; D.cartoes.forEach((c) => { cont[c.nivel.id] = (cont[c.nivel.id] || 0) + 1; });
    el.innerHTML = `<div class="ct">
      <section class="ct-hero"><div><small>💳 Cartões dos pets</small><h2>Imprima e entregue plastificado</h2><p>Cada pet com o cartão do nível dele e o QR code do site no verso. Tamanho de cartão de crédito, 8 por folha A4.</p></div>
        <button class="bt laranja" data-ct="imprimir" ${nSel ? '' : 'disabled'}>🖨️ Imprimir ${nSel} ${nSel === 1 ? 'cartão' : 'cartões'}</button></section>
      <div class="chips">${[['', `Todos · ${D.cartoes.length}`], ...D.niveis.filter((n) => cont[n.id]).map((n) => [n.id, `${n.emoji} ${n.nome} · ${cont[n.id]}`])].map(([k, t]) => `<button class="chip-bt ${fNv === k ? 'sel' : ''}" data-ctn="${k}">${esc(t)}</button>`).join('')}</div>
      <div class="ct-barra"><div class="busca" style="flex:1">${P.ICO.lupa}<input type="search" id="ct-b" placeholder="Pet ou tutor" value="${esc(fBusca)}"></div><button class="bt peq claro" data-ct="todos">Marcar todos</button><button class="bt peq claro" data-ct="nenhum">Desmarcar</button></div>
      ${l.length ? `<div class="ct-grade">${l.map((c) => `<label class="ct-item ${sel.has(c.pet_id) ? 'on' : ''}"><input type="checkbox" data-cts="${c.pet_id}" ${sel.has(c.pet_id) ? 'checked' : ''}><div class="ct-par"><div class="ct-esc">${frente(c)}</div><div class="ct-esc">${verso(c)}</div></div><span class="ct-info"><b>${esc(c.nome)}</b> · ${esc(c.cliente)} · ${c.pontos} pts</span></label>`).join('')}</div>` : P.vazio('Nenhum pet aqui.')}
      <details class="cfg-sec"><summary><span class="cfg-ic">✂️</span><span><b>Como imprimir e plastificar</b><small>Papel, impressora e recorte</small></span></summary><div class="cfg-corpo"><ol class="ct-passos">
        <li>Use papel fotográfico ou couchê 180 a 250 g (fica firme e com cor bonita).</li><li>Na janela de impressão: <b>A4</b>, <b>margens: nenhuma/padrão</b>, <b>escala 100%</b> e ligue <b>"gráficos de fundo"</b> (senão as cores somem).</li>
        <li>Sai uma folha com as frentes e outra com os versos, na mesma posição. Impressora frente e verso: escolha "virar pela borda longa".</li><li>Recorte nas marquinhas, cole frente com verso (ou imprima frente e verso) e plastifique em bolsa 0,10 a 0,15 mm.</li></ol></div></details></div>`;
    el.oninput = (ev) => { if (ev.target.id === 'ct-b') { fBusca = ev.target.value.trim(); const p0 = ev.target.selectionStart; desenhar(el); const n = el.querySelector('#ct-b'); n.focus(); try { n.setSelectionRange(p0, p0); } catch (e) { /* ok */ } } };
    el.onchange = (ev) => { const c = ev.target.closest('[data-cts]'); if (c) { const id = Number(c.dataset.cts); if (c.checked) sel.add(id); else sel.delete(id); desenhar(el); } };
    el.onclick = (ev) => { const n = ev.target.closest('[data-ctn]'); if (n) { fNv = n.dataset.ctn; return desenhar(el); }
      const b = ev.target.closest('[data-ct]'); if (!b) return;
      if (b.dataset.ct === 'todos') { l.forEach((c) => sel.add(c.pet_id)); return desenhar(el); }
      if (b.dataset.ct === 'nenhum') { l.forEach((c) => sel.delete(c.pet_id)); return desenhar(el); }
      if (b.dataset.ct === 'imprimir') imprimir(); };
  }
  function imprimir() {
    const l = D.cartoes.filter((c) => sel.has(c.pet_id)); if (!l.length) return;
    const folhas = []; for (let i = 0; i < l.length; i += 8) folhas.push(l.slice(i, i + 8));
    // verso espelhado na horizontal (impressora frente e verso, borda longa): a coluna da direita vira a da esquerda
    const espelha = (g) => { const o = []; for (let i = 0; i < g.length; i += 2) { o.push(g[i + 1] || null, g[i]); } return o; };
    let box = document.getElementById('area-impressao'); if (box) box.remove(); box = document.createElement('div'); box.id = 'area-impressao';
    box.innerHTML = folhas.map((g) => `<section class="folha-a4"><div class="a4-grade">${g.map((c) => `<div class="a4-cel">${frente(c)}</div>`).join('')}</div><small class="a4-rot">Frentes · ${esc(D.marca)}</small></section>
      <section class="folha-a4"><div class="a4-grade">${espelha(g).map((c) => `<div class="a4-cel">${c ? verso(c) : ''}</div>`).join('')}</div><small class="a4-rot">Versos</small></section>`).join('');
    document.body.appendChild(box); document.body.classList.add('imprimindo');
    const fim = () => { document.body.classList.remove('imprimindo'); box.remove(); window.removeEventListener('afterprint', fim); };
    window.addEventListener('afterprint', fim);
    const imgs = [...box.querySelectorAll('img')]; Promise.all(imgs.map((i) => (i.complete ? 1 : new Promise((ok) => { i.onload = i.onerror = ok; })))).then(() => setTimeout(() => { window.print(); setTimeout(() => { if (document.body.classList.contains('imprimindo') && !matchMedia('print').matches) fim(); }, 60000); }, 150));
  }
})();
