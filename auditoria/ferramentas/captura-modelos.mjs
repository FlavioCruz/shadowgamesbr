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
// uma vista livre: o raio do meio do ecrã bate primeiro em algo entre lo e hi metros (senão a câmara está dentro de
// um prédio, encostada a um muro ou atrás de outro veículo)
const clear = async (lo, hi, mat) => {
  // (sem a malha do horizonte, as caixas da cidade ao longe, que o raio apanha também ao perto)
  const h = (await page.evaluate(() => window.__invicta.pick(0, 0))).filter(k => k.mat !== 'horizonte');
  // (e, se se sabe o material do que se quer ver, é ele o primeiro)
  const ok = h.length > 0 && h[0].d > lo && h[0].d < hi && (!mat || h[0].mat === mat);
  if (!ok && process.env.DEBUG) console.log('tapado', lo, hi, JSON.stringify(h.slice(0, 2).map(k => [k.mat, +k.d.toFixed(1)])));
  return ok;
};
const ring = async (name, c, r, h, aim, angles) => {
  for (const a0 of angles) {
    // o ângulo pedido ou, se estiver tapado, o mais perto dele que esteja livre
    let a = a0;
    for (const da of [0, 30, -30, 60, -60, 90, -90]) {
      a = a0 + da;
      const t = (a * Math.PI) / 180;
      await page.evaluate(v => window.__invicta.look(...v), [c.x + Math.sin(t) * r, c.y + h, c.z + Math.cos(t) * r, c.x, c.y + aim, c.z]);
      await page.waitForTimeout(1500);
      // (as pessoas podem não entrar no raio: basta nada à frente delas)
      if (await clear(r - 1.2, 1e9)) break;
    }
    await page.waitForTimeout(1000);
    a = a0;
    await page.screenshot({ path: `${out}-${name}-${a}.png`, clip: { x: 162, y: 84, width: 700, height: 600 } });
  }
};
// o jogo começa a pé: entra no carro estacionado mais perto
await page.evaluate(() => window.__invicta.nearestCar());
await page.waitForTimeout(2500);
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
// o autocarro e cada tipo de composição, a 3 m da caixa: de frente, de lado e a três quartos (o critério da Fase 6)
await page.evaluate(() => window.__invicta.trafficPause(true));
const SIZE = { bus: [12, 2.55, 3.2], 1: [7.3, 2.65, 3.35], 2: [8.5, 2.2, 3.05], 3: [25.3, 2.9, 3.9], 5: [8.5, 2.2, 3.05], 6: [22, 3.0, 3.8] };
const vehicle = async (name, v, [L, W, H], mat, front = false) => {
  // o relógio anda durante as capturas: a mesma hora em todas
  await page.evaluate(() => window.__invicta.setHour(15));
  const fx = -Math.sin(v.yaw),
    fz = -Math.cos(v.yaw);
  const views = [
    // (nas composições de vários módulos, atrás do primeiro está o segundo: só a frente)
    ['frente', (front ? [1] : [1, -1]).map(k => [k * fx * (L / 2 + 3), k * fz * (L / 2 + 3), k > 0 ? 'frente' : 'traseira']), 3],
    ['lado', [1, -1].map(sg => [sg * fz * (W / 2 + 3), -sg * fx * (W / 2 + 3), 'lado']), 3],
    ['tres-quartos', [1, -1].map(sg => [fx * (L / 2 + 2) + sg * fz * (W / 2 + 3), fz * (L / 2 + 2) - sg * fx * (W / 2 + 3), 'tres-quartos']), 4]
  ];
  for (const [tag, cands, dist] of views) {
    let ok = false;
    // dos dois lados, o que bate no veículo mais perto da distância pedida (o outro pode ser um muro ou a
    // composição da via ao lado)
    let best = null;
    for (const [dx, dz, label] of cands) {
      await page.evaluate(a => window.__invicta.look(...a), [v.x + dx, v.y + 1.7, v.z + dz, v.x, v.y + H * 0.5, v.z]);
      await page.waitForTimeout(1200);
      const h = (await page.evaluate(() => window.__invicta.pick(0, 0))).filter(k => k.mat !== 'horizonte');
      if (!h.length || h[0].mat !== mat || h[0].d < dist - 2 || h[0].d > dist + 3) continue;
      if (!best || Math.abs(h[0].d - dist) < Math.abs(best[3] - dist)) best = [dx, dz, label, h[0].d];
    }
    if (best) {
      const [dx, dz, label] = best;
      await page.evaluate(a => window.__invicta.look(...a), [v.x + dx, v.y + 1.7, v.z + dz, v.x, v.y + H * 0.5, v.z]);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${out}-${name}-${label}.png` });
      ok = true;
    }
    if (!ok) console.log(name, tag, 'sem vista livre');
    else views.ok = (views.ok ?? 0) + 1;
  }
  return views.ok ?? 0;
};
// o autocarro mais perto da câmara de agora
const bus = (await page.evaluate(() => window.__invicta.buses())).map(b => ({ ...b, d: Math.hypot(b.x - me.x, b.z - me.z) })).sort((a, b) => a.d - b.d)[0];
console.log('autocarro', JSON.stringify(bus));
if (bus) await vehicle('autocarro', bus, SIZE.bus, 'bus');
// as composições: a de cada tipo mais perto (viaja até ela se não houver nenhuma por perto)
const kinds = cityArg === 'porto' ? [1, 2, 3] : [6, 2, 3, 5];
const STOPS = { porto: { 1: [-8.6290, 41.1620], 2: [-8.6110, 41.1480], 3: [-8.6380, 41.1760] }, rio: { 6: [-43.2621, -22.8851], 2: [-43.1755, -22.9030], 3: [-43.2300, -22.9120], 5: [-43.1865, -22.9195] } }[cityArg];
for (const k of kinds) {
  let t = (await page.evaluate(() => window.__invicta.trains())).find(u => u.kind === k);
  if (!t) {
    await page.evaluate(() => window.__invicta.trafficPause(false));
    // a câmara volta ao jogador (as composições nascem perto da câmara, não do sítio da viagem)
    await page.evaluate(() => window.__invicta.look());
    const [x, z] = await page.evaluate(([a, b]) => window.__invicta.project(a, b), STOPS[k]);
    await page.evaluate(([a, b]) => window.__invicta.travel(a, b), [x, z]);
    await page.waitForFunction(() => window.__invicta.mode === 'play', null, { timeout: 120000 }).catch(() => {});
    for (let i = 0; i < 40 && !t; i++) {
      await page.waitForTimeout(1000);
      t = (await page.evaluate(() => window.__invicta.trains())).find(u => u.kind === k);
    }
    await page.evaluate(() => window.__invicta.trafficPause(true));
    t = (await page.evaluate(() => window.__invicta.trains())).find(u => u.kind === k) ?? t;
  }
  if (!t) {
    console.log('sem composição do tipo', k);
    continue;
  }
  // as outras composições do mesmo tipo, se esta estiver numa trincheira ou num túnel (sem vistas livres)
  const all = (await page.evaluate(() => window.__invicta.trains())).filter(u => u.kind === k);
  for (const u of [t, ...all.filter(u => u.x !== t.x || u.z !== t.z)].slice(0, 4)) if ((await vehicle(`carril${k}`, u, SIZE[k], 'carril', k !== 5)) >= 3) break;
}
console.log(JSON.stringify({ me, peds: peds.length, near, bus: !!bus }));
await browser.close();
