/**
 * Os inimigos da história e a torreta do Engenheiro. Os soldados (Lâminas, Guardas, piratas, a Capitã
 * Rasga) usam o mesmo corpo e o mesmo cérebro dos bots; os outros têm o próprio jeito:
 *   zangão: voa por cima do alvo e atira; o pulso derruba
 *   rastejador: corre, pula obstáculos e morde
 *   espinho / torreta: fixa, gira e atira em quem estiver à vista
 *   extrator / conduto: alvos parados que soltam zangões de vez em quando
 *   o Escavador: anda, investe contra a parede (fica tonto) e cospe estilhaços; na metade, chama rastejadores
 *   a Matriarca: flutua no alto e alterna anéis de orbes, rajadas, um raio (avisado antes) e zangões
 */
import { ENEMIES, FACTION_TEAM } from '../config/enemies.js';
import { MOVE, bodyState, stepMovement } from './movement.js';
import { moveBody } from './physics.js';
import { TILE, raycast, solidAt } from './tiles.js';
import { blankInput, blankStatus, blankStats, stepSoldier, tickStatus } from './actor.js';
import { weaponState, updateWeapons, spawnShot, hurt, hostile, shoulder } from './combat.js';
import { createBrain } from './bot.js';

/** Cria um inimigo da história em (x, y = pés). opts: { dmgMult, hpMult, dormant, home, id } */
export function createEnemy(world, type, x, y, opts = {}) {
  const e = ENEMIES[type],
    hp = Math.round(e.hp * (opts.hpMult || 1));
  const a = {
    ...bodyState(x, y, { w: e.w || MOVE.width, h: e.h || MOVE.standH }),
    id: opts.id || world.newId(type),
    name: e.n,
    kind: e.kind,
    enemy: type,
    look: e.look,
    team: opts.team ?? FACTION_TEAM[e.faction],
    hp,
    maxHp: hp,
    alive: true,
    hittable: true,
    mech: !!e.mech,
    boss: !!e.boss,
    xp: e.xp,
    aim: Math.PI,
    face: -1,
    status: blankStatus(),
    attackers: new Map(),
    stats: blankStats(),
    input: blankInput(),
    anim: { run: 0, fire: 0, hurt: 0, t: Math.random() * 10 },
    dmgMult: opts.dmgMult || 1,
    spawnT: 0,
    lastHurt: -99,
    hazardCd: 0,
    envAcc: 0,
    slot: 0,
    weapons: e.weapon ? [weaponState(e.weapon)] : [],
    home: { x, y },
    onGround: true
  };
  if (e.weapon2) a.weapons.push(weaponState(e.weapon2));
  for (const ws of a.weapons) if (ws.reserve !== Infinity) ws.reserve = ws.maxReserve = 9999;
  if (e.kind === 'soldier') {
    Object.assign(a, { speed: e.speed, jump: e.jump, move: e.move, standH: a.h, equip: null, ability: null, perk: null, heavy: e.w > 24 });
    a.ai = createBrain({ difficulty: e.boss ? 'veterano' : 'soldado', profile: e.move === 'jet' ? 'jet' : 'single', sight: e.boss ? 1400 : 760, leash: e.boss ? 0 : 1100, home: { x, y }, dormant: opts.dormant ?? !e.boss });
  } else if (e.kind === 'drone') {
    a.gunY = a.h / 2;
    a.fly = true;
    a.ai = { dormant: opts.dormant ?? true, perceive: 0, target: null, side: Math.random() < 0.5 ? -1 : 1, think: droneThink };
  } else if (e.kind === 'crawler') {
    Object.assign(a, { speed: e.speed, jump: e.jump, biteCd: 0 });
    a.ai = { dormant: opts.dormant ?? true, think: crawlerThink, target: null, perceive: 0 };
  } else if (e.kind === 'turret') {
    a.fixed = true;
    // presa no teto se houver bloco logo acima do marcador
    a.ceiling = solidAt(world.map, Math.floor(x / TILE), Math.floor((y - 1) / TILE) - 1);
    if (a.ceiling) a.y = Math.floor((y - 1) / TILE) * TILE + a.h;
    a.gunY = a.ceiling ? a.h - 8 : 14;
    a.ai = { think: turretThink, target: null, perceive: 0, range: 720, turn: 2.6 };
  } else if (e.kind === 'prop') {
    a.fixed = true;
    a.target = type === 'nave_resgate'; // a nave atrai os inimigos
    a.ai = type === 'nave_resgate' ? null : { think: propThink, spawnT: 8 + Math.random() * 6, spawned: [] };
  } else if (e.kind === 'drill') {
    Object.assign(a, { fixed: true, heavy: true, speed: e.speed });
    a.ai = { think: drillThink, state: 'walk', t: 0, chargeT: 5, shardT: 3, spawnT: 8, contactCd: 0 };
  } else if (e.kind === 'core') {
    Object.assign(a, { fixed: true, fly: true, gunY: a.h / 2 });
    a.ai = { think: coreThink, pattern: 0, t: 2.5, step: 0, anchor: opts.anchor || { x, y: y - 300 }, phase: 1, beam: null };
  }
  if (type === 'rasga') a.ai.summons = [0.66, 0.33];
  return a;
}

