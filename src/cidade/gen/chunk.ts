/**
 * Monta o que o bloco traz por montar: os prédios a partir das plantas (paredes, telhados, pormenores,
 * fachadas em relevo e colisão), juntos às malhas que já vêm feitas (pontes, túneis, muros). Corre no worker
 * do jogo (gen/worker.ts) e nos testes (Node).
 */
import { CHUNK } from '../data/geo.ts';
import type { ChunkData, MeshData, BuildingPlan } from '../data/format.ts';
import { MeshBuilder } from './mesh.ts';
import { genBuilding, type BuildingSink } from './buildings.ts';
import { genWires } from './wires.ts';
import { pointInRing } from './geom.ts';
import { genRoad, genCrossing } from './roads.ts';

/** Junta duas malhas (as posições já estão no mesmo referencial, o canto do bloco). */
export function mergeMesh(a: MeshData | null, b: MeshData | null): MeshData | null {
  if (!a) return b;
  if (!b) return a;
  const cat = <T extends Float32Array | Int8Array | Uint8Array | Uint32Array>(x: T, y: T, make: new (n: number) => T): T => {
    const out = new make(x.length + y.length);
    out.set(x);
    out.set(y, x.length);
    return out;
  };
  const off = a.pos.length / 3;
  const idx = new Uint32Array(a.idx.length + b.idx.length);
  idx.set(a.idx);
  for (let i = 0; i < b.idx.length; i++) idx[a.idx.length + i] = b.idx[i] + off;
  return { pos: cat(a.pos, b.pos, Float32Array), nor: cat(a.nor, b.nor, Int8Array), uv: cat(a.uv, b.uv, Float32Array), attr: cat(a.attr, b.attr, Uint8Array), idx };
}

/**
 * As paredes meeiras: o lado do contorno que tem outro prédio colado do lado de fora (a 35 cm, em dois de
 * três pontos). Ficam cegas (as empenas) e sem peças em relevo.
 */
export function markParty(plans: BuildingPlan[]): void {
  const G = 20;
  const grid = new Map<number, BuildingPlan[]>();
  const key = (gx: number, gz: number) => gx * 65536 + gz;
  const boxes = plans.map(p => {
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of p.outer) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    return [x0, z0, x1, z1];
  });
  plans.forEach((p, k) => {
    const [x0, z0, x1, z1] = boxes[k];
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++)
      for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) {
        const kk = key(gx, gz);
        let l = grid.get(kk);
        if (!l) grid.set(kk, (l = []));
        l.push(p);
      }
  });
  const inOther = (self: BuildingPlan, x: number, z: number) => {
    for (const o of grid.get(key(Math.floor(x / G), Math.floor(z / G))) ?? []) if (o !== self && pointInRing(x, z, o.outer)) return true;
    return false;
  };
  for (const p of plans) {
    const n = p.outer.length;
    const bits = new Uint8Array(Math.ceil(n / 8));
    for (let i = 0; i < n; i++) {
      const [ax, az] = p.outer[i],
        [bx, bz] = p.outer[(i + 1) % n];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.5) continue;
      const nx = (bz - az) / len,
        nz = -(bx - ax) / len;
      let hits = 0;
      for (const t of [0.2, 0.5, 0.8]) if (inOther(p, ax + (bx - ax) * t + nx * 0.35, az + (bz - az) * t + nz * 0.35)) hits++;
      if (hits >= 2) bits[i >> 3] |= 1 << (i & 7);
    }
    p.party = bits;
  }
}

/** Monta as vias e os prédios das plantas no próprio bloco (e tira as plantas). */
export function generateChunk(data: ChunkData): ChunkData {
  const ox = data.cx * CHUNK,
    oz = data.cz * CHUNK;
  // as caixas (muros, cais, pilares): as mesmas faces que o gerador fazia, nas coordenadas do mundo (o uv do topo
  // depende delas)
  if (data.boxes?.length) {
    const m = new MeshBuilder(ox, oz);
    const b = data.boxes;
    for (let i = 0; i < b.length; i += 11) m.box(b[i] + ox, b[i + 1], b[i + 2] + oz, Math.cos(b[i + 3]), Math.sin(b[i + 3]), b[i + 4], b[i + 5], b[i + 6], [b[i + 7], b[i + 8], b[i + 9], b[i + 10]]);
    data.buildings = mergeMesh(data.buildings, m.data());
    data.boxes = undefined;
  }
  if (data.roadPlans) {
    const m = new MeshBuilder(ox, oz);
    // as ruas de peões (7) e os caminhos (8), sem os pontos de contexto das pontas (são do bloco vizinho)
    const walks: number[] = [];
    for (const p of data.roadPlans.plans) {
      const cls = p.attr[0];
      if (cls !== 7 && cls !== 8) continue;
      const n = p.pts.length / 2;
      const a = p.ctxPrev ? 1 : 0,
        b = p.ctxNext ? n - 2 : n - 1;
      if (b - a < 1) continue;
      walks.push(b - a + 1, cls, p.half);
      for (let k = a; k <= b; k++) walks.push(p.pts[k * 2], (p.hL[k] + p.hR[k]) / 2 + p.lift, p.pts[k * 2 + 1]);
    }
    if (walks.length) data.walks = Float32Array.from(walks);
    for (const p of data.roadPlans.plans) genRoad(p, m);
    for (const c of data.roadPlans.crossings) genCrossing(c, m);
    data.roads = mergeMesh(data.roads, m.data());
    data.roadPlans = undefined;
  }
  // os cabos das linhas elétricas
  if (data.wires?.length) {
    const m = new MeshBuilder(ox, oz);
    genWires(data.wires, m, ox, oz);
    data.buildings = mergeMesh(data.buildings, m.data());
    data.wires = undefined;
  }
  const plans = data.plans;
  if (!plans?.length) return data;
  markParty(plans);
  const sink: BuildingSink = { ox, oz, buildings: new MeshBuilder(ox, oz), details: [], facade: [], solids: [] };
  for (const p of plans) genBuilding(p, sink);
  data.buildings = mergeMesh(data.buildings, sink.buildings.data());
  const prev = data.details ?? new Float32Array(0);
  const details = new Float32Array(prev.length + sink.details.length);
  details.set(prev);
  details.set(sink.details, prev.length);
  data.details = details;
  data.facade = Float32Array.from(sink.facade);
  data.solids = data.solids.concat(sink.solids);
  data.plans = undefined;
  return data;
}
