// node auditoria/ferramentas/cursos-agua.ts <jogo>/<escala> <osm-<escala>.json do cache>
// Que parte dos quilómetros de rios, córregos, canais e valas a céu aberto do OSM aparece como água no jogo: amostra
// cada curso a cada 8 m e olha se a célula do terreno onde cai fica desenhada como água (ver isWater).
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
// à vista como água: a água interior do jogo (src/cidade/world/chunkview.ts, waterGeometry) vai até meio caminho entre
// os pontos com água e os sem; aqui, a fração dos cantos com água pesada pela posição na célula (bilinear) a 0,5 ou
// mais, ou dentro da fita de um curso estreito (os com menos de 12 m: pipeline/cidade/streams.ts). O mar (tipo água)
// conta da mesma maneira. Antes bastava um dos quatro cantos, e um rio de uma só fila de pontos
// contava como presente sem nenhum triângulo desenhado (o jogo de então pedia três cantos)
const isWater = (x: number, z: number): boolean | null => {
  const cx = Math.floor(x / 500),
    cz = Math.floor(z / 500);
  const c = chunk(cx, cz);
  if (!c?.terrain) return null;
  const t = c.terrain;
  const fx = (x - cx * 500) / t.step,
    fz = (z - cz * 500) / t.step;
  const i = Math.min(t.n - 2, Math.floor(fx)),
    j = Math.min(t.n - 2, Math.floor(fz));
  const tx = fx - i,
    tz = fz - j;
  const w = (k: number) => (t.water && !Number.isNaN(t.water[k])) || t.ground[k] === GROUND.water ? 1 : 0;
  const k = i + t.n * j;
  const v = (w(k) * (1 - tx) + w(k + 1) * tx) * (1 - tz) + (w(k + t.n) * (1 - tx) + w(k + t.n + 1) * tx) * tz;
  if (v >= 0.5) return true;
  // ou dentro da fita de um curso estreito (c.streams)
  const S = c.streams as Float32Array | undefined;
  if (!S) return false;
  const lx = x - cx * 500,
    lz = z - cz * 500;
  for (let o = 0; o < S.length; ) {
    const n = S[o],
      h = S[o + 1],
      p = o + 2;
    for (let q = 0; q + 1 < n; q++) {
      const ax = S[p + q * 3],
        az = S[p + q * 3 + 2],
        bx = S[p + q * 3 + 3],
        bz = S[p + q * 3 + 5];
      const vx = bx - ax,
        vz = bz - az,
        l2 = vx * vx + vz * vz || 1;
      const u = Math.max(0, Math.min(1, ((lx - ax) * vx + (lz - az) * vz) / l2));
      if (Math.hypot(ax + vx * u - lx, az + vz * u - lz) <= h + 0.5) return true;
    }
    o = p + n * 3;
  }
  return false;
};
const lost = new Map<string, number>();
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
      else if (t.name) {
        lost.set(t.name, (lost.get(t.name) ?? 0) + L / n);
        // NOME=<nome>: os pontos desse curso que não se veem
        if (process.env.NOME === t.name && Math.random() < 0.15) console.log('  falta em', Math.round(x), Math.round(z));
      }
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
console.log(`${target}: cursos d'água a céu aberto ${(all / 1000).toFixed(1)} km; à vista como água ${((100 * ok) / all).toFixed(1)}%`);
console.log('os com nome que mais faltam (km):');
for (const [k, l] of [...lost].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${(l / 1000).toFixed(2).padStart(6)}  ${k}`);
