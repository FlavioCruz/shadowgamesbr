/**
 * Uma missão da história rodando: passo a passo (chegar, derrotar, derrubar, apagar, aguentar, chefe,
 * defender, reconstruir), com os inimigos de cada passo, as ondas, a seta do objetivo e o ponto de
 * recomeço (onde o passo começou). Não mexe na tela: o jogo lê `objective()`, `marker()` e `boss`.
 *
 * Medidas em voxels (as folgas em volta das construções) são em voxels de 0,5 m vezes info.S (voxel de
 * 0,25 m: o dobro de voxels para a mesma folga em metros).
 */
import { VOXEL, SOLID, FLAM, M, MATERIALS, AIR, PLANT, isWater, BEDROCK } from '../../../shared/voxel/materials.js';
import { CREATURES } from '../config/creatures.js';
import { t } from '../i18n.js';


/** Onde fica um lugar do mapa, em metros: { x, y, z, r, place }. */
export function placeOf(info, ref) {
  const list = info.places[ref.place] || [];
  const p = list[ref.i ?? 0] || list[0];
  if (!p) return null;
  const x = (p.x ?? p.cx) * VOXEL,
    z = (p.z ?? p.cz) * VOXEL;
  const y = (info.top[Math.round(p.x) + info.W * Math.round(p.z)] + 1) * VOXEL;
  return { x, y: p.y != null && ref.place === 'bridges' ? p.y * VOXEL : y, z, r: (p.r || 12) * VOXEL, p };
}

/** Os voxels de uma construção ou lugar (para "derrube"/"queime"), conforme `what`. */
function targetVoxels(world, info, ref, what) {
  const pl = placeOf(info, ref);
  const p = pl.p;
  const S = info.S || 1;
  const list = [];
  // `sample` (m): só um voxel a cada tanto em cada direção (lugares grandes: a capital inteira)
  const st = ref.sample ? Math.max(1, Math.round(ref.sample / VOXEL)) : 1;
  const al = v => Math.ceil(v / st) * st;
  const add = (x0, y0, z0, x1, y1, z1, test, step = 1) => {
    for (let y = step > 1 ? al(y0) : y0; y <= y1; y += step)
      for (let z = step > 1 ? al(z0) : z0; z <= z1; z += step)
        for (let x = step > 1 ? al(x0) : x0; x <= x1; x += step) {
          const m = world.get(x, y, z);
          if (SOLID[m] && test(m, x, y, z)) list.push(world.key(x, y, z));
        }
  };
  const natural = new Set([M.grass, M.dirt, M.stone, M.sand, M.gravel, M.bedrock, M.path, M.snow, M.darkstone, M.leaves, M.pine, M.autumn, M.log, M.birch, M.bush, M.water, M.burnt]);
  if (what === 'bridge') {
    const r = Math.ceil(p.len / 2 + 2 * S);
    add(p.x - r, p.y - 12 * S, p.z - r, p.x + r, p.y + 2 * S, p.z + r, m => m === M.planks || m === M.log);
  } else if (what === 'walls' || what === 'castle') {
    const w = p.walls;
    const built = m => m === M.cobble || m === M.planks || m === M.castle || m === M.darkwood || m === M.iron;
    const e = 6 * S;
    if (w) add(w.x0 - e, p.y - 2 * S, w.z0 - e, w.x1 + e, p.y + 24 * S, w.z1 + e, (m, x, y, z) => built(m) && (Math.abs(x - w.x0) < e || Math.abs(x - w.x1) < e || Math.abs(z - w.z0) < e || Math.abs(z - w.z1) < e), st);
    if (what === 'castle') for (const b of p.buildings || []) if (b.kind === 'tower') add(b.x - S, b.y - S, b.z - S, b.x + b.w + S, b.y + 45 * S, b.z + b.d + S, m => !natural.has(m), st);
  } else if (what === 'gate') {
    // as tábuas e o ferro do portão
    const g = p.walls?.gate;
    if (g) add(g[0] - 6 * S, p.y - 2 * S, g[1] - 3 * S, g[0] + 6 * S, p.y + 12 * S, g[1] + 3 * S, m => m === M.darkwood || m === M.iron);
  } else {
    const kindOf = b => [b.kind, b.parts?.kind];
    const some = ref.kinds && (p.buildings || []).some(b => kindOf(b).some(k => ref.kinds.includes(k)));
    for (const b of p.buildings || []) {
      if (some && !kindOf(b).some(k => ref.kinds.includes(k))) continue;
      add(b.x - 2 * S, b.y - S, b.z - 2 * S, b.x + b.w + 2 * S, b.y + 60 * S, b.z + b.d + 2 * S, m => !natural.has(m) && (what !== 'flammable' || FLAM[m] > 0), st);
    }
    if (what === 'flammable') {
      const R = p.r;
      add(p.x - R, p.y - 3 * S, p.z - R, p.x + R, p.y + 12 * S, p.z + R, m => m === M.log || m === M.hay || m === M.planks || m === M.clothCream || m === M.clothRed);
    }
  }
  return [...new Set(list)];
}

