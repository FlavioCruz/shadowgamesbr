/**
 * Os cabos das linhas elétricas (a secção `wires` dos blocos, pipeline/cidade/power.ts): cada cabo em catenária
 * (a parábola com a flecha a meio do vão), feito de duas fitas escuras em cruz (vê-se de lado e de cima), com as
 * duas faces (o material das fachadas só desenha a da frente).
 */
import { CELL } from '../data/atlas.ts';
import type { MeshBuilder, V3 } from './mesh.ts';

export function genWires(w: Float32Array, m: MeshBuilder, ox: number, oz: number): void {
  const a = [34, 34, 36, CELL.industrial + 128] as const;
  const uv: [number, number][] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1]
  ];
  for (let i = 0; i + 7 < w.length; i += 8) {
    const x0 = w[i] + ox,
      y0 = w[i + 1],
      z0 = w[i + 2] + oz,
      x1 = w[i + 3] + ox,
      y1 = w[i + 4],
      z1 = w[i + 5] + oz,
      sag = w[i + 6],
      t = w[i + 7] / 2;
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 0.5) continue;
    const dx = (x1 - x0) / L,
      dz = (z1 - z0) / L;
    const sx = -dz * t,
      sz = dx * t;
    const n = Math.max(4, Math.min(16, Math.round(L / 15)));
    let prev: V3 | null = null;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      const p: V3 = [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - sag * 4 * u * (1 - u), z0 + (z1 - z0) * u];
      if (prev) {
        const vert: [V3, V3, V3, V3] = [
          [prev[0], prev[1] - t, prev[2]],
          [p[0], p[1] - t, p[2]],
          [p[0], p[1] + t, p[2]],
          [prev[0], prev[1] + t, prev[2]]
        ];
        const flat: [V3, V3, V3, V3] = [
          [prev[0] - sx, prev[1], prev[2] - sz],
          [p[0] - sx, p[1], p[2] - sz],
          [p[0] + sx, p[1], p[2] + sz],
          [prev[0] + sx, prev[1], prev[2] + sz]
        ];
        for (const s of [1, -1]) {
          m.quad(vert, [-dz * s, 0, dx * s], uv, a);
          m.quad(flat, [0, s, 0], uv, a);
        }
      }
      prev = p;
    }
  }
}
