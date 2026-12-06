// node tests/.modelos.mjs <porto|rio> <saida>: de perto, o carro do jogador, o boneco do jogador e um peão
import { chromium } from 'playwright';
const [cityArg, out] = process.argv.slice(2);
const CFG = { porto: { url: 'http://localhost:5174/a-invicta/', key: 'aInvicta.v1', start: 'aliados' }, rio: { url: 'http://localhost:5174/cidade-maravilhosa/', key: 'cidadeMaravilhosa.v1', start: 'boulevard' } }[cityArg];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
await page.addInitScript(([k, s]) => localStorage.setItem(k, JSON.stringify({ v: 1, volume: 0, range: 2, scale: 1, sens: 1, fps: false, start: s, quality: 'ultra' })), [CFG.key, CFG.start]);
await page.goto(CFG.url);
await page.waitForFunction(() => window.__invicta?.mode === 'menu', null, { timeout: 180000 });
await page.waitForTimeout(1500);
await page.click('#goPlay');
await page.waitForFunction(() => window.__invicta?.mode === 'play', null, { timeout: 120000 });
await page.evaluate(() => window.__invicta.setHour(15));
await page.waitForTimeout(6000);
await page.screenshot({ path: `${out}-jogo-carro.png` });
const ring = async (name, c, r, h, aim, angles) => {
  for (const a of angles) {
    const t = (a * Math.PI) / 180;
    await page.evaluate(v => window.__invicta.look(...v), [c.x + Math.sin(t) * r, c.y + h, c.z + Math.cos(t) * r, c.x, c.y + aim, c.z]);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}-${name}-${a}.png`, clip: { x: 162, y: 84, width: 700, height: 600 } });
  }
};
let me = await page.evaluate(() => window.__invicta.player());
await ring('carro', me, 5.2, 1.5, 0.7, [40, 220]);
await page.evaluate(() => window.__invicta.look());
await page.evaluate(() => window.__invicta.leaveCar());
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}-jogo-ape.png` });
me = await page.evaluate(() => window.__invicta.player());
await ring('boneco', me, 2.4, 1.3, 0.95, [30, 210]);
await page.evaluate(() => window.__invicta.pedPause(true));
const peds = await page.evaluate(() => window.__invicta.peds(40));
const near = peds.map(p => ({ ...p, d: Math.hypot(p.x - me.x, p.z - me.z) })).sort((a, b) => a.d - b.d)[0];
if (near) await ring('peao', near, 2.4, 1.3, 0.95, [30, 210]);
console.log(JSON.stringify({ me, peds: peds.length, near }));
await browser.close();
