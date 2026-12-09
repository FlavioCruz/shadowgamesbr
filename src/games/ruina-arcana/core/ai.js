/**
 * Inteligência dos inimigos, das invocações e dos bruxos-bot. Cada um escolhe um alvo (o inimigo mais
 * perto que ele enxerga; a sósia atrai), anda até ele — direto quando dá, por um caminho (A* nas colunas
 * de voxels) quando algo bloqueia — e ataca: espada, arco, besta, magias. Medo faz fugir; fúria faz
 * atacar qualquer um. Os bots das arenas mantêm distância, andam de lado, pulam, se curam e se
 * protegem, usando as seis magias que levam.
 */
import { VOXEL, SOLID, isWater, M } from '../../../shared/voxel/materials.js';

/* o que o aríete arrebenta: construção e madeira (o terreno ele contorna) */
const BUILT = new Uint8Array(256);
for (const k of ['cobble', 'brick', 'castle', 'mossy', 'planks', 'darkwood', 'log', 'birch', 'iron', 'plaster', 'thatch', 'tile', 'slate', 'glass', 'conjured', 'hay', 'clothRed', 'clothBlue', 'clothCream', 'leaves', 'pine', 'autumn', 'bush', 'ice']) BUILT[M[k]] = 1;
import { spellById } from '../config/spells.js';
import { DIFFICULTY } from '../config/creatures.js';
import { hostile, centerY, wandTip, eyeY } from './actors.js';
import { castBlock } from './spells.js';

/** Voxels livres para passar (1,8 m), na escala do mundo de agora. */
const head = () => Math.ceil(1.8 / VOXEL);

/* ------------------------------------------------------------------ caminho */

/** Altura (voxel) em que dá para ficar em pé na coluna (x, z), perto de y. -1 se não der. */
function standY(world, x, z, y, up = Math.round(1 / VOXEL), down = Math.round(4 / VOXEL)) {
  const HEAD = head();
  for (let yy = y + up; yy >= y - down; yy--) {
    if (!SOLID[world.get(x, yy - 1, z)] || isWater(world.get(x, yy - 1, z))) continue;
    let free = true;
    for (let k = 0; k < HEAD; k++)
      if (SOLID[world.get(x, yy + k, z)]) {
        free = false;
        break;
      }
    if (free) return yy;
  }
  return -1;
}

/**
 * A* nas colunas: de (sx, sy, sz) até perto de (tx, tz). Devolve pontos em metros ou null. Anda em casas
 * de meio metro (com voxel de 0,25 m, de dois em dois voxels, conferindo a coluna do meio).
 */
export function findPath(world, sx, sy, sz, tx, ty, tz, limit = 2600) {
  const s = Math.max(1, Math.round(0.5 / VOXEL));
  const start = [Math.floor(sx / VOXEL), Math.floor(sy / VOXEL), Math.floor(sz / VOXEL)];
  const goal = [Math.floor(tx / VOXEL), Math.floor(ty / VOXEL), Math.floor(tz / VOXEL)];
  const key = (x, z) => x * 100003 + z;
  const open = [{ x: start[0], y: start[1], z: start[2], g: 0, f: 0, parent: null }];
  const seen = new Map([[key(start[0], start[2]), 0]]);
  let best = open[0],
    bestH = Infinity;
  let n = 0;
  while (open.length && n++ < limit) {
    // menor f (lista pequena: busca linear)
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    const h = Math.hypot(cur.x - goal[0], cur.z - goal[2]);
    if (h < bestH) (bestH = h), (best = cur);
    if (h < 2 * s) break;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cur.x + dx * s,
          nz = cur.z + dz * s;
        let ny = -1;
        if (s > 1) {
          // a coluna do meio (parede fina de um voxel)
          const my = standY(world, cur.x + dx, cur.z + dz, cur.y);
          if (my >= 0) ny = standY(world, nx, nz, my);
          if (ny - cur.y > 1 / VOXEL) ny = -1;
        } else ny = standY(world, nx, nz, cur.y);
        if (ny < 0) continue;
        if (dx && dz && (standY(world, cur.x + dx * s, cur.z, cur.y) < 0 || standY(world, cur.x, cur.z + dz * s, cur.y) < 0)) continue;
        const climb = (ny - cur.y) * VOXEL;
        const g = cur.g + ((dx && dz ? 1.41 : 1) + (climb > 0.6 ? 3 : 0) + (climb < -1.1 ? 1 : 0)) * s;
        const k = key(nx, nz);
        if (seen.has(k) && seen.get(k) <= g) continue;
        seen.set(k, g);
        open.push({ x: nx, y: ny, z: nz, g, f: g + Math.hypot(nx - goal[0], nz - goal[2]) * 1.1, parent: cur });
      }
  }
  if (!best || best === open[0]?.parent) return null;
  const pts = [];
  for (let c = best; c; c = c.parent) pts.push([(c.x + 0.5) * VOXEL, c.y * VOXEL, (c.z + 0.5) * VOXEL]);
  pts.reverse();
  // tira pontos intermediários em linha reta (anda mais solto)
  const out = [];
  for (let i = 0; i < pts.length; i += 3) out.push(pts[i]);
  if (pts.length) out.push(pts[pts.length - 1]);
  return out.length > 1 ? out : null;
}

