/**
 * Montagem das malhas de um bloco: faces planas (cada face com os próprios vértices, para a normal ficar
 * certa), com a ordem dos triângulos ajustada para a normal pedida (o three.js desenha a frente no
 * sentido anti-horário). As posições ficam relativas ao canto do bloco.
 */
import type { MeshData } from '../data/format.ts';

export type V3 = [number, number, number];

export class MeshBuilder {
  readonly ox: number;
  readonly oz: number;
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  attr: number[] = [];
  idx: number[] = [];
  /** O 4.º número da normal dos vértices que se seguem (nas paredes: o código da fachada, ver gen/facade.ts). */
  tag = 0;
  /** Se existe, as caixas simples (muros, cais, pilares) ficam aqui em vez de virar vértices: x, y0, z (do bloco),
   * ângulo, comprimento, largura, altura, r, g, b, célula. O bloco grava-as em 20 bytes cada e o jogo monta-as
   * (gen/chunk.ts); como malha eram 24 vértices e 36 índices, uns 800 bytes. */
  boxes: number[] | null = null;
  constructor(ox: number, oz: number) {
    this.ox = ox;
    this.oz = oz;
  }
  get count(): number {
    return this.pos.length / 3;
  }
  vert(p: V3, n: V3, u: number, v: number, a: readonly [number, number, number, number]): number {
    const i = this.count;
    this.pos.push(p[0] - this.ox, p[1], p[2] - this.oz);
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    this.nor.push(Math.round((n[0] / l) * 127), Math.round((n[1] / l) * 127), Math.round((n[2] / l) * 127), this.tag);
    this.uv.push(u, v);
    this.attr.push(a[0], a[1], a[2], a[3]);
    return i;
  }
  /** Triângulo com a frente para o lado de `n`. */
  tri(a: number, b: number, c: number, n: V3): void {
    const P = this.pos;
    const ux = P[b * 3] - P[a * 3],
      uy = P[b * 3 + 1] - P[a * 3 + 1],
      uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3],
      vy = P[c * 3 + 1] - P[a * 3 + 1],
      vz = P[c * 3 + 2] - P[a * 3 + 2];
    const cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz = ux * vy - uy * vx;
    if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }
  /** Quadrilátero plano a-b-c-d (em volta), com uv por canto. */
  quad(p: [V3, V3, V3, V3], n: V3, uv: [number, number][], a: readonly [number, number, number, number]): void {
    const i = p.map((q, k) => this.vert(q, n, uv[k][0], uv[k][1], a));
    this.tri(i[0], i[1], i[2], n);
    this.tri(i[0], i[2], i[3], n);
  }
  /** Caixa orientada: centro da base, eixo (direção no plano), largura, comprimento, altura. */
  box(cx: number, y0: number, cz: number, dirX: number, dirZ: number, len: number, wid: number, hei: number, a: readonly [number, number, number, number], uvScale = 0.25): void {
    if (this.boxes && uvScale === 0.25 && this.tag === 0) {
      const lx = cx - this.ox,
        lz = cz - this.oz;
      if (lx > -290 && lx < 1000 && lz > -290 && lz < 1000 && len < 655 && wid < 655 && hei < 655 && Math.abs(y0) < 2e7) {
        this.boxes.push(lx, y0, lz, Math.atan2(dirZ, dirX), len, wid, hei, a[0], a[1], a[2], a[3]);
        return;
      }
    }
    const l = Math.hypot(dirX, dirZ) || 1;
    const fx = (dirX / l) * (len / 2),
      fz = (dirZ / l) * (len / 2);
    const sx = (-dirZ / l) * (wid / 2),
      sz = (dirX / l) * (wid / 2);
    const c: [number, number][] = [
      [cx - fx - sx, cz - fz - sz],
      [cx + fx - sx, cz + fz - sz],
      [cx + fx + sx, cz + fz + sz],
      [cx - fx + sx, cz - fz + sz]
    ];
    const y1 = y0 + hei;
    for (let k = 0; k < 4; k++) {
      const [ax, az] = c[k],
        [bx, bz] = c[(k + 1) % 4];
      const ex = bx - ax,
        ez = bz - az;
      const el = Math.hypot(ex, ez);
      // normal para fora: do centro para o meio da aresta
      const mx = (ax + bx) / 2 - cx,
        mz = (az + bz) / 2 - cz;
      const n: V3 = [mx, 0, mz];
      this.quad(
        [
          [ax, y0, az],
          [bx, y0, bz],
          [bx, y1, bz],
          [ax, y1, az]
        ],
        n,
        [
          [0, y0 * uvScale],
          [el * uvScale, y0 * uvScale],
          [el * uvScale, y1 * uvScale],
          [0, y1 * uvScale]
        ],
        a
      );
    }
    const top: V3[] = c.map(([x, z]) => [x, y1, z] as V3);
    this.quad(top as [V3, V3, V3, V3], [0, 1, 0], c.map(([x, z]) => [x * uvScale, z * uvScale] as [number, number]), a);
    const bot: V3[] = c.map(([x, z]) => [x, y0, z] as V3);
    this.quad(bot as [V3, V3, V3, V3], [0, -1, 0], c.map(([x, z]) => [x * uvScale, z * uvScale] as [number, number]), a);
  }
  data(): MeshData | null {
    if (!this.idx.length) return null;
    return {
      pos: Float32Array.from(this.pos),
      nor: Int8Array.from(this.nor),
      uv: Float32Array.from(this.uv),
      attr: Uint8Array.from(this.attr),
      idx: Uint32Array.from(this.idx)
    };
  }
}
