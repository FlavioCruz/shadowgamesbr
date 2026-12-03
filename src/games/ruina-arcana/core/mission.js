/**
 * Uma missão da história rodando: passo a passo (chegar, derrotar, derrubar, apagar, aguentar, chefe),
 * com os inimigos de cada passo, as ondas, a seta do objetivo e o ponto de recomeço (onde o passo
 * começou). Não mexe na tela: o jogo lê `objective()`, `marker()` e `boss`.
 */
import { VOXEL, SOLID, FLAM, M, MATERIALS } from '../config/materials.js';
import { CREATURES } from '../config/creatures.js';
import { t } from '../i18n.js';

const V = VOXEL;

/** Onde fica um lugar do mapa, em metros: { x, y, z, r, place }. */
export function placeOf(info, ref) {
  const list = info.places[ref.place] || [];
  const p = list[ref.i ?? 0] || list[0];
  if (!p) return null;
  const x = (p.x ?? p.cx) * V,
    z = (p.z ?? p.cz) * V;
  const y = (info.top[Math.round(p.x) + info.W * Math.round(p.z)] + 1) * V;
  return { x, y: p.y != null && ref.place === 'bridges' ? p.y * V : y, z, r: (p.r || 12) * V, p };
}

/** Os voxels de uma construção ou lugar (para "derrube"/"queime"), conforme `what`. */
function targetVoxels(world, info, ref, what) {
  const pl = placeOf(info, ref);
  const p = pl.p;
  const list = [];
  const add = (x0, y0, z0, x1, y1, z1, test) => {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const m = world.get(x, y, z);
          if (SOLID[m] && test(m, x, y, z)) list.push(world.key(x, y, z));
        }
  };
  const natural = new Set([M.grass, M.dirt, M.stone, M.sand, M.gravel, M.bedrock, M.path, M.snow, M.darkstone, M.leaves, M.pine, M.autumn, M.log, M.birch, M.bush, M.water, M.burnt]);
  if (what === 'bridge') {
    const r = Math.ceil(p.len / 2 + 2);
    add(p.x - r, p.y - 12, p.z - r, p.x + r, p.y + 2, p.z + r, m => m === M.planks || m === M.log);
  } else if (what === 'walls') {
    const w = p.walls;
    if (w) add(w.x0 - 6, p.y - 2, w.z0 - 6, w.x1 + 6, p.y + 24, w.z1 + 6, (m, x, y, z) => (m === M.cobble || m === M.planks) && (Math.abs(x - w.x0) < 6 || Math.abs(x - w.x1) < 6 || Math.abs(z - w.z0) < 6 || Math.abs(z - w.z1) < 6));
  } else {
    for (const b of p.buildings || []) {
      add(b.x - 2, b.y - 1, b.z - 2, b.x + b.w + 2, b.y + 60, b.z + b.d + 2, m => !natural.has(m) && (what !== 'flammable' || FLAM[m] > 0));
    }
    if (what === 'flammable') {
      const R = p.r;
      add(p.x - R, p.y - 3, p.z - R, p.x + R, p.y + 12, p.z + R, m => m === M.log || m === M.hay || m === M.planks || m === M.clothCream || m === M.clothRed);
    }
  }
  return [...new Set(list)];
}

export function createMission(sim, mission, opts = {}) {
  const { world, info } = sim;
  const ms = {
    mission,
    stepI: -1,
    step: null,
    state: 'running', // 'won'
    boss: null,
    timer: 0,
    spawned: [],
    checkpoint: null,
    deaths: 0,
    radio: [],
    onStep: opts.onStep || (() => {})
  };

  function spawnGroup(g) {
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
    for (const [kind, n] of Object.entries(g.kinds || {}))
      for (let i = 0; i < n; i++) {
        const x = Math.max(4, Math.min(info.W * V - 4, cx + (sim.rng() - 0.5) * spread * 2)),
          z = Math.max(4, Math.min(info.D * V - 4, cz + (sim.rng() - 0.5) * spread * 2));
        const top = world.top(Math.floor(x / V), Math.floor(z / V));
        const a = sim.spawnCreature(kind, x, (top + 1) * V, z, { team: 1, hpScale: opts.hpScale ?? 1 });
        out.push(a);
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
    if (s.type === 'extinguish') {
      const at = placeOf(info, s);
      let lit = 0;
      for (let k = 0; k < 400 && lit < s.ignite; k++) {
        const x = Math.floor((at.x + (sim.rng() - 0.5) * s.radius * 1.4) / V),
          z = Math.floor((at.z + (sim.rng() - 0.5) * s.radius * 1.4) / V);
        const y = world.top(x, z);
        if (FLAM[world.get(x, y, z)] && sim.ws.fire.igniteArea(x, y, z, 2.5) > 0) lit++;
      }
      ms.fireCenter = at;
    }
    if (s.type === 'boss') {
      const at = placeOf(info, s);
      const g = { place: s.place, i: s.i, dist: s.dist, side: s.side, kinds: { [s.boss]: 1 }, spread: 2 };
      const [boss] = spawnGroup(g);
      ms.boss = boss;
      ms.spawned.push(boss);
      if (s.escort) ms.spawned.push(...spawnGroup({ place: s.place, i: s.i, dist: s.dist, side: s.side, kinds: s.escort, spread: 6 }));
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
          ms.targetLeft = ms.targets.filter(k => {
            world.unkey(k, xyz);
            return SOLID[world.get(xyz[0], xyz[1], xyz[2])] && world.get(xyz[0], xyz[1], xyz[2]) !== M.char;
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
          if (Math.hypot(xyz[0] * V - c.x, xyz[2] * V - c.z) < s.radius) burning++;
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
    }
    if (done) begin(ms.stepI + 1);
  }

  function objective() {
    const s = ms.step;
    if (!s) return '';
    if (s.type === 'destroy') return `${s.text} · ${Math.max(0, Math.round(100 - ((ms.targetLeft ?? ms.targetTotal) / Math.max(1, ms.targetTotal)) * 100))}% / ${Math.round((1 - s.ratio) * 100)}%`;
    if (s.type === 'kill') return `${s.text} · ${t('faltam {n}', { n: hostilesLeft() })}`;
    if (s.type === 'survive') return `${s.text} · ${Math.max(0, Math.ceil(s.seconds - ms.timer))} s`;
    if (s.type === 'extinguish') return `${s.text} · ${t('{n} focos', { n: ms.burning ?? '…' })}`;
    return s.text;
  }
  function marker() {
    const s = ms.step;
    if (!s) return null;
    if (s.type === 'boss' && ms.boss?.alive) return { x: ms.boss.x, y: ms.boss.y + 3, z: ms.boss.z };
    if (s.type === 'kill' || s.type === 'survive') {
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

  return Object.assign(ms, { begin, update, objective, marker, spawnGroup, creatureName: k => CREATURES[k]?.n, materials: MATERIALS });
}
