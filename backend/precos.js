// Planos, preços e o cálculo do valor. O site mostra a conta, mas quem decide o valor é sempre o servidor.
'use strict';
// (v5.4) {horas}, {diaria_cao}, {diaria_gato}, {extra_cao}, {extra_gato}: o site troca pelos valores de Preços na hora
const TEXTO_VISITAS_V56 = 'A diária dá direito a até {horas} horas seguidas por dia, no mesmo local (horários de 1 hora, ex.: 9h e 10h). Precisa de horários separados no mesmo dia? Combine com o suporte pelo WhatsApp, conforme a região.';
// (v5.8.24) o cliente escolhe o 1º e o 2º horário; o ideal é um perto do outro (manhã e tarde). Horário da noite tem adicional por dia.
const TEXTO_VISITAS = 'A diária dá direito a até {horas} horários de 1 hora por dia. Escolha o 1º e o 2º horário: o ideal é um perto do outro (ex.: um de manhã e outro à tarde). Horário da noite tem adicional por dia.';
const TEXTO_VISITAS_ANTIGOS = ['A diária dá direito a até {horas} horas por dia (horários de 1 hora). De preferência, escolha os horários seguidos (ex.: 9h e 10h), que é mais fácil de confirmar. Se preferir, pode ser um de manhã e outro à tarde ou à noite.', 'A diária dá direito a 2 horas por dia: 2 horários de 1 hora. De preferência, escolha os 2 seguidos (ex.: 9h e 10h), que é mais fácil de confirmar. Se preferir, pode ser um de manhã e outro à tarde ou à noite.', 'São 2 horários de 1 hora por dia: um em cada período (manhã, tarde ou noite) ou os dois no mesmo período. Quer mais tempo? Escolha um horário extra (valor à parte).'];
// (v5.3) quem ainda tem o preço "por hora" salvo passa para a diária (mesmos números: R$ 90 = a diária de 2 horas do cão)
function casaNova(K) {
  if (!K || typeof K !== 'object') return K;
  if (K.valor_hora && !K.valor_dia) K.valor_dia = { ...K.valor_hora };
  if (K.valor_hora_festivo && !K.valor_dia_festivo) K.valor_dia_festivo = { ...K.valor_hora_festivo };
  delete K.valor_hora; delete K.valor_hora_festivo; delete K.hora_extra_visita_longa;
  if (K.horas_incluidas == null || K.horas_incluidas === '') K.horas_incluidas = 2;
  // (v5.3) "profissionais" → "cuidadores de animais" nos textos de fábrica dos planos
  const TX = { 'Quatro pets: vão dois profissionais.': 'Quatro pets: vão dois cuidadores de animais.', 'Cinco pets: dois profissionais, ninguém fica sem atenção.': 'Cinco pets: dois cuidadores de animais, ninguém fica sem atenção.' };
  for (const g of (Array.isArray(K.grupos) ? K.grupos : [])) if (g && TX[g.texto]) g.texto = TX[g.texto];
  if (K.visitas_dia && (!K.visitas_dia.texto || TEXTO_VISITAS_ANTIGOS.includes(K.visitas_dia.texto))) K.visitas_dia.texto = TEXTO_VISITAS;
  return K;
}
const PADRAO = {
  precos: { visita_cao: 96, visita_gato: 80, segunda_visita: 65, pet_adicional: 20 },
  recorrencias: [
    { id: 'avulso', nome: 'Só desta vez', desconto: 0, ciclos: 1 },
    { id: 'mensal', nome: 'Todo mês', desconto: 5, ciclos: 0 },
    { id: 'semestral', nome: '6 meses', desconto: 12, ciclos: 6 }
  ],
  horarios: [
    { id: 'manha', nome: 'Manhã', faixa: '8h às 11h' },
    { id: 'tarde', nome: 'Tarde', faixa: '13h às 17h' },
    { id: 'noite', nome: 'Noite', faixa: '18h às 21h' }
  ],
  planos: [
    { id: 'basico', nome: 'Básico', chamada: 'Pra quem sai poucos dias', visitas: 3, visitas_mes: 12, por_semana: true, desconto: 0, cor: '#BFE4F5', destaque: '', ativo: true,
      itens: ['Ração, água e carinho', 'Relatório com foto', 'Você escolhe os dias'] },
    { id: 'conforto', nome: 'Conforto', chamada: 'Uma semana tranquila', visitas: 7, desconto: 6, cor: '#D4EBCF', destaque: '', ativo: true,
      itens: ['Tudo do Básico', 'Todo dia, sem falta', 'Passeio ou caixinha diária'] },
    { id: 'premium', nome: 'Premium', chamada: 'Viagens e férias', visitas: 15, desconto: 11, cor: '#FF8A3D', destaque: 'Mais escolhido', ativo: true,
      itens: ['Tudo do Conforto', 'Relatório com vídeo', 'Remédio no horário'] },
    { id: 'elite', nome: 'Elite', chamada: 'O mês inteiro, sem preocupação', visitas: 30, desconto: 19, cor: '#E9C46A', destaque: '', ativo: true,
      itens: ['Tudo do Premium', 'Cuidador fixo e prioridade na agenda', 'Carteirinha dourada'] }
  ],
  // 🦮 só passeio (cães): valor à parte, por duração e por pacote
  passeio: {
    ativo: false, nome: 'Só passeio (antigo)', texto: 'Passeio com o seu cão, buscando e devolvendo em casa. Sem visita de cuidado.',
    duracoes: [{ min: 30, preco: 50 }, { min: 60, preco: 80 }],
    pacotes: [{ id: 'p1', nome: 'Um passeio', passeios: 1, desconto: 0 }, { id: 'p4', nome: '4 passeios', passeios: 4, desconto: 5 },
      { id: 'p8', nome: '8 passeios', passeios: 8, desconto: 10 }, { id: 'p12', nome: '12 passeios', passeios: 12, desconto: 15 }]
  },
  visita_apresentacao_gratis: true,
  cancelamento_horas: 48,
  antecedencia_dias: 0,   // (v5.3) pedido de última hora vale, se a agenda tiver horário livre
  // ===== v4: 🏡 cuidado em casa por pet e por hora (todos os pets da casa juntos, como família)
  casa: {
    ativo: true, nome: 'Cuidado em casa',
    texto: 'Vamos até a sua casa e cuidamos de todos os pets juntos, como família: comida, água, limpeza, brincadeira, carinho e relatório com foto.',
    // (v5.3) 📅 DIÁRIA por pet: cobre 2 horas por dia (2 horários de 1h; de preferência seguidos, ex.: 9h e 10h).
    // ⏱️ Hora extra: cada hora a mais no dia (um horário a mais), por pet. Depende da agenda: a equipe confirma ao aceitar.
    // Em data festiva a diária muda e a hora extra sobe a mesma diferença.
    valor_dia: { cao: 90, gato: 80 },   // (v5.8.24) valores do TuTu, 31/12/2026
    valor_dia_festivo: { cao: 110, gato: 100 },
    // (v5.8.24) 🌙 adicional noturno: se algum horário do dia começa a partir de 'desde', o dia custa + valor (uma vez por dia, não por pet)
    adicional_noturno: { ativo: true, valor: 10, desde: '18:00' },
    horas_incluidas: 2,
    valor_hora_extra: { cao: 80, gato: 70 },
    // (v5.8.2) 🦮 saidinha do cão: INCLUSA em cada horário de 1 hora (30 min). Dá para trocar no painel para 'cobrada à parte' ou desligar.
    saida_cao: { ativo: true, inclusa: true, minutos: 30, valor: 25, texto: 'Saidinha de 30 minutos com o cão em cada horário de 1 hora (passeio no quarteirão)' },
    horas: [1],
    periodos: [{ id: 'avulso', nome: 'Só um dia', dias: 1 }, { id: 'semana', nome: '1 semana', dias: 7 }, { id: 'quinzena', nome: '15 dias', dias: 15 }, { id: 'mes', nome: '1 mês', dias: 30 }],
    grupos: [
      { pets: 1, id: 'individual', nome: 'Individual', profissionais: 1, texto: 'Um pet, toda a atenção.', cor: '#BFE4F5' },
      { pets: 2, id: 'irmaos', nome: 'Plano Irmãos', profissionais: 1, texto: 'Dois pets da casa, cuidados juntos.', cor: '#D4EBCF' },
      { pets: 3, id: 'amigos', nome: 'Plano Amigos', profissionais: 1, texto: 'Três pets, uma turma inteira.', cor: '#FFD45C' },
      { pets: 4, id: 'familia', nome: 'Plano Família', profissionais: 2, texto: 'Quatro pets: vão dois cuidadores de animais.', cor: '#FFB27A' },
      { pets: 5, id: 'grande_familia', nome: 'Plano Grande Família', profissionais: 2, texto: 'Cinco pets: dois cuidadores de animais, ninguém fica sem atenção.', cor: '#E4D8FF' }
    ],
    max_pets: 5,
    visitas_dia: { min: 2, max: 3, padrao: 2, texto: TEXTO_VISITAS },
    horarios_seguidos: false,   // (v5.8.24) seguidos ou separados: o site avisa para escolher um perto do outro
    // (v5.8.4) ⚡ pedido de ÚLTIMA HORA (para hoje ou amanhã): diária própria por pet (cão e gato R$ 100), 2 horas por direito.
    // Pedido feito à noite (a partir de 'noite_desde') para o mesmo dia: só 1 hora naquele dia.
    ultima_hora: { ativo: true, valor_dia: { cao: 100, gato: 100 }, dias: 1, noite_desde: '18:00', noite_horas: 1 },
    chegada: { de: '05:00', ate: '23:00' }   // limite geral; os horários de verdade saem da Escala
  },
  // ===== v4: 🦮 só passeio (cães), por hora de saída
  passeio_hora: {
    ativo: true, nome: 'Só passeio', texto: 'Buscamos o seu cão em casa, passeamos e devolvemos. Você escolhe quantas saídas por dia e quantas vezes por semana.',
    valor_hora: 75, valor_hora_festivo: 75, horas: [0.5, 1, 2],
    valor_meia: 50, valor_meia_festivo: 50,   // (v5.8.3) 🦮 saída de 30 min por fora: R$ 50 (1 hora: R$ 75)
    periodos_dia: [{ id: 'manha', nome: 'Manhã', hora: '08:00' }, { id: 'meio', nome: 'Meio-dia', hora: '12:00' }, { id: 'tarde', nome: 'Tarde', hora: '16:00' }, { id: 'noite', nome: 'Noite', hora: '19:00' }],
    semanas: [1, 2, 4], max_caes: 3
  },
  // ===== v4: extras
  extras: {
    itens_nossos: { ativo: true, valor_gato: 10, valor_cao: 20, texto: 'Usamos os brinquedos, coleiras e produtos do próprio pet: é mais seguro para a saúde dele. Se preferir que levemos os nossos, é cobrado por item.' },
    banho: { ativo: false, valor: 0, texto: 'Banho em casa, na área externa, com os produtos do próprio pet.' }
  },
  // ===== v4: datas festivas (valor fixo por pet/hora). auto = feriados nacionais + São Paulo
  festivas: { auto: true, extras: [], ignorar: [] }
};
const r2 = (n) => Math.round(n * 100) / 100;
const iso = (d) => d.toISOString().slice(0, 10);
const somaDias = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const diaSemana = (s) => new Date(s + 'T12:00:00Z').getUTCDay();

