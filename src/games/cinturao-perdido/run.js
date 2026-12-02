/**
 * Uma partida do Cinturão Perdido: o caça gira, acelera e atira num campo de rochas que dá a volta nas
 * bordas. Cada rocha atingida se parte em pedaços menores; piratas e caçadores Vandull aparecem de vez em
 * quando. Às vezes uma rocha ou nave abatida solta uma cápsula de bônus, que flutua por alguns segundos.
 * Limpou o campo: começa a próxima onda, com mais rochas e mais rápidas.
 */
import { t } from './i18n.js';
import { createRunKit } from '../../shared/arcade/kit.js';
import { lerp, heading, pickOne, distanceSquared, randomBetween } from '../../shared/arcade/math.js';
import { move, wrapInside, forEachHit, overlaps, removeDead, forEachWrappedCopy } from '../../shared/arcade/entities.js';
import { createWave, splitRock } from './rocks.js';
import { createRaider, updateRaider, raiderKindsFor } from './raiders.js';
import { SHIP, SHOT, HYPERSPACE, RESPAWN, EXTRA_LIFE_EVERY, THRUST_SOUND_EVERY, ROCKS, WAVES, RAID_SCHEDULE, DROPS } from './config.js';

const HIT_FLASH = 0.1;
const STAR_PARALLAX = 0.04;
const ROCK_FILL = '#120d22';
const ROCK_LINE = '#b9a6ff';

