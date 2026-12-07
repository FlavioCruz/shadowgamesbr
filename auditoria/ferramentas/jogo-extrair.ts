// node dump.ts <jogo>/<escala> <saida.json>: o que esta nos blocos do jogo, para cruzar com os dados publicos
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk } = await import(R + 'src/cidade/data/format.ts');
const [target, out] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
const res: any = { manifest: { origin: manifest.origin, range: manifest.range, bbox: manifest.bbox, places: manifest.places, landmarks: manifest.landmarks, pois: manifest.pois?.length, areas: manifest.areas?.length }, roads: [], decks: [], rail: [], graph: {}, buildings: [], props: {}, signals: [], busStops: [], trees: { total: 0, byKind: {} }, grid: {}, crossings: 0, labels: 0, bytes: {} };
const G = 100; // grelha de 100 m: arvores, chao
const grid = new Map<string, number[]>(); // [trees, urban, grass, sand, rock, forest, water, bArea, bVol, nB, yard]
const cell = (x: number, z: number) => { const k = `${Math.floor(x / G)},${Math.floor(z / G)}`; let c = grid.get(k); if (!c) grid.set(k, (c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])); return c; };
const terr = new Map<string, any>();
let n = 0;
for (const key of manifest.chunks) {
  const raw = gunzipSync(readFileSync(`${dir}chunk_${key}.bin`));
  const c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const ox = c.cx * 500, oz = c.cz * 500;
  if (c.terrain) {
    terr.set(key, c.terrain);
    const t = c.terrain;
    for (let j = 0; j < t.n - 1; j++) for (let i = 0; i < t.n - 1; i++) { const g = t.ground[i + t.n * j]; cell(ox + i * t.step, oz + j * t.step)[g === 6 ? 10 : 1 + g]++; }
  }
  for (let i = 0; i < c.trees.length; i += 6) { cell(ox + c.trees[i], oz + c.trees[i + 2])[0]++; res.trees.total++; const k = c.trees[i + 5]; res.trees.byKind[k] = (res.trees.byKind[k] || 0) + 1; }
  for (let i = 0; i < c.lamps.length; i += 4) {
    const code = Math.floor((c.lamps[i + 3] + 50) / 100);
    res.props[code] = (res.props[code] || 0) + 1;
    if (code === 5) res.signals.push([Math.round(ox + c.lamps[i]), Math.round(oz + c.lamps[i + 2])]);
    if (code === 6) res.busStops.push([Math.round(ox + c.lamps[i]), Math.round(oz + c.lamps[i + 2])]);
  }
  for (const p of c.plans ?? []) {
    res.buildings.push([p.id, Math.round(p.cx), Math.round(p.cz), Math.round(p.area), Math.round(p.h * 10) / 10, p.st.cell, p.st.roof, p.lm ? 1 : 0, p.st.spire]);
    const g = cell(p.cx, p.cz); g[7] += p.area; g[8] += p.area * p.h; g[9]++;
  }
  for (const p of c.roadPlans?.plans ?? []) {
    const pts: number[] = []; const i0 = p.ctxPrev ? 1 : 0, i1 = p.pts.length / 2 - (p.ctxNext ? 1 : 0);
    for (let i = i0; i < i1; i++) pts.push(Math.round(p.pts[i * 2] * 10) / 10, Math.round(p.pts[i * 2 + 1] * 10) / 10);
    res.roads.push({ cls: p.attr[0], fl: p.attr[1], lanes: p.attr[2], w: p.attr[3] / 4, sw: p.sw, pts });
  }
  res.crossings += c.roadPlans?.crossings.length ?? 0;
  for (const d of c.decks) {
    const pts: number[] = [];
    for (let i = 0; i < d.pts.length; i += 3) pts.push(Math.round((ox + d.pts[i]) * 10) / 10, Math.round(d.pts[i + 1] * 10) / 10, Math.round((oz + d.pts[i + 2]) * 10) / 10);
    res.decks.push({ kind: d.kind, layer: d.layer, w: d.width, pts, key });
  }
  if (c.graph) {
    const g = c.graph;
    for (let e = 0; e < g.edges.length / 2; e++) {
      const a = g.edges[e * 2], b = g.edges[e * 2 + 1];
      const cls = g.info[e * 4], kind = g.info[e * 4 + 2];
      const len = Math.hypot(g.nodes[a * 3] - g.nodes[b * 3], g.nodes[a * 3 + 2] - g.nodes[b * 3 + 2]);
      const k = cls >= 10 ? `rail${kind}` : `road${cls}`;
      res.graph[k] = (res.graph[k] || 0) + len;
      if (cls >= 10) res.rail.push([kind, Math.round(ox + g.nodes[a * 3]), Math.round(g.nodes[a * 3 + 1] * 10) / 10, Math.round(oz + g.nodes[a * 3 + 2]), Math.round(ox + g.nodes[b * 3]), Math.round(g.nodes[b * 3 + 1] * 10) / 10, Math.round(oz + g.nodes[b * 3 + 2])]);
    }
  }
  res.labels += c.labels.length;
  if (++n % 400 === 0) console.log(n, '/', manifest.chunks.length);
}
// a altura do terreno por baixo de cada ponto dos tabuleiros
const hAt = (x: number, z: number): number | null => {
  const cx = Math.floor(x / 500), cz = Math.floor(z / 500);
  const t = terr.get(`${cx}_${cz}`); if (!t) return null;
  const fx = Math.min(t.n - 1.001, (x - cx * 500) / t.step), fz = Math.min(t.n - 1.001, (z - cz * 500) / t.step);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = i + t.n * j, h = t.heights;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + t.n] * (1 - u) + h[k + t.n + 1] * u) * v;
};
for (const d of res.decks) { d.g = []; for (let i = 0; i < d.pts.length; i += 3) { const g = hAt(d.pts[i], d.pts[i + 2]); d.g.push(g === null ? null : Math.round(g * 10) / 10); } }
res.grid = Object.fromEntries([...grid].map(([k, v]) => [k, v.map(x => Math.round(x))]));
writeFileSync(out, JSON.stringify(res));
console.log(out, 'vias', res.roads.length, 'tabuleiros', res.decks.length, 'predios', res.buildings.length, 'arvores', res.trees.total, JSON.stringify(res.trees.byKind), 'objetos', JSON.stringify(res.props), 'grafo(km)', JSON.stringify(Object.fromEntries(Object.entries(res.graph).map(([k, v]) => [k, Math.round((v as number) / 100) / 10]))));
