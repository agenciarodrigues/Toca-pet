'use strict';
// (v5.8.43) 💛 DIÁRIO COM REAÇÕES E COMENTÁRIOS + ⭐ AVALIAÇÃO FINAL (serviço e app) + 📰 MURAL DOS TUTORES no site
//  • Cada página do diário (uma visita, ou um registro solto) recebe UMA reação animada do tutor (vale como "visto") e comentários.
//  • Quando a última escala de um cuidado termina, o tutor avalia (obrigatório, não fecha): estrelas + comentário do serviço
//    e estrelas + toques rápidos + comentário do app. O Administrador escolhe o que vai para o site (serviço, app ou os dois) e pode editar o texto.
const REACOES = { amei: '❤️', fofo: '😻', perfeito: '👏', haha: '😂', naogostei: '😕' };
const ROT_REACAO = { amei: 'Amei', fofo: 'Que fofo', perfeito: 'Perfeito', haha: 'Haha', naogostei: 'Não gostei' };
const TAGS_APP = ['Fácil de usar', 'Pagar foi fácil', 'Rápido', 'Sem anúncios', 'Bonito', 'Avisos na hora', 'Ficou lento', 'Achei confuso'];

module.exports = function (c) {
  const { app, db, h, erro, txt, auth, authCli, auditar } = c;
  const soDono = (req) => { if (!req.usuario || req.usuario.papel !== 'dono') throw erro(403, 'Só o perfil Administrador faz isso.'); };
  const avisarAdm = (...a) => { try { if (c.avisarAdmin) c.avisarAdmin(...a); } catch (e) { /* ok */ } };
  const nome1 = (t) => String(t || '').trim().split(/\s+/)[0];

  db.run(`
    CREATE TABLE IF NOT EXISTS diario_reacoes (id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, alvo TEXT NOT NULL,
      visita_id INTEGER, diario_id INTEGER, reacao TEXT NOT NULL, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE (cliente_id, alvo));
    CREATE TABLE IF NOT EXISTS diario_comentarios (id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, alvo TEXT NOT NULL,
      visita_id INTEGER, diario_id INTEGER, texto TEXT NOT NULL, resposta TEXT, respondido_por TEXT, respondido_em TIMESTAMPTZ, visto_adm BOOLEAN NOT NULL DEFAULT FALSE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW());
    CREATE INDEX IF NOT EXISTS diario_coment_cli ON diario_comentarios (cliente_id, alvo);
    ALTER TABLE avaliacoes ADD COLUMN IF NOT EXISTS contrato_id INTEGER;
    ALTER TABLE avaliacoes ADD COLUMN IF NOT EXISTS final BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE avaliacoes ADD COLUMN IF NOT EXISTS pet_id INTEGER;
    ALTER TABLE avaliacoes ADD COLUMN IF NOT EXISTS nota_app INTEGER;
    ALTER TABLE avaliacoes ADD COLUMN IF NOT EXISTS texto_app TEXT;
    ALTER TABLE avaliacoes ADD COLUMN IF NOT EXISTS app_tags JSONB;
    ALTER TABLE avaliacoes ADD COLUMN IF NOT EXISTS publicar_app BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE avaliacoes ADD COLUMN IF NOT EXISTS texto_publico TEXT;
    ALTER TABLE avaliacoes ADD COLUMN IF NOT EXISTS texto_app_publico TEXT;
  `).catch((e) => console.error('depoimentos: tabelas', e.message));

  // alvo = "v<id da visita>" ou "d<id do registro do diário>" — sempre do próprio cliente
  async function alvoDo(cid, alvo) {
    const m = /^([vd])(\d{1,10})$/.exec(String(alvo || '')); if (!m) throw erro(400, 'Página do diário inválida.');
    const id = Number(m[2]);
    const ok = m[1] === 'v' ? await db.get("SELECT id FROM visitas WHERE id=? AND cliente_id=? AND status<>'cancelada'", [id, cid]) : await db.get("SELECT id FROM diario WHERE id=? AND cliente_id=? AND status='publicado'", [id, cid]);
    if (!ok) throw erro(404, 'Página do diário não encontrada.');
    return { alvo: m[1] + id, visita_id: m[1] === 'v' ? id : null, diario_id: m[1] === 'd' ? id : null };
  }

  // ---------------------------------------------------------------- cliente: reações e comentários
  app.get('/api/cliente/diario/interacoes', authCli, h(async (req, res) => {
    const cid = req.usuario.id;
    const r = await db.all('SELECT alvo, reacao FROM diario_reacoes WHERE cliente_id=?', [cid]);
    const cm = await db.all("SELECT id, alvo, texto, resposta, split_part(COALESCE(respondido_por,''), ' ', 1) AS respondido_por, respondido_em, criado_em FROM diario_comentarios WHERE cliente_id=? ORDER BY id", [cid]);
    const com = {}; for (const x of cm) (com[x.alvo] = com[x.alvo] || []).push(x);
    res.json({ reacoes: Object.fromEntries(r.map((x) => [x.alvo, x.reacao])), comentarios: com, opcoes: Object.keys(REACOES).map((k) => ({ k, e: REACOES[k], n: ROT_REACAO[k] })) });
  }));
  app.post('/api/cliente/diario/reagir', authCli, h(async (req, res) => {
    const b = req.body || {}; const a = await alvoDo(req.usuario.id, b.alvo);
    if (!b.reacao) { await db.run('DELETE FROM diario_reacoes WHERE cliente_id=? AND alvo=?', [req.usuario.id, a.alvo]); return res.json({ ok: true, reacao: null }); }
    if (!REACOES[b.reacao]) throw erro(400, 'Reação inválida.');
    const antes = await db.get('SELECT reacao FROM diario_reacoes WHERE cliente_id=? AND alvo=?', [req.usuario.id, a.alvo]);
    await db.run(`INSERT INTO diario_reacoes (cliente_id, alvo, visita_id, diario_id, reacao) VALUES (?,?,?,?,?)
      ON CONFLICT (cliente_id, alvo) DO UPDATE SET reacao=EXCLUDED.reacao, atualizado_em=NOW()`, [req.usuario.id, a.alvo, a.visita_id, a.diario_id, b.reacao]);
    if (!antes || antes.reacao !== b.reacao) { const cli = await db.get('SELECT nome FROM clientes WHERE id=?', [req.usuario.id]);
      avisarAdm('avaliacao', `${REACOES[b.reacao]} ${nome1(cli && cli.nome)} reagiu ao diário`, `${ROT_REACAO[b.reacao]} — viu a página do diário.`, { freio: 'reacao-' + req.usuario.id }); }
    res.json({ ok: true, reacao: b.reacao });
  }));
  app.post('/api/cliente/diario/comentar', authCli, h(async (req, res) => {
    const b = req.body || {}; const a = await alvoDo(req.usuario.id, b.alvo); const t = txt(b.texto, 800); if (!t || t.length < 2) throw erro(400, 'Escreva o comentário.');
    const n = await db.get("SELECT COUNT(*)::int AS n FROM diario_comentarios WHERE cliente_id=? AND criado_em > NOW() - INTERVAL '1 hour'", [req.usuario.id]); if (n.n >= 20) throw erro(429, 'Muitos comentários seguidos. Espere um pouco.');
    const r = await db.get('INSERT INTO diario_comentarios (cliente_id, alvo, visita_id, diario_id, texto) VALUES (?,?,?,?,?) RETURNING id, alvo, texto, criado_em', [req.usuario.id, a.alvo, a.visita_id, a.diario_id, t]);
    const cli = await db.get('SELECT nome FROM clientes WHERE id=?', [req.usuario.id]);
    avisarAdm('avaliacao', `💬 ${nome1(cli && cli.nome)} comentou no diário`, t);
    res.json({ ok: true, comentario: r });
  }));

  // ---------------------------------------------------------------- cliente: ⭐ avaliação final (depois da última escala do cuidado)
  async function pendente(cid) {
    const k = await db.get(`SELECT k.id, k.pets, MAX(v.data)::text AS ultima FROM contratos k JOIN visitas v ON v.contrato_id=k.id
      WHERE k.cliente_id=? AND v.status NOT IN ('cancelada','dispensada')
      GROUP BY k.id HAVING COUNT(*) FILTER (WHERE v.status='feita') > 0 AND COUNT(*) FILTER (WHERE v.status IN ('agendada','em_andamento')) = 0
        AND MAX(v.data) >= (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - 30
        AND NOT EXISTS (SELECT 1 FROM avaliacoes a WHERE a.final AND a.contrato_id=k.id)
      ORDER BY MAX(v.data) DESC LIMIT 1`, [cid]);
    if (!k) return null;
    const ids = (Array.isArray(k.pets) ? k.pets : []).map((x) => Number(x && typeof x === 'object' ? x.id : x)).filter(Boolean);
    const pets = ids.length ? await db.all('SELECT id, nome, especie, foto FROM pets WHERE id = ANY(?::int[]) AND cliente_id=?', [ids, cid]) : await db.all('SELECT id, nome, especie, foto FROM pets WHERE cliente_id=? AND ativo ORDER BY id LIMIT 3', [cid]);
    return { contrato_id: k.id, ultima: k.ultima, pets, tags: TAGS_APP };
  }
  app.get('/api/cliente/avaliacao-final', authCli, h(async (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json({ pendente: await pendente(req.usuario.id) }); }));
  app.post('/api/cliente/avaliacao-final', authCli, h(async (req, res) => {
    const b = req.body || {}; const p = await pendente(req.usuario.id); if (!p || Number(b.contrato_id) !== p.contrato_id) throw erro(409, 'Essa avaliação já foi feita. Obrigado! 💛');
    const nota = Math.round(Number(b.nota)), napp = Math.round(Number(b.nota_app));
    if (!(nota >= 1 && nota <= 5)) throw erro(400, 'Toque nas estrelas do cuidado.'); if (!(napp >= 1 && napp <= 5)) throw erro(400, 'Toque nas estrelas do app.');
    const tags = (Array.isArray(b.app_tags) ? b.app_tags : []).filter((t) => TAGS_APP.includes(t)).slice(0, 8);
    await db.run('INSERT INTO avaliacoes (cliente_id, contrato_id, final, pet_id, nota, texto, nota_app, texto_app, app_tags) VALUES (?,?,TRUE,?,?,?,?,?,?::jsonb)',
      [req.usuario.id, p.contrato_id, (p.pets[0] || {}).id || null, nota, txt(b.texto, 600) || null, napp, txt(b.texto_app, 600) || null, JSON.stringify(tags)]);
    const cli = await db.get('SELECT nome FROM clientes WHERE id=?', [req.usuario.id]);
    avisarAdm('avaliacao', `⭐ ${nome1(cli && cli.nome)} avaliou: cuidado ${nota}★ · app ${napp}★`, [b.texto, b.texto_app].filter(Boolean).join(' · ').slice(0, 300) || 'Sem comentário.');
    res.json({ ok: true });
  }));

  // ---------------------------------------------------------------- painel: reações, comentários e o que vai para o site
  app.get('/api/admin/diario-interacoes', auth, h(async (req, res) => {
    soDono(req); const cid = Number(req.query.cliente_id) || 0; const w = cid ? 'WHERE x.cliente_id=' + cid : '';
    const reacoes = await db.all(`SELECT x.id, x.alvo, x.reacao, x.atualizado_em AS em, x.visita_id, x.diario_id, c.id AS cliente_id, c.nome AS cliente, c.foto AS cliente_foto,
        COALESCE(v.data, d.data)::text AS data FROM diario_reacoes x JOIN clientes c ON c.id=x.cliente_id LEFT JOIN visitas v ON v.id=x.visita_id LEFT JOIN diario d ON d.id=x.diario_id ${w} ORDER BY x.atualizado_em DESC LIMIT 200`);
    const comentarios = await db.all(`SELECT x.*, c.nome AS cliente, c.foto AS cliente_foto, COALESCE(v.data, d.data)::text AS data FROM diario_comentarios x JOIN clientes c ON c.id=x.cliente_id
        LEFT JOIN visitas v ON v.id=x.visita_id LEFT JOIN diario d ON d.id=x.diario_id ${w} ORDER BY x.id DESC LIMIT 200`);
    res.json({ reacoes: reacoes.map((r) => ({ ...r, emoji: REACOES[r.reacao], nome_reacao: ROT_REACAO[r.reacao] })), comentarios, sem_resposta: comentarios.filter((x) => !x.resposta).length });
  }));
  app.post('/api/admin/diario-comentarios/:id/responder', auth, h(async (req, res) => {
    soDono(req); const t = txt((req.body || {}).texto, 800); if (!t) throw erro(400, 'Escreva a resposta.');
    const x = await db.get('SELECT * FROM diario_comentarios WHERE id=?', [Number(req.params.id)]); if (!x) throw erro(404, 'Comentário não encontrado.');
    await db.run('UPDATE diario_comentarios SET resposta=?, respondido_por=?, respondido_em=NOW(), visto_adm=TRUE WHERE id=?', [t, 'Equipe Pata & Lar', x.id]);
    if (c.avisar) c.avisar(x.cliente_id, '💬 A equipe respondeu no diário', t.slice(0, 180), '#/area/diario');
    res.json({ ok: true });
  }));
  app.get('/api/admin/avaliacoes-v2', auth, h(async (req, res) => {
    soDono(req);
    res.json(await db.all(`SELECT a.*, c.nome AS cliente, c.foto AS cliente_foto, p.nome AS pet, p.foto AS pet_foto, p.especie AS pet_especie
      FROM avaliacoes a JOIN clientes c ON c.id=a.cliente_id LEFT JOIN pets p ON p.id=COALESCE(a.pet_id, (SELECT pp.id FROM pets pp WHERE pp.cliente_id=c.id AND pp.ativo ORDER BY pp.id LIMIT 1))
      ORDER BY a.final DESC, a.id DESC LIMIT 300`));
  }));
  app.put('/api/admin/avaliacoes/:id/publicacao', auth, h(async (req, res) => {
    soDono(req); const b = req.body || {}; const a = await db.get('SELECT * FROM avaliacoes WHERE id=?', [Number(req.params.id)]); if (!a) throw erro(404, 'Avaliação não encontrada.');
    const set = []; const p = [];
    if ('publicar' in b) { if (b.publicar && !(a.texto || b.texto_publico || a.texto_publico)) throw erro(400, 'Sem comentário do cuidado para publicar.'); set.push('publicar=?'); p.push(!!b.publicar); }
    if ('publicar_app' in b) { if (b.publicar_app && !a.nota_app) throw erro(400, 'Esse cliente não avaliou o app.'); set.push('publicar_app=?'); p.push(!!b.publicar_app); }
    if ('texto_publico' in b) { set.push('texto_publico=?'); p.push(txt(b.texto_publico, 600) || null); }
    if ('texto_app_publico' in b) { set.push('texto_app_publico=?'); p.push(txt(b.texto_app_publico, 600) || null); }
    if (!set.length) return res.json({ ok: true });
    p.push(a.id); await db.run(`UPDATE avaliacoes SET ${set.join(', ')} WHERE id=?`, p);
    await fotosPublicas(a.cliente_id);
    if (auditar) auditar(req, 'Avaliação: publicação no site', `#${a.id} ${JSON.stringify(b).slice(0, 200)}`);
    res.json({ ok: true });
  }));

  // as fotos do tutor e do pet só ficam abertas ao público enquanto houver uma avaliação dele publicada
  async function fotosPublicas(cid) {
    const pub = await db.get('SELECT 1 AS ok FROM avaliacoes WHERE cliente_id=? AND (publicar OR publicar_app) LIMIT 1', [cid]);
    const ids = (await db.all(`SELECT foto FROM clientes WHERE id=? AND foto IS NOT NULL UNION SELECT foto FROM pets WHERE cliente_id=? AND foto IS NOT NULL`, [cid, cid])).map((x) => Number(x.foto)).filter(Boolean);
    if (ids.length) await db.run("UPDATE arquivos SET publico=? WHERE id = ANY(?::int[]) AND dono_tipo='cliente'", [!!pub, ids]);
  }
  // ---------------------------------------------------------------- público: 📰 Mural dos Tutores
  async function mural(lim) {
    const l = await db.all(`SELECT a.id, a.nota, a.nota_app, a.app_tags, a.criado_em, a.publicar, a.publicar_app,
        CASE WHEN a.publicar THEN COALESCE(NULLIF(a.texto_publico, ''), a.texto) END AS texto,
        CASE WHEN a.publicar_app THEN COALESCE(NULLIF(a.texto_app_publico, ''), a.texto_app) END AS texto_app,
        split_part(c.nome, ' ', 1) AS nome, c.bairro, p.nome AS pet, p.especie AS pet_especie,
        (SELECT f.id FROM arquivos f WHERE f.id=c.foto AND f.publico) AS foto, (SELECT f.id FROM arquivos f WHERE f.id=p.foto AND f.publico) AS pet_foto
      FROM avaliacoes a JOIN clientes c ON c.id=a.cliente_id LEFT JOIN pets p ON p.id=COALESCE(a.pet_id, (SELECT pp.id FROM pets pp WHERE pp.cliente_id=c.id AND pp.ativo ORDER BY pp.id LIMIT 1))
      WHERE (a.publicar AND COALESCE(NULLIF(a.texto_publico, ''), a.texto) IS NOT NULL) OR (a.publicar_app AND a.nota_app IS NOT NULL)
      ORDER BY a.id DESC LIMIT ${Number(lim) || 60}`);
    return l.map((x) => ({ ...x, nota: x.publicar ? x.nota : null, nota_app: x.publicar_app ? x.nota_app : null, app_tags: x.publicar_app ? x.app_tags || [] : [] }));
  }
  app.get('/api/publico/mural', h(async (req, res) => {
    const itens = await mural(80); const s = await db.get('SELECT COUNT(*)::int AS n, ROUND(AVG(nota)::numeric, 1) AS media, ROUND(AVG(nota_app)::numeric, 1) AS media_app, COUNT(nota_app)::int AS n_app FROM avaliacoes');
    res.setHeader('Cache-Control', 'no-store');
    res.json({ itens, total: s.n, media: s.media ? Number(s.media) : null, media_app: s.media_app ? Number(s.media_app) : null, n_app: s.n_app });
  }));
  // fotos de quem já estava publicado antes desta versão: abre uma vez ao iniciar
  setTimeout(async () => { try { for (const x of await db.all('SELECT DISTINCT cliente_id FROM avaliacoes WHERE publicar OR publicar_app')) await fotosPublicas(x.cliente_id); } catch (e) { /* ok */ } }, 8000);
  c.muralTutores = mural;
  return { mural };
};
module.exports.REACOES = REACOES;
