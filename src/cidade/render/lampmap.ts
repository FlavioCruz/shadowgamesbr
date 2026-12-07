/**
 * A luz dos candeeiros ao longe: um mapa de 512 × 512 (2 m por célula, 1 km à volta da câmara) com a luz que todos os
 * candeeiros perto deitam no chão, refeito a cada 1,5 s ou quando a câmara anda 80 m. Os 24 candeeiros mais perto da
 * câmara continuam a ser luzes de verdade (o brilho e as paredes); antes, só esses acendiam a rua, e a 120 m dela a
 * cidade ficava às escuras (as fotos de noite de São Bento e das Flores têm as ruas todas acesas).
 *
 * No canal vermelho, a luz no chão (codificada pela raiz, até 8); no verde, a altura dos candeeiros módulo 64 m (para o
 * shader não acender os telhados, que ficam bem acima deles).
 */
import * as THREE from 'three';
import { shared } from './shaders.ts';

const N = 512;
const CELL = 2;
/** A altura da lanterna acima da base do candeeiro (como nos candeeiros de coluna). */
const H = 4.75;
/** A intensidade de cada candeeiro no chão (as luzes de perto usam 90: com 90 as poças mal se viam nas capturas de noite). */
const I = 160;
const R = 16;
const MAX = 14;

export class LampMap {
  private data = new Uint8Array(N * N * 2);
  private acc = new Float32Array(N * N);
  private yAcc = new Float32Array(N * N);
  private wAcc = new Float32Array(N * N);
  private tex: THREE.DataTexture;
  private at = new THREE.Vector2(Infinity, Infinity);
  private clock = 0;
  /** Quantas lanternas havia da última vez (os blocos carregados mudaram: refaz). */
  private key = -1;

  constructor() {
    this.tex = new THREE.DataTexture(this.data, N, N, THREE.RGFormat, THREE.UnsignedByteType);
    (this.tex as THREE.DataTexture & { internalFormat: string }).internalFormat = 'RG8';
    this.tex.magFilter = THREE.LinearFilter;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.unpackAlignment = 1;
    shared.lampMap.value = this.tex;
  }

  /** lights: as posições das lanternas de cada bloco (x, y, z no mundo, como em ChunkView.lights). */
  update(dt: number, cx: number, cz: number, night: number, lightsOf: () => Iterable<Float32Array>): void {
    if (night < 0.02) {
      shared.lampMapRect.value.z = 0;
      this.key = -1;
      return;
    }
    // refaz só quando a câmara anda 80 m ou os blocos carregados mudam (o mapa custa uns milissegundos: de 1,5 em 1,5 s
    // com a câmara parada dava pequenos soluços)
    this.clock -= dt;
    const moved = Math.hypot(cx - this.at.x, cz - this.at.y) >= 80;
    if (!moved && this.clock > 0) return;
    this.clock = 1.5;
    const lights = [...lightsOf()];
    const key = lights.reduce((n, l) => n + l.length, 0);
    if (!moved && key === this.key) return;
    this.key = key;
    this.at.set(cx, cz);
    const x0 = Math.round(cx / CELL) * CELL - (N * CELL) / 2,
      z0 = Math.round(cz / CELL) * CELL - (N * CELL) / 2;
    this.acc.fill(0);
    this.yAcc.fill(0);
    this.wAcc.fill(0);
    const r = Math.ceil(R / CELL);
    for (const l of lights)
      for (let i = 0; i < l.length; i += 3) {
        const lx = l[i],
          ly = l[i + 1],
          lz = l[i + 2];
        const ci = Math.round((lx - x0) / CELL),
          cj = Math.round((lz - z0) / CELL);
        if (ci < -r || cj < -r || ci >= N + r || cj >= N + r) continue;
        for (let j = Math.max(0, cj - r); j <= Math.min(N - 1, cj + r); j++)
          for (let k = Math.max(0, ci - r); k <= Math.min(N - 1, ci + r); k++) {
            const dx = x0 + k * CELL - lx,
              dz = z0 + j * CELL - lz;
            const r2 = dx * dx + dz * dz;
            if (r2 > R * R) continue;
            // a luz no chão por baixo de uma lanterna a H metros: I·H/d³, com a janela que as luzes de perto usam
            const d2 = r2 + H * H;
            const win = 1 - r2 / (R * R);
            const e = ((I * H) / (d2 * Math.sqrt(d2))) * win * win;
            const c = k + N * j;
            this.acc[c] += e;
            this.yAcc[c] += (ly - H) * e;
            this.wAcc[c] += e;
          }
      }
    for (let c = 0; c < N * N; c++) {
      const e = this.acc[c];
      this.data[c * 2] = Math.round(255 * Math.sqrt(Math.min(1, e / MAX)));
      const y = this.wAcc[c] > 0 ? this.yAcc[c] / this.wAcc[c] : 0;
      this.data[c * 2 + 1] = Math.round((((y % 64) + 64) % 64) * (255 / 64));
    }
    this.tex.needsUpdate = true;
    shared.lampMapRect.value.set(x0 - CELL / 2, z0 - CELL / 2, N * CELL, MAX);
  }
}
