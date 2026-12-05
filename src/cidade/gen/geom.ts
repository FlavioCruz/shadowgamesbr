/**
 * Geometria comum ao gerador (Node) e ao jogo (o worker que monta os blocos): contornos, sorteio estável por
 * id, cores e a regra das lojas.
 */
export type P2 = [number, number];
export type Ring = P2[];

export function ringArea(r: Ring): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2;
}

export function pointInRing(x: number, z: number, r: Ring): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i],
      [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function centroid(r: Ring): [number, number] {
  let a = 0,
    x = 0,
    z = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const f = r[j][0] * r[i][1] - r[i][0] * r[j][1];
    a += f;
    x += (r[j][0] + r[i][0]) * f;
    z += (r[j][1] + r[i][1]) * f;
  }
  if (Math.abs(a) < 1e-9) {
    let sx = 0,
      sz = 0;
    for (const p of r) (sx += p[0]), (sz += p[1]);
    return [sx / r.length, sz / r.length];
  }
  return [x / (3 * a), z / (3 * a)];
}

/** Sorteio estável por id (o mesmo prédio sai igual a cada geração, no Node e no navegador). */
export function rnd(id: number, salt: number): number {
  let s = (id * 2654435761 + salt * 40503) >>> 0;
  s ^= s >>> 15;
  s = Math.imul(s, 2246822519) >>> 0;
  s ^= s >>> 13;
  s = Math.imul(s, 3266489917) >>> 0;
  s ^= s >>> 16;
  return (s >>> 0) / 4294967296;
}

export const rgb = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
export const tint = (c: number, k: number): [number, number, number] => rgb(c).map(v => Math.max(0, Math.min(255, Math.round(v * k)))) as [number, number, number];

/** A regra das lojas no rés-do-chão (a mesma do shader das fachadas): 2 em cada 5 vãos. */
export const shopBay = (bay: number): boolean => (bay * 7 + Math.floor(bay / 3)) % 5 < 2;
