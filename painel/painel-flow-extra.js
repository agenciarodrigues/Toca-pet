// (v5.8.22) 📺 FLOW no painel: 📊 Saúde · 💬 Recuperar · 🔄 Troca de app · 📲 Guias dos apps · 🛠️ Manutenção
(function () {
  const P = window.P; if (!P) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const dBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const brl = (n) => 'R$ ' + Number(n || 0).toFixed(2).replace('.', ',');
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const ini = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  const md = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const SIT = { vencido: ['🔴', 'Vencidos', 'ver'], vence: ['🟡', 'Vencem em 7 dias', 'am'], ativo: ['🟢', 'Ativos', 'ok'], sem: ['⚪', 'Sem vencimento', 'cin'] };
  P.flowExtra = {};

  // ================================================================ 📊 SAÚDE
  let fSit = '', fBusca = '';
  // (v5.8.27) 🎯 TESTES PARA FECHAR: quem recebeu o teste grátis (que sai do seu painel oficial) e ainda não virou cliente.
  //  Quando o teste acaba, aparece aqui com a mensagem pronta para chamar no WhatsApp. Sem API: você só toca e manda.
  P.flowExtra.testes = async function (box) {
    box.innerHTML = '<p class="sub">Carregando…</p>'; const r = await P.api('GET', '/admin/flow/testes-fechar');
    const linha = (t) => `<div class="cartao fx-teste ${t.acabou ? 'acabou' : ''}"><div class="fx-t-topo"><b>${esc(t.nome || 'Sem nome')}</b><small>${t.app ? esc(t.app) + ' · ' : ''}teste liberado ${esc(t.liberado_ha)}</small></div>
      <div class="fx-t-st">${t.virou ? '✅ Virou cliente' : t.acabou ? `⏰ O teste acabou ${esc(t.acabou_ha)}` : `⏳ Ainda no teste (acaba em ${esc(t.falta)})`}${t.chamado_em ? ` · 💬 chamado ${esc(t.chamado_ha)}` : ''}</div>
      ${t.virou ? '' : `<div class="linha-bts"><a class="bt verde peq" target="_blank" rel="noopener" href="${P.zap(t.whatsapp, t.mensagem)}" data-fxc="${t.id}">💬 Chamar no WhatsApp</a><button type="button" class="bt claro peq" data-fxok="${t.id}">✔ Já resolvi</button></div>`}</div>`;
    const ab = r.testes.filter((t) => !t.virou && !t.resolvido);
    box.innerHTML = `<div class="cartao"><h2>🎯 Testes para fechar</h2><p class="sub">Quem pediu teste grátis nos últimos ${r.dias} dias. O teste sai do seu painel oficial; aqui você acompanha e chama na hora certa (quando o teste acaba). ${r.convertidos ? `<b>${r.convertidos} já virou cliente</b> 🎉` : ''}</p>
      <label class="campo"><span>Mensagem (use {nome}, {site} e {preco})</span><textarea id="fx-tm" rows="4">${esc(r.modelo)}</textarea></label><button type="button" class="bt claro peq" id="fx-tms">Salvar mensagem</button></div>
      ${ab.length ? ab.map(linha).join('') : P.vazio('Nenhum teste esperando resposta. 🎉')}
      ${r.testes.filter((t) => t.virou).length ? `<details class="cartao"><summary>✅ Viraram clientes (${r.testes.filter((t) => t.virou).length})</summary>${r.testes.filter((t) => t.virou).map(linha).join('')}</details>` : ''}`;
    box.onclick = async (ev) => {
      const c = ev.target.closest('[data-fxc]'); if (c) { P.api('POST', `/admin/flow/testes/${c.dataset.fxc}/chamado`, {}).catch(() => {}); return; }
      const k = ev.target.closest('[data-fxok]'); if (k) { await P.api('POST', `/admin/flow/testes/${k.dataset.fxok}/chamado`, { resolvido: true }); P.flowExtra.testes(box); return; }
      if (ev.target.closest('#fx-tms')) { try { await P.api('PUT', '/admin/flow/testes/modelo', { modelo: box.querySelector('#fx-tm').value }); P.toast('✅ Mensagem salva'); P.flowExtra.testes(box); } catch (e) { P.toast(e.message); } } };
  };
  P.flowExtra.saude = async function (box) {
    box.innerHTML = P.carregando();
    const d = await P.api('GET', '/admin/flow/saude'); const k = d.contagem;
    const max = Math.max(1, ...d.meses.map((m) => m.valor)); const W = 340, H = 150, base = 122, passo = W / d.meses.length;
    const barras = d.meses.map((m, i) => { const x = i * passo + passo / 2; const hh = (m.valor / max) * 100; const mm = Number(m.mes.slice(5)) - 1;
      return `<g><title>${MES[mm]}: ${brl(m.valor)}</title><rect x="${x - 14}" y="${base - hh}" width="28" height="${Math.max(hh, 1)}" rx="6" fill="url(#fxg)"></rect><text x="${x}" y="${base + 16}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">${MES[mm]}</text></g>`; }).join('');
    const pmes = new Date(d.mes_proximo + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });
    const desenharLista = () => { const q = fBusca.toLowerCase(); const l = d.clientes.filter((c) => (!fSit || c.situacao === fSit) && (!q || `${c.nome} ${c.usuario || ''} ${c.whatsapp || ''}`.toLowerCase().includes(q)));
      box.querySelector('#fx-l').innerHTML = l.length ? l.slice(0, 300).map((c) => { const [ic, , cls] = SIT[c.situacao];
        const t = c.dias == null ? 'sem vencimento' : c.dias < 0 ? `venceu há ${-c.dias} dia${c.dias === -1 ? '' : 's'}` : c.dias === 0 ? 'vence hoje' : `vence em ${c.dias} dia${c.dias === 1 ? '' : 's'} (${dBR(c.vencimento)})`;
        return `<a class="fx-cli s-${cls}" href="#/flow/clientes/${c.id}"><span class="fx-ava">${esc(ini(c.nome))}<i></i></span><span class="fx-t"><b>${esc(c.nome)}</b><small>${esc(c.usuario || 'sem usuário')} · ${t}</small></span><span class="fx-v">${brl(c.mensal)}<small>/mês</small></span></a>`; }).join('') : '<div class="fl-vazio">Ninguém aqui.</div>'; };
    box.innerHTML = `${d.manutencao ? '<a class="fl-alerta" href="#/flow/manutencao">🛠️ <b>O aviso de manutenção está LIGADO.</b> Toque para desligar quando voltar.</a>' : ''}
      <section class="fx-hero"><div><small>📊 Saúde do Flow</small><h2>${k.ativo + k.vence} ativos <span>de ${d.total}</span></h2><p>${brl(d.recebido_mes)} neste mês · ${d.renovacoes_mes} renovação${d.renovacoes_mes === 1 ? '' : 'ões'}${d.recebido_mes_passado ? ` · mês passado ${brl(d.recebido_mes_passado)}` : ''}</p></div>
        <div class="fx-prev"><small>Previsão para ${esc(pmes)}</small><b>${brl(d.previsao_proximo)}</b><span>${d.vencem_proximo} cliente${d.vencem_proximo === 1 ? '' : 's'} vencendo</span></div></section>
      <div class="fl-kpis">${Object.entries(SIT).map(([s, [ic, nm, cls]]) => `<button type="button" class="${cls} ${fSit === s ? 'fx-on' : ''}" data-fs="${s}"><i>${ic}</i><b>${k[s] || 0}</b><span>${nm}</span></button>`).join('')}
        ${d.pendentes.renov ? `<a href="#/flow/" class="am"><i>📥</i><b>${d.pendentes.renov}</b><span>Renovações para confirmar</span></a>` : ''}${d.pendentes.trocas ? `<a href="#/flow/trocas"><i>🔄</i><b>${d.pendentes.trocas}</b><span>Trocas de app</span></a>` : ''}</div>
      <section class="fl-bloco fx-graf"><h3 class="fl-h" style="margin-top:6px">💰 Recebido por mês</h3><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Recebido por mês" style="width:100%;max-width:560px;display:block;margin:0 auto;color:var(--fz-tx)"><defs><linearGradient id="fxg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B57BFF"></stop><stop offset="1" stop-color="#6A3BFF"></stop></linearGradient></defs><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="currentColor" opacity=".15"></line>${barras}</svg>
        <details class="fin-tabela"><summary>Ver em tabela</summary><table><tbody>${d.meses.map((m) => `<tr><td>${MES[Number(m.mes.slice(5)) - 1]}/${m.mes.slice(0, 4)}</td><td>${brl(m.valor)}</td></tr>`).join('')}</tbody></table></details></section>
      <section class="fl-bloco"><h3 class="fl-h">👥 Clientes ${fSit ? '· ' + SIT[fSit][1] : ''}</h3><div class="busca" style="margin-bottom:10px">${P.ICO.lupa}<input type="search" id="fx-b" placeholder="Nome, usuário ou WhatsApp" value="${esc(fBusca)}"></div><div class="fx-lista" id="fx-l"></div></section>`;
    desenharLista();
    box.querySelector('#fx-b').oninput = (e) => { fBusca = e.target.value.trim(); desenharLista(); };
    box.onclick = (ev) => { const b = ev.target.closest('[data-fs]'); if (b) { fSit = fSit === b.dataset.fs ? '' : b.dataset.fs; P.flowExtra.saude(box); } };
  };

  // ================================================================ 💬 RECUPERAR QUEM VENCEU
  P.flowExtra.recuperar = async function (box) {
    box.innerHTML = P.carregando();
    const d = await P.api('GET', '/admin/flow/recuperar');
    const por = {}; d.clientes.forEach((c) => (por[c.grupo] = por[c.grupo] || []).push(c));
    box.innerHTML = `<section class="fx-hero rec"><div><small>💬 Recuperar clientes</small><h2>${d.clientes.length} venceram <span>e não renovaram</span></h2><p>Um toque abre o WhatsApp com a mensagem pronta. Fica marcado em quem você já mandou, para não repetir.</p></div></section>
      ${Object.entries(d.grupos).map(([g, nm]) => (por[g] || []).length ? `<section class="fl-bloco"><h3 class="fl-h">${esc(nm)} <small>${por[g].length}</small></h3><div class="fx-lista">${por[g].map((c) => `<div class="fx-cli s-${c.recuperar_em ? 'cin' : 'ver'}"><span class="fx-ava">${esc(ini(c.nome))}<i></i></span><span class="fx-t"><b>${esc(c.nome)}</b><small>${esc(c.usuario || '')} · venceu ${dBR(c.vencimento)} (${c.atraso} dia${c.atraso === 1 ? '' : 's'})</small>${c.recuperar_em ? `<small class="fx-ok">✓ mensagem enviada ${dBR(String(c.recuperar_em).slice(0, 10))}${c.recuperar_n > 1 ? ` · ${c.recuperar_n}x` : ''}</small>` : ''}</span>${c.zap ? `<a class="bt peq verde" target="_blank" rel="noopener" href="${esc(c.zap)}?text=${encodeURIComponent(c.mensagem)}" data-rec="${c.id}">💬 ${c.recuperar_em ? 'De novo' : 'Mandar'}</a>` : '<small class="sub">sem WhatsApp</small>'}</div>`).join('')}</div></section>` : '').join('') || '<div class="fl-vazio">Ninguém vencido nos últimos 120 dias. 🎉</div>'}
      <details class="fl-bloco fx-modelo"><summary><b>✏️ Mudar a mensagem</b></summary><p class="sub">Use {nome}, {marca}, {vencimento} e {link}. Se quiser oferecer algo (ex.: "volta hoje e ganha 5 dias"), escreva aqui.</p><textarea id="fx-tpl" rows="5" style="width:100%">${esc(d.modelo)}</textarea><button type="button" class="bt laranja" id="fx-tpl-s" style="margin-top:8px">Salvar a mensagem</button></details>`;
    box.onclick = async (ev) => {
      const a = ev.target.closest('[data-rec]'); if (a) { P.api('POST', `/admin/flow/clientes/${a.dataset.rec}/recuperar`).then(() => setTimeout(() => P.flowExtra.recuperar(box), 1500)).catch(() => {}); return; }
      if (ev.target.closest('#fx-tpl-s')) { try { await P.api('PUT', '/admin/flow/recuperar/modelo', { modelo: box.querySelector('#fx-tpl').value }); P.toast('✅ Mensagem salva'); P.flowExtra.recuperar(box); } catch (e) { P.toast(e.message); } }
    };
  };

  // ================================================================ 🔄 TROCA DE APLICATIVO
  P.flowExtra.trocas = async function (box) {
    box.innerHTML = P.carregando(); const l = await P.api('GET', '/admin/flow/trocas');
    box.innerHTML = `<section class="fx-hero"><div><small>🔄 Troca de aplicativo</small><h2>${l.filter((x) => x.status === 'pendente').length} esperando</h2><p>O cliente pediu pelo app para assistir em outro aplicativo. Chame no WhatsApp, ajude a configurar e marque como feita: o app dele passa a mostrar o passo a passo do novo aplicativo.</p></div></section>
      <div class="fx-lista">${l.length ? l.map((x) => { const msg = `Olá, ${String(x.nome).split(' ')[0]}! Recebi o seu pedido para usar o ${x.dados.para}. Vamos configurar juntos? 📺`;
        return `<div class="fx-cli ${x.status === 'pendente' ? 's-am' : 's-ok'}"><span class="fx-ava">${esc(ini(x.nome))}<i></i></span><span class="fx-t"><b>${esc(x.nome)}</b><small>de <b>${esc(x.dados.de || '—')}</b> para <b>${esc(x.dados.para || '—')}</b>${x.dados.aparelho ? ' · ' + esc(x.dados.aparelho) : ''}</small>${x.dados.obs ? `<small>“${esc(x.dados.obs)}”</small>` : ''}<small>${x.status === 'pendente' ? '⏳ pedido em ' + dBR(String(x.criado_em).slice(0, 10)) : '✅ feito'}</small></span>
          <span class="fx-bts">${x.whatsapp ? `<a class="bt peq verde" target="_blank" rel="noopener" href="https://wa.me/55${String(x.whatsapp).replace(/\D/g, '').slice(-11)}?text=${encodeURIComponent(msg)}">💬</a>` : ''}${x.status === 'pendente' ? `<button type="button" class="bt peq laranja" data-tf="${x.id}">Feito ✓</button>` : ''}</span></div>`; }).join('') : '<div class="fl-vazio">Nenhum pedido de troca ainda.</div>'}</div>`;
    box.onclick = async (ev) => { const b = ev.target.closest('[data-tf]'); if (!b) return; b.disabled = true; try { await P.api('POST', `/admin/flow/trocas/${b.dataset.tf}/feita`, {}); P.toast('✅ Troca marcada. O cliente foi avisado.'); P.flowExtra.trocas(box); } catch (e) { b.disabled = false; P.toast(e.message); } };
  };

  // ================================================================ 📲 GUIAS DOS APLICATIVOS
  P.flowExtra.guias = async function (box) {
    box.innerHTML = P.carregando(); const d = await P.api('GET', '/admin/flow/guias');
    const logo = (g) => (g.logo ? `<img src="${esc(P.img(g.logo))}" alt="">` : `<span>${esc(ini(g.nome))}</span>`);
    box.innerHTML = `<section class="fx-hero"><div><small>📲 Guias dos aplicativos</small><h2>Passo a passo de cada app</h2><p>Quem marca um aplicativo no cadastro vê o guia dele na tela inicial do app da Flow: logo, link para baixar e os passos. Já vem um modelo pronto: ajuste do seu jeito.</p></div></section>
      <div class="fx-guias">${d.guias.map((g, i) => `<button type="button" class="fx-guia" data-gi="${i}" style="--c:${esc(g.cor)}"><span class="fx-glogo">${logo(g)}</span><b>${esc(g.nome)}</b><small>${g.passos.length} passo${g.passos.length === 1 ? '' : 's'}${g.editado ? ' · editado' : ' · modelo'}</small></button>`).join('')}</div>
      <p class="sub">A lista de aplicativos fica em 🎨 Aparência e preços.</p>`;
    box.onclick = (ev) => { const b = ev.target.closest('[data-gi]'); if (b) editar(d.guias[Number(b.dataset.gi)], () => P.flowExtra.guias(box)); };
  };
  function editar(g, depois) {
    let logoId = g.logo;
    const f = P.folha(`📲 ${g.nome}`, `<form class="grade" id="gf">
      <div class="fx-gprev" id="gp"></div>
      <div class="grade g2"><label class="campo"><span>Logo do aplicativo</span><input type="file" accept="image/*" id="g-logo"><small class="sub">Uma imagem quadrada (PNG/JPG).</small></label><label class="campo"><span>Cor</span><input type="color" id="g-cor" value="${esc(g.cor)}"></label></div>
      <div class="grade g2"><label class="campo"><span>Link para baixar (opcional)</span><input type="url" id="g-link" value="${esc(g.link)}" placeholder="https://…"></label><label class="campo"><span>Texto do botão</span><input id="g-lr" maxlength="40" value="${esc(g.link_rotulo)}" placeholder="Baixar o aplicativo"></label></div>
      <label class="campo"><span>Vídeo explicando (opcional, link do YouTube)</span><input type="url" id="g-vid" value="${esc(g.video)}" placeholder="https://youtube.com/…"></label>
      <label class="campo"><span>Passo a passo (um por linha · **texto** fica em negrito)</span><textarea id="g-passos" rows="8">${esc(g.passos.join('\n'))}</textarea></label>
      <label class="campo"><span>Dica no final (opcional)</span><input id="g-dica" maxlength="300" value="${esc(g.dica)}" placeholder="Ex.: se travar, desligue a TV da tomada por 1 minuto."></label>
      <div class="msg" id="g-msg"></div><button class="bt laranja cheio">Salvar o guia</button>${g.editado ? '<button type="button" class="bt claro cheio" id="g-rest" style="margin-top:8px">Voltar ao modelo pronto</button>' : ''}</form>`, { aoFechar: depois });
    const $ = (x) => f.querySelector(x);
    const prev = () => { const passos = $('#g-passos').value.split('\n').map((x) => x.trim()).filter(Boolean);
      $('#gp').innerHTML = `<small class="sub">Como o cliente vê:</small><div class="fx-gcard" style="--c:${esc($('#g-cor').value)}"><div class="fx-gtopo"><span class="fx-glogo">${logoId ? `<img src="${esc(P.img(logoId))}" alt="">` : `<span>${esc(ini(g.nome))}</span>`}</span><div><b>${esc(g.nome)}</b><small>Como assistir na sua TV</small></div></div><ol>${passos.map((p) => `<li>${md(p)}</li>`).join('')}</ol>${$('#g-link').value ? `<span class="fx-gbt">${esc($('#g-lr').value || 'Baixar o aplicativo')} ›</span>` : ''}${$('#g-dica').value ? `<p class="fx-gdica">💡 ${esc($('#g-dica').value)}</p>` : ''}</div>`; };
    prev(); $('#gf').oninput = prev;
    $('#g-logo').onchange = async (ev) => { const file = ev.target.files[0]; if (!file) return; const m = $('#g-msg'); m.className = 'msg'; m.textContent = 'Enviando o logo…';
      try { const dataUrl = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); }); const r = await P.api('POST', '/admin/arquivos', { dataUrl, dono_tipo: 'site', tipo: 'foto' }); logoId = r.id; m.textContent = ''; prev(); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
    const rest = $('#g-rest'); if (rest) rest.onclick = async () => { try { await P.api('PUT', `/admin/flow/guias/${encodeURIComponent(g.nome)}`, { restaurar: true }); P.toast('Voltou ao modelo'); f.fechar(); } catch (e) { P.toast(e.message); } };
    $('#gf').onsubmit = async (ev) => { ev.preventDefault(); const m = $('#g-msg');
      try { await P.api('PUT', `/admin/flow/guias/${encodeURIComponent(g.nome)}`, { logo: logoId, cor: $('#g-cor').value, link: $('#g-link').value, link_rotulo: $('#g-lr').value, video: $('#g-vid').value, dica: $('#g-dica').value, passos: $('#g-passos').value.split('\n').map((x) => x.trim()).filter(Boolean) });
        P.toast('✅ Guia salvo: o app dos clientes já mostra'); f.fechar(); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
  }

  // ================================================================ 🛠️ MANUTENÇÃO
  P.flowExtra.manutencao = async function (box) {
    box.innerHTML = P.carregando(); const cfgF = await P.api('GET', '/admin/flow/config'); const M = cfgF.manutencao || {};
    box.innerHTML = `<section class="fx-hero ${M.ativo ? 'manut-on' : ''}"><div><small>🛠️ Aviso de manutenção</small><h2>${M.ativo ? 'LIGADO agora' : 'Tudo funcionando'}</h2><p>${M.ativo ? 'Todo mundo que abre o app ou o site da Flow vê o aviso.' : 'Se o IPTV cair, ligue aqui: todos veem o aviso no app e no site, e você pode avisar no celular de quem ativou os avisos.'}</p></div></section>
      <form class="cartao grade fx-manut" id="mf">
        <label class="campo"><span>Título</span><input id="m-t" maxlength="80" value="${esc(M.titulo || '🛠️ Estamos em manutenção')}"></label>
        <label class="campo"><span>Mensagem</span><textarea id="m-x" rows="3" maxlength="300">${esc(M.texto || 'Os canais estão passando por manutenção. Já estamos resolvendo: volta em breve. Não precisa reinstalar nada.')}</textarea></label>
        <label class="campo"><span>Previsão de volta (opcional)</span><input id="m-p" maxlength="40" value="${esc(M.previsao || '')}" placeholder="Ex.: até as 20h"></label>
        <label class="interruptor"><span><b>🔔 Avisar no celular de todos os clientes</b><br><small class="sub">Só quem ativou os avisos no app recebe.</small></span><input type="checkbox" class="chave" id="m-av" checked></label>
        <div class="fx-mprev" id="mp"></div>
        <div class="msg" id="m-msg"></div>
        ${M.ativo ? '<button type="button" class="bt verde cheio" data-m="off">✅ Voltou! Desligar o aviso</button><button type="button" class="bt claro cheio" data-m="on">Atualizar o aviso</button>' : '<button type="button" class="bt perigo cheio" data-m="on">🛠️ Ligar o aviso de manutenção</button>'}</form>`;
    const $ = (x) => box.querySelector(x);
    const prev = () => { $('#mp').innerHTML = `<small class="sub">Como o cliente vê:</small><div class="fx-mfaixa"><b>${esc($('#m-t').value)}</b><span>${esc($('#m-x').value)}${$('#m-p').value ? ` <b>Previsão: ${esc($('#m-p').value)}.</b>` : ''}</span></div>`; };
    prev(); $('#mf').oninput = prev;
    box.onclick = async (ev) => { const b = ev.target.closest('[data-m]'); if (!b) return; const on = b.dataset.m === 'on';
      if (on && !M.ativo && !(await P.confirmar('Ligar o aviso de manutenção para todos os clientes da Flow?', 'Ligar o aviso'))) return;
      b.disabled = true; try { const r = await P.api('PUT', '/admin/flow/manutencao', { ativo: on, titulo: $('#m-t').value, texto: $('#m-x').value, previsao: $('#m-p').value, avisar: $('#m-av').checked });
        P.toast(on ? `🛠️ Aviso ligado${r.avisados ? ` · ${r.avisados} celular(es) avisado(s)` : ''}` : `✅ Aviso desligado${r.avisados ? ` · ${r.avisados} avisado(s)` : ''}`); P.flowExtra.manutencao(box); } catch (e) { b.disabled = false; $('#m-msg').className = 'msg erro'; $('#m-msg').textContent = e.message; } };
  };
})();
