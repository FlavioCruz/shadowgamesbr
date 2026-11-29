/** Ruído procedural determinístico: o mesmo mundo é gerado em toda partida. */
const perm = new Uint8Array(512);
{
  const p = [...Array(256).keys()];
  let s = 1337;
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}
const GX = [1, -1, 1, -1, 1.41, -1.41, 0, 0],
  GY = [1, 1, -1, -1, 0, 0, 1.41, -1.41];
export function n2(x, y) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    xf = x - X,
    yf = y - Y,
    xi = X & 255,
    yi = Y & 255;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10),
    v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = perm[xi + perm[yi]] & 7,
    b = perm[xi + 1 + perm[yi]] & 7,
    c = perm[xi + perm[yi + 1]] & 7,
    d = perm[xi + 1 + perm[yi + 1]] & 7;
  const ga = GX[a] * xf + GY[a] * yf,
    gb = GX[b] * (xf - 1) + GY[b] * yf,
    gc = GX[c] * xf + GY[c] * (yf - 1),
    gd = GX[d] * (xf - 1) + GY[d] * (yf - 1);
  const top = ga + (gb - ga) * u,
    bot = gc + (gd - gc) * u;
  return (top + (bot - top) * v) * 0.9;
}
export function fbm(x, y, o) {
  let s = 0,
    a = 0.5,
    f = 1,
    n = 0;
  for (let i = 0; i < o; i++) {
    s += a * n2(x * f + i * 17.3, y * f - i * 9.1);
    n += a;
    a *= 0.5;
    f *= 2.03;
  }
  return s / n;
}
export function hash2(i, j) {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