/* ------------------------------------------------------------------ comum */

function visible(sim, a, b) {
  const o = [a.x, eyeY(a), a.z];
  const t = [b.x, centerY(b), b.z];
  const d = [t[0] - o[0], t[1] - o[1], t[2] - o[2]];
  const len = Math.hypot(...d);
  if (len < 0.5) return true;
  const hit = sim.world.raycast(o[0], o[1], o[2], d[0] / len, d[1] / len, d[2] / len, len - 0.4);
  return !hit;
}

/** Escolhe o alvo: inimigo mais perto (visto); a sósia chama atenção; invisível só bem de perto. */
function pickTarget(sim, a, range) {
  const brain = a.brain;
  brain.lookT = (brain.lookT || 0) - 1;
  if (brain.target != null && brain.lookT > 0) {
    const t = sim.actorById(brain.target);
    if (t && t.alive && (hostile(a, t) || a.st.frenzy > 0)) return t;
  }
  brain.lookT = 30;
  let best = null,
    bd = Infinity;
  for (const b of sim.actors) {
    if (!b.alive || b === a) continue;
    if (!(a.st.frenzy > 0 ? b.id !== a.owner : hostile(a, b))) continue;
    let d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (d > (a.st.blind > 0 ? Math.min(range, 4) : range)) continue;
    if (b.st.invis > 0 && d > 2.5) continue;
    if (b.def?.decoy) d *= 0.4;
    if (b.id === a.hurtFrom?.id && a.hurtFrom.t < 4) d *= 0.5;
    if (d < bd && (d < 12 || visible(sim, a, b))) (bd = d), (best = b);
  }
  brain.target = best?.id ?? null;
  return best;
}

/** Anda na direção de (tx, tz) com velocidade `speed`; pula obstáculos; usa caminho se travar. */
function steer(sim, a, tx, ty, tz, speed, dt, flee = false) {
  const brain = a.brain;
  let gx = tx,
    gz = tz;
  // caminho
  if (brain.path && !flee) {
    const p = brain.path[brain.pathI];
    if (p) {
      gx = p[0];
      gz = p[2];
      if (Math.hypot(p[0] - a.x, p[2] - a.z) < 0.7) brain.pathI++;
      if (brain.pathI >= brain.path.length) brain.path = null;
    }
  }
  let dx = gx - a.x,
    dz = gz - a.z;
  if (flee) (dx = -dx), (dz = -dz);
  const l = Math.hypot(dx, dz) || 1;
  const wantX = (dx / l) * speed,
    wantZ = (dz / l) * speed;
  const accel = a.onGround ? 10 : 2.5;
  if (a.st.knock <= 0 || a.onGround) {
    a.vx += (wantX - a.vx) * Math.min(1, accel * dt);
    a.vz += (wantZ - a.vz) * Math.min(1, accel * dt);
  }
  if (a.kind !== 'wizard') a.yaw = Math.atan2(-dx, -dz);
  // travou? pula; continua travado: procura caminho
  const moved = Math.hypot(a.x - (brain.lastX ?? a.x), a.z - (brain.lastZ ?? a.z));
  brain.checkT = (brain.checkT || 0) - dt;
  if (brain.checkT <= 0) {
    brain.checkT = 0.6;
    brain.stuck = moved < speed * 0.6 * 0.25 ? (brain.stuck || 0) + 1 : 0;
    brain.lastX = a.x;
    brain.lastZ = a.z;
    if (brain.stuck >= 1 && a.onGround) {
      a.vy = a.def?.big ? 8 : 7.6;
      a.onGround = false;
    }
    if (brain.stuck >= 2 && !flee && (!brain.path || brain.stuck >= 4)) {
      brain.path = findPath(sim.world, a.x, a.y, a.z, tx, ty, tz);
      brain.pathI = 1;
      brain.stuck = 0;
    }
  }
  if (a.blocked && a.onGround && sim.rng() < dt * 3) {
    a.vy = 7.6;
    a.onGround = false;
  }
  a.blocked = false;
  a.anim.walk += Math.hypot(a.vx, a.vz) * dt;
}

/* ------------------------------------------------------------------ criaturas */

