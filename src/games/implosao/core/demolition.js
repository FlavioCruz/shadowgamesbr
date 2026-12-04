/**
 * A demolição: as cargas (onde, de que tipo e com que atraso), a detonação em sequência, o desabamento
 * (o motor comum solta o que perde o apoio como um corpo que cai e tomba) e o entulho: um pedaço que bate
 * forte no chão se desfaz em blocos, e os blocos escorrem como areia até assentar numa pilha. No fim, a
 * conta: quanto foi ao chão, quanto ficou dentro da área e quanto atingiu os vizinhos.
 *
 * Sem desenho: os testes rodam isto no Node.
 */
import { createWorldSim } from '../../../shared/voxel/worldsim.js';
import { createCollapse } from '../../../shared/voxel/collapse.js';
import { VOXEL } from '../../../shared/voxel/materials.js';
import { TARGET, GROUND } from '../world/site.js';
import { CHARGES, DELAYS } from '../config/levels.js';
import { REACH } from '../world/load.js';
const STAND = 6; // acima de 3 m do chão ainda conta como "de pé"

export function createDemolition({ world, info, level, rng = Math.random, hooks = {}, free = false }) {
  const events = [];
  const emit = e => events.push(e);
  let col = null;
  const xyz = [0, 0, 0];
  const ws = createWorldSim(world, rng, {
    shard: (x, y, z, m, cause) => hooks.shard?.(x, y, z, m, cause),
    bodySpawn: b => {
      hooks.bodySpawn?.(b);
      emit({ t: 'fall', n: b.voxels ?? 0, x: b.pos[0], y: b.pos[1], z: b.pos[2] });
    },
    bodyRemove: b => hooks.bodyRemove?.(b),
    bodySettle: (b, placed) => col.onSettle(b, placed),
    bodyImpact: (b, speed) => {
      emit({ t: 'impact', x: b.pos[0], y: b.pos[1], z: b.pos[2], speed, size: b.mass });
      // bateu forte: os andares se amassam e viram entulho
      col.onImpact(b, speed);
    }
  });
  // o peso, a dobradiça, o amasso e o entulho que escorre (motor comum: shared/voxel/collapse.js)
  col = createCollapse({ world, ws, reach: REACH, isPart: m => TARGET.has(m), isGrain: m => TARGET.has(m), ground: GROUND, rng, emit, hooks });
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
        for (const [x, y, z] of ws.slash(a, b, [sx * def.width, 0, sz * def.width], def.power).removed) col.seed(world.key(x, y, z));
      }
      ws.settleNow();
    } else for (const [x, y, z] of ws.blast(cx, cy, cz, def.radius, def.power, {})) col.seed(world.key(x, y, z));
    emit({ t: 'boom', kind: c.kind, x: cx, y: cy, z: cz });
  }
  d.step = dt => {
    ws.step(dt);
    col.step(dt);
    if (d.phase !== 'boom') return;
    d.time += dt;
    for (const c of d.charges) if (!c.fired && d.time >= c.delay) fire(c);
    const busy = ws.debris.bodies.length > 0 || col.busy() || d.charges.some(c => !c.fired);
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
