// Painel: mapa ao vivo, planos e preços, bairros, editar o site, equipe, senhas, avaliações, lista de espera, auditoria, configurações.
(function () {
  'use strict';
  const { $, esc } = P;
  const msg = (el, t, ok) => { el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; };

  // ------------------------------------------------ mapa ao vivo (OpenStreetMap)
  P.telas.mapa = async (el) => {
    el.innerHTML = `<div class="titulo-tela" style="margin-bottom:8px"><h2>Mapa ao vivo</h2><div class="linha-bts"><button class="bt peq claro" id="centro">Centralizar</button><button class="bt peq claro" id="loc-todos">Achar endereços</button></div></div>
      <div class="mapa" id="mapa"></div><div class="legenda"><span><i style="background:#2E7D4F"></i>Cuidado ativo</span><span><i style="background:#FF8A3D"></i>Visita hoje</span><span><i style="background:#FFC94A"></i>Cliente</span><span><i style="background:#7E57C2"></i>Equipe ao vivo</span><span id="sem-ponto"></span></div>`;
    if (!window.L) { $('#mapa').innerHTML = P.vazio('O mapa não carregou. Confira a internet.'); return; }
    const mapa = L.map('mapa', { zoomControl: true, attributionControl: true }).setView([-23.62, -46.68], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '© OpenStreetMap' }).addTo(mapa);
    const camada = L.layerGroup().addTo(mapa); let limites = null;
    async function desenhar(primeira) {
      const d = await P.api('GET', '/admin/mapa'); camada.clearLayers(); const pts = [];
      const hoje = new Set(d.visitas.map((v) => v.cliente_id));
      for (const c of d.clientes) {
        const cls = hoje.has(c.id) ? 'hoje' : c.ativo ? 'ativo' : '';
        const icone = L.divIcon({ className: '', html: `<div class="pino ${cls}">${c.foto ? `<img src="${P.img(c.foto)}" alt="">` : esc((c.nome || '?')[0])}</div>`, iconSize: [40, 40], iconAnchor: [20, 20] });
        L.marker([c.lat, c.lng], { icon: icone }).addTo(camada).bindPopup(`<b>${esc(c.nome)}</b><br>${esc([c.rua, c.numero, c.bairro].filter(Boolean).join(', '))}<br>${esc((c.pets || []).map((p) => (p.especie === 'gato' ? '🐱 ' : '🐶 ') + p.nome).join(' · '))}<br><a href="#/clientes/${c.id}">Abrir ficha</a> · <a href="${P.mapsLink(c)}" target="_blank" rel="noopener">Rota</a>`);
        pts.push([c.lat, c.lng]);
      }
      for (const e of d.equipe) {
        const min = (Date.now() - new Date(e.local_em)) / 60000; const vivo = e.em_servico && min < 15;
        const icone = L.divIcon({ className: '', html: `<div class="pino-eq ${vivo ? '' : 'parado'}" style="background:${esc(e.cor || '#7E57C2')};color:${esc(e.cor || '#7E57C2')}"><span style="color:#fff">${esc((e.nome || '?')[0])}</span></div>`, iconSize: [46, 46], iconAnchor: [23, 23] });
        L.marker([e.lat, e.lng], { icon: icone, zIndexOffset: 1000 }).addTo(camada).bindPopup(`<b>${esc(e.nome)}</b><br>${vivo ? 'Em serviço · ' : 'Última posição · '}${Math.round(min)} min atrás`);
        pts.push([e.lat, e.lng]);
      }
      $('#sem-ponto').textContent = d.sem_ponto ? `${d.sem_ponto} cliente(s) sem ponto no mapa` : '';
      limites = pts.length ? L.latLngBounds(pts) : null;
      if (primeira && limites) mapa.fitBounds(limites.pad(0.2), { maxZoom: 15 });
    }
    await desenhar(true); setTimeout(() => mapa.invalidateSize(), 200);
    const tm = setInterval(() => { if (!document.hidden) desenhar(false).catch(() => {}); }, 20000); P.limparTela = () => { clearInterval(tm); mapa.remove(); };
    $('#centro').onclick = () => { if (limites) mapa.fitBounds(limites.pad(0.2), { maxZoom: 15 }); };
    $('#loc-todos').onclick = async (ev) => { ev.target.disabled = true; P.toast('Procurando os endereços (pode levar alguns segundos)…', 8000); try { const r = await P.api('POST', '/admin/mapa/localizar-todos'); P.toast(r.tentados ? `Achei ${r.achados} de ${r.tentados}.` : 'Todos já estão no mapa.'); await desenhar(true); } catch (e) { P.toast(e.message); } ev.target.disabled = false; };
  };
  P.telas.mapa.titulo = 'Mapa ao vivo';

  // ------------------------------------------------ planos e preços
  P.telas.planos = async (el) => {
    const todo = await P.api('GET', '/admin/config'); const cfg = todo.planos; const TF = todo.tarefas || { cao: [], gato: [] };
    const pr = cfg.precos; const PS = cfg.passeio || { ativo: false, nome: 'Só passeio', texto: '', duracoes: [], pacotes: [] };
    el.innerHTML = `<div class="titulo-tela"><h2>Planos e preços</h2></div><form id="fpl">
      <div class="cartao"><h2>Preço da visita</h2><div class="grade g2">${[['visita_cao', 'Visita de cão (R$)'], ['visita_gato', 'Visita de gato (R$)'], ['segunda_visita', '2ª visita no dia (R$)'], ['pet_adicional', 'Pet a mais por visita (R$)']].map(([k, n]) => `<label class="campo"><span>${n}</span><input type="number" min="0" step="1" data-preco="${k}" value="${pr[k]}"></label>`).join('')}</div>
        <p class="sub" style="margin:10px 0 0">Casa com cão e gato: vale o preço do cão + pet a mais.</p></div>
      <div class="cartao"><h2>Como contratar (desconto)</h2>${cfg.recorrencias.map((r, i) => `<div class="grade g2" style="margin-bottom:8px"><label class="campo"><span>Nome</span><input type="text" data-rec="${i}" data-k="nome" value="${esc(r.nome)}"></label><label class="campo"><span>Desconto (%)</span><input type="number" min="0" max="60" data-rec="${i}" data-k="desconto" value="${r.desconto}"></label></div>`).join('')}</div>
      <div class="cartao"><h2>Horários</h2>${cfg.horarios.map((h, i) => `<div class="grade g2" style="margin-bottom:8px"><label class="campo"><span>Nome</span><input type="text" data-hor="${i}" data-k="nome" value="${esc(h.nome)}"></label><label class="campo"><span>Faixa</span><input type="text" data-hor="${i}" data-k="faixa" value="${esc(h.faixa)}"></label></div>`).join('')}</div>
      ${cfg.planos.map((p, i) => `<div class="cartao" style="border-left:8px solid ${esc(p.cor)}"><div class="titulo-tela" style="margin:0 0 8px"><h2 style="margin:0">${esc(p.nome)}</h2><label class="interruptor" style="padding:0;gap:8px"><small>No site</small><input type="checkbox" class="chave" data-pl="${i}" data-k="ativo" ${p.ativo !== false ? 'checked' : ''}></label></div>
        <div class="grade g2"><label class="campo"><span>Nome</span><input type="text" data-pl="${i}" data-k="nome" value="${esc(p.nome)}"></label><label class="campo"><span>Chamada</span><input type="text" data-pl="${i}" data-k="chamada" value="${esc(p.chamada || '')}"></label>
          <label class="campo"><span>${p.por_semana ? 'Visitas na semana' : 'Dias seguidos'}</span><input type="number" min="1" max="60" data-pl="${i}" data-k="visitas" value="${p.visitas}"></label>${p.por_semana ? `<label class="campo"><span>Visitas no mês (todo mês)</span><input type="number" min="1" max="62" data-pl="${i}" data-k="visitas_mes" value="${p.visitas_mes || p.visitas * 4}"></label>` : ''}
          <label class="campo"><span>Desconto na visita (%)</span><input type="number" min="0" max="80" data-pl="${i}" data-k="desconto" value="${p.desconto}"></label><label class="campo"><span>Selo</span><input type="text" data-pl="${i}" data-k="destaque" value="${esc(p.destaque || '')}" placeholder="Ex.: Mais escolhido"></label>
          <label class="campo"><span>Cor</span><input type="color" data-pl="${i}" data-k="cor" value="${esc(p.cor)}"></label></div>
        <label class="campo" style="margin-top:10px"><span>O que inclui (uma linha por item)</span><textarea data-pl="${i}" data-k="itens">${esc((p.itens || []).join('\n'))}</textarea></label>
        <p class="sub" style="margin:8px 0 0" data-prev="${i}"></p></div>`).join('')}
      <div class="cartao" style="border-left:8px solid #8FD3A8"><div class="titulo-tela" style="margin:0 0 8px"><h2 style="margin:0">🦮 Só passeio (cães)</h2><label class="interruptor" style="padding:0;gap:8px"><small>No site</small><input type="checkbox" class="chave" id="ps-ativo" ${PS.ativo ? 'checked' : ''}></label></div>
        <p class="sub" style="margin:-4px 0 10px">Serviço à parte, só para cães: buscar em casa, passear e devolver. Preço por duração; pacotes com desconto.</p>
        <div class="grade g2"><label class="campo"><span>Nome no site</span><input type="text" id="ps-nome" value="${esc(PS.nome || '')}"></label><label class="campo"><span>Explicação</span><input type="text" id="ps-texto" value="${esc(PS.texto || '')}"></label></div>
        <h3 style="margin:14px 0 6px">Durações e preços</h3><div id="ps-dur">${(PS.duracoes || []).map((d) => linhaDur(d)).join('')}</div><button type="button" class="bt peq claro" id="ps-dur-mais">+ Duração</button>
        <h3 style="margin:14px 0 6px">Pacotes</h3><div id="ps-pac">${(PS.pacotes || []).map((k) => linhaPac(k)).join('')}</div><button type="button" class="bt peq claro" id="ps-pac-mais">+ Pacote</button>
        <p class="sub" style="margin:10px 0 0" id="ps-prev"></p></div>
      <div class="cartao"><h2>✅ Checklist da visita</h2><p class="sub" style="margin:-4px 0 10px">Aparece no relatório: quem cuida marca o que fez e o cliente vê. Uma tarefa por linha.</p><div class="grade g2"><label class="campo"><span>🐶 Cães</span><textarea id="tf-cao" style="min-height:150px">${esc((TF.cao || []).join('\n'))}</textarea></label><label class="campo"><span>🐱 Gatos</span><textarea id="tf-gato" style="min-height:150px">${esc((TF.gato || []).join('\n'))}</textarea></label></div></div>
      <div class="cartao grade g2"><label class="campo"><span>Cancelamento grátis até (horas antes)</span><input type="number" min="0" max="240" id="canc" value="${cfg.cancelamento_horas}"></label><label class="campo"><span>Antecedência mínima (dias)</span><input type="number" min="0" max="30" id="antec" value="${cfg.antecedencia_dias}"></label>
        <label class="interruptor" style="grid-column:1/-1"><span><b>Visita de apresentação grátis</b></span><input type="checkbox" class="chave" id="apres" ${cfg.visita_apresentacao_gratis ? 'checked' : ''}></label></div>
      <div class="msg" id="fpl-msg"></div><button class="bt laranja cheio" style="margin-top:12px">Salvar planos e preços</button></form>`;
    function linhaDur(d) { return `<div class="grade g3 linha-ps" data-dur><label class="campo"><span>Minutos</span><input type="number" min="10" max="240" data-k="min" value="${d.min || ''}"></label><label class="campo"><span>Preço (R$)</span><input type="number" min="0" step="1" data-k="preco" value="${d.preco == null ? '' : d.preco}"></label><button type="button" class="bt peq perigo" data-tirar-linha>Tirar</button></div>`; }
    function linhaPac(k) { return `<div class="grade g3 linha-ps" data-pac="${esc(k.id || '')}"><label class="campo"><span>Nome</span><input type="text" data-k="nome" value="${esc(k.nome || '')}"></label><label class="campo"><span>Passeios</span><input type="number" min="1" max="60" data-k="passeios" value="${k.passeios || ''}"></label><label class="campo"><span>Desconto (%)</span><input type="number" min="0" max="60" data-k="desconto" value="${k.desconto || 0}"></label><button type="button" class="bt peq perigo" data-tirar-linha>Tirar</button></div>`; }
    $('#ps-dur-mais').onclick = () => $('#ps-dur').insertAdjacentHTML('beforeend', linhaDur({ min: 45, preco: 55 }));
    $('#ps-pac-mais').onclick = () => $('#ps-pac').insertAdjacentHTML('beforeend', linhaPac({ nome: 'Pacote', passeios: 10, desconto: 10 }));
    el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-tirar-linha]'); if (b) { b.parentNode.remove(); previa(); } });
    const ler = () => {
      const c = JSON.parse(JSON.stringify(cfg));
      c.passeio = { ativo: $('#ps-ativo').checked, nome: $('#ps-nome').value.trim() || 'Só passeio', texto: $('#ps-texto').value.trim(),
        duracoes: P.$$('[data-dur]', el).map((d) => ({ min: Number(d.querySelector('[data-k=min]').value), preco: Number(d.querySelector('[data-k=preco]').value) })).filter((d) => d.min > 0),
        pacotes: P.$$('[data-pac]', el).map((d, i) => ({ id: d.dataset.pac || 'p' + Date.now().toString(36) + i, nome: d.querySelector('[data-k=nome]').value.trim() || 'Pacote', passeios: Number(d.querySelector('[data-k=passeios]').value), desconto: Number(d.querySelector('[data-k=desconto]').value) || 0 })).filter((k) => k.passeios > 0) };
      P.$$('[data-preco]', el).forEach((i) => { c.precos[i.dataset.preco] = Number(i.value); });
      P.$$('[data-rec]', el).forEach((i) => { const r = c.recorrencias[i.dataset.rec]; r[i.dataset.k] = i.dataset.k === 'desconto' ? Number(i.value) : i.value; });
      P.$$('[data-hor]', el).forEach((i) => { c.horarios[i.dataset.hor][i.dataset.k] = i.value; });
      P.$$('[data-pl]', el).forEach((i) => { const p = c.planos[i.dataset.pl]; const k = i.dataset.k; p[k] = k === 'ativo' ? i.checked : k === 'itens' ? i.value.split('\n').map((x) => x.trim()).filter(Boolean) : ['visitas', 'visitas_mes', 'desconto'].includes(k) ? Number(i.value) : i.value; });
      c.cancelamento_horas = Number($('#canc').value); c.antecedencia_dias = Number($('#antec').value); c.visita_apresentacao_gratis = $('#apres').checked; return c;
    };
    const previa = () => { const c = ler(); const d0 = c.passeio.duracoes[0]; $('#ps-prev').textContent = d0 ? c.passeio.pacotes.map((k) => `${k.nome}: ${P.brl(d0.preco * (1 - k.desconto / 100) * k.passeios)} (${d0.min} min)`).join(' · ') : 'Coloque pelo menos uma duração.'; c.planos.forEach((p, i) => { const pv = Math.round(c.precos.visita_cao * (1 - p.desconto / 100)); const N = p.visitas; const e = el.querySelector(`[data-prev="${i}"]`); if (e) e.textContent = `Cão: ${P.brl(pv)} por visita · ${N} visitas = ${P.brl(pv * N)} (só desta vez)`; }); };
    el.oninput = previa; previa();
    $('#fpl').onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('PUT', '/admin/config/planos', ler()); const lin = (id) => $(id).value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 15); await P.api('PUT', '/admin/config/tarefas', { cao: lin('#tf-cao'), gato: lin('#tf-gato') }); msg($('#fpl-msg'), 'Salvo! O site já mostra os preços novos. ✅', true); P.toast('Planos salvos.'); } catch (e) { msg($('#fpl-msg'), e.message); } };
  };
  P.telas.planos.titulo = 'Planos e preços';

  // ------------------------------------------------ bairros (v4.5: acrescentar e marcar no mapa)
  const CENTRO_SP = [-23.6, -46.66];
  const raioTxt = (m) => (m >= 1000 ? (m / 1000).toString().replace('.', ',') + ' km' : m + ' m');
  const novoMapa = (alvo, centro, zoom) => { const m = L.map(alvo, { zoomControl: true }).setView(centro || CENTRO_SP, zoom || 11); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '© OpenStreetMap' }).addTo(m); return m; };
  P.telas.bairros = async (el) => {
    const l = await P.api('GET', '/admin/bairros'); if (!el.isConnected) return;
    const zonas = {}; l.forEach((b) => (zonas[b.zona] = zonas[b.zona] || []).push(b));
    const ativos = l.filter((b) => b.ativo).length; const noMapa = l.filter((b) => b.lat != null).length;
    el.innerHTML = `<div class="titulo-tela"><h2>Bairros atendidos</h2><span class="etq ok">${ativos} de ${l.length} ligados</span></div>
      <p class="sub" style="margin-top:-6px">Ligado = aparece no site e aceita contratar. Acrescente bairros e marque no mapa: com o ponto certo, o tempo de deslocamento entre um cliente e outro fica bem mais preciso.</p>
      <div class="cartao b-mapa-box"><div class="b-mapa" id="b-mapa"></div><div class="b-legenda"><span><i class="b-pt on"></i>Ligado</span><span><i class="b-pt"></i>Desligado</span><span class="sub">${noMapa} no mapa · toque num ponto para editar</span></div>
        <button class="bt laranja cheio" id="b-novo">＋ Acrescentar bairro</button></div>
      ${Object.entries(zonas).map(([z, bs]) => `<div class="cartao"><div class="titulo-tela" style="margin:0 0 6px"><h2 style="margin:0">${esc(z)}</h2><div class="linha-bts"><button class="bt peq claro" data-zona="${esc(z)}" data-on="1">Ligar todos</button><button class="bt peq claro" data-zona="${esc(z)}" data-on="0">Desligar</button></div></div>
        <div class="lista">${bs.map((b) => `<div class="b-linha"><label class="interruptor"><span><b>${esc(b.nome)}</b>${b.proprio ? ' <span class="etq">acrescentado</span>' : ''}<br><small class="sub">${b.lat != null ? `📍 no mapa · ${raioTxt(b.raio_m)}` : 'sem ponto no mapa'}${b.clientes ? ` · ${b.clientes} cliente(s)` : ''}${b.espera ? ` · ${b.espera} na espera` : ''}</small></span><input type="checkbox" class="chave" data-bairro="${esc(b.nome)}" ${b.ativo ? 'checked' : ''}></label><button class="ico-bt b-editar" data-editar="${esc(b.nome)}" aria-label="Marcar ${esc(b.nome)} no mapa">📍</button></div>`).join('')}</div></div>`).join('')}`;
    if (window.L) {
      const mapa = novoMapa(el.querySelector('#b-mapa')); const pts = [];
      for (const b of l) if (b.lat != null) {
        pts.push([b.lat, b.lng]); const cor = b.ativo ? '#2E7D4F' : '#9AA0A6';
        L.circle([b.lat, b.lng], { radius: b.raio_m, color: cor, weight: 1, fillOpacity: 0.08 }).addTo(mapa);
        L.circleMarker([b.lat, b.lng], { radius: 7, color: '#fff', weight: 2, fillColor: cor, fillOpacity: 1 }).bindTooltip(b.nome).on('click', () => editarBairro(l.find((x) => x.nome === b.nome), zonas, () => P.telas.bairros(el))).addTo(mapa);
      }
      if (pts.length) mapa.fitBounds(pts, { padding: [24, 24], maxZoom: 13 });
      setTimeout(() => mapa.invalidateSize(), 150);
    } else el.querySelector('#b-mapa').innerHTML = P.vazio('O mapa não carregou. Confira a internet.');
    el.onchange = async (ev) => { const t = ev.target; if (!t.dataset.bairro) return; try { await P.api('PUT', '/admin/bairros', { nome: t.dataset.bairro, ativo: t.checked }); P.toast(`${t.dataset.bairro} ${t.checked ? 'ligado ✅' : 'desligado'}`); } catch (e) { t.checked = !t.checked; P.toast(e.message); } };
    el.onclick = async (ev) => {
      if (ev.target.closest('#b-novo')) return editarBairro(null, zonas, () => P.telas.bairros(el));
      const ed = ev.target.closest('[data-editar]'); if (ed) return editarBairro(l.find((x) => x.nome === ed.dataset.editar), zonas, () => P.telas.bairros(el));
      const b = ev.target.closest('[data-zona]'); if (!b) return; const on = b.dataset.on === '1'; if (!(await P.confirmar(`${on ? 'Ligar' : 'Desligar'} todos os bairros da ${b.dataset.zona}?`, on ? 'Ligar' : 'Desligar'))) return; try { await P.api('PUT', '/admin/bairros', { zona: b.dataset.zona, ativo: on }); P.telas.bairros(el); } catch (e) { P.toast(e.message); } };
  };
  P.telas.bairros.titulo = 'Bairros';
  // folha para acrescentar ou editar: nome, zona, outros nomes, raio e o ponto no mapa
  function editarBairro(b, zonas, depois) {
    const novo = !b; const pode = novo || b.proprio; const ZS = Object.keys(zonas);
    const f = P.folha(novo ? 'Acrescentar bairro' : b.nome, `<form class="grade" id="fb">
      <label class="campo"><span>Nome do bairro</span><input name="nome" maxlength="60" required value="${esc(b ? b.nome : '')}" ${pode ? '' : 'disabled'} placeholder="Ex.: Brooklin"></label>
      <label class="campo"><span>Zona</span><input name="zona" list="b-zonas" maxlength="40" required value="${esc(b ? b.zona : 'Zona Sul')}" ${pode ? '' : 'disabled'}><datalist id="b-zonas">${[...new Set([...ZS, 'Zona Sul', 'Zona Leste', 'Zona Oeste', 'Zona Norte', 'Centro', 'Grande São Paulo'])].map((z) => `<option value="${esc(z)}">`).join('')}</datalist></label>
      <label class="campo"><span>Outros nomes (como vêm no CEP), separados por vírgula</span><input name="apelidos" maxlength="600" value="${esc(b && b.apelidos ? b.apelidos : '')}" placeholder="Ex.: Brooklin Paulista, Brooklin Novo"></label>
      <div class="campo"><span>Onde fica: toque no mapa (o círculo é a área do bairro)</span>
        <div class="linha-bts" style="margin:4px 0 8px"><button type="button" class="bt peq claro" id="fb-procurar">🔎 Procurar pelo nome</button><button type="button" class="bt peq claro" id="fb-aqui">📍 Estou aqui agora</button></div>
        <div class="b-mapa-folha" id="fb-mapa"></div><small class="sub" id="fb-ponto">${b && b.lat != null ? `Ponto: ${b.lat.toFixed(5)}, ${b.lng.toFixed(5)}` : 'Nenhum ponto marcado ainda.'}</small></div>
      <label class="campo"><span>Tamanho da área</span><select name="raio_m">${[500, 800, 1000, 1500, 2000, 3000, 4000, 5000].map((r) => `<option value="${r}" ${(b ? b.raio_m : 1500) === r ? 'selected' : ''}>${raioTxt(r)}</option>`).join('')}</select></label>
      ${novo ? '<label class="interruptor"><span>Já atender este bairro (aparece no site)</span><input type="checkbox" class="chave" name="ativo" checked></label>' : ''}
      <div class="msg" id="fb-msg"></div>
      <div class="linha-bts"><button class="bt laranja">${novo ? 'Acrescentar' : 'Salvar'}</button>${b && b.proprio ? '<button type="button" class="bt perigo" id="fb-apagar">Apagar</button>' : ''}${b && !b.proprio && b.lat != null ? '<button type="button" class="bt claro" id="fb-tirar">Tirar o ponto</button>' : ''}</div>
      ${b && !b.proprio ? '<p class="sub" style="margin:0">Este é um distrito oficial de São Paulo: o nome e a zona ficam fixos. Você pode marcar o ponto, a área e outros nomes.</p>' : ''}</form>`, { aoFechar: depois });
    const fm = f.querySelector('#fb'); const msg = f.querySelector('#fb-msg');
    let ponto = b && b.lat != null ? { lat: b.lat, lng: b.lng } : null; let mapa = null, pino = null, roda = null;
    const desenhar = (centrar) => {
      if (!mapa || !ponto) return; const r = Number(fm.raio_m.value) || 1500; if (/mapa/.test(msg.textContent)) { msg.className = 'msg'; msg.textContent = ''; }
      if (!pino) { pino = L.marker([ponto.lat, ponto.lng], { draggable: true }).addTo(mapa); pino.on('dragend', () => { const p = pino.getLatLng(); ponto = { lat: p.lat, lng: p.lng }; desenhar(); }); } else pino.setLatLng([ponto.lat, ponto.lng]);
      if (!roda) roda = L.circle([ponto.lat, ponto.lng], { radius: r, color: '#FF8A3D', weight: 2, fillOpacity: 0.12 }).addTo(mapa); else { roda.setLatLng([ponto.lat, ponto.lng]); roda.setRadius(r); }
      f.querySelector('#fb-ponto').textContent = `Ponto: ${ponto.lat.toFixed(5)}, ${ponto.lng.toFixed(5)} · área de ${raioTxt(r)}`;
      if (centrar) mapa.setView([ponto.lat, ponto.lng], Math.max(mapa.getZoom(), 14));
    };
    if (window.L) {
      setTimeout(() => {
        mapa = novoMapa(f.querySelector('#fb-mapa'), ponto ? [ponto.lat, ponto.lng] : CENTRO_SP, ponto ? 14 : 11);
        mapa.on('click', (ev) => { ponto = { lat: ev.latlng.lat, lng: ev.latlng.lng }; desenhar(); });
        desenhar(); setTimeout(() => mapa.invalidateSize(), 200);
      }, 60);
    } else f.querySelector('#fb-mapa').innerHTML = P.vazio('O mapa não carregou. Confira a internet.');
    fm.raio_m.onchange = () => desenhar();
    f.querySelector('#fb-procurar').onclick = async () => {
      const q = fm.nome.value.trim();
      if (q.length < 3) { P.toast('Escreva o nome do bairro primeiro.'); return; }
      try { const r = await P.api('GET', '/admin/bairros/procurar?q=' + encodeURIComponent(q)); ponto = r; desenhar(true); P.toast('Achei! Confira e ajuste o ponto se precisar.'); } catch (e) { P.toast(e.message); }
    };
    f.querySelector('#fb-aqui').onclick = async () => { const p = P.posicaoRapida ? await P.posicaoRapida() : {}; if (p.lat == null) { P.toast('Não consegui a sua localização. Toque no mapa.'); return; } ponto = { lat: p.lat, lng: p.lng }; desenhar(true); };
    const tirar = f.querySelector('#fb-tirar'); if (tirar) tirar.onclick = async () => { try { await P.api('PUT', '/admin/bairros/item', { nome: b.nome, lat: null, lng: null, raio_m: fm.raio_m.value, apelidos: fm.apelidos.value }); P.toast('Ponto tirado.'); f.fechar(); } catch (e) { msg.className = 'msg erro'; msg.textContent = e.message; } };
    const apagar = f.querySelector('#fb-apagar'); if (apagar) apagar.onclick = async () => { if (!(await P.confirmar(`Apagar o bairro ${b.nome}? Clientes de lá continuam cadastrados.`, 'Apagar', true))) return; try { await P.api('DELETE', '/admin/bairros/item?nome=' + encodeURIComponent(b.nome)); P.toast('Bairro apagado.'); f.fechar(); } catch (e) { msg.className = 'msg erro'; msg.textContent = e.message; } };
    fm.onsubmit = async (ev) => {
      ev.preventDefault(); msg.className = 'msg'; msg.textContent = '';
      if (pode && !ponto) { msg.className = 'msg erro'; msg.textContent = 'Toque no mapa para marcar onde fica o bairro.'; return; }
      const dados = { raio_m: Number(fm.raio_m.value), apelidos: fm.apelidos.value, lat: ponto ? ponto.lat : null, lng: ponto ? ponto.lng : null };
      try {
        if (novo) { await P.api('POST', '/admin/bairros/novo', Object.assign(dados, { nome: fm.nome.value, zona: fm.zona.value, ativo: fm.ativo.checked })); P.toast(`${fm.nome.value.trim()} acrescentado ✅`); }
        else { await P.api('PUT', '/admin/bairros/item', Object.assign(dados, { nome: b.nome }, pode ? { novo_nome: fm.nome.value, zona: fm.zona.value } : {})); P.toast('Salvo ✅'); }
        f.fechar();
      } catch (e) { msg.className = 'msg erro'; msg.textContent = e.message; }
    };
  }

  // ------------------------------------------------ editar o site
  P.telas.site = async (el) => {
    const todo = await P.api('GET', '/admin/config'); const s = todo.site; const G = todo.geral;
    s.quem_somos = s.quem_somos || { valores: [] }; s.animacoes = s.animacoes || {}; s.dia = s.dia || { itens: [] }; s.numeros = s.numeros || {}; s.loja_chamada = s.loja_chamada || {};
    const TEMAS = [['classico', 'Clássico', '#FF8A3D', '#FFF7EC'], ['noite', 'Noite', '#FFB067', '#1E1611'], ['menta', 'Menta', '#2FA57A', '#F1FBF6'], ['lavanda', 'Lavanda', '#8E6CCF', '#F7F3FF'], ['oceano', 'Oceano', '#1E88C8', '#F0F8FD']];
    const anim = (k, n, d) => `<label class="interruptor" style="border-bottom:1px solid var(--linha)"><span><b>${n}</b><br><small class="sub">${d}</small></span><input type="checkbox" class="chave" data-anim="${k}" ${s.animacoes[k] !== false ? 'checked' : ''}></label>`;
    const campo = (cam, nome, tipo) => { const v = cam.split('.').reduce((o, k) => (o ? o[k] : ''), s); return tipo === 'area' ? `<label class="campo"><span>${nome}</span><textarea data-c="${cam}">${esc(v || '')}</textarea></label>` : `<label class="campo"><span>${nome}</span><input type="${tipo || 'text'}" data-c="${cam}" value="${esc(v || '')}"></label>`; };
    const foto = (cam, nome) => { const v = cam.split('.').reduce((o, k) => (o ? o[k] : null), s); return `<div class="campo"><span>${nome}</span><div style="display:flex;gap:10px;align-items:center"><div class="ava" style="width:72px;height:72px;border-radius:14px" data-fprev="${cam}">${v ? `<img src="${P.img(v)}" alt="">` : '🖼️'}</div><label class="bt peq claro" style="position:relative">Trocar<input type="file" accept="image/*" data-foto="${cam}" style="position:absolute;inset:0;opacity:0"></label>${v ? `<button type="button" class="bt peq perigo" data-tirar-foto="${cam}">Tirar</button>` : ''}</div><small>Sem foto, o site usa o desenho do cão/gato.</small></div>`; };
    const sec = (k, n) => `<label class="interruptor" style="border-bottom:1px solid var(--linha)"><span>${n}</span><input type="checkbox" class="chave" data-sec="${k}" ${s.secoes[k] !== false ? 'checked' : ''}></label>`;
    el.innerHTML = `<div class="titulo-tela"><h2>Editar o site</h2>${P.site_url() ? `<a class="bt peq claro" href="${esc(P.site_url())}" target="_blank" rel="noopener">Ver o site</a>` : ''}</div>
      <div class="cartao grade"><h2>Marca (canto de cima do site)</h2><p class="sub" style="margin:-6px 0 0">Sem logo enviada, o site usa o desenho animado escolhido abaixo (o padrão é o cão e a gata com coraçãozinho). Com logo enviada, ela entra com animação.</p>${campo('marca.nome', 'Nome da marca')}${campo('marca.slogan', 'Frase curta (embaixo do nome)')}${foto('marca.logo', 'Logo (opcional)')}
        <div class="grade g2"><label class="campo"><span>Desenho da logo (quando não tem imagem)</span><select id="estilo-logo">${[['dupla', 'Cão e gata com coração (nova)'], ['toca', 'Toca: cão + gato (antiga)'], ['patinha', 'Patinha'], ['inicial', 'Inicial do nome']].map(([k, n]) => `<option value="${k}" ${(s.marca.estilo_logo || 'dupla') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="campo"><span>Animação da logo</span><select id="anim-logo">${[['orelhas', 'Mexendo: cabecinhas, piscada e coração'], ['pulo', 'Pulinho'], ['brilho', 'Brilho no nome'], ['nenhuma', 'Sem animação']].map(([k, n]) => `<option value="${k}" ${(s.marca.animacao_logo || (s.marca.logo_animada === false ? 'nenhuma' : 'orelhas')) === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
        <div class="prev-logo" id="prev-logo" aria-live="polite"></div><p class="sub" style="margin:0">Pode trocar o nome quando quiser: muda no site inteiro na hora. O QR code não muda, porque ele leva ao endereço do site, não ao nome.</p>
        <div class="grade g2">${[['cor_principal', 'Cor principal'], ['cor_escura', 'Cor escura (textos)'], ['cor_fundo', 'Cor de fundo'], ['cor_destaque', 'Cor de destaque']].map(([k, n]) => `<label class="campo"><span>${n}</span><input type="color" data-c="marca.${k}" value="${esc(s.marca[k])}"></label>`).join('')}</div></div>
      <div class="cartao grade" id="sec-aparencia"><h2>🎨 Aparência do site</h2><p class="sub" style="margin:-6px 0 0">O tema muda as cores do site inteiro. O cliente também pode escolher o dele (se você deixar).</p>
        <div class="temas-esc">${TEMAS.map(([k, n, c1, c2]) => `<label class="tema-esc"><input type="radio" name="tema_padrao" value="${k}" ${(G.tema_padrao || 'classico') === k ? 'checked' : ''}><span class="amostra" style="background:${c2}"><i style="background:${c1}"></i><i style="background:${c1};opacity:.45"></i></span><b>${n}</b></label>`).join('')}</div>
        <div class="campo"><span>Temas que o cliente pode escolher</span><div class="chips">${TEMAS.map(([k, n]) => `<label class="chip"><input type="checkbox" data-tema-lib="${k}" ${(G.temas_liberados || []).includes(k) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
        <div class="grade g2"><label class="campo"><span>Menu da área do cliente</span><select id="layout-padrao"><option value="topo" ${G.layout_padrao !== 'lateral' ? 'selected' : ''}>Abas em cima</option><option value="lateral" ${G.layout_padrao === 'lateral' ? 'selected' : ''}>Menu na lateral</option></select></label></div>
          <label class="interruptor"><span><b>Cliente escolhe tema e menu</b><br><small class="sub">Aparece o botão 🎨 no site.</small></span><input type="checkbox" class="chave" id="cli-escolhe" ${G.cliente_escolhe_aparencia !== false ? 'checked' : ''}></label></div>
      <div class="cartao grade"><h2>✨ Animações</h2><label class="campo"><span>Intensidade</span><select data-anim-nivel><option value="completa" ${s.animacoes.nivel !== 'suave' && s.animacoes.nivel !== 'nenhuma' ? 'selected' : ''}>Completa (bichos mexendo, confete, trilha de patinhas)</option><option value="suave" ${s.animacoes.nivel === 'suave' ? 'selected' : ''}>Suave (mais devagar e discreta)</option><option value="nenhuma" ${s.animacoes.nivel === 'nenhuma' ? 'selected' : ''}>Nenhuma (site parado)</option></select></label>
        ${anim('mascotes', 'Cão e gato animados', 'Rabo abanando e piscadas na abertura.')}${anim('trilha', 'Trilha de patinhas', 'Patinhas que aparecem andando.')}${anim('faixa', 'Faixa que corre', 'As frases que passam na faixa.')}${anim('confete', 'Confete nas conquistas', 'Ao contratar, pagar ou ganhar patinhas.')}${anim('cartoes', 'Cartões flutuando', 'Os avisos "chegou" e "relatório" na abertura.')}</div>
      <div class="cartao grade"><h2>Abertura</h2>${campo('inicio.selo', 'Selo')}${campo('inicio.titulo', 'Título')}${campo('inicio.titulo2', 'Segunda linha (itálico)')}${campo('inicio.texto', 'Texto', 'area')}${campo('inicio.botao', 'Botão principal')}${campo('inicio.botao2', 'Segundo botão')}${foto('inicio.foto', 'Foto grande (no lugar dos desenhos)')}</div>
      <div class="cartao grade"><h2>✨ Letreiro do topo</h2><p class="sub" style="margin:-6px 0 0">A faixa escura que corre bem no alto do site, acima da logo. Bom para promoções e avisos.</p>
        <label class="interruptor"><span><b>Mostrar o letreiro</b></span><input type="checkbox" class="chave" id="letreiro-on" ${(s.letreiro || {}).ativo !== false ? 'checked' : ''}></label>
        <label class="campo"><span>Uma mensagem por linha (pode usar emoji)</span><textarea data-lista="letreiro" style="min-height:110px">${esc(((s.letreiro || {}).itens || []).join('\n'))}</textarea></label></div>
      <div class="cartao grade"><h2>Faixa que corre (meio da página)</h2><label class="campo"><span>Uma frase por linha</span><textarea data-lista="faixa">${esc((s.faixa || []).join('\n'))}</textarea></label></div>
      <div class="cartao grade"><h2>💛 Quem somos (página)</h2><p class="sub" style="margin:-6px 0 0">Página própria no site com a foto de vocês dois, a história e quem cuida de cada bicho (as bios vêm de Equipe).</p>
        ${foto('quem_somos.foto', 'Foto do casal')}${campo('quem_somos.titulo', 'Título')}${campo('quem_somos.subtitulo', 'Subtítulo')}${campo('quem_somos.frase_destaque', 'Frase em destaque')}${campo('quem_somos.historia', 'Nossa história (deixe uma linha em branco entre os parágrafos)', 'area')}
        <h3 style="margin:6px 0 0">Valores</h3>${[0, 1, 2].map((i) => `<div class="grade g3">${campo(`quem_somos.valores.${i}.icone`, 'Ícone')}${campo(`quem_somos.valores.${i}.titulo`, 'Valor ' + (i + 1))}${campo(`quem_somos.valores.${i}.texto`, 'Explicação')}</div>`).join('')}</div>
      <div class="cartao grade"><h2>💬 Frases bonitas</h2><label class="campo"><span>Uma frase por linha. No site elas aparecem grandes e vão trocando sozinhas.</span><textarea data-lista="frases" style="min-height:120px">${esc((s.frases || []).join('\n'))}</textarea></label></div>
      <div class="cartao grade"><h2>Quem cuida</h2>${campo('casal.titulo', 'Título')}${campo('casal.texto', 'Texto', 'area')}${foto('casal.foto', 'Foto (se a equipe não tiver fotos)')}<small class="sub">As fotos e nomes da equipe vêm de Equipe (quem está ativo).</small></div>
      <div class="cartao grade"><h2>Como funciona</h2>${campo('passos.titulo', 'Título')}${campo('passos.subtitulo', 'Subtítulo')}${(s.passos.itens || []).map((_, i) => `<div class="grade g2">${campo(`passos.itens.${i}.titulo`, 'Passo ' + (i + 1))}${campo(`passos.itens.${i}.texto`, 'Explicação')}</div>`).join('')}</div>
      <div class="cartao grade"><h2>Gatos</h2>${campo('gatos.selo', 'Selo')}${campo('gatos.titulo', 'Título')}${campo('gatos.texto', 'Texto', 'area')}${foto('gatos.foto', 'Foto')}</div>
      <div class="cartao grade"><h2>Cães</h2>${campo('caes.selo', 'Selo')}${campo('caes.titulo', 'Título')}${campo('caes.texto', 'Texto', 'area')}${foto('caes.foto', 'Foto')}</div>
      <div class="cartao grade"><h2>Acompanhe pelo celular</h2>${campo('acompanhe.selo', 'Selo')}${campo('acompanhe.titulo', 'Título')}${campo('acompanhe.subtitulo', 'Subtítulo')}${(s.acompanhe.itens || []).map((_, i) => `<div class="grade g2">${campo(`acompanhe.itens.${i}.titulo`, 'Item ' + (i + 1))}${campo(`acompanhe.itens.${i}.texto`, 'Explicação')}</div>`).join('')}</div>
      <div class="cartao grade"><h2>Como é uma visita (linha do tempo)</h2>${campo('dia.titulo', 'Título')}${campo('dia.subtitulo', 'Subtítulo')}${(s.dia.itens || []).map((_, i) => `<div class="grade g3">${campo(`dia.itens.${i}.hora`, 'Momento')}${campo(`dia.itens.${i}.titulo`, 'Título')}${campo(`dia.itens.${i}.texto`, 'Texto')}</div>`).join('')}</div>
      <div class="cartao grade"><h2>Números e lojinha (chamadas)</h2>${campo('numeros.titulo', 'Título dos números (aparece com 10+ visitas feitas)')}${campo('loja_chamada.titulo', 'Título da lojinha na página')}${campo('loja_chamada.texto', 'Texto da lojinha', 'area')}</div>
      <div class="cartao grade"><h2>Planos (chamada)</h2>${campo('planos_chamada.titulo', 'Título')}${campo('planos_chamada.texto', 'Texto', 'area')}<small class="sub">Os planos e preços ficam em Planos e preços. 💡 Nos textos do site, escreva <b>{diaria_cao}</b>, <b>{diaria_gato}</b>, <b>{extra_cao}</b>, <b>{extra_gato}</b> ou <b>{horas}</b>: o site mostra o valor de Preços e muda sozinho quando você altera.</small></div>
      <div class="cartao grade"><h2>Perguntas frequentes</h2><div id="faq">${(s.faq || []).map((q, i) => faqItem(q, i)).join('')}</div><button type="button" class="bt peq claro" id="faq-mais">+ Pergunta</button></div>
      <div class="cartao grade"><h2>Contato e rodapé</h2>${campo('contato.whatsapp', 'WhatsApp oficial da empresa (com DDD)', 'tel')}<p class="sub" style="margin:-4px 0 0">É o botão verde do site. Enquanto estiver vazio, o site usa o primeiro número da lista abaixo.</p>
        <div class="grade" id="numeros-zap"><b>Outros números de WhatsApp</b><p class="sub" style="margin:-4px 0 2px">Aparecem no site e na área do cliente, com o nome. Deixe vazio o que não usar.</p>${Array.from({ length: 6 }, (_, i) => { const n = ((s.contato || {}).numeros || [])[i] || {}; return `<div class="linha-num" style="display:grid;grid-template-columns:1fr 1.3fr;gap:8px"><input type="text" data-num-nome="${i}" maxlength="30" placeholder="Nome (ex.: TuTu)" value="${esc(n.nome || '')}" aria-label="Nome do número ${i + 1}"><input type="tel" data-num-tel="${i}" maxlength="20" placeholder="(11) 90000-0000" value="${esc(n.numero || '')}" aria-label="WhatsApp ${i + 1}"></div>`; }).join('')}</div>
        ${campo('contato.telefone', 'Telefone fixo (opcional)', 'tel')}${campo('contato.horario', 'Horário de atendimento (ex.: Todos os dias, das 8h às 20h)')}${campo('contato.instagram', 'Instagram (@ ou link)')}${campo('contato.tiktok', 'TikTok (@ ou link)')}<p class="sub" style="margin:-4px 0 0">Os botões do Instagram e do TikTok aparecem no site assim que você preencher. Deixe vazio para esconder.</p>${campo('contato.email', 'E-mail', 'email')}${campo('contato.cidade', 'Cidade')}${campo('contato.rodape', 'Frase do rodapé')}${campo('depoimentos_titulo', 'Título das avaliações')}</div>
      <div class="cartao"><h2>Mostrar no site</h2>${sec('quem_somos', 'Página Quem somos')}${sec('frases', 'Frases bonitas')}${sec('numeros', 'Números (visitas, fotos, avaliações)')}${sec('dia', 'Como é uma visita')}${sec('loja', 'Vitrine da lojinha na página (se a lojinha estiver ligada)')}${sec('casal', 'Quem cuida')}${sec('passos', 'Como funciona')}${sec('especies', 'Gatos e cães')}${sec('acompanhe', 'Acompanhe pelo celular')}${sec('planos', 'Planos')}${sec('conta_pets', 'Conversa dos pets: quanto sai cada hora (com os valores de Preços)')}${sec('depoimentos', 'Avaliações (as que você publicar)')}${sec('faq', 'Perguntas frequentes')}</div>
      <div class="cartao grade"><h2>Termos e privacidade</h2><textarea data-c="termos" style="min-height:160px">${esc(s.termos || '')}</textarea></div>
      <div style="position:sticky;bottom:calc(var(--base) + 10px);margin-top:12px;z-index:5"><div class="msg" id="st-msg"></div><button class="bt laranja cheio" id="salvar-site">Salvar o site</button></div>`;
    function faqItem(q, i) { return `<div class="grade" data-faq="${i}" style="border-bottom:1px solid var(--linha);padding-bottom:10px"><input type="text" data-fq="pergunta" value="${esc(q.pergunta)}" placeholder="Pergunta"><textarea data-fq="resposta" placeholder="Resposta">${esc(q.resposta)}</textarea><button type="button" class="bt peq perigo" data-tirar-faq>Tirar</button></div>`; }
    const porV = (cam, v) => { const ks = cam.split('.'); let o = s; ks.slice(0, -1).forEach((k, i) => { if (o[k] == null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[k]; }); o[ks[ks.length - 1]] = v; };
    const prevLogo = () => { const pv = $('#prev-logo'); if (!pv) return; const e = $('#estilo-logo').value; const an = $('#anim-logo').value;
      pv.innerHTML = e === 'dupla' && window.LogoDupla ? `${window.LogoDupla({ classe: an === 'orelhas' ? 'mexe' : '' })}<small>Assim fica no canto de cima do site</small>` : ''; };
    $('#estilo-logo').onchange = prevLogo; $('#anim-logo').onchange = prevLogo; prevLogo();
    $('#faq-mais').onclick = () => $('#faq').insertAdjacentHTML('beforeend', faqItem({ pergunta: '', resposta: '' }, Date.now()));
    el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-tirar-faq]'); if (b) b.parentNode.remove(); const t = ev.target.closest('[data-tirar-foto]'); if (t) { porV(t.dataset.tirarFoto, null); el.querySelector(`[data-fprev="${t.dataset.tirarFoto}"]`).innerHTML = '🖼️'; t.remove(); } });
    el.addEventListener('change', async (ev) => { const i = ev.target; if (!i.dataset.foto) return; const cam = i.dataset.foto; try { P.toast('Enviando foto…'); const id = await P.enviarFoto(i.files[0], { dono_tipo: 'site', tipo: 'site' }); porV(cam, id); el.querySelector(`[data-fprev="${cam}"]`).innerHTML = `<img src="${P.img(id)}" alt="">`; P.toast('Foto pronta. Toque em Salvar o site.'); } catch (e) { P.toast(e.message); } i.value = ''; });
    $('#salvar-site').onclick = async () => {
      P.$$('[data-c]', el).forEach((i) => porV(i.dataset.c, i.value));
      s.contato = s.contato || {}; s.contato.numeros = P.$$('[data-num-tel]', el).map((i) => ({ nome: (el.querySelector(`[data-num-nome="${i.dataset.numTel}"]`) || {}).value || '', numero: i.value.trim() })).filter((n) => n.numero.replace(/\D/g, '').length >= 10).map((n) => ({ nome: n.nome.trim().slice(0, 30), numero: n.numero.slice(0, 20) })); s.faixa = $('[data-lista=faixa]').value.split('\n').map((x) => x.trim()).filter(Boolean);
      s.letreiro = { ativo: $('#letreiro-on').checked, itens: $('[data-lista=letreiro]').value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12) }; s.marca.estilo_logo = $('#estilo-logo').value; s.marca.animacao_logo = $('#anim-logo').value; s.marca.logo_animada = s.marca.animacao_logo !== 'nenhuma'; s.frases = $('[data-lista=frases]').value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20);
      s.animacoes = { nivel: $('[data-anim-nivel]').value }; P.$$('[data-anim]', el).forEach((i) => { s.animacoes[i.dataset.anim] = i.checked; });
      s.quem_somos.valores = (s.quem_somos.valores || []).filter((x) => x && (x.titulo || x.texto));
      s.faq = P.$$('[data-faq]', el).map((d) => ({ pergunta: d.querySelector('[data-fq=pergunta]').value.trim(), resposta: d.querySelector('[data-fq=resposta]').value.trim() })).filter((q) => q.pergunta);
      P.$$('[data-sec]', el).forEach((i) => { s.secoes[i.dataset.sec] = i.checked; });
      const tema = (el.querySelector('[name=tema_padrao]:checked') || {}).value || 'classico'; const lib = P.$$('[data-tema-lib]', el).filter((i) => i.checked).map((i) => i.dataset.temaLib); if (!lib.includes(tema)) lib.unshift(tema);
      try { await P.api('PUT', '/admin/config/site', s); await P.api('PUT', '/admin/config/geral', Object.assign({}, G, { tema_padrao: tema, temas_liberados: lib, layout_padrao: $('#layout-padrao').value, cliente_escolhe_aparencia: $('#cli-escolhe').checked })); msg($('#st-msg'), 'Site salvo! Já está no ar. ✅', true); P.toast('Site salvo! ✅'); if (s.marca.nome) P.marca = s.marca.nome; } catch (e) { msg($('#st-msg'), e.message); }
    };
  };
  P.telas.site.titulo = 'Editar o site';

  // ------------------------------------------------ equipe
  P.telas.equipe = async (el) => {
    const l = await P.api('GET', '/admin/equipe?todos=1'); const dono = P.eu && P.eu.papel === 'dono';
    el.innerHTML = `<div class="titulo-tela"><h2>Equipe</h2>${dono ? '<button class="bt peq laranja" id="nova-pessoa">+ Pessoa</button>' : ''}</div>
      <div class="cartao lista" style="padding:4px 12px">${l.map((e) => `<button class="item" data-pessoa="${e.id}" ${e.ativo ? '' : 'style="opacity:.85"'}><span style="position:relative">${P.ava(e.nome, e.foto)}<i style="position:absolute;right:-2px;bottom:-2px;width:16px;height:16px;border-radius:50%;background:${esc(e.cor)};border:2px solid #fff"></i></span>
        <span class="meio"><b>${esc(e.nome)}${e.id === P.eu.id ? ' (você)' : ''}</b><small>${e.papel === 'dono' ? 'Administrador' : e.papel === 'freelancer' ? 'Freelancer' : 'Cuidador'} · ${{ caes: 'cães', gatos: 'gatos', ambos: 'cães e gatos' }[e.especialidade]} · ${esc(e.email)}</small></span>${e.em_servico ? '<span class="etq ok">Em serviço</span>' : ''}${e.ativo ? '' : '<span class="etq bloqueado">Bloqueado</span>'}</button>`).join('')}</div>
      <p class="sub">A cor de cada pessoa aparece na agenda e no mapa. Quem está ativo aparece no site em "Quem cuida" e na página "Quem somos", com foto, frase e a bio de cães e/ou gatos. Dica: TuTu = "Cães e gatos"; Carina = "Gatos".</p>`;
    el.onclick = (ev) => { const b = ev.target.closest('[data-pessoa]'); if (b) editarPessoa(l.find((e) => String(e.id) === b.dataset.pessoa), () => P.telas.equipe(el)); if (ev.target.closest('#nova-pessoa')) novaPessoa(() => P.telas.equipe(el)); };
  };
  function formPessoa(e, novo) {
    const dono = P.eu.papel === 'dono'; const eu = e.id === P.eu.id;
    return `<form class="grade" id="fe">${novo ? '' : `<div style="display:flex;gap:12px;align-items:center"><div id="fe-foto">${P.ava(e.nome, e.foto)}</div><label class="bt peq claro" style="position:relative">${P.ICO.camera} Foto<input type="file" accept="image/*" id="fe-arq" style="position:absolute;inset:0;opacity:0"></label></div>`}
      <div class="grade g2"><label class="campo"><span>Nome</span><input type="text" name="nome" value="${esc(e.nome || '')}" required></label><label class="campo"><span>E-mail (login)</span><input type="email" name="email" value="${esc(e.email || '')}" ${dono ? '' : 'readonly'} required></label>
        <label class="campo"><span>WhatsApp</span><input type="tel" name="telefone" value="${esc(e.telefone || '')}"></label><label class="campo"><span>Cuida de</span><select name="especialidade">${[['caes', 'Cães'], ['gatos', 'Gatos'], ['ambos', 'Cães e gatos']].map(([k, n]) => `<option value="${k}" ${e.especialidade === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="campo"><span>Cor</span><input type="color" name="cor" value="${esc(e.cor || '#8E7CC3')}"></label>${dono && !eu ? `<label class="campo"><span>Acesso</span><select name="papel"><option value="cuidador" ${e.papel === 'cuidador' ? 'selected' : ''}>Equipe (vê tudo)</option><option value="freelancer" ${e.papel === 'freelancer' ? 'selected' : ''}>Freelancer (só ponto, agenda e diário dele)</option><option value="dono" ${e.papel === 'dono' ? 'selected' : ''}>Administrador</option></select></label>` : ''}</div>
      <div class="cartao" style="background:var(--creme2, #FFF1DF);margin:0"><h3 style="margin:0 0 4px">Aparece no site (Quem somos)</h3><p class="sub" style="margin:0 0 8px">Quem pede só cão vê a bio de cães; só gato, a de gatos.</p>
        <label class="campo"><span>Frase sua</span><input type="text" name="frase" maxlength="160" value="${esc(e.frase || '')}" placeholder="Ex.: Cada gato tem o seu tempo."></label>
        <label class="campo"><span>Sobre você (geral)</span><textarea name="bio">${esc(e.bio || '')}</textarea></label>
        <label class="campo" data-bio="caes"><span>🐶 Com os cães</span><textarea name="bio_caes" placeholder="Como você cuida dos cães, passeios, experiência…">${esc(e.bio_caes || '')}</textarea></label>
        <label class="campo" data-bio="gatos"><span>🐱 Com os gatos</span><textarea name="bio_gatos" placeholder="Como você cuida dos gatos, gatos tímidos, remédios…">${esc(e.bio_gatos || '')}</textarea></label></div>
      ${dono && !eu && !novo ? `<label class="interruptor"><span><b>Pode entrar no painel</b></span><input type="checkbox" class="chave" name="ativo" ${e.ativo ? 'checked' : ''}></label>` : ''}
      <div class="msg" id="fe-msg"></div><button class="bt laranja cheio">${novo ? 'Cadastrar e gerar senha' : 'Salvar'}</button></form>`;
  }
  function bioPorEspecie(f) { const sel = f.querySelector('[name=especialidade]'); const at = () => { const v = sel.value; f.querySelector('[data-bio=caes]').classList.toggle('escondido', v === 'gatos'); f.querySelector('[data-bio=gatos]').classList.toggle('escondido', v === 'caes'); }; sel.addEventListener('change', at); at(); }
  function novaPessoa(depois) {
    const f = P.folha('Nova pessoa na equipe', formPessoa({ especialidade: 'ambos', cor: '#8E7CC3' }, true), { aoFechar: depois }); bioPorEspecie(f);
    f.querySelector('#fe').onsubmit = async (ev) => { ev.preventDefault(); const c = Object.fromEntries(new FormData(ev.target).entries()); try { const r = await P.api('POST', '/admin/equipe', c); f.fechar(); setTimeout(() => P.mostrarSenha({ senha: r.senha, login: c.email, nome: c.nome, telefone: c.telefone }, 'Senha do painel'), 350); } catch (e) { msg(f.querySelector('#fe-msg'), e.message); } };
  }
  function editarPessoa(e, depois) {
    let foto = e.foto;
    const f = P.folha(e.nome, formPessoa(e, false) + (P.eu.papel === 'dono' && e.id !== P.eu.id ? `<div class="cartao" style="margin-top:12px"><h3>Senha do painel</h3><div class="linha-bts">${e.senha_provisoria ? '<button class="bt claro" id="ver">Ver</button>' : ''}<button class="bt" id="gerar">Gerar nova</button><button class="bt claro" id="definir">Escolher</button></div></div>` : ''), { aoFechar: depois });
    bioPorEspecie(f); const arq = f.querySelector('#fe-arq'); if (arq) arq.onchange = async (ev) => { try { foto = await P.enviarFoto(ev.target.files[0], { dono_tipo: 'equipe', dono_id: e.id, tipo: 'equipe' }); f.querySelector('#fe-foto').innerHTML = P.ava(e.nome, foto); } catch (er) { P.toast(er.message); } };
    f.querySelector('#fe').onsubmit = async (ev) => { ev.preventDefault(); const c = Object.fromEntries(new FormData(ev.target).entries()); c.foto = foto; if (ev.target.ativo) c.ativo = ev.target.ativo.checked;
      try { await P.api('PUT', '/admin/equipe/' + e.id, c); if (e.id === P.eu.id) P.eu = await P.api('GET', '/admin/eu'); P.toast('Salvo!'); f.fechar(); } catch (er) { msg(f.querySelector('#fe-msg'), er.message); } };
    if (f.querySelector('#gerar')) P.acoesSenha(f, 'equipe', Object.assign({ login: e.email }, e), null);
  }

  // ------------------------------------------------ senhas
  P.telas.senhas = async (el) => {
    const l = await P.api('GET', '/admin/senhas'); let q = '';
    el.innerHTML = `<div class="titulo-tela"><h2>Senhas e acessos</h2></div><div class="cartao" style="margin-bottom:12px"><p class="sub" style="margin:0">Aqui você <b>gera</b> ou <b>escolhe</b> uma senha nova para qualquer cliente${P.eu.papel === 'dono' ? ' ou pessoa da equipe' : ''}, e vê as senhas provisórias que você criou. A senha que a própria pessoa escolheu fica protegida e ninguém consegue ler — nem o sistema. Tudo fica na Auditoria.</p></div>
      <div class="busca">${P.ICO.lupa}<input type="search" id="bs" placeholder="Buscar nome ou login"></div><div class="cartao lista" style="padding:4px 12px" id="ls"></div>`;
    const desenhar = () => { $('#ls').innerHTML = l.filter((x) => !q || (x.nome + ' ' + (x.login || '')).toLowerCase().includes(q)).map((x, i) => `<button class="item" data-i="${l.indexOf(x)}">${P.ava(x.nome, x.foto, 'peq')}<span class="meio"><b>${esc(x.nome)}</b><small>${x.tipo === 'equipe' ? 'Equipe' : 'Cliente'} · ${esc(x.login || 'sem login')}</small></span>${x.provisoria ? '<span class="etq pendente">Provisória</span>' : ''}${x.status === 'bloqueado' ? '<span class="etq bloqueado">Bloqueado</span>' : ''}</button>`).join('') || P.vazio('Ninguém encontrado.'); };
    desenhar(); $('#bs').oninput = (ev) => { q = ev.target.value.trim().toLowerCase(); desenhar(); };
    $('#ls').onclick = (ev) => { const b = ev.target.closest('[data-i]'); if (!b) return; const x = l[b.dataset.i];
      const f = P.folha(x.nome, `<div class="cartao"><div class="dados"><div><span>Login</span><b>${esc(x.login || '—')}</b></div><div><span>Tipo</span><b>${x.tipo === 'equipe' ? 'Equipe (painel)' : 'Cliente (site)'}</b></div><div><span>Último acesso</span><b>${P.quando(x.ultimo_acesso) || '—'}</b></div><div><span>Senha</span><b>${x.provisoria ? 'Provisória (dá para ver)' : 'Escolhida pela pessoa'}</b></div></div>
        <div class="linha-bts" style="margin-top:14px">${x.provisoria ? '<button class="bt claro" id="ver">Ver a senha</button>' : ''}<button class="bt" id="gerar">Gerar nova</button><button class="bt claro" id="definir">Escolher</button></div></div>`, { aoFechar: () => P.telas.senhas(el) });
      P.acoesSenha(f, x.tipo, x, null); };
  };
  P.telas.senhas.titulo = 'Senhas';

  // ------------------------------------------------ avaliações, espera, auditoria
  P.telas.avaliacoes = async (el) => {
    const l = await P.api('GET', '/admin/avaliacoes'); const media = l.length ? (l.reduce((s, a) => s + a.nota, 0) / l.length).toFixed(1).replace('.', ',') : '—';
    el.innerHTML = `<div class="titulo-tela"><h2>Avaliações</h2><span class="etq ok">⭐ ${media} · ${l.length}</span></div><p class="sub" style="margin-top:-6px">Ligue "No site" para mostrar a avaliação na página (só o primeiro nome do cliente aparece).</p>
      ${l.length ? l.map((a) => `<div class="cartao"><div class="ficha-topo">${P.ava(a.cliente, a.cliente_foto, 'peq')}<div style="flex:1"><b>${esc(a.cliente)}</b><div style="color:#E0A21B;letter-spacing:2px">${'★'.repeat(a.nota)}${'☆'.repeat(5 - a.nota)}</div></div><label class="interruptor" style="padding:0;gap:6px"><small>No site</small><input type="checkbox" class="chave" data-av="${a.id}" ${a.publicar ? 'checked' : ''} ${a.texto ? '' : 'disabled'}></label></div>${a.texto ? `<p style="margin:10px 0 0">${esc(a.texto)}</p>` : '<p class="sub" style="margin:8px 0 0">Sem comentário.</p>'}<small class="sub">${P.quando(a.criado_em)}</small></div>`).join('') : P.vazio('As avaliações das visitas aparecem aqui.')}`;
    el.onchange = async (ev) => { const t = ev.target; if (!t.dataset.av) return; try { await P.api('PUT', '/admin/avaliacoes/' + t.dataset.av, { publicar: t.checked }); P.toast(t.checked ? 'Publicada no site ⭐' : 'Tirada do site'); P.contadores(); } catch (e) { t.checked = !t.checked; P.toast(e.message); } };
  };
  P.telas.espera = async (el) => {
    const l = await P.api('GET', '/admin/espera');
    el.innerHTML = `<div class="titulo-tela"><h2>Lista de espera</h2></div><p class="sub" style="margin-top:-6px">Gente de bairros que ainda não atendemos. Quando ligar o bairro, avise por WhatsApp.</p>
      ${l.length ? `<div class="cartao lista" style="padding:4px 12px">${l.map((x) => `<div class="item" style="cursor:default;${x.atendido ? 'opacity:.55' : ''}"><span class="meio"><b>${esc(x.nome || 'Sem nome')} · ${esc(x.bairro || x.cep || '')}</b><small>${esc([x.telefone, x.email].filter(Boolean).join(' · '))} · ${P.quando(x.criado_em)}</small></span>${x.telefone ? `<a class="bt peq verde" target="_blank" rel="noopener" href="${P.zap(x.telefone, `Olá${x.nome ? ', ' + x.nome.split(' ')[0] : ''}! Agora atendemos ${x.bairro || 'o seu bairro'}. 🐾`)}">Avisar</a>` : ''}<input type="checkbox" class="chave" data-esp="${x.id}" ${x.atendido ? 'checked' : ''} aria-label="Já atendido"></div>`).join('')}</div>` : P.vazio('Ninguém na lista.', true)}`;
    el.onchange = async (ev) => { const t = ev.target; if (!t.dataset.esp) return; try { await P.api('PUT', '/admin/espera/' + t.dataset.esp, { atendido: t.checked }); P.contadores(); P.telas.espera(el); } catch (e) { P.toast(e.message); } };
  };
  P.telas.espera.titulo = 'Lista de espera';
  P.telas.auditoria = async (el) => {
    let pg = 0, q = '';
    el.innerHTML = `<div class="titulo-tela"><h2>Auditoria</h2></div><p class="sub" style="margin-top:-6px">Tudo o que acontece no painel e no site fica registrado aqui e não pode ser apagado.</p><div class="busca">${P.ICO.lupa}<input type="search" id="ba" placeholder="Buscar (senha, pagamento, nome…)"></div><div class="cartao lista" style="padding:4px 12px" id="la"></div><button class="bt borda cheio" style="margin-top:10px" id="mais-a">Mais antigos</button>`;
    async function carregar(add) { const l = await P.api('GET', `/admin/auditoria?pagina=${pg}&busca=${encodeURIComponent(q)}`); const h = l.map((a) => `<div class="item" style="cursor:default"><span class="meio"><b style="white-space:normal">${esc(a.acao)}</b><small style="white-space:normal">${esc(a.quem || '')} · ${P.quando(a.criado_em)}${a.detalhe ? ' · ' + esc(a.detalhe) : ''}</small></span></div>`).join(''); $('#la').innerHTML = add ? $('#la').innerHTML + h : (h || P.vazio('Nada encontrado.')); $('#mais-a').classList.toggle('escondido', l.length < 100); }
    await carregar(); let tm; $('#ba').oninput = (ev) => { q = ev.target.value.trim(); pg = 0; clearTimeout(tm); tm = setTimeout(() => carregar(), 350); }; $('#mais-a').onclick = () => { pg++; carregar(true); };
  };

  // ------------------------------------------------ configurações
  P.telas.config = async (el) => {
    const cfg = await P.api('GET', '/admin/config'); const px = cfg.pix, g = cfg.geral, eu = P.eu;
    el.innerHTML = `<div class="titulo-tela"><h2>Configurações</h2></div>
      <form class="cartao grade" id="fpix"><h2>Pix para receber</h2><p class="sub" style="margin:-6px 0 0">Qualquer banco e qualquer chave. O QR Code e o "copia e cola" de cada cobrança saem daqui.</p>
        <div class="grade g2"><label class="campo"><span>Tipo da chave</span><select name="tipo"><option value="">Descobrir sozinho</option>${[['telefone', 'Celular'], ['email', 'E-mail'], ['cpf', 'CPF'], ['cnpj', 'CNPJ'], ['aleatoria', 'Aleatória']].map(([k, n]) => `<option value="${k}" ${px.tipo === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="campo"><span>Chave</span><input type="text" name="chave" value="${esc(px.chave || '')}"></label>
          <label class="campo"><span>Nome de quem recebe</span><input type="text" name="nome" value="${esc(px.nome || '')}" maxlength="25"></label><label class="campo"><span>Cidade</span><input type="text" name="cidade" value="${esc(px.cidade || '')}" maxlength="15"></label>
          <label class="campo"><span>Banco (aparece para o cliente)</span><input type="text" name="banco" value="${esc(px.banco || '')}"></label></div>
        <label class="campo"><span>Instruções</span><textarea name="instrucoes">${esc(px.instrucoes || '')}</textarea></label><div id="pix-teste"></div><div class="msg" id="pix-msg"></div><div class="linha-bts"><button class="bt laranja">Salvar Pix</button></div></form>
      <form class="cartao grade" id="fgeral"><h2>Site</h2><label class="interruptor"><span><b>Site em manutenção</b><br><small class="sub">Os clientes veem um aviso e não conseguem usar.</small></span><input type="checkbox" class="chave" name="manutencao" ${g.manutencao ? 'checked' : ''}></label>
        <label class="campo"><span>Mensagem da manutenção</span><input type="text" name="mensagem_manutencao" value="${esc(g.mensagem_manutencao || '')}"></label>
        <label class="interruptor"><span><b>Aceitando clientes novos</b><br><small class="sub">Desligado: ninguém cria conta nova (a lista de espera continua).</small></span><input type="checkbox" class="chave" name="aceitando_clientes" ${g.aceitando_clientes !== false ? 'checked' : ''}></label><div class="msg" id="g-msg"></div><button class="bt">Salvar</button></form>
      <div class="cartao grade" id="meu"><h2>Meu perfil</h2><p class="sub" style="margin:-6px 0 0">${esc(eu.nome)} · ${esc(eu.email)} · ${eu.papel === 'dono' ? 'Administrador' : 'Cuidador'}</p><div class="linha-bts"><button class="bt claro" id="editar-eu">Editar nome, foto e cor</button></div>
        <form class="grade g2" id="fsenha"><label class="campo"><span>Senha atual</span><input type="password" name="atual" autocomplete="current-password"></label><label class="campo"><span>Senha nova (8+)</span><input type="password" name="nova" autocomplete="new-password" minlength="8"></label><div class="msg" id="s-msg" style="grid-column:1/-1"></div><button class="bt" style="grid-column:1/-1">Trocar minha senha</button></form></div>
      <div class="cartao grade"><h2>Aparência do painel</h2><label class="interruptor"><span><b>🌙 Tema escuro</b><br><small class="sub">Melhor à noite e economiza bateria.</small></span><input type="checkbox" class="chave" id="tema-escuro" ${P.temaEscuro && P.temaEscuro() ? 'checked' : ''}></label>
        <label class="interruptor"><span><b>🐶🐱 Abertura animada</b><br><small class="sub">O cão e a gata se encontrando quando o app abre (2 segundos).</small></span><input type="checkbox" class="chave" id="abertura-on" ${(function () { try { return localStorage.getItem('pet_adm_abertura') !== '0'; } catch (e) { return true; } })() ? 'checked' : ''}></label>
        <button type="button" class="bt peq claro" id="ver-abertura">▶ Ver a abertura agora</button>
        <label class="interruptor"><span><b>Animações do painel</b><br><small class="sub">Números contando, entradas suaves.</small></span><input type="checkbox" class="chave" id="anim-painel" ${P.animPainel && P.animPainel() ? 'checked' : ''}></label></div>
      <div class="cartao grade"><h2>Aparelho</h2><p class="sub" style="margin:0">App versão ${esc(P.versao)} · servidor: ${esc(P.api_base())}</p><div class="linha-bts"><button class="bt claro" id="srv">Mudar endereço do servidor</button><button class="bt perigo" data-sair>Sair deste aparelho</button></div></div>`;
    $('#fpix').onsubmit = async (ev) => { ev.preventDefault(); try { const r = await P.api('PUT', '/admin/config/pix', Object.fromEntries(new FormData(ev.target).entries())); ev.target.chave.value = r.chave; ev.target.tipo.value = r.tipo; msg($('#pix-msg'), `Pix salvo ✅ (chave ${r.tipo}: ${r.chave}). Teste: crie uma cobrança de R$ 0,01 e pague no seu banco.`, true); } catch (e) { msg($('#pix-msg'), e.message); } };
    $('#fgeral').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target; try { await P.api('PUT', '/admin/config/geral', Object.assign({}, g, { manutencao: f.manutencao.checked, mensagem_manutencao: f.mensagem_manutencao.value, aceitando_clientes: f.aceitando_clientes.checked })); msg($('#g-msg'), 'Salvo ✅', true); } catch (e) { msg($('#g-msg'), e.message); } };
    $('#fsenha').onsubmit = async (ev) => { ev.preventDefault(); try { const r = await P.api('PUT', '/admin/senha', Object.fromEntries(new FormData(ev.target).entries())); P.token = r.token; try { localStorage.setItem('pet_adm_token', r.token); } catch (e) {} msg($('#s-msg'), 'Senha trocada ✅', true); ev.target.reset(); } catch (e) { msg($('#s-msg'), e.message); } };
    $('#editar-eu').onclick = () => editarPessoa(P.eu, () => P.telas.config(el));
    $('#abertura-on').onchange = (ev) => { try { localStorage.setItem('pet_adm_abertura', ev.target.checked ? '1' : '0'); } catch (e) {} P.toast(ev.target.checked ? 'Abertura ligada 🐶🐱' : 'Abertura desligada'); };
    $('#ver-abertura').onclick = () => { try { sessionStorage.removeItem('pet_abertura_vista'); localStorage.setItem('pet_adm_abertura', '1'); } catch (e) {} const sc = document.createElement('script'); sc.src = 'abertura.js?' + Date.now(); document.body.appendChild(sc); };
    $('#tema-escuro').onchange = (ev) => P.mudarTema(ev.target.checked); $('#anim-painel').onchange = (ev) => P.mudarAnim(ev.target.checked);
    $('#srv').onclick = () => { const v = prompt('Endereço do servidor (termina em /api):', P.api_base()); if (v) { try { localStorage.setItem('pet_api', v.trim().replace(/\/+$/, '')); } catch (e) {} P.toast('Endereço salvo.'); P.rotear(); } };
  };
  P.telas.config.titulo = 'Configurações';
})();
