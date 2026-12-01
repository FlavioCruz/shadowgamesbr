/**
 * Matemática pequena e pura, usada por todos os jogos de arcade.
 * Convenção de ângulo: 0 aponta para cima e cresce no sentido horário (o mesmo do canvas girado),
 * porque as naves são desenhadas com o nariz para cima.
 */
export const TAU = Math.PI * 2;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const lerp = (from, to, t) => from + (to - from) * t;

/** Leva o valor para [0, size): para mundos que dão a volta nas bordas. */
export const wrap = (value, size) => ((value % size) + size) % size;

/** Vetor de comprimento 1 na direção do ângulo. */
export const heading = angle => ({ x: Math.sin(angle), y: -Math.cos(angle) });

/** Ângulo que aponta de `from` para `to`. */
export const angleTowards = (from, to) => Math.atan2(to.x - from.x, -(to.y - from.y));

/** Menor giro para ir do ângulo `from` ao `to`, em (-π, π]. */
export const angleDelta = (from, to) => wrap(to - from + Math.PI, TAU) - Math.PI;

export const distanceSquared = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** Gira o ponto (x, y) pelo ângulo (sentido horário na tela). */
export const rotatePoint = (x, y, angle) => {
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
};

/** Gerador pseudoaleatório com semente (mulberry32): a mesma semente dá sempre a mesma sequência. */
export function createRng(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomBetween = (rng, min, max) => min + (max - min) * rng();
export const randomInt = (rng, min, max) => Math.floor(randomBetween(rng, min, max + 1));
export const pickOne = (rng, list) => list[Math.floor(rng() * list.length)];
export const chance = (rng, probability) => rng() < probability;

/** Escolhe uma chave de `weights` ({ chave: peso }) com probabilidade proporcional ao peso. */
export function pickWeighted(rng, weights) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  let roll = rng() * entries.reduce((sum, [, w]) => sum + w, 0);
  for (const [key, w] of entries) if ((roll -= w) < 0) return key;
  return entries[entries.length - 1][0];
}
