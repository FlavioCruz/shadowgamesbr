/**
 * A partida: o mundo de voxels com a sua simulação, os personagens, os projéteis e os efeitos. Um passo
 * fixo (sim.step) move todo mundo, aplica o que acontece com quem está no fogo, na água ou embaixo de um
 * pedaço que cai, roda a IA, as magias e o mundo. Visual e som chegam pelos ganchos `fx`.
 */
import { createWorldSim } from '../../../shared/voxel/worldsim.js';
import { VOXEL, SOLID, HARD } from '../../../shared/voxel/materials.js';
import { createWizard, createCreature, applyDamage, tickStatus, hostile, centerY, distToBody, wandTip } from './actors.js';
import { moveActor, findFree, boxHits } from '../../../shared/voxel/physics.js';
import { cast, release, updateChannel, stepProjectiles, stepEffects, explosionDamage } from './spells.js';
import { thinkCreature, thinkBot } from './ai.js';
import { WIZARD } from '../config/creatures.js';
import { spellById } from '../config/spells.js';

const NULL_FX = new Proxy({}, { get: () => undefined });

export function createSim({ world, info, rng, fx = NULL_FX, rules = {} }) {
  const sim = {
    world,
    info,
    rng,
    fx,
    rules,
    actors: [],
    projectiles: [],
    effects: [],
    time: 0,
    events: [],
    fxSeq: 1,
    onXp: null,
    onKill: null
  };
  const ws = (sim.ws = createWorldSim(world, rng, {
    shard: (x, y, z, m, cause) => fx.shard?.(x, y, z, m, cause),
    ignite: () => {},
    bodySpawn: b => fx.bodySpawn?.(b),
    bodyRemove: b => fx.bodyRemove?.(b),
    bodySettle: (b, placed) => fx.bodySettle?.(b, placed),
    bodyImpact: (b, speed, point) => {
      fx.bodyImpact?.(b, speed);
      // pedaço arremessado (levitação) que bate forte quebra o que acertou — depois do passo do mundo
      if (b.thrownBy != null && !(b.hold > 0) && speed > 6 && point && (b.smashT ?? -1) < sim.time) {
        b.smashT = sim.time + 0.15;
        thrown.push({ b, speed, point });
      }
    }
  }, { crumble: {} }));
  const thrown = []; // o que perde o apoio desmorona em pedaços (shared/voxel/crumble.js)
  sim.nextFxId = () => sim.fxSeq++;
  const byId = new Map();
  sim.actorById = id => byId.get(id) || null;

  sim.add = a => {
    sim.actors.push(a);
    byId.set(a.id, a);
    fx.actorAdd?.(a);
    return a;
  };
  sim.remove = a => {
    const i = sim.actors.indexOf(a);
    if (i >= 0) sim.actors.splice(i, 1);
    byId.delete(a.id);
    fx.actorRemove?.(a);
  };
  /** Põe alguém de pé num lugar livre perto de (x, y, z) (metros). */
  sim.place = (a, x, y, z) => {
    a.x = x;
    a.z = z;
    a.y = findFree(world, x, y, z, a.r, a.h);
    a.vx = a.vy = a.vz = 0;
  };
  sim.spawnWizard = (opts, x, y, z) => {
    const a = sim.add(createWizard(opts));
    sim.place(a, x, y, z);
    return a;
  };
  sim.spawnCreature = (type, x, y, z, opts = {}) => {
    const a = sim.add(createCreature(type, opts));
    sim.place(a, x, y, z);
    a.home = [a.x, a.y, a.z];
    return a;
  };
  sim.push = (a, vx, vy, vz, add = false) => {
    if (a.def?.big && !add) {
      vx *= 0.35;
      vy *= 0.5;
      vz *= 0.35;
    }
    a.vx += vx;
    a.vy = add ? Math.max(a.vy, vy * 0.3) : Math.max(a.vy, vy);
    a.vz += vz;
    a.st.knock = Math.max(a.st.knock, 0.35);
    a.onGround = false;
  };
  sim.damage = (a, amount, info = {}) => {
    // multijogador: quem decide o dano que leva é o dono do personagem
    if (a.remote) {
      if (info.from && !info.from.remote && amount >= 1) fx.hit?.(a, amount, info, true);
      // golpe corpo a corpo de um personagem daqui: o dono do alvo não simula o golpe, então avisa
      if (info.melee && info.from && !info.from.remote) sim.netHurt?.(a, amount, info);
      return 0;
    }
    const dealt = applyDamage(a, amount, info, rules);
    if (dealt > 0) {
      fx.hit?.(a, dealt, info);
      const from = info.from;
      if (from?.stats) from.stats.dmg += dealt;
      if (from && from !== a && info.spell) {
        const sp = spellById(info.spell);
        if (sp) sim.onXp?.(from, sp.school, dealt * 0.35);
      }
      if (a.hp <= 0) die(a, info);
    }
    return dealt;
  };
  sim.explosion = (p, radius, dmg, owner, type, spell, direct) => explosionDamage(sim, p, radius, dmg, owner, type, spell, direct);
  sim.cast = (a, id) => cast(sim, a, id);
  sim.release = a => release(sim, a);

  function die(a, info) {
    if (!a.alive) return;
    if (a.st.revive > 0) {
      a.st.revive = 0;
      a.hp = a.maxHp * 0.5;
      fx.burst?.('heal', [a.x, a.y + 1, a.z], 60, 0xfff8d0);
      fx.text?.(a, 'renasceu');
      return;
    }
    if (a.st.phyl > 0 && a.phyl) {
      // filactério: levanta junto da pedra, com a vida e a mana cheias
      const p = a.phyl;
      a.st.phyl = 0;
      a.phyl = null;
      a.hp = a.maxHp;
      if (a.maxMana) a.mana = a.maxMana;
      for (const k of ['burn', 'bleed', 'stun', 'sleep', 'slow', 'root', 'fear', 'blind', 'silence', 'disarm', 'frenzy', 'dread']) a.st[k] = 0;
      if (a.channel) release(sim, a);
      fx.burst?.('smoke', [a.x, a.y + 1, a.z], 30, 0x2a1a30, 1.5);
      sim.place(a, p[0], p[1] + 0.3, p[2]);
      fx.burst?.('magic', [a.x, a.y + 1, a.z], 60, 0x6a3a8a);
      fx.text?.(a, 'renasceu');
      return;
    }
    a.alive = false;
    a.hp = 0;
    a.deadFor = 0;
    if (a.channel) release(sim, a);
    a.grab = null;
    a.stats.deaths++;
    let killer = info.from && info.from !== a ? info.from : null;
    if (!killer && a.hurtFrom && a.hurtFrom.t < 8) killer = sim.actorById(a.hurtFrom.id);
    // invocação: o crédito vai para quem invocou
    if (killer?.owner != null && killer.kind !== 'wizard') killer = sim.actorById(killer.owner) || killer;
    if (killer && killer !== a) killer.stats.kills++;
    sim.events.push({ type: 'kill', victim: a, killer, spell: info.spell || a.hurtFrom?.spell, cause: info.type });
    // quem cai perto de Tenébrio faz os outros fugirem (chefe, bruxo e máquina não)
    if (killer?.body?.dread && killer !== a)
      for (const b of sim.actors) {
        if (!b.alive || b === killer || !hostile(killer, b) || b.def?.boss || b.def?.siege || b.kind === 'wizard' || Math.hypot(b.x - a.x, b.z - a.z) > 12 || sim.rng() > killer.body.dread) continue;
        b.st.fear = Math.max(b.st.fear, 3);
        b.fearFrom = [killer.x, killer.z];
      }
    fx.death?.(a, info);
    sim.onKill?.(a, killer, info);
  }
  sim.kill = (a, info = {}) => die(a, info);

  /**
   * Raio da mira: o primeiro personagem, pedaço solto ou voxel na direção d a partir de o.
   * Devolve { point, actor?, body?, voxel?, dist }.
   */
  sim.rayHit = (o, d, max, ignore = null, bodies = false) => {
    const vox = world.raycast(o[0], o[1], o[2], d[0], d[1], d[2], max);
    let best = vox ? { dist: vox.dist, point: [vox.px, vox.py, vox.pz], voxel: vox } : { dist: max, point: [o[0] + d[0] * max, o[1] + d[1] * max, o[2] + d[2] * max] };
    for (const b of sim.actors) {
      if (!b.alive || b === ignore || (b.st.invis > 0 && !ignore?.local)) continue;
      // raio x cilindro (aproximado por pontos)
      const tx = b.x - o[0],
        ty = centerY(b) - o[1],
        tz = b.z - o[2];
      const along = tx * d[0] + ty * d[1] + tz * d[2];
      if (along < 0 || along > best.dist) continue;
      const px = o[0] + d[0] * along,
        py = o[1] + d[1] * along,
        pz = o[2] + d[2] * along;
      if (distToBody(b, px, py, pz) < b.r + 0.15) best = { dist: along, point: [px, py, pz], actor: b };
    }
    if (bodies && ws.debris.bodies.length) {
      for (let t = 0.5; t < best.dist; t += 0.35) {
        const body = ws.debris.hitBody(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
        if (body) {
          best = { dist: t, point: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], body };
          break;
        }
      }
    }
    return best;
  };

  /* ---------------------------------------------------------------- passo */

  function moveWizard(a, dt) {
    const inp = a.input;
    const stun = a.st.stun > 0 || a.held > 0;
    a.yaw = inp.yaw;
    a.pitch = inp.pitch;
    let speed = (inp.sprint && !a.channel ? WIZARD.sprint : WIZARD.speed) * (a.st.slow > 0 ? 0.55 : 1) * (a.speedMul ?? 1);
    if (a.channel) speed *= 0.6;
    let mx = stun ? 0 : inp.mx,
      mz = stun ? 0 : inp.mz;
    const l = Math.hypot(mx, mz);
    if (l > 1) (mx /= l), (mz /= l);
    const s = Math.sin(a.yaw),
      c = Math.cos(a.yaw);
    // mz < 0 = para a frente (W)
    const wx = (mx * c + mz * s) * speed,
      wz = (-mx * s + mz * c) * speed;
    const accel = a.onGround ? 14 : 3.5;
    if (a.st.knock <= 0 || a.onGround) {
      a.vx += (wx - a.vx) * Math.min(1, accel * dt);
      a.vz += (wz - a.vz) * Math.min(1, accel * dt);
    }
    if (inp.jump && !stun) {
      if (a.onGround) {
        a.vy = WIZARD.jump * (a.body?.jump ?? 1);
        a.onGround = false;
        fx.sound?.('pulo', [a.x, a.y, a.z], a);
      } else if (a.wet > 0.5) a.vy = Math.max(a.vy, 3.5);
    }
    a.anim.walk += Math.hypot(a.vx, a.vz) * dt;
  }

  function hazards(a, dt) {
    // fogo: perto de voxel queimando pega fogo
    if (a.st.wet <= 0 && a.st.ward <= 0 && a.def?.resist?.fire !== 1 && ws.fire.near(a.x / VOXEL, a.y / VOXEL, a.z / VOXEL, 1)) a.st.burn = Math.max(a.st.burn, 2.5);
    // quem queima espalha o fogo no mato em que pisa
    if (a.st.burn > 0 && rng() < dt * 2) ws.fire.ignite(Math.floor(a.x / VOXEL), Math.floor((a.y - 0.1) / VOXEL), Math.floor(a.z / VOXEL), false);
    if (a.def?.aura === 'fire' && rng() < dt * 6) ws.fire.ignite(Math.floor((a.x + (rng() - 0.5) * 2) / VOXEL), Math.floor((a.y - 0.1) / VOXEL), Math.floor((a.z + (rng() - 0.5) * 2) / VOXEL), true);
    // pedaços caindo esmagam
    for (const b of ws.debris.bodies) {
      const sp = Math.hypot(b.vel[0], b.vel[1], b.vel[2]);
      if (sp < 5) continue;
      const R = Math.hypot(...b.dims) * 0.5 * VOXEL;
      if (Math.hypot(b.pos[0] - a.x, b.pos[1] - centerY(a), b.pos[2] - a.z) > R + 1) continue;
      if (!ws.debris.hitBody(a.x, centerY(a), a.z) && !ws.debris.hitBody(a.x, a.y + a.h - 0.2, a.z)) continue;
      const hitBy = (b.hitT ||= new Map());
      if ((hitBy.get(a.id) || 0) > sim.time) continue;
      hitBy.set(a.id, sim.time + 0.8);
      const dmg = Math.min(120, sp * Math.sqrt(b.mass) * 0.09);
      const thrower = b.thrownBy != null ? sim.actorById(b.thrownBy) : null;
      if (thrower === a) continue;
      sim.damage(a, dmg, { from: thrower, type: 'blunt', spell: thrower ? 'levitar' : 'desabamento', dir: [b.vel[0] / sp, b.vel[2] / sp] });
      sim.push(a, b.vel[0] * 0.4, 4, b.vel[2] * 0.4);
    }
  }

  sim.step = dt => {
    sim.time += dt;
    for (const a of sim.actors) {
      if (a.remote) {
        // de outro jogador: a posição vem da rede; aqui só os jatos que ele está soltando
        if (a.alive && a.channel) updateChannel(sim, a, dt);
        continue;
      }
      if (!a.alive) {
        a.deadFor += dt;
        continue;
      }
      const burn = tickStatus(a, dt);
      if (burn > 0) {
        const src = a.hurtFrom?.type === 'fire' || (a.st.bleed > 0 && a.hurtFrom) ? sim.actorById(a.hurtFrom.id) : null;
        sim.damage(a, burn, { from: src, type: 'fire-tick', spell: a.hurtFrom?.spell });
        if (!a.alive) continue;
      }
      if (a.held > 0) a.held -= dt;
      // decisões
      if (a.kind === 'wizard') {
        if (a.bot) thinkBot(sim, a, dt);
        if (!a.remote) {
          const inp = a.input;
          if (inp.slot >= 0 && inp.slot < a.spells.length && inp.slot !== a.slot) {
            if (a.channel) release(sim, a);
            a.slot = inp.slot;
          }
          inp.slot = -1;
          if (inp.castStart) {
            inp.castStart = false;
            const id = a.spells[a.slot];
            if (id && !a.channel) cast(sim, a, id);
          }
          if (a.channel && !inp.cast) release(sim, a);
          updateChannel(sim, a, dt);
          moveWizard(a, dt);
        }
      } else if (!a.remote) {
        thinkCreature(sim, a, dt);
        if (a.def.mage) updateChannel(sim, a, dt);
      }
      if (a.remote) continue;
      // raízes: pés presos no chão
      if (a.st.root > 0) {
        a.vx = a.vz = 0;
        if (a.vy > 0) a.vy = 0;
      }
      const landed = moveActor(world, a, dt);
      if (landed > 13 && !a.flying) sim.damage(a, (landed - 13) * 6, { type: 'fall', from: a.thrownBy?.t > 0 ? sim.actorById(a.thrownBy.id) : null, spell: a.thrownBy?.t > 0 ? 'levitar' : null });
      if (a.thrownBy) a.thrownBy.t -= dt;
      // bordas do mapa
      const W = info.W * VOXEL,
        D = info.D * VOXEL;
      a.x = Math.max(2, Math.min(W - 2, a.x));
      a.z = Math.max(2, Math.min(D - 2, a.z));
      if (a.y < -8) sim.damage(a, 999, { type: 'fall' });
      hazards(a, dt);
      if (a.life != null && a.life <= 0) {
        a.alive = false;
        fx.burst?.('magic', [a.x, a.y + 1, a.z], 30, 0xb98aff);
        sim.remove(a);
      }
    }
    stepProjectiles(sim, dt);
    stepEffects(sim, dt);
    ws.step(dt);
    if (thrown.length) smash();
  };

  /**
   * O pedaço arremessado bateu: abre um buraco onde acertou. A força contra a dureza vem do material do
   * próprio pedaço (pedra arromba parede de pedra; madeira só quebra madeira, reboco e palha; folha quase
   * nada) e da velocidade; o tamanho do buraco, do volume do pedaço.
   */
  function smash() {
    for (const { b, speed, point } of thrown.splice(0)) {
      if (b.hardAvg == null) {
        let h = 0,
          n = 0;
        for (const m of b.grid)
          if (m) {
            h += HARD[m];
            n++;
          }
        b.hardAvg = n ? h / n : 0;
      }
      const power = Math.min(b.hardAvg * 2, (b.hardAvg * speed) / 14);
      if (power < 0.8) continue;
      const vol = b.count * VOXEL ** 3;
      const r = Math.max(0.5, Math.min(3.2, 0.55 * Math.cbrt(vol) + speed * 0.02));
      const sp = Math.hypot(b.vel[0], b.vel[1], b.vel[2]) || 1;
      const removed = ws.blast(point[0], point[1], point[2], r, power, { cause: 'impact', kick: [(b.vel[0] / sp) * 4, 4, (b.vel[2] / sp) * 4, 1, 0, 1] });
      const thrower = sim.actorById(b.thrownBy);
      if (thrower?.stats) thrower.stats.destroyed += removed.length;
      if (thrower && removed.length) sim.onXp?.(thrower, 'alteracao', Math.min(10, removed.length * 0.04));
      if (removed.length) fx.burst?.('dust', point, Math.min(30, 6 + removed.length / 10), 0xa09080, r * 1.5);
      // quem estava perto leva o tranco (o dono, não)
      sim.explosion(point, r * 1.6, Math.min(80, Math.sqrt(b.mass) * speed * 0.03), thrower || { id: -1, team: -2, st: {}, stats: { dmg: 0 } }, 'blunt', 'levitar', thrower);
    }
  }

  /** Mira de um personagem (de IA ou remoto) num ponto do mundo. */
  sim.aimAt = (a, p) => {
    const o = wandTip(a);
    a.input.aim = [p[0], p[1], p[2]];
    const dx = p[0] - a.x,
      dz = p[2] - a.z;
    a.input.yaw = Math.atan2(-dx, -dz);
    a.input.pitch = Math.atan2(p[1] - o[1], Math.hypot(dx, dz));
    if (a.kind !== 'wizard') a.yaw = a.input.yaw;
  };

  sim.hostile = hostile;
  sim.solidBox = (x0, y0, z0, x1, y1, z1) => boxHits(world, x0, y0, z0, x1, y1, z1);
  void SOLID;
  return sim;
}
