/**
 * O chão: colinas suaves de grama, a clareira plana de terra em volta da fábrica, trilhas saindo dela e
 * morros na borda do mapa (o limite natural da floresta). Funções puras de (x, z).
 */
import { fbm, n2 } from '../../../shared/noise.js';
import { clamp, lerp } from '../../../shared/arcade/math.js';
import { WORLD } from '../config.js';

const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const TRAILS = 4; // trilhas de terra saindo da fábrica
const TRAIL_WIDTH = 2.2;

export function heightAt(x, z) {
  const d = Math.hypot(x, z),
    away = smoothstep(WORLD.flatten * 0.6, WORLD.flatten, d),
    hills = fbm(x / 140 + 3, z / 140 - 7, 3) * 9 + fbm(x / 45, z / 45, 2) * 1.6,
    rim = smoothstep(WORLD.radius - 60, WORLD.radius + 40, d) * 34;
  return hills * away + rim;
}

/** Distância até a trilha mais perto (trilhas retas saindo do centro, levemente onduladas). */
function trailDistance(x, z) {
  const d = Math.hypot(x, z),
    angle = Math.atan2(z, x) + Math.sin(d / 40) * 0.08,
    sector = (Math.PI * 2) / TRAILS,
    off = Math.abs(((angle % sector) + sector) % sector - sector / 2) - sector / 2;
  return Math.abs(Math.sin(off) * d);
}

/** Cor do chão [r, g, b] de 0 a 1: terra na clareira e nas trilhas, grama com manchas no resto. */
export function groundColor(x, z) {
  const d = Math.hypot(x, z),
    patch = 0.5 + 0.5 * n2(x / 18, z / 18),
    grain = 0.03 * n2(x * 0.9, z * 0.9),
    grass = [lerp(0.22, 0.3, patch) + grain, lerp(0.46, 0.55, patch) + grain, lerp(0.2, 0.25, patch)],
    dirt = [0.62 + grain, 0.48 + grain, 0.33 + grain],
    clearing = 1 - smoothstep(WORLD.clearing - 6, WORLD.clearing + 2, d),
    trail = d > WORLD.clearing - 4 ? 1 - smoothstep(TRAIL_WIDTH * 0.6, TRAIL_WIDTH, trailDistance(x, z)) : 0,
    mix = Math.max(clearing, trail * (1 - smoothstep(WORLD.radius - 80, WORLD.radius - 40, d)));
  return grass.map((g, i) => lerp(g, dirt[i], mix));
}

/** Leva (x, z) de volta para dentro do mapa. */
export function confineToWorld(position, margin = 12) {
  const d = Math.hypot(position.x, position.z),
    max = WORLD.radius - margin;
  if (d <= max) return;
  position.x *= max / d;
  position.z *= max / d;
}
