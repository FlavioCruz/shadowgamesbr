/**
 * Instâncias globais: cada tipo de objeto repetido (candeeiros, varandas, árvores de perto e de longe, carros
 * estacionados…) é UMA malha em instâncias para o mundo todo, e não uma por bloco. Os blocos dão as suas
 * listas (matrizes no mundo, cores e posições); quando a câmara anda uns metros, cada camada é refeita só com
 * as instâncias dentro do seu alcance [perto, longe]. As chamadas de desenho ficam fixas (uma por tipo),
 * quer haja 9 blocos carregados quer 49: é isto que deixa o mapa crescer.
 */
import * as THREE from 'three';
import { CAST } from '../render/shadows.ts';

export interface Source {
  /** Matrizes no mundo (16 por instância). */
  mats: Float32Array;
  /** Cores (3 por instância) ou null. */
  cols: Float32Array | null;
  /** x, z no mundo (2 por instância). */
  pos: Float32Array;
  /** 0 = escondida (por exemplo, o carro estacionado que o jogador levou). */
  alive?: Uint8Array;
}

interface LayerOpts {
  /** Só a partir desta distância (m). */
  near?: number;
  /** Até esta distância (m). */
  far: number;
  colored?: boolean;
  depthMat?: THREE.Material;
  cast?: boolean;
  /** Em que cascatas de sombra entra (bits 0, 1, 2; por omissão todas). */
  cascades?: number;
  /** Mais longe do que [0] m, só fica esta parte das instâncias ([1], sorteio estável): as matas ao longe. */
  thin?: [number, number];
}

export class Layer {
  mesh: THREE.InstancedMesh;
  private capacity: number;
  readonly sources = new Map<string, Source>();
  private scene: THREE.Scene;
  private geo: THREE.BufferGeometry;
  private mat: THREE.Material;
  private opts: LayerOpts;
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, mat: THREE.Material, opts: LayerOpts) {
    this.scene = scene;
    this.geo = geo;
    this.mat = mat;
    this.opts = opts;
    this.capacity = 0;
    this.mesh = this.make(256);
  }
  private make(capacity: number): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geo, this.mat, capacity);
    // a cor por instância (r128) é criada com o tamanho de count: primeiro a cor, depois count = 0
    if (this.opts.colored) {
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    }
    m.count = 0;
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.opts.cast !== false) m.layers.enable(CAST);
    if (this.opts.depthMat) m.userData.depthMat = this.opts.depthMat;
    if (this.opts.cascades !== undefined) m.userData.cascades = this.opts.cascades;
    m.visible = false;
    this.scene.add(m);
    this.capacity = capacity;
    return m;
  }
  /** Refaz a lista com as instâncias dentro do alcance de (x, z). */
  rebuild(x: number, z: number): void {
    const near2 = (this.opts.near ?? 0) ** 2,
      far2 = this.opts.far ** 2;
    const thin2 = this.opts.thin ? this.opts.thin[0] ** 2 : Infinity,
      keep = this.opts.thin ? this.opts.thin[1] : 1;
    const skip = (k: number, d2: number) => d2 > thin2 && ((Math.imul(k, 2654435761) >>> 0) % 1000) / 1000 >= keep;
    // conta primeiro (para saber se a malha chega)
    let need = 0;
    for (const s of this.sources.values())
      for (let k = 0; k < s.pos.length / 2; k++) {
        if (s.alive && !s.alive[k]) continue;
        const dx = s.pos[k * 2] - x,
          dz = s.pos[k * 2 + 1] - z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= near2 && d2 <= far2 && !skip(k, d2)) need++;
      }
    if (need > this.capacity) {
      this.scene.remove(this.mesh);
      this.mesh.dispose();
      this.mesh = this.make(Math.ceil(need * 1.4));
    }
    const dst = this.mesh.instanceMatrix.array as Float32Array;
    const cdst = this.mesh.instanceColor ? (this.mesh.instanceColor.array as Float32Array) : null;
    let n = 0;
    for (const s of this.sources.values())
      for (let k = 0; k < s.pos.length / 2; k++) {
        if (s.alive && !s.alive[k]) continue;
        const dx = s.pos[k * 2] - x,
          dz = s.pos[k * 2 + 1] - z;
        const d2 = dx * dx + dz * dz;
        if (d2 < near2 || d2 > far2 || skip(k, d2)) continue;
        dst.set(s.mats.subarray(k * 16, k * 16 + 16), n * 16);
        if (cdst && s.cols) cdst.set(s.cols.subarray(k * 3, k * 3 + 3), n * 3);
        n++;
      }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  /** Muda o alcance (por exemplo, quando o mundo carregado cresce ou encolhe nas definições). */
  setFar(far: number): void {
    this.opts = { ...this.opts, far };
  }
  /** Muda os dois alcances (a qualidade gráfica encurta as árvores de perto). */
  setRange(near: number, far: number): void {
    this.opts = { ...this.opts, near, far };
  }
  get triangles(): number {
    const g = this.geo;
    return ((g.index ? g.index.count : g.getAttribute('position').count) / 3) * this.mesh.count;
  }
}

export class Instances {
  readonly layers = new Map<string, Layer[]>();
  private lastX = Infinity;
  private lastZ = Infinity;
  private dirty = true;
  private scene: THREE.Scene;
  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }
  /** Uma camada para as fontes com este nome (podem ser várias: a árvore de perto e a de longe). */
  define(name: string, geo: THREE.BufferGeometry, mat: THREE.Material, opts: LayerOpts): void {
    if (!this.layers.has(name)) this.layers.set(name, []);
    this.layers.get(name)!.push(new Layer(this.scene, geo, mat, opts));
  }
  /** Junta (ou tira, com null) as fontes de um bloco. */
  set(chunk: string, sources: Record<string, Source> | null): void {
    for (const [name, layers] of this.layers)
      for (const l of layers) {
        const s = sources?.[name];
        if (s && s.pos.length) l.sources.set(chunk, s);
        else l.sources.delete(chunk);
      }
    this.dirty = true;
  }
  /** Marca para refazer já (por exemplo, quando um carro estacionado desaparece). */
  touch(): void {
    this.dirty = true;
  }
  update(x: number, z: number): void {
    if (!this.dirty && Math.hypot(x - this.lastX, z - this.lastZ) < 6) return;
    this.dirty = false;
    this.lastX = x;
    this.lastZ = z;
    for (const layers of this.layers.values()) for (const l of layers) l.rebuild(x, z);
  }
  get triangles(): number {
    let t = 0;
    for (const layers of this.layers.values()) for (const l of layers) t += l.triangles;
    return t;
  }
  get calls(): number {
    let n = 0;
    for (const layers of this.layers.values()) for (const l of layers) n += l.mesh.visible ? 1 : 0;
    return n;
  }
}
