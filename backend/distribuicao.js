// (v4) Para quem cai cada pedido: só cães → quem cuida de cães (TuTu), só gatos → Carina, cão + gato → TuTu,
// 4 ou 5 pets → os dois. Tudo trocável no painel (Perfis › Distribuição) e na hora de aceitar o pedido.
'use strict';
module.exports = function ({ db, cfg, tutuId }) {
  // (v5.5) com o Administrador separado, ele não cuida de pet: só o TuTu, a Carina e a equipe entram na distribuição
  async function equipeAtiva() { return db.all(`SELECT id, nome, papel, especialidade, cor, foto, so_perfil FROM equipe WHERE ativo ${tutuId && tutuId() ? "AND papel<>'dono'" : ''} ORDER BY CASE papel WHEN 'dono' THEN 0 ELSE 1 END, id`); }
  async function regras() {
    const eq = await equipeAtiva(); const R = await cfg('distribuicao') || {};
    const ok = (id) => (id && eq.some((e) => e.id === Number(id)) ? Number(id) : null);
    const dono = (eq.find((e) => e.papel === 'dono') || eq[0] || {}).id || null;
    const deGatos = (eq.find((e) => e.especialidade === 'gatos') || {}).id || null;
    const deCaes = (eq.find((e) => e.especialidade === 'caes') || {}).id || dono;
    const caes = ok(R.caes) || deCaes || dono, gatos = ok(R.gatos) || deGatos || dono, misto = ok(R.misto) || dono || caes;
    let dupla = (Array.isArray(R.dupla) ? R.dupla : []).map(ok).filter(Boolean);
    if (dupla.length < 2) dupla = [...new Set([caes, gatos, misto, ...eq.map((e) => e.id)].filter(Boolean))].slice(0, 2);
    return { caes, gatos, misto, dupla, equipe: eq };
  }
  // especies: ['cao','gato',...]; profissionais: 1 ou 2 → [id] ou [id, id]
  async function sugerir(especies, profissionais) {
    const R = await regras(); const temC = especies.includes('cao'), temG = especies.includes('gato');
    if (Number(profissionais) >= 2 && R.dupla.length >= 2) return R.dupla.slice(0, 2);
    const um = temC && temG ? R.misto : temG ? R.gatos : R.caes;
    return [um].filter(Boolean);
  }
  // (v4.6) com "o TuTu decide" (padrão), o pedido entra na caixa do administrador principal; senão, vai direto para a sugestão
  // (v5.0) "o Administrador decide" (padrão): o pedido fica no perfil Administrador, sem responsável, até formar a equipe
  async function entrada(sug) {
    const R = await cfg('distribuicao') || {}; if (R.decide === 'auto') return sug;
    return [];
  }
  return { regras, sugerir, entrada, equipeAtiva };
};
