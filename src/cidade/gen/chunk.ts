/**
 * Monta o que o bloco traz por montar: os prédios a partir das plantas (paredes, telhados, pormenores e
 * colisão), juntos às malhas que já vêm feitas (pontes, túneis, muros). Corre no worker do jogo
 * (gen/worker.ts) e nos testes (Node).
 */
import { CHUNK } from '../data/geo.ts';
import type { ChunkData, MeshData } from '../data/format.ts';
import { MeshBuilder } from './mesh.ts';
import { genBuilding, type BuildingSink } from './buildings.ts';

/** Junta duas malhas (as posições já estão no mesmo referencial, o canto do bloco). */
export function mergeMesh(a: MeshData | null, b: MeshData | null): MeshData | null {
  if (!a) return b;
  if (!b) return a;
  const cat = <T extends Float32Array | Int8Array | Uint8Array | Uint32Array>(x: T, y: T, make: new (n: number) => T): T => {
    const out = new make(x.length + y.length);
    out.set(x);
    out.set(y, x.length);
    return out;
  };
  const off = a.pos.length / 3;
  const idx = new Uint32Array(a.idx.length + b.idx.length);
  idx.set(a.idx);
  for (let i = 0; i < b.idx.length; i++) idx[a.idx.length + i] = b.idx[i] + off;
  return { pos: cat(a.pos, b.pos, Float32Array), nor: cat(a.nor, b.nor, Int8Array), uv: cat(a.uv, b.uv, Float32Array), attr: cat(a.attr, b.attr, Uint8Array), idx };
}

/** Monta os prédios das plantas no próprio bloco (e tira as plantas). */
export function generateChunk(data: ChunkData): ChunkData {
  const plans = data.plans;
  if (!plans?.length) return data;
  const ox = data.cx * CHUNK,
    oz = data.cz * CHUNK;
  const sink: BuildingSink = { ox, oz, buildings: new MeshBuilder(ox, oz), details: [], solids: [] };
  for (const p of plans) genBuilding(p, sink);
  data.buildings = mergeMesh(data.buildings, sink.buildings.data());
  const prev = data.details ?? new Float32Array(0);
  const details = new Float32Array(prev.length + sink.details.length);
  details.set(prev);
  details.set(sink.details, prev.length);
  data.details = details;
  data.solids = data.solids.concat(sink.solids);
  data.plans = undefined;
  return data;
}
