/**
 * As linhas elétricas aéreas do OSM (power=line e minor_line): um apoio em cada vértice da linha (torre de treliça
 * nas de alta tensão, poste de betão nas de baixa) com o braço de través à linha, e os cabos de braço a braço, com a
 * flecha. Os apoios vão para os pormenores do bloco (DETAIL.pylon e DETAIL.pole; o tamanho é a altura) e os cabos
 * para a secção `wires` do bloco do meio do vão (o jogo monta-os no worker, src/cidade/gen/wires.ts).
 */
import { DETAIL, GROUND } from '../../src/cidade/data/format.ts';
import type { ChunkSet } from './chunks.ts';
import type { P2, Ring } from './osm.ts';
import { pointInRing } from './osm.ts';
import { historicWeight } from './buildings.ts';
import type { Terrain } from './terrain.ts';

/** Onde cada cabo se prende ao apoio, em frações da altura: o lado (ao longo do braço) e a altura. Têm de bater com
 * as malhas de src/cidade/render/details.ts (a torre de 30 m e o poste de 9 m). */
export const PYLON_WIRES: [number, number][] = [
  [-0.24, 0.68],
  [0.24, 0.68],
  [-0.18, 0.82],
  [0.18, 0.82],
  [0, 1]
];
export const POLE_WIRES: [number, number][] = [
  [-0.09, 0.95],
  [0.09, 0.95],
  [0, 1]
];

/** A altura da torre pela tensão (as de 400 kV da REN e de Furnas passam dos 40 m; as de 60 kV ficam pelos 25). */
const pylonHeight = (kv: number): number => (kv >= 200 ? 45 : kv >= 100 ? 36 : kv > 0 ? 28 : 32);

/** As gruas dos portos (DETAIL.crane: o tamanho é a altura; a malha tem 35 m, com a lança para +z) e os navios
 * amarrados junto delas (DETAIL.ship: o tamanho é o comprimento; a malha tem 150 m, a proa para +z). */
export function buildCranes(cranes: { x: number; z: number; yaw: number; h: number; point?: boolean }[], terrain: Terrain, chunks: ChunkSet): { cranes: number; ships: number } {
  const placed: { x: number; z: number; yaw: number }[] = [];
  const waterAt = (x: number, z: number) => {
    const i = Math.round((x - terrain.x0) / terrain.step),
      j = Math.round((z - terrain.z0) / terrain.step);
    return i >= 0 && j >= 0 && i < terrain.nx && j < terrain.nz && terrain.ground[i + j * terrain.nx] === GROUND.water;
  };
  let n = 0;
  for (const c of cranes) {
    const parts = chunks.at(c.x, c.z);
    if (!parts) continue;
    // a grua marcada num ponto aponta a lança para a água (o lado com mais água de 10 em 10 m até 80 m; empatado, o mais
    // baixo)
    // (a grua desenhada como linha: dos dois lados de través, o da água)
    const score = (a: number) => {
      let v = -terrain.at(c.x + Math.sin(a) * 25, c.z + Math.cos(a) * 25) / 100;
      for (let d = 10; d <= 80; d += 10) if (waterAt(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d)) v += 1;
      return v;
    };
    let yaw = score(c.yaw + Math.PI) > score(c.yaw) ? c.yaw + Math.PI : c.yaw;
    if (c.point) {
      let best = -Infinity;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const v = score(a);
        if (v > best) (best = v), (yaw = a);
      }
    }
    parts.details.push(c.x - parts.ox, terrain.at(c.x, c.z), c.z - parts.oz, yaw, DETAIL.crane, c.h);
    placed.push({ x: c.x, z: c.z, yaw });
    n++;
  }
  // os navios: junto de cada grupo de três ou mais gruas (um cais de carga; as duas antigas de Miragaia não contam), amarrado ao lado, ao longo do cais, do
  // lado para onde as lanças apontam; só se o casco inteiro fica na água
  const used = new Set<number>();
  let ships = 0;
  placed.forEach((c, i) => {
    if (used.has(i)) return;
    const group = placed.map((d, k) => [d, k] as const).filter(([d, k]) => !used.has(k) && Math.hypot(d.x - c.x, d.z - c.z) < 150);
    if (group.length < 3) return;
    for (const [, k] of group) used.add(k);
    let x = 0,
      z = 0,
      dx = 0,
      dz = 0;
    for (const [d] of group) (x += d.x / group.length), (z += d.z / group.length), (dx += Math.sin(d.yaw)), (dz += Math.cos(d.yaw));
    const l = Math.hypot(dx, dz);
    if (l < 0.5) return;
    (dx /= l), (dz /= l);
    // o navio afasta-se das gruas até o casco inteiro ficar na água (o cais da grelha do terreno fica às vezes 50 m
    // para dentro)
    for (let off = 20; off <= 140; off += 5) {
      const sx = x + dx * off,
        sz = z + dz * off;
      // o eixo do navio: de través às lanças
      const ax = -dz,
        az = dx;
      if (![-75, -40, 0, 40, 75].every(t => [-13, 0, 13].every(w => waterAt(sx + ax * t + dx * w, sz + az * t + dz * w)))) continue;
      const parts = chunks.at(sx, sz);
      if (!parts) break;
      parts.details.push(sx - parts.ox, 0, sz - parts.oz, Math.atan2(ax, az), DETAIL.ship, 150);
      ships++;
      break;
    }
  });
  return { cranes: n, ships };
}

