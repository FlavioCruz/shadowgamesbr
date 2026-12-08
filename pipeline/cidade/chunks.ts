/**
 * Os blocos de 500 × 500 m: cada um junta as malhas, as árvores, os postes, a colisão, o grafo das ruas e
 * os nomes do que cai nele, e no fim vira um `chunk_X_Z.bin` com a fatia do terreno.
 */
import { CHUNK, TERRAIN_N, chunkKey } from '../../src/cidade/data/geo.ts';
import { encodeChunk, type ChunkData, type Deck, type Label, type Solid, type BuildingPlan } from '../../src/cidade/data/format.ts';
import { MeshBuilder } from '../../src/cidade/gen/mesh.ts';
import type { RoadPlan, Crossing } from '../../src/cidade/gen/roads.ts';
import type { Terrain } from './terrain.ts';

export interface Parts {
  cx: number;
  cz: number;
  ox: number;
  oz: number;
  buildings: MeshBuilder;
  roads: MeshBuilder;
  trees: number[];
  lamps: number[];
  /** x, y, z, rotação, tipo, tamanho (DETAIL). */
  details: number[];
  /** Prédios (o jogo monta-os). */
  plans: BuildingPlan[];
  /** Vias e passadeiras (o jogo monta-as). */
  roadPlans: RoadPlan[];
  crossings: Crossing[];
  solids: Solid[];
  decks: Deck[];
  graph: { ids: number[]; nodes: number[]; edges: number[]; info: number[]; index: Map<number, number> };
  labels: Label[];
  /** Semáforos do OSM: x, z (do bloco) por nó (o jogo liga-os ao cruzamento mais perto). */
  signals: number[];
  /** Cabos das linhas elétricas: x0, y0, z0, x1, y1, z1 (do bloco), flecha, espessura. */
  wires: number[];
  /** Cursos d'água estreitos em fita: por linha, o número de pontos, a meia largura e x, y, z (do bloco). */
  streams: number[];
}

export class ChunkSet {
  readonly range: { x0: number; z0: number; x1: number; z1: number };
  readonly map = new Map<string, Parts>();
  constructor(range: { x0: number; z0: number; x1: number; z1: number }) {
    this.range = range;
  }
  /** O bloco que contém (x, z), ou null fora do mapa. */
  at(x: number, z: number): Parts | null {
    const cx = Math.floor(x / CHUNK),
      cz = Math.floor(z / CHUNK);
    if (cx < this.range.x0 || cx > this.range.x1 || cz < this.range.z0 || cz > this.range.z1) return null;
    const key = chunkKey(cx, cz);
    let p = this.map.get(key);
    if (!p) {
      const ox = cx * CHUNK,
        oz = cz * CHUNK;
      p = {
        cx,
        cz,
        ox,
        oz,
        buildings: Object.assign(new MeshBuilder(ox, oz), { boxes: [] as number[] }),
        roads: new MeshBuilder(ox, oz),
        trees: [],
        lamps: [],
        details: [],
        plans: [],
        roadPlans: [],
        crossings: [],
        solids: [],
        decks: [],
        graph: { ids: [], nodes: [], edges: [], info: [], index: new Map() },
        labels: [],
        signals: [],
        wires: [],
        streams: []
      };
      this.map.set(key, p);
    }
    return p;
  }
  /** Nó do grafo no bloco (o mesmo nó do OSM só entra uma vez por bloco). */
  node(p: Parts, id: number, x: number, y: number, z: number): number {
    let i = p.graph.index.get(id);
    if (i === undefined) {
      i = p.graph.ids.length;
      p.graph.index.set(id, i);
      p.graph.ids.push(id);
      p.graph.nodes.push(x - p.ox, y, z - p.oz);
    }
    return i;
  }
}

