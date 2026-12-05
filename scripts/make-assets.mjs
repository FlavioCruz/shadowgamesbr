// Gera as imagens do site com o Playwright:
//   public/og/*.png   -> imagens Open Graph 1200×630 (desenhadas a partir de um HTML/SVG)
//   public/img/*.jpg  -> miniaturas dos cartões da página inicial (capturas reais dos jogos)
//
// Uso: em um terminal rode `npm run build && npm run preview`; em outro, `npm run assets`.
// Para gerar só as imagens OG (sem precisar do preview): `npm run assets -- --og`.
// Só um jogo: `npm run assets -- patrulha-do-canion` (o site e os outros ficam como estão).
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { DESIGNS, designToSvg } from '../src/shared/arcade/designs.js';

const URL = (process.env.PREVIEW_URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const args = process.argv.slice(2);
const onlyOg = args.includes('--og');
const only = args.filter((a) => !a.startsWith('--'));
const wanted = (file) => !only.length || only.includes(file);
mkdirSync('public/og', { recursive: true });
mkdirSync('public/img', { recursive: true });

const snowman = readFileSync('public/favicon.svg', 'utf8');

/* tema "neve" (site e Continente) ou "espaço" (jogos de arcade, com as naves desenhadas no lado direito) */
const THEMES = {
  snow: {
    font: 'Fredoka',
    background: 'radial-gradient(900px 480px at 78% -10%,#2b4d8f 0,transparent 70%),#13203b',
    accent: '#9fd3ff',
    decor: '<div class="hill"></div><div class="hill b"></div><div class="scarf"></div>',
  },
  forest: {
    font: 'Fredoka',
    background: 'radial-gradient(900px 480px at 78% -10%,#5aa7e8 0,transparent 70%),#2f5d3a',
    accent: '#e8c58f',
    decor: '<div class="hill green"></div><div class="hill green b"></div>',
  },
  moon: {
    font: 'Fredoka',
    background: 'radial-gradient(900px 480px at 78% -10%,#4a3a5e 0,transparent 70%),#120f1f',
    accent: '#f0a35e',
    decor: '<div class="hill moon"></div><div class="hill moon b"></div>',
  },
  brigade: {
    font: "'Chakra Petch'",
    background: 'radial-gradient(900px 480px at 78% -10%,#2a3b6e 0,transparent 70%),linear-gradient(#0b1020,#151c38)',
    accent: '#ffb03a',
    decor: '<div class="city"></div><div class="ground"></div>',
  },
  arcane: {
    font: 'Cinzel',
    background: 'radial-gradient(900px 480px at 78% -10%,#5a3a8a 0,transparent 70%),linear-gradient(#140f1f,#241a38)',
    accent: '#e8c26a',
    decor: '<div class="hill green"></div><div class="hill green b"></div>',
  },
  fort: {
    font: "'Alegreya SC'",
    background: 'radial-gradient(900px 480px at 78% -10%,#f0a24a 0,transparent 65%),linear-gradient(#2a2440,#141519)',
    accent: '#f0b24a',
    decor: '<div class="hill green"></div><div class="hill green b"></div>',
  },
  sea: {
    font: "'Pirata One'",
    background: 'radial-gradient(900px 480px at 78% -10%,#f0c070 0,transparent 60%),linear-gradient(#1d4a6e,#0c1a26)',
    accent: '#e8c26a',
    decor: '<div class="hill sea"></div>',
  },
  demo: {
    font: "'Bebas Neue'",
    background: 'radial-gradient(900px 480px at 78% -10%,#ffcf2e 0,transparent 55%),linear-gradient(#3a4250,#1b1d22)',
    accent: '#ffcf2e',
    decor: '<div class="hill green"></div><div class="hill green b"></div>',
  },
  rally: {
    font: "'Russo One'",
    background: 'radial-gradient(900px 480px at 78% -10%,#ffb04a 0,transparent 55%),linear-gradient(#5a6e8a,#2a2016)',
    accent: '#ff8a2a',
    decor: '<div class="hill rally"></div><div class="hill green b"></div>',
  },
  wreck: {
    font: "'Bebas Neue'",
    background: 'radial-gradient(900px 480px at 78% -10%,#ff9a3a 0,transparent 55%),linear-gradient(#26324a,#14161c)',
    accent: '#ffcf2e',
    decor: '<div class="hill rubble"></div><div class="hill rubble b"></div>',
  },
  porto: {
    font: "'Alegreya SC'",
    background: 'radial-gradient(900px 480px at 78% -10%,#f2a35a 0,transparent 60%),linear-gradient(#2c3c5e,#121826)',
    accent: '#f2c06a',
    decor: '<div class="hill douro"></div><div class="tiles"></div>',
  },
  rio: {
    font: "'Alegreya SC'",
    background: 'radial-gradient(900px 480px at 78% -10%,#ffb35a 0,transparent 60%),linear-gradient(#1f6a7a,#0f2a2a)',
    accent: '#ffd34a',
    decor: '<div class="hill green b"></div>',
  },
  space: {
    font: "'Press Start 2P'",
    background: 'radial-gradient(800px 500px at 80% 110%,#2a1660 0,transparent 70%),radial-gradient(700px 420px at 10% -20%,#0d2a52 0,transparent 70%),#04030b',
    accent: '#ff3d8b',
    decor: '<div class="grid"></div>',
  },
};

const ogHtml = ({ title, accent, subtitle, tag, size = 92, joined = false, theme = 'snow', art = snowman }) => {
  const t = THEMES[theme];
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Press+Start+2P&family=Chakra+Petch:wght@700&family=Cinzel:wght@900&family=Alegreya+SC:wght@800&family=Pirata+One&family=Bebas+Neue&family=Russo+One&family=Nunito:wght@600;800&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box}
  body{margin:0;width:1200px;height:630px;overflow:hidden;font-family:Nunito,sans-serif;color:#eef4ff;background:${t.background};position:relative}
  .hill{position:absolute;left:-80px;right:-80px;bottom:-330px;height:420px;border-radius:50%;background:#eef5ff}
  .hill.b{left:520px;bottom:-350px;background:#d8e8fb}
  .hill.green{background:#4b8c45}
  .hill.green.b{background:#3f7f3c}
  .hill.sea{background:#1f5a86;bottom:-360px}
  .hill.rally{background:#8a6a42}
  .hill.rubble{background:#6d655c}
  .hill.rubble.b{background:#80776b}
  .hill.moon{background:#6b5f66}
  .hill.moon.b{background:#594e57}
  .hill.douro{background:#1d4766;bottom:-350px}
  .tiles{position:absolute;left:0;right:0;bottom:0;height:9px;background:repeating-linear-gradient(90deg,#2c5fa8 0 18px,#eef4ff 18px 36px)}
  .grid{position:absolute;left:0;right:0;bottom:0;height:190px;background:linear-gradient(transparent,rgba(95,242,255,.12)),repeating-linear-gradient(90deg,rgba(95,242,255,.18) 0 2px,transparent 2px 60px);transform:perspective(300px) rotateX(55deg);transform-origin:bottom}
  .flake{position:absolute;border-radius:50%;background:#fff}
  .city{position:absolute;left:0;right:0;bottom:70px;height:170px;background:repeating-linear-gradient(90deg,#1a2348 0 70px,transparent 70px 84px,#1e2a55 84px 150px,transparent 150px 170px);opacity:.9}
  .ground{position:absolute;left:0;right:0;bottom:0;height:70px;background:#3a3f55;border-top:5px solid #ffb03a}
  .txt{position:absolute;left:84px;top:120px;width:680px}
  .tag{display:inline-block;font:600 ${theme === 'space' ? 18 : 28}px ${t.font};color:${t.accent};border:3px solid ${t.accent};border-radius:14px;padding:${theme === 'space' ? '10px 16px' : '2px 16px'};margin-bottom:22px}
  h1{margin:0;font:700 ${size}px/1.2 ${t.font};letter-spacing:1px;white-space:nowrap;color:${theme === 'space' ? '#5ff2ff' : '#eef4ff'}}
  h1 span{color:${t.accent}}
  p{margin:22px 0 0;font-size:32px;font-weight:600;color:#c9d6ee;line-height:1.3}
  .man{position:absolute;right:80px;top:130px;width:280px;height:280px;${theme === 'space' ? '' : 'filter:drop-shadow(0 18px 30px #0008)'}}
  .man svg{width:100%;height:100%}
  .scarf{position:absolute;left:84px;bottom:58px;width:120px;height:14px;border-radius:7px;background:#e5483d}
</style></head><body>
  ${Array.from({ length: 46 }, (_, i) => {
    const s = 3 + ((i * 37) % 9), x = (i * 263) % 1200, y = (i * 151) % 470;
    if (theme === 'forest' || theme === 'porto' || theme === 'rio' || (x < 800 && y > 80 && y < 400)) return ''; // floresta sem flocos; nada atrás do texto
    const star = theme === 'space' || theme === 'moon' ? Math.max(2, s / 3) : s;
    return `<i class="flake" style="left:${x}px;top:${y}px;width:${star}px;height:${star}px;opacity:${0.35 + ((i * 17) % 50) / 100}"></i>`;
  }).join('')}
  ${t.decor}
  <div class="txt">${tag ? `<span class="tag">${tag}</span>` : ''}<h1>${title}${joined ? '' : ' '}<span>${accent}</span></h1><p>${subtitle}</p></div>
  <div class="man">${art}</div>
</body></html>`;
};

/** Pinheiro de desenho com um palito gigante na frente (Lasca a Lasca). */
const OUTLINE = 'stroke="#1b2540" stroke-width="4" stroke-linejoin="round"';
const pineAndToothpick = `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <rect x="124" y="196" width="22" height="58" fill="#6b4428" ${OUTLINE}/>
  <polygon points="135,150 222,222 48,222" fill="#3a8a5a" ${OUTLINE}/>
  <polygon points="135,98 206,170 64,170" fill="#2f7a4f" ${OUTLINE}/>
  <polygon points="135,46 188,118 82,118" fill="#3a8a5a" ${OUTLINE}/>
  <g transform="rotate(-18 140 236)">
    <rect x="34" y="228" width="212" height="16" rx="3" fill="#f0d9a8" ${OUTLINE}/>
    <polygon points="34,228 8,236 34,244" fill="#f0d9a8" ${OUTLINE}/>
    <polygon points="246,228 272,236 246,244" fill="#f0d9a8" ${OUTLINE}/>
  </g>
</svg>`;

/** Rocha rachando no laser, com fragmentos de minério (Fratura). */
const crackingRock = `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <polygon points="58,232 40,172 80,108 150,88 216,116 244,178 222,234" fill="#c9a26b" ${OUTLINE}/>
  <polygon points="80,108 150,88 142,146 92,158" fill="#dcb886"/>
  <polygon points="150,88 216,116 196,160 142,146" fill="#b58d5a"/>
  <polygon points="58,232 40,172 92,158 120,232" fill="#a88552"/>
  <circle cx="146" cy="150" r="26" fill="#ff7a2a" opacity=".55"/>
  <circle cx="146" cy="150" r="12" fill="#fff2c8"/>
  <polyline points="150,88 140,128 160,166 142,206 150,234" fill="none" stroke="#fff2c8" stroke-width="7" stroke-linejoin="round"/>
  <polyline points="160,166 206,186" fill="none" stroke="#fff2c8" stroke-width="5"/>
  <line x1="300" y1="300" x2="150" y2="154" stroke="#ff9a4a" stroke-width="16" opacity=".55"/>
  <line x1="300" y1="300" x2="150" y2="154" stroke="#fff6e0" stroke-width="5"/>
  <polygon points="28,120 44,104 58,118 44,134" fill="#5ff2ff" ${OUTLINE}/>
  <polygon points="236,64 254,54 262,74 244,82" fill="#ffc83a" ${OUTLINE}/>
  <polygon points="22,236 34,224 46,238 32,248" fill="#e07a38" ${OUTLINE}/>
</svg>`;

/** Soldado da Brigada mirando, com um Xarn e os tiros (Brigada Sombra). */
const shadowSoldier = `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <g transform="translate(96 250)">
    <path d="M-10 -70 L-26 0 M10 -70 L22 0" stroke="#a35a1c" stroke-width="16" stroke-linecap="round"/>
    <rect x="-26" y="-130" width="52" height="64" rx="12" fill="#d9822b" ${OUTLINE}/>
    <rect x="-26" y="-82" width="52" height="9" fill="#262a36"/>
    <rect x="-46" y="-128" width="22" height="46" rx="6" fill="#262a36" ${OUTLINE}/>
    <circle cx="0" cy="-150" r="24" fill="#262a36" ${OUTLINE}/>
    <rect x="2" y="-160" width="22" height="13" rx="6" fill="#9fe6ff"/>
    <g transform="translate(0 -110) rotate(-12)">
      <rect x="-12" y="-9" width="120" height="18" rx="5" fill="#2b2f3a" ${OUTLINE}/>
      <rect x="40" y="-5" width="40" height="5" fill="#ffd27a"/>
      <path d="M-8 4 L60 8" stroke="#d9822b" stroke-width="14" stroke-linecap="round"/>
    </g>
  </g>
  <line x1="215" y1="112" x2="275" y2="99" stroke="#ffe08a" stroke-width="6" stroke-linecap="round"/>
  <line x1="236" y1="70" x2="276" y2="62" stroke="#ffe08a" stroke-width="5" stroke-linecap="round" opacity=".7"/>
  <g transform="translate(250 196)">
    <circle cx="0" cy="0" r="22" fill="#3d2758" ${OUTLINE}/>
    <ellipse cx="0" cy="0" rx="34" ry="9" fill="none" stroke="#ff5adc" stroke-width="4"/>
    <circle cx="-8" cy="0" r="7" fill="#ff5adc"/>
  </g>
</svg>`;

/** Bruxo de chapéu pontudo soltando uma bola de fogo numa parede de blocos que desmorona (Ruína Arcana). */
const wizardBlast = `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <g ${OUTLINE}>
    <rect x="196" y="150" width="30" height="30" fill="#e6dcc6"/><rect x="226" y="150" width="30" height="30" fill="#e6dcc6"/>
    <rect x="196" y="180" width="30" height="30" fill="#a97b4a"/><rect x="226" y="180" width="30" height="30" fill="#e6dcc6"/>
    <rect x="196" y="210" width="30" height="30" fill="#7d7e80"/><rect x="226" y="210" width="30" height="30" fill="#7d7e80"/>
    <rect x="232" y="104" width="24" height="24" fill="#caa653" transform="rotate(18 244 116)"/>
    <rect x="206" y="96" width="18" height="18" fill="#e6dcc6" transform="rotate(-24 215 105)"/>
    <rect x="252" y="128" width="16" height="16" fill="#a97b4a" transform="rotate(35 260 136)"/>
  </g>
  <circle cx="186" cy="138" r="30" fill="#ff7a2a" opacity=".55"/>
  <circle cx="186" cy="138" r="19" fill="#ffd27a" ${OUTLINE}/>
  <path d="M120 120 Q150 110 170 132" stroke="#ffb46a" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>
  <g transform="translate(84 252)">
    <path d="M-34 0 L-22 -96 L22 -96 L34 0 Z" fill="#3b3f9a" ${OUTLINE}/>
    <rect x="-24" y="-60" width="48" height="8" fill="#e8c26a"/>
    <rect x="-16" y="-128" width="32" height="32" rx="4" fill="#e8b896" ${OUTLINE}/>
    <rect x="-18" y="-108" width="36" height="20" rx="4" fill="#ddd" ${OUTLINE}/>
    <path d="M-40 -126 L40 -126 L8 -150 L18 -196 L-6 -152 Z" fill="#2a2f7a" ${OUTLINE}/>
    <rect x="-30" y="-131" width="60" height="7" fill="#e8c26a"/>
    <path d="M14 -80 L42 -112" stroke="#3b3f9a" stroke-width="16" stroke-linecap="round"/>
    <path d="M40 -110 L70 -132" stroke="#4a2e1a" stroke-width="6" stroke-linecap="round"/>
    <circle cx="72" cy="-133" r="6" fill="#c9a7ff"/>
  </g>
</svg>`;

/** Torre de pedra com ameias, o Coração brilhando no portão e dois Ocos de olhos acesos (Fortim). */
const fortTower = `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <g ${OUTLINE}>
    <rect x="70" y="70" width="140" height="190" fill="#8d8e92"/>
    <rect x="58" y="44" width="30" height="34" fill="#8d8e92"/><rect x="110" y="44" width="30" height="34" fill="#8d8e92"/><rect x="162" y="44" width="30" height="34" fill="#8d8e92"/><rect x="200" y="44" width="22" height="34" fill="#8d8e92"/>
    <rect x="58" y="70" width="164" height="14" fill="#6e7076"/>
    <rect x="112" y="186" width="56" height="74" fill="#6b4a2c"/>
    <rect x="112" y="204" width="56" height="7" fill="#3a3b40"/><rect x="112" y="234" width="56" height="7" fill="#3a3b40"/>
    <rect x="96" y="104" width="18" height="30" fill="#2a2520"/><rect x="166" y="104" width="18" height="30" fill="#2a2520"/>
  </g>
  <g stroke="#6e7076" stroke-width="3" opacity=".7"><path d="M70 120 H210 M70 160 H210 M110 84 V120 M160 120 V160 M90 160 V186 M190 160 V186"/></g>
  <circle cx="140" cy="150" r="28" fill="#7fe6ff" opacity=".35"/>
  <path d="M140 122 L156 150 L140 178 L124 150 Z" fill="#9ff0ff" ${OUTLINE}/>
  <g transform="translate(36 262)"><rect x="-14" y="-40" width="28" height="40" fill="#4a4048" ${OUTLINE}/><rect x="-12" y="-62" width="24" height="22" fill="#3a3236" ${OUTLINE}/><rect x="-8" y="-55" width="5" height="4" fill="#ffd04a"/><rect x="3" y="-55" width="5" height="4" fill="#ffd04a"/><path d="M-6 -30 L2 -14" stroke="#ff6a24" stroke-width="3"/></g>
  <g transform="translate(246 262)"><rect x="-18" y="-22" width="36" height="22" rx="6" fill="#5a4a52" ${OUTLINE}/><rect x="-14" y="-36" width="22" height="16" fill="#3a3236" ${OUTLINE}/><rect x="-10" y="-31" width="4" height="4" fill="#ffd04a"/><rect x="-2" y="-31" width="4" height="4" fill="#ffd04a"/></g>
</svg>`;

/** Navio de três mastros, de velas cheias, com a fumaça de uma bordada saindo do costado (Bordada). */
const shipBroadside = `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <g ${OUTLINE}>
    <path d="M30 196 L250 196 L232 236 L52 236 Z" fill="#4a3322"/>
    <rect x="36" y="196" width="210" height="10" fill="#2c4f86"/>
    <rect x="70" y="40" width="7" height="156" fill="#6a4a2c"/><rect x="138" y="24" width="7" height="172" fill="#6a4a2c"/><rect x="202" y="52" width="7" height="144" fill="#6a4a2c"/>
    <path d="M44 62 Q73 74 102 62 L104 104 Q73 116 42 104 Z" fill="#efe6cc"/><path d="M46 112 Q73 124 100 112 L102 150 Q73 162 44 150 Z" fill="#efe6cc"/>
    <path d="M110 46 Q141 58 172 46 L174 92 Q141 104 108 92 Z" fill="#efe6cc"/><path d="M112 100 Q141 112 170 100 L172 150 Q141 162 110 150 Z" fill="#efe6cc"/>
    <path d="M178 72 Q205 82 232 72 L234 110 Q205 120 176 110 Z" fill="#efe6cc"/><path d="M180 118 Q205 128 230 118 L232 156 Q205 166 178 156 Z" fill="#efe6cc"/>
    <rect x="140" y="12" width="26" height="12" fill="#34588f"/>
  </g>
  <g fill="#8a5a2a"><rect x="64" y="210" width="10" height="8"/><rect x="104" y="210" width="10" height="8"/><rect x="144" y="210" width="10" height="8"/><rect x="184" y="210" width="10" height="8"/></g>
  <g fill="#e8e8e8" opacity=".85"><circle cx="70" cy="226" r="14"/><circle cx="110" cy="230" r="16"/><circle cx="150" cy="228" r="13"/><circle cx="188" cy="232" r="15"/></g>
  <path d="M0 246 Q35 236 70 246 T140 246 T210 246 T280 246 L280 280 L0 280 Z" fill="#2a6a9a" opacity=".9"/>
</svg>`;

/** Prédio de concreto desabando numa nuvem de poeira, com a dinamite nos pilares (Implosão). */
const collapsingTower = `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <g ${OUTLINE}>
    <g transform="rotate(-9 140 250)">
      <rect x="84" y="40" width="112" height="170" fill="#a8a49c"/>
      <g fill="#8a4a36"><rect x="92" y="52" width="96" height="30"/><rect x="92" y="96" width="96" height="30"/><rect x="92" y="140" width="96" height="30"/></g>
      <g fill="#9fd3e6"><rect x="100" y="60" width="16" height="14"/><rect x="132" y="60" width="16" height="14"/><rect x="164" y="60" width="16" height="14"/><rect x="100" y="104" width="16" height="14"/><rect x="132" y="104" width="16" height="14"/><rect x="164" y="104" width="16" height="14"/><rect x="100" y="148" width="16" height="14"/><rect x="164" y="148" width="16" height="14"/></g>
    </g>
    <rect x="90" y="214" width="14" height="30" fill="#a8a49c"/><rect x="176" y="214" width="14" height="30" fill="#a8a49c"/>
    <g fill="#d8382a"><rect x="86" y="224" width="5" height="14"/><rect x="92" y="224" width="5" height="14"/><rect x="172" y="224" width="5" height="14"/><rect x="178" y="224" width="5" height="14"/></g>
  </g>
  <g fill="#c8beae" opacity=".9"><circle cx="70" cy="244" r="26"/><circle cx="120" cy="252" r="30"/><circle cx="170" cy="250" r="28"/><circle cx="215" cy="246" r="24"/><circle cx="95" cy="226" r="18"/><circle cx="190" cy="224" r="16"/></g>
  <g fill="#ffb03a"><circle cx="97" cy="232" r="7"/><circle cx="184" cy="230" r="7"/></g>
  <g fill="#7a7468"><rect x="40" y="196" width="10" height="10" transform="rotate(20 45 201)"/><rect x="226" y="188" width="12" height="12" transform="rotate(-30 232 194)"/><rect x="58" y="170" width="8" height="8"/></g>
</svg>`;

/** A Terra pela metade cinza (o que já foi abaixo), com a bola de demolição batendo nela (Bota-Abaixo). */
const earthWreck = `<svg viewBox="14 36 236 236" xmlns="http://www.w3.org/2000/svg">
  <defs><clipPath id="earth"><circle cx="130" cy="160" r="100"/></clipPath></defs>
  <g ${OUTLINE}>
    <circle cx="130" cy="160" r="100" fill="#2a6a9a"/>
    <g clip-path="url(#earth)">
      <path d="M40 90 Q70 70 100 84 Q118 104 102 126 Q120 150 104 178 Q92 214 70 236 Q52 206 58 176 Q36 150 40 120 Z" fill="#4b8c45"/>
      <path d="M140 70 Q176 58 206 80 Q226 104 210 122 Q190 118 176 136 Q186 164 172 196 Q156 222 146 196 Q140 164 150 140 Q132 126 140 96 Z" fill="#4b8c45"/>
      <path d="M196 196 Q220 188 232 206 Q222 226 200 222 Z" fill="#4b8c45"/>
      <path d="M0 0 L128 0 Q112 70 128 120 Q104 170 124 280 L0 280 Z" fill="#8a8178"/>
      <path d="M128 0 Q112 70 128 120 Q104 170 124 280" fill="none" stroke="#ff9a3a" stroke-width="7"/>
      <g fill="#6d655c"><rect x="52" y="110" width="12" height="9"/><rect x="74" y="150" width="9" height="12"/><rect x="60" y="196" width="12" height="8"/><rect x="90" y="96" width="8" height="8"/></g>
    </g>
    <line x1="236" y1="0" x2="216" y2="92" stroke="#1c1c1e" stroke-width="4"/>
    <circle cx="212" cy="110" r="24" fill="#2a2c30"/>
  </g>
  <g fill="#c8beae" opacity=".9"><circle cx="190" cy="112" r="10"/><circle cx="182" cy="128" r="8"/><circle cx="196" cy="96" r="7"/></g>
  <g fill="#7a7468"><rect x="172" y="84" width="9" height="9" transform="rotate(25 176 88)"/><rect x="160" y="112" width="7" height="7"/><rect x="176" y="146" width="8" height="8" transform="rotate(-20 180 150)"/></g>
</svg>`;

/** Carro de rali voando numa lombada, com a poeira levantando (Rali de Terra). */
const rallyCar = `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <path d="M0 250 Q90 200 150 232 T280 214 L280 280 L0 280 Z" fill="#a07a4e"/>
  <g fill="#c8a87a" opacity=".85"><circle cx="54" cy="214" r="22"/><circle cx="26" cy="226" r="18"/><circle cx="80" cy="226" r="14"/><circle cx="40" cy="196" r="12"/></g>
  <g transform="rotate(-12 150 140)" ${OUTLINE}>
    <rect x="84" y="118" width="148" height="40" rx="8" fill="#d8382a"/>
    <path d="M118 118 L136 88 L196 88 L214 118 Z" fill="#d8382a"/>
    <path d="M128 116 L141 94 L165 94 L165 116 Z M171 116 L171 94 L192 94 L205 116 Z" fill="#223040"/>
    <rect x="96" y="128" width="22" height="10" fill="#fff2c0"/>
    <circle cx="200" cy="134" r="11" fill="#fff"/><text x="200" y="139" font-size="13" text-anchor="middle" font-family="sans-serif" font-weight="bold" fill="#8a1a10">1</text>
    <rect x="200" y="84" width="34" height="6" fill="#222"/>
    <circle cx="112" cy="162" r="20" fill="#1c1c1e"/><circle cx="112" cy="162" r="9" fill="#b8b8c0"/>
    <circle cx="204" cy="162" r="20" fill="#1c1c1e"/><circle cx="204" cy="162" r="9" fill="#b8b8c0"/>
  </g>
</svg>`;

/** O arco da Ponte Luís I sobre o Douro, com os dois tabuleiros e o casario da Ribeira (A Invicta). */
const luizBridge = `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <path d="M0 280 L0 92 L34 92 L44 140 L56 214 L56 280 Z" fill="#8a6a4e"/>
  <path d="M280 280 L280 84 L248 84 L236 150 L222 214 L222 280 Z" fill="#6f5a48"/>
  <g ${OUTLINE}><rect x="-4" y="56" width="22" height="36" fill="#e9b07a"/><rect x="262" y="48" width="22" height="36" fill="#d8d0c2"/></g>
  <path d="M-4 56 L7 44 L18 56 Z M262 48 L273 36 L284 48 Z" fill="#c4532e" ${OUTLINE}/>
  <rect x="0" y="214" width="280" height="66" fill="#1d4766"/>
  <g stroke="#f2c06a" stroke-width="3" opacity=".6"><path d="M86 232 h34 M150 246 h46 M108 262 h30 M176 228 h24"/></g>
  <g fill="#4a3c34" ${OUTLINE}>
    <path d="M44 214 Q140 -6 236 214 L210 214 Q140 54 70 214 Z"/>
    <rect x="30" y="66" width="220" height="14"/>
    <rect x="50" y="176" width="180" height="10"/>
    <rect x="32" y="80" width="14" height="134"/><rect x="234" y="80" width="14" height="134"/>
  </g>
  <g stroke="#2a201b" stroke-width="3"><path d="M76 80 V150 M100 80 V112 M180 80 V112 M204 80 V150 M90 172 L104 128 L122 102 M190 172 L176 128 L158 102 M120 104 L140 94 L160 104"/></g>
  <rect x="150" y="52" width="40" height="14" rx="4" fill="#e5483d" ${OUTLINE}/>
  <rect x="92" y="164" width="30" height="12" rx="3" fill="#f2c06a" ${OUTLINE}/>
</svg>`;

/** O morro com as casas de tijolo e as caixas d'água azuis, uma palmeira e o Maracanã ao fundo (SVG 280 × 280). */
const rioMorro = (() => {
  const houses = [];
  const colors = ['#b5583a', '#c96a44', '#e8c46a', '#9a4a32', '#f2efe2', '#6fa8c8', '#b5583a', '#e07a5a'];
  let k = 0;
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 6 - row; i++) {
      const x = 40 + row * 18 + i * 34 + (row % 2) * 8,
        y = 214 - row * 30;
      const c = colors[k++ % colors.length];
      houses.push(`<rect x="${x}" y="${y - 26}" width="30" height="26" fill="${c}" ${OUTLINE}/><rect x="${x + 6}" y="${y - 18}" width="7" height="8" fill="#2a2a2e"/><rect x="${x + 18}" y="${y - 18}" width="7" height="8" fill="#2a2a2e"/>`);
      if (k % 2) houses.push(`<rect x="${x + 18}" y="${y - 36}" width="10" height="10" rx="2" fill="#2d64a8" ${OUTLINE}/>`);
    }
  return `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="236" cy="208" rx="46" ry="14" fill="#d8d8d0" ${OUTLINE}/><path d="M190 208 Q236 186 282 208" fill="none" stroke="#9aa4a8" stroke-width="5"/>
  <path d="M0 280 L0 214 Q70 60 150 70 Q220 80 280 214 L280 280 Z" fill="#2f6a3a"/>
  ${houses.join('')}
  <rect x="0" y="214" width="280" height="66" fill="#3a3a40"/>
  <g stroke="#f2f2e8" stroke-width="3" stroke-dasharray="16 12"><path d="M0 248 H280"/></g>
  <path d="M30 214 Q34 150 26 104" fill="none" stroke="#7a5a3a" stroke-width="7"/>
  <g fill="#3f8a3a" ${OUTLINE}><path d="M26 104 Q-4 96 -10 122 Q10 104 26 104 Z"/><path d="M26 104 Q56 92 66 116 Q46 102 26 104 Z"/><path d="M26 104 Q14 72 -6 70 Q16 82 26 104 Z"/><path d="M26 104 Q40 70 62 72 Q40 84 26 104 Z"/></g>
</svg>`;
})();

/** Cena das naves para o lado direito da imagem (SVG 280 × 280). */
const ships = (...items) =>
  `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">${items.map(([id, x, y, radius, angle = 0]) => designToSvg(DESIGNS[id], { x, y, radius, angle })).join('')}</svg>`;
const DOWN = Math.PI;

const OG = [
  { file: 'site', title: 'shadow', accent: 'games', joined: true, subtitle: 'Jogos para jogar direto no navegador, de graça e sem instalar nada.' },
  { file: 'continente-nevado', title: 'Continente', accent: 'Nevado', tag: '3D', size: 72, subtitle: 'Um continente inteiro enterrado na neve. Escave, dirija e monte uma frota.' },
  { file: 'cidade-maravilhosa', theme: 'rio', title: 'Cidade', accent: 'Maravilhosa', tag: '3D', size: 76, art: rioMorro, subtitle: 'O Rio de Janeiro em 3D, rua a rua: Vila Isabel, Grajaú e Andaraí. A pé ou de carro, de dia ou de noite.' },
  { file: 'a-invicta', theme: 'porto', title: 'A', accent: 'Invicta', tag: '3D', size: 104, art: luizBridge, subtitle: 'O Porto em 3D, rua a rua, feito a partir do OpenStreetMap. A pé ou de carro, de dia ou de noite.' },
  { file: 'brigada-sombra', theme: 'brigade', title: 'Brigada', accent: 'Sombra', tag: '2D', size: 84, art: shadowSoldier, subtitle: 'Tiroteio de plataforma com a mira no mouse: cinco classes, 50 níveis, história, bots e multijogador.' },
  { file: 'ruina-arcana', theme: 'arcane', title: 'Ruína', accent: 'Arcana', tag: '3D', size: 84, art: wizardBlast, subtitle: 'Um bruxo, seis magias e um mundo de blocos que queima, cai, racha e alaga. História, bots e multijogador.' },
  { file: 'rali-de-terra', theme: 'rally', title: 'Rali', accent: 'de Terra', tag: '3D', size: 92, art: rallyCar, subtitle: 'Lama, cascalho, riachos e saltos. Suspensão de verdade, freio de mão e o fantasma do seu recorde.' },
  { file: 'bota-abaixo', theme: 'wreck', title: 'Bota-', accent: 'Abaixo', joined: true, tag: '3D', size: 112, art: earthWreck, subtitle: 'Da sua rua até a Antártida: ponha abaixo todas as construções do planeta, de marreta em marreta.' },
  { file: 'implosao', theme: 'demo', title: 'Imp', accent: 'losão', joined: true, tag: '3D', size: 110, art: collapsingTower, subtitle: 'Poucas cargas, o atraso certo e um prédio de blocos que desaba de verdade — dentro da área, sem arranhar os vizinhos.' },
  { file: 'bordada', theme: 'sea', title: 'Bor', accent: 'dada', joined: true, tag: '3D', size: 112, art: shipBroadside, subtitle: 'Navios de blocos que alagam, perdem os mastros e vão a pique. Vento, canhão e abordagem — sozinho ou em dois times.' },
  { file: 'fortim', theme: 'fort', title: 'For', accent: 'tim', joined: true, tag: '3D', size: 110, art: fortTower, subtitle: 'Construa de dia, defenda à noite: um forte de blocos que racha, pega fogo e desaba. Sozinho ou com até 4.' },
  { file: 'fratura', theme: 'moon', title: 'Fra', accent: 'tura', joined: true, tag: '3D', size: 96, art: crackingRock, subtitle: 'Mineração manual numa lua de poeira: rache a rocha com o laser e fabrique o seu equipamento.' },
  { file: 'lasca-a-lasca', theme: 'forest', title: 'Lasca', accent: 'a Lasca', tag: '3D', size: 80, art: pineAndToothpick, subtitle: 'Arranque lascas com a mão e monte uma fábrica de palitos de dente.' },
  {
    file: 'patrulha-do-canion', theme: 'space', title: 'Patrulha', accent: 'do Cânion', tag: 'ARCADE', size: 38,
    subtitle: 'Voe pela fenda de um asteroide, abata piratas e Xarn e não deixe o combustível acabar.',
    art: ships(['gladio', 140, 215, 52], ['saqueador', 70, 60, 34, DOWN], ['caveira', 215, 95, 26, DOWN]),
  },
  {
    file: 'cinturao-perdido', theme: 'space', title: 'Cinturão', accent: 'Perdido', tag: 'ARCADE', size: 48,
    subtitle: 'Gire, acelere e atire num cinturão de rochas, com piratas e caçadores Xarn na sua cola.',
    art: ships(['flecha', 140, 140, 50, 0.5], ['lamina', 225, 50, 32, -2.4], ['corsario', 70, 225, 30, 2.6]),
  },
  {
    file: 'invasao-xarn', theme: 'space', title: 'Invasão', accent: 'Xarn', tag: 'ARCADE', size: 48,
    subtitle: 'A frota Xarn desce em formação. Segure a linha atrás das rochas.',
    art: ships(['ceifador', 50, 45, 26, DOWN], ['ceifador', 140, 45, 26, DOWN], ['ceifador', 230, 45, 26, DOWN], ['lamina', 95, 115, 24, DOWN], ['lamina', 185, 115, 24, DOWN], ['sabre', 140, 230, 44]),
  },
];

/* miniaturas: o que fazer em cada jogo antes da foto */
const SAVE_DEMO_CN = { s: { px: 0, pz: 150, yaw: 0, pitch: -0.06, started: true, day: 0.4 } };
const THUMBS = [
  {
    file: 'cidade-maravilhosa',
    prepare: async (ctx) => ctx.addInitScript(() => localStorage.setItem('cidadeMaravilhosa.v1', JSON.stringify({ v: 1, volume: 0, range: 2, scale: 1, sens: 1, fps: false, start: 'drummond' }))),
    play: async (p) => {
      // Vila Isabel vista do ar, com a serra do Grajaú atrás, ao fim da tarde
      await p.waitForFunction(() => window.__invicta?.mode === 'menu', null, { timeout: 180000 });
      await p.click('#goPlay');
      await p.waitForFunction(() => window.__invicta?.mode === 'play', null, { timeout: 180000 });
      await p.evaluate(() => {
        const I = window.__invicta;
        I.setHour(16.5);
        I.look(260, 120, 380, -300, 40, -150);
        document.getElementById('hud').style.visibility = 'hidden';
      });
      await p.waitForTimeout(9000);
    },
  },
  {
    file: 'a-invicta',
    prepare: async (ctx) => ctx.addInitScript(() => localStorage.setItem('aInvicta.v1', JSON.stringify({ v: 1, volume: 0, range: 2, scale: 1, sens: 1, fps: false, start: 'ribeira' }))),
    play: async (p) => {
      // a Ribeira e a Luiz I vistas do ar, ao fim da tarde
      await p.click('#goPlay');
      await p.waitForFunction(() => window.__invicta?.mode === 'play', null, { timeout: 180000 });
      await p.evaluate(() => {
        const I = window.__invicta,
          l = I.places.find((q) => q.id === 'luiz-superior');
        I.setHour(17.5);
        I.look(l.x - 330, 120, l.z - 230, l.x + 20, 25, l.z);
        document.getElementById('hud').style.visibility = 'hidden';
      });
      await p.waitForTimeout(8000);
    },
  },
  {
    file: 'continente-nevado',
    prepare: async (ctx) =>
      ctx.addInitScript((c) => {
        if (!sessionStorage.getItem('demo')) {
          localStorage.setItem('continenteNevado.v1', c);
          sessionStorage.setItem('demo', '1');
        }
      }, JSON.stringify(SAVE_DEMO_CN)),
    play: async (p) => {
      await p.click('#play');
      await p.waitForTimeout(4000);
    },
  },
  {
    file: 'lasca-a-lasca',
    prepare: async (ctx) =>
      ctx.addInitScript(() => {
        if (!sessionStorage.getItem('demo')) {
          localStorage.setItem('lascaALasca', JSON.stringify({ v: 1, data: { player: { x: 8, z: 38, yaw: 0.25, pitch: 0.05 } } }));
          sessionStorage.setItem('demo', '1');
        }
      }),
    play: async (p) => {
      await p.click('#play');
      await p.waitForTimeout(4000);
      await p.evaluate(() => ['hud', 'corner', 'prompt', 'cross'].forEach((id) => (document.getElementById(id).style.visibility = 'hidden')));
    },
  },
  {
    file: 'fratura',
    prepare: async (ctx) =>
      ctx.addInitScript(() => {
        if (!sessionStorage.getItem('demo')) {
          localStorage.setItem('fratura', JSON.stringify({ v: 1, data: { started: true, power: 0.6, crafted: ['scanner'], player: { x: 2.6, z: 13.2, yaw: 2.68, pitch: -0.14 } } }));
          sessionStorage.setItem('demo', '1');
        }
      }),
    play: async (p) => {
      await p.click('#play');
      await p.waitForTimeout(1500);
      await p.keyboard.down('KeyF');
      await p.waitForTimeout(2600);
      await p.evaluate(() => ['hud', 'corner', 'prompt', 'cross', 'scan'].forEach((id) => (document.getElementById(id).style.visibility = 'hidden')));
    },
  },
  {
    file: 'brigada-sombra',
    play: async (p) => {
      // a partida de bots do menu, sem o menu na frente
      await p.waitForTimeout(3500);
      await p.evaluate(() => (document.getElementById('menu').hidden = true));
      await p.waitForTimeout(400);
    },
  },
  {
    file: 'ruina-arcana',
    prepare: async (ctx) => ctx.addInitScript(() => localStorage.setItem('ruinaArcana', JSON.stringify({ v: 1, data: { settings: { quality: 'media' } } }))),
    play: async (p) => {
      // a vila do fundo do menu (com as bolas de fogo de vez em quando), sem o menu na frente
      await p.waitForFunction(() => window.__ruina?.app.demo, null, { timeout: 60000 });
      await p.evaluate(() => (document.getElementById('menu').hidden = true));
      await p.waitForTimeout(6000);
      // uma bola de fogo numa casa (fogo e fumaça na foto)
      await p.evaluate(() => {
        const d = window.__ruina.app.demo;
        const v = d.info.places.villages[0];
        const b = v.buildings.filter((x) => x.kind !== 'well')[1];
        const pt = [(b.x + b.w / 2) * 0.5, (b.y + 4) * 0.5, (b.z + b.d / 2) * 0.5];
        d.sim.ws.blast(pt[0], pt[1], pt[2], 2.6, 5, { fire: 0.9 });
        d.fx.explode(pt, 2.6, 0xff6a20);
      });
      await p.waitForTimeout(2500);
    },
  },
  {
    file: 'rali-de-terra',
    prepare: async (ctx) => ctx.addInitScript(() => localStorage.setItem('raliDeTerra', JSON.stringify({ v: 1, data: { settings: { quality: 'media', muted: true }, quick: { stage: 'morro', rivals: 5 } } }))),
    play: async (p) => {
      // corrida rápida: largada e os carros embolados na primeira curva, com poeira
      await p.click('#goQuick');
      await p.click('#quickGo');
      await p.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 120000 });
      // o carro do jogador dirige sozinho (IA) para seguir a estrada atrás dos rivais
      await p.evaluate(() => (window.__rali.app.run.me.ai = { skill: 0.95, line: 0 }));
      await p.waitForFunction(() => window.__rali.app.run?.race.time > 3.2, null, { timeout: 60000 });
      await p.evaluate(() => {
        window.__rali.app.run.cam.mode = 1;
        ['hud', 'touch'].forEach((id) => (document.getElementById(id).style.visibility = 'hidden'));
      });
      await p.waitForTimeout(700);
    },
  },
  {
    file: 'implosao',
    prepare: async (ctx) => ctx.addInitScript(() => localStorage.setItem('implosao', JSON.stringify({ v: 1, data: { settings: { quality: 'media' }, stars: { l1: 1, l2: 1, l3: 1, l4: 1 } } }))),
    play: async (p) => {
      // o prédio de seis andares vindo abaixo, com poeira
      await p.click('#goFree');
      await p.click('#freeList .lvl:nth-child(2)');
      await p.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 120000 });
      await p.evaluate(() => {
        const r = window.__implosao.app.run,
          w = r.world,
          info = r.info;
        const y = 11;
        const seen = new Set();
        for (const k of info.target) {
          const [x, yy, z] = w.unkey(k);
          if (yy !== y || w.get(x, yy + 3, z) !== w.get(x, yy, z)) continue;
          const key = (x >> 1) + ',' + (z >> 1);
          if (seen.has(key)) continue;
          seen.add(key);
          r.demo.place({ x, y, z, mat: w.get(x, y, z), nx: 1, ny: 0, nz: 0 }, 'dinamite');
        }
        r.cam.yaw = 0.8;
        r.cam.pitch = 0.16;
        r.cam.dist *= 0.62;
        // congela no instante em que o prédio despenca (a foto pega a queda e a poeira das cargas)
        const step = r.demo.step;
        r.demo.step = (dt) => {
          if (r.demo.ws.debris.bodies.length && r.demo.time > 0.18) return;
          step(dt);
        };
        r.demo.detonate();
      });
      await p.waitForTimeout(1500);
      await p.evaluate(() => ['hud', 'overlay'].forEach((id) => (document.getElementById(id).style.visibility = 'hidden')));
      await p.waitForTimeout(200);
    },
  },
  {
    file: 'bota-abaixo',
    prepare: async (ctx) =>
      ctx.addInitScript(() =>
        localStorage.setItem(
          'botaAbaixo',
          JSON.stringify({ v: 1, data: { settings: { quality: 'media', muted: true, shake: false }, started: true, seen: Date.now(), game: { done: 12 + 260, money: 5e4, tools: ['marreta', 'britadeira', 'bola', 'garra', 'dinamite', 'implosao'], tool: 'bola' } } })
        )
      ),
    play: async (p) => {
      // o bairro: um sobrado vindo abaixo com a implosão e a bola de demolição chegando no vizinho
      await p.click('#goPlay');
      await p.waitForFunction(() => window.__bota?.app.run && document.getElementById('blockMsg').hidden, null, { timeout: 120000 });
      await p.waitForTimeout(1500);
      await p.evaluate(() => {
        const r = window.__bota.app.run,
          s = r.site,
          w = s.world;
        const facade = (b) => {
          const x = (b.x0 + b.x1 + 1) / 2;
          for (const [oz, dz] of [[-2, 1], [130, -1]]) {
            const hit = w.raycast(x * 0.5, 4.2, oz * 0.5, 0, 0, dz, 70, (m) => m !== 0);
            if (hit && s.buildingAt(hit.x, hit.z) === b) return hit;
          }
          return null;
        };
        const [a, b] = [...s.buildings].sort((p, q) => q.h - p.h);
        // a câmera perto, de frente para o prédio mais alto
        r.cam.focus.set(((a.x0 + a.x1 + 1) / 2) * 0.5, 7, ((a.z0 + a.z1 + 1) / 2) * 0.5);
        r.cam.dist = 40;
        r.cam.pitch = 0.36;
        r.cam.yaw = a.z0 < 64 ? Math.PI - 0.5 : 0.5;
        s.use('implosao', facade(a));
        const h = facade(b);
        if (h) s.use('bola', { ...h, y: h.y + 4 });
      });
      await p.waitForTimeout(800);
      await p.evaluate(() => ['hud', 'overlay'].forEach((id) => (document.getElementById(id).style.visibility = 'hidden')));
      await p.waitForTimeout(150);
    },
  },
  {
    file: 'bordada',
    prepare: async (ctx) => ctx.addInitScript(() => localStorage.setItem('bordada', JSON.stringify({ v: 1, data: { settings: { quality: 'media' }, seenHelp: true, quick: { sea: 'arquipelago', ship: 'galeao', allies: 2, enemies: 3, difficulty: 'normal' } } }))),
    play: async (p) => {
      // batalha rápida: o galeão no meio da frota, os piratas chegando e uma bordada
      await p.click('#goQuick');
      await p.click('#quickGo');
      await p.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 120000 });
      await p.evaluate(() => {
        const r = window.__bordada.app.run,
          b = r.battle;
        const foe = b.ships.find((s) => s.team === 1);
        foe.x = r.me.x + 70;
        foe.z = r.me.z - 20;
        r.cam.yaw = r.me.yaw - 2.2;
        r.cam.pitch = -0.2;
      });
      await p.waitForTimeout(1500);
      await p.evaluate(() => {
        const r = window.__bordada.app.run,
          b = r.battle;
        const foe = b.ships.find((s) => s.team === 1);
        b.fire(r.me, 1, [foe.x, 6.5, foe.z], 'bala');
        b.fire(r.me, -1, [r.me.x - 60, 6.5, r.me.z], 'bala');
      });
      await p.waitForTimeout(900);
      await p.evaluate(() => ['hud', 'touch', 'overlay'].forEach((id) => (document.getElementById(id).style.visibility = 'hidden')));
      await p.waitForTimeout(300);
    },
  },
  {
    file: 'fortim',
    prepare: async (ctx) => ctx.addInitScript(() => localStorage.setItem('fortim', JSON.stringify({ v: 1, data: { settings: { quality: 'media' }, seenHelp: true } }))),
    play: async (p) => {
      // modo livre: um anel de muralha com ameias e balistas, fim de tarde e uma onda chegando
      await p.click('#goFree');
      await p.click('#setupGo');
      await p.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 120000 });
      await p.evaluate(() => {
        const r = window.__fortim.app.run,
          s = r.sim,
          w = s.world,
          h = s.info.heart;
        const put = (piece, mat, rot, x, y, z) => {
          const res = s.placement(null, piece, mat, rot, x, y, z);
          if (res.ok) s.apply({ t: 'build', id: r.me.id, piece, mat, rot, ax: x, ay: y, az: z });
        };
        const R = 20;
        for (let k = -R; k <= R; k += 6)
          for (const [dx, dz, rot] of [[k, -R, 0], [k, R, 0], [-R, k, 1], [R, k, 1]]) {
            const x = (h.vx + dx) & ~1,
              z = (h.vz + dz) & ~1;
            const y = w.top(x, z) + 1;
            put('parede', 'pedra', rot, x, y, z);
            put('ameia', 'pedra', rot, x, y + 6, z);
          }
        for (const [dx, dz] of [[-R, -R], [R, -R], [-R, R], [R, R]]) {
          const x = (h.vx + dx) & ~1,
            z = (h.vz + dz) & ~1;
          put('balista', 'madeira', 0, x, w.top(x, z) + 1, z);
        }
        r.cam.yaw = 0.6;
        r.cam.pitch = -0.32;
        r.cam.dist = 9;
        s.phase = 'day';
        s.clock = 14;
        s.request({ t: 'night', id: r.me.id });
      });
      await p.waitForTimeout(9000);
      await p.evaluate(() => ['hud', 'touch'].forEach((id) => (document.getElementById(id).style.visibility = 'hidden')));
      await p.waitForTimeout(400);
    },
  },
  ...['patrulha-do-canion', 'cinturao-perdido', 'invasao-xarn'].map((file) => ({
    file,
    play: async (p) => {
      await p.click('#menu [data-act="play"]');
      await p.keyboard.down('Space');
      await p.waitForTimeout(3500);
      await p.keyboard.up('Space');
      await p.evaluate(() => document.querySelector('.hud').style.setProperty('visibility', 'hidden'));
    },
  })),
];

// no Windows, a placa de vídeo de verdade (A Invicta é pesada demais para o SwiftShader)
const browser = await chromium.launch({ args: process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader'] });
try {
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const o of OG.filter((o) => wanted(o.file))) {
    await og.setContent(ogHtml(o), { waitUntil: 'networkidle' });
    await og.evaluate(() => document.fonts.ready);
    await og.screenshot({ path: `public/og/${o.file}.png` });
    console.log(`public/og/${o.file}.png`);
  }

  if (!onlyOg)
    for (const thumb of THUMBS.filter((t) => wanted(t.file))) {
      // as miniaturas são do site em português (o navegador do teste fala inglês por padrão)
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'pt-BR' });
      await thumb.prepare?.(ctx);
      const p = await ctx.newPage();
      await p.goto(URL + thumb.file + '/', { waitUntil: 'networkidle' });
      await thumb.play(p);
      await p.screenshot({ path: `public/img/${thumb.file}.jpg`, type: 'jpeg', quality: 82, timeout: 60000 });
      console.log(`public/img/${thumb.file}.jpg`);
      await ctx.close();
    }
} finally {
  await browser.close();
}
