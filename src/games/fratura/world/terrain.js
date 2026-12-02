/**
 * O chão da lua: dunas de poeira, crateras redondas (sempre as mesmas) e a área plana do posto, subindo
 * em paredões na borda do mapa. Funções puras de (x, z).
 */
import { fbm, n2 } from '../../../shared/noise.js';
import { clamp, createRng, randomBetween } from '../../../shared/arcade/math.js';
import { WORLD, BASE } from '../config.js';

const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/* crateras: centro, raio e profundidade (longe do posto) */
export const CRATERS = (() => {
  const rng = createRng(WORLD.seed * 7 + 3),
    list = [];
  while (list.length < 22) {
    const angle = rng() * Math.PI * 2,
      d = randomBetween(rng, 45, WORLD.radius - 30),
      r = randomBetween(rng, 9, 30);
    const crater = { x: Math.cos(angle) * d, z: Math.sin(angle) * d, r, depth: r * randomBetween(rng, 0.18, 0.28) };
    if (list.every(c => Math.hypot(c.x - crater.x, c.z - crater.z) > c.r + crater.r + 6)) list.push(crater);
  }
  return list;
})();

/** Perfil de uma cratera: fundo côncavo e uma borda levantada. */
function craterShape(d, r, depth) {
  if (d > r * 1.45) return 0;
  const u = d / r;
  if (u < 1) return -depth * (1 - u * u) + depth * 0.3 * u ** 6;
  return depth * 0.3 * Math.max(0, 1 - (u - 1) / 0.45) ** 2;
}

export function heightAt(x, z) {
  const d = Math.hypot(x - BASE.x, z - BASE.z),
    away = smoothstep(BASE.radius + 4, BASE.radius + 26, d),
    dunes = fbm(x / 120 + 5, z / 120 - 2, 3) * 7 + fbm(x / 30, z / 30, 2) * 0.8,
    rim = smoothstep(WORLD.radius - 50, WORLD.radius + 40, Math.hypot(x, z)) * 40;
  let craters = 0;
  for (const c of CRATERS) craters += craterShape(Math.hypot(x - c.x, z - c.z), c.r, c.depth);
  return (dunes + craters) * away + rim;
}

/** Cor do chão [r, g, b] de 0 a 1: poeira cinza-ocre, mais escura no fundo das crateras, lisa no posto. */
export function groundColor(x, z) {
  const patch = 0.5 + 0.5 * n2(x / 22, z / 22),
    grain = 0.035 * n2(x * 0.8, z * 0.8),
    low = clamp(-heightAt(x, z) / 6, 0, 1),
    pad = 1 - smoothstep(BASE.radius, BASE.radius + 3, Math.hypot(x - BASE.x, z - BASE.z));
  const dust = [0.42 + 0.07 * patch + grain, 0.37 + 0.05 * patch + grain, 0.35 + 0.04 * patch + grain],
    dark = [0.25, 0.23, 0.25],
    concrete = [0.5, 0.52, 0.56];
  return dust.map((v, i) => {
    const c = v + (dark[i] - v) * low * 0.8;
    return c + (concrete[i] - c) * pad;
  });
}

/** Leva (x, z) de volta para dentro do mapa. */
export function confineToWorld(position, margin = 14) {
  const d = Math.hypot(position.x, position.z),
    max = WORLD.radius - margin;
  if (d <= max) return;
  position.x *= max / d;
  position.z *= max / d;
}