// datas das visitas de um ciclo
function datasDoCiclo({ plano, recorrencia, inicio, dias_semana }) {
  const N = plano.por_semana ? (recorrencia === 'avulso' ? plano.visitas : (plano.visitas_mes || plano.visitas * 4)) : plano.visitas;
  const out = [];
  if (plano.por_semana) {
    const dows = (dias_semana || []).map(Number).filter((x) => x >= 0 && x <= 6);
    if (!dows.length) return [];
    for (let i = 0; out.length < N && i < 400; i++) { const d = somaDias(inicio, i); if (dows.includes(diaSemana(d))) out.push(d); }
  } else for (let i = 0; i < N; i++) out.push(somaDias(inicio, i));
  return out;
}

// 🦮 só passeio: N passeios nos dias da semana escolhidos (só cães)
function calcularPasseio(C, pedido) {
  const PS = C.passeio || PADRAO.passeio;
  if (!PS.ativo) throw Object.assign(new Error('O serviço de passeio está desligado no momento.'), { status: 400 });
  const caes = (pedido.pets || []).filter((p) => p.especie === 'cao');
  if (!caes.length) throw Object.assign(new Error('O passeio é só para cães. Escolha pelo menos um cão.'), { status: 400 });
  if ((pedido.pets || []).some((p) => p.especie !== 'cao')) throw Object.assign(new Error('Para gatos, escolha um plano de visitas (o passeio é só para cães).'), { status: 400 });
  const dur = (PS.duracoes || []).find((d) => Number(d.min) === Number(pedido.duracao)) || (PS.duracoes || [])[0];
  const pac = (PS.pacotes || []).find((x) => x.id === pedido.pacote) || (PS.pacotes || [])[0];
  if (!dur || !pac) throw Object.assign(new Error('Escolha a duração e o pacote do passeio.'), { status: 400 });
  const hor = (C.horarios || []).find((h) => h.id === pedido.horario);
  if (!hor) throw Object.assign(new Error('Escolha o horário.'), { status: 400 });
  const dows = (pedido.dias_semana || []).map(Number).filter((x) => x >= 0 && x <= 6);
  const N = Number(pac.passeios);
  const datas = [];
  if (N === 1 || !dows.length) { for (let i = 0; datas.length < N && i < N; i++) datas.push(somaDias(pedido.inicio, i)); }
  else for (let i = 0; datas.length < N && i < 400; i++) { const d = somaDias(pedido.inicio, i); if (dows.includes(diaSemana(d))) datas.push(d); }
  const valorVisita = Math.round(Number(dur.preco) * (1 - Number(pac.desconto || 0) / 100) * 100) / 100;
  const bruto = r2(valorVisita * N);
  const extras = Math.max(0, caes.length - 1);
  const vPet = r2(extras * Number((C.precos || {}).pet_adicional || 0) * N);
  return { plano: { id: 'passeio', nome: `${PS.nome} · ${dur.min} min` }, recorrencia: { id: 'avulso', nome: pac.nome, ciclos: 1 }, horario: hor, datas, visitas: N,
    valor_visita: valorVisita, bruto, desconto_recorrencia: 0, pets_extras: extras, valor_pets_extras: vPet, segunda_visita: false, valor_segunda_visita: 0,
    total: r2(bruto + vPet), passeio: { duracao: Number(dur.min), pacote: pac.id } };
}

