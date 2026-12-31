// Painel: clientes em bolhas com foto, ficha completa (dados, pets, cuidados, visitas, pagamentos, senha).
(function () {
  'use strict';
  const { $, esc } = P;
  let modo = 'bolhas', busca = '';
  try { modo = localStorage.getItem('pet_modo_cli') || 'bolhas'; } catch (e) {}

  P.telas.clientes = async (el, partes) => {
    if (partes[0]) return ficha(el, Number(partes[0]), partes[1]);
    el.innerHTML = `<div class="titulo-tela"><h2>Clientes</h2><div class="alterna" role="group"><button data-modo="bolhas" aria-pressed="${modo === 'bolhas'}">Bolhas</button><button data-modo="lista" aria-pressed="${modo === 'lista'}">Lista</button></div></div>
      <div class="busca">${P.ICO.lupa}<input type="search" id="busca" placeholder="Nome, telefone, bairro ou nome do pet" value="${esc(busca)}"></div><div id="res">${P.carregando()}</div>
      <button class="fab" id="novo-cli" aria-label="Novo cliente">${P.ICO.mais_um}</button>`;
    let tm = null;
    async function carregar() {
      const l = await P.api('GET', '/admin/clientes' + (busca ? '?busca=' + encodeURIComponent(busca) : '')); const r = $('#res'); if (!r) return;
      if (!l.length) { r.innerHTML = P.vazio(busca ? 'Ninguém encontrado.' : 'Os clientes que criarem conta no site aparecem aqui.'); return; }
      const miniPets = (c) => `<span class="mini-pets">${(c.pets || []).slice(0, 3).map((p) => `<span class="${p.especie}">${P.fotoPet(p)}</span>`).join('')}</span>`;
      r.innerHTML = modo === 'bolhas'
        ? `<div class="bolhas">${l.map((c, i) => `<button class="bolha ${c.ativos ? 'ativo' : ''} ${c.status === 'bloqueado' ? 'bloq' : ''}" style="animation-delay:${Math.min(i, 24) * 30}ms" data-cli="${c.id}"><span style="position:relative">${P.ava(c.nome, c.foto)}${c.nao_lidas ? '<i class="nlida" aria-label="Mensagem nova"></i>' : ''}</span>${miniPets(c)}<b>${esc(c.nome)}</b><small>${esc(c.bairro || '—')}</small></button>`).join('')}</div>
           <p class="sub" style="margin-top:14px">Anel verde: cuidado ativo · cinza: bloqueado · bolinha laranja: mensagem nova.</p>`
        : `<div class="cartao lista" style="padding:4px 12px">${l.map((c) => `<button class="item" data-cli="${c.id}">${P.ava(c.nome, c.foto)}<span class="meio"><b>${esc(c.nome)}</b><small>${esc([c.telefone, c.bairro].filter(Boolean).join(' · '))} · ${esc((c.pets || []).map((p) => p.nome).join(', ') || 'sem pet')}</small></span>${c.ativos ? '<span class="etq ativo">Ativo</span>' : ''}${c.status === 'bloqueado' ? '<span class="etq bloqueado">Bloqueado</span>' : ''}</button>`).join('')}</div>`;
    }
    await carregar();
    $('#busca').oninput = (ev) => { busca = ev.target.value.trim(); clearTimeout(tm); tm = setTimeout(() => carregar().catch((e) => P.toast(e.message)), 350); };
    el.onclick = (ev) => {
      const c = ev.target.closest('[data-cli]'); if (c) { location.hash = '#/clientes/' + c.dataset.cli; return; }
      const m = ev.target.closest('[data-modo]'); if (m) { modo = m.dataset.modo; try { localStorage.setItem('pet_modo_cli', modo); } catch (e) {} P.$$('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.modo === modo)); carregar(); return; }
      if (ev.target.closest('#novo-cli')) novoCliente();
    };
  };

  function novoCliente() {
    const f = P.folha('Novo cliente', `<form class="grade" id="fn"><label class="campo"><span>Nome</span><input type="text" name="nome" required></label><label class="campo"><span>WhatsApp</span><input type="tel" name="telefone" placeholder="(11) 90000-0000"></label>
      <label class="campo"><span>E-mail</span><input type="email" name="email"></label><label class="campo"><span>Bairro</span><input type="text" name="bairro"></label><div class="msg" id="fn-msg"></div><button class="bt laranja cheio">Cadastrar</button>
      <small class="sub">Uma senha provisória é criada: você manda para o cliente entrar no site e ver as visitas.</small></form>`);
    f.querySelector('#fn').onsubmit = async (ev) => { ev.preventDefault(); try { const dados = Object.fromEntries(new FormData(ev.target).entries()); const r = await P.api('POST', '/admin/clientes', dados); f.fechar(); setTimeout(() => { location.hash = '#/clientes/' + r.id; setTimeout(() => P.mostrarSenha({ senha: r.senha, login: r.login, nome: dados.nome, telefone: dados.telefone }, 'Cliente cadastrado'), 700); }, 250); } catch (e) { f.querySelector('#fn-msg').className = 'msg erro'; f.querySelector('#fn-msg').textContent = e.message; } };
  }

  // ------------------------------------------------ ficha
  const ABAS = [['cuidados', '🗓️ Cuidados e escala'], ['pets', 'Pets'], ['dados', 'Dados'], ['visitas', 'Visitas'], ['pagamentos', '💰 Financeiro'], ['patinhas', '🐾 Patinhas'], ['acesso', 'Acesso e senha']];
  async function ficha(el, id, aba) {
    const d = await P.api('GET', '/admin/clientes/' + id); const c = d.cliente; aba = aba || 'cuidados';   // (v5.8.28) abre direto nos cuidados (o coração de tudo)
    $('#titulo').textContent = c.nome;
    el.innerHTML = `<div class="cartao"><div class="ficha-topo">${P.ava(c.nome, c.foto)}<div style="flex:1;min-width:0"><h2>${esc(c.nome)}</h2><div class="sub">${esc(c.bairro || 'sem endereço')}${c.distrito ? ' · ' + esc(c.distrito) + (c.atendido ? ' ✅' : ' (fora da área)') : ''}</div>
        <div style="margin-top:6px">${c.status === 'bloqueado' ? '<span class="etq bloqueado">Bloqueado</span>' : '<span class="etq ok">Ativo</span>'} <span class="sub">desde ${P.dataBR(c.criado_em)}</span></div>
        <div class="chips" style="margin-top:6px">${c.termos_versao ? `<span class="etq ativo">📜 Termo aceito ${P.dataBR(c.termos_aceito_em)}</span>` : '<span class="etq pendente">📜 Termo ainda não aceito</span>'}${c.autoriza_site == null ? '' : `<span class="etq ${c.autoriza_site ? 'ativo' : 'cancelado'}">📸 Site: ${c.autoriza_site ? 'sim' : 'não'}</span><span class="etq ${c.autoriza_redes ? 'ativo' : 'cancelado'}">📱 Redes: ${c.autoriza_redes ? 'sim' : 'não'}</span>`}</div></div></div>
      <div class="linha-bts" style="margin-top:12px">${c.telefone ? `<a class="bt peq verde" href="${P.zap(c.telefone)}" target="_blank" rel="noopener">WhatsApp</a><a class="bt peq claro" href="tel:${esc(c.telefone)}">${P.ICO.telefone}</a>` : ''}<button class="bt peq laranja" data-montar-cuidado>🗓️ Montar cuidado</button><button class="bt peq claro" data-ir="conversas/${c.id}">${P.ICO.conversa} Conversa</button>${c.rua ? `<a class="bt peq claro" href="${P.mapsLink(c)}" target="_blank" rel="noopener">${P.ICO.rota} Rota</a>` : ''}</div></div>
      <div class="ficha-mais">${c.telefone ? `<a href="${P.zap(c.telefone)}" target="_blank" rel="noopener">💬 ${esc(c.telefone)}</a>` : '<span>📵 sem WhatsApp</span>'}${c.email ? `<span>✉️ ${esc(c.email)}</span>` : ''}<span>🏠 ${esc([c.rua, c.numero, c.complemento, c.bairro].filter(Boolean).join(', ') || 'endereço não informado')}</span></div>
      ${(d.pets || []).filter((p) => p.ativo !== false).length ? `<div class="ficha-pets">${(d.pets || []).filter((p) => p.ativo !== false).map((p) => `<span class="ne-pet">${p.foto ? `<img src="${P.img(p.foto)}" alt="" loading="lazy">` : `<i>${p.especie === 'gato' ? '🐱' : '🐶'}</i>`}${esc(p.nome)}</span>`).join('')}</div>` : ''}
      <div class="abas" role="tablist">${ABAS.map(([k, n]) => `<button role="tab" data-aba="${k}" aria-selected="${k === aba}">${n}</button>`).join('')}</div><div id="aba"></div>`;
    const corpo = $('#aba');
    const recarregar = () => ficha(el, id, aba);
    const FUNCOES = { pets: abaPets, dados: abaDados, cuidados: (e, dd, rr) => (P.abaCuidadosNova ? P.abaCuidadosNova(e, dd, rr) : abaCuidados(e, dd, rr)), visitas: abaVisitas, pagamentos: abaPagamentos, patinhas: (e, dd, rr) => P.abaPatinhas(e, dd, rr), acesso: abaAcesso };
    const mostrar = () => { if (!corpo || !corpo.isConnected) return; corpo.onclick = null; (FUNCOES[aba] || abaPets)(corpo, d, recarregar); };   // (v5.8.28) saiu da tela antes de carregar: não faz nada
    mostrar();
    const mc = el.querySelector('[data-montar-cuidado]'); if (mc) mc.onclick = () => P.montarCuidado(d, null, recarregar);   // (v5.8.16)
    el.querySelector('.abas').onclick = (ev) => { const b = ev.target.closest('[data-aba]'); if (!b) return; aba = b.dataset.aba; history.replaceState(null, '', '#/clientes/' + id + '/' + aba); P.$$('[data-aba]').forEach((x) => x.setAttribute('aria-selected', x === b)); mostrar(); };
  }

  const linhaDado = (n, v) => `<div><span>${esc(n)}</span><b>${v ? esc(v) : '—'}</b></div>`;
  function abaPets(el, d, recarregar) {
    const pets = d.pets;
    el.innerHTML = (pets.length ? pets.map((p) => `<div class="cartao" ${p.ativo ? '' : 'style="opacity:.55"'}><div class="pet-ficha"><div class="foto ${p.especie}">${P.fotoPet(p)}</div><div><b style="font:700 21px var(--serif)">${esc(p.nome)}</b> ${p.ativo ? '' : '<span class="etq">Tirado</span>'}
        <div class="sub">${p.especie === 'gato' ? 'Gato' : 'Cão'}${p.raca ? ' · ' + esc(p.raca) : ''}${p.nascimento ? ' · ' + esc(p.nascimento) : ''}${p.peso ? ' · ' + esc(String(p.peso).replace('.', ',')) + ' kg' : ''}</div>
        <div class="alertas-pet">${p.mordeu === 'ja_mordeu' ? '<span>Já mordeu</span>' : ''}${p.alergias ? `<span>Alergia: ${esc(p.alergias)}</span>` : ''}${p.remedios ? `<span class="info">💊 ${esc(p.remedios)}</span>` : ''}</div>
        ${(p.personalidade || []).length ? `<div class="chips" style="margin-top:6px">${p.personalidade.map((t) => `<span class="etq">${esc(t)}</span>`).join('')}</div>` : ''}</div></div>
      <div class="dados" style="margin-top:12px">${linhaDado('Sexo', { macho: 'Macho', femea: 'Fêmea' }[p.sexo])}${linhaDado('Porte', p.porte)}${linhaDado('Castrado', { sim: 'Sim', nao: 'Não', nao_sei: 'Não sabe' }[p.castrado])}${linhaDado('Vacinas', p.vacinas)}
        ${linhaDado('Ração', p.racao)}${linhaDado('Refeições', p.refeicoes)}${linhaDado('Veterinário', p.veterinario)}${linhaDado('Limite emergência', p.limite_emergencia ? P.brl(p.limite_emergencia) : '')}${linhaDado('RG animal', p.rg_animal)}${linhaDado('Microchip', p.microchip)}</div>
      ${p.comportamento ? `<p style="margin:10px 0 0"><b>Como ele é:</b> ${esc(p.comportamento)}</p>` : ''}
      ${(p.docs || []).length ? `<div class="linha-bts" style="margin-top:10px">${p.docs.map((x) => `<a class="bt peq claro" href="${P.img(x.id)}" target="_blank" rel="noopener">📄 ${esc(x.nome)}</a>`).join('')}</div>` : ''}
      ${p.aniversario ? `<p style="margin:10px 0 0">🎂 Aniversário: <b>${P.dataBR(p.aniversario).slice(0, 5)}</b></p>` : ''}<div class="vacinas-pet" data-vac-pet="${p.id}"></div>
      <div class="linha-bts" style="margin-top:12px">${p.ativo ? `<button class="bt peq laranja" data-cuidado-pet="${p.id}">🗓️ Montar cuidado</button>` : ''}<button class="bt peq claro" data-editar-pet="${p.id}">Editar</button></div></div>`).join('') : (P.vazio('Nenhum pet cadastrado ainda.') + `<button class="bt laranja cheio" style="margin-top:10px" data-cuidado-pet="0">🗓️ Montar cuidado mesmo assim (pets depois)</button>`))
      + `<button class="bt borda cheio" style="margin-top:12px" data-novo-pet>+ Cadastrar pet</button>`;
    P.$$('[data-vac-pet]', el).forEach(async (box) => { try { const l = await P.api('GET', `/admin/pets/${box.dataset.vacPet}/vacinas`); if (!l.length) return; const hoje = P.hoje();
      box.innerHTML = `<h3 style="margin:12px 0 6px">💉 Carteira de vacinas</h3><div class="lista">${l.map((x) => { const venc = x.proxima && x.proxima < hoje; const breve = x.proxima && !venc && x.proxima <= P.somaDias(hoje, 30); return `<div class="item" style="cursor:default"><span class="meio"><b>${esc(x.nome)}</b><small>${x.data ? 'Tomou ' + P.dataBR(x.data) : ''}${x.proxima ? ' · próxima ' + P.dataBR(x.proxima) : ''}</small></span>${venc ? '<span class="etq bloqueado">Vencida</span>' : breve ? '<span class="etq pendente">Em breve</span>' : '<span class="etq ok">Em dia</span>'}${x.arquivo ? `<a class="bt peq claro" href="${P.img(x.arquivo)}" target="_blank" rel="noopener">📄</a>` : ''}</div>`; }).join('')}</div>`; } catch (e) {} });
    el.onclick = (ev) => { const cp = ev.target.closest('[data-cuidado-pet]'); if (cp) return P.montarCuidado(d, Number(cp.dataset.cuidadoPet), recarregar);
      const b = ev.target.closest('[data-editar-pet]'); if (b) editarPet(pets.find((p) => String(p.id) === b.dataset.editarPet), d.cliente.id, recarregar); if (ev.target.closest('[data-novo-pet]')) editarPet({ especie: 'cao', personalidade: [] }, d.cliente.id, recarregar); };
  }
  const PERSONALIDADE = ['Brincalhão', 'Dócil', 'Tímido', 'Medroso', 'Agitado', 'Calmo', 'Carente', 'Independente', 'Late/mia muito', 'Puxa na guia', 'Foge', 'Ciumento', 'Come rápido', 'Destrói coisas', 'Bravo com estranhos'];
  function editarPet(p, clienteId, depois) {
    const v = (k) => esc(p[k] == null ? '' : p[k]); const sel = (k, x) => (p[k] === x ? 'selected' : '');
    let foto = p.foto || null;
    const f = P.folha(p.id ? 'Editar ' + p.nome : 'Novo pet', `<form class="grade" id="fp">
      <div style="display:flex;gap:12px;align-items:center"><div class="ava" id="fp-foto" style="width:80px;height:80px;border-radius:18px;background:${p.especie === 'gato' ? '#E6DDFF' : '#FFC94A'}">${P.fotoPet(p)}</div><label class="bt peq claro" style="position:relative">${P.ICO.camera} Foto<input type="file" accept="image/*" id="fp-arq" style="position:absolute;inset:0;opacity:0"></label></div>
      <div class="grade g2"><label class="campo"><span>Nome</span><input type="text" name="nome" value="${v('nome')}" required></label><label class="campo"><span>Espécie</span><select name="especie"><option value="cao" ${sel('especie', 'cao')}>Cão</option><option value="gato" ${sel('especie', 'gato')}>Gato</option></select></label>
        <label class="campo"><span>Raça</span><input type="text" name="raca" value="${v('raca')}"></label><label class="campo"><span>Idade / nascimento</span><input type="text" name="nascimento" value="${v('nascimento')}"></label><label class="campo"><span>🎂 Aniversário (lembrete e bônus)</span><input type="date" name="aniversario" value="${v('aniversario')}"></label>
        <label class="campo"><span>Peso (kg)</span><input type="text" inputmode="decimal" name="peso" value="${p.peso ? esc(String(p.peso).replace('.', ',')) : ''}"></label><label class="campo"><span>Sexo</span><select name="sexo"><option value="">—</option><option value="macho" ${sel('sexo', 'macho')}>Macho</option><option value="femea" ${sel('sexo', 'femea')}>Fêmea</option></select></label>
        <label class="campo"><span>Porte</span><select name="porte"><option value="">—</option>${['mini', 'pequeno', 'medio', 'grande', 'gigante'].map((x) => `<option value="${x}" ${sel('porte', x)}>${x}</option>`).join('')}</select></label><label class="campo"><span>Castrado</span><select name="castrado"><option value="">—</option><option value="sim" ${sel('castrado', 'sim')}>Sim</option><option value="nao" ${sel('castrado', 'nao')}>Não</option><option value="nao_sei" ${sel('castrado', 'nao_sei')}>Não sabe</option></select></label>
        <label class="campo"><span>Já mordeu?</span><select name="mordeu"><option value="">—</option><option value="nunca" ${sel('mordeu', 'nunca')}>Nunca</option><option value="ja_mordeu" ${sel('mordeu', 'ja_mordeu')}>Já mordeu</option><option value="nao_sei" ${sel('mordeu', 'nao_sei')}>Não sabe</option></select></label><label class="campo"><span>Vacinas</span><input type="text" name="vacinas" value="${v('vacinas')}"></label></div>
      <div class="campo"><span>Personalidade</span><div class="chips">${PERSONALIDADE.map((t) => `<label class="chip"><input type="checkbox" name="personalidade" value="${esc(t)}" ${(p.personalidade || []).includes(t) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></div>
      <label class="campo"><span>Como ele é</span><textarea name="comportamento">${v('comportamento')}</textarea></label>
      <div class="grade g2"><label class="campo"><span>Ração</span><input type="text" name="racao" value="${v('racao')}"></label><label class="campo"><span>Refeições</span><input type="text" name="refeicoes" value="${v('refeicoes')}"></label>
        <label class="campo"><span>Remédios</span><input type="text" name="remedios" value="${v('remedios')}"></label><label class="campo"><span>Alergias</span><input type="text" name="alergias" value="${v('alergias')}"></label>
        <label class="campo"><span>Veterinário</span><input type="text" name="veterinario" value="${v('veterinario')}"></label><label class="campo"><span>Limite emergência (R$)</span><input type="text" inputmode="decimal" name="limite_emergencia" value="${p.limite_emergencia || ''}"></label>
        <label class="campo"><span>RG animal</span><input type="text" name="rg_animal" value="${v('rg_animal')}"></label><label class="campo"><span>Microchip</span><input type="text" name="microchip" value="${v('microchip')}"></label></div>
      ${p.id ? `<label class="interruptor"><span><b>Pet ativo</b><br><small class="sub">Desligue se o pet não é mais cuidado (fica no histórico).</small></span><input type="checkbox" class="chave" name="ativo" ${p.ativo !== false ? 'checked' : ''}></label>` : ''}
      <div class="msg" id="fp-msg"></div><button class="bt laranja cheio">Salvar</button></form>`, { aoFechar: depois });
    f.querySelector('#fp-arq').onchange = async (ev) => { try { foto = await P.enviarFoto(ev.target.files[0], { dono_tipo: 'cliente', dono_id: clienteId, tipo: 'pet' }); f.querySelector('#fp-foto').innerHTML = `<img src="${P.img(foto)}" alt="">`; } catch (e) { P.toast(e.message); } };
    f.querySelector('#fp').onsubmit = async (ev) => {
      ev.preventDefault(); const fd = new FormData(ev.target); const corpo = { personalidade: fd.getAll('personalidade'), foto }; for (const [k, val] of fd.entries()) if (k !== 'personalidade') corpo[k] = val;
      if (p.id) corpo.ativo = !!ev.target.ativo.checked;
      try { if (p.id) await P.api('PUT', '/admin/pets/' + p.id, corpo); else await P.api('POST', `/admin/clientes/${clienteId}/pets`, corpo); P.toast('Pet salvo! 🐾'); f.fechar(); } catch (e) { f.querySelector('#fp-msg').className = 'msg erro'; f.querySelector('#fp-msg').textContent = e.message; }
    };
  }

  function abaDados(el, d, recarregar) {
    const c = d.cliente; const v = (k) => esc(c[k] || '');
    el.innerHTML = `<form class="cartao grade" id="fd"><div class="grade g2"><label class="campo"><span>Nome</span><input type="text" name="nome" value="${v('nome')}"></label><label class="campo"><span>WhatsApp</span><input type="tel" name="telefone" value="${v('telefone')}"></label>
        <label class="campo"><span>E-mail</span><input type="email" name="email" value="${v('email')}"></label><label class="campo"><span>CPF</span><input type="text" inputmode="numeric" name="cpf" value="${v('cpf')}"></label><label class="campo"><span>RG</span><input type="text" name="rg" value="${v('rg')}"></label>
        <label class="campo"><span>CEP</span><input type="text" inputmode="numeric" name="cep" value="${v('cep')}"></label><label class="campo"><span>Rua</span><input type="text" name="rua" value="${v('rua')}"></label><label class="campo"><span>Número</span><input type="text" name="numero" value="${v('numero')}"></label>
        <label class="campo"><span>Complemento</span><input type="text" name="complemento" value="${v('complemento')}"></label><label class="campo"><span>Bairro</span><input type="text" name="bairro" value="${v('bairro')}"></label><label class="campo"><span>Cidade</span><input type="text" name="cidade" value="${v('cidade')}"></label></div>
      <div class="grade g2"><label class="campo"><span>🚑 Contato de emergência (nome)</span><input type="text" name="emergencia_nome" value="${v('emergencia_nome')}"></label><label class="campo"><span>Telefone da emergência</span><input type="tel" name="emergencia_tel" value="${v('emergencia_tel')}"></label></div>
      <div class="grade g2"><label class="campo"><span>📶 Wi-Fi da casa (nome da rede)</span><input type="text" name="wifi_rede" value="${v('wifi_rede')}" autocomplete="off" spellcheck="false"></label><label class="campo"><span>Senha do Wi-Fi</span><input type="text" name="wifi_senha" value="${v('wifi_senha')}" autocomplete="off" spellcheck="false"></label></div>
      <label class="campo"><span>Como entrar na casa</span><textarea name="como_entrar">${v('como_entrar')}</textarea></label><label class="campo"><span>Observações do cliente</span><textarea name="observacoes">${v('observacoes')}</textarea></label>
      <label class="campo"><span>Nota interna (só a equipe vê)</span><textarea name="nota_interna">${v('nota_interna')}</textarea></label>
      <p class="sub" style="margin:0">Mapa: ${c.lat != null ? `ponto marcado (${Number(c.lat).toFixed(4)}, ${Number(c.lng).toFixed(4)})` : 'sem ponto ainda'} · <button type="button" class="bt peq claro" id="localizar">Achar no mapa</button> <button type="button" class="bt peq claro" id="aqui">Usar onde estou agora</button></p>
      <p class="sub" style="margin:0">Código de indicação: <b>${v('codigo_indicacao') || '—'}</b>${c.indicado_por_nome ? ` · veio indicado por <b>${esc(c.indicado_por_nome)}</b>` : ''}</p>
      <p class="sub" style="margin:0">Aceitou os termos em ${P.quando(c.aceite_termos_em) || '—'} · último acesso ${P.quando(c.ultimo_acesso) || '—'}</p>
      <div class="msg" id="fd-msg"></div><div class="linha-bts"><button class="bt laranja">Salvar</button><button type="button" class="bt ${c.status === 'bloqueado' ? 'verde' : 'perigo'}" id="bloq">${c.status === 'bloqueado' ? 'Desbloquear' : 'Bloquear'}</button></div></form>`;
    const msg = (t, ok) => { const m = el.querySelector('#fd-msg'); m.className = 'msg ' + (ok ? 'ok' : 'erro'); m.textContent = t; };
    el.querySelector('#fd').onsubmit = async (ev) => { ev.preventDefault(); try { await P.api('PUT', '/admin/clientes/' + c.id, Object.fromEntries(new FormData(ev.target).entries())); msg('Salvo ✅', true); } catch (e) { msg(e.message); } };
    el.querySelector('#bloq').onclick = async () => { const b = c.status !== 'bloqueado'; if (!(await P.confirmar(b ? 'Bloquear este cliente? Ele não consegue mais entrar no site.' : 'Desbloquear este cliente?', b ? 'Bloquear' : 'Desbloquear', b))) return; try { await P.api('PUT', '/admin/clientes/' + c.id, { status: b ? 'bloqueado' : 'ativo' }); recarregar(); } catch (e) { msg(e.message); } };
    el.querySelector('#localizar').onclick = async () => { msg('Procurando o endereço…', true); try { const r = await P.api('POST', `/admin/clientes/${c.id}/localizar`); msg(r.lat != null ? 'Achado! Já aparece no mapa. 📍' : 'Não achei: confira rua e número, ou use "onde estou agora" quando estiver lá.', r.lat != null); } catch (e) { msg(e.message); } };
    el.querySelector('#aqui').onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(async (p) => { try { await P.api('PUT', '/admin/clientes/' + c.id, { lat: p.coords.latitude, lng: p.coords.longitude }); msg('Ponto marcado onde você está. 📍', true); } catch (e) { msg(e.message); } }, () => msg('Permita a localização.'), { enableHighAccuracy: true, timeout: 15000 }) : msg('Sem localização neste aparelho.');
  }

  function abaCuidados(el, d, recarregar) {
    el.innerHTML = (d.contratos.length ? d.contratos.map((k) => P.cardContrato(k)).join('') : P.vazio('Nenhum cuidado contratado ainda.')) + `<button class="bt borda cheio" style="margin-top:12px" id="novo-ct">+ Montar cuidado para este cliente</button><button class="bt borda cheio" style="margin-top:8px" id="nova-vis">+ Marcar visita (apresentação ou avulsa)</button>`;
    el.onclick = (ev) => { const b = ev.target.closest('[data-contrato]'); if (b) return P.editarContrato(d.contratos.find((k) => String(k.id) === b.dataset.contrato), recarregar);
      if (ev.target.closest('#novo-ct')) return P.montarCuidado ? P.montarCuidado(d, null, recarregar) : P.novoContrato(d.cliente, d.pets.filter((p) => p.ativo), recarregar); if (ev.target.closest('#nova-vis')) P.novaVisita(d.cliente.id, P.hoje(), recarregar); };
  }
  function abaVisitas(el, d) {
    const l = d.visitas;
    el.innerHTML = l.length ? `<div class="cartao lista" style="padding:4px 12px">${l.map((v) => `<button class="item" data-visita="${v.id}"><span class="ava peq" style="background:var(--areia)">${Number(v.data.slice(8))}</span><span class="meio"><b>${P.dataBR(v.data)} · ${esc(P.HOR[v.horario])}</b><small>${esc(v.cuidador || 'sem cuidador')}${v.relatorio ? ' · ' + esc(v.relatorio) : ''}${(v.fotos || []).length ? ' · 📸 ' + v.fotos.length : ''}</small></span><span class="etq ${v.status}">${P.ST_VIS[v.status]}</span></button>`).join('')}</div>` : P.vazio('Nenhuma visita ainda.');
    el.onclick = (ev) => { const b = ev.target.closest('[data-visita]'); if (b) P.abrirVisita(b.dataset.visita); };
  }
  function abaPagamentos(el, d, recarregar) {
    if (P.montarFinCliente) return P.montarFinCliente(el, d.cliente.id, recarregar);   // (v5.8.21) 💰 financeiro completo do cliente
    const l = d.pagamentos; const total = (st) => l.filter((p) => st.includes(p.status)).reduce((s, p) => s + Number(p.valor), 0);
    el.innerHTML = `<div class="kpis" style="margin-bottom:12px"><div class="kpi menta"><b>${P.brl0(total(['pago']))}</b><span>Já pagou</span></div><div class="kpi rosa"><b>${P.brl0(total(['pendente', 'em_analise']))}</b><span>Em aberto</span></div></div>`
      + (l.length ? `<div class="cartao lista" style="padding:4px 12px">${l.map(P.itemPagamento).join('')}</div>` : P.vazio('Nenhum pagamento.')) + `<button class="bt borda cheio" style="margin-top:12px" id="nova-cob">+ Nova cobrança ou recebimento</button>`;
    el.onclick = (ev) => { const b = ev.target.closest('[data-pag]'); if (b) return P.abrirPagamento(l.find((p) => String(p.id) === b.dataset.pag), d.cliente, recarregar); if (ev.target.closest('#nova-cob')) P.novaCobranca(d.cliente, recarregar); };
  }
  function abaAcesso(el, d, recarregar) {
    const c = d.cliente;
    el.innerHTML = `<div class="cartao"><h2>Acesso ao site</h2><div class="dados">${linhaDado('Login (WhatsApp)', c.telefone)}${linhaDado('Login (e-mail)', c.email)}</div>
      <p class="sub" style="margin:12px 0">${c.senha_provisoria ? 'Está com uma senha provisória (que você criou). Dá para ver qual é.' : 'Está com uma senha escolhida por ele: ela fica guardada de um jeito que ninguém lê. Se ele esqueceu, gere uma nova.'}</p>
      <div class="linha-bts">${c.senha_provisoria ? '<button class="bt claro" id="ver">Ver a senha</button>' : ''}<button class="bt" id="gerar">Gerar senha nova</button><button class="bt claro" id="definir">Escolher a senha</button></div></div>`;
    P.acoesSenha(el, 'cliente', c, recarregar);
  }
  P.acoesSenha = function (el, tipo, c, depois) {
    const ver = el.querySelector('#ver'); if (ver) ver.onclick = async () => { try { const r = await P.api('GET', `/admin/senhas/${tipo}/${c.id}/ver`); if (!r.senha) return P.folha('Senha', `<p>${esc(r.motivo)}</p>`); P.mostrarSenha({ senha: r.senha, login: c.telefone || c.email || c.login, nome: c.nome, telefone: c.telefone }, 'Senha atual'); } catch (e) { P.toast(e.message); } };
    el.querySelector('#gerar').onclick = async () => { if (!(await P.confirmar(`Gerar uma senha nova para ${c.nome}? A senha antiga para de funcionar.`, 'Gerar'))) return; try { const r = await P.api('POST', `/admin/senhas/${tipo}/${c.id}/gerar`); setTimeout(() => P.mostrarSenha(r), 300); depois && setTimeout(depois, 200); } catch (e) { P.toast(e.message); } };
    el.querySelector('#definir').onclick = () => { const f = P.folha('Escolher a senha', `<form class="grade" id="fs"><label class="campo"><span>Senha nova</span><input type="text" name="senha" minlength="${tipo === 'equipe' ? 8 : 6}" autocomplete="off" required></label><div class="msg" id="fs-msg"></div><button class="bt cheio">Salvar</button></form>`);
      f.querySelector('#fs').onsubmit = async (ev) => { ev.preventDefault(); try { const r = await P.api('POST', `/admin/senhas/${tipo}/${c.id}/definir`, { senha: ev.target.senha.value }); f.fechar(); setTimeout(() => P.mostrarSenha(r), 300); } catch (e) { f.querySelector('#fs-msg').className = 'msg erro'; f.querySelector('#fs-msg').textContent = e.message; } }; };
  };
})();