/** As construções do lugar a até `within` metros do centro (sem `within`: todas). */
function nearBuildings(p, within) {
  const all = p.buildings || [];
  if (!within) return all;
  const r = within / VOXEL;
  return all.filter(b => Math.hypot(b.x + b.w / 2 - p.x, b.z + b.d / 2 - p.z) <= r);
}

/** As caixas (em voxels) das construções de um lugar, com folga para beiral, chaminé e entulho. */
function buildingBoxes(info, p) {
  const S = info.S || 1;
  return (p.buildings || []).map(b => [b.x - 3 * S, Math.floor(b.y) - 2 * S, b.z - 3 * S, b.x + b.w + 3 * S, Math.floor(b.y) + 32 * S, b.z + b.d + 3 * S]);
}

/**
 * Deixa um lugar em ruínas (missões de reconstrução): buracos nas paredes e nos telhados, madeira e palha
 * queimadas, chão chamuscado — com world.set, então o estado de antes fica guardado e a magia Reconstruir
 * sabe devolver. O que fica sem apoio cai de verdade (vira entulho no chão).
 */
export function ruinPlace(sim, ref, amount = 0.5) {
  const { world, info } = sim;
  const pl = placeOf(info, ref);
  if (!pl) return 0;
  const S = info.S || 1;
  const rng = sim.rng;
  const natural = new Set([M.grass, M.dirt, M.stone, M.sand, M.gravel, M.path, M.snow, M.darkstone, M.water, M.bedrock]);
  let n = 0;
  for (const b of nearBuildings(pl.p, ref.within)) {
    if (b.kind === 'well') continue;
    const [x0, y0, z0, x1, y1, z1] = buildingBoxes(info, { buildings: [b] })[0];
    const yb = Math.floor(b.y);
    // telhado e paredes furados (bolas de 1 a 2,6 m, mais no alto)
    const holes = Math.max(2, Math.round(amount * ((b.w * b.d) / (S * S)) / 24));
    for (let k = 0; k < holes; k++) {
      const cx = b.x + rng() * b.w,
        cz = b.z + rng() * b.d,
        cy = yb + (0.35 + rng() * 0.75) * 10 * S;
      const r = (1 + rng() * 1.6) / VOXEL;
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let z = Math.floor(cz - r); z <= cz + r; z++)
          for (let x = Math.floor(cx - r); x <= cx + r; x++) {
            if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 + (z + 0.5 - cz) ** 2 > r * r || y < yb) continue;
            const m = world.get(x, y, z);
            if (m === AIR || natural.has(m) || m === BEDROCK || PLANT[m]) continue;
            if (world.set(x, y, z, AIR) >= 0) n++;
          }
    }
    // queimado: palha some, madeira e pano viram carvão
    for (let y = yb; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const m = world.get(x, y, z);
          if (!FLAM[m] || natural.has(m) || PLANT[m]) continue;
          const r = rng();
          if ((m === M.thatch || m === M.hay) && r < amount * 0.8) world.set(x, y, z, AIR), n++;
          else if (r < amount * 0.55) world.set(x, y, z, M.char), n++;
        }
    void y0;
  }
  // chão chamuscado em volta
  const R = ref.within ? Math.min(pl.p.r, ref.within / VOXEL) : pl.p.r;
  for (let z = pl.p.z - R; z <= pl.p.z + R; z++)
    for (let x = pl.p.x - R; x <= pl.p.x + R; x++) {
      if ((x - pl.p.x) ** 2 + (z - pl.p.z) ** 2 > R * R || rng() > amount * 0.35) continue;
      const y = world.top(x, z);
      const m = world.get(x, y, z);
      if (m === M.grass) world.set(x, y, z, M.burnt);
      else if (PLANT[m]) world.set(x, y, z, AIR);
    }
  sim.ws.settleNow(); // o que ficou sem apoio cai
  return n;
}

