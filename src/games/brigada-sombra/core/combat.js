/**
 * Tiros, projéteis, explosões e dano.
 *
 * Quem decide o dano é o "dono" de quem leva o tiro (world.owns): no jogo sozinho, tudo; no
 * multijogador, cada navegador decide o dano no próprio soldado e o anfitrião decide nos bots. Os tiros
 * de todo mundo andam em todos os navegadores (o tiro de outro jogador chega pela rede como "disparo" e
 * vira projétil aqui), então cada um vê e sente a mesma coisa.
 */
import { WEAPONS } from '../config/weapons.js';
import { raycast, TILE } from './tiles.js';

export const HEAD = 12; // px do topo da caixa que contam como cabeça

/** Estado de uma arma na mão. */
export function weaponState(id, perk = null) {
  const def = WEAPONS[id];
  const reserve = def.reserve === Infinity ? Infinity : Math.round(def.mag * def.reserve * (perk === 'bolsos' ? 1.5 : 1));
  return { id, def, mag: def.mag, reserve, maxReserve: reserve, cd: 0, reload: 0, reloadTime: def.reload, burst: 0, burstCd: 0, spin: 0 };
}
export function refill(ws) {
  ws.mag = ws.def.mag;
  ws.reserve = ws.maxReserve;
  ws.reload = 0;
  ws.burst = 0;
  ws.cd = 0;
}

/** Inimigos entre si: times diferentes. */
export const hostile = (team, a) => a.team !== team;

/** De onde sai o tiro (o ombro). */
export function shoulder(a) {
  return { x: a.x, y: a.y - (a.gunY ?? a.h * 0.7) };
}

/** Quanto de um segmento (0..1) até entrar na caixa (2 = não entra). */
export function segVsBox(x0, y0, x1, y1, l, t, r, b) {
  let tmin = 0,
    tmax = 1;
  const dx = x1 - x0,
    dy = y1 - y0;
  if (Math.abs(dx) < 1e-9) {
    if (x0 < l || x0 > r) return 2;
  } else {
    let t1 = (l - x0) / dx,
      t2 = (r - x0) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return 2;
  }
  if (Math.abs(dy) < 1e-9) {
    if (y0 < t || y0 > b) return 2;
  } else {
    let t1 = (t - y0) / dy,
      t2 = (b - y0) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return 2;
  }
  return tmin;
}

/* ---------- a arma na mão ---------- */
function startReload(world, a, ws) {
  if (ws.reload > 0 || ws.mag >= ws.def.mag || ws.reserve <= 0) return;
  ws.reload = ws.def.reload * (a.perk === 'maos' ? 0.7 : 1);
  ws.reloadTime = ws.reload;
  ws.burst = 0;
  world.sound('reload', a);
}
function finishReload(ws) {
  const need = ws.def.mag - ws.mag,
    take = Math.min(need, ws.reserve);
  ws.mag += take;
  if (ws.reserve !== Infinity) ws.reserve -= take;
  ws.reload = 0;
}

/** Gatilho, recarga, rajada, troca de arma e arremesso, a partir de a.input. */
export function updateWeapons(world, a, dt) {
  const inp = a.input;
  a.throwCd = (a.throwCd || 0) - dt;
  if (a.weapons.length > 1 && (inp.swapPressed || (inp.slot != null && inp.slot !== a.slot))) {
    const old = a.weapons[a.slot];
    old.reload = 0;
    old.burst = 0;
    a.slot = inp.slot != null ? inp.slot : 1 - a.slot;
    a.weapons[a.slot].cd = Math.max(a.weapons[a.slot].cd, 0.22);
    world.sound('swap', a);
  }
  const ws = a.weapons[a.slot];
  if (!ws) return;
  const def = ws.def,
    rateMult = a.status?.adren > 0 ? 1.35 : 1;
  ws.cd -= dt * rateMult;
  if (ws.reload > 0) {
    ws.reload -= dt;
    if (ws.reload <= 0) finishReload(ws);
  } else if (inp.reloadPressed) startReload(world, a, ws);
  if (def.spin) ws.spin = Math.max(0, Math.min(1, ws.spin + (inp.fire && ws.reload <= 0 ? dt / def.spin : -dt / (def.spin * 0.6))));
  if (ws.burst > 0) {
    ws.burstCd -= dt;
    if (ws.mag <= 0) ws.burst = 0;
    else if (ws.burstCd <= 0) {
      fireShot(world, a, ws);
      ws.burst--;
      ws.burstCd = def.burstGap;
    }
  }
  const want = def.auto ? inp.fire : inp.firePressed;
  if (want && ws.reload <= 0 && ws.cd <= 0 && ws.burst <= 0) {
    if (ws.mag <= 0) {
      if (ws.reserve > 0) startReload(world, a, ws);
      else if (a.local) world.sound('empty', a);
      ws.cd = 0.25;
    } else if (!def.spin || ws.spin > 0.25) {
      ws.cd = 1 / (def.rate * (def.spin ? 0.3 + 0.7 * ws.spin : 1));
      if (def.burst) {
        ws.burst = def.burst - 1;
        ws.burstCd = def.burstGap;
      }
      fireShot(world, a, ws);
    }
  }
  if (ws.mag <= 0 && ws.reload <= 0 && ws.reserve > 0 && ws.burst <= 0 && ws.cd <= 0.05) startReload(world, a, ws);
  if (inp.throwPressed && a.equip && a.equip.count > 0 && a.throwCd <= 0) throwEquipment(world, a);
}

