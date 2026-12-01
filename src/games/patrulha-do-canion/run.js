/**
 * Uma partida do Patrulha do Cânion: o caça sobe pela fenda sem parar, desvia das paredes, abate
 * piratas e Vandull, reabastece passando por cima dos depósitos e fura as barreiras do fim de cada
 * seção. Morreu: volta ao começo da última seção alcançada.
 */
import { createRunKit } from '../../shared/arcade/kit.js';
import { clamp, lerp, rotatePoint } from '../../shared/arcade/math.js';
import { overlaps, forEachHit, removeDead } from '../../shared/arcade/entities.js';
import { hitTarget } from '../../shared/arcade/weapons.js';
import { createCanyon, edgeY, sectionOfEdge } from './canyon.js';
import { createFoe, updateFoe, touchesGate } from './foes.js';
import { drawCanyon, drawDepot, drawGate } from './render.js';
import { VIEW, PLAYER, SCROLL, SHOT, FUEL, RESPAWN_PROTECTION, EXTRA_LIFE_EVERY, SECTION_EDGES, SEGMENT, DEPOT, GATE, CANYON } from './config.js';

const START_EDGE = 2; // o caça (re)nasce duas bordas depois do começo da seção
const THROTTLE_ACCEL = 260; // quão rápido o avanço muda ao acelerar/frear
const STAR_PARALLAX = 0.5; // as estrelas no fundo da fenda andam mais devagar que as paredes
const HIT_FLASH = 0.1;
/* pontos do caça (em raios) que não podem tocar parede: nariz, pontas das asas e cauda */
const HULL_PROBES = [
  [0, -0.9],
  [-0.85, 0.25],
  [0.85, 0.25],
  [0, 0.8]
];

