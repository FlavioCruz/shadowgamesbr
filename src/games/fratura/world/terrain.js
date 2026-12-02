/**
 * O chão da lua: dunas de poeira, crateras redondas (sempre as mesmas) e a área plana do posto, subindo
 * em paredões na borda do mapa, mais as crateras das rochas que estouraram (addCrater). Funções de (x, z).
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

/* crateras das rochas que estouraram, num índice por quadrado de DYNAMIC_CELL m */
const DYNAMIC_CELL = 16;
const dynamic = [],
  dynamicGrid = new Map();
const cellOf = (x, z) => `${Math.floor(x / DYNAMIC_CELL)},${Math.floor(z / DYNAMIC_CELL)}`;
/** Uma cratera nova ({ x, z, r, depth }): o chão afunda ali (a borda vai até 1,45 × r). */
export function addCrater(crater) {
  dynamic.push(crater);
  const reach = crater.r * 1.45,
    i0 = Math.floor((crater.x - reach) / DYNAMIC_CELL),
    i1 = Math.floor((crater.x + reach) / DYNAMIC_CELL),
    j0 = Math.floor((crater.z - reach) / DYNAMIC_CELL),
    j1 = Math.floor((crater.z + reach) / DYNAMIC_CELL);
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      const key = `${i},${j}`;
      if (!dynamicGrid.has(key)) dynamicGrid.set(key, []);
      dynamicGrid.get(key).push(crater);
    }
}
export const dynamicCraters = () => dynamic;
/** Quanto as crateras das rochas estouradas afundam o chão em (x, z), e o quanto está queimado (0 a 1). */
function dynamicAt(x, z) {
  let height = 0,
    scorch = 0;
  for (const c of dynamicGrid.get(cellOf(x, z)) || []) {
    const d = Math.hypot(x - c.x, z - c.z);
    height += craterShape(d, c.r, c.depth);
    scorch = Math.max(scorch, 1 - clamp(d / (c.r * 1.3), 0, 1));
  }
  return { height, scorch };
}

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
  return (dunes + craters) * away + rim + dynamicAt(x, z).height;
}

/** Cor do chão [r, g, b] de 0 a 1: poeira cinza-ocre, mais escura no fundo das crateras, lisa no posto. */
export function groundColor(x, z) {
  const patch = 0.5 + 0.5 * n2(x / 22, z / 22),
    grain = 0.035 * n2(x * 0.8, z * 0.8),
    low = clamp(-heightAt(x, z) / 6, 0, 1),
    pad = 1 - smoothstep(BASE.radius, BASE.radius + 3, Math.hypot(x - BASE.x, z - BASE.z));
  const dust = [0.42 + 0.07 * patch + grain, 0.37 + 0.05 * patch + grain, 0.35 + 0.04 * patch + grain],
    dark = [0.25, 0.23, 0.25],
    concrete = [0.5, 0.52, 0.56],
    burnt = [0.1, 0.08, 0.08],
    { scorch } = dynamicAt(x, z);
  return dust.map((v, i) => {
    const c = v + (dark[i] - v) * low * 0.8;
    return c + (concrete[i] - c) * pad + (burnt[i] - c) * Math.min(1, scorch * 1.3);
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
