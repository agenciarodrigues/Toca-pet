// (v4.2) 🧾 Recibo em PDF — com a marca, valor por extenso, CPF mascarado (LGPD) e código de verificação com QR.
// Sempre igual: o recibo de um pagamento é refeito na hora a partir do banco, então baixa quantas vezes quiser.
'use strict';
const PDFDocument = require('pdfkit');
const SVGtoPDF = require('svg-to-pdfkit');
const QRCode = require('qrcode');
const crypto = require('crypto');
const path = require('path');
const LogoDupla = require('./logo-dupla');

const F = (n) => path.join(__dirname, 'fontes', n);
const UN = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CT = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
function ate999(n) {
  if (n === 0) return ''; if (n === 100) return 'cem';
  const c = Math.floor(n / 100), r = n % 100, d = Math.floor(r / 10), u = r % 10; const p = [];
  if (c) p.push(CT[c]);
  if (r) p.push(r < 20 ? UN[r] : DZ[d] + (u ? ' e ' + UN[u] : ''));
  return p.join(' e ');
}
function inteiroExtenso(n) {
  if (n === 0) return 'zero';
  const grupos = [['', ''], ['mil', 'mil'], ['milhão', 'milhões'], ['bilhão', 'bilhões']]; const partes = []; let i = 0; const blocos = [];
  while (n > 0) { blocos.push(n % 1000); n = Math.floor(n / 1000); }
  for (i = blocos.length - 1; i >= 0; i--) {
    const b = blocos[i]; if (!b) continue;
    const t = i === 1 && b === 1 ? 'mil' : ate999(b) + (i ? ' ' + (b === 1 ? grupos[i][0] : grupos[i][1]) : '');
    partes.push({ t, b, i });
  }
  // "e" antes do último grupo quando ele for < 100 ou centena redonda (ex.: mil e duzentos, dois mil e cinco)
  return partes.map((p, k) => (k > 0 && k === partes.length - 1 && (p.b < 100 || p.b % 100 === 0) ? 'e ' : '') + p.t).join(k_sep(partes));
}
function k_sep() { return ' '; }
function extenso(valor) {
  const cent = Math.round(Number(valor) * 100); const r = Math.floor(cent / 100), c = cent % 100;
  const mi = r >= 1e6 && r % 1e6 === 0;   // "um milhão de reais"
  const rs = r ? inteiroExtenso(r).replace(/\s+/g, ' ').trim() + (mi ? ' de' : '') + (r === 1 ? ' real' : ' reais') : '';
  const cs = c ? inteiroExtenso(c) + (c === 1 ? ' centavo' : ' centavos') : '';
  return rs && cs ? rs + ' e ' + cs : rs || cs || 'zero real';
}
const brl = (v) => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dataBR = (d) => { if (!d) return ''; const x = new Date(d); return new Date(x.getTime() - 3 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('/'); };
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dataLonga = (d) => { const x = new Date(new Date(d).getTime() - 3 * 3600e3); return `${x.getUTCDate()} de ${MES[x.getUTCMonth()]} de ${x.getUTCFullYear()}`; };
const mascCPF = (c) => { const d = String(c || '').replace(/\D/g, ''); return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : ''; };
const limpar = (t, max) => String(t == null ? '' : t).replace(/[^\u0020-\u007e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 400);

function codigoDe(segredo, p) {
  const h = crypto.createHmac('sha256', segredo).update(`recibo:${p.id}:${Number(p.valor).toFixed(2)}:${new Date(p.pago_em).toISOString()}`).digest('hex').slice(0, 8).toUpperCase();
  return `R${p.id}-${h}`;
}

async function gerarPDF(d) {
  const doc = new PDFDocument({ size: 'A4', margin: 0, info: { Title: `Recibo ${d.numero}`, Author: d.marca.nome, Subject: 'Recibo de pagamento' } });
  doc.registerFont('titulo', F('fraunces-latin-700-normal.woff')); doc.registerFont('titulo2', F('fraunces-latin-500-normal.woff'));
  doc.registerFont('texto', F('dm-sans-latin-400-normal.woff')); doc.registerFont('negrito', F('dm-sans-latin-700-normal.woff'));
  const partes = []; doc.on('data', (b) => partes.push(b)); const fim = new Promise((ok) => doc.on('end', ok));
  const W = 595.28, H = 841.89, M = 48; const cor = d.marca.cor || '#FF8A3D', escura = d.marca.escura || '#2B1B12', fundo = '#FFF7EC';
  // faixa de cima
  doc.rect(0, 0, W, 150).fill(fundo); doc.rect(0, 150, W, 4).fill(cor);
  let lx = M;
  if (d.logoImg) { try { doc.image(d.logoImg, M, 30, { fit: [92, 92], align: 'center', valign: 'center' }); lx = M + 106; } catch (e) { d.logoImg = null; } }
  if (!d.logoImg) { try { SVGtoPDF(doc, LogoDupla({ fundo: 'creme', estatico: true }), M, 28, { width: 96, height: 96 }); lx = M + 108; } catch (e) { lx = M; } }
  doc.fillColor(escura).font('titulo').fontSize(26).text(limpar(d.marca.nome, 40), lx, 40, { width: W - M - 160 - lx, lineBreak: false, ellipsis: true });
  doc.font('texto').fontSize(10.5).fillColor('#6B5646').text(limpar(d.marca.slogan, 80), lx, doc.y + 2, { width: W - M - 160 - lx });
  const contato = [d.emissor.documento ? (d.emissor.documento.replace(/\D/g, '').length === 14 ? 'CNPJ ' : 'CPF ') + d.emissor.documento : '', d.contato.whatsapp ? 'WhatsApp ' + d.contato.whatsapp : '', d.contato.email, d.emissor.endereco || d.contato.cidade].filter(Boolean).map((x) => limpar(x, 80));
  const larg = W - M - 160 - lx; doc.font('texto').fontSize(9).fillColor('#6B5646'); let cy = doc.y + 5;
  const caber = (t) => { let x = t; while (x.length > 4 && doc.widthOfString(x) > larg) x = x.slice(0, -2); return x === t ? x : x.trim() + '…'; };
  for (const item of contato.slice(0, 3)) { doc.text(caber(item), lx, cy, { lineBreak: false }); cy += 12; }
  // bloco do número
  doc.roundedRect(W - M - 150, 34, 150, 84, 14).fill('#FFFFFF').lineWidth(1).strokeColor('#EAD7C2').roundedRect(W - M - 150, 34, 150, 84, 14).stroke();
  doc.fillColor(cor).font('negrito').fontSize(9).text('RECIBO', W - M - 150, 48, { width: 150, align: 'center', characterSpacing: 3 });
  let tn = 22; doc.font('titulo'); while (tn > 12 && doc.fontSize(tn).widthOfString('Nº ' + d.numero) > 132) tn -= 1;
  doc.fillColor(escura).fontSize(tn).text('Nº ' + d.numero, W - M - 150, 62 + (22 - tn) / 2, { width: 150, align: 'center', lineBreak: false });
  doc.fillColor('#6B5646').font('texto').fontSize(9).text('Pago em ' + dataBR(d.pago_em), W - M - 150, 94, { width: 150, align: 'center' });
  // valor
  let y = 186;
  doc.roundedRect(M, y, W - 2 * M, 92, 16).fill(escura);
  doc.fillColor('#E9D6C2').font('negrito').fontSize(9).text('VALOR RECEBIDO', M + 24, y + 18, { characterSpacing: 2 });
  doc.fillColor('#FFFFFF').font('titulo').fontSize(34).text(brl(d.valor), M + 24, y + 32);
  doc.fillColor('#E9D6C2').font('texto').fontSize(10).text('(' + extenso(d.valor) + ')', M + 230, y + 40, { width: W - 2 * M - 254, align: 'right' });
  y += 120;
  // declaração
  const doc_cli = mascCPF(d.cliente.cpf);
  doc.fillColor(escura).font('texto').fontSize(12.5);
  doc.text('Recebemos de ', M, y, { continued: true, width: W - 2 * M, lineGap: 3 }).font('negrito').text(limpar(d.cliente.nome, 80), { continued: true }).font('texto')
    .text((doc_cli ? `, CPF ${doc_cli},` : '') + ' a importância de ', { continued: true }).font('negrito').text(brl(d.valor), { continued: true }).font('texto')
    .text(` (${extenso(d.valor)}), referente a ${limpar(d.referente, 300)}.`, { width: W - 2 * M, lineGap: 3 });
  y = doc.y + 22;
  // tabela de detalhes
  const linhas = d.detalhes.filter((x) => x && x[1]);
  doc.font('negrito').fontSize(9).fillColor(cor).text('DETALHES', M, y, { characterSpacing: 2 }); y += 18;
  for (let i = 0; i < linhas.length; i++) {
    const [k, v] = linhas[i]; const hV = doc.font('negrito').fontSize(10.5).heightOfString(limpar(v, 300), { width: W - 2 * M - 190 });
    const alt = Math.max(24, hV + 10);
    if (i % 2 === 0) doc.rect(M, y, W - 2 * M, alt).fill('#FBF3E8');
    doc.fillColor('#6B5646').font('texto').fontSize(9.5).text(k, M + 14, y + 7, { width: 160 });
    doc.fillColor(escura).font('negrito').fontSize(10.5).text(limpar(v, 300), M + 180, y + 6, { width: W - 2 * M - 190 });
    y += alt;
  }
  y = Math.min(y + 24, H - 70 - 140);
  // local, data e assinatura (o QR fica do lado direito, na mesma altura)
  const yq = y;
  doc.fillColor(escura).font('texto').fontSize(11.5).text(`${limpar(d.emissor.cidade || 'São Paulo', 60)}, ${dataLonga(d.pago_em)}.`, M, y);
  y += 58;
  doc.moveTo(M, y).lineTo(M + 240, y).lineWidth(0.8).strokeColor('#BFA58C').stroke();
  doc.font('titulo2').fontSize(14).fillColor(escura).text(limpar(d.emissor.assinatura || d.emissor.nome || d.marca.nome, 60), M, y + 6, { width: 240 });
  doc.font('texto').fontSize(9.5).fillColor('#6B5646').text(limpar(d.emissor.nome || d.marca.nome, 80) + (d.emissor.documento ? ' · ' + limpar(d.emissor.documento, 30) : ''), M, doc.y + 1, { width: 240 });
  // QR de verificação
  const qr = await QRCode.toBuffer(d.urlVerificar, { errorCorrectionLevel: 'M', margin: 1, width: 240, color: { dark: escura, light: '#FFFFFF' } });
  const qx = W - M - 92; doc.image(qr, qx, yq - 4, { width: 92 });
  doc.font('texto').fontSize(8).fillColor('#6B5646').text('Confira se é verdadeiro', qx - 32, yq + 92, { width: 156, align: 'center' });
  doc.font('negrito').fontSize(9).fillColor(escura).text(d.codigo, qx - 32, yq + 104, { width: 156, align: 'center' });
  // rodapé
  doc.rect(0, H - 70, W, 70).fill(fundo); doc.rect(0, H - 70, W, 2).fill(cor);
  doc.fillColor(escura).font('titulo2').fontSize(12).text(limpar(d.emissor.mensagem || 'Obrigado por confiar o seu pet à gente!', 120), M, H - 52, { width: W - 2 * M, align: 'center' });
  doc.fillColor('#8A7563').font('texto').fontSize(8).text(`Documento gerado em ${dataBR(new Date())}. Código ${d.codigo}. Confira em ${limpar(d.urlVerificar.replace(/^https?:\/\//, ''), 90)}`, M, H - 30, { width: W - 2 * M, align: 'center' });
  doc.end(); await fim; return Buffer.concat(partes);
}

module.exports = function ({ app, db, cfg, h, erro, auth, authCli, segredo, urlSite, auditar }) {
  const jwt = require('jsonwebtoken');
  async function dadosDe(p) {
    const cli = await db.get('SELECT nome, cpf FROM clientes WHERE id=?', [p.cliente_id]);
    const k = p.contrato_id ? await db.get('SELECT plano, pets, inicio::text AS inicio, detalhe FROM contratos WHERE id=?', [p.contrato_id]) : null;
    const S = (await cfg('site')) || {}; const M = S.marca || {}; const PG = (await cfg('pagamento')) || {}; const R = PG.recibo || {}; const C = S.contato || {};
    let logoImg = null;
    if (M.logo) { const a = await db.get('SELECT mime, dados FROM arquivos WHERE id=?', [Number(M.logo)]); if (a && /image\/(png|jpe?g)/.test(a.mime)) logoImg = a.dados; }
    const det = (k && k.detalhe) || {}; const Cs = det.casa, W = det.passeio;
    let pets = ''; if (k && Array.isArray(k.pets) && k.pets.length) { const l = await db.all('SELECT nome FROM pets WHERE id = ANY(?::int[])', [k.pets.map(Number)]); pets = l.map((x) => x.nome).join(', '); }
    const ag = ((Cs || W || {}).agenda || []); const ds = [...new Set(ag.map((x) => x.data))].sort();
    const periodo = ds.length ? (ds.length === 1 ? ds[0].split('-').reverse().join('/') : `${ds.length} dias, de ${ds[0].split('-').reverse().join('/')} a ${ds[ds.length - 1].split('-').reverse().join('/')}`) : '';
    const forma = { pix: 'Pix', ted: 'Transferência bancária (TED)', dinheiro: 'Dinheiro', manual: 'Pix' }[p.forma || 'pix'] || 'Pix';
    const parcela = p.parcela === 'entrada' ? 'Entrada (sinal)' : p.parcela === 'restante' ? 'Restante' : '';
    const numero = String(p.id).padStart(6, '0'); const codigo = codigoDe(segredo, p);
    return {
      numero, codigo, valor: Number(p.valor), pago_em: p.pago_em, urlVerificar: (await urlSite()).replace(/\/+$/, '') + '/#/recibo/' + codigo,
      marca: { nome: M.nome || 'Pet sitter', slogan: M.slogan || '', cor: /^#[0-9a-f]{6}$/i.test(M.cor_principal || '') ? M.cor_principal : '#FF8A3D', escura: /^#[0-9a-f]{6}$/i.test(M.cor_escura || '') ? M.cor_escura : '#2B1B12' },
      logoImg, contato: { whatsapp: C.whatsapp || '', email: C.email || '', cidade: C.cidade || '' },
      emissor: { nome: R.emissor || '', documento: R.documento || '', endereco: R.endereco || '', cidade: R.cidade || 'São Paulo', assinatura: R.assinatura || '', mensagem: R.mensagem || '' },
      cliente: { nome: cli ? cli.nome : 'Cliente', cpf: cli ? cli.cpf : '' },
      referente: p.descricao || 'serviços de pet sitter',
      detalhes: [['Serviço', (det.plano || {}).nome ? `${det.plano.nome}${Cs ? ' (cuidado em casa)' : W ? ' (passeio)' : ''}` : p.pedido_id ? 'Lojinha' : 'Cuidado de pets'], ['Pets', pets], ['Período', periodo],
        ['Visitas', Cs ? `${Cs.visitas_dia || 1} por dia, de ${String(Cs.horas).replace('.', ',')}h · ${(Cs.faixas || [Cs.chegada + ' às ' + Cs.fim]).join(' e ')}` : W ? `${W.saidas} saídas de ${String(W.horas).replace('.', ',')}h` : ''],
        ['Parcela', parcela], ['Forma de pagamento', forma], ['Pedido', p.contrato_id ? '#' + p.contrato_id : p.pedido_id ? 'Lojinha #' + p.pedido_id : '']],
    };
  }
  async function enviar(res, p, baixar) {
    const buf = await gerarPDF(await dadosDe(p));
    res.set('Content-Type', 'application/pdf'); res.set('Content-Length', String(buf.length)); res.set('Cache-Control', 'private, no-store');
    res.set('Content-Disposition', `${baixar ? 'attachment' : 'inline'}; filename="recibo-${String(p.id).padStart(6, '0')}.pdf"`); res.send(buf);
  }
  // link curto (10 min) para abrir/baixar sem precisar de cabeçalho: funciona no navegador, no iPhone e no APK
  const linkPara = (id, quem) => '/api/recibo/' + id + '.pdf?t=' + encodeURIComponent(jwt.sign({ r: Number(id), q: quem }, segredo, { expiresIn: '10m' }));
  app.post('/api/cliente/pagamentos/:id/recibo', authCli, h(async (req, res) => {
    const p = await db.get("SELECT id FROM pagamentos WHERE id=? AND cliente_id=? AND status='pago' AND pago_em IS NOT NULL", [Number(req.params.id), req.usuario.id]);
    if (!p) throw erro(404, 'O recibo fica pronto assim que o pagamento for confirmado.'); res.json({ url: linkPara(p.id, 'c' + req.usuario.id) });
  }));
  app.post('/api/admin/pagamentos/:id/recibo', auth, h(async (req, res) => {
    const p = await db.get("SELECT id FROM pagamentos WHERE id=? AND status='pago' AND pago_em IS NOT NULL", [Number(req.params.id)]);
    if (!p) throw erro(404, 'Só pagamento confirmado tem recibo.'); res.json({ url: linkPara(p.id, 'a') });
  }));
  app.post('/api/admin/recibo/exemplo', auth, h(async (req, res) => res.json({ url: linkPara(0, 'a') })));
  app.get('/api/recibo/:id.pdf', h(async (req, res) => {
    let t; try { t = jwt.verify(String(req.query.t || ''), segredo); } catch (e) { throw erro(401, 'Este link do recibo venceu. Volte ao site e toque em "Baixar recibo" de novo.'); }
    if (Number(t.r) !== Number(req.params.id)) throw erro(401, 'Link inválido.');
    if (Number(req.params.id) === 0 && t.q === 'a') {   // exemplo para o painel ver como fica
      const d = await dadosDe({ id: 0, cliente_id: 0, valor: 340, pago_em: new Date(), descricao: 'Plano Irmãos · 2 visitas de 1h por dia (exemplo)', forma: 'pix' });
      d.numero = 'EXEMPLO'; d.cliente = { nome: 'Cliente de Exemplo', cpf: '12345678909' };
      d.detalhes = [['Serviço', 'Plano Irmãos (cuidado em casa)'], ['Pets', 'Thor e Nina'], ['Período', '3 dias, de 10/01 a 12/01'], ['Visitas', '2 por dia, de 1h · 09:00 às 10:00 e 18:00 às 19:00'], ['Forma de pagamento', 'Pix']];
      const buf = await gerarPDF(d); res.set('Content-Type', 'application/pdf'); res.set('Content-Disposition', 'inline; filename="recibo-exemplo.pdf"'); return res.send(buf);
    }
    const p = await db.get("SELECT * FROM pagamentos WHERE id=? AND status='pago' AND pago_em IS NOT NULL", [Number(req.params.id)]); if (!p) throw erro(404, 'Recibo não encontrado.');
    if (String(t.q).startsWith('c') && Number(String(t.q).slice(1)) !== p.cliente_id) throw erro(401, 'Link inválido.');
    await enviar(res, p, req.query.ver !== '1');
  }));
  // conferir se um recibo é verdadeiro (pelo QR): mostra só o essencial
  app.get('/api/publico/recibo/:codigo', h(async (req, res) => {
    const m = /^R(\d{1,9})-([0-9A-F]{8})$/i.exec(String(req.params.codigo || '').trim()); if (!m) return res.json({ valido: false });
    const p = await db.get("SELECT p.id, p.valor, p.pago_em, c.nome FROM pagamentos p JOIN clientes c ON c.id=p.cliente_id WHERE p.id=? AND p.status='pago' AND p.pago_em IS NOT NULL", [Number(m[1])]);
    if (!p || codigoDe(segredo, p) !== String(req.params.codigo).toUpperCase()) return res.json({ valido: false });
    const n = String(p.nome || '').trim().split(/\s+/); res.json({ valido: true, numero: String(p.id).padStart(6, '0'), valor: Number(p.valor), pago_em: p.pago_em, cliente: n[0] + (n.length > 1 ? ' ' + n[n.length - 1][0] + '.' : '') });
  }));
  return { gerarPDF, dadosDe, extenso, codigoDe };
};
module.exports.extenso = extenso;
module.exports.gerarPDF = gerarPDF;
