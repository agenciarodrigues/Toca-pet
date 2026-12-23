// Abertura do aplicativo: um cão e um gato se encontram num fim de tarde, ele late, ela mia, nasce um coração.
// Aparece na hora (antes do resto carregar), dura ~2,5 s, some sozinha e um toque pula. Uma vez por abertura do app.
// Desligar: Configurações › Aparência do painel › Abertura animada.
(function () {
  'use strict';
  var ls = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var ss = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };
  window.Abertura = { ativa: false, fim: function () {} };
  if (ls('pet_adm_abertura') === '0' || ss('pet_abertura_vista')) return;
  ss('pet_abertura_vista', '1');
  var parado = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nome = ls('pet_marca_nome') || 'Pet Admin';
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var css = [
    '#abertura{position:fixed;inset:0;z-index:99999;overflow:hidden;background:#24160E;color:#FFF4E6;font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-tap-highlight-color:transparent;cursor:pointer}',
    '#abertura.sai{opacity:0;transform:scale(1.04);transition:opacity .45s ease,transform .45s ease}',
    '#abertura .ab-mundo{position:absolute;inset:0;opacity:0;animation:abVem .5s ease .05s forwards}',
    '#abertura .ab-ceu{position:absolute;inset:0;background:linear-gradient(180deg,#6F7FB8 0%,#B79BC8 30%,#F2B3A8 56%,#FFD3A1 72%,#FFE9C9 100%)}',
    '#abertura .ab-manha{position:absolute;inset:0;background:linear-gradient(180deg,#8EC3EA 0%,#BFDDF2 34%,#FFE2B8 64%,#FFF1D8 100%);opacity:0;animation:abManha 2.4s ease-in-out .2s forwards}',
    '#abertura .ab-sol{position:absolute;left:50%;top:60%;width:66vmin;height:66vmin;margin:-33vmin 0 0 -33vmin;border-radius:50%;background:radial-gradient(circle,#FFFBEA 0%,#FFE7A6 14%,rgba(255,210,140,.55) 32%,rgba(255,190,130,0) 66%);animation:abSol 2.6s cubic-bezier(.2,.7,.2,1) both}',
    '#abertura .ab-raios{position:absolute;left:50%;top:60%;opacity:0;animation:abVem 1.4s ease .7s forwards,abGira 30s linear infinite;width:180vmax;height:180vmax;margin:-90vmax 0 0 -90vmax;background:repeating-conic-gradient(from 0deg,rgba(255,230,180,.10) 0deg 6deg,rgba(255,230,180,0) 6deg 18deg);-webkit-mask:radial-gradient(circle,#000 0,rgba(0,0,0,.6) 18%,transparent 48%);mask:radial-gradient(circle,#000 0,rgba(0,0,0,.6) 18%,transparent 48%)}#abertura .c1 svg{filter:blur(.7px)}#abertura .c2 svg{filter:blur(.3px)}',
    '@keyframes abGira{to{transform:rotate(360deg)}}',
    '#abertura .ab-estrela{position:absolute;width:3px;height:3px;border-radius:50%;background:#fff;box-shadow:0 0 6px 2px rgba(255,255,255,.7);opacity:0;animation:abPisca 2.2s ease-in-out infinite}',
    '#abertura .ab-nuvem{position:absolute;height:5vmin;border-radius:99px;background:linear-gradient(180deg,rgba(255,214,190,.75),rgba(255,180,150,.35));filter:blur(1px);animation:abNuvem 9s linear infinite}',
    '#abertura .ab-nuvem::before,#abertura .ab-nuvem::after{content:"";position:absolute;bottom:40%;border-radius:50%;background:inherit}',
    '#abertura .ab-nuvem::before{left:18%;width:38%;height:160%}#abertura .ab-nuvem::after{left:46%;width:30%;height:120%}',
    '#abertura .ab-camada{position:absolute;left:-6%;right:-6%;bottom:0;will-change:transform}',
    '#abertura .ab-camada svg{display:block;width:100%;height:100%}',
    '#abertura .c1{height:46%;animation:abCam 2.8s cubic-bezier(.2,.8,.2,1) both;--y:2%;--s:1.06}',
    '#abertura .c2{height:36%;animation:abCam 2.8s cubic-bezier(.2,.8,.2,1) both;--y:5%;--s:1.1}',
    '#abertura .c3{height:27%;animation:abCam 2.8s cubic-bezier(.2,.8,.2,1) both;--y:9%;--s:1.16}',
    '#abertura .c4{height:19%;animation:abCam 2.8s cubic-bezier(.2,.8,.2,1) both;--y:14%;--s:1.22}',
    '#abertura .ab-janela{animation:abJanela 2.4s ease-in-out infinite alternate}',
    '#abertura .ab-vagalume{position:absolute;width:5px;height:5px;border-radius:50%;background:#FFE98A;box-shadow:0 0 10px 4px rgba(255,220,110,.75);opacity:0;animation:abVaga 3s ease-in-out infinite}',
    '#abertura .ab-palco{position:absolute;left:0;right:0;bottom:8%;height:min(44vw,230px)}',
    '#abertura .ab-bicho{position:absolute;bottom:0;width:min(50vw,280px);height:auto;filter:drop-shadow(0 10px 14px rgba(30,10,40,.35))}',
    '#abertura .ab-cao{right:50%;margin-right:-6px;animation:abCaoEntra 1.15s cubic-bezier(.2,.75,.25,1) .25s both}',
    '#abertura .ab-gato{left:50%;margin-left:-4px;width:min(44vw,245px);animation:abGatoEntra 1.15s cubic-bezier(.2,.75,.25,1) .35s both}',
    '#abertura .ab-anda{animation:abBob .26s ease-in-out 4 .3s}',
    '#abertura .ab-sombra{position:absolute;bottom:-8px;height:22px;border-radius:50%;background:radial-gradient(closest-side,rgba(20,10,30,.55),rgba(20,10,30,0));filter:blur(2px)}',
    '#abertura .ab-cao .ab-sombra,#abertura .s-cao{left:10%;width:76%}#abertura .s-gato{left:14%;width:72%}',
    '#abertura .p1,#abertura .p2{transform-box:fill-box}#abertura .p1{transform-origin:50% 8%;animation:abPerna .26s ease-in-out 4 .3s alternate}',
    '#abertura .p2{transform-origin:50% 8%;animation:abPerna .26s ease-in-out 4 .43s alternate-reverse}',
    '#abertura .rabo-cao{transform-origin:36px 48px;animation:abRabo .22s ease-in-out infinite alternate}',
    '#abertura .rabo-gato{transform-origin:104px 58px;animation:abRaboG 1.1s ease-in-out infinite alternate}',
    '#abertura .orelha-cao{transform-origin:100px 22px;animation:abOrelha 1.4s ease-in-out 1.3s 2}',
    '#abertura .boca-cao{transform-origin:122px 49px;transform:scaleY(.2);animation:abLate .5s ease 1.35s 2}',
    '#abertura .cab-gato{transform-origin:50px 50px;animation:abCabeca .9s ease 1.7s both}',
    '#abertura .ab-balao{position:absolute;bottom:calc(8% + min(36vw,190px));padding:8px 14px;border-radius:18px;background:#FFF8EE;color:#2B1B12;font:700 clamp(14px,4vw,19px)/1 Georgia,"Fraunces",serif;box-shadow:0 10px 24px -10px rgba(0,0,0,.6);opacity:0;transform:scale(.3) translateY(10px)}',
    '#abertura .ab-balao::after{content:"";position:absolute;bottom:-7px;width:14px;height:14px;background:inherit;transform:rotate(45deg);border-radius:3px}',
    '#abertura .b-cao{right:calc(50% + min(16vw,90px));animation:abBalao .45s cubic-bezier(.34,1.56,.64,1) 1.3s forwards}#abertura .b-cao::after{right:22px}',
    '#abertura .b-gato{left:calc(50% + min(14vw,80px));animation:abBalao .45s cubic-bezier(.34,1.56,.64,1) 1.65s forwards}#abertura .b-gato::after{left:22px}',
    '#abertura .ab-coracao{position:absolute;left:50%;bottom:calc(8% + min(30vw,160px));width:30px;height:30px;margin-left:-15px;opacity:0;animation:abCoracao 1.1s ease-out 1.95s forwards}',
    '#abertura .ab-coracao svg{width:100%;height:100%;filter:drop-shadow(0 4px 10px rgba(255,90,110,.6))}',
    '#abertura .ab-txt{position:absolute;left:0;right:0;top:12%;text-align:center;opacity:0;animation:abTxt .7s cubic-bezier(.2,.8,.2,1) .5s forwards;padding:0 24px}',
    '#abertura .ab-txt b{display:block;font:700 clamp(34px,9.5vw,58px)/1.02 "Fraunces",Georgia,serif;letter-spacing:-.02em;color:#2B1B12;text-shadow:0 2px 24px rgba(255,255,255,.55)}',
    '#abertura .ab-txt small{display:block;margin-top:8px;font-size:clamp(12px,3.4vw,15px);letter-spacing:.14em;text-transform:uppercase;color:#5A4038;opacity:.85}',
    '#abertura .ab-barra{position:absolute;left:50%;bottom:4.2%;width:min(46vw,220px);height:4px;margin-left:min(-23vw,-110px);border-radius:4px;background:rgba(255,255,255,.35);overflow:hidden}',
    '#abertura .ab-barra i{display:block;height:100%;width:100%;border-radius:4px;background:linear-gradient(90deg,#FFD45C,#FF8A3D);transform-origin:left;transform:scaleX(0);animation:abCarrega 2.3s cubic-bezier(.4,0,.2,1) .1s forwards}',
    '#abertura .ab-pular{position:absolute;right:16px;top:calc(env(safe-area-inset-top,0px) + 14px);padding:7px 12px;border-radius:99px;background:rgba(255,255,255,.35);color:#2B1B12;font-size:13px;border:1px solid rgba(43,27,18,.12);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}',
    '@keyframes abVem{to{opacity:1}}',
    '@keyframes abSol{from{transform:translateY(46%) scale(.8);opacity:.55}to{transform:none;opacity:1}}',
    '@keyframes abManha{to{opacity:1}}',
    '#abertura .ab-ave{position:absolute;width:22px;height:10px;animation:abVoa 3.2s linear .6s both}#abertura .ab-ave path{fill:none;stroke:#5A4A5E;stroke-width:1.6;stroke-linecap:round;animation:abAsa .35s ease-in-out infinite alternate}',
    '@keyframes abVoa{from{transform:translate(-10vw,0);opacity:0}15%{opacity:.8}to{transform:translate(60vw,-6vh);opacity:0}}',
    '@keyframes abAsa{from{d:path("M1 6 Q6 1 11 6 Q16 1 21 6")}to{d:path("M1 3 Q6 8 11 4 Q16 8 21 3")}}',
    '@keyframes abPisca{0%,100%{opacity:0}50%{opacity:.9}}',
    '@keyframes abNuvem{from{transform:translateX(0)}to{transform:translateX(-30vw)}}',
    '@keyframes abCam{from{transform:translateY(var(--y)) scale(var(--s))}to{transform:none}}',
    '@keyframes abJanela{from{opacity:.75}to{opacity:1}}',
    '@keyframes abVaga{0%,100%{opacity:0;transform:translate(0,0)}50%{opacity:1;transform:translate(8px,-14px)}}',
    '@keyframes abCaoEntra{from{transform:translateX(-62vw)}to{transform:none}}',
    '@keyframes abGatoEntra{from{transform:translateX(62vw)}to{transform:none}}',
    '@keyframes abBob{50%{transform:translateY(-3px)}}',
    '@keyframes abPerna{from{transform:rotate(-16deg)}to{transform:rotate(16deg)}}',
    '@keyframes abRabo{from{transform:rotate(-12deg)}to{transform:rotate(16deg)}}',
    '@keyframes abRaboG{from{transform:rotate(-6deg)}to{transform:rotate(8deg)}}',
    '@keyframes abOrelha{0%,100%{transform:none}30%{transform:rotate(-14deg)}60%{transform:rotate(6deg)}}',
    '@keyframes abLate{0%,100%{transform:scaleY(.2)}35%{transform:scaleY(1.1)}}',
    '@keyframes abCabeca{0%{transform:none}40%{transform:rotate(-8deg) translateY(-2px)}100%{transform:rotate(-4deg)}}',
    '@keyframes abBalao{to{opacity:1;transform:none}}',
    '@keyframes abCoracao{0%{opacity:0;transform:scale(.2)}35%{opacity:1;transform:scale(1.25) translateY(-8px)}100%{opacity:1;transform:scale(1) translateY(-34px)}}',
    '@keyframes abTxt{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}',
    '@keyframes abCarrega{to{transform:scaleX(1)}}',
    '@media (prefers-reduced-motion:reduce){#abertura *{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}}'
  ].join('');

  // paisagem em camadas (longe → perto): montanhas, morro com a toquinha iluminada, campo e grama
  var camadas =
    '<div class="ab-camada c1"><svg viewBox="0 0 400 200" preserveAspectRatio="none"><defs><linearGradient id="abM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ADB0D2"/><stop offset="1" stop-color="#8E93BC"/></linearGradient></defs><path d="M0 120 L40 70 L80 104 L130 46 L180 98 L230 58 L280 102 L330 52 L370 90 L400 70 L400 200 L0 200Z" fill="url(#abM)" opacity=".8"/><path d="M130 46 L142 60 L134 58 L126 64Z M330 52 L341 66 L333 63 L324 68Z" fill="#E9D7F0" opacity=".7"/></svg></div>' +
    '<div class="ab-camada c2"><svg viewBox="0 0 400 200" preserveAspectRatio="none"><defs><linearGradient id="abH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86AE7A"/><stop offset="1" stop-color="#5E8A5E"/></linearGradient></defs><path d="M0 110 C60 70 120 80 180 100 C240 120 300 64 400 90 L400 200 L0 200Z" fill="url(#abH)"/>' +
      '<g transform="translate(286 66)"><path d="M0 26 L18 10 L36 26 L36 46 L0 46Z" fill="#3A2A2E"/><path d="M-4 28 L18 7 L40 28" fill="none" stroke="#2A1D22" stroke-width="5" stroke-linejoin="round"/><rect class="ab-janela" x="12" y="28" width="12" height="10" rx="2" fill="#FFD45C"/><circle cx="18" cy="33" r="16" fill="#FFD45C" opacity=".18"/></g>' +
      '<g fill="#3B5A43"><path d="M60 92 l8 -24 l8 24z"/><path d="M74 96 l7 -20 l7 20z"/><path d="M220 104 l9 -26 l9 26z"/></g></svg></div>' +
    '<div class="ab-camada c3"><svg viewBox="0 0 400 200" preserveAspectRatio="none"><defs><linearGradient id="abC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5B8A57"/><stop offset="1" stop-color="#3C6440"/></linearGradient></defs><path d="M0 70 C80 40 160 60 220 52 C290 44 340 60 400 48 L400 200 L0 200Z" fill="url(#abC)"/></svg></div>' +
    '<div class="ab-camada c4"><svg viewBox="0 0 400 200" preserveAspectRatio="none"><defs><linearGradient id="abG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4F7E4A"/><stop offset="1" stop-color="#2E4F32"/></linearGradient></defs><path d="M0 40 C100 26 300 26 400 40 L400 200 L0 200Z" fill="url(#abG)"/>' +
      '<g stroke="#79A86A" stroke-width="2" stroke-linecap="round" opacity=".7"><path d="M30 44 l-3 -12 M34 44 l2 -14 M38 44 l5 -10"/><path d="M350 44 l-3 -12 M354 44 l2 -14 M358 44 l5 -10"/><path d="M120 36 l-2 -9 M124 36 l2 -11"/><path d="M270 36 l-2 -9 M274 36 l2 -11"/></g>' +
      '<g><circle cx="60" cy="52" r="3" fill="#FF9DB0"/><circle cx="330" cy="56" r="3" fill="#FFE07A"/><circle cx="96" cy="60" r="2.5" fill="#FFF"/></g></svg></div>';

  // cão (filhote caramelo) de perfil, olhando para a direita: pelo com luz de cima, orelha caída, coleira fina
  var cao = '<svg class="ab-bicho ab-cao" viewBox="0 0 140 100" aria-hidden="true"><defs>' +
    '<radialGradient id="abCaoC" cx=".4" cy=".25" r=".85"><stop offset="0" stop-color="#F9D39A"/><stop offset=".55" stop-color="#E7A55C"/><stop offset="1" stop-color="#BF7432"/></radialGradient>' +
    '<linearGradient id="abCaoO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B86F30"/><stop offset="1" stop-color="#874A1C"/></linearGradient>' +
    '<radialGradient id="abCaoF" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#FFF4E2"/><stop offset="1" stop-color="#EFCFA0"/></radialGradient>' +
    '<radialGradient id="abCaoE" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#7A4A22"/><stop offset="1" stop-color="#1C0F06"/></radialGradient></defs>' +
    '<g class="ab-anda"><path class="rabo-cao" d="M36 50 C24 47 16 38 16 26 C16 20 22 20 23 25 C25 35 31 41 39 44 Z" fill="url(#abCaoC)"/>' +
    '<g fill="#B5692C"><path class="p2" d="M42 62 C40 74 40 84 41 92 L49 92 C48 84 49 74 51 64Z"/><path class="p2" d="M86 64 C85 74 85 84 86 92 L94 92 C93 84 94 74 95 66Z"/></g>' +
    '<path d="M34 56 C33 43 48 38 66 38 C82 38 96 40 101 49 C105 57 102 68 94 72 C80 78 54 78 43 74 C37 71 34 64 34 56Z" fill="url(#abCaoC)"/>' +
    '<path d="M60 72 C70 76 84 75 92 71" stroke="#FCE3C4" stroke-width="5" stroke-linecap="round" fill="none" opacity=".8"/>' +
    '<g stroke="#C98039" stroke-width="1.3" stroke-linecap="round" opacity=".55" fill="none"><path d="M48 46 c4 -2 8 -2 11 0"/><path d="M62 44 c4 -2 8 -2 11 0"/><path d="M44 60 c3 2 6 2 9 1"/></g>' +
    '<g fill="url(#abCaoC)"><path class="p1" d="M50 64 C48 74 48 84 49 92 L57 92 C56 84 57 74 59 66Z"/><path class="p1" d="M94 64 C93 74 93 84 94 92 L102 92 C101 84 102 74 103 66Z"/></g>' +
    '<g fill="#F6CB8C"><ellipse cx="53" cy="93" rx="6" ry="2.6"/><ellipse cx="98" cy="93" rx="6" ry="2.6"/></g>' +
    '<path d="M90 52 C99 56 101 66 95 71 C91 69 89 61 90 54Z" fill="url(#abCaoF)"/>' +
    '<path d="M93 41 C96 47 97 52 96 57" stroke="#7A2E2A" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="97" cy="58" r="2.3" fill="#E9C35C"/>' +
    '<circle cx="106" cy="36" r="17.5" fill="url(#abCaoC)"/><ellipse cx="104" cy="25" rx="9" ry="4" fill="#fff" opacity=".16"/>' +
    '<path d="M110 35 C122 32 134 36 135 43 C136 50 127 54 117 53 C110 52 107 44 110 35Z" fill="url(#abCaoF)"/>' +
    '<path class="boca-cao" d="M114 49 q9 7 17 0 q-3 8 -8 8 q-6 0 -9 -8z" fill="#6E2430"/><path class="boca-cao" d="M118 52 q4 4 8 0 q-1 5 -4 5 q-3 0 -4 -5z" fill="#F27A8C"/>' +
    '<path d="M119 49 q6 2 12 -1" stroke="#6B4228" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="133.5" cy="40.5" rx="4.4" ry="3.4" fill="#1C120E"/><ellipse cx="132.3" cy="39.4" rx="1.5" ry=".9" fill="#fff" opacity=".5"/>' +
    '<path d="M106 27 c3 -2 7 -2 10 0" stroke="#B9702F" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>' +
    '<circle cx="112" cy="32" r="3.7" fill="url(#abCaoE)"/><circle cx="112" cy="32.4" r="1.8" fill="#0E0703"/><circle cx="113.3" cy="30.8" r="1.2" fill="#fff"/>' +
    '<circle cx="113" cy="44" r="3.4" fill="#F59C88" opacity=".25"/>' +
    '<path class="orelha-cao" d="M100 20 C91 21 87 32 89 45 C90 52 96 53 98 47 C100 40 102 31 104 24Z" fill="url(#abCaoO)"/></g></svg>';
  // gata tigrada prateada de perfil, olhando para a esquerda: listras finas, peito e patinhas brancas, olhos verdes
  var gato = '<svg class="ab-bicho ab-gato" viewBox="0 0 140 100" aria-hidden="true"><defs>' +
    '<radialGradient id="abGatoC" cx=".42" cy=".28" r=".85"><stop offset="0" stop-color="#EEF0F4"/><stop offset=".55" stop-color="#BFC4CF"/><stop offset="1" stop-color="#868D9E"/></radialGradient>' +
    '<radialGradient id="abGatoE" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#E4EFA0"/><stop offset=".6" stop-color="#A8C95A"/><stop offset="1" stop-color="#5E8A34"/></radialGradient></defs>' +
    '<g class="ab-anda"><g class="rabo-gato"><path d="M104 58 C120 54 126 38 120 26 C117 19 122 13 128 16" fill="none" stroke="#A9AEBB" stroke-width="7" stroke-linecap="round"/><path d="M104 58 C120 54 126 38 120 26 C117 19 122 13 128 16" fill="none" stroke="#6E7485" stroke-width="7" stroke-linecap="round" stroke-dasharray="3 7" opacity=".6"/></g>' +
    '<g fill="#959CAC"><path class="p2" d="M52 64 C51 74 51 84 52 92 L59 92 C58 84 59 74 60 66Z"/><path class="p2" d="M94 64 C93 74 93 84 94 92 L101 92 C100 84 101 74 102 66Z"/></g>' +
    '<path d="M48 58 C48 47 60 42 78 42 C94 42 106 46 108 55 C110 65 100 72 84 72 C68 73 54 70 50 64Z" fill="url(#abGatoC)"/>' +
    '<g stroke="#6E7485" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".5"><path d="M70 44 c-2 6 -2 10 0 14"/><path d="M80 44 c-2 6 -2 10 0 14"/><path d="M90 45 c-2 6 -2 10 0 13"/><path d="M100 48 c-2 5 -2 8 0 11"/></g>' +
    '<path d="M56 66 C66 72 80 72 90 70" stroke="#F7F6F9" stroke-width="5" stroke-linecap="round" fill="none" opacity=".9"/>' +
    '<g fill="url(#abGatoC)"><path class="p1" d="M60 64 C59 74 59 84 60 92 L67 92 C66 84 67 74 68 66Z"/><path class="p1" d="M100 64 C99 74 99 84 100 92 L107 92 C106 84 107 74 108 66Z"/></g>' +
    '<g fill="#F7F6F9"><ellipse cx="63" cy="93" rx="5.5" ry="2.4"/><ellipse cx="104" cy="93" rx="5.5" ry="2.4"/></g>' +
    '<g class="cab-gato"><path d="M32 33 C29 24 29 14 31 9 C32 7 34 7 36 8 L46 22Z" fill="url(#abGatoC)"/><path d="M33 26 C32 20 32 15 34 12 L41 21Z" fill="#F4B9C6"/>' +
    '<path d="M48 25 C52 17 58 10 62 9 C64 9 65 11 64 13 L60 30Z" fill="url(#abGatoC)"/>' +
    '<path d="M50 60 C46 52 44 46 46 40 C54 44 58 52 56 60Z" fill="#F7F6F9"/>' +
    '<circle cx="46" cy="40" r="16.5" fill="url(#abGatoC)"/>' +
    '<g stroke="#6E7485" stroke-width="1.8" stroke-linecap="round" fill="none" opacity=".55"><path d="M48 25 v6"/><path d="M53 27 c-1 3 -1 5 0 7"/><path d="M58 38 c3 1 5 2 7 4"/><path d="M58 44 c3 0 5 1 6 3"/></g>' +
    '<path d="M38 44 C30 44 27 49 29 53 C32 57 40 56 44 52Z" fill="#F7F6F9"/>' +
    '<path d="M33 37 c3 -5 11 -6 13 0 c-3 5 -10 5 -13 0z" fill="url(#abGatoE)" stroke="#3A3F4A" stroke-width="1.1"/><ellipse cx="39" cy="37" rx="1.1" ry="3.4" fill="#141618"/><circle cx="40.3" cy="35.6" r=".9" fill="#fff"/>' +
    '<path d="M28 46 l3.4 -1.6 l.6 3.4z" fill="#E98CA0"/><path d="M30 49 q2.5 2.5 5 0" stroke="#6B6470" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
    '<g stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".95"><path d="M31 47 l-15 -3"/><path d="M31 49 l-15 1"/><path d="M32 51 l-13 4"/></g>' +
    '<circle cx="45" cy="48" r="3" fill="#F4A3B4" opacity=".3"/></g></g></svg>';
  var coracao = '<div class="ab-coracao"><svg viewBox="0 0 24 24"><defs><linearGradient id="abCo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9DB0"/><stop offset="1" stop-color="#FF4D6D"/></linearGradient></defs><path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z" fill="url(#abCo)"/><path d="M8 7.5a2.3 2.3 0 0 0-2 2" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".7"/></svg></div>';

  var estrelas = '', vaga = '', i;
  for (i = 0; i < 0; i++) estrelas += '<i class="ab-estrela" style="left:' + ((i * 37) % 100) + '%;top:' + (3 + (i * 13) % 30) + '%;animation-delay:' + ((i % 5) * 0.4) + 's"></i>';
  for (i = 0; i < 0; i++) vaga += '<i class="ab-vagalume" style="left:' + (8 + i * 13) + '%;bottom:' + (14 + (i % 3) * 7) + '%;animation-delay:' + (0.6 + i * 0.35) + 's"></i>';

  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var el = document.createElement('div'); el.id = 'abertura'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Abrindo ' + nome);
  el.innerHTML = '<div class="ab-mundo"><div class="ab-ceu"></div><div class="ab-manha"></div><div class="ab-raios"></div><div class="ab-sol"></div><svg class="ab-ave" style="left:18%;top:24%" viewBox="0 0 22 10"><path d="M1 6 Q6 1 11 6 Q16 1 21 6"/></svg><svg class="ab-ave" style="left:10%;top:28%;transform:scale(.8);animation-delay:.8s" viewBox="0 0 22 10"><path d="M1 6 Q6 1 11 6 Q16 1 21 6"/></svg>' + estrelas +
    '<div class="ab-nuvem" style="left:64%;top:33%;width:22vmin"></div><div class="ab-nuvem" style="left:8%;top:30%;width:18vmin;animation-duration:12s"></div>' + camadas + vaga +
    '<div class="ab-palco"><div class="ab-sombra s-cao" style="right:50%;width:min(38vw,210px);margin-right:14px"></div><div class="ab-sombra s-gato" style="left:50%;width:min(34vw,185px);margin-left:18px"></div>' + cao + gato + '</div>' +
    '<div class="ab-balao b-cao">Au au!</div><div class="ab-balao b-gato">Miau!</div>' + coracao +
    '<div class="ab-txt"><b>' + esc(nome) + '</b><small>Painel da pet sitter</small></div><div class="ab-barra"><i></i></div><span class="ab-pular">Toque para pular</span></div>';
  document.documentElement.appendChild(el);   // fora do body: o painel redesenha o body e não apaga a abertura
  window.Abertura.ativa = true;

  var t0 = Date.now(), min = parado ? 700 : 2550, pronto = document.readyState === 'complete', foi = false;
  function sair() { if (foi) return; foi = true; el.classList.add('sai'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); if (st.parentNode) st.parentNode.removeChild(st); window.Abertura.ativa = false; }, 480); }
  function talvez() { if (pronto && Date.now() - t0 >= min) sair(); }
  window.addEventListener('load', function () { pronto = true; talvez(); });
  setTimeout(talvez, min); setTimeout(sair, 7000);   // nunca segura mais que 7 s
  el.addEventListener('click', sair);
  window.Abertura.fim = sair;
})();
