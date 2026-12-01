/**
 * O que aparece no cânion: naves piratas e Vandull, depósitos de combustível e barreiras piratas.
 * Os inimigos ficam parados até o caça chegar perto ("acordar"); aí os de patrulha vão de uma parede
 * à outra, as Lâminas cruzam a fenda de um lado ao outro e os Ceifadores atiram.
 */
import { ENEMIES } from '../../shared/arcade/factions.js';
import { angleTowards } from '../../shared/arcade/math.js';
import { shootAt } from '../../shared/arcade/weapons.js';
import { FOES, DEPOT, GATE, VIEW } from './config.js';
import { edgeY, passagesOf } from './canyon.js';

const FACING_DOWN = Math.PI;
const BANK = 0.25;
const CROSS_START_OUTSIDE = 40; // a Lâmina nasce fora da tela, do lado de onde vem
const CROSS_LEAVE_OUTSIDE = 80;

/** Cria a coisa de um ponto de nascimento da seção (k é a borda absoluta). */
export function createFoe(spawn, k) {
  const y = edgeY(k);
  if (spawn.kind === 'gate') return { kind: 'gate', y, hp: GATE.hp, maxHp: GATE.hp, r: GATE.thickness };
  if (spawn.kind === 'depot') return { kind: 'depot', x: spawn.x, y, r: DEPOT.radius, hp: DEPOT.hp };
  const stats = FOES[spawn.kind],
    x = stats.moves === 'cross' ? (spawn.dir > 0 ? -CROSS_START_OUTSIDE : VIEW.width + CROSS_START_OUTSIDE) : spawn.x;
  return {
    kind: spawn.kind,
    design: ENEMIES[spawn.kind].design,
    stats,
    x,
    y,
    r: stats.radius,
    hp: stats.hp,
    dir: spawn.dir,
    vx: 0,
    vy: 0,
    angle: FACING_DOWN,
    awake: false,
    fireTimer: stats.fireEvery || 0
  };
}

/** Um passo de um inimigo. world = { player, canyon, enemyShots }. */
export function updateFoe(foe, dt, { player, canyon, enemyShots }) {
  if (!foe.awake) foe.awake = player.y - foe.y < foe.stats.wake && player.y > foe.y;
  if (!foe.awake) return;
  if (foe.stats.moves === 'cross') cross(foe, dt);
  else patrol(foe, dt, canyon);
  foe.angle = FACING_DOWN - foe.dir * BANK * Math.min(1, Math.abs(foe.vx) / 60);
  if (foe.stats.fireEvery && player.alive && (foe.fireTimer -= dt) <= 0) {
    foe.fireTimer = foe.stats.fireEvery;
    enemyShots.push(shootAt(foe, angleTowards(foe, player), { speed: foe.stats.shotSpeed, color: '#ff6a4a' }));
  }
}

function cross(foe, dt) {
  foe.vx = foe.dir * foe.stats.speed;
  foe.x += foe.vx * dt;
  if (foe.x < -CROSS_LEAVE_OUTSIDE || foe.x > VIEW.width + CROSS_LEAVE_OUTSIDE) foe.dead = true;
}

/** Vai e volta entre as paredes do trecho em que está. */
function patrol(foe, dt, canyon) {
  foe.vx = foe.dir * foe.stats.speed;
  const nextX = foe.x + foe.vx * dt,
    passage = passagesOf(canyon.channelAt(foe.y)).find(([left, right]) => foe.x >= left && foe.x <= right);
  if (!passage || nextX - foe.r < passage[0] || nextX + foe.r > passage[1]) foe.dir = -foe.dir;
  else foe.x = nextX;
}

/** A barreira ocupa o canal inteiro na altura dela. */
export function touchesGate(gate, thing, canyon) {
  if (Math.abs(thing.y - gate.y) > gate.r + thing.r) return false;
  const channel = canyon.channelAt(gate.y);
  return thing.x + thing.r > channel.center - channel.width / 2 && thing.x - thing.r < channel.center + channel.width / 2;
}
