/**
 * O worker dos blocos: baixa, abre o gzip, lê e monta os prédios fora da linha principal (o jogo não
 * engasga quando chega um bloco novo). Devolve o ChunkData com os buffers transferidos.
 */
import { decodeChunk, type ChunkData } from '../data/format.ts';
import { generateChunk } from './chunk.ts';

export interface ChunkRequest {
  id: number;
  url: string;
}
export type ChunkReply = { id: number; data: ChunkData } | { id: number; error: string };

async function fetchBinary(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const head = new Uint8Array(buf, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Os buffers a transferir (sem cópia) de volta para a página. */
function transferables(d: ChunkData): ArrayBuffer[] {
  const set = new Set<ArrayBuffer>();
  const add = (a?: ArrayBufferView | null) => a && set.add(a.buffer as ArrayBuffer);
  for (const m of [d.buildings, d.roads]) if (m) [m.pos, m.nor, m.uv, m.attr, m.idx].forEach(add);
  if (d.terrain) [d.terrain.heights, d.terrain.ground, d.terrain.holes].forEach(add);
  [d.trees, d.lamps, d.details, d.facade, d.walks].forEach(add);
  for (const s of d.solids) add(s.pts);
  for (const k of d.decks) add(k.pts);
  if (d.graph) [d.graph.ids, d.graph.nodes, d.graph.edges, d.graph.info].forEach(add);
  return [...set];
}

self.onmessage = async (e: MessageEvent<ChunkRequest>) => {
  const { id, url } = e.data;
  try {
    const data = generateChunk(decodeChunk(await fetchBinary(url)));
    (self as unknown as Worker).postMessage({ id, data } satisfies ChunkReply, transferables(data));
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String((err as Error)?.message ?? err) } satisfies ChunkReply);
  }
};
