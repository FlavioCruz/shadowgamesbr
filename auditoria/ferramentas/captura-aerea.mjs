// node tests/.aereo.mjs <porto|rio> <pontos.json> <saida>: de cima (400 m, 641 x 481 m no chão, norte para cima) e oblíqua (do sul, a 150 m)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [cityArg, pointsFile, out] = process.argv.slice(2);
const CFG = { porto: { url: 'http://localhost:5174/a-invicta/', key: 'aInvicta.v1', start: 'sao-bento' }, rio: { url: 'http://localhost:5174/cidade-maravilhosa/', key: 'cidadeMaravilhosa.v1', start: 'drummond' } }[cityArg];
const points = JSON.parse(readFileSync(pointsFile, 'utf8'));
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
await page.addInitScript(([k, s]) => localStorage.setItem(k, JSON.stringify({ v: 1, volume: 0, range: 2, scale: 1, sens: 1, fps: false, start: s, quality: 'alto' })), [CFG.key, CFG.start]);
await page.goto(CFG.url);
await page.waitForFunction(() => window.__invicta?.mode === 'menu', null, { timeout: 180000 });
await page.waitForTimeout(1500);
await page.click('#goPlay');
await page.waitForFunction(() => window.__invicta?.mode === 'play', null, { timeout: 120000 });
await page.addStyleTag({ content: '#hud, .hud, #minimap, .minimap, #place, .toast { display: none !important; }' }).catch(() => {});
for (const p of points) {
  const [x, z] = await page.evaluate(([a, b]) => window.__invicta.project(a, b), [p.lon, p.lat]);
  await page.evaluate(() => window.__invicta.look());
  await page.evaluate(([a, b]) => window.__invicta.travel(a, b), [x, z]);
  await page.waitForFunction(() => window.__invicta.mode === 'play', null, { timeout: 120000 }).catch(() => {});
  await page.evaluate(() => window.__invicta.setHour(13));
  await page.waitForTimeout(2500);
  // o tempo (0 sol, 1 nublado, 2 chuva), se o ponto o pede
  // (sol, se o ponto não pede outro: o tempo muda sozinho a cada 3 horas do jogo e as medidas de cor variavam)
  await page.evaluate(v => window.__invicta.setWeather(v), p.weather ?? 0);
  const g = (await page.evaluate(([a, b]) => window.__invicta.surface(a, b, -1e9), [x, z]))?.y ?? 0;
  if (!p.only || p.only === 'top') {
    await page.evaluate(v => window.__invicta.look(...v), [x, g + 400, z + 0.5, x, g, z]);
    await page.waitForTimeout(9000);
    await page.screenshot({ path: `${out}-${p.id}-top.png` });
  }
  await page.evaluate(() => window.__invicta.setHour(13));
  const h = ((p.from ?? 180) * Math.PI) / 180; // de onde se olha (rumo da câmara em relação ao alvo): 180 = do sul
  const d = p.dist ?? 230, up = p.up ?? 150;
  await page.evaluate(v => window.__invicta.look(...v), [x + Math.sin(h) * d, g + up, z - Math.cos(h) * d, x, g + (p.aim ?? 5), z]);
  await page.waitForTimeout(7000);
  await page.screenshot({ path: `${out}-${p.id}-obl.png` });
  console.log(p.id, JSON.stringify({ x: Math.round(x), z: Math.round(z), g: Math.round(g * 10) / 10 }));
}
await browser.close();
