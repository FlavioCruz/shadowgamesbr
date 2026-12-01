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
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Press+Start+2P&family=Nunito:wght@600;800&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box}
  body{margin:0;width:1200px;height:630px;overflow:hidden;font-family:Nunito,sans-serif;color:#eef4ff;background:${t.background};position:relative}
  .hill{position:absolute;left:-80px;right:-80px;bottom:-330px;height:420px;border-radius:50%;background:#eef5ff}
  .hill.b{left:520px;bottom:-350px;background:#d8e8fb}
  .grid{position:absolute;left:0;right:0;bottom:0;height:190px;background:linear-gradient(transparent,rgba(95,242,255,.12)),repeating-linear-gradient(90deg,rgba(95,242,255,.18) 0 2px,transparent 2px 60px);transform:perspective(300px) rotateX(55deg);transform-origin:bottom}
  .flake{position:absolute;border-radius:50%;background:#fff}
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
    if (x < 800 && y > 80 && y < 400) return ''; // sem flocos (ou estrelas) atrás do texto
    const star = theme === 'space' ? Math.max(2, s / 3) : s;
    return `<i class="flake" style="left:${x}px;top:${y}px;width:${star}px;height:${star}px;opacity:${0.35 + ((i * 17) % 50) / 100}"></i>`;
  }).join('')}
  ${t.decor}
  <div class="txt">${tag ? `<span class="tag">${tag}</span>` : ''}<h1>${title}${joined ? '' : ' '}<span>${accent}</span></h1><p>${subtitle}</p></div>
  <div class="man">${art}</div>
</body></html>`;
};

/** Cena das naves para o lado direito da imagem (SVG 280 × 280). */
const ships = (...items) =>
  `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">${items.map(([id, x, y, radius, angle = 0]) => designToSvg(DESIGNS[id], { x, y, radius, angle })).join('')}</svg>`;
const DOWN = Math.PI;

const OG = [
  { file: 'site', title: 'shadow', accent: 'games', joined: true, subtitle: 'Jogos para jogar direto no navegador, de graça e sem instalar nada.' },
  { file: 'continente-nevado', title: 'Continente', accent: 'Nevado', tag: '3D', size: 72, subtitle: 'Um continente inteiro enterrado na neve. Escave, dirija e monte uma frota.' },
  {
    file: 'patrulha-do-canion', theme: 'space', title: 'Patrulha', accent: 'do Cânion', tag: 'ARCADE', size: 38,
    subtitle: 'Voe pela fenda de um asteroide, abata piratas e Vandull e não deixe o combustível acabar.',
    art: ships(['gladio', 140, 215, 52], ['saqueador', 70, 60, 34, DOWN], ['caveira', 215, 95, 26, DOWN]),
  },
  {
    file: 'cinturao-perdido', theme: 'space', title: 'Cinturão', accent: 'Perdido', tag: 'ARCADE', size: 48,
    subtitle: 'Gire, acelere e atire num cinturão de rochas, com piratas e caçadores Vandull na sua cola.',
    art: ships(['flecha', 140, 140, 50, 0.5], ['lamina', 225, 50, 32, -2.4], ['corsario', 70, 225, 30, 2.6]),
  },
  {
    file: 'invasao-vandull', theme: 'space', title: 'Invasão', accent: 'Vandull', tag: 'ARCADE', size: 48,
    subtitle: 'A frota Vandull desce em formação. Segure a linha atrás das rochas.',
    art: ships(['ceifador', 50, 45, 26, DOWN], ['ceifador', 140, 45, 26, DOWN], ['ceifador', 230, 45, 26, DOWN], ['lamina', 95, 115, 24, DOWN], ['lamina', 185, 115, 24, DOWN], ['sabre', 140, 230, 44]),
  },
];

/* miniaturas: o que fazer em cada jogo antes da foto */
const SAVE_DEMO_CN = { s: { px: 0, pz: 150, yaw: 0, pitch: -0.06, started: true, day: 0.4 } };
const THUMBS = [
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
  ...['patrulha-do-canion', 'cinturao-perdido', 'invasao-vandull'].map((file) => ({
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

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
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
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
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
