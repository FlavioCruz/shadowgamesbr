/**
 * O chão e as paredes para andar e conduzir: o terreno (com os buracos das bocas de túnel), os tabuleiros
 * das pontes e dos túneis (vários andares no mesmo sítio, como os dois da Luiz I) e os prédios como
 * prismas. Cada bloco carregado entra com uma grelha de 25 m para achar depressa o que está perto.
 */
import { CHUNK } from '../data/geo.ts';
import type { ChunkData } from '../data/format.ts';

const CELL = 25;
const cellKey = (i: number, j: number): number => (i + 4096) * 8192 + (j + 4096);

interface DeckSeg {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  half: number;
  kind: number;
  /** Os troços vizinhos do mesmo tabuleiro (nas juntas do meio). */
  prev?: DeckSeg;
  next?: DeckSeg;
}
interface SolidPoly {
  bottom: number;
  top: number;
  pts: Float32Array; // x, z do mundo
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

class ChunkPhys {
  readonly ox: number;
  readonly oz: number;
  readonly n: number;
  readonly step: number;
  readonly heights: Float32Array;
  readonly holes: Uint8Array;
  readonly decks: DeckSeg[] = [];
  readonly solids: SolidPoly[] = [];
  constructor(c: ChunkData) {
    this.ox = c.cx * CHUNK;
    this.oz = c.cz * CHUNK;
    const t = c.terrain!;
    this.n = t.n;
    this.step = t.step;
    this.heights = t.heights;
    this.holes = t.holes;
    for (const d of c.decks) {
      const half = d.width / 2 + 0.4;
      let last: DeckSeg | undefined;
      for (let i = 0; i + 1 < d.pts.length / 3; i++) {
        const s: DeckSeg = {
          ax: d.pts[i * 3] + this.ox,
          ay: d.pts[i * 3 + 1],
          az: d.pts[i * 3 + 2] + this.oz,
          bx: d.pts[i * 3 + 3] + this.ox,
          by: d.pts[i * 3 + 4],
          bz: d.pts[i * 3 + 5] + this.oz,
          half,
          kind: d.kind,
          prev: last
        };
        if (last) last.next = s;
        last = s;
        this.decks.push(s);
      }
    }
    for (const s of c.solids) {
      const pts = new Float32Array(s.pts.length);
      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      for (let i = 0; i < s.pts.length; i += 2) {
        const x = s.pts[i] + this.ox,
          z = s.pts[i + 1] + this.oz;
        pts[i] = x;
        pts[i + 1] = z;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
      this.solids.push({ bottom: s.bottom, top: s.top, pts, minX, maxX, minZ, maxZ });
    }
  }
  /** Altura do terreno, ou NaN num buraco (boca de túnel). */
  terrain(x: number, z: number): number {
    const fx = (x - this.ox) / this.step,
      fz = (z - this.oz) / this.step;
    const n = this.n;
    const i = Math.max(0, Math.min(n - 2, Math.floor(fx))),
      j = Math.max(0, Math.min(n - 2, Math.floor(fz)));
    const cell = i + (n - 1) * j;
    if (this.holes[cell >> 3] & (1 << (cell & 7))) return NaN;
    const tx = Math.max(0, Math.min(1, fx - i)),
      tz = Math.max(0, Math.min(1, fz - j));
    const h = this.heights;
    const a = h[i + n * j],
      b = h[i + 1 + n * j],
      c = h[i + n * (j + 1)],
      d = h[i + 1 + n * (j + 1)];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }
}

/** O ponto cai num dos troços seguintes (dir 1) ou anteriores (-1) do mesmo tabuleiro, até quatro (os troços têm uns 4 m
 * e a meia largura chega aos 10). */
function covered(x: number, z: number, s: DeckSeg, dir: 1 | -1): boolean {
  let q = dir > 0 ? s.next : s.prev;
  for (let k = 0; q && k < 4; k++, q = dir > 0 ? q.next : q.prev) if (within(x, z, q, dir)) return true;
  return false;
}

/** O ponto cai no troço (projeção dentro dele e a menos de meia largura). Em cima da junta (t = 0 de um, 1 do outro)
 * conta só um dos dois lados, para os dois troços não se darem a vez um ao outro e o tabuleiro sumir ali. */
function within(x: number, z: number, s: DeckSeg, dir: 1 | -1): boolean {
  const vx = s.bx - s.ax,
    vz = s.bz - s.az;
  const l2 = vx * vx + vz * vz;
  if (!l2) return false;
  const t = ((x - s.ax) * vx + (z - s.az) * vz) / l2;
  return (dir > 0 ? t > 0 && t <= 1 : t >= 0 && t < 1) && Math.hypot(s.ax + vx * t - x, s.az + vz * t - z) <= s.half;
}

/** Distância de p ao segmento e o parâmetro t. */
function seg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): [number, number] {
  const vx = bx - ax,
    vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return [Math.hypot(px - ax - vx * t, pz - az - vz * t), t];
}

export interface Surface {
  y: number;
  /** 0 = terreno, 1 = tabuleiro (ponte, túnel). */
  deck: boolean;
}

/** Uma célula de 25 m da grelha global: o que lá cai, de qualquer bloco. */
interface Bucket {
  decks: DeckSeg[];
  solids: SolidPoly[];
}

export class Ground {
  private chunks = new Map<string, ChunkPhys>();
  private grid = new Map<number, Bucket>();
  private bucket(i: number, j: number): Bucket {
    const k = cellKey(i, j);
    let b = this.grid.get(k);
    if (!b) this.grid.set(k, (b = { decks: [], solids: [] }));
    return b;
  }
  private cover(x0: number, z0: number, x1: number, z1: number, put: (b: Bucket) => void): void {
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) put(this.bucket(i, j));
  }
  add(key: string, c: ChunkData): void {
    if (!c.terrain) return;
    const p = new ChunkPhys(c);
    this.chunks.set(key, p);
    for (const s of p.decks) this.cover(Math.min(s.ax, s.bx) - s.half, Math.min(s.az, s.bz) - s.half, Math.max(s.ax, s.bx) + s.half, Math.max(s.az, s.bz) + s.half, b => b.decks.push(s));
    for (const s of p.solids) this.cover(s.minX, s.minZ, s.maxX, s.maxZ, b => b.solids.push(s));
  }
  remove(key: string): void {
    const p = this.chunks.get(key);
    if (!p) return;
    this.chunks.delete(key);
    const decks = new Set(p.decks),
      solids = new Set(p.solids);
    for (const s of p.decks)
      this.cover(Math.min(s.ax, s.bx) - s.half, Math.min(s.az, s.bz) - s.half, Math.max(s.ax, s.bx) + s.half, Math.max(s.az, s.bz) + s.half, b => {
        if (b.decks.length) b.decks = b.decks.filter(d => !decks.has(d));
      });
    for (const s of p.solids)
      this.cover(s.minX, s.minZ, s.maxX, s.maxZ, b => {
        if (b.solids.length) b.solids = b.solids.filter(d => !solids.has(d));
      });
  }
  /** Os tabuleiros que a grelha tem em (x, z), para os testes (tipo, alturas, distância ao eixo). */
  decksAt(x: number, z: number): { kind: number; ay: number; by: number; d: number; half: number }[] {
    return (this.cell(x, z)?.decks ?? []).map(s => ({ kind: s.kind, ay: s.ay, by: s.by, d: seg(x, z, s.ax, s.az, s.bx, s.bz)[0], half: s.half }));
  }
  /** Quantos prédios (os sólidos) há a menos de r metros de (x, z), contados pela caixa de cada um (para os peões). */
  builtNear(x: number, z: number, r: number): number {
    const seen = new Set<SolidPoly>();
    for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
        for (const s of this.grid.get(cellKey(i, j))?.solids ?? []) {
          if (seen.has(s)) continue;
          if (x < s.minX - r || x > s.maxX + r || z < s.minZ - r || z > s.maxZ + r) continue;
          seen.add(s);
        }
    return seen.size;
  }
  private cell(x: number, z: number): Bucket | undefined {
    return this.grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
  }
  /** Interiores abertos (lojas, o átrio da estação): ver world/interiors.ts. */
  rooms: {
    contain(x: number, z: number, r: number, y0: number, y1: number): { x: number; z: number; nx: number; nz: number } | null | undefined;
    /** O chão em (x, z) para quem tem os pés a `feet` (os pisos do shopping: o mais alto ao alcance). */
    floorAt?(x: number, z: number, feet?: number): number | null;
  }[] = [];
  has(x: number, z: number): boolean {
    return this.chunks.has(this.key(x, z));
  }
  private key(x: number, z: number): string {
    return `${Math.floor(x / CHUNK)}_${Math.floor(z / CHUNK)}`;
  }
  private at(x: number, z: number): ChunkPhys | undefined {
    return this.chunks.get(this.key(x, z));
  }
  /**
   * A superfície em (x, z) onde fica quem está à altura `feet`: a mais alta que não esteja acima de
   * feet + `climb` (degraus, lancis). Sem nenhuma por baixo, a mais baixa (caiu de uma ponte para o rio…).
   */
  surface(x: number, z: number, feet = Infinity, climb = 0.6): Surface | null {
    // o soalho de um interior aberto
    for (const room of this.rooms) {
      const f = room.floorAt?.(x, z, feet);
      if (f !== undefined && f !== null && f <= feet + climb + 0.5) return { y: f, deck: true };
    }
    const c = this.at(x, z);
    if (!c) return null;
    let best = -Infinity,
      bestDeck = false,
      lowest = Infinity,
      lowestDeck = false;
    const take = (y: number, deck: boolean) => {
      if (y <= feet + climb && y > best) {
        best = y;
        bestDeck = deck;
      }
      if (y < lowest) {
        lowest = y;
        lowestDeck = deck;
      }
    };
    const t = c.terrain(x, z);
    if (!Number.isNaN(t)) take(t, false);
    for (const s of this.cell(x, z)?.decks ?? []) {
      const [d, tt] = seg(x, z, s.ax, s.az, s.bx, s.bz);
      if (d > s.half) continue;
      // além da ponta de um troço, numa junta do meio do tabuleiro, quem decide é o troço vizinho se o ponto cai nele:
      // com a ponta presa, até meia largura antes de cada junta o chão ficava à altura dela, e as rampas dos viadutos
      // eram escadas de 0,3 m a cada 4 m (o carro saltava). Só no lado de fora das curvas (o ponto fora dos dois
      // troços) vale a altura da junta
      if (tt >= 1 && covered(x, z, s, 1)) continue;
      if (tt <= 0 && covered(x, z, s, -1)) continue;
      // além da ponta de verdade do tabuleiro (a última junta, sem vizinho), só até 1 m: antes valia até meia largura
      // (6 m nos largos), um disco plano à altura da ponta; numa encosta, o chão a seguir à ponta ficava um degrau
      // (nos túneis fica como era: a boca encosta ao buraco do terreno, que vai um pouco além da ponta)
      if (s.kind !== 2 && ((tt <= 0 && !s.prev) || (tt >= 1 && !s.next))) {
        const vx = s.bx - s.ax,
          vz = s.bz - s.az;
        const l = Math.hypot(vx, vz) || 1;
        const along = ((x - s.ax) * vx + (z - s.az) * vz) / l;
        if (along < -1 || along > l + 1) continue;
      }
      take(s.ay + (s.by - s.ay) * tt, true);
    }
    if (best > -Infinity) return { y: best, deck: bestDeck };
    if (lowest < Infinity) return { y: lowest, deck: lowestDeck };
    return null;
  }
  /** Altura do chão (atalho para o mapa e as câmaras). */
  height(x: number, z: number, feet = Infinity): number {
    return this.surface(x, z, feet)?.y ?? 0;
  }
  /**
   * Empurra um círculo (x, z, raio) para fora das paredes dos prédios que cruzam a faixa de alturas
   * [y0, y1]. Devolve a correção e a normal da última parede tocada (ou null sem contacto).
   */
  push(x: number, z: number, r: number, y0: number, y1: number): { x: number; z: number; nx: number; nz: number } | null {
    // dentro de um interior aberto: as paredes são as da sala (e o vão da porta deixa passar)
    for (const room of this.rooms) {
      const res = room.contain(x, z, r, y0, y1);
      if (res !== undefined) return res;
    }
    let px = x,
      pz = z,
      hit = false,
      nx = 0,
      nz = 0;
    const seen = new Set<SolidPoly>();
    for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
        for (const s of this.grid.get(cellKey(i, j))?.solids ?? []) {
          if (seen.has(s)) continue;
          seen.add(s);
          if (s.top < y0 || s.bottom > y1) continue;
          if (px < s.minX - r || px > s.maxX + r || pz < s.minZ - r || pz > s.maxZ + r) continue;
          const res = pushOut(px, pz, r, s.pts);
          if (res) {
            px = res[0];
            pz = res[1];
            nx = res[2];
            nz = res[3];
            hit = true;
          }
        }
      }
    return hit ? { x: px, z: pz, nx, nz } : null;
  }
}

/** Círculo contra polígono: devolve a posição corrigida e a normal, ou null se não toca. */
function pushOut(x: number, z: number, r: number, pts: Float32Array): [number, number, number, number] | null {
  const n = pts.length / 2;
  let inside = false;
  let best = Infinity,
    bx = 0,
    bz = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[i * 2],
      zi = pts[i * 2 + 1],
      xj = pts[j * 2],
      zj = pts[j * 2 + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    const [d, t] = seg(x, z, xj, zj, xi, zi);
    if (d < best) {
      best = d;
      bx = xj + (xi - xj) * t;
      bz = zj + (zi - zj) * t;
    }
  }
  if (!inside && best >= r) return null;
  let dx = x - bx,
    dz = z - bz;
  const l = Math.hypot(dx, dz) || 1e-6;
  dx /= l;
  dz /= l;
  if (inside) {
    dx = -dx;
    dz = -dz;
  }
  return [bx + dx * r, bz + dz * r, dx, dz];
}
