/**
 * A formação Vandull: uma grade de naves que marcha de lado em batidas, desce ao bater na borda e
 * acelera conforme vai perdendo naves. Lógica pura, sem desenho.
 */
import { clamp, lerp } from '../../shared/arcade/math.js';
import { FORMATION, INVADERS } from './config.js';
import { ENEMIES } from '../../shared/arcade/factions.js';

export function createFormation(wave, viewWidth) {
  const { rows, columns, spacingX, spacingY } = FORMATION,
    top = Math.min(FORMATION.lowestTop, FORMATION.top + (wave - 1) * FORMATION.lowerPerWave),
    left = (viewWidth - (columns - 1) * spacingX) / 2,
    ships = [];
  rows.forEach((kind, row) => {
    for (let column = 0; column < columns; column++)
      ships.push({ kind, row, column, x: left + column * spacingX, y: top + row * spacingY, r: INVADERS[kind].radius, hp: 1, design: ENEMIES[kind].design });
  });
  return { ships, total: ships.length, direction: 1, beatIn: 0, frame: 0, dropNext: false, wave };
}

export const aliveShips = formation => formation.ships.filter(ship => !ship.dead);

/** Tempo entre batidas: devagar com a formação cheia, frenético com poucas naves. */
export function beatInterval(formation) {
  const alive = aliveShips(formation).length,
    full = lerp(FORMATION.interval.fastest, FORMATION.interval.slowest, alive / formation.total);
  return full / (1 + (formation.wave - 1) * FORMATION.waveSpeedup);
}

/**
 * Avança a marcha. Devolve true no passo em que houve uma batida (para o som e a animação).
 * Ao bater na borda, a próxima batida desce em vez de andar de lado e inverte o sentido.
 */
export function marchFormation(formation, dt, viewWidth) {
  if ((formation.beatIn -= dt) > 0) return false;
  formation.beatIn = beatInterval(formation);
  formation.frame = 1 - formation.frame;
  const alive = aliveShips(formation);
  if (formation.dropNext) {
    for (const ship of alive) ship.y += FORMATION.drop;
    formation.direction = -formation.direction;
    formation.dropNext = false;
  } else {
    for (const ship of alive) ship.x += formation.direction * FORMATION.stepX;
    formation.dropNext = alive.some(ship =>
      formation.direction > 0 ? ship.x + ship.r + FORMATION.stepX > viewWidth - FORMATION.margin : ship.x - ship.r - FORMATION.stepX < FORMATION.margin
    );
  }
  return true;
}

/** A nave mais baixa de cada coluna (só ela pode atirar). */
export function shootersOf(formation) {
  const lowest = new Map();
  for (const ship of aliveShips(formation)) if (!lowest.has(ship.column) || ship.y > lowest.get(ship.column).y) lowest.set(ship.column, ship);
  return [...lowest.values()];
}

/** A linha mais baixa que a formação já alcançou (para saber se invadiu). */
export const formationBottom = formation => Math.max(...aliveShips(formation).map(ship => ship.y + ship.r), 0);

/** Escolhe quem atira: metade das vezes o mais perto do jogador, senão qualquer um. */
export function pickShooter(formation, playerX, rng, aimChance) {
  const shooters = shootersOf(formation);
  if (!shooters.length) return null;
  if (rng() < aimChance) return shooters.reduce((best, ship) => (Math.abs(ship.x - playerX) < Math.abs(best.x - playerX) ? ship : best));
  return shooters[Math.floor(clamp(rng(), 0, 0.999) * shooters.length)];
}