/** Morador: passeia perto de casa (para na porta, na oficina, na praça); foge de quem ataca. */
function thinkVillager(sim, a, speed, dt) {
  const brain = a.brain;
  brain.scanT = (brain.scanT || 0) - dt;
  if (brain.scanT <= 0) {
    brain.scanT = 0.6;
    brain.threat = null;
    let bd = 16;
    for (const b of sim.actors) {
      if (!b.alive || !hostile(a, b) || b.def?.villager) continue;
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d < bd) (bd = d), (brain.threat = b.id);
    }
  }
  const threat = brain.threat != null ? sim.actorById(brain.threat) : null;
  if (threat?.alive) {
    steer(sim, a, threat.x, threat.y, threat.z, speed * 1.15, dt, true);
    return;
  }
  const home = a.home || [a.x, a.y, a.z];
  brain.wanderT = (brain.wanderT || 0) - dt;
  if (brain.wanderT <= 0 || !brain.goal) {
    brain.wanderT = 4 + sim.rng() * 6;
    const r = sim.rng() < 0.4 ? 1.5 : 9;
    brain.goal = [home[0] + (sim.rng() - 0.5) * 2 * r, home[2] + (sim.rng() - 0.5) * 2 * r];
  }
  if (Math.hypot(brain.goal[0] - a.x, brain.goal[1] - a.z) > 1.2) steer(sim, a, brain.goal[0], a.y, brain.goal[1], speed * 0.38, dt);
  else {
    a.vx *= 1 - 6 * dt;
    a.vz *= 1 - 6 * dt;
  }
}

export function thinkCreature(sim, a, dt) {
  const def = a.def;
  a.brain ||= { target: null };
  const brain = a.brain;
  const diff = DIFFICULTY[sim.rules.difficulty] || DIFFICULTY.normal;
  if (a.st.stun > 0 || a.held > 0) {
    a.vx *= 1 - 4 * dt;
    a.vz *= 1 - 4 * dt;
    return;
  }
  const speed = def.speed * (a.st.slow > 0 ? 0.5 : 1);
  // medo: foge
  if (a.st.fear > 0 && a.fearFrom) {
    steer(sim, a, a.fearFrom[0], a.y, a.fearFrom[1], speed * 1.1, dt, true);
    return;
  }
  // sósia: corre em volta do dono e finge conjurar
  if (def.decoy) {
    const owner = sim.actorById(a.owner);
    brain.wanderT = (brain.wanderT || 0) - dt;
    if (brain.wanderT <= 0 || !brain.goal) {
      brain.wanderT = 1.5 + sim.rng() * 2;
      const ox = owner ? owner.x : a.x,
        oz = owner ? owner.z : a.z;
      brain.goal = [ox + (sim.rng() - 0.5) * 24, oz + (sim.rng() - 0.5) * 24];
      a.anim.cast = 0.35;
    }
    steer(sim, a, brain.goal[0], a.y, brain.goal[1], speed, dt);
    return;
  }
  if (def.villager) return thinkVillager(sim, a, speed, dt);
  if (def.siege) return thinkSiege(sim, a, dt, diff);
  const order = a.order;
  let target = pickTarget(sim, a, def.boss ? 70 : order ? (order.type === 'hold' ? 26 : 40) : 45);
  // com ordem: não corre atrás de quem está longe do lugar da ordem
  if (target && order) {
    const p = orderPoint(sim, a);
    if (p && Math.hypot(target.x - p[0], target.z - p[2]) > (order.type === 'hold' ? 22 : order.type === 'follow' ? 26 : 34)) target = null;
  }
  if (!target) {
    if (order) return moveByOrder(sim, a, speed, dt);
    // invocação segue o dono; inimigo volta para casa
    const owner = a.owner != null ? sim.actorById(a.owner) : null;
    const home = owner ? [owner.x, owner.y, owner.z] : a.home;
    if (home && Math.hypot(home[0] - a.x, home[2] - a.z) > (owner ? 4 : 3)) steer(sim, a, home[0], home[1], home[2], speed * (owner ? 1 : 0.5), dt);
    else {
      a.vx *= 1 - 6 * dt;
      a.vz *= 1 - 6 * dt;
    }
    return;
  }
  const dist = Math.hypot(target.x - a.x, target.z - a.z);
  const w = def.weapon;
  // reação: demora a perceber
  brain.seen = (brain.seen || 0) + dt;
  if (brain.seen < diff.react * (def.summon ? 0.3 : 1)) return;
  if (def.mage) return mageAttack(sim, a, target, dist, dt, diff);
  if (!w || a.st.disarm > 0) {
    // desarmado: foge e volta depois
    steer(sim, a, target.x, target.y, target.z, speed, dt, true);
    return;
  }
  if (w.kind === 'melee') {
    a.attackT -= dt;
    if (a.windup > 0) {
      a.windup -= dt;
      a.vx *= 1 - 6 * dt;
      a.vz *= 1 - 6 * dt;
      a.yaw = Math.atan2(-(target.x - a.x), -(target.z - a.z));
      if (a.windup <= 0) swing(sim, a, w);
      return;
    }
    if (dist < w.reach + target.r && Math.abs(target.y - a.y) < 2.2) {
      a.vx *= 1 - 6 * dt;
      a.vz *= 1 - 6 * dt;
      a.yaw = Math.atan2(-(target.x - a.x), -(target.z - a.z));
      if (a.attackT <= 0) {
        a.windup = w.every * 0.35;
        a.anim.swing = w.every * 0.6;
        a.attackT = w.every;
      }
      return;
    }
    // repath quando o alvo andou muito
    if (brain.path && brain.pathTarget && Math.hypot(brain.pathTarget[0] - target.x, brain.pathTarget[1] - target.z) > 6) brain.path = null;
    if (brain.path && !brain.pathTarget) brain.pathTarget = [target.x, target.z];
    steer(sim, a, target.x, target.y, target.z, speed, dt);
    return;
  }
  // arco ou besta: guarda distância e atira
  const keep = def.keep || 16;
  const see = (brain.seeT = (brain.seeT || 0) - dt) > 0 ? brain.canSee : ((brain.seeT = 0.4), (brain.canSee = visible(sim, a, target)));
  if (dist > w.range || !see) steer(sim, a, target.x, target.y, target.z, speed, dt);
  else if (dist < keep * 0.6) steer(sim, a, target.x, target.y, target.z, speed * 0.8, dt, true);
  else {
    a.vx *= 1 - 6 * dt;
    a.vz *= 1 - 6 * dt;
  }
  a.yaw = Math.atan2(-(target.x - a.x), -(target.z - a.z));
  a.attackT -= dt;
  if (see && dist < w.range && a.attackT <= 0) {
    a.attackT = w.every * (0.8 + sim.rng() * 0.4);
    a.anim.swing = 0.4;
    shoot(sim, a, target, w, diff);
  }
}

