/**
 * O mundo de uma partida: o mapa, quem está nele (soldados, inimigos, torretas), os projéteis, as caixas
 * de vida e munição, e o passo da simulação (cérebros → movimento → projéteis → caixas → regras do modo).
 *
 * world.owns(a): este navegador controla `a`? (o próprio soldado sempre; bots e inimigos só se não for
 * um jogador convidado no multijogador). world.hooks: ganchos para a rede (disparo, dano, morte, mina,
 * caixa pega). world.fx e world.sound vêm do desenho e do som (vazios nos testes).
 */
import { buildNav } from './nav.js';
import { stepSoldier, resupply } from './actor.js';
import { updateProjectiles } from './combat.js';
import { createEnemy, createDeployTurret, stepEnemy, rasgaExtras } from './enemies.js';

const noop = () => {};
export const NULL_FX = new Proxy({}, { get: () => noop });

export const PICKUPS = {
  h: { heal: 50, respawn: 20 },
  a: { ammo: true, respawn: 20 }, // na história, só a munição volta (a vida, não)
  hs: { heal: 20, life: 14 }, // vida pequena que os inimigos da história soltam
  as: { ammoSmall: true, life: 14 } // munição pequena (um carregador a mais em cada arma)
};

export function createWorld({ map, mode = 'arena', fx = NULL_FX, sound = noop, rng = Math.random, regen = true }) {
  const world = {
    map,
    mode,
    time: 0,
    actors: [],
    byId: new Map(),
    projectiles: [],
    pickups: [],
    events: [],
    timers: [],
    fx,
    sound,
    rng,
    regen,
    hooks: {},
    rules: null,
    localId: null,
    isClient: false,
    shotSeq: 0,
    idSeq: 0,
    navs: {},
    enemyDmg: 1,
    enemyHp: 1
  };
  world.nav = profile => (world.navs[profile] ||= buildNav(map, profile));
  world.newId = prefix => `${prefix}${++world.idSeq}`;
  world.add = a => {
    world.actors.push(a);
    world.byId.set(a.id, a);
    return a;
  };
  world.remove = a => {
    const i = world.actors.indexOf(a);
    if (i >= 0) world.actors.splice(i, 1);
    world.byId.delete(a.id);
  };
  world.owns = a => !!a && (a.local || (!world.isClient && !a.remote));
  world.player = () => world.byId.get(world.localId);
  world.later = (delay, fn) => world.timers.push({ t: world.time + delay, fn });
  world.spawnEnemy = (type, x, y, opts = {}) => (world.isClient ? null : world.add(createEnemy(world, type, x, y, { dmgMult: world.enemyDmg, hpMult: world.enemyHp, ...opts })));
  world.deployTurret = (owner, life, hp) => {
    for (const a of world.actors) if (a.kind === 'deploy_turret' && a.owner === owner.id && a.alive) (a.alive = false), world.fx.death(a);
    const t = world.add(createDeployTurret(world, owner, life, hp));
    world.hooks.deploy?.(owner, t);
    return t;
  };
  world.healthPickups = () => world.pickups.filter(p => p.active && p.kind !== 'a');
  world.addPickup = (kind, x, y) => {
    const p = { id: world.pickups.length, kind, x, y, active: true, t: 0, life: PICKUPS[kind].life || 0 };
    world.pickups.push(p);
    return p;
  };

  /** Aplica uma caixa num soldado (devolve false se não serviu: vida cheia, munição cheia). */
  world.applyPickup = (a, p) => {
    const def = PICKUPS[p.kind];
    if (def.heal) {
      if (a.hp >= a.maxHp) return false;
      a.hp = Math.min(a.maxHp, a.hp + def.heal);
    } else if (def.ammoSmall) {
      if (a.weapons.every(w => w.reserve >= w.maxReserve)) return false;
      for (const w of a.weapons) if (w.reserve !== Infinity) w.reserve = Math.min(w.maxReserve, w.reserve + w.def.mag);
    } else if (def.ammo) {
      const full = a.weapons.every(w => w.reserve >= w.maxReserve) && (!a.equip || a.equip.count >= a.equip.max);
      if (full) return false;
      resupply(a);
    }
    world.sound('pickup', a);
    world.events.push({ type: 'pickup', actor: a.id, kind: p.kind });
    return true;
  };

  world.step = dt => {
    world.time += dt;
    if (world.timers.length) {
      const due = world.timers.filter(t => t.t <= world.time);
      world.timers = world.timers.filter(t => t.t > world.time);
      due.forEach(t => t.fn());
    }
    for (const a of world.actors.slice()) {
      if (a.remote) continue;
      if (!a.alive) {
        a.deadT = (a.deadT || 0) + dt;
        continue;
      }
      if (!world.owns(a)) continue;
      if (a.kind === 'soldier') {
        if (a.ai) {
          a.ai.think(world, a, dt);
          if (a.enemy === 'rasga') rasgaExtras(world, a);
        }
        stepSoldier(world, a, dt);
      } else stepEnemy(world, a, dt);
    }
    updateProjectiles(world, dt);
    stepPickups(world, dt);
    world.rules?.update?.(world, dt);
    world.fx.update(dt);
    // inimigos mortos saem do mundo depois de um tempo (os soldados ficam: eles renascem)
    if (world.actors.some(a => !a.alive && a.kind !== 'soldier' && a.deadT > 2.5)) for (const a of world.actors.slice()) if (!a.alive && a.kind !== 'soldier' && a.deadT > 2.5) world.remove(a);
  };
  return world;
}

function stepPickups(world, dt) {
  if (world.isClient) return;
  for (const p of world.pickups) {
    if (!p.active) {
      p.t -= dt;
      if (p.t <= 0 && PICKUPS[p.kind].respawn && (world.mode !== 'story' || p.kind === 'a')) {
        p.active = true;
        world.hooks.pickups?.();
      }
      continue;
    }
    if (p.life) {
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.gone = true;
        continue;
      }
    }
    for (const a of world.actors) {
      if (!a.alive || a.kind !== 'soldier' || a.ai?.enemyOnly || (world.mode === 'story' && !a.local)) continue;
      if (Math.abs(a.x - p.x) > 22 || a.y < p.y - 40 || a.y - a.h > p.y) continue;
      const taken = a.remote ? world.hooks.giveRemote?.(a, p) : world.applyPickup(a, p);
      if (taken) {
        p.active = false;
        p.t = PICKUPS[p.kind].respawn || 0;
        if (!PICKUPS[p.kind].respawn || (world.mode === 'story' && p.kind !== 'a')) p.gone = true;
        world.hooks.pickups?.();
        break;
      }
    }
  }
}
