// node auditoria/ferramentas/cursos-agua.ts <jogo>/<escala> <osm-<escala>.json do cache>
// Que parte dos quilómetros de rios, córregos, canais e valas a céu aberto do OSM aparece como água no jogo: amostra
// cada curso a cada 8 m e olha o tipo de chão do ponto do terreno mais perto (ou o nível de água interior).
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk, GROUND } = await import(R + 'src/cidade/data/format.ts');
const geo = await import(R + 'src/cidade/data/geo.ts');
const [target, osmFile] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
geo.setOrigin(manifest.origin.lon, manifest.origin.lat);
const cache = new Map<string, any>();
const chunk = (cx: number, cz: number) => {
  const key = `${cx}_${cz}`;
  if (!cache.has(key)) {
    const f = `${dir}chunk_${key}.bin`;
    let c = null;
    if (existsSync(f)) {
      const raw = gunzipSync(readFileSync(f));
      c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    }
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    cache.set(key, c);
  }
  return cache.get(key);
};
const isWater = (x: number, z: number): boolean | null => {
  const cx = Math.floor(x / 500),
    cz = Math.floor(z / 500);
  const c = chunk(cx, cz);
  if (!c?.terrain) return null;
  const t = c.terrain;
  // o ponto da grelha mais perto e os vizinhos (um curso estreito pode cair entre dois pontos)
  const fi = (x - cx * 500) / t.step,
    fj = (z - cz * 500) / t.step;
  for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const i = Math.min(t.n - 1, Math.floor(fi) + di),
      j = Math.min(t.n - 1, Math.floor(fj) + dj);
    const k = i + t.n * j;
    if (t.ground[k] === GROUND.water || (t.water && !Number.isNaN(t.water[k]))) return true;
  }
  return false;
};
const KINDS = new Set(['river', 'stream', 'canal', 'drain', 'ditch', 'tidal_channel']);
const osm = JSON.parse(readFileSync(osmFile, 'utf8'));
const tot: Record<string, [number, number]> = {};
const [bx0, bz0] = geo.project(manifest.bbox[0], manifest.bbox[3]),
  [bx1, bz1] = geo.project(manifest.bbox[2], manifest.bbox[1]);
for (const e of osm) {
  if (e.type !== 'way' || !e.tags || !KINDS.has(e.tags.waterway) || !e.geometry) continue;
  const t = e.tags;
  if ((t.tunnel && t.tunnel !== 'no') || t.covered === 'yes' || t.location === 'underground') continue;
  const pts = e.geometry.map((g: { lat: number; lon: number }) => geo.project(g.lon, g.lat));
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, az] = pts[s],
      [bx, bz] = pts[s + 1];
    const L = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(L / 8));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * (k + 0.5)) / n,
        z = az + ((bz - az) * (k + 0.5)) / n;
      if (x < bx0 || x > bx1 || z < bz0 || z > bz1) continue;
      const w = isWater(x, z);
      if (w === null) continue;
      const r = (tot[t.waterway] ??= [0, 0]);
      r[0] += L / n;
      if (w) r[1] += L / n;
    }
  }
}
let all = 0,
  ok = 0;
for (const [k, [l, w]] of Object.entries(tot).sort((a, b) => b[1][0] - a[1][0])) {
  console.log(`  ${k.padEnd(14)} ${(l / 1000).toFixed(1).padStart(7)} km, como água no jogo ${((100 * w) / l).toFixed(1).padStart(5)}%`);
  all += l;
  ok += w;
}
console.log(`${target}: cursos d'água a céu aberto ${(all / 1000).toFixed(1)} km; presentes como água ${((100 * ok) / all).toFixed(1)}%`);
