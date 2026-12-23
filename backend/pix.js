// Pix "copia e cola" (padrão BR Code do Banco Central). Os dados (chave, nome, cidade) vêm do painel › Configurações › Pix.
'use strict';
const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
function crc16(p) {
  let crc = 0xFFFF;
  for (let i = 0; i < p.length; i++) { crc ^= p.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) { crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1); crc &= 0xFFFF; } }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
const limpar = (t, max) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().slice(0, max).trim();
// a chave do jeito que o banco espera (celular com +55, CPF/CNPJ só números, e-mail minúsculo)
function chaveNormal(chave, tipo) {
  const c = String(chave || '').trim(); const d = c.replace(/\D/g, '');
  const t = tipo || (/@/.test(c) ? 'email' : /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c) ? 'aleatoria' : d.length === 14 ? 'cnpj' : (d.length === 11 && !/^\+|\(/.test(c) && tipo !== 'telefone') ? 'cpf' : 'telefone');
  if (t === 'email') return { chave: c.toLowerCase(), tipo: t };
  if (t === 'aleatoria') return { chave: c.toLowerCase(), tipo: t };
  if (t === 'cpf' || t === 'cnpj') return { chave: d, tipo: t };
  return { chave: '+' + (d.startsWith('55') && d.length >= 12 ? d : '55' + d), tipo: 'telefone' };
}
function gerar(valor, txid, conf) {
  if (!conf || !conf.chave) return null;
  const { chave } = chaveNormal(conf.chave, conf.tipo);
  const nome = limpar(conf.nome || 'PET SITTER', 25) || 'PET SITTER';
  const cidade = limpar(conf.cidade || 'SAO PAULO', 15) || 'SAO PAULO';
  let p = campo('00', '01') + campo('26', campo('00', 'BR.GOV.BCB.PIX') + campo('01', chave)) + campo('52', '0000') + campo('53', '986')
    + campo('54', Number(valor).toFixed(2)) + campo('58', 'BR') + campo('59', nome) + campo('60', cidade) + campo('62', campo('05', limpar(txid, 25) || '***')) + '6304';
  return p + crc16(p);
}
module.exports = { gerar, chaveNormal, crc16 };
