// ======================================================================
// Painel v4.2 — 📸 Diário: toque no cliente, escolha o dia e o horário, suba fotos e vídeos e publique.
// O cliente vê na hora. Tudo se apaga sozinho depois de X dias (sem custo de armazenamento).
// ======================================================================
(function () {
  'use strict';
  const { esc } = P;
  const msg = (el, t, ok) => { if (!el) return; el.className = 'msg ' + (ok ? 'ok' : 'erro'); el.textContent = t; };
  const DSEM = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const diaTxt = (d) => { const x = new Date(d + 'T12:00:00Z'); return `${DSEM[x.getUTCDay()]}, ${d.slice(8)}/${d.slice(5, 7)}`; };
  const agoraHH = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const mb = (b) => (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const nome1 = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const diaLongo = (d) => { const x = new Date(d + 'T12:00:00Z'); return `${DSEM[x.getUTCDay()]}, ${x.getUTCDate()} de ${MESES[x.getUTCMonth()]}`; };
  const durTxt = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');

  // foto do celular → JPEG de até 1600 px (leve, ~200 KB)
  // (v5.8.19) mais à prova de celular: foto gigante (50/200 MP) é aberta já reduzida (não estoura a memória);
  // se o navegador não abrir a foto, manda a original (JPG/PNG/WEBP até 6 MB); HEIC sem suporte → explica o que fazer
  const desenhar = (fonte, w0, h0, max) => { const k = Math.min(1, max / Math.max(w0, h0)); const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(fonte, 0, 0, w, h); const d = c.toDataURL('image/jpeg', 0.8);
    c.width = 1; c.height = 1; if (!/^data:image\/jpeg;base64,./.test(d) || d.length < 200) throw new Error('vazio'); return { dataUrl: d, largura: w, altura: h }; };
  function porImagem(arquivo, max) {
    return new Promise((ok, falhou) => {
      const url = URL.createObjectURL(arquivo); const im = new Image(); const t = setTimeout(() => { URL.revokeObjectURL(url); falhou(new Error('demorou')); }, 25000);
      im.onload = () => { clearTimeout(t); try { const r = desenhar(im, im.naturalWidth, im.naturalHeight, max); URL.revokeObjectURL(url); ok(r); } catch (e) { URL.revokeObjectURL(url); falhou(e); } };
      im.onerror = () => { clearTimeout(t); URL.revokeObjectURL(url); falhou(new Error('não abriu')); }; im.src = url;
    });
  }
  async function porBitmap(arquivo, max) {
    if (!window.createImageBitmap) throw new Error('sem bitmap');
    let bm = await createImageBitmap(arquivo, { resizeWidth: max, resizeQuality: 'high', imageOrientation: 'from-image' });
    if (bm.height > bm.width) { bm.close && bm.close(); bm = await createImageBitmap(arquivo, { resizeHeight: max, resizeQuality: 'high', imageOrientation: 'from-image' }); }
    try { return desenhar(bm, bm.width, bm.height, max); } finally { bm.close && bm.close(); }
  }
  const lerOriginal = (arquivo) => new Promise((ok, falhou) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => falhou(new Error('não leu')); fr.readAsDataURL(arquivo); });
  // (v5.8.36) o TIPO de verdade vem dos primeiros bytes do arquivo (não do nome nem do que o celular diz): JPEG é JPEG
  async function tipoReal(arquivo) {
    try { const b = new Uint8Array(await arquivo.slice(0, 16).arrayBuffer()); const s = (i, n) => String.fromCharCode(...b.slice(i, i + n));
      if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'image/jpeg'; if (b[0] === 0x89 && s(1, 3) === 'PNG') return 'image/png';
      if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'image/webp'; if (s(0, 3) === 'GIF') return 'image/gif'; if (s(0, 4) === '%PDF') return 'application/pdf';
      if (s(4, 4) === 'ftyp') { const m = s(8, 4); if (/^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(m)) return 'image/heic'; if (/^avi[fs]$/.test(m)) return 'image/avif'; return 'video/mp4'; }
    } catch (e) { /* sem leitura: usa o que o celular disse */ }
    return String(arquivo.type || '').toLowerCase() || 'application/octet-stream';
  }
  async function reduzir(arquivo, max = 1600) {
    const real = await tipoReal(arquivo);
    const ordem = arquivo.size > 8 * 1048576 ? [porBitmap, porImagem] : [porImagem, porBitmap];
    for (const f of ordem) { try { return await f(arquivo, max); } catch (e) { /* tenta o outro jeito */ } }
    if (/^image\/(jpeg|png|webp)$/.test(real) && arquivo.size <= 6 * 1048576) { const d = await lerOriginal(arquivo); return { dataUrl: d.replace(/^data:[^;,]*/, 'data:' + real), largura: null, altura: null }; }   // manda a original com o tipo certo
    const e = new Error('Essa foto não abriu aqui. Vai como arquivo.'); e.comoArquivo = true; throw e;
  }
  // (v5.8.36) 📎 qualquer arquivo (PDF, foto que não abre, documento) vai como veio — até 25 MB
  function enviarArquivo(rid, arquivo, progresso) {
    return new Promise((ok, falhou) => {
      if (arquivo.size > 25 * 1048576) return falhou(new Error(`"${arquivo.name || 'arquivo'}" é grande demais (máximo 25 MB).`));
      const x = new XMLHttpRequest(); x.open('POST', P.api_base() + `/admin/diario/${rid}/arquivo`); x.setRequestHeader('X-Painel', P.VERSAO_PAINEL || ''); x.setRequestHeader('Authorization', 'Bearer ' + P.token);
      const t = String(arquivo.type || ''); x.setRequestHeader('Content-Type', !t || /json|x-www-form|multipart/.test(t) ? 'application/octet-stream' : t); x.setRequestHeader('X-Nome', encodeURIComponent(arquivo.name || 'arquivo')); x.timeout = 10 * 60000;
      x.upload.onprogress = (e) => { if (e.lengthComputable && progresso) progresso(e.loaded / e.total); };
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) { /* vazio */ } if (x.status >= 200 && x.status < 300) ok(j); else falhou(new Error(j.erro || 'O arquivo não subiu. Tente de novo.')); };
      x.onerror = () => falhou(new Error('A internet caiu no meio do envio. Tente de novo.')); x.ontimeout = () => falhou(new Error('O envio demorou demais. Tente de novo.'));
      x.send(arquivo);
    });
  }
  // (v5.8.36) um jeito só de mandar QUALQUER coisa para o diário: vídeo → vídeo; foto → foto leve (se não abrir, vai como arquivo); resto → arquivo
  async function enviarParaDiario(rid, arquivo, progresso) {
    const real = await tipoReal(arquivo); const nome = String(arquivo.name || '').toLowerCase();
    const ehVideo = /^video\//.test(real) || /^video\//.test(arquivo.type || '') || /\.(mp4|mov|m4v|3gp|webm|mkv)$/.test(nome);
    const ehFoto = /^image\//.test(real) || /^image\//.test(arquivo.type || '') || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/.test(nome);
    if (ehVideo && !/^image\//.test(real)) { if (arquivo.size > 150 * 1048576) throw new Error('Vídeo grande demais. Grave um vídeo mais curto.'); const x = await enviarVideo(rid, arquivo, progresso); return { id: x.id, tipo: 'video', status: x.status, arquivo_id: x.arquivo_id || null }; }
    if (ehFoto) { try { const rf = await reduzir(arquivo); const x = await P.api('POST', `/admin/diario/${rid}/foto`, rf); return { id: x.id, tipo: 'foto', status: 'pronto', arquivo_id: x.arquivo_id }; } catch (e) { /* não abriu ou o servidor recusou: vai como arquivo, do jeito que está */ } }
    const x = await enviarArquivo(rid, arquivo, progresso); return { id: x.id, tipo: 'arquivo', status: 'pronto', arquivo_id: x.arquivo_id, nome: x.nome, mime: x.mime };
  }
  const iconeArq = (m) => (/pdf/.test(m.mime || '') ? '📄' : /^image\//.test(m.mime || '') ? '🖼️' : /^video\//.test(m.mime || '') ? '🎬' : /^audio\//.test(m.mime || '') ? '🎵' : '📎');
  P.chipArquivo = (m) => `<a class="dm-arq" href="${P.img(m.arquivo_id)}" target="_blank" rel="noopener" title="Abrir ${esc(m.nome || 'arquivo')}"><b>${iconeArq(m)}</b><small>${esc(m.nome || 'arquivo')}</small></a>`;
  // vídeo vai direto (com barra de progresso); o servidor converte para 480p
  function enviarVideo(rid, arquivo, progresso) {
    return new Promise((ok, falhou) => {
      const x = new XMLHttpRequest(); x.open('POST', P.api_base() + `/admin/diario/${rid}/video`); x.setRequestHeader('X-Painel', P.VERSAO_PAINEL || ''); x.setRequestHeader('Authorization', 'Bearer ' + P.token);
      x.setRequestHeader('Content-Type', /^video\//.test(arquivo.type) ? arquivo.type : 'video/mp4'); x.timeout = 15 * 60000;
      x.upload.onprogress = (e) => { if (e.lengthComputable && progresso) progresso(e.loaded / e.total); };
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) { /* vazio */ } if (x.status >= 200 && x.status < 300) ok(j); else falhou(new Error(j.erro || 'O vídeo não subiu. Tente de novo.')); };
      x.onerror = () => falhou(new Error('A internet caiu no meio do envio. Tente de novo.')); x.ontimeout = () => falhou(new Error('O envio demorou demais. Tente um vídeo mais curto.'));
      x.send(arquivo);
    });
  }

  P.reduzirFoto = reduzir; P.enviarVideoDiario = enviarVideo; P.enviarParaDiario = enviarParaDiario; P.tipoReal = tipoReal;   // (v4.8) a tela da visita usa os mesmos
  P.telas.diario = async (el, partes) => {
    const $ = (x) => el.querySelector(x);
    if (partes && partes[0]) return telaCliente(el, Number(partes[0]));
    let busca = P.diarioBusca || '';
    const desenhar = async () => {
      const r = await P.api('GET', '/admin/diario/clientes' + (busca ? '?busca=' + encodeURIComponent(busca) : '')); if (!el.isConnected) return;
      const C = r.conf, E = r.espaco; const so = !!r.so_meus;
      // (v5.8.30) 📔 cada cliente é um CADERNO: o personagem do pet com a foto, quantas páginas, se tem visita hoje e rascunho
      const livro = (c) => { const pets = c.pets || []; const p0 = pets[0]; const hj = c.hoje || [];
        return `<a class="dc-livro ${hj.length ? 'tem-hoje' : ''}" href="#/diario/${c.id}"><span class="dc-lomb" aria-hidden="true"></span>
          <span class="dc-capa" aria-hidden="true">${p0 && P.petComFoto ? P.petComFoto(p0, 70) : P.ava(c.nome, c.foto)}</span>
          <span class="dc-inf"><small class="dc-de">Caderno de</small><b>${esc(pets.map((p) => p.nome).join(' e ') || nome1(c.nome))}</b>
            <small class="dc-cli">${esc(c.nome)}${c.bairro ? ' · ' + esc(c.bairro) : ''}</small>
            <span class="dc-etqs">${hj.length ? `<i class="dc-hoje">📌 hoje ${hj.map((h) => esc(P.horaDe(h))).join(' · ')}</i>` : ''}<i>📖 ${c.paginas || 0} página${c.paginas === 1 ? '' : 's'}</i>${c.rascunhos ? `<i class="dc-rasc">✏️ ${c.rascunhos} rascunho${c.rascunhos > 1 ? 's' : ''}</i>` : ''}${c.ultimo ? `<i>última ${P.dataBR(c.ultimo).slice(0, 5)}</i>` : so && c.ultima_visita ? `<i>visita ${P.dataBR(c.ultima_visita).slice(0, 5)}</i>` : ''}</span></span>
          <span class="dc-abrir" aria-hidden="true">›</span></a>`; };
      const hojeL = r.clientes.filter((c) => (c.hoje || []).length), resto = r.clientes.filter((c) => !(c.hoje || []).length);
      const secao = (t, l) => (l.length ? `<section class="dc-sec"><h3>${t}</h3><div class="dc-grade">${l.map(livro).join('')}</div></section>` : '');
      const ajustes = E ? (() => { const pct = Math.min(100, Math.round(E.mb / C.limite_mb * 100));
        return `<details class="cartao espaco-diario dc-ajustes"><summary><b>⚙️ Espaço e ajustes</b><span>${mb(E.bytes)} de ${C.limite_mb} MB</span></summary><div class="esp-barra"><i style="width:${pct}%;background:${pct > 85 ? 'var(--erro)' : pct > 60 ? '#E0A800' : 'var(--ok)'}"></i></div>
          <small class="sub">${E.fotos} foto${E.fotos === 1 ? '' : 's'} e ${E.videos} vídeo${E.videos === 1 ? '' : 's'}. Tudo se apaga sozinho depois de <b>${C.dias} dias</b>; se encher, os mais antigos saem primeiro. Custo zero.</small>
          <form class="grade g3" id="fdc" style="margin-top:8px"><label class="campo"><span>Guardar por (dias)</span><input type="number" min="1" max="90" name="dias" value="${C.dias}"></label>
            <label class="campo"><span>Limite de espaço (MB)</span><input type="number" min="50" max="400" step="10" name="limite_mb" value="${C.limite_mb}"></label><label class="campo"><span>Vídeo de até (segundos)</span><input type="number" min="5" max="60" name="video_max_s" value="${C.video_max_s}"></label>
            <button class="bt peq">Salvar</button><div class="msg" id="dc-msg"></div></form>${r.video ? '' : '<p class="msg erro">O conversor de vídeo não está no servidor: vídeos só até 15 MB.</p>'}</details>`; })() : '';
      el.innerHTML = `<div class="dc-topo"><div><h2>${so ? 'Meu diário' : 'Diário'}</h2><p class="sub">${so ? 'Só os clientes que você atende. Cada cliente é um caderno: abra e escreva a página da visita com fotos, vídeos e um recado.' : 'Cada cliente é um caderno. Abra, escreva a página da visita com fotos, vídeos e um recado. O cliente vê assim que você publica.'}</p></div><span class="dc-topo-arte" aria-hidden="true">📔</span></div>
        <label class="campo busca-cli"><span class="sr">Buscar cliente</span><input type="search" id="bdc" placeholder="🔍 Buscar cliente ou pet" value="${esc(busca)}"></label>
        ${r.clientes.length ? secao(so ? '📌 Hoje você vai em' : '📌 Hoje', hojeL) + secao(so ? 'Seus clientes' : 'Todos os clientes', resto) : P.vazio(so ? (busca ? 'Nenhum cliente seu com esse nome.' : 'Nenhum caderno ainda. Quando o Administrador colocar você numa escala, o caderno do cliente aparece aqui.') : 'Nenhum cliente encontrado.', true)}
        ${ajustes}`;
      $('#bdc').oninput = (ev) => { busca = P.diarioBusca = ev.target.value; clearTimeout(el._tb); el._tb = setTimeout(desenhar, 350); };
      if ($('#fdc')) $('#fdc').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target;
        try { const x = await P.api('PUT', '/admin/diario-config', { dias: f.dias.value, limite_mb: f.limite_mb.value, video_max_s: f.video_max_s.value }); P.toast('Salvo ✅' + (x.apagados ? ` (${x.apagados} registro${x.apagados > 1 ? 's' : ''} antigo${x.apagados > 1 ? 's' : ''} apagado${x.apagados > 1 ? 's' : ''})` : '')); desenhar(); }
        catch (e) { msg($('#dc-msg'), e.message); } };
    };
    await desenhar();
    if (busca) { const b = $('#bdc'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
  };
  P.telas.diario.titulo = 'Diário';

  async function telaCliente(el, id) {
    const $ = (x) => el.querySelector(x);
    let aberto = P.diarioAberto && P.diarioAberto.cli === id ? P.diarioAberto.rid : null; let enviando = 0; let pagSel = P.diarioAberto && P.diarioAberto.cli === id ? P.diarioAberto.dia || null : null;
    const desenhar = async () => {
      const r = await P.api('GET', '/admin/diario/cliente/' + id); if (!el.isConnected) return;
      const c = r.cliente; const hoje = P.hoje();
      const vis = r.visitas.filter((v) => v.data === hoje);
      const meu = (g) => !r.so_meus || Number(g.equipe_id) === Number(r.eu);   // (v5.8.30) no perfil: mexe só no que a própria pessoa escreveu
      // (v5.8.30) 📔 o caderno do cliente: uma PÁGINA por dia (com as visitas daquele dia dentro), navegando por páginas
      const dias = [...new Set(r.registros.map((g) => g.data))].sort().reverse();
      if (pagSel && !dias.includes(pagSel)) pagSel = null;
      if (!pagSel) pagSel = dias.includes(hoje) ? hoje : dias[0] || null;
      const idx = pagSel ? dias.indexOf(pagSel) : -1; const N = dias.length;
      const card = (g) => {
        const pub = g.status === 'publicado'; const proc = g.midias.some((m) => m.status === 'processando'); const eu = meu(g);
        const thumbs = g.midias.map((m) => `<div class="dia-m ${m.tipo} ${m.status}">${m.status === 'processando' ? '<span class="dm-proc"><i></i>Convertendo vídeo…</span>' : m.status === 'erro' ? '<span class="dm-proc erro">Vídeo com erro. Envie de novo.</span>'
          : m.tipo === 'arquivo' ? P.chipArquivo(m) : m.tipo === 'foto' ? `<img src="${P.img(m.arquivo_id)}" alt="" loading="lazy">` : `${m.capa_id ? `<img src="${P.img(m.capa_id)}" alt="" loading="lazy">` : '<span class="dm-proc">🎬</span>'}<span class="dm-play">▶ ${durTxt(m.duracao)}</span>`}
          ${eu ? `<button type="button" class="dm-x" data-tirar-m="${m.id}" aria-label="Tirar">✕</button>` : ''}</div>`).join('');
        return `<div class="dia-reg dp-ent ${pub ? 'pub' : 'rasc'}" data-reg="${g.id}" data-hora="${esc(g.hora || '')}">
          <div class="dr-topo"><span class="dp-hora">${g.hora ? esc(g.hora) : '—'}</span><span class="dp-por">${g.por ? '✍️ ' + esc(nome1(g.por)) : ''}</span>
            <span class="dp-fita ${pub ? 'pub' : 'rasc'}">${pub ? `✅ Publicado · fica até ${P.dataBR(String(g.expira_em).slice(0, 10)).slice(0, 5)}` : '📝 Rascunho · o cliente ainda não vê'}</span>
            ${eu ? `<button type="button" class="bt peq claro" data-editar="${g.id}">Editar</button>` : ''}</div>
          ${g.texto ? `<p class="dr-txt">${esc(g.texto)}</p>` : ''}
          ${thumbs || eu ? `<div class="dia-midias">${thumbs}${eu ? `<label class="dia-add">📷<span>Fotos</span><input type="file" accept="image/*" multiple data-fotos="${g.id}"></label><label class="dia-add">🎬<span>Vídeo</span><input type="file" accept="video/*" data-video="${g.id}"></label><label class="dia-add">📎<span>Arquivo / PDF</span><input type="file" multiple data-arqs="${g.id}"></label>` : ''}</div>` : ''}
          <div class="dr-prog" id="prog-${g.id}"></div>
          ${eu ? `<div class="linha-bts">${pub ? '<span class="sub">Fotos novas aparecem para o cliente na hora.</span>' : `<button type="button" class="bt verde" data-publicar="${g.id}" ${proc ? 'disabled' : ''}>${proc ? '⏳ Esperando o vídeo…' : '📤 Publicar para o cliente'}</button>`}
            <button type="button" class="bt peq perigo" data-apagar="${g.id}">Apagar</button></div>` : ''}</div>`;
      };
      const regsDia = pagSel ? r.registros.filter((g) => g.data === pagSel).sort((a, b) => String(a.hora || '').localeCompare(String(b.hora || ''))) : [];
      const folha = pagSel ? `<section class="dp-folha"><header class="dp-folha-cab"><small>Página ${N - idx} de ${N}</small><h3>${esc(diaLongo(pagSel))}</h3>${pagSel === hoje ? '<i class="dp-hj">hoje</i>' : ''}</header>
          ${regsDia.map(card).join('')}</section>
        <div class="dp-nav"><button type="button" class="bt claro peq" data-pag="1" ${idx < N - 1 ? '' : 'disabled'}>‹ Página anterior</button><button type="button" class="bt claro peq" data-pag="-1" ${idx > 0 ? '' : 'disabled'}>Próxima página ›</button></div>` : '';
      const indice = N > 1 ? `<div class="dp-indice" role="tablist" aria-label="Páginas do caderno">${dias.map((d) => { const x = new Date(d + 'T12:00:00Z'); const n = r.registros.filter((g) => g.data === d).length; const ra = r.registros.some((g) => g.data === d && g.status !== 'publicado');
          return `<button type="button" role="tab" class="dp-ix ${d === pagSel ? 'on' : ''} ${ra ? 'rasc' : ''}" data-dia-p="${d}" aria-selected="${d === pagSel}"><small>${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][x.getUTCDay()]}</small><b>${d.slice(8)}/${d.slice(5, 7)}</b><i>${n}</i></button>`; }).join('')}</div>` : '';
      const pets = r.pets || [];
      el.innerHTML = `<div class="dp-capa-cli"><div class="dp-capa-arte" aria-hidden="true">${pets.slice(0, 3).map((p) => (P.petComFoto ? P.petComFoto(p, 84) : '')).join('') || P.ava(c.nome, c.foto)}</div>
          <div class="dp-capa-txt"><small>Caderno de</small><h2>${esc(pets.map((p) => p.nome).join(' e ') || c.nome)}</h2><p>${esc(c.nome)}${c.bairro ? ' · ' + esc(c.bairro) : ''}</p>
            <span class="dp-capa-info">📖 ${N} página${N === 1 ? '' : 's'} · as fotos ficam ${r.conf.dias} dias</span></div>
          <a class="bt claro peq dp-voltar" href="#/diario">‹ Cadernos</a></div>
        ${r.pode_registrar ? `<form class="cartao grade dp-nova" id="fnovo"><h3 style="margin:0">✍️ Escrever uma página</h3><small class="sub" style="margin-top:-6px">Escolha a visita, escreva o recado e depois coloque as fotos e os vídeos.</small>
          ${vis.length ? `<div class="chips">${vis.map((v) => `<button type="button" class="chip" data-vis="${v.id}" data-h="${esc(P.horaDe(v.horario))}"><span>Visita de hoje · ${esc(P.horaDe(v.horario))}</span></button>`).join('')}</div>` : ''}
          <div class="grade g2"><label class="campo"><span>Dia</span><input type="date" name="data" value="${hoje}" max="${hoje}" required></label><label class="campo"><span>Horário</span><input type="time" name="hora" value="${vis.length ? esc(P.horaDe(vis[0].horario)) : agoraHH()}"></label></div>
          <input type="hidden" name="visita_id" value="${vis.length ? vis[0].id : ''}">
          <label class="campo"><span>Recado para o cliente (opcional)</span><textarea name="texto" maxlength="1500" placeholder="Ex.: Comeu tudo, brincou e tirou um cochilo no sofá 😺"></textarea></label>
          <div class="msg" id="novo-msg"></div><button class="bt laranja cheio">➕ Criar a página e escolher as fotos</button></form>` : '<p class="sub dp-so-ler">Você não tem visita recente com este cliente: o caderno fica só para ler.</p>'}
        ${indice}${folha || P.vazio('O caderno ainda está em branco. Escreva a primeira página acima.', true)}
        <p class="sub" style="text-align:center">Fotos e vídeos ficam ${r.conf.dias} dias e se apagam sozinhos. Vídeos de até ${r.conf.video_max_s} segundos (mais longos são cortados).</p>`;
      // registro recém-criado: já abre a escolha de fotos
      if (aberto) { const inp = el.querySelector(`[data-fotos="${aberto}"]`); aberto = null; P.diarioAberto = null; if (inp) { inp.closest('.dia-reg').scrollIntoView({ block: 'center' }); setTimeout(() => inp.click(), 300); } }
      return r;
    };
    const recarregar = () => { if (el.isConnected && !enviando) desenhar().catch(() => {}); };
    await desenhar();
    // vídeos convertendo: confere sozinho a cada 4 s
    const tm = setInterval(() => { if (!el.isConnected) return clearInterval(tm); if (el.querySelector('.dia-m.processando')) recarregar(); }, 4000);
    P.limparTela = () => clearInterval(tm);
    el.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      try {
        if (b.dataset.pag) { const ds = [...el.querySelectorAll('[data-dia-p]')].map((x) => x.dataset.diaP); const k = ds.indexOf(pagSel) + Number(b.dataset.pag); if (ds[k]) { pagSel = ds[k]; await desenhar(); el.querySelector('.dp-folha') && el.querySelector('.dp-folha').scrollIntoView({ block: 'start', behavior: 'smooth' }); } return; }
        if (b.dataset.diaP) { pagSel = b.dataset.diaP; await desenhar(); return; }
        if (b.dataset.vis) { const f = $('#fnovo'); f.hora.value = b.dataset.h; f.visita_id.value = b.dataset.vis; f.data.value = P.hoje(); P.toast('Horário da visita escolhido'); }
        if (b.dataset.tirarM) { if (!(await P.confirmar('Tirar esta foto/vídeo?', 'Tirar', true))) return; await P.api('DELETE', '/admin/diario/midia/' + b.dataset.tirarM); recarregar(); }
        if (b.dataset.publicar) { b.disabled = true; const x = await P.api('POST', `/admin/diario/${b.dataset.publicar}/publicar`); P.toast('Publicado! O cliente já está vendo 📸'); recarregar(); return x; }
        if (b.dataset.apagar) { if (!(await P.confirmar('Apagar este registro com todas as fotos e vídeos? O cliente deixa de ver.', 'Apagar', true))) return; await P.api('DELETE', '/admin/diario/' + b.dataset.apagar); P.toast('Apagado.'); recarregar(); }
        if (b.dataset.editar) editar(Number(b.dataset.editar));
      } catch (e) { b.disabled = false; P.toast(e.message); }
    });
    el.addEventListener('submit', async (ev) => {
      if (ev.target.id !== 'fnovo') return; ev.preventDefault(); const f = ev.target;
      try { const x = await P.api('POST', '/admin/diario', { cliente_id: id, data: f.data.value, hora: f.hora.value, texto: f.texto.value, visita_id: f.visita_id.value || null }); aberto = x.id; pagSel = f.data.value; P.diarioAberto = { cli: id, rid: x.id, dia: f.data.value }; await desenhar(); }
      catch (e) { msg($('#novo-msg'), e.message); }
    });
    el.addEventListener('change', async (ev) => {
      const t = ev.target; const rid = t.dataset.fotos || t.dataset.video || t.dataset.arqs; if (!rid || !t.files.length) return;
      const arqs = [...t.files]; t.value = ''; const prog = $('#prog-' + rid); enviando++;
      const linha = (txt, p) => { if (prog) prog.innerHTML = `<div class="pb"><i style="width:${Math.round(p * 100)}%"></i></div><small>${esc(txt)}</small>`; };
      let erros = 0;
      try {
        if (t.dataset.fotos || t.dataset.arqs) {   // (v5.8.36) foto que não abre vai como arquivo; PDF e qualquer outro tipo também
          for (let i = 0; i < arqs.length; i++) { linha(`Enviando ${i + 1} de ${arqs.length}…`, i / arqs.length);
            try { await enviarParaDiario(rid, arqs[i], (p) => linha(`Enviando ${i + 1} de ${arqs.length}… ${Math.round(p * 100)}%`, (i + p) / arqs.length)); } catch (e) { erros++; P.toast(e.message, 6000); } }
          linha(erros ? `${arqs.length - erros} de ${arqs.length} enviados` : 'Enviado ✅', 1);
        } else {
          const v = arqs[0]; if (v.size > 150 * 1048576) throw new Error('Vídeo grande demais. Grave um vídeo mais curto.');
          await enviarVideo(rid, v, (p) => linha(`Enviando vídeo… ${Math.round(p * 100)}%`, p)); linha('Vídeo enviado. Convertendo para ficar leve…', 1);
        }
      } catch (e) { P.toast(e.message); linha(e.message, 0); }
      finally { enviando--; setTimeout(recarregar, 400); }
    });
    function editar(rid) {
      const reg = el.querySelector(`[data-reg="${rid}"]`); const txt = reg ? (reg.querySelector('.dr-txt') || {}).textContent || '' : '';
      const f = P.folha('Editar registro', `<form class="grade" id="fed"><label class="campo"><span>Horário</span><input type="time" name="hora"></label>
        <label class="campo"><span>Recado</span><textarea name="texto" maxlength="1500">${esc(txt)}</textarea></label><div class="msg" id="ed-msg"></div><button class="bt laranja cheio">Salvar</button></form>`, { aoFechar: recarregar });
      const h = reg && reg.dataset.hora; if (h) f.querySelector('[name=hora]').value = h;
      f.querySelector('#fed').onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('PUT', '/admin/diario/' + rid, { hora: ev.target.hora.value, texto: ev.target.texto.value }); P.toast('Salvo ✅'); f.fechar(); } catch (e) { msg(f.querySelector('#ed-msg'), e.message); } };
    }
  }
})();
