// (v4.9) 🎬 Perfis estilo Netflix: cada pessoa tem o seu perfil (foto, cor, frase, biografia pessoal)
// e uma página só dela no site (#/equipe/tutu, #/equipe/carina), com a história, o que mais ama fazer,
// curiosidades, formação, fotos e os números de verdade (visitas feitas e nota das avaliações).
'use strict';

module.exports = function (c) {
  const { app, db, h, erro, txt, autenticar, auditar } = c;
  const auth = autenticar('equipe');
  const ehDono = (req) => req.usuario && req.usuario.papel === 'dono';
  const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const slugDe = (nome) => semAcento(String(nome || '').trim().split(/\s+/)[0]).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'perfil';
  const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$/;
  const LISTA = (l, n, max) => (Array.isArray(l) ? l : []).map((x) => txt(x, max)).filter(Boolean).slice(0, n);

  async function slugLivre(base, id) {
    let s = base, i = 2;
    while (await db.get('SELECT id FROM equipe WHERE slug=? AND id<>?', [s, id])) s = `${base.slice(0, 26)}-${i++}`;
    return s;
  }
  // quem aparece no site (ativo, não é o "Administrador" sem nome, não é freelancer da Rodrigues)
  const NO_SITE = "ativo AND nome <> 'Administrador' AND COALESCE(origem, '') <> 'rodrigues'";
  async function darSlugs() {
    for (const e of await db.all(`SELECT id, nome FROM equipe WHERE slug IS NULL AND ${NO_SITE} ORDER BY id`)) {
      await db.run('UPDATE equipe SET slug=? WHERE id=?', [await slugLivre(slugDe(e.nome), e.id), e.id]);
    }
  }
  c.Perfis = { darSlugs, NO_SITE };
  // uma vez: o perfil de fábrica "Karina" vira "Carina" (com C) e "Tutu" vira "TuTu" (só se ainda estiverem com o nome de fábrica)
  async function nomesCertos() {
    const m = await db.get("SELECT valor FROM config WHERE chave='migracoes'"); const v = (m && m.valor) || {}; if (v.v49_nomes) return;
    await db.run("UPDATE equipe SET nome='Carina' WHERE nome='Karina' AND so_perfil");
    await db.run("UPDATE equipe SET nome='TuTu' WHERE nome='Tutu' AND papel='dono'");
    v.v49_nomes = true;
    await c.salvarCfg('migracoes', v);
  }
  setTimeout(() => { nomesCertos().catch((e) => console.error('nomes:', e.message)).then(darSlugs).catch((e) => console.error('slugs:', e.message)); }, 4000).unref();

  // fotos da página: só arquivos públicos da própria pessoa (ou do site)
  async function fotosValidas(l, eqId) {
    const ids = (Array.isArray(l) ? l : []).map(Number).filter((x) => x > 0).slice(0, 8);
    if (!ids.length) return [];
    const ok = await db.all("SELECT id FROM arquivos WHERE id = ANY(?::int[]) AND publico AND (dono_tipo='site' OR (dono_tipo='equipe' AND (dono_id IS NULL OR dono_id=?)))", [ids, eqId]);
    const s = new Set(ok.map((x) => x.id)); return ids.filter((x) => s.has(x));
  }
  function limparPagina(b) {
    const p = b && typeof b === 'object' ? b : {};
    const desde = Number(p.desde); const ano = new Date().getFullYear();
    return {
      titulo: txt(p.titulo, 90) || '',
      historia: txt(p.historia, 2500) || '',
      ama: LISTA(p.ama, 6, 120),
      curiosidades: LISTA(p.curiosidades, 6, 140),
      formacao: LISTA(p.formacao, 6, 120),
      desde: desde >= 1950 && desde <= ano ? desde : null,
      artigo: ['o', 'a', ''].includes(p.artigo) ? p.artigo : null,
      publicada: p.publicada !== false,
    };
  }
  async function numeros(id) {
    const v = await db.get("SELECT COUNT(*)::int AS n FROM visitas WHERE status='feita' AND (cuidador_id=? OR cuidador2_id=?)", [id, id]);
    const a = await db.get(`SELECT COUNT(*)::int AS n, ROUND(AVG(a.nota)::numeric, 1) AS media FROM avaliacoes a JOIN visitas v ON v.id=a.visita_id
      WHERE v.cuidador_id=? OR v.cuidador2_id=?`, [id, id]);
    const c2 = await db.get("SELECT COUNT(DISTINCT cliente_id)::int AS n FROM visitas WHERE status='feita' AND (cuidador_id=? OR cuidador2_id=?)", [id, id]);
    return { visitas: v.n, clientes: c2.n, avaliacoes: a.n, nota: a.n ? Number(a.media) : null };
  }

  // ------------------------------------------------ público: a página de uma pessoa
  app.get('/api/publico/equipe/:slug', h(async (req, res) => {
    const s = String(req.params.slug || '').toLowerCase();
    if (!SLUG.test(s)) throw erro(404, 'Página não encontrada.');
    const e = await db.get(`SELECT id, split_part(nome, ' ', 1) AS nome, slug, especialidade, foto, bio, bio_caes, bio_gatos, frase, cor, pagina FROM equipe WHERE slug=? AND ${NO_SITE}`, [s]);
    if (!e || (e.pagina || {}).publicada === false) throw erro(404, 'Página não encontrada.');
    const p = limparPagina(e.pagina || {}); p.fotos = await fotosValidas((e.pagina || {}).fotos, e.id);
    const depoimentos = await db.all(`SELECT a.nota, a.texto, split_part(cl.nome, ' ', 1) AS nome,
        (SELECT string_agg(pt.nome, ' e ') FROM pets pt WHERE pt.cliente_id=cl.id AND pt.ativo) AS pets
      FROM avaliacoes a JOIN visitas v ON v.id=a.visita_id JOIN clientes cl ON cl.id=a.cliente_id
      WHERE a.publicar AND a.texto IS NOT NULL AND (v.cuidador_id=? OR v.cuidador2_id=?) ORDER BY a.id DESC LIMIT 6`, [e.id, e.id]);
    const outros = await db.all(`SELECT split_part(nome, ' ', 1) AS nome, slug, foto, cor, especialidade FROM equipe WHERE ${NO_SITE} AND slug IS NOT NULL AND id<>? AND COALESCE((pagina->>'publicada')::boolean, TRUE) ORDER BY CASE papel WHEN 'dono' THEN 0 ELSE 1 END, id LIMIT 6`, [e.id]);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ...e, id: undefined, pagina: p, numeros: await numeros(e.id), depoimentos, outros });
  }));

  // ------------------------------------------------ painel: o meu perfil (ou, para o TuTu, o de qualquer pessoa)
  const podeEditar = (req, id) => ehDono(req) || Number(req.usuario.id) === Number(id);
  app.get('/api/admin/equipe/:id/pagina', auth, h(async (req, res) => {
    const id = Number(req.params.id); if (!podeEditar(req, id)) throw erro(403, 'Você só mexe no seu próprio perfil.');
    const e = await db.get('SELECT id, nome, slug, especialidade, foto, cor, frase, bio, bio_caes, bio_gatos, pagina, so_perfil, papel, origem FROM equipe WHERE id=?', [id]);
    if (!e) throw erro(404, 'Pessoa não encontrada.');
    if (!e.slug && e.origem !== 'rodrigues') { await darSlugs(); e.slug = (await db.get('SELECT slug FROM equipe WHERE id=?', [id])).slug; }
    const p = limparPagina(e.pagina || {}); p.fotos = await fotosValidas((e.pagina || {}).fotos, id);
    res.json({ ...e, pagina: p, numeros: await numeros(id), no_site: e.origem !== 'rodrigues' });
  }));
  app.put('/api/admin/equipe/:id/pagina', auth, h(async (req, res) => {
    const id = Number(req.params.id); if (!podeEditar(req, id)) throw erro(403, 'Você só mexe no seu próprio perfil.');
    const e = await db.get('SELECT id, nome, slug, origem FROM equipe WHERE id=?', [id]); if (!e) throw erro(404, 'Pessoa não encontrada.');
    const b = req.body || {}; const p = limparPagina(b.pagina || b); p.fotos = await fotosValidas((b.pagina || b).fotos, id);
    let slug = e.slug || (e.origem === 'rodrigues' ? null : await slugLivre(slugDe(e.nome), id));
    if (ehDono(req) && 'slug' in b) {
      const s = String(b.slug || '').trim().toLowerCase();
      if (!SLUG.test(s)) throw erro(400, 'Endereço da página: só letras sem acento, números e traço (ex.: tutu).');
      if (await db.get('SELECT id FROM equipe WHERE slug=? AND id<>?', [s, id])) throw erro(409, 'Este endereço já é de outra pessoa.');
      slug = s;
    }
    await db.run('UPDATE equipe SET pagina=?::jsonb, slug=? WHERE id=?', [JSON.stringify(p), slug, id]);
    await auditar(req, 'Editou a página do perfil', e.nome); res.json({ ok: true, slug, pagina: p });
  }));
};
