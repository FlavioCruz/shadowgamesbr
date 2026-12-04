/**
 * Um navio na água: a grade de voxels (world/shipgen.js) e o estado — posição, rumo, velocidade, leme,
 * pano (velas recolhidas, meia vela, tudo), tripulação, a água no porão e a pose (arfagem, balanço e o
 * quanto afundou).
 *
 * Flutuação: o volume do casco (casca + porão) por camada dá quanto o navio afunda para deslocar o próprio
 * peso; a água que entra pelos rombos soma peso. Rombo abaixo da linha d'água entra mais rápido quanto
 * mais fundo (e as portinholas, se ficarem abaixo dela, viram rombos também). A tripulação bombeia. Quando
 * o peso passa do volume até o convés, o navio vai a pique.
 *
 * Vento: as velas que ainda estão presas a um mastro inteiro empurram; contra o vento (menos de 40°) quase
 * nada, de través o máximo. Leme só funciona com o navio andando.
 */
import { createDestruction } from '../../../shared/voxel/destruction.js';
import { createFire } from '../../../shared/voxel/fire.js';
import { SOLID, AIR, M, VOXEL, MATERIALS } from '../../../shared/voxel/materials.js';
import { buildShip } from '../world/shipgen.js';
import { waveHeight } from '../world/sea.js';

const V = 1 / VOXEL;
const DRAFT = 0.42; // fração do pontal que fica na água com o navio vazio

let nextShipId = 1;
export const setNextShipId = n => (nextShipId = n);

export function createShip(cls, o = {}) {
  const { grid, info } = buildShip(cls, o.team ?? 0, { pirate: o.pirate });
  const lv = o.upgrades || {};
  const s = {
    id: o.id ?? nextShipId++,
    cls,
    team: o.team ?? 0,
    name: o.name || cls.n,
    grid,
    info,
    destruction: null,
    fire: null,
    x: o.x ?? 0,
    z: o.z ?? 0,
    yaw: o.yaw ?? 0,
    speed: 0,
    rudder: 0,
    sail: o.sail ?? 0.5,
    y: 0,
    roll: 0,
    pitch: 0,
    heave: 0,
    water: 0,
    crew: Math.round(cls.crew * (1 + (lv.tripulacao || 0) * 0.2)),
    crew0: 0,
    alive: true,
    sinking: 0,
    reload: { '-1': 0, 1: 0 },
    reloadTime: cls.reload * Math.pow(0.9, lv.canhoes || 0) * (o.reloadMul ?? 1),
    shotSpeed: 1 + (lv.canhoes || 0) * 0.12,
    hullMul: 1 / (1 + (lv.casco || 0) * 0.25) / (o.hullMul ?? 1),
    pumpMul: 1 + (lv.bombas || 0) * 0.5,
    speedMul: 1 + (lv.velas || 0) * 0.08,
    sailPower: 1,
    rig0: 0,
    hull0: 0,
    damage: 0,
    breaches: 0,
    hitT: 0,
    ai: o.ai || null,
    player: o.player ?? null,
    events: [],
    boarded: false
  };
  s.crew0 = s.crew;
  s.destruction = createDestruction(grid, { onRemoved: (x, y, z, m, cause) => s.events.push(['shard', x, y, z, m, cause]) });
  s.fire = createFire(grid, s.destruction, Math.random, {
    onBurnt: (x, y, z, m) => {
      if (m === M.powder) s.events.push(['magazine', x, y, z]);
    }
  });
  s.rig0 = rigCount(s);
  s.rigNow = s.rig0;
  s.hull0 = info.shell.size;
  s.breachSet = new Set(info.openings); // as portinholas já são aberturas no costado
  const d0 = info.D * DRAFT;
  s.weight0 = volumeBelow(info, d0);
  s.capacity = volumeBelow(info, info.D + 0.5);
  s.draft = d0;
  return s;
}

/** Volume do envoltório do casco abaixo da altura h (voxels, a partir do fundo da grade). */
export function volumeBelow(info, h) {
  let v = 0;
  for (let y = 0; y <= info.D; y++) {
    if (h <= y) break;
    v += info.layerVol[y] * Math.min(1, h - y);
  }
  return v;
}
/** A altura (voxels) em que o casco desloca `w`. */
function draftFor(info, w) {
  let v = 0;
  for (let y = 0; y <= info.D; y++) {
    const lv = info.layerVol[y];
    if (v + lv >= w) return y + (w - v) / Math.max(1, lv);
    v += lv;
  }
  return info.D + 1 + (w - v) / Math.max(1, info.layerVol[info.D]);
}
/** Quantos voxels de vela/verga ainda estão presos a um mastro inteiro. */
export function rigCount(s) {
  let n = 0;
  const xyz = [0, 0, 0];
  for (const m of s.info.masts) {
    if (m.down) continue;
    for (const k of m.rig) {
      s.grid.unkey(k, xyz);
      const mat = s.grid.get(xyz[0], xyz[1], xyz[2]);
      if (mat === M.sail || mat === M.blackSail) n++;
    }
  }
  return n;
}

