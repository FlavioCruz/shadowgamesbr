/**
 * Os cursos d'água estreitos (córregos, valas, canais e rios com menos de STREAM_MAX de largura) em fita: a água ao
 * longo da linha do OSM, com a largura dela (no mínimo 2 m), à altura da água do terreno (terrain.stream). Na grelha de
 * 4 m eles saíam aos degraus, ou numa só fila de pontos sem nenhum triângulo de água, e via-se o chão no lugar deles
 * (no Porto, a calçada; o Rio Febros, o Maracanã, o Joana). A fita só passa onde o terreno ficou com a água dela (sai
 * debaixo das ruas e dos prédios) e vai cortada por bloco.
 */
import type { P2 } from './osm.ts';
import type { Terrain } from './terrain.ts';
import { STREAM_MAX } from './terrain.ts';
import type { ChunkSet } from './chunks.ts';
import { CHUNK } from '../../src/cidade/data/geo.ts';

export function buildStreams(waterways: { pts: P2[]; width: number }[], terrain: Terrain, chunks: ChunkSet): { lines: number; km: number } {
  const S = terrain.stream;
  if (!S) return { lines: 0, km: 0 };
  const { x0, z0, nx, nz, step } = terrain;
  // o peso dos pontos com água de curso estreito à volta de (x, z) e o nível médio deles
  const sample = (x: number, z: number): { w: number; y: number } => {
    const fx = (x - x0) / step,
      fz = (z - z0) / step;
    const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))),
      j = Math.max(0, Math.min(nz - 2, Math.floor(fz)));
    const tx = fx - i,
      tz = fz - j;
    let w = 0,
      sum = 0,
      n = 0;
    for (const [di, dj, f] of [
      [0, 0, (1 - tx) * (1 - tz)],
      [1, 0, tx * (1 - tz)],
      [0, 1, (1 - tx) * tz],
      [1, 1, tx * tz]
    ] as [number, number, number][]) {
      const v = S[i + di + nx * (j + dj)];
      if (Number.isNaN(v)) continue;
      w += f;
      sum += v;
      n++;
    }
    return { w, y: n ? sum / n : NaN };
  };
  let lines = 0,
    len = 0;
  for (const wy of waterways) {
    if (wy.width >= STREAM_MAX || wy.pts.length < 2) continue;
    const half = Math.max(1, wy.width / 2);
    // de 3 em 3 m, e os troços com água
    const pts: [number, number, number][] = [];
    const flush = () => {
      if (pts.length >= 2) put(pts.slice(), half);
      pts.length = 0;
    };
    const put = (run: [number, number, number][], h: number) => {
      // por bloco: um troço novo a cada mudança de bloco (com o ponto anterior, para não ficar falha na emenda)
      let cur: [number, number, number][] = [run[0]];
      let key = chunkOf(run[0], run[1]);
      for (let i = 1; i < run.length; i++) {
        const k = chunkOf(run[i - 1], run[i]);
        if (k !== key) {
          emit(cur, key, h);
          cur = [run[i - 1]];
          key = k;
        }
        cur.push(run[i]);
        len += Math.hypot(run[i][0] - run[i - 1][0], run[i][2] - run[i - 1][2]);
      }
      emit(cur, key, h);
    };
    for (let s = 0; s + 1 < wy.pts.length; s++) {
      const [ax, az] = wy.pts[s],
        [bx, bz] = wy.pts[s + 1];
      const L = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(L / 3));
      for (let k = s ? 1 : 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n,
          z = az + ((bz - az) * k) / n;
        const q = sample(x, z);
        // (basta pouca água à volta: entre as faixas de uma avenida sobram pontos soltos)
        if (q.w < 0.12) {
          flush();
          continue;
        }
        // à altura da água, ou logo acima do chão escavado onde ele ficou mais alto (o eixo entre duas filas de pontos)
        pts.push([x, Math.max(q.y, terrain.at(x, z) + 0.06), z]);
      }
    }
    flush();
  }
  function chunkOf(a: [number, number, number], b: [number, number, number]): string {
    return `${Math.floor((a[0] + b[0]) / 2 / CHUNK)}_${Math.floor((a[2] + b[2]) / 2 / CHUNK)}`;
  }
  function emit(run: [number, number, number][], _key: string, h: number): void {
    if (run.length < 2) return;
    const m = run[Math.floor((run.length - 1) / 2)],
      m2 = run[Math.floor((run.length - 1) / 2) + 1];
    const parts = chunks.at((m[0] + m2[0]) / 2, (m[2] + m2[2]) / 2);
    if (!parts) return;
    parts.streams.push(run.length, h);
    for (const [x, y, z] of run) parts.streams.push(x - parts.ox, y, z - parts.oz);
    lines++;
  }
  return { lines, km: len / 1000 };
}