/** Um disparo da arma na mão. */
function fireShot(world, a, ws) {
  const def = ws.def,
    sh = shoulder(a);
  ws.mag--;
  if (a.anim) a.anim.fire = 0.07;
  if (a.status) a.status.invis = 0; // atirar desfaz a camuflagem
  const spread = def.spread * (a.crouch ? def.crouch : 1) * (a.onGround === false ? 1.45 : Math.abs(a.vx) > 90 ? 1.2 : 1) * (a.spreadMult || 1);
  const angles = [];
  for (let i = 0; i < def.pellets; i++) {
    const even = def.pellets > 1 ? (i / (def.pellets - 1)) * 2 - 1 : 0;
    angles.push(a.aim + (def.pellets > 1 ? even * spread * 0.75 + (world.rng() * 2 - 1) * spread * 0.35 : (world.rng() * 2 - 1) * spread));
  }
  const len = def.len + 4,
    c = Math.cos(a.aim),
    s = Math.sin(a.aim);
  let mx = sh.x + c * len,
    my = sh.y + s * len;
  const wall = raycast(world.map, sh.x, sh.y, mx, my);
  if (wall.hit) {
    mx = sh.x + (wall.x - sh.x) * 0.9;
    my = sh.y + (wall.y - sh.y) * 0.9;
  }
  const sid = spawnShot(world, a.shotOwner || a.id, a.team, def.id, mx, my, angles, { dmgMult: a.dmgMult || 1 });
  world.hooks.shot?.(a, def.id, mx, my, angles, sid);
  world.sound(def.sound, a);
  world.fx.muzzle(mx, my, a.aim, def);
  if (def.kind === 'bullet' && def.slot !== 'npc') world.fx.shell(sh.x, sh.y, a.face);
  if (a.local) world.events.push({ type: 'recoil', amount: Math.min(10, 1 + def.dmg * def.pellets * 0.06) });
  if (def.kind === 'rocket' || def.pellets > 3) {
    a.vx -= c * (def.kind === 'rocket' ? 60 : 40);
    if (!a.onGround) a.vy -= s * 40;
  }
}

function throwEquipment(world, a) {
  const def = WEAPONS[a.equip.id],
    sh = shoulder(a),
    c = Math.cos(a.aim),
    s = Math.sin(a.aim);
  a.equip.count--;
  a.throwCd = 0.55;
  if (a.status) a.status.invis = 0;
  const x = sh.x + c * 10,
    y = sh.y + s * 10,
    wall = raycast(world.map, sh.x, sh.y, x, y),
    px = wall.hit ? sh.x : x,
    py = wall.hit ? sh.y : y;
  const sid = spawnShot(world, a.id, a.team, def.id, px, py, [a.aim], { vx: a.vx, vy: a.vy });
  world.hooks.shot?.(a, def.id, px, py, [a.aim], sid, { vx: a.vx, vy: a.vy });
  world.sound('throw', a);
}

/* ---------- projéteis ---------- */
/**
 * Cria os projéteis de um disparo (os do próprio navegador e os que chegam pela rede). Devolve o id do
 * disparo (o mesmo em todos os navegadores, para as minas e as explosões combinarem).
 */
