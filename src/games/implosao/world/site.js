/**
 * O canteiro: um terreno plano (calçada, rua e grama), o prédio que vai abaixo — de concreto e tijolo
 * velho, materiais que só ele usa (assim dá para contar o que caiu e onde) — e os vizinhos que não podem
 * ser atingidos (sobrados do motor comum: tijolo, reboco, telha).
 *
 * Tipos de prédio: chaminé (cilindro oco de tijolo), prédio (estrutura de pilares e lajes de concreto com
 * paredes de tijolo e janelas), torre (prédio fino e alto), galpão (largo e baixo) e caixa-d'água (pernas
 * com travas e o tanque lá em cima). Tudo em voxels de 0,5 m.
 */
import { VoxelWorld } from '../../../shared/voxel/voxels.js';
import { M, AIR, VOXEL } from '../../../shared/voxel/materials.js';
import { makeRng } from '../../../shared/voxel/noise.js';
import { Builder, townhouse, cottage } from '../../../shared/voxel/structures.js';

export const SIZE = 160; // voxels de lado (80 m)
export const GROUND = 8; // o chão fica em y = 8 (o primeiro ar é 9)
export const TARGET = new Set([M.concrete, M.oldBrick]);

export function generateSite(level) {
  const world = new VoxelWorld(SIZE, 112, SIZE);
  const rng = makeRng(level.seed ?? 7);
  const c = SIZE / 2;
  // chão: rocha-mãe embaixo, terra, grama em cima; rua e calçada em volta do prédio
  for (let z = 0; z < SIZE; z++)
    for (let x = 0; x < SIZE; x++) {
      for (let y = 0; y < 4; y++) world.setRaw(x, y, z, M.bedrock);
      for (let y = 4; y < GROUND; y++) world.setRaw(x, y, z, M.dirt);
      const street = Math.abs(z - c - (level.street ?? 26)) < 5;
      const walk = Math.abs(z - c - (level.street ?? 26)) < 7;
      world.setRaw(x, GROUND, z, street ? M.path : walk ? M.cobble : M.grass);
    }
  // o prédio
  const target = [];
  const put = (x, y, z, m) => {
    if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) return;
    world.setRaw(x, y, z, m);
    if (TARGET.has(m)) target.push(world.key(x, y, z));
  };
  const b = level.building;
  const y0 = GROUND + 1;
  if (b.type === 'chamine') {
    const r = b.r,
      h = b.h;
    // base de concreto mais larga
    for (let y = y0; y < y0 + 4; y++)
      for (let z = -r - 2; z <= r + 2; z++)
        for (let x = -r - 2; x <= r + 2; x++) {
          const d = Math.hypot(x + 0.5, z + 0.5);
          if (d <= r + 2.2) put(c + x, y, c + z, M.concrete);
        }
    for (let y = y0 + 4; y < y0 + h; y++) {
      const rr = r - (y - y0) * (b.taper ?? 0.02);
      for (let z = -r - 1; z <= r + 1; z++)
        for (let x = -r - 1; x <= r + 1; x++) {
          const d = Math.hypot(x + 0.5, z + 0.5);
          if (d <= rr + 0.6 && d > rr - 1.4) put(c + x, y, c + z, (y - y0) % 9 === 0 ? M.concrete : M.oldBrick);
        }
    }
  } else if (b.type === 'caixa') {
    const leg = b.leg ?? 10,
      h = b.h ?? 30;
    for (const [lx, lz] of [
      [-leg, -leg],
      [leg - 2, -leg],
      [-leg, leg - 2],
      [leg - 2, leg - 2]
    ])
      for (let y = y0; y < y0 + h; y++) for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) put(c + lx + dx, y, c + lz + dz, M.concrete);
    // travas a meia altura
    for (const yy of [y0 + Math.round(h * 0.45)])
      for (let k = -leg; k < leg; k++) {
        put(c + k, yy, c - leg, M.concrete);
        put(c + k, yy, c + leg - 1, M.concrete);
        put(c - leg, yy, c + k, M.concrete);
        put(c + leg - 1, yy, c + k, M.concrete);
      }
    // o tanque
    const t = leg + 2;
    for (let y = y0 + h; y < y0 + h + 12; y++)
      for (let z = -t; z < t; z++)
        for (let x = -t; x < t; x++) {
          const shell = y === y0 + h || y === y0 + h + 11 || x === -t || z === -t || x === t - 1 || z === t - 1;
          if (shell) put(c + x, y, c + z, M.concrete);
        }
  } else {
    // prédio, torre, galpão: pilares nos cantos e a cada `span`, lajes a cada andar, paredes com janelas
    const fw = b.w,
      fd = b.d,
      floors = b.floors,
      fh = b.type === 'galpao' ? 10 : 6,
      span = b.span ?? 6;
    const x0 = c - Math.floor(fw / 2),
      z0 = c - Math.floor(fd / 2);
    const H = floors * fh;
    const pillarX = [],
      pillarZ = [];
    for (let x = 0; x <= fw - 2; x += span) pillarX.push(Math.min(x, fw - 2));
    if (pillarX[pillarX.length - 1] !== fw - 2) pillarX.push(fw - 2);
    for (let z = 0; z <= fd - 2; z += span) pillarZ.push(Math.min(z, fd - 2));
    if (pillarZ[pillarZ.length - 1] !== fd - 2) pillarZ.push(fd - 2);
    for (const px of pillarX)
      for (const pz of pillarZ) for (let y = y0; y < y0 + H; y++) for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) put(x0 + px + dx, y, z0 + pz + dz, M.concrete);
    for (let f = 1; f <= floors; f++) {
      const y = y0 + f * fh - 1;
      for (let z = 0; z < fd; z++) for (let x = 0; x < fw; x++) put(x0 + x, y, z0 + z, M.concrete);
    }
    // paredes de tijolo entre os pilares, com janelas
    // o térreo é aberto (pilotis): só os pilares chegam ao chão, e dá para mirar em todos
    if (b.type !== 'galpao' || b.walls)
      for (let f = 1; f < floors; f++)
        for (let y = y0 + f * fh; y < y0 + (f + 1) * fh - 1; y++) {
          const k = y - (y0 + f * fh);
          for (let i = 0; i < fw; i++)
            for (const z of [z0, z0 + fd - 1]) {
              if (world.get(x0 + i, y, z) !== AIR) continue;
              const win = k >= 2 && k <= 3 && i % 4 >= 1 && i % 4 <= 2;
              put(x0 + i, y, z, win ? M.glass : M.oldBrick);
            }
          for (let i = 0; i < fd; i++)
            for (const x of [x0, x0 + fw - 1]) {
              if (world.get(x, y, z0 + i) !== AIR) continue;
              const win = k >= 2 && k <= 3 && i % 4 >= 1 && i % 4 <= 2;
              put(x, y, z0 + i, win ? M.glass : M.oldBrick);
            }
        }
    // caixa da escada (núcleo de concreto) nos prédios altos
    if (b.core)
      for (let y = y0; y < y0 + H; y++)
        for (let z = 0; z < 4; z++)
          for (let x = 0; x < 4; x++) if (x === 0 || z === 0 || x === 3 || z === 3) put(c - 2 + x, y, c - 2 + z, M.concrete);
    // platibanda no telhado
    for (let i = 0; i < fw; i++)
      for (const z of [z0, z0 + fd - 1]) put(x0 + i, y0 + H, z, M.oldBrick);
    for (let i = 0; i < fd; i++) for (const x of [x0, x0 + fw - 1]) put(x, y0 + H, z0 + i, M.oldBrick);
  }
  // vizinhos
  const neighbors = [];
  for (const n of level.neighbors || []) {
    const w = n.w ?? 14,
      d = n.d ?? 12;
    const ox = Math.round(c + n.at[0] / VOXEL - w / 2),
      oz = Math.round(c + n.at[1] / VOXEL - d / 2);
    const bld = new Builder(world, ox, y0, oz, w, d, n.rot ?? 0);
    (n.kind === 'casa' ? cottage : townhouse)(bld, rng);
    neighbors.push({ x0: ox - 1, z0: oz - 1, x1: ox + Math.max(w, d) + 1, z1: oz + Math.max(w, d) + 1 });
  }
  // o que é vizinho (para contar o estrago depois)
  const guard = [];
  for (const nb of neighbors)
    for (let y = y0; y < y0 + 30; y++)
      for (let z = nb.z0; z <= nb.z1; z++)
        for (let x = nb.x0; x <= nb.x1; x++) {
          const m = world.get(x, y, z);
          if (m !== AIR && !TARGET.has(m) && m !== M.grass && m !== M.path) guard.push(world.key(x, y, z), m);
        }
  world.changes.length = 0;
  world.dirty.clear();
  world.originals = new Map();
  // área-alvo, em voxels
  const zm = level.zone;
  const zone = { x0: c + zm[0] / VOXEL, z0: c + zm[1] / VOXEL, x1: c + zm[2] / VOXEL, z1: c + zm[3] / VOXEL };
  return { world, info: { center: c, ground: GROUND, target, guard, zone, height: target.reduce((h, k) => Math.max(h, world.unkey(k)[1]), 0) } };
}
