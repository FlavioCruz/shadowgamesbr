/**
 * Sincronização da partida em rede.
 *
 * Todos geram o mesmo mapa pela semente. O ANFITRIÃO é o dono do mundo: só nele os voxels mudam, o
 * fogo se espalha, a água corre e os pedaços caem; ele manda as mudanças (vox), o fogo aceso/apagado
 * (fire) e os pedaços soltos (body, bt, bodyx). Nos outros, o mundo fica "passivo" e só aplica o que
 * chega.
 *
 * Personagens: cada um simula os seus (o jogador; no anfitrião também os bots; as invocações ficam com
 * quem invocou) e manda a pose ~20 vezes por segundo (p). As magias viram mensagens (cast/rel): todos
 * simulam o projétil, e cada um aplica só o dano nos personagens que são dele. Quem cai avisa o
 * anfitrião (died), que conta o placar e devolve (feed, score, end).
 */
import { createWizard, createCreature, dress } from '../core/actors.js';
import { castRemote, release } from '../core/spells.js';
import { VOXEL, SOLID } from '../../../shared/voxel/materials.js';

const POSE_EVERY = 0.05;
const WORLD_EVERY = 0.1;
const BODY_EVERY = 0.1;
const SCORE_EVERY = 0.5;
const INTERP = 0.11; // atraso de interpolação (s)

/** RLE de um pedaço do mundo (para quem entra no meio da partida). */
export function rle(arr) {
  const out = [];
  for (let i = 0; i < arr.length; ) {
    const v = arr[i];
    let n = 1;
    while (i + n < arr.length && arr[i + n] === v && n < 65535) n++;
    out.push(v, n);
    i += n;
  }
  return out;
}
export function unrle(list, size) {
  const arr = new Uint8Array(size);
  let p = 0;
  for (let i = 0; i < list.length; i += 2) {
    arr.fill(list[i], p, p + list[i + 1]);
    p += list[i + 1];
  }
  return arr;
}

/**
 * opts: { sim, run, host (bool), send(m) (para todos: anfitrião manda a todos, jogador manda ao
 * anfitrião), base (id base deste jogador), onFeed, onScore, onEnd, onDied }
 */