export function spawnShot(world, ownerId, team, wid, x, y, angles, opts = {}) {
  const def = WEAPONS[wid],
    sid = opts.sid || `${ownerId}:${++world.shotSeq}`;
  if (!def) return sid;
  if (def.kind === 'arc') {
    arcShot(world, ownerId, team, def, x, y, angles[0], opts);
    return sid;
  }
  angles.forEach((angle, i) => {
    const speed = def.speed * (def.pellets > 1 ? 0.9 + world.rng() * 0.2 : 1);
    const p = {
      sid: i ? `${sid}.${i}` : sid,
      def,
      wid,
      owner: ownerId,
      team,
      x,
      y,
      ox: x,
      oy: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: def.kind === 'grenade' || def.kind === 'mine' ? def.fuse : def.range / def.speed,
      age: 0,
      pierce: def.pierce,
      hits: new Set(),
      dmgMult: opts.dmgMult || 1,
      size: def.size,
      remote: !!opts.remote
    };
    if (opts.vx !== undefined) {
      p.vx += opts.vx * 0.4;
      p.vy += Math.min(0, opts.vy) * 0.25;
    }
    world.projectiles.push(p);
  });
  return sid;
}

/** Arco elétrico: acerta na hora o primeiro alvo no alcance e pula para os vizinhos. */
function arcShot(world, ownerId, team, def, x, y, angle, opts) {
  const ex = x + Math.cos(angle) * def.range,
    ey = y + Math.sin(angle) * def.range,
    wall = raycast(world.map, x, y, ex, ey);
  let best = null,
    bestT = wall.t;
  for (const a of world.actors) {
    if (!a.alive || !a.hittable || a.id === ownerId || !hostile(team, a)) continue;
    const t = segVsBox(x, y, ex, ey, a.x - a.w / 2 - 8, a.y - a.h - 8, a.x + a.w / 2 + 8, a.y + 4);
    if (t < bestT) {
      bestT = t;
      best = a;
    }
  }
  const points = [[x, y]];
  if (!best) points.push([x + (ex - x) * wall.t, y + (ey - y) * wall.t]);
  const hit = [];
  for (let cur = best; cur && hit.length <= def.chain; ) {
    hit.push(cur);
    points.push([cur.x, cur.y - cur.h / 2]);
    let next = null,
      nd = 140;
    for (const a of world.actors) {
      if (!a.alive || !a.hittable || a.id === ownerId || !hostile(team, a) || hit.includes(a)) continue;
      const d = Math.hypot(a.x - cur.x, a.y - cur.y);
      if (d < nd && !raycast(world.map, cur.x, cur.y - cur.h / 2, a.x, a.y - a.h / 2).hit) {
        nd = d;
        next = a;
      }
    }
    cur = next;
  }
  hit.forEach((a, i) => {
    if (world.owns(a)) hurt(world, a, def.dmg * (opts.dmgMult || 1) * (i ? 0.7 : 1) * (def.mech && a.mech ? def.mech : 1), ownerId, def.id, {});
  });
  world.fx.arc(points, def.color);
}

const EXPLOSIVE = new Set(['rocket', 'bolt']);
function detonate(world, p, i) {
  explode(world, p.x, p.y, p.def, p.owner, p.team, p.dmgMult);
  world.projectiles.splice(i, 1);
}

