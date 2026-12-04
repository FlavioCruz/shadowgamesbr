/**
 * O desabamento de uma construção, por cima da simulação do mundo (worldsim.js):
 *  - o peso: depois de cada estrago, o que passou do alcance de um apoio (load.js) solta e cai como um
 *    corpo, tombando em volta do que ainda tem apoio embaixo (a "dobradiça");
 *  - o amasso: um pedaço que bate forte no chão se desfaz — cada coluna (x, z) vira uma pilha baixa de
 *    entulho (os andares se esmagam: sobra ~1/3 da altura);
 *  - o entulho escorre como areia até assentar numa pilha.
 *
 * Quem usa diz o que é estrutura (`reach`), o que conta como apoio da dobradiça (`isPart`), em que
 * material vira o entulho (`rubbleOf`), o que escorre (`isGrain`) e onde fica o chão (`ground`).
 * Usado pelo Implosão e pelo Bota-Abaixo. Sem desenho: roda nos testes.
 */
import { SOLID, AIR, VOXEL, M } from './materials.js';
import { checkLoad } from './load.js';

const V = 1 / VOXEL;
const DIAG = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1]
];

export function createCollapse({ world, ws, reach, isPart, rubbleOf = m => m, isGrain, ground, rng = Math.random, emit = () => {}, hooks = {}, limit = 60000, interval = 0.12 }) {
  const grains = new Set();
  const seeds = new Set();
  const xyz = [0, 0, 0];
  let loadT = 0,
    grainT = 0,
    cost = 0;

  /** Marca voxels que sumiram (chaves) para a conta do peso. */
  const seed = k => seeds.add(k);
  const seedList = list => {
    for (const [x, y, z] of list) seeds.add(world.key(x, y, z));
  };

  function load(dt) {
    loadT -= dt;
    if (loadT > 0 || !seeds.size) return;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const list = [...seeds];
    seeds.clear();
    for (const g of checkLoad(world, list, reach, limit)) {
      if (g.voxels.length / 4 <= 3) {
        for (let i = 0; i < g.voxels.length; i += 4) hooks.shard?.(g.voxels[i], g.voxels[i + 1], g.voxels[i + 2], g.voxels[i + 3], 'fall');
        continue;
      }
      ws.debris.spawn(g, hinge(g));
    }
    ws.processChanges();
    // a conta é pesada em prédio grande: espera mais quando ela demora (no máximo ~15% do tempo)
    cost = t0 ? performance.now() - t0 : 0;
    loadT = Math.max(interval, (cost / 1000) * 6);
  }

  /**
   * Dobradiça: o pedaço que soltou gira em volta do que ainda tem apoio logo embaixo dele (a parte que
   * não foi cortada), tombando para o lado do corte. Sem apoio por perto, cai reto.
   */
  function hinge(g) {
    const yb = g.min[1];
    let bx = 0,
      bz = 0,
      nb = 0;
    for (let i = 0; i < g.voxels.length; i += 4) {
      bx += g.voxels[i];
      bz += g.voxels[i + 2];
      nb++;
    }
    if (!nb) return null;
    bx /= nb;
    bz /= nb;
    let hx = 0,
      hz = 0,
      nh = 0;
    const R = Math.max(g.max[0] - g.min[0], g.max[2] - g.min[2]) / 2 + 3;
    for (let z = Math.floor(bz - R); z <= bz + R; z++)
      for (let x = Math.floor(bx - R); x <= bx + R; x++) {
        if (!isPart(world.get(x, yb - 1, z))) continue;
        hx += x;
        hz += z;
        nh++;
      }
    if (nh < 3) return null;
    hx /= nh;
    hz /= nh;
    let dx = bx - hx,
      dz = bz - hz;
    const l = Math.hypot(dx, dz);
    if (l < 0.6) return null; // apoio por igual em volta: cai reto
    dx /= l;
    dz /= l;
    const tall = (g.max[1] - g.min[1]) / Math.max(4, g.max[0] - g.min[0], g.max[2] - g.min[2]);
    const w = Math.min(1.1, 0.25 + tall * 0.18);
    // gira para o lado do corte: ω = cima × direção
    return [dx * 0.8, 0, dz * 0.8, dz * w, 0, -dx * w];
  }

  /** O pedaço que bateu se amassa em pilhas de entulho, coluna por coluna. */
  function crush(b) {
    b.done = true;
    const [dx, dy, dz] = b.dims;
    const [qx, qy, qz, qw] = b.q;
    const cols = new Map();
    for (let ly = 0; ly < dy; ly++)
      for (let lz = 0; lz < dz; lz++)
        for (let lx = 0; lx < dx; lx++) {
          const m = b.grid[lx + dx * (lz + dz * ly)];
          if (!m) continue;
          // posição local (relativa ao centro de massa) girada pelo quatérnion
          const vx = (lx + 0.5 - b.com[0]) * VOXEL,
            vy = (ly + 0.5 - b.com[1]) * VOXEL,
            vz = (lz + 0.5 - b.com[2]) * VOXEL;
          const tx = 2 * (qy * vz - qz * vy),
            ty = 2 * (qz * vx - qx * vz),
            tz = 2 * (qx * vy - qy * vx);
          const wx = b.pos[0] + vx + qw * tx + (qy * tz - qz * ty),
            wy = b.pos[1] + vy + qw * ty + (qz * tx - qx * tz),
            wz = b.pos[2] + vz + qw * tz + (qx * ty - qy * tx);
          const x = Math.floor(wx * V),
            z = Math.floor(wz * V);
          const k = x + ',' + z;
          let col = cols.get(k);
          if (!col) cols.set(k, (col = { x, z, n: 0, y: Infinity, mats: [] }));
          col.n++;
          col.y = Math.min(col.y, Math.floor(wy * V));
          const r = rubbleOf(m);
          if (col.mats.length < 64 && r) col.mats.push(r);
        }
    for (const col of cols.values()) {
      if (col.x < 0 || col.z < 0 || col.x >= world.sx || col.z >= world.sz) continue;
      // o chão (ou o que tiver) embaixo da coluna
      let y = Math.max(ground + 1, Math.min(col.y, world.sy - 2));
      while (y > ground + 1 && !SOLID[world.get(col.x, y - 1, col.z)]) y--;
      while (SOLID[world.get(col.x, y, col.z)] && y < world.sy - 1) y++;
      const h = Math.max(1, Math.round(col.n * 0.32));
      for (let i = 0; i < h; i++) {
        const m = col.mats.length ? col.mats[i % col.mats.length] : M.rubble;
        if (world.set(col.x, y + i, col.z, m) >= 0) grains.add(world.key(col.x, y + i, col.z));
      }
    }
    emit({ t: 'crush', x: b.pos[0], y: b.pos[1], z: b.pos[2], n: cols.size });
  }

  /** O entulho escorre: cai reto se tiver ar embaixo, ou para um dos lados de baixo. */
  function flow(dt) {
    grainT -= dt;
    if (grainT > 0 || !grains.size) return;
    grainT = 1 / 30;
    const list = [...grains];
    grains.clear();
    let moves = 0;
    for (const k of list) {
      if (moves > 4000) {
        grains.add(k);
        continue;
      }
      world.unkey(k, xyz);
      const [x, y, z] = xyz;
      const m = world.get(x, y, z);
      if (!SOLID[m] || y <= ground) continue;
      let to = null;
      if (!SOLID[world.get(x, y - 1, z)]) to = [x, y - 1, z];
      else if (rng() < 0.75) {
        const start = Math.floor(rng() * 8);
        for (let i = 0; i < 8; i++) {
          const [ddx, ddz] = DIAG[(start + i) % 8];
          if (!SOLID[world.get(x + ddx, y - 1, z + ddz)] && !SOLID[world.get(x + ddx, y, z + ddz)]) {
            to = [x + ddx, y - 1, z + ddz];
            break;
          }
        }
      }
      if (!to) continue;
      world.set(x, y, z, AIR);
      world.set(to[0], to[1], to[2], m);
      moves++;
      grains.add(world.key(to[0], to[1], to[2]));
      // quem estava em cima vem junto
      if (isGrain(world.get(x, y + 1, z))) grains.add(world.key(x, y + 1, z));
    }
    if (moves > 40 && rng() < 0.3) emit({ t: 'rubble', n: moves });
  }

  return {
    grains,
    seeds,
    seed,
    seedList,
    crush,
    hinge,
    /** Ganchos para a simulação do mundo: o pedaço que assentou (entulho) e o que bateu forte. */
    onSettle(b, placed) {
      if (b.shatter) for (let i = 0; i < placed.length; i += 3) grains.add(world.key(placed[i], placed[i + 1], placed[i + 2]));
    },
    onImpact(b, speed, min = 4.5) {
      if (speed > min && !b.done) crush(b);
    },
    step(dt) {
      flow(dt);
      load(dt);
    },
    busy: () => grains.size > 0 || seeds.size > 0,
    lastCost: () => cost
  };
}
