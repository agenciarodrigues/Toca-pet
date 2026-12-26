// (v5.1) 💬 Conversas reais: prints de conversas com tutores (publicados pelo Administrador) numa aba do site.
// Só imagem; o painel tampa nome e número antes de enviar e pede a confirmação de que o tutor autorizou.
'use strict';

module.exports = function (c) {
  const { app, db, h, erro, txt, cfg, salvarCfg, auditar, autenticar, guardarArquivo } = c;
  const auth = autenticar('equipe');
  const soAdmin = (req) => { if (!(req.usuario && req.usuario.papel === 'dono')) throw erro(403, 'Só o perfil Administrador publica no site.'); };
  const PADRAO = { ativo: true, titulo: 'Conversas reais com tutores', subtitulo: 'Prints do nosso WhatsApp durante os cuidados: é assim que você acompanha cada visita.' };
  const conf = async () => Object.assign({}, PADRAO, (await cfg('conversas_site')) || {});
  const MAX = 40;

  db.run(`CREATE TABLE IF NOT EXISTS conversas_site (
    id SERIAL PRIMARY KEY, arquivo_id INTEGER NOT NULL, legenda TEXT, ordem INTEGER NOT NULL DEFAULT 0, visivel BOOLEAN NOT NULL DEFAULT TRUE,
    largura INTEGER, altura INTEGER, autorizado BOOLEAN NOT NULL DEFAULT FALSE, criado_por INTEGER, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW())`).catch((e) => console.error('conversas_site:', e.message));

  const lista = (so) => db.all(`SELECT id, arquivo_id, legenda, ordem, visivel, largura, altura FROM conversas_site ${so ? 'WHERE visivel' : ''} ORDER BY ordem, id DESC`);
  const item = (x) => ({ id: x.id, url: '/api/arquivos/' + x.arquivo_id, legenda: x.legenda || '', visivel: x.visivel, largura: x.largura, altura: x.altura });

  app.get('/api/publico/conversas', h(async (req, res) => {
    const C = await conf(); res.setHeader('Cache-Control', 'no-store');
    res.json({ ativo: C.ativo !== false, titulo: C.titulo, subtitulo: C.subtitulo, itens: C.ativo === false ? [] : (await lista(true)).map(item) });
  }));
  app.get('/api/admin/conversas-site', auth, h(async (req, res) => { soAdmin(req); res.json({ conf: await conf(), itens: (await lista(false)).map(item), max: MAX }); }));
  app.post('/api/admin/conversas-site', auth, h(async (req, res) => {
    soAdmin(req); const b = req.body || {};
    if (b.autorizado !== true) throw erro(400, 'Confirme que o tutor autorizou mostrar esta conversa (e que nome e número estão tampados).');
    const n = Number((await db.get('SELECT COUNT(*) AS n FROM conversas_site')).n); if (n >= MAX) throw erro(400, `São no máximo ${MAX} prints. Apague algum antigo.`);
    if (!/^data:image\/(jpeg|png|webp);base64,/i.test(String(b.dataUrl || ''))) throw erro(400, 'Envie uma imagem (o print da conversa).');
    const arq = await guardarArquivo({ dataUrl: b.dataUrl, tipo: 'conversa', dono_tipo: 'site', dono_id: null, publico: true });
    const larg = Math.max(0, Math.min(5000, Math.round(Number(b.largura) || 0))) || null, alt = Math.max(0, Math.min(10000, Math.round(Number(b.altura) || 0))) || null;
    const min = await db.get('SELECT COALESCE(MIN(ordem), 0) - 1 AS o FROM conversas_site');
    const r = await db.get('INSERT INTO conversas_site (arquivo_id, legenda, ordem, largura, altura, autorizado, criado_por) VALUES (?,?,?,?,?,TRUE,?) RETURNING *', [arq, txt(b.legenda, 120), Number(min.o) || 0, larg, alt, req.usuario.id]);
    await auditar(req, 'Publicou uma conversa real no site', r.legenda || ('#' + r.id)); res.json(item(r));
  }));
  app.put('/api/admin/conversas-site/:id', auth, h(async (req, res) => {
    soAdmin(req); const b = req.body || {}; const o = {};
    if ('legenda' in b) o.legenda = txt(b.legenda, 120); if ('visivel' in b) o.visivel = !!b.visivel;
    const ks = Object.keys(o); if (!ks.length) return res.json({ ok: true });
    const r = await db.get(`UPDATE conversas_site SET ${ks.map((k) => k + '=?').join(', ')} WHERE id=? RETURNING *`, [...ks.map((k) => o[k]), Number(req.params.id)]);
    if (!r) throw erro(404, 'Print não encontrado.'); res.json(item(r));
  }));
  app.post('/api/admin/conversas-site/ordem', auth, h(async (req, res) => {
    soAdmin(req); const ids = (Array.isArray((req.body || {}).ids) ? req.body.ids : []).map(Number).filter(Boolean).slice(0, 200);
    for (let i = 0; i < ids.length; i++) await db.run('UPDATE conversas_site SET ordem=? WHERE id=?', [i, ids[i]]);
    res.json({ ok: true });
  }));
  app.delete('/api/admin/conversas-site/:id', auth, h(async (req, res) => {
    soAdmin(req); const r = await db.get('DELETE FROM conversas_site WHERE id=? RETURNING arquivo_id, legenda', [Number(req.params.id)]);
    if (!r) throw erro(404, 'Print não encontrado.');
    await db.run('DELETE FROM arquivos WHERE id=?', [r.arquivo_id]).catch(() => {});
    await auditar(req, 'Apagou uma conversa real do site', r.legenda || ''); res.json({ ok: true });
  }));
  app.put('/api/admin/conversas-site-config', auth, h(async (req, res) => {
    soAdmin(req); const b = req.body || {};
    const v = { ativo: b.ativo !== false, titulo: txt(b.titulo, 80) || PADRAO.titulo, subtitulo: txt(b.subtitulo, 200) || PADRAO.subtitulo };
    await salvarCfg('conversas_site', v); res.json(v);
  }));
};