// calcula o orçamento; pets = [{especie}]
function calcular(cfg, pedido) {
  const C = cfg || PADRAO;
  if (pedido.plano === 'passeio') return calcularPasseio(C, pedido);
  const plano = (C.planos || []).find((p) => p.id === pedido.plano && p.ativo !== false);
  if (!plano) throw Object.assign(new Error('Plano não encontrado.'), { status: 400 });
  const rec = (C.recorrencias || []).find((r) => r.id === pedido.recorrencia);
  if (!rec) throw Object.assign(new Error('Escolha como contratar (só desta vez, todo mês ou 6 meses).'), { status: 400 });
  const hor = (C.horarios || []).find((h) => h.id === pedido.horario);
  if (!hor) throw Object.assign(new Error('Escolha o horário.'), { status: 400 });
  const pets = pedido.pets || [];
  if (!pets.length) throw Object.assign(new Error('Escolha pelo menos um pet.'), { status: 400 });
  const P = C.precos || PADRAO.precos;
  const temCao = pets.some((p) => p.especie === 'cao');
  const base = Number(temCao ? P.visita_cao : P.visita_gato);
  const datas = datasDoCiclo({ plano, recorrencia: rec.id, inicio: pedido.inicio, dias_semana: pedido.dias_semana });
  if (!datas.length) throw Object.assign(new Error('Escolha os dias da semana das visitas.'), { status: 400 });
  const N = datas.length;
  const valorVisita = Math.round(base * (1 - Number(plano.desconto || 0) / 100));
  const bruto = valorVisita * N;
  const descRec = r2(bruto * Number(rec.desconto || 0) / 100);
  const extras = Math.max(0, pets.length - 1);
  const vPet = r2(extras * Number(P.pet_adicional || 0) * N);
  const vSeg = pedido.segunda_visita ? r2(Number(P.segunda_visita || 0) * N) : 0;
  const total = r2(bruto - descRec + vPet + vSeg);
  return {
    plano: { id: plano.id, nome: plano.nome }, recorrencia: { id: rec.id, nome: rec.nome, ciclos: rec.ciclos }, horario: hor,
    datas, visitas: N, valor_visita: valorVisita, bruto, desconto_recorrencia: descRec, pets_extras: extras, valor_pets_extras: vPet,
    segunda_visita: !!pedido.segunda_visita, valor_segunda_visita: vSeg, total
  };
}

