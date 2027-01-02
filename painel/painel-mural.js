// (v5.8.43) ⭐ AVALIAÇÕES + 💬 REAÇÕES DO DIÁRIO + 📰 o que vai para o MURAL DOS TUTORES (site)
//  • Avaliação final (depois da última escala): estrelas do cuidado + do app. Você liga "Site: cuidado", "Site: app" ou os dois, e pode ajustar o texto antes.
//  • Reações (❤️ 😻 👏 😂 😕) e comentários que o tutor deixa em cada página do diário. Você responde e a resposta aparece no diário dele.
(function () {
  const P = window.P; if (!P || !P.telas) return; const esc = P.esc;
  const est = (n) => (n ? `<span class="mu-est">${'★'.repeat(n)}<s>${'★'.repeat(5 - n)}</s></span>` : '');
  const petMini = (a) => `<span class="mu-pet">${a.pet_foto ? `<img src="${P.img(a.pet_foto)}" alt="">` : a.pet_especie === 'gato' ? '🐱' : '🐶'}</span>`;
  let aba = 'avaliacoes';

  async function telaAvaliacoes(el) {
    const l = await P.api('GET', '/admin/avaliacoes-v2');
    const m = (k) => { const x = l.filter((a) => a[k]); return x.length ? (x.reduce((s, a) => s + a[k], 0) / x.length).toFixed(1).replace('.', ',') : '—'; };
    const noSite = l.filter((a) => a.publicar || a.publicar_app).length;
    return `<div class="mu-kpis"><span><b>★ ${m('nota')}</b><small>o cuidado</small></span><span><b>★ ${m('nota_app')}</b><small>o app</small></span><span><b>${l.length}</b><small>avaliações</small></span><span><b>${noSite}</b><small>no site</small></span></div>
      <p class="sub">Ligue <b>Site: cuidado</b> e/ou <b>Site: app</b> para aparecer no <a href="${esc((P.site_url ? P.site_url() : '') + '/#/mural')}" target="_blank" rel="noopener">Mural dos Tutores</a> (primeiro nome, foto do tutor e do pet). Dá para ajustar o texto antes de publicar.</p>
      ${l.length ? l.map((a) => `<article class="cartao mu-av" data-av="${a.id}">
        <header class="mu-topo"><span class="mu-avatar">${P.ava(a.cliente, a.cliente_foto, 'peq')}${petMini(a)}</span><div class="mu-quem"><b>${esc(a.cliente)}</b><small>${a.pet ? 'tutor de ' + esc(a.pet) + ' · ' : ''}${P.quando(a.criado_em)}</small></div>${a.final ? '<span class="etq ok">⭐ Fim do cuidado</span>' : '<span class="etq">Visita</span>'}</header>
        <section class="mu-parte"><div class="mu-lin"><b>🐾 Cuidado</b>${est(a.nota)}<label class="interruptor mu-sw"><small>Site: cuidado</small><input type="checkbox" class="chave" data-pub="publicar" ${a.publicar ? 'checked' : ''} ${a.texto ? '' : 'disabled'}></label></div>
          ${a.texto ? `<p class="mu-txt">${esc(a.texto)}</p><details class="mu-ed"><summary>✏️ Ajustar o texto que vai para o site</summary><textarea rows="3" maxlength="600" data-tp="texto_publico">${esc(a.texto_publico || a.texto)}</textarea><button type="button" class="bt peq" data-salvar="texto_publico">Salvar texto</button></details>` : '<p class="sub">Sem comentário do cuidado.</p>'}</section>
        ${a.nota_app ? `<section class="mu-parte app"><div class="mu-lin"><b>📱 App</b>${est(a.nota_app)}<label class="interruptor mu-sw"><small>Site: app</small><input type="checkbox" class="chave" data-pub="publicar_app" ${a.publicar_app ? 'checked' : ''}></label></div>
          ${(a.app_tags || []).length ? `<div class="mu-tags">${a.app_tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
          ${a.texto_app ? `<p class="mu-txt">${esc(a.texto_app)}</p><details class="mu-ed"><summary>✏️ Ajustar o texto que vai para o site</summary><textarea rows="3" maxlength="600" data-tp="texto_app_publico">${esc(a.texto_app_publico || a.texto_app)}</textarea><button type="button" class="bt peq" data-salvar="texto_app_publico">Salvar texto</button></details>` : ''}</section>` : ''}
      </article>`).join('') : P.vazio('As avaliações dos tutores aparecem aqui. No fim de cada cuidado o tutor avalia o cuidado e o app.')}`;
  }
  async function telaReacoes(el) {
    const r = await P.api('GET', '/admin/diario-interacoes');
    const dt = (d) => (d ? d.split('-').reverse().join('/') : '');
    return `<p class="sub">O que os tutores acharam de cada página do diário. A reação vale como "vi". Responda os comentários: a resposta aparece no diário dele e ele recebe um aviso.</p>
      <h3 class="mu-h">💬 Comentários ${r.sem_resposta ? `<span class="etq am">${r.sem_resposta} sem resposta</span>` : ''}</h3>
      ${r.comentarios.length ? r.comentarios.map((x) => `<article class="cartao mu-cm ${x.resposta ? '' : 'novo'}" data-cm="${x.id}"><header class="mu-topo">${P.ava(x.cliente, x.cliente_foto, 'peq')}<div class="mu-quem"><b>${esc(x.cliente)}</b><small>página de ${dt(x.data)} · ${P.quando(x.criado_em)}</small></div></header>
        <p class="mu-bolha">${esc(x.texto)}</p>${x.resposta ? `<p class="mu-bolha eq"><b>Equipe:</b> ${esc(x.resposta)}</p>` : `<div class="mu-resp"><textarea rows="2" maxlength="800" placeholder="Responder ${esc(String(x.cliente).split(' ')[0])}…"></textarea><button type="button" class="bt peq" data-responder>Responder</button></div>`}</article>`).join('') : P.vazio('Quando um tutor comentar no diário, aparece aqui.', true)}
      <h3 class="mu-h">💛 Reações</h3>
      ${r.reacoes.length ? `<div class="mu-reacoes">${r.reacoes.map((x) => `<div class="mu-rc"><span class="mu-rc-e">${x.emoji || '💛'}</span>${P.ava(x.cliente, x.cliente_foto, 'peq')}<span><b>${esc(String(x.cliente).split(' ')[0])}</b><small>${esc(x.nome_reacao || '')} · página de ${dt(x.data)}</small></span></div>`).join('')}</div>` : P.vazio('As reações dos tutores aparecem aqui.')}`;
  }

  P.telas.avaliacoes = async (el) => {
    const desenhar = async () => {
      el.innerHTML = `<div class="titulo-tela"><h2>Avaliações e diário</h2></div>
        <div class="mu-abas" role="tablist"><button role="tab" data-aba="avaliacoes" aria-selected="${aba === 'avaliacoes'}">⭐ Avaliações</button><button role="tab" data-aba="reacoes" aria-selected="${aba === 'reacoes'}">💬 Reações do diário</button></div><div id="mu-corpo"><div class="carregando"></div></div>`;
      try { el.querySelector('#mu-corpo').innerHTML = aba === 'reacoes' ? await telaReacoes(el) : await telaAvaliacoes(el); } catch (e) { el.querySelector('#mu-corpo').innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; }
    };
    el.onclick = async (ev) => {
      const t = ev.target.closest('[data-aba]'); if (t) { aba = t.dataset.aba; return desenhar(); }
      const s = ev.target.closest('[data-salvar]'); if (s) { const card = s.closest('[data-av]'); const k = s.dataset.salvar; s.disabled = true;
        try { await P.api('PUT', `/admin/avaliacoes/${card.dataset.av}/publicacao`, { [k]: card.querySelector(`[data-tp="${k}"]`).value }); P.toast('Texto salvo ✅'); } catch (e) { P.toast(e.message); } s.disabled = false; return; }
      const rb = ev.target.closest('[data-responder]'); if (rb) { const card = rb.closest('[data-cm]'); const tx = card.querySelector('textarea').value.trim(); if (!tx) return P.toast('Escreva a resposta.'); rb.disabled = true;
        try { await P.api('POST', `/admin/diario-comentarios/${card.dataset.cm}/responder`, { texto: tx }); P.toast('Respondido 💬'); desenhar(); } catch (e) { rb.disabled = false; P.toast(e.message); } }
    };
    el.onchange = async (ev) => { const t = ev.target; if (!t.dataset.pub) return; const card = t.closest('[data-av]');
      try { await P.api('PUT', `/admin/avaliacoes/${card.dataset.av}/publicacao`, { [t.dataset.pub]: t.checked }); P.toast(t.checked ? 'No Mural dos Tutores ⭐' : 'Tirado do site'); if (P.contadores) P.contadores(); } catch (e) { t.checked = !t.checked; P.toast(e.message); } };
    await desenhar();
  };
})();
