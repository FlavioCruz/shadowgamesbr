// Gera um save REAL com o código de uma versão do jogo: injeta um estado de partida (no formato
// antigo, que todas as versões leem), deixa o jogo cavar e gravar, e copia o que ele gravou.
// Uso: com o preview rodando, node scripts/make-save-fixture.mjs http://localhost:4173/continente-nevado/ tests/fixtures/save-vX.Y.Z.json
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const [url, out] = process.argv.slice(2);
const seed = { s: {
  px: 0, pz: 150, started: true, money: 12345.5, earned: 2e9, motor: 12, lines: 5, deco: 3, tool: 2, sled: 2, fup: [3, 1],
  boots: 2, auto: true, det: true, help: [5, 3, 1, 0, 0, 0, 0, 0, 0], own: [true, true, false, false, false, false, false],
  cur: 0, vc: [3, 0, 0, 0, 0, 0, 0], vp: { x: 6, z: 140, yaw: 0.5, alt: 25 }, postos: [{ x: 10, z: 140 }], chests: ['3,4'],
  hop: 2.5, men: 0, stock: 0, remP: 1000, remH: 5e6, day: 0.5 } };
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 1000, height: 600 } });
await ctx.addInitScript((s) => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('continenteNevado.v1', s); } }, JSON.stringify(seed));
const p = await ctx.newPage(); p.setDefaultTimeout(90000);
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(url, { waitUntil: 'networkidle' });
await p.click('#play');
await p.keyboard.down('f'); await p.waitForTimeout(12000); await p.keyboard.up('f');
await p.evaluate(() => dispatchEvent(new Event('pagehide'))); // o jogo grava no pagehide
await p.waitForTimeout(500);
const raw = await p.evaluate(() => localStorage.getItem('continenteNevado.v1'));
const d = JSON.parse(raw);
writeFileSync(out, JSON.stringify(d));
console.log(out, '| v:', d.v ?? '(sem)', '| app:', d.app ?? '(sem)', '| t:', d.t ?? '(sem)', '| buracos f2:', (d.f2 || []).length, 'c2:', (d.c2 || []).length,
  '| money:', d.s.money, '| bag:', d.s.bag, '| remP:', d.s.remP, '| erros:', errs);
await b.close();
