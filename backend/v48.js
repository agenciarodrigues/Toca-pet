// (v4.8) 🐾 Fluxo simples, ponta a ponta:
//  1. Pedido do cliente → "em verificação" no painel → ✏️ ajustar (com a simulação do valor) → formar a equipe → o cliente vê quem vai.
//  2. O painel também monta o cuidado inteiro para o cliente (casa ou passeio), com a mesma simulação.
//  3. Visita numa tela só: Cheguei → o que fazer (entrada · durante · saída) → fotos e vídeos → Salvar e sair (vira o Diário do pet).
//  4. 🖼️ Galeria do site: fotos e vídeos só para o site, separados do que é do cliente.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

module.exports = function (c, extra) {
  const { app, db, h, erro, txt, cfg, salvarCfg, auditar, avisar, autenticar, Precos, criarCiclo, guardarArquivo, Escala, decifrar } = c;
  const { rotinaDe, Diario } = extra;
  const auth = autenticar('equipe');
  const DIA = /^\d{4}-\d{2}-\d{2}$/, HH = /^([01]\d|2[0-3]):[0-5]\d$/;
  const hojeSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const horaSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(11, 16);
  const brl = (v) => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
  const dataBR = (d) => String(d || '').slice(0, 10).split('-').reverse().join('/');
  const ehDono = (req) => req.usuario && req.usuario.papel === 'dono';

  // ================================================================ 1-2. cuidado (casa / passeio) pelo painel
  async function montar(clienteId, b) {
    const planos = await cfg('planos');
    const ids = (Array.isArray(b.pets) ? b.pets : []).map(Number).filter(Boolean);
    const pets = ids.length ? await db.all('SELECT id, nome, especie FROM pets WHERE cliente_id=? AND ativo AND id = ANY(?::int[])', [clienteId, ids]) : [];
    if (!pets.length) throw erro(400, 'Escolha pelo menos um pet do cliente.');
    const inicio = DIA.test(String(b.inicio || '')) ? b.inicio : hojeSP();
    if (inicio < hojeSP()) throw erro(400, 'Escolha um começo a partir de hoje.');
    if (inicio > Precos.somaDias(hojeSP(), 365)) throw erro(400, 'Escolha um começo dentro dos próximos 12 meses.');
    const dias = (Array.isArray(b.dias_semana) ? b.dias_semana : []).map(Number).filter((x) => x >= 0 && x <= 6);
    if (!['casa', 'passeio'].includes(b.plano)) throw erro(400, 'Escolha o cuidado em casa ou o passeio.');
    const chegadas = (Array.isArray(b.chegadas) ? b.chegadas : [b.chegada]).filter((x) => HH.test(String(x || '')));
    const calc = b.plano === 'casa'
      ? Precos.calcularCasa(planos, { pets, horas: b.horas, periodo: b.periodo, chegadas, inicio, dias_semana: dias, saida_cao: !!b.saida_cao, itens_cao: b.itens_cao, itens_gato: b.itens_gato, banho: !!b.banho, sem_minimo: true, permitir_separados: true })   // (v5.6) o Administrador pode montar horários separados combinados com o cliente (cada bloco = diária)
      : Precos.calcularPasseioHora(planos, { pets, horas: b.horas, periodos: b.periodos, dias_semana: dias, semanas: b.semanas, inicio });
    return { calc, pets, inicio, dias };
  }
  // o que o pedido já tem, para abrir o formulário preenchido
  function entradasDe(k) {
    const d = k.detalhe || {}; const C = d.casa, S = d.passeio;
    const base = { pets: (k.pets || []).map(Number), inicio: String(k.inicio || '').slice(0, 10), dias_semana: (k.dias_semana || []).map(Number) };
    if (C) return { ...base, plano: 'casa', horas: C.horas, periodo: (d.recorrencia || {}).id, chegadas: C.chegadas || [C.chegada], saida_cao: !!C.saida_cao, itens_cao: C.itens_cao || 0, itens_gato: C.itens_gato || 0, banho: !!C.banho };
    if (S) return { ...base, plano: 'passeio', horas: S.horas, periodos: S.periodos || [], semanas: S.semanas, dias_semana: (S.dias_semana || base.dias_semana).map(Number) };
    return { ...base, plano: 'casa' };
  }
  function resumoCalc(calc) {
    const C = calc.casa, S = calc.passeio;
    return { total: calc.total, visitas: calc.visitas, valor_visita: calc.valor_visita, plano: calc.plano, recorrencia: calc.recorrencia, horario: calc.horario,
      datas: calc.datas, primeiro: calc.datas[0], ultimo: calc.datas[calc.datas.length - 1],
      profissionais: C ? C.grupo.profissionais : 1, faixas: C ? C.faixas : null, grupo: C ? C.grupo.nome : null,
      extras: C ? { saida: C.valor_saida, itens: C.valor_itens, banho: C.valor_banho } : null, diaria: C ? { horas: C.horas_incluidas, valor: C.valor_diarias, horas_extras_dia: C.horas_extras_dia, valor_extras: C.valor_horas_extras, dias: [...new Set((C.agenda || []).map((x) => x.data))].length } : null, festivos: (C || S || {}).dias_festivos || [] };
  }
  async function conflitos(calc, ids, ignorar, clienteId) {
    const ag = ((calc.casa || calc.passeio || {}).agenda) || []; const e = ids.filter(Boolean).map(Number);
    if (!e.length || !ag.length) return [];
    const ori = await db.get('SELECT id AS cliente_id, lat, lng, bairro FROM clientes WHERE id=?', [clienteId]);
    const l = await Escala.conferir(e, ag, ignorar || null, ori && (ori.lat != null || ori.bairro) ? ori : null).catch(() => []);
    const M = { folga: 'fora do horário de trabalho', fora: 'fora do horário de trabalho', passou: 'horário já passou', deslocamento: 'sem tempo de deslocamento', ocupado: 'já tem visita' };
    return l.slice(0, 12).map((x) => ({ data: x.data, hora: x.hora, motivo: M[x.motivo] || 'agenda ocupada' }));
  }
  app.get('/api/admin/cuidado/opcoes', auth, h(async (req, res) => {
    const P = (await cfg('planos')) || {}; const K = P.casa || Precos.PADRAO.casa; const PS = P.passeio_hora || Precos.PADRAO.passeio_hora || {};
    const EX = P.extras || Precos.PADRAO.extras || {};
    res.json({
      casa: { ativo: K.ativo !== false, horas: K.horas || [], periodos: (K.periodos || []).map((x) => ({ id: x.id, nome: x.nome, dias: x.dias })), chegada: K.chegada || { de: '06:00', ate: '22:00' },
        visitas_dia: K.visitas_dia || { min: 1, max: 3 }, saida_cao: (K.saida_cao || {}).ativo !== false ? Number((K.saida_cao || {}).valor || 0) : null, valor_dia: K.valor_dia || K.valor_hora || {}, valor_hora_extra: K.valor_hora_extra || {}, horas_incluidas: Number(K.horas_incluidas) || 2, max_pets: Number(K.max_pets) || 5 },
      passeio: { ativo: PS.ativo !== false, horas: PS.horas || [], periodos: (PS.periodos_dia || []).map((x) => ({ id: x.id, nome: x.nome, hora: x.hora })), semanas: PS.semanas || [], valor_hora: PS.valor_hora, max_caes: Number(PS.max_caes) || 3 },
      itens: (EX.itens_nossos || {}).ativo === false ? null : { cao: Number((EX.itens_nossos || {}).valor_cao || 0), gato: Number((EX.itens_nossos || {}).valor_gato || 0) },
      banho: (EX.banho || {}).ativo === true && Number((EX.banho || {}).valor) > 0 ? Number(EX.banho.valor) : null,
    });
  }));
  app.post('/api/admin/cuidado/orcamento', auth, h(async (req, res) => {
    const b = req.body || {}; const cli = await db.get('SELECT id FROM clientes WHERE id=?', [Number(b.cliente_id)]); if (!cli) throw erro(400, 'Escolha o cliente.');
    const m = await montar(cli.id, b);
    res.json({ ...resumoCalc(m.calc), conflitos: await conflitos(m.calc, [b.cuidador_id, b.cuidador2_id], b.contrato_id ? Number(b.contrato_id) : null, cli.id) });
  }));
  // monta o cuidado inteiro para o cliente: as visitas entram na agenda e o cliente recebe o Pix (ou já pago)
  app.post('/api/admin/cuidado', auth, h(async (req, res) => {
    const b = req.body || {}; const cli = await db.get('SELECT id, nome FROM clientes WHERE id=?', [Number(b.cliente_id)]); if (!cli) throw erro(400, 'Escolha o cliente.');
    const ids = [b.cuidador_id, b.cuidador2_id].map((x) => (x ? Number(x) : null)); if (!ids[0]) throw erro(400, 'Escolha quem vai cuidar.'); if (ids[1] === ids[0]) ids[1] = null;
    const ok = await db.all('SELECT id, nome FROM equipe WHERE ativo AND id = ANY(?::int[])', [ids.filter(Boolean)]); if (ok.length !== ids.filter(Boolean).length) throw erro(400, 'Escolha alguém ativo da equipe.');
    const m = await montar(cli.id, b); const calc = m.calc;
    const r = await db.tx(async (t) => {
      const ct = await t.get(`INSERT INTO contratos (cliente_id, pets, plano, recorrencia, inicio, dias_semana, horario, segunda_visita, pet_extra, visitas_total, valor_visita, valor_total, detalhe, obs, status, cuidador_id, cuidador2_id, analisado_em)
        VALUES (?,?,?,?,?,?,?,FALSE,FALSE,?,?,?,?,?,?,?,?,NOW()) RETURNING *`, [cli.id, JSON.stringify(m.pets.map((x) => x.id)), calc.plano.id, calc.recorrencia.id, m.inicio, JSON.stringify(m.dias), calc.horario.id,
        calc.visitas, calc.valor_visita, calc.total, JSON.stringify({ ...calc, pelo_painel: true, montado_por: req.usuario.id }), txt(b.obs, 500), b.ja_pago ? 'ativo' : 'aguardando_pagamento', ids[0], ids[1]]);
      const ciclo = await criarCiclo(t, ct, m.inicio);
      if (b.ja_pago && ciclo) await t.run("UPDATE pagamentos SET status='pago', pago_em=NOW(), obs='Marcado como pago ao montar pelo painel' WHERE contrato_id=? AND status='pendente'", [ct.id]);
      return { ct, ciclo };
    });
    const quem = ok.map((x) => String(x.nome).split(' ')[0]).join(' e ');
    if (b.avisar !== false) await avisar(cli.id, 'Seu cuidado foi montado 🐾', `${calc.plano.nome} · ${calc.visitas} visita${calc.visitas > 1 ? 's' : ''} a partir de ${dataBR(m.inicio)}. Quem vai: ${quem}.${b.ja_pago ? '' : ' Pague pelo Pix para confirmar.'}`, '#/area');
    await auditar(req, 'Montou um cuidado para o cliente', `${cli.nome} · ${calc.plano.nome} · ${brl(calc.total)}`);
    res.json({ ok: true, contrato_id: r.ct.id, pagamento_id: r.ciclo ? r.ciclo.pagamento_id : null, total: calc.total });
  }));
  // pedido que o cliente fez: abrir preenchido e ajustar antes de aceitar
  app.get('/api/admin/pedidos/:id/entradas', auth, h(async (req, res) => {
    const k = await db.get('SELECT k.*, k.inicio::text AS inicio FROM contratos k WHERE k.id=?', [Number(req.params.id)]); if (!k) throw erro(404, 'Pedido não encontrado.');
    const pets = await db.all('SELECT id, nome, especie FROM pets WHERE cliente_id=? AND ativo ORDER BY id', [k.cliente_id]);
    res.json({ id: k.id, status: k.status, cliente_id: k.cliente_id, cuidador_id: k.cuidador_id, cuidador2_id: k.cuidador2_id, entradas: entradasDe(k), pets, total: Number(k.valor_total), obs: k.obs });
  }));
  app.put('/api/admin/pedidos/:id/ajustar', auth, h(async (req, res) => {
    const b = req.body || {}; const k = await db.get('SELECT * FROM contratos WHERE id=?', [Number(req.params.id)]); if (!k) throw erro(404, 'Pedido não encontrado.');
    if (k.status !== 'em_analise') throw erro(400, 'Só dá para ajustar o pedido antes de aceitar. Depois, use as visitas da agenda (remarcar, trocar quem cuida) ou cancele e monte de novo.');
    const m = await montar(k.cliente_id, b); const calc = m.calc; const d0 = k.detalhe || {};
    const recado = txt(b.recado, 400);
    const ajustes = (d0.ajustes || []).concat([{ em: new Date().toISOString(), por: req.usuario.id, de: Number(k.valor_total), para: calc.total, recado }]).slice(-10);
    await db.run(`UPDATE contratos SET pets=?, plano=?, recorrencia=?, inicio=?, dias_semana=?, horario=?, visitas_total=?, valor_visita=?, valor_total=?, detalhe=?, atualizado_em=NOW() WHERE id=? AND status='em_analise'`,
      [JSON.stringify(m.pets.map((x) => x.id)), calc.plano.id, calc.recorrencia.id, m.inicio, JSON.stringify(m.dias), calc.horario.id, calc.visitas, calc.valor_visita, calc.total,
        JSON.stringify({ ...calc, bairro_conferir: d0.bairro_conferir || null, cupom: d0.cupom || null, sugestao: d0.sugestao || [], ajustes, ajustado_em: new Date().toISOString() }), k.id]);
    if (b.avisar !== false) await avisar(k.cliente_id, 'Ajustamos o seu pedido ✏️', `Pedido #${k.id}: ${calc.plano.nome} · ${calc.visitas} visita${calc.visitas > 1 ? 's' : ''} a partir de ${dataBR(m.inicio)} · ${brl(calc.total)}.${recado ? ' ' + recado : ''} Ainda vamos confirmar quem vai.`, '#/area');
    await auditar(req, 'Ajustou o pedido #' + k.id, `${brl(k.valor_total)} → ${brl(calc.total)}`);
    res.json({ ok: true, total: calc.total, de: Number(k.valor_total) });
  }));

  // ================================================================ 3. visita numa tela só
  async function podeVer(req, v) {
    if (['dono', 'admin', 'perfil'].includes(req.usuario.papel) || ehDono(req)) return true;
    return [v.cuidador_id, v.cuidador2_id].map(Number).includes(Number(req.usuario.id));
  }
  app.get('/api/admin/visita/:id', auth, h(async (req, res) => {
    const v = await db.get(`SELECT v.id, v.contrato_id, v.cliente_id, v.data::text AS data, v.horario, v.duracao_min, v.tipo, v.status, v.checkin_em, v.checkout_em, v.cuidador_id, v.cuidador2_id, v.recado, v.ponto_obs, v.local,
        e.nome AS cuidador, e2.nome AS cuidador2 FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id LEFT JOIN equipe e2 ON e2.id=v.cuidador2_id WHERE v.id=?`, [Number(req.params.id)]);
    if (!v) throw erro(404, 'Visita não encontrada.');
    if (!(await podeVer(req, v))) throw erro(403, 'Esta visita é de outra pessoa da equipe.');
    const cli = await db.get('SELECT id, nome, foto, telefone, rua, numero, complemento, bairro, cidade, como_entrar, observacoes, emergencia_nome, emergencia_tel, wifi_rede, wifi_senha FROM clientes WHERE id=?', [v.cliente_id]);
    if (cli) cli.wifi_senha = cli.wifi_senha && decifrar ? decifrar(cli.wifi_senha) : null;   // (v5.8.6) 📶
    const pets = await db.all('SELECT id, nome, especie, foto, raca, porte, comportamento, mordeu, racao, refeicoes, remedios, alergias FROM pets WHERE cliente_id=? AND ativo ORDER BY id', [v.cliente_id]);
    let rot = []; try { rot = (await rotinaDe(v.id)).rotina || []; } catch (e) { rot = []; }
    const d = await db.get("SELECT id, status, texto, publicado_em, expira_em FROM diario WHERE visita_id=? ORDER BY id DESC LIMIT 1", [v.id]);
    let midias = []; if (d) midias = await db.all('SELECT id, tipo, arquivo_id, capa_id, status, duracao FROM diario_midias WHERE diario_id=? ORDER BY ordem, id', [d.id]);
    const C = (await cfg('ponto')) || {};
    res.json({ visita: v, cliente: cli, pets, rotina: rot, diario: d ? { ...d, midias } : null, video: !!(Diario.ffmpeg && Diario.ffmpeg()), conf: { antes_min: Number(C.antes_min ?? 15) } });
  }));
  // a caixinha de fotos e vídeos: um registro do diário por visita (criado no primeiro toque)
  app.post('/api/admin/visita/:id/diario', auth, h(async (req, res) => {
    const v = await db.get('SELECT id, cliente_id, cuidador_id, cuidador2_id, data::text AS data FROM visitas WHERE id=?', [Number(req.params.id)]); if (!v) throw erro(404, 'Visita não encontrada.');
    if (!(await podeVer(req, v))) throw erro(403, 'Esta visita é de outra pessoa da equipe.');
    const d = await db.get('SELECT id, status FROM diario WHERE visita_id=? ORDER BY id DESC LIMIT 1', [v.id]);
    if (d) return res.json({ id: d.id, status: d.status });
    const r = await db.get('INSERT INTO diario (cliente_id, visita_id, equipe_id, data, hora) VALUES (?,?,?,?,?) RETURNING id, status', [v.cliente_id, v.id, req.usuario.id, v.data, horaSP()]);
    res.json(r);
  }));

  // ================================================================ 4. galeria do site
  const GAL_PADRAO = { ativo: true, titulo: 'Nossa galeria', subtitulo: 'Um pouquinho do dia a dia com os nossos clientes de quatro patas.', limite_mb: 150, video_max_s: 40 };
  const galConf = async () => Object.assign({}, GAL_PADRAO, (await cfg('galeria')) || {});
  async function galEspaco() {
    const r = await db.get('SELECT COALESCE(SUM(tamanho),0)::bigint AS b, COUNT(*) FILTER (WHERE tipo=\'foto\')::int AS fotos, COUNT(*) FILTER (WHERE tipo=\'video\')::int AS videos FROM galeria');
    return { bytes: Number(r.b), mb: Math.round(Number(r.b) / 1048576 * 10) / 10, fotos: r.fotos, videos: r.videos };
  }
  async function cabe(bytes) { const C = await galConf(); const e = await galEspaco(); const lim = Math.max(30, Number(C.limite_mb) || 150) * 1048576; if (e.bytes + bytes > lim) throw erro(400, `A galeria chegou no limite de ${C.limite_mb} MB. Apague alguns itens antigos (ou aumente o limite em Galeria › Ajustes).`); }
  const galItem = (g) => ({ id: g.id, tipo: g.tipo, legenda: g.legenda || '', url: g.arquivo_id ? '/api/arquivos/' + g.arquivo_id : null, capa: g.capa_id ? '/api/arquivos/' + g.capa_id : null,
    largura: g.largura, altura: g.altura, duracao: g.duracao, visivel: g.visivel, status: g.status, tamanho: g.tamanho, ordem: g.ordem, criado_em: g.criado_em });
  app.get('/api/publico/galeria', h(async (req, res) => {
    const C = await galConf(); if (C.ativo === false) return res.json({ ativo: false, itens: [] });
    const l = await db.all("SELECT * FROM galeria WHERE visivel AND status='pronto' ORDER BY ordem, id DESC LIMIT 120");
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({ ativo: true, titulo: C.titulo, subtitulo: C.subtitulo, itens: l.map(galItem).map(({ visivel, status, tamanho, ordem, ...x }) => x) });
  }));
  app.get('/api/admin/galeria', auth, h(async (req, res) => {
    const l = await db.all('SELECT * FROM galeria ORDER BY ordem, id DESC');
    res.json({ itens: l.map(galItem), conf: await galConf(), espaco: await galEspaco(), video: !!(Diario.ffmpeg && Diario.ffmpeg()) });
  }));
  app.post('/api/admin/galeria/foto', auth, h(async (req, res) => {
    const b = req.body || {}; const tam = Math.round(String(b.dataUrl || '').length * 0.75); await cabe(tam);
    const aid = await guardarArquivo({ dataUrl: b.dataUrl, tipo: 'galeria', dono_tipo: 'galeria', dono_id: null, publico: true });
    const t = await db.get('SELECT tamanho FROM arquivos WHERE id=?', [aid]);
    const mn = await db.get('SELECT COALESCE(MIN(ordem),0) - 1 AS o FROM galeria');
    const g = await db.get("INSERT INTO galeria (tipo, arquivo_id, legenda, tamanho, largura, altura, ordem, criado_por) VALUES ('foto',?,?,?,?,?,?,?) RETURNING *",
      [aid, txt(b.legenda, 200), t.tamanho, Number(b.largura) || null, Number(b.altura) || null, Number(mn.o), req.usuario.id]);
    await auditar(req, 'Pôs uma foto na galeria do site', g.legenda || ''); res.json(galItem(g));
  }));
  let filaGal = Promise.resolve();
  app.post('/api/admin/galeria/video', auth, h(async (req, res) => {
    const tipo = String(req.get('content-type') || ''); if (!/^video\//.test(tipo)) throw erro(400, 'Envie um vídeo.');
    const MAX = 150 * 1024 * 1024; const tam = Number(req.get('content-length') || 0); if (tam > MAX) throw erro(400, 'Vídeo grande demais. Grave um vídeo mais curto (até 1 minuto).');
    const FF = Diario.ffmpeg && Diario.ffmpeg(); if (!FF && tam > 15 * 1024 * 1024) throw erro(400, 'Vídeo grande demais (máximo 15 MB).');
    await cabe(Math.min(tam, 8 * 1024 * 1024));
    const arq = path.join(os.tmpdir(), `galeria-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await new Promise((ok, falhou) => { let n = 0; const w = fs.createWriteStream(arq);
      req.on('data', (ch) => { n += ch.length; if (n > MAX) { req.destroy(); w.destroy(); falhou(erro(400, 'Vídeo grande demais.')); } });
      req.pipe(w); w.on('finish', ok); w.on('error', falhou); req.on('error', falhou); });
    if (fs.statSync(arq).size < 1000) { fs.unlink(arq, () => {}); throw erro(400, 'O vídeo chegou vazio. Tente de novo.'); }
    const legenda = txt(decodeURIComponent(String(req.get('x-legenda') || '')), 200);
    const mn = await db.get('SELECT COALESCE(MIN(ordem),0) - 1 AS o FROM galeria');
    if (!FF) {
      const buf = fs.readFileSync(arq); fs.unlink(arq, () => {});
      const a = await db.get("INSERT INTO arquivos (dono_tipo, tipo, publico, mime, dados, tamanho) VALUES ('galeria','video',TRUE,?,?,?) RETURNING id", [tipo.split(';')[0], buf, buf.length]);
      const g = await db.get("INSERT INTO galeria (tipo, arquivo_id, legenda, tamanho, ordem, criado_por) VALUES ('video',?,?,?,?,?) RETURNING *", [a.id, legenda, buf.length, Number(mn.o), req.usuario.id]);
      return res.json(galItem(g));
    }
    const g = await db.get("INSERT INTO galeria (tipo, legenda, status, ordem, criado_por) VALUES ('video',?, 'processando', ?, ?) RETURNING *", [legenda, Number(mn.o), req.usuario.id]);
    filaGal = filaGal.then(async () => {
      const saida = arq + '-720.mp4', capa = arq + '-capa.jpg';
      try {
        const C = await galConf(); const max = Math.max(5, Math.min(90, Number(C.video_max_s) || 40));
        const se = await Diario.rodar(['-hide_banner', '-y', '-i', arq, '-t', String(max), '-vf', "scale=w='if(gt(iw,ih),-2,min(720,trunc(iw/2)*2))':h='if(gt(iw,ih),min(720,trunc(ih/2)*2),-2)'",
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p', '-threads', '1', '-c:a', 'aac', '-b:a', '64k', '-ac', '1', '-movflags', '+faststart', saida], 600000);
        const dur = Math.min(max, Diario.duracaoDe(se) || max);
        await Diario.rodar(['-hide_banner', '-y', '-ss', dur > 1.5 ? '1' : '0', '-i', saida, '-frames:v', '1', '-vf', 'scale=720:-2', '-q:v', '4', capa], 60000).catch(() => null);
        const buf = fs.readFileSync(saida);
        const a = await db.get("INSERT INTO arquivos (dono_tipo, tipo, publico, mime, dados, tamanho) VALUES ('galeria','video',TRUE,'video/mp4',?,?) RETURNING id", [buf, buf.length]);
        let capaId = null, tc = 0; if (fs.existsSync(capa)) { const cb = fs.readFileSync(capa); tc = cb.length; capaId = (await db.get("INSERT INTO arquivos (dono_tipo, tipo, publico, mime, dados, tamanho) VALUES ('galeria','capa',TRUE,'image/jpeg',?,?) RETURNING id", [cb, cb.length])).id; }
        const ok = await db.get("UPDATE galeria SET arquivo_id=?, capa_id=?, status='pronto', duracao=?, tamanho=? WHERE id=? RETURNING id", [a.id, capaId, Math.round(dur * 10) / 10, buf.length + tc, g.id]);
        if (!ok) await db.run('DELETE FROM arquivos WHERE id = ANY(?::int[])', [[a.id, capaId].filter(Boolean)]);
      } catch (e) { console.error('galeria/vídeo:', e.message); await db.run("UPDATE galeria SET status='erro' WHERE id=?", [g.id]).catch(() => {}); }
      finally { for (const f of [arq, saida, capa]) fs.unlink(f, () => {}); }
    });
    await auditar(req, 'Pôs um vídeo na galeria do site', legenda || ''); res.json(galItem(g));
  }));
  app.put('/api/admin/galeria/:id', auth, h(async (req, res) => {
    const b = req.body || {}; const g = await db.get('SELECT * FROM galeria WHERE id=?', [Number(req.params.id)]); if (!g) throw erro(404, 'Item não encontrado.');
    await db.run('UPDATE galeria SET legenda=?, visivel=? WHERE id=?', ['legenda' in b ? txt(b.legenda, 200) : g.legenda, 'visivel' in b ? !!b.visivel : g.visivel, g.id]);
    res.json({ ok: true });
  }));
  app.post('/api/admin/galeria/ordem', auth, h(async (req, res) => {
    const ids = (Array.isArray((req.body || {}).ids) ? req.body.ids : []).map(Number).filter(Boolean).slice(0, 500);
    await db.tx(async (t) => { for (let i = 0; i < ids.length; i++) await t.run('UPDATE galeria SET ordem=? WHERE id=?', [i, ids[i]]); });
    res.json({ ok: true });
  }));
  app.delete('/api/admin/galeria/:id', auth, h(async (req, res) => {
    const g = await db.get('SELECT * FROM galeria WHERE id=?', [Number(req.params.id)]); if (!g) throw erro(404, 'Item não encontrado.');
    await db.run('DELETE FROM galeria WHERE id=?', [g.id]); const a = [g.arquivo_id, g.capa_id].filter(Boolean); if (a.length) await db.run('DELETE FROM arquivos WHERE id = ANY(?::int[])', [a]);
    await auditar(req, 'Tirou um item da galeria do site', g.legenda || g.tipo); res.json({ ok: true });
  }));
  app.put('/api/admin/galeria-config', auth, h(async (req, res) => {
    const b = req.body || {}; const v = { ativo: b.ativo !== false, titulo: txt(b.titulo, 80) || GAL_PADRAO.titulo, subtitulo: txt(b.subtitulo, 200),
      limite_mb: Math.max(30, Math.min(400, Math.round(Number(b.limite_mb) || 150))), video_max_s: Math.max(5, Math.min(90, Math.round(Number(b.video_max_s) || 40))) };
    await salvarCfg('galeria', v); res.json(v);
  }));
  setTimeout(() => db.run("UPDATE galeria SET status='erro' WHERE status='processando'").catch(() => {}), 15000);

  return { montar, entradasDe };
};
