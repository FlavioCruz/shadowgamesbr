// node auditoria/ferramentas/transito.mjs <porto|rio> <pontos.json> [segundos por ponto]
// O trânsito em lugares movimentados: abre o jogo (servidor em http://localhost:5174), põe a câmara por cima de cada
// ponto, deixa o trânsito correr e lê o contador de batidas entre carros e os cruzamentos com semáforo carregados
// (window.__invicta.traffic()). A meta da Fase 3 é zero batidas.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [cityArg, pointsFile, secArg] = process.argv.slice(2);
const SECS = Number(secArg) || 120;
const CFG = { porto: { url: 'http://localhost:5174/a-invicta/', key: 'aInvicta.v1', start: 'aliados' }, rio: { url: 'http://localhost:5174/cidade-maravilhosa/', key: 'cidadeMaravilhosa.v1', start: 'drummond' } }[cityArg];
const points = JSON.parse(readFileSync(pointsFile, 'utf8'));
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.addInitScript(([k, s]) => localStorage.setItem(k, JSON.stringify({ v: 1, volume: 0, range: 2, scale: 1, sens: 1, fps: false, start: s, quality: 'baixo' })), [CFG.key, CFG.start]);
await page.goto(CFG.url);
await page.waitForFunction(() => window.__invicta?.mode === 'menu', null, { timeout: 180000 });
await page.click('#goPlay');
await page.waitForFunction(() => window.__invicta?.mode === 'play', null, { timeout: 120000 });
let total = 0;
for (const p of points) {
  const [x, z] = await page.evaluate(([a, b]) => window.__invicta.project(a, b), [p.lon, p.lat]);
  await page.evaluate(([a, b]) => window.__invicta.travel(a, b), [x, z]);
  await page.waitForFunction(() => window.__invicta.mode === 'play', null, { timeout: 120000 }).catch(() => {});
  const g = (await page.evaluate(([a, b]) => window.__invicta.surface(a, b, -1e9), [x, z]))?.y ?? 0;
  await page.evaluate(v => window.__invicta.look(...v), [x, g + 60, z + 40, x, g, z]);
  await page.waitForTimeout(8000);
  const a = await page.evaluate(() => window.__invicta.traffic());
  // o fluxo: a fração dos carros a andar e a velocidade média, a cada 10 s (para ver que não há engarrafamento parado)
  let moving = 0,
    speed = 0,
    near = 0,
    n = 0;
  for (let t = 0; t < SECS; t += 10) {
    await page.waitForTimeout(10000);
    const f = await page.evaluate(() => window.__invicta.traffic());
    moving += f.moving;
    // os carros que se veem: a menos de 150 m do ponto
    near += await page.evaluate(([a, b]) => window.__invicta.carsNear?.(a, b, 150) ?? 0, [x, z]);
    speed += f.speed;
    n++;
  }
  const b = await page.evaluate(() => window.__invicta.traffic());
  const hits = b.collisions - a.collisions;
  total += hits;
  console.log(`${p.id}: ${b.cars} carros, ${b.signals} cruzamentos com semáforo carregados, ${hits} batidas em ${SECS} s; a andar ${((100 * moving) / n).toFixed(0)}%, velocidade média ${((speed / n) * 3.6).toFixed(0)} km/h; parados há mais de 30 s no fim: ${b.stuck}; a menos de 150 m: ${(near / n).toFixed(1)} em média`);
}
console.log(`total: ${total} batidas em ${points.length} lugares`);
await browser.close();
