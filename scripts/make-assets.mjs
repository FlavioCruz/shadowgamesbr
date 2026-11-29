// Gera as imagens do site com o Playwright:
//   public/og/*.png   -> imagens Open Graph 1200×630 (desenhadas a partir de um HTML/SVG)
//   public/img/*.jpg  -> miniaturas dos cartões da página inicial (capturas reais dos jogos)
//
// Uso: em um terminal rode `npm run build && npm run preview`; em outro, `npm run assets`.
// Para gerar só as imagens OG (sem precisar do preview): `npm run assets -- --og`.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const URL = (process.env.PREVIEW_URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const onlyOg = process.argv.includes('--og');
mkdirSync('public/og', { recursive: true });
mkdirSync('public/img', { recursive: true });

const snowman = readFileSync('public/favicon.svg', 'utf8');

const ogHtml = ({ title, accent, subtitle, tag, size = 92, joined = false }) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Nunito:wght@600;800&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box}
  body{margin:0;width:1200px;height:630px;overflow:hidden;font-family:Nunito,sans-serif;color:#eef4ff;
    background:radial-gradient(900px 480px at 78% -10%,#2b4d8f 0,transparent 70%),#13203b;position:relative}
  .hill{position:absolute;left:-80px;right:-80px;bottom:-330px;height:420px;border-radius:50%;background:#eef5ff}
  .hill.b{left:520px;bottom:-350px;background:#d8e8fb}
  .flake{position:absolute;border-radius:50%;background:#fff}
  .txt{position:absolute;left:84px;top:120px;width:680px}
  .tag{display:inline-block;font:600 28px Fredoka;color:#9fd3ff;border:3px solid #9fd3ff;border-radius:14px;padding:2px 16px;margin-bottom:22px}
  h1{margin:0;font:700 92px/1 Fredoka;letter-spacing:1px;white-space:nowrap}
  h1 span{color:#9fd3ff}
  p{margin:22px 0 0;font-size:32px;font-weight:600;color:#c9d6ee;line-height:1.3}
  .man{position:absolute;right:80px;top:130px;width:280px;height:280px;filter:drop-shadow(0 18px 30px #0008)}
  .man svg{width:100%;height:100%}
  .scarf{position:absolute;left:84px;bottom:58px;width:120px;height:14px;border-radius:7px;background:#e5483d}
</style></head><body>
  ${Array.from({ length: 46 }, (_, i) => {
    const s = 3 + ((i * 37) % 9), x = (i * 263) % 1200, y = (i * 151) % 470;
    if (x < 800 && y > 80 && y < 400) return ''; // sem flocos atrás do texto
    return `<i class="flake" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;opacity:${0.35 + ((i * 17) % 50) / 100}"></i>`;
  }).join('')}
  <div class="hill"></div><div class="hill b"></div>
  <div class="txt">${tag ? `<span class="tag">${tag}</span>` : ''}<h1 style="font-size:${size}px">${title}${joined ? '' : ' '}<span>${accent}</span></h1><p>${subtitle}</p></div>
  <div class="man">${snowman}</div>
  <div class="scarf"></div>
</body></html>`;

const OG = [
  { file: 'site', title: 'shadow', accent: 'games', joined: true, subtitle: 'Jogos para jogar direto no navegador, de graça e sem instalar nada.' },
  { file: 'jardim-3d', title: 'Jardim', accent: 'Nevado', tag: '3D', subtitle: 'Cave a neve, encha a mochila e venda bonecos de neve.' },
  { file: 'jardim-2d', title: 'Jardim', accent: 'Nevado', tag: '2D', subtitle: 'Limpe o jardim, encha o depósito e venda bonecos de neve.' },
  { file: 'continente-nevado', title: 'Continente', accent: 'Nevado', tag: '3D', size: 72, subtitle: 'Um continente inteiro enterrado na neve. Escave, dirija e monte uma frota.' },
];

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const o of OG) {
    await og.setContent(ogHtml(o), { waitUntil: 'networkidle' });
    await og.evaluate(() => document.fonts.ready);
    await og.screenshot({ path: `public/og/${o.file}.png` });
    console.log(`public/og/${o.file}.png`);
  }

  if (!onlyOg) {
    // Saves de demonstração (meio de jogo), gravados só neste navegador temporário,
    // para a miniatura mostrar ferramentas, ajudantes e bonecos decorados.
    const demo3d = { money: 2350, bag: 180, hop: 3, men: 6, stock: 132, tool: 2, bagL: 2, speed: 3, molds: 1, deco: 4,
      auto: false, boots: 1, help: [2, 1, 1, 0], busy: true, prog: 0.4, made: 240, px: 0, pz: 2, started: true };
    const grid2d = Array.from({ length: 48 * 28 }, (_, i) => {
      const x = i % 48, y = Math.floor(i / 48);
      const clear = ((x - 13) / 12) ** 2 + ((y - 14) / 8) ** 2 < 1 || (y >= 13 && y <= 14 && x < 36) || (x >= 23 && x <= 24 && y > 4);
      return clear ? 0 : 60 + Math.round(((x * 7 + y * 13) % 11) * 4);
    });
    const demo2d = { money: 2350, snow: 260, men: 4, stock: 88, tool: 3, cap: 2, speed: 3, molds: 1, deco: 4, auto: false,
      cloud: 1, help: [3, 1, 0, 0], busy: true, prog: 0.6, made: 240, started: true, grid: grid2d };

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    // Continente: na neve, 150 m ao sul da base, olhando para ela
    const demoCn = { s: { px: 0, pz: 150, yaw: 0, pitch: -0.06, started: true, day: 0.4 } };
    await ctx.addInitScript(([a, b, c]) => {
      if (!sessionStorage.getItem('demo')) {
        localStorage.setItem('jardimNevado3d.v1', a);
        localStorage.setItem('jardimNevado.v1', b);
        localStorage.setItem('continenteNevado.v1', c);
        sessionStorage.setItem('demo', '1');
      }
    }, [JSON.stringify(demo3d), JSON.stringify(demo2d), JSON.stringify(demoCn)]);
    const p = await ctx.newPage();

    await p.goto(URL + 'jardim-3d/');
    await p.click('#play');
    await p.waitForTimeout(2500);
    await p.screenshot({ path: 'public/img/jardim-3d.jpg', type: 'jpeg', quality: 82, timeout: 60000 });
    console.log('public/img/jardim-3d.jpg');

    await p.goto(URL + 'continente-nevado/');
    await p.click('#play');
    await p.waitForTimeout(4000);
    await p.screenshot({ path: 'public/img/continente-nevado.jpg', type: 'jpeg', quality: 82, timeout: 60000 });
    console.log('public/img/continente-nevado.jpg');

    await p.goto(URL + 'jardim-2d/');
    await p.waitForTimeout(1500);
    await p.screenshot({ path: 'public/img/jardim-2d.jpg', type: 'jpeg', quality: 82 });
    console.log('public/img/jardim-2d.jpg');
  }
} finally {
  await browser.close();
}
