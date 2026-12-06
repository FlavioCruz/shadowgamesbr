// node mesh.ts <jogo>/<escala> <saida.json>: verificacoes automaticas da construcao (malhas e relevo) em todos os blocos
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk } = await import(R + 'src/cidade/data/format.ts');
const geo = await import(R + 'src/cidade/data/geo.ts');
const [target, out] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
geo.setOrigin(manifest.origin.lon, manifest.origin.lat);
const ll = (x: number, z: number) => geo.unproject(x, z).map((v: number) => Math.round(v * 1e6) / 1e6);
const cache = new Map<string, any>();
const load = (key: string) => {
  if (cache.has(key)) return cache.get(key);
  const f = `${dir}chunk_${key}.bin`;
  let c = null;
  if (existsSync(f)) { const raw = gunzipSync(readFileSync(f)); c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)); }
  cache.set(key, c);
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  return c;
};
const S: any = { chunks: 0, terrain: { step3: 0, step6: 0, step10: 0, cells: 0, seam: 0, seamMax: 0, waterHigh: 0, urbanBelowSea: 0 }, build: { n: 0, overlapPairs: 0, onRoad: 0, onRail: 0, base3: 0, base6: 0, base10: 0, base10sem: 0, floating: 0, buried: 0, tiny: 0, needle: 0, thin: 0, huge: 0, h3: 0 }, road: { segs: 0, lenKm: 0, grade15: 0, grade25: 0, grade40: 0, cross8: 0, cross15: 0, wet: 0, kmGrade15: 0, kmCross8: 0 }, tree: { n: 0, inBuilding: 0, onRoad: 0, onRail: 0, inWater: 0 }, prop: { n: 0, onRoad: 0, inBuilding: 0 }, deck: { n: 0, grade12: 0, grade20: 0, buried: 0 } };
const EX: any = { step: [], overlap: [], onRoad: [], base: [], floating: [], needle: [], grade: [], cross: [], deckGrade: [], treeRoad: [], buried: [], deckBuried: [] };
const push = (k: string, score: number, x: number, z: number, extra: any = {}) => { EX[k].push({ s: Math.round(score * 10) / 10, ll: ll(x, z), ...extra }); if (EX[k].length > 400) { EX[k].sort((a: any, b: any) => b.s - a.s); EX[k].length = 200; } };
const N = 500;
let done = 0;
for (const key of manifest.chunks) {
  const c = load(key); if (!c) continue;
  S.chunks++;
  const ox = c.cx * 500, oz = c.cz * 500;
  const t = c.terrain;
  const hAt = (x: number, z: number): number => {
    // fora do bloco (os prédios que passam a borda), o terreno do bloco vizinho (antes ficava preso à borda)
    const kx = Math.floor(x / 500), kz = Math.floor(z / 500);
    if (kx !== c.cx || kz !== c.cz) {
      const e = load(`${kx}_${kz}`);
      const te = e?.terrain;
      if (te) {
        const fx = Math.max(0, Math.min(te.n - 1.001, (x - kx * 500) / te.step)), fz = Math.max(0, Math.min(te.n - 1.001, (z - kz * 500) / te.step));
        const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = i + te.n * j, h = te.heights;
        return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + te.n] * (1 - u) + h[k + te.n + 1] * u) * v;
      }
    }
    if (!t) return 0;
    const fx = Math.max(0, Math.min(t.n - 1.001, (x - ox) / t.step)), fz = Math.max(0, Math.min(t.n - 1.001, (z - oz) / t.step));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = i + t.n * j, h = t.heights;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + t.n] * (1 - u) + h[k + t.n + 1] * u) * v;
  };
  // --- relevo: degraus entre pontos vizinhos (4 m) fora de rocha/agua, e a emenda com o vizinho de leste
  if (t) {
    const n = t.n, h = t.heights, g = t.ground;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const k = i + n * j; S.terrain.cells++;
      if (g[k] === 3 || g[k] === 5) { if (g[k] === 5 && h[k] > 1.5) S.terrain.waterHigh++; continue; }
      if (g[k] === 0 && h[k] < -0.3) S.terrain.urbanBelowSea++;
      const d = Math.max(Math.abs(h[k + 1] - h[k]), Math.abs(h[k + n] - h[k]));
      if (d > 3) { S.terrain.step3++; if (d > 6) S.terrain.step6++; if (d > 10) S.terrain.step10++; if (d > 6 && g[k] === 0) push('step', d, ox + i * t.step, oz + j * t.step, { ground: g[k] }); }
    }
    const e = load(`${c.cx + 1}_${c.cz}`);
    if (e?.terrain) for (let j = 0; j < n; j++) { const d = Math.abs(h[n - 1 + n * j] - e.terrain.heights[n * j]); if (d > 0.05) { S.terrain.seam++; S.terrain.seamMax = Math.max(S.terrain.seamMax, d); } }
  }
  // --- mascaras de 1 m: via de carro (1), carril (2), predio (id+3)
  const road = new Uint8Array(N * N), bld = new Int32Array(N * N);
  const stamp = (x0: number, z0: number, x1: number, z1: number, half: number, v: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.7));
    for (let s = 0; s <= n; s++) {
      const x = x0 + (x1 - x0) * s / n - ox, z = z0 + (z1 - z0) * s / n - oz, r = Math.ceil(half);
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dz * dz > half * half) continue;
        const i = Math.floor(x) + dx, j = Math.floor(z) + dz;
        if (i >= 0 && j >= 0 && i < N && j < N) road[i + N * j] = Math.max(road[i + N * j], v);
      }
    }
  };
  for (const p of c.roadPlans?.plans ?? []) {
    const cls = p.attr[0], n = p.pts.length / 2;
    const i0 = p.ctxPrev ? 1 : 0, i1 = n - (p.ctxNext ? 1 : 0);
    const car = cls <= 6, rail = cls === 10 || cls === 11;
    for (let i = i0; i + 1 < i1; i++) {
      const x0 = p.pts[i * 2], z0 = p.pts[i * 2 + 1], x1 = p.pts[i * 2 + 2], z1 = p.pts[i * 2 + 3];
      const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.01) continue;
      if (car || rail) stamp(x0, z0, x1, z1, Math.max(0.5, p.half - 0.4), car ? 1 : 2);
      if (!car || cls === 6) continue;
      S.road.segs++; S.road.lenKm += L / 1000;
      const ya = (p.hL[i] + p.hR[i]) / 2, yb = (p.hL[i + 1] + p.hR[i + 1]) / 2;
      const cross = Math.abs(p.hL[i] - p.hR[i]) / (2 * p.half);
      if (cross > 0.08) { S.road.cross8++; S.road.kmCross8 += L / 1000; if (cross > 0.15) { S.road.cross15++; push('cross', cross * 100, x0, z0, { cls }); } }
      if (L >= 6) { const gr = Math.abs(yb - ya) / L; if (gr > 0.15) { S.road.grade15++; S.road.kmGrade15 += L / 1000; if (gr > 0.25) { S.road.grade25++; if (gr > 0.4) S.road.grade40++; push('grade', gr * 100, x0, z0, { cls }); } } }
      if (Math.min(p.hL[i], p.hR[i]) < -0.2) S.road.wet++;
    }
  }
  const inPoly = (x: number, z: number, r: number[][]) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins; } return ins; };
  const plans = c.plans ?? [];
  const pairs = new Map<string, number>();
  plans.forEach((p: any, pi: number) => {
    S.build.n++;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, per = 0;
    p.outer.forEach(([x, z]: number[], k: number) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); const q = p.outer[(k + 1) % p.outer.length]; per += Math.hypot(q[0] - x, q[1] - z); });
    let onRoad = 0, onRail = 0, cells = 0;
    for (let j = Math.max(0, Math.floor(z0 - oz)); j <= Math.min(N - 1, Math.floor(z1 - oz)); j++) for (let i = Math.max(0, Math.floor(x0 - ox)); i <= Math.min(N - 1, Math.floor(x1 - ox)); i++) {
      if (!inPoly(ox + i + 0.5, oz + j + 0.5, p.outer) || p.holes.some((h: number[][]) => inPoly(ox + i + 0.5, oz + j + 0.5, h))) continue;
      cells++;
      const k = i + N * j;
      if (road[k] === 1) onRoad++; else if (road[k] === 2) onRail++;
      // só os prédios no chão ocupam o chão (as coberturas e as partes no ar não: debaixo delas há via, bancos, árvores)
      if (p.bottom > p.gmin + 0.5) continue;
      if (bld[k]) { const pk = `${bld[k] - 1}|${pi}`; pairs.set(pk, (pairs.get(pk) || 0) + 1); } else bld[k] = pi + 1;
    }
    // só os prédios no chão: as coberturas e os prédios sobre uma passagem ficam por cima da via
    if (onRoad > 4 && onRoad > cells * 0.06 && p.bottom <= p.gmin + 0.5) { S.build.onRoad++; push('onRoad', onRoad, p.cx, p.cz, { id: p.id, area: Math.round(p.area), h: p.h }); }
    if (onRail > 4 && onRail > cells * 0.06) S.build.onRail++;
    // a base no terreno
    let gmin = Infinity, gmax = -Infinity;
    for (const [x, z] of p.outer) { const g = hAt(x, z); gmin = Math.min(gmin, g); gmax = Math.max(gmax, g); }
    const base = gmax - gmin;
    // o embasamento de pedra (gen/buildings.ts): o rés-do-chão (top - h) mais de 0,8 m acima do canto mais baixo
    const socle = !p.lm?.bowl && p.top - p.h - p.gmin > 0.8 && p.bottom < p.gmin;
    // a fundação à vista: o rés-do-chão acima do terreno mais baixo da planta (os prédios no ar, sobre pilares, e os
    // escavados na encosta não têm)
    const exposed = !p.lm?.bowl && p.bottom <= p.gmin + 0.5 && p.top - p.h - gmin > 0.8; // (as formas próprias, como as bancadas, descem cheias até ao chão)
    if (base > 3) { S.build.base3++; if (base > 6) S.build.base6++; if (base > 10) { S.build.base10++; if (!socle && exposed) { S.build.base10sem++; push('base', base, p.cx, p.cz, { id: p.id, area: Math.round(p.area), h: p.h }); } } }
    if (p.bottom > gmin + 0.5) { S.build.floating++; push('floating', p.bottom - gmin, p.cx, p.cz, { id: p.id }); }
    if (p.top < gmax + 1.5) { S.build.buried++; push('buried', gmax - p.top, p.cx, p.cz, { id: p.id, h: p.h }); }
    if (p.area < 6) S.build.tiny++;
    if (p.h < 2.4) S.build.h3++;
    if (p.h > 120) S.build.huge++;
    if (p.h / Math.sqrt(Math.max(1, p.area)) > 6 && p.h > 20 && !p.lm) { S.build.needle++; push('needle', p.h / Math.sqrt(p.area), p.cx, p.cz, { id: p.id, area: Math.round(p.area), h: p.h }); }
    if (p.area / (per * per) < 0.012 && p.area > 20) S.build.thin++;
  });
  for (const [pk, n] of pairs) { const [a, b] = pk.split('|').map(Number); const small = Math.min(plans[a].area, plans[b].area); if (n > 4 && n > small * 0.3) { S.build.overlapPairs++; push('overlap', n, plans[b].cx, plans[b].cz, { a: plans[a].id, b: plans[b].id, ha: plans[a].h, hb: plans[b].h }); } }
  // --- arvores e objetos
  for (let i = 0; i < c.trees.length; i += 6) {
    S.tree.n++;
    const x = Math.floor(c.trees[i]), z = Math.floor(c.trees[i + 2]);
    if (x < 0 || z < 0 || x >= N || z >= N) continue;
    const k = x + N * z;
    if (bld[k]) S.tree.inBuilding++;
    else if (road[k] === 1) { S.tree.onRoad++; if (EX.treeRoad.length < 300) push('treeRoad', 1, ox + c.trees[i], oz + c.trees[i + 2]); }
    else if (road[k] === 2) S.tree.onRail++;
    if (t && c.trees[i + 1] < -0.3) S.tree.inWater++;
  }
  for (let i = 0; i < c.lamps.length; i += 4) {
    S.prop.n++;
    const x = Math.floor(c.lamps[i]), z = Math.floor(c.lamps[i + 2]);
    if (x < 0 || z < 0 || x >= N || z >= N) continue;
    const k = x + N * z;
    const code = Math.floor((c.lamps[i + 3] + 50) / 100);
    if (bld[k] && code !== 1) S.prop.inBuilding++; else if (road[k] === 1) S.prop.onRoad++;
  }
  // --- tabuleiros: rampa e enterrados
  for (const d of c.decks) {
    if (d.kind === 2) continue;
    S.deck.n++;
    let worst = 0, bur = 0, bx = 0, bz = 0;
    for (let i = 0; i + 3 < d.pts.length; i += 3) {
      const L = Math.hypot(d.pts[i + 3] - d.pts[i], d.pts[i + 5] - d.pts[i + 2]);
      if (L > 2) worst = Math.max(worst, Math.abs(d.pts[i + 4] - d.pts[i + 1]) / L);
      const g = hAt(ox + d.pts[i], oz + d.pts[i + 2]);
      if (d.pts[i + 1] < g - 1.5 && g - d.pts[i + 1] > bur) (bur = g - d.pts[i + 1]), (bx = ox + d.pts[i]), (bz = oz + d.pts[i + 2]);
    }
    if (bur > 0) push('deckBuried', bur, bx, bz, { kind: d.kind });
    if (d.kind === 0 && worst > 0.12) { S.deck.grade12++; if (worst > 0.2) { S.deck.grade20++; push('deckGrade', worst * 100, ox + d.pts[0], oz + d.pts[2]); } }
    if (bur > 0) S.deck.buried++;
  }
  if (++done % 500 === 0) console.log(done, '/', manifest.chunks.length);
}
for (const k of Object.keys(EX)) { EX[k].sort((a: any, b: any) => b.s - a.s); EX[k].length = Math.min(EX[k].length, 60); }
writeFileSync(out, JSON.stringify({ S, EX }, null, 1));
console.log(JSON.stringify(S, (k, v) => typeof v === 'number' ? Math.round(v * 10) / 10 : v));
