/**
 * Ruído e sorteio com semente, só com soma, multiplicação e arredondamento (nada de seno ou potência):
 * a mesma semente gera o mesmo mundo em qualquer navegador — é o que deixa o multijogador mandar só a
 * semente do mapa em vez do mapa inteiro.
 */

/** Sorteio com semente (mulberry32). rng() → [0, 1). */
export function makeRng(seed) {
  let a = seed >>> 0 || 1;
  const rng = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (lo, hi) => lo + (hi - lo) * rng();
  rng.int = (lo, hi) => lo + Math.floor((hi - lo + 1) * rng());
  rng.pick = list => list[Math.floor(rng() * list.length)];
  rng.chance = p => rng() < p;
  return rng;
}

/** Número inteiro → [0, 1), estável (para variar voxels, árvores…). */
export function hash3(x, y, z, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647) + Math.imul(seed | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const GX = [1, -1, 1, -1, 1, -1, 0, 0, 0.7071, -0.7071, 0.7071, -0.7071],
  GY = [1, 1, -1, -1, 0, 0, 1, -1, 0.7071, 0.7071, -0.7071, -0.7071];

/** Ruído de gradiente 2D com semente. noise(x, y) → aproximadamente [-1, 1]. */
export function makeNoise2(seed) {
  const perm = new Uint16Array(512);
  const p = [...Array(256).keys()];
  const rng = makeRng(seed);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  function noise(x, y) {
    const X = Math.floor(x),
      Y = Math.floor(y),
      xf = x - X,
      yf = y - Y,
      xi = X & 255,
      yi = Y & 255;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10),
      v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const a = perm[xi + perm[yi]] % 12,
      b = perm[xi + 1 + perm[yi]] % 12,
      c = perm[xi + perm[yi + 1]] % 12,
      d = perm[xi + 1 + perm[yi + 1]] % 12;
    const ga = GX[a] * xf + GY[a] * yf,
      gb = GX[b] * (xf - 1) + GY[b] * yf,
      gc = GX[c] * xf + GY[c] * (yf - 1),
      gd = GX[d] * (xf - 1) + GY[d] * (yf - 1);
    const top = ga + (gb - ga) * u,
      bot = gc + (gd - gc) * u;
    return (top + (bot - top) * v) * 1.4;
  }
  /** Soma de oitavas (fbm), normalizada para ~[-1, 1]. */
  noise.fbm = (x, y, octaves = 4) => {
    let s = 0,
      amp = 1,
      f = 1,
      n = 0;
    for (let i = 0; i < octaves; i++) {
      s += amp * noise(x * f + i * 31.7, y * f - i * 17.3);
      n += amp;
      amp *= 0.5;
      f *= 2.01;
    }
    return s / n;
  };
  /** Ruído "cristado" (1 - |n|, ao quadrado) para cumes de montanha: [0, 1]. */
  noise.ridged = (x, y, octaves = 4) => {
    let s = 0,
      amp = 1,
      f = 1,
      n = 0,
      w = 1;
    for (let i = 0; i < octaves; i++) {
      let r = 1 - Math.abs(noise(x * f + i * 11.1, y * f + i * 23.9));
      r *= r * w;
      w = Math.min(1, r * 1.6);
      s += amp * r;
      n += amp;
      amp *= 0.5;
      f *= 2.03;
    }
    return s / n;
  };
  return noise;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