/** Transforma um ponto do mundo (metros) para a grade do navio (voxels, fracionário). */
export function toLocal(s, x, y, z, out = [0, 0, 0]) {
  const dx = x - s.x,
    dy = y - s.y,
    dz = z - s.z;
  // desfaz rumo, arfagem e balanço (na ordem inversa de toWorld)
  const cy = Math.cos(-s.yaw),
    sy = Math.sin(-s.yaw);
  let lx = dx * cy + dz * sy,
    lz = -dx * sy + dz * cy,
    ly = dy;
  const cp = Math.cos(-s.pitch),
    sp = Math.sin(-s.pitch);
  [ly, lz] = [ly * cp - lz * sp, ly * sp + lz * cp];
  const cr = Math.cos(-s.roll),
    sr = Math.sin(-s.roll);
  [lx, ly] = [lx * cr - ly * sr, lx * sr + ly * cr];
  const c = s.info.center;
  out[0] = (lx + c[0]) * V;
  out[1] = (ly + s.draft * VOXEL) * V;
  out[2] = (lz + c[2]) * V;
  return out;
}
/** Da grade (voxels) para o mundo (metros). */
export function toWorld(s, vx, vy, vz, out = [0, 0, 0]) {
  const c = s.info.center;
  let lx = vx * VOXEL - c[0],
    ly = vy * VOXEL - s.draft * VOXEL,
    lz = vz * VOXEL - c[2];
  const cr = Math.cos(s.roll),
    sr = Math.sin(s.roll);
  [lx, ly] = [lx * cr - ly * sr, lx * sr + ly * cr];
  const cp = Math.cos(s.pitch),
    sp = Math.sin(s.pitch);
  [ly, lz] = [ly * cp - lz * sp, ly * sp + lz * cp];
  const cy = Math.cos(s.yaw),
    sy = Math.sin(s.yaw);
  out[0] = s.x + lx * cy + lz * sy;
  out[1] = s.y + ly;
  out[2] = s.z - lx * sy + lz * cy;
  return out;
}

/** Ângulo entre o rumo e o vento (0 = vento pela popa… π = contra o vento). */
const windFactor = rel => {
  const a = Math.abs(rel); // 0 = vento empurrando pela popa, π = de frente
  if (a > 2.45) return 0.08; // contra o vento: quase parado
  if (a > 1.9) return 0.4 + (2.45 - a) * 0.9;
  if (a > 1.0) return 1;
  return 0.78 + a * 0.22;
};

/**
 * Um passo do navio. env: { wind: [dir, força], amp (ondas), time, seaY }. Devolve eventos em s.events.
 */
