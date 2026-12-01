/**
 * Uma partida do Invasão Vandull: a frota Vandull desce em formação; o caça anda de lado no chão,
 * protegido por rochas que se desfazem. Um saqueador pirata cruza o alto da tela de vez em quando e
 * vale pontos-surpresa. A formação chegou ao chão: fim de jogo.
 */
import { createRunKit } from '../../shared/arcade/kit.js';
import { clamp, lerp, randomBetween, pickOne } from '../../shared/arcade/math.js';
import { forEachHit, overlaps, removeDead } from '../../shared/arcade/entities.js';
import { hitTarget, shootAt } from '../../shared/arcade/weapons.js';
import { ENEMIES } from '../../shared/arcade/factions.js';
import { createFormation, marchFormation, aliveShips, pickShooter, formationBottom } from './formation.js';
import { createBunkers, shotHitsBunker, scrapeBunkers, drawBunkers } from './bunkers.js';
import { VIEW, PLAYER, SHOT, RESPAWN_PROTECTION, EXTRA_LIFE_EVERY, INVADERS, INVASION_LINE, ENEMY_FIRE, MARCH_NOTES, RAIDER } from './config.js';

const FACING_DOWN = Math.PI;
const FLAP = 0.82; // largura das naves na batida "asas fechadas"
const NEXT_WAVE_PAUSE = 1.6;
const GROUND = 'rgba(95, 242, 255, 0.35)';