export function createRun(env) {
  const { fighter, input, audio, sprites, banner } = env;
  const kit = createRunKit(env, { lives: 3, extraLifeEvery: EXTRA_LIFE_EVERY }),
    canyon = createCanyon(),
    ship = { x: CANYON.center, y: 0, vx: 0, vy: 0, r: PLAYER.radius, angle: 0, design: fighter.design, alive: true, throttle: 0.5 },
    foes = [],
    depots = [],
    gates = [],
    spawnedSections = new Set();
  const lateralSpeed = lerp(PLAYER.lateral.slow, PLAYER.lateral.fast, fighter.speed),
    lateralAccel = lerp(PLAYER.accel.low, PLAYER.accel.high, fighter.agility),
    forwardFactor = 0.85 + 0.3 * fighter.speed;
  let scroll = SCROLL.cruise * forwardFactor,
    fuel = 1,
    checkpoint = 0,
    section = -1,
    alarmTimer = 0,
    refuelTimer = 0;

  const sectionAt = y => sectionOfEdge(Math.floor(-y / SEGMENT));
  const cameraTop = () => ship.y - PLAYER.screenY;

  /** Começo (ou recomeço) na última seção alcançada, com tanque cheio e tudo da seção de volta. */
  function placeAtCheckpoint() {
    Object.assign(ship, { x: CANYON.center, y: edgeY(checkpoint * SECTION_EDGES + START_EDGE), vx: 0, angle: 0, alive: true });
    scroll = SCROLL.cruise * forwardFactor;
    fuel = 1;
    for (const list of [foes, depots, gates, kit.playerShots, kit.enemyShots]) list.length = 0;
    spawnedSections.clear();
    kit.guard.respawn(RESPAWN_PROTECTION);
  }

  function spawnSectionsAhead() {
    const current = sectionAt(ship.y);
    for (let s = current; s <= current + 1; s++) {
      if (spawnedSections.has(s)) continue;
      spawnedSections.add(s);
      for (const spawn of canyon.section(s).spawns) {
        const thing = createFoe(spawn, s * SECTION_EDGES + spawn.k);
        ({ gate: gates, depot: depots }[thing.kind] || foes).push(thing);
      }
    }
  }

  /* ---------- voo ---------- */
  function fly(dt) {
    const wish = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    ship.vx += clamp(wish * lateralSpeed - ship.vx, -lateralAccel * dt, lateralAccel * dt);
    ship.x += ship.vx * dt;
    ship.angle = (ship.vx / lateralSpeed) * PLAYER.maxBank;
    ship.throttle = input.isDown('up') ? 1 : input.isDown('down') ? 0 : 0.5;
    const wanted = { 1: SCROLL.fast, 0: SCROLL.slow, 0.5: SCROLL.cruise }[ship.throttle] * forwardFactor;
    scroll += clamp(wanted - scroll, -THROTTLE_ACCEL * dt, THROTTLE_ACCEL * dt);
    ship.y -= scroll * dt;
    kit.stars.scroll(0, scroll * dt * STAR_PARALLAX, VIEW);
    if (input.isDown('fire')) kit.firePlayer(ship, { speed: SHOT.speed + scroll, life: SHOT.life });
  }

  function burnFuel(dt) {
    fuel = Math.max(0, fuel - FUEL.drainPerSecond * dt);
    if (fuel < FUEL.low && (alarmTimer -= dt) <= 0) {
      alarmTimer = FUEL.alarmEvery;
      audio.play('alarm');
    }
    if (fuel <= 0) {
      banner('Sem combustível!', 'warn');
      hitShip({ force: true });
    }
  }

  function refuel(dt) {
    if (fuel >= 1 || !depots.some(depot => overlaps(depot, ship))) return;
    fuel = Math.min(1, fuel + FUEL.refillPerSecond * dt);
    if ((refuelTimer -= dt) <= 0) {
      refuelTimer = FUEL.tickEvery;
      audio.play('fuel', { from: 420 + fuel * 600, to: 520 + fuel * 700 });
    }
  }

  function trackSection() {
    const now = sectionAt(ship.y);
    if (now === section) return;
    section = now;
    checkpoint = Math.max(checkpoint, now);
    banner(`Seção ${now + 1}`);
  }

  /* ---------- colisões ---------- */
  function hitShip(options) {
    if (kit.hitPlayer(ship, options)) ship.alive = false;
  }

  const touchesWall = () =>
    HULL_PROBES.some(([px, py]) => {
      const p = rotatePoint(px * ship.r, py * ship.r, ship.angle);
      return canyon.isWall(ship.x + p.x, ship.y + p.y);
    });

  function collideShip() {
    if (touchesWall() || gates.some(gate => touchesGate(gate, ship, canyon))) return hitShip({ force: true });
    for (const foe of foes) {
      if (foe.dead || !overlaps(foe, ship)) continue;
      destroyFoe(foe);
      hitShip();
      if (!ship.alive) return;
    }
    for (const shot of kit.enemyShots) {
      if (shot.dead || !overlaps(shot, ship)) continue;
      shot.dead = true;
      hitShip();
      if (!ship.alive) return;
    }
  }

  function resolveShots() {
    forEachHit(kit.playerShots, foes, (shot, foe) => (hitTarget(shot, foe) ? destroyFoe(foe) : (foe.flash = HIT_FLASH)));
    forEachHit(kit.playerShots, depots, (shot, depot) => hitTarget(shot, depot) && destroyDepot(depot));
    for (const gate of gates)
      for (const shot of kit.playerShots) {
        if (gate.dead || shot.dead || !touchesGate(gate, shot, canyon)) continue;
        shot.dead = true;
        gate.flash = HIT_FLASH;
        if ((gate.hp -= shot.damage) <= 0) destroyGate(gate);
      }
    for (const shot of [...kit.playerShots, ...kit.enemyShots])
      if (!shot.dead && canyon.isWall(shot.x, shot.y)) {
        shot.dead = true;
        kit.particles.burst(shot.x, shot.y, { count: 4, speed: 60, colors: ['#a585ff'], life: 0.25 });
      }
  }

  function destroyFoe(foe) {
    foe.dead = true;
    kit.explode(foe, foe.design);
    kit.award(foe.stats.points, foe.x, foe.y);
  }
  function destroyDepot(depot) {
    depot.dead = true;
    kit.particles.burst(depot.x, depot.y, { count: 40, speed: 220, colors: ['#ff4f6d', '#f4f1ff', '#ffb02e'], life: 0.9, size: 3 });
    audio.play('explosion');
    kit.shake.add(4);
    kit.award(DEPOT.points, depot.x, depot.y);
  }
  function destroyGate(gate) {
    gate.dead = true;
    const channel = canyon.channelAt(gate.y);
    for (let i = 0; i <= 6; i++)
      kit.particles.burst(channel.center - channel.width / 2 + (channel.width * i) / 6, gate.y, { count: 14, speed: 200, colors: ['#ffb02e', '#ffe08a', '#ffffff'], life: 0.8, size: 3 });
    audio.play('bigExplosion');
    kit.shake.add(8);
    kit.award(GATE.points, channel.center, gate.y);
  }

  /** O que ficou para trás (abaixo da tela) sai do jogo. */
  function forgetPassed(dt) {
    const bottom = cameraTop() + VIEW.height + 60;
    for (const list of [foes, depots, gates]) {
      for (const thing of list) {
        if (thing.y > bottom) thing.dead = true;
        if (thing.flash > 0) thing.flash -= dt;
      }
      removeDead(list);
    }
  }

  placeAtCheckpoint();

  return {
    update(dt) {
      kit.updateEffects(dt);
      kit.updateLifecycle(dt, placeAtCheckpoint);
      if (ship.alive) {
        fly(dt);
        burnFuel(dt);
        refuel(dt);
        trackSection();
      }
      spawnSectionsAhead();
      for (const foe of foes) updateFoe(foe, dt, { player: ship, canyon, enemyShots: kit.enemyShots });
      resolveShots();
      if (ship.alive) collideShip();
      forgetPassed(dt);
    },

    render(ctx, time) {
      const top = cameraTop();
      ctx.save();
      kit.shake.apply(ctx);
      kit.stars.draw(ctx, VIEW, time);
      ctx.translate(0, -top);
      drawCanyon(ctx, canyon, top, VIEW.height);
      for (const depot of depots) drawDepot(ctx, depot, time);
      for (const gate of gates) drawGate(ctx, gate, canyon, time);
      for (const foe of foes) sprites.drawShip(ctx, foe.design, { x: foe.x, y: foe.y, radius: foe.r, angle: foe.angle, thrust: foe.awake ? 0.4 : 0.1, flash: foe.flash > 0 });
      if (ship.alive && kit.guard.visibleAt(time)) {
        sprites.drawShip(ctx, ship.design, { x: ship.x, y: ship.y, radius: ship.r, angle: ship.angle, thrust: 0.3 + ship.throttle * 0.7 });
        kit.drawShield(ctx, ship, time);
      }
      kit.drawEffects(ctx);
      ctx.restore();
    },

    hud: () =>
      kit.hud([
        { id: 'fuel', label: 'Combustível', gauge: fuel, warn: fuel < FUEL.low },
        { id: 'section', label: 'Seção', value: String(Math.max(1, section + 1)) }
      ]),
    get over() {
      return kit.over;
    },
    get score() {
      return kit.score.score;
    }
  };
}
