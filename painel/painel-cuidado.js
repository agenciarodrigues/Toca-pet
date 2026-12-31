// (v5.8.16) 🗓️ MONTAR O CUIDADO PELO PERFIL DO CLIENTE: pets, dias, horários, horas, local, quem vai, valor e pagamento → já vai para a escala
(function () {
  'use strict';
  const P = window.P; if (!P) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const dia = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay();
  P.montarCuidado = async function (d, petId, depois, opc) {
    const c = d.cliente; const pets = (d.pets || []).filter((p) => p.ativo !== false);
    let equipe = []; try { equipe = (await P.api('GET', '/admin/equipe')).filter((e) => e.ativo !== false); } catch (e) { /* segue */ }
    const hoje = P.hoje(); const endCli = [c.rua, c.numero, c.complemento, c.bairro].filter(Boolean).join(', ');
    const f = P.folha('🗓️ Montar cuidado · ' + c.nome, `${opc && opc.passos ? '<div class="me-passos"><span class="ok">1 · Cliente ✓</span><span class="sel">2 · Cuidado</span><span>3 · Enviar</span></div>' : ''}<form class="grade mc" id="mc">
      <div class="mc-bloco"><b>🐾 Quais pets</b>${pets.length ? `<div class="chips">${pets.map((p) => `<label class="chip"><input type="checkbox" name="pet" value="${p.id}" ${!petId || petId === p.id ? 'checked' : ''}><span>${p.especie === 'gato' ? '🐱' : '🐶'} ${esc(p.nome)}</span></label>`).join('')}</div>`
        : '<p class="sub" style="margin:4px 0 0">Ainda sem pets cadastrados: o cuidado fica no nome do cliente e os pets entram depois.</p>'}</div>
      <div class="mc-bloco"><b>📅 Dias</b><div class="grade g2"><label class="campo"><span>De</span><input type="date" id="mc-de" value="${hoje}" min="${P.somaDias(hoje, -30)}"></label><label class="campo"><span>Até</span><input type="date" id="mc-ate" value="${hoje}"></label></div>
        <div class="chips" id="mc-sem">${SEM.map((n, i) => `<label class="chip"><input type="checkbox" value="${i}" checked><span>${n}</span></label>`).join('')}</div>
        <div class="mc-datas" id="mc-datas"></div><div class="linha-bts"><input type="date" id="mc-avulso" aria-label="Dia avulso"><button type="button" class="bt peq claro" id="mc-add">+ Dia avulso</button></div></div>
      <div class="mc-bloco"><b>⏰ Horário de chegada</b><div id="mc-horas" class="linha-bts"></div><button type="button" class="bt peq claro" id="mc-mais">+ Outro horário no mesmo dia</button><div class="mc-hoje" id="mc-hoje" hidden></div>
        <label class="campo" style="margin-top:8px"><span>Horas em cada visita</span><select id="mc-dur">${[0.5, 1, 1.5, 2, 3, 4, 6, 8, 12].map((x) => `<option value="${x}" ${x === 1 ? 'selected' : ''}>${String(x).replace('.', ',')}h</option>`).join('')}</select></label></div>
      <div class="mc-bloco"><b>📍 Local</b><label class="chip-linha"><input type="radio" name="loc" value="cli" checked> Casa do cliente${endCli ? `: <small>${esc(endCli)}</small>` : ' <small>(sem endereço ainda)</small>'}</label>
        <label class="chip-linha"><input type="radio" name="loc" value="outro"> Outro endereço</label><input type="text" id="mc-local" placeholder="Rua, número, bairro (ex.: casa da praia, hotel…)" hidden></div>
      <div class="mc-bloco"><b>👤 Quem vai</b><div class="grade g2"><label class="campo"><span>Atendente</span><select id="mc-c1"><option value="">— Decidir depois (fica na escala sem nome) —</option>${equipe.map((e) => `<option value="${e.id}">${esc(e.nome)}${e.papel === 'dono' ? ' (TuTu)' : ''}</option>`).join('')}</select></label>
        <label class="campo"><span>Junto (opcional)</span><select id="mc-c2"><option value="">— Ninguém —</option>${equipe.map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join('')}</select></label></div></div>
      <div class="mc-bloco"><b>💰 Valor e pagamento</b><label class="campo"><span>Valor total (R$)</span><input type="text" inputmode="decimal" id="mc-total" placeholder="0,00"></label><small class="sub" id="mc-porvis"></small>
        <div class="chips" id="mc-pg"><label class="chip"><input type="radio" name="pg" value="nao" checked><span>⏳ Ainda não pagou</span></label><label class="chip"><input type="radio" name="pg" value="sim"><span>✅ Já pagou tudo</span></label><label class="chip"><input type="radio" name="pg" value="parcial"><span>➗ Pagou uma parte</span></label></div>
        <div class="grade g2" id="mc-pgx" hidden><label class="campo" id="mc-vpw"><span>Quanto já pagou (R$)</span><input type="text" inputmode="decimal" id="mc-vp"></label><label class="campo"><span>Como pagou</span><select id="mc-forma"><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Transferência</option></select></label></div>
        <small class="sub">O que faltar aparece para o cliente pagar no Pix (área do cliente › Pagamentos).</small></div>
      <label class="campo"><span>Observação (opcional)</span><textarea id="mc-obs" placeholder="Ex.: dar remédio às 10h, chave com o porteiro…"></textarea></label>
      <div class="mc-resumo" id="mc-res"></div><div class="msg" id="mc-msg"></div><button class="bt laranja cheio" id="mc-ok">🗓️ Criar e mandar para a escala</button></form>`, { aoFechar: depois });
    const $ = (q) => f.querySelector(q); let extras = []; let tirados = new Set();
    const horas = () => [...f.querySelectorAll('.mc-h')].map((i) => i.value).filter(Boolean);
    const addHora = (v) => { const w = document.createElement('span'); w.className = 'mc-hw'; w.innerHTML = `<input type="time" class="mc-h" value="${v}" step="900"><button type="button" class="ico-bt" aria-label="Tirar horário">✕</button>`; w.querySelector('button').onclick = () => { if (f.querySelectorAll('.mc-h').length > 1) { w.remove(); resumo(); } }; w.querySelector('input').onchange = resumo; $('#mc-horas').appendChild(w); };
    const datas = () => { const de = $('#mc-de').value, ate = $('#mc-ate').value || de; const sem = new Set([...f.querySelectorAll('#mc-sem input:checked')].map((i) => Number(i.value))); const l = [];
      if (de) for (let x = de, n = 0; x <= ate && n < 120; x = P.somaDias(x, 1), n++) if (sem.has(dia(x)) && !tirados.has(x)) l.push(x);
      return [...new Set([...l, ...extras.filter((x) => !tirados.has(x))])].sort(); };
    // (v5.8.18) 🧠 hoje: "são os 2 horários ou só um?" — o que já passou vem desmarcado; o desmarcado fica como dispensado pelo cliente (pago, sem desconto)
    let hojeFora = null; const agoraMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
    const mm = (h) => { const x = /^(\d\d):(\d\d)$/.exec(h || ''); return x ? Number(x[1]) * 60 + Number(x[2]) : 0; };
    const foraHoje = () => { const ds = datas(), hs = horas(); if (!ds.includes(hoje) || !hs.length) return [];
      if (hojeFora === null) return hs.filter((h) => mm(h) + 15 < agoraMin()).slice(0, Math.max(0, hs.length - 1));
      return hs.filter((h) => hojeFora.has(h)); };
    const desenharHoje = () => { const box = $('#mc-hoje'); const ds = datas(), hs = horas(); if (!ds.includes(hoje) || hs.length < 2) { box.hidden = true; box.innerHTML = ''; return; }
      const fora = foraHoje(); const passou = hs.filter((h) => mm(h) + 15 < agoraMin());
      box.hidden = false; box.innerHTML = `<b>📅 Hoje (${P.dataBR(hoje).slice(0, 5)}): são os ${hs.length} horários ou só um?</b>
        ${passou.length ? `<small class="sub">Já passou das ${passou.join(' e ')}: marquei só ${hs.length - passou.length > 1 ? 'os que faltam' : 'o que falta'}. Confira.</small>` : ''}
        <div class="chips">${hs.map((h) => `<label class="chip"><input type="checkbox" data-hoje-h="${h}" ${fora.includes(h) ? '' : 'checked'}><span>${fora.includes(h) ? '🙅' : '✅'} ${h}</span></label>`).join('')}</div>
        <small class="sub">Desmarcado = o cliente dispensou esse horário hoje. Fica registrado, já está pago e <b>o valor não muda</b>. A equipe não precisa ir.</small>`; };
    const resumo = () => { desenharHoje(); const ds = datas(), hs = horas(); const n = ds.length * hs.length; const tot = Number(String($('#mc-total').value || '0').replace(/\./g, '').replace(',', '.')) || 0;
      $('#mc-datas').innerHTML = ds.length ? ds.map((x) => `<span class="mc-d">${SEM[dia(x)]} ${P.dataBR(x).slice(0, 5)}<button type="button" data-tira="${x}" aria-label="Tirar dia">✕</button></span>`).join('') : '<span class="sub">Nenhum dia escolhido.</span>';
      $('#mc-porvis').textContent = n && tot ? `${n} visita(s) · ${P.brl(tot / n)} por visita` : '';
      const nf = foraHoje().length;
      $('#mc-res').innerHTML = n ? `<b>${n - nf} visita${n - nf > 1 ? 's' : ''}</b> de ${$('#mc-dur').value.replace('.', ',')}h · ${ds.length} dia(s) · ${hs.join(', ')}${nf ? ` · <b>${nf} dispensada${nf > 1 ? 's' : ''} hoje</b> (valor mantido)` : ''}` : ''; };
    f.addEventListener('change', (e) => { const h = e.target.dataset && e.target.dataset.hojeH; if (!h) return; hojeFora = new Set(foraHoje()); if (e.target.checked) hojeFora.delete(h); else hojeFora.add(h); resumo(); });
    f.addEventListener('change', (e) => { if (e.target.name === 'loc') $('#mc-local').hidden = e.target.value !== 'outro'; if (e.target.name === 'pg') { $('#mc-pgx').hidden = e.target.value === 'nao'; $('#mc-vpw').hidden = e.target.value !== 'parcial'; } resumo(); });
    $('#mc-total').oninput = resumo; $('#mc-de').onchange = () => { if ($('#mc-ate').value < $('#mc-de').value) $('#mc-ate').value = $('#mc-de').value; resumo(); };
    $('#mc-datas').onclick = (e) => { const b = e.target.closest('[data-tira]'); if (b) { tirados.add(b.dataset.tira); resumo(); } };
    $('#mc-add').onclick = () => { const v = $('#mc-avulso').value; if (v) { tirados.delete(v); extras.push(v); resumo(); } };
    $('#mc-mais').onclick = () => { addHora('14:00'); resumo(); };
    addHora('08:00'); resumo();
    const enviar = async (forcar) => { const m = $('#mc-msg'); m.className = 'msg'; m.textContent = 'Criando…'; const pg = f.querySelector('[name=pg]:checked').value;
      const corpo = { dispensar: foraHoje().map((h) => ({ data: hoje, hora: h })), pets: [...f.querySelectorAll('[name=pet]:checked')].map((i) => Number(i.value)), datas: datas(), horarios: horas(), horas: $('#mc-dur').value, local: f.querySelector('[name=loc]:checked').value === 'outro' ? $('#mc-local').value : '',
        cuidador_id: $('#mc-c1').value || null, cuidador2_id: $('#mc-c2').value || null, valor_total: $('#mc-total').value || '0', pago: pg, valor_pago: $('#mc-vp').value, forma: pg === 'nao' ? null : $('#mc-forma').value, obs: $('#mc-obs').value, forcar };
      if (pets.length && !corpo.pets.length) { m.className = 'msg erro'; m.textContent = 'Marque pelo menos um pet.'; return; }
      try { const r = await P.api('POST', `/admin/clientes/${c.id}/cuidado`, corpo); P.toast(`🗓️ ${r.visitas} visita(s) na escala${r.falta > 0 ? ' · falta pagar ' + P.brl(r.falta) : ' · pago ✅'}`, 6000); if (opc && opc.passos && P.montarDia) P.montarDia(corpo.datas[0]); f.fechar(); }
      catch (e) { if (/cruzando na escala/.test(e.message) && !forcar) { if (await P.confirmar(e.message + '\n\nMarcar mesmo assim?', 'Marcar mesmo assim')) return enviar(true); m.textContent = ''; return; } m.className = 'msg erro'; m.textContent = e.message; } };
    $('#mc').onsubmit = (ev) => { ev.preventDefault(); enviar(false); };
  };
})();
