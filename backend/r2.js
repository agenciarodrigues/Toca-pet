// ======================================================================
// (v45/v46 da Rodrigues; v5.8.27 na Pata & Lar) CLOUDFLARE R2 — fotos e vídeos do diário.
// O R2 fala a mesma "língua" do Amazon S3: aqui está o mínimo necessário
// (guardar, ler, conferir e apagar um arquivo), com a assinatura AWS v4
// feita à mão — sem biblioteca pesada.
//
// Variáveis no Render (Environment):
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
//   (opcional) R2_ENDPOINT — só se o bucket for da Europa (…eu.r2…) ou para testes
// Sem essas variáveis o sistema continua guardando tudo no banco, como antes.
//
// (v46) Correção do "erro em 100% das fotos ao copiar":
//  • os valores colados no Render são limpos (espaços, aspas, quebra de linha,
//    URL inteira no lugar do ID da conta, nome do bucket junto do endereço);
//  • cada erro do R2 vira uma explicação em português com o que corrigir;
//  • "🧪 Testar conexão com o R2" no painel grava, lê, confere e apaga um arquivo
//    de teste e diz exatamente em qual passo falhou;
//  • a cópia confere o arquivo pelo ETag/tamanho e para sozinha se o erro for de
//    configuração (não fica repetindo o mesmo erro em milhares de fotos).
// ======================================================================
'use strict';
const crypto = require('crypto');
const https = require('https');
const http = require('http');

