// ======================================================================
// (v5.8.32) 🛡️ SEGURANÇA DA PATA & LAR — igual à do Grupo Rodrigues
//  1) Cadastro falso não entra: nome de teste ("Teste", "Fulano"), WhatsApp inventado (98765-4321, 91234-5678,
//     99999-9999), e-mail descartável, CPF de exemplo da internet/em sequência, muitos cadastros da mesma rede.
//  2) Senha nova forte (cliente e painel): 8+ com letras e números, sem sequência (1234/abcd), sem repetição,
//     sem o próprio nome, e-mail, telefone ou CPF, sem senha comum.
//  3) Senha errada: 5 erros em 30 min trava a conta por 30 min (a trava está no servidor). Na 3ª e na 5ª o
//     Administrador é avisado; na 5ª o cliente também.
//  4) Aparelho novo: entrou de um aparelho que a conta nunca usou → aviso para o Administrador e, se for cliente,
//     aviso no sininho do cliente ("não foi você? troque a senha").
//  5) Painel (Administrador › Configurações › 🛡️ Segurança): acessos, senhas erradas, cadastros barrados,
//     clientes com dados suspeitos (✅ é de verdade / 🚫 bloquear) e "derrubar sessões" de um cliente.
//  Nada é apagado; bloquear e liberar ficam na auditoria.
// ======================================================================
'use strict';

const so = (x) => String(x || '').replace(/\D/g, '');
const CPF_EXEMPLO = new Set(['52998224725', '11144477735', '12345678909', '98765432100', '39053344705', '93541134780', '16899535009', '01234567890', '74682489070', '45317828791', '86288366757', '07068093868', '24843803483', '04291146050', '15350946056']);
const TEL_FALSO = new Set(['987654321', '999999999', '912345678', '988888888', '911111111', '900000000', '999998888', '987656789', '912341234', '998765432', '123456789']);
const DESCARTAVEIS = ['mailinator.', 'yopmail.', 'guerrillamail.', 'sharklasers.', '10minutemail.', 'tempmail', 'temp-mail.', 'trashmail.', 'getnada.', 'dispostable.', 'maildrop.', 'mohmal.', 'emailondeck.', 'throwawaymail.', 'fakeinbox.', 'mintemail.', 'mailnesia.', 'tempr.email', 'moakt.', 'emailfake.', 'fakemail.', 'burnermail.', 'inboxkitten.', 'mail.tm', 'tmpmail.', '1secmail.'];
const NOME_FALSO = /\b(teste|testes|testando|test|tester|fulan[oa]|ciclan[oa]|beltran[oa]|sicran[oa]|asdf\w*|qwert\w*|xpto|usu[aá]rio|admin|hacker|aaa+|bbb+|xxx+|zzz+|lorem|ipsum|exemplo|fake|falso)\b/i;
const COMUNS = ['123456', '1234567', '12345678', '123456789', '1234567890', 'senha', 'senha123', 'senha1234', 'password', 'qwerty', 'abc123', 'abcd1234', 'mudar123', '102030', '10203040', '112233', '121212', '123123', '654321', '000000', '111111', 'iloveyou', 'admin', 'admin123', 'brasil', 'brasil123', 'flamengo', 'corinthians', 'palmeiras', 'saopaulo', 'santos', 'vasco', 'gremio', 'jesus', 'deus', 'amor', 'familia', 'pet', 'petsitter', 'patalar', 'pataelar', 'cachorro', 'gato', 'teste', 'teste123'];
const sequencia = (d) => d.length >= 6 && ('01234567890123456789'.includes(d) || '98765432109876543210'.includes(d));
const repetido = (d) => d.length >= 5 && /^(\d)\1+$/.test(d);
function temCorrida(d, n) {
  d = so(d); if (d.length < n) return false; let up = 1, dn = 1, rp = 1;
  for (let i = 1; i < d.length; i++) { const a = +d[i - 1], b = +d[i];
    up = b === (a + 1) % 10 ? up + 1 : 1; dn = b === (a + 9) % 10 ? dn + 1 : 1; rp = a === b ? rp + 1 : 1;
    if (up >= n || dn >= n || rp >= n) return true; }
  return false;
}
const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// dados claramente falsos → motivos (vazio = ok)
function dadosFalsos(d) {
  const m = [];
  const cpf = so(d.cpf), tel = so(d.telefone).replace(/^55(?=\d{10,11}$)/, ''), tel9 = tel.slice(-9);
  const email = String(d.email || '').trim().toLowerCase(), nome = String(d.nome || '').trim();
  if (cpf && (CPF_EXEMPLO.has(cpf) || temCorrida(cpf.slice(0, 9), 7) || /(\d)\1{5}/.test(cpf))) m.push('CPF de exemplo/em sequência');
  if (tel9.length === 9 && (TEL_FALSO.has(tel9) || repetido(tel9.slice(1)) || sequencia(tel9.slice(1)) || temCorrida(tel9, 6) || /(\d)\1{4}/.test(tel9.slice(1)))) m.push('WhatsApp inventado');
  if (nome && NOME_FALSO.test(semAcento(nome))) m.push(`nome de teste ("${nome.slice(0, 40)}")`);
  const dom = email.split('@')[1] || '';
  if (dom && DESCARTAVEIS.some((x) => dom.includes(x))) m.push('e-mail descartável');
  return m;
}

