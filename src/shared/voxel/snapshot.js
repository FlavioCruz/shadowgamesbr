/**
 * Fotografia do que mudou no mundo desde a geração: só os pedaços (32³) que mudaram, comprimidos em
 * sequências (material, quantas vezes) e guardados em texto (base64). Serve para salvar o progresso
 * (o mundo é gerado de novo pela semente e as mudanças vão por cima) e para quem entra numa partida
 * de multijogador já em andamento.
 */
import { CS3 } from './voxels.js';

/** Sequências (material, repetições) de um pedaço, em bytes: material + repetições em varint. */
function packChunk(arr) {
  const out = [];
  for (let i = 0; i < arr.length; ) {
    const v = arr[i];
    let n = 1;
    while (i + n < arr.length && arr[i + n] === v) n++;
    out.push(v);
    let k = n;
    while (k >= 128) {
      out.push((k & 127) | 128);
      k >>>= 7;
    }
    out.push(k);
    i += n;
  }
  return out;
}
function unpackChunk(bytes, from, to) {
  const arr = new Uint8Array(CS3);
  let p = 0;
  for (let i = from; i < to && p < CS3; ) {
    const v = bytes[i++];
    let n = 0,
      shift = 0,
      b;
    do {
      b = bytes[i++];
      n |= (b & 127) << shift;
      shift += 7;
    } while (b & 128);
    arr.fill(v, p, Math.min(CS3, p + n));
    p += n;
  }
  return arr;
}
const toB64 = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = text => {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

/** Os pedaços que mudaram (ou a lista dada), num texto. */
export function snapshot(world, list = null) {
  const ids = list ? [...list] : world.originals ? [...world.originals.keys()] : [];
  const bytes = [];
  for (const ci of ids) {
    const c = world.chunks[ci];
    const packed = c ? packChunk(c) : packChunk(new Uint8Array(CS3).fill(world.fill[ci]));
    bytes.push(ci & 255, (ci >> 8) & 255, (ci >> 16) & 255);
    const len = packed.length;
    bytes.push(len & 255, (len >> 8) & 255, (len >> 16) & 255);
    for (const b of packed) bytes.push(b);
  }
  return toB64(Uint8Array.from(bytes));
}

/** Põe por cima do mundo (recém-gerado) os pedaços do texto. Devolve quantos pedaços entraram. */
export function restore(world, text) {
  if (!text) return 0;
  const bytes = fromB64(text);
  let i = 0,
    n = 0;
  while (i + 6 <= bytes.length) {
    const ci = bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16);
    const len = bytes[i + 3] | (bytes[i + 4] << 8) | (bytes[i + 5] << 16);
    i += 6;
    if (ci >= world.chunks.length) break;
    const arr = unpackChunk(bytes, i, i + len);
    i += len;
    if (world.originals && !world.originals.has(ci)) world.originals.set(ci, world.chunks[ci] ? world.chunks[ci].slice() : world.fill[ci]);
    world.chunks[ci] = arr;
    world.version[ci]++;
    world.dirty.add(ci);
    // os vizinhos refazem a borda
    const cx = ci % world.ncx,
      r = (ci - cx) / world.ncx,
      cz = r % world.ncz,
      cy = (r - cz) / world.ncz;
    for (const [dx, dy, dz] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1]
    ]) {
      const x = cx + dx,
        y = cy + dy,
        z = cz + dz;
      if (x < 0 || y < 0 || z < 0 || x >= world.ncx || y >= world.ncy || z >= world.ncz) continue;
      const j = world.chunkIndex(x, y, z);
      world.version[j]++;
      world.dirty.add(j);
    }
    n++;
  }
  world.changes.length = 0;
  return n;
}
