/**
 * O cérebro dos bots (e dos soldados inimigos da história): enxerga quem está à vista, escolhe um alvo,
 * anda pelo grafo de navegação (andar, cair, descer da plataforma, pular), mira com um pouco de erro e
 * atraso conforme a dificuldade, atira, recarrega, joga granada, usa a habilidade e busca vida quando
 * está mal. Preenche a.input a cada passo, igual ao teclado faria para o jogador.
 */
import { DIFFICULTY } from '../config/enemies.js';
import { WEAPONS } from '../config/weapons.js';
import { raycast, TILE } from './tiles.js';
import { findPath, nodeAt, jumpControl, PROFILES, profileOf } from './nav.js';
import { CLASSES } from '../config/classes.js';
import { blankInput } from './actor.js';
import { shoulder, hostile } from './combat.js';
import { GRAVITY } from './physics.js';

const SIGHT = 900;

/** Faixa de distância boa para a arma (perto, longe…). */
function engageBand(def) {
  if (def.kind === 'arc' || def.kind === 'flame') return [0, Math.min(def.range - 40, 220)];
  if (def.pellets > 1 && def.kind !== 'rocket') return [0, 240];
  if (def.kind === 'rocket' || def.kind === 'grenade') return [200, 650];
  if (def.range >= 1800) return [260, 1100];
  return [100, 560];
}

/**
 * opts: { difficulty ('recruta'…'elite'), profile ('single'|'double'|'jet'), sight, leash (história:
 * não se afasta mais que isso de casa), home: {x, y}, dormant (história: espera o jogador chegar perto) }
 */
export function createBrain(opts = {}) {
  const diff = DIFFICULTY[opts.difficulty || 'soldado'];
  const b = {
    diff,
    profile: opts.profile || 'single',
    sight: opts.sight || SIGHT,
    leash: opts.leash || 0,
    home: opts.home || null,
    dormant: !!opts.dormant,
    target: null,
    seen: false,
    lastSeen: null,
    react: 0,
    perceive: 0,
    path: [],
    pi: 0,
    goal: -1,
    replan: 0,
    jump: null,
    strafe: 1,
    strafeT: 0,
    aim: 0,
    wobble: Math.random() * 10,
    stuckT: 0,
    lastPos: { x: 0, y: 0 },
    grenadeCd: 3,
    pickGoal: null,
    think,
    onHurt(world, a, byId) {
      b.dormant = false;
      const by = byId && world.byId.get(byId);
      if (by && by.alive && hostile(a.team, by) && (!b.target || !b.seen)) {
        b.target = by.id;
        b.lastSeen = { x: by.x, y: by.y, t: world.time };
      }
    }
  };
  return b;
}

/** Inimigos que o bot enxerga agora. */
function visibleEnemies(world, a, b) {
  const eye = shoulder(a),
    out = [];
  for (const o of world.actors) {
    if (!o.alive || !o.hittable || o === a || !hostile(a.team, o) || o.kind === 'deploy_mine') continue;
    if (o.kind === 'prop' && !o.target) continue;
    const dx = o.x - a.x,
      dy = o.y - o.h / 2 - eye.y,
      d = Math.hypot(dx, dy);
    if (d > b.sight) continue;
    if (o.status?.invis > 0 && d > 110) continue;
    if (raycast(world.map, eye.x, eye.y, o.x, o.y - o.h * 0.7).hit && raycast(world.map, eye.x, eye.y, o.x, o.y - o.h * 0.25).hit) continue;
    out.push({ o, d });
  }
  return out.sort((p, q) => p.d - q.d);
}

/** A mira para acertar um alvo em movimento (e com gravidade, para pregos e virotes). */
function leadAim(a, o, def, diff) {
  const sh = shoulder(a),
    tx = o.x,
    ty = o.y - o.h * (o.kind === 'soldier' ? 0.7 : 0.5),
    speed = def.speed || 3000,
    d = Math.hypot(tx - sh.x, ty - sh.y),
    t = d / speed,
    lead = diff === DIFFICULTY.recruta ? 0.3 : diff === DIFFICULTY.soldado ? 0.6 : 0.85;
  let px = tx + (o.vx || 0) * t * lead,
    py = ty + (o.vy || 0) * t * lead * 0.5;
  if (def.grav) py -= 0.5 * def.grav * t * t;
  return Math.atan2(py - sh.y, px - sh.x);
}

