/**
 * As rochas do cinturão: polígonos irregulares que giram e flutuam; um tiro parte a rocha em duas
 * menores (as pequenas viram poeira). Lógica pura, sem desenho.
 */
import { TAU, randomBetween, distanceSquared } from '../../shared/arcade/math.js';
import { ROCKS } from './config.js';

const CORNERS = [9, 13];
const ROUGHNESS = [0.72, 1.12]; // quanto cada canto foge do raio

export function createRock(size, x, y, rng, speedBoost = 1) {
  const { radius, speed } = ROCKS[size],
    direction = rng() * TAU,
    velocity = randomBetween(rng, speed[0], speed[1]) * speedBoost,
    corners = Math.round(randomBetween(rng, CORNERS[0], CORNERS[1]));
  return {
    size,
    x,
    y,
    r: radius,
    hp: 1,
    vx: Math.sin(direction) * velocity,
    vy: -Math.cos(direction) * velocity,
    angle: rng() * TAU,
    spin: randomBetween(rng, -1, 1),
    outline: Array.from({ length: corners }, (_, i) => {
      const a = (i / corners) * TAU,
        reach = randomBetween(rng, ROUGHNESS[0], ROUGHNESS[1]);
      return [Math.sin(a) * reach, -Math.cos(a) * reach];
    }),
    craters: Array.from({ length: size }, () => [randomBetween(rng, -0.4, 0.4), randomBetween(rng, -0.4, 0.4), randomBetween(rng, 0.12, 0.24)])
  };
}

/** Os pedaços de uma rocha atingida (nenhum, se ela já era pequena). */
export function splitRock(rock, rng, speedBoost = 1) {
  if (rock.size <= 1) return [];
  return [0, 1].map(() => createRock(rock.size - 1, rock.x, rock.y, rng, speedBoost));
}

/** Rochas de uma onda, longe de onde o jogador está. */
export function createWave(wave, view, rng, avoid, { firstRocks, extraPerWave, maxRocks, speedPerWave, safeDistance }) {
  const count = Math.min(maxRocks, firstRocks + (wave - 1) * extraPerWave),
    boost = 1 + (wave - 1) * speedPerWave,
    rocks = [];
  while (rocks.length < count) {
    const spot = { x: rng() * view.width, y: rng() * view.height };
    if (distanceSquared(spot, avoid) < safeDistance * safeDistance) continue;
    rocks.push(createRock(3, spot.x, spot.y, rng, boost));
  }
  return rocks;
}
