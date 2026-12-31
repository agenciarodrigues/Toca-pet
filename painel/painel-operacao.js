// (v5.8.22) 🚗 OPERAÇÃO DO DIA (TuTu, CARINA e freelancers) + 💳 cobrança na casa + 🗓️ semana fixa + 🔁 renovações + 📊 fechamento
(function () {
  const P = window.P; if (!P) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const ehAdmin = () => !!(P.eu && P.eu.papel === 'dono' && !P.eu.perfil_restrito && !(P.perfilId && P.perfilId()));
  const ehFreela = () => !!(P.eu && P.eu.papel === 'freelancer');
  const ehPerfil = () => !!(P.eu && P.eu.perfil_restrito);
  const dBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
  const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const NOMES_D = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const hmDe = (t) => { if (!t) return ''; const d = new Date(new Date(t).getTime() - 3 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };

  // ================================================================== 💳 na visita: o cliente ainda deve? + 🚗 estou a caminho
  async function faixaVisita(f, id, v) {
    const topo = f.querySelector('.vis-topo'); if (!topo || f.querySelector('.op-faixas')) return;
    const box = document.createElement('div'); box.className = 'op-faixas'; topo.after(box);
    const hoje = P.hoje();
    const caminho = v && v.status === 'agendada' && v.data === hoje ? `<div class="op-faixa op-caminho"><span class="op-ic">🚗</span><div><b>Saindo para lá?</b><small>${v.a_caminho_em ? 'O cliente já recebeu o aviso às ' + hmDe(v.a_caminho_em) + '.' : 'Avise o cliente: ele recebe a previsão de chegada no celular.'}</small></div><button type="button" class="bt peq" data-op="caminho">Estou a caminho</button></div>` : '';
    box.innerHTML = caminho;
    try {
      const c = await P.api('GET', `/admin/visitas/${id}/cobranca`); if (!box.isConnected) return;
      if (!c.entrada_ok) {   // (v5.8.23) ⏳ sem a entrada de 75%: não ir
        const cam = box.querySelector('.op-caminho'); if (cam) cam.remove();
        const lim = c.entrada_limite ? new Date(c.entrada_limite) : null; const limTxt = lim ? `${String(lim.getDate()).padStart(2, '0')}/${String(lim.getMonth() + 1).padStart(2, '0')} às ${String(lim.getHours()).padStart(2, '0')}:${String(lim.getMinutes()).padStart(2, '0')}` : '';
        box.insertAdjacentHTML('afterbegin', `<div class="op-faixa op-sem-entrada"><span class="op-ic">⏳</span><div><b>Aguardando a entrada de 75%${c.entrada_valor ? ' (' + P.brl(c.entrada_valor) + ')' : ''}: não ir</b><small>O cliente já foi avisado. Se não pagar${limTxt ? ' até ' + limTxt : ''}, o horário é liberado sozinho.${ehAdmin() ? ' Cliente de confiança? Libere a ida.' : ' O Administrador pode liberar.'}</small></div>${ehAdmin() ? `<button type="button" class="bt peq claro" data-op="liberar" data-ct="${c.contrato_id}">🔓 Liberar mesmo assim</button>` : ''}</div>`);
      } else if (c.liberado) box.insertAdjacentHTML('afterbegin', '<div class="op-faixa op-liberado"><span class="op-ic">🔓</span><div><b>Liberado pelo Administrador</b><small>A equipe pode ir mesmo sem a entrada paga.</small></div></div>');
      else if (c.entrada_conferindo) box.insertAdjacentHTML('afterbegin', '<div class="op-faixa op-liberado"><span class="op-ic">🔎</span><div><b>Comprovante da entrada enviado</b><small>Pode ir. O Administrador confere o pagamento.</small></div></div>');
      if (c.deve > 0 && c.entrada_ok) box.insertAdjacentHTML('beforeend', `<div class="op-faixa op-pg ${c.ultimo ? 'urgente' : ''}"><span class="op-ic">💳</span><div><b>${c.ultimo ? 'Último horário: o cliente ainda deve ' : 'Em aberto neste cuidado: '}${P.brl(c.deve)}</b><small>${c.conferir ? 'Ele mandou um comprovante: o Administrador está conferindo.' : c.ultimo ? `Peça o Pix antes de sair (até ${esc(c.termino || '')}). O cliente também recebe o lembrete no celular.` : 'O restante vence no último dia. O sistema lembra o cliente sozinho.'}</small></div>${c.conferir ? '' : '<button type="button" class="bt peq laranja" data-op="lembrar">Lembrar agora</button>'}</div>`);
    } catch (e) { /* sem cobrança: segue */ }
    box.onclick = async (ev) => { const b = ev.target.closest('[data-op]'); if (!b) return; b.disabled = true;
      try {
        if (b.dataset.op === 'lembrar') { await P.api('POST', `/admin/visitas/${id}/lembrar-pagamento`); P.toast('💳 Lembrete enviado ao cliente'); b.textContent = 'Enviado ✓'; return; }
        if (b.dataset.op === 'liberar') { if (!(await P.confirmar('Liberar a ida sem a entrada paga? Use só para cliente de confiança.', 'Liberar'))) { b.disabled = false; return; } await P.api('POST', `/admin/contratos/${b.dataset.ct}/liberar`, { liberar: true }); P.toast('🔓 Liberado: a equipe pode ir'); const fx = b.closest('.op-faixa'); if (fx) fx.outerHTML = '<div class="op-faixa op-liberado"><span class="op-ic">🔓</span><div><b>Liberado pelo Administrador</b><small>A equipe pode ir mesmo sem a entrada paga.</small></div></div>'; return; }
        if (b.dataset.op === 'caminho') { const pos = P.posicaoRapida ? await P.posicaoRapida().catch(() => ({})) : {}; const r = await P.api('POST', `/admin/visitas/${id}/a-caminho`, pos || {}); P.toast(`🚗 Cliente avisado: chega em uns ${r.minutos} min (${r.chega})`); b.textContent = 'Avisado ✓'; return; }
      } catch (e) { b.disabled = false; P.toast(e.message); } };
  }
  const abrirOrig = P.abrirVisita;
  if (abrirOrig) P.abrirVisita = async function (id) {
    const r = await abrirOrig.apply(this, arguments);
    setTimeout(async () => { const fs = [...document.querySelectorAll('.folha-fundo')]; const f = fs[fs.length - 1]; if (!f || !f.querySelector('.vis-topo')) return;
      let v = null; try { v = (await P.api('GET', '/admin/visita/' + id)).visita; } catch (e) { /* ok */ } faixaVisita(f, id, v); }, 60);
    return r;
  };
  // 🔴 saída do último horário com o restante em aberto: pergunta (não bloqueia)
  const saidaOrig = P.baterSaidaPonto;
  if (saidaOrig) P.baterSaidaPonto = async function (id) {
    try { const c = await P.api('GET', `/admin/visitas/${id}/cobranca`);
      if (c.ultimo && c.deve > 0 && !c.conferir && !(await P.confirmar(`O cliente ainda não pagou ${P.brl(c.deve)} do restante. Já pediu o Pix? (o cliente recebe o lembrete no celular)`, 'Sim, bater a saída'))) return false;
    } catch (e) { /* sem internet: deixa sair */ }
    return saidaOrig.apply(this, arguments);
  };

  // ================================================================== 🗺️ ROTEIRO DO DIA
  let rtData = null, rtQuem = '';
  P.telas.roteiro = async function (el) {
    const hoje = P.hoje(); rtData = rtData || hoje; const adm = ehAdmin();
    const eq = adm ? (await P.api('GET', '/admin/equipe').catch(() => [])).filter((e) => e.ativo !== false) : [];
    const r = await P.api('GET', `/admin/roteiro?data=${rtData}${adm && rtQuem ? '&quem=' + rtQuem : ''}`); if (!el.isConnected) return;
    const dd = new Date(rtData + 'T12:00:00Z'); const titulo = rtData === hoje ? 'Hoje' : rtData === P.somaDias(hoje, 1) ? 'Amanhã' : `${DSEM[dd.getUTCDay()]} ${dBR(rtData).slice(0, 5)}`;
    const feitas = r.paradas.filter((p) => p.status === 'feita').length;
    const parada = (p, i) => { const pets = (p.pets || []).map((x) => (x.especie === 'gato' ? '🐱 ' : '🐶 ') + esc(x.nome)).join(' · ');
      const st = p.status === 'feita' ? ['feita', '✅ Feita'] : p.status === 'em_andamento' ? ['agora', '🟢 Na casa agora'] : p.sem_entrada ? ['sem-entrada', '⏳ Sem entrada: não ir'] : p.a_caminho_em ? ['caminho', '🚗 A caminho'] : ['marcada', '🗓️ Marcada'];
      return `${p.desloc_min != null ? `<div class="rt-trecho ${p.apertado ? 'apertado' : ''}"><i></i><span>🚗 ~${p.desloc_min} min de deslocamento${p.apertado ? ' · ⚠️ apertado: avise o cliente se atrasar' : p.folga_min != null && p.folga_min > 0 ? ` · folga de ${p.folga_min} min` : ''}</span></div>` : ''}
        <article class="rt-parada st-${st[0]}"><div class="rt-hora"><b>${esc(p.inicio)}</b><small>até ${esc(p.termino)}</small><span class="rt-num">${i + 1}</span></div>
          <div class="rt-corpo"><div class="rt-topo"><b>${esc(p.cliente)}</b><span class="rt-st">${st[1]}</span></div>${pets ? `<small>${pets}</small>` : ''}<small>📍 ${esc(p.endereco || p.bairro || 'Endereço não preenchido')}</small>${p.como_entrar ? `<small>🔑 ${esc(p.como_entrar)}</small>` : ''}${adm && p.quem ? `<small>👤 ${esc(p.quem)}</small>` : ''}
            <div class="rt-bts"><a class="bt peq" href="${esc(p.maps)}" target="_blank" rel="noopener">🗺️ Maps</a><a class="bt peq claro" href="${esc(p.waze)}" target="_blank" rel="noopener">🚙 Waze</a>${p.status === 'agendada' && rtData === hoje && !adm && !p.sem_entrada ? `<button type="button" class="bt peq laranja" data-rt-cam="${p.id}">${p.a_caminho_em ? 'Avisado ✓' : 'Estou a caminho'}</button>` : ''}<button type="button" class="bt peq claro" data-rt-v="${p.id}">Abrir</button></div></div></article>`; };
    el.innerHTML = `<div class="rt"><section class="rt-hero"><div><small>🗺️ Roteiro</small><h2>${esc(titulo)}</h2><p>${r.paradas.length ? `${r.paradas.length} horário${r.paradas.length === 1 ? '' : 's'} · ${feitas} feito${feitas === 1 ? '' : 's'}${r.total_desloc_min ? ` · ~${r.total_desloc_min} min de deslocamento` : ''}` : 'Nenhum horário neste dia.'}</p></div>
        <div class="rt-dias"><button class="bt peq claro" data-rt-d="-1" aria-label="Dia anterior">‹</button><button class="bt peq claro" data-rt-d="0">Hoje</button><button class="bt peq claro" data-rt-d="1" aria-label="Próximo dia">›</button></div></section>
      ${adm ? `<div class="chips me-quem">${[['', 'Todos'], ...eq.filter((e) => e.papel !== 'dono').map((e) => [String(e.id), String(e.nome).split(' ')[0]])].map(([k, n]) => `<button class="chip-bt ${rtQuem === k ? 'sel' : ''}" data-rt-q="${k}">${esc(n)}</button>`).join('')}</div>` : ''}
      ${r.rota_completa ? `<a class="bt cheio rt-rota" href="${esc(r.rota_completa)}" target="_blank" rel="noopener">🧭 Abrir a rota do dia inteira no Maps</a>` : ''}
      <div class="rt-lista">${r.paradas.length ? r.paradas.map(parada).join('') : P.vazio('Dia livre. 🐾')}</div></div>`;
    el.onclick = async (ev) => {
      const d = ev.target.closest('[data-rt-d]'); if (d) { rtData = d.dataset.rtD === '0' ? hoje : P.somaDias(rtData, Number(d.dataset.rtD)); return P.telas.roteiro(el); }
      const q = ev.target.closest('[data-rt-q]'); if (q) { rtQuem = q.dataset.rtQ; return P.telas.roteiro(el); }
      const v = ev.target.closest('[data-rt-v]'); if (v) return P.abrirVisita(Number(v.dataset.rtV), () => { if (el.isConnected) P.telas.roteiro(el); });
      const c = ev.target.closest('[data-rt-cam]'); if (c) { c.disabled = true; try { const pos = P.posicaoRapida ? await P.posicaoRapida().catch(() => ({})) : {}; const x = await P.api('POST', `/admin/visitas/${c.dataset.rtCam}/a-caminho`, pos || {}); P.toast(`🚗 Cliente avisado: chega em uns ${x.minutos} min`); P.telas.roteiro(el); } catch (e) { c.disabled = false; P.toast(e.message); } }
    };
  };
  P.telas.roteiro.titulo = 'Roteiro do dia';

  // ================================================================== 🗓️ SEMANA FIXA
  P.editorSemana = async function (box, id, nome) {
    box.innerHTML = '<p class="sub">Carregando a semana…</p>';
    let d; try { d = await P.api('GET', `/admin/equipe/${id}/semana`); } catch (e) { box.innerHTML = `<p class="msg erro">${esc(e.message)}</p>`; return; }
    const base = d.semana || Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => { const g = (d.geral || {})[i] || {}; return [i, { ativo: !!g.ativo, de: g.de || '08:00', ate: g.ate || '20:00' }]; }));
    box.innerHTML = `<div class="sem-ed"><div class="sem-topo"><b>🗓️ Semana fixa${nome ? ' de ' + esc(nome) : ''}</b><small>${d.semana ? 'Os clientes só veem horários dentro destes dias e horas.' : 'Ainda segue o horário geral da casa. Ajuste e salve para ter a sua.'}</small></div>
      <div class="sem-dias">${[1, 2, 3, 4, 5, 6, 0].map((i) => { const x = base[i] || {}; return `<div class="sem-dia ${x.ativo ? 'on' : ''}" data-sd="${i}"><label class="sem-on"><input type="checkbox" ${x.ativo ? 'checked' : ''} data-sd-on><span>${NOMES_D[i].slice(0, 3)}</span></label><div class="sem-h"><input type="time" value="${esc(x.de)}" data-sd-de aria-label="${NOMES_D[i]}: começa"><i>às</i><input type="time" value="${esc(x.ate === '24:00' ? '23:59' : x.ate)}" data-sd-ate aria-label="${NOMES_D[i]}: termina"></div><small class="sem-folga">folga</small></div>`; }).join('')}</div>
      <div class="linha-bts"><button type="button" class="bt laranja" data-sd-salvar>Salvar a semana</button>${d.semana ? '<button type="button" class="bt claro" data-sd-geral>Voltar ao horário geral</button>' : ''}</div><div class="msg" data-sd-msg></div>
      <small class="sub">Folga num dia específico? Use "Fechar o dia" no calendário. A semana fixa vale toda semana.</small></div>`;
    box.onchange = (ev) => { const c = ev.target.closest('[data-sd-on]'); if (c) c.closest('.sem-dia').classList.toggle('on', c.checked); };
    box.onclick = async (ev) => { const m = box.querySelector('[data-sd-msg]');
      if (ev.target.closest('[data-sd-geral]')) { try { await P.api('PUT', `/admin/equipe/${id}/semana`, { semana: null }); P.toast('Voltou ao horário geral'); P.editorSemana(box, id, nome); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } return; }
      if (!ev.target.closest('[data-sd-salvar]')) return;
      const semana = {}; box.querySelectorAll('[data-sd]').forEach((x) => { const ate = x.querySelector('[data-sd-ate]').value; semana[x.dataset.sd] = { ativo: x.querySelector('[data-sd-on]').checked, de: x.querySelector('[data-sd-de]').value, ate: ate === '23:59' ? '24:00' : ate }; });
      try { await P.api('PUT', `/admin/equipe/${id}/semana`, { semana }); m.className = 'msg ok'; m.textContent = '✅ Semana salva: o site já mostra assim.'; P.toast('🗓️ Semana salva'); } catch (e) { m.className = 'msg erro'; m.textContent = e.message; } };
  };
  // na Minha disponibilidade (TuTu e CARINA): a semana fixa em cima do calendário
  const dispOrig = P.telas.disponibilidade;
  if (dispOrig) { P.telas.disponibilidade = async function (el) { await dispOrig.apply(this, arguments); if (!el.isConnected || !P.eu) return; const ref = el.querySelector('.cal-esc'); if (!ref || el.querySelector('.sem-box')) return;
      const box = document.createElement('div'); box.className = 'cartao sem-box'; ref.before(box); P.editorSemana(box, P.eu.id); }; P.telas.disponibilidade.titulo = dispOrig.titulo; }
  // no Administrador › Horários do site: a semana de cada um
  const escOrig = P.telas.escala;
  if (escOrig) { P.telas.escala = async function (el) { const r = await escOrig.apply(this, arguments); if (!el.isConnected || !ehAdmin() || el.querySelector('.sem-adm')) return r;
      const eq = (await P.api('GET', '/admin/equipe').catch(() => [])).filter((e) => e.ativo !== false && e.papel !== 'freelancer' && e.papel !== 'dono');
      if (!eq.length) return r; const ref = el.querySelector('.cal-esc'); if (!ref) return r;
      const s = document.createElement('div'); s.className = 'cartao sem-adm'; s.innerHTML = `<h3 style="margin:0 0 8px">👥 Semana fixa de cada um</h3><div class="chips">${eq.map((e, i) => `<button class="chip-bt ${i === 0 ? 'sel' : ''}" data-sa="${e.id}" data-sn="${esc(String(e.nome).split(' ')[0])}">${esc(String(e.nome).split(' ')[0])}</button>`).join('')}</div><div class="sem-box" style="margin-top:10px"></div>`;
      ref.before(s); const box = s.querySelector('.sem-box'); P.editorSemana(box, eq[0].id, String(eq[0].nome).split(' ')[0]);
      s.querySelector('.chips').onclick = (ev) => { const b = ev.target.closest('[data-sa]'); if (!b) return; s.querySelectorAll('[data-sa]').forEach((x) => x.classList.toggle('sel', x === b)); P.editorSemana(box, Number(b.dataset.sa), b.dataset.sn); };
      return r; }; P.telas.escala.titulo = escOrig.titulo; }

  // ================================================================== 🔁 RENOVAÇÕES e 📊 FECHAMENTO (Administrador)
  async function baixar(caminho, nome) {
    const r = await fetch(P.api_base() + caminho, { headers: P.token ? { Authorization: 'Bearer ' + P.token } : {} });
    if (!r.ok) { let m = 'Não deu para baixar.'; try { m = (await r.json()).erro || m; } catch (e) { /* ok */ } throw new Error(m); }
    const b = await r.blob(); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 2000);
  }
  P.cartaoRenovacoes = async function (box) {
    try { const l = await P.api('GET', '/admin/renovacoes'); if (!box.isConnected) return; if (!l.length) { box.remove(); return; }
      box.innerHTML = `<h3 style="margin:0 0 4px">🔁 Cuidados que acabam nos próximos 7 dias</h3><p class="sub" style="margin:0 0 8px">O cliente recebe "Quer continuar?" 2 dias antes, com 1 toque para repetir.</p><div class="rn-lista">${l.map((k) => {
        const msg = `Olá, ${String(k.cliente).split(' ')[0]}! O cuidado do seu pet termina em ${dBR(k.fim)}. Quer que a gente continue? É só repetir pelo app em 1 toque, ou me responda aqui. 🐾`;
        return `<div class="rn-item ${k.renovou ? 'ok' : ''}">${P.ava(k.cliente, k.foto, 'peq')}<div><b>${esc(k.cliente)}</b><small>termina ${dBR(k.fim)} · ${esc(k.plano)} · ${P.brl0(k.valor_total)}</small><small>${k.renovou ? '✅ Já renovou' : k.avisado_em ? '🔔 Aviso enviado ' + dBR(String(k.avisado_em).slice(0, 10)) : '⏳ O aviso sai 2 dias antes'}</small></div>${!k.renovou && k.telefone ? `<a class="bt peq verde" href="${P.zap(k.telefone, msg)}" target="_blank" rel="noopener">💬</a>` : ''}</div>`; }).join('')}</div>`;
    } catch (e) { box.remove(); }
  };
  P.telaFechamento = async function (corpo) {
    const hoje = P.hoje(); const d0 = new Date(hoje + 'T12:00:00Z'); d0.setUTCDate(1); d0.setUTCMonth(d0.getUTCMonth() - 1);
    const meses = [...Array(6)].map((_, i) => { const x = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() - i + 1, 15)); return x.toISOString().slice(0, 7); });
    let mes = meses[1];
    const desenhar = async () => { corpo.innerHTML = P.carregando(); const r = await P.api('GET', '/admin/fechamento?mes=' + mes);
      const nm = new Date(mes + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      corpo.innerHTML = `<div class="fe"><div class="chips">${meses.map((m) => `<button class="chip-bt ${m === mes ? 'sel' : ''}" data-fm="${m}">${new Date(m + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' })}</button>`).join('')}</div>
        <section class="fe-hero"><small>📊 Fechamento</small><h2>${esc(nm)}</h2><div class="fe-num"><div><b>${P.brl0(r.recebido)}</b><span>recebido</span></div><div><b>${r.pagamentos}</b><span>pagamentos</span></div><div><b>${r.visitas}</b><span>escalas feitas</span></div><div><b>${r.clientes}</b><span>clientes</span></div></div><small>Em aberto hoje: <b>${P.brl0(r.em_aberto)}</b></small></section>
        ${r.escalas.length ? `<div class="cartao"><h3 style="margin:0 0 8px">👥 Escalas de cada um</h3><table class="fe-tab"><thead><tr><th>Pessoa</th><th>Feitas</th><th>Clientes</th><th>Dias</th><th>Horas</th></tr></thead><tbody>${r.escalas.map((x) => `<tr><td>${esc(x.pessoa)}${x.papel === 'freelancer' ? ' <small>freelancer</small>' : ''}</td><td>${x.feitas}</td><td>${x.clientes}</td><td>${x.dias}</td><td>${(x.minutos / 60).toFixed(1).replace('.', ',')}</td></tr>`).join('')}</tbody></table></div>` : ''}
        <div class="fe-bts"><button class="bt laranja cheio" data-fe="csv">📥 Baixar a planilha do mês</button><button class="bt claro cheio" data-fe="copia">💾 Baixar a cópia de segurança (tudo)</button></div>
        <p class="sub">A planilha abre no Excel, Google Planilhas ou no celular. A cópia de segurança guarda clientes, pets, cuidados, escalas e pagamentos (sem senhas): guarde no Google Drive. Todo dia 1 o painel lembra você.</p></div>`; };
    corpo.onclick = async (ev) => { const m = ev.target.closest('[data-fm]'); if (m) { mes = m.dataset.fm; return desenhar(); }
      const b = ev.target.closest('[data-fe]'); if (!b) return; b.disabled = true;
      try { if (b.dataset.fe === 'csv') await baixar(`/admin/fechamento?mes=${mes}&formato=csv`, `fechamento-${mes}.csv`); else await baixar('/admin/copia-seguranca', `pata-e-lar-copia-${P.hoje()}.json`); P.toast('📥 Baixado'); } catch (e) { P.toast(e.message); } b.disabled = false; };
    await desenhar();
  };
  // Financeiro ganha a aba 📊 Fechamento; o painel geral mostra as renovações
  const finOrig = P.telas.financeiro;
  if (finOrig) { P.telas.financeiro = async function (el) { const r = await finOrig.apply(this, arguments); if (!el.isConnected || !ehAdmin()) return r;
      const abas = el.querySelector('.fin-abas'); if (abas && !abas.querySelector('[data-fe-aba]')) { abas.insertAdjacentHTML('beforeend', '<button role="tab" data-fe-aba aria-selected="false">📊 Fechamento</button>');
        abas.querySelector('[data-fe-aba]').onclick = (ev) => { ev.stopPropagation(); abas.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.hasAttribute('data-fe-aba')))); const c = el.querySelector('#fin-corpo') || (() => { const d = document.createElement('div'); d.id = 'fin-corpo'; abas.after(d); [...el.children].forEach((x) => { if (x !== d && x !== abas && !x.classList.contains('titulo-tela')) x.remove(); }); return d; })(); P.telaFechamento(c); }; }
      const kp = el.querySelector('.fin-kpis'); if (kp && !el.querySelector('.rn-box')) { const b = document.createElement('div'); b.className = 'cartao rn-box'; b.style.marginTop = '12px'; kp.after(b); P.cartaoRenovacoes(b); }
      return r; }; P.telas.financeiro.titulo = finOrig.titulo; }
  // Início do Administrador: renovações da semana
  const iniOrig = P.telas.inicio;
  if (iniOrig) { P.telas.inicio = async function (el) { const r = await iniOrig.apply(this, arguments); if (!el.isConnected || !ehAdmin() || el.querySelector('.rn-box')) return r;
      const b = document.createElement('div'); b.className = 'cartao rn-box'; b.style.margin = '12px 0'; const t = el.querySelector('.titulo-tela') || el.firstElementChild; if (t) t.after(b); else el.prepend(b); P.cartaoRenovacoes(b); return r; };
    P.telas.inicio.titulo = iniOrig.titulo; P.telas.inicio.nf = iniOrig.nf; }

  // ================================================================== 🧑‍🔧 MENU de quem trabalha (TuTu, CARINA e freelancer): roteiro em destaque
  const mfOrig = P.modoFreela;
  if (mfOrig) P.modoFreela = function () {
    const r = mfOrig.apply(this, arguments);
    const add = (item, depois) => { if (P.MENU.some((m) => m.k === item.k)) return; const i = P.MENU.findIndex((m) => m.k === depois); P.MENU.splice(i >= 0 ? i + 1 : 1, 0, item); };
    add({ k: 'roteiro', n: 'Roteiro do dia', i: 'mapa', cor: '#CBE8F6', base: true }, 'inicio');
    add({ k: 'visitas', n: 'Minha escala', i: 'agenda', cor: '#FFE9B3' }, 'roteiro');
    add({ k: 'feitas', n: 'Escalas feitas', i: 'check', cor: '#D7ECFF' }, 'visitas');
    // no celular cabem 5 na barra de baixo: Início, Roteiro, Agenda/Escala, Diário e Mais
    const PRI = ['inicio', 'roteiro', 'agenda', 'diario', 'visitas', 'pedidos']; const base = P.MENU.filter((m) => m.base).sort((a, b) => (PRI.indexOf(a.k) + 99) % 99 - (PRI.indexOf(b.k) + 99) % 99);
    if (base.length > 4) base.slice(4).forEach((m) => { m.base = false; });
    if (ehFreela() && !ehPerfil()) {
      const cfgOrig = P.telas.config;
      P.telas.config = async function (el) { await cfgOrig.apply(this, arguments); if (!el.isConnected) return; contaFreela(el); };
      P.telas.config.titulo = 'Minha conta';
    }
    return r;
  };
  async function contaFreela(el) {
    const ref = el.querySelector('.cartao'); if (!ref) return;
    ref.innerHTML = `<div class="mc-topo">${P.ava(P.eu.nome, P.eu.foto)}<div><b>${esc(P.eu.nome)}</b><small>Freelancer · trabalha com a Pata &amp; Lar</small></div></div><p class="sub" style="margin:8px 0 0">Aqui ficam as suas escalas, o ponto, o diário e as fotos. Horário errado? Peça para o Administrador corrigir.</p>`;
    const s = document.createElement('div'); s.className = 'mc-secoes';
    s.innerHTML = `<div class="mc-atalhos"><a class="mc-at" href="#/roteiro"><i>🗺️</i><b>Roteiro do dia</b><small>Ordem, endereço, Maps e Waze</small></a><a class="mc-at" href="#/visitas"><i>📋</i><b>Minha escala</b><small>Hoje e os próximos dias</small></a><a class="mc-at" href="#/feitas"><i>📚</i><b>Escalas feitas</b><small>Fotos, recados e ponto</small></a><a class="mc-at" href="#/ponto"><i>🧾</i><b>Folha de ponto</b><small>Tudo do mês</small></a></div><div class="cartao" id="fr-mes"><div class="titulo-tela" style="margin:0"></div></div>`;
    ref.after(s);
    if (P.equipeMesCard) P.equipeMesCard(s.querySelector('#fr-mes'), P.hoje().slice(0, 7)).then(() => { const c = s.querySelector('#fr-mes'); const box = c && c.querySelector('.eqm-box'); if (box) c.replaceWith(box); else if (c) c.remove(); });
  }

  // (v5.8.23) ⏳ marca na fila e na escala completa os horários sem a entrada paga
  async function marcarSemEntrada(el) {
    try { const d = await P.api('GET', '/admin/ponto/hoje' + (P.perfilId && P.perfilId() ? '?perfil=' + P.perfilId() : '')); if (!el.isConnected) return;
      const sem = new Set([...(d.hoje || []), ...(d.proximas || [])].filter((v) => v.sem_entrada).map((v) => String(v.id)));
      el.querySelectorAll('[data-v], [data-pv]').forEach((x) => { const id = x.dataset.v || x.dataset.pv; if (!sem.has(id) || x.querySelector('.tag-sem-entrada')) return; x.classList.add('sem-entrada'); x.insertAdjacentHTML('beforeend', '<span class="tag-sem-entrada">⏳ sem entrada: não ir</span>'); });
    } catch (e) { /* ok */ }
  }
  P.marcarSemEntrada = marcarSemEntrada;
  // atalho do roteiro em cima da fila do dia (TuTu, CARINA e freelancer)
  const visOrig = P.telas.visitas;
  if (visOrig) { P.telas.visitas = async function (el) { const r = await visOrig.apply(this, arguments); if (!el.isConnected || ehAdmin() || el.querySelector('.rt-atalho')) return r;
      const t = el.querySelector('.titulo-tela'); if (t) t.insertAdjacentHTML('afterend', '<a class="bt cheio rt-atalho" href="#/roteiro">🗺️ Roteiro do dia: ordem, endereço, Maps e Waze</a>'); marcarSemEntrada(el); return r; }; P.telas.visitas.titulo = visOrig.titulo; }
  // ================================================================== 📴 sem internet: avisa que está mostrando os últimos dados
  const apiOrig = P.api;
  if (apiOrig && !P.api.__off) { let avisou = 0;
    const origFetch = window.fetch; window.fetch = async function (...a) { const r = await origFetch.apply(this, a); try { if (r.headers && r.headers.get('X-Offline') === '1' && Date.now() - avisou > 60000) { avisou = Date.now(); P.toast('📴 Sem internet: mostrando os últimos dados guardados. Ponto, fotos e mudanças precisam de internet.'); document.body.classList.add('sem-net'); } else if (r.ok) document.body.classList.remove('sem-net'); } catch (e) { /* ok */ } return r; };
    P.api.__off = true; }
  try { if (!(P.ehApp && P.ehApp()) && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* ok */ }
})();
