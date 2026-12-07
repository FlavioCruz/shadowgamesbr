// node tests/.compare2.mjs <porto|rio> <pontos.json> <saida>: como .compare.mjs, com a hora fixa e o carro do jogador atrás da câmara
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
for (const p of points) {
  const [x, z] = await page.evaluate(([a, b]) => window.__invicta.project(a, b), [p.lon, p.lat]);
  const h = (p.heading * Math.PI) / 180;
  await page.evaluate(() => window.__invicta.look());
  await page.evaluate(([a, b]) => window.__invicta.travel(a, b), [x - Math.sin(h) * 35, z + Math.cos(h) * 35]);
  await page.waitForFunction(() => window.__invicta.mode === 'play', null, { timeout: 120000 }).catch(() => {});
  await page.evaluate(v => window.__invicta.setHour(v), p.hour ?? 14);
  // o tempo (0 sol, 1 nublado, 2 chuva), se o ponto o pede
  if (p.weather != null) await page.evaluate(v => window.__invicta.setWeather(v), p.weather);
  await page.waitForTimeout(2500);
  const g = (await page.evaluate(([a, b]) => window.__invicta.surface(a, b), [x, z]))?.y ?? 0;
  await page.evaluate(v => window.__invicta.look(...v), [x, g + 1.6, z, x + Math.sin(h) * 30, g + 2.5, z - Math.cos(h) * 30]);
  // (ESPERA=ms para o trânsito encher depois da viagem)
  await page.waitForTimeout(Number(process.env.ESPERA) || 5000);
  await page.screenshot({ path: `${out}-${p.id}.png` });
  console.log(p.id, JSON.stringify({ x: Math.round(x), z: Math.round(z), g: Math.round(g) }));
}
await browser.close();