const limpar = (v) => String(v == null ? '' : v).replace(/^[\s"'`]+|[\s"'`]+$/g, '').replace(/\s+/g, '');

const cfg = () => {
  let contaBruta = limpar(process.env.R2_ACCOUNT_ID);
  let endpoint = limpar(process.env.R2_ENDPOINT);
  let bucket = limpar(process.env.R2_BUCKET);
  // ID da conta colado como URL inteira (https://<id>.r2.cloudflarestorage.com) → pega só o ID
  const doId = contaBruta.match(/([a-f0-9]{32})/i);
  const conta = doId ? doId[1].toLowerCase() : contaBruta.replace(/^https?:\/\//i, '').split(/[./]/)[0];
  const europa = /\.eu\.r2\./i.test(contaBruta) || /\.eu\.r2\./i.test(endpoint);
  if (!endpoint && conta) endpoint = `https://${conta}.${europa ? 'eu.' : ''}r2.cloudflarestorage.com`;
  if (endpoint && !/^https?:\/\//i.test(endpoint)) endpoint = 'https://' + endpoint;
  // endereço colado com o bucket no final (…/meu-bucket) → separa
  try {
    const u = new URL(endpoint);
    const caminho = u.pathname.replace(/^\/+|\/+$/g, '');
    if (caminho) { if (!bucket) bucket = caminho.split('/')[0]; }
    endpoint = `${u.protocol}//${u.host}`;
  } catch (_) { /* endereço inválido: o teste avisa */ }
  // bucket colado como URL (…/meu-bucket) ou com barra
  bucket = bucket.replace(/^https?:\/\/[^/]+\//i, '').replace(/^\/+|\/+$/g, '').split('/')[0].toLowerCase();
  return {
    endpoint, bucket, conta, europa,
    chave: limpar(process.env.R2_ACCESS_KEY_ID),
    segredo: limpar(process.env.R2_SECRET_ACCESS_KEY),
    regiao: 'auto'
  };
};
function ligado() { const c = cfg(); return !!(c.endpoint && c.bucket && c.chave && c.segredo); }

const sha256 = (d) => crypto.createHash('sha256').update(d).digest('hex');
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
// codificação de caminho do S3 (cada parte do caminho, mantendo as barras)
const codificar = (s) => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

// Assina um pedido (AWS Signature Version 4). Exportada para os testes.
function assinar({ metodo, host, caminho, corpoHash, data, c, extras = {}, query = '' }) {
  const amzData = data.toISOString().replace(/[:-]|\.\d{3}/g, '');   // 20261015T120000Z
  const dia = amzData.slice(0, 8);
  const cab = { host, 'x-amz-content-sha256': corpoHash, 'x-amz-date': amzData, ...extras };
  const nomes = Object.keys(cab).map(k => k.toLowerCase()).sort();
  const canonCab = nomes.map(k => `${k}:${String(cab[Object.keys(cab).find(x => x.toLowerCase() === k)]).trim()}\n`).join('');
  const assinados = nomes.join(';');
  const canon = [metodo, caminho, query, canonCab, assinados, corpoHash].join('\n');
  const escopo = `${dia}/${c.regiao}/s3/aws4_request`;
  const texto = ['AWS4-HMAC-SHA256', amzData, escopo, sha256(canon)].join('\n');
  const kDia = hmac('AWS4' + c.segredo, dia), kReg = hmac(kDia, c.regiao), kSrv = hmac(kReg, 's3'), kAss = hmac(kSrv, 'aws4_request');
  const assinatura = crypto.createHmac('sha256', kAss).update(texto).digest('hex');
  return { ...cab, Authorization: `AWS4-HMAC-SHA256 Credential=${c.chave}/${escopo}, SignedHeaders=${assinados}, Signature=${assinatura}` };
}

// Pedido HTTP direto (módulo https do Node): Content-Length exato, sem depender do fetch
function pedido(metodo, nome, { corpo = null, tipo = null, tempo = 60000 } = {}) {
  const c = cfg();
  if (!ligado()) return Promise.reject(new Error('R2 não configurado'));
  let url;
  try { url = new URL(`${c.endpoint}/${codificar(c.bucket)}/${String(nome).split('/').map(codificar).join('/')}`); }
  catch (e) { return Promise.reject(Object.assign(new Error('Endereço do R2 inválido. Confira R2_ACCOUNT_ID (só o ID de 32 letras/números).'), { codigo: 'EnderecoInvalido' })); }
  const dados = corpo ? Buffer.from(corpo) : null;
  const corpoHash = sha256(dados || '');
  const extras = {};
  if (tipo) extras['content-type'] = tipo;
  if (dados) extras['content-length'] = String(dados.length);
  const cab = assinar({ metodo, host: url.host, caminho: url.pathname, corpoHash, data: new Date(), c, extras });
  const mod = url.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const req = mod.request({ method: metodo, hostname: url.hostname, port: url.port || undefined, path: url.pathname, headers: cab, timeout: tempo }, (res) => {
      const partes = [];
      res.on('data', (p) => partes.push(p));
      res.on('end', () => {
        const buf = Buffer.concat(partes);
        resolve({ status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, headers: res.headers, corpo: buf });
      });
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('O R2 demorou demais para responder.'), { codigo: 'Timeout' })));
    req.on('error', (e) => reject(Object.assign(new Error(traduzirRede(e)), { codigo: e.code || 'Rede' })));
    if (dados) req.write(dados);
    req.end();
  });
}

function traduzirRede(e) {
  const c = e && e.code;
  if (c === 'ENOTFOUND' || c === 'EAI_AGAIN') return 'Endereço do R2 não encontrado. Confira o R2_ACCOUNT_ID (o ID da conta, 32 letras/números, sem https://).';
  if (c === 'ECONNREFUSED' || c === 'ECONNRESET') return 'O R2 recusou a conexão. Tente de novo; se continuar, confira o endereço.';
  if (c === 'CERT_HAS_EXPIRED' || /certificate/i.test(String(e && e.message))) return 'Problema de certificado ao falar com o R2. Confira o endereço (deve terminar em .r2.cloudflarestorage.com).';
  return (e && e.message) || 'Falha de rede ao falar com o R2.';
}

// Erro do R2 (XML do S3) → explicação em português com o que corrigir
function explicarErro(status, corpo) {
  const t = Buffer.isBuffer(corpo) ? corpo.toString('utf8') : String(corpo || '');
  const codigo = (t.match(/<Code>([^<]+)<\/Code>/) || [])[1] || '';
  const msg = (t.match(/<Message>([^<]+)<\/Message>/) || [])[1] || '';
  const dicas = {
    InvalidAccessKeyId: 'A chave R2_ACCESS_KEY_ID não existe. No Cloudflare › R2 › "Manage API tokens", crie um token e copie o "Access Key ID" (32 letras/números) — não o "Token value".',
    SignatureDoesNotMatch: 'A chave secreta não confere. Copie de novo o "Secret Access Key" (64 letras/números) para R2_SECRET_ACCESS_KEY, sem espaços. Ele só aparece uma vez na criação do token; se perdeu, crie outro token.',
    AccessDenied: 'O token não tem permissão para gravar neste bucket. No Cloudflare › R2 › Manage API tokens, use "Object Read & Write" e inclua este bucket.',
    NoSuchBucket: 'O bucket não existe com esse nome. Confira R2_BUCKET (exatamente o nome do bucket, em letras minúsculas). Se o bucket foi criado na Europa (EU), adicione R2_ENDPOINT=https://<ID>.eu.r2.cloudflarestorage.com.',
    InvalidBucketName: 'Nome do bucket inválido. Use só letras minúsculas, números e hífen em R2_BUCKET.',
    RequestTimeTooSkewed: 'O relógio do servidor está diferente do R2. Reinicie o serviço no Render.',
    Unauthorized: 'Acesso não autorizado. Confira as duas chaves (Access Key ID e Secret Access Key).',
    InvalidArgument: 'O R2 recusou um dos dados enviados. Confira as variáveis do R2 no Render.',
    EntityTooLarge: 'Arquivo grande demais para o R2.',
  };
  let dica = dicas[codigo];
  if (!dica) {
    if (status === 401 || status === 403) dica = dicas.AccessDenied;
    else if (status === 404) dica = dicas.NoSuchBucket;
    else if (status >= 500) dica = 'O R2 está instável agora. Tente de novo em alguns minutos.';
    else dica = `O R2 respondeu ${status}${msg ? ': ' + msg : ''}.`;
  }
  return { codigo: codigo || ('HTTP_' + status), dica, configuracao: ['InvalidAccessKeyId', 'SignatureDoesNotMatch', 'AccessDenied', 'NoSuchBucket', 'InvalidBucketName', 'Unauthorized'].includes(codigo) || status === 401 || status === 403 };
}
function erroDoR2(acao, r) {
  const x = explicarErro(r.status, r.corpo);
  return Object.assign(new Error(`${acao} (${r.status} ${x.codigo}): ${x.dica}`), { codigo: x.codigo, configuracao: x.configuracao, status_r2: r.status });
}

async function guardar(nome, dados, tipo) {
  const buf = Buffer.from(dados);
  const r = await pedido('PUT', nome, { corpo: buf, tipo: tipo || 'application/octet-stream' });
  if (!r.ok) throw erroDoR2('R2 não aceitou o arquivo', r);
  // confere: o ETag do R2 é o MD5 do conteúdo (envio simples)
  const etag = String(r.headers.etag || '').replace(/"/g, '');
  const md5 = crypto.createHash('md5').update(buf).digest('hex');
  return { ok: true, conferido: etag ? etag === md5 : null, etag };
}
async function ler(nome) {
  const r = await pedido('GET', nome);
  if (r.status === 404) return null;
  if (!r.ok) throw erroDoR2('R2 não entregou o arquivo', r);
  return { dados: r.corpo, tipo: r.headers['content-type'] || 'application/octet-stream' };
}
// tamanho do arquivo no R2 (ou null se não existe)
async function tamanho(nome) {
  const r = await pedido('HEAD', nome);
  if (r.status === 404) return null;
  if (!r.ok) throw erroDoR2('R2 não respondeu', { status: r.status, corpo: '' });
  const n = Number(r.headers['content-length']);
  return Number.isFinite(n) ? n : null;
}
async function apagar(nome) {
  const r = await pedido('DELETE', nome);
  return r.ok || r.status === 404;
}

// 🧪 Teste completo: grava, confere, lê e apaga um arquivo pequeno. Diz em qual passo falhou e o que fazer.
async function testar() {
  const c = cfg();
  const mascara = (v, n = 4) => v ? (v.length <= n * 2 ? '•'.repeat(v.length) : v.slice(0, n) + '…' + v.slice(-n)) : '';
  const resumo = {
    endereco: c.endpoint, bucket: c.bucket, conta: mascara(c.conta, 4), europa: c.europa,
    access_key: c.chave ? `${mascara(c.chave)} (${c.chave.length} caracteres)` : '', secret: c.segredo ? `•••• (${c.segredo.length} caracteres)` : '',
  };
  const avisos = [];
  if (!process.env.R2_ACCOUNT_ID && !process.env.R2_ENDPOINT) avisos.push('Falta R2_ACCOUNT_ID no Render.');
  if (!c.bucket) avisos.push('Falta R2_BUCKET no Render.');
  if (!c.chave) avisos.push('Falta R2_ACCESS_KEY_ID no Render.');
  if (!c.segredo) avisos.push('Falta R2_SECRET_ACCESS_KEY no Render.');
  if (c.conta && !/^[a-f0-9]{32}$/.test(c.conta) && !process.env.R2_ENDPOINT) avisos.push('O R2_ACCOUNT_ID não parece um ID de conta (são 32 letras/números). Copie em Cloudflare › R2 › "Account ID".');
  if (c.chave && c.chave.length !== 32) avisos.push(`O R2_ACCESS_KEY_ID tem ${c.chave.length} caracteres; o do R2 tem 32. Talvez tenha colado o "Token value" no lugar do "Access Key ID".`);
  if (c.segredo && c.segredo.length !== 64) avisos.push(`O R2_SECRET_ACCESS_KEY tem ${c.segredo.length} caracteres; o do R2 tem 64. Confira se copiou o "Secret Access Key" inteiro.`);
  const passos = [];
  if (!ligado()) return { ok: false, configurado: false, resumo, avisos, passos };
  const nome = `teste-conexao/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.txt`;
  const conteudo = Buffer.from('Agência Rodrigues — teste de conexão com o R2 ' + new Date().toISOString());
  const passo = async (rotulo, fn) => {
    try { const extra = await fn(); passos.push({ passo: rotulo, ok: true, ...(extra || {}) }); return true; }
    catch (e) { passos.push({ passo: rotulo, ok: false, erro: e.message, codigo: e.codigo || null }); return false; }
  };
  const gravou = await passo('Gravar um arquivo de teste', async () => {
    const g = await guardar(nome, conteudo, 'text/plain; charset=utf-8');
    if (g.conferido === false) throw new Error('O R2 gravou, mas o conteúdo chegou diferente (ETag não confere).');
  });
  if (gravou) {
    await passo('Conferir o tamanho', async () => { const t = await tamanho(nome); if (t !== conteudo.length) throw new Error(`Tamanho diferente (${t} × ${conteudo.length}).`); });
    await passo('Ler o arquivo de volta', async () => { const l = await ler(nome); if (!l || !l.dados.equals(conteudo)) throw new Error('O conteúdo lido não é igual ao gravado.'); });
    await passo('Apagar o arquivo de teste', async () => { if (!(await apagar(nome))) throw new Error('Não conseguiu apagar o arquivo de teste.'); });
  }
  return { ok: passos.length > 0 && passos.every(p => p.ok), configurado: true, resumo, avisos, passos };
}

// ======================================================================
// (v65) ENTREGA DIRETA: endereço assinado (vale por alguns dias) para o
// celular/navegador baixar a foto ou o vídeo DIRETO do Cloudflare, sem a
// foto passar pelo Render. Desde 01/08/2026 o Render só dá 5 GB de internet
// por mês no plano Hobby (antes 100 GB) e cobra US$ 0,15 por GB a mais; a
// saída do R2 é grátis. O bucket continua PRIVADO: só quem recebe o
// endereço assinado consegue abrir, e ele expira sozinho.
// ======================================================================
const BLOCO_MS = 2 * 86400000;   // o endereço muda a cada 2 dias (o navegador guarda a foto nesse tempo)
function urlAssinada(nome, { segundos = 604800, data = null, query = {} } = {}) {
  const c = cfg();
  if (!ligado()) return null;
  let url;
  try { url = new URL(`${c.endpoint}/${codificar(c.bucket)}/${String(nome).split('/').map(codificar).join('/')}`); } catch (e) { return null; }
  const d = data || new Date(Math.floor(Date.now() / BLOCO_MS) * BLOCO_MS);
  const amzData = d.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dia = amzData.slice(0, 8);
  const escopo = `${dia}/${c.regiao}/s3/aws4_request`;
  const q = { 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${c.chave}/${escopo}`, 'X-Amz-Date': amzData,
    'X-Amz-Expires': String(Math.max(1, Math.min(604800, Math.floor(segundos)))), 'X-Amz-SignedHeaders': 'host',
    'X-Amz-Content-Sha256': 'UNSIGNED-PAYLOAD', 'x-id': 'GetObject', ...query };   // igual ao que a biblioteca oficial da AWS gera
  const canonQ = Object.keys(q).map((k) => [codificar(k), codificar(String(q[k]))]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`).join('&');
  const canon = ['GET', url.pathname, canonQ, `host:${url.host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const texto = ['AWS4-HMAC-SHA256', amzData, escopo, sha256(canon)].join('\n');
  const kDia = hmac('AWS4' + c.segredo, dia), kReg = hmac(kDia, c.regiao), kSrv = hmac(kReg, 's3'), kAss = hmac(kSrv, 'aws4_request');
  const assinatura = crypto.createHmac('sha256', kAss).update(texto).digest('hex');
  return `${url.protocol}//${url.host}${url.pathname}?${canonQ}&X-Amz-Signature=${assinatura}`;
}

// Baixa um endereço (o próprio servidor confere se o endereço assinado abre de verdade antes de usar)
function baixarUrl(endereco, tempo = 15000) {
  return new Promise((resolve) => {
    let u; try { u = new URL(endereco); } catch (e) { return resolve({ status: 0, erro: 'endereço inválido' }); }
    const mod = u.protocol === 'http:' ? http : https;
    const req = mod.request({ method: 'GET', hostname: u.hostname, port: u.port || undefined, path: u.pathname + u.search, timeout: tempo }, (res) => {
      const partes = []; let total = 0;
      res.on('data', (p) => { total += p.length; if (total <= 65536) partes.push(p); });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, corpo: Buffer.concat(partes) }));
      res.on('error', (e) => resolve({ status: 0, erro: e.message }));
    });
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, erro: 'demorou demais' }); });
    req.on('error', (e) => resolve({ status: 0, erro: traduzirRede(e) }));
    req.end();
  });
}

