/**
 * O horizonte (src/cidade/data/far.ts): o relevo e o chão numa grelha de 50 m, o casario baixo resumido em
 * cada ponto e os prédios altos ou grandes como caixas.
 */
import { CHUNK } from '../../src/cidade/data/geo.ts';
import { GROUND, type BuildingPlan } from '../../src/cidade/data/format.ts';
import { FAR_BOX, rgb565, type FarData } from '../../src/cidade/data/far.ts';
import type { Terrain } from './terrain.ts';
import type { ChunkSet } from './chunks.ts';

const STEP = 50;
/** Caixa a partir desta altura de parede ou desta área; abaixo, o casario entra no chão. */
const TALL = 10,
  BIG = 600;

type P2 = [number, number];

/** A orientação do lado mais comprido do contorno. */
function mainAngle(ring: P2[]): number {
  let best = 0,
    ang = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[(i + 1) % ring.length];
    const l = Math.hypot(bx - ax, bz - az);
    if (l > best) {
      best = l;
      ang = Math.atan2(bz - az, bx - ax);
    }
  }
  return ang;
}

/** As caixas de um prédio: uma (se a planta enche o retângulo) ou fatias ao longo do lado comprido. */
function planBoxes(p: BuildingPlan, ocx: number, ocz: number, out: number[]): void {
  const a = mainAngle(p.outer);
  const ux = Math.cos(a),
    uz = Math.sin(a);
  // para o referencial da planta: u ao longo, v através
  const loc = (r: P2[]) => r.map(([x, z]) => [(x - p.cx) * ux + (z - p.cz) * uz, -(x - p.cx) * uz + (z - p.cz) * ux] as P2);
  const rings = [loc(p.outer), ...p.holes.map(loc)];
  let u0 = Infinity,
    u1 = -Infinity,
    v0 = Infinity,
    v1 = -Infinity;
  for (const [u, v] of rings[0]) {
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  const L = u1 - u0,
    W = v1 - v0;
  if (L < 1 || W < 1) return;
  const base = p.gmin - 1.5,
    height = p.top - base;
  const col = rgb565(p.st.color[0], p.st.color[1], p.st.color[2]);
  const push = (cu: number, cv: number, hu: number, hv: number) => {
    const x = p.cx + cu * ux - cv * uz,
      z = p.cz + cu * uz + cv * ux;
    const dx = Math.max(-1, Math.min(1, ocx - Math.floor(x / CHUNK))),
      dz = Math.max(-1, Math.min(1, ocz - Math.floor(z / CHUNK)));
    out.push(x, z, hu, hv, a, base, height, col, p.st.cell, dx + 1 + 3 * (dz + 1));
  };
  if (p.area / (L * W) > 0.78 && !p.holes.length) {
    push((u0 + u1) / 2, (v0 + v1) / 2, L / 2, W / 2);
    return;
  }
  // fatias de ~8 m: em cada uma, os troços da linha do meio que estão dentro da planta
  const n = Math.max(1, Math.round(L / 8)),
    s = L / n;
  for (let k = 0; k < n; k++) {
    const uc = u0 + (k + 0.5) * s;
    const xs: number[] = [];
    for (const r of rings)
      for (let i = 0; i < r.length; i++) {
        const [au, av] = r[i],
          [bu, bv] = r[(i + 1) % r.length];
        if (au <= uc !== bu <= uc) xs.push(av + ((uc - au) / (bu - au)) * (bv - av));
      }
    xs.sort((m, q) => m - q);
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 1.5) push(uc, (xs[i] + xs[i + 1]) / 2, s / 2, (xs[i + 1] - xs[i]) / 2);
  }
}

export function buildFar(terrain: Terrain, chunks: ChunkSet): FarData {
  const r = chunks.range;
  const x0 = r.x0 * CHUNK,
    z0 = r.z0 * CHUNK;
  const w = Math.round(((r.x1 + 1 - r.x0) * CHUNK) / STEP) + 1,
    h = Math.round(((r.z1 + 1 - r.z0) * CHUNK) / STEP) + 1;
  const n = w * h;
  const height = new Float32Array(n),
    ground = new Uint8Array(n);
  // o chão: o tipo que mais aparece à volta de cada ponto (5 × 5 amostras a 10 m)
  const tg = (x: number, z: number) => {
    const i = Math.max(0, Math.min(terrain.nx - 1, Math.round((x - terrain.x0) / terrain.step))),
      j = Math.max(0, Math.min(terrain.nz - 1, Math.round((z - terrain.z0) / terrain.step)));
    return terrain.ground[i + terrain.nx * j];
  };
  const count = new Uint8Array(8);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = x0 + i * STEP,
        z = z0 + j * STEP;
      height[i + w * j] = terrain.at(x, z);
      count.fill(0);
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) count[tg(x + a * 10, z + b * 10)]++;
      let best = 0;
      for (let k = 1; k < 8; k++) if (count[k] > count[best]) best = k;
      // à beira de água: só é água se a maior parte for
      ground[i + w * j] = best === GROUND.water && count[GROUND.water] < 13 ? (count[GROUND.urban] >= count[GROUND.grass] ? GROUND.urban : GROUND.grass) : best;
      // a água acima do mar (lagos, açudes) fica ao seu nível, não no fundo do leito
      if (ground[i + w * j] === GROUND.water && terrain.wl) {
        const ti = Math.max(0, Math.min(terrain.nx - 1, Math.round((x - terrain.x0) / terrain.step))),
          tj = Math.max(0, Math.min(terrain.nz - 1, Math.round((z - terrain.z0) / terrain.step)));
        const lv = terrain.wl[ti + terrain.nx * tj];
        if (!Number.isNaN(lv)) height[i + w * j] = lv;
      }
    }
  // o casario baixo, somado no ponto mais perto; os prédios altos ou grandes, caixas
  const area = new Float32Array(n),
    hSum = new Float32Array(n),
    rSum = new Float32Array(n * 3);
  const boxes: number[] = [];
  for (const parts of chunks.map.values())
    for (const p of parts.plans) {
      const wallH = p.top - p.gmin;
      if (wallH >= TALL || p.area >= BIG) {
        planBoxes(p, parts.cx, parts.cz, boxes);
        continue;
      }
      const i = Math.round((p.cx - x0) / STEP),
        j = Math.round((p.cz - z0) / STEP);
      if (i < 0 || j < 0 || i >= w || j >= h) continue;
      const k = i + w * j;
      area[k] += p.area;
      hSum[k] += p.area * (wallH + 1.2);
      rSum[k * 3] += p.area * p.st.roofColor[0];
      rSum[k * 3 + 1] += p.area * p.st.roofColor[1];
      rSum[k * 3 + 2] += p.area * p.st.roofColor[2];
    }
  const cover = new Uint8Array(n),
    lowH = new Uint8Array(n),
    roof = new Uint16Array(n);
  for (let k = 0; k < n; k++) {
    if (!area[k]) continue;
    cover[k] = Math.min(255, Math.round((area[k] / (STEP * STEP)) * 255));
    lowH[k] = Math.min(255, Math.round((hSum[k] / area[k]) * 4));
    roof[k] = rgb565(rSum[k * 3] / area[k], rSum[k * 3 + 1] / area[k], rSum[k * 3 + 2] / area[k]);
  }
  if (boxes.length / FAR_BOX > 400000) console.warn(`  horizonte: ${boxes.length / FAR_BOX} caixas (muitas)`);
  return { x0, z0, step: STEP, w, h, height, ground, cover, lowH, roof, boxes: Float32Array.from(boxes) };
}