/* ------------------------------------------------------------------ exército e cerco */

/** O ponto da ordem (seguir: o líder; automático: o que o capitão da missão mandar). */
export function orderPoint(sim, a) {
  const o = a.order;
  if (!o) return null;
  if (o.type === 'follow') {
    const l = sim.actorById(o.leader) || sim.player;
    return l && l.alive ? [l.x, l.y, l.z] : null;
  }
  if (o.type === 'auto') return sim.armyGoal?.(a) || o.point || null;
  return o.point || null;
}
/** Anda até o ponto da ordem, em formação (cada um no seu lugar em volta do ponto). */
function moveByOrder(sim, a, speed, dt) {
  const p = orderPoint(sim, a);
  if (!p) {
    a.vx *= 1 - 6 * dt;
    a.vz *= 1 - 6 * dt;
    return;
  }
  const k = a.formation ?? 0;
  const ang = k * 2.39996,
    rad = a.order.type === 'follow' ? 3 + (k % 6) * 0.9 : 1.5 + Math.sqrt(k) * 1.6;
  const gx = p[0] + Math.cos(ang) * rad,
    gz = p[2] + Math.sin(ang) * rad;
  if (Math.hypot(gx - a.x, gz - a.z) > 1.2) steer(sim, a, gx, p[1], gz, speed * (Math.hypot(gx - a.x, gz - a.z) > 10 ? 1 : 0.7), dt);
  else {
    a.vx *= 1 - 6 * dt;
    a.vz *= 1 - 6 * dt;
  }
}