// Conferência automática: grava (uma vez) um arquivo pequeno e abre pelo endereço assinado.
// Só se abrir certinho a entrega direta é usada; se não, as fotos continuam passando pelo servidor (como antes).
const CACHE_DIRETO = 'public, max-age=604800, immutable';
async function testarEntregaDireta() {
  const r = { ok: false, com_cache: false, testado_em: new Date().toISOString(), erro: null };
  if (!ligado()) { r.erro = 'R2 não configurado'; return r; }
  const nome = 'teste-conexao/entrega-direta-v65.txt';
  const conteudo = Buffer.from('Agência Rodrigues — teste da entrega direta de fotos (pode deixar este arquivo aqui).');
  const abrir = async (query) => { const x = await baixarUrl(urlAssinada(nome, { query })); return { ...x, igual: x.status === 200 && Buffer.isBuffer(x.corpo) && x.corpo.equals(conteudo) }; };
  try {
    let a = await abrir({ 'response-cache-control': CACHE_DIRETO });
    if (a.status === 404) { await guardar(nome, conteudo, 'text/plain; charset=utf-8'); a = await abrir({ 'response-cache-control': CACHE_DIRETO }); }
    if (a.igual) { r.ok = true; r.com_cache = /max-age=604800/.test(String((a.headers || {})['cache-control'] || '')); return r; }
    // sem o "guardar no celular" no endereço (se o R2 não aceitar esse detalhe)
    const b = await abrir({});
    if (b.igual) { r.ok = true; r.com_cache = false; return r; }
    r.erro = a.erro || b.erro || `o Cloudflare respondeu ${a.status || b.status}`;
  } catch (e) { r.erro = e.message; }
  return r;
}


