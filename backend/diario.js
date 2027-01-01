// (v4.2) 📸 Diário do pet: registro de presença com fotos e vídeos, por cliente, dia e horário.
// O painel monta o registro (rascunho), sobe fotos e vídeos e publica: o cliente vê na hora.
// Custo zero: tudo fica no próprio banco, as fotos chegam já reduzidas, os vídeos são convertidos
// para 480p (curtos) e tudo se apaga sozinho depois de X dias; se passar do limite de espaço,
// os registros mais antigos saem primeiro. Nada vai para o Cloudflare.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

let FFMPEG = null;
try { const f = require('ffmpeg-static'); if (f && fs.existsSync(f)) FFMPEG = f; } catch (e) { /* sem o pacote */ }
if (!FFMPEG) for (const c of ['/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg']) if (fs.existsSync(c)) { FFMPEG = c; break; }

const PADRAO = { dias: 15, limite_mb: 300, video_max_s: 30 };
const VIDEO_BRUTO_MAX = 150 * 1024 * 1024;   // o arquivo original que chega do celular
const SEM_FFMPEG_MAX = 15 * 1024 * 1024;

function rodar(args, ms) {
  return new Promise((ok, falhou) => {
    execFile(FFMPEG, args, { timeout: ms || 300000, maxBuffer: 8 * 1024 * 1024 }, (e, so, se) => (e ? falhou(Object.assign(e, { saida: String(se || '').slice(-800) })) : ok(String(se || ''))));
  });
}
const duracaoDe = (saida) => { const m = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(saida || ''); return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null; };