/** Fatia do terreno global para o bloco (cx, cz). */
function terrainSlice(t: Terrain, cx: number, cz: number) {
  const n = TERRAIN_N;
  const i0 = Math.round((cx * CHUNK - t.x0) / t.step),
    j0 = Math.round((cz * CHUNK - t.z0) / t.step);
  const heights = new Float32Array(n * n),
    ground = new Uint8Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = Math.min(t.nx - 1, i0 + i) + t.nx * Math.min(t.nz - 1, j0 + j);
      heights[i + n * j] = t.h[k];
      ground[i + n * j] = t.ground[k];
    }
  const cells = (n - 1) * (n - 1);
  const holes = new Uint8Array(Math.ceil(cells / 8));
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const gi = i0 + i,
        gj = j0 + j;
      if (gi >= t.nx - 1 || gj >= t.nz - 1) continue;
      if (t.holes[gi + (t.nx - 1) * gj]) {
        const c = i + (n - 1) * j;
        holes[c >> 3] |= 1 << (c & 7);
      }
    }
  // a água interior (NaN onde não há)
  let water: Float32Array | undefined;
  if (t.wl) {
    for (let j = 0; j < n && !water; j++)
      for (let i = 0; i < n; i++) {
        const k = Math.min(t.nx - 1, i0 + i) + t.nx * Math.min(t.nz - 1, j0 + j);
        if (!Number.isNaN(t.wl[k])) {
          water = new Float32Array(n * n);
          break;
        }
      }
    if (water)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) water[i + n * j] = t.wl[Math.min(t.nx - 1, i0 + i) + t.nx * Math.min(t.nz - 1, j0 + j)];
  }
  return { n, step: t.step, heights, ground, holes, ...(water ? { water } : {}) };
}

/** As classes de mata do bloco (os mesmos pontos da fatia do terreno), ou nada se não tem mata. */
function woodsSlice(t: Terrain, cx: number, cz: number) {
  if (!t.woods || !t.woodRules) return undefined;
  const n = TERRAIN_N;
  const i0 = Math.round((cx * CHUNK - t.x0) / t.step),
    j0 = Math.round((cz * CHUNK - t.z0) / t.step);
  const cls = new Uint8Array(n * n);
  let any = false;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const v = t.woods[Math.min(t.nx - 1, i0 + i) + t.nx * Math.min(t.nz - 1, j0 + j)];
      cls[i + n * j] = v;
      if (v) any = true;
    }
  return any ? { cls, rules: t.woodRules } : undefined;
}

export function encodeAll(set: ChunkSet, terrain: Terrain): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  for (let cz = set.range.z0; cz <= set.range.z1; cz++)
    for (let cx = set.range.x0; cx <= set.range.x1; cx++) {
      const p = set.at(cx * CHUNK + 1, cz * CHUNK + 1)!;
      const data: ChunkData = {
        cx,
        cz,
        terrain: terrainSlice(terrain, cx, cz),
        woods: woodsSlice(terrain, cx, cz),
        buildings: p.buildings.data(),
        boxes: p.buildings.boxes?.length ? Float32Array.from(p.buildings.boxes) : undefined,
        roads: p.roads.data(),
        trees: Float32Array.from(p.trees),
        lamps: Float32Array.from(p.lamps),
        details: Float32Array.from(p.details),
        plans: p.plans,
        roadPlans: { plans: p.roadPlans, crossings: p.crossings },
        solids: p.solids,
        decks: p.decks,
        graph: { ids: Float64Array.from(p.graph.ids), nodes: Float32Array.from(p.graph.nodes), edges: Uint32Array.from(p.graph.edges), info: Uint8Array.from(p.graph.info) },
        labels: p.labels,
        signals: p.signals.length ? Float32Array.from(p.signals) : undefined,
        wires: p.wires.length ? Float32Array.from(p.wires) : undefined,
        streams: p.streams.length ? Float32Array.from(p.streams) : undefined
      };
      out.set(chunkKey(cx, cz), encodeChunk(data));
    }
  return out;
}
