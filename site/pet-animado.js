// ======================================================================
// (v5.8.30) 🐱🐶 PERSONAGEM ANIMADO DO PET — o mesmo no painel (Administrador, TuTu, CARINA) e no site do cliente
//  Olha a foto do pet UMA vez, tira as cores da pelagem (base, manchas, barriga) e desenha um gatinho ou cachorrinho
//  com essas cores (pisca, mexe o rabo e a cabeça). Guarda as cores no servidor; se a foto mudar, refaz sozinho.
// ======================================================================
(function () {
  'use strict';
  if (window.PetAnimado) return;
  const CSS = '.pa-box{display:inline-block;width:var(--pa,96px);height:calc(var(--pa,96px) * 1.1)}.pa{width:100%;height:100%;overflow:visible}\n.pa-rabo{transform-origin:76px 86px;animation:pa-rabo 2.4s ease-in-out infinite}.pa-cao .pa-rabo{transform-origin:76px 80px;animation-duration:.5s}\n.pa-cab{transform-origin:50px 60px;animation:pa-cab 5s ease-in-out infinite}\n.pa-olhos{transform-origin:50px 40px;animation:pa-pisca 4.2s infinite}\n.pa-gato .pa-orelha.d{transform-origin:62px 26px;animation:pa-orelha 6s ease-in-out infinite}\n.pa-lingua{transform-origin:50px 56px;animation:pa-lingua 1.2s ease-in-out infinite}\n.pa{animation:pa-respira 3.2s ease-in-out infinite;transform-origin:50% 100%}\n@keyframes pa-rabo{0%,100%{transform:rotate(0)}50%{transform:rotate(-14deg)}}\n@keyframes pa-cab{0%,100%{transform:rotate(0)}40%{transform:rotate(-4deg)}70%{transform:rotate(3deg)}}\n@keyframes pa-pisca{0%,46%,50%,100%{transform:scaleY(1)}48%{transform:scaleY(.1)}}\n@keyframes pa-orelha{0%,90%,100%{transform:rotate(0)}93%{transform:rotate(-12deg)}96%{transform:rotate(4deg)}}\n@keyframes pa-lingua{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.25)}}\n@keyframes pa-respira{0%,100%{transform:scale(1)}50%{transform:scale(1.025)}}\n@media (prefers-reduced-motion:reduce){.pa,.pa *{animation:none !important}}';
  function poeCss() { if (document.getElementById('pa-css')) return; const s = document.createElement('style'); s.id = 'pa-css'; s.textContent = CSS + '\n.pa-par{position:relative;display:inline-flex;align-items:flex-end;justify-content:center}.pa-par .pa-mini{position:absolute;top:2px;right:-4px;width:34%;max-width:44px;min-width:24px;aspect-ratio:1;border-radius:50%;object-fit:cover;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);background:#eee}'; (document.head || document.documentElement).appendChild(s); }
  // ------------------------------------------------ 🎨 cores da pelagem a partir da foto
  const hex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const dist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  const sat = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
  function coresDosPixels(px) {   // px: [[r,g,b,peso]...] → k-means simples (k=4), o centro da foto pesa mais
    let cs = [px[0], px[Math.floor(px.length / 3)], px[Math.floor(px.length * 2 / 3)], px[px.length - 1]].map((p) => p.slice(0, 3));
    for (let it = 0; it < 8; it++) {
      const soma = cs.map(() => [0, 0, 0, 0]);
      for (const p of px) { let k = 0, m = Infinity; cs.forEach((c, i) => { const d = dist(p, c); if (d < m) { m = d; k = i; } }); const w = p[3]; soma[k][0] += p[0] * w; soma[k][1] += p[1] * w; soma[k][2] += p[2] * w; soma[k][3] += w; }
      cs = soma.map((s, i) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cs[i]));
      cs.peso = soma.map((s) => s[3]);
    }
    const tot = cs.peso.reduce((a, b) => a + b, 0) || 1;
    const l = cs.map((c, i) => ({ c, w: cs.peso[i] / tot })).filter((x) => x.w > 0.04).sort((a, b) => b.w - a.w);
    const base = l[0].c;
    const claros = l.filter((x) => x !== l[0] && lum(x.c) > lum(base) + 45 && lum(x.c) > 150 && x.w > 0.08);
    const barriga = claros.length ? claros[0].c : null;
    const outras = l.filter((x) => x !== l[0] && (!barriga || x.c !== barriga) && dist(x.c, base) > 60 && x.w > 0.1);
    const manchas = outras.length ? outras[0].c : null;
    const padrao = manchas && barriga && sat(manchas) > 0.25 ? 'tricolor' : manchas ? 'manchas' : 'liso';
    return { base: hex(...base), manchas: manchas ? hex(...manchas) : null, barriga: barriga ? hex(...barriga) : null, padrao };
  }
  const cores = (url) => new Promise((ok, falhou) => {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async';
    im.onload = () => { try {
      const N = 56; const cv = document.createElement('canvas'); cv.width = N; cv.height = N; const cx = cv.getContext('2d', { willReadFrequently: true });
      const lado = Math.min(im.naturalWidth, im.naturalHeight); cx.drawImage(im, (im.naturalWidth - lado) / 2, (im.naturalHeight - lado) / 2, lado, lado, 0, 0, N, N);
      const d = cx.getImageData(0, 0, N, N).data; const px = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; if (d[i + 3] < 200) continue; const dx = (x - N / 2) / (N / 2), dy = (y - N / 2) / (N / 2); const w = Math.max(0.05, 1 - Math.sqrt(dx * dx + dy * dy)); px.push([d[i], d[i + 1], d[i + 2], w * w]); }
      ok(coresDosPixels(px));
    } catch (e) { falhou(e); } };
    im.onerror = () => falhou(new Error('foto não abriu')); im.src = url;
  });

  // ------------------------------------------------ 🐱🐶 personagem animado (SVG) com as cores do pet
  let nSvg = 0;
  const svg = function (pet, tam) {
    const c = (pet && pet.cores) || {}; const gato = (pet && pet.especie) === 'gato'; const id = 'pa' + (++nSvg);
    const base = c.base || (gato ? '#B9A89A' : '#C98B5B'), manchas = c.manchas || null, barriga = c.barriga || '#F6EBDD';
    const escuro = lum([parseInt(base.slice(1, 3), 16), parseInt(base.slice(3, 5), 16), parseInt(base.slice(5, 7), 16)]) < 90;
    const traco = escuro ? '#0d0806' : '#3a2414'; const olho = gato ? '#8BC34A' : '#3a2414';
    const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; const tri = c.padrao === 'tricolor' && manchas; const segunda = tri ? (lum(rgb(manchas)) > 110 ? '#2b2220' : '#E8893A') : null;
    const patchCorpo = manchas ? `<ellipse cx="58" cy="78" rx="16" ry="11" fill="${manchas}" clip-path="url(#${id}c)"/>${tri ? `<ellipse cx="38" cy="86" rx="11" ry="8" fill="${segunda}" clip-path="url(#${id}c)"/>` : ''}` : '';
    const patchCab = manchas ? `<path d="M36 30 Q50 22 60 32 Q52 40 40 40 Z" fill="${manchas}" clip-path="url(#${id}h)"/>` : '';
    const svg = gato
      ? `<svg viewBox="0 0 100 110" class="pa pa-gato" aria-hidden="true"><defs><clipPath id="${id}c"><ellipse cx="50" cy="82" rx="26" ry="22"/></clipPath><clipPath id="${id}h"><circle cx="50" cy="42" r="23"/></clipPath></defs>
          <path class="pa-rabo" d="M74 92 Q96 86 90 62 Q88 54 82 58 Q88 70 76 82" fill="${base}" stroke="${traco}" stroke-width="1.6"/>
          <ellipse cx="50" cy="82" rx="26" ry="22" fill="${base}" stroke="${traco}" stroke-width="1.6"/>${patchCorpo}<ellipse cx="50" cy="88" rx="13" ry="14" fill="${barriga}"/>
          <g class="pa-cab"><path class="pa-orelha e" d="M29 33 L31 12 L46 24 Z" fill="${base}" stroke="${traco}" stroke-width="1.6"/><path class="pa-orelha d" d="M71 33 L69 12 L54 24 Z" fill="${base}" stroke="${traco}" stroke-width="1.6"/>
            <path d="M33 28 L34 18 L42 25 Z M67 28 L66 18 L58 25 Z" fill="#F4B6C2"/><circle cx="50" cy="42" r="23" fill="${base}" stroke="${traco}" stroke-width="1.6"/>${patchCab}
            <ellipse cx="50" cy="52" rx="11" ry="8" fill="${barriga}"/><g class="pa-olhos"><ellipse cx="41" cy="40" rx="4.2" ry="5.2" fill="${olho}"/><ellipse cx="59" cy="40" rx="4.2" ry="5.2" fill="${olho}"/><ellipse cx="41" cy="40" rx="1.4" ry="4" fill="#111"/><ellipse cx="59" cy="40" rx="1.4" ry="4" fill="#111"/></g>
            <path d="M47.5 49 L52.5 49 L50 52 Z" fill="#E88A9A"/><path d="M50 52 Q47 55 44 54 M50 52 Q53 55 56 54" stroke="${traco}" stroke-width="1.2" fill="none"/>
            <path d="M30 48 L40 50 M30 53 L40 52 M70 48 L60 50 M70 53 L60 52" stroke="${escuro ? '#bbb' : '#6b5040'}" stroke-width="0.9"/></g></svg>`
      : `<svg viewBox="0 0 100 110" class="pa pa-cao" aria-hidden="true"><defs><clipPath id="${id}c"><ellipse cx="50" cy="82" rx="27" ry="22"/></clipPath><clipPath id="${id}h"><circle cx="50" cy="42" r="23"/></clipPath></defs>
          <path class="pa-rabo" d="M75 80 Q92 70 90 56" fill="none" stroke="${base}" stroke-width="7" stroke-linecap="round"/>
          <ellipse cx="50" cy="82" rx="27" ry="22" fill="${base}" stroke="${traco}" stroke-width="1.6"/>${patchCorpo}<ellipse cx="50" cy="88" rx="14" ry="14" fill="${barriga}"/>
          <g class="pa-cab"><circle cx="50" cy="42" r="23" fill="${base}" stroke="${traco}" stroke-width="1.6"/>${patchCab}
            <path class="pa-orelha e" d="M30 28 Q18 34 22 56 Q30 52 34 36 Z" fill="${manchas || base}" stroke="${traco}" stroke-width="1.6"/><path class="pa-orelha d" d="M70 28 Q82 34 78 56 Q70 52 66 36 Z" fill="${manchas || base}" stroke="${traco}" stroke-width="1.6"/>
            <ellipse cx="50" cy="53" rx="13" ry="10" fill="${barriga}"/><g class="pa-olhos"><circle cx="41" cy="39" r="3.6" fill="${olho}"/><circle cx="59" cy="39" r="3.6" fill="${olho}"/><circle cx="42" cy="38" r="1.1" fill="#fff"/><circle cx="60" cy="38" r="1.1" fill="#fff"/></g>
            <ellipse cx="50" cy="48.5" rx="4.5" ry="3.2" fill="#2a1a12"/><path d="M50 51.5 Q50 55 46 56 M50 51.5 Q50 55 54 56" stroke="${traco}" stroke-width="1.2" fill="none"/><path class="pa-lingua" d="M47 56 Q50 63 53 56 Z" fill="#E86A7A"/></g></svg>`;
    return `<span class="pa-box" style="--pa:${tam || 96}px">${svg}</span>`;
  };
  const memo = {};   // id → cores já tiradas nesta sessão
  const precisa = (pet) => !!(pet && pet.id && pet.foto && (!pet.cores || !pet.cores.base || (pet.cores.foto && Number(pet.cores.foto) !== Number(pet.foto))));
  const emAndamento = new Set();
  // arte(pet, tam, { url(foto) → endereço da foto, salvar(pet, cores) → guarda no servidor })
  function arte(pet, tam, op) {
    poeCss(); op = op || {}; pet = pet || {};
    const m = pet.id && memo[pet.id]; if (m && Number(m.foto) === Number(pet.foto)) pet.cores = m;
    const chave = pet.id + ':' + pet.foto;
    if (precisa(pet) && op.url && !emAndamento.has(chave)) { emAndamento.add(chave);
      cores(op.url(pet.foto)).then((c) => { c.foto = pet.foto; pet.cores = c; memo[pet.id] = c;
        document.querySelectorAll('[data-pa-pet="' + pet.id + '"]').forEach((el) => { el.innerHTML = svg(pet, Number(el.dataset.paTam) || tam); });
        if (op.salvar) Promise.resolve(op.salvar(pet, c)).catch(() => {}); }).catch(() => {}); }
    return '<span class="pa-arte" data-pa-pet="' + (pet.id || '') + '" data-pa-tam="' + (tam || 96) + '">' + svg(pet, tam) + '</span>';
  }
  // personagem + a foto de verdade no cantinho
  function comFoto(pet, tam, op) {
    const u = pet && pet.foto && op && op.url ? op.url(pet.foto) : '';
    return '<span class="pa-par">' + arte(pet, tam, op) + (u ? '<img class="pa-mini" src="' + u + '" alt="Foto de ' + String((pet && pet.nome) || 'pet').replace(/[&<>"']/g, '') + '" loading="lazy" onerror="this.remove()">' : '') + '</span>';
  }
  window.PetAnimado = { cores, svg, arte, comFoto, precisa, poeCss };
})();