/**
 * A fiação aérea das ruas (a cara do Rio): postes de betão a cada 32 m num dos lados das ruas secundárias,
 * terciárias e residenciais (uma parte delas, `streetWires` da cidade), com os três cabos da média tensão, dois cabos
 * de telefone e internet mais baixos (com mais flecha) e um transformador num em cada quatro postes. Nada nos
 * passeios largos das avenidas, nas pontes nem nos túneis.
 */
export function buildStreetWires(roads: { id: number; pts: P2[]; cls: number; width: number; bridge: boolean; tunnel: boolean; air?: boolean; rail: number; name?: string }[], terrain: Terrain, chunks: ChunkSet, share: number, sharePrimary = 0): { poles: number } {
  const H = 9;
  let poles = 0;
  // as plantas no chão numa grelha de 20 m (o poste não pode cair dentro de um prédio)
  const G = 20;
  const grid = new Map<string, Ring[]>();
  for (const parts of chunks.map.values())
    for (const b of parts.plans) {
      if (b.bottom > b.gmin + 0.5) continue;
      let x0 = Infinity,
        z0 = Infinity,
        x1 = -Infinity,
        z1 = -Infinity;
      for (const [x, z] of b.outer) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
      for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++)
        for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) {
          const k = `${gx},${gz}`;
          let l = grid.get(k);
          if (!l) grid.set(k, (l = []));
          l.push(b.outer as Ring);
        }
    }
  const inBuilding = (x: number, z: number) => (grid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).some(r => pointInRing(x, z, r));
  const rnd = (id: number, k: number) => {
    const x = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  for (const r of roads) {
    if (r.cls < 2 || r.cls > 5 || r.bridge || r.tunnel || r.air || r.rail || r.pts.length < 2) continue;
    if (r.cls === 2 && /atl[âa]ntica|vieira souto|delfim moreira|infante dom henrique|borges de medeiros|epit[áa]cio pessoa|beira[- ]mar/i.test(r.name ?? '')) continue;
    if (rnd(r.id, 1) >= (r.cls === 2 ? sharePrimary : share)) continue;
    // nos centros históricos os cabos vão enterrados
    const mid = r.pts[Math.floor(r.pts.length / 2)];
    if (historicWeight(mid[0], mid[1]) > 0.2) continue;
    const side = rnd(r.id, 2) < 0.5 ? 1 : -1;
    const off = r.width / 2 + 1.4;
    // os postes ao longo da via, a cada 32 m (o primeiro a 6 m da ponta)
    const at: { x: number; z: number; px: number; pz: number }[] = [];
    let carry = 6;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i],
        [bx, bz] = r.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 0.01) continue;
      const dx = (bx - ax) / L,
        dz = (bz - az) / L;
      // o lado (à esquerda do sentido do desenho com side = 1)
      const px = -dz * side,
        pz = dx * side;
      let s = carry;
      for (; s < L; s += 32) {
        // no passeio; se cair num prédio, mais perto da faixa; senão, sem poste (os cabos vão ao seguinte)
        for (const o of [off, r.width / 2 + 0.5]) {
          const x = ax + dx * s + px * o,
            z = az + dz * s + pz * o;
          if (inBuilding(x, z)) continue;
          at.push({ x, z, px, pz });
          break;
        }
      }
      carry = s - L;
    }
    if (at.length < 2) continue;
    const ground = at.map(p => terrain.at(p.x, p.z));
    at.forEach((p, i) => {
      const parts = chunks.at(p.x, p.z);
      if (!parts) return;
      // o braço de través à rua: o eixo x da malha no lado (como nas linhas elétricas)
      const yaw = Math.atan2(-p.pz, p.px);
      parts.details.push(p.x - parts.ox, ground[i], p.z - parts.oz, yaw, DETAIL.pole, H);
      if (rnd(r.id, 10 + i) < 0.25) parts.details.push(p.x + p.px * 0.35 - parts.ox, ground[i] + 6.2, p.z + p.pz * 0.35 - parts.oz, yaw, DETAIL.transformer, 1);
      poles++;
    });
    for (let i = 0; i + 1 < at.length; i++) {
      const a = at[i],
        b = at[i + 1];
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L > 70) continue;
      const parts = chunks.at((a.x + b.x) / 2, (a.z + b.z) / 2);
      if (!parts) continue;
      const wire = (s: number, f: number, sag: number, thick: number) =>
        parts.wires.push(a.x + a.px * s * H - parts.ox, ground[i] + f * H, a.z + a.pz * s * H - parts.oz, b.x + b.px * s * H - parts.ox, ground[i + 1] + f * H, b.z + b.pz * s * H - parts.oz, sag, thick);
      for (const [s, f] of POLE_WIRES) wire(s, f, L * 0.02, 0.025);
      // os cabos de telefone e de internet, mais baixos e mais bambos
      wire(-0.03, 0.66, L * 0.045, 0.03);
      wire(0.03, 0.7, L * 0.05, 0.03);
    }
  }
  return { poles };
}