// ======================================================================
// (v78) ARQUIVOS GRANDES (livros de 1.000+ páginas): nada passa inteiro pela memória
//  • guardarDeArquivo: envia do disco para o R2 em fluxo (hash calculado antes, em fluxo)
//  • abrirStream: lê um pedaço (Range) ou o arquivo inteiro em fluxo, para repassar ao app
//  • configurarCors / testarCors: deixa o app ler o livro direto do Cloudflare (sem passar pelo Render)
// ======================================================================
function urlDoObjeto(nome) {
  const c = cfg();
  return new URL(`${c.endpoint}/${codificar(c.bucket)}/${String(nome).split('/').map(codificar).join('/')}`);
}
function guardarDeArquivo(nome, caminho, tipo, { sha256: hash, tamanho: tam, tempo = 30 * 60000 } = {}) {
  const c = cfg();
  if (!ligado()) return Promise.reject(new Error('R2 não configurado'));
  const url = urlDoObjeto(nome);
  const extras = { 'content-type': tipo || 'application/octet-stream', 'content-length': String(tam) };
  const cab = assinar({ metodo: 'PUT', host: url.host, caminho: url.pathname, corpoHash: hash, data: new Date(), c, extras });
  const mod = url.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const req = mod.request({ method: 'PUT', hostname: url.hostname, port: url.port || undefined, path: url.pathname, headers: cab, timeout: tempo }, (res) => {
      const partes = []; res.on('data', (p) => partes.push(p));
      res.on('end', () => { const r = { status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, headers: res.headers, corpo: Buffer.concat(partes) }; r.ok ? resolve(r) : reject(erroDoR2('R2 não aceitou o arquivo', r)); });
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('O R2 demorou demais para receber o arquivo.'), { codigo: 'Timeout' })));
    req.on('error', (e) => reject(Object.assign(new Error(traduzirRede(e)), { codigo: e.code || 'Rede' })));
    const fs = require('fs');
    const leitor = fs.createReadStream(caminho);
    leitor.on('error', (e) => req.destroy(e));
    leitor.pipe(req);
  });
}
// Abre o arquivo no R2 em fluxo. range: 'bytes=0-262143' (opcional). Devolve { status, headers, stream, abortar }
function abrirStream(nome, { range = null, metodo = 'GET', tempo = 60000 } = {}) {
  const c = cfg();
  if (!ligado()) return Promise.reject(new Error('R2 não configurado'));
  const url = urlDoObjeto(nome);
  const cab = assinar({ metodo, host: url.host, caminho: url.pathname, corpoHash: sha256(''), data: new Date(), c });
  if (range) cab.Range = range;
  const mod = url.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const req = mod.request({ method: metodo, hostname: url.hostname, port: url.port || undefined, path: url.pathname, headers: cab, timeout: tempo }, (res) => {
      resolve({ status: res.statusCode, headers: res.headers, stream: res, abortar: () => { try { req.destroy(); } catch (e) { /* ok */ } } });
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('O R2 demorou demais para responder.'), { codigo: 'Timeout' })));
    req.on('error', (e) => reject(Object.assign(new Error(traduzirRede(e)), { codigo: e.code || 'Rede' })));
    req.end();
  });
}
// pedido ao "balde" com ?parâmetro (ex.: ?cors) — corpo pequeno
function pedidoBalde(metodo, parametro, { corpo = null, extras = {}, tempo = 30000 } = {}) {
  const c = cfg();
  if (!ligado()) return Promise.reject(new Error('R2 não configurado'));
  const url = new URL(`${c.endpoint}/${codificar(c.bucket)}`);
  const dados = corpo ? Buffer.from(corpo) : null;
  const ex = { ...extras };
  if (dados) { ex['content-length'] = String(dados.length); ex['content-md5'] = crypto.createHash('md5').update(dados).digest('base64'); }
  const cab = assinar({ metodo, host: url.host, caminho: url.pathname, corpoHash: sha256(dados || ''), data: new Date(), c, extras: ex, query: `${parametro}=` });
  const mod = url.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const req = mod.request({ method: metodo, hostname: url.hostname, port: url.port || undefined, path: `${url.pathname}?${parametro}`, headers: cab, timeout: tempo }, (res) => {
      const partes = []; res.on('data', (p) => partes.push(p));
      res.on('end', () => resolve({ status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, headers: res.headers, corpo: Buffer.concat(partes) }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('O R2 demorou demais para responder.')));
    req.on('error', (e) => reject(new Error(traduzirRede(e))));
    if (dados) req.write(dados);
    req.end();
  });
}
const CORS_XML = '<?xml version="1.0" encoding="UTF-8"?><CORSConfiguration><CORSRule><AllowedOrigin>*</AllowedOrigin><AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod>'
  + '<AllowedHeader>*</AllowedHeader><ExposeHeader>Content-Length</ExposeHeader><ExposeHeader>Content-Range</ExposeHeader><ExposeHeader>Accept-Ranges</ExposeHeader><ExposeHeader>Content-Type</ExposeHeader><ExposeHeader>ETag</ExposeHeader>'
  + '<MaxAgeSeconds>86400</MaxAgeSeconds></CORSRule></CORSConfiguration>';