export function stepShip(s, dt, env) {
  const info = s.info;
  s.hitT = Math.max(0, s.hitT - dt);
  if (!s.alive) return;
  // fogo a bordo
  s.fire.step(dt);
  for (const k of s.fire.burning.keys()) {
    if (Math.random() < 0.04 * dt * 10) s.crew = Math.max(0, s.crew - 0.02);
    void k;
  }
  // rombos: casco que era casca abaixo do convés e virou ar (só olha o que mudou na grade)
  const xyz = [0, 0, 0];
  const ch = s.grid.changes;
  for (let i = 0; i < ch.length; i += 2) {
    const k = ch[i];
    if (!info.shell.has(k)) continue;
    s.grid.unkey(k, xyz);
    if (SOLID[s.grid.get(xyz[0], xyz[1], xyz[2])]) s.breachSet.delete(k);
    else s.breachSet.add(k);
  }
  ch.length = 0;
  const draft = s.draft;
  let inflow = 0,
    port = 0,
    stbd = 0,
    breaches = 0;
  for (const k of s.breachSet) {
    s.grid.unkey(k, xyz);
    breaches++;
    const depth = draft - xyz[1];
    if (depth <= 0) continue;
    const q = 2.2 * Math.sqrt(depth * VOXEL); // o buraco de uma tábua a 1 m de fundura: ~2 voxels de água por segundo
    inflow += q;
    if (xyz[0] < info.cx) port += q;
    else stbd += q;
  }
  s.breaches = breaches;
  const pumps = (s.crew / Math.max(1, s.crew0)) * (3 + s.capacity * 0.0035) * s.pumpMul * (s.repairing ? 0.5 : 1);
  s.pumping = Math.min(inflow, pumps);
  s.inflow = inflow;
  s.water = Math.max(0, s.water + (inflow - pumps) * dt);
  // reparo: a tripulação tapa os rombos (devagar; menos bombeando)
  if (s.repairing && breaches) {
    s.repairT = (s.repairT || 0) - dt;
    if (s.repairT <= 0) {
      s.repairT = 2.4 / Math.max(0.3, s.crew / s.crew0);
      for (const k of s.breachSet) {
        if (info.openings.includes(k)) continue;
        s.grid.unkey(k, xyz);
        const m = info.shell.get(k);
        s.grid.set(xyz[0], xyz[1], xyz[2], m);
        s.destruction.damage.delete(k);
        s.events.push(['repair', xyz[0], xyz[1], xyz[2]]);
        break;
      }
    }
  }
  // flutuação
  const weight = s.weight0 + s.water;
  // muita água no porão: perde a estabilidade e vai a pique
  if (!s.sinking && s.water > (s.capacity - s.weight0) * 0.7) {
    s.sinking = 0.001;
    s.events.push(['sinking']);
  }
  if (s.sinking) {
    s.sinking += dt;
    s.draft += dt * (0.6 + s.sinking * 0.25) * V * 0.5;
    s.speed *= 1 - dt * 0.6;
    s.pitch += (Math.sign(port - stbd + 0.01) * 0 + (s.sinkPitch ??= Math.random() < 0.5 ? -0.5 : 0.45) - s.pitch) * dt * 0.25;
    s.roll += ((s.sinkRoll ??= (Math.random() - 0.5) * 1.2) - s.roll) * dt * 0.3;
    if (s.draft * VOXEL > info.H * VOXEL + 4) {
      s.alive = false;
      s.events.push(['sunk']);
    }
  } else s.draft += (draftFor(info, weight) - s.draft) * Math.min(1, dt * 0.8);
  // vento e velas
  const [wDir, wStr] = env.wind;
  s.sailPower = s.rig0 ? s.rigNow / s.rig0 : 0;
  const rel = angleDiff(s.yaw, wDir); // 0 = andando com o vento (wDir: para onde o vento sopra)
  const crewK = Math.min(1, 0.35 + (s.crew / s.crew0) * 0.9);
  const want = s.cls.speed * s.speedMul * s.sail * s.sailPower * windFactor(rel) * (0.55 + wStr * 0.45) * crewK * (1 - Math.min(0.6, s.water / s.capacity));
  s.speed += (want - s.speed) * Math.min(1, dt * (want > s.speed ? 0.18 : 0.35));
  // leme
  const turn = s.cls.turn * s.rudder * Math.min(1, Math.abs(s.speed) / 3 + 0.15);
  s.yaw += turn * dt;
  s.x += -Math.sin(s.yaw) * s.speed * dt;
  s.z += -Math.cos(s.yaw) * s.speed * dt;
  // ondas: arfagem e balanço pelos pontos da proa, popa e bordos
  if (!s.sinking) {
    const L = info.L * VOXEL * 0.45,
      Bh = info.B * VOXEL * 0.45;
    const fx = -Math.sin(s.yaw),
      fz = -Math.cos(s.yaw);
    const bow = waveHeight(s.x + fx * L, s.z + fz * L, env.time, env.amp),
      stern = waveHeight(s.x - fx * L, s.z - fz * L, env.time, env.amp);
    const left = waveHeight(s.x - fz * Bh, s.z + fx * Bh, env.time, env.amp),
      right = waveHeight(s.x + fz * Bh, s.z - fx * Bh, env.time, env.amp);
    const mid = (bow + stern + left + right) / 4;
    s.heave += (mid - s.heave) * Math.min(1, dt * 2);
    const heel = ((port - stbd) / Math.max(1, inflow + 1)) * 0.25 + s.rudder * s.speed * 0.012 + Math.sin(rel) * wStr * s.sail * 0.05;
    s.pitch += (Math.atan2(bow - stern, L * 2) * 0.8 - s.pitch) * Math.min(1, dt * 2);
    s.roll += (Math.atan2(right - left, Bh * 2) * 0.8 + heel - s.roll) * Math.min(1, dt * 1.5);
  }
  s.y = env.seaY + s.heave;
  for (const k of ['-1', '1']) s.reload[k] = Math.max(0, s.reload[k] - dt * Math.max(0.25, s.crew / s.crew0));
}
export const angleDiff = (a, b) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/**
 * Uma bala bateu no navio no voxel (vx, vy, vz) da grade. shot: a munição. Devolve o que aconteceu.
 */