/** Catapulta (dispara pedras em arco) e aríete (anda até o alvo e arrebenta o que estiver na frente). */
function thinkSiege(sim, a, dt, diff) {
  const def = a.def;
  a.attackT = (a.attackT ?? def.every * 0.5) - dt;
  const damp = () => {
    a.vx *= 1 - 5 * dt;
    a.vz *= 1 - 5 * dt;
  };
  if (a.st.stun > 0) return damp();
  const point = orderPoint(sim, a);
  if (def.siege === 'catapult') {
    let aim = null;
    if (point && a.order?.type !== 'follow' && Math.hypot(point[0] - a.x, point[2] - a.z) <= def.range) aim = point;
    if (!aim) {
      const t = pickTarget(sim, a, def.range);
      if (t) aim = [t.x, t.y + 0.5, t.z];
    }
    if (!aim && a.siegeTargets?.length) {
      a.siegeAim ||= a.siegeTargets[Math.floor(sim.rng() * a.siegeTargets.length)];
      aim = a.siegeAim;
    }
    // longe demais: anda (devagar) até ficar ao alcance do ponto da ordem
    if (point && Math.hypot(point[0] - a.x, point[2] - a.z) > (a.order?.type === 'follow' ? 8 : def.range * 0.8)) steer(sim, a, point[0], point[1], point[2], def.speed, dt);
    else damp();
    if (aim) a.yaw = Math.atan2(-(aim[0] - a.x), -(aim[2] - a.z));
    if (aim && a.attackT <= 0 && Math.hypot(aim[0] - a.x, aim[2] - a.z) <= def.range) {
      a.attackT = def.every * (0.85 + sim.rng() * 0.3);
      a.anim.swing = 1.2;
      a.siegeAim = null;
      launchBoulder(sim, a, aim, diff);
    }
    return;
  }
  // aríete
  const goal = point || a.siegeTarget;
  if (!goal) return damp();
  const d = Math.hypot(goal[0] - a.x, goal[2] - a.z);
  const ux = (goal[0] - a.x) / (d || 1),
    uz = (goal[2] - a.z) / (d || 1);
  // só arrebenta construção (e árvore); morro e pedra do chão ele contorna. Procura logo à frente (a
  // muralha pode estar encostada nele) e até 1,3 m adiante, do chão até o topo (galho de árvore também)
  const builtAt = (x, y, z) => BUILT[sim.ws.at(x, y, z)] === 1;
  let ahead = null;
  for (const reach of [a.r + 0.2, a.r + 0.7, a.r + 1.3]) {
    const p = [a.x + ux * reach, a.y + 1.1, a.z + uz * reach];
    if (builtAt(p[0], p[1], p[2]) || builtAt(p[0], p[1] + 1, p[2]) || builtAt(p[0], p[1] + a.h - 1.25, p[2])) {
      ahead = p;
      break;
    }
  }
  // travado há tempo (galho baixo, entulho, canto de casa): arrebenta o que estiver na frente de onde
  // ele está tentando ir, do chão até o topo
  a.ramT = (a.ramT ?? 0) + dt;
  if (a.ramT > 2.5) {
    const moved = Math.hypot(a.x - (a.ramX ?? a.x), a.z - (a.ramZ ?? a.z));
    if (moved < 0.6 && d > 2 && a.attackT <= 0) {
      const sp = Math.hypot(a.vx, a.vz);
      const mx = sp > 0.05 ? a.vx / sp : ux,
        mz = sp > 0.05 ? a.vz / sp : uz;
      a.attackT = def.every;
      a.anim.swing = 0.5;
      for (const hy of [0.9, 1.9, a.h - 0.3]) sim.ws.blast(a.x + mx * (a.r + 0.8), a.y + hy, a.z + mz * (a.r + 0.8), def.radius * 0.8, def.power, { cause: 'smash', kick: [mx * 5, 3, mz * 5, 1, 0, 1] });
      sim.fx.burst?.('dust', [a.x + mx * 1.4, a.y + 1.5, a.z + mz * 1.4], 14, 0x9a8a70);
      sim.fx.sound?.('golpe', [a.x, a.y + 1, a.z]);
      if (a.brain) a.brain.path = null;
    }
    a.ramT = 0;
    a.ramX = a.x;
    a.ramZ = a.z;
  }
  const blocked = !!ahead;
  if (!ahead) ahead = [a.x + ux * (a.r + 1.1), a.y + 1.1, a.z + uz * (a.r + 1.1)];
  if (!blocked && d < 1.5) return damp();
  if (!blocked) return steer(sim, a, goal[0], goal[1], goal[2], def.speed, dt);
  a.yaw = Math.atan2(-ux, -uz);
  if (blocked) {
    damp();
    if (a.attackT <= 0) {
      a.attackT = def.every;
      a.anim.swing = 0.5;
      sim.ws.blast(ahead[0] + ux * 0.4, ahead[1] + 0.3, ahead[2] + uz * 0.4, def.radius, def.power, { cause: 'smash', kick: [ux * 6, 3, uz * 6, 1, 0, 1] });
      for (const b of sim.actors)
        if (b.alive && hostile(a, b) && Math.hypot(b.x - ahead[0], b.z - ahead[2]) < 1.8) {
          sim.damage(b, 30, { from: a, type: 'blunt', spell: 'ariete', dir: [ux, uz], melee: true });
          sim.push(b, ux * 8, 4, uz * 8);
        }
      sim.fx.burst?.('dust', ahead, 14, 0x9a8a70);
      sim.fx.sound?.('golpe', ahead);
    }
    return;
  }
}

function launchBoulder(sim, a, target, diff) {
  const def = a.def;
  const o = [a.x - Math.sin(a.yaw) * 0.8, a.y + 2.8, a.z - Math.cos(a.yaw) * 0.8];
  const dx = target[0] - o[0],
    dy = target[1] - o[1],
    dz = target[2] - o[2];
  const flat = Math.hypot(dx, dz);
  const T = Math.max(1.5, Math.min(4, flat / 18));
  const g = 14;
  const err = diff.aim * flat * 0.5;
  const tx = dx + (sim.rng() - 0.5) * err,
    tz = dz + (sim.rng() - 0.5) * err;
  sim.projectiles.push({
    id: sim.nextFxId(),
    type: 'boulder',
    spell: { id: 'catapulta', color: 0x8a8070 },
    owner: a.id,
    team: a.team,
    pos: o,
    vel: [tx / T, (dy + 0.5 * g * T * T) / T, tz / T],
    grav: g,
    life: T + 3,
    rad: 0.5,
    dmg: def.dmg,
    power: def.power,
    radius: def.radius
  });
  sim.onShot?.(sim.projectiles[sim.projectiles.length - 1]);
  sim.fx.sound?.('arremesso', o);
}

