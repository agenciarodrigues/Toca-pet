// ======================================================================
// (v5.8.4) ✂️ EDITOR DE FOTO — enquadrar antes de enviar (painel, site e app).
//  Arrastar com o dedo, pinça para zoom (ou a barrinha), girar 90°, formatos: livre, quadrado, redondo, 4:3, 3:4, 16:9.
//  "Usar sem cortar" mantém a foto inteira. PNG com fundo transparente continua PNG.
//  Uso: EditorFoto.abrir(imagemCarregada, { max: 1400, png: false, formato: 'livre' }) → Promise<dataURL | null (cancelou)>
// ======================================================================
(function () {
  'use strict';
  if (window.EditorFoto) return;
  const CSS = `.ef-fundo{position:fixed;inset:0;z-index:99999;background:#0B0716;display:flex;flex-direction:column;color:#F1ECFF;font:15px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}
  .ef-topo{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(env(safe-area-inset-top) + 10px) 14px 10px}
  .ef-topo b{font-size:16px}.ef-x{background:none;border:0;color:#C9BCEB;font:inherit;font-weight:700;padding:8px;cursor:pointer}
  .ef-palco{position:relative;flex:1;min-height:0}.ef-palco canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab}.ef-palco canvas:active{cursor:grabbing}
  .ef-dica{position:absolute;left:50%;top:10px;transform:translateX(-50%);background:rgba(0,0,0,.55);color:#fff;font-size:12.5px;padding:6px 12px;border-radius:999px;pointer-events:none;white-space:nowrap;transition:opacity .4s}
  .ef-baixo{padding:10px 14px calc(env(safe-area-inset-bottom) + 12px);display:grid;gap:10px;background:#120B24}
  .ef-forma{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.ef-forma button{flex:none;border:1px solid rgba(181,123,255,.35);background:#1C1236;color:#E3D8FF;border-radius:999px;padding:8px 13px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}
  .ef-forma button.on{background:linear-gradient(135deg,#B57BFF,#6A3BFF);color:#fff;border-color:transparent}
  .ef-linha{display:flex;align-items:center;gap:10px}.ef-linha input[type=range]{flex:1;accent-color:#B57BFF}.ef-linha button{border:1px solid rgba(181,123,255,.35);background:#1C1236;color:#fff;border-radius:12px;padding:8px 12px;font:inherit;font-weight:700;cursor:pointer}
  .ef-bts{display:flex;gap:8px}.ef-bts button{flex:1;border:0;border-radius:14px;padding:13px;font:inherit;font-weight:700;cursor:pointer}
  .ef-ok{background:linear-gradient(135deg,#B57BFF,#6A3BFF);color:#fff}.ef-sem{background:#1C1236;color:#E3D8FF;border:1px solid rgba(181,123,255,.35)!important}`;
  const FORMAS = [['livre', 'Livre', 0], ['quadrado', 'Quadrado', 1], ['redondo', 'Redondo', 1], ['4x3', '4:3', 4 / 3], ['3x4', '3:4 retrato', 3 / 4], ['16x9', '16:9', 16 / 9]];

  function abrir(img, opc) {
    opc = opc || {}; const max = Number(opc.max) || 1400; const png = !!opc.png;
    if (!document.getElementById('ef-css')) { const st = document.createElement('style'); st.id = 'ef-css'; st.textContent = CSS; document.head.appendChild(st); }
    return new Promise((fim) => {
      const iw0 = img.naturalWidth || img.width, ih0 = img.naturalHeight || img.height;
      let forma = FORMAS.some((f) => f[0] === opc.formato) ? opc.formato : 'livre', rot = 0, s = 1, smin = 1, tx = 0, ty = 0, SW = 0, SH = 0, FW = 0, FH = 0;
      const el = document.createElement('div'); el.className = 'ef-fundo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Ajustar a foto');
      el.innerHTML = `<div class="ef-topo"><button class="ef-x" data-a="cancelar">✕ Cancelar</button><b>Ajustar a foto</b><button class="ef-x" data-a="girar" title="Girar">⟳ Girar</button></div>
        <div class="ef-palco"><canvas></canvas><div class="ef-dica">Arraste para mexer · pinça para aproximar</div></div>
        <div class="ef-baixo"><div class="ef-forma">${FORMAS.map((f) => `<button data-f="${f[0]}" class="${f[0] === forma ? 'on' : ''}">${f[1]}</button>`).join('')}</div>
          <div class="ef-linha"><span aria-hidden="true">🔍</span><input type="range" min="100" max="500" value="100" aria-label="Zoom"><button data-a="centro">Centralizar</button></div>
          <div class="ef-bts"><button class="ef-sem" data-a="sem">Usar sem cortar</button><button class="ef-ok" data-a="ok">✓ Usar foto</button></div></div>`;
      document.body.appendChild(el); const cv = el.querySelector('canvas'), cx = cv.getContext('2d'), palco = el.querySelector('.ef-palco'), zoom = el.querySelector('input[type=range]');
      setTimeout(() => { const d = el.querySelector('.ef-dica'); if (d) d.style.opacity = '0'; }, 3500);
      const dims = () => (rot % 180 ? [ih0, iw0] : [iw0, ih0]);
      function layout(manter) {
        const dpr = Math.min(2.5, window.devicePixelRatio || 1); SW = palco.clientWidth; SH = palco.clientHeight; cv.width = Math.round(SW * dpr); cv.height = Math.round(SH * dpr); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const [iw, ih] = dims(); const f = FORMAS.find((x) => x[0] === forma); const ar = f[2] || iw / ih; const bw = SW * 0.9, bh = SH * 0.86;
        if (bw / bh > ar) { FH = bh; FW = bh * ar; } else { FW = bw; FH = bw / ar; }
        const z = manter ? s / smin : 1; smin = Math.max(FW / iw, FH / ih); s = smin * z; if (!manter) { tx = 0; ty = 0; } prender(); zoom.value = Math.round((s / smin) * 100); pinta();
      }
      function prender() { const [iw, ih] = dims(); s = Math.max(smin, Math.min(smin * 5, s)); const mx = Math.max(0, (iw * s - FW) / 2), my = Math.max(0, (ih * s - FH) / 2); tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty)); }
      function desenha(c, W, H, escala) { c.save(); c.translate(W / 2, H / 2); c.scale(escala, escala); c.translate(tx, ty); c.rotate((rot * Math.PI) / 180); c.scale(s, s); c.drawImage(img, -iw0 / 2, -ih0 / 2); c.restore(); }
      function pinta() {
        cx.clearRect(0, 0, SW, SH); cx.fillStyle = '#05030A'; cx.fillRect(0, 0, SW, SH); desenha(cx, SW, SH, 1);
        const x0 = (SW - FW) / 2, y0 = (SH - FH) / 2; cx.save(); cx.fillStyle = 'rgba(5,3,10,.62)'; cx.beginPath(); cx.rect(0, 0, SW, SH);
        if (forma === 'redondo') cx.arc(SW / 2, SH / 2, FW / 2, 0, Math.PI * 2, true); else cx.rect(x0 + FW, y0, -FW, FH); cx.fill('evenodd'); cx.restore();
        cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.lineWidth = 2; cx.beginPath(); if (forma === 'redondo') cx.arc(SW / 2, SH / 2, FW / 2, 0, Math.PI * 2); else cx.rect(x0, y0, FW, FH); cx.stroke();
        if (forma !== 'redondo') { cx.strokeStyle = 'rgba(255,255,255,.28)'; cx.lineWidth = 1; cx.beginPath(); for (let i = 1; i < 3; i++) { cx.moveTo(x0 + (FW * i) / 3, y0); cx.lineTo(x0 + (FW * i) / 3, y0 + FH); cx.moveTo(x0, y0 + (FH * i) / 3); cx.lineTo(x0 + FW, y0 + (FH * i) / 3); } cx.stroke(); }
      }
      // gestos: 1 dedo arrasta, 2 dedos pinça (zoom + arrasta), roda do mouse dá zoom
      const ptr = new Map(); let ult = null;
      const estado = () => { const p = [...ptr.values()]; if (p.length === 1) return { x: p[0].x, y: p[0].y, d: 0 }; const [a, b] = p; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); ult = estado(); });
      cv.addEventListener('pointermove', (e) => { if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); const n = estado();
        if (ult) { tx += n.x - ult.x; ty += n.y - ult.y; if (n.d && ult.d) s *= n.d / ult.d; prender(); zoom.value = Math.round((s / smin) * 100); pinta(); } ult = n; });
      const solta = (e) => { ptr.delete(e.pointerId); ult = ptr.size ? estado() : null; };
      cv.addEventListener('pointerup', solta); cv.addEventListener('pointercancel', solta);
      cv.addEventListener('wheel', (e) => { e.preventDefault(); s *= e.deltaY < 0 ? 1.08 : 1 / 1.08; prender(); zoom.value = Math.round((s / smin) * 100); pinta(); }, { passive: false });
      zoom.oninput = () => { s = smin * (Number(zoom.value) / 100); prender(); pinta(); };
      const ro = () => layout(true); window.addEventListener('resize', ro);
      const fechar = (v) => { window.removeEventListener('resize', ro); el.remove(); fim(v); };
      function exportar(inteira) {
        const out = document.createElement('canvas'); let W, H;
        if (inteira) { const [iw, ih] = dims(); const k = Math.min(1, max / Math.max(iw, ih)); W = Math.round(iw * k); H = Math.round(ih * k); out.width = W; out.height = H; const c = out.getContext('2d');
          c.translate(W / 2, H / 2); c.rotate((rot * Math.PI) / 180); c.scale(k, k); c.drawImage(img, -iw0 / 2, -ih0 / 2); }
        else { const fwImg = FW / s, fhImg = FH / s; const k = Math.min(1, max / Math.max(fwImg, fhImg)); W = Math.max(1, Math.round(fwImg * k)); H = Math.max(1, Math.round(fhImg * k)); out.width = W; out.height = H; const c = out.getContext('2d');
          if (!png) { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); } desenha(c, W, H, W / FW); }
        try { return png ? out.toDataURL('image/png') : out.toDataURL('image/jpeg', 0.86); } catch (e) { return null; }
      }
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-a],[data-f]'); if (!b) return;
        if (b.dataset.f) { forma = b.dataset.f; el.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('on', x === b)); layout(false); return; }
        const a = b.dataset.a; if (a === 'cancelar') fechar(null); if (a === 'girar') { rot = (rot + 90) % 360; layout(false); } if (a === 'centro') { tx = 0; ty = 0; s = smin; zoom.value = 100; pinta(); }
        if (a === 'ok') fechar(exportar(false)); if (a === 'sem') fechar(exportar(true)); });
      requestAnimationFrame(() => { layout(false); if (navigator.webdriver && !window.__efTeste) fechar(exportar(true)); });   // testes automáticos: segue sem parar no editor
    });
  }
  // lê o arquivo, abre o editor e devolve a foto pronta (null = cancelou). PDF passa direto.
  function deArquivo(arquivo, opc) {
    return new Promise((ok, falhou) => {
      if (!arquivo) return falhou(new Error('Nenhuma foto escolhida.'));
      if (!/^image\//.test(arquivo.type || 'image/')) return ok(undefined);   // não é foto (ex.: PDF): quem chamou segue o caminho antigo
      const url = URL.createObjectURL(arquivo); const im = new Image();
      im.onload = async () => { const r = await abrir(im, { ...(opc || {}), png: (opc && opc.png) || arquivo.type === 'image/png' }); URL.revokeObjectURL(url); ok(r); };
      im.onerror = () => { URL.revokeObjectURL(url); ok(undefined); }; im.src = url;
    });
  }
  window.EditorFoto = { abrir, deArquivo };
})();
