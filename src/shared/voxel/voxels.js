/**
 * O mundo em voxels: uma grade de cubos de 0,5 m (ou 0,25 m, ver VOXEL) guardada em pedaços (chunks) de 32 × 32 × 32. Pedaço
 * vazio (só ar) ou todo de rocha-mãe não ocupa memória: fica só o material que o preenche.
 *
 * Coordenadas: x e z no chão, y para cima, em voxels (inteiros). Em metros, o voxel (x, y, z) ocupa de
 * x·0,5 a (x+1)·0,5. Fora do mapa é ar (o mapa tem montanhas e uma barreira nas bordas).
 *
 * Cada mudança marca o pedaço (e o vizinho, se for na borda) para refazer a malha e entra na lista
 * `changes` (pares índice, material de antes), que o fogo, a água e a física leem a cada passo.
 */
import { AIR, BEDROCK, SOLID, VOXEL } from './materials.js';

export const CS = 32;
export const CS3 = CS * CS * CS;
const SHIFT = 5,
  MASK = 31;

export class VoxelWorld {
  constructor(sx, sy, sz) {
    this.sx = sx;
    this.sy = sy;
    this.sz = sz;
    this.ncx = Math.ceil(sx / CS);
    this.ncy = Math.ceil(sy / CS);
    this.ncz = Math.ceil(sz / CS);
    const n = this.ncx * this.ncy * this.ncz;
    this.chunks = new Array(n).fill(null);
    this.fill = new Uint8Array(n); // material de um pedaço sem memória
    this.version = new Uint32Array(n);
    this.dirty = new Set();
    this.changes = []; // pares (índice global, material de antes) desde a última leitura
    this.track = true;
    this.netLog = null; // multijogador (anfitrião): pares (índice, material novo) para mandar
    this.touched = null; // multijogador (anfitrião): pedaços que já mudaram (para quem entra depois)
    this.originals = null; // cópia de cada pedaço antes da primeira mudança (magia Reconstruir)
  }
  chunkIndex(cx, cy, cz) {
    return cx + this.ncx * (cz + this.ncz * cy);
  }
  inside(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }
  get(x, y, z) {
    if (y < 0) return BEDROCK;
    if (x < 0 || z < 0 || x >= this.sx || z >= this.sz || y >= this.sy) return AIR;
    const ci = (x >> SHIFT) + this.ncx * ((z >> SHIFT) + this.ncz * (y >> SHIFT));
    const c = this.chunks[ci];
    return c ? c[(x & MASK) | ((z & MASK) << SHIFT) | ((y & MASK) << (SHIFT * 2))] : this.fill[ci];
  }
  solid(x, y, z) {
    return SOLID[this.get(x, y, z)] === 1;
  }
  /** Solta a memória dos pedaços de um material só (pedra funda, água funda): ficam como `fill`. */
  compact() {
    let freed = 0;
    for (let ci = 0; ci < this.chunks.length; ci++) {
      const c = this.chunks[ci];
      if (!c) continue;
      const m = c[0];
      let same = true;
      for (let i = 1; i < CS3; i++)
        if (c[i] !== m) {
          same = false;
          break;
        }
      if (!same) continue;
      this.chunks[ci] = null;
      this.fill[ci] = m;
      freed++;
    }
    return freed;
  }
  /** O pedaço com memória (cria se ainda não tiver). */
  alloc(ci) {
    let c = this.chunks[ci];
    if (!c) {
      c = this.chunks[ci] = new Uint8Array(CS3);
      if (this.fill[ci]) c.fill(this.fill[ci]);
    }
    return c;
  }
  /** Escreve sem avisar ninguém (geração do mapa). */
  setRaw(x, y, z, m) {
    if (!this.inside(x, y, z)) return;
    const ci = (x >> SHIFT) + this.ncx * ((z >> SHIFT) + this.ncz * (y >> SHIFT));
    const c = this.chunks[ci] || (m === this.fill[ci] ? null : this.alloc(ci));
    if (c) c[(x & MASK) | ((z & MASK) << SHIFT) | ((y & MASK) << (SHIFT * 2))] = m;
  }
  /** Troca o material de um voxel. Devolve o material de antes (ou -1 se nada mudou). */
  set(x, y, z, m) {
    if (!this.inside(x, y, z)) return -1;
    const cx = x >> SHIFT,
      cy = y >> SHIFT,
      cz = z >> SHIFT;
    const ci = cx + this.ncx * (cz + this.ncz * cy);
    let c = this.chunks[ci];
    const li = (x & MASK) | ((z & MASK) << SHIFT) | ((y & MASK) << (SHIFT * 2));
    const old = c ? c[li] : this.fill[ci];
    if (old === m || old === BEDROCK) return -1;
    if (this.originals && !this.originals.has(ci)) this.originals.set(ci, c ? c.slice() : this.fill[ci]);
    if (!c) c = this.alloc(ci);
    c[li] = m;
    this.touch(cx, cy, cz, x & MASK, y & MASK, z & MASK);
    if (this.track) this.changes.push(this.key(x, y, z), old);
    if (this.netLog) this.netLog.push(this.key(x, y, z), m);
    if (this.touched) this.touched.add(ci);
    return old;
  }
  touch(cx, cy, cz, lx, ly, lz) {
    const mark = (a, b, c) => {
      if (a < 0 || b < 0 || c < 0 || a >= this.ncx || b >= this.ncy || c >= this.ncz) return;
      const i = this.chunkIndex(a, b, c);
      this.version[i]++;
      this.dirty.add(i);
    };
    mark(cx, cy, cz);
    if (lx === 0) mark(cx - 1, cy, cz);
    if (lx === MASK) mark(cx + 1, cy, cz);
    if (ly === 0) mark(cx, cy - 1, cz);
    if (ly === MASK) mark(cx, cy + 1, cz);
    if (lz === 0) mark(cx, cy, cz - 1);
    if (lz === MASK) mark(cx, cy, cz + 1);
  }
  key(x, y, z) {
    return x + this.sx * (z + this.sz * y);
  }
  unkey(i, out = [0, 0, 0]) {
    out[0] = i % this.sx;
    const r = (i - out[0]) / this.sx;
    out[2] = r % this.sz;
    out[1] = (r - out[2]) / this.sz;
    return out;
  }
  /** O material que o voxel tinha quando o mapa foi gerado. */
  original(x, y, z) {
    if (!this.originals || !this.inside(x, y, z)) return this.get(x, y, z);
    const ci = (x >> SHIFT) + this.ncx * ((z >> SHIFT) + this.ncz * (y >> SHIFT));
    const o = this.originals.get(ci);
    if (o === undefined) return this.get(x, y, z);
    return typeof o === 'number' ? o : o[(x & MASK) | ((z & MASK) << SHIFT) | ((y & MASK) << (SHIFT * 2))];
  }
  /** O pedaço já mudou desde a geração? */
  changed(ci) {
    return !!this.originals?.has(ci);
  }
  /** O y do voxel sólido mais alto da coluna (ou -1). */
  top(x, z, from = this.sy - 1) {
    for (let y = from; y >= 0; y--) if (SOLID[this.get(x, y, z)]) return y;
    return -1;
  }
  /**
   * Copia o pedaço (cx, cy, cz) com uma borda de 1 voxel dos vizinhos para `out` (34³), no formato que o
   * gerador de malha usa. Fora do mapa nas laterais conta como pedra (não desenha a face da borda).
   */
  padded(cx, cy, cz, out) {
    const P = CS + 2,
      x0 = cx * CS - 1,
      y0 = cy * CS - 1,
      z0 = cz * CS - 1;
    const ci = this.chunkIndex(cx, cy, cz),
      c = this.chunks[ci];
    for (let y = 0; y < P; y++)
      for (let z = 0; z < P; z++) {
        const row = P * (z + P * y);
        const wy = y0 + y,
          wz = z0 + z;
        const inner = c && y > 0 && y <= CS && z > 0 && z <= CS;
        if (inner) {
          const base = ((z - 1) << SHIFT) | ((y - 1) << (SHIFT * 2));
          out.set(c.subarray(base, base + CS), row + 1);
          out[row] = this.edge(x0, wy, wz);
          out[row + P - 1] = this.edge(x0 + P - 1, wy, wz);
        } else for (let x = 0; x < P; x++) out[row + x] = this.edge(x0 + x, wy, wz);
      }
    return out;
  }
  edge(x, y, z) {
    if (x < 0 || z < 0 || x >= this.sx || z >= this.sz) return y < this.sy ? 2 : AIR;
    return this.get(x, y, z);
  }
  /** O pedaço tem algo para desenhar? (vazio ou todo enterrado não tem) */
  chunkEmpty(ci) {
    return !this.chunks[ci] && (this.fill[ci] === AIR || this.fill[ci] === BEDROCK);
  }

