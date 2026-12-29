// Textos e opções que vêm prontos no site. TUDO aqui pode ser trocado pelo painel (aba Editar o site).
'use strict';
const SITE = {
  letreiro: { ativo: true, itens: ['🐾 Ganhe patinhas em todo cuidado e troque por desconto na lojinha', '🛍️ Lojinha nova: mimos escolhidos a dedo', '🎁 Indique um amigo e ganhe patinhas', '📸 Relatório com foto em todo cuidado'] },
  marca: {
    nome: 'Pata & Lar', slogan: 'Pet sitting de alto padrão · São Paulo', logo_animada: true, estilo_logo: 'dupla',
    cor_principal: '#FF8A3D', cor_escura: '#2B1B12', cor_fundo: '#FFF7EC', cor_destaque: '#FFD45C', logo: null
  },
  inicio: {
    selo: 'Pet sitting de alto padrão · São Paulo',
    titulo: 'Eles ficam em casa.', titulo2: 'Nós cuidamos de tudo.',
    texto: 'Cuidadores fixos, visitas com hora marcada e relatório com foto. Seu cão ou gato na rotina dele, com padrão de hotel cinco estrelas.',
    botao: 'Criar minha conta', botao2: 'Como funciona', foto: null
  },
  faixa: ['Passeio no horário', 'Ração na medida', 'Caixinha limpa', 'Água fresca', 'Carinho sem pressa', 'Relatório com foto', 'Remédio na hora certa'],
  casal: { titulo: 'Um casal, dois especialistas.', texto: 'Ele cuida de cães e gatos; ela é especialista em gatos. O seu pet sempre conhece quem chega.', foto: null },
  quem_somos: {
    titulo: 'Quem somos', subtitulo: 'Um casal apaixonado por bichos, cuidando do seu como se fosse nosso.',
    historia: 'Começamos cuidando dos pets da família e dos amigos. Virou missão: deixar o seu cão ou gato feliz na própria casa, na rotina dele, enquanto você viaja ou trabalha tranquilo.\n\nCada visita tem hora marcada, carinho sem pressa e um relatório com fotos para você acompanhar de onde estiver.',
    foto: null, frase_destaque: 'Seu pet em casa, no colo de quem ama bicho.',
    valores: [
      { icone: '💛', titulo: 'Carinho sem pressa', texto: 'O tempo da visita é do seu pet.' },
      { icone: '🔑', titulo: 'Confiança', texto: 'Chave, casa e rotina tratadas com todo o cuidado.' },
      { icone: '📸', titulo: 'Transparência', texto: 'Fotos e relatório em todas as visitas.' }
    ]
  },
  frases: ['Quem ama cuida — e quem cuida manda foto.', 'Casa é onde o rabo abana.', 'Gato feliz é gato na rotina dele.', 'Você viaja tranquilo. Ele fica em casa, feliz.'],
  animacoes: { nivel: 'completa', mascotes: true, trilha: true, faixa: true, confete: true, cartoes: true },
  passos: {
    titulo: 'Simples como deve ser.', subtitulo: 'Três passos.',
    itens: [
      { titulo: 'Crie sua conta', texto: 'Em um minuto. Depois, o perfil completo do seu pet.' },
      { titulo: 'Visita de apresentação', texto: 'Uma visita de apresentação para conhecer o pet, a casa e combinar a chave.' },
      { titulo: 'Escolha os dias', texto: 'Monte o cuidado do seu jeito e acompanhe cada visita pelo celular.' }
    ]
  },
  gatos: { selo: 'Gatos', titulo: 'No tempo dele, do jeito dele.', texto: 'Caixinha limpa, água fresca e carinho sem forçar. Com quem entende de gato.', foto: null },
  caes: { selo: 'Cães', titulo: 'Passeio, brincadeira e rotina.', texto: 'Energia gasta, ração no horário e a casa em ordem quando você voltar.', foto: null },
  acompanhe: {
    selo: 'No seu celular', titulo: 'Você acompanha tudo.', subtitulo: 'De qualquer lugar.',
    itens: [
      { titulo: 'Chegada e saída com hora certa', texto: 'Você sabe a hora exata de cada visita.' },
      { titulo: 'Relatório de cada visita', texto: 'Fotos, o que comeu, o passeio e recados.' },
      { titulo: 'Lista de presença do pet', texto: 'Cada visita marcada no calendário dele.' }
    ]
  },
  planos_chamada: { titulo: 'Todos os pets da casa, como família.', texto: 'O valor é uma diária por pet ({diaria_cao} por cão, {diaria_gato} por gato), com até {horas} horas de cuidado por dia. Do Individual ao Grande Família, com dois cuidadores de animais a partir de 4 pets. O preço aparece na hora, quando você monta o cuidado.' },
  depoimentos_titulo: 'Quem já confiou o pet a nós',
  faq: [
    { pergunta: 'Como funciona a chave da casa?', resposta: 'Combinamos tudo na visita de apresentação: chave entregue em mãos, portaria ou fechadura com senha. Você escolhe.' },
    { pergunta: 'O que acontece em cada visita?', resposta: 'Comida e água frescas, limpeza (caixinha ou xixi), passeio ou brincadeira, carinho e um relatório com foto no seu celular.' },
    { pergunta: 'E se o meu pet precisar de veterinário?', resposta: 'Avisamos você na hora e segue o que estiver no perfil do pet: veterinário de confiança e o limite de gasto que você deixou.' },
    { pergunta: 'Vocês fazem só passeio?', resposta: 'Fazemos! Para cães, tem a aba Só passeio: valor por hora de saída, de 1 a 4 saídas por dia, quantas vezes por semana você quiser. É à parte do cuidado em casa.' },
    { pergunta: 'Vocês dão banho?', resposta: 'Banho de pet shop, não. O nosso trabalho é o cuidado em casa: comida, água, limpeza, passeio, brincadeira, remédio e companhia.' },
    { pergunta: 'Como funciona o preço?', resposta: 'É uma diária por pet: {diaria_cao} por cão e {diaria_gato} por gato. Cada diária dá direito a até {horas} horas de cuidado no dia (horários de 1 hora). Os horários são seguidos, no mesmo local (ex.: 9h e 10h). Precisa de horários separados no mesmo dia? Combine com o suporte pelo WhatsApp, conforme a região: cada horário separado conta como uma diária nova. Precisa só de 1 hora, num dia avulso ou de última hora? Pode pedir: o valor é o mesmo da diária. Todos os pets da casa entram juntos, como família: 2 pets é o Plano Irmãos, 3 o Amigos, 4 o Família e 5 o Grande Família (a partir de 4 pets vão dois cuidadores de animais). Em feriados e datas festivas a diária muda, e o site já mostra na conta.' },
    { pergunta: 'E se eu precisar de mais tempo? (hora extra)', resposta: 'A hora extra é a hora colada no seu horário, enquanto o cuidador de animais já está na sua casa (ex.: 9h às 11h + 11h às 12h). Cada hora extra é por pet ({extra_cao} por cão, {extra_gato} por gato). Um horário separado no mesmo dia (ex.: de manhã e outro à noite) não é hora extra: conta como uma diária nova. Peça já no pedido. Ex.: 1 cão, {horas_mais_1} horas no dia = diária {diaria_cao} + 1 hora extra {extra_cao}. A hora extra depende da nossa agenda: conferimos e confirmamos pelo app. Se não couber, avisamos e você paga só a diária.' },
    { pergunta: 'Dá para pedir de última hora?', resposta: 'Dá, se tiver horário livre na agenda (o site mostra ao vivo). Pedido de última hora costuma ser mais caro, mas aqui é promoção: o valor é o mesmo da diária, mesmo que seja só 1 hora.' },
    { pergunta: 'Vocês levam brinquedos e coleira?', resposta: 'Usamos tudo o que é do seu pet: brinquedos, coleira, caminha e produtos. É mais seguro para a saúde dele. Se você preferir que levemos os nossos, é cobrado por item.' },
    { pergunta: 'Quem vai cuidar do meu pet?', resposta: 'Assim que você faz o pedido, conferimos a agenda e confirmamos. Aí aparece no site quem vai até a sua casa, com foto.' },
    { pergunta: 'Posso cancelar?', resposta: 'Pode. O cancelamento é grátis até 48 horas antes da primeira visita.' }
  ],
  contato: { whatsapp: '', numeros: [{ nome: 'TuTu', numero: '(11) 94044-0572' }, { nome: 'Carina', numero: '(11) 94902-1003' }], telefone: '', horario: '', instagram: '', tiktok: '', email: '', cidade: 'São Paulo · SP', rodape: 'Cuidado com cães e gatos na casa deles.' },
  numeros: { titulo: 'Cuidado que dá para medir.' },
  dia: {
    titulo: 'Como é uma visita.', subtitulo: 'Do portão ao relatório.',
    itens: [
      { hora: 'Chegada', titulo: 'Check-in com hora certa', texto: 'Você recebe o aviso de que chegamos.' },
      { hora: '5 min', titulo: 'Água e comida', texto: 'Tudo fresco e na medida que você deixou no perfil.' },
      { hora: '15 min', titulo: 'Limpeza', texto: 'Caixinha, xixi e cocô: a casa em ordem.' },
      { hora: '30 min', titulo: 'Passeio e brincadeira', texto: 'Energia gasta no ritmo de cada pet.' },
      { hora: 'Saída', titulo: 'Relatório com fotos', texto: 'O que comeu, como estava e um recado para você.' }
    ]
  },
  loja_chamada: { titulo: 'Mimos da lojinha.', texto: 'Petiscos, brinquedos e acessórios escolhidos por quem cuida. Entregamos na próxima visita.' },
  secoes: { casal: true, quem_somos: true, frases: true, numeros: true, passos: true, dia: true, especies: true, acompanhe: true, planos: true, loja: true, depoimentos: true, faq: true },
  termos: 'Ao criar a conta você concorda com o atendimento na sua casa nos dias e horários contratados, com o envio de fotos do seu pet para você mesmo e com o uso dos seus dados só para prestar o serviço. Seus documentos ficam guardados com segurança e não são compartilhados.'
};
const GERAL = { manutencao: false, mensagem_manutencao: 'Estamos ajustando o site. Volte em alguns minutos.', aceitando_clientes: true,
  tema_padrao: 'classico', temas_liberados: ['classico', 'noite', 'menta', 'lavanda', 'oceano'], layout_padrao: 'topo', cliente_escolhe_aparencia: true,
  site_url: 'https://toca-pet.pages.dev' };  // endereço que vai no QR code (troque se tiver domínio próprio)