function swing(sim, a, w) {
  const fx = -Math.sin(a.yaw),
    fz = -Math.cos(a.yaw);
  let hitAny = false;
  for (const b of sim.actors) {
    if (!b.alive || b === a || !(hostile(a, b) || (a.st.frenzy > 0 && b.id !== a.owner))) continue;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    if (d > w.reach + b.r + 0.3 || Math.abs(b.y - a.y) > 2.2) continue;
    if ((dx * fx + dz * fz) / (d || 1) < 0.35) continue;
    const dealt = sim.damage(b, w.dmg, { from: a, type: w.burn ? 'fire' : 'blunt', spell: a.kind, dir: [fx, fz], melee: true });
    if (w.burn && b.st.wet <= 0) b.st.burn = Math.max(b.st.burn, 3);
    // as invocações das trevas: a mordida que sangra, o toque frio que suga a vida para o dono
    if (w.bleed && b.alive && !b.def?.siege) b.st.bleed = Math.max(b.st.bleed, w.bleed);
    if (w.chill && b.alive) b.st.slow = Math.max(b.st.slow, w.chill);
    if (w.drain && dealt > 0) {
      const owner = a.owner != null ? sim.actorById(a.owner) : null;
      if (owner?.alive) owner.hp = Math.min(owner.maxHp, owner.hp + dealt * w.drain);
    }
    sim.push(b, fx * (a.def.big ? 8 : 3), a.def.big ? 5 : 2, fz * (a.def.big ? 8 : 3));
    hitAny = true;
  }
  if (w.smash) {
    // o golem esmurra a parede da frente também
    const p = [a.x + fx * 1.6, a.y + 1.2, a.z + fz * 1.6];
    sim.ws.blast(p[0], p[1], p[2], 1.3, 3.6, { cause: 'smash', kick: [fx * 5, 4, fz * 5, 1, 0, 1] });
    sim.fx.burst?.('dust', p, 16, 0x9a9a9a);
  }
  sim.fx.sound?.(hitAny ? 'golpe' : 'vento', [a.x, a.y, a.z]);
}

function shoot(sim, a, target, w, diff) {
  const o = [a.x - Math.sin(a.yaw) * 0.5, a.y + 1.45, a.z - Math.cos(a.yaw) * 0.5];
  const t = [target.x + target.vx * 0.3, centerY(target), target.z + target.vz * 0.3];
  const dx = t[0] - o[0],
    dz = t[2] - o[2];
  const flat = Math.hypot(dx, dz);
  const time = flat / w.speed;
  const g = w.bolt ? 4 : 9.8;
  const err = diff.aim * (1 + flat / 30);
  const vy = (t[1] - o[1]) / time + 0.5 * g * time;
  const ang = Math.atan2(dz, dx) + (sim.rng() - 0.5) * err * 2;
  sim.projectiles.push({
    id: sim.nextFxId(),
    type: 'arrow',
    spell: { id: 'flecha', color: 0x8a6a40 },
    owner: a.id,
    team: a.team,
    pos: o,
    vel: [Math.cos(ang) * w.speed, vy + (sim.rng() - 0.5) * err * 8, Math.sin(ang) * w.speed],
    grav: g,
    life: 4,
    rad: 0.12,
    dmg: w.dmg,
    bolt: !!w.bolt
  });
  sim.onShot?.(sim.projectiles[sim.projectiles.length - 1]);
  sim.fx.sound?.('arco', o);
}

/** Magos inimigos (e a arquimaga): escolhem uma magia de ataque pela distância. */
function mageAttack(sim, a, target, dist, dt, diff) {
  const def = a.def;
  const keep = def.keep || 16;
  const brain = a.brain;
  brain.strafeT = (brain.strafeT || 0) - dt;
  if (brain.strafeT <= 0) {
    brain.strafeT = 1 + sim.rng() * 1.5;
    brain.strafe = sim.rng() < 0.5 ? -1 : 1;
  }
  const see = visible(sim, a, target);
  if (!see || dist > 40) steer(sim, a, target.x, target.y, target.z, def.speed, dt);
  else if (dist < keep * 0.6) steer(sim, a, target.x, target.y, target.z, def.speed, dt, true);
  else {
    const sx = -(target.z - a.z) / dist,
      sz = (target.x - a.x) / dist;
    steer(sim, a, a.x + sx * brain.strafe * 5, a.y, a.z + sz * brain.strafe * 5, def.speed * 0.7, dt);
  }
  a.yaw = Math.atan2(-(target.x - a.x), -(target.z - a.z));
  wizardSpells(sim, a, target, dist, see, dt, diff);
}

/* ------------------------------------------------------------------ bruxos-bot */

const ATTACK = ['faisca', 'bola', 'centelha', 'gelo', 'atordoar', 'desarmar', 'lamina', 'cruzado', 'meteoro', 'torrente', 'maremoto', 'terremoto', 'guilhotina', 'empurrao', 'inferno', 'furia', 'trovao', 'chuva_fogo', 'runa', 'abismo', 'nevasca', 'luz', 'pesadelo', 'encanto', 'cometa', 'pedregulho', 'raizes', 'tornado', 'banir', 'silencio', 'cegueira', 'lacero', 'ossos', 'relampago_negro', 'fogo_maldito', 'nex', 'murchar', 'cinza', 'correntes', 'sufocar', 'sepultura', 'dreno', 'loucura', 'tormento', 'desespero', 'sono', 'submissao', 'traidor', 'ruina'];
const GROUND = new Set(['terremoto', 'meteoro', 'trovao', 'chuva_fogo', 'runa', 'abismo', 'nevasca', 'santuario', 'cometa', 'raizes', 'tornado', 'silencio', 'sepultura', 'sono']);

