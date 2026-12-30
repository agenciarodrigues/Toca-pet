// ======================================================================
// Painel v5.2 — 📣 Captação (só no perfil Administrador)
//  🔎 Buscar: lugares onde estão os tutores (pet shops, veterinários, banho e tosa, hotel/creche, cachorródromos, condomínios)
//     nos bairros atendidos, pelo mapa aberto (OpenStreetMap). Nota de potencial e o porquê.
//  🗺️ Parceiros: mapa com status (novo → contatado → visitado → parceiro), WhatsApp/ligar com mensagem pronta, anotações.
//  📱 QR por local: um QR para cada condomínio, pet shop ou flyer; conta leituras, cadastros e clientes que pagaram.
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.ICO.captacao = ic('<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>');
  if (!P.MENU.some((m) => m.k === 'captacao')) { const i = P.MENU.findIndex((m) => m.k === 'clientes'); const it = { k: 'captacao', n: 'Captação', i: 'captacao', cor: '#FFE1B8' }; if (i >= 0) P.MENU.splice(i + 1, 0, it); else P.MENU.push(it); }
  const ST = { novo: ['Novo', '#8A7565'], contatado: ['Contatado', '#4C9BE8'], visitado: ['Visitado / flyer', '#C9A227'], parceiro: ['Parceiro ✅', '#2FA37A'], nao_quis: ['Não quis', '#B3261E'] };
  const msg = (el, t, ok) => { if (!el) return; el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; };
  const zap = (tel, texto) => 'https://wa.me/55' + String(tel || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(texto);
  const notaHtml = (n) => `<span class="cp-nota" style="--n:${Math.max(0, Math.min(100, n || 0))}"><b>${n || '–'}</b></span>`;
  let aba = 'buscar'; let ultimaBusca = null; const sel = { bairros: [], tipos: ['petshop', 'veterinario', 'banho_tosa', 'parque_caes'] };
  function mapa(alvo, pontos, clientes) {
    if (!window.L || !alvo) return null;
    const m = L.map(alvo, { zoomControl: true }).setView([-23.6, -46.67], 12); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '© OpenStreetMap' }).addTo(m);
    (clientes || []).forEach((c) => L.circleMarker([c.lat, c.lng], { radius: 4, color: '#FF8A3D', weight: 1, fillOpacity: .5 }).addTo(m));
    const bs = []; pontos.filter((p) => p.lat != null).forEach((p) => { const k = L.circleMarker([p.lat, p.lng], { radius: 8, color: '#fff', weight: 2, fillColor: p.cor || '#9B7BD8', fillOpacity: 1 }).addTo(m); k.bindPopup(`<b>${esc(p.nome)}</b><br>${esc(p.sub || '')}`); bs.push([p.lat, p.lng]); });
    if (bs.length) m.fitBounds(bs, { padding: [24, 24], maxZoom: 15 }); setTimeout(() => m.invalidateSize(), 200); return m;
  }

  P.telas.captacao = async (el, partes) => {
    if (partes && partes[0]) aba = partes[0];
    const O = await P.api('GET', '/admin/captacao/opcoes'); if (!el.isConnected) return;
    if (!sel.bairros.length) sel.bairros = O.bairros.slice(0, 2).map((b) => b.nome);
    el.innerHTML = `<div class="titulo-tela"><h2>📣 Captação</h2></div>
      <p class="sub" style="margin:-4px 0 12px">Encontre os lugares onde estão os tutores do seu bairro e transforme em parceiros: QR no balcão do pet shop, flyer no elevador do condomínio, indicação do veterinário. <b>São empresas e lugares públicos, nunca pessoas</b>: contato um a um, oferecendo parceria.</p>
      <div class="abas cp-abas" role="tablist">${[['buscar', '🔎 Lugares'], ['parceiros', '🗺️ Parceiros'], ['grupos', '🌐 Grupos e redes'], ['qr', '📱 QR por local']].map(([k, n]) => `<button role="tab" aria-selected="${aba === k}" data-aba="${k}">${n}</button>`).join('')}</div>
      <div id="cp-corpo"></div>`;
    el.querySelector('.cp-abas').onclick = (ev) => { const b = ev.target.closest('[data-aba]'); if (!b) return; aba = b.dataset.aba; el.querySelectorAll('[data-aba]').forEach((x) => x.setAttribute('aria-selected', x === b)); desenhar(); };
    const corpo = el.querySelector('#cp-corpo');
    async function desenhar() { corpo.innerHTML = P.carregando(); try { await ({ buscar, parceiros, grupos, qr })[aba](); } catch (e) { corpo.innerHTML = `<div class="vazio"><p>${esc(e.message)}</p></div>`; } }

    // ---------------- 🔎 buscar
    async function buscar() {
      corpo.innerHTML = `<div class="cartao grade"><h3 style="margin:0">Onde procurar <small class="sub">(até 4 bairros atendidos)</small></h3>
          <div class="chips">${O.bairros.map((b) => `<label class="chip"><input type="checkbox" data-b="${esc(b.nome)}" ${sel.bairros.includes(b.nome) ? 'checked' : ''}><span>${esc(b.nome)}</span></label>`).join('') || '<p class="sub">Ligue bairros em Bairros atendidos.</p>'}</div>
          <h3 style="margin:6px 0 0">O que procurar</h3><div class="chips">${O.tipos.map((t) => `<label class="chip"><input type="checkbox" data-t="${t.id}" ${sel.tipos.includes(t.id) ? 'checked' : ''}><span>${t.ic} ${esc(t.nome)}</span></label>`).join('')}</div>
          <div class="msg" id="cp-bmsg"></div><button class="bt laranja cheio" id="cp-buscar">🔎 Buscar no mapa</button>
          <small class="sub">Fonte: OpenStreetMap (mapa aberto, dados públicos). Leva de 10 a 40 segundos.</small></div><div id="cp-res"></div>`;
      corpo.querySelectorAll('[data-b]').forEach((i) => { i.onchange = () => { const on = corpo.querySelectorAll('[data-b]:checked'); if (on.length > 4) { i.checked = false; return P.toast('No máximo 4 bairros por busca.'); } sel.bairros = [...on].map((x) => x.dataset.b); }; });
      corpo.querySelectorAll('[data-t]').forEach((i) => { i.onchange = () => { sel.tipos = [...corpo.querySelectorAll('[data-t]:checked')].map((x) => x.dataset.t); }; });
      corpo.querySelector('#cp-buscar').onclick = async (ev) => {
        const m = corpo.querySelector('#cp-bmsg'); ev.target.disabled = true; ev.target.textContent = '⏳ Procurando no mapa…';
        try { ultimaBusca = await P.api('POST', '/admin/captacao/buscar', { bairros: sel.bairros, tipos: sel.tipos }); m.className = 'msg'; m.textContent = ''; resultados(); }
        catch (e) { msg(m, e.message); } finally { ev.target.disabled = false; ev.target.textContent = '🔎 Buscar no mapa'; }
      };
      if (ultimaBusca) resultados();
    }
    function resultados() {
      const R = ultimaBusca; const box = corpo.querySelector('#cp-res'); if (!box) return;
      const novos = R.itens.filter((x) => !x.salvo);
      box.innerHTML = `<div class="cp-res-cab"><b>${R.total} lugar${R.total === 1 ? '' : 'es'} em ${R.bairros.map(esc).join(', ')}</b>${novos.length ? `<button type="button" class="bt peq" id="cp-top">⭐ Guardar os ${Math.min(10, novos.length)} melhores</button>` : ''}</div>
        <div class="cp-mapa" id="cp-mapa-b"></div>
        <div class="cp-lista">${R.itens.map((x, i) => `<article class="cartao cp-item">${notaHtml(x.nota)}<div class="cp-info"><b>${x.ic} ${esc(x.nome)}</b><small>${esc(x.tipo_nome)}${x.endereco ? ' · ' + esc(x.endereco) : ''}</small>
          <div class="cp-mot">${x.motivos.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
          <div class="cp-bts">${x.telefone ? (x.celular ? `<a class="bt peq verde" target="_blank" rel="noopener" href="${zap(x.telefone, String(O.conf.mensagem).replace(/\{nome\}/g, x.nome))}">💬 ${esc(x.telefone)}</a>` : `<a class="bt peq claro" href="tel:${x.telefone.replace(/\D/g, '')}">📞 ${esc(x.telefone)}</a>`) : ''}
            ${x.site ? `<a class="bt peq claro" target="_blank" rel="noopener" href="${esc(x.site)}">🌐 Site</a>` : ''}${x.instagram ? `<a class="bt peq claro" target="_blank" rel="noopener" href="${esc(x.instagram)}">📸 Instagram</a>` : ''}
            <a class="bt peq claro" target="_blank" rel="noopener" href="${esc(x.mapa)}">🗺️ Mapa</a>
            ${x.salvo ? `<span class="etq ativo">✓ no mapa · ${esc((ST[x.salvo.status] || [x.salvo.status])[0])}</span>` : `<button type="button" class="bt peq laranja" data-guardar="${i}">＋ Guardar</button>`}</div></div></article>`).join('') || P.vazio('Nada encontrado nesses bairros. Tente outros tipos ou bairros vizinhos.')}</div>`;
      mapa(box.querySelector('#cp-mapa-b'), R.itens.map((x) => ({ ...x, sub: x.tipo_nome, cor: x.salvo ? '#2FA37A' : '#9B7BD8' })));
      const guardar = async (lista) => { const r = await P.api('POST', '/admin/captacao/parceiros', { itens: lista.map((x) => ({ ...x, bairro: R.bairros[0] })) }); lista.forEach((x, k) => { x.salvo = { id: r.ids[k], status: 'novo' }; }); P.toast(`${lista.length} guardado${lista.length > 1 ? 's' : ''} em Parceiros 🗺️`); resultados(); };
      box.onclick = async (ev) => { const g = ev.target.closest('[data-guardar]'); if (g) { g.disabled = true; try { await guardar([R.itens[Number(g.dataset.guardar)]]); } catch (e) { P.toast(e.message); g.disabled = false; } }
        if (ev.target.closest('#cp-top')) { try { await guardar(novos.slice(0, 10)); } catch (e) { P.toast(e.message); } } };
    }

    // ---------------- 🗺️ parceiros
    async function parceiros() {
      const d = await P.api('GET', '/admin/captacao/parceiros'); const conta = {}; d.itens.forEach((x) => { conta[x.status] = (conta[x.status] || 0) + 1; });
      corpo.innerHTML = `<div class="cp-funil">${Object.entries(ST).map(([k, [n, c]]) => `<div style="--c:${c}"><b>${conta[k] || 0}</b><small>${esc(n)}</small></div>`).join('')}</div>
        <div class="cp-mapa grande" id="cp-mapa-p"></div><p class="sub" style="margin:6px 0 12px">🟠 pontinhos = onde estão os seus clientes (aproximado). Bolinhas coloridas = parceiros pelo status.</p>
        <details class="cartao"><summary><b>💬 Mensagem pronta para o WhatsApp</b></summary><p class="sub">Use {nome} para o nome do lugar.</p><textarea id="cp-msg" maxlength="700" style="min-height:110px">${esc(O.conf.mensagem)}</textarea><button type="button" class="bt peq" id="cp-msg-ok">Salvar mensagem</button></details>
        <details class="cartao"><summary><b>＋ Pôr um lugar à mão</b></summary><form class="grade" id="cp-novo"><label class="campo"><span>Nome</span><input type="text" name="nome" maxlength="90" required></label>
          <label class="campo"><span>Tipo</span><select name="tipo">${O.tipos.map((t) => `<option value="${t.id}">${t.ic} ${esc(t.nome)}</option>`).join('')}</select></label>
          <label class="campo"><span>Telefone (público do lugar)</span><input type="tel" name="telefone" maxlength="20"></label><label class="campo"><span>Endereço</span><input type="text" name="endereco" maxlength="160"></label>
          <button class="bt">Guardar</button></form></details>
        <div class="cp-lista">${d.itens.map((x) => cartaoParceiro(x)).join('') || P.vazio('Nenhum parceiro ainda. Use a aba 🔎 Buscar.')}</div>`;
      mapa(corpo.querySelector('#cp-mapa-p'), d.itens.map((x) => ({ ...x, sub: (ST[x.status] || [''])[0], cor: (ST[x.status] || [0, '#8A7565'])[1] })), d.clientes);
      corpo.querySelector('#cp-msg-ok').onclick = async () => { try { const r = await P.api('PUT', '/admin/captacao/mensagem', { mensagem: corpo.querySelector('#cp-msg').value }); O.conf.mensagem = r.mensagem; P.toast('Mensagem salva'); } catch (e) { P.toast(e.message); } };
      corpo.querySelector('#cp-novo').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target; try { await P.api('POST', '/admin/captacao/parceiros', { nome: f.nome.value, tipo: f.tipo.value, telefone: f.telefone.value, endereco: f.endereco.value }); P.toast('Guardado'); parceiros(); } catch (e) { P.toast(e.message); } };
      corpo.onchange = async (ev) => { const s = ev.target.closest('[data-status]'); if (s) { await P.api('PUT', '/admin/captacao/parceiros/' + s.dataset.status, { status: s.value }); P.toast('Status: ' + (ST[s.value] || [s.value])[0]); parceiros(); }
        const pr = ev.target.closest('[data-proximo]'); if (pr) { await P.api('PUT', '/admin/captacao/parceiros/' + pr.dataset.proximo, { proximo: pr.value }); P.toast('Próximo contato salvo'); } };
      corpo.onclick = async (ev) => {
        const an = ev.target.closest('[data-anotar]'); if (an) { const i = corpo.querySelector(`[data-nota-txt="${an.dataset.anotar}"]`); if (!i.value.trim()) return; await P.api('PUT', '/admin/captacao/parceiros/' + an.dataset.anotar, { anotar: i.value }); P.toast('Anotado'); return parceiros(); }
        const q = ev.target.closest('[data-qr]'); if (q) { await P.api('POST', '/admin/captacao/locais', { parceiro_id: Number(q.dataset.qr) }); P.toast('QR criado 📱'); aba = 'qr'; el.querySelectorAll('[data-aba]').forEach((x) => x.setAttribute('aria-selected', x.dataset.aba === 'qr')); return desenhar(); }
        const z = ev.target.closest('[data-zap]'); if (z) { const x = d.itens.find((y) => String(y.id) === z.dataset.zap); if (x && x.status === 'novo') P.api('PUT', '/admin/captacao/parceiros/' + x.id, { status: 'contatado', anotar: 'Mandou a mensagem no WhatsApp' }).catch(() => {}); }
        const ap = ev.target.closest('[data-apagar]'); if (ap && (await P.confirmar('Tirar este lugar do mapa de parceiros?', 'Tirar', true))) { await P.api('DELETE', '/admin/captacao/parceiros/' + ap.dataset.apagar); parceiros(); }
      };
    }
    function cartaoParceiro(x) {
      const texto = String(O.conf.mensagem).replace(/\{nome\}/g, x.nome); const rota = x.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.nome + ' ' + (x.endereco || '') + ' São Paulo')}`;
      return `<article class="cartao cp-item">${notaHtml(x.nota)}<div class="cp-info"><b>${x.ic || ''} ${esc(x.nome)}</b><small>${esc(x.tipo_nome || '')}${x.endereco ? ' · ' + esc(x.endereco) : ''}</small>
        <div class="cp-linha"><select data-status="${x.id}" aria-label="Status">${Object.entries(ST).map(([k, [n]]) => `<option value="${k}" ${k === x.status ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
          <label class="cp-prox">Próximo contato <input type="date" data-proximo="${x.id}" value="${esc(x.proximo ? String(x.proximo).slice(0, 10) : '')}"></label></div>
        ${x.leituras || x.cadastros ? `<div class="cp-mot"><span>📱 ${x.leituras} leitura${x.leituras === 1 ? '' : 's'} do QR</span><span>🐾 ${x.cadastros} cadastro${x.cadastros === 1 ? '' : 's'}</span></div>` : ''}
        <div class="cp-bts">${x.telefone ? (x.celular ? `<a class="bt peq verde" data-zap="${x.id}" target="_blank" rel="noopener" href="${zap(x.telefone, texto)}">💬 WhatsApp</a>` : `<a class="bt peq claro" href="tel:${x.telefone.replace(/\D/g, '')}">📞 ${esc(x.telefone)}</a>`) : ''}
          <a class="bt peq claro" target="_blank" rel="noopener" href="${rota}">🧭 Ir até lá</a>${x.instagram ? `<a class="bt peq claro" target="_blank" rel="noopener" href="${esc(x.instagram)}">📸</a>` : ''}${x.site ? `<a class="bt peq claro" target="_blank" rel="noopener" href="${esc(x.site)}">🌐</a>` : ''}
          <button type="button" class="bt peq" data-qr="${x.id}">📱 Criar QR</button><button type="button" class="bt peq perigo" data-apagar="${x.id}" aria-label="Tirar">🗑</button></div>
        <div class="cp-anotar"><input type="text" data-nota-txt="${x.id}" maxlength="300" placeholder="Anotar (ex.: falei com a Ana, volto sexta)"><button type="button" class="bt peq claro" data-anotar="${x.id}">Anotar</button></div>
        ${(x.historico || []).length ? `<ul class="cp-hist">${x.historico.slice(0, 4).map((hh) => `<li><small>${P.quando ? P.quando(hh.em) : String(hh.em).slice(0, 10)}</small> ${esc(hh.t)}</li>`).join('')}</ul>` : ''}</div></article>`;
    }

    // ---------------- 🌐 grupos e redes
    const STG = { encontrado: 'Encontrado', pedi_entrada: 'Pedi para entrar', entrei: 'Entrei', pode_divulgar: 'Pode divulgar ✅', divulguei: 'Divulguei 📣', nao_aceita: 'Não aceita divulgação' };
    const PIC = { facebook: '📘', instagram: '📸', whatsapp: '💬', outros: '🌐' };
    let ultimaG = null; const selG = { bairros: [], plats: ['facebook', 'instagram', 'whatsapp'] };
    async function grupos() {
      const d = await P.api('GET', '/admin/captacao/comunidades'); if (!selG.bairros.length) selG.bairros = sel.bairros.slice(0, 2);
      corpo.innerHTML = `<div class="cartao cp-aviso"><b>Como funciona</b><p>O painel acha <b>grupos e perfis públicos</b> do bairro (Facebook, Instagram e links de grupos de WhatsApp publicados na internet). Você entra e posta <b>na mão</b>: desde 2024 o Facebook não deixa nenhum app entrar ou postar em grupos. Peça licença à administração, siga as regras do grupo e <b>nunca</b> copie números de membros nem chame no privado (LGPD e bloqueio do WhatsApp).</p></div>
        <div class="cartao grade">${d.ligado ? `<p class="sub" style="margin:0">🔎 Buscador ligado (${esc(d.provedor)}) · usado este mês: <b>${d.uso}</b> de ${d.limite} (grátis)</p>` : `<div class="alerta suave">🔌 Buscador desligado. Para ligar (grátis, sem cartão): crie uma conta em <b>tavily.com</b>, copie a chave e coloque no Render da Pet em <b>PET_BUSCA_CHAVE</b>. Não mande a chave para ninguém.</div>`}
          <h3 style="margin:0">Bairros <small class="sub">(até 2)</small></h3><div class="chips">${O.bairros.map((b) => `<label class="chip"><input type="checkbox" data-gb="${esc(b.nome)}" ${selG.bairros.includes(b.nome) ? 'checked' : ''}><span>${esc(b.nome)}</span></label>`).join('')}</div>
          <h3 style="margin:0">Onde procurar</h3><div class="chips">${Object.entries({ facebook: '📘 Grupos do Facebook', instagram: '📸 Perfis do Instagram', whatsapp: '💬 Grupos de WhatsApp', outros: '🌐 Outros sites' }).map(([k, n]) => `<label class="chip"><input type="checkbox" data-gp="${k}" ${selG.plats.includes(k) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
          <div class="msg" id="cp-gmsg"></div><button class="bt laranja cheio" id="cp-gbuscar" ${d.ligado ? '' : 'disabled'}>🔎 Procurar grupos e perfis</button><small class="sub">Cada bairro × lugar gasta 1 busca do plano grátis.</small></div>
        <div id="cp-gres"></div>
        <details class="cartao"><summary><b>📝 Texto pronto para postar no grupo</b></summary><p class="sub">Use {grupo} e {link}. O link é de cada grupo: assim o painel conta quantos clientes vieram de lá.</p><textarea id="cp-gtxt" maxlength="700" style="min-height:120px">${esc(d.texto)}</textarea><button type="button" class="bt peq" id="cp-gtxt-ok">Salvar texto</button></details>
        <details class="cartao"><summary><b>＋ Colar um grupo que você já conhece</b></summary><form class="grade" id="cp-gnovo"><label class="campo"><span>Link do grupo ou perfil</span><input type="url" name="url" required placeholder="https://www.facebook.com/groups/…"></label><label class="campo"><span>Nome</span><input type="text" name="titulo" maxlength="120"></label><button class="bt">Guardar</button></form></details>
        <h3 style="margin:16px 0 8px">Meus grupos e perfis (${d.itens.length})</h3><div class="cp-lista">${d.itens.map((x) => cartaoGrupo(x, d)).join('') || P.vazio('Nenhum guardado ainda.')}</div>`;
      corpo.querySelectorAll('[data-gb]').forEach((i) => { i.onchange = () => { const on = corpo.querySelectorAll('[data-gb]:checked'); if (on.length > 2) { i.checked = false; return P.toast('Até 2 bairros por busca.'); } selG.bairros = [...on].map((x) => x.dataset.gb); }; });
      corpo.querySelectorAll('[data-gp]').forEach((i) => { i.onchange = () => { selG.plats = [...corpo.querySelectorAll('[data-gp]:checked')].map((x) => x.dataset.gp); }; });
      const gb = corpo.querySelector('#cp-gbuscar'); if (gb) gb.onclick = async () => { gb.disabled = true; gb.textContent = '⏳ Procurando…'; try { ultimaG = await P.api('POST', '/admin/captacao/comunidades/buscar', { bairros: selG.bairros, plataformas: selG.plats }); resultadosG(); } catch (e) { msg(corpo.querySelector('#cp-gmsg'), e.message); } finally { gb.disabled = false; gb.textContent = '🔎 Procurar grupos e perfis'; } };
      corpo.querySelector('#cp-gtxt-ok').onclick = async () => { try { const r = await P.api('PUT', '/admin/captacao/texto-grupo', { texto: corpo.querySelector('#cp-gtxt').value }); d.texto = r.texto; P.toast('Texto salvo'); } catch (e) { P.toast(e.message); } };
      corpo.querySelector('#cp-gnovo').onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('POST', '/admin/captacao/comunidades', { url: ev.target.url.value, titulo: ev.target.titulo.value }); P.toast('Guardado'); grupos(); } catch (e) { P.toast(e.message); } };
      if (ultimaG) resultadosG();
      corpo.onchange = async (ev) => { const s2 = ev.target.closest('[data-gst]'); if (s2) { await P.api('PUT', '/admin/captacao/comunidades/' + s2.dataset.gst, { status: s2.value }); P.toast('Status: ' + STG[s2.value]); grupos(); } };
      corpo.onclick = async (ev) => {
        const g = ev.target.closest('[data-gguardar]'); if (g) { const x = ultimaG.itens[Number(g.dataset.gguardar)]; g.disabled = true; try { const r = await P.api('POST', '/admin/captacao/comunidades', { itens: [x] }); x.salvo = { id: r.ids[0], status: 'encontrado' }; P.toast('Guardado'); grupos(); } catch (e) { P.toast(e.message); g.disabled = false; } return; }
        const tx = ev.target.closest('[data-gtexto]'); if (tx) { const id = tx.dataset.gtexto; const o = await P.api('POST', `/admin/captacao/comunidades/${id}/link`); const it = d.itens.find((y) => String(y.id) === id);
          const texto = String(d.texto).replace(/\{grupo\}/g, it.titulo).replace(/\{link\}/g, `${d.site}/?o=${o.codigo}`);
          try { await navigator.clipboard.writeText(texto); P.toast('Texto copiado com o link deste grupo 📋 Cole no grupo.'); } catch (e) { P.folha('Texto para o grupo', `<textarea style="min-height:180px">${esc(texto)}</textarea>`); }
          if (it.status === 'pode_divulgar') P.api('PUT', '/admin/captacao/comunidades/' + id, { status: 'divulguei', anotar: 'Copiou o texto para divulgar' }).catch(() => {}); return; }
        const an = ev.target.closest('[data-ganotar]'); if (an) { const i = corpo.querySelector(`[data-gnota="${an.dataset.ganotar}"]`); if (!i.value.trim()) return; await P.api('PUT', '/admin/captacao/comunidades/' + an.dataset.ganotar, { anotar: i.value }); return grupos(); }
        const ap = ev.target.closest('[data-gapagar]'); if (ap && (await P.confirmar('Tirar este grupo da lista?', 'Tirar', true))) { await P.api('DELETE', '/admin/captacao/comunidades/' + ap.dataset.gapagar); grupos(); }
      };
    }
    function resultadosG() {
      const R = ultimaG; const box = corpo.querySelector('#cp-gres'); if (!box) return;
      box.innerHTML = `<div class="cp-res-cab"><b>${R.itens.length} encontrado${R.itens.length === 1 ? '' : 's'}</b><small class="sub">usou ${R.gastas} busca${R.gastas === 1 ? '' : 's'} · ${R.uso} de ${R.limite} este mês</small></div>
        <div class="cp-lista">${R.itens.map((x, i) => `<article class="cartao cp-item"><span class="cp-plat">${PIC[x.plataforma]}</span><div class="cp-info"><b>${esc(x.titulo)}</b><small>${esc(x.plataforma_nome)} · ${esc(x.bairro)}${x.membros ? ` · 👥 ${x.membros.toLocaleString('pt-BR')}` : ''}</small>${x.trecho ? `<p class="cp-trecho">${esc(x.trecho)}</p>` : ''}
          <div class="cp-bts"><a class="bt peq claro" target="_blank" rel="noopener" href="${esc(x.url)}">Abrir ↗</a>${x.salvo ? `<span class="etq ativo">✓ guardado · ${esc(STG[x.salvo.status] || x.salvo.status)}</span>` : `<button type="button" class="bt peq laranja" data-gguardar="${i}">＋ Guardar</button>`}</div></div></article>`).join('') || P.vazio('Nada encontrado. Tente o bairro vizinho ou outro lugar.')}</div>`;
    }
    function cartaoGrupo(x, d) {
      return `<article class="cartao cp-item"><span class="cp-plat">${PIC[x.plataforma] || '🌐'}</span><div class="cp-info"><b>${esc(x.titulo)}</b><small>${esc(x.bairro || '')}${x.membros ? ` · 👥 ${Number(x.membros).toLocaleString('pt-BR')}` : ''}</small>
        <div class="cp-linha"><select data-gst="${x.id}" aria-label="Status">${d.status.map((k) => `<option value="${k}" ${k === x.status ? 'selected' : ''}>${esc(STG[k])}</option>`).join('')}</select>${x.codigo ? `<span class="cp-mot"><span>🔗 ${x.leituras} clique${x.leituras === 1 ? '' : 's'}</span><span>🐾 ${x.cadastros} cadastros</span></span>` : ''}</div>
        <div class="cp-bts"><a class="bt peq claro" target="_blank" rel="noopener" href="${esc(x.url)}">Abrir ↗</a><button type="button" class="bt peq" data-gtexto="${x.id}">📋 Copiar texto com o link</button><button type="button" class="bt peq perigo" data-gapagar="${x.id}" aria-label="Tirar">🗑</button></div>
        <div class="cp-anotar"><input type="text" data-gnota="${x.id}" maxlength="300" placeholder="Anotar (ex.: regra: divulgação só às sextas)"><button type="button" class="bt peq claro" data-ganotar="${x.id}">Anotar</button></div>
        ${(x.historico || []).length ? `<ul class="cp-hist">${x.historico.slice(0, 3).map((hh) => `<li><small>${P.quando ? P.quando(hh.em) : String(hh.em).slice(0, 10)}</small> ${esc(hh.t)}</li>`).join('')}</ul>` : ''}</div></article>`;
    }

    // ---------------- 📱 QR por local
    async function qr() {
      const [d, pp] = await Promise.all([P.api('GET', '/admin/captacao/locais'), P.api('GET', '/admin/captacao/parceiros')]);
      corpo.innerHTML = `<form class="cartao grade" id="cp-qr-novo"><h3 style="margin:0">Novo QR</h3><p class="sub" style="margin:0">Um QR para cada lugar onde você deixa flyer ou plaquinha. Quem lê cai no site e o painel conta de onde veio.</p>
          <label class="campo"><span>Nome do local</span><input type="text" name="nome" maxlength="80" placeholder="Ex.: Flyer elevador Condomínio Jardins"></label>
          <label class="campo"><span>Ligado a um parceiro (opcional)</span><select name="parceiro"><option value="">— nenhum —</option>${pp.itens.map((x) => `<option value="${x.id}">${esc(x.nome)}</option>`).join('')}</select></label>
          <div class="msg" id="cp-qr-msg"></div><button class="bt laranja">📱 Criar QR</button></form>
        <div class="cp-qrs">${d.itens.map((x) => `<article class="cartao cp-qr ${x.ativo ? '' : 'off'}"><img src="${P.api_base()}/publico/qr-local/${esc(x.codigo)}.png?tam=500" alt="QR ${esc(x.nome)}" loading="lazy">
          <div><b>${esc(x.nome)}</b>${x.parceiro ? `<small>🤝 ${esc(x.parceiro)}</small>` : ''}<small class="cp-cod">${esc(x.link)}</small>
          <div class="cp-num"><span><b>${x.leituras}</b> leituras</span><span><b>${x.cadastros}</b> cadastros</span><span><b>${x.pagantes}</b> clientes</span></div>
          <div class="cp-bts"><a class="bt peq" href="${P.api_base()}/publico/qr-local/${esc(x.codigo)}.png?tam=1600" download="qr-${esc(x.codigo)}.png" target="_blank" rel="noopener">⬇ Baixar QR</a><button type="button" class="bt peq claro" data-copiar="${esc(x.link)}">🔗 Copiar link</button><button type="button" class="bt peq claro" data-ativo="${x.id}" data-v="${x.ativo ? 0 : 1}">${x.ativo ? 'Pausar' : 'Reativar'}</button></div></div></article>`).join('') || P.vazio('Nenhum QR ainda.')}</div>`;
      corpo.querySelector('#cp-qr-novo').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target; try { await P.api('POST', '/admin/captacao/locais', { nome: f.nome.value, parceiro_id: f.parceiro.value || null }); P.toast('QR criado 📱'); qr(); } catch (e) { msg(corpo.querySelector('#cp-qr-msg'), e.message); } };
      corpo.onclick = async (ev) => { const c = ev.target.closest('[data-copiar]'); if (c) { try { await navigator.clipboard.writeText(c.dataset.copiar); P.toast('Link copiado'); } catch (e) { P.toast(c.dataset.copiar, 6000); } }
        const a = ev.target.closest('[data-ativo]'); if (a) { await P.api('PUT', '/admin/captacao/locais/' + a.dataset.ativo, { ativo: a.dataset.v === '1' }); qr(); } };
    }
    desenhar();
  };
  P.telas.captacao.titulo = 'Captação';
})();
