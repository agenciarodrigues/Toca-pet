// (v4.8) 📜 Termo de uso da Toca Pet: fácil de ler, com aceite registrado (versão, data, IP e aparelho).
// - Aparece 5 s depois que o cliente entra e volta até ele aceitar. Sem aceite, não dá para fazer pedido.
// - Fotos e vídeos no site e nas redes sociais são uma ESCOLHA separada (sim ou não), que o cliente muda quando quiser.
// - O texto fica editável no painel: "nova versão" pede novo aceite de todo mundo; "corrigir" não pede.
'use strict';

const PADRAO = {
  versao: '2026-12-25',
  titulo: 'Termo de uso da Toca Pet',
  chamada: 'Antes de cuidar do seu pet, vamos combinar tudo, em poucas linhas.',
  secoes: [
    { id: 'servico', icone: '🐾', titulo: 'O que a gente faz', resumo: 'Cuidamos do seu cão ou gato na sua casa, nos dias e horários do seu pedido.',
      texto: 'A Toca Pet é um serviço de pet sitter: vamos até a sua casa cuidar dos seus cães e gatos enquanto você viaja ou trabalha.\n• Fazemos o que está no seu pedido: comida e água fresca, limpeza da caixinha e do xixi, passeio com o cão (quando contratado), brincadeira, carinho e remédios conforme a sua orientação.\n• Não somos hotel, creche nem clínica veterinária. Não fazemos procedimentos de saúde.\n• Os horários seguem o que você escolheu. Pode haver pequenos atrasos por trânsito: quando acontecer, a gente avisa.' },
    { id: 'casa', icone: '🔑', titulo: 'Entrada na sua casa e a chave', resumo: 'Você autoriza a entrada da equipe escalada, só para cuidar do pet, nos horários combinados.',
      texto: 'Ao aceitar, você autoriza a entrada na sua casa das pessoas da Toca Pet escaladas para o seu pedido, nos dias e horários contratados, só para cuidar dos seus pets.\n• Antes do cuidado você vê, na sua área, quem vai e quando.\n• Chave, senha, controle ou portaria: tudo é combinado com você e guardado com cuidado. Ao final, devolvemos ou deixamos onde você pedir.\n• Na sua casa: não recebemos visitas, não usamos seus objetos e só mexemos no necessário para o cuidado (comida, água, caixinha, guia, remédios).\n• Ao sair, conferimos portas, janelas e portão.\n• Você pode ter câmeras em casa: é só nos avisar.\n• Se, por algum motivo, não conseguirmos entrar (acesso não combinado, portaria sem autorização), avisamos você na hora para resolver.' },
    { id: 'ponto', icone: '⏱️', titulo: 'Ponto de presença e avisos', resumo: 'Você recebe um aviso quando a gente chega e quando sai, com o que foi feito.',
      texto: '• Em cada visita registramos o ponto de entrada e de saída. Você recebe o aviso no celular (se ligou os avisos) e vê tudo na sua área.\n• A lista do que fazer na entrada, durante e na saída é marcada na hora.\n• Para a nossa organização interna, o painel da Toca Pet pode registrar a localização de quem cuida durante o trabalho. Isso não aparece para outros clientes.' },
    { id: 'fotos', icone: '📸', titulo: 'Fotos e vídeos no Diário do pet', resumo: 'As fotos e os vídeos da visita são seus: chegam no Diário, só para você.',
      texto: 'Durante a visita fazemos fotos e vídeos do seu pet e mandamos para você no Diário do pet, na sua área do site.\n• Isso é para você acompanhar: é privado, só você e a nossa equipe veem.\n• Para não pesar, as fotos e os vídeos do Diário ficam disponíveis por alguns dias e depois se apagam sozinhos. Baixe os que quiser guardar.\n• Evitamos filmar pessoas, documentos, objetos de valor e detalhes que mostrem onde você mora.' },
    { id: 'redes', icone: '✨', titulo: 'Site e redes sociais (você escolhe)', resumo: 'Só postamos seu pet no site e nas redes se você disser SIM. Pode mudar quando quiser.',
      texto: 'Adoramos mostrar os nossos clientes de quatro patas! Mas isso é uma escolha sua, separada do resto do termo, e não muda em nada o atendimento.\n• Se você disser SIM: podemos usar fotos e vídeos do seu pet na galeria do site e nas nossas redes sociais (como Instagram e TikTok).\n• Nunca mostramos o seu nome completo, endereço, fachada, placa de carro, documentos ou rosto de pessoas sem pedir antes.\n• Você pode mudar a resposta a qualquer momento em "Meus dados". Se mudar para NÃO, paramos de usar em postagens novas, tiramos do site em até 7 dias e apagamos das redes as postagens que você pedir.\n• Não há pagamento pelo uso das imagens: é uma autorização gratuita, que você pode retirar.' },
    { id: 'passeio', icone: '🦮', titulo: 'Saídas e passeios com cães', resumo: 'Passeio sempre na guia, com cuidado com calor, outros animais e segurança.',
      texto: 'Quando o seu pedido tem passeio ou saída com o cão:\n• O cão sai sempre na guia, com coleira ou peitoral seu, em bom estado e bem ajustado. Se tiver plaquinha de identificação, melhor.\n• Não soltamos o cão na rua nem em parques, a não ser em área fechada e com a sua autorização por escrito.\n• Evitamos horários de calor forte e chão quente, e respeitamos a idade e a saúde do cão.\n• Recolhemos o cocô e evitamos contato com outros animais.\n• Podemos encurtar ou trocar o passeio por brincadeira em casa se houver chuva forte, calor, risco na rua ou se o cão estiver estressado, doente ou agressivo. Sempre avisamos.\n• Se o seu cão puxa muito, foge, é reativo ou já mordeu, conte para a gente antes.\n• Gatos não saem de casa.' },
    { id: 'saude', icone: '🩺', titulo: 'Saúde, remédios e emergência', resumo: 'Conte tudo sobre a saúde do pet. Em emergência, cuidamos e avisamos você na hora.',
      texto: '• Informe vacinas, doenças, alergias, remédios e comportamento no perfil do pet. Informações erradas ou faltando podem colocar o pet em risco.\n• Damos remédios só com a sua orientação escrita (dose e horário), de preferência com a receita do veterinário.\n• Em emergência: tentamos falar com você e com o seu contato de emergência. Se for preciso, levamos o pet ao veterinário que você indicou ou ao mais próximo.\n• As despesas de veterinário, exames e remédios são do tutor, até o limite de emergência que você informou (ou acima, com a sua autorização).\n• Não somos veterinários e não fazemos diagnóstico.' },
    { id: 'seguranca', icone: '🛡️', titulo: 'Segurança e responsabilidades', resumo: 'Cuidamos com atenção e respondemos pelo que for culpa nossa. O que é do pet, é do tutor.',
      texto: '• Respondemos por danos causados por nossa culpa comprovada durante o serviço.\n• Não respondemos por doenças ou problemas que o pet já tinha, por idade, por situações fora do nosso controle (falta de luz ou água, problemas da casa) nem por informações que não nos foram passadas.\n• Danos que o pet causar a outras pessoas ou animais são de responsabilidade do tutor, como manda a lei.\n• Podemos recusar ou interromper um atendimento se houver risco para o pet, para a equipe ou para outras pessoas, sempre avisando você.' },
    { id: 'pedidos', icone: '🗓️', titulo: 'Pedidos, pagamento e cancelamento', resumo: 'O pedido passa pela nossa verificação; você só paga depois que confirmamos quem vai.',
      texto: '• Todo pedido passa pela nossa verificação. Se precisar, ajustamos dias, horários ou detalhes e avisamos você com o valor novo antes de confirmar.\n• Depois de confirmado, você vê quem vai na sua casa, os horários e os detalhes, e paga pelo Pix ou TED, sempre antes do cuidado. Em períodos longos, pode ser uma entrada agora e o restante depois.\n• Cancelamento sem custo até 48 horas antes da primeira visita. Depois disso, valem as regras mostradas no pedido.\n• Mudanças no cuidado: fale com a gente pela Conversa ou pelo WhatsApp.' },
    { id: 'patinhas', icone: '🎁', titulo: 'Patinhas, indicação e lojinha', resumo: 'Patinhas são pontos de carinho que viram desconto. Não são dinheiro.',
      texto: '• Cuidados pagos rendem patinhas, que viram desconto na lojinha e em novos cuidados, conforme as regras do site.\n• Indicou um amigo e ele contratou? Vocês dois ganham patinhas de bônus.\n• Patinhas não são dinheiro, não podem ser trocadas por dinheiro e podem ter validade.' },
    { id: 'dados', icone: '🔒', titulo: 'Seus dados (LGPD)', resumo: 'Usamos seus dados só para cuidar do seu pet. Você pode ver, corrigir ou pedir para apagar.',
      texto: '• Guardamos nome, contato, CPF, endereço, dados dos pets, pagamentos e o histórico das visitas, só para prestar o serviço, emitir recibos e cumprir a lei.\n• Seus dados não são vendidos nem compartilhados, exceto com quem trabalha no seu cuidado e quando a lei exigir.\n• Você pode pedir a qualquer momento para ver, corrigir ou apagar seus dados pela Conversa ou pelo WhatsApp (alguns registros de pagamento precisam ficar guardados pelo prazo da lei).' },
    { id: 'mudancas', icone: '📝', titulo: 'Mudanças neste termo', resumo: 'Se o termo mudar, você vê a nova versão aqui e aceita de novo.',
      texto: '• Quando este termo mudar, avisamos e mostramos a nova versão na sua área, para você ler e aceitar de novo.\n• Este aceite fica registrado com a data, a hora e a versão do termo.\n• Dúvidas? Fale com a gente pela Conversa do site ou pelo WhatsApp.' }
  ]
};