export function buildPower(lines: { pts: P2[]; minor: boolean; kv: number }[], terrain: Terrain, chunks: ChunkSet): { supports: number; spans: number; km: number } {
  const placed = new Set<string>();
  let supports = 0,
    spans = 0,
    len = 0;
  for (const line of lines) {
    const pts = line.pts.filter((p, i) => i === 0 || Math.hypot(p[0] - line.pts[i - 1][0], p[1] - line.pts[i - 1][1]) > 2);
    if (pts.length < 2) continue;
    const H = line.minor ? 9 : pylonHeight(line.kv);
    const layout = line.minor ? POLE_WIRES : PYLON_WIRES;
    // o braço de cada apoio: de través à bissetriz dos dois vãos
    const side = pts.map((_, i) => {
      let dx = 0,
        dz = 0;
      for (const [a, b] of [
        [i - 1, i],
        [i, i + 1]
      ]) {
        if (a < 0 || b >= pts.length) continue;
        const l = Math.hypot(pts[b][0] - pts[a][0], pts[b][1] - pts[a][1]) || 1;
        dx += (pts[b][0] - pts[a][0]) / l;
        dz += (pts[b][1] - pts[a][1]) / l;
      }
      const l = Math.hypot(dx, dz) || 1;
      return [-dz / l, dx / l] as P2;
    });
    const ground = pts.map(([x, z]) => terrain.at(x, z));
    pts.forEach(([x, z], i) => {
      const key = `${Math.round(x * 2)},${Math.round(z * 2)}`;
      if (placed.has(key)) return;
      placed.add(key);
      const parts = chunks.at(x, z);
      if (!parts) return;
      // a instância roda em y: o eixo x da malha (o braço) fica no lado
      const yaw = Math.atan2(-side[i][1], side[i][0]);
      parts.details.push(x - parts.ox, ground[i], z - parts.oz, yaw, line.minor ? DETAIL.pole : DETAIL.pylon, H);
      supports++;
    });
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i],
        [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L > 1500) continue;
      const parts = chunks.at((ax + bx) / 2, (az + bz) / 2);
      if (!parts) continue;
      const sag = L * (line.minor ? 0.02 : 0.03);
      for (const [s, f] of layout)
        parts.wires.push(
          ax + side[i][0] * s * H - parts.ox,
          ground[i] + f * H,
          az + side[i][1] * s * H - parts.oz,
          bx + side[i + 1][0] * s * H - parts.ox,
          ground[i + 1] + f * H,
          bz + side[i + 1][1] * s * H - parts.oz,
          sag,
          line.minor ? 0.03 : 0.05
        );
      spans++;
      len += L;
    }
  }
  return { supports, spans, km: len / 1000 };
}