/** A torreta do Engenheiro (a habilidade): fixa, dura `life` segundos, tiros contam para o dono. */
export function createDeployTurret(world, owner, life, hp) {
  const x = owner.x + owner.face * 26,
    a = {
      ...bodyState(x, owner.y, { w: 28, h: 30 }),
      id: world.newId('torreta'),
      name: owner.name,
      kind: 'deploy_turret',
      look: 'deploy_turret',
      owner: owner.id,
      shotOwner: owner.id,
      team: owner.team,
      paint: owner.paint,
      cls: owner.cls,
      hp,
      maxHp: hp,
      alive: true,
      hittable: true,
      mech: true,
      fixed: true,
      life,
      aim: owner.face > 0 ? 0 : Math.PI,
      face: owner.face,
      gunY: 20,
      status: blankStatus(),
      attackers: new Map(),
      stats: blankStats(),
      input: blankInput(),
      anim: { fire: 0, hurt: 0, t: 0 },
      spawnT: 0,
      lastHurt: -99,
      slot: 0,
      weapons: [weaponState('turret_gun')],
      local: owner.local,
      ai: { think: turretThink, target: null, perceive: 0, range: 760, turn: 4 }
    };
  // assenta no chão embaixo
  for (let i = 0; i < 6 && !solidAt(world.map, Math.floor(a.x / TILE), Math.floor((a.y + 1) / TILE)); i++) a.y = (Math.floor(a.y / TILE) + 1) * TILE;
  if (solidAt(world.map, Math.floor(a.x / TILE), Math.floor((a.y - 10) / TILE))) a.x = owner.x;
  return a;
}

/** O passo de um inimigo (ou torreta) controlado aqui. */
export function stepEnemy(world, a, dt) {
  a.anim.fire = Math.max(0, (a.anim.fire || 0) - dt);
  a.anim.hurt = Math.max(0, (a.anim.hurt || 0) - dt);
  a.anim.t = (a.anim.t || 0) + dt;
  if (a.kind === 'soldier') return stepSoldier(world, a, dt);
  tickStatus(world, a, dt);
  if (!a.alive) return;
  if (a.kind === 'deploy_turret') {
    a.life -= dt;
    if (a.life <= 0) {
      a.alive = false;
      world.fx.death(a);
      return;
    }
  }
  if (a.ai?.think && !(a.status.emp > 0 && a.kind !== 'core')) a.ai.think(world, a, dt);
  else a.input = blankInput();
  if (a.kind === 'crawler' || a.kind === 'drill') {
    const res = stepMovement(world.map, a, a.input, dt, { speed: a.speed * (a.status.emp > 0 ? 0.5 : 1), jump: a.jump || 600, move: 'single', crouchOk: false });
    a.hitWall = res.wall;
    if (a.bounds && (a.x < a.bounds[0] || a.x > a.bounds[1])) {
      a.x = Math.max(a.bounds[0], Math.min(a.bounds[1], a.x));
      a.vx = 0;
      a.hitWall = a.x <= a.bounds[0] ? -1 : 1;
    }
  } else if (a.kind === 'drone') {
    if (a.status.emp > 0) a.vy += 900 * dt;
    a.drop = true;
    moveBody(world.map, a, dt);
  }
  if (a.weapons.length && a.status.emp <= 0) {
    const sh = shoulder(a);
    a.aim = Math.atan2(a.input.aimY - sh.y, a.input.aimX - sh.x);
    a.face = Math.cos(a.aim) >= 0 ? 1 : -1;
    updateWeapons(world, a, dt);
  }
  if (a.y > world.map.ph + 300) a.alive = false;
}