/** Ângulo de arremesso para uma granada cair em (dx, dy) (y para baixo); null se não alcança. */
function lobAngle(dx, dy, v, g) {
  const up = -dy,
    x = Math.abs(dx),
    v2 = v * v,
    disc = v2 * v2 - g * (g * x * x + 2 * up * v2);
  if (disc < 0 || x < 1) return null;
  const angle = Math.atan((v2 - Math.sqrt(disc)) / (g * x));
  return dx >= 0 ? -angle : Math.PI + angle;
}

const angleDiff = (p, q) => Math.atan2(Math.sin(p - q), Math.cos(p - q));

function think(world, a, dt) {
  const b = a.ai,
    inp = blankInput(),
    nav = world.nav(b.profile),
    ws = a.weapons[a.slot],
    def = ws?.def;
  inp.aimX = a.x + Math.cos(b.aim) * 200;
  inp.aimY = a.y - a.h * 0.7 + Math.sin(b.aim) * 200;
  a.input = inp;

  /* dormindo (história): acorda com o jogador perto */
  if (b.dormant) {
    const p = world.player();
    if (!p || Math.abs(p.x - a.x) > 760 || Math.abs(p.y - a.y) > 420) return;
    b.dormant = false;
  }

  /* percepção a cada 0,12 s */
  b.perceive -= dt;
  if (b.perceive <= 0) {
    b.perceive = 0.12;
    const seen = visibleEnemies(world, a, b);
    const current = seen.find(s => s.o.id === b.target);
    const pick = current && (!seen[0] || current.d < seen[0].d * 1.6) ? current : seen[0];
    if (pick) {
      if (!b.seen || pick.o.id !== b.target) b.react = b.diff.reaction * (0.7 + Math.random() * 0.6);
      b.target = pick.o.id;
      b.seen = true;
      b.lastSeen = { x: pick.o.x, y: pick.o.y, t: world.time };
    } else b.seen = false;
  }
  const target = b.target && world.byId.get(b.target);
  if (target && !target.alive) {
    b.target = null;
    b.seen = false;
  }
  b.react -= dt;

  /* para onde ir */
  const myNode = a.onGround ? nodeAt(nav, a.x, a.y) : -1;
  const dist = target ? Math.hypot(target.x - a.x, target.y - a.y) : Infinity;
  const band = def ? engageBand(def) : [100, 500];
  let goal = null,
    strafe = false;
  if (target && b.seen) {
    if (dist > band[1] || (a.kind === 'soldier' && def?.kind === 'arc' && dist > band[1] * 0.8)) goal = target;
    else strafe = true;
  } else if (b.lastSeen && world.time - b.lastSeen.t < 5) goal = b.lastSeen;
  if (!goal && !strafe) {
    if (a.hp < a.maxHp * 0.45 && world.healthPickups) goal = nearest(world.healthPickups(), a);
    if (!goal) goal = b.leash ? b.home : roamGoal(world, a, b);
  }
  if (b.leash && goal && b.home && Math.hypot(goal.x - b.home.x, goal.y - b.home.y) > b.leash) goal = b.home;

  if (strafe) {
    b.jump = null;
    strafeMove(world, a, b, nav, inp, target, dist, band, dt);
  }
  else if (goal) {
    const gNode = nodeAt(nav, goal.x, goal.y);
    b.replan -= dt;
    if ((gNode !== b.goal || b.replan <= 0) && !b.jump && myNode >= 0) {
      b.goal = gNode;
      b.replan = 0.8;
      b.path = findPath(nav, myNode, gNode);
      b.pi = 0;
    }
    followPath(world, a, b, nav, inp, myNode);
  }

  /* preso no mesmo lugar? pula e replaneja */
  b.stuckT += dt;
  if (Math.hypot(a.x - b.lastPos.x, a.y - b.lastPos.y) > 24) {
    b.stuckT = 0;
    b.lastPos = { x: a.x, y: a.y };
  } else if (b.stuckT > 1.4 && (goal || strafe)) {
    b.stuckT = 0;
    b.replan = 0;
    b.jump = null;
    inp.jumpPressed = inp.jump = true;
    b.strafe = -b.strafe;
  }

  /* mira e tiro */
  if (target && b.seen && def) {
    const want = leadAim(a, target, def, b.diff),
      t = world.time;
    const noise = b.diff.aimErr * (Math.sin(t * 2.3 + b.wobble) * 0.7 + Math.sin(t * 5.1 + b.wobble * 2) * 0.3);
    const d = angleDiff(want + noise, b.aim),
      turn = b.diff.turn * dt * (1 + Math.min(2, Math.abs(d)));
    b.aim += Math.max(-turn, Math.min(turn, d));
    const close = Math.abs(angleDiff(want, b.aim)) < 0.1 + 40 / Math.max(80, dist);
    const inRange = dist < (def.range || 600) * 0.95;
    if (b.react <= 0 && close && inRange) {
      if (def.auto) inp.fire = true;
      else inp.firePressed = ws.cd <= 0;
      if (def.spin) inp.fire = true;
    }
    // granada
    b.grenadeCd -= dt;
    if (a.equip && a.equip.count > 0 && b.grenadeCd <= 0 && dist > 160 && dist < 620) {
      b.grenadeCd = 2 + Math.random() * 4;
      if (Math.random() < b.diff.grenade) {
        const g = WEAPONS[a.equip.id],
          sh = shoulder(a),
          ang = lobAngle(target.x - sh.x, target.y - 20 - sh.y, g.speed, g.grav || GRAVITY);
        if (ang !== null) {
          b.aim = ang;
          inp.throwPressed = true;
        }
      }
    }
    useClassAbility(world, a, b, inp, target, dist);
  } else {
    // sem alvo: olha para onde anda (devagar)
    const facing = inp.right ? 0 : inp.left ? Math.PI : b.aim;
    b.aim += angleDiff(facing, b.aim) * Math.min(1, dt * 3);
  }
  inp.aimX = a.x + Math.cos(b.aim) * 300;
  inp.aimY = a.y - a.h * 0.7 + Math.sin(b.aim) * 300;

  /* recarga e troca de arma */
  if (ws) {
    if (ws.mag === 0 && ws.reserve === 0 && a.weapons[1 - a.slot]) inp.swapPressed = true;
    else if (ws.reload <= 0 && ws.mag < ws.def.mag && (!b.seen || ws.mag === 0) && (ws.mag < ws.def.mag * 0.5 || !b.seen)) inp.reloadPressed = true;
    if (a.slot === 1 && ws.mag === 0 && a.weapons[0] && (a.weapons[0].mag > 0 || a.weapons[0].reserve > 0)) inp.swapPressed = true;
  }
}

