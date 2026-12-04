/**
 * A batalha: o mar com as ilhas (voxels destrutíveis), os navios, as balas (balística de verdade, com a
 * velocidade do navio somada), os fortes costeiros, o vento, as colisões (com a terra e entre navios), a
 * abordagem e o objetivo. Sem desenho: os testes rodam isto no Node.
 *
 * Quem manda (o anfitrião, ou o jogo sozinho) roda tudo; no multijogador, quem entra só desenha o que
 * chega e manda os comandos do próprio navio (net/battle.js).
 */
import { createDestruction } from '../../../shared/voxel/destruction.js';
import { SOLID, VOXEL, M } from '../../../shared/voxel/materials.js';
import { createShip, stepShip, hitShip, magazineBlast, toLocal, toWorld, shipStatus, angleDiff, checkMasts } from './ship.js';
import { think } from './ai.js';
import { SEA, SEA_Y, waveHeight } from '../world/sea.js';
import { shipById, shotById, difficultyById } from '../config/ships.js';

const V = 1 / VOXEL;
const G = 9.8;

export function createBattle(opts) {
  const { world, info } = opts.sea;
  const rng = opts.rng || Math.random;
  const events = [];
  const emit = e => events.push(e);
  const authority = opts.authority !== false;
  const isle = createDestruction(world, { onRemoved: (x, y, z, m, cause) => opts.hooks?.shard?.(x, y, z, m, cause) });
  const b = {
    world,
    info,
    ships: [],
    projectiles: [],
    forts: info.forts.map(f => ({ ...f, cannons: f.cannons.map(c => ({ ...c, alive: true })) })),
    wind: [opts.windDir ?? rng() * Math.PI * 2, opts.windStr ?? 0.8],
    amp: opts.amp ?? 1,
    time: 0,
    events,
    diff: difficultyById(opts.difficulty),
    center: info.center,
    authority,
    over: null,
    nextProj: 1,
    sunk: { 0: 0, 1: 0 },
    boardings: []
  };
  b.status = s => shipStatus(s);
  b.seaY = SEA_Y;

  /** Terra (voxel sólido de ilha) na linha d'água nesse ponto? */
  b.landAt = (x, z) => {
    const vx = Math.floor(x * V),
      vz = Math.floor(z * V);
    return SOLID[world.get(vx, SEA, vz)] === 1 || SOLID[world.get(vx, SEA - 1, vz)] === 1;
  };
  b.outside = (x, z, margin = 0) => x < margin || z < margin || x > info.size - margin || z > info.size - margin;

  b.addShip = (clsId, o = {}) => {
    const s = createShip(shipById(clsId), { ...o, reloadMul: o.team === 1 ? b.diff.reload : 1, hullMul: o.team === 1 ? b.diff.hull : 1 });
    s.y = SEA_Y;
    b.ships.push(s);
    return s;
  };

  /**
   * Bordada: os canhões do bordo `side` (-1 bombordo, 1 boreste) que estão inteiros atiram em direção ao
   * ponto `aim` (metros), cada um girando até 30° e com a elevação para cair lá. Saem um depois do outro.
   */
  b.fire = (s, side, aim, shotId = 'bala') => {
    if (!s.alive || s.sinking || s.reload[String(side)] > 0) return 0;
    const shot = shotById(shotId);
    const speed = shot.speed * s.shotSpeed;
    let n = 0;
    const out = [0, 0, 0];
    const guns = s.info.cannons.filter(c => c.side === side);
    guns.forEach((c, i) => {
      if (c.dead) return; // canhão destruído
      toWorld(s, c.x + side * 1.6, c.y, c.z, out);
      const o = [out[0], out[1], out[2]];
      // direção: a normal do bordo, girada até 30° para o alvo
      const nx = Math.cos(s.yaw) * side,
        nz = -Math.sin(s.yaw) * side;
      let dx = aim[0] - o[0],
        dz = aim[2] - o[2];
      let dist = Math.hypot(dx, dz) || 1;
      dx /= dist;
      dz /= dist;
      const cos = dx * nx + dz * nz;
      if (cos < Math.cos(0.52)) {
        // fora do arco: atira o mais perto possível
        const cross = nx * dz - nz * dx;
        const a = 0.52 * Math.sign(cross || 1);
        dx = nx * Math.cos(a) - nz * Math.sin(a);
        dz = nx * Math.sin(a) + nz * Math.cos(a);
        dist = Math.min(dist, 160);
      }
      // elevação para cair a `dist` (arco baixo), limitada
      const dy = aim[1] - o[1];
      let ang = 0.5 * Math.asin(Math.max(-1, Math.min(1, (G * dist) / (speed * speed)))) + Math.atan2(dy, dist) * 0.5;
      ang = Math.max(-0.08, Math.min(shot.short ? 0.12 : 0.3, ang));
      const spread = 0.012 + (shot.short ? 0.05 : 0);
      const yaw = Math.atan2(dx, dz) + (rng() - 0.5) * spread;
      const el = ang + (rng() - 0.5) * spread * 0.6;
      const vel = [Math.sin(yaw) * Math.cos(el) * speed - Math.sin(s.yaw) * s.speed, Math.sin(el) * speed, Math.cos(yaw) * Math.cos(el) * speed - Math.cos(s.yaw) * s.speed];
      b.projectiles.push({ id: b.nextProj++, type: 'ball', shot: shot.id, color: shot.color, pos: o, vel, owner: s.id, team: s.team, delay: i * 0.07 + rng() * 0.05, life: shot.short ? 2.2 : 6, size: shotId === 'metralha' ? 0.1 : 0.16, spell: shot.fire ? { fire: true } : null });
      n++;
    });
    if (n) {
      s.reload[String(side)] = s.reloadTime;
      emit({ t: 'broadside', id: s.id, side, n, shot: shotId });
    }
    return n;
  };

  /** Abordagem: o navio s tenta abordar o alvo (precisa estar colado e quase parado em relação a ele). */
  b.board = s => {
    if (!s.alive || s.sinking) return 'nada';
    let target = null,
      bd = 16;
    for (const o of b.ships) {
      if (o === s || !o.alive || o.sinking || o.team === s.team) continue;
      const d = Math.hypot(o.x - s.x, o.z - s.z) - (o.info.B + s.info.B) * 0.25;
      if (d < bd) {
        bd = d;
        target = o;
      }
    }
    if (!target) return 'longe';
    const rel = Math.hypot(-Math.sin(s.yaw) * s.speed + Math.sin(target.yaw) * target.speed, -Math.cos(s.yaw) * s.speed + Math.cos(target.yaw) * target.speed);
    if (rel > 3.5) return 'rapido';
    if (b.boardings.some(x => x.a === s || x.d === target)) return 'ja';
    b.boardings.push({ a: s, d: target, t: 4 });
    emit({ t: 'boarding', a: s.id, d: target.id });
    return 'ok';
  };
  function resolveBoarding(x) {
    const { a, d } = x;
    if (!a.alive || !d.alive) return;
    const pa = a.crew * (0.8 + rng() * 0.5) * (a.player != null ? 1.15 : 1),
      pd = d.struck ? 0 : d.crew * (0.8 + rng() * 0.5) * 1.1;
    if (pa > pd) {
      const left = Math.max(4, Math.round(a.crew - d.crew * 0.6));
      const prize = Math.round(left * 0.35);
      a.crew = left - prize;
      d.crew = prize;
      d.crew0 = Math.max(d.crew0 * 0.5, prize);
      d.team = a.team;
      d.ai = { follow: a.id, order: 'follow', slot: b.ships.filter(o => o.team === a.team && o.ai?.follow === a.id).length + 1 };
      d.player = null;
      d.captured = true;
      d.struck = false;
      d.fire.burning.clear();
      emit({ t: 'captured', a: a.id, d: d.id, team: a.team });
    } else {
      a.crew = Math.max(2, Math.round(a.crew - d.crew * 0.5));
      d.crew = Math.max(2, Math.round(d.crew * 0.7));
      emit({ t: 'repelled', a: a.id, d: d.id });
    }
  }

  /* ---------------- passo ---------------- */
  const loc = [0, 0, 0];
  function step(dt) {
    b.time += dt;
    // o vento muda devagar
    b.wind[0] += Math.sin(b.time * 0.013) * 0.004 * dt;
    const env = { wind: b.wind, amp: b.amp, time: b.time, seaY: SEA_Y };
    if (!authority) return;
    for (const s of b.ships) {
      // quase sem tripulação: arria a bandeira (rende-se) e fica à deriva, esperando ser abordado
      if (s.alive && !s.sinking && !s.struck && s.crew < Math.max(3, s.crew0 * 0.08)) {
        s.struck = true;
        s.ai = null;
        s.sail = 0;
        s.rudder = 0;
        emit({ t: 'struck', id: s.id, team: s.team });
      }
      if (s.ai && s.alive && !s.sinking && !s.struck) think(s, b, dt);
      stepShip(s, dt, env);
      // o que aconteceu a bordo
      for (const e of s.events) {
        if (e[0] === 'shard') emit({ t: 'shard', id: s.id, v: [e[1], e[2], e[3]], m: e[4] });
        else if (e[0] === 'magazine' && !s.blown) {
          s.blown = true;
          magazineBlast(s, e[1], e[2], e[3]);
          const p = toWorld(s, e[1], e[2], e[3]);
          emit({ t: 'magazine', id: s.id, x: p[0], y: p[1], z: p[2] });
        } else if (e[0] === 'mast') emit({ t: 'mast', id: s.id, mast: e[1], at: e[2], fell: e[3] });
        else if (e[0] === 'sinking') emit({ t: 'sinking', id: s.id, team: s.team });
        else if (e[0] === 'sunk') {
          b.sunk[s.team] = (b.sunk[s.team] || 0) + 1;
          emit({ t: 'sunk', id: s.id, team: s.team });
        } else if (e[0] === 'repair') emit({ t: 'repair', id: s.id });
      }
      s.events.length = 0;
    }
    collisions(dt);
    stepForts(dt);
    stepProjectiles(dt);
    for (const x of b.boardings) x.t -= dt;
    for (const x of b.boardings.filter(q => q.t <= 0)) resolveBoarding(x);
    b.boardings = b.boardings.filter(q => q.t > 0);
    // navios afundados somem da lista (o desenho já recebeu o aviso)
    if (b.ships.some(s => !s.alive)) b.ships = b.ships.filter(s => s.alive);
  }

  function collisions(dt) {
    // com a terra: a proa e os bordos na linha d'água
    for (const s of b.ships) {
      if (!s.alive || s.sinking) continue;
      const half = s.info.L * VOXEL * 0.5,
        bh = s.info.B * VOXEL * 0.4;
      const fx = -Math.sin(s.yaw),
        fz = -Math.cos(s.yaw);
      for (const [f, side] of [[half, 0], [half * 0.5, bh], [half * 0.5, -bh], [-half * 0.8, 0]]) {
        const px = s.x + fx * f + fz * side,
          pz = s.z + fz * f - fx * side;
        if (!b.landAt(px, pz) && !b.outside(px, pz, -20)) continue;
        // encalhou: para e volta um pouco; a pancada estraga o casco
        const hit = Math.abs(s.speed);
        s.speed = -Math.sign(f) * Math.min(1.2, hit * 0.3);
        s.x -= fx * Math.sign(f) * 0.6;
        s.z -= fz * Math.sign(f) * 0.6;
        if (hit > 2.5 && b.time - (s.groundT || 0) > 1) {
          s.groundT = b.time;
          toLocal(s, px, SEA_Y - 0.2, pz, loc);
          hitShip(s, Math.round(loc[0]), Math.round(loc[1]), Math.round(loc[2]), { hull: hit * 0.9, rig: 0, crew: 1, radius: 1 }, 1);
          emit({ t: 'aground', id: s.id, x: px, z: pz });
        }
        break;
      }
    }
    // entre navios: duas cápsulas ao longo do comprimento
    for (let i = 0; i < b.ships.length; i++)
      for (let j = i + 1; j < b.ships.length; j++) {
        const a = b.ships[i],
          c = b.ships[j];
        if (!a.alive || !c.alive || a.sinking || c.sinking) continue;
        const ra = a.info.B * VOXEL * 0.42,
          rc = c.info.B * VOXEL * 0.42;
        const la = a.info.L * VOXEL * 0.45,
          lc = c.info.L * VOXEL * 0.45;
        if (Math.hypot(a.x - c.x, a.z - c.z) > la + lc + ra + rc) continue;
        const pa = closest(a, la, c, lc);
        const d = Math.hypot(pa.dx, pa.dz);
        const min = ra + rc;
        if (d >= min || d === 0) continue;
        const nx = pa.dx / d,
          nz = pa.dz / d;
        const push = (min - d) * 0.5;
        const ma = a.info.solidCount,
          mc = c.info.solidCount;
        a.x -= nx * push * (mc / (ma + mc)) * 2;
        a.z -= nz * push * (mc / (ma + mc)) * 2;
        c.x += nx * push * (ma / (ma + mc)) * 2;
        c.z += nz * push * (ma / (ma + mc)) * 2;
        const rv = Math.hypot(-Math.sin(a.yaw) * a.speed + Math.sin(c.yaw) * c.speed, -Math.cos(a.yaw) * a.speed + Math.cos(c.yaw) * c.speed);
        if (rv > 3 && b.time - (a.rammed || 0) > 1.2) {
          a.rammed = c.rammed = b.time;
          for (const [s, o, sign] of [[a, c, 1], [c, a, -1]]) {
            toLocal(s, pa.x + nx * sign * 0.5, SEA_Y + 0.6, pa.z + nz * sign * 0.5, loc);
            hitShip(s, Math.round(loc[0]), Math.round(loc[1]), Math.round(loc[2]), { hull: rv * 0.8 * (o.info.solidCount / s.info.solidCount) ** 0.5, rig: 0, crew: 2, radius: 1.4 }, 1);
          }
          emit({ t: 'ram', a: a.id, c: c.id, x: pa.x, z: pa.z, v: rv });
        }
        a.speed *= 1 - dt * 2;
        c.speed *= 1 - dt * 2;
      }
  }
  /** O ponto mais perto entre as linhas de centro de dois navios. */
  function closest(a, la, c, lc) {
    let best = null;
    for (let i = 0; i <= 6; i++) {
      const ta = -la + (2 * la * i) / 6;
      const ax = a.x - Math.sin(a.yaw) * ta,
        az = a.z - Math.cos(a.yaw) * ta;
      // projeção na linha de c
      const ux = -Math.sin(c.yaw),
        uz = -Math.cos(c.yaw);
      const tc = Math.max(-lc, Math.min(lc, (ax - c.x) * ux + (az - c.z) * uz));
      const cx = c.x + ux * tc,
        cz = c.z + uz * tc;
      const dd = Math.hypot(cx - ax, cz - az);
      if (!best || dd < best.d) best = { d: dd, dx: cx - ax, dz: cz - az, x: (ax + cx) / 2, z: (az + cz) / 2 };
    }
    return best;
  }

  function stepForts(dt) {
    for (const f of b.forts)
      for (const c of f.cannons) {
        if (!c.alive) continue;
        if (!SOLID[world.get(c.vx, c.vy, c.vz)]) {
          c.alive = false;
          emit({ t: 'fortGun', x: c.x, y: c.y, z: c.z });
          continue;
        }
        c.cd -= dt;
        if (c.cd > 0) continue;
        let target = null,
          bd = 170;
        for (const s of b.ships) {
          if (!s.alive || s.sinking || s.team !== 0) continue;
          const d = Math.hypot(s.x - c.x, s.z - c.z);
          if (d < bd) {
            bd = d;
            target = s;
          }
        }
        if (!target) {
          c.cd = 1;
          continue;
        }
        c.cd = 6 + rng() * 3;
        const speed = 72;
        const flight = bd / speed;
        const err = (1 - b.diff.aim) * 16 + 4;
        const tx = target.x - Math.sin(target.yaw) * target.speed * flight + (rng() - 0.5) * err,
          tz = target.z - Math.cos(target.yaw) * target.speed * flight + (rng() - 0.5) * err;
        const dx = tx - c.x,
          dz = tz - c.z,
          d = Math.hypot(dx, dz);
        const el = Math.max(-0.2, 0.5 * Math.asin(Math.min(1, (G * d) / (speed * speed))) + Math.atan2(SEA_Y + 1 - c.y, d) * 0.6);
        const o = [c.x, c.y + 0.6, c.z];
        // sai de fora da ameia (senão bate na própria muralha)
        o[0] += (dx / d) * 2.5;
        o[2] += (dz / d) * 2.5;
        b.projectiles.push({ id: b.nextProj++, type: 'ball', shot: 'bala', color: 0x2a2a2a, pos: o, vel: [(dx / d) * Math.cos(el) * speed, Math.sin(el) * speed, (dz / d) * Math.cos(el) * speed], owner: -1, team: 1, delay: 0, life: 6, size: 0.18, clear: 0.25 });
        emit({ t: 'fortFire', x: c.x, y: c.y, z: c.z });
      }
  }
  b.fortGunsLeft = () => b.forts.reduce((n, f) => n + f.cannons.filter(c => c.alive).length, 0);

  function stepProjectiles(dt) {
    for (const p of b.projectiles) {
      if (p.delay > 0) {
        p.delay -= dt;
        if (p.delay <= 0) emit({ t: 'shot', x: p.pos[0], y: p.pos[1], z: p.pos[2], owner: p.owner, p: { id: p.id, type: p.type, pos: p.pos.slice(), vel: p.vel.slice(), size: p.size, color: p.color, fire: !!p.spell } });
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.done = true;
        continue;
      }
      p.vel[1] -= G * dt;
      const steps = Math.max(1, Math.ceil((Math.hypot(...p.vel) * dt) / 0.25));
      const h = dt / steps;
      for (let k = 0; k < steps && !p.done; k++) {
        const nx = p.pos[0] + p.vel[0] * h,
          ny = p.pos[1] + p.vel[1] * h,
          nz = p.pos[2] + p.vel[2] * h;
        // navios
        for (const s of b.ships) {
          if (!s.alive || s.id === p.owner) continue;
          const R = s.info.L * VOXEL * 0.55;
          if (Math.abs(nx - s.x) > R || Math.abs(nz - s.z) > R) continue;
          toLocal(s, nx, ny, nz, loc);
          const vx = Math.floor(loc[0]),
            vy = Math.floor(loc[1]),
            vz = Math.floor(loc[2]);
          if (!SOLID[s.grid.get(vx, vy, vz)]) continue;
          const shot = shotById(p.shot);
          const res = hitShip(s, vx, vy, vz, shot);
          p.done = true;
          emit({ t: 'hit', id: s.id, x: nx, y: ny, z: nz, shot: p.shot, owner: p.owner, crew: res?.lost || 0, below: vy < s.draft, team: s.team });
          break;
        }
        if (p.done) break;
        // ilhas e fortes (a bala do forte não bate na própria muralha logo na saída)
        p.age = (p.age || 0) + h;
        const wx = Math.floor(nx * V),
          wy = Math.floor(ny * V),
          wz = Math.floor(nz * V);
        if (SOLID[world.get(wx, wy, wz)] && wy >= 0 && !(p.clear && p.age < p.clear)) {
          p.done = true;
          const shot = shotById(p.shot);
          isle.explode(wx + 0.5, wy + 0.5, wz + 0.5, shot.radius * V * 1.2, shot.hull * 0.9, {});
          // canhão do forte atingido
          for (const f of b.forts)
            for (const c of f.cannons) if (c.alive && Math.hypot(c.x - nx, c.y - ny, c.z - nz) < 2.2) c.alive = false;
          emit({ t: 'impact', x: nx, y: ny, z: nz, m: world.get(wx, wy, wz) });
          break;
        }
        // água
        if (ny < SEA_Y + waveHeight(nx, nz, b.time, b.amp) - 0.1) {
          p.done = true;
          emit({ t: 'splash', x: nx, y: SEA_Y, z: nz });
          break;
        }
        p.pos[0] = nx;
        p.pos[1] = ny;
        p.pos[2] = nz;
      }
    }
    for (const p of b.projectiles) if (p.done) emit({ t: 'gone', id: p.id });
    if (b.projectiles.some(p => p.done)) b.projectiles = b.projectiles.filter(p => !p.done);
  }

  Object.assign(b, { step, isle, checkMasts, angleDiff });
  return b;
}
export { SEA, SEA_Y, M };
