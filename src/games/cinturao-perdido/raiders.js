/**
 * Naves inimigas do cinturão. Piratas (Caveira e Corsário) atravessam a tela em zigue-zague atirando
 * e vão embora pelo outro lado; a Lâmina Vandull caça o jogador até ser abatida.
 */
import { ENEMIES } from '../../shared/arcade/factions.js';
import { angleTowards, angleDelta, clamp, heading, randomBetween, wrap } from '../../shared/arcade/math.js';
import { shootAt } from '../../shared/arcade/weapons.js';
import { RAIDERS, RAID_SCHEDULE } from './config.js';

const ENTRY_BAND = [0.15, 0.85]; // faixa da altura da tela por onde entram
const ZIGZAG_SLANT = 0.6; // fração da velocidade que vira subida/descida

export function createRaider(kind, view, rng) {
  const stats = RAIDERS[kind],
    fromLeft = rng() < 0.5,
    direction = fromLeft ? 1 : -1;
  return {
    kind,
    stats,
    design: ENEMIES[kind].design,
    x: fromLeft ? -stats.radius : view.width + stats.radius,
    y: view.height * randomBetween(rng, ENTRY_BAND[0], ENTRY_BAND[1]),
    r: stats.radius,
    hp: stats.hp,
    vx: direction * stats.speed,
    vy: 0,
    angle: (direction * Math.PI) / 2,
    direction,
    fireTimer: stats.fireEvery || 0,
    turnTimer: 0
  };
}

/** world = { view, player, rng, enemyShots } */
export function updateRaider(raider, dt, world) {
  if (raider.stats.moves === 'chase') chase(raider, dt, world);
  else zigzag(raider, dt, world);
  if (raider.stats.fireEvery && world.player.alive && (raider.fireTimer -= dt) <= 0) {
    raider.fireTimer = raider.stats.fireEvery;
    const aim = angleTowards(raider, world.player) + randomBetween(world.rng, -1, 1) * raider.stats.aimError;
    world.enemyShots.push(shootAt(raider, aim, { speed: raider.stats.shotSpeed, color: '#ffb02e', life: 2 }));
  }
}

function zigzag(raider, dt, { view, rng }) {
  if ((raider.turnTimer -= dt) <= 0) {
    raider.turnTimer = randomBetween(rng, RAID_SCHEDULE.zigzagEvery[0], RAID_SCHEDULE.zigzagEvery[1]);
    raider.vy = randomBetween(rng, -ZIGZAG_SLANT, ZIGZAG_SLANT) * raider.stats.speed;
  }
  raider.x += raider.vx * dt;
  raider.y = wrap(raider.y + raider.vy * dt, view.height);
  raider.angle = Math.atan2(raider.vx, -raider.vy);
  // atravessou a tela inteira: foi embora
  if ((raider.direction > 0 && raider.x > view.width + raider.r) || (raider.direction < 0 && raider.x < -raider.r)) raider.dead = true;
}

function chase(raider, dt, { view, player }) {
  if (player.alive) raider.angle += clamp(angleDelta(raider.angle, angleTowards(raider, player)), -raider.stats.turn * dt, raider.stats.turn * dt);
  const direction = heading(raider.angle);
  raider.vx = direction.x * raider.stats.speed;
  raider.vy = direction.y * raider.stats.speed;
  raider.x = wrap(raider.x + raider.vx * dt, view.width);
  raider.y = wrap(raider.y + raider.vy * dt, view.height);
}

/** Que tipos já podem aparecer nesta onda. */
export const raiderKindsFor = wave => Object.keys(RAIDERS).filter(kind => wave >= RAIDERS[kind].firstWave);