module.exports = function ({ avisar, app, db, cfg, salvarCfg, h, erro, txt, auth, authCli, guardarArquivo, auditar, moverParaR2, apagarDoR2 }) {
  const r2Mover = (ids) => { if (moverParaR2) moverParaR2(ids).catch(() => {}); };   // (v5.8.27) ☁️ vai para o R2 em segundo plano
  const r2Apagar = async (ids) => { if (apagarDoR2) await apagarDoR2(ids).catch(() => {}); };
  const notificar = (cid, titulo, texto, link) => avisar(cid, titulo, texto, link);
  const conf = async () => Object.assign({}, PADRAO, (await cfg('diario')) || {});
  const DIA = /^\d{4}-\d{2}-\d{2}$/, HH = /^([01]\d|2[0-3]):[0-5]\d$/;
  async function registro(id) { const r = await db.get('SELECT *, data::text AS data FROM diario WHERE id=?', [Number(id)]); if (!r) throw erro(404, 'Registro não encontrado.'); return r; }
  const midiasDe = (ids, soProntas) => (ids.length ? db.all(`SELECT id, diario_id, tipo, arquivo_id, capa_id, status, duracao, largura, altura, tamanho, ordem, nome, mime FROM diario_midias WHERE diario_id = ANY(?::int[]) ${soProntas ? "AND status='pronto'" : ''} ORDER BY ordem, id`, [ids]) : Promise.resolve([]));
  async function comMidias(lista, soProntas) {
    const ms = await midiasDe(lista.map((r) => r.id), soProntas); for (const r of lista) r.midias = ms.filter((m) => m.diario_id === r.id); return lista;
  }
  async function apagarRegistro(id) {
    const ms = await db.all('SELECT arquivo_id, capa_id FROM diario_midias WHERE diario_id=?', [id]);
    const arqs = ms.flatMap((m) => [m.arquivo_id, m.capa_id]).filter(Boolean);
    if (arqs.length) { await r2Apagar(arqs); await db.run('DELETE FROM arquivos WHERE id = ANY(?::int[])', [arqs]); }
    await db.run('DELETE FROM diario WHERE id=?', [id]);
  }
  async function espaco() {
    const r = await db.get(`SELECT COALESCE(SUM(a.tamanho),0)::bigint AS bytes, COUNT(*) FILTER (WHERE m.tipo='foto')::int AS fotos, COUNT(*) FILTER (WHERE m.tipo='video')::int AS videos
      FROM diario_midias m LEFT JOIN arquivos a ON a.id = m.arquivo_id OR a.id = m.capa_id`);
    return { bytes: Number(r.bytes), mb: Math.round(Number(r.bytes) / 1048576 * 10) / 10, fotos: r.fotos, videos: r.videos };
  }
  // limpeza: vencidos, rascunhos esquecidos e, se passar do limite, os mais antigos
  async function limpar() {
    const C = await conf(); let n = 0;
    for (const r of await db.all("SELECT id FROM diario WHERE (status='publicado' AND expira_em < NOW()) OR (status='rascunho' AND criado_em < NOW() - INTERVAL '3 days')")) { await apagarRegistro(r.id); n++; }
    let e = await espaco(); const lim = Math.max(50, Number(C.limite_mb) || 300) * 1048576;
    while (e.bytes > lim) {
      const r = await db.get("SELECT id FROM diario WHERE status='publicado' ORDER BY publicado_em LIMIT 1"); if (!r) break;
      await apagarRegistro(r.id); n++; e = await espaco();
    }
    return n;
  }
  // fila de vídeos: um por vez, para não pesar o servidor
  let fila = Promise.resolve();
  function converter(midiaId, entrada, clienteId) {
    fila = fila.then(async () => {
      const saida = entrada + '-480.mp4', capa = entrada + '-capa.jpg';
      try {
        const C = await conf(); const max = Math.max(5, Math.min(60, Number(C.video_max_s) || 30));
        const se = await rodar(['-hide_banner', '-y', '-i', entrada, '-t', String(max), '-vf', "scale=w='if(gt(iw,ih),-2,min(480,trunc(iw/2)*2))':h='if(gt(iw,ih),min(480,trunc(ih/2)*2),-2)'",
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '31', '-pix_fmt', 'yuv420p', '-threads', '1', '-c:a', 'aac', '-b:a', '48k', '-ac', '1', '-movflags', '+faststart', saida], 600000);
        const dur = Math.min(max, duracaoDe(se) || max);
        await rodar(['-hide_banner', '-y', '-ss', dur > 1.5 ? '1' : '0', '-i', saida, '-frames:v', '1', '-vf', 'scale=640:-2', '-q:v', '5', capa], 60000).catch(() => null);
        const buf = fs.readFileSync(saida);
        const a = await db.get("INSERT INTO arquivos (dono_tipo, dono_id, tipo, publico, mime, dados, tamanho) VALUES ('diario', ?, 'video', FALSE, 'video/mp4', ?, ?) RETURNING id", [clienteId, buf, buf.length]);
        let capaId = null; if (fs.existsSync(capa)) { const cb = fs.readFileSync(capa); capaId = (await db.get("INSERT INTO arquivos (dono_tipo, dono_id, tipo, publico, mime, dados, tamanho) VALUES ('diario', ?, 'capa', FALSE, 'image/jpeg', ?, ?) RETURNING id", [clienteId, cb, cb.length])).id; }
        const ok = await db.get("UPDATE diario_midias SET arquivo_id=?, capa_id=?, status='pronto', duracao=?, tamanho=? WHERE id=? RETURNING id", [a.id, capaId, Math.round(dur * 10) / 10, buf.length, midiaId]);
        if (ok) r2Mover([a.id, capaId].filter(Boolean));
        if (!ok) await db.run('DELETE FROM arquivos WHERE id = ANY(?::int[])', [[a.id, capaId].filter(Boolean)]);   // apagaram o vídeo enquanto convertia
        // registro já publicado? o vídeo aparece para o cliente
        await db.run("UPDATE arquivos SET dono_tipo='cliente' WHERE id = ANY(?::int[]) AND EXISTS (SELECT 1 FROM diario_midias m JOIN diario d ON d.id=m.diario_id WHERE m.id=? AND d.status='publicado')", [[a.id, capaId].filter(Boolean), midiaId]);
      } catch (e) {
        console.error('diário/vídeo:', e.message, e.saida || '');
        await db.run("UPDATE diario_midias SET status='erro' WHERE id=?", [midiaId]).catch(() => {});
      } finally { for (const f of [entrada, saida, capa]) fs.unlink(f, () => {}); }
    });
    return fila;
  }

  // ------------------------------------------------ painel
  app.get('/api/admin/diario/clientes', auth, h(async (req, res) => {
    const b = txt(req.query.busca, 60); const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    // (v5.8.30) perfil (TuTu / CARINA) e freelancer: SÓ os clientes que a pessoa atendeu ou vai atender (nunca a lista toda)
    const so = ['perfil', 'freelancer'].includes(req.usuario.papel) ? Number(req.usuario.id) : 0;
    const l = await db.all(`SELECT c.id, c.nome, c.foto, c.bairro,
        (SELECT json_agg(json_build_object('id', p.id, 'nome', p.nome, 'especie', p.especie, 'foto', p.foto, 'cores', p.cores) ORDER BY p.id) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets,
        (SELECT COUNT(DISTINCT d.data)::int FROM diario d WHERE d.cliente_id=c.id) AS paginas,
        (SELECT MAX(v.data)::text FROM visitas v WHERE v.cliente_id=c.id AND v.data <= ?::date AND v.status<>'cancelada' ${so ? `AND (v.cuidador_id=${so} OR v.cuidador2_id=${so})` : ''}) AS ultima_visita,
        (SELECT json_agg(v.horario ORDER BY v.horario) FROM visitas v WHERE v.cliente_id=c.id AND v.data=?::date AND v.status<>'cancelada') AS hoje,
        (SELECT MAX(d.data)::text FROM diario d WHERE d.cliente_id=c.id) AS ultimo,
        (SELECT COUNT(*)::int FROM diario d WHERE d.cliente_id=c.id AND d.status='rascunho') AS rascunhos,
        (SELECT COUNT(*)::int FROM diario d WHERE d.cliente_id=c.id AND d.status='publicado') AS publicados
      FROM clientes c WHERE c.status <> 'excluido' ${b ? 'AND (c.nome ILIKE ? OR EXISTS (SELECT 1 FROM pets pp WHERE pp.cliente_id=c.id AND pp.ativo AND pp.nome ILIKE ?))' : ''}
        ${so ? `AND EXISTS (SELECT 1 FROM visitas vv WHERE vv.cliente_id=c.id AND (vv.cuidador_id=${so} OR vv.cuidador2_id=${so}) AND vv.status<>'cancelada')` : ''}
      ORDER BY (SELECT COUNT(*) FROM visitas v WHERE v.cliente_id=c.id AND v.data=?::date AND v.status<>'cancelada') DESC,
        (SELECT MAX(v.data) FROM visitas v WHERE v.cliente_id=c.id AND v.data <= ?::date) DESC NULLS LAST, c.nome LIMIT 200`, b ? [hoje, hoje, '%' + b + '%', '%' + b + '%', hoje, hoje] : [hoje, hoje, hoje, hoje]);
    res.json({ clientes: l, espaco: so ? null : await espaco(), conf: await conf(), video: !!FFMPEG, so_meus: !!so, eu: Number(req.usuario.id) });
  }));
  app.get('/api/admin/diario/cliente/:id', auth, h(async (req, res) => {
    const so = ['perfil', 'freelancer'].includes(req.usuario.papel) ? Number(req.usuario.id) : 0;   // (v5.8.30) sem telefone para perfil/freelancer (não conversam com o cliente)
    const cli = await db.get(`SELECT id, nome, foto, ${so ? '' : 'telefone, '}bairro FROM clientes WHERE id=?`, [Number(req.params.id)]); if (!cli) throw erro(404, 'Cliente não encontrado.');
    const pets = await db.all('SELECT id, nome, especie, foto, cores, raca FROM pets WHERE cliente_id=? AND ativo ORDER BY id', [cli.id]);
    const pode = !so || !!(await db.get("SELECT 1 AS ok FROM visitas WHERE cliente_id=? AND (cuidador_id=? OR cuidador2_id=?) AND data > CURRENT_DATE - 30 AND status<>'cancelada' LIMIT 1", [cli.id, so, so]));
    const visitas = await db.all(`SELECT v.id, v.data::text AS data, v.horario, v.duracao_min, e.nome AS cuidador FROM visitas v LEFT JOIN equipe e ON e.id=v.cuidador_id
      WHERE v.cliente_id=? AND v.data BETWEEN (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - 7 AND (NOW() AT TIME ZONE 'America/Sao_Paulo')::date + 1 AND v.status<>'cancelada' ORDER BY v.data DESC, v.horario`, [cli.id]);
    const regs = await comMidias(await db.all('SELECT d.*, d.data::text AS data, e.nome AS por FROM diario d LEFT JOIN equipe e ON e.id=d.equipe_id WHERE d.cliente_id=? ORDER BY d.data DESC, d.hora DESC NULLS LAST, d.id DESC LIMIT 120', [cli.id]));
    res.json({ cliente: cli, pets, visitas, registros: regs, conf: await conf(), video: !!FFMPEG, eu: Number(req.usuario.id), so_meus: !!so, pode_registrar: pode });
  }));
  app.post('/api/admin/diario', auth, h(async (req, res) => {
    const b = req.body || {}; const cli = await db.get('SELECT id FROM clientes WHERE id=?', [Number(b.cliente_id)]); if (!cli) throw erro(400, 'Escolha o cliente.');
    if (!DIA.test(b.data || '')) throw erro(400, 'Escolha o dia.'); if (b.hora && !HH.test(b.hora)) throw erro(400, 'Horário inválido.');
    const v = b.visita_id ? await db.get('SELECT id FROM visitas WHERE id=? AND cliente_id=?', [Number(b.visita_id), cli.id]) : null;
    const r = await db.get('INSERT INTO diario (cliente_id, visita_id, equipe_id, data, hora, texto) VALUES (?,?,?,?,?,?) RETURNING id', [cli.id, v ? v.id : null, req.usuario.id, b.data, b.hora || null, txt(b.texto, 1500)]);
    res.json({ id: r.id });
  }));
  app.put('/api/admin/diario/:id', auth, h(async (req, res) => {
    const r = await registro(req.params.id); const b = req.body || {};
    if (b.data != null && !DIA.test(b.data)) throw erro(400, 'Dia inválido.'); if (b.hora && !HH.test(b.hora)) throw erro(400, 'Horário inválido.');
    await db.run('UPDATE diario SET data=COALESCE(?, data), hora=?, texto=? WHERE id=?', [b.data || null, b.hora === undefined ? r.hora : (b.hora || null), b.texto === undefined ? r.texto : txt(b.texto, 1500), r.id]);
    res.json({ ok: true });
  }));
  app.delete('/api/admin/diario/:id', auth, h(async (req, res) => { const r = await registro(req.params.id); await apagarRegistro(r.id); await auditar(req, 'Apagou registro do diário', 'Cliente #' + r.cliente_id); res.json({ ok: true }); }));
  app.post('/api/admin/diario/:id/foto', auth, h(async (req, res) => {
    const r = await registro(req.params.id); const n = Number((await db.get('SELECT COUNT(*) AS n FROM diario_midias WHERE diario_id=?', [r.id])).n); if (n >= 30) throw erro(400, 'No máximo 30 fotos e vídeos por registro.');
    const aid = await guardarArquivo({ dataUrl: (req.body || {}).dataUrl, tipo: 'diario', dono_tipo: r.status === 'publicado' ? 'cliente' : 'diario', dono_id: r.cliente_id }); r2Mover([aid]);
    const t = await db.get('SELECT tamanho FROM arquivos WHERE id=?', [aid]);
    const m = await db.get("INSERT INTO diario_midias (diario_id, tipo, arquivo_id, status, tamanho, ordem, largura, altura) VALUES (?, 'foto', ?, 'pronto', ?, ?, ?, ?) RETURNING id", [r.id, aid, t.tamanho, n, Number((req.body || {}).largura) || null, Number((req.body || {}).altura) || null]);
    res.json({ id: m.id, arquivo_id: aid });
  }));
  // (v5.8.36) 📎 QUALQUER ARQUIVO (PDF, foto que o celular não abre, documento…): guarda como veio, sem converter
  db.run('ALTER TABLE diario_midias ADD COLUMN IF NOT EXISTS nome TEXT').catch(() => {}); db.run('ALTER TABLE diario_midias ADD COLUMN IF NOT EXISTS mime TEXT').catch(() => {});
  const ARQ_MAX = 25 * 1048576;
  const mimeDe = (buf, dado) => { const h = buf.slice(0, 12); const hx = h.toString('hex');
    if (hx.startsWith('ffd8ff')) return 'image/jpeg'; if (hx.startsWith('89504e47')) return 'image/png'; if (h.slice(0, 4).toString() === 'RIFF' && h.slice(8, 12).toString() === 'WEBP') return 'image/webp';
    if (h.slice(0, 3).toString() === 'GIF') return 'image/gif'; if (h.slice(0, 4).toString() === '%PDF') return 'application/pdf';
    if (h.slice(4, 8).toString() === 'ftyp') { const b = h.slice(8, 12).toString(); if (/^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(b)) return 'image/heic'; if (/^(avif|avis)$/.test(b)) return 'image/avif'; return /^(qt  )$/.test(b) ? 'video/quicktime' : 'video/mp4'; }
    // o resto (Word, Excel, áudio, texto…) é guardado como veio, mas sempre entregue para BAIXAR (nunca abre como página: segurança)
    const d = String(dado || '').toLowerCase().split(';')[0].trim(); return /^(audio\/[a-z0-9.+-]+|video\/(mp4|quicktime|webm|3gpp))$/.test(d) ? d : 'application/octet-stream'; };
  app.post('/api/admin/diario/:id/arquivo', auth, h(async (req, res) => {
    const r = await registro(req.params.id); const n = Number((await db.get('SELECT COUNT(*) AS n FROM diario_midias WHERE diario_id=?', [r.id])).n); if (n >= 30) throw erro(400, 'No máximo 30 fotos, vídeos e arquivos por registro.');
    const tam = Number(req.get('content-length') || 0); if (tam > ARQ_MAX) throw erro(400, 'Arquivo grande demais (máximo 25 MB).');
    const partes = []; let total = 0;
    await new Promise((ok, falhou) => { req.on('data', (c) => { total += c.length; if (total > ARQ_MAX) { req.destroy(); falhou(erro(400, 'Arquivo grande demais (máximo 25 MB).')); } else partes.push(c); }); req.on('end', ok); req.on('error', falhou); });
    const buf = Buffer.concat(partes); if (buf.length < 20) throw erro(400, 'O arquivo chegou vazio. Tente de novo.');
    let nome = ''; try { nome = decodeURIComponent(String(req.get('x-nome') || '')); } catch (e) { nome = ''; }
    nome = nome.replace(/[\\/\u0000-\u001f<>:"|?*]+/g, ' ').trim().slice(0, 120) || 'arquivo';
    const mime = mimeDe(buf, req.get('content-type'));
    const tipoM = /^image\//.test(mime) ? 'arquivo' : 'arquivo';
    const a = await db.get('INSERT INTO arquivos (dono_tipo, dono_id, tipo, publico, mime, dados, tamanho) VALUES (?,?,?,FALSE,?,?,?) RETURNING id', [r.status === 'publicado' ? 'cliente' : 'diario', r.cliente_id, 'diario', mime, buf, buf.length]);
    const m = await db.get("INSERT INTO diario_midias (diario_id, tipo, arquivo_id, status, tamanho, ordem, nome, mime) VALUES (?, ?, ?, 'pronto', ?, ?, ?, ?) RETURNING id", [r.id, tipoM, a.id, buf.length, n, nome, mime]); r2Mover([a.id]);
    res.json({ id: m.id, arquivo_id: a.id, tipo: tipoM, nome, mime, status: 'pronto' });
  }));
  // vídeo: chega cru (o arquivo do celular), vai para um arquivo temporário e entra na fila de conversão
  app.post('/api/admin/diario/:id/video', auth, h(async (req, res) => {
    const r = await registro(req.params.id); const n = Number((await db.get('SELECT COUNT(*) AS n FROM diario_midias WHERE diario_id=?', [r.id])).n); if (n >= 30) throw erro(400, 'No máximo 30 fotos e vídeos por registro.');
    const tipo = String(req.get('content-type') || ''); if (!/^video\//.test(tipo)) throw erro(400, 'Envie um vídeo.');
    const tam = Number(req.get('content-length') || 0); if (tam > VIDEO_BRUTO_MAX) throw erro(400, 'Vídeo grande demais. Grave um vídeo mais curto (até 1 minuto).');
    if (!FFMPEG && tam > SEM_FFMPEG_MAX) throw erro(400, 'Vídeo grande demais (máximo 15 MB).');
    const arq = path.join(os.tmpdir(), `diario-${r.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await new Promise((ok, falhou) => { let n2 = 0; const w = fs.createWriteStream(arq);
      req.on('data', (c) => { n2 += c.length; if (n2 > VIDEO_BRUTO_MAX) { req.destroy(); w.destroy(); falhou(erro(400, 'Vídeo grande demais.')); } });
      req.pipe(w); w.on('finish', ok); w.on('error', falhou); req.on('error', falhou); });
    const bytes = fs.statSync(arq).size; if (bytes < 1000) { fs.unlink(arq, () => {}); throw erro(400, 'O vídeo chegou vazio. Tente de novo.'); }
    if (!FFMPEG) {   // sem conversor: guarda como veio (pequeno)
      const buf = fs.readFileSync(arq); fs.unlink(arq, () => {});
      const a = await db.get('INSERT INTO arquivos (dono_tipo, dono_id, tipo, publico, mime, dados, tamanho) VALUES (?,?,?,FALSE,?,?,?) RETURNING id', [r.status === 'publicado' ? 'cliente' : 'diario', r.cliente_id, 'video', tipo.split(';')[0], buf, buf.length]);
      const m = await db.get("INSERT INTO diario_midias (diario_id, tipo, arquivo_id, status, tamanho, ordem) VALUES (?, 'video', ?, 'pronto', ?, ?) RETURNING id", [r.id, a.id, buf.length, n]); r2Mover([a.id]);
      return res.json({ id: m.id, status: 'pronto' });
    }
    const m = await db.get("INSERT INTO diario_midias (diario_id, tipo, status, ordem) VALUES (?, 'video', 'processando', ?) RETURNING id", [r.id, n]);
    converter(m.id, arq, r.cliente_id);
    res.json({ id: m.id, status: 'processando' });
  }));
  app.get('/api/admin/diario/:id/status', auth, h(async (req, res) => { const r = await registro(req.params.id); res.json((await comMidias([r]))[0]); }));
  app.delete('/api/admin/diario/midia/:mid', auth, h(async (req, res) => {
    const m = await db.get('SELECT * FROM diario_midias WHERE id=?', [Number(req.params.mid)]); if (!m) throw erro(404, 'Foto não encontrada.');
    await db.run('DELETE FROM diario_midias WHERE id=?', [m.id]); const arqs = [m.arquivo_id, m.capa_id].filter(Boolean); if (arqs.length) { await r2Apagar(arqs); await db.run('DELETE FROM arquivos WHERE id = ANY(?::int[])', [arqs]); }
    res.json({ ok: true });
  }));
  app.post('/api/admin/diario/:id/publicar', auth, h(async (req, res) => {
    const r = await registro(req.params.id); const ms = await midiasDe([r.id]);
    if (ms.some((m) => m.status === 'processando')) throw erro(400, 'Espere os vídeos ficarem prontos (alguns segundos) e publique de novo.');
    if (!ms.some((m) => m.status === 'pronto') && !String(r.texto || '').trim()) throw erro(400, 'Coloque pelo menos uma foto, um vídeo ou um recado.');
    const C = await conf(); const dias = Math.max(1, Math.min(90, Number(C.dias) || 15));
    await db.run(`UPDATE diario SET status='publicado', publicado_em=COALESCE(publicado_em, NOW()), expira_em=NOW() + (? || ' days')::interval WHERE id=?`, [String(dias), r.id]);
    const arqs = ms.flatMap((m) => [m.arquivo_id, m.capa_id]).filter(Boolean);
    if (arqs.length) await db.run("UPDATE arquivos SET dono_tipo='cliente', dono_id=? WHERE id = ANY(?::int[])", [r.cliente_id, arqs]);
    await db.run("DELETE FROM diario_midias WHERE diario_id=? AND status='erro'", [r.id]);
    const nf = ms.filter((m) => m.tipo === 'foto' && m.status === 'pronto').length, nv = ms.filter((m) => m.tipo === 'video' && m.status === 'pronto').length;
    const oq = [nf ? `${nf} foto${nf > 1 ? 's' : ''}` : '', nv ? `${nv} vídeo${nv > 1 ? 's' : ''}` : ''].filter(Boolean).join(' e ') || 'um recado';
    notificar(r.cliente_id, 'Novidades do seu pet 📸', `Chegaram ${oq} de ${r.data.split('-').reverse().slice(0, 2).join('/')}${r.hora ? ' às ' + r.hora : ''}.`, '#/area/diario');
    await auditar(req, 'Publicou no diário', `Cliente #${r.cliente_id} · ${oq}`); limpar().catch(() => {});
    res.json({ ok: true, expira_em: new Date(Date.now() + dias * 864e5).toISOString() });
  }));
  app.put('/api/admin/diario-config', auth, h(async (req, res) => {
    const b = req.body || {}; const v = { dias: Math.max(1, Math.min(90, Math.round(Number(b.dias) || 15))), limite_mb: Math.max(50, Math.min(400, Math.round(Number(b.limite_mb) || 300))), video_max_s: Math.max(5, Math.min(60, Math.round(Number(b.video_max_s) || 30))) };
    await salvarCfg('diario', v); const n = await limpar(); res.json({ ...v, apagados: n, espaco: await espaco() });
  }));

  // ------------------------------------------------ cliente
  app.get('/api/cliente/diario', authCli, h(async (req, res) => {
    const l = await comMidias(await db.all("SELECT d.id, d.visita_id, d.data::text AS data, d.hora, d.texto, d.publicado_em, d.expira_em, CASE WHEN e.papel='dono' THEN 'Equipe' ELSE e.nome END AS por FROM diario d LEFT JOIN equipe e ON e.id=d.equipe_id WHERE d.cliente_id=? AND d.status='publicado' AND d.expira_em > NOW() ORDER BY d.data DESC, d.hora DESC NULLS LAST, d.id DESC LIMIT 100", [req.usuario.id]), true);
    for (const r of l) if (r.por) r.por = String(r.por).split(' ')[0];
    res.json({ registros: l.filter((r) => r.midias.length || r.texto), dias: (await conf()).dias });
  }));

  // vídeos que estavam convertendo quando o servidor reiniciou: marca erro (o painel mostra "enviar de novo")
  db.run("UPDATE diario_midias SET status='erro' WHERE status='processando'").catch(() => {});
  setTimeout(() => limpar().catch(() => {}), 30000); setInterval(() => limpar().catch(() => {}), 6 * 3600000);   // (v5.8.19) 💤 de 6 em 6 h (antes de hora em hora acordava o banco)
  return { limpar, espaco, temVideo: () => !!FFMPEG };
};
module.exports.PADRAO = PADRAO;
// (v4.8) a galeria do site usa o mesmo conversor de vídeo
module.exports.ffmpeg = () => FFMPEG;
module.exports.rodar = rodar;
module.exports.duracaoDe = duracaoDe;
