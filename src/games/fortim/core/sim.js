/**
 * A partida do Fortim: o mundo (motor comum: destruição, fogo, água, pedaços que caem), o apoio das
 * construções, o caminho dos Ocos, os jogadores, os Ocos, as balistas, os projéteis, o Coração, os
 * recursos (de todos, no cooperativo) e o ciclo de dia e noite com as ondas.
 *
 * Quem manda (o anfitrião, ou o jogo sozinho) roda tudo. Quem entra numa sala roda só o próprio boneco:
 * as ações (cavar, construir, atirar…) viram pedidos que o anfitrião aplica (`request`), e o resto chega
 * pela rede (net/coop.js). Nada aqui depende de desenho: os testes rodam isto no Node.
 *
 * Unidades: metros e segundos; o mundo é de voxels de 0,5 m.
 */
import { createWorldSim } from '../../../shared/voxel/worldsim.js';
import { moveActor, groundBelow, findFree } from '../../../shared/voxel/physics.js';
import { VOXEL, SOLID, M, AIR, PLANT, HARD, isWater, FLAM } from '../../../shared/voxel/materials.js';
import { createSupport } from '../world/support.js';
import { createFlow } from '../world/flow.js';
import { PIECES, BUILD_MATS, YIELD, SPAN, BUILT, pieceById, rotate, pieceCost, canPay, pay, emptyStock } from '../config/blocks.js';
import { enemyById, nightWaves, difficultyById, CAMPAIGN_NIGHTS } from '../config/enemies.js';
import { stats } from '../config/upgrades.js';

const V = 1 / VOXEL;
export const SLOTS = ['ferramenta', 'construir', 'besta', 'martelo', 'bomba', 'balde'];
export const REACH = 5.5;
export const BUILD_REACH = 9;
const DAY = { first: 210, normal: 150, endless: 120 };
const DUSK = 25; // últimos segundos do dia: o céu escurece
const DAWN = 7;
export const EYE = 1.55;

