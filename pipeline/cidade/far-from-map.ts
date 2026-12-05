/**
 * Gera só o horizonte (far.bin) de um mapa já gerado, a partir dos blocos (o relevo e as plantas dos prédios
 * que estão neles), sem refazer o mapa: node pipeline/cidade/far-from-map.ts <jogo>/<escala>
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { CHUNK, TERRAIN_N } from '../../src/cidade/data/geo.ts';
import { GROUND, decodeChunk, type Manifest } from '../../src/cidade/data/format.ts';
import { encodeFar, FAR_BOX } from '../../src/cidade/data/far.ts';
import { buildFar } from './far.ts';
import type { Terrain } from './terrain.ts';
import type { ChunkSet } from './chunks.ts';

const target = process.argv[2];
if (!target) throw new Error('uso: node pipeline/cidade/far-from-map.ts <jogo>/<escala>');
const dir = new URL(`../../public/${target}/`, import.meta.url);
const manifestFile = new URL('manifest.json', dir);
if (!existsSync(manifestFile)) throw new Error(`não há mapa em public/${target}/`);
const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as Manifest;
const r = manifest.range;
const per = TERRAIN_N - 1;
const nx = (r.x1 - r.x0 + 1) * per + 1,
  nz = (r.z1 - r.z0 + 1) * per + 1;
const step = CHUNK / per;
const h = new Float32Array(nx * nz);
// sem bloco: mar
const ground = new Uint8Array(nx * nz).fill(GROUND.water);
const map = new Map<string, { cx: number; cz: number; plans: NonNullable<ReturnType<typeof decodeChunk>['plans']> }>();
let n = 0;
for (const key of manifest.chunks) {
  const raw = gunzipSync(readFileSync(new URL(`chunk_${key}.bin`, dir)));
  const c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  if (c.terrain) {
    const t = c.terrain;
    const i0 = (c.cx - r.x0) * per,
      j0 = (c.cz - r.z0) * per;
    for (let j = 0; j < t.n; j++)
      for (let i = 0; i < t.n; i++) {
        const k = i0 + i + nx * (j0 + j);
        h[k] = t.heights[i + t.n * j];
        ground[k] = t.ground[i + t.n * j];
      }
  }
  map.set(key, { cx: c.cx, cz: c.cz, plans: c.plans ?? [] });
  if (++n % 200 === 0) console.log(`  ${n} / ${manifest.chunks.length} blocos`);
}
const x0 = r.x0 * CHUNK,
  z0 = r.z0 * CHUNK;
const terrain: Terrain = {
  x0,
  z0,
  nx,
  nz,
  step,
  h,
  ground,
  holes: new Uint8Array(0),
  at(x: number, z: number) {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)),
      fz = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    const i = Math.floor(fx),
      j = Math.floor(fz),
      u = fx - i,
      v = fz - j;
    const k = i + nx * j;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v;
  }
};
const far = buildFar(terrain, { range: r, map } as unknown as ChunkSet);
const bytes = gzipSync(encodeFar(far), { level: 9 });
writeFileSync(new URL('far.bin', dir), bytes);
manifest.far = true;
writeFileSync(manifestFile, JSON.stringify(manifest, null, 1));
console.log(`horizonte de ${target}: ${far.w} × ${far.h}, ${far.boxes.length / FAR_BOX} caixas (${(bytes.length / 1024).toFixed(0)} KB)`);