/** Voxels (chaves) dentro das caixas que estão diferentes do original (sem contar água e plantas). */
function damagedKeys(world, boxes) {
  const out = new Set();
  if (!world.originals) return [];
  for (const [ci, orig] of world.originals) {
    const cx = ci % world.ncx,
      t = (ci - cx) / world.ncx,
      cz = t % world.ncz,
      cy = (t - cz) / world.ncz;
    const bx = cx * 32,
      by = cy * 32,
      bz = cz * 32;
    for (const b of boxes) {
      const x0 = Math.max(b[0], bx),
        x1 = Math.min(b[3], bx + 31),
        y0 = Math.max(b[1], by),
        y1 = Math.min(b[4], by + 31),
        z0 = Math.max(b[2], bz),
        z1 = Math.min(b[5], bz + 31);
      if (x0 > x1 || y0 > y1 || z0 > z1) continue;
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++)
          for (let x = x0; x <= x1; x++) {
            const o = typeof orig === 'number' ? orig : orig[(x & 31) | ((z & 31) << 5) | ((y & 31) << 10)];
            const cur = world.get(x, y, z);
            if (o === cur || (isWater(o) && isWater(cur)) || PLANT[o] || PLANT[cur]) continue;
            out.add(world.key(x, y, z));
          }
    }
  }
  return [...out];
}