  /**
   * Raio pela grade (DDA), em metros. Para no primeiro voxel em que test(material) for verdade.
   * Devolve { x, y, z, mat, nx, ny, nz, dist, px, py, pz } ou null.
   */
  raycast(ox, oy, oz, dx, dy, dz, maxDist, test = m => SOLID[m] === 1) {
    const inv = 1 / VOXEL;
    let x = Math.floor(ox * inv),
      y = Math.floor(oy * inv),
      z = Math.floor(oz * inv);
    const stepX = dx > 0 ? 1 : -1,
      stepY = dy > 0 ? 1 : -1,
      stepZ = dz > 0 ? 1 : -1;
    // eixo sem movimento: nunca cruza a parede daquele eixo
    const tdx = dx ? Math.abs(VOXEL / dx) : Infinity,
      tdy = dy ? Math.abs(VOXEL / dy) : Infinity,
      tdz = dz ? Math.abs(VOXEL / dz) : Infinity;
    let tx = dx ? ((dx > 0 ? x + 1 : x) * VOXEL - ox) / dx : Infinity,
      ty = dy ? ((dy > 0 ? y + 1 : y) * VOXEL - oy) / dy : Infinity,
      tz = dz ? ((dz > 0 ? z + 1 : z) * VOXEL - oz) / dz : Infinity;
    let nx = 0,
      ny = 0,
      nz = 0,
      t = 0;
    for (let i = 0; i < 4096 && t <= maxDist; i++) {
      const m = this.get(x, y, z);
      if (m && test(m)) return { x, y, z, mat: m, nx, ny, nz, dist: t, px: ox + dx * t, py: oy + dy * t, pz: oz + dz * t };
      if (tx < ty && tx < tz) {
        x += stepX;
        t = tx;
        tx += tdx;
        nx = -stepX;
        ny = nz = 0;
      } else if (ty < tz) {
        y += stepY;
        t = ty;
        ty += tdy;
        ny = -stepY;
        nx = nz = 0;
      } else {
        z += stepZ;
        t = tz;
        tz += tdz;
        nz = -stepZ;
        nx = ny = 0;
      }
      if (y < -1 || y > this.sy + 1) break;
    }
    return null;
  }
}

/** Metros → voxel. */
export const toV = m => Math.floor(m / VOXEL);