export function createRun(env) {
  const { fighter, input, audio, sprites, banner, view } = env;
  const rng = Math.random,
    kit = createRunKit(env, { lives: 3, extraLifeEvery: EXTRA_LIFE_EVERY, targets: () => [...raiders, ...rocks] }),
    ship = { x: view.width / 2, y: view.height / 2, vx: 0, vy: 0, r: SHIP.radius, angle: 0, design: fighter.design, alive: true, thrusting: false };
  const turnRate = lerp(SHIP.turn.low, SHIP.turn.high, fighter.agility),
    thrust = lerp(SHIP.thrust.low, SHIP.thrust.high, fighter.speed),
    maxSpeed = lerp(SHIP.maxSpeed.low, SHIP.maxSpeed.high, fighter.speed);
  let rocks = [],
    raiders = [],
    fragments = [], // pedaços novos entram só depois das colisões do passo (um tiro não acerta o próprio estilhaço)
    wave = 0,
    nextWaveIn = 0.6,
    raidIn = RAID_SCHEDULE.firstDelay,
    hyperspaceIn = 0,
    thrustSoundIn = 0;
  kit.guard.respawn(RESPAWN.protect);

  const center = () => ({ x: view.width / 2, y: view.height / 2 });

  function startWave() {
    wave++;
    rocks = createWave(wave, view, rng, ship, WAVES);
    banner(t('Onda {n}', { n: wave }));
  }

  /* ---------- caça ---------- */
  function fly(dt) {
    const turn = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    ship.angle += turn * turnRate * dt;
    ship.thrusting = input.isDown('up');
    if (ship.thrusting) accelerate(dt);
    const drag = 1 - SHIP.drag * dt;
    ship.vx *= drag;
    ship.vy *= drag;
    move(ship, dt);
    wrapInside(ship, view.width, view.height);
    kit.stars.scroll(-ship.vx * dt * STAR_PARALLAX, -ship.vy * dt * STAR_PARALLAX, view);
    if (input.isDown('fire')) kit.firePlayer(ship, { speed: SHOT.speed, life: SHOT.life, inherit: SHOT.inherit });
    if (input.wasPressed('special')) jumpHyperspace();
  }

  function accelerate(dt) {
    const direction = heading(ship.angle);
    ship.vx += direction.x * thrust * dt;
    ship.vy += direction.y * thrust * dt;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > maxSpeed) {
      ship.vx *= maxSpeed / speed;
      ship.vy *= maxSpeed / speed;
    }
    if ((thrustSoundIn -= dt) <= 0) {
      thrustSoundIn = THRUST_SOUND_EVERY;
      audio.play('thrust');
    }
  }

  /** Salto para um lugar aleatório (com recarga). */
  function jumpHyperspace() {
    if (hyperspaceIn > 0) return;
    hyperspaceIn = HYPERSPACE.cooldown;
    kit.particles.burst(ship.x, ship.y, { count: 24, speed: 180, colors: [fighter.design.glow, '#ffffff'], life: 0.5 });
    ship.x = HYPERSPACE.margin + rng() * (view.width - 2 * HYPERSPACE.margin);
    ship.y = HYPERSPACE.margin + rng() * (view.height - 2 * HYPERSPACE.margin);
    ship.vx = ship.vy = 0;
    kit.guard.protect(HYPERSPACE.protect);
    kit.particles.burst(ship.x, ship.y, { count: 24, speed: 180, colors: [fighter.design.glow, '#ffffff'], life: 0.5 });
    audio.play('warp');
  }

  /** Renasce no meio, mas só quando não há rocha por perto. */
  function respawn() {
    const middle = center(),
      blocked = rocks.some(rock => distanceSquared(rock, middle) < (RESPAWN.clearRadius + rock.r) ** 2);
    if (blocked) return false;
    Object.assign(ship, { ...middle, vx: 0, vy: 0, angle: 0, alive: true });
    kit.guard.respawn(RESPAWN.protect);
  }

  /* ---------- rochas e inimigos ---------- */
  function updateRocks(dt) {
    for (const rock of rocks) {
      move(rock, dt);
      rock.angle += rock.spin * dt;
      wrapInside(rock, view.width, view.height);
    }
  }

  function scheduleRaiders(dt) {
    const maxAtOnce = RAID_SCHEDULE.maxAtOnce[wave >= RAID_SCHEDULE.doubleFromWave ? 1 : 0];
    if ((raidIn -= dt) > 0 || raiders.length >= maxAtOnce || !rocks.length) return;
    raidIn = Math.max(RAID_SCHEDULE.interval[1], RAID_SCHEDULE.interval[0] - wave * RAID_SCHEDULE.intervalDropPerWave);
    raiders.push(createRaider(pickOne(rng, raiderKindsFor(wave)), view, rng));
  }

  /** Cápsula que flutua devagar para um lado qualquer e some depois de um tempo. */
  function drop(x, y, chance) {
    kit.dropPowerup(x, y, chance, { vx: randomBetween(rng, -DROPS.drift, DROPS.drift), vy: randomBetween(rng, -DROPS.drift, DROPS.drift), life: DROPS.life });
  }

  function breakRock(rock, { award }) {
    if (rock.dead) return;
    rock.dead = true;
    fragments.push(...splitRock(rock, rng, 1 + (wave - 1) * WAVES.speedPerWave));
    kit.particles.burst(rock.x, rock.y, { count: 8 + rock.size * 6, speed: 60 + rock.r * 3, colors: [ROCK_LINE, '#6f5fb0', '#ffffff'], life: 0.7, kind: 'shard', size: 4 + rock.size * 2 });
    audio.play('explosion', { duration: 0.2 + rock.size * 0.12 });
    kit.shake.add(rock.size);
    if (!award) return;
    kit.award(ROCKS[rock.size].points, rock.x, rock.y);
    drop(rock.x, rock.y, DROPS.rock);
  }

  function destroyRaider(raider, { award }) {
    if (raider.dead) return;
    raider.dead = true;
    kit.explode(raider, raider.design, { big: raider.r > 20 });
    if (!award) return;
    kit.award(raider.stats.points, raider.x, raider.y);
    drop(raider.x, raider.y, DROPS.raider);
  }

  function hitShip() {
    if (kit.hitPlayer(ship)) ship.alive = false;
  }

  function resolveCollisions() {
    kit.strike(rocks, rock => breakRock(rock, { award: true }));
    kit.strike(raiders, raider => destroyRaider(raider, { award: true }), raider => (raider.flash = HIT_FLASH));
    forEachHit(kit.enemyShots, rocks, (shot, rock) => {
      shot.dead = true;
      breakRock(rock, { award: false });
    });
    forEachHit(raiders, rocks, (raider, rock) => {
      destroyRaider(raider, { award: false });
      breakRock(rock, { award: false });
    });
    if (!ship.alive) return;
    for (const rock of rocks)
      if (!rock.dead && overlaps(rock, ship) && !kit.guard.invulnerable) {
        breakRock(rock, { award: true });
        hitShip();
        if (!ship.alive) return;
      }
    for (const raider of raiders)
      if (!raider.dead && overlaps(raider, ship) && !kit.guard.invulnerable) {
        destroyRaider(raider, { award: true });
        hitShip();
        if (!ship.alive) return;
      }
    for (const shot of kit.enemyShots)
      if (!shot.dead && overlaps(shot, ship)) {
        shot.dead = true;
        hitShip();
        if (!ship.alive) return;
      }
  }

  function advanceWaves(dt) {
    if (rocks.length || (nextWaveIn -= dt) > 0) return;
    nextWaveIn = WAVES.pause;
    startWave();
  }

  /* ---------- desenho ---------- */
  function drawRock(ctx, rock, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.scale(rock.r, rock.r);
    ctx.beginPath();
    rock.outline.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = ROCK_FILL;
    ctx.fill();
    ctx.strokeStyle = 'rgba(185, 166, 255, 0.25)';
    ctx.lineWidth = 6 / rock.r;
    ctx.stroke();
    ctx.strokeStyle = ROCK_LINE;
    ctx.lineWidth = 1.8 / rock.r;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(185, 166, 255, 0.35)';
    for (const [cx, cy, cr] of rock.craters) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    update(dt) {
      kit.updateEffects(dt);
      kit.updateLifecycle(dt, respawn);
      hyperspaceIn = Math.max(0, hyperspaceIn - dt);
      for (const thing of [...kit.playerShots, ...kit.enemyShots, ...kit.capsules]) wrapInside(thing, view.width, view.height);
      if (ship.alive) {
        fly(dt);
        kit.collectPowerups(ship);
      }
      updateRocks(dt);
      scheduleRaiders(dt);
      for (const raider of raiders) {
        updateRaider(raider, dt, { view, player: ship, rng, enemyShots: kit.enemyShots });
        if (raider.flash > 0) raider.flash -= dt;
      }
      resolveCollisions();
      removeDead(rocks);
      rocks.push(...fragments);
      fragments = [];
      removeDead(raiders);
      advanceWaves(dt);
    },

    render(ctx, time) {
      ctx.save();
      kit.shake.apply(ctx);
      kit.stars.draw(ctx, view, time);
      for (const rock of rocks) forEachWrappedCopy(rock, view.width, view.height, (x, y) => drawRock(ctx, rock, x, y));
      for (const raider of raiders) sprites.drawShip(ctx, raider.design, { x: raider.x, y: raider.y, radius: raider.r, angle: raider.angle, thrust: 0.6, flash: raider.flash > 0 });
      if (ship.alive && kit.guard.visibleAt(time))
        forEachWrappedCopy(ship, view.width, view.height, (x, y) => {
          sprites.drawShip(ctx, ship.design, { x, y, radius: ship.r, angle: ship.angle, thrust: ship.thrusting ? 1 : 0 });
          kit.drawShield(ctx, { ...ship, x, y }, time);
        });
      kit.drawEffects(ctx, time);
      ctx.restore();
    },

    hud: () =>
      kit.hud([
        { id: 'wave', label: t('Onda'), value: String(Math.max(1, wave)) },
        { id: 'hyper', label: t('Hiperespaço'), gauge: 1 - hyperspaceIn / HYPERSPACE.cooldown }
      ]),
    get over() {
      return kit.over;
    },
    get score() {
      return kit.score.score;
    }
  };
}
