/**
 * A demolição: as cargas (onde, de que tipo e com que atraso), a detonação em sequência, o desabamento
 * (o motor comum solta o que perde o apoio como um corpo que cai e tomba) e o entulho: um pedaço que bate
 * forte no chão se desfaz em blocos, e os blocos escorrem como areia até assentar numa pilha. No fim, a
 * conta: quanto foi ao chão, quanto ficou dentro da área e quanto atingiu os vizinhos.
 *
 * Sem desenho: os testes rodam isto no Node.
 */
import { createWorldSim } from '../../../shared/voxel/worldsim.js';
import { SOLID, AIR, VOXEL, M } from '../../../shared/voxel/materials.js';
import { TARGET, GROUND } from '../world/site.js';
import { CHARGES, DELAYS } from '../config/levels.js';
import { checkLoad } from '../world/load.js';

const V = 1 / VOXEL;
const STAND = 6; // acima de 3 m do chão ainda conta como "de pé"

export function createDemolition({ world, info, level, rng = Math.random, hooks = {}, free = false }) {
  const events = [];
  const emit = e => events.push(e);
  const grains = new Set(); // entulho que ainda escorre
  const ws = createWorldSim(world, rng, {
    shard: (x, y, z, m, cause) => hooks.shard?.(x, y, z, m, cause),
    bodySpawn: b => {
      hooks.bodySpawn?.(b);
      emit({ t: 'fall', n: b.voxels ?? 0, x: b.pos[0], y: b.pos[1], z: b.pos[2] });
    },
    bodyRemove: b => hooks.bodyRemove?.(b),
    bodySettle: (b, placed) => {
      if (b.shatter) for (let i = 0; i < placed.length; i += 3) grains.add(world.key(placed[i], placed[i + 1], placed[i + 2]));
    },
    bodyImpact: (b, speed) => {
      emit({ t: 'impact', x: b.pos[0], y: b.pos[1], z: b.pos[2], speed, size: b.mass });
      // bateu forte: os andares se amassam e viram entulho
      if (speed > 4.5 && !b.done) crush(b);
    }
  });
  const initial = info.target.length;
  const d = {
    world,
    info,
    level,
    ws,
    events,
    charges: [],
    phase: 'plan', // plan → boom → done
    time: 0,
    quiet: 0,
    result: null,
    nextId: 1,
    max: free ? Infinity : level.charges
  };

  /** Põe uma carga no voxel mirado (hit do raycast: voxel e a face). */
  d.place = (hit, kind = 'dinamite') => {
    if (d.phase !== 'plan') return { ok: false, why: 'fase' };
    if (!TARGET.has(hit.mat)) return { ok: false, why: 'alvo' };
    if (d.charges.length >= d.max) return { ok: false, why: 'limite' };
    if (d.charges.some(c => Math.abs(c.x - hit.x) + Math.abs(c.y - hit.y) + Math.abs(c.z - hit.z) < 2)) return { ok: false, why: 'perto' };
    const c = { id: d.nextId++, kind, x: hit.x, y: hit.y, z: hit.z, nx: hit.nx, ny: hit.ny, nz: hit.nz, delay: 0 };
    // carga de corte numa face de cima/baixo não faz sentido: vira dinamite
    if (kind === 'corte' && hit.ny) c.kind = 'dinamite';
    d.charges.push(c);
    emit({ t: 'placed', id: c.id });
    return { ok: true, charge: c };
  };
  d.remove = id => {
    if (d.phase !== 'plan') return;
    d.charges = d.charges.filter(c => c.id !== id);
  };
  d.setDelay = (id, step = 1) => {
    const c = d.charges.find(q => q.id === id);
    if (!c) return;
    const i = DELAYS.indexOf(c.delay);
    c.delay = DELAYS[(i + step + DELAYS.length) % DELAYS.length];
  };
  d.chargeAt = (x, y, z, r = 1.5) => d.charges.find(c => Math.hypot(c.x - x, c.y - y, c.z - z) <= r);

  d.detonate = () => {
    if (d.phase !== 'plan' || !d.charges.length) return false;
    d.phase = 'boom';
    d.time = 0;
    d.used = d.charges.length;
    for (const c of d.charges) c.fired = false;
    emit({ t: 'detonate' });
    return true;
  };

  function fire(c) {
    c.fired = true;
    const def = CHARGES.find(k => k.id === c.kind);
    // o centro fica um pouco para dentro do voxel, longe da face
    const cx = (c.x + 0.5 - c.nx * 0.3) * VOXEL,
      cy = (c.y + 0.5 - c.ny * 0.3) * VOXEL,
      cz = (c.z + 0.5 - c.nz * 0.3) * VOXEL;
    if (c.kind === 'corte') {
      // fatia: entra pela face (para dentro), larga para os lados, 1 m de altura
      const ix = -c.nx,
        iz = -c.nz;
      const sx = -iz,
        sz = ix;
      for (const dy of [-0.25, 0.25]) {
        const a = [cx, cy + dy, cz],
          b = [cx + ix * def.depth, cy + dy, cz + iz * def.depth];
        for (const [x, y, z] of ws.slash(a, b, [sx * def.width, 0, sz * def.width], def.power).removed) loadSeeds.add(world.key(x, y, z));
      }
      ws.settleNow();
    } else for (const [x, y, z] of ws.blast(cx, cy, cz, def.radius, def.power, {})) loadSeeds.add(world.key(x, y, z));
    emit({ t: 'boom', kind: c.kind, x: cx, y: cy, z: cz });
  }
  /** O peso: o que passou do alcance de um apoio cai (como um corpo que tomba). */
  const loadSeeds = new Set();
  let loadT = 0;
  function load(dt) {
    loadT -= dt;
    if (loadT > 0 || !loadSeeds.size) return;
    loadT = 0.12;
    const seeds = [...loadSeeds];
    loadSeeds.clear();
    for (const g of checkLoad(world, seeds)) {
      if (g.voxels.length / 4 <= 3) {
        for (let i = 0; i < g.voxels.length; i += 4) hooks.shard?.(g.voxels[i], g.voxels[i + 1], g.voxels[i + 2], g.voxels[i + 3], 'fall');
        continue;
      }
      ws.debris.spawn(g, hinge(g));
    }
    ws.processChanges();
  }
  /**
   * Dobradiça: o pedaço que soltou gira em volta do que ainda tem apoio logo embaixo dele (a parte que
   * não foi cortada), tombando para o lado do corte. Sem apoio por perto, cai reto.
   */
  function hinge(g) {
    const yb = g.min[1];
    // o centro de massa do pedaço todo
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
    // o apoio: o que sobrou do prédio logo abaixo dele
    let hx = 0,
      hz = 0,
      nh = 0;
    const R = Math.max(g.max[0] - g.min[0], g.max[2] - g.min[2]) / 2 + 3;
    for (let y = yb - 1; y < yb; y++)
      for (let z = Math.floor(bz - R); z <= bz + R; z++)
        for (let x = Math.floor(bx - R); x <= bx + R; x++) {
          if (!TARGET.has(world.get(x, y, z))) continue;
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

  /**
   * O pedaço que bateu se amassa: cada voxel vai para a coluna (x, z) onde está agora, e cada coluna vira
   * uma pilha baixa de entulho (os andares se esmagam: sobra ~1/3 da altura) em cima do que houver ali.
   * O excesso escorre para os lados (o fluxo de grãos abaixo).
   */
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
          if (col.mats.length < 64 && TARGET.has(m)) col.mats.push(m);
        }
    for (const col of cols.values()) {
      if (col.x < 0 || col.z < 0 || col.x >= world.sx || col.z >= world.sz) continue;
      // o chão (ou o que tiver) embaixo da coluna
      let y = Math.max(GROUND + 1, Math.min(col.y, world.sy - 2));
      while (y > GROUND + 1 && !SOLID[world.get(col.x, y - 1, col.z)]) y--;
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
  const xyz = [0, 0, 0];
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
  let grainT = 0;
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
      if (!SOLID[m] || y <= GROUND) continue;
      let to = null;
      if (!SOLID[world.get(x, y - 1, z)]) to = [x, y - 1, z];
      else if (rng() < 0.75) {
        const start = Math.floor(rng() * 8);
        for (let i = 0; i < 8; i++) {
          const [dx, dz] = DIAG[(start + i) % 8];
          if (!SOLID[world.get(x + dx, y - 1, z + dz)] && !SOLID[world.get(x + dx, y, z + dz)]) {
            to = [x + dx, y - 1, z + dz];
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
      const up = world.get(x, y + 1, z);
      if (TARGET.has(up)) grains.add(world.key(x, y + 1, z));
    }
    if (moves > 40 && rng() < 0.3) emit({ t: 'rubble', n: moves });
  }

  d.step = dt => {
    ws.step(dt);
    flow(dt);
    load(dt);
    if (d.phase !== 'boom') return;
    d.time += dt;
    for (const c of d.charges) if (!c.fired && d.time >= c.delay) fire(c);
    const busy = ws.debris.bodies.length > 0 || grains.size > 0 || loadSeeds.size > 0 || d.charges.some(c => !c.fired);
    d.quiet = busy ? 0 : d.quiet + dt;
    if (d.quiet > 1.5 || d.time > 30) finish();
  };

  /** A conta do resultado. */
  function finish() {
    d.phase = 'done';
    const z = info.zone;
    let total = 0,
      standing = 0,
      inside = 0;
    const top = Math.min(world.sy - 1, info.height + 4);
    const c = info.center;
    const R = Math.max(world.sx, world.sz);
    for (let y = GROUND + 1; y <= top; y++)
      for (let zz = 0; zz < R; zz++)
        for (let x = 0; x < R; x++) {
          const m = world.get(x, y, zz);
          if (!TARGET.has(m)) continue;
          total++;
          if (y > GROUND + 1 + STAND) standing++;
          if (x + 0.5 >= z.x0 && x + 0.5 <= z.x1 && zz + 0.5 >= z.z0 && zz + 0.5 <= z.z1) inside++;
        }
    void c;
    let hurt = 0;
    const g = info.guard;
    for (let i = 0; i < g.length; i += 2) {
      world.unkey(g[i], xyz);
      if (world.get(xyz[0], xyz[1], xyz[2]) !== g[i + 1]) hurt++;
    }
    const guardN = g.length / 2;
    const collapsed = initial ? 1 - standing / initial : 1;
    const inZone = total ? inside / total : 1;
    const damage = guardN ? hurt / guardN : 0;
    const ok = collapsed >= 0.85 && inZone >= 0.8 && damage <= 0.02;
    let stars = 0;
    if (ok) {
      stars = 1;
      if (d.used <= level.par) stars = 2;
      if (stars === 2 && damage === 0 && inZone >= 0.95) stars = 3;
    }
    d.result = { collapsed, inZone, damage, charges: d.used, stars, ok };
    emit({ t: 'done', result: d.result });
  }
  d.finish = finish;
  return d;
}