function senhaSegura(senha, c) {
  c = c || {}; const s = String(senha || ''); const dg = so(s);
  const DICA = ' Dica: junte duas palavras que só você sabe + números que não sejam suas datas (ex.: Bolinha!Azul47).';
  if (s.length < 8) return { erro: 'A senha precisa ter pelo menos 8 caracteres, com letras e números.' + DICA };
  if (!/[a-zA-ZÀ-ÿ]/.test(s) || !/\d/.test(s)) return { erro: 'A senha precisa misturar letras e números.' + DICA };
  const base = semAcento(s).replace(/[^a-z0-9]/g, '');
  if (COMUNS.some((x) => base === x || base.replace(/\d+$/, '') === x)) return { erro: 'Essa senha é muito usada e fácil de adivinhar. Escolha outra.' + DICA };
  if (temCorrida(dg, 4) || /(.)\1\1\1/.test(s.toLowerCase()) || /(abcd|bcde|cdef|qwer|asdf|zxcv)/.test(base)) return { erro: 'Não use sequências (1234, abcd) nem letras/números repetidos (1111) na senha.' + DICA };
  for (const n of [so(c.cpf), so(c.telefone).slice(-9)]) { if (n.length >= 6 && dg.length >= 5) for (let i = 0; i + 5 <= n.length; i++) if (dg.includes(n.slice(i, i + 5))) return { erro: 'Não use números do seu CPF ou telefone na senha.' + DICA }; }
  const nomes = semAcento(c.nome).split(/\s+/).filter((x) => x.length >= 3);
  const em = String(c.email || '').toLowerCase().split('@')[0].replace(/[^a-z]/g, '');
  if (nomes.some((n) => base.includes(n) && base.replace(n, '').replace(/\d/g, '').length < 3) || (em.length >= 4 && base.includes(em))) return { erro: 'A senha não pode ser só o seu nome ou e-mail com números. Coloque uma palavra que ninguém liga a você.' + DICA };
  return { ok: true };
}