const LOJA = {
  visivel: false, vendas_abertas: true, titulo: 'Lojinha', subtitulo: 'Mimos escolhidos a dedo para o seu pet',
  aviso_fechada: 'A lojinha abre em breve. Você já pode olhar os produtos.', banner: null,
  categorias: ['Petiscos', 'Brinquedos', 'Acessórios', 'Higiene', 'Camas e mantas'],
  entrega_na_visita: true, retirar: false, entrega_endereco: false, taxa_entrega: 0, pedido_minimo: 0, max_itens: 20
};
// (v5.6) 🐾 Patinhas são PONTOS FIXOS (não porcentagem): cada cuidado contratado e pago rende X patinhas, cada compra paga na
// lojinha rende Y. Elas viram desconto na lojinha: N patinhas = R$ 1 (com teto por pedido). Nunca viram dinheiro de volta.
// Nível: ao chegar num nível novo, o cliente ganha um bônus fixo de patinhas (uma vez só). Sem presente de aniversário.
const FIDELIDADE = {
  ativa: true, nome: 'Patinhas', modelo: 'pontos',
  por_contratacao: 2, por_compra_loja: 1, patinhas_por_real: 10, valor_patinha: 0.1,
  cashback_planos: {}, cashback_loja: 0, uso_max_pct: 30, uso_minimo_reais: 5,
  niveis: [
    { id: 'bronze', nome: 'Bronze', pedidos: 0, bonus: 0, patinhas: 0, cor: '#C98B5B', beneficio: 'Patinhas em todo cuidado' },
    { id: 'prata', nome: 'Prata', pedidos: 3, bonus: 0, patinhas: 5, cor: '#9AA7B4', beneficio: 'Atendimento prioritário na conversa' },
    { id: 'ouro', nome: 'Ouro', pedidos: 8, bonus: 0, patinhas: 10, cor: '#E3B23C', beneficio: 'Prioridade na agenda de feriados' },
    { id: 'diamante', nome: 'Diamante', pedidos: 15, bonus: 0, patinhas: 20, cor: '#6FC3DF', beneficio: 'Prioridade máxima na agenda' }
  ],
  por_visita: 0, bonus_indicacao: 10, bonus_aniversario: 0,
  por_real_loja: 0, resgate_pontos: 300, resgate_valor: 30, validade_cupom_dias: 60
};
const TAREFAS = {
  cao: ['Água fresca', 'Comida na medida', 'Passeio', 'Recolher cocô e xixi', 'Brincadeira', 'Carinho'],
  gato: ['Água fresca', 'Comida na medida', 'Caixinha limpa', 'Brincadeira', 'Escovar', 'Carinho']
};
const PIX = { chave: '', tipo: '', nome: '', cidade: 'Sao Paulo', banco: '', instrucoes: 'Pague pelo app do seu banco com o Pix copia e cola ou o QR Code. Depois envie o comprovante aqui.' };
module.exports = { SITE, GERAL, PIX, LOJA, FIDELIDADE, TAREFAS };
// (v5.3) textos de fábrica antigos (preço por hora): trocados uma vez pelos novos, só se você não tiver editado
module.exports.ANTIGOS_V53 = { planos_chamada_texto: ["O valor é por pet e por hora. Do Individual ao Grande Família, com dois profissionais a partir de 4 pets. O preço aparece na hora, quando você monta o cuidado.", "O valor é uma diária por pet, com até 2 horas de cuidado por dia. Do Individual ao Grande Família, com dois cuidadores de animais a partir de 4 pets. O preço aparece na hora, quando você monta o cuidado."],
  faq: { 'Como funciona o preço?': ["É por pet e por hora. Todos os pets da casa entram juntos, como família: 2 pets é o Plano Irmãos, 3 o Amigos, 4 o Família e 5 o Grande Família (a partir de 4 pets vão dois profissionais). Em feriados e datas festivas o valor por hora é diferente, e o site já mostra na conta.", "É uma diária por pet, e cada diária dá direito a até 2 horas de cuidado no dia (2 horários de 1 hora). De preferência, os 2 horários seguidos (ex.: 9h e 10h); se preferir, um de manhã e outro à tarde ou à noite. Precisa só de 1 hora, num dia avulso ou de última hora? Pode pedir: o valor é o mesmo da diária. Todos os pets da casa entram juntos, como família: 2 pets é o Plano Irmãos, 3 o Amigos, 4 o Família e 5 o Grande Família (a partir de 4 pets vão dois cuidadores de animais). Em feriados e datas festivas a diária muda, e o site já mostra na conta."],
    'E se eu precisar de mais tempo? (hora extra)': ["Escolha um horário a mais no dia: cada hora a mais é a hora extra, cobrada por pet (o valor aparece no site). Ex.: com 1 cão, a diária de 2 horas + 1 hora extra. A hora extra depende da nossa agenda: a gente confere e confirma no app. Se não couber, avisamos e você paga só a diária."] } };
