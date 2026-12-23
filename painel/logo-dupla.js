/* Logo "Dupla": rostinho do cão e da gata lado a lado, com um coraçãozinho vermelho entre eles.
   Mesmo arquivo no site, no painel e no servidor (QR code do panfleto).
   LogoDupla({ classe, fundo, estatico }) → texto <svg>.
   fundo: '' (transparente) | 'roxo' | 'creme' | 'branco' — selo redondo atrás, para panfleto/redes. */
(function (g) {
  let n = 0;
  function LogoDupla(o) {
    o = o || {}; const id = 'ld' + (++n) + (o.estatico ? 'e' : '');
    const fundos = {
      roxo: `<circle cx="61" cy="50" r="57" fill="url(#${id}fr)"/><circle cx="61" cy="50" r="53.5" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.2"/>`,
      creme: `<circle cx="61" cy="50" r="57" fill="#FFF4E6"/><circle cx="61" cy="50" r="53.5" fill="none" stroke="#E9C9A3" stroke-width="1.2"/>`,
      branco: `<circle cx="61" cy="50" r="57" fill="#fff"/>`,
    };
    const fundo = fundos[o.fundo] || '';
    const vb = fundo ? '4 -7 114 114' : '10 6 102 74';
    return `<svg class="logo-mark logo-dupla ${o.classe || ''}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
<radialGradient id="${id}c" cx="42%" cy="34%" r="75%"><stop offset="0" stop-color="#F6C27F"/><stop offset=".55" stop-color="#E3A05A"/><stop offset="1" stop-color="#C47A36"/></radialGradient>
<linearGradient id="${id}o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9A5C2C"/><stop offset="1" stop-color="#6E3E1C"/></linearGradient>
<radialGradient id="${id}g" cx="45%" cy="32%" r="78%"><stop offset="0" stop-color="#EEF0F5"/><stop offset=".6" stop-color="#C5CAD5"/><stop offset="1" stop-color="#9097A6"/></radialGradient>
<radialGradient id="${id}h" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#FF7A7F"/><stop offset=".6" stop-color="#E5303D"/><stop offset="1" stop-color="#B81E2B"/></radialGradient>
<linearGradient id="${id}fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8E6BE8"/><stop offset="1" stop-color="#5B36B8"/></linearGradient>
</defs>
${fundo}
<ellipse cx="61" cy="76.5" rx="40" ry="3" fill="#2B1B12" opacity="${fundo ? '.14' : '.08'}"/>
<g transform="translate(38 50)"><g class="ld-cao">
  <path class="ld-orelha-e" d="M-15 -15 C-24 -17 -29 -10 -28 0 C-27 8 -24 13 -20 12.5 C-16 12 -15.5 5 -14 -4 Z" fill="url(#${id}o)"/>
  <path d="M0 -19 C13 -19 21 -10 21 1 C21 12 12 20 0 20 C-12 20 -21 12 -21 1 C-21 -10 -13 -19 0 -19 Z" fill="url(#${id}c)"/>
  <path class="ld-orelha-d" d="M15 -15 C24 -17 29 -10 28 0 C27 8 24 13 20 12.5 C16 12 15.5 5 14 -4 Z" fill="url(#${id}o)"/>
  <path d="M-2.6 -16 Q0 -17.2 2.6 -16 L4.2 3 L-4.2 3 Z" fill="#FBE7CB" opacity=".9"/>
  <ellipse cx="0" cy="9.5" rx="11" ry="8.3" fill="#FBE7CB"/>
  <circle cx="-11.5" cy="9" r="3" fill="#F29B9B" opacity=".45"/><circle cx="11.5" cy="9" r="3" fill="#F29B9B" opacity=".45"/>
  <g class="ld-olhos"><ellipse cx="-7.6" cy="-1.5" rx="2.9" ry="3.3" fill="#2B1B12"/><ellipse cx="7.6" cy="-1.5" rx="2.9" ry="3.3" fill="#2B1B12"/>
    <circle cx="-6.6" cy="-2.8" r="1.05" fill="#fff"/><circle cx="8.6" cy="-2.8" r="1.05" fill="#fff"/></g>
  <path d="M-4 5 Q0 3.2 4 5 Q3.6 8.6 0 9.3 Q-3.6 8.6 -4 5 Z" fill="#2B1B12"/><ellipse cx="-1.2" cy="5.1" rx="1.3" ry=".6" fill="#fff" opacity=".55"/>
  <path d="M0 9.3 V11 M-3.6 11.4 Q-1.6 13.6 0 11 Q1.6 13.6 3.6 11.4" fill="none" stroke="#2B1B12" stroke-width="1.05" stroke-linecap="round"/>
  <path d="M-1.5 12.6 Q0 17 1.5 12.6 Z" fill="#EF7A88"/>
</g></g>
<g transform="translate(84 50)"><g class="ld-gato">
  <path class="ld-orelha-e" d="M-19 -6 L-17 -24 Q-16.2 -27.5 -13.4 -25.5 L-5 -16 Z" fill="#A8AEBB"/><path d="M-16.2 -8 L-15.2 -21.5 L-8.5 -14.8 Z" fill="#F2AAB8"/>
  <path class="ld-orelha-d" d="M19 -6 L17 -24 Q16.2 -27.5 13.4 -25.5 L5 -16 Z" fill="#A8AEBB"/><path d="M16.2 -8 L15.2 -21.5 L8.5 -14.8 Z" fill="#F2AAB8"/>
  <path d="M0 -18 C13 -18 21 -9 21 2 C21 6 20 9.5 22.5 11.5 C18.5 13 16 19 0 19.5 C-16 19 -18.5 13 -22.5 11.5 C-20 9.5 -21 6 -21 2 C-21 -9 -13 -18 0 -18 Z" fill="url(#${id}g)"/>
  <path d="M0 -17.6 V-11 M-4.5 -17 L-3.5 -11.5 M4.5 -17 L3.5 -11.5 M-17 -1 L-12 0 M-17.5 3 L-12.5 3 M17 -1 L12 0 M17.5 3 L12.5 3" stroke="#7C8394" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>
  <path d="M-9 8 Q-9 3.5 -4 3.6 Q0 2 4 3.6 Q9 3.5 9 8 Q9 15 0 15.5 Q-9 15 -9 8 Z" fill="#FBFBFD"/>
  <g class="ld-olhos"><ellipse cx="-7.4" cy="-2" rx="3.3" ry="3.5" fill="#7DBF5A"/><ellipse cx="7.4" cy="-2" rx="3.3" ry="3.5" fill="#7DBF5A"/>
    <ellipse cx="-7.4" cy="-2" rx="1.2" ry="3" fill="#1F2A1A"/><ellipse cx="7.4" cy="-2" rx="1.2" ry="3" fill="#1F2A1A"/>
    <circle cx="-6.3" cy="-3.4" r=".9" fill="#fff"/><circle cx="8.5" cy="-3.4" r=".9" fill="#fff"/></g>
  <path d="M-2.3 4.6 Q0 3.8 2.3 4.6 Q1.6 6.9 0 7.2 Q-1.6 6.9 -2.3 4.6 Z" fill="#E98A9C"/>
  <path d="M0 7.2 V8.4 M-2.8 9 Q-1.3 10.6 0 8.4 Q1.3 10.6 2.8 9" fill="none" stroke="#5E6575" stroke-width=".95" stroke-linecap="round"/>
  <path d="M-9 6.5 L-20 4.5 M-9 8.5 L-20 9.5 M9 6.5 L20 4.5 M9 8.5 L20 9.5" stroke="#fff" stroke-width=".6" stroke-linecap="round" opacity=".9"/>
  <circle cx="-12" cy="7.5" r="2.6" fill="#F2AAB8" opacity=".4"/><circle cx="12" cy="7.5" r="2.6" fill="#F2AAB8" opacity=".4"/>
</g></g>
<g transform="translate(61 20)"><g class="ld-coracao">
  <path d="M0 6.2 C-1 5.3 -7.4 1.2 -7.4 -3 C-7.4 -5.8 -5.3 -7.6 -3.2 -7.6 C-1.6 -7.6 -.5 -6.7 0 -5.6 C.5 -6.7 1.6 -7.6 3.2 -7.6 C5.3 -7.6 7.4 -5.8 7.4 -3 C7.4 1.2 1 5.3 0 6.2 Z" fill="url(#${id}h)"/>
  <ellipse cx="-3.6" cy="-4.3" rx="1.6" ry="1" fill="#fff" opacity=".6" transform="rotate(-30 -3.6 -4.3)"/>
</g></g>
</svg>`;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = LogoDupla; else g.LogoDupla = LogoDupla;
})(typeof window !== 'undefined' ? window : this);
