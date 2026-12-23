// Desenhos próprios (cão, gato, patinha) — usados no site e no painel. Animações leves em CSS (classes .il-*).
(function () {
  'use strict';
  // cão (filhote caramelo) e gata (tigrada prateada) com volume: luz de cima, sombra embaixo, contorno fino e suave
  const CAO = `<svg class="il il-cao" viewBox="0 0 220 230" role="img" aria-label="Cachorro sentado abanando o rabo"><defs>
    <radialGradient id="ilCaoPelo" cx=".42" cy=".28" r=".85"><stop offset="0" stop-color="#F8CF92"/><stop offset=".55" stop-color="#E9A85E"/><stop offset="1" stop-color="#C47A35"/></radialGradient>
    <radialGradient id="ilCaoCab" cx=".45" cy=".25" r=".8"><stop offset="0" stop-color="#FAD7A0"/><stop offset=".6" stop-color="#EDB06A"/><stop offset="1" stop-color="#C98039"/></radialGradient>
    <linearGradient id="ilCaoOrelha" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C47A35"/><stop offset="1" stop-color="#8E4F1E"/></linearGradient>
    <radialGradient id="ilCaoFocinho" cx=".5" cy=".3" r=".75"><stop offset="0" stop-color="#FFF4E2"/><stop offset="1" stop-color="#F0D2A6"/></radialGradient>
    <radialGradient id="ilCaoPeito" cx=".5" cy=".2" r=".9"><stop offset="0" stop-color="#FFF6E8"/><stop offset="1" stop-color="#F2D7AE"/></radialGradient>
    <radialGradient id="ilCaoOlho" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#7A4A22"/><stop offset=".7" stop-color="#3B200C"/><stop offset="1" stop-color="#1C0F06"/></radialGradient>
    <radialGradient id="ilCaoNariz" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#5A4038"/><stop offset="1" stop-color="#170E0B"/></radialGradient></defs>
  <ellipse cx="110" cy="224" rx="62" ry="6" fill="#2B1B12" opacity=".12"/>
  <g class="il-rabo" style="transform-origin:150px 186px"><path d="M148 190c16-2 30-14 36-32 3-9 4-18 10-20 6-2 9 6 6 14-6 22-24 42-48 46z" fill="url(#ilCaoPelo)" stroke="#9A5A24" stroke-opacity=".25" stroke-width="1.2"/><path d="M188 150c3-4 6-6 9-5" stroke="#FAD7A0" stroke-width="2" stroke-linecap="round" fill="none" opacity=".7"/></g>
  <path d="M60 222c-6-42 8-88 50-98 42 10 56 56 50 98z" fill="url(#ilCaoPelo)" stroke="#9A5A24" stroke-opacity=".25" stroke-width="1.2"/>
  <path d="M84 222c-4-30 6-62 26-74 20 12 30 44 26 74z" fill="url(#ilCaoPeito)"/>
  <g stroke="#E9C08A" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".8"><path d="M98 168c2 6 0 12-3 16"/><path d="M122 168c-2 6 0 12 3 16"/><path d="M110 176v12"/></g>
  <path d="M74 224c-2-20 2-40 10-50 8 4 14 22 14 50z" fill="url(#ilCaoPelo)"/><path d="M146 224c2-20-2-40-10-50-8 4-14 22-14 50z" fill="url(#ilCaoPelo)"/>
  <ellipse cx="86" cy="222" rx="15" ry="7" fill="#F6CB8C"/><ellipse cx="134" cy="222" rx="15" ry="7" fill="#F6CB8C"/>
  <g stroke="#B9783A" stroke-width="1.4" stroke-linecap="round" opacity=".55"><path d="M82 219v5M88 219v5M130 219v5M136 219v5"/></g>
  <path d="M78 130c18 8 46 8 64 0" stroke="#7A2E2A" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="110" cy="141" r="5.5" fill="#E9C35C" stroke="#A9832A" stroke-width="1"/>
  <g class="il-cabeca" style="transform-origin:110px 120px">
    <path d="M60 52c-16 6-24 36-16 62 4 16 22 20 28 6l4-58z" fill="url(#ilCaoOrelha)"/>
    <path d="M160 52c16 6 24 36 16 62-4 16-22 20-28 6l-4-58z" fill="url(#ilCaoOrelha)"/>
    <path d="M110 26c36 0 56 26 54 58-2 28-24 46-54 46s-52-18-54-46c-2-32 18-58 54-58z" fill="url(#ilCaoCab)" stroke="#9A5A24" stroke-opacity=".22" stroke-width="1.2"/>
    <ellipse cx="110" cy="46" rx="26" ry="12" fill="#fff" opacity=".14"/>
    <g stroke="#C98039" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".5"><path d="M104 30c-2 6-1 10 2 13"/><path d="M116 30c2 6 1 10-2 13"/><path d="M70 90c4 4 8 6 12 6"/><path d="M150 90c-4 4-8 6-12 6"/></g>
    <path d="M110 80c20 0 34 12 32 28-2 14-16 22-32 22s-30-8-32-22c-2-16 12-28 32-28z" fill="url(#ilCaoFocinho)"/>
    <path d="M84 62c4-4 10-5 14-3M136 62c-4-4-10-5-14-3" stroke="#B9702F" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>
    <g class="il-olhos"><circle cx="90" cy="73" r="8.5" fill="url(#ilCaoOlho)"/><circle cx="130" cy="73" r="8.5" fill="url(#ilCaoOlho)"/>
      <circle cx="90" cy="74" r="4.2" fill="#0E0703"/><circle cx="130" cy="74" r="4.2" fill="#0E0703"/>
      <circle cx="93" cy="70" r="2.6" fill="#fff"/><circle cx="133" cy="70" r="2.6" fill="#fff"/><circle cx="87.5" cy="77" r="1.1" fill="#fff" opacity=".7"/><circle cx="127.5" cy="77" r="1.1" fill="#fff" opacity=".7"/></g>
    <path d="M97 94c0-7 26-7 26 0 0 8-8 13-13 13s-13-5-13-13z" fill="url(#ilCaoNariz)"/><ellipse cx="104" cy="93" rx="4" ry="2.2" fill="#fff" opacity=".35"/>
    <path d="M110 107v6M99 114c5 6 17 6 22 0" fill="none" stroke="#6B4228" stroke-width="2.2" stroke-linecap="round"/>
    <path class="il-lingua" d="M104 117c0 11 12 11 12 0z" fill="#F27A8C"/><path d="M110 118v5" stroke="#C9566A" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="80" cy="104" r="6" fill="#F59C88" opacity=".22"/><circle cx="140" cy="104" r="6" fill="#F59C88" opacity=".22"/>
  </g>
</svg>`;
  const GATO = `<svg class="il il-gato" viewBox="0 0 220 230" role="img" aria-label="Gato sentado piscando"><defs>
    <radialGradient id="ilGatoPelo" cx=".42" cy=".28" r=".85"><stop offset="0" stop-color="#E4E6EC"/><stop offset=".55" stop-color="#B9BECB"/><stop offset="1" stop-color="#848B9C"/></radialGradient>
    <radialGradient id="ilGatoCab" cx=".45" cy=".3" r=".8"><stop offset="0" stop-color="#EEF0F4"/><stop offset=".6" stop-color="#C3C8D3"/><stop offset="1" stop-color="#8C93A4"/></radialGradient>
    <radialGradient id="ilGatoOlho" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#E4EFA0"/><stop offset=".55" stop-color="#A8C95A"/><stop offset="1" stop-color="#5E8A34"/></radialGradient>
    <linearGradient id="ilGatoBib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E9E7EE"/></linearGradient></defs>
  <ellipse cx="110" cy="225" rx="58" ry="6" fill="#2B1B12" opacity=".12"/>
  <g class="il-cauda" style="transform-origin:150px 214px"><path d="M146 216c28 6 50-8 52-32 1-14-8-24-18-20 7 3 9 10 7 17-4 15-20 21-41 19z" fill="url(#ilGatoPelo)" stroke="#6E7485" stroke-opacity=".25" stroke-width="1.2"/>
    <g stroke="#6E7485" stroke-width="3" stroke-linecap="round" opacity=".55"><path d="M168 208l4 8"/><path d="M182 198l6 6"/><path d="M190 182l7 2"/></g></g>
  <path d="M68 222c-6-44 10-88 42-94 32 6 48 50 42 94z" fill="url(#ilGatoPelo)" stroke="#6E7485" stroke-opacity=".25" stroke-width="1.2"/>
  <g stroke="#6E7485" stroke-width="3" stroke-linecap="round" fill="none" opacity=".45"><path d="M74 170c6 2 10 6 12 12"/><path d="M72 188c6 2 10 6 12 12"/><path d="M146 170c-6 2-10 6-12 12"/><path d="M148 188c-6 2-10 6-12 12"/></g>
  <path d="M92 222c-3-30 5-58 18-66 13 8 21 36 18 66z" fill="url(#ilGatoBib)"/>
  <path d="M80 224c-2-20 2-38 9-46 7 4 12 20 12 46z" fill="url(#ilGatoPelo)"/><path d="M140 224c2-20-2-38-9-46-7 4-12 20-12 46z" fill="url(#ilGatoPelo)"/>
  <ellipse cx="90" cy="222" rx="12" ry="6" fill="#F7F6F9"/><ellipse cx="130" cy="222" rx="12" ry="6" fill="#F7F6F9"/>
  <g class="il-cabeca-gato" style="transform-origin:110px 120px">
    <path d="M60 74c-6-20-6-42-2-52 2-4 6-4 10-2l26 22z" fill="url(#ilGatoCab)"/><path d="M160 74c6-20 6-42 2-52-2-4-6-4-10-2l-26 22z" fill="url(#ilGatoCab)"/>
    <path d="M66 58c-2-10-2-22 2-28l18 16z" fill="#F4B9C6" opacity=".85"/><path d="M154 58c2-10 2-22-2-28l-18 16z" fill="#F4B9C6" opacity=".85"/>
    <path d="M110 38c34 0 56 22 56 52 0 30-24 46-56 46s-56-16-56-46c0-30 22-52 56-52z" fill="url(#ilGatoCab)" stroke="#6E7485" stroke-opacity=".22" stroke-width="1.2"/>
    <g stroke="#6E7485" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".55"><path d="M110 42v14"/><path d="M100 44c0 6 2 10 4 12"/><path d="M120 44c0 6-2 10-4 12"/><path d="M60 92c6 0 10 2 14 4"/><path d="M62 102c6 0 10 1 13 3"/><path d="M160 92c-6 0-10 2-14 4"/><path d="M158 102c-6 0-10 1-13 3"/></g>
    <path d="M110 92c14 0 26 8 26 20s-12 20-26 20-26-8-26-20 12-20 26-20z" fill="#F7F6F9"/>
    <g class="il-olhos-gato" style="transform-origin:110px 82px">
      <path d="M78 82c4-8 18-10 24 0-6 9-20 9-24 0z" fill="url(#ilGatoOlho)" stroke="#3A3F4A" stroke-width="1.6" stroke-linejoin="round"/><path d="M118 82c6-10 20-8 24 0-4 9-18 9-24 0z" fill="url(#ilGatoOlho)" stroke="#3A3F4A" stroke-width="1.6" stroke-linejoin="round"/>
      <ellipse cx="90" cy="82" rx="2.2" ry="6" fill="#141618"/><ellipse cx="130" cy="82" rx="2.2" ry="6" fill="#141618"/><circle cx="92.5" cy="79" r="1.8" fill="#fff"/><circle cx="132.5" cy="79" r="1.8" fill="#fff"/></g>
    <path d="M104 101c0-2 12-2 12 0 0 3-4 6-6 6s-6-3-6-6z" fill="#E98CA0"/>
    <path d="M110 107v3M110 110c-2 5-8 6-11 3M110 110c2 5 8 6 11 3" fill="none" stroke="#6B6470" stroke-width="1.8" stroke-linecap="round"/>
    <g stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" opacity=".95"><path d="M84 104l-30-5M84 109l-30 3M85 114l-26 9M136 104l30-5M136 109l30 3M135 114l26 9"/></g>
    <circle cx="80" cy="108" r="6" fill="#F4A3B4" opacity=".22"/><circle cx="140" cy="108" r="6" fill="#F4A3B4" opacity=".22"/>
  </g>
</svg>`;
  const PATA = `<svg class="il-pata" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="16" rx="5" ry="4.2"/><circle cx="5.6" cy="10.2" r="2.2"/><circle cx="9.6" cy="6.4" r="2.2"/><circle cx="14.4" cy="6.4" r="2.2"/><circle cx="18.4" cy="10.2" r="2.2"/></svg>`;
  const CSS = `
  .il{ display:block; width:100%; height:auto; overflow:visible; }
  .il-rabo{ animation: ilAbana 1.1s ease-in-out infinite; }
  .il-cauda{ animation: ilCauda 3.6s ease-in-out infinite; }
  .il-olhos-gato{ animation: ilPisca 5s infinite; }
  .il-olhos{ animation: ilPiscaCao 6.5s infinite; transform-origin:110px 72px; }
  .il-cabeca{ animation: ilInclina 7s ease-in-out infinite; }
  .il-lingua{ animation: ilLingua 1.6s ease-in-out infinite; transform-origin:110px 113px; }
  @keyframes ilAbana{ 0%,100%{ transform:rotate(-10deg) } 50%{ transform:rotate(16deg) } }
  @keyframes ilCauda{ 0%,100%{ transform:rotate(0) } 50%{ transform:rotate(-9deg) } }
  @keyframes ilPisca{ 0%,46%,52%,100%{ transform:scaleY(1) } 49%{ transform:scaleY(.08) } }
  @keyframes ilPiscaCao{ 0%,70%,74%,100%{ transform:scaleY(1) } 72%{ transform:scaleY(.1) } }
  @keyframes ilInclina{ 0%,60%,100%{ transform:rotate(0) } 70%,85%{ transform:rotate(-7deg) } }
  @keyframes ilLingua{ 0%,100%{ transform:scaleY(1) } 50%{ transform:scaleY(1.25) } }
  .il-pata{ fill:currentColor; width:1em; height:1em; }
  @media (prefers-reduced-motion: reduce){ .il-rabo,.il-cauda,.il-olhos,.il-olhos-gato,.il-cabeca,.il-lingua{ animation:none; } }`;
  if (typeof document !== 'undefined' && !document.getElementById('il-css')) { const s = document.createElement('style'); s.id = 'il-css'; s.textContent = CSS; document.head.appendChild(s); }
  window.Ilustra = { cao: CAO, gato: GATO, pata: PATA };
})();