/** Escolhe e solta uma magia (bots e magos inimigos). */
function wizardSpells(sim, a, target, dist, see, dt, diff) {
  const brain = a.brain;
  const inp = a.input;
  brain.castT = (brain.castT || 0) - dt;
  // canalizando: mantém por um tempo
  if (a.channel) {
    brain.chanT -= dt;
    aimWith(sim, a, target, spellById(a.channel.spell), diff);
    inp.cast = brain.chanT > 0;
    if (!inp.cast) sim.release(a);
    return;
  }
  inp.cast = false;
  if (brain.castT > 0) return;
  const has = id => a.spells.includes(id) && !castBlock(a, spellById(id));
  const use = (id, hold = 0) => {
    const spell = spellById(id);
    aimWith(sim, a, target, spell, diff);
    if (sim.cast(a, id)) {
      if (hold > 0) {
        brain.chanT = hold;
        inp.cast = true;
      }
      brain.castT = (0.35 + sim.rng() * 0.6) / diff.spells;
      return true;
    }
    return false;
  };
  // defesa
  if (a.st.burn > 0 && has('jato') && sim.rng() < 0.5) {
    aimWith(sim, a, a, null, diff);
    if (sim.cast(a, 'jato')) {
      brain.chanT = 0.5;
      inp.cast = true;
      a.input.aim = [a.x, a.y - 1, a.z];
      return;
    }
  }
  if (a.hp < a.maxHp * 0.35) {
    if (has('barreira') && dist < 15) return void use('barreira');
    if (has('curar') && (dist > 18 || !see)) return void use('curar', 1.6);
    if (has('passo') && dist < 10) {
      const away = [a.x - (target.x - a.x), a.y, a.z - (target.z - a.z)];
      a.input.aim = away;
      if (sim.cast(a, 'passo')) return void (brain.castT = 0.4);
    }
    if (has('muralha') && dist < 25 && see && sim.rng() < 0.3) return void use('muralha');
  }
  const incoming = sim.projectiles.some(p => p.team !== a.team && Math.hypot(p.pos[0] - a.x, p.pos[1] - centerY(a), p.pos[2] - a.z) < 7);
  if (incoming && has('escudo') && sim.rng() < 0.35 * diff.spells) return void use('escudo', 0.7);
  if (!see) return;
  // invocações primeiro
  for (const id of ['colosso', 'elemental', 'espectros', 'cavaleiro_esp', 'urso', 'golem', 'sombra', 'arqueiro_esp', 'caes', 'mortos', 'lobo', 'espadas', 'sosia']) if (has(id) && dist < 35 && sim.rng() < 0.5) return void use(id);
  if (has('anel_fogo') && dist < 5.5 && sim.rng() < 0.4) return void use('anel_fogo');
  if (has('purificar') && (a.st.burn > 0 || a.st.slow > 0 || a.st.root > 0 || a.st.blind > 0) && sim.rng() < 0.4) return void use('purificar');
  if (has('reflexo') && incoming && sim.rng() < 0.3) return void use('reflexo');
  if (has('pele_pedra') && dist < 12 && sim.rng() < 0.2) return void use('pele_pedra');
  if (has('invisivel') && dist < 20 && sim.rng() < 0.05) return void use('invisivel');
  if (has('medo') && dist < 8 && sim.rng() < 0.3) return void use('medo');
  // ataque pela distância
  const options = a.spells.filter(id => ATTACK.includes(id) && has(id));
  if (!options.length) return;
  const score = id => {
    const s = spellById(id);
    let v = s.dmg || 10;
    if (s.kind === 'channel') v = dist < s.range * 0.9 ? 25 : -1;
    if (s.range && dist > s.range) v = -1;
    if (id === 'empurrao' && dist > 7) v = -1;
    if ((id === 'torrente' || id === 'maremoto') && dist > 25) v = -1;
    if ((id === 'meteoro' || id === 'chuva_fogo' || id === 'nevasca' || id === 'cometa' || id === 'tornado') && dist < (id === 'cometa' ? 18 : 10)) v = -1;
    if ((id === 'encanto' || id === 'submissao' || id === 'traidor' || id === 'loucura') && (target.kind === 'wizard' || target.def?.boss)) v = -1;
    if ((id === 'sepultura' || id === 'ruina') && dist < 12) v = -1;
    if (id === 'runa' && dist > 14) v = -1;
    if (id === 'guilhotina' && dist > 40) v = -1;
    return v * (0.6 + sim.rng() * 0.8);
  };
  const choice = options.map(id => [id, score(id)]).sort((x, y) => y[1] - x[1])[0];
  if (choice && choice[1] > 0) use(choice[0], spellById(choice[0]).kind === 'channel' ? 0.9 : 0);
}

/** Mira no alvo, adiantando pelo tempo do voo e com erro conforme a dificuldade. */
function aimWith(sim, a, target, spell, diff) {
  const o = wandTip(a);
  let t = [target.x, centerY(target), target.z];
  const speed = spell?.speed;
  if (speed) {
    const d = Math.hypot(t[0] - o[0], t[1] - o[1], t[2] - o[2]);
    const time = d / speed;
    t = [t[0] + target.vx * time, t[1] + (spell.id === 'bola' ? 1.5 * time * time : 0), t[2] + target.vz * time];
  }
  const d = Math.hypot(t[0] - o[0], t[1] - o[1], t[2] - o[2]);
  const err = diff.aim * d;
  t = [t[0] + (sim.rng() - 0.5) * err, t[1] + (sim.rng() - 0.5) * err * 0.6, t[2] + (sim.rng() - 0.5) * err];
  if (spell?.kind === 'wave' || GROUND.has(spell?.id)) t[1] = target.y + 0.2;
  sim.aimAt(a, t);
}

