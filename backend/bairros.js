// Os 96 distritos da cidade de São Paulo, por zona. No começo só alguns da Zona Sul ficam ligados;
// para crescer, é só ligar o distrito no painel (aba Bairros atendidos).
'use strict';
const ZONAS = {
  'Centro': ['Bela Vista', 'Bom Retiro', 'Cambuci', 'Consolação', 'Liberdade', 'República', 'Santa Cecília', 'Sé'],
  'Zona Sul': ['Campo Belo', 'Campo Grande', 'Campo Limpo', 'Capão Redondo', 'Cidade Ademar', 'Cidade Dutra', 'Cursino', 'Grajaú', 'Ipiranga',
    'Jabaquara', 'Jardim Ângela', 'Jardim São Luís', 'Marsilac', 'Moema', 'Parelheiros', 'Pedreira', 'Sacomã', 'Santo Amaro', 'Saúde',
    'Socorro', 'Vila Andrade', 'Vila Mariana'],
  'Zona Oeste': ['Alto de Pinheiros', 'Barra Funda', 'Butantã', 'Itaim Bibi', 'Jaguara', 'Jaguaré', 'Jardim Paulista', 'Lapa', 'Morumbi',
    'Perdizes', 'Pinheiros', 'Raposo Tavares', 'Rio Pequeno', 'Vila Leopoldina', 'Vila Sônia'],
  'Zona Norte': ['Anhanguera', 'Brasilândia', 'Cachoeirinha', 'Casa Verde', 'Freguesia do Ó', 'Jaçanã', 'Jaraguá', 'Limão', 'Mandaqui',
    'Perus', 'Pirituba', 'Santana', 'São Domingos', 'Tremembé', 'Tucuruvi', 'Vila Guilherme', 'Vila Maria', 'Vila Medeiros'],
  'Zona Leste': ['Água Rasa', 'Aricanduva', 'Artur Alvim', 'Belém', 'Brás', 'Cangaíba', 'Carrão', 'Cidade Líder', 'Cidade Tiradentes',
    'Ermelino Matarazzo', 'Guaianases', 'Iguatemi', 'Itaim Paulista', 'Itaquera', 'Jardim Helena', 'José Bonifácio', 'Lajeado', 'Mooca',
    'Pari', 'Parque do Carmo', 'Penha', 'Ponte Rasa', 'Sapopemba', 'São Lucas', 'São Mateus', 'São Miguel', 'São Rafael', 'Tatuapé',
    'Vila Curuçá', 'Vila Formosa', 'Vila Jacuí', 'Vila Matilde', 'Vila Prudente']
};
const LIGADOS_NO_COMECO = ['Santo Amaro', 'Campo Belo', 'Campo Grande', 'Jabaquara', 'Campo Limpo', 'Vila Andrade', 'Itaim Bibi', 'Moema',
  'Saúde', 'Vila Mariana', 'Jardim Paulista', 'Pinheiros'];
// nomes de bairro (como vêm do CEP) que ficam dentro de um distrito
const APELIDOS = {
  'brooklin': 'Itaim Bibi', 'brooklin paulista': 'Itaim Bibi', 'brooklin novo': 'Itaim Bibi', 'cidade moncoes': 'Itaim Bibi', 'vila olimpia': 'Itaim Bibi',
  'vila nova conceicao': 'Itaim Bibi', 'itaim': 'Itaim Bibi', 'chacara itaim': 'Itaim Bibi', 'jardim europa': 'Jardim Paulista', 'jardim america': 'Jardim Paulista',
  'jardins': 'Jardim Paulista', 'cerqueira cesar': 'Jardim Paulista', 'jardim paulistano': 'Jardim Paulista', 'vila madalena': 'Pinheiros',
  'granja julieta': 'Santo Amaro', 'chacara santo antonio': 'Santo Amaro', 'alto da boa vista': 'Santo Amaro', 'jardim marajoara': 'Campo Grande',
  'interlagos': 'Cidade Dutra', 'vila sao francisco': 'Butantã', 'panamby': 'Vila Andrade', 'jardim vitoria regia': 'Vila Andrade',
  'indianopolis': 'Moema', 'planalto paulista': 'Moema', 'vila clementino': 'Vila Mariana', 'paraiso': 'Vila Mariana', 'aclimacao': 'Liberdade',
  'chacara klabin': 'Vila Mariana', 'vila guarani': 'Jabaquara', 'vila santa catarina': 'Jabaquara', 'cidade vargas': 'Jabaquara',
  'americanopolis': 'Jabaquara', 'jardim prudencia': 'Campo Grande', 'vila mascote': 'Santo Amaro', 'jardim taquaral': 'Santo Amaro'
};
const tirar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const TODOS = [];
for (const [zona, lista] of Object.entries(ZONAS)) for (const nome of lista) TODOS.push({ nome, zona });
// acha o distrito a partir do bairro que veio do CEP
function distritoDe(bairro) {
  const t = tirar(bairro); if (!t) return null;
  const exato = TODOS.find((d) => tirar(d.nome) === t); if (exato) return exato.nome;
  if (APELIDOS[t]) return APELIDOS[t];
  for (const [k, v] of Object.entries(APELIDOS)) if (t.startsWith(k)) return v;
  const contem = TODOS.find((d) => t.includes(tirar(d.nome)) && tirar(d.nome).length > 4);
  return contem ? contem.nome : null;
}
module.exports = { ZONAS, TODOS, LIGADOS_NO_COMECO, distritoDe, tirar };
