// Planos, preços e o cálculo do valor. O site mostra a conta, mas quem decide o valor é sempre o servidor.
'use strict';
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
    ativo: true, nome: 'Só passeio', texto: 'Passeio com o seu cão, buscando e devolvendo em casa. Sem visita de cuidado.',
    duracoes: [{ min: 30, preco: 50 }, { min: 60, preco: 80 }],
    pacotes: [{ id: 'p1', nome: 'Um passeio', passeios: 1, desconto: 0 }, { id: 'p4', nome: '4 passeios', passeios: 4, desconto: 5 },
      { id: 'p8', nome: '8 passeios', passeios: 8, desconto: 10 }, { id: 'p12', nome: '12 passeios', passeios: 12, desconto: 15 }]
  },
  visita_apresentacao_gratis: true,
  cancelamento_horas: 48,
  antecedencia_dias: 1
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
module.exports = { PADRAO, calcular, calcularPasseio, datasDoCiclo, somaDias, iso };