// "Samsung Galaxy A54 · Android 14 · Chrome" — o suficiente para a pessoa reconhecer o aparelho
function aparelhoDe(req) {
  const ua = String((req.headers && req.headers['user-agent']) || '');
  let sis = /Android ([\d.]+)/.exec(ua) ? 'Android ' + /Android ([\d.]+)/.exec(ua)[1].split('.')[0]
    : /iPhone OS ([\d_]+)/.exec(ua) ? 'iPhone (iOS ' + /iPhone OS ([\d_]+)/.exec(ua)[1].split('_')[0] + ')'
    : /iPad/.test(ua) ? 'iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'aparelho';
  let modelo = '';
  const m = /Android [\d.]+; ([^;)]+?)(?: Build|\))/.exec(ua); if (m && !/^(K|wv)$/i.test(m[1].trim())) modelo = m[1].trim();
  const nav = /EdgA?\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? (/; wv\)/.test(ua) ? 'app' : 'Chrome') : /Safari\//.test(ua) ? 'Safari' : '';
  const nome = [modelo, sis, nav].filter(Boolean).join(' · ').slice(0, 120);
  return { nome: nome || 'aparelho desconhecido', chave: require('crypto').createHash('sha256').update([sis, modelo, nav].join('|')).digest('hex').slice(0, 24) };
}