/* ---------- alvos ---------- */
function findTarget(world, a, range, needSight = true) {
  const eye = shoulder(a);
  let best = null,
    bd = range;
  for (const o of world.actors) {
    if (!o.alive || !o.hittable || !hostile(a.team, o) || o.kind === 'deploy_turret' || (o.kind === 'prop' && !o.target)) continue;
    if (o.status?.invis > 0) continue;
    const d = Math.hypot(o.x - a.x, o.y - o.h / 2 - eye.y);
    if (d >= bd) continue;
    if (needSight && raycast(world.map, eye.x, eye.y, o.x, o.y - o.h * 0.6).hit) continue;
    bd = d;
    best = o;
  }
  return best;
}
const awake = (world, a, dist = 820) => {
  if (!a.ai.dormant) return true;
  const p = world.player();
  if (p && Math.abs(p.x - a.x) < dist && Math.abs(p.y - a.y) < 480) a.ai.dormant = false;
  return !a.ai.dormant;
};
function aimAt(a, o, lead = 0.5, speed = 800) {
  const sh = shoulder(a),
    ty = o.y - o.h * 0.55,
    t = Math.hypot(o.x - sh.x, ty - sh.y) / speed;
  a.input.aimX = o.x + (o.vx || 0) * t * lead;
  a.input.aimY = ty + (o.vy || 0) * t * lead * 0.4;
}

function droneThink(world, a, dt) {
  const ai = a.ai;
  a.input = blankInput();
  if (!awake(world, a)) {
    a.vx *= 0.9;
    a.vy = Math.sin(a.anim.t * 2) * 20;
    return;
  }
  ai.perceive -= dt;
  if (ai.perceive <= 0) {
    ai.perceive = 0.2;
    ai.target = findTarget(world, a, 820, false)?.id || null;
  }
  const o = ai.target && world.byId.get(ai.target);
  let tx = a.home.x,
    ty = a.home.y - 40 + Math.sin(a.anim.t * 1.7) * 30;
  if (o && o.alive) {
    if (Math.abs(a.x - o.x) < 60) ai.side = a.x < o.x ? -1 : 1;
    tx = o.x + ai.side * 170 + Math.sin(a.anim.t * 0.9) * 50;
    ty = o.y - 170 + Math.sin(a.anim.t * 1.6) * 30;
    if (raycast(world.map, a.x, a.y - a.h / 2, tx, ty).hit) ty -= 80;
    aimAt(a, o, 0.4, 640);
    const sh = shoulder(a);
    if (!raycast(world.map, sh.x, sh.y, o.x, o.y - o.h / 2).hit) a.input.fire = true;
  }
  const ax = (tx - a.x) * 3 - a.vx * 2.2,
    ay = (ty - a.y) * 3 - a.vy * 2.2;
  a.vx += ax * dt;
  a.vy += ay * dt;
  const sp = Math.hypot(a.vx, a.vy),
    max = ENEMIES.zangao.speed;
  if (sp > max) (a.vx *= max / sp), (a.vy *= max / sp);
}

function crawlerThink(world, a, dt) {
  const ai = a.ai;
  a.input = blankInput();
  a.biteCd = Math.max(0, a.biteCd - dt);
  if (!awake(world, a, 700)) return;
  ai.perceive -= dt;
  if (ai.perceive <= 0) {
    ai.perceive = 0.25;
    ai.target = findTarget(world, a, 900, false)?.id || null;
  }
  const o = ai.target && world.byId.get(ai.target);
  if (!o || !o.alive) return;
  const dx = o.x - a.x;
  if (Math.abs(dx) > 10) dx > 0 ? (a.input.right = true) : (a.input.left = true);
  a.face = dx >= 0 ? 1 : -1;
  if (a.onGround && (a.hitWall || (o.y < a.y - 50 && Math.abs(dx) < 220) || Math.random() < dt * 0.4)) a.input.jumpPressed = a.input.jump = true;
  // mordida
  if (a.biteCd <= 0 && Math.abs(o.x - a.x) < (o.w + a.w) / 2 && o.y > a.y - a.h - 4 && o.y - o.h < a.y) {
    a.biteCd = 0.75;
    world.sound('bite', a);
    if (world.owns(o)) {
      if (!o.fixed) (o.vx += Math.sign(dx || 1) * 260), (o.vy -= 160);
      hurt(world, o, ENEMIES.rastejador.bite * a.dmgMult, a.id, 'mordida', {});
    }
  }
}

