// ======================================================================
// Banco de dados da pet sitter (Postgres / Neon) — banco PRÓPRIO.
// Não tem nenhuma tabela nem ligação com outro sistema.
// As tabelas são criadas sozinhas na primeira vez que o servidor liga.
// ======================================================================
'use strict';
const { Pool, types } = require('pg');
types.setTypeParser(1082, (v) => v);   // datas (DATE) chegam como texto AAAA-MM-DD: sem pulo de fuso horário

const url = process.env.DATABASE_URL;
if (!url) { console.error('❌ Falta a variável DATABASE_URL (endereço do banco Neon).'); process.exit(1); }
const local = /localhost|127\.0\.0\.1|host=\/tmp/.test(url);
const pool = new Pool({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false }, max: 6, idleTimeoutMillis: 30000 });

// "?" vira $1, $2… (escrever as consultas fica mais simples)
const conv = (sql) => { let i = 0; return sql.replace(/\?/g, () => '$' + (++i)); };
const db = {
  pool,
  async all(sql, p = []) { return (await pool.query(conv(sql), p)).rows; },
  async get(sql, p = []) { return (await pool.query(conv(sql), p)).rows[0] || null; },
  async run(sql, p = []) { const r = await pool.query(conv(sql), p); return { linhas: r.rowCount, rows: r.rows }; },
  async tx(fn) {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const t = { all: async (s, p = []) => (await c.query(conv(s), p)).rows, get: async (s, p = []) => (await c.query(conv(s), p)).rows[0] || null, run: async (s, p = []) => c.query(conv(s), p) };
      const r = await fn(t); await c.query('COMMIT'); return r;
    } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
  }
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS equipe (
  id SERIAL PRIMARY KEY, nome TEXT NOT NULL, email TEXT UNIQUE NOT NULL, telefone TEXT,
  senha_hash TEXT NOT NULL, senha_prov TEXT, papel TEXT NOT NULL DEFAULT 'cuidador',
  especialidade TEXT NOT NULL DEFAULT 'ambos', foto INTEGER, cor TEXT DEFAULT '#FF8A3D', bio TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE, sessao INTEGER NOT NULL DEFAULT 0,
  em_servico BOOLEAN NOT NULL DEFAULT FALSE, lat DOUBLE PRECISION, lng DOUBLE PRECISION, local_em TIMESTAMPTZ,
  ultimo_acesso TIMESTAMPTZ, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS clientes (
  id SERIAL PRIMARY KEY, nome TEXT NOT NULL, email TEXT, telefone TEXT, cpf TEXT, rg TEXT,
  senha_hash TEXT NOT NULL, senha_prov TEXT, sessao INTEGER NOT NULL DEFAULT 0,
  cep TEXT, rua TEXT, numero TEXT, complemento TEXT, bairro TEXT, cidade TEXT, uf TEXT,
  lat DOUBLE PRECISION, lng DOUBLE PRECISION, como_entrar TEXT, observacoes TEXT, nota_interna TEXT,
  foto INTEGER, status TEXT NOT NULL DEFAULT 'ativo', aceite_termos_em TIMESTAMPTZ,
  ultimo_acesso TIMESTAMPTZ, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS clientes_email_u ON clientes (lower(email)) WHERE email IS NOT NULL AND email <> '';
CREATE UNIQUE INDEX IF NOT EXISTS clientes_tel_u ON clientes (telefone) WHERE telefone IS NOT NULL AND telefone <> '';
CREATE TABLE IF NOT EXISTS pets (
  id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  nome TEXT NOT NULL, especie TEXT NOT NULL DEFAULT 'cao', raca TEXT, nascimento TEXT, peso NUMERIC(6,2),
  sexo TEXT, porte TEXT, castrado TEXT, personalidade JSONB NOT NULL DEFAULT '[]', mordeu TEXT, comportamento TEXT,
  racao TEXT, refeicoes TEXT, vacinas TEXT, remedios TEXT, alergias TEXT, veterinario TEXT, limite_emergencia NUMERIC(10,2),
  rg_animal TEXT, microchip TEXT, foto INTEGER, docs JSONB NOT NULL DEFAULT '[]', ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS pets_cliente ON pets (cliente_id);
CREATE TABLE IF NOT EXISTS arquivos (
  id SERIAL PRIMARY KEY, dono_tipo TEXT NOT NULL, dono_id INTEGER, tipo TEXT NOT NULL, publico BOOLEAN NOT NULL DEFAULT FALSE,
  mime TEXT NOT NULL, dados BYTEA NOT NULL, tamanho INTEGER NOT NULL DEFAULT 0, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS contratos (
  id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  pets JSONB NOT NULL DEFAULT '[]', plano TEXT NOT NULL, recorrencia TEXT NOT NULL DEFAULT 'avulso',
  inicio DATE NOT NULL, dias_semana JSONB NOT NULL DEFAULT '[]', horario TEXT NOT NULL DEFAULT 'manha',
  segunda_visita BOOLEAN NOT NULL DEFAULT FALSE, pet_extra BOOLEAN NOT NULL DEFAULT FALSE,
  visitas_total INTEGER NOT NULL DEFAULT 0, valor_visita NUMERIC(10,2) NOT NULL DEFAULT 0, valor_total NUMERIC(10,2) NOT NULL DEFAULT 0,
  detalhe JSONB NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'aguardando_pagamento', cuidador_id INTEGER,
  obs TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS contratos_cliente ON contratos (cliente_id);
CREATE TABLE IF NOT EXISTS visitas (
  id SERIAL PRIMARY KEY, contrato_id INTEGER REFERENCES contratos(id) ON DELETE CASCADE,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, data DATE NOT NULL, horario TEXT NOT NULL DEFAULT 'manha',
  tipo TEXT NOT NULL DEFAULT 'visita', status TEXT NOT NULL DEFAULT 'agendada', cuidador_id INTEGER,
  checkin_em TIMESTAMPTZ, checkin_lat DOUBLE PRECISION, checkin_lng DOUBLE PRECISION,
  checkout_em TIMESTAMPTZ, checkout_lat DOUBLE PRECISION, checkout_lng DOUBLE PRECISION,
  relatorio TEXT, comeu TEXT, passeio_min INTEGER, humor TEXT, fotos JSONB NOT NULL DEFAULT '[]', recado TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS visitas_data ON visitas (data);
CREATE INDEX IF NOT EXISTS visitas_cliente ON visitas (cliente_id);
CREATE TABLE IF NOT EXISTS pagamentos (
  id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, contrato_id INTEGER REFERENCES contratos(id) ON DELETE SET NULL,
  descricao TEXT, valor NUMERIC(10,2) NOT NULL, status TEXT NOT NULL DEFAULT 'pendente', txid TEXT, copia_cola TEXT,
  comprovante INTEGER, vencimento DATE, pago_em TIMESTAMPTZ, obs TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS pagamentos_cliente ON pagamentos (cliente_id);
CREATE TABLE IF NOT EXISTS mensagens (
  id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, de TEXT NOT NULL,
  equipe_id INTEGER, texto TEXT, foto INTEGER, lida BOOLEAN NOT NULL DEFAULT FALSE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS mensagens_cliente ON mensagens (cliente_id, id);
CREATE TABLE IF NOT EXISTS notificacoes (
  id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, titulo TEXT NOT NULL, texto TEXT,
  link TEXT, lida BOOLEAN NOT NULL DEFAULT FALSE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notificacoes_cliente ON notificacoes (cliente_id, id);
CREATE TABLE IF NOT EXISTS avaliacoes (
  id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, visita_id INTEGER,
  nota INTEGER NOT NULL, texto TEXT, publicar BOOLEAN NOT NULL DEFAULT FALSE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS bairros (
  nome TEXT PRIMARY KEY, zona TEXT NOT NULL, ativo BOOLEAN NOT NULL DEFAULT FALSE, lat DOUBLE PRECISION, lng DOUBLE PRECISION
);
CREATE TABLE IF NOT EXISTS lista_espera (
  id SERIAL PRIMARY KEY, nome TEXT, telefone TEXT, email TEXT, bairro TEXT, cep TEXT, mensagem TEXT,
  atendido BOOLEAN NOT NULL DEFAULT FALSE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor JSONB NOT NULL, atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE IF NOT EXISTS auditoria (
  id SERIAL PRIMARY KEY, quem TEXT, quem_id INTEGER, acao TEXT NOT NULL, detalhe TEXT, ip TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS acessos_site (dia DATE PRIMARY KEY, visitas INTEGER NOT NULL DEFAULT 0);
-- v2: contato de emergência, indicação, aparência do cliente, aniversário do pet, checklist da visita, lojinha, patinhas, vacinas
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS emergencia_nome TEXT;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS emergencia_tel TEXT;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS codigo_indicacao TEXT;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS indicado_por INTEGER;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS preferencias JSONB NOT NULL DEFAULT '{}';
CREATE UNIQUE INDEX IF NOT EXISTS clientes_codigo_u ON clientes (codigo_indicacao) WHERE codigo_indicacao IS NOT NULL;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS aniversario DATE;
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS tarefas JSONB NOT NULL DEFAULT '[]';
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS pedido_id INTEGER;
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS cupom TEXT;
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS desconto NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS bio_caes TEXT;
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS bio_gatos TEXT;
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS frase TEXT;
CREATE TABLE IF NOT EXISTS pet_vacinas (
  id SERIAL PRIMARY KEY, pet_id INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE, nome TEXT NOT NULL, data DATE, proxima DATE,
  arquivo INTEGER, avisado BOOLEAN NOT NULL DEFAULT FALSE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS loja_produtos (
  id SERIAL PRIMARY KEY, nome TEXT NOT NULL, descricao TEXT, preco NUMERIC(10,2) NOT NULL, preco_de NUMERIC(10,2), categoria TEXT,
  especie TEXT NOT NULL DEFAULT 'ambos', fotos JSONB NOT NULL DEFAULT '[]', estoque INTEGER, ativo BOOLEAN NOT NULL DEFAULT TRUE,
  destaque BOOLEAN NOT NULL DEFAULT FALSE, selo TEXT, ordem INTEGER NOT NULL DEFAULT 0, vendidos INTEGER NOT NULL DEFAULT 0, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS loja_pedidos (
  id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, itens JSONB NOT NULL, subtotal NUMERIC(10,2) NOT NULL,
  desconto NUMERIC(10,2) NOT NULL DEFAULT 0, taxa NUMERIC(10,2) NOT NULL DEFAULT 0, total NUMERIC(10,2) NOT NULL, cupom TEXT, entrega TEXT NOT NULL DEFAULT 'na_visita',
  status TEXT NOT NULL DEFAULT 'aguardando_pagamento', obs TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS loja_pedidos_cliente ON loja_pedidos (cliente_id);
CREATE TABLE IF NOT EXISTS loja_cupons (
  id SERIAL PRIMARY KEY, codigo TEXT NOT NULL, tipo TEXT NOT NULL DEFAULT 'valor', valor NUMERIC(10,2) NOT NULL, onde TEXT NOT NULL DEFAULT 'tudo',
  minimo NUMERIC(10,2) NOT NULL DEFAULT 0, validade DATE, usos_max INTEGER, usos INTEGER NOT NULL DEFAULT 0, cliente_id INTEGER, origem TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS loja_cupons_codigo_u ON loja_cupons (upper(codigo));
CREATE TABLE IF NOT EXISTS patinhas (
  id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, pontos INTEGER NOT NULL, motivo TEXT NOT NULL, ref TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS patinhas_ref_u ON patinhas (ref) WHERE ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS patinhas_cliente ON patinhas (cliente_id);
-- v3: cashback
ALTER TABLE loja_pedidos ADD COLUMN IF NOT EXISTS cashback_usado NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE loja_pedidos ADD COLUMN IF NOT EXISTS patinhas_usadas INTEGER NOT NULL DEFAULT 0;
ALTER TABLE loja_produtos ADD COLUMN IF NOT EXISTS aceita_cashback BOOLEAN NOT NULL DEFAULT TRUE;
-- v4: cuidado por hora, dois profissionais, perfis sem login, lojinha com fornecedor
ALTER TABLE contratos ADD COLUMN IF NOT EXISTS cuidador2_id INTEGER;
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS forma TEXT;
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS parcela TEXT;
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS lembrado_em TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS diario (id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, visita_id INTEGER, equipe_id INTEGER,
  data DATE NOT NULL, hora TEXT, texto TEXT, status TEXT NOT NULL DEFAULT 'rascunho', publicado_em TIMESTAMPTZ, expira_em TIMESTAMPTZ, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE INDEX IF NOT EXISTS diario_cliente ON diario (cliente_id, data);
CREATE TABLE IF NOT EXISTS diario_midias (id SERIAL PRIMARY KEY, diario_id INTEGER NOT NULL REFERENCES diario(id) ON DELETE CASCADE, tipo TEXT NOT NULL, arquivo_id INTEGER, capa_id INTEGER,
  status TEXT NOT NULL DEFAULT 'pronto', duracao REAL, largura INTEGER, altura INTEGER, tamanho INTEGER, ordem INTEGER NOT NULL DEFAULT 0, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE INDEX IF NOT EXISTS diario_midias_d ON diario_midias (diario_id);
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS ponto_obs TEXT;
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS rotina JSONB;
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS rotina_avisada BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS checkin_dist_m INTEGER;
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS checkout_dist_m INTEGER;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS rotina_extra JSONB NOT NULL DEFAULT '[]';
CREATE TABLE IF NOT EXISTS push_inscricoes (id SERIAL PRIMARY KEY, cliente_id INTEGER REFERENCES clientes(id) ON DELETE CASCADE, equipe_id INTEGER, endpoint TEXT NOT NULL UNIQUE, chaves JSONB NOT NULL, aparelho TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE IF NOT EXISTS central_avisos (id SERIAL PRIMARY KEY, alvo TEXT NOT NULL, titulo TEXT NOT NULL, texto TEXT, link TEXT, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE INDEX IF NOT EXISTS central_avisos_alvo ON central_avisos (alvo, id);
CREATE TABLE IF NOT EXISTS escala_bloqueios (id SERIAL PRIMARY KEY, cuidador_id INTEGER, data DATE NOT NULL, de TEXT, ate TEXT, motivo TEXT, criado_em TIMESTAMPTZ DEFAULT NOW());
CREATE INDEX IF NOT EXISTS escala_bloqueios_data ON escala_bloqueios (data);
ALTER TABLE contratos ADD COLUMN IF NOT EXISTS analisado_em TIMESTAMPTZ;
ALTER TABLE contratos ADD COLUMN IF NOT EXISTS motivo_recusa TEXT;
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS cuidador2_id INTEGER;
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS duracao_min INTEGER;
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS so_perfil BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE loja_produtos ADD COLUMN IF NOT EXISTS fornecedor TEXT;
ALTER TABLE loja_produtos ADD COLUMN IF NOT EXISTS fornecedor_link TEXT;
ALTER TABLE loja_produtos ADD COLUMN IF NOT EXISTS custo NUMERIC(10,2);
ALTER TABLE loja_produtos ADD COLUMN IF NOT EXISTS frete_custo NUMERIC(10,2);
ALTER TABLE loja_produtos ADD COLUMN IF NOT EXISTS prazo_dias INTEGER;
ALTER TABLE loja_pedidos ADD COLUMN IF NOT EXISTS fornecedor_status TEXT;
ALTER TABLE loja_pedidos ADD COLUMN IF NOT EXISTS fornecedor_rastreio TEXT;
ALTER TABLE loja_pedidos ADD COLUMN IF NOT EXISTS custo_total NUMERIC(10,2);
-- (v4.5) bairros que o administrador acrescenta, marcados no mapa (ponto + raio + outros nomes)
ALTER TABLE bairros ADD COLUMN IF NOT EXISTS raio_m INTEGER;
ALTER TABLE bairros ADD COLUMN IF NOT EXISTS apelidos TEXT;
ALTER TABLE bairros ADD COLUMN IF NOT EXISTS proprio BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE bairros ADD COLUMN IF NOT EXISTS atualizado_em TIMESTAMPTZ;
-- (v4.6) PIN do perfil principal (TuTu): a Carina entra no perfil dela; para voltar ao do TuTu, só com o PIN
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS pin_hash TEXT;
-- (v4.7) ponte com o Grupo Rodrigues Freelancers: pedir freelancer de lá; ele usa só o app da Rodrigues
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS origem TEXT;
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS rodrigues_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS equipe_rodrigues ON equipe (rodrigues_id) WHERE rodrigues_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS ponte_solicitacoes (
  id SERIAL PRIMARY KEY, contrato_id INTEGER, cliente_id INTEGER, visitas JSONB NOT NULL DEFAULT '[]', areas JSONB NOT NULL DEFAULT '[]',
  valor_hora NUMERIC(10,2), sexo TEXT, observacoes TEXT, status TEXT NOT NULL DEFAULT 'na_fila', rodrigues_pedido_id TEXT, freelancer JSONB,
  equipe_id INTEGER, tentativas INTEGER NOT NULL DEFAULT 0, ultimo_erro TEXT, visto BOOLEAN NOT NULL DEFAULT TRUE,
  criado_por INTEGER, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS ponte_eventos (id TEXT PRIMARY KEY, tipo TEXT, solicitacao_id INTEGER, recebido_em TIMESTAMPTZ NOT NULL DEFAULT NOW());
-- (v4.8) galeria pública do site (fotos e vídeos só para o site; o que é do cliente continua do cliente)
CREATE TABLE IF NOT EXISTS galeria (
  id SERIAL PRIMARY KEY, tipo TEXT NOT NULL, arquivo_id INTEGER, capa_id INTEGER, legenda TEXT, ordem INTEGER NOT NULL DEFAULT 0,
  visivel BOOLEAN NOT NULL DEFAULT TRUE, status TEXT NOT NULL DEFAULT 'pronto', tamanho INTEGER NOT NULL DEFAULT 0, largura INTEGER, altura INTEGER,
  duracao REAL, criado_por INTEGER, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS diario_visita ON diario (visita_id);
-- (v4.8) termo de uso: aceite registrado e autorização de imagem (site / redes) separada
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS termos_versao TEXT;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS termos_aceito_em TIMESTAMPTZ;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS autoriza_site BOOLEAN;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS autoriza_redes BOOLEAN;
CREATE TABLE IF NOT EXISTS termos_aceites (id SERIAL PRIMARY KEY, cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE, versao TEXT NOT NULL, ip TEXT, aparelho TEXT,
  autoriza_site BOOLEAN, autoriza_redes BOOLEAN, so_imagem BOOLEAN NOT NULL DEFAULT FALSE, aceito_em TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE INDEX IF NOT EXISTS termos_aceites_c ON termos_aceites (cliente_id);
-- (v4.9) perfil estilo Netflix: cada pessoa tem a sua página no site (#/equipe/tutu) e a foto do freelancer da Rodrigues vem pela ponte
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS pagina JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS foto_origem TEXT;
-- v5.8.6: Wi-Fi da casa (a senha fica cifrada)
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS wifi_rede TEXT;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS wifi_senha TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS equipe_slug ON equipe (slug) WHERE slug IS NOT NULL;
-- v5.8.22: lembretes automáticos de cobrança, semana fixa de cada um, "estou a caminho", renovação e recuperar clientes do Flow
ALTER TABLE pagamentos ADD COLUMN IF NOT EXISTS lembretes JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE equipe ADD COLUMN IF NOT EXISTS semana JSONB;
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS a_caminho_em TIMESTAMPTZ;
ALTER TABLE visitas ADD COLUMN IF NOT EXISTS a_caminho_min INTEGER;
ALTER TABLE contratos ADD COLUMN IF NOT EXISTS renovar_avisado_em TIMESTAMPTZ;
-- v5.8.29: conversa do trabalho (cliente ↔ quem está na casa) separada do Suporte
ALTER TABLE mensagens ADD COLUMN IF NOT EXISTS para_equipe_id INTEGER;
-- v5.8.29: cores do pet tiradas da foto (para o personagem animado com a pelagem dele)
ALTER TABLE pets ADD COLUMN IF NOT EXISTS cores JSONB;
-- v5.8.27: fotos e vídeos do diário podem morar no Cloudflare R2 (o banco guarda só o endereço)
ALTER TABLE arquivos ADD COLUMN IF NOT EXISTS r2_chave TEXT;
ALTER TABLE arquivos ALTER COLUMN dados DROP NOT NULL;
-- v5.8.23: sem a entrada de 75% a equipe não vai (o Administrador pode liberar); o horário é solto 12h antes
ALTER TABLE contratos ADD COLUMN IF NOT EXISTS liberado_sem_entrada BOOLEAN NOT NULL DEFAULT FALSE;
`;

async function preparar() {
  await pool.query(SCHEMA);
}

module.exports = { db, preparar };