function nearest(list, a) {
  let best = null,
    bd = Infinity;
  for (const p of list) {
    const d = Math.hypot(p.x - a.x, p.y - a.y);
    if (d < bd) (bd = d), (best = p);
  }
  return best;
}

/** Sem ninguém à vista: vai atrás do inimigo mais perto (ou de um ponto qualquer do mapa). */
function roamGoal(world, a, b) {
  let best = null,
    bd = Infinity;
  for (const o of world.actors) {
    if (!o.alive || !o.hittable || !hostile(a.team, o) || o.kind === 'prop') continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d < bd) (bd = d), (best = o);
  }
  if (best) return best;
  if (!b.pickGoal || Math.hypot(b.pickGoal.x - a.x, b.pickGoal.y - a.y) < 40) {
    const n = world.nav(b.profile).nodes;
    b.pickGoal = n[Math.floor(Math.random() * n.length)];
  }
  return b.pickGoal;
}

/** Segue o caminho: anda até o próximo nó; nos pulos, para no ponto de saída e usa o controle de pulo. */
function followPath(world, a, b, nav, inp, myNode) {
  const profile = PROFILES[b.profile];
  if (b.jump) {
    const j = b.jump,
      ctl = jumpControl(a, j.tx, j.tyFeet, profile, j.state);
    Object.assign(inp, { left: ctl.left, right: ctl.right, jump: ctl.jump, jumpPressed: ctl.jumpPressed });
    if ((a.onGround && j.state.t > 0.08) || j.state.t > 3) {
      b.jump = null;
      const here = nodeAt(nav, a.x, a.y);
      const k = b.path.findIndex((s, i) => i > b.pi && s.node === here);
      if (k >= 0) b.pi = k;
      else b.replan = 0;
    }
    return;
  }
  if (!b.path.length || b.pi >= b.path.length - 1) return;
  if (myNode >= 0) {
    const k = b.path.findIndex((s, i) => i > b.pi && s.node === myNode);
    if (k >= 0) b.pi = k;
    if (b.pi >= b.path.length - 1) return;
  }
  const cur = nav.nodes[b.path[b.pi].node],
    nextStep = b.path[b.pi + 1],
    next = nav.nodes[nextStep.node],
    e = nextStep.edge;
  const steer = (x, tol = 4) => {
    const dx = x - a.x;
    if (Math.abs(dx) > tol) (dx > 0 ? (inp.right = true) : (inp.left = true));
  };
  if (!a.onGround) {
    steer(next.x);
    if (b.profile === 'jet' && a.y > next.y + 4 && a.vy > 0) inp.jump = true;
    return;
  }
  if (myNode >= 0 && myNode !== cur.id && myNode !== next.id) {
    b.replan = 0;
    steer(next.x);
    return;
  }
  if (e.type === 'walk' || e.type === 'fall') steer(next.x, 2);
  else if (e.type === 'drop') {
    if (Math.abs(a.x - cur.x) > 6) steer(cur.x);
    else {
      inp.down = true;
      inp.jumpPressed = true;
    }
  } else if (e.type === 'jump') {
    if (Math.abs(a.x - cur.x) > 6 || Math.abs(a.vx) > 70) {
      const dx = cur.x - a.x;
      if (Math.abs(dx) > 6) steer(cur.x);
      return;
    }
    b.jump = { tx: next.x, tyFeet: next.y, to: next.id, state: { strategy: e.jump.strategy, double: e.jump.double, t: 0, startY: a.y, usedDouble: false } };
    const ctl = jumpControl(a, next.x, next.y, profile, b.jump.state);
    Object.assign(inp, { left: ctl.left, right: ctl.right, jump: ctl.jump, jumpPressed: ctl.jumpPressed });
  }
}