export function createSync(opts) {
  const { sim, run, host } = opts;
  const world = sim.world;
  const remote = new Map(); // id → { snaps: [{t, ...}], kind }
  let clock = 0,
    poseT = 0,
    worldT = 0,
    bodyT = 0,
    scoreT = 0;
  const fireOn = new Set(),
    fireOff = new Set();

  if (host) {
    world.netLog = [];
    world.touched = new Set();
    // fogo: anota o que acendeu e apagou
    const fire = sim.ws.fire;
    const burning = fire.burning;
    const origSet = burning.set.bind(burning),
      origDel = burning.delete.bind(burning);
    burning.set = (k, v) => {
      if (!burning.has(k)) {
        fireOn.add(k);
        fireOff.delete(k);
      }
      return origSet(k, v);
    };
    burning.delete = k => {
      if (burning.has(k)) {
        fireOff.add(k);
        fireOn.delete(k);
      }
      return origDel(k);
    };
  } else sim.ws.passive = true;

  const owned = a => !a.remote;

  /* ---------------- saída ---------------- */
  function poseOf(a) {
    const ch = a.channel ? a.channel.spell : '';
    return [
      a.id,
      a.kind,
      +a.x.toFixed(2),
      +a.y.toFixed(2),
      +a.z.toFixed(2),
      +a.yaw.toFixed(3),
      +(a.pitch || 0).toFixed(3),
      Math.round(a.hp),
      Math.round(a.maxHp),
      a.alive ? 1 : 0,
      a.team,
      flags(a),
      ch,
      a.input.aim.map(v => +v.toFixed(2)),
      +a.vx.toFixed(2),
      +a.vz.toFixed(2),
      a.slot | 0
    ];
  }
  const flags = a => (a.st.burn > 0 ? 1 : 0) | (a.st.invis > 0 ? 2 : 0) | (a.st.barrier > 0 ? 4 : 0) | (a.st.ward > 0 ? 8 : 0) | (a.st.wet > 0 ? 16 : 0) | (a.st.stun > 0 ? 32 : 0) | (a.onGround ? 64 : 0) | (a.st.spawnShield > 0 ? 128 : 0) | ((a.anim.swing || 0) > 0 ? 256 : 0);
  const meta = a => ({ id: a.id, kind: a.kind, name: a.name, team: a.team, robe: a.robe, spells: a.spells, owner: a.owner, mimic: a.mimic, life: a.life, bot: !!a.bot, army: !!a.army, boss: !!a.boss, outfit: a.outfit || null });

  sim.onCast = (a, id, origin, aim) => opts.send({ t: 'cast', id: a.id, s: id, o: origin.map(v => +v.toFixed(2)), a: aim.map(v => +v.toFixed(2)) });
  sim.onRelease = a => opts.send({ t: 'rel', id: a.id });
  // flechas e pedras de catapulta (criaturas deste navegador): todos simulam; cada um aplica o dano nos seus
  sim.onShot = p =>
    opts.send({ t: 'shot', p: { type: p.type, owner: p.owner, team: p.team, pos: p.pos.map(v => +v.toFixed(2)), vel: p.vel.map(v => +v.toFixed(2)), grav: p.grav, life: p.life, rad: p.rad, dmg: p.dmg, power: p.power, radius: p.radius, bolt: p.bolt } });
  // golpe corpo a corpo num personagem de outro: avisa o dono
  sim.netHurt = (a, amount, info) => opts.send({ t: 'hurt', id: a.id, amt: +amount.toFixed(1), type: info.type, from: info.from?.id ?? null, s: info.spell || null, dir: info.dir || null });

  function step(dt) {
    clock += dt;
    poseT -= dt;
    if (poseT <= 0) {
      poseT = POSE_EVERY;
      const list = sim.actors.filter(owned).map(poseOf);
      if (list.length) opts.send({ t: 'p', l: list, c: clock });
      // de vez em quando, o resto (nome, magias) de quem é meu
      if ((metaT = (metaT || 0) - POSE_EVERY) <= 0) {
        metaT = 1;
        opts.send({ t: 'meta', l: sim.actors.filter(owned).map(meta) });
      }
    }
    if (host) {
      worldT -= dt;
      if (worldT <= 0) {
        worldT = WORLD_EVERY;
        const log = world.netLog;
        if (log.length) {
          // só o último material de cada voxel
          const last = new Map();
          for (let i = 0; i < log.length; i += 2) last.set(log[i], log[i + 1]);
          log.length = 0;
          const k = new Int32Array(last.size),
            m = new Uint8Array(last.size);
          let i = 0;
          for (const [key, mat] of last) {
            k[i] = key;
            m[i++] = mat;
          }
          opts.send({ t: 'vox', k: Array.from(k), m: Array.from(m) }); // listas simples: a rede não leva TypedArray
        }
        if (fireOn.size || fireOff.size) {
          opts.send({ t: 'fire', on: [...fireOn], off: [...fireOff] });
          fireOn.clear();
          fireOff.clear();
        }
      }
      bodyT -= dt;
      if (bodyT <= 0 && sim.ws.debris.bodies.length) {
        bodyT = BODY_EVERY;
        const l = [];
        for (const b of sim.ws.debris.bodies) l.push(b.id, ...b.pos.map(v => +v.toFixed(3)), ...b.q.map(v => +v.toFixed(4)));
        opts.send({ t: 'bt', l });
      }
      if ((missionT -= dt) <= 0 && run.mission) {
        missionT = 0.4;
        const ms = run.mission;
        opts.send({
          t: 'mstate',
          i: ms.stepI,
          st: ms.state,
          timer: +ms.timer.toFixed(1),
          integ: ms.integrity ?? null,
          left: ms.targetLeft ?? null,
          total: ms.targetTotal ?? null,
          burning: ms.burning ?? null,
          boss: ms.boss?.id ?? null,
          cp: ms.checkpoint ? ms.checkpoint.map(v => +v.toFixed(1)) : null,
          army: !!ms.army
        });
      }
      scoreT -= dt;
      if (scoreT <= 0 && run.match) {
        scoreT = SCORE_EVERY;
        opts.send({ t: 'score', players: run.match.players, team: run.match.teamScore, clock: run.match.clock, over: run.match.over, winner: run.match.winner });
      }
    }
    interpolate();
  }
  let metaT = 0;
  let missionT = 0;

  /* pedaços soltos (anfitrião avisa) */
  const bodyNet = {
    spawn(b) {
      if (!host) return;
      opts.send({ t: 'body', id: b.id, dims: b.dims, com: b.com, grid: rle(b.grid), pos: b.pos, q: b.q, count: b.count, mass: b.mass });
    },
    remove(b) {
      if (host) opts.send({ t: 'bodyx', id: b.id });
    }
  };

  /* ---------------- entrada ---------------- */
  function remoteActor(id, kind, m = {}) {
    let a = sim.actorById(id);
    if (a) return a;
    if (kind === 'wizard') a = createWizard({ id, name: m.name, team: m.team, robe: m.robe, spells: m.spells, remote: true });
    else a = createCreature(kind, { id, team: m.team, owner: m.owner });
    a.remote = true;
    a.mana = a.maxMana = 1e6;
    a.teamColors = run.match?.def.teams;
    if (m.mimic != null) a.mimic = m.mimic;
    sim.add(a);
    remote.set(id, { snaps: [] });
    return a;
  }

  function onMessage(m, from) {
    switch (m.t) {
      case 'p': {
        for (const pose of m.l) {
          const [id, kind] = pose;
          const a = remoteActor(id, kind);
          if (!a.remote) continue;
          const r = remote.get(id) || (remote.set(id, { snaps: [] }), remote.get(id));
          r.snaps.push({ t: clock, pose });
          if (r.snaps.length > 6) r.snaps.shift();
          r.from = from;
          r.seen = clock;
          applyPose(a, pose, false);
        }
        break;
      }
      case 'meta':
        for (const x of m.l) {
          const a = remoteActor(x.id, x.kind, x);
          if (!a.remote) continue;
          a.name = x.name;
          a.team = x.team;
          a.human = !x.bot && a.kind === 'wizard';
          a.army = !!x.army;
          a.boss = !!x.boss;
          if (x.outfit && JSON.stringify(x.outfit) !== JSON.stringify(a.outfit)) {
            dress(a, x.outfit);
            sim.fx.restyle?.(a);
          }
          if (x.spells) a.spells = x.spells;
          if (x.robe != null && a.robe !== x.robe) a.robe = x.robe;
        }
        break;
      case 'cast': {
        const a = sim.actorById(m.id);
        if (a?.remote) castRemote(sim, a, m.s, m.o, m.a);
        break;
      }
      case 'rel': {
        const a = sim.actorById(m.id);
        if (a?.remote && a.channel) release(sim, a);
        break;
      }
      case 'vox': {
        if (host) break;
        const xyz = [0, 0, 0];
        for (let i = 0; i < m.k.length; i++) {
          world.unkey(m.k[i], xyz);
          world.set(xyz[0], xyz[1], xyz[2], m.m[i]);
        }
        world.changes.length = 0;
        break;
      }
      case 'fire': {
        if (host) break;
        const b = sim.ws.fire.burning;
        for (const k of m.on) b.set(k, 5);
        for (const k of m.off) b.delete(k);
        break;
      }
      case 'body': {
        if (host) break;
        const b = {
          id: 'n' + m.id,
          netId: m.id,
          dims: m.dims,
          com: m.com,
          grid: unrle(m.grid, m.dims[0] * m.dims[1] * m.dims[2]),
          pos: m.pos,
          q: m.q,
          vel: [0, 0, 0],
          ang: [0, 0, 0],
          count: m.count,
          mass: m.mass,
          remoteBody: true,
          snaps: []
        };
        sim.ws.debris.bodies.push(b);
        sim.fx.bodySpawn?.(b);
        break;
      }
      case 'bt': {
        if (host) break;
        for (let i = 0; i < m.l.length; i += 8) {
          const b = sim.ws.debris.bodies.find(x => x.netId === m.l[i]);
          if (!b) continue;
          const np = [m.l[i + 1], m.l[i + 2], m.l[i + 3]];
          b.vel = [(np[0] - b.pos[0]) / BODY_EVERY, (np[1] - b.pos[1]) / BODY_EVERY, (np[2] - b.pos[2]) / BODY_EVERY];
          b.target = { pos: np, q: [m.l[i + 4], m.l[i + 5], m.l[i + 6], m.l[i + 7]] };
        }
        break;
      }
      case 'bodyx': {
        if (host) break;
        const list = sim.ws.debris.bodies;
        const i = list.findIndex(x => x.netId === m.id);
        if (i >= 0) {
          sim.fx.bodyRemove?.(list[i]);
          list.splice(i, 1);
        }
        break;
      }
      case 'shot': {
        const p = m.p;
        if (sim.actorById(p.owner) && !sim.actorById(p.owner).remote) break;
        sim.projectiles.push({ id: sim.nextFxId(), spell: { id: p.type === 'boulder' ? 'catapulta' : 'flecha', color: 0x8a6a40 }, ...p, pos: [...p.pos], vel: [...p.vel] });
        break;
      }
      case 'hurt': {
        const a = sim.actorById(m.id);
        if (!a) break;
        if (a.remote) {
          // anfitrião: repassa para o dono
          if (host) opts.sendTo?.(remote.get(a.id)?.from, m);
          break;
        }
        const src = m.from != null ? sim.actorById(m.from) : null;
        sim.damage(a, m.amt, { from: src, type: m.type, spell: m.s, dir: m.dir });
        if (m.type === 'blunt' && m.dir) sim.push(a, m.dir[0] * 3, 2, m.dir[1] * 3);
        break;
      }
      default:
        opts.onOther?.(m, from);
    }
  }

  /** Posição de quem é de outro jogador: interpolada INTERP s atrás. */
  function interpolate() {
    const t = clock - INTERP;
    for (const [id, r] of remote) {
      const a = sim.actorById(id);
      if (!a) {
        remote.delete(id);
        continue;
      }
      const s = r.snaps;
      if (s.length < 2) continue;
      let i = s.length - 1;
      while (i > 0 && s[i - 1].t > t) i--;
      const p0 = s[Math.max(0, i - 1)],
        p1 = s[i];
      const k = p1.t === p0.t ? 1 : Math.max(0, Math.min(1, (t - p0.t) / (p1.t - p0.t)));
      const A = p0.pose,
        B = p1.pose;
      a.x = A[2] + (B[2] - A[2]) * k;
      a.y = A[3] + (B[3] - A[3]) * k;
      a.z = A[4] + (B[4] - A[4]) * k;
      let dy = B[5] - A[5];
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      a.yaw = A[5] + dy * k;
      a.input.yaw = a.yaw;
      a.anim.walk += Math.hypot(B[14], B[15]) * (1 / 60);
      // sumiu da rede (saiu): tira depois de um tempo
      if (clock - (r.seen || 0) > 6) {
        sim.remove(a);
        remote.delete(id);
      }
    }
    // pedaços soltos (jogador): vão até a posição que chegou
    if (!host)
      for (const b of sim.ws.debris.bodies)
        if (b.remoteBody && b.target) {
          for (let k = 0; k < 3; k++) b.pos[k] += (b.target.pos[k] - b.pos[k]) * 0.35;
          for (let k = 0; k < 4; k++) b.q[k] += (b.target.q[k] - b.q[k]) * 0.35;
          const l = Math.hypot(...b.q);
          for (let k = 0; k < 4; k++) b.q[k] /= l;
        }
  }
  function applyPose(a, p) {
    a.pitch = p[6];
    a.hp = p[7];
    a.maxHp = p[8];
    const wasAlive = a.alive;
    a.alive = !!p[9];
    if (wasAlive && !a.alive) a.deadFor = 0;
    if (!a.alive) a.deadFor += POSE_EVERY;
    a.team = p[10];
    const f = p[11];
    a.st.burn = f & 1 ? 1 : 0;
    a.st.invis = f & 2 ? 1 : 0;
    a.st.barrier = f & 4 ? 1 : 0;
    a.st.ward = f & 8 ? 1 : 0;
    a.st.wet = f & 16 ? 1 : 0;
    a.st.stun = f & 32 ? 0.1 : 0;
    a.onGround = !!(f & 64);
    a.st.spawnShield = f & 128 ? 1 : 0;
    if (f & 256 && !(a.anim.swing > 0)) a.anim.swing = a.def?.siege === 'catapult' ? 1.2 : 0.4;
    a.input.aim = p[13];
    a.vx = p[14];
    a.vz = p[15];
    a.slot = p[16];
    if (p[12] && !a.channel) a.channel = { spell: p[12], t: 0, tick: 0 };
    else if (!p[12] && a.channel) release(sim, a);
  }

  /** Mundo inteiro para quem entra no meio (anfitrião). */
  function snapshot() {
    const chunks = [];
    for (const ci of world.touched || []) {
      const c = world.chunks[ci];
      if (c) chunks.push([ci, rle(c)]);
    }
    return chunks;
  }
  function applySnapshot(chunks) {
    for (const [ci, data] of chunks) {
      world.chunks[ci] = unrle(data, 32768);
      world.version[ci]++;
      world.dirty.add(ci);
    }
  }

  function playerLeft(ids) {
    for (const id of ids) {
      const a = sim.actorById(id);
      if (a?.remote) sim.remove(a);
      remote.delete(id);
    }
  }
  void SOLID;
  void VOXEL;
  return { step, onMessage, bodyNet, snapshot, applySnapshot, playerLeft, remote, kill: () => {}, loadout: () => {} };
}