export function hitShip(s, vx, vy, vz, shot, power = 1) {
  if (!s.alive) return null;
  const r = shot.radius * V;
  const before = [];
  // casco: a explosão na grade (dano acumula nas tábuas duras)
  const removed = s.destruction.explode(vx + 0.5, vy + 0.5, vz + 0.5, r, shot.hull * power * s.hullMul * 1.15, {});
  // cordame: a corrente arranca vela e verga num raio maior
  if (shot.rig > 3) {
    const rr = r * 1.4;
    for (let y = Math.floor(vy - rr); y <= vy + rr; y++)
      for (let z = Math.floor(vz - rr); z <= vz + rr; z++)
        for (let x = Math.floor(vx - rr); x <= vx + rr; x++) {
          if ((x - vx) ** 2 + (y - vy) ** 2 + (z - vz) ** 2 > rr * rr) continue;
          const m = s.grid.get(x, y, z);
          if ((m === M.sail || m === M.blackSail || (m === M.log && y > s.info.D + 2)) && Math.random() < shot.rig / 12) s.destruction.remove(x, y, z, 'cut');
        }
  }
  // tripulação: quem estava no convés perto
  const onDeck = vy >= s.info.D - 1;
  const lost = Math.min(s.crew, Math.round(shot.crew * power * (onDeck ? 0.9 : 0.3) * (0.5 + Math.random() * 0.8)));
  s.crew -= lost;
  if (shot.fire) for (const [x, y, z] of removed.length ? removed : [[vx, vy, vz]]) s.fire.igniteArea(x, y, z, 1.6, 0.9);
  if (shot.fire) s.fire.ignite(vx, vy, vz, true);
  // pólvora atingida: o paiol explode
  for (const [, , , m] of removed) if (m === M.powder) s.events.push(['magazine', vx, vy, vz]);
  // canhão atingido em cheio (a portinhola dele foi arrancada) não atira mais
  for (const c of s.info.cannons) {
    if (c.dead) continue;
    for (const [x, y, z] of removed)
      if ((x + 0.5 - c.x) ** 2 + (y + 0.5 - c.y) ** 2 + (z + 0.5 - c.z) ** 2 < 2.6) {
        c.dead = true;
        break;
      }
  }
  s.hitT = 0.3;
  s.damage += removed.length;
  checkMasts(s);
  void before;
  return { removed: removed.length, lost };
}

/** Explosão do paiol: um rombo enorme por dentro. */
export function magazineBlast(s, vx, vy, vz) {
  const out = s.destruction.explode(vx + 0.5, vy + 0.5, vz + 0.5, 6, 12, {});
  s.fire.igniteArea(vx, vy, vz, 7, 0.8);
  s.crew = Math.round(s.crew * 0.55);
  s.water += s.capacity * 0.18;
  checkMasts(s);
  return out.length;
}

/** Mastro quebrado: tudo o que está acima da quebra (mastro, vergas, velas) cai no mar. */
export function checkMasts(s) {
  const xyz = [0, 0, 0];
  for (const m of s.info.masts) {
    if (m.down) continue;
    let broken = -1;
    for (let i = 0; i < m.column.length; i++) {
      s.grid.unkey(m.column[i], xyz);
      if (xyz[1] < m.deck) continue;
      if (s.grid.get(xyz[0], xyz[1], xyz[2]) !== M.log) {
        broken = xyz[1];
        break;
      }
    }
    if (broken < 0) continue;
    m.down = true;
    const fell = [];
    for (const k of [...m.column, ...m.rig]) {
      s.grid.unkey(k, xyz);
      if (xyz[1] <= broken && m.column.includes(k)) continue;
      const mat = s.grid.get(xyz[0], xyz[1], xyz[2]);
      if (mat === AIR) continue;
      fell.push([xyz[0], xyz[1], xyz[2], mat]);
      s.grid.set(xyz[0], xyz[1], xyz[2], AIR);
      s.fire.burning.delete(k);
    }
    s.events.push(['mast', m.index, broken, fell]);
  }
  s.rigNow = rigCount(s);
}

/** O estado da grade do navio em números (para o HUD e a IA). */
export function shipStatus(s) {
  return {
    hull: s.hull0 ? 1 - s.breaches / s.hull0 : 1,
    water: Math.min(1, s.water / Math.max(1, (s.capacity - s.weight0) * 0.7)),
    crew: s.crew / s.crew0,
    sails: s.sailPower,
    fire: s.fire.burning.size
  };
}
export { MATERIALS };