/** Trocando tiro: anda de um lado para o outro (sem cair de beirada), às vezes pula. */
function strafeMove(world, a, b, nav, inp, target, dist, band, dt) {
  b.strafeT -= dt;
  if (b.strafeT <= 0) {
    b.strafeT = 0.4 + Math.random() * 0.9;
    b.strafe = Math.random() < 0.5 ? -1 : 1;
    if (dist < band[0]) b.strafe = target.x > a.x ? -1 : 1; // perto demais: recua
  }
  const cx = Math.floor(a.x / TILE) + b.strafe,
    cy = Math.floor((a.y - 1) / TILE);
  let safe = false;
  for (let y = cy; y < cy + 4; y++) if (nav.at(cx, y) >= 0) safe = true;
  if (!safe && a.onGround) b.strafe = -b.strafe;
  if (b.strafe > 0) inp.right = true;
  else inp.left = true;
  if (a.onGround && Math.random() < dt * 0.6) inp.jumpPressed = inp.jump = true;
  if (a.move === 'jet' && !a.onGround && a.vy > 0 && Math.random() < 0.6) inp.jump = true;
  // atirador: agacha para mirar melhor
  if (a.cls === 'atirador' && b.react <= 0 && dist > 300 && Math.random() < 0.9) inp.down = true;
}

function useClassAbility(world, a, b, inp, target, dist) {
  if (!a.ability || a.ability.cd > 0) return;
  const id = a.ability.id,
    r = Math.random();
  if (id === 'adrenalina' && dist < 500 && r < 0.02) inp.abilityPressed = true;
  else if (id === 'escudo' && world.time - a.lastHurt < 0.4 && r < 0.2) inp.abilityPressed = true;
  else if (id === 'torreta' && dist < 600 && a.onGround && r < 0.02) inp.abilityPressed = true;
  else if (id === 'camuflagem' && a.hp < a.maxHp * 0.4 && r < 0.05) inp.abilityPressed = true;
  else if (id === 'impulso' && a.hp < a.maxHp * 0.35 && r < 0.05) {
    b.aim = target.x > a.x ? Math.PI * 1.15 : -Math.PI * 0.15; // foge para o outro lado
    inp.abilityPressed = true;
  }
}

/** O jeito de se mover de uma classe ou de um inimigo. */
export const brainProfile = a => (a.kind === 'soldier' && CLASSES[a.cls] ? profileOf(CLASSES[a.cls]) : a.move === 'jet' ? 'jet' : a.move === 'double' ? 'double' : 'single');
