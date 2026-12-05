/**
 * Fogo: cada voxel inflamável que pega fogo queima por um tempo (o `burn` do material) e passa a chama
 * para os vizinhos — mais para cima, menos para baixo — conforme a chance do material (palha e folha
 * pegam fácil; tábua e tronco demoram). Depois vira carvão, terra queimada ou some (o que pode derrubar
 * a casa: a checagem de apoio vê o voxel sumir). Água em volta apaga; gelo e neve derretem no calor.
 *
 * Passo fixo de 0,1 s com sorteio próprio (rng). O multijogador roda o fogo só no anfitrião e manda as
 * mudanças.
 */
import { AIR, FLAM, MATERIALS, M, SOLID, PLANT, isWater, FLOW0, VOXEL } from './materials.js';

const MAX_BURNING = 3200;
const SPREAD = 0.55; // chance base por segundo
const NEIGHBORS = [];
for (let dy = -1; dy <= 1; dy++)
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy && !dz) continue;
      const diag = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
      const w = (dy > 0 ? 2.2 : dy < 0 ? 0.45 : 1) / (diag === 1 ? 1 : diag === 2 ? 2.2 : 3.5);
      NEIGHBORS.push([dx, dy, dz, w]);
    }

export function createFire(world, destruction, rng, hooks = {}) {
  // voxel de 0,25 m: o fogo pula de voxel em voxel mais rápido (a frente anda os mesmos metros por
  // segundo) e cabem mais voxels acesos
  const S = Math.max(1, Math.round(0.5 / VOXEL));
  const SPREAD_S = SPREAD * S,
    MAX_BURNING_S = MAX_BURNING * Math.min(S, 2) ** 2; // abaixo de 0,25 m, o mesmo teto (o passo do fogo é por voxel aceso)
  const burning = new Map(); // key → segundos restantes
  const xyz = [0, 0, 0];
  let acc = 0;

  const wetAround = (x, y, z) => {
    for (const [dx, dy, dz] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0, 0, -1]
    ])
      if (isWater(world.get(x + dx, y + dy, z + dz))) return true;
    return false;
  };

  /** Acende o voxel (se for inflamável). force = ignora a chance (bola de fogo). */
  function ignite(x, y, z, force = false) {
    const m = world.get(x, y, z);
    if (!FLAM[m]) return false;
    const key = world.key(x, y, z);
    if (burning.has(key) || burning.size >= MAX_BURNING_S) return false;
    if (wetAround(x, y, z)) return false;
    if (!force && rng() > FLAM[m]) return false;
    burning.set(key, MATERIALS[m].burn * (0.75 + rng() * 0.5));
    hooks.onIgnite?.(x, y, z, m);
    return true;
  }

  /** Acende tudo o que for inflamável numa esfera (r em voxels). Devolve quantos pegaram. */
  function igniteArea(cx, cy, cz, r, chance = 1) {
    let n = 0;
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let z = Math.floor(cz - r); z <= cz + r; z++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const d2 = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 + (z + 0.5 - cz) ** 2;
          if (d2 > r2 || rng() > chance) continue;
          if (ignite(x, y, z, true)) n++;
        }
    return n;
  }

  /** Apaga numa esfera (água, gelo). Devolve quantos apagou. */
  function extinguish(cx, cy, cz, r) {
    let n = 0;
    const r2 = r * r;
    for (const key of burning.keys()) {
      world.unkey(key, xyz);
      const d2 = (xyz[0] + 0.5 - cx) ** 2 + (xyz[1] + 0.5 - cy) ** 2 + (xyz[2] + 0.5 - cz) ** 2;
      if (d2 <= r2) {
        burning.delete(key);
        hooks.onOut?.(xyz[0], xyz[1], xyz[2]);
        n++;
      }
    }
    return n;
  }

  function step(dt) {
    acc += dt;
    if (acc < 0.1) return;
    const t = acc;
    acc = 0;
    const done = [],
      fresh = [];
    for (const [key, left] of burning) {
      world.unkey(key, xyz);
      const x = xyz[0],
        y = xyz[1],
        z = xyz[2];
      const m = world.get(x, y, z);
      if (!FLAM[m] || wetAround(x, y, z)) {
        burning.delete(key);
        hooks.onOut?.(x, y, z);
        continue;
      }
      const rest = left - t;
      burning.set(key, rest);
      // espalha
      for (const [dx, dy, dz, w] of NEIGHBORS) {
        const nm = world.get(x + dx, y + dy, z + dz);
        if (FLAM[nm] && rng() < FLAM[nm] * SPREAD_S * w * t) fresh.push(x + dx, y + dy, z + dz);
        else if ((nm === M.ice || nm === M.snow) && rng() < 0.3 * t) world.set(x + dx, y + dy, z + dz, FLOW0 + 6);
      }
      if (rest <= 0) done.push(key, m);
    }
    for (let i = 0; i < fresh.length; i += 3) ignite(fresh[i], fresh[i + 1], fresh[i + 2], true);
    for (let i = 0; i < done.length; i += 2) {
      const key = done[i],
        m = done[i + 1];
      burning.delete(key);
      world.unkey(key, xyz);
      const into = MATERIALS[m].into;
      hooks.onBurnt?.(xyz[0], xyz[1], xyz[2], m);
      if (into) world.set(xyz[0], xyz[1], xyz[2], into);
      else destruction.remove(xyz[0], xyz[1], xyz[2], 'fire');
      // planta em cima queima junto
      const above = world.get(xyz[0], xyz[1] + 1, xyz[2]);
      if (PLANT[above]) ignite(xyz[0], xyz[1] + 1, xyz[2], true);
    }
  }

  /** Tem fogo a até r voxels deste ponto? (para queimar quem passa) */
  function near(x, y, z, r = 1) {
    if (!burning.size) return false;
    const fx = Math.floor(x),
      fy = Math.floor(y),
      fz = Math.floor(z);
    for (let dy = -r; dy <= r + 1; dy++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) if (burning.has(world.key(fx + dx, fy + dy, fz + dz))) return true;
    return false;
  }

  /** Grupos de fogo (para as luzes): centro e tamanho, os maiores primeiro. */
  function clusters(cell = 16) {
    const map = new Map();
    for (const key of burning.keys()) {
      world.unkey(key, xyz);
      const ck = Math.floor(xyz[0] / cell) + ',' + Math.floor(xyz[1] / cell) + ',' + Math.floor(xyz[2] / cell);
      let c = map.get(ck);
      if (!c) map.set(ck, (c = { x: 0, y: 0, z: 0, n: 0 }));
      c.x += xyz[0];
      c.y += xyz[1];
      c.z += xyz[2];
      c.n++;
    }
    return [...map.values()].map(c => ({ x: c.x / c.n, y: c.y / c.n, z: c.z / c.n, n: c.n })).sort((a, b) => b.n - a.n);
  }

  void SOLID;
  void AIR;
  return { burning, ignite, igniteArea, extinguish, step, near, clusters };
}