/** Anda todos os projéteis um passo: paredes, alvos, quiques, grudes, minas e explosões. */
export function updateProjectiles(world, dt) {
  const list = world.projectiles,
    map = world.map;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i],
      def = p.def;
    p.age += dt;
    p.life -= dt;
    if (p.stuck) {
      if (p.stuck.actor) {
        const s = world.byId.get(p.stuck.actor);
        if (s && s.alive) {
          p.x = s.x + p.stuck.ox;
          p.y = s.y + p.stuck.oy;
        } else p.stuck = { wall: true };
      }
      if (p.life <= 0) detonate(world, p, i);
      continue;
    }
    if (def.kind === 'mine' && p.rest) {
      if (p.age > def.arm && !p.remote)
        for (const a of world.actors)
          if (a.alive && a.hittable && hostile(p.team, a) && Math.hypot(a.x - p.x, a.y - a.h / 2 - p.y) < def.trigger) {
            world.hooks.boom?.(p);
            detonate(world, p, i);
            break;
          }
      if (list[i] === p && p.life <= 0) detonate(world, p, i);
      continue;
    }
    if (p.life <= 0) {
      if (def.kind === 'grenade' || def.kind === 'mine' || def.kind === 'rocket' || def.kind === 'bolt' || (def.splash && def.kind === 'plasma')) detonate(world, p, i);
      else list.splice(i, 1);
      continue;
    }
    if (def.grav) p.vy += def.grav * dt;
    if (def.kind === 'flame') {
      const k = 1 - 1.7 * dt;
      p.vx *= k;
      p.vy = p.vy * k - 90 * dt;
      p.size += 22 * dt;
    }
    const nx = p.x + p.vx * dt,
      ny = p.y + p.vy * dt;
    /* alvos */
    let hitT = 2,
      target = null,
      shield = false;
    const touchesActors = def.kind !== 'mine' && !(def.kind === 'grenade' && !def.impact && !def.stick);
    if (touchesActors)
      for (const a of world.actors) {
        if (!a.alive || !a.hittable || a.id === p.owner || p.hits.has(a.id) || !hostile(p.team, a)) continue;
        if (a.status?.shield > 0) {
          const sx = a.x + a.face * 20,
            t = segVsBox(p.x, p.y, nx, ny, sx - 4, a.y - a.h - 12, sx + 4, a.y + 2);
          if (t < hitT) {
            hitT = t;
            target = a;
            shield = true;
          }
        }
        const pad = def.kind === 'flame' ? 6 : 0,
          t = segVsBox(p.x, p.y, nx, ny, a.x - a.w / 2 - pad, a.y - a.h - pad, a.x + a.w / 2 + pad, a.y);
        if (t < hitT) {
          hitT = t;
          target = a;
          shield = false;
        }
      }
    /* paredes */
    const wall = raycast(map, p.x, p.y, nx, ny);
    if (wall.hit && wall.t <= hitT) {
      p.x = wall.x + wall.nx * 0.5;
      p.y = wall.y + wall.ny * 0.5;
      if (def.kind === 'grenade' || def.kind === 'mine') {
        if (def.stick) {
          p.stuck = { wall: true };
          continue;
        }
        if (wall.nx) {
          p.vx = -p.vx * def.bounce;
          p.vy *= 0.8;
        }
        if (wall.ny) {
          p.vy = -p.vy * def.bounce;
          p.vx *= 0.72;
        }
        if (wall.t === 0 || (wall.ny === -1 && Math.abs(p.vy) < 90)) {
          p.vy = 0;
          p.vx = 0;
          p.rest = true;
          if (def.kind === 'grenade') p.rolling = true;
        }
        if (Math.hypot(p.vx, p.vy) > 160) world.sound('bounce', p);
        continue;
      }
      if (def.kind === 'bolt') {
        p.stuck = { wall: true };
        p.life = def.fuse;
        world.sound('stick', p);
        continue;
      }
      if (def.splash || EXPLOSIVE.has(def.kind)) {
        detonate(world, p, i);
        continue;
      }
      world.fx.impact(p.x, p.y, wall.nx, wall.ny, def.color, def.kind);
      list.splice(i, 1);
      continue;
    }
    if (target) {
      p.x += (nx - p.x) * hitT;
      p.y += (ny - p.y) * hitT;
      if (shield) {
        world.fx.impact(p.x, p.y, -target.face, 0, '#9fe6ff', 'shield');
        world.sound('shieldHit', p);
        if (def.splash || EXPLOSIVE.has(def.kind) || def.kind === 'grenade') detonate(world, p, i);
        else list.splice(i, 1);
        continue;
      }
      if (def.stick || def.kind === 'bolt') {
        p.stuck = { actor: target.id, ox: p.x - target.x, oy: p.y - target.y };
        if (def.kind === 'bolt') p.life = def.fuse;
        world.sound('stick', p);
        continue;
      }
      if (def.impact || def.kind === 'rocket' || (def.splash && def.kind === 'plasma')) {
        if (def.kind === 'plasma') directHit(world, p, target);
        detonate(world, p, i);
        continue;
      }
      directHit(world, p, target);
      if (p.pierce > 0) {
        p.pierce--;
        p.hits.add(target.id);
        continue;
      }
      list.splice(i, 1);
      continue;
    }
    p.x = nx;
    p.y = ny;
    if (p.x < -200 || p.x > map.pw + 200 || p.y > map.ph + 400 || p.y < -2000) list.splice(i, 1);
  }
}

/** O projétil acertou em cheio: dano (com tiro na cabeça), empurrão e fogo. */
function directHit(world, p, a) {
  const def = p.def,
    head = a.kind === 'soldier' && p.y < a.y - a.h + HEAD && def.head > 1;
  world.fx.hit(p.x, p.y, Math.atan2(p.vy, p.vx), a);
  if (!world.owns(a)) return;
  let dmg = def.dmg * p.dmgMult * (head ? def.head : 1);
  if (def.mech && a.mech) dmg *= def.mech;
  if (def.knock && !a.fixed) {
    const sp = Math.hypot(p.vx, p.vy) || 1,
      k = def.knock * (a.heavy ? 0.5 : 1);
    a.vx += (p.vx / sp) * k;
    a.vy += (p.vy / sp) * k * 0.6;
  }
  if (def.burn && a.status) {
    a.status.burn = def.burn[1];
    a.status.burnDps = def.burn[0];
    a.status.burnBy = p.owner;
  }
  hurt(world, a, dmg, p.owner, def.id, { head });
}