module.exports = function ({ app, db, cfg, salvarCfg, h, erro, txt, auth, authCli, auditar }) {
  async function atual() {
    const T = (await cfg('termos_uso')) || {};
    const secoes = Array.isArray(T.secoes) && T.secoes.length ? T.secoes : PADRAO.secoes;
    return { versao: T.versao || PADRAO.versao, titulo: T.titulo || PADRAO.titulo, chamada: T.chamada || PADRAO.chamada, secoes, atualizado_em: T.atualizado_em || null };
  }
  async function situacao(cid) {
    const c = await db.get('SELECT termos_versao, termos_aceito_em, autoriza_site, autoriza_redes FROM clientes WHERE id=?', [cid]);
    const T = await atual();
    return { versao_atual: T.versao, aceito: !!(c && c.termos_versao === T.versao), versao_aceita: c ? c.termos_versao : null, aceito_em: c ? c.termos_aceito_em : null,
      autoriza_site: c ? c.autoriza_site : null, autoriza_redes: c ? c.autoriza_redes : null };
  }
  app.get('/api/publico/termos', h(async (req, res) => { res.setHeader('Cache-Control', 'public, max-age=120'); res.json(await atual()); }));
  app.get('/api/cliente/termos', authCli, h(async (req, res) => res.json(await situacao(req.usuario.id))));
  app.post('/api/cliente/termos/aceitar', authCli, h(async (req, res) => {
    const b = req.body || {}; const T = await atual();
    if (String(b.versao || '') !== T.versao) throw erro(409, 'O termo foi atualizado agora há pouco. Leia a versão nova e aceite de novo.');
    if (typeof b.site !== 'boolean' || typeof b.redes !== 'boolean') throw erro(400, 'Responda sim ou não sobre fotos do seu pet no site e nas redes sociais.');
    if (b.li !== true) throw erro(400, 'Marque que você leu e aceita o termo.');
    const ip = String(req.ip || '').slice(0, 60), ua = txt(req.get('user-agent'), 200);
    await db.run('UPDATE clientes SET termos_versao=?, termos_aceito_em=NOW(), autoriza_site=?, autoriza_redes=?, aceite_termos_em=COALESCE(aceite_termos_em, NOW()) WHERE id=?', [T.versao, b.site, b.redes, req.usuario.id]);
    await db.run('INSERT INTO termos_aceites (cliente_id, versao, ip, aparelho, autoriza_site, autoriza_redes) VALUES (?,?,?,?,?,?)', [req.usuario.id, T.versao, ip, ua, b.site, b.redes]);
    await auditar(req, 'Aceitou o termo de uso', `versão ${T.versao} · site: ${b.site ? 'sim' : 'não'} · redes: ${b.redes ? 'sim' : 'não'}`);
    res.json(await situacao(req.usuario.id));
  }));
  // mudar a autorização de imagem quando quiser (Meus dados)
  app.put('/api/cliente/termos/imagem', authCli, h(async (req, res) => {
    const b = req.body || {}; if (typeof b.site !== 'boolean' || typeof b.redes !== 'boolean') throw erro(400, 'Responda sim ou não.');
    const antes = await situacao(req.usuario.id);
    await db.run('UPDATE clientes SET autoriza_site=?, autoriza_redes=? WHERE id=?', [b.site, b.redes, req.usuario.id]);
    await db.run('INSERT INTO termos_aceites (cliente_id, versao, ip, aparelho, autoriza_site, autoriza_redes, so_imagem) VALUES (?,?,?,?,?,?,TRUE)', [req.usuario.id, antes.versao_aceita || '-', String(req.ip || '').slice(0, 60), txt(req.get('user-agent'), 200), b.site, b.redes]);
    await auditar(req, 'Mudou a autorização de fotos', `site: ${b.site ? 'sim' : 'não'} · redes: ${b.redes ? 'sim' : 'não'}`);
    res.json(await situacao(req.usuario.id));
  }));
  // painel: editar o texto e ver quem autorizou fotos
  app.get('/api/admin/termos', auth, h(async (req, res) => {
    const T = await atual();
    const n = await db.get(`SELECT COUNT(*) FILTER (WHERE termos_versao=?)::int AS aceitaram, COUNT(*) FILTER (WHERE termos_versao IS DISTINCT FROM ?)::int AS faltam,
      COUNT(*) FILTER (WHERE autoriza_site)::int AS site, COUNT(*) FILTER (WHERE autoriza_redes)::int AS redes FROM clientes WHERE status <> 'excluido'`, [T.versao, T.versao]);
    const autorizados = await db.all(`SELECT c.id, c.nome, c.autoriza_site, c.autoriza_redes, (SELECT string_agg(p.nome, ', ' ORDER BY p.id) FROM pets p WHERE p.cliente_id=c.id AND p.ativo) AS pets
      FROM clientes c WHERE c.status <> 'excluido' AND (c.autoriza_site OR c.autoriza_redes) ORDER BY c.nome LIMIT 300`);
    res.json({ termo: T, padrao_versao: PADRAO.versao, numeros: n, autorizados });
  }));
  app.put('/api/admin/termos', auth, h(async (req, res) => {
    if (!['dono'].includes(req.usuario.papel)) throw erro(403, 'Só o administrador principal muda o termo de uso.');
    const b = req.body || {}; const T = await atual();
    const secoes = (Array.isArray(b.secoes) ? b.secoes : []).slice(0, 20).map((s, i) => ({ id: txt(s.id, 30) || 's' + i, icone: txt(s.icone, 8) || '•', titulo: txt(s.titulo, 80), resumo: txt(s.resumo, 200), texto: String(s.texto || '').slice(0, 4000) }))
      .filter((s) => s.titulo && s.texto);
    if (!secoes.length) throw erro(400, 'O termo precisa ter pelo menos uma parte com título e texto.');
    const nova = b.nova_versao === true;
    const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
    const v = { versao: nova ? hoje.replace(/[: ]/g, '-') : T.versao, titulo: txt(b.titulo, 80) || T.titulo, chamada: txt(b.chamada, 200) || T.chamada, secoes, atualizado_em: new Date().toISOString() };
    await salvarCfg('termos_uso', v);
    await auditar(req, nova ? 'Publicou nova versão do termo de uso' : 'Corrigiu o texto do termo de uso', 'versão ' + v.versao);
    res.json({ ok: true, versao: v.versao, nova });
  }));
  app.post('/api/admin/termos/padrao', auth, h(async (req, res) => {
    if (!['dono'].includes(req.usuario.papel)) throw erro(403, 'Só o administrador principal muda o termo de uso.');
    await salvarCfg('termos_uso', { ...PADRAO, atualizado_em: new Date().toISOString() }); await auditar(req, 'Voltou o termo de uso ao texto original', PADRAO.versao); res.json({ ok: true });
  }));
  return { atual, situacao, aceitou: async (cid) => (await situacao(cid)).aceito };
};
module.exports.PADRAO = PADRAO;