// ================================================================ v4
const erro400 = (m) => Object.assign(new Error(m), { status: 400 });
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const minutos = (h) => { const m = HHMM.exec(String(h || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
// Páscoa (algoritmo de Meeus/Jones/Butcher) e feriados que mudam de data
function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}
function feriados(ano) {
  const p = pascoa(ano);
  const fixos = [['01-01', 'Ano Novo'], ['01-25', 'Aniversário de São Paulo'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'], ['07-09', 'Revolução Constitucionalista'],
    ['09-07', 'Independência'], ['10-12', 'Nossa Senhora Aparecida'], ['11-02', 'Finados'], ['11-15', 'Proclamação da República'], ['11-20', 'Consciência Negra'],
    ['12-24', 'Véspera de Natal'], ['12-25', 'Natal'], ['12-31', 'Véspera de Ano Novo']].map(([d, n]) => ({ data: `${ano}-${d}`, nome: n }));
  const moveis = [[-48, 'Carnaval'], [-47, 'Carnaval'], [-2, 'Sexta-feira Santa'], [0, 'Páscoa'], [60, 'Corpus Christi']].map(([n, nome]) => ({ data: somaDias(p, n), nome }));
  return fixos.concat(moveis).sort((x, y) => (x.data < y.data ? -1 : 1));
}
// nome da data festiva (ou null)
function festivoDe(C, data) {
  const F = C.festivas || PADRAO.festivas;
  if ((F.ignorar || []).includes(data)) return null;
  for (const x of F.extras || []) { const de = x.de || x.data, ate = x.ate || de; if (de && data >= de && data <= ate) return x.nome || 'Data festiva'; }
  if (F.auto !== false) { const f = feriados(Number(data.slice(0, 4))).find((x) => x.data === data); if (f) return f.nome; }
  return null;
}
function datasNoPeriodo(inicio, dias, diasSemana) {
  const dows = (diasSemana || []).map(Number).filter((x) => x >= 0 && x <= 6);
  const out = [];
  for (let i = 0; i < dias; i++) { const d = somaDias(inicio, i); if (dias === 1 || !dows.length || dows.includes(diaSemana(d))) out.push(d); }
  return out;
}

// (v5.6) agrupa os horários colados: [9h,10h,21h] com 1h cada → [2,1]
function blocosDe(inis, horas) { const out = []; for (let i = 0; i < inis.length; i++) { if (i && inis[i] === inis[i - 1] + horas * 60) out[out.length - 1]++; else out.push(1); } return out; }

// 🏡 cuidado em casa: pets = [{especie}], horas, periodo, chegada 'HH:MM', inicio, dias_semana, saida_cao, itens_cao, itens_gato, banho
function calcularCasa(C, pedido) {
  const K = C.casa || PADRAO.casa;
  if (K.ativo === false) throw erro400('O cuidado em casa está pausado no momento.');
  const pets = pedido.pets || [];
  if (!pets.length) throw erro400('Escolha pelo menos um pet.');
  const max = Number(K.max_pets) || 5;
  if (pets.length > max) throw erro400(`Para mais de ${max} pets, chame no WhatsApp que montamos o cuidado da sua casa.`);
  const caes = pets.filter((p) => p.especie === 'cao').length, gatos = pets.length - caes;
  const grupos = (K.grupos || []).slice().sort((a, b) => a.pets - b.pets);
  const grupo = grupos.find((g) => Number(g.pets) === pets.length) || grupos.filter((g) => Number(g.pets) <= pets.length).pop() || { id: 'individual', nome: 'Individual', profissionais: 1 };
  const horas = pedido.horas == null || pedido.horas === '' ? 1 : Number(pedido.horas);   // (v5.3) cada horário é de 1h; mais tempo = hora extra
  if (!(horas >= 1 && horas <= 4 && (horas === 1 || (K.horas || []).map(Number).includes(horas)))) throw erro400('Escolha quantas horas tem cada horário.');
  // (v5.8.27) 📅 dias LIVRES: o cliente escolhe os dias que quiser (1, 3, 10, 22…), seguidos ou salteados
  let livres = Array.isArray(pedido.datas) ? [...new Set(pedido.datas.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))].sort() : null;
  if (!(livres && livres.length) && !(K.periodos || []).some((x) => x.id === pedido.periodo) && /^\d{4}-\d{2}-\d{2}$/.test(String(pedido.inicio || ''))) livres = [pedido.inicio];   // sem período: começa com 1 dia
  if (livres && livres.length > 62) throw erro400('São no máximo 62 dias por pedido. Para mais, chame no WhatsApp.');
  const per = livres && livres.length ? { id: 'livre', nome: `${livres.length} dia${livres.length > 1 ? 's' : ''} escolhido${livres.length > 1 ? 's' : ''}`, dias: livres.length } : (K.periodos || []).find((x) => x.id === pedido.periodo);
  if (!per) throw erro400('Escolha os dias no calendário.');
  // (v4.2) visitas no dia: o cliente escolhe de 1 até o máximo (padrão 2 de 1h: manhã + tarde ou noite; podem ser seguidas)
  const VD = K.visitas_dia || PADRAO.casa.visitas_dia; const maxV = Math.max(1, Math.min(6, Number(VD.max) || 3));
  const brutas = (Array.isArray(pedido.chegadas) && pedido.chegadas.length ? pedido.chegadas : [pedido.chegada]).slice(0, 10);
  const inis = [...new Set(brutas.map(minutos))].sort((a, b) => a - b);
  const de = minutos((K.chegada || {}).de) ?? 300, ate = minutos((K.chegada || {}).ate) ?? 1380;
  if (!inis.length || inis.some((m) => m == null)) throw erro400('Escolha o horário da visita.');
  if (inis.length > maxV) throw erro400(`São no máximo ${maxV} horários por dia. Para mais, chame no WhatsApp.`);
  // (v5.3) 1 horário já vale: a diária é a mesma com 1 ou 2 horas (pedido rápido, de última hora). A partir da 3ª hora, hora extra.
  const minV = Math.max(1, Math.min(maxV, Number(K.horas_incluidas) || 2));
  for (const m of inis) if (m < de || m > ate) throw erro400(`Escolha horários entre ${hhmm(de)} e ${hhmm(ate)}.`);
  if (inis[inis.length - 1] + horas * 60 > 24 * 60) throw erro400('Com esse horário, a visita passaria da meia-noite. Escolha mais cedo ou menos horas.');
  for (let i = 1; i < inis.length; i++) if (inis[i] < inis[i - 1] + horas * 60) throw erro400(`As visitas das ${hhmm(inis[i - 1])} e das ${hhmm(inis[i])} se sobrepõem. Escolha horários com pelo menos ${horas}h de diferença.`);
  // (v5.6) horários SEGUIDOS no mesmo local (o cuidador já está na casa). Bloco separado no mesmo dia = diária cheia de novo.
  const blocos = blocosDe(inis, horas);
  if (blocos.length > 1 && K.horarios_seguidos !== false && !pedido.permitir_separados) throw erro400('Os horários do dia precisam ser seguidos (ex.: 9h e 10h). Horários separados, só combinando com o suporte pelo WhatsApp, conforme a região.');
  const ini = inis[0], nV = inis.length;
  if (!(livres && livres.length) && !/^\d{4}-\d{2}-\d{2}$/.test(String(pedido.inicio || ''))) throw erro400('Escolha o dia de começo.');
  const datas = livres && livres.length ? livres : datasNoPeriodo(pedido.inicio, Number(per.dias) || 1, pedido.dias_semana);
  if (!datas.length) throw erro400('Escolha pelo menos um dia da semana dentro do período.');
  const VH = K.valor_dia || K.valor_hora || {}, VF = K.valor_dia_festivo || K.valor_hora_festivo || {};
  const VX = K.valor_hora_extra || {}; const xc = Number(VX.cao ?? (Number(VH.cao) || 0)), xg = Number(VX.gato ?? (Number(VH.gato) || 0));
  const Hinc = Math.max(1, Math.min(12, Number(K.horas_incluidas) || 2));
  const horasDia = nV * horas;
  // cada bloco separado abre uma diária (até Hinc horas); o que passa disso no MESMO bloco é hora extra (colada).
  // Nunca fica mais barato que fazer tudo seguido (diária + horas extras).
  let nDiarias = 0, hExtra = 0;
  for (const b of blocos) { nDiarias++; hExtra += Math.max(0, b * horas - Hinc); }
  { const dc = Number(VH.cao) || 0, dg = Number(VH.gato) || 0, cusSep = nDiarias * (caes * dc + gatos * dg) + hExtra * (caes * xc + gatos * xg), hSeg = Math.max(0, horasDia - Hinc), cusSeg = (caes * dc + gatos * dg) + hSeg * (caes * xc + gatos * xg);
    if (cusSeg > cusSep || K.horarios_seguidos === false) { nDiarias = 1; hExtra = hSeg; } }   // (v5.8.24) horários livres: separado custa o mesmo que seguido (1 diária por dia)
  const SC = K.saida_cao || {}; const inclusa = SC.ativo !== false && SC.inclusa !== false && caes > 0;   // (v5.8.2) inclusa: todo cão ganha a saidinha, sem custo
  const saida = inclusa || (!!pedido.saida_cao && caes > 0 && SC.ativo !== false);
  const vSaida = saida && !inclusa ? Number(SC.valor || 0) : 0;
  // (v5.8.4) ⚡ última hora: o dia do pedido é hoje ou amanhã (padrão). Diária própria por pet. À noite, para hoje: só 1 hora.
  const UH = { ...PADRAO.casa.ultima_hora, ...(K.ultima_hora || {}) }; const agoraSP = pedido._agora ? new Date(pedido._agora) : new Date(Date.now() - 3 * 3600e3);
  const hojeSP = agoraSP.toISOString().slice(0, 10), minAgora = agoraSP.getUTCHours() * 60 + agoraSP.getUTCMinutes();
  const limiteUH = (() => { const t = new Date(hojeSP + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + Math.max(0, Number(UH.dias) || 0)); return t.toISOString().slice(0, 10); })();
  const ehUH = (d) => UH.ativo !== false && d <= limiteUH && d >= hojeSP;
  const noite = UH.ativo !== false && minAgora >= (minutos(UH.noite_desde) ?? 1080);
  if (noite && datas[0] === hojeSP && !pedido.permitir_separados && horasDia > (Number(UH.noite_horas) || 1)) throw erro400(`Pedido de última hora feito à noite: hoje só dá ${Number(UH.noite_horas) || 1} hora. Escolha só 1 horário, ou comece amanhã.`);
  // (v5.8.24) 🌙 adicional noturno: algum horário começa a partir de AN.desde → + AN.valor no dia (uma vez por dia)
  const AN = { ...PADRAO.casa.adicional_noturno, ...(K.adicional_noturno || {}) }; const desdeN = minutos(AN.desde) ?? 1080;
  const temNoite = AN.ativo !== false && Number(AN.valor) > 0 && inis.some((m) => m >= desdeN); const vNoite = temNoite ? r2(Number(AN.valor)) : 0;
  // (v5.8.24) aviso: os 2 horários longe um do outro (ex.: manhã e noite). Pode, mas o ideal é perto (manhã e tarde).
  const longe = inis.length > 1 && inis[inis.length - 1] - inis[0] > 8 * 60;
  const dias = datas.map((d) => {
    const fest = festivoDe(C, d); const uh = ehUH(d); const UV = UH.valor_dia || {};
    let tc = Number(fest ? (VF.cao ?? VH.cao) : VH.cao) || 0, tg = Number(fest ? (VF.gato ?? VH.gato) : VH.gato) || 0;
    if (uh) { tc = Math.max(tc, Number(UV.cao) || 0); tg = Math.max(tg, Number(UV.gato) || 0); }
    const ec = xc + Math.max(0, tc - (Number(VH.cao) || 0)), eg = xg + Math.max(0, tg - (Number(VH.gato) || 0));   // festiva: a hora extra sobe a mesma diferença
    const diaria = r2(nDiarias * (caes * tc + gatos * tg)), extra = r2(hExtra * (caes * ec + gatos * eg));
    const noturno = vNoite; const cuidado = r2(diaria + extra + noturno); const s = r2(caes * vSaida);
    return { data: d, festivo: fest, ultima_hora: uh, diarias: nDiarias, diaria, extra, noturno, cuidado, saida: s, valor: r2(cuidado + s), horas_extras: hExtra, hora_extra: { cao: ec, gato: eg }, valor_dia: { cao: tc, gato: tg } };
  });
  const cuidado = r2(dias.reduce((a, x) => a + x.cuidado, 0)), totSaida = r2(dias.reduce((a, x) => a + x.saida, 0));
  const EX = C.extras || PADRAO.extras, IT = EX.itens_nossos || {};
  const qc = IT.ativo === false ? 0 : Math.max(0, Math.min(20, Math.round(Number(pedido.itens_cao) || 0))) * (caes ? 1 : 0);
  const qg = IT.ativo === false ? 0 : Math.max(0, Math.min(20, Math.round(Number(pedido.itens_gato) || 0))) * (gatos ? 1 : 0);
  const vItens = r2(qc * Number(IT.valor_cao || 0) + qg * Number(IT.valor_gato || 0));
  const BA = EX.banho || {}; const banho = !!pedido.banho && BA.ativo === true && Number(BA.valor) > 0;
  const vBanho = banho ? r2(Number(BA.valor) * pets.length) : 0;
  const total = r2(cuidado + totSaida + vItens + vBanho);
  const fim = hhmm(inis[nV - 1] + horas * 60); const faixas = inis.map((m) => `${hhmm(m)} às ${hhmm(m + horas * 60)}`);
  return {
    plano: { id: 'casa', nome: grupo.nome }, recorrencia: { id: per.id, nome: per.nome, ciclos: 1 },
    horario: { id: hhmm(ini), nome: nV > 1 ? `${nV} visitas por dia` : `Chegada às ${hhmm(ini)}`, faixa: faixas.join(' e ') },
    datas, visitas: datas.length * nV, valor_visita: r2(cuidado / (datas.length * nV)), bruto: cuidado, desconto_recorrencia: 0, pets_extras: 0, valor_pets_extras: 0,
    segunda_visita: false, valor_segunda_visita: 0, total,
    casa: { horas, chegada: hhmm(ini), fim, visitas_dia: nV, incluidas: nV - Math.round(hExtra / horas), extras: Math.round(hExtra / horas), horas_incluidas: Hinc, horas_dia: horasDia,
      valor_dia: { cao: Number(VH.cao) || 0, gato: Number(VH.gato) || 0 }, valor_diarias: r2(dias.reduce((a, x) => a + x.diaria, 0)), valor_horas_extras: r2(dias.reduce((a, x) => a + x.extra, 0)), chegadas: inis.map(hhmm), faixas, pets: pets.length, caes, gatos, grupo: { id: grupo.id, nome: grupo.nome, profissionais: Number(grupo.profissionais) || 1 },
      noturno: { ativo: temNoite, valor_dia: vNoite, desde: hhmm(desdeN), total: r2(dias.reduce((a, x) => a + x.noturno, 0)), config: { ativo: AN.ativo !== false, valor: Number(AN.valor) || 0 } }, horarios_longe: longe,
      valor_hora_extra: { cao: xc, gato: xg }, horas_extras_dia: hExtra, diarias_dia: nDiarias, blocos: blocos.length, seguidos: blocos.length === 1, saida_cao: saida, saida_inclusa: inclusa, saida_minutos: Number(SC.minutos) || 30, valor_saida: totSaida, itens_cao: qc, itens_gato: qg, valor_itens: vItens,
      banho, valor_banho: vBanho, dias_festivos: dias.filter((x) => x.festivo).map((x) => ({ data: x.data, nome: x.festivo })), dias_ultima_hora: dias.filter((x) => x.ultima_hora).map((x) => x.data), ultima_hora: { valor_dia: UH.valor_dia, noite: noite && datas[0] === hojeSP }, dias,
      agenda: datas.flatMap((d) => inis.map((m) => ({ data: d, hora: hhmm(m), minutos: horas * 60 }))) }
  };
}

// (v5.8.24) 🗓️ preço do site para dias escolhidos um a um (cuidado montado pelo painel): pets [{especie}], datas ['AAAA-MM-DD'], horarios ['HH:MM']
// diária por animal (festiva se for feriado), hora extra do (horas_incluidas+1)º horário em diante e 🌙 adicional noturno (uma vez por dia)
function calcularDatas(C, pedido) {
  const K = (C && C.casa) || PADRAO.casa; const pets = pedido.pets || [];
  const caes = pets.filter((p) => p.especie === 'cao').length, gatos = pets.length - caes;
  const inis = [...new Set((pedido.horarios || []).map(minutos).filter((m) => m != null))].sort((a, b) => a - b);
  const datas = [...new Set((pedido.datas || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))].sort();
  const VH = K.valor_dia || {}, VF = K.valor_dia_festivo || {}, VX = K.valor_hora_extra || {};
  const Hinc = Math.max(1, Math.min(12, Number(K.horas_incluidas) || 2)); const horasDia = inis.length * Math.max(1, Number(pedido.horas) || 1); const hExtra = Math.max(0, horasDia - Hinc);
  const AN = { ...PADRAO.casa.adicional_noturno, ...(K.adicional_noturno || {}) }; const desdeN = minutos(AN.desde) ?? 1080;
  const vNoite = AN.ativo !== false && Number(AN.valor) > 0 && inis.some((m) => m >= desdeN) ? r2(Number(AN.valor)) : 0;
  const dias = datas.map((d) => { const fest = festivoDe(C || PADRAO, d);
    const tc = Number(fest ? (VF.cao ?? VH.cao) : VH.cao) || 0, tg = Number(fest ? (VF.gato ?? VH.gato) : VH.gato) || 0;
    const ec = (Number(VX.cao) || 0) + Math.max(0, tc - (Number(VH.cao) || 0)), eg = (Number(VX.gato) || 0) + Math.max(0, tg - (Number(VH.gato) || 0));
    const diaria = r2(caes * tc + gatos * tg), extra = r2(hExtra * (caes * ec + gatos * eg));
    return { data: d, festivo: fest, diaria, extra, noturno: vNoite, valor: r2(diaria + extra + vNoite) }; });
  const soma = (k) => r2(dias.reduce((a, x) => a + x[k], 0));
  return { total: soma('valor'), diarias: soma('diaria'), horas_extras: soma('extra'), noturno: soma('noturno'), noturno_dia: vNoite, dias, caes, gatos,
    valor_dia: { cao: Number(VH.cao) || 0, gato: Number(VH.gato) || 0 }, horas_incluidas: Hinc, horas_extras_dia: hExtra,
    horarios_longe: inis.length > 1 && inis[inis.length - 1] - inis[0] > 8 * 60, noite_desde: hhmm(desdeN) };
}

// 🦮 só passeio por hora: pets (só cães), horas, periodos ['manha',...], dias_semana, semanas, inicio
function calcularPasseioHora(C, pedido) {
  const PS = C.passeio_hora || PADRAO.passeio_hora;
  if (PS.ativo === false) throw erro400('O serviço de passeio está pausado no momento.');
  const pets = pedido.pets || [];
  const caes = pets.filter((p) => p.especie === 'cao');
  if (!caes.length) throw erro400('O passeio é só para cães. Escolha pelo menos um cão.');
  if (pets.some((p) => p.especie !== 'cao')) throw erro400('Para gatos, escolha o cuidado em casa (o passeio é só para cães).');
  if (caes.length > (Number(PS.max_caes) || 3)) throw erro400(`Para mais de ${Number(PS.max_caes) || 3} cães no passeio, chame no WhatsApp.`);
  const horas = Number(pedido.horas);
  if (!(PS.horas || []).map(Number).includes(horas)) throw erro400('Escolha quanto tempo dura cada saída.');
  const ids = [...new Set((Array.isArray(pedido.periodos) ? pedido.periodos : []).map(String))];
  const pers = (PS.periodos_dia || []).filter((x) => ids.includes(x.id));
  if (!pers.length) throw erro400('Escolha pelo menos uma saída por dia (manhã, tarde…).');
  const semanas = Number(pedido.semanas);
  if (!(PS.semanas || []).map(Number).includes(semanas)) throw erro400('Escolha por quantas semanas.');
  const dows = (pedido.dias_semana || []).map(Number).filter((x) => x >= 0 && x <= 6);
  if (!dows.length) throw erro400('Escolha os dias da semana dos passeios.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(pedido.inicio || ''))) throw erro400('Escolha o dia de começo.');
  const datas = datasNoPeriodo(pedido.inicio, semanas * 7, dows);
  if (!datas.length) throw erro400('Nenhum passeio cai nesses dias. Escolha outros dias da semana.');
  const agenda = []; let total = 0; const festivos = [];
  for (const d of datas) {
    const fest = festivoDe(C, d); if (fest) festivos.push({ data: d, nome: fest });
    const vh = Number(fest ? (PS.valor_hora_festivo ?? PS.valor_hora) : PS.valor_hora); const vm = Number(fest ? (PS.valor_meia_festivo ?? PS.valor_meia) : PS.valor_meia);
    const v = caes.length * (horas === 0.5 && vm > 0 ? vm : horas * vh);   // (v5.8.3) 30 min tem valor próprio
    for (const p of pers) { agenda.push({ data: d, hora: p.hora, minutos: horas * 60, periodo: p.id }); total += v; }
  }
  total = r2(total);
  return {
    plano: { id: 'passeio', nome: PS.nome || 'Só passeio' }, recorrencia: { id: 'avulso', nome: semanas === 1 ? '1 semana' : `${semanas} semanas`, ciclos: 1 },
    horario: { id: pers[0].hora, nome: pers.map((p) => p.nome).join(' + '), faixa: pers.map((p) => p.hora).join(', ') },
    datas, visitas: agenda.length, valor_visita: r2(total / agenda.length), bruto: total, desconto_recorrencia: 0, pets_extras: 0, valor_pets_extras: 0,
    segunda_visita: false, valor_segunda_visita: 0, total,
    passeio: { horas, periodos: pers.map((p) => p.id), semanas, dias_semana: dows, caes: caes.length, saidas: agenda.length, valor_hora: Number(PS.valor_hora), valor_meia: Number(PS.valor_meia) || null, dias_festivos: festivos, agenda }
  };
}
const calcularLegado = calcular;
function calcularV4(cfg, pedido) {
  const C = cfg || PADRAO;
  if (pedido.plano === 'casa') return calcularCasa(C, pedido);
  if (pedido.plano === 'passeio' && pedido.periodos) return calcularPasseioHora(C, pedido);
  return calcularLegado(C, pedido);
}
module.exports = { blocosDe, PADRAO, casaNova, TEXTO_VISITAS, TEXTO_VISITAS_V56, calcular: calcularV4, calcularCasa, calcularDatas, calcularPasseioHora, calcularPasseio, datasDoCiclo, somaDias, iso, feriados, festivoDe, pascoa };