/** Explosão: dano que diminui com a distância, só com linha de visão; empurra e (pulso) desliga. */
export function explode(world, x, y, def, ownerId, team, dmgMult = 1) {
  const radius = def.splash || 60;
  world.fx.explosion(x, y, radius, def.color, def.emp);
  world.sound(radius > 100 ? 'bigBoom' : 'boom', { x, y });
  world.events.push({ type: 'shake', x, y, amount: Math.min(14, radius / 9) });
  for (const a of world.actors) {
    if (!a.alive || !a.hittable) continue;
    const self = a.id === ownerId;
    if (!self && !hostile(team, a)) continue;
    const cx = Math.max(a.x - a.w / 2, Math.min(x, a.x + a.w / 2)),
      cy = Math.max(a.y - a.h, Math.min(y, a.y)),
      d = Math.hypot(x - cx, y - cy);
    if (d > radius) continue;
    if (raycast(world.map, x, y - 2, a.x, a.y - a.h / 2).hit && raycast(world.map, x, y - 2, cx, cy).hit) continue;
    if (!world.owns(a)) continue;
    const f = 1 - (d / radius) * 0.65;
    let dmg = (def.splashDmg ?? def.dmg) * f * dmgMult;
    if (self) dmg *= 0.5;
    if (a.perk === 'colete') dmg *= 0.6;
    if (def.mech && a.mech) dmg *= def.mech;
    if (a.status?.shield > 0 && Math.sign(x - a.x) === a.face) dmg *= 0.3;
    if (def.knock && !a.fixed) {
      const dx = a.x - x,
        dy = a.y - a.h / 2 - y,
        len = Math.hypot(dx, dy) || 1,
        k = def.knock * f * (a.heavy ? 0.5 : 1);
      a.vx += (dx / len) * k;
      a.vy += (dy / len) * k - (a.onGround ? 140 : 0);
      a.onGround = false;
    }
    if (def.emp && a.status) a.status.emp = def.emp;
    if (def.burn && a.status) {
      a.status.burn = def.burn[1];
      a.status.burnDps = def.burn[0];
      a.status.burnBy = ownerId;
    }
    hurt(world, a, dmg, ownerId, def.id, { explosive: true });
  }
}

/** Explosão que veio pela rede (mina disparada no navegador do dono). */
export function remoteBoom(world, sid, x, y, wid, owner, team) {
  const i = world.projectiles.findIndex(p => p.sid === sid);
  if (i >= 0) world.projectiles.splice(i, 1);
  explode(world, x, y, WEAPONS[wid], owner, team);
}

/* ---------- dano ---------- */
/** Tira vida de quem este navegador controla. Devolve quanto tirou. */
export function hurt(world, a, amount, byId, wid, flags = {}) {
  if (!a.alive || !(amount > 0)) return 0;
  if (a.spawnT > 0 || a.status?.dash > 0 || a.god) return 0;
  amount = Math.min(amount, a.hp);
  a.hp -= amount;
  a.lastHurt = world.time;
  if (a.anim) a.anim.hurt = 0.18;
  if (byId && byId !== a.id && a.attackers) {
    const rec = a.attackers.get(byId) || { dmg: 0, t: 0 };
    rec.dmg += amount;
    rec.t = world.time;
    a.attackers.set(byId, rec);
  }
  if (a.ai?.onHurt) a.ai.onHurt(world, a, byId);
  world.events.push({ type: 'hurt', victim: a.id, by: byId, amount, wid, head: !!flags.head, x: a.x, y: a.y - a.h });
  world.hooks.hurt?.(a, amount, byId, wid, flags);
  if (a.hp <= 0.001) kill(world, a, byId, wid, flags);
  return amount;
}

/** Morte: quem matou, com o quê, efeitos e as regras do modo (placar, renascer, missão). */
export function kill(world, a, byId, wid, flags = {}) {
  if (!a.alive) return;
  a.alive = false;
  a.hp = 0;
  a.deadT = 0;
  if (a.status) for (const k of Object.keys(a.status)) if (typeof a.status[k] === 'number') a.status[k] = 0;
  world.fx.death(a);
  world.sound(a.kind === 'soldier' ? 'death' : a.boss ? 'bigBoom' : 'boom', a);
  world.events.push({ type: 'kill', victim: a.id, by: byId, wid, head: !!flags.head });
  world.rules?.onKill?.(world, a, byId, wid, flags);
  world.hooks.kill?.(a, byId, wid, flags);
}

export { TILE };
