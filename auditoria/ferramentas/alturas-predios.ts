// A regra que adivinha os andares (guessFloors) contra os predios do OSM que tem altura real (tag height)
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
const R = new URL('../../', import.meta.url).href;
const A = fileURLToPath(new URL('../trabalho/', import.meta.url));
const { useCity } = await import(R + 'pipeline/cidade/city.ts');
const { FLOOR } = await import(R + 'src/cidade/data/atlas.ts');
const def = await useCity('rio');
const osm = JSON.parse(readFileSync(A + 'rio-osm.json', 'utf8'));
const real = new Map<number, number>();
for (const w of osm.ways) if (w.b && w.tags.height && !w.tags['building:part']) { const h = parseFloat(w.tags.height); if (h > 2 && h < 300) real.set(w.id, h); }
const game = JSON.parse(readFileSync(A + 'rio-game.json', 'utf8'));
let n = 0, sumAbs = 0, within3 = 0, within6 = 0, tallMissed = 0, tall = 0, lowAsTall = 0, low = 0, sumReal = 0, sumPred = 0;
const bins: Record<string, number[]> = {};
const RS = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95];
for (const [id, x, z, area, h] of game.buildings) {
  const hr = real.get(id); if (hr === undefined) continue;
  n++; sumReal += hr;
  if (hr >= 25) tall++; else if (hr <= 10) low++;
  const b = hr < 7 ? '<7 m' : hr < 13 ? '7-13 m' : hr < 25 ? '13-25 m' : hr < 45 ? '25-45 m' : '>45 m';
  bins[b] ??= [0, 0, 0];
  for (const r of RS) {
    const hp = def.guessFloors!(area, r, x, z) * FLOOR + 1;
    const e = Math.abs(hp - hr);
    sumAbs += e / RS.length; sumPred += hp / RS.length;
    if (e <= 3.2) within3 += 1 / RS.length;
    if (e <= 6.4) within6 += 1 / RS.length;
    if (hr >= 25 && hp < 13) tallMissed += 1 / RS.length;
    if (hr <= 10 && hp >= 19) lowAsTall += 1 / RS.length;
    bins[b][1] += e / RS.length; bins[b][2] += (hp - hr) / RS.length;
  }
  bins[b][0]++;
}
console.log('predios do OSM com altura real que estao no jogo:', n, '| FLOOR', FLOOR);
console.log('altura media real %s m; adivinhada %s m'.replace('%s', (sumReal / n).toFixed(1)).replace('%s', (sumPred / n).toFixed(1)));
console.log('erro absoluto medio da regra: ' + (sumAbs / n).toFixed(1) + ' m | acerta ate 1 andar: ' + (100 * within3 / n).toFixed(1) + '% | ate 2 andares: ' + (100 * within6 / n).toFixed(1) + '%');
console.log('predios altos de verdade (>=25 m): ' + tall + '; a regra da <13 m em ' + (100 * tallMissed / tall).toFixed(1) + '%');
console.log('predios baixos de verdade (<=10 m): ' + low + '; a regra da >=19 m em ' + (100 * lowAsTall / low).toFixed(1) + '%');
for (const [k, v] of Object.entries(bins)) console.log('  real ' + k + ': n ' + v[0] + ', erro abs medio ' + (v[1] / v[0]).toFixed(1) + ' m, vies ' + (v[2] / v[0]).toFixed(1) + ' m');
// quantos predios do jogo tem altura de dado real
console.log('predios do jogo:', game.buildings.length, '| com altura do OSM:', n, '=', (100 * n / game.buildings.length).toFixed(1) + '%');
