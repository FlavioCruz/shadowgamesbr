/**
 * As fachadas em relevo no mundo: uma malha em instâncias por tipo de peça (render/facade.ts), para todos os
 * blocos carregados. Cada bloco dá as suas peças (gen/facade.ts); quando a câmara anda uns metros, cada malha
 * é refeita só com as peças a menos de `reach` metros (em células de 40 m, ordenadas de antemão: refazer é
 * copiar fatias contíguas). Mais longe fica o desenho do shader das paredes.
 */
import * as THREE from 'three';
import { FKIT_COUNT, PIECE } from '../gen/facade.ts';
import { CAST } from '../render/shadows.ts';

const CELL = 40;

interface KitSource {
  /** As peças deste tipo, já no mundo, ordenadas por célula. */
  data: Float32Array;
  /** Por célula: centro x, centro z, primeira peça, quantas. */
  cells: Float64Array;
}

interface KitLayer {
  base: THREE.BufferGeometry;
  geo: THREE.InstancedBufferGeometry;
  buf: THREE.InstancedInterleavedBuffer;
  mesh: THREE.Mesh;
  capacity: number;
}

export class FacadeLayer {
  private layers: KitLayer[] = [];
  private sources = new Map<string, KitSource[]>();
  private lastX = Infinity;
  private lastZ = Infinity;
  private dirty = true;
  reach = 240;
  private scene: THREE.Scene;
  private mat: THREE.Material;
  private depthMat: THREE.Material;
  constructor(scene: THREE.Scene, kits: THREE.BufferGeometry[], mat: THREE.Material, depthMat: THREE.Material) {
    this.scene = scene;
    this.mat = mat;
    this.depthMat = depthMat;
    for (const base of kits) {
      const l = { base, capacity: 0 } as KitLayer;
      this.make(l, 1024);
      this.layers.push(l);
    }
  }
  private make(l: KitLayer, capacity: number): void {
    if (l.mesh) {
      this.scene.remove(l.mesh);
      l.geo.dispose();
    }
    const geo = new THREE.InstancedBufferGeometry();
    for (const name of ['position', 'normal', 'anc', 'kmat']) geo.setAttribute(name, l.base.getAttribute(name));
    geo.setIndex(l.base.index);
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(capacity * PIECE), PIECE, 1);
    buf.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 0));
    geo.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 4, 4));
    geo.setAttribute('iC', new THREE.InterleavedBufferAttribute(buf, 1, 8));
    geo.instanceCount = 0;
    const mesh = new THREE.Mesh(geo, this.mat);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.layers.enable(CAST);
    mesh.userData.depthMat = this.depthMat;
    // sombra só na cascata de perto (até ~30 m: mais longe, as sombras destas peças já não se veem)
    mesh.userData.cascades = 0b001;
    mesh.visible = false;
    this.scene.add(mesh);
    Object.assign(l, { geo, buf, mesh, capacity });
  }
  /** Junta (ou tira, com null) as peças de um bloco (no referencial do bloco, com a origem dele). */
  set(key: string, data: Float32Array | null | undefined, origin: [number, number]): void {
    if (!data || !data.length) {
      if (this.sources.delete(key)) this.dirty = true;
      return;
    }
    const n = data.length / PIECE;
    const perKit: number[][] = Array.from({ length: FKIT_COUNT }, () => []);
    for (let i = 0; i < n; i++) {
      const kit = Math.floor(data[i * PIECE + 7] / 32768) & 7;
      if (kit < FKIT_COUNT) perKit[kit].push(i);
    }
    const out: KitSource[] = perKit.map(list => {
      // ordenar por célula (no mundo)
      const cellOf = (i: number) => {
        const x = data[i * PIECE] + origin[0],
          z = data[i * PIECE + 2] + origin[1];
        return [Math.floor(x / CELL), Math.floor(z / CELL)];
      };
      const keyed = list.map(i => {
        const [cx, cz] = cellOf(i);
        return { i, cx, cz, k: cx * 100003 + cz };
      });
      keyed.sort((a, b) => a.k - b.k);
      const arr = new Float32Array(keyed.length * PIECE);
      const cells: number[] = [];
      keyed.forEach((e, j) => {
        arr.set(data.subarray(e.i * PIECE, e.i * PIECE + PIECE), j * PIECE);
        arr[j * PIECE] += origin[0];
        arr[j * PIECE + 2] += origin[1];
        if (!j || keyed[j - 1].k !== e.k) cells.push((e.cx + 0.5) * CELL, (e.cz + 0.5) * CELL, j, 0);
        cells[cells.length - 1]++;
      });
      return { data: arr, cells: Float64Array.from(cells) };
    });
    this.sources.set(key, out);
    this.dirty = true;
  }
  update(x: number, z: number): void {
    if (!this.dirty && Math.hypot(x - this.lastX, z - this.lastZ) < 8) return;
    this.dirty = false;
    this.lastX = x;
    this.lastZ = z;
    const r2 = (this.reach + CELL * 0.71) ** 2;
    this.layers.forEach((l, kit) => {
      let need = 0;
      for (const src of this.sources.values()) {
        const c = src[kit].cells;
        for (let i = 0; i < c.length; i += 4) if ((c[i] - x) ** 2 + (c[i + 1] - z) ** 2 < r2) need += c[i + 3];
      }
      if (need > l.capacity) this.make(l, Math.ceil(need * 1.3));
      const dst = l.buf.array as Float32Array;
      let n = 0;
      for (const src of this.sources.values()) {
        const { cells, data } = src[kit];
        for (let i = 0; i < cells.length; i += 4) {
          if ((cells[i] - x) ** 2 + (cells[i + 1] - z) ** 2 >= r2) continue;
          const a = cells[i + 2] * PIECE,
            cnt = cells[i + 3];
          dst.set(data.subarray(a, a + cnt * PIECE), n * PIECE);
          n += cnt;
        }
      }
      l.geo.instanceCount = n;
      l.mesh.visible = n > 0;
      l.buf.needsUpdate = true;
    });
  }
  get count(): number {
    return this.layers.reduce((s, l) => s + l.geo.instanceCount, 0);
  }
  get triangles(): number {
    return this.layers.reduce((s, l) => s + (l.base.index!.count / 3) * l.geo.instanceCount, 0);
  }
}
