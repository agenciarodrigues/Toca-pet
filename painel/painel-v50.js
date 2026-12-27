// ======================================================================
// Painel v5.0 — "Quem está usando?" com uma bolinha para cada perfil, como na Netflix:
//  🛠 Administrador: 100% do painel (pedidos, escalas, clientes, agenda geral, dinheiro, site, equipe, sistema).
//     Todo pedido de cliente cai aqui, sem responsável, até você formar a equipe (TuTu, Carina ou freelancer).
//  🐶 TuTu: o trabalho dele, igual ao perfil da Carina (o dia, as visitas, a agenda, os pedidos que o Administrador passou,
//     o diário, a folha de ponto e o Meu perfil).
//  🐱 Carina: o trabalho dela.
// Trocar de um perfil de trabalho para outro perfil pede o PIN do Administrador (se você cadastrou).
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const nome1 = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const ehAdmin = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito);
  let TUDO = null;
  P.modoPainel = () => (ehAdmin() ? 'admin' : 'pessoal');
  // Administrador: tudo, sempre na visão geral
  function aplicarModo() {
    if (!ehAdmin()) { document.documentElement.dataset.modo = 'pessoal'; return; }
    if (!TUDO) TUDO = P.MENU.map((m) => ({ ...m }));
    P.MENU = TUDO.map((m) => ({ ...m })); P.perfil = 'todos'; document.documentElement.dataset.modo = 'admin';
  }
  P.aplicarModo = aplicarModo;
  const carregarOrig = P.carregarEquipe;
  P.carregarEquipe = async function () { if (ehAdmin()) P.perfil = 'todos'; const r = await carregarOrig.apply(this, arguments); aplicarModo(); return r; };
  // voltou para o Administrador: abre na visão geral
  const usarOrig = P.usarToken;
  if (usarOrig) P.usarToken = function (tok, perfil) {
    let pf = null; try { pf = JSON.parse(atob(String(tok).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).pf; } catch (e) { /* ok */ }
    return usarOrig.call(this, tok, pf ? perfil : 'todos');
  };
  // botão lá em cima
  const desenharOrig = P.desenharPerfil;
  P.desenharPerfil = function () {
    desenharOrig.apply(this, arguments);
    const b = document.getElementById('perfil-bt'); if (!b) return;
    if (ehAdmin()) {
      const n = (P.cont || {}).pedidos || 0;
      b.innerHTML = `<span class="ava peq admin-ava">🛠</span><span class="pf-nome">Admin</span>${n ? `<i class="bol">${n}</i>` : ''}`;
      b.style.setProperty('--pf', '#FFC94A'); b.setAttribute('aria-label', 'Trocar de perfil (agora: Administrador)');
    } else if (P.eu) {
      b.innerHTML = `${P.ava(P.eu.nome, P.eu.foto, 'peq')}<span class="pf-nome">${esc(nome1(P.eu.nome))}</span>`;
      b.style.setProperty('--pf', P.eu.cor || '#FF8A3D'); b.setAttribute('aria-label', 'Trocar de perfil (agora: ' + nome1(P.eu.nome) + ')');
    }
  };

  // ---------------- "Quem está usando?" (as bolinhas)
  P.escolherPerfil = async function () {
    let d; try { d = await P.api('GET', '/admin/perfis'); } catch (e) { return P.toast(e.message); }
    const c = P.cont || {}; const pin = d.pin && d.atual !== 'principal';
    const bola = (id, foto, html, titulo, sub, cor) => `<button class="perfil-op ${d.atual === id ? 'ativo' : ''}" data-perfil="${esc(id)}" style="--pf:${esc(cor || '#FF8A3D')}">${foto}${html || ''}<b>${esc(titulo)}</b><small>${esc(sub)}</small></button>`;
    const fotoDe = (e) => (P.fotoV ? P.fotoV(e, 96) : P.ava(e.nome, e.foto));
    const f = P.folha('Quem está usando?', `<div class="perfis-grade">
        ${bola('principal', '<span class="admin-ico" aria-hidden="true">🛠</span>', ehAdmin() && c.pedidos ? `<i class="bol">${c.pedidos}</i>` : '', 'Administrador', pin ? '🔒 pedidos, escalas e tudo' : 'pedidos, escalas e tudo', '#FFC94A')}
        ${d.separado ? '' : bola('meu', fotoDe(d.dono), '', nome1(d.dono.nome), 'o meu trabalho' + (pin && d.atual !== 'meu' ? ' · 🔒' : ''), d.dono.cor)}
        ${d.perfis.map((e) => bola(String(e.id), fotoDe(e), '', nome1(e.nome), 'o trabalho ' + (/a$/i.test(nome1(e.nome)) ? 'dela' : 'dele') + (pin && d.atual !== String(e.id) ? ' · 🔒' : ''), e.cor)).join('')}</div>
      <div id="nf-pin"></div>
      <div class="nf-acoes"><button type="button" class="bt claro nf-gerenciar">✏️ Gerenciar perfis</button></div><p class="nf-dica escondido">Toque no perfil para trocar a foto, a frase e a página no site.</p>
      ${ehAdmin() && d.perfis.length ? `<details class="nf-celular"><summary>📱 Este celular é de outra pessoa?</summary><p>Toque na bolinha dela: o celular fica só com o trabalho dela.${d.pin ? ' Para voltar ao Administrador, só com o seu PIN.' : ' Cadastre um PIN (Perfis e equipe) para ninguém entrar no Administrador por este login.'}</p></details>` : ''}`);
    f.classList.add('netflix');
    const ger = f.querySelector('.nf-gerenciar');
    ger.onclick = () => { const on = f.classList.toggle('editando'); ger.textContent = on ? '✅ Pronto' : '✏️ Gerenciar perfis'; f.querySelector('.nf-dica').classList.toggle('escondido', !on); };
    const ir = (hash) => { f.fechar(); setTimeout(() => { location.hash = hash; }, 180); };
    async function trocar(alvo, pinTxt) {
      try { const r = await P.api('POST', '/admin/perfil/entrar', Object.assign({ perfil: alvo }, pinTxt ? { pin: pinTxt } : {})); P.usarToken(r.token, r.perfil); }
      catch (e) { const m = f.querySelector('#nf-pin-msg'); if (m) { m.className = 'msg erro'; m.textContent = e.message; const i = f.querySelector('#nf-pin input'); if (i) { i.value = ''; i.focus(); } } else P.toast(e.message); }
    }
    f.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-perfil]'); if (!b) return; const alvo = b.dataset.perfil;
      if (f.classList.contains('editando')) {   // editar a foto, a frase e a página
        if (alvo === 'principal') return P.toast('O Administrador não tem foto: é a empresa. Edite o TuTu ou a Carina.');
        const id = alvo === 'meu' ? d.dono.id : Number(alvo); const meu = P.eu && Number(P.eu.id) === id;
        if (!ehAdmin() && !meu) return P.toast('Você mexe só no seu perfil.');
        return ir('#/meuperfil' + (meu ? '' : '/' + id));
      }
      if (alvo === d.atual) return f.fechar();
      if (pin) {   // trocar a partir de um perfil de trabalho: PIN do Administrador
        const box = f.querySelector('#nf-pin');
        box.innerHTML = `<form class="grade nf-pin-f"><label class="campo"><span>PIN do Administrador para entrar em ${esc(b.querySelector('b').textContent)}</span><input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" required></label><div class="msg" id="nf-pin-msg"></div><button class="bt laranja cheio">Entrar</button></form>`;
        const fm = box.querySelector('form'); setTimeout(() => fm.querySelector('input').focus(), 50);
        fm.onsubmit = (e2) => { e2.preventDefault(); trocar(alvo, fm.querySelector('input').value.trim()); };
        return;
      }
      trocar(alvo);
    });
    return f;
  };

  // ---------------- logo depois de entrar: "Quem vai usar este celular?" também com a bolinha do TuTu (trabalho)
  const depoisOrig = P.depoisDeEntrar;
  P.depoisDeEntrar = function () {
    const r = depoisOrig && depoisOrig.apply(this, arguments);
    const q = document.querySelector('.quem-usa'); if (!q) return r;
    q.classList.add('netflix');
    const pr = q.querySelector('[data-quem="principal"]');
    if (pr && P.eu && P.eu.admin_separado) {   // (v5.5) o TuTu já é um perfil próprio: só ajeita a bolinha do Administrador
      const ava = pr.querySelector('.foto-v, .ava'); if (ava) ava.outerHTML = '<span class="admin-ico" aria-hidden="true">🛠</span>';
      pr.querySelector('b').textContent = 'Administrador'; const ps = pr.querySelector('small'); if (ps) ps.textContent = 'pedidos, escalas e tudo' + (P.eu.pin_definido ? ' · PIN' : ''); pr.style.setProperty('--pf', '#FFC94A');
    } else if (pr) {
      const tutu = pr.cloneNode(true); tutu.dataset.quem = 'meu'; const s = tutu.querySelector('small'); if (s) s.textContent = 'o meu trabalho';
      const ava = pr.querySelector('.foto-v, .ava'); if (ava) ava.outerHTML = '<span class="admin-ico" aria-hidden="true">🛠</span>';
      pr.querySelector('b').textContent = 'Administrador'; const ps = pr.querySelector('small'); if (ps) ps.textContent = 'pedidos, escalas e tudo' + (P.eu && P.eu.pin_definido ? ' · PIN' : '');
      pr.style.setProperty('--pf', '#FFC94A'); pr.after(tutu);
      const t2 = tutu.querySelector('.foto-v, .ava'); if (t2 && P.fotoV) t2.outerHTML = P.fotoV(P.eu, 96);
    }
    q.querySelectorAll('[data-quem]').forEach((b) => { if (b.dataset.quem === 'principal' || b.dataset.quem === 'meu') return;  const e = (P.equipe || []).find((x) => String(x.id) === b.dataset.quem); const a = b.querySelector('.foto-v, .ava'); if (e && a && P.fotoV) a.outerHTML = P.fotoV(e, 96); });
    return r;
  };

  // ---------------- Mais: trocar de perfil à vista (em qualquer perfil)
  const maisAntes = P.telas.mais;
  P.telas.mais = async function (el, partes) {
    await maisAntes.call(this, el, partes); if (!el.isConnected || !P.eu) return;
    const admin = ehAdmin(); const ref = el.querySelector('.titulo-tela'); if (!ref) return;
    ref.insertAdjacentHTML('afterend', `<button type="button" class="cartao troca-perfil" data-trocar-perfil>${admin ? '<span class="ava admin-ava">🛠</span>' : (P.fotoV ? P.fotoV(P.eu, 46) : '')}<span><b>${admin ? 'Administrador' : 'Perfil ' + esc(nome1(P.eu.nome))}</b><small>Toque para trocar: Administrador, TuTu ou Carina</small></span><i aria-hidden="true">⇄</i></button>`);
    el.querySelector('[data-trocar-perfil]').onclick = () => P.escolherPerfil();
  };
  P.telas.mais.titulo = maisAntes.titulo;
  // o perfil de trabalho (TuTu ou Carina) troca a tela Mais no modo freelancer: põe o cartão lá também
  const freelaV50 = P.modoFreela;
  if (freelaV50) P.modoFreela = function () { const r = freelaV50.apply(this, arguments); document.documentElement.dataset.modo = 'pessoal'; return r; };

  // ---------------- Início: no Administrador, o destaque diz "Administrador"
  function instalar() {
    const atual = P.telas.inicio; if (!atual || atual.v50) return;
    const novo = async function (el, partes) {
      await atual.call(this, el, partes); if (!el.isConnected) return;
      const h = el.querySelector('.nf-eu'); if (h && ehAdmin()) h.innerHTML = '<span class="admin-ava ava peq">🛠</span><span>Administrador</span><i aria-hidden="true">⇄</i>';
    };
    novo.v50 = true; novo.nf = atual.nf; novo.titulo = atual.titulo; P.telas.inicio = novo;
  }
  instalar();
})();