export function createMission(sim, mission, opts = {}) {
  const { world, info } = sim;
  const ms = {
    mission,
    stepI: -1,
    step: null,
    state: 'running', // 'won' | 'lost'
    boss: null,
    timer: 0,
    spawned: [],
    checkpoint: null,
    deaths: 0,
    radio: [],
    onStep: opts.onStep || (() => {})
  };

  function spawnGroup(g, scale = 1) {
    const at = g.place ? placeOf(info, g) : null;
    if (!at) return [];
    const out = [];
    let cx = at.x,
      cz = at.z;
    if (g.dist != null && g.dist > 0) {
      // longe do lugar, do lado oposto ao jogador (ou do lado indicado da ponte)
      const me = sim.player;
      let ang = me ? Math.atan2(at.z - me.z, at.x - me.x) : sim.rng() * Math.PI * 2;
      if (g.side && at.p.dir) {
        const [ux, uz] = at.p.dir;
        ang = Math.atan2(uz * g.side, ux * g.side);
      }
      ang += (sim.rng() - 0.5) * 0.6;
      cx = at.x + Math.cos(ang) * g.dist;
      cz = at.z + Math.sin(ang) * g.dist;
    }
    const spread = g.spread ?? 8;
    const team = g.team ?? 1;
    const w = at.p.walls;
    for (const [kind, n] of Object.entries(g.kinds || {}))
      for (let i = 0; i < n; i++) {
        let x, z;
        if (g.walls && w) {
          // em cima da muralha (num lado sorteado)
          const side = Math.floor(sim.rng() * 4),
            t = 0.15 + sim.rng() * 0.7;
          const vx = side < 2 ? w.x0 + (w.x1 - w.x0) * t : side === 2 ? w.x0 + 0.5 : w.x1 + 0.5,
            vz = side < 2 ? (side === 0 ? w.z0 + 0.5 : w.z1 + 0.5) : w.z0 + (w.z1 - w.z0) * t;
          x = vx * VOXEL;
          z = vz * VOXEL;
        } else if (g.ring) {
          // no pátio: entre a torre do meio e a muralha
          const ang = sim.rng() * Math.PI * 2,
            r = g.ring[0] + sim.rng() * (g.ring[1] - g.ring[0]);
          x = cx + Math.cos(ang) * r;
          z = cz + Math.sin(ang) * r;
        } else {
          x = cx + (sim.rng() - 0.5) * spread * 2;
          z = cz + (sim.rng() - 0.5) * spread * 2;
        }
        x = Math.max(4, Math.min(info.W * VOXEL - 4, x));
        z = Math.max(4, Math.min(info.D * VOXEL - 4, z));
        const top = world.top(Math.floor(x / VOXEL), Math.floor(z / VOXEL));
        const a = sim.spawnCreature(kind, x, (top + 1) * VOXEL, z, { team, hpScale: team === 1 ? (opts.hpScale ?? 1) * scale : 1 });
        // ordens: avançar até o lugar, segurar onde nasceu; máquinas de cerco miram no castelo
        if (g.order === 'advance') a.order = { type: 'advance', point: [at.x, at.y, at.z] };
        else if (g.order === 'hold' || g.walls) a.order = { type: 'hold', point: [a.x, a.y, a.z] };
        if (a.def.siege && w) {
          a.siegeTarget = gateInside(at);
          a.siegeTargets = siegePoints(at);
          if (a.def.siege === 'catapult' && g.order === 'advance') {
            const ang = Math.atan2(a.z - at.z, a.x - at.x);
            a.order = { type: 'advance', point: [at.x + Math.cos(ang) * 48, at.y, at.z + Math.sin(ang) * 48] };
          }
          if (a.def.siege === 'ram') a.order = { type: 'advance', point: a.siegeTarget };
        }
        out.push(a);
      }
    return out;
  }
  /** Um ponto logo depois do portão (para o aríete atravessar em vez de parar nele). */
  function gateInside(at) {
    const g = at.p.walls.gate;
    const gx = g[0] * VOXEL,
      gz = g[1] * VOXEL;
    const d = Math.hypot(at.x - gx, at.z - gz) || 1;
    return [gx + ((at.x - gx) / d) * 5, at.y, gz + ((at.z - gz) / d) * 5];
  }
  /** Pontos do castelo para as catapultas mirarem (muralha, torres, a torre do meio). */
  function siegePoints(at) {
    const w = at.p.walls,
      y = at.y + 4;
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const t = k / 5;
      pts.push([(w.x0 + (w.x1 - w.x0) * t) * VOXEL, y, w.z1 * VOXEL], [(w.x0 + (w.x1 - w.x0) * t) * VOXEL, y, w.z0 * VOXEL], [w.x0 * VOXEL, y, (w.z0 + (w.z1 - w.z0) * t) * VOXEL], [w.x1 * VOXEL, y, (w.z0 + (w.z1 - w.z0) * t) * VOXEL]);
    }
    pts.push([at.x, y + 6, at.z]);
    return pts;
  }

  /** O exército do jogador (missões de cerco): nasce atrás dele e começa seguindo. */
  function spawnArmy(leader) {
    const army = mission.army;
    if (!army) return [];
    const out = [];
    let k = 0;
    const back = [Math.sin(leader.yaw) * 6, Math.cos(leader.yaw) * 6];
    for (const [kind, n] of Object.entries({ ...(army.kinds || {}), ...(army.engines || {}) }))
      for (let i = 0; i < n; i++) {
        const ang = (k * 2.39996) % (Math.PI * 2),
          r = 2 + Math.sqrt(k) * 1.4;
        const x = leader.x + back[0] + Math.cos(ang) * r,
          z = leader.z + back[1] + Math.sin(ang) * r;
        const top = world.top(Math.floor(x / VOXEL), Math.floor(z / VOXEL));
        const a = sim.spawnCreature(kind, x, (top + 1) * VOXEL, z, { team: 0 });
        a.army = true;
        a.formation = k++;
        a.order = { type: 'follow', leader: leader.id };
        const goal = army.goal ? placeOf(info, army.goal) : null;
        if (a.def.siege && goal?.p.walls) {
          a.siegeTarget = gateInside(goal);
          a.siegeTargets = siegePoints(goal);
        }
        out.push(a);
      }
    ms.army = out;
    // o capitão (comando delegado): vai até o portão, depois para o pátio
    if (army.goal) {
      const goal = placeOf(info, army.goal);
      sim.armyGoal = a => {
        if (!goal) return null;
        const w = goal.p.walls;
        const breached = ms.stepI > (army.breachStep ?? 1);
        if (a.def.siege === 'catapult') {
          const ang = Math.atan2(leader.z - goal.z, leader.x - goal.x);
          return [goal.x + Math.cos(ang) * 46, goal.y, goal.z + Math.sin(ang) * 46];
        }
        if (a.def.siege === 'ram') return breached ? [goal.x, goal.y, goal.z + 9] : gateInside(goal);
        if (!breached) return [w.gate[0] * VOXEL, goal.y, w.gate[1] * VOXEL + 10];
        return [goal.x, goal.y, goal.z + 12];
      };
    }
    return out;
  }

  function begin(i) {
    ms.stepI = i;
    const s = (ms.step = mission.steps[i]);
    if (!s) {
      ms.state = 'won';
      return;
    }
    if (s.place && !placeOf(info, s)) return begin(i + 1); // o mapa não tem esse lugar: pula o passo
    ms.timer = 0;
    ms.spawned = [];
    ms.waveI = 0;
    ms.checkpoint = sim.player ? [sim.player.x, sim.player.y, sim.player.z] : ms.checkpoint;
    for (const g of s.spawn || []) ms.spawned.push(...spawnGroup(g));
    if (s.type === 'destroy') {
      ms.targets = targetVoxels(world, info, s, s.what);
      ms.targetTotal = ms.targets.length;
    }
    if (s.type === 'defend') {
      // a integridade: quantos voxels do castelo continuam como eram
      ms.castle = targetVoxels(world, info, s, 'castle');
      ms.castleMat = Uint8Array.from(ms.castle, k => world.get(...world.unkey(k)));
      ms.integrity = 1;
    }
    if (s.type === 'extinguish') {
      const at = placeOf(info, s);
      let lit = 0;
      for (let k = 0; k < 400 && lit < s.ignite; k++) {
        const x = Math.floor((at.x + (sim.rng() - 0.5) * s.radius * 1.4) / VOXEL),
          z = Math.floor((at.z + (sim.rng() - 0.5) * s.radius * 1.4) / VOXEL);
        const y = world.top(x, z);
        if (FLAM[world.get(x, y, z)] && sim.ws.fire.igniteArea(x, y, z, 2.5 * (info.S || 1)) > 0) lit++;
      }
      ms.fireCenter = at;
    }
    if (s.type === 'rebuild') {
      // o estrago a desfazer: o que está diferente do original nas construções do lugar
      const at = placeOf(info, s);
      ms.rebuildBoxes = buildingBoxes(info, { buildings: nearBuildings(at.p, s.within) });
      ms.rebuildKeys = damagedKeys(world, ms.rebuildBoxes);
      ms.rebuildOrig = Uint8Array.from(ms.rebuildKeys, k => world.original(...world.unkey(k)));
      ms.progress = ms.rebuildKeys.length ? 0 : 1;
      ms.villagersBack = 0;
      ms.milestoneI = 0;
    }
    if (s.type === 'boss') {
      const at = placeOf(info, s);
      const g = { place: s.place, i: s.i, dist: s.dist, side: s.side, ring: s.ring, kinds: { [s.boss]: 1 }, spread: 2 };
      const [boss] = spawnGroup(g, opts.bossScale ?? 1);
      ms.boss = boss;
      ms.spawned.push(boss);
      if (s.escort) ms.spawned.push(...spawnGroup({ place: s.place, i: s.i, dist: s.dist, side: s.side, ring: s.ring, kinds: s.escort, spread: 6 }));
      void at;
    }
    if (s.radio) ms.radio.push(...s.radio);
    ms.onStep(s, i);
  }

  const alive = list => list.filter(a => a.alive).length;
  const hostilesLeft = () => sim.actors.filter(a => a.alive && a.team === 1 && a.kind !== 'wizard').length;

  function update(dt) {
    if (ms.state !== 'running') return;
    const s = ms.step;
    if (!s) return;
    ms.timer += dt;
    const me = sim.player;
    let done = false;
    switch (s.type) {
      case 'reach': {
        const at = placeOf(info, s);
        done = me && Math.hypot(me.x - at.x, me.z - at.z) < (s.radius ?? 20);
        break;
      }
      case 'kill':
        done = ms.timer > 1 && (ms.spawned.length ? alive(ms.spawned) === 0 && hostilesLeft() === 0 : hostilesLeft() === 0);
        break;
      case 'destroy': {
        ms.destroyTick = (ms.destroyTick || 0) - dt;
        if (ms.destroyTick <= 0) {
          ms.destroyTick = 0.4;
          const xyz = [0, 0, 0];
          let near = Infinity;
          ms.destroyFocus = null;
          ms.targetLeft = ms.targets.filter((k, i) => {
            world.unkey(k, xyz);
            const left = SOLID[world.get(xyz[0], xyz[1], xyz[2])] && world.get(xyz[0], xyz[1], xyz[2]) !== M.char;
            // a seta: o que sobrou mais perto do jogador (olhando um a cada poucos)
            if (left && me && i % 7 === 0) {
              const d = Math.hypot(xyz[0] * VOXEL - me.x, xyz[2] * VOXEL - me.z);
              if (d < near) (near = d), (ms.destroyFocus = [xyz[0] * VOXEL, xyz[1] * VOXEL, xyz[2] * VOXEL]);
            }
            return left;
          }).length;
          done = ms.targetTotal === 0 || ms.targetLeft <= ms.targetTotal * s.ratio;
        }
        break;
      }
      case 'extinguish': {
        const c = ms.fireCenter;
        let burning = 0;
        const xyz = [0, 0, 0];
        for (const k of sim.ws.fire.burning.keys()) {
          world.unkey(k, xyz);
          if (Math.hypot(xyz[0] * VOXEL - c.x, xyz[2] * VOXEL - c.z) < s.radius) burning++;
        }
        ms.burning = burning;
        done = ms.timer > 1 && burning === 0;
        break;
      }
      case 'survive': {
        const waves = s.waves || [];
        while (ms.waveI < waves.length && ms.timer >= waves[ms.waveI].t) {
          for (const g of waves[ms.waveI].spawn) ms.spawned.push(...spawnGroup(g));
          ms.waveI++;
        }
        done = ms.timer >= s.seconds;
        break;
      }
      case 'boss':
        done = ms.boss && !ms.boss.alive;
        break;
      case 'rebuild': {
        const waves = s.waves || [];
        while (ms.waveI < waves.length && ms.timer >= waves[ms.waveI].t) {
          for (const g of waves[ms.waveI].spawn) ms.spawned.push(...spawnGroup(g));
          ms.waveI++;
        }
        ms.rebuildT = (ms.rebuildT || 0) - dt;
        if (ms.rebuildT <= 0) {
          ms.rebuildT = 0.5;
          const xyz = [0, 0, 0];
          const keys = ms.rebuildKeys;
          let ok = 0;
          // o que falta, por construção (a seta aponta a mais estragada)
          const left = new Float64Array(ms.rebuildBoxes.length * 4);
          for (let i = 0; i < keys.length; i++) {
            world.unkey(keys[i], xyz);
            const cur = world.get(xyz[0], xyz[1], xyz[2]),
              o = ms.rebuildOrig[i];
            if (cur === o || (isWater(o) && isWater(cur))) ok++;
            else {
              const bi = ms.rebuildBoxes.findIndex(b => xyz[0] >= b[0] && xyz[0] <= b[3] && xyz[2] >= b[2] && xyz[2] <= b[5]);
              if (bi >= 0) {
                left[bi * 4]++;
                left[bi * 4 + 1] += xyz[0];
                left[bi * 4 + 2] += xyz[1];
                left[bi * 4 + 3] += xyz[2];
              }
            }
          }
          ms.progress = keys.length ? ok / keys.length : 1;
          let best = -1;
          for (let b = 0; b < ms.rebuildBoxes.length; b++) if (left[b * 4] > (best < 0 ? 0 : left[best * 4])) best = b;
          ms.rebuildFocus = best >= 0 ? [(left[best * 4 + 1] / left[best * 4]) * VOXEL, (left[best * 4 + 2] / left[best * 4]) * VOXEL, (left[best * 4 + 3] / left[best * 4]) * VOXEL] : null;
          // os moradores voltam conforme a vila fica de pé
          const want = Math.floor((s.villagers || 0) * Math.min(1, ms.progress / s.ratio));
          while (ms.villagersBack < want) spawnVillager(s, ms.villagersBack++);
          const mile = s.milestones || [];
          while (ms.milestoneI < mile.length && ms.progress >= mile[ms.milestoneI].at * s.ratio) ms.radio.push(...(mile[ms.milestoneI++].radio || []));
          done = ms.progress >= s.ratio && (!s.waves || hostilesLeft() === 0);
        }
        break;
      }
      case 'defend': {
        const waves = s.waves || [];
        while (ms.waveI < waves.length && ms.timer >= waves[ms.waveI].t) {
          for (const g of waves[ms.waveI].spawn) ms.spawned.push(...spawnGroup(g));
          ms.waveI++;
        }
        ms.integrityT = (ms.integrityT || 0) - dt;
        if (ms.integrityT <= 0) {
          ms.integrityT = 0.5;
          const xyz = [0, 0, 0];
          let same = 0;
          for (let i = 0; i < ms.castle.length; i++) {
            world.unkey(ms.castle[i], xyz);
            if (world.get(xyz[0], xyz[1], xyz[2]) === ms.castleMat[i]) same++;
          }
          ms.integrity = ms.castle.length ? same / ms.castle.length : 1;
          if (ms.integrity < s.minIntegrity) {
            ms.state = 'lost';
            ms.lostWhy = 'castle';
            return;
          }
        }
        done = ms.timer >= s.seconds && hostilesLeft() === 0;
        if (ms.timer >= s.seconds && !done) ms.overtime = true;
        break;
      }
    }
    if (done) begin(ms.stepI + 1);
  }

  /** Um morador volta: chega pela estrada e vai para a porta de uma casa (foge de inimigo). */
  function spawnVillager(s, k) {
    const at = placeOf(info, s);
    const houses = (at.p.buildings || []).filter(b => b.parts?.doors?.length);
    const b = houses[k % Math.max(1, houses.length)];
    const ang = sim.rng() * Math.PI * 2;
    const x = Math.max(4, Math.min(info.W * VOXEL - 4, at.x + Math.cos(ang) * (at.r + 6))),
      z = Math.max(4, Math.min(info.D * VOXEL - 4, at.z + Math.sin(ang) * (at.r + 6)));
    const top = world.top(Math.floor(x / VOXEL), Math.floor(z / VOXEL));
    const a = sim.spawnCreature(k % 2 ? 'aldea' : 'aldeao', x, (top + 1) * VOXEL, z, { team: 0 });
    const door = b?.parts.doors[0];
    a.home = door ? [(door[0] + 0.5) * VOXEL, door[1] * VOXEL, (door[2] + 0.5) * VOXEL] : [at.x, at.y, at.z];
    a.villager = true;
    return a;
  }

  function objective() {
    const s = ms.step;
    if (!s) return '';
    if (s.type === 'rebuild') return `${s.text} · ${Math.min(100, Math.round(((ms.progress ?? 0) / s.ratio) * 100))}%`;
    if (s.type === 'destroy') return `${s.text} · ${Math.max(0, Math.round(100 - ((ms.targetLeft ?? ms.targetTotal) / Math.max(1, ms.targetTotal)) * 100))}% / ${Math.round((1 - s.ratio) * 100)}%`;
    if (s.type === 'kill') return `${s.text} · ${t('faltam {n}', { n: hostilesLeft() })}`;
    if (s.type === 'survive') return `${s.text} · ${Math.max(0, Math.ceil(s.seconds - ms.timer))} s`;
    if (s.type === 'extinguish') return `${s.text} · ${t('{n} focos', { n: ms.burning ?? '…' })}`;
    if (s.type === 'defend') {
      const left = Math.max(0, Math.ceil(s.seconds - ms.timer));
      return `${s.text} · ${left > 0 ? `${left} s` : t('faltam {n}', { n: hostilesLeft() })} · ${t('castelo {p}%', { p: Math.round(ms.integrity * 100) })}`;
    }
    return s.text;
  }
  function marker() {
    const s = ms.step;
    if (!s) return null;
    if (s.type === 'boss' && ms.boss?.alive) return { x: ms.boss.x, y: ms.boss.y + 3, z: ms.boss.z };
    if (s.type === 'rebuild' && ms.rebuildFocus) {
      const me = sim.player;
      const f = ms.rebuildFocus;
      if (hostilesLeft() === 0 || !me) return { x: f[0], y: f[1] + 3, z: f[2] };
    }
    if (s.type === 'destroy' && ms.destroyFocus && (s.kinds || s.sample)) {
      const me = sim.player,
        f = ms.destroyFocus;
      if (!me || Math.hypot(f[0] - me.x, f[2] - me.z) > 14) return { x: f[0], y: f[1] + 3, z: f[2] };
      return null;
    }
    if (s.type === 'kill' || s.type === 'survive' || s.type === 'defend') {
      // o inimigo vivo mais perto
      const me = sim.player;
      let best = null,
        bd = Infinity;
      for (const a of sim.actors) {
        if (!a.alive || a.team !== 1 || a.kind === 'wizard') continue;
        const d = me ? Math.hypot(a.x - me.x, a.z - me.z) : 0;
        if (d < bd) (bd = d), (best = a);
      }
      return best && bd > 18 ? { x: best.x, y: best.y + 2.5, z: best.z } : null;
    }
    if (s.place) {
      const at = placeOf(info, s);
      return at ? { x: at.x, y: at.y + 4, z: at.z } : null;
    }
    return null;
  }

  // missões de reconstrução: o lugar já começa em ruínas
  for (const r of mission.ruin || []) ruinPlace(sim, r, r.amount ?? 0.5);

  return Object.assign(ms, { begin, update, objective, marker, spawnGroup, spawnArmy, creatureName: k => CREATURES[k]?.n, materials: MATERIALS });
}