module.exports = function (c) {
  const { app, db, h, erro, auditar } = c;
  const ip = (req) => (c.ipDe ? c.ipDe(req) : req.ip) || '';
  const avisarAdmin = (titulo, texto) => (c.avisarAdmin ? c.avisarAdmin('seguranca', titulo, texto).catch(() => {}) : null);
  const hora = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(11, 16);
  const pronto = (async () => {
    await db.run(`CREATE TABLE IF NOT EXISTS seg_acessos (id SERIAL PRIMARY KEY, tipo TEXT NOT NULL, conta_id INTEGER NOT NULL, aparelho TEXT, chave TEXT, ip TEXT, novo BOOLEAN NOT NULL DEFAULT FALSE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await db.run('CREATE INDEX IF NOT EXISTS seg_acessos_conta ON seg_acessos (tipo, conta_id, chave)');
    await db.run(`CREATE TABLE IF NOT EXISTS seg_barrados (id SERIAL PRIMARY KEY, nome TEXT, contato TEXT, ip TEXT, aparelho TEXT, motivos TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await db.run('ALTER TABLE clientes ADD COLUMN IF NOT EXISTS seg_confiavel BOOLEAN NOT NULL DEFAULT FALSE');
  })().catch((e) => console.warn('seguranca-pet:', e.message));
  setInterval(() => { db.run("DELETE FROM seg_acessos WHERE criado_em < NOW() - INTERVAL '400 days'").catch(() => {}); db.run("DELETE FROM seg_barrados WHERE criado_em < NOW() - INTERVAL '180 days'").catch(() => {}); }, 24 * 3600e3).unref();

  // ------------------------------------------------ 1) cadastro
  const porIp = new Map();   // ip → [ms das contas criadas]
  async function conferirCadastro(req, d) {
    await pronto;
    const motivos = dadosFalsos(d);
    const i = ip(req); const l = (porIp.get(i) || []).filter((t) => Date.now() - t < 24 * 3600e3);
    if (i && !/^(127\.|::1$)/.test(i) && l.length >= 3) motivos.push('muitas contas criadas pela mesma rede em 24 h');
    if (!motivos.length) return null;
    const ap = aparelhoDe(req);
    await db.run('INSERT INTO seg_barrados (nome, contato, ip, aparelho, motivos) VALUES (?,?,?,?,?)', [String(d.nome || '').slice(0, 80), String(d.email || d.telefone || '').slice(0, 80), i, ap.nome, motivos.join(' · ')]).catch(() => {});
    avisarAdmin('🚩 Cadastro falso barrado', `"${String(d.nome || '').slice(0, 40)}" tentou criar conta no site com ${motivos[0]}. Não entrou.`);
    return 'Não conseguimos validar os seus dados. Confira se escreveu o seu nome e o seu WhatsApp/e-mail de verdade. Se precisar, fale conosco pelo WhatsApp.';
  }
  const contouCadastro = (req) => { const i = ip(req); if (!i) return; const l = (porIp.get(i) || []).filter((t) => Date.now() - t < 24 * 3600e3); l.push(Date.now()); porIp.set(i, l); if (porIp.size > 20000) porIp.clear(); };

  // ------------------------------------------------ 3) senha errada (chamado pela trava do servidor)
  c.aoErrarSenha = (chave, n) => {
    if (n !== 3 && n !== 5) return;
    (async () => {
      const k = String(chave); const tipo = k.startsWith('c:') ? 'cliente' : k.startsWith('e:') ? 'painel' : k.startsWith('pin:') ? 'PIN' : null; if (!tipo) return;
      const quem = k.slice(k.indexOf(':') + 1);
      const mostra = tipo === 'cliente' ? (/@/.test(quem) ? quem.replace(/^(.{2}).*(@.*)$/, '$1…$2') : 'final ' + so(quem).slice(-4)) : tipo === 'painel' ? quem.replace(/^(.{2}).*(@.*)$/, '$1…$2') : 'do Administrador';
      avisarAdmin(n === 5 ? '🔒 Conta travada por senha errada' : '⚠️ Senha errada 3 vezes', `${tipo === 'cliente' ? 'Conta de cliente' : tipo === 'painel' ? 'Login do painel' : 'PIN'} ${mostra}: ${n} senhas erradas em 30 min${n === 5 ? '. Travada por 30 minutos.' : '. Na 5ª trava por 30 min.'}`);
      if (n === 5 && tipo === 'cliente') {
        const cli = /@/.test(quem) ? await db.get('SELECT id FROM clientes WHERE lower(email)=?', [quem]) : await db.get('SELECT id FROM clientes WHERE telefone=?', [c.telefoneBR ? (c.telefoneBR(quem) || so(quem)) : so(quem)]);
        if (cli && c.avisar) c.avisar(cli.id, '🔒 Senha errada 5 vezes', `Alguém errou a senha da sua conta 5 vezes. Travamos as entradas por 30 minutos. Se não foi você, troque a senha em Minha conta e fale conosco.`, '#/conta').catch(() => {});
      }
      await auditar({ ip: '' }, n === 5 ? 'Conta travada (5 senhas erradas)' : 'Senha errada 3 vezes', `${tipo} ${mostra}`).catch(() => {});
    })().catch(() => {});
  };

  // ------------------------------------------------ 4) aparelho novo
  async function registrarAcesso(tipo, id, req, nome) {
    await pronto; if (!id) return;
    const ap = aparelhoDe(req); const i = ip(req);
    const ja = await db.get('SELECT COUNT(*)::int AS n, COUNT(*) FILTER (WHERE chave=?)::int AS deste FROM seg_acessos WHERE tipo=? AND conta_id=?', [ap.chave, tipo, Number(id)]);
    const novo = ja.n > 0 && ja.deste === 0;
    // não enche o banco: o mesmo aparelho + rede fica 1 registro por 6 horas
    const rec = await db.get("SELECT id FROM seg_acessos WHERE tipo=? AND conta_id=? AND chave=? AND ip=? AND criado_em > NOW() - INTERVAL '6 hours'", [tipo, Number(id), ap.chave, i]);
    if (!rec) await db.run('INSERT INTO seg_acessos (tipo, conta_id, aparelho, chave, ip, novo) VALUES (?,?,?,?,?,?)', [tipo, Number(id), ap.nome, ap.chave, i, novo]);
    if (!novo) return;
    const n1 = String(nome || '').split(' ')[0].slice(0, 30);
    avisarAdmin('📱 Aparelho novo entrou', `${tipo === 'cliente' ? 'Cliente ' + n1 : 'Painel (' + n1 + ')'} entrou por um aparelho novo: ${ap.nome} às ${hora()}.`);
    if (tipo === 'cliente' && c.avisar) c.avisar(Number(id), '📱 Novo acesso na sua conta', `Entraram na sua conta por um aparelho novo (${ap.nome}) às ${hora()}. Foi você? Então está tudo certo. Não foi? Troque a senha em Minha conta e fale conosco.`, '#/conta').catch(() => {});
  }
  // ganho nas respostas de login (não mexe nas rotas): resposta com token = entrou
  app.use((req, res, next) => {
    if (req.method !== 'POST' || !/^\/api\/(cliente|admin)\/entrar$/.test(req.path)) return next();
    const orig = res.json.bind(res);
    res.json = (b) => {
      try {
        if (b && b.token && res.statusCode < 400) {
          if (b.perfil && b.perfil.id && req.path === '/api/cliente/entrar') registrarAcesso('cliente', b.perfil.id, req, b.perfil.nome).catch(() => {});
          if (b.eu && b.eu.id && req.path === '/api/admin/entrar') registrarAcesso('equipe', b.eu.id, req, b.eu.nome).catch(() => {});
        }
      } catch (e) { /* segue */ }
      return orig(b);
    };
    next();
  });

  // ------------------------------------------------ 5) painel (só o Administrador)
  const auth = c.autenticar('equipe');
  const soAdm = (req) => { if (!(req.usuario && req.usuario.papel === 'dono')) throw erro(403, 'Só o Administrador vê a segurança.'); };
  app.get('/api/admin/seguranca', auth, h(async (req, res) => {
    soAdm(req); await pronto;
    const acessos = await db.all(`SELECT a.tipo, a.conta_id, a.aparelho, a.ip, a.novo, a.criado_em,
        CASE a.tipo WHEN 'cliente' THEN (SELECT nome FROM clientes WHERE id=a.conta_id) ELSE (SELECT nome FROM equipe WHERE id=a.conta_id) END AS nome
      FROM seg_acessos a ORDER BY a.id DESC LIMIT 40`);
    const erradas = await db.all("SELECT acao, detalhe, criado_em FROM auditoria WHERE acao IN ('Conta travada (5 senhas erradas)','Senha errada 3 vezes','Tentativa de entrar no painel (errou)','Errou o PIN ao trocar de perfil','Errou o PIN do perfil principal') ORDER BY id DESC LIMIT 30");
    const barrados = await db.all('SELECT nome, contato, ip, aparelho, motivos, criado_em FROM seg_barrados ORDER BY id DESC LIMIT 30');
    const cl = await db.all("SELECT id, nome, email, telefone, cpf, status, criado_em FROM clientes WHERE NOT seg_confiavel AND status<>'bloqueado' ORDER BY id DESC LIMIT 5000");
    const suspeitos = cl.map((x) => ({ id: x.id, nome: x.nome, status: x.status, criado_em: x.criado_em, motivos: dadosFalsos(x) })).filter((x) => x.motivos.length).slice(0, 50);
    res.json({ acessos, erradas, barrados, suspeitos });
  }));
  app.post('/api/admin/seguranca/cliente/:id/:acao', auth, h(async (req, res) => {
    soAdm(req); await pronto; const id = Number(req.params.id); const a = req.params.acao;
    const cli = await db.get('SELECT id, nome FROM clientes WHERE id=?', [id]); if (!cli) throw erro(404, 'Cliente não encontrado.');
    if (a === 'confiavel') { await db.run('UPDATE clientes SET seg_confiavel=TRUE WHERE id=?', [id]); await auditar(req, 'Marcou cliente como de verdade (segurança)', cli.nome); }
    else if (a === 'bloquear') { await db.run("UPDATE clientes SET status='bloqueado', sessao=sessao+1 WHERE id=?", [id]); if (c.esquecerSessao) c.esquecerSessao('cliente', id); await auditar(req, 'Bloqueou cliente (segurança)', cli.nome); }
    else if (a === 'derrubar') { await db.run('UPDATE clientes SET sessao=sessao+1 WHERE id=?', [id]); if (c.esquecerSessao) c.esquecerSessao('cliente', id); await auditar(req, 'Derrubou as sessões do cliente', cli.nome); }
    else throw erro(400, 'Ação inválida.');
    res.json({ ok: true });
  }));

  return { conferirCadastro, contouCadastro, senhaSegura, dadosFalsos, registrarAcesso, aparelhoDe };
};
module.exports.senhaSegura = senhaSegura;
module.exports.dadosFalsos = dadosFalsos;
