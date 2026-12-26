// ======================================================================
// Painel v5.1 — 💬 Conversas reais (só no perfil Administrador)
//  Suba o print da conversa, tampe o nome e o número com o dedo (vira borrado), confirme que o tutor autorizou e publique.
//  No site aparece na aba "Conversas reais" e no começo da página, dentro de um celular.
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.ICO.prints = ic('<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M9 7.5h6M9 11h4"/><path d="M10 15.5h5"/>');
  const msg = (el, t, ok) => { if (!el) return; el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; };
  const siteUrl = () => String((P.cfgGeral || {}).site_url || (P.site_url && P.site_url()) || 'https://toca-pet.pages.dev').replace(/\/+$/, '');
  if (!P.MENU.some((m) => m.k === 'prints')) { const i = P.MENU.findIndex((m) => m.k === 'galeria'); const it = { k: 'prints', n: 'Conversas reais', i: 'prints', cor: '#DFF5E6' }; if (i >= 0) P.MENU.splice(i + 1, 0, it); else P.MENU.push(it); }

  // ---------------- editor: tampar nome e número (borrão) antes de publicar
  function editor(arquivo, depois) {
    const f = P.folha('Preparar o print', `<div class="grade"><p class="sub" style="margin:0">Passe o dedo (ou arraste o mouse) em cima do <b>nome</b>, do <b>número</b> e de qualquer dado do cliente: vira um borrão.</p>
      <div class="pr-tela"><canvas id="pr-cv" aria-label="Print da conversa"></canvas></div>
      <div class="linha-bts"><button type="button" class="bt peq claro" id="pr-desfaz">↶ Desfazer</button><button type="button" class="bt peq claro" id="pr-topo">Tampar o topo (nome e foto do contato)</button></div>
      <label class="campo"><span>Legenda (opcional)</span><input type="text" id="pr-leg" maxlength="120" placeholder="Ex.: As duas dormindo depois da brincadeira"></label>
      <label class="interruptor"><span><b>O tutor autorizou mostrar esta conversa</b><br><small class="sub">E o nome e o número dele estão tampados.</small></span><input type="checkbox" class="chave" id="pr-ok"></label>
      <div class="msg" id="pr-msg"></div><button type="button" class="bt laranja cheio" id="pr-pub">📤 Publicar no site</button></div>`);
    const cv = f.querySelector('#pr-cv'); const ctx = cv.getContext('2d'); const img = new Image(); const rets = []; let ini = null, temp = null;
    const borrar = (r) => { const x = Math.round(Math.min(r.x1, r.x2)), y = Math.round(Math.min(r.y1, r.y2)), w = Math.round(Math.abs(r.x2 - r.x1)), h = Math.round(Math.abs(r.y2 - r.y1)); if (w < 4 || h < 4) return;
      const px = Math.max(6, Math.round(Math.min(w, h) / 6)); const t = document.createElement('canvas'); t.width = Math.max(1, Math.round(w / px)); t.height = Math.max(1, Math.round(h / px));
      const tc = t.getContext('2d'); tc.drawImage(cv, x, y, w, h, 0, 0, t.width, t.height); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(t, 0, 0, t.width, t.height, x, y, w, h); ctx.restore(); };
    const desenhar = () => { ctx.drawImage(img, 0, 0, cv.width, cv.height); rets.forEach(borrar); if (temp) { ctx.save(); ctx.strokeStyle = '#FF8A3D'; ctx.lineWidth = Math.max(2, cv.width / 300); ctx.setLineDash([8, 6]); ctx.strokeRect(temp.x1, temp.y1, temp.x2 - temp.x1, temp.y2 - temp.y1); ctx.restore(); } };
    const pos = (ev) => { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) * cv.width / r.width, y: (ev.clientY - r.top) * cv.height / r.height }; };
    P.lerFoto(arquivo, 1600).then((url) => { img.onload = () => { cv.width = img.naturalWidth; cv.height = img.naturalHeight; desenhar(); }; img.src = url; }).catch((e) => msg(f.querySelector('#pr-msg'), e.message));
    cv.addEventListener('pointerdown', (ev) => { ev.preventDefault(); cv.setPointerCapture(ev.pointerId); ini = pos(ev); temp = { x1: ini.x, y1: ini.y, x2: ini.x, y2: ini.y }; });
    cv.addEventListener('pointermove', (ev) => { if (!ini) return; const p = pos(ev); temp.x2 = p.x; temp.y2 = p.y; desenhar(); });
    const fim = () => { if (!ini) return; ini = null; if (temp) rets.push(temp); temp = null; desenhar(); };
    cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
    f.querySelector('#pr-desfaz').onclick = () => { rets.pop(); desenhar(); };
    f.querySelector('#pr-topo').onclick = () => { rets.push({ x1: 0, y1: 0, x2: cv.width, y2: Math.round(cv.height * 0.1) }); desenhar(); };
    f.querySelector('#pr-pub').onclick = async (ev) => {
      const m = f.querySelector('#pr-msg'); if (!f.querySelector('#pr-ok').checked) return msg(m, 'Marque que o tutor autorizou (e que nome e número estão tampados).');
      ev.target.disabled = true; temp = null; desenhar();
      try { await P.api('POST', '/admin/conversas-site', { dataUrl: cv.toDataURL('image/jpeg', 0.86), legenda: f.querySelector('#pr-leg').value, largura: cv.width, altura: cv.height, autorizado: true });
        P.toast('Conversa publicada no site 💬'); f.fechar(); depois && depois(); }
      catch (e) { ev.target.disabled = false; msg(m, e.message); }
    };
    f.__teste = { rets, cv };
  }
  P.editorPrint = editor;

  // ---------------- tela
  P.telas.prints = async (el) => {
    const d = await P.api('GET', '/admin/conversas-site'); if (!el.isConnected) return; const C = d.conf;
    el.innerHTML = `<div class="titulo-tela"><h2>Conversas reais</h2><a class="bt peq claro" href="${esc(siteUrl())}/#/conversas" target="_blank" rel="noopener">Ver no site</a></div>
      <p class="sub" style="margin:-4px 0 12px">Prints das conversas com os tutores, dentro de um celular, numa aba do site. <b>Só com autorização do tutor</b>: o editor tampa o nome e o número antes de publicar.</p>
      <label class="cartao pr-add"><input type="file" accept="image/*" id="pr-arq"><span class="pr-add-ic" aria-hidden="true">${P.ICO.prints}</span><span><b>＋ Pôr um print</b><small>Escolha o print da conversa (do WhatsApp)</small></span></label>
      <div class="pr-grade">${d.itens.length ? d.itens.map((x, i) => `<div class="pr-item ${x.visivel ? '' : 'off'}" data-id="${x.id}"><div class="pr-cel"><img src="${P.img(x.url.split('/').pop())}" alt="" loading="lazy"></div>
        <input type="text" data-leg="${x.id}" maxlength="120" value="${esc(x.legenda)}" placeholder="Legenda (opcional)" aria-label="Legenda">
        <div class="pr-bts"><button type="button" class="bt peq claro" data-sobe="${i}" ${i ? '' : 'disabled'} aria-label="Para cima">↑</button><button type="button" class="bt peq claro" data-desce="${i}" ${i < d.itens.length - 1 ? '' : 'disabled'} aria-label="Para baixo">↓</button>
          <button type="button" class="bt peq claro" data-vis="${x.id}">${x.visivel ? '🙈 Esconder' : '👁 Mostrar'}</button><button type="button" class="bt peq perigo" data-apaga="${x.id}" aria-label="Apagar">🗑</button></div></div>`).join('') : P.vazio('Nenhum print ainda. Toque em "Pôr um print".')}</div>
      <form class="cartao grade" id="pr-cfg" style="margin-top:14px"><h3 style="margin:0">Como aparece no site</h3>
        <label class="interruptor"><span><b>Mostrar "Conversas reais" no site</b></span><input type="checkbox" class="chave" name="ativo" ${C.ativo !== false ? 'checked' : ''}></label>
        <label class="campo"><span>Título</span><input type="text" name="titulo" maxlength="80" value="${esc(C.titulo)}"></label>
        <label class="campo"><span>Frase embaixo do título</span><input type="text" name="subtitulo" maxlength="200" value="${esc(C.subtitulo)}"></label>
        <div class="msg" id="pr-cfg-msg"></div><button class="bt">Salvar</button></form>`;
    const recarregar = () => P.telas.prints(el);
    el.querySelector('#pr-arq').onchange = (ev) => { const a = ev.target.files[0]; ev.target.value = ''; if (a) editor(a, recarregar); };
    el.querySelectorAll('[data-leg]').forEach((i) => { i.onchange = async () => { try { await P.api('PUT', '/admin/conversas-site/' + i.dataset.leg, { legenda: i.value }); P.toast('Legenda salva'); } catch (e) { P.toast(e.message); } }; });
    el.onclick = async (ev) => {
      const b = ev.target.closest('button'); if (!b) return; const ids = d.itens.map((x) => x.id);
      if (b.dataset.sobe || b.dataset.desce) { const i = Number(b.dataset.sobe ?? b.dataset.desce); const j = b.dataset.sobe ? i - 1 : i + 1; [ids[i], ids[j]] = [ids[j], ids[i]]; await P.api('POST', '/admin/conversas-site/ordem', { ids }); return recarregar(); }
      if (b.dataset.vis) { const x = d.itens.find((y) => String(y.id) === b.dataset.vis); await P.api('PUT', '/admin/conversas-site/' + x.id, { visivel: !x.visivel }); return recarregar(); }
      if (b.dataset.apaga && (await P.confirmar('Apagar este print do site?', 'Apagar', true))) { await P.api('DELETE', '/admin/conversas-site/' + b.dataset.apaga); P.toast('Print apagado'); return recarregar(); }
    };
    el.querySelector('#pr-cfg').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target;
      try { await P.api('PUT', '/admin/conversas-site-config', { ativo: f.ativo.checked, titulo: f.titulo.value, subtitulo: f.subtitulo.value }); msg(el.querySelector('#pr-cfg-msg'), 'Salvo ✅', true); } catch (e) { msg(el.querySelector('#pr-cfg-msg'), e.message); } };
  };
  P.telas.prints.titulo = 'Conversas reais';
})();
