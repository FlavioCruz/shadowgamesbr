/**
 * Um escritor mínimo de glTF 2.0 binário (GLB): malhas com esqueleto (skin), animações e texturas embutidas.
 * Só o que as pessoas precisam: cada malha com posição, normal, uv, articulações e pesos; nós dos ossos com a
 * translação de repouso; animações de rotação (todos os ossos) e de translação (a raiz).
 */
import { writeFileSync } from 'node:fs';

type Json = Record<string, unknown>;

export class Glb {
  private bin: Buffer[] = [];
  private length = 0;
  json: Json & { accessors: Json[]; bufferViews: Json[]; nodes: Json[]; meshes: Json[]; skins: Json[]; animations: Json[]; materials: Json[]; images: Json[]; textures: Json[]; samplers: Json[]; scenes: Json[] } = {
    asset: { version: '2.0', generator: 'shadowgames pipeline/pessoas' },
    accessors: [],
    bufferViews: [],
    nodes: [],
    meshes: [],
    skins: [],
    animations: [],
    materials: [],
    images: [],
    textures: [],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    scenes: [{ nodes: [] }],
    scene: 0
  };

  private view(data: Buffer, target?: number): number {
    const pad = (4 - (this.length % 4)) % 4;
    if (pad) {
      this.bin.push(Buffer.alloc(pad));
      this.length += pad;
    }
    this.bin.push(data);
    this.json.bufferViews.push({ buffer: 0, byteOffset: this.length, byteLength: data.length, ...(target ? { target } : {}) });
    this.length += data.length;
    return this.json.bufferViews.length - 1;
  }

  /** Um acessor de floats (VEC2/3/4, MAT4 ou SCALAR), com os mínimos e máximos quando pedidos. */
  floats(a: Float32Array, type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4' | 'MAT4', target?: number, bounds = false): number {
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const acc: Json = { bufferView: this.view(Buffer.from(a.buffer, a.byteOffset, a.byteLength), target), componentType: 5126, count: a.length / n, type };
    if (bounds) {
      const mn = new Array(n).fill(Infinity),
        mx = new Array(n).fill(-Infinity);
      for (let i = 0; i < a.length; i++) (mn[i % n] = Math.min(mn[i % n], a[i])), (mx[i % n] = Math.max(mx[i % n], a[i]));
      acc.min = mn;
      acc.max = mx;
    }
    this.json.accessors.push(acc);
    return this.json.accessors.length - 1;
  }

  ints(a: Uint8Array | Uint16Array | Uint32Array, type: 'SCALAR' | 'VEC4', target?: number): number {
    const ct = a instanceof Uint8Array ? 5121 : a instanceof Uint16Array ? 5123 : 5125;
    this.json.accessors.push({ bufferView: this.view(Buffer.from(a.buffer, a.byteOffset, a.byteLength), target), componentType: ct, count: a.length / (type === 'VEC4' ? 4 : 1), type });
    return this.json.accessors.length - 1;
  }

  image(png: Buffer, mimeType = 'image/png'): number {
    this.json.images.push({ bufferView: this.view(png), mimeType });
    this.json.textures.push({ sampler: 0, source: this.json.images.length - 1 });
    return this.json.textures.length - 1;
  }

  node(n: Json, root = false): number {
    this.json.nodes.push(n);
    const i = this.json.nodes.length - 1;
    if (root) (this.json.scenes[0].nodes as number[]).push(i);
    return i;
  }

  write(file: string): number {
    const pad = (4 - (this.length % 4)) % 4;
    if (pad) this.bin.push(Buffer.alloc(pad)), (this.length += pad);
    const J = this.json as Json;
    for (const k of ['skins', 'animations', 'materials', 'images', 'textures']) if (!(J[k] as unknown[]).length) delete J[k];
    J.buffers = [{ byteLength: this.length }];
    let js = Buffer.from(JSON.stringify(J), 'utf8');
    const jpad = (4 - (js.length % 4)) % 4;
    js = Buffer.concat([js, Buffer.alloc(jpad, 0x20)]);
    const bin = Buffer.concat(this.bin);
    const head = Buffer.alloc(12);
    head.writeUInt32LE(0x46546c67, 0);
    head.writeUInt32LE(2, 4);
    const total = 12 + 8 + js.length + 8 + bin.length;
    head.writeUInt32LE(total, 8);
    const ch = (len: number, type: number) => {
      const b = Buffer.alloc(8);
      b.writeUInt32LE(len, 0);
      b.writeUInt32LE(type, 4);
      return b;
    };
    writeFileSync(file, Buffer.concat([head, ch(js.length, 0x4e4f534a), js, ch(bin.length, 0x004e4942), bin]));
    return total;
  }
}