export function thinkBot(sim, a, dt) {
  a.brain ||= { target: null };
  const brain = a.brain;
  const inp = a.input;
  const diff = DIFFICULTY[sim.rules.difficulty] || DIFFICULTY.normal;
  inp.mx = inp.mz = 0;
  inp.jump = false;
  inp.sprint = false;
  if (a.st.stun > 0) return;
  const target = pickTarget(sim, a, 80);
  if (!target) {
    // anda pelo mapa atrás de alguém
    brain.wanderT = (brain.wanderT || 0) - dt;
    if (brain.wanderT <= 0 || !brain.goal) {
      brain.wanderT = 4 + sim.rng() * 4;
      const sp = sim.info.spawns[Math.floor(sim.rng() * sim.info.spawns.length)];
      brain.goal = sp ? [sp.x * VOXEL, sp.y * VOXEL, sp.z * VOXEL] : [a.x, a.y, a.z];
    }
    moveToward(sim, a, brain.goal, dt, true);
    if (a.channel) sim.release(a);
    inp.cast = false;
    return;
  }
  const dist = Math.hypot(target.x - a.x, target.z - a.z);
  brain.seen = brain.target === target.id ? (brain.seen || 0) + dt : 0;
  const see = (brain.seeT = (brain.seeT || 0) - dt) > 0 ? brain.canSee : ((brain.seeT = 0.3), (brain.canSee = visible(sim, a, target)));
  // movimento: distância boa, de lado, pulando às vezes
  brain.strafeT = (brain.strafeT || 0) - dt;
  if (brain.strafeT <= 0) {
    brain.strafeT = 0.8 + sim.rng() * 1.6;
    brain.strafe = sim.rng() < 0.5 ? -1 : 1;
    if (sim.rng() < 0.25) inp.jump = true;
  }
  const want = 14;
  let gx = a.x,
    gz = a.z;
  const ux = (target.x - a.x) / (dist || 1),
    uz = (target.z - a.z) / (dist || 1);
  if (!see || dist > 30) (gx = target.x), (gz = target.z);
  else {
    const radial = dist > want + 4 ? 1 : dist < want - 5 ? -1 : 0;
    gx = a.x + ux * radial * 4 - uz * brain.strafe * 4;
    gz = a.z + uz * radial * 4 + ux * brain.strafe * 4;
  }
  moveToward(sim, a, [gx, target.y, gz], dt, !see || dist > 30);
  inp.sprint = dist > 28;
  if (brain.seen < diff.react) return;
  wizardSpells(sim, a, target, dist, see, dt, diff);
  // olha para o alvo
  if (!a.channel || inp.cast) {
    const o = [a.x, a.y, a.z];
    inp.yaw = Math.atan2(-(target.x - o[0]), -(target.z - o[2]));
  }
}

/** Converte "ir para (x, z)" no movimento do bruxo (relativo ao yaw). */
function moveToward(sim, a, goal, dt, usePath) {
  const brain = a.brain;
  const inp = a.input;
  let gx = goal[0],
    gz = goal[2];
  if (usePath && brain.path) {
    const p = brain.path[brain.pathI];
    if (p) {
      gx = p[0];
      gz = p[2];
      if (Math.hypot(p[0] - a.x, p[2] - a.z) < 0.8) brain.pathI++;
    } else brain.path = null;
  }
  const dx = gx - a.x,
    dz = gz - a.z;
  const l = Math.hypot(dx, dz);
  if (l < 0.3) return;
  // direção no mundo → entrada relativa ao yaw (frente = -z local)
  const s = Math.sin(inp.yaw),
    c = Math.cos(inp.yaw);
  const wx = dx / l,
    wz = dz / l;
  inp.mx = wx * c - wz * s;
  inp.mz = wx * s + wz * c;
  if (!a.channel && !brain.canSee) inp.yaw = Math.atan2(-dx, -dz);
  // travado
  brain.checkT = (brain.checkT || 0) - dt;
  if (brain.checkT <= 0) {
    brain.checkT = 0.6;
    const moved = Math.hypot(a.x - (brain.lastX ?? a.x), a.z - (brain.lastZ ?? a.z));
    brain.stuck = moved < 0.6 ? (brain.stuck || 0) + 1 : 0;
    brain.lastX = a.x;
    brain.lastZ = a.z;
    if (brain.stuck >= 1) inp.jump = true;
    if (brain.stuck >= 2) {
      brain.path = findPath(sim.world, a.x, a.y, a.z, goal[0], goal[1], goal[2]);
      brain.pathI = 1;
      brain.stuck = 0;
    }
  }
}