export function createRun(env) {
  const { fighter, input, audio, sprites, banner } = env;
  const rng = Math.random,
    kit = createRunKit(env, { lives: 3, extraLifeEvery: EXTRA_LIFE_EVERY }),
    ship = { x: VIEW.width / 2, y: PLAYER.y, vx: 0, r: PLAYER.radius, angle: 0, design: fighter.design, alive: true },
    speed = lerp(PLAYER.speed.slow, PLAYER.speed.fast, fighter.speed),
    bunkers = createBunkers(VIEW.width);
  let wave = 1,
    formation = createFormation(wave, VIEW.width),
    raider = null,
    raiderIn = randomBetween(rng, RAIDER.every[0], RAIDER.every[1]),
    enemyFireIn = 1.5,
    nextWaveIn = 0,
    note = 0;
  kit.guard.respawn(RESPAWN_PROTECTION);
  banner('Os Vandull chegaram!', 'warn');

  /* ---------- jogador ---------- */
  function drive(dt) {
    const wish = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    ship.vx = wish * speed;
    ship.x = clamp(ship.x + ship.vx * dt, PLAYER.margin, VIEW.width - PLAYER.margin);
    ship.angle = wish * 0.12;
    if (input.isDown('fire')) kit.firePlayer({ ...ship, angle: 0 }, { speed: SHOT.speed, life: SHOT.life });
  }

  function respawn() {
    Object.assign(ship, { x: VIEW.width / 2, alive: true });
    kit.enemyShots.length = 0;
    kit.guard.respawn(RESPAWN_PROTECTION);
  }

  /* ---------- inimigos ---------- */
  function march(dt) {
    if (!marchFormation(formation, dt, VIEW.width)) return;
    const frequency = MARCH_NOTES[note++ % MARCH_NOTES.length];
    audio.play('march', { from: frequency, to: frequency * 0.92 });
    for (const invader of aliveShips(formation)) scrapeBunkers(bunkers, invader);
    if (formationBottom(formation) >= INVASION_LINE) invade();
  }

  function invade() {
    if (!ship.alive) return;
    banner('Invasão!', 'warn');
    ship.alive = false;
    kit.explode(ship, ship.design, { big: true });
    kit.endGame();
  }

  function enemyFire(dt) {
    if ((enemyFireIn -= dt) > 0) return;
    enemyFireIn = randomBetween(rng, ENEMY_FIRE.every[0], ENEMY_FIRE.every[1]) / (1 + (wave - 1) * 0.08);
    if (kit.enemyShots.length >= ENEMY_FIRE.maxShots + Math.floor(wave / 2) || !ship.alive) return;
    const shooter = pickShooter(formation, ship.x, rng, ENEMY_FIRE.aimChance);
    if (!shooter) return;
    kit.enemyShots.push(shootAt({ x: shooter.x, y: shooter.y + shooter.r }, FACING_DOWN, { speed: ENEMY_FIRE.speed + wave * ENEMY_FIRE.speedPerWave, color: '#ff5a4a' }));
    audio.play('enemyShoot');
  }

  function flyRaider(dt) {
    if (!raider) {
      if ((raiderIn -= dt) > 0) return;
      const fromLeft = rng() < 0.5;
      raider = { x: fromLeft ? -30 : VIEW.width + 30, y: RAIDER.y, r: RAIDER.radius, hp: 1, vx: (fromLeft ? 1 : -1) * RAIDER.speed, vy: 0, design: ENEMIES[RAIDER.kind].design };
      return;
    }
    raider.x += raider.vx * dt;
    if (raider.x < -40 || raider.x > VIEW.width + 40) endRaider();
  }
  function endRaider() {
    raider = null;
    raiderIn = randomBetween(rng, RAIDER.every[0], RAIDER.every[1]);
  }

  /* ---------- colisões ---------- */
  function resolveShots() {
    for (const shot of [...kit.playerShots, ...kit.enemyShots]) if (shotHitsBunker(bunkers, shot)) shot.dead = true;
    forEachHit(kit.playerShots, formation.ships, (shot, invader) => hitTarget(shot, invader) && destroyInvader(invader));
    if (raider) forEachHit(kit.playerShots, [raider], (shot, target) => hitTarget(shot, target) && destroyRaider(target));
    forEachHit(kit.playerShots, kit.enemyShots, (mine, theirs) => {
      mine.dead = theirs.dead = true; // tiro com tiro se anula
      kit.particles.burst(mine.x, mine.y, { count: 6, speed: 80, colors: ['#ffffff', '#ff5a4a'], life: 0.3 });
    });
    if (!ship.alive) return;
    for (const shot of kit.enemyShots)
      if (!shot.dead && overlaps(shot, ship)) {
        shot.dead = true;
        if (kit.hitPlayer(ship)) ship.alive = false;
        if (!ship.alive) return;
      }
  }

  function destroyInvader(invader) {
    invader.dead = true;
    kit.explode(invader, invader.design);
    kit.award(INVADERS[invader.kind].points, invader.x, invader.y);
  }
  function destroyRaider(target) {
    const points = pickOne(rng, RAIDER.points);
    kit.explode(target, target.design, { big: true });
    kit.award(points, target.x, target.y);
    endRaider();
  }

  function advanceWave(dt) {
    if (aliveShips(formation).length) return;
    if (nextWaveIn <= 0) nextWaveIn = NEXT_WAVE_PAUSE;
    if ((nextWaveIn -= dt) > 0) return;
    wave++;
    formation = createFormation(wave, VIEW.width);
    banner(`Onda ${wave}`);
  }

  return {
    update(dt) {
      kit.updateEffects(dt);
      kit.updateLifecycle(dt, respawn);
      if (ship.alive) drive(dt);
      march(dt);
      enemyFire(dt);
      flyRaider(dt);
      resolveShots();
      removeDead(formation.ships);
      advanceWave(dt);
    },

    render(ctx, time) {
      ctx.save();
      kit.shake.apply(ctx);
      kit.stars.draw(ctx, VIEW, time);
      ctx.strokeStyle = GROUND;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, PLAYER.y + PLAYER.radius + 14);
      ctx.lineTo(VIEW.width, PLAYER.y + PLAYER.radius + 14);
      ctx.stroke();
      drawBunkers(ctx, bunkers);
      const squash = formation.frame ? FLAP : 1;
      for (const invader of formation.ships) sprites.drawShip(ctx, invader.design, { x: invader.x, y: invader.y, radius: invader.r, angle: FACING_DOWN, squash });
      if (raider) sprites.drawShip(ctx, raider.design, { x: raider.x, y: raider.y, radius: raider.r, angle: Math.sign(raider.vx) * (Math.PI / 2), thrust: 0.8 });
      if (ship.alive && kit.guard.visibleAt(time)) {
        sprites.drawShip(ctx, ship.design, { x: ship.x, y: ship.y, radius: ship.r, angle: ship.angle, thrust: 0.35 });
        kit.drawShield(ctx, ship, time);
      }
      kit.drawEffects(ctx);
      ctx.restore();
    },

    hud: () => kit.hud([{ id: 'wave', label: 'Onda', value: String(wave) }]),
    get over() {
      return kit.over;
    },
    get score() {
      return kit.score.score;
    }
  };
}
