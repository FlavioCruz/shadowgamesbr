/** Relevo do chão e espessura natural da neve em qualquer ponto do continente. */
import { clamp, lerp, smoothstep } from '../core/math.js';
import { n2, fbm } from '../core/noise.js';
import { MAP_HALF } from '../config/constants.js';
import { lvl, levelSnowAt, levelRelief } from './level.js';

function groundRaw(x, z) {
  let h = 700 + 600 * fbm(x * 2.5e-6, z * 2.5e-6, 3);
  const belt = smoothstep(-0.05, 0.45, n2(x * 4e-6 + 11.3, z * 4e-6 - 7.7)),
    rr = 1 - Math.abs(n2(x * 1.6e-5 + 3.1, z * 1.6e-5 + 9.4)),
    r2 = 1 - Math.abs(n2(x * 5e-5 - 2, z * 5e-5 + 5));
  h += belt * (rr * rr * rr * 1800 + r2 * r2 * 400 * rr);
  h += fbm(x / 3000, z / 3000, 4) * 140;
  h += fbm(x / 180 + 0.5, z / 180 + 0.3, 3) * 7 + n2(x / 23 + 1.7, z / 23 + 0.2) * 0.9;
  return h;
}
export const BASE_HEIGHT = groundRaw(0, 0);
export function groundAt(x, z) {
  if (lvl.on) return BASE_HEIGHT + levelRelief(x, z); // modo Níveis: o relevo do mapa do nível
  const h = groundRaw(x, z),
    d2 = x * x + z * z;
  if (d2 < 25600) return lerp(BASE_HEIGHT, h, smoothstep(50, 160, Math.sqrt(d2)));
  return h;
}
/* neve-base: rasa na base, centenas de metros a poucos km, quilômetros no interior e uma muralha de gelo na borda */
export function snowBaseAt(x, z) {
  if (lvl.on) return levelSnowAt(x, z); // modo Níveis: só o campo do nível tem neve que conta
  const d = Math.sqrt(x * x + z * z);
  if (d < 55) return 0;
  const R = 0.5 + 0.5 * fbm(x * 1.5e-5 + 4, z * 1.5e-5 - 3, 2),
    rs = 1 - Math.abs(n2(x / 9000 + 3.3, z / 9000 - 1.7)),
    d1 = 0.5 + 0.5 * n2(x / 2500 + 2.2, z / 2500 + 7.1),
    d2 = 0.5 + 0.5 * n2(x / 250 + 1, z / 250 + 3),
    d3 = 0.5 + 0.5 * n2(x / 40 - 2, z / 40 + 5);
  const ws = 0.25 + 0.75 * smoothstep(-0.75, -0.2, n2(x * 4e-5 + 20, z * 4e-5 + 1)),
    rip = 0.5 + 0.5 * Math.sin(x * 0.27 + z * 0.11 + n2(x / 35, z / 35) * 4);
  const ramp = Math.pow(clamp(d / 25000), 1.3),
    edge = smoothstep(MAP_HALF * 0.96, MAP_HALF, Math.max(Math.abs(x), Math.abs(z)));
  let b =
    (Math.pow(R, 1.2) * 1700 + 1500 * Math.pow(rs, 4) + 500 * d1 * d1 + 60 * d2 + 5 * d3) * ws * ramp +
    edge * 5500 +
    0.15 * rip +
    0.02;
  if (d < 130) b *= smoothstep(55, 130, d);
  return b;
}
/** Volume total de neve do continente (m³), estimado por amostragem; no modo Níveis, o do nível. */
export let TOTAL_SNOW = 0;
export const setTotalSnow = v => {
  TOTAL_SNOW = v;
};
{
  let s = 0;
  const n = 220;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      s += snowBaseAt(-MAP_HALF + ((i + 0.5) / n) * 2 * MAP_HALF, -MAP_HALF + ((j + 0.5) / n) * 2 * MAP_HALF);
  TOTAL_SNOW = (s / (n * n)) * (4 * MAP_HALF * MAP_HALF);
}
