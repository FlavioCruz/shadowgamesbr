/**
 * O peso no prédio: o motor comum só derruba o que perde a ligação com o chão — e aí um pilar sozinho
 * seguraria o prédio inteiro. Aqui cada material só alcança uma distância para o lado a partir de algo
 * que o apoie por baixo (concreto 3,5 m, tijolo 2 m, vidro quase nada); subir e descer não gasta.
 * Diferente do Fortim, a conta olha o prédio inteiro de uma vez (ele é pequeno o bastante): o que passou
 * do alcance vira um grupo solto, que o motor faz cair e tombar.
 */
import { SOLID, M, AIR } from '../../../shared/voxel/materials.js';

export const REACH = new Uint8Array(256);
REACH[M.concrete] = 7;
REACH[M.oldBrick] = 4;
REACH[M.glass] = 8; // a janela vai junto com a parede (não segura nada sozinha: está sempre entre tijolos)
REACH[M.rubble] = 1;

const N6 = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1]
];

/**
 * Procura, a partir das sementes (chaves de voxels), os pedaços do prédio que ficaram sem alcance e os
 * tira do mundo. Devolve os grupos ({ voxels: [x, y, z, m…], min, max }) para o motor fazer cair.
 */
export function checkLoad(world, seeds) {
  const xyz = [0, 0, 0];
  // 1) o pedaço (6 vizinhos) de material com alcance, ligado às sementes
  const comp = new Map(); // chave → material
  const stack = [];
  for (const k of seeds) {
    world.unkey(k, xyz);
    for (const [dx, dy, dz] of [[0, 0, 0], ...N6]) {
      const x = xyz[0] + dx,
        y = xyz[1] + dy,
        z = xyz[2] + dz;
      const m = world.get(x, y, z);
      const kk = world.key(x, y, z);
      if (REACH[m] && !comp.has(kk)) {
        comp.set(kk, m);
        stack.push(kk);
      }
    }
  }
  while (stack.length) {
    const k = stack.pop();
    world.unkey(k, xyz);
    const [x, y, z] = xyz;
    for (const [dx, dy, dz] of N6) {
      const m = world.get(x + dx, y + dy, z + dz);
      if (!REACH[m]) continue;
      const kk = world.key(x + dx, y + dy, z + dz);
      if (comp.has(kk)) continue;
      comp.set(kk, m);
      stack.push(kk);
      if (comp.size > 60000) return [];
    }
  }
  if (!comp.size) return [];
  // 2) apoios: em cima de algo que não é do prédio (chão, rocha-mãe)
  const dist = new Map();
  let layer = [];
  for (const [k] of comp) {
    world.unkey(k, xyz);
    const below = world.get(xyz[0], xyz[1] - 1, xyz[2]);
    if ((SOLID[below] && !REACH[below]) || xyz[1] === 0) {
      dist.set(k, 0);
      layer.push(k);
    }
  }
  // 3) busca 0-1: subir e descer não gasta; para o lado, 1 por voxel
  let d = 0;
  while (layer.length) {
    const next = [];
    // espalha na vertical (custo 0) dentro da mesma camada
    for (let i = 0; i < layer.length; i++) {
      const k = layer[i];
      world.unkey(k, xyz);
      for (const dy of [1, -1]) {
        const kk = world.key(xyz[0], xyz[1] + dy, xyz[2]);
        if (!comp.has(kk) || dist.has(kk)) continue;
        dist.set(kk, d);
        layer.push(kk);
      }
    }
    for (const k of layer) {
      world.unkey(k, xyz);
      for (const [dx, , dz] of [N6[0], N6[1], N6[4], N6[5]]) {
        const kk = world.key(xyz[0] + dx, xyz[1], xyz[2] + dz);
        const m = comp.get(kk);
        if (m === undefined || dist.has(kk)) continue;
        if (d + 1 > REACH[m]) continue;
        dist.set(kk, d + 1);
        next.push(kk);
      }
    }
    layer = next;
    d++;
  }
  // 4) os sem alcance
  const loose = new Set();
  for (const [k] of comp) if (!dist.has(k)) loose.add(k);
  // 5) tombar: em cada altura, o centro de massa de tudo o que está acima tem que ficar sobre a seção
  //    daquela altura; se sair (a base foi cortada de um lado), o que está acima tomba
  tip(world, comp, loose);
  if (!loose.size) return [];
  const groups = [];
  const seen = new Set();
  for (const k of loose) {
    if (seen.has(k)) continue;
    const g = { voxels: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    const st = [k];
    seen.add(k);
    while (st.length) {
      const q = st.pop();
      world.unkey(q, xyz);
      const [x, y, z] = xyz;
      g.voxels.push(x, y, z, comp.get(q));
      g.min[0] = Math.min(g.min[0], x);
      g.min[1] = Math.min(g.min[1], y);
      g.min[2] = Math.min(g.min[2], z);
      g.max[0] = Math.max(g.max[0], x);
      g.max[1] = Math.max(g.max[1], y);
      g.max[2] = Math.max(g.max[2], z);
      for (const [dx, dy, dz] of N6) {
        const kk = world.key(x + dx, y + dy, z + dz);
        if (loose.has(kk) && !seen.has(kk)) {
          seen.add(kk);
          st.push(kk);
        }
      }
    }
    groups.push(g);
  }
  for (const g of groups) for (let i = 0; i < g.voxels.length; i += 4) world.set(g.voxels[i], g.voxels[i + 1], g.voxels[i + 2], AIR);
  return groups;
}

function tip(world, comp, loose) {
  const xyz = [0, 0, 0];
  const levels = new Map(); // y → { n, sx, sz, x0, x1, z0, z1 }
  let yMin = Infinity,
    yMax = -Infinity;
  for (const [k] of comp) {
    if (loose.has(k)) continue;
    world.unkey(k, xyz);
    const [x, y, z] = xyz;
    let L = levels.get(y);
    if (!L) levels.set(y, (L = { n: 0, sx: 0, sz: 0, x0: x, x1: x, z0: z, z1: z }));
    L.n++;
    L.sx += x;
    L.sz += z;
    L.x0 = Math.min(L.x0, x);
    L.x1 = Math.max(L.x1, x);
    L.z0 = Math.min(L.z0, z);
    L.z1 = Math.max(L.z1, z);
    yMin = Math.min(yMin, y);
    yMax = Math.max(yMax, y);
  }
  if (!levels.size) return;
  // somas de cima para baixo
  let n = 0,
    sx = 0,
    sz = 0,
    cut = null;
  for (let y = yMax; y > yMin + 1; y--) {
    const L = levels.get(y);
    if (!L) {
      n = sx = sz = 0; // pedaço separado: a conta recomeça
      continue;
    }
    n += L.n;
    sx += L.sx;
    sz += L.sz;
    if (n < 40) continue;
    const mx = sx / n,
      mz = sz / n,
      cx = L.sx / L.n,
      cz = L.sz / L.n;
    const ex = (L.x1 - L.x0 + 1) / 2,
      ez = (L.z1 - L.z0 + 1) / 2;
    const off = Math.hypot((mx - cx) / Math.max(1, ex), (mz - cz) / Math.max(1, ez));
    if (off > 0.42) cut = y;
  }
  if (cut == null) return;
  // tudo o que está acima da seção fraca solta
  for (const [k] of comp) {
    if (loose.has(k)) continue;
    world.unkey(k, xyz);
    if (xyz[1] > cut) loose.add(k);
  }
}