function turretThink(world, a, dt) {
  const ai = a.ai;
  a.input = blankInput();
  ai.perceive -= dt;
  if (ai.perceive <= 0) {
    ai.perceive = 0.25;
    ai.target = findTarget(world, a, ai.range)?.id || null;
  }
  const o = ai.target && world.byId.get(ai.target);
  const sh = shoulder(a);
  let want = a.aim;
  if (o && o.alive) want = Math.atan2(o.y - o.h * 0.55 - sh.y, o.x - sh.x);
  const d = Math.atan2(Math.sin(want - a.aim), Math.cos(want - a.aim)),
    turn = ai.turn * dt;
  const aim = a.aim + Math.max(-turn, Math.min(turn, d));
  a.input.aimX = sh.x + Math.cos(aim) * 100;
  a.input.aimY = sh.y + Math.sin(aim) * 100;
  if (o && o.alive && Math.abs(d) < 0.12) a.input.fire = true;
}

function propThink(world, a, dt) {
  const ai = a.ai,
    p = world.player();
  a.input = blankInput();
  if (!p || Math.hypot(p.x - a.x, p.y - a.y) > 650) return;
  ai.spawnT -= dt;
  ai.spawned = ai.spawned.filter(id => world.byId.get(id)?.alive);
  if (ai.spawnT <= 0 && ai.spawned.length < 2) {
    ai.spawnT = 14 + Math.random() * 4;
    const d = world.spawnEnemy('zangao', a.x, a.y - a.h - 10, { dormant: false });
    if (d) ai.spawned.push(d.id);
  }
}

function drillThink(world, a, dt) {
  const ai = a.ai,
    p = world.player();
  a.input = blankInput();
  if (!ai.active) return;
  ai.contactCd = Math.max(0, ai.contactCd - dt);
  ai.t -= dt;
  const half = a.hp < a.maxHp * 0.5;
  if (!p || !p.alive) return;
  const dx = p.x - a.x;
  if (ai.state === 'walk') {
    a.speed = half ? 140 : 110;
    if (Math.abs(dx) > 30) dx > 0 ? (a.input.right = true) : (a.input.left = true);
    a.face = dx >= 0 ? 1 : -1;
    ai.chargeT -= dt;
    ai.shardT -= dt;
    ai.spawnT -= dt;
    if (ai.shardT <= 0) {
      ai.shardT = half ? 2.6 : 3.6;
      const angles = [];
      for (let i = 0; i < (half ? 7 : 5); i++) angles.push(-Math.PI / 2 + (i / ((half ? 7 : 5) - 1) - 0.5) * 1.9);
      spawnShot(world, a.id, a.team, 'b_shard', a.x, a.y - a.h + 6, angles, { dmgMult: a.dmgMult });
      world.sound('shards', a);
    }
    if (half && ai.spawnT <= 0) {
      ai.spawnT = 11;
      world.spawnEnemy('rastejador', a.x - 120, a.y, { dormant: false });
      world.spawnEnemy('rastejador', a.x + 120, a.y, { dormant: false });
    }
    if (ai.chargeT <= 0) {
      ai.state = 'windup';
      ai.t = 0.9;
      world.sound('alarm', a);
    }
  } else if (ai.state === 'windup') {
    a.face = dx >= 0 ? 1 : -1;
    if (Math.random() < dt * 30) world.fx.dust(a.x - a.face * a.w * 0.4, a.y, 400);
    if (ai.t <= 0) {
      ai.state = 'charge';
      ai.t = 2.4;
      ai.dir = a.face;
    }
  } else if (ai.state === 'charge') {
    a.speed = half ? 600 : 520;
    ai.dir > 0 ? (a.input.right = true) : (a.input.left = true);
    if (a.hitWall || ai.t <= 0) {
      ai.state = 'stun';
      ai.t = 1.6;
      ai.chargeT = half ? 4.5 : 6;
      world.events.push({ type: 'shake', x: a.x, y: a.y, amount: 14 });
      world.sound('bigBoom', a);
    }
  } else if (ai.state === 'stun') {
    if (ai.t <= 0) ai.state = 'walk';
  }
  a.stunned = ai.state === 'stun';
  // encostar machuca (menos quando está tonto)
  if (ai.state !== 'stun' && ai.contactCd <= 0)
    for (const o of world.actors) {
      if (!o.alive || !o.hittable || !hostile(a.team, o) || o.fixed) continue;
      if (Math.abs(o.x - a.x) < (o.w + a.w) / 2 && o.y > a.y - a.h && o.y - o.h < a.y) {
        ai.contactCd = 0.7;
        if (world.owns(o)) {
          o.vx += Math.sign(o.x - a.x || 1) * 520;
          o.vy = -420;
          o.onGround = false;
          hurt(world, o, (ai.state === 'charge' ? 40 : 22) * a.dmgMult, a.id, 'escavador', {});
        }
      }
    }
}

