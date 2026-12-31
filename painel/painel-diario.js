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
  async function reduzir(arquivo, max = 1600) {
    const tipo = String(arquivo.type || '').toLowerCase(); const nome = String(arquivo.name || '').toLowerCase();
    const heic = /hei[cf]/.test(tipo) || /\.(heic|heif)$/.test(nome);
    const ordem = arquivo.size > 8 * 1048576 ? [porBitmap, porImagem] : [porImagem, porBitmap];
    for (const f of ordem) { try { return await f(arquivo, max); } catch (e) { /* tenta o outro jeito */ } }
    if (!heic && /^image\/(jpeg|png|webp)$/.test(tipo) && arquivo.size <= 6 * 1048576) { const d = await lerOriginal(arquivo); return { dataUrl: d, largura: null, altura: null }; }
    throw new Error(heic ? 'Essa foto está no formato HEIC (alta eficiência) e este celular não abre ela aqui. Use o botão 📷 Tirar foto, ou na câmera do celular troque o formato da foto para JPEG ("Mais compatível").'
      : 'Essa foto não abriu. Tente tirar pelo botão 📷 Tirar foto.');
  }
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

  P.reduzirFoto = reduzir; P.enviarVideoDiario = enviarVideo;   // (v4.8) a tela da visita usa os mesmos
  P.telas.diario = async (el, partes) => {
    const $ = (x) => el.querySelector(x);
    if (partes && partes[0]) return telaCliente(el, Number(partes[0]));
    let busca = P.diarioBusca || '';
    const desenhar = async () => {
      const r = await P.api('GET', '/admin/diario/clientes' + (busca ? '?busca=' + encodeURIComponent(busca) : '')); if (!el.isConnected) return;
      const C = r.conf, E = r.espaco; const pct = Math.min(100, Math.round(E.mb / C.limite_mb * 100));
      const lista = r.clientes.map((c) => `<a class="item dia-cli" href="#/diario/${c.id}">${P.ava(c.nome, c.foto)}<span class="meio"><b>${esc(c.nome)}</b>
          <small>${(c.pets || []).map((p) => (p.especie === 'gato' ? '🐱 ' : '🐶 ') + esc(p.nome)).join(' · ') || 'sem pets'}${c.ultimo ? ' · último: ' + P.dataBR(c.ultimo).slice(0, 5) : ''}</small></span>
          ${(c.hoje || []).length ? `<span class="etq hoje">hoje ${c.hoje.map((h) => esc(P.horaDe(h))).join(', ')}</span>` : ''}${c.rascunhos ? `<span class="etq pendente">${c.rascunhos} rascunho${c.rascunhos > 1 ? 's' : ''}</span>` : ''}</a>`).join('');
      el.innerHTML = `<div class="titulo-tela"><h2>Diário</h2></div>
        <p class="sub" style="margin:-4px 0 12px">Toque no cliente para mandar as fotos e os vídeos do dia, como um ponto de presença. O cliente vê assim que você publica.</p>
        <div class="cartao espaco-diario"><div class="esp-topo"><b>Espaço usado</b><span>${mb(E.bytes)} de ${C.limite_mb} MB</span></div><div class="esp-barra"><i style="width:${pct}%;background:${pct > 85 ? 'var(--erro)' : pct > 60 ? '#E0A800' : 'var(--ok)'}"></i></div>
          <small class="sub">${E.fotos} foto${E.fotos === 1 ? '' : 's'} e ${E.videos} vídeo${E.videos === 1 ? '' : 's'}. Tudo se apaga sozinho depois de <b>${C.dias} dias</b>; se encher, os mais antigos saem primeiro. Custo zero.</small>
          <details class="esp-cfg"><summary>Ajustar</summary><form class="grade g3" id="fdc" style="margin-top:8px"><label class="campo"><span>Guardar por (dias)</span><input type="number" min="1" max="90" name="dias" value="${C.dias}"></label>
            <label class="campo"><span>Limite de espaço (MB)</span><input type="number" min="50" max="400" step="10" name="limite_mb" value="${C.limite_mb}"></label><label class="campo"><span>Vídeo de até (segundos)</span><input type="number" min="5" max="60" step="5" name="video_max_s" value="${C.video_max_s}"></label>
            <button class="bt peq">Salvar</button><div class="msg" id="dc-msg"></div></form></details>${r.video ? '' : '<p class="msg erro">O conversor de vídeo não está no servidor: vídeos só até 15 MB.</p>'}</div>
        <label class="campo busca-cli"><span class="sr">Buscar cliente</span><input type="search" id="bdc" placeholder="🔍 Buscar cliente" value="${esc(busca)}"></label>
        <div class="lista">${lista || P.vazio('Nenhum cliente encontrado.', true)}</div>`;
      $('#bdc').oninput = (ev) => { busca = P.diarioBusca = ev.target.value; clearTimeout(el._tb); el._tb = setTimeout(desenhar, 350); };
      $('#fdc').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target;
        try { const x = await P.api('PUT', '/admin/diario-config', { dias: f.dias.value, limite_mb: f.limite_mb.value, video_max_s: f.video_max_s.value }); P.toast('Salvo ✅' + (x.apagados ? ` (${x.apagados} registro${x.apagados > 1 ? 's' : ''} antigo${x.apagados > 1 ? 's' : ''} apagado${x.apagados > 1 ? 's' : ''})` : '')); desenhar(); }
        catch (e) { msg($('#dc-msg'), e.message); } };
    };
    await desenhar();
    if (busca) { const b = $('#bdc'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
  };
  P.telas.diario.titulo = 'Diário';

  async function telaCliente(el, id) {
    const $ = (x) => el.querySelector(x);
    let aberto = P.diarioAberto && P.diarioAberto.cli === id ? P.diarioAberto.rid : null; let enviando = 0;
    const desenhar = async () => {
      const r = await P.api('GET', '/admin/diario/cliente/' + id); if (!el.isConnected) return;
      const c = r.cliente; const hoje = P.hoje();
      const vis = r.visitas.filter((v) => v.data === hoje);
      const card = (g) => {
        const pub = g.status === 'publicado'; const proc = g.midias.some((m) => m.status === 'processando');
        const thumbs = g.midias.map((m) => `<div class="dia-m ${m.tipo} ${m.status}">${m.status === 'processando' ? '<span class="dm-proc"><i></i>Convertendo vídeo…</span>' : m.status === 'erro' ? '<span class="dm-proc erro">Vídeo com erro. Envie de novo.</span>'
          : m.tipo === 'foto' ? `<img src="${P.img(m.arquivo_id)}" alt="" loading="lazy">` : `${m.capa_id ? `<img src="${P.img(m.capa_id)}" alt="" loading="lazy">` : '<span class="dm-proc">🎬</span>'}<span class="dm-play">▶ ${durTxt(m.duracao)}</span>`}
          <button type="button" class="dm-x" data-tirar-m="${m.id}" aria-label="Tirar">✕</button></div>`).join('');
        return `<div class="cartao dia-reg ${pub ? 'pub' : 'rasc'}" data-reg="${g.id}">
          <div class="dr-topo"><div><b>${diaTxt(g.data)}${g.hora ? ' · ' + esc(g.hora) : ''}</b><small class="sub">${pub ? `✅ Publicado · some em ${P.dataBR(String(g.expira_em).slice(0, 10)).slice(0, 5)}` : '📝 Rascunho: o cliente ainda não vê'}${g.por ? ' · ' + esc(g.por.split(' ')[0]) : ''}</small></div>
            <button type="button" class="bt peq claro" data-editar="${g.id}">Editar</button></div>
          ${g.texto ? `<p class="dr-txt">${esc(g.texto)}</p>` : ''}
          <div class="dia-midias">${thumbs}<label class="dia-add">📷<span>Fotos</span><input type="file" accept="image/*" multiple data-fotos="${g.id}"></label><label class="dia-add">🎬<span>Vídeo</span><input type="file" accept="video/*" data-video="${g.id}"></label></div>
          <div class="dr-prog" id="prog-${g.id}"></div>
          <div class="linha-bts">${pub ? '<span class="sub">Fotos novas aparecem para o cliente na hora.</span>' : `<button type="button" class="bt verde" data-publicar="${g.id}" ${proc ? 'disabled' : ''}>${proc ? '⏳ Esperando o vídeo…' : '📤 Publicar para o cliente'}</button>`}
            <button type="button" class="bt peq perigo" data-apagar="${g.id}">Apagar</button></div></div>`;
      };
      el.innerHTML = `<div class="titulo-tela"><div class="ficha-topo" style="margin:0">${P.ava(c.nome, c.foto)}<div><h2 style="margin:0">${esc(c.nome)}</h2><small class="sub">${r.pets.map((p) => (p.especie === 'gato' ? '🐱 ' : '🐶 ') + esc(p.nome)).join(' · ')}</small></div></div></div>
        <form class="cartao grade" id="fnovo"><h3 style="margin:0">Novo registro de presença</h3>
          ${vis.length ? `<div class="chips">${vis.map((v) => `<button type="button" class="chip" data-vis="${v.id}" data-h="${esc(P.horaDe(v.horario))}"><span>Visita de hoje · ${esc(P.horaDe(v.horario))}</span></button>`).join('')}</div>` : ''}
          <div class="grade g2"><label class="campo"><span>Dia</span><input type="date" name="data" value="${hoje}" max="${hoje}" required></label><label class="campo"><span>Horário</span><input type="time" name="hora" value="${vis.length ? esc(P.horaDe(vis[0].horario)) : agoraHH()}"></label></div>
          <input type="hidden" name="visita_id" value="${vis.length ? vis[0].id : ''}">
          <label class="campo"><span>Recado para o cliente (opcional)</span><textarea name="texto" maxlength="1500" placeholder="Ex.: Comeu tudo, brincou e tirou um cochilo no sofá 😺"></textarea></label>
          <div class="msg" id="novo-msg"></div><button class="bt laranja cheio">➕ Criar registro e escolher fotos</button></form>
        ${r.registros.length ? r.registros.map(card).join('') : P.vazio('Nenhum registro ainda. Crie o primeiro acima.', true)}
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
        if (b.dataset.vis) { const f = $('#fnovo'); f.hora.value = b.dataset.h; f.visita_id.value = b.dataset.vis; f.data.value = P.hoje(); P.toast('Horário da visita escolhido'); }
        if (b.dataset.tirarM) { if (!(await P.confirmar('Tirar esta foto/vídeo?', 'Tirar', true))) return; await P.api('DELETE', '/admin/diario/midia/' + b.dataset.tirarM); recarregar(); }
        if (b.dataset.publicar) { b.disabled = true; const x = await P.api('POST', `/admin/diario/${b.dataset.publicar}/publicar`); P.toast('Publicado! O cliente já está vendo 📸'); recarregar(); return x; }
        if (b.dataset.apagar) { if (!(await P.confirmar('Apagar este registro com todas as fotos e vídeos? O cliente deixa de ver.', 'Apagar', true))) return; await P.api('DELETE', '/admin/diario/' + b.dataset.apagar); P.toast('Apagado.'); recarregar(); }
        if (b.dataset.editar) editar(Number(b.dataset.editar));
      } catch (e) { b.disabled = false; P.toast(e.message); }
    });
    el.addEventListener('submit', async (ev) => {
      if (ev.target.id !== 'fnovo') return; ev.preventDefault(); const f = ev.target;
      try { const x = await P.api('POST', '/admin/diario', { cliente_id: id, data: f.data.value, hora: f.hora.value, texto: f.texto.value, visita_id: f.visita_id.value || null }); aberto = x.id; P.diarioAberto = { cli: id, rid: x.id }; await desenhar(); }
      catch (e) { msg($('#novo-msg'), e.message); }
    });
    el.addEventListener('change', async (ev) => {
      const t = ev.target; const rid = t.dataset.fotos || t.dataset.video; if (!rid || !t.files.length) return;
      const arqs = [...t.files]; t.value = ''; const prog = $('#prog-' + rid); enviando++;
      const linha = (txt, p) => { if (prog) prog.innerHTML = `<div class="pb"><i style="width:${Math.round(p * 100)}%"></i></div><small>${esc(txt)}</small>`; };
      let erros = 0;
      try {
        if (t.dataset.fotos) {
          for (let i = 0; i < arqs.length; i++) { linha(`Enviando foto ${i + 1} de ${arqs.length}…`, i / arqs.length);
            try { const r = await reduzir(arqs[i]); await P.api('POST', `/admin/diario/${rid}/foto`, r); } catch (e) { erros++; P.toast(e.message); } }
          linha(erros ? `${arqs.length - erros} de ${arqs.length} fotos enviadas` : 'Fotos enviadas ✅', 1);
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
      const h = reg && /· (\d\d:\d\d)/.exec(reg.querySelector('.dr-topo b').textContent); if (h) f.querySelector('[name=hora]').value = h[1];
      f.querySelector('#fed').onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('PUT', '/admin/diario/' + rid, { hora: ev.target.hora.value, texto: ev.target.texto.value }); P.toast('Salvo ✅'); f.fechar(); } catch (e) { msg(f.querySelector('#ed-msg'), e.message); } };
    }
  }
})();
