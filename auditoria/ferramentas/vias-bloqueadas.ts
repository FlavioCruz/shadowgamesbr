// Onde as vias ficam intransitáveis ou deformadas: percorre cada aresta do grafo (as ruas, cls ≤ 7) de metro a metro
// e testa o que o carro do jogo testa (src/cidade/play/car.ts): uma parede (sólido) entre +0,3 e +1,5 m do chão (de um
// muro, de um prédio a menos de 0,95 m do eixo, ou de um prédio por cima do eixo: 'prédio/eixo'),
// um degrau de mais de 0,7 m (beira de tabuleiro, vala de túnel), nenhum chão (buraco sem tabuleiro) e as lombas.
// Junta os pontos em sítios (30 m) e lista os piores, com lon/lat.
// Uso: node --max-old-space-size=8000 auditoria/ferramentas/vias-bloqueadas.ts <dir dos blocos> [saida.json]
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
// só os muros e os aquedutos (os sólidos que vêm feitos do mapa; os dos prédios faz o worker): para dizer de quem é a parede
const walls = new Ground();
const graphs: { ox: number; oz: number; g: NonNullable<ReturnType<typeof decodeChunk>['graph']> }[] = [];
const files = readdirSync(dir).filter(f => /^chunk_-?\d+_-?\d+\.bin$/.test(f));
let k = 0;
for (const f of files) {
  const b = gunzipSync(readFileSync(`${dir}/${f}`));
  const raw = decodeChunk(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  if (!raw.terrain) continue;
  walls.add(`${raw.cx}_${raw.cz}`, { ...raw, decks: [] });
  const c = generateChunk(raw);
  c.buildings = c.roads = null;
  ground.add(`${c.cx}_${c.cz}`, c);
  if (c.graph) graphs.push({ ox: c.cx * 500, oz: c.cz * 500, g: c.graph });
  if (++k % 200 === 0) console.error(`${k}/${files.length} blocos`);
}
const NAMES = ['autoestrada', 'via rápida', 'principal', 'secundária', 'terciária', 'residencial', 'serviço', 'pedonal'];
interface Hit {
  x: number;
  z: number;
  y: number;
  cls: number;
  why: 'muro' | 'prédio' | 'prédio/eixo' | 'degrau' | 'buraco' | 'lomba';
  dy: number;
}
const hits: Hit[] = [];
let sampled = 0;
// cada aresta de metro a metro, com a altura levada como o carro a leva: o chão achado a cada passo é o mais alto
// que não passe de +1,5 m (os pés a +0,9 e o degrau de 0,6), e um salto de mais de 0,7 m num metro é um degrau
// (parede para quem sobe, queda para quem desce); uma lomba é a segunda diferença acima de 0,3 m (um ressalto
// que o carro sente)
for (const { ox, oz, g } of graphs) {
  for (let e = 0; e < g.edges.length / 2; e++) {
    const cls = g.info[e * 4];
    if (cls > 7) continue;
    const a = g.edges[e * 2],
      b = g.edges[e * 2 + 1];
    const ax = g.nodes[a * 3] + ox,
      ay = g.nodes[a * 3 + 1],
      az = g.nodes[a * 3 + 2] + oz;
    const bx = g.nodes[b * 3] + ox,
      by = g.nodes[b * 3 + 1],
      bz = g.nodes[b * 3 + 2] + oz;
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 6) continue;
    const n = Math.round(len);
    // as pontas (2 m) ficam de fora: nos cruzamentos as vias de alturas diferentes tocam-se
    let y = NaN,
      prev = NaN,
      prev2 = NaN;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (len * t < 2 || len * (1 - t) < 2) continue;
      const x = ax + (bx - ax) * t,
        z = az + (bz - az) * t;
      if (!ground.has(x, z)) {
        y = NaN;
        continue;
      }
      if (Number.isNaN(y)) y = ay + (by - ay) * t;
      sampled++;
      const s = ground.surface(x, z, y + 0.9);
      if (!s) {
        hits.push({ x, z, y, cls, why: 'buraco', dy: 0 });
        continue;
      }
      const dy = s.y - y;
      if (Math.abs(dy) > 0.7 && !Number.isNaN(prev)) hits.push({ x, z, y, cls, why: 'degrau', dy });
      else if (!Number.isNaN(prev2) && Math.abs(s.y - 2 * prev + prev2) > 0.3) hits.push({ x, z, y, cls, why: 'lomba', dy: s.y - 2 * prev + prev2 });
      else if (ground.push(x, z, 0.95, s.y + 0.3, s.y + 1.5)) hits.push({ x, z, y, cls, why: walls.push(x, z, 0.95, s.y + 0.3, s.y + 1.5) ? 'muro' : ground.push(x, z, 0.05, s.y + 0.3, s.y + 1.5) ? 'prédio/eixo' : 'prédio', dy: 0 });
      prev2 = prev;
      prev = s.y;
      y = s.y;
    }
  }
}
// sítios: junta os pontos a menos de 30 m
const sites: { x: number; z: number; n: number; cls: number; why: Record<string, number>; dy: number; y: number }[] = [];
const near = new Map<string, typeof sites>();
for (const h of hits) {
  const gi = Math.floor(h.x / 30),
    gj = Math.floor(h.z / 30);
  let s: (typeof sites)[number] | undefined;
  for (let dj = -1; dj <= 1 && !s; dj++) for (let di = -1; di <= 1 && !s; di++) s = near.get(`${gi + di}_${gj + dj}`)?.find(q => Math.hypot(q.x - h.x, q.z - h.z) < 30);
  if (!s) {
    sites.push((s = { x: h.x, z: h.z, n: 0, cls: h.cls, why: {}, dy: 0, y: h.y }));
    const k = `${gi}_${gj}`;
    near.set(k, [...(near.get(k) ?? []), s]);
  }
  s.n++;
  s.cls = Math.min(s.cls, h.cls);
  s.why[h.why] = (s.why[h.why] ?? 0) + 1;
  if (Math.abs(h.dy) > Math.abs(s.dy)) s.dy = h.dy;
}
sites.sort((p, q) => p.cls - q.cls || q.n - p.n);
console.log(`${sampled} pontos de via, ${hits.length} bloqueados (${((hits.length / sampled) * 100).toFixed(2)}%), ${sites.length} sítios`);
const byWhy: Record<string, number> = {};
for (const h of hits) byWhy[h.why] = (byWhy[h.why] ?? 0) + 1;
console.log('por causa:', JSON.stringify(byWhy));
const byCls: Record<string, Record<string, number>> = {};
for (const h of hits) (byCls[NAMES[h.cls]] ??= {})[h.why] = (byCls[NAMES[h.cls]]?.[h.why] ?? 0) + 1;
for (const [k, v] of Object.entries(byCls)) console.log(`  ${k.padEnd(11)} ${JSON.stringify(v)}`);
const rows = sites.map(s => {
  const [lon, lat] = unproject(s.x, s.z);
  return { lon: +lon.toFixed(6), lat: +lat.toFixed(6), x: Math.round(s.x), z: Math.round(s.z), y: +s.y.toFixed(1), via: NAMES[s.cls], pontos: s.n, causas: s.why, dy: +s.dy.toFixed(1) };
});
for (const r of rows.slice(0, 60)) console.log(`${r.via.padEnd(11)} ${String(r.pontos).padStart(4)} pts ${JSON.stringify(r.causas).padEnd(34)} dy ${String(r.dy).padStart(6)} y ${r.y}  ${r.lat},${r.lon}  (${r.x}, ${r.z})`);
if (out) writeFileSync(out, JSON.stringify(rows, null, 1));
