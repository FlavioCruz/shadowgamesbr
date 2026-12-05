/**
 * Carregamento contínuo dos blocos à volta do jogador: pede primeiro os mais perto (no máximo dois de cada
 * vez), monta-os e liberta os que ficam longe (geometria, colisão e tudo). Baixar, abrir e montar os prédios
 * das plantas corre em dois workers (gen/worker.ts); aqui só se criam as malhas. O raio vem das configurações
 * (1 = 3 × 3 blocos, 2 = 5 × 5, 3 = 7 × 7).
 */
import * as THREE from 'three';
import { CHUNK, chunkKey } from '../data/geo.ts';
import { decodeChunk, type ChunkData, type Manifest } from '../data/format.ts';
import { generateChunk } from '../gen/chunk.ts';
import type { ChunkReply } from '../gen/worker.ts';
import { buildChunkView, type ChunkView, type Kit } from './chunkview.ts';
import type { Ground } from './ground.ts';

/** Baixa um ficheiro e abre o gzip se vier comprimido (o servidor pode já ter descomprimido). */
export async function fetchBinary(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const head = new Uint8Array(buf, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buf;
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

/** Dois workers que montam os blocos; sem workers (navegador antigo), monta na linha principal. */
class ChunkWorkers {
  private workers: Worker[] = [];
  private next = 0;
  private seq = 0;
  private waiting = new Map<number, { ok: (d: ChunkData) => void; fail: (e: Error) => void }>();
  constructor() {
    try {
      for (let i = 0; i < 2; i++) {
        const w = new Worker(new URL('../gen/worker.ts', import.meta.url), { type: 'module' });
        w.onmessage = (e: MessageEvent<ChunkReply>) => {
          const r = e.data;
          const p = this.waiting.get(r.id);
          if (!p) return;
          this.waiting.delete(r.id);
          if ('error' in r) p.fail(new Error(r.error));
          else p.ok(r.data);
        };
        this.workers.push(w);
      }
    } catch {
      this.workers = [];
    }
  }
  load(url: string): Promise<ChunkData> {
    if (!this.workers.length) return fetchBinary(url).then(buf => generateChunk(decodeChunk(buf)));
    const id = ++this.seq;
    const w = this.workers[this.next++ % this.workers.length];
    return new Promise((ok, fail) => {
      this.waiting.set(id, { ok, fail });
      w.postMessage({ id, url: new URL(url, location.href).href });
    });
  }
}

interface Slot {
  key: string;
  cx: number;
  cz: number;
  state: 'loading' | 'ready' | 'failed';
  data?: ChunkData;
  view?: ChunkView;
}

export class Streamer {
  readonly slots = new Map<string, Slot>();
  radius = 2;
  private inflight = 0;
  private exists: Set<string>;
  private base: string;
  private scene: THREE.Scene;
  private kit: Kit;
  private ground: Ground;
  private workers = new ChunkWorkers();
  onLoaded: (slot: Slot) => void = () => {};
  constructor(base: string, manifest: Manifest, scene: THREE.Scene, kit: Kit, ground: Ground) {
    this.base = base;
    this.exists = new Set(manifest.chunks);
    this.scene = scene;
    this.kit = kit;
    this.ground = ground;
  }
  /** Os blocos que faltam à volta de (x, z), do mais perto para o mais longe. */
  private wanted(x: number, z: number, radius: number): { key: string; cx: number; cz: number; d: number }[] {
    const cx0 = Math.floor(x / CHUNK),
      cz0 = Math.floor(z / CHUNK);
    const out: { key: string; cx: number; cz: number; d: number }[] = [];
    for (let dz = -radius; dz <= radius; dz++)
      for (let dx = -radius; dx <= radius; dx++) {
        const cx = cx0 + dx,
          cz = cz0 + dz;
        const key = chunkKey(cx, cz);
        if (!this.exists.has(key)) continue;
        const d = Math.hypot((cx + 0.5) * CHUNK - x, (cz + 0.5) * CHUNK - z);
        out.push({ key, cx, cz, d });
      }
    return out.sort((a, b) => a.d - b.d);
  }
  update(x: number, z: number): void {
    for (const w of this.wanted(x, z, this.radius)) {
      if (this.inflight >= 2) break;
      if (this.slots.has(w.key)) continue;
      this.load(w.key, w.cx, w.cz);
    }
    // liberta o que ficou a mais de raio + 1 blocos
    const cx0 = Math.floor(x / CHUNK),
      cz0 = Math.floor(z / CHUNK);
    for (const [key, s] of this.slots) {
      if (Math.max(Math.abs(s.cx - cx0), Math.abs(s.cz - cz0)) <= this.radius + 1) continue;
      if (s.state === 'loading') continue;
      this.drop(key);
    }
  }
  private load(key: string, cx: number, cz: number): void {
    const slot: Slot = { key, cx, cz, state: 'loading' };
    this.slots.set(key, slot);
    this.inflight++;
    this.workers
      .load(`${this.base}chunk_${key}.bin`)
      .then(data => {
        if (this.slots.get(key) !== slot) return;
        slot.data = data;
        this.ground.add(key, slot.data);
        slot.view = buildChunkView(slot.data, this.kit, (px, pz) => this.ground.surface(px, pz)?.y ?? null);
        this.scene.add(slot.view.group);
        slot.state = 'ready';
        this.onLoaded(slot);
      })
      .catch(err => {
        console.warn('cidade: bloco', key, err);
        slot.state = 'failed';
      })
      .finally(() => this.inflight--);
  }
  private drop(key: string): void {
    const s = this.slots.get(key);
    if (!s) return;
    if (s.view) {
      this.scene.remove(s.view.group);
      s.view.dispose();
    }
    this.ground.remove(key);
    this.slots.delete(key);
  }
  /** Quantos dos blocos à volta de (x, z) já estão prontos (para a barra de carregamento). */
  progress(x: number, z: number, radius = 1): { ready: number; total: number } {
    const list = this.wanted(x, z, radius);
    return { ready: list.filter(w => this.slots.get(w.key)?.state === 'ready' || this.slots.get(w.key)?.state === 'failed').length, total: list.length };
  }
  stats(): { chunks: number; triangles: number } {
    let chunks = 0,
      triangles = 0;
    for (const s of this.slots.values())
      if (s.view) {
        chunks++;
        triangles += s.view.triangles;
      }
    return { chunks, triangles };
  }
  /** O bloco pronto onde fica (x, z). */
  viewAt(x: number, z: number): ChunkView | undefined {
    return this.slots.get(chunkKey(Math.floor(x / CHUNK), Math.floor(z / CHUNK)))?.view;
  }
  clear(): void {
    for (const key of [...this.slots.keys()]) this.drop(key);
  }
}
