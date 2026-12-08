// As deformidades da malha das vias (pista, passeio, lancil, passadeira), como o jogo as monta (src/cidade/gen/roads.ts
// no worker): por triângulo, (1) torto: a face nem deitada nem de pé (a normal entre 26° e 78° da vertical; as ruas
// mais íngremes do Porto têm 17°, os lancis são verticais), (2) enterrado: o terreno (como o jogo o desenha, em
// triângulos) mais de 0,15 m acima do centro do triângulo (o chão a romper a pista ou o passeio), (3) no ar: o centro mais de 0,8 m acima do chão por baixo (fora
// das pontes, que têm tabuleiro). Conta a área de cada caso e junta os sítios (30 m).
// Uso: node --max-old-space-size=8000 auditoria/ferramentas/vias-malha.ts <dir dos blocos> [saida.json]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeChunk } from '../../src/cidade/data/format.ts';
import { setOrigin, unproject } from '../../src/cidade/data/geo.ts';
import { generateChunk } from '../../src/cidade/gen/chunk.ts';
import { Ground } from '../../src/cidade/world/ground.ts';

const [dir, out] = process.argv.slice(2);
const man = JSON.parse(readFileSync(`${dir}/manifest.json`, 'utf8'));
setOrigin(man.origin.lon, man.origin.lat);
const ground = new Ground();
const meshes: { ox: number; oz: number; pos: Float32Array; idx: Uint32Array; attr: Uint8Array }[] = [];
// o terreno como o jogo o desenha (dois triângulos por célula, diagonal de (i+1, j) a (i, j+1)): o físico é bilinear,
// e a diferença nas encostas chega a palmos
const terr = new Map<string, { n: number; step: number; heights: Float32Array }>();
const drawn = (x: number, z: number): number | null => {
  const cx = Math.floor(x / 500),
    cz = Math.floor(z / 500);
  const t = terr.get(`${cx}_${cz}`);
  if (!t) return null;
  const fx = (x - cx * 500) / t.step,
    fz = (z - cz * 500) / t.step;
  const i = Math.max(0, Math.min(t.n - 2, Math.floor(fx))),
    j = Math.max(0, Math.min(t.n - 2, Math.floor(fz)));
  const tx = fx - i,
    tz = fz - j,
    n = t.n,
    H = t.heights;
  const a = H[i + n * j],
    b = H[i + 1 + n * j],
    d = H[i + n * (j + 1)],
    e = H[i + 1 + n * (j + 1)];
  return tx + tz <= 1 ? a + (b - a) * tx + (d - a) * tz : e + (d - e) * (1 - tx) + (b - e) * (1 - tz);
};
const files = readdirSync(dir).filter(f => /^chunk_-?\d+_-?\d+\.bin$/.test(f));
for (const f of files) {
  const b = gunzipSync(readFileSync(`${dir}/${f}`));
  const c = generateChunk(decodeChunk(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)));
  if (!c.terrain) continue;
  if (c.roads?.idx.length) meshes.push({ ox: c.cx * 500, oz: c.cz * 500, pos: c.roads.pos, idx: c.roads.idx, attr: c.roads.attr });
  c.buildings = c.roads = null;
  ground.add(`${c.cx}_${c.cz}`, c);
  terr.set(`${c.cx}_${c.cz}`, c.terrain);
}
type Why = 'torto' | 'enterrado' | 'no ar';
const area: Record<string, number> = { total: 0, torto: 0, enterrado: 0, 'no ar': 0 };
const hits: { x: number; z: number; a: number; why: Why; cls: number; dy: number }[] = [];
const byCls: Record<number, Record<string, number>> = {};
for (const m of meshes) {
  const P = m.pos;
  for (let t = 0; t < m.idx.length; t += 3) {
    const i = m.idx[t] * 3,
      j = m.idx[t + 1] * 3,
      k = m.idx[t + 2] * 3;
    const ux = P[j] - P[i],
      uy = P[j + 1] - P[i + 1],
      uz = P[j + 2] - P[i + 2];
    const vx = P[k] - P[i],
      vy = P[k + 1] - P[i + 1],
      vz = P[k + 2] - P[i + 2];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-6) continue;
    const a = nl / 2;
    const cy = Math.abs(ny / nl);
    const x = (P[i] + P[j] + P[k]) / 3 + m.ox,
      y = (P[i + 1] + P[j + 1] + P[k + 1]) / 3,
      z = (P[i + 2] + P[j + 2] + P[k + 2]) / 3 + m.oz;
    const cls = m.attr[(m.idx[t] * 4) | 0];
    // os lancis e as faces de pé não contam para a área de pista
    if (cy < 0.2) continue;
    area.total += a;
    let why: Why | null = null,
      dy = 0;
    if (cy < 0.9) why = 'torto';
    else {
      const s = ground.surface(x, z, y + 0.3, 0.6);
      const g = s && !s.deck ? drawn(x, z) : null;
      // (perto de um tabuleiro, de ponte ou de túnel, a via vai nele: as passagens inferiores a pé ficam abaixo do chão)
      const onDeck = ground.decksAt(x, z).some(d => d.d < d.half + 1);
      if (s && !onDeck) {
        dy = y - (g ?? s.y);
        if (dy < -0.15) why = 'enterrado';
        else if (dy > 0.8 && !s.deck) why = 'no ar';
      }
    }
    if (!why) continue;
    area[why] += a;
    (byCls[cls] ??= {})[why] = (byCls[cls]?.[why] ?? 0) + a;
    hits.push({ x, z, a, why, cls, dy });
  }
}
console.log(`malha das vias: ${(area.total / 1e6).toFixed(2)} km² de faces deitadas`);
for (const w of ['torto', 'enterrado', 'no ar']) console.log(`  ${w.padEnd(10)} ${area[w].toFixed(0).padStart(8)} m² (${((100 * area[w]) / area.total).toFixed(3)}%)`);
const CLS = ['autoestrada', 'via rápida', 'principal', 'secundária', 'terciária', 'residencial', 'serviço', 'pedonal', 'caminho', 'escadas', 'elétrico', 'comboio', 'ciclovia', 'trilho', 'passadeira'];
for (const [c, v] of Object.entries(byCls)) console.log(`    ${(CLS[Number(c)] ?? c).padEnd(12)} ${Object.entries(v).map(([k, x]) => `${k} ${x.toFixed(0)} m²`).join(', ')}`);
// sítios
const sites: { x: number; z: number; a: number; why: Record<string, number>; dy: number; cls: Record<number, number> }[] = [];
const grid = new Map<string, typeof sites>();
for (const h of hits) {
  const gi = Math.floor(h.x / 30),
    gj = Math.floor(h.z / 30);
  let s: (typeof sites)[number] | undefined;
  for (let dj = -1; dj <= 1 && !s; dj++) for (let di = -1; di <= 1 && !s; di++) s = grid.get(`${gi + di}_${gj + dj}`)?.find(q => Math.hypot(q.x - h.x, q.z - h.z) < 30);
  if (!s) {
    sites.push((s = { x: h.x, z: h.z, a: 0, why: {}, dy: 0, cls: {} }));
    grid.set(`${gi}_${gj}`, [...(grid.get(`${gi}_${gj}`) ?? []), s]);
  }
  s.a += h.a;
  s.why[h.why] = (s.why[h.why] ?? 0) + h.a;
  s.cls[h.cls] = (s.cls[h.cls] ?? 0) + h.a;
  if (Math.abs(h.dy) > Math.abs(s.dy)) s.dy = h.dy;
}
sites.sort((p, q) => q.a - p.a);
const rows = sites.map(s => {
  const [lon, lat] = unproject(s.x, s.z);
  const top = Number(Object.entries(s.cls).sort((p, q) => q[1] - p[1])[0][0]);
  return { via: CLS[top] ?? String(top), lon: +lon.toFixed(6), lat: +lat.toFixed(6), x: Math.round(s.x), z: Math.round(s.z), m2: Math.round(s.a), causas: Object.fromEntries(Object.entries(s.why).map(([k, v]) => [k, Math.round(v)])), dy: +s.dy.toFixed(2) };
});
console.log(`${sites.length} sítios; os maiores:`);
for (const r of rows.slice(0, 30)) console.log(`  ${r.via.padEnd(11)} ${String(r.m2).padStart(6)} m² ${JSON.stringify(r.causas).padEnd(40)} dy ${String(r.dy).padStart(6)}  ${r.lat},${r.lon}  (${r.x}, ${r.z})`);
if (out) writeFileSync(out, JSON.stringify(rows, null, 1));
