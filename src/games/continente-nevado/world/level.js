/**
 * Geometria do modo Níveis: a área jogável é a base (um círculo sem neve) mais o campo de neve, um
 * quadrado ao norte da base. Em volta de tudo, um barranco de neve que não se escava nem conta para a
 * limpeza (é "chão" coberto de neve, fixo). Fora do modo Níveis, nada aqui tem efeito.
 */
import { clamp, smoothstep } from '../core/math.js';
import { n2, fbm } from '../core/noise.js';
import { LEVELS, BASE_R, FIELD_Z0 } from '../config/levels.js';

/** Nível em jogo (on = false no modo Infinito). Campo: x0..x1, z0..z1 (z1 é a borda junto à base). */
export const lvl = { on: false, n: 0, def: null, x0: 0, x1: 0, z0: 0, z1: 0, side: 0, depth: 0, bankH: 0, bankW: 0, total: 0, area: 0 };

/** Monta o nível n (1…LEVELS.length) e calcula o volume total de neve. */
export function setLevel(n) {
  n = clamp(Math.round(n) || 1, 1, LEVELS.length);
  const d = LEVELS[n - 1],
    S = d.side;
  Object.assign(lvl, { on: true, n, def: d, side: S, depth: d.depth, x0: -S / 2, x1: S / 2, z1: -FIELD_Z0, z0: -FIELD_Z0 - S, area: S * S });
  lvl.bankH = Math.max(2.2, d.depth * 1.6 + 1.6);
  lvl.bankW = Math.max(3, lvl.bankH * 1.3);
  // volume total por amostragem fina do campo
  const N = 160,
    cs = S / N;
  let s = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) s += levelSnowAt(lvl.x0 + (i + 0.5) * cs, lvl.z0 + (j + 0.5) * cs);
  lvl.total = s * cs * cs;
  return lvl;
}
export const inField = (x, z) => x >= lvl.x0 && x <= lvl.x1 && z >= lvl.z0 && z <= lvl.z1;
/** Neve natural do campo (m). Montes suaves que acompanham o tamanho do nível; zero fora do campo. */
export function levelSnowAt(x, z) {
  if (!inField(x, z)) return 0;
  const S = lvl.side,
    k = 2.6 / S,
    drift = 0.5 + 0.55 * fbm(x * k + 7.3, z * k - 3.1, 3),
    ripple = 0.5 + 0.5 * Math.sin(x * 0.27 + z * 0.11 + n2(x / 9, z / 9) * 3),
    // a neve começa suave junto à base (dá para entrar no campo andando)
    edge = smoothstep(0, Math.min(5, S * 0.12), lvl.z1 - z);
  return Math.max(0, lvl.depth * (0.45 + 1.1 * drift) * edge + 0.04 * ripple * edge);
}
/** O campo avança um pouco para dentro da base, para os dois se emendarem sem degrau. */
const NECK = 3;
/** Distância (m) de fora até a área jogável (base ∪ campo); ≤ 0 dentro. */
function outside(x, z) {
  const zt = lvl.z1 + NECK,
    od = Math.hypot(x, z) - BASE_R,
    dx = Math.max(lvl.x0 - x, 0, x - lvl.x1),
    dz = Math.max(lvl.z0 - z, 0, z - zt),
    or = dx || dz ? Math.hypot(dx, dz) : -Math.min(x - lvl.x0, lvl.x1 - x, z - lvl.z0, zt - z);
  return Math.min(od, or);
}
/** Barranco fixo em volta da área jogável (m de neve que não se escava). */
export function bankAt(x, z) {
  if (!lvl.on) return 0;
  const o = outside(x, z);
  if (o <= 0) return 0;
  return lvl.bankH * smoothstep(0, lvl.bankW, o) * (0.8 + 0.4 * (0.5 + 0.5 * n2(x / 14 + 3, z / 14 - 8)));
}
/** Dentro da área jogável, a pelo menos `m` metros da borda. */
export const inArea = (x, z, m = 0) => !lvl.on || outside(x, z) <= -m;
/** Empurra o ponto {x, z} de volta para dentro da área jogável (margem m). Devolve se mexeu. */
export function confine(p, m = 1) {
  if (!lvl.on || outside(p.x, p.z) <= -m) return false;
  // candidatos: o ponto mais próximo dentro da base e dentro do campo
  const r = Math.hypot(p.x, p.z),
    rb = Math.max(1, BASE_R - m),
    bx = r > rb ? (p.x / r) * rb : p.x,
    bz = r > rb ? (p.z / r) * rb : p.z,
    fx = clamp(p.x, lvl.x0 + m, Math.max(lvl.x0 + m, lvl.x1 - m)),
    fz = clamp(p.z, lvl.z0 + m, Math.max(lvl.z0 + m, lvl.z1 + NECK - m));
  if (Math.hypot(p.x - bx, p.z - bz) < Math.hypot(p.x - fx, p.z - fz)) {
    p.x = bx;
    p.z = bz;
  } else {
    p.x = fx;
    p.z = fz;
  }
  return true;
}
/** Centro e raio de um quadro que mostra o nível inteiro (base + campo), para o mapa. */
export const levelView = () => ({
  cx: 0,
  cz: (lvl.z0 + BASE_R) / 2,
  r: Math.max((BASE_R - lvl.z0) / 2, lvl.side / 2, BASE_R) + 8
});
