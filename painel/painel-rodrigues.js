// Painel (v4.7): 🤝 Freelancers Rodrigues — pedir freelancer do Grupo Rodrigues para as visitas da pet.
// O freelancer usa só o app Rodrigues Freelancers; aqui o TuTu acompanha como qualquer pessoa da equipe (mapa, ponto, rotina).
(function () {
  'use strict';
  const { esc } = P;
  const br = (v) => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
  const COR = { na_fila: '#F3E3B0', enviada: '#CBE8F6', aceita: '#CFEBD6', sem_freelancer: '#FFDCE2', cancelada: '#E8E2DA', concluida: '#E6DDFF', erro: '#FFDCE2' };
  const dataBR = (d) => d.split('-').reverse().slice(0, 2).join('/');

  P.telas.rodrigues = async (el) => {
    const d = await P.api('GET', '/admin/rodrigues'); if (!el.isConnected) return;
    el.innerHTML = `<div class="titulo-tela"><h2>Freelancers Rodrigues</h2><button class="bt peq laranja" id="rd-novo">＋ Pedir freelancer</button></div>
      <div class="cartao rd-ponte ${d.ligada ? 'on' : ''}"><b>${d.ligada ? '🟢 Ponte com a Rodrigues ligada' : '🟡 Ponte esperando a atualização da Rodrigues'}</b>
        <p class="sub" style="margin:4px 0 0">${d.ligada ? 'Os pedidos vão direto para o app Rodrigues Freelancers. Quem aceitar aparece aqui, no mapa ao vivo e na agenda; o cliente é avisado.' : 'Por enquanto o pedido fica na fila (vai sozinho quando a ponte ligar) e você pode mandar o texto pronto pelo WhatsApp.'}</p>
        <p class="sub" style="margin:6px 0 0">Funções de pet na Rodrigues: ${Object.values(d.areas).map(esc).join(' · ')}. Antes de aceitar, o freelancer só vê bairro, horários, pets e valor; o endereço vai só para quem aceitou.</p></div>
      ${d.solicitacoes.length ? d.solicitacoes.map((s) => `<div class="cartao rd-card" data-id="${s.id}">
        <div class="rd-topo"><b>#${s.id} · ${esc(s.cliente || '')}</b><span class="etq" style="background:${COR[s.status] || '#eee'}">${esc(s.status_nome)}</span></div>
        <div class="sub">${esc(s.areas_nomes.join(', '))} · ${esc(s.bairro || '')}${s.valor_hora ? ' · ' + br(s.valor_hora) + '/h' : ''}</div>
        <div class="rd-datas">${s.datas.slice(0, 8).map((x) => `<span>${dataBR(x.data)} ${esc(x.hora_inicio)}–${esc(x.hora_fim)}</span>`).join('')}${s.datas.length > 8 ? `<span>+${s.datas.length - 8}</span>` : ''}</div>
        ${s.freelancer_nome ? `<div class="rd-quem" style="display:flex;gap:12px;align-items:center">${P.fotoV ? P.fotoV({ nome: s.freelancer_nome, foto: s.freelancer_foto, cor: s.freelancer_cor || '#C9A227' }, 46) : '🤝'}<span><b>${esc(s.freelancer_nome)}</b> aceitou · aparece no mapa ao vivo e na agenda<br><span class="selo-v rod">✔ Parceiro verificado · Grupo Rodrigues</span></span></div>` : ''}
        ${s.ultimo_erro && ['na_fila', 'erro', 'sem_freelancer', 'cancelada'].includes(s.status) ? `<div class="sub">⚠️ ${esc(s.ultimo_erro)}</div>` : ''}
        <div class="linha-bts" style="margin-top:10px">${['na_fila', 'enviada', 'erro', 'sem_freelancer'].includes(s.status) ? `<a class="bt peq verde" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(s.texto_whatsapp)}">WhatsApp</a><button class="bt peq claro" data-copiar="${s.id}">Copiar texto</button>` : ''}
          ${d.ligada && ['na_fila', 'erro'].includes(s.status) ? `<button class="bt peq claro" data-reenviar="${s.id}">Enviar agora</button>` : ''}
          ${['na_fila', 'enviada', 'aceita', 'erro', 'sem_freelancer'].includes(s.status) ? `<button class="bt peq perigo" data-cancelar="${s.id}">Cancelar</button>` : ''}</div></div>`).join('') : P.vazio('Nenhum pedido para a Rodrigues ainda. Toque em "Pedir freelancer" quando precisar de alguém para uma visita.', true)}`;
    el.onclick = async (ev) => {
      if (ev.target.closest('#rd-novo')) return novo(() => P.telas.rodrigues(el));
      const cp = ev.target.closest('[data-copiar]'); if (cp) { const s = d.solicitacoes.find((x) => String(x.id) === cp.dataset.copiar); try { await navigator.clipboard.writeText(s.texto_whatsapp); P.toast('Texto copiado ✅'); } catch (e) { P.toast('Segure o texto para copiar.'); } return; }
      const re = ev.target.closest('[data-reenviar]'); if (re) { try { const r = await P.api('POST', `/admin/rodrigues/${re.dataset.reenviar}/reenviar`); P.toast(r.status === 'enviada' ? 'Enviado para a Rodrigues ✅' : 'Ainda não foi: ' + (r.ultimo_erro || 'tenta de novo em 5 min')); P.telas.rodrigues(el); } catch (e) { P.toast(e.message); } return; }
      const ca = ev.target.closest('[data-cancelar]'); if (ca) { if (!(await P.confirmar(`Cancelar o pedido #${ca.dataset.cancelar}? Se alguém já aceitou, as visitas voltam para você.`, 'Cancelar pedido', true))) return; try { await P.api('POST', `/admin/rodrigues/${ca.dataset.cancelar}/cancelar`); P.toast('Pedido cancelado.'); P.telas.rodrigues(el); } catch (e) { P.toast(e.message); } }
    };
  };
  P.telas.rodrigues.titulo = 'Freelancers Rodrigues';

  // escolher as visitas (próximos 30 dias) + valor por hora
  async function novo(depois) {
    const hoje = P.hojeSP ? P.hojeSP() : new Date().toISOString().slice(0, 10);
    const ate = new Date(Date.parse(hoje + 'T12:00:00Z') + 30 * 86400000).toISOString().slice(0, 10);
    const [vis, d] = await Promise.all([P.api('GET', `/admin/visitas?de=${hoje}&ate=${ate}`), P.api('GET', '/admin/rodrigues')]);
    const ocupadas = new Set(d.solicitacoes.filter((s) => ['na_fila', 'enviada', 'aceita'].includes(s.status)).flatMap((s) => s.visitas));
    const livres = vis.filter((v) => v.status === 'agendada' && !ocupadas.has(v.id));
    const porCli = {}; livres.forEach((v) => (porCli[v.cliente_id] = porCli[v.cliente_id] || { nome: v.cliente, bairro: v.bairro, l: [] }).l.push(v));
    let ultimo = ''; try { ultimo = localStorage.getItem('pet_rd_valor') || ''; } catch (e) { /* ok */ }
    const f = P.folha('Pedir freelancer na Rodrigues', `<form class="grade" id="frd">
      ${Object.keys(porCli).length ? `<label class="campo"><span>Cliente</span><select name="cli">${Object.entries(porCli).map(([id, c]) => `<option value="${id}">${esc(c.nome)} · ${esc(c.bairro || '')} (${c.l.length})</option>`).join('')}</select></label>
      <div class="campo"><span>Visitas (marque as que o freelancer vai fazer)</span><div id="frd-vis" class="rd-vis"></div></div>
      <div class="grade g2"><label class="campo"><span>Valor por hora para o freelancer (R$)</span><input name="valor" type="number" min="10" max="500" step="1" value="${esc(ultimo)}" placeholder="Ex.: 35"></label>
        <label class="campo"><span>Preferência</span><select name="sexo"><option value="tanto_faz">Tanto faz</option><option value="feminino">Mulher</option><option value="masculino">Homem</option></select></label></div>
      <label class="campo"><span>Observações (sem dados do cliente)</span><input name="obs" maxlength="400" placeholder="Ex.: gato tímido, precisa dar remédio"></label>
      <div class="msg" id="frd-msg"></div><button class="bt laranja cheio">🤝 Pedir freelancer</button>` : P.vazio('Nenhuma visita agendada livre nos próximos 30 dias.', true)}</form>`, { aoFechar: depois });
    const fm = f.querySelector('#frd'); if (!fm.cli) return;
    const desenharVis = () => { const c = porCli[fm.cli.value]; f.querySelector('#frd-vis').innerHTML = c.l.map((v) => `<label class="chip"><input type="checkbox" value="${v.id}" checked><span>${dataBR(v.data)} ${esc(P.horaDe(v.horario))}${v.cuidador ? ' · ' + esc(String(v.cuidador).split(' ')[0]) : ''}</span></label>`).join(''); };
    fm.cli.onchange = desenharVis; desenharVis();
    fm.onsubmit = async (ev) => {
      ev.preventDefault(); const m = f.querySelector('#frd-msg');
      const ids = [...f.querySelectorAll('#frd-vis input:checked')].map((x) => Number(x.value));
      try {
        try { localStorage.setItem('pet_rd_valor', fm.valor.value); } catch (e) { /* ok */ }
        const r = await P.api('POST', '/admin/rodrigues/solicitar', { visitas: ids, valor_hora: fm.valor.value, sexo: fm.sexo.value, observacoes: fm.obs.value });
        P.toast(r.solicitacao.status === 'enviada' ? 'Pedido enviado para a Rodrigues ✅' : 'Pedido na fila ✅ Mande o texto pelo WhatsApp enquanto a ponte não liga.', 6000); f.fechar();
      } catch (e) { m.className = 'msg erro'; m.textContent = e.message; }
    };
  }
  P.pedirRodrigues = novo;
})();