export function createGame(opts) {
  const { world, info, rng } = opts;
  const mode = opts.mode || 'campanha'; // 'campanha' | 'semfim' | 'livre'
  const free = mode === 'livre';
  const authority = opts.authority !== false;
  const hooks = opts.hooks || {};
  const diff = difficultyById(opts.difficulty);
  const events = [];
  const pendingBlasts = [];
  const emit = e => events.push(e);

  const ws = createWorldSim(world, rng, {
    shard: (x, y, z, m, cause) => {
      hooks.shard?.(x, y, z, m, cause);
      if (m === M.powder) powderBoom(x, y, z);
    },
    ignite: (x, y, z, m) => hooks.ignite?.(x, y, z, m),
    burnt: (x, y, z, m) => {
      if (m === M.powder) powderBoom(x, y, z);
    },
    bodySpawn: b => hooks.bodySpawn?.(b),
    bodyRemove: b => hooks.bodyRemove?.(b),
    bodySettle: (b, placed) => hooks.bodySettle?.(b, placed),
    bodyImpact: (b, speed) => hooks.bodyImpact?.(b, speed)
  });
  ws.passive = !authority;
  const support = createSupport(world);
  const heart0 = info.heart;
  const flow = createFlow(world, heart0);
  if (authority) flow.initColumns(null);

  const sim = {
    world,
    info,
    ws,
    support,
    flow,
    mode,
    free,
    authority,
    difficulty: diff.id,
    actors: [],
    byId: new Map(),
    turrets: [],
    projectiles: [],
    effects: [], // (o desenho comum dos efeitos procura aqui)
    events,
    heart: { x: heart0.x, y: heart0.y, z: heart0.z, hp: 0, max: 0, hitT: 0 },
    stock: { ...emptyStock(), ...(opts.stock || {}) },
    levels: { ...(opts.levels || {}) },
    st: null,
    plan: opts.plan || new Map(), // o que os jogadores construíram (o martelo refaz)
    lamps: new Set(),
    phase: free ? 'livre' : 'day',
    clock: free ? 0 : opts.clock ?? (opts.night ? DAY.normal : mode === 'semfim' ? DAY.endless : DAY.first),
    night: opts.night || 0, // noites já vencidas
    nightLen: 0,
    waves: [],
    waveIndex: 0,
    waveT: 0,
    queue: [],
    spawnT: 0,
    riftI: 0,
    time: 0,
    over: null, // 'won' | 'lost'
    kills: 0,
    built: 0,
    nextId: opts.firstId || 1,
    players: 1,
    request: null,
    send: opts.send || null
  };
  const refreshStats = () => {
    sim.st = stats(sim.levels);
    const ratio = sim.heart.max ? sim.heart.hp / sim.heart.max : 1;
    sim.heart.max = sim.st.heart;
    sim.heart.hp = Math.min(sim.heart.max, opts.heartHp ?? sim.heart.max * ratio);
    opts.heartHp = undefined;
    for (const a of sim.actors) if (a.type === 'player') a.maxHp = sim.st.hp;
  };
  refreshStats();
  sim.refreshStats = refreshStats;
  for (const [key, m] of sim.plan) if (m === M.lamp) sim.lamps.add(key);

  /* ---------------- gente ---------------- */
  function addPlayer(o) {
    const h = sim.heart;
    const a = {
      id: o.id ?? sim.nextId++,
      type: 'player',
      name: o.name || '',
      color: o.color ?? 0,
      pid: o.pid ?? null,
      local: !!o.local,
      remote: !!o.remote,
      x: h.x + (o.dx ?? 2.5),
      y: h.y + 2,
      z: h.z + (o.dz ?? 2.5),
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      r: 0.32,
      h: 1.75,
      pass: M.gate,
      hp: sim.st.hp,
      maxHp: sim.st.hp,
      alive: true,
      onGround: false,
      slot: 0,
      cd: 0,
      toolT: 0,
      useT: 0,
      calmT: 0,
      respawnT: 0,
      swing: 0,
      piece: 'parede',
      mat: 'madeira',
      rot: 0,
      input: { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, use: false, usePressed: false, aim: null, hit: null }
    };
    a.y = findFree(world, a.x, a.y, a.z);
    sim.actors.push(a);
    sim.byId.set(a.id, a);
    sim.players = sim.actors.filter(x => x.type === 'player').length;
    return a;
  }
  function removeActor(a) {
    sim.actors = sim.actors.filter(x => x !== a);
    sim.byId.delete(a.id);
    sim.players = Math.max(1, sim.actors.filter(x => x.type === 'player').length);
  }

  function spawnEnemy(kind, at = null) {
    const def = enemyById(kind);
    const rift = at || info.rifts[sim.riftI++ % Math.max(1, info.rifts.length)] || { x: sim.heart.x + 50, y: sim.heart.y + 4, z: sim.heart.z };
    const ang = rng() * Math.PI * 2;
    const x = rift.x + Math.cos(ang) * rng() * 2.5,
      z = rift.z + Math.sin(ang) * rng() * 2.5;
    const hpMul = diff.hp * (1 + Math.max(0, sim.night - 1) * 0.06) * (1 + (sim.players - 1) * 0.25);
    const a = {
      id: sim.nextId++,
      type: 'enemy',
      kind,
      def,
      x,
      y: findFree(world, x, rift.y + 1, z, def.r, def.h),
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.atan2(sim.heart.x - x, sim.heart.z - z) + Math.PI,
      r: def.r,
      h: def.h,
      hp: Math.round(def.hp * hpMul),
      maxHp: Math.round(def.hp * hpMul),
      alive: true,
      onGround: false,
      atkT: rng() * def.every,
      rangedT: def.ranged ? def.ranged.every * (0.5 + rng()) : def.thrower ? def.thrower.every : 0,
      stuckT: 0,
      aggro: null,
      aggroT: 0,
      burrow: !!def.burrow,
      dustT: 0,
      swing: 0,
      deadT: 0,
      climbing: false
    };
    sim.actors.push(a);
    sim.byId.set(a.id, a);
    emit({ t: 'spawn', id: a.id, kind });
    return a;
  }

  /* ---------------- dano ---------------- */
  function hurt(a, dmg, from = null, cause = 'hit') {
    if (!a.alive || dmg <= 0) return;
    if (a.type === 'player' && sim.free && cause !== 'fall') dmg *= 0.5;
    a.hp -= dmg;
    a.calmT = 5;
    emit({ t: 'hurt', id: a.id, dmg: Math.round(dmg), x: a.x, y: a.y + a.h * 0.7, z: a.z, cause });
    if (a.type === 'enemy' && from && from.type === 'player') {
      a.aggro = from.id;
      a.aggroT = 6;
    }
    if (a.hp <= 0) kill(a, from);
  }
  function kill(a, from) {
    a.alive = false;
    a.hp = 0;
    if (a.type === 'enemy') {
      a.deadT = 1.6;
      sim.kills++;
      const gain = a.def.crystal;
      sim.stock.cristal += gain;
      emit({ t: 'kill', id: a.id, kind: a.kind, x: a.x, y: a.y + a.h * 0.6, z: a.z, crystal: gain, by: from?.id ?? null });
    } else {
      a.respawnT = 7;
      emit({ t: 'down', id: a.id, name: a.name });
    }
  }
  function hurtHeart(dmg, from) {
    const h = sim.heart;
    if (sim.over || h.hp <= 0) return;
    h.hp -= dmg;
    h.hitT = 0.3;
    emit({ t: 'heart', dmg, x: h.x, y: h.y + 1.2, z: h.z });
    if (h.hp <= 0) {
      h.hp = 0;
      sim.over = 'lost';
      emit({ t: 'lost' });
    }
    void from;
  }
  /** Dano em área (bomba, pólvora, Estouro): cai com a distância. */
  function areaDamage(x, y, z, radius, dmg, from, opts2 = {}) {
    for (const a of sim.actors) {
      if (!a.alive || a.burrow) continue;
      const d = Math.hypot(a.x - x, a.y + a.h * 0.5 - y, a.z - z);
      if (d > radius + a.r) continue;
      const k = 1 - Math.max(0, d - a.r) / radius;
      const amount = dmg * (0.35 + 0.65 * k) * (a.type === 'player' ? (opts2.friendly ?? 0.5) : 1);
      hurt(a, amount, from, 'blast');
      const push = (k * 9) / Math.max(1, a.r * 2);
      const len = Math.max(0.3, Math.hypot(a.x - x, a.z - z));
      a.vx += ((a.x - x) / len) * push;
      a.vz += ((a.z - z) / len) * push;
      a.vy += push * 0.6;
    }
    for (const t of sim.turrets) {
      const d = Math.hypot(t.x - x, t.y + 0.8 - y, t.z - z);
      if (d < radius + 0.6) hurtTurret(t, dmg * 0.6 * (1 - d / (radius + 0.6)));
    }
    if (opts2.heart !== false) {
      const h = sim.heart;
      const d = Math.hypot(h.x - x, h.y + 1.2 - y, h.z - z);
      if (d < radius + 1.4) hurtHeart(dmg * 0.5 * (1 - d / (radius + 1.4)), from);
    }
  }
  /** Explosão (metros): estraga o mundo e machuca. */
  function blast(x, y, z, radius, power, dmg, from = null, o = {}) {
    if (!authority) return;
    ws.blast(x, y, z, radius, power, { fire: o.fire || 0 });
    areaDamage(x, y, z, radius * 1.4, dmg, from, o);
    emit({ t: 'boom', x, y, z, r: radius, big: radius > 2, fire: !!o.fire });
  }
  function powderBoom(vx, vy, vz) {
    const x = (vx + 0.5) * VOXEL,
      y = (vy + 0.5) * VOXEL,
      z = (vz + 0.5) * VOXEL;
    for (const p of pendingBlasts)
      if (Math.hypot(p.x - x, p.y - y, p.z - z) < 1.6) {
        p.n++;
        return;
      }
    pendingBlasts.push({ x, y, z, n: 1, t: 0.12 + rng() * 0.08 });
  }

  /* ---------------- ações (o que um jogador faz; o anfitrião aplica) ---------------- */
  const actions = {
    /** Arranca uma bola de voxels em volta do voxel (x, y, z) mirado. */
    dig(a, act) {
      const power = sim.free ? 12 : sim.st.toolPower;
      const m0 = world.get(act.x, act.y, act.z);
      if (!SOLID[m0] && !PLANT[m0]) return;
      if (HARD[m0] > power) {
        emit({ t: 'tooHard', id: a.id, x: (act.x + 0.5) * VOXEL, y: (act.y + 0.5) * VOXEL, z: (act.z + 0.5) * VOXEL });
        return;
      }
      const cx = act.x + 0.5 - (act.nx || 0) * 0.35,
        cy = act.y + 0.5 - (act.ny || 0) * 0.35,
        cz = act.z + 0.5 - (act.nz || 0) * 0.35;
      const r = 1.12;
      let got = 0;
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let z = Math.floor(cz - r); z <= cz + r; z++)
          for (let x = Math.floor(cx - r); x <= cx + r; x++) {
            if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 + (z + 0.5 - cz) ** 2 > r * r) continue;
            const m = world.get(x, y, z);
            if ((!SOLID[m] && !PLANT[m]) || HARD[m] > power || m === M.magma) continue;
            if (world.get(x, y, z) === M.bedrock) continue;
            if (!ws.destruction.remove(x, y, z, 'dig')) continue;
            const key = world.key(x, y, z);
            sim.plan.delete(key);
            sim.lamps.delete(key);
            const y2 = YIELD[m];
            if (y2) {
              sim.stock[y2[0]] = Math.round((sim.stock[y2[0]] + y2[1]) * 1000) / 1000;
              got++;
            }
          }
      ws.settleNow();
      emit({ t: 'dig', id: a.id, m: m0, x: (act.x + 0.5) * VOXEL, y: (act.y + 0.5) * VOXEL, z: (act.z + 0.5) * VOXEL, got });
    },
    /** Bate num Oco com a ferramenta. */
    hit(a, act) {
      const e = sim.byId.get(act.target);
      if (!e || !e.alive || e.type !== 'enemy') return;
      if (Math.hypot(e.x - a.x, e.z - a.z) > 3 + e.r) return;
      hurt(e, 16 * (sim.st.toolTier + 0.5), a);
      const len = Math.max(0.3, Math.hypot(e.x - a.x, e.z - a.z));
      e.vx += ((e.x - a.x) / len) * 4;
      e.vz += ((e.z - a.z) / len) * 4;
    },
    build(a, act) {
      const res = placement(a, act.piece, act.mat, act.rot, act.ax, act.ay, act.az);
      if (!res.ok) {
        emit({ t: 'cant', id: a.id, why: res.why });
        return;
      }
      if (!sim.free) pay(sim.stock, res.cost);
      const piece = pieceById(act.piece);
      if (piece.turret) {
        addTurret(act.ax, act.ay, act.az);
      } else {
        for (const [k, m] of res.voxels) {
          world.unkey(k, xyz);
          if (world.set(xyz[0], xyz[1], xyz[2], m) >= 0) {
            sim.plan.set(k, m);
            if (m === M.lamp) sim.lamps.add(k);
            sim.built++;
          }
        }
      }
      emit({ t: 'built', id: a.id, piece: act.piece, x: (act.ax + 0.5) * VOXEL, y: act.ay * VOXEL, z: (act.az + 0.5) * VOXEL });
    },
    /** Martelo: refaz o que foi construído e caiu, em volta do ponto (metros). */
    repair(a, act) {
      const cx = act.x * V,
        cy = act.y * V,
        cz = act.z * V,
        r = 3.2;
      let n = 0;
      const budget = Math.round(5 * sim.st.repairRate);
      const cand = [];
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let z = Math.floor(cz - r); z <= cz + r; z++)
          for (let x = Math.floor(cx - r); x <= cx + r; x++) {
            const k = world.key(x, y, z);
            const want = sim.plan.get(k);
            if (!want) continue;
            const cur = world.get(x, y, z);
            if (cur === want) {
              if (ws.destruction.damage.has(k)) ws.destruction.damage.delete(k);
              continue;
            }
            if (SOLID[cur] && !PLANT[cur]) continue;
            cand.push([y * 4 + (x - cx) ** 2 + (z - cz) ** 2, x, y, z, want, k]);
          }
      cand.sort((p, q) => p[0] - q[0]);
      for (const [, x, y, z, want] of cand) {
        if (n >= budget) break;
        if (actorIn(x, y, z)) continue;
        const mat = BUILD_MATS.find(b => b.m === want);
        const per = {};
        for (const [r2, c] of Object.entries(mat ? mat.cost : want === M.gate ? { madeira: 1 } : want === M.stakes ? { madeira: 0.5 } : { ferro: 1 })) per[r2] = (c / 8) * sim.st.repairCost;
        if (!sim.free && !canPay(sim.stock, per)) {
          emit({ t: 'cant', id: a.id, why: 'recursos' });
          break;
        }
        if (world.set(x, y, z, want) >= 0) {
          if (!sim.free) pay(sim.stock, per);
          n++;
        }
      }
      if (n) emit({ t: 'repair', id: a.id, x: act.x, y: act.y, z: act.z, n });
    },
    bolt(a, act) {
      shoot('arrow', act.o, act.d, 70, a, { dmg: sim.st.boltDmg, g: 4 });
    },
    bomb(a, act) {
      if (!sim.free) {
        if (sim.stock.ferro < 1) return emit({ t: 'cant', id: a.id, why: 'recursos' });
        sim.stock.ferro -= 1;
      }
      shoot('bomb', act.o, act.d, 15, a, { g: 16, fuse: 2.2 });
    },
    pour(a, act) {
      ws.flood(act.p[0], act.p[1], act.p[2], 1.6, 0, 0.5);
      emit({ t: 'pour', id: a.id, x: act.p[0], y: act.p[1], z: act.p[2] });
    },
    buy(a, act) {
      const lv = sim.levels[act.up] || 0;
      const cost = act.cost;
      if (sim.free || !Number.isFinite(cost) || sim.stock.cristal < cost) return;
      sim.stock.cristal -= cost;
      sim.levels[act.up] = lv + 1;
      refreshStats();
      emit({ t: 'bought', up: act.up, level: lv + 1 });
    },
    night() {
      if (sim.phase === 'day' && sim.clock > DUSK + 1) {
        const bonus = Math.floor(sim.clock / 25);
        sim.stock.cristal += bonus;
        sim.clock = DUSK;
        emit({ t: 'callNight', bonus });
      } else if (sim.free) startWave();
    }
  };
  const xyz = [0, 0, 0];
  function apply(act) {
    const a = sim.byId.get(act.id);
    if (!a && act.t !== 'night') return;
    actions[act.t]?.(a, act);
  }
  sim.request = act => {
    if (authority) apply(act);
    else sim.send?.(act);
  };
  sim.apply = apply;

  /** Tem alguém (vivo) ocupando o voxel? */
  function actorIn(x, y, z) {
    const x0 = x * VOXEL,
      y0 = y * VOXEL,
      z0 = z * VOXEL;
    for (const a of sim.actors) {
      if (!a.alive || a.burrow) continue;
      if (a.x + a.r > x0 && a.x - a.r < x0 + VOXEL && a.z + a.r > z0 && a.z - a.r < z0 + VOXEL && a.y + a.h > y0 && a.y < y0 + VOXEL) return true;
    }
    return false;
  }

  /**
   * Onde a peça vai e se pode: { ok, why, voxels: [[chave, material]…], cost, bad }. (ax, ay, az) é o
   * voxel de baixo, no canto da grade de 1 m.
   */
  function placement(a, pieceId, matId, rot, ax, ay, az) {
    const piece = pieceById(pieceId);
    if (!piece) return { ok: false, why: 'peca' };
    const mat = BUILD_MATS.find(b => b.id === matId) || BUILD_MATS[1];
    if (!sim.free && piece.night && piece.night > sim.night + 1 && sim.mode === 'campanha') return { ok: false, why: 'bloqueada' };
    if (!sim.free && !piece.mat && mat.night && mat.night > sim.night + 1 && sim.mode === 'campanha') return { ok: false, why: 'bloqueada' };
    const h = sim.heart;
    const px = (ax + 1) * VOXEL,
      pz = (az + 1) * VOXEL;
    if (a && Math.hypot(px - a.x, ay * VOXEL - a.y, pz - a.z) > BUILD_REACH + 2) return { ok: false, why: 'longe' };
    if (Math.hypot(px - h.x, pz - h.z) < 2.6 && ay * VOXEL < h.y + 3.5) return { ok: false, why: 'coracao' };
    if (piece.turret) {
      const cost = pieceCost(piece, mat);
      if (!SOLID[world.get(ax, ay - 1, az)] && !SOLID[world.get(ax + 1, ay - 1, az + 1)]) return { ok: false, why: 'apoio', cost, voxels: [] };
      for (let y = ay; y < ay + 3; y++) for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) if (SOLID[world.get(ax + dx, y, az + dz)]) return { ok: false, why: 'ocupado', cost, voxels: [] };
      if (sim.turrets.some(t => Math.hypot(t.x - px, t.z - pz) < 1.6 && Math.abs(t.y - ay * VOXEL) < 2)) return { ok: false, why: 'ocupado', cost, voxels: [] };
      if (!sim.free && !canPay(sim.stock, cost)) return { ok: false, why: 'recursos', cost, voxels: [] };
      return { ok: true, cost, voxels: [] };
    }
    const voxels = [];
    const extra = new Map();
    const list = rotate(piece.vox, rot);
    const last = list.length - 1;
    for (let i = 0; i < list.length; i++) {
      const [dx, dy, dz] = list[i];
      const x = ax + dx,
        y = ay + dy,
        z = az + dz;
      if (!world.inside(x, y, z)) continue;
      const cur = world.get(x, y, z);
      if (SOLID[cur] && !PLANT[cur]) continue;
      const m = piece.mat ? (piece.post && i < last ? piece.post : piece.mat) : mat.m;
      if (m === M.stakes && !SOLID[world.get(x, y - 1, z)]) continue;
      const k = world.key(x, y, z);
      voxels.push([k, m]);
      extra.set(k, m);
    }
    const cost = pieceCost(piece, mat, voxels.length);
    if (voxels.length < Math.max(1, list.length * 0.25)) return { ok: false, why: 'ocupado', cost, voxels };
    for (const [k] of voxels) {
      world.unkey(k, xyz);
      if (actorIn(xyz[0], xyz[1], xyz[2])) return { ok: false, why: 'gente', cost, voxels };
    }
    // apoio: algo sólido encostado (não dá para construir no ar)
    let touching = false;
    for (const [k] of voxels) {
      world.unkey(k, xyz);
      for (const [dx, dy, dz] of N6)
        if (!extra.has(world.key(xyz[0] + dx, xyz[1] + dy, xyz[2] + dz)) && SOLID[world.get(xyz[0] + dx, xyz[1] + dy, xyz[2] + dz)]) {
          touching = true;
          break;
        }
      if (touching) break;
    }
    if (!touching) return { ok: false, why: 'apoio', cost, voxels };
    const structural = new Map([...extra].filter(([, m]) => SPAN[m]));
    const bad = structural.size ? support.test(structural) : 0;
    if (bad > 0) return { ok: false, why: 'apoio', cost, voxels, bad };
    if (!sim.free && !canPay(sim.stock, cost)) return { ok: false, why: 'recursos', cost, voxels };
    return { ok: true, cost, voxels };
  }
  sim.placement = placement;

  /* ---------------- balistas ---------------- */
  function addTurret(ax, ay, az, o = {}) {
    const t = {
      id: o.id ?? sim.nextId++,
      vx: ax,
      vy: ay,
      vz: az,
      x: (ax + 1) * VOXEL,
      y: ay * VOXEL,
      z: (az + 1) * VOXEL,
      yaw: 0,
      pitch: 0,
      hp: o.hp ?? 160 * sim.st.turret,
      max: 160 * sim.st.turret,
      cd: 0.5,
      recoil: 0,
      alive: true
    };
    sim.turrets.push(t);
    return t;
  }
  sim.addTurret = addTurret;
  function hurtTurret(t, dmg) {
    if (!t.alive) return;
    t.hp -= dmg;
    if (t.hp <= 0) {
      t.alive = false;
      emit({ t: 'turretDown', id: t.id, x: t.x, y: t.y + 0.8, z: t.z });
    }
  }
  function stepTurrets(dt) {
    for (const t of sim.turrets) {
      if (!t.alive) continue;
      t.recoil = Math.max(0, t.recoil - dt * 3);
      // sem chão embaixo: cai e quebra
      if (!SOLID[world.get(t.vx, t.vy - 1, t.vz)] && !SOLID[world.get(t.vx + 1, t.vy - 1, t.vz + 1)] && !SOLID[world.get(t.vx + 1, t.vy - 1, t.vz)] && !SOLID[world.get(t.vx, t.vy - 1, t.vz + 1)]) {
        hurtTurret(t, 9999);
        continue;
      }
      t.cd -= dt;
      let best = null,
        bd = 30;
      const hx = t.x,
        hy = t.y + 1.1,
        hz = t.z;
      for (const e of sim.actors) {
        if (e.type !== 'enemy' || !e.alive || e.burrow) continue;
        const d = Math.hypot(e.x - hx, e.y + e.h * 0.5 - hy, e.z - hz);
        if (d >= bd) continue;
        // linha de visão
        const dx = (e.x - hx) / d,
          dy = (e.y + e.h * 0.5 - hy) / d,
          dz = (e.z - hz) / d;
        const hit = world.raycast(hx + dx * 0.8, hy + dy * 0.8, hz + dz * 0.8, dx, dy, dz, d - 0.8 - e.r);
        if (hit) continue;
        best = e;
        bd = d;
      }
      if (!best) continue;
      const lead = bd / 60;
      const tx = best.x + best.vx * lead,
        ty = best.y + best.h * 0.55 + Math.max(0, bd - 10) * 0.004 * bd,
        tz = best.z + best.vz * lead;
      const want = Math.atan2(tx - hx, tz - hz);
      let dy = want - t.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      t.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * 4);
      t.pitch = Math.atan2(ty - hy, Math.hypot(tx - hx, tz - hz));
      if (t.cd <= 0 && Math.abs(dy) < 0.2) {
        t.cd = 1.45;
        t.recoil = 1;
        const l = Math.hypot(tx - hx, ty - hy, tz - hz);
        shoot('arrow', [hx, hy, hz], [(tx - hx) / l, (ty - hy) / l, (tz - hz) / l], 60, null, { dmg: 30 * sim.st.turret, g: 2, turret: t.id, team: 0 });
      }
    }
    if (sim.turrets.some(t => !t.alive)) sim.turrets = sim.turrets.filter(t => t.alive);
  }

  /* ---------------- projéteis ---------------- */
  function shoot(type, o, d, speed, owner, extra = {}) {
    const p = {
      id: sim.nextId++,
      type,
      pos: [o[0], o[1], o[2]],
      vel: [d[0] * speed, d[1] * speed, d[2] * speed],
      owner: owner?.id ?? null,
      team: extra.team ?? (owner?.type === 'enemy' ? 1 : 0),
      life: extra.fuse ?? 4,
      g: extra.g ?? 9,
      dmg: extra.dmg ?? 0,
      color: type === 'orb' ? 0xff7a2a : 0xffffff,
      bolt: type === 'arrow',
      spell: type === 'orb' ? { fire: true } : null,
      size: type === 'orb' ? 0.3 : undefined,
      stuck: false,
      ...extra
    };
    sim.projectiles.push(p);
    emit({ t: 'shot', type, x: o[0], y: o[1], z: o[2], owner: p.owner, p: { id: p.id, type, pos: p.pos.slice(), vel: p.vel.slice(), g: p.g, life: p.life } });
    return p;
  }
  sim.shoot = shoot;
  function stepProjectiles(dt) {
    for (const p of sim.projectiles) {
      p.life -= dt;
      if (p.stuck) {
        if (p.life <= 0) finish(p);
        continue;
      }
      if (p.life <= 0) {
        finish(p);
        continue;
      }
      p.vel[1] -= p.g * dt;
      const steps = Math.max(1, Math.ceil((Math.hypot(...p.vel) * dt) / 0.3));
      const h = dt / steps;
      for (let s = 0; s < steps && !p.done; s++) {
        const nx = p.pos[0] + p.vel[0] * h,
          ny = p.pos[1] + p.vel[1] * h,
          nz = p.pos[2] + p.vel[2] * h;
        // gente
        for (const a of sim.actors) {
          if (!a.alive || a.burrow) continue;
          if ((p.team === 0 && a.type !== 'enemy') || (p.team === 1 && a.type !== 'player')) continue;
          const rad = a.r + (p.type === 'arrow' ? 0.12 : 0.3);
          if (nx < a.x - rad - 0.5 || nx > a.x + rad + 0.5 || nz < a.z - rad - 0.5 || nz > a.z + rad + 0.5) continue;
          const cy = Math.max(a.y, Math.min(a.y + a.h, ny));
          if (Math.hypot(nx - a.x, ny - cy, nz - a.z) < rad) {
            impact(p, nx, ny, nz, a);
            break;
          }
        }
        if (p.done) break;
        // o Coração (só os projéteis dos Ocos)
        if (p.team === 1) {
          const hh = sim.heart;
          if (Math.hypot(nx - hh.x, ny - (hh.y + 1.3), nz - hh.z) < 1.3) {
            impact(p, nx, ny, nz, null, true);
            break;
          }
        }
        // o mundo
        const vx = Math.floor(nx * V),
          vy = Math.floor(ny * V),
          vz = Math.floor(nz * V);
        const m = world.get(vx, vy, vz);
        if (SOLID[m]) {
          if (p.type === 'bomb') {
            // a bomba quica e para
            p.vel[0] *= -0.3;
            p.vel[2] *= -0.3;
            p.vel[1] = Math.abs(p.vel[1]) * 0.25;
            if (Math.hypot(...p.vel) < 1.5) p.stuck = true;
            break;
          }
          impact(p, p.pos[0], p.pos[1], p.pos[2], null, false, [vx, vy, vz, m]);
          break;
        }
        p.pos[0] = nx;
        p.pos[1] = ny;
        p.pos[2] = nz;
        if (ny < -5) p.done = true;
      }
    }
    for (const p of sim.projectiles) if (p.done) emit({ t: 'gone', id: p.id });
    if (sim.projectiles.some(p => p.done)) sim.projectiles = sim.projectiles.filter(p => !p.done);
  }
  function finish(p) {
    if (p.done) return;
    if (p.type === 'bomb') return impact(p, p.pos[0], p.pos[1], p.pos[2]);
    p.done = true;
  }
  function impact(p, x, y, z, actor = null, heart = false, vox = null) {
    p.done = true;
    const owner = p.owner != null ? sim.byId.get(p.owner) : null;
    if (p.type === 'arrow') {
      if (actor) {
        hurt(actor, p.dmg, owner, 'bolt');
        emit({ t: 'hitE', id: actor.id, x, y, z });
      } else if (vox) {
        if (vox[3] === M.powder) powderBoom(vox[0], vox[1], vox[2]);
        emit({ t: 'thud', x, y, z, m: vox[3] });
        if (authority) {
          // o virote fica espetado um tempinho
          p.done = false;
          p.stuck = true;
          p.life = 3;
        }
      }
      return;
    }
    if (p.type === 'orb') {
      if (actor) hurt(actor, p.dmg || 12, owner, 'fire');
      if (heart) hurtHeart(p.dmg || 12, owner);
      if (authority) ws.blast(x, y, z, 0.9, 1.6, { fire: 1 });
      emit({ t: 'boom', x, y, z, r: 0.9, fire: true });
      return;
    }
    if (p.type === 'bomb') {
      blast(x, y, z, 2.1, 6.2, 95, owner, { friendly: 0.35 });
      return;
    }
    if (p.type === 'boulder') {
      blast(x, y, z, 1.7, 6.5, 45, owner, { friendly: 1 });
      if (heart) hurtHeart(40, owner);
    }
  }

  /* ---------------- jogadores ---------------- */
  function stepPlayer(a, dt) {
    if (!a.alive) {
      a.respawnT -= dt;
      if (a.respawnT <= 0 && sim.heart.hp > 0) {
        a.alive = true;
        a.hp = a.maxHp;
        a.x = sim.heart.x + (rng() - 0.5) * 4;
        a.z = sim.heart.z + 3 + rng();
        a.y = findFree(world, a.x, sim.heart.y + 1, a.z);
        a.vx = a.vy = a.vz = 0;
        emit({ t: 'respawn', id: a.id });
      }
      return;
    }
    const inp = a.input;
    a.yaw = inp.yaw;
    a.pitch = inp.pitch;
    if (a.remote) return; // quem está do outro lado manda a posição
    let mx = inp.mx,
      mz = inp.mz;
    const l = Math.hypot(mx, mz);
    if (l > 1) {
      mx /= l;
      mz /= l;
    }
    const s = Math.sin(inp.yaw),
      c = Math.cos(inp.yaw);
    const sp = (inp.sprint ? 7.4 : 4.9) * (a.wet > 0.4 ? 0.6 : 1);
    const wx = (mx * c + mz * s) * sp,
      wz = (-mx * s + mz * c) * sp;
    const k = Math.min(1, dt * (a.onGround ? 12 : 3.5));
    a.vx += (wx - a.vx) * k;
    a.vz += (wz - a.vz) * k;
    if (inp.jump && (a.onGround || a.wet > 0.5)) {
      a.vy = a.wet > 0.5 ? 4.5 : 7.6;
      a.onGround = false;
    }
    const landed = moveActor(world, a, dt);
    if (landed > 15 && !sim.free) hurt(a, (landed - 15) * 7, null, 'fall');
    if (a.y < -10) {
      a.y = findFree(world, sim.heart.x, sim.heart.y + 2, sim.heart.z + 3);
      a.x = sim.heart.x;
      a.z = sim.heart.z + 3;
    }
    a.moving = Math.hypot(a.vx, a.vz) > 0.5;
  }
  function regenPlayers(dt) {
    for (const a of sim.actors) {
      if (a.type !== 'player' || !a.alive) continue;
      a.calmT -= dt;
      const nearHeart = Math.hypot(a.x - sim.heart.x, a.z - sim.heart.z) < 7;
      const rate = (a.calmT <= 0 ? 7 : 0) + (nearHeart ? 3 : 0);
      if (rate) a.hp = Math.min(a.maxHp, a.hp + rate * dt);
      // fogo queima quem está nele
      if (ws.fire.near(Math.floor(a.x * V), Math.floor((a.y + 0.4) * V), Math.floor(a.z * V), 1)) hurt(a, 9 * dt, null, 'fire');
    }
  }

  /**
   * O que o jogador local faz com o item na mão (vale para quem está nesta tela). O jogo passa a mira
   * (input.aim: ponto; input.hit: voxel mirado) e o botão. Vira ação (pedido ao anfitrião).
   */
  function useItem(a, dt) {
    if (!a.alive) return;
    const inp = a.input;
    a.cd = Math.max(0, a.cd - dt);
    a.useT = Math.max(0, a.useT - dt);
    a.swing = Math.max(0, a.swing - dt * 3);
    const slot = SLOTS[a.slot];
    const eye = [a.x, a.y + EYE, a.z];
    const hit = inp.hit;
    const aim = inp.aim || [a.x - Math.sin(a.yaw) * 10, a.y + EYE, a.z - Math.cos(a.yaw) * 10];
    const toAim = () => {
      const d = [aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]];
      const l = Math.hypot(...d) || 1;
      return [d[0] / l, d[1] / l, d[2] / l];
    };
    if (slot === 'ferramenta' && inp.use && a.useT <= 0) {
      // um Oco na frente leva a pancada
      const target = enemyInFront(a, 2.6);
      if (target) {
        a.useT = 0.45;
        a.swing = 1;
        sim.request({ t: 'hit', id: a.id, target: target.id });
        return;
      }
      if (hit && hit.dist <= REACH) {
        const hard = Math.min(10, HARD[hit.mat] || 1); // rocha-mãe tem dureza infinita
        a.useT = (0.2 + hard * 0.05) / (sim.free ? 2 : sim.st.toolSpeed);
        a.swing = 1;
        sim.request({ t: 'dig', id: a.id, x: hit.x, y: hit.y, z: hit.z, nx: hit.nx, ny: hit.ny, nz: hit.nz });
      }
    } else if (slot === 'construir' && inp.usePressed && inp.ghost) {
      const g = inp.ghost;
      a.swing = 1;
      sim.request({ t: 'build', id: a.id, piece: a.piece, mat: a.mat, rot: g.rot ?? a.rot, ax: g.ax, ay: g.ay, az: g.az });
    } else if (slot === 'besta' && inp.use && a.cd <= 0) {
      a.cd = sim.st.reload;
      const d = toAim();
      sim.request({ t: 'bolt', id: a.id, o: [eye[0] + d[0] * 0.5, eye[1] + d[1] * 0.5 - 0.1, eye[2] + d[2] * 0.5], d });
    } else if (slot === 'martelo' && inp.use && a.useT <= 0 && hit && hit.dist <= REACH + 2) {
      a.useT = 0.35 / sim.st.repairRate;
      a.swing = 1;
      sim.request({ t: 'repair', id: a.id, x: hit.px, y: hit.py, z: hit.pz });
    } else if (slot === 'bomba' && inp.usePressed && a.cd <= 0) {
      a.cd = 0.9;
      a.swing = 1;
      const d = toAim();
      d[1] += 0.25;
      const l = Math.hypot(...d);
      sim.request({ t: 'bomb', id: a.id, o: [eye[0] + d[0] * 0.6, eye[1], eye[2] + d[2] * 0.6], d: [d[0] / l, d[1] / l, d[2] / l] });
    } else if (slot === 'balde' && inp.use && a.useT <= 0 && hit && hit.dist <= 8) {
      a.useT = 0.18;
      sim.request({ t: 'pour', id: a.id, p: [hit.px + hit.nx * 0.3, hit.py + hit.ny * 0.3 + 0.2, hit.pz + hit.nz * 0.3] });
    }
  }
  function enemyInFront(a, range) {
    const fx = -Math.sin(a.yaw),
      fz = -Math.cos(a.yaw);
    let best = null,
      bd = range;
    for (const e of sim.actors) {
      if (e.type !== 'enemy' || !e.alive || e.burrow) continue;
      const dx = e.x - a.x,
        dz = e.z - a.z;
      const d = Math.hypot(dx, dz) - e.r;
      if (d > bd || Math.abs(e.y - a.y) > 2.2) continue;
      if ((dx * fx + dz * fz) / Math.max(0.01, Math.hypot(dx, dz)) < 0.45) continue;
      best = e;
      bd = d;
    }
    return best;
  }

  /* ---------------- os Ocos ---------------- */
  function stepEnemy(e, dt) {
    const def = e.def;
    if (!e.alive) {
      e.deadT -= dt;
      return;
    }
    e.swing = Math.max(0, e.swing - dt * 2.5);
    const h = sim.heart;
    // por baixo da terra
    if (e.burrow) {
      const dx = h.x - e.x,
        dz = h.z - e.z,
        d = Math.hypot(dx, dz);
      e.x += (dx / d) * def.speed * dt;
      e.z += (dz / d) * def.speed * dt;
      e.yaw = Math.atan2(-dx, -dz);
      e.y = groundBelow(world, e.x, e.z, e.y + 6) - 1.4;
      e.dustT -= dt;
      if (e.dustT <= 0) {
        e.dustT = 0.35;
        emit({ t: 'dust', x: e.x, y: e.y + 1.4, z: e.z });
      }
      if (d < 9) {
        e.burrow = false;
        const gy = groundBelow(world, e.x, e.z, e.y + 8);
        ws.blast(e.x, gy - 0.2, e.z, 1.5, 4.5, {});
        e.y = findFree(world, e.x, gy, e.z, e.r, e.h);
        e.vy = 6;
        emit({ t: 'emerge', id: e.id, x: e.x, y: gy, z: e.z });
      }
      return;
    }
    // alvo: o Coração, ou quem bateu nele, ou quem está colado
    e.aggroT -= dt;
    let target = null;
    const pl = e.aggroT > 0 ? sim.byId.get(e.aggro) : null;
    if (pl && pl.alive && Math.hypot(pl.x - e.x, pl.z - e.z) < 14) target = pl;
    let nearest = null,
      nd = 2.3 + e.r;
    for (const a of sim.actors)
      if (a.type === 'player' && a.alive && Math.abs(a.y - e.y) < 2.5) {
        const d = Math.hypot(a.x - e.x, a.z - e.z);
        if (d < nd) {
          nd = d;
          nearest = a;
        }
      }
    if (nearest) target = nearest;
    const dh = Math.hypot(h.x - e.x, h.z - e.z);
    const atHeart = dh < 1.9 + e.r && Math.abs(h.y - e.y) < 3.5;
    // à distância: bola de fogo e pedra
    if (def.ranged || def.thrower) rangedAttack(e, dt, dh);
    let dirx = 0,
      dirz = 0,
      wantUp = 0,
      next = null;
    if (atHeart) {
      dirx = (h.x - e.x) / dh;
      dirz = (h.z - e.z) / dh;
    } else if (target) {
      const d = Math.max(0.01, Math.hypot(target.x - e.x, target.z - e.z));
      dirx = (target.x - e.x) / d;
      dirz = (target.z - e.z) / d;
    } else {
      next = flow.next(e.x, e.z, def.field);
      if (!Number.isFinite(next.left) || next.stuck) {
        dirx = (h.x - e.x) / dh;
        dirz = (h.z - e.z) / dh;
      } else {
        const d = Math.max(0.01, Math.hypot(next.x - e.x, next.z - e.z));
        dirx = (next.x - e.x) / d;
        dirz = (next.z - e.z) / d;
        wantUp = next.up;
      }
    }
    // estacas: machucam e seguram
    let slow = 1;
    const fx = Math.floor(e.x * V),
      fy = Math.floor((e.y + 0.1) * V),
      fz = Math.floor(e.z * V);
    if (world.get(fx, fy, fz) === M.stakes || world.get(fx, fy + 1, fz) === M.stakes) {
      slow = 0.45;
      hurt(e, 24 * dt, null, 'stakes');
      if (rng() < 0.35 * dt) world.set(fx, world.get(fx, fy, fz) === M.stakes ? fy : fy + 1, fz, AIR);
    }
    if (e.wet > 0.4) slow *= 0.55;
    const close = atHeart || (target && Math.hypot(target.x - e.x, target.z - e.z) < 1.6 + e.r);
    const sp = close ? 0 : def.speed * slow;
    const k = Math.min(1, dt * 8);
    e.vx += (dirx * sp - e.vx) * k;
    e.vz += (dirz * sp - e.vz) * k;
    if (dirx || dirz) {
      const want = Math.atan2(-dirx, -dirz);
      let d = want - e.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      e.yaw += d * Math.min(1, dt * 8);
    }
    e.blocked = false;
    moveActor(world, e, dt);
    // emperrou: pula, sobe (escalador) ou arromba
    const moving = Math.hypot(e.vx, e.vz);
    if (!close && (e.blocked || moving < 0.4)) e.stuckT += dt;
    else e.stuckT = Math.max(0, e.stuckT - dt * 2);
    e.climbing = false;
    if (e.stuckT > 0.15 && !close) {
      if (def.climb && (wantUp > 2 || e.blocked)) {
        e.vy = def.climb;
        e.climbing = true;
      } else if (e.onGround && wantUp <= 2 && e.stuckT < 1) e.vy = 7.2;
    }
    e.atkT -= dt;
    if (e.atkT <= 0) {
      if (atHeart) {
        e.atkT = def.every;
        e.swing = 1;
        if (def.bomb) return detonate(e);
        hurtHeart(def.dmg * diff.dmg * 0.6, e);
      } else if (close && target) {
        e.atkT = def.every;
        e.swing = 1;
        if (def.bomb) return detonate(e);
        hurt(target, def.dmg * diff.dmg, e, 'claw');
      } else if (e.stuckT > (def.climb ? 2.5 : 0.7)) {
        e.atkT = def.every;
        e.swing = 1;
        if (def.bomb) return detonate(e);
        bash(e, dirx, dirz);
      }
    }
    if (e.y < -10) kill(e, null);
  }
  /**
   * O golpe numa parede: os voxels sólidos que estão de fato na frente do corpo (da altura do joelho até
   * um pouco acima da cabeça) levam a força do golpe; o mais duro acumula dano até sair.
   */
  function bash(e, dirx, dirz) {
    const reach = e.r + 0.75;
    const x = e.x + dirx * (e.r + 0.4),
      z = e.z + dirz * (e.r + 0.4);
    const y = e.y + Math.min(e.h * 0.55, 1.3);
    const sx = -dirz,
      sz = dirx;
    const cand = [];
    const seen = new Set();
    for (let f = 0.1; f <= reach; f += 0.25)
      for (let s = -(e.r + 0.15); s <= e.r + 0.15; s += 0.25)
        for (let hh = 0.3; hh <= e.h + 0.35; hh += 0.25) {
          const px = e.x + dirx * f + sx * s,
            py = e.y + hh,
            pz = e.z + dirz * f + sz * s;
          const vx = Math.floor(px * V),
            vy = Math.floor(py * V),
            vz = Math.floor(pz * V);
          const k = world.key(vx, vy, vz);
          if (seen.has(k)) continue;
          seen.add(k);
          const m = world.get(vx, vy, vz);
          if (!SOLID[m] || m === M.bedrock) continue;
          cand.push([f + Math.abs(s) * 0.5 + Math.abs(hh - e.h * 0.5) * 0.2, vx, vy, vz, m, k]);
        }
    cand.sort((p, q) => p[0] - q[0]);
    const n = e.def.chew ?? 3;
    for (let i = 0; i < Math.min(n, cand.length); i++) {
      const [, vx, vy, vz, m, k] = cand[i];
      const force = e.def.power * (0.75 + rng() * 0.35);
      if (force >= HARD[m]) ws.destruction.remove(vx, vy, vz, 'blast');
      else {
        const acc = (ws.destruction.damage.get(k) || 0) + force * 0.5;
        if (acc >= HARD[m]) ws.destruction.remove(vx, vy, vz, 'blast');
        else ws.destruction.damage.set(k, acc);
      }
    }
    ws.settleNow();
    if (e.def.boss) ws.blast(x, e.y + 2.8, z, 1.3, e.def.power, {});
    for (const t of sim.turrets) if (Math.hypot(t.x - x, t.z - z) < 1.6 && Math.abs(t.y - e.y) < 3) hurtTurret(t, e.def.dmg);
    emit({ t: 'bash', id: e.id, x, y, z, kind: e.kind });
  }
  function detonate(e) {
    const b = e.def.bomb;
    e.alive = false;
    e.hp = 0;
    e.deadT = 0.2;
    blast(e.x, e.y + 0.6, e.z, b.radius, b.power, b.dmg * diff.dmg, e, { friendly: 1 });
    emit({ t: 'kill', id: e.id, kind: e.kind, x: e.x, y: e.y + 0.6, z: e.z, crystal: 0, self: true });
  }
  function rangedAttack(e, dt, dh) {
    const def = e.def;
    e.rangedT -= dt;
    if (e.rangedT > 0) return;
    const spec = def.ranged || def.thrower;
    let tx, ty, tz;
    if (dh < spec.range) {
      tx = sim.heart.x;
      ty = sim.heart.y + 1.2;
      tz = sim.heart.z;
    } else {
      let best = null,
        bd = spec.range;
      for (const a of sim.actors)
        if (a.type === 'player' && a.alive) {
          const d = Math.hypot(a.x - e.x, a.z - e.z);
          if (d < bd) {
            bd = d;
            best = a;
          }
        }
      if (!best) {
        e.rangedT = 1;
        return;
      }
      tx = best.x;
      ty = best.y + 1;
      tz = best.z;
    }
    e.rangedT = spec.every * (0.85 + rng() * 0.3);
    e.swing = 1;
    const g = def.thrower ? 12 : 9;
    const ox = e.x,
      oy = e.y + e.h * 0.85,
      oz = e.z;
    const dist = Math.hypot(tx - ox, tz - oz);
    const T = Math.max(0.6, dist / (def.thrower ? 16 : spec.speed));
    const vel = [(tx - ox) / T, (ty - oy) / T + 0.5 * g * T, (tz - oz) / T];
    const sp = Math.hypot(...vel);
    shoot(def.thrower ? 'boulder' : 'orb', [ox, oy, oz], [vel[0] / sp, vel[1] / sp, vel[2] / sp], sp, e, { g, dmg: def.thrower ? 40 : 14 * diff.dmg, life: T + 2 });
  }

  /* ---------------- dia, noite e ondas ---------------- */
  function startNight() {
    sim.phase = 'night';
    const n = sim.night + 1;
    sim.waves = nightWaves(n, rng, { difficulty: diff.id, players: sim.players, endless: mode === 'semfim' });
    sim.waveIndex = 0;
    sim.waveT = 3;
    sim.nightLen = 0;
    emit({ t: 'night', n });
  }
  function startWave() {
    // modo livre: uma onda da força de uma noite média (ou a próxima, se já veio uma)
    const n = Math.max(2, sim.night + 1);
    const w = nightWaves(n, rng, { difficulty: diff.id, players: sim.players });
    sim.queue.push(...w[1], ...w[2]);
    sim.night++;
    emit({ t: 'wave', i: 0, n });
  }
  function stepPhase(dt) {
    if (sim.over) return;
    if (sim.phase === 'livre') return;
    if (sim.phase === 'day') {
      sim.clock -= dt;
      // o Coração se recupera de dia
      sim.heart.hp = Math.min(sim.heart.max, sim.heart.hp + sim.st.heartRegen * dt);
      if (sim.clock <= 0) startNight();
      return;
    }
    if (sim.phase === 'night') {
      sim.nightLen += dt;
      sim.waveT -= dt;
      const alive = sim.actors.some(a => a.type === 'enemy' && a.alive);
      // acabou a onda antes da hora: a próxima vem logo (com um respiro)
      if (sim.waveIndex > 0 && sim.waveIndex < 3 && !alive && !sim.queue.length && sim.waveT > 7) sim.waveT = 7;
      if (sim.waveIndex < 3 && sim.waveT <= 0) {
        sim.queue.push(...sim.waves[sim.waveIndex]);
        emit({ t: 'wave', i: sim.waveIndex, n: sim.night + 1 });
        sim.waveIndex++;
        sim.waveT = 42;
      }
      if (sim.waveIndex >= 3 && !sim.queue.length && !alive) {
        sim.phase = 'dawn';
        sim.clock = DAWN;
        sim.night++;
        const bonus = 4 + sim.night * 2;
        sim.stock.cristal += bonus;
        emit({ t: 'dawn', n: sim.night, bonus });
        if (mode === 'campanha' && sim.night >= CAMPAIGN_NIGHTS) {
          sim.over = 'won';
          emit({ t: 'won' });
        }
      }
      return;
    }
    if (sim.phase === 'dawn') {
      sim.clock -= dt;
      if (sim.clock <= 0) {
        sim.phase = 'day';
        sim.clock = mode === 'semfim' ? DAY.endless : DAY.normal;
        emit({ t: 'day', n: sim.night + 1 });
      }
    }
  }
  function stepSpawns(dt) {
    if (!sim.queue.length) return;
    sim.spawnT -= dt;
    if (sim.spawnT > 0) return;
    sim.spawnT = 0.55;
    const alive = sim.actors.filter(a => a.type === 'enemy' && a.alive).length;
    if (alive >= 70) return;
    spawnEnemy(sim.queue.shift());
  }
  /** A parte do céu: 0 = dia, 1 = noite (o jogo mistura as cores). */
  sim.darkness = () => {
    if (sim.phase === 'livre') return 0;
    if (sim.phase === 'night') return 1;
    if (sim.phase === 'dawn') return sim.clock / DAWN;
    if (sim.phase === 'day') return sim.clock < DUSK ? 1 - sim.clock / DUSK : 0;
    return 0;
  };

  /* ---------------- passo ---------------- */
  let supportT = 0;
  function step(dt) {
    sim.time += dt;
    // as mudanças do mundo: apoio das construções e o caminho dos Ocos
    const ch = world.changes;
    for (let i = 0; i < ch.length; i += 2) {
      const key = ch[i],
        old = ch[i + 1];
      const now = world.get(...world.unkey(key, xyz));
      if (BUILT(old) || BUILT(now) || SOLID[old] !== SOLID[now]) {
        if (authority) support.note(key);
        flow.noteVoxel(xyz[0], xyz[2]);
      }
      if (old === M.lamp) sim.lamps.delete(key);
      if (now === M.lamp && sim.plan.get(key) === M.lamp) sim.lamps.add(key);
    }
    ws.step(dt);
    if (authority) {
      supportT -= dt;
      if (supportT <= 0 && support.pending()) {
        supportT = 0.2;
        for (const group of support.check()) {
          if (group.voxels.length / 4 <= 2) {
            for (let i = 0; i < group.voxels.length; i += 4) hooks.shard?.(group.voxels[i], group.voxels[i + 1], group.voxels[i + 2], group.voxels[i + 3], 'fall');
            continue;
          }
          ws.debris.spawn(group);
          emit({ t: 'collapse', n: group.voxels.length / 4, x: ((group.min[0] + group.max[0]) / 2) * VOXEL, y: group.min[1] * VOXEL, z: ((group.min[2] + group.max[2]) / 2) * VOXEL });
        }
        ws.processChanges();
      }
      flow.update(dt);
      // explosões de pólvora em cadeia
      for (const p of pendingBlasts) p.t -= dt;
      for (const p of pendingBlasts.filter(q => q.t <= 0)) {
        const k = Math.min(1.8, 1 + (p.n - 1) * 0.12);
        blast(p.x, p.y, p.z, 2.1 * k, 7, 85 * k, null, { fire: 0.5, friendly: 0.6 });
      }
      for (let i = pendingBlasts.length - 1; i >= 0; i--) if (pendingBlasts[i].t <= 0) pendingBlasts.splice(i, 1);
      // pedaços caindo machucam quem está embaixo
      for (const b of ws.debris.bodies) {
        const sp = Math.hypot(...b.vel);
        if (sp < 4) continue;
        const R = Math.hypot(...b.dims) * 0.35 * VOXEL;
        for (const a of sim.actors) {
          if (!a.alive || a.burrow) continue;
          b.hitIds ||= new Set();
          if (b.hitIds.has(a.id)) continue;
          if (Math.hypot(a.x - b.pos[0], a.y + a.h * 0.5 - b.pos[1], a.z - b.pos[2]) < R + a.r) {
            b.hitIds.add(a.id);
            hurt(a, Math.min(120, sp * Math.min(60, b.mass) * 0.08), null, 'crush');
          }
        }
      }
    }
    for (const a of sim.actors) {
      if (a.type === 'player') {
        stepPlayer(a, dt);
        if (a.local) useItem(a, dt);
      } else if (authority) stepEnemy(a, dt);
    }
    if (authority) {
      regenPlayers(dt);
      stepTurrets(dt);
      stepProjectiles(dt);
      stepPhase(dt);
      stepSpawns(dt);
      sim.heart.hitT = Math.max(0, sim.heart.hitT - dt);
      // os Ocos mortos somem depois da animação
      if (sim.actors.some(a => a.type === 'enemy' && !a.alive && a.deadT <= 0)) for (const a of sim.actors.filter(x => x.type === 'enemy' && !x.alive && x.deadT <= 0)) removeActor(a);
    }
  }

  Object.assign(sim, { step, addPlayer, removeActor, spawnEnemy, hurt, hurtHeart, blast, startNight, startWave, apply });
  return sim;
}

const N6 = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1]
];
export { PIECES, BUILD_MATS, FLAM, isWater };