function coreThink(world, a, dt) {
  const ai = a.ai,
    p = world.player();
  a.input = blankInput();
  ai.phase = a.hp > a.maxHp * 0.66 ? 1 : a.hp > a.maxHp * 0.33 ? 2 : 3;
  const speed = 1 + (ai.phase - 1) * 0.3;
  // flutua de um lado para o outro
  const tx = ai.anchor.x + Math.sin(a.anim.t * 0.45 * speed) * 300,
    ty = ai.anchor.y + Math.sin(a.anim.t * 1.1) * 26;
  a.vx = (tx - a.x) * 2;
  a.vy = (ty - a.y) * 2;
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  if (!p || !p.alive || !ai.active) return;
  const cx = a.x,
    cy = a.y - a.h / 2;
  ai.t -= dt * speed;
  if (ai.beam) {
    const bm = ai.beam;
    bm.t -= dt;
    if (bm.stage === 'tele' && bm.t <= 0) {
      bm.stage = 'fire';
      bm.t = 0.7;
      world.sound('beam', a);
    } else if (bm.stage === 'fire') {
      for (const o of world.actors)
        if (o.alive && o.hittable && hostile(a.team, o) && world.owns(o) && segDist(o.x, o.y - o.h / 2, bm.x0, bm.y0, bm.x1, bm.y1) < 20 + o.w / 2) {
          o.beamAcc = (o.beamAcc || 0) + 50 * dt * a.dmgMult;
          if (o.beamAcc > 6) hurt(world, o, o.beamAcc, a.id, 'raio', {}), (o.beamAcc = 0);
        }
      if (bm.t <= 0) ai.beam = null;
    }
    a.beam = ai.beam;
    return;
  }
  a.beam = null;
  if (ai.t > 0) return;
  const kind = ['radial', 'aimed', 'beam', ai.phase >= 2 ? 'summon' : 'aimed'][ai.pattern % 4];
  ai.pattern++;
  if (kind === 'radial') {
    const n = 10 + ai.phase * 3,
      off = Math.random() * Math.PI;
    for (let r = 0; r < 2; r++) {
      const angles = [];
      for (let i = 0; i < n; i++) angles.push(off + r * (Math.PI / n) + (i / n) * Math.PI * 2);
      world.later(r * 0.45, () => a.alive && spawnShot(world, a.id, a.team, 'b_orb', a.x, a.y - a.h / 2, angles, { dmgMult: a.dmgMult }));
    }
    world.sound('orbs', a);
    ai.t = 3;
  } else if (kind === 'aimed') {
    for (let v = 0; v < 3; v++)
      world.later(v * 0.38, () => {
        if (!a.alive || !p.alive) return;
        const base = Math.atan2(p.y - p.h / 2 - (a.y - a.h / 2), p.x - a.x),
          angles = [-0.3, -0.15, 0, 0.15, 0.3].map(d => base + d);
        spawnShot(world, a.id, a.team, 'b_orb', a.x, a.y - a.h / 2, angles, { dmgMult: a.dmgMult });
        world.sound('orbs', a);
      });
    ai.t = 2.6;
  } else if (kind === 'beam') {
    const ang = Math.atan2(p.y - p.h / 2 - cy, p.x - cx),
      hit = raycast(world.map, cx, cy, cx + Math.cos(ang) * 2000, cy + Math.sin(ang) * 2000);
    ai.beam = { stage: 'tele', t: 1.05, x0: cx, y0: cy, x1: hit.x, y1: hit.y };
    world.sound('alarm', a);
    ai.t = 2.4;
  } else {
    for (let i = 0; i < 2 + ai.phase - 2; i++) world.spawnEnemy('zangao', a.x + (i - 0.5) * 120, a.y - 20, { dormant: false });
    world.sound('summon', a);
    ai.t = 2.2;
  }
}
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0,
    dy = y1 - y0,
    l = dx * dx + dy * dy || 1,
    t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l));
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}

/** Capitã Rasga: foguete de longe, escopeta de perto, e chama reforços em 66% e 33%. */
export function rasgaExtras(world, a) {
  const p = world.player();
  if (!p) return;
  const far = Math.hypot(p.x - a.x, p.y - a.y) > 420;
  a.input.slot = far ? 1 : 0;
  const s = a.ai.summons;
  if (s.length && a.hp < a.maxHp * s[0]) {
    s.shift();
    world.events.push({ type: 'radio', speaker: 'rasga', text: 'Rapazes, ao ataque!' });
    for (const dx of [-420, 420]) world.spawnEnemy('pirata', a.x + dx, a.y - 200, { dormant: false });
  }
}
export { FACTION_TEAM };
