// (v5.8.33) 🗓️ ESCALAS NUM LUGAR SÓ (Administrador)
//  Em cada tela de escala aparece a mesma barrinha no topo: Montar · Hoje · Feitas · Horários do site · Ponto · Ao vivo · Mapa.
//  Assim você pula de uma para a outra sem voltar ao menu.
(function () {
  const P = window.P; if (!P || !P.telas) return;
  const ehAdmin = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId()));
  const ABAS = [['montar', '✏️ Montar / mudar'], ['hoje', '📋 Hoje'], ['feitas', '📚 Feitas'], ['escala', '🌐 Horários do site'], ['ponto', '⏱️ Ponto'], ['aovivo', '📍 Ao vivo'], ['mapa', '🗺️ Mapa'], ['cartoes', '🪪 Cartões']];
  for (const [k] of ABAS) {
    const orig = P.telas[k]; if (!orig || orig.comAbas) continue;
    const novo = async function (el) {
      const r = await orig.apply(this, arguments);
      try {
        if (!ehAdmin() || !el.isConnected || el.querySelector('.esc-abas')) return r;
        const tem = (P.MENU || []).map((m) => m.k);
        const nav = document.createElement('nav'); nav.className = 'esc-abas'; nav.setAttribute('aria-label', 'Telas de escala');
        nav.innerHTML = ABAS.filter(([x]) => x === k || tem.includes(x)).map(([x, n]) => `<a href="#/${x}" class="${x === k ? 'sel' : ''}" ${x === k ? 'aria-current="page"' : ''}>${n}</a>`).join('');
        el.prepend(nav);
        const s = nav.querySelector('.sel'); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest', inline: 'center' });
      } catch (e) { /* a tela continua */ }
      return r;
    };
    novo.titulo = orig.titulo; novo.comAbas = true; Object.keys(orig).forEach((x) => { if (!(x in novo)) novo[x] = orig[x]; });
    P.telas[k] = novo;
  }
})();
