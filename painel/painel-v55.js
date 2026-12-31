// (v5.5) 🛠 Administrador separado do TuTu: o perfil Administrador é só a empresa (site, pedidos, dinheiro, equipe).
// Foto, bio, página no site e o trabalho do dia a dia ficam no perfil do TuTu, igual ao da Carina.
(function () {
  const P = window.P; if (!P) return;
  const sep = () => !!(P.eu && P.eu.admin_separado && P.eu.papel === 'dono' && !P.eu.perfil_restrito);
  const esc = P.esc || ((s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const nome1 = (n) => String(n || '').trim().split(/\s+/)[0];
  // tira o "Meu perfil" do Administrador (ele não aparece no site: quem aparece é o TuTu e a Carina)
  function limparMenu() { if (!sep() || !P.MENU) return; for (let i = P.MENU.length - 1; i >= 0; i--) if (P.MENU[i].k === 'meuperfil') P.MENU.splice(i, 1); }
  const desenharOrig = P.desenharMenus;
  if (desenharOrig) P.desenharMenus = function () { limparMenu(); return desenharOrig.apply(this, arguments); };
  const maisOrig = P.telas.mais;
  if (maisOrig) { P.telas.mais = async function (el, partes) { limparMenu(); await maisOrig.call(this, el, partes); if (!el.isConnected) return;
      const s = el.querySelector('.troca-perfil small'); const outros = (P.equipe || []).filter((e) => e.so_perfil && e.ativo !== false).map((e) => nome1(e.nome));
      if (s && outros.length) s.textContent = 'Toque para trocar: ' + ['Administrador', ...outros].join(', ').replace(/, ([^,]*)$/, ' ou $1'); };
    P.telas.mais.titulo = maisOrig.titulo; }
  // Meu perfil aberto no Administrador: manda para os perfis (TuTu, Carina…)
  const mpOrig = P.telas.meuperfil;
  if (mpOrig) { P.telas.meuperfil = async function (el, partes) {
      if (sep() && !(partes && partes[0])) { const pf = (P.equipe || []).filter((e) => e.so_perfil);
        el.innerHTML = `<div class="titulo-tela"><h1>Perfis no site</h1></div><div class="cartao"><p class="sub" style="margin-top:0">🛠 O Administrador é a empresa: não tem foto nem página no site. Quem aparece para o cliente são os perfis abaixo.</p>
          <div class="perfis-grade">${pf.map((e) => `<button type="button" class="perfil-op" data-mp="${e.id}" style="--pf:${esc(e.cor || '#FF8A3D')}">${P.fotoV ? P.fotoV(e, 72) : P.ava(e.nome, e.foto)}<b>${esc(nome1(e.nome))}</b><small>foto, bio e página</small></button>`).join('')}</div></div>`;
        el.querySelectorAll('[data-mp]').forEach((b) => { b.onclick = () => { location.hash = '#/meuperfil/' + b.dataset.mp; }; }); return; }
      return mpOrig.call(this, el, partes); };
    P.telas.meuperfil.titulo = mpOrig.titulo; }
  // Início e Configurações do Administrador: sem atalho/botão de "Meu perfil"
  for (const k of ['inicio', 'config']) {
    const o = P.telas[k]; if (!o || o.v55) continue;
    const n = async function (el, partes) { await o.call(this, el, partes); if (!el.isConnected || !sep()) return;
      el.querySelectorAll('[data-nf-ir="meuperfil"], [data-atalho="meuperfil"]').forEach((b) => b.remove());
      el.querySelectorAll('[data-ir="meuperfil"]').forEach((b) => { b.textContent = '👥 Perfis do site (TuTu, Carina…)'; b.dataset.ir = 'meuperfil'; }); };
    n.v55 = true; n.nf = o.nf; n.titulo = o.titulo; P.telas[k] = n;
  }

  // ================================================================ 💲 Valores: a tela rápida para mudar a diária e a hora extra (vai para o site na hora)
  if (P.MENU && !P.MENU.some((m) => m.k === 'valores')) { const i = P.MENU.findIndex((m) => m.k === 'planos'); const it = { k: 'valores', n: 'Valores', i: 'etiqueta', cor: '#FFD45C' }; if (i >= 0) P.MENU.splice(i, 0, it); else P.MENU.push(it); }
  const brl0 = (n) => 'R$ ' + Math.round(Number(n || 0)).toLocaleString('pt-BR');
  const brl = (n) => P.brl ? P.brl(n) : brl0(n);
  P.telas.valores = async function (el) {
    if (P.eu && P.eu.perfil_restrito) { el.innerHTML = '<div class="cartao vazio"><p>Os valores ficam no perfil Administrador.</p></div>'; return; }
    const cfg = await P.api('GET', '/admin/config'); const PL = cfg.planos; const K = PL.casa || {};
    const VD = K.valor_dia || { cao: 90, gato: 80 }, VX = K.valor_hora_extra || { cao: 80, gato: 70 }, VF = K.valor_dia_festivo || { cao: 110, gato: 100 }; const AN = { ativo: true, valor: 10, desde: '18:00', ...(K.adicional_noturno || {}) };
    const n = (id, v, lab, extra) => `<label class="campo vl-campo"><span>${lab}</span><div class="vl-in"><i>R$</i><input type="number" inputmode="decimal" min="0" step="1" id="${id}" value="${esc(v)}" ${extra || ''}></div></label>`;
    el.innerHTML = `<div class="titulo-tela"><h1>Valores</h1><p class="sub">Mude aqui e o site muda na hora: os cartões de preço, a conversa do Pipoca e da Mia, as perguntas e o pedido do cliente.</p></div>
      <form id="vl-f" class="grade">
        <section class="cartao vl-bloco"><h2>📅 Diária, por animal</h2><p class="sub">Até <b id="vl-h-txt">${Number(K.horas_incluidas) || 2}</b> horas de cuidado no dia.</p>
          <div class="grade g2">${n('vl-dc', VD.cao, '🐶 Cão')}${n('vl-dg', VD.gato, '🐱 Gato')}</div>
          <label class="campo"><span>Horas que a diária cobre</span><input type="number" min="1" max="12" id="vl-h" value="${Number(K.horas_incluidas) || 2}"></label></section>
        <section class="cartao vl-bloco"><h2>⏱️ Hora extra, por animal</h2><p class="sub">Do ${(Number(K.horas_incluidas) || 2) + 1}º horário em diante no mesmo dia. Depende da agenda: ao aceitar o pedido, você pode aceitar só a diária.</p>
          <div class="grade g2">${n('vl-xc', VX.cao, '🐶 Cão, por hora')}${n('vl-xg', VX.gato, '🐱 Gato, por hora')}</div>
          <label class="interruptor"><span><b>Só horários seguidos no site</b><br><small class="sub">Desligado (recomendado): o cliente escolhe o 1º e o 2º horário à vontade, pelo mesmo valor da diária, e o site avisa para escolher um perto do outro (ex.: manhã e tarde).</small></span><input type="checkbox" id="vl-seg" ${K.horarios_seguidos === true ? 'checked' : ''}></label></section>
        <section class="cartao vl-bloco"><h2>🌙 Adicional noturno</h2><p class="sub">Se algum horário do dia começa a partir da hora abaixo, o dia custa um pouco a mais (uma vez por dia, não por animal).</p>
          <div class="grade g2">${n('vl-nv', AN.valor, '🌙 A mais por dia')}<label class="campo"><span>A partir de</span><input type="time" id="vl-nd" value="${esc(AN.desde || '18:00')}" step="1800"></label></div>
          <label class="interruptor"><span><b>Cobrar o adicional noturno</b></span><input type="checkbox" id="vl-na" ${AN.ativo !== false ? 'checked' : ''}></label></section>
        <details class="cartao"><summary><b>🎉 Feriados e datas festivas</b></summary><div class="grade g2" style="margin-top:10px">${n('vl-fc', VF.cao, '🐶 Diária do cão')}${n('vl-fg', VF.gato, '🐱 Diária do gato')}</div></details>
        <section class="cartao vl-previa"><h2>👀 Como o cliente vê</h2><div id="vl-prev"></div></section>
        <div class="msg" id="vl-msg"></div><button class="bt laranja cheio barra-salvar">💾 Salvar valores</button>
        <p class="sub">Mais regras (extras, passeio, planos por quantidade de pets) ficam em <a href="#/planos">Preços</a>.</p></form>`;
    const $v = (id) => Number(el.querySelector('#' + id).value) || 0;
    const previa = () => {
      const dc = $v('vl-dc'), dg = $v('vl-dg'), xc = $v('vl-xc'), xg = $v('vl-xg'), h = Math.max(1, $v('vl-h') || 2); el.querySelector('#vl-h-txt').textContent = h;
      const hr = (v) => brl(Math.round(v / h * 100) / 100);
      el.querySelector('#vl-prev').innerHTML = `<div class="vl-chat"><p class="c"><small>Pipoca, o cão</small>Minha diária é <b>${brl0(dc)}</b>${h > 1 ? `: ${brl0(dc)} ÷ ${h} = <b>${hr(dc)} por hora</b>` : ''}.</p>
          <p class="g"><small>Mia, a gata</small>A minha é <b>${brl0(dg)}</b>${h > 1 ? `, dá <b>${hr(dg)} a hora</b>` : ''}. 😼</p>
          <p class="c"><small>Pipoca, o cão</small>Hora extra: <b>+ ${brl0(xc)}</b> por hora (gato: + ${brl0(xg)}), se tiver vaga.</p>${el.querySelector('#vl-na') && el.querySelector('#vl-na').checked && $v('vl-nv') > 0 ? `<p class="g"><small>Mia, a gata</small>Um dos horários de noite (a partir das ${esc(el.querySelector('#vl-nd').value || '18:00')})? <b>+ ${brl0($v('vl-nv'))}</b> no dia. 🌙</p>` : ''}</div>
        <div class="vl-tab"><span><b>1 hora</b> ${brl0(dc)}</span>${h > 1 ? `<span class="top"><b>${h} horas</b> ${brl0(dc)}</span>` : ''}<span><b>${h + 1} horas</b> ${brl0(dc + xc)}</span></div><small class="sub">Conta do dia com 1 cão.</small>`;
    };
    el.querySelectorAll('input').forEach((i) => i.addEventListener('input', previa)); previa();
    el.querySelector('#vl-f').onsubmit = async (ev) => {
      ev.preventDefault(); const m = el.querySelector('#vl-msg'); const bt = el.querySelector('.barra-salvar'); bt.disabled = true;
      try {
        const c2 = await P.api('GET', '/admin/config'); const pl = c2.planos;   // lê de novo: não apaga o que mudou em outra tela
        pl.casa = { ...pl.casa, valor_dia: { cao: $v('vl-dc'), gato: $v('vl-dg') }, valor_hora_extra: { cao: $v('vl-xc'), gato: $v('vl-xg') }, valor_dia_festivo: { cao: $v('vl-fc'), gato: $v('vl-fg') }, horas_incluidas: Math.max(1, $v('vl-h') || 2), horarios_seguidos: el.querySelector('#vl-seg').checked, adicional_noturno: { ativo: el.querySelector('#vl-na').checked, valor: $v('vl-nv'), desde: el.querySelector('#vl-nd').value || '18:00' } };
        await P.api('PUT', '/admin/config/planos', pl); m.className = 'msg ok'; m.textContent = '✅ Salvo! O site já mostra os valores novos.'; P.toast('Valores salvos 💲');
      } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } finally { bt.disabled = false; }
    };
  };
  P.telas.valores.titulo = 'Valores';
})();