// o texto para colar no Cloudflare (R2 › balde › Settings › CORS Policy), se a chave não tiver permissão para configurar sozinha
const CORS_JSON = JSON.stringify([{ AllowedOrigins: ['*'], AllowedMethods: ['GET', 'HEAD'], AllowedHeaders: ['*'], ExposeHeaders: ['Content-Length', 'Content-Range', 'Accept-Ranges', 'Content-Type', 'ETag'], MaxAgeSeconds: 86400 }], null, 2);
async function configurarCors() {
  const r = await pedidoBalde('PUT', 'cors', { corpo: CORS_XML, extras: { 'content-type': 'application/xml' } });
  if (!r.ok) { const x = explicarErro(r.status, r.corpo); return { ok: false, erro: `${r.status} ${x.codigo}: ${x.dica}` }; }
  return { ok: true };
}
// Confere de verdade, como o navegador do app faria: pergunta prévia (OPTIONS) + leitura de um pedaço (Range) vinda de outro site
function pedidoCru(endereco, metodo, cabecalhos, tempo = 15000) {
  return new Promise((resolve) => {
    let u; try { u = new URL(endereco); } catch (e) { return resolve({ status: 0, headers: {} }); }
    const mod = u.protocol === 'http:' ? http : https;
    const req = mod.request({ method: metodo, hostname: u.hostname, port: u.port || undefined, path: u.pathname + u.search, headers: cabecalhos, timeout: tempo }, (res) => { res.resume(); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers })); });
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, headers: {}, erro: 'demorou demais' }); });
    req.on('error', (e) => resolve({ status: 0, headers: {}, erro: traduzirRede(e) }));
    req.end();
  });
}
async function testarCors() {
  if (!ligado()) return { ok: false, erro: 'R2 não configurado' };
  const nome = 'teste-conexao/leitura-direta-v78.txt';
  const conteudo = Buffer.from('Agência Rodrigues — teste da leitura direta dos livros (pode deixar este arquivo aqui).');
  try { if ((await tamanho(nome)) == null) await guardar(nome, conteudo, 'text/plain; charset=utf-8'); } catch (e) { return { ok: false, erro: e.message }; }
  const u = urlAssinada(nome, { segundos: 600, data: new Date() });
  const origem = 'https://localhost';
  const pre = await pedidoCru(u, 'OPTIONS', { Origin: origem, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'range' });
  const okPre = pre.status >= 200 && pre.status < 300 && !!pre.headers['access-control-allow-origin'];
  const get = await pedidoCru(u, 'GET', { Origin: origem, Range: 'bytes=0-9' });
  const expoe = String(get.headers['access-control-expose-headers'] || '').toLowerCase();
  const okGet = get.status === 206 && !!get.headers['access-control-allow-origin'] && /content-range/.test(expoe) && /content-length/.test(expoe);
  if (okPre && okGet) return { ok: true };
  return { ok: false, erro: !okPre ? `a pergunta prévia do navegador foi recusada (${pre.status || pre.erro || 'sem resposta'})` : `a leitura por partes não liberou os cabeçalhos (${get.status || get.erro || 'sem resposta'})` };
}

module.exports = { ligado, guardar, ler, tamanho, apagar, assinar, cfg, testar, explicarErro, urlAssinada, baixarUrl, testarEntregaDireta, CACHE_DIRETO,
  guardarDeArquivo, abrirStream, configurarCors, testarCors, CORS_JSON };
