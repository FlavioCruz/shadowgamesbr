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
    // Save de demonstração gravado só neste navegador temporário:
    // na neve, 150 m ao sul da base, olhando para ela (mostra a escala do continente)
    const demoCn = { s: { px: 0, pz: 150, yaw: 0, pitch: -0.06, started: true, day: 0.4 } };
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript((c) => {
      if (!sessionStorage.getItem('demo')) {
        localStorage.setItem('continenteNevado.v1', c);
        sessionStorage.setItem('demo', '1');
      }
    }, JSON.stringify(demoCn));
    const p = await ctx.newPage();
    await p.goto(URL + 'continente-nevado/');
    await p.click('#play');
    await p.waitForTimeout(4000);
    await p.screenshot({ path: 'public/img/continente-nevado.jpg', type: 'jpeg', quality: 82, timeout: 60000 });
    console.log('public/img/continente-nevado.jpg');
  }
} finally {
  await browser.close();
}
