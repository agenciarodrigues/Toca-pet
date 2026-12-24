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
const tirar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const TODOS = [];
for (const [zona, lista] of Object.entries(ZONAS)) for (const nome of lista) TODOS.push({ nome, zona });

// (v4.5) o que está no banco: bairros acrescentados pelo administrador (com ponto no mapa) e pontos dos distritos
let BANCO = [];      // [{ nome, zona, lat, lng, raio_m, apelidos: [], proprio }]
const listaApelidos = (x) => String(x || '').split(/[,;\n]/).map((a) => a.trim()).filter((a) => a.length >= 2).slice(0, 20);
function atualizar(linhas) {
  BANCO = (linhas || []).map((b) => ({ nome: b.nome, zona: b.zona, lat: b.lat == null ? null : Number(b.lat), lng: b.lng == null ? null : Number(b.lng),
    raio_m: Number(b.raio_m) || 1500, apelidos: listaApelidos(b.apelidos), proprio: !!b.proprio }));
}
const doBanco = (nome) => { const t = tirar(nome); return BANCO.find((b) => tirar(b.nome) === t) || null; };

// acha o bairro/distrito a partir do bairro que veio do CEP
function distritoDe(bairro) {
  const t = tirar(bairro); if (!t) return null;
  const exato = TODOS.find((d) => tirar(d.nome) === t); if (exato) return exato.nome;
  const proprios = BANCO.filter((b) => b.proprio);
  for (const b of proprios) if (tirar(b.nome) === t || b.apelidos.some((a) => tirar(a) === t)) return b.nome;   // os acrescentados valem antes dos apelidos fixos
  for (const b of proprios) for (const n of [b.nome, ...b.apelidos]) { const k = tirar(n); if (k.length > 4 && t.startsWith(k)) return b.nome; }
  for (const b of BANCO) if (!b.proprio && b.apelidos.some((a) => tirar(a) === t)) return b.nome;
  if (APELIDOS[t]) return APELIDOS[t];
  for (const [k, v] of Object.entries(APELIDOS)) if (t.startsWith(k)) return v;
  const contem = TODOS.find((d) => t.includes(tirar(d.nome)) && tirar(d.nome).length > 4);
  return contem ? contem.nome : null;
}
function zonaDe(nome) {
  if (!nome) return null; const b = doBanco(nome); if (b) return b.zona;
  const d = TODOS.find((x) => x.nome === nome); return d ? d.zona : null;
}
// ponto marcado no mapa (se tiver)
function pontoDe(nome) { const b = doBanco(nome); return b && b.lat != null && b.lng != null ? { lat: b.lat, lng: b.lng } : null; }
const metros = (a, b) => { const R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  return 2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2)); };
// bairro mais perto de um ponto, dentro do raio marcado (quando o nome do CEP não bate com nenhum)
function porPonto(lat, lng) {
  if (lat == null || lng == null || !isFinite(lat) || !isFinite(lng)) return null;
  let melhor = null, dm = Infinity;
  for (const b of BANCO) if (b.lat != null) { const d = metros({ lat: Number(lat), lng: Number(lng) }, b); if (d <= b.raio_m && d < dm) { dm = d; melhor = b.nome; } }
  return melhor;
}
module.exports = { ZONAS, TODOS, LIGADOS_NO_COMECO, APELIDOS, distritoDe, zonaDe, pontoDe, porPonto, atualizar, listaApelidos, metros, tirar };
