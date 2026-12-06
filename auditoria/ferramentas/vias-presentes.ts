// node auditoria/ferramentas/vias-presentes.ts <jogo>/<escala> <osm-<escala>.json do cache> <busway|runway|taxiway>
// Que parte dos quilómetros de um tipo de via do OSM existe no jogo: amostra cada via a cada 10 m e procura uma faixa
// (as polilinhas das vias dos blocos) a menos de meia largura + 3 m. Para os corredores do BRT (busway) e as pistas e
// caminhos de circulação dos aeroportos (runway, taxiway).
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk } = await import(R + 'src/cidade/data/format.ts');
const geo = await import(R + 'src/cidade/data/geo.ts');
const [target, osmFile, kind] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
geo.setOrigin(manifest.origin.lon, manifest.origin.lat);
// a faixa certa: o corredor de ônibus tem a marca de só ônibus (bit 128 das flags); a pista é larga e de classe 0
const fits = (attr: number[], half: number) => (kind === 'busway' ? (attr[1] & 128) !== 0 : kind === 'runway' ? attr[0] === 0 && half >= 15 : half >= 7);
const cache = new Map<string, { pts: Float32Array; half: number }[] | null>();
const plansAt = (cx: number, cz: number) => {
  // (as polilinhas das vias vêm em coordenadas do mundo; as dos tabuleiros, do bloco)
  const key = `${cx}_${cz}`;
  if (!cache.has(key)) {
    const f = `${dir}chunk_${key}.bin`;
    let v: { pts: Float32Array; half: number }[] | null = null;
    if (existsSync(f)) {
      const raw = gunzipSync(readFileSync(f));
      const c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
      v = (c.roadPlans?.plans ?? []).filter((p: { attr: number[]; half: number }) => fits(p.attr, p.half)).map((p: { pts: Float32Array; half: number }) => ({ pts: p.pts, half: p.half }));
      // as pontes e viadutos vão como tabuleiros (os do BRT têm 14,5 km no Rio): um tabuleiro de rua ali também conta
      for (const d of c.decks ?? []) {
        if (d.kind !== 0) continue;
        const pts = new Float32Array((d.pts.length / 3) * 2);
        for (let i = 0; i < d.pts.length / 3; i++) (pts[i * 2] = d.pts[i * 3] + cx * 500), (pts[i * 2 + 1] = d.pts[i * 3 + 2] + cz * 500);
        v.push({ pts, half: d.width / 2 });
      }
    }
    if (cache.size > 400) cache.delete(cache.keys().next().value!);
    cache.set(key, v);
  }
  return cache.get(key);
};
const near = (x: number, z: number, r: number): boolean | null => {
  let seen = false;
  for (const [dx, dz] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const plans = plansAt(Math.floor(x / 500) + dx, Math.floor(z / 500) + dz);
    if (!plans) continue;
    seen = true;
    for (const p of plans)
      for (let k = 0; k + 3 < p.pts.length; k += 2) {
        const ax = p.pts[k],
          az = p.pts[k + 1],
          bx = p.pts[k + 2],
          bz = p.pts[k + 3];
        const vx = bx - ax,
          vz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
        if (Math.hypot(ax + vx * t - x, az + vz * t - z) < p.half + r) return true;
      }
  }
  return seen ? false : null;
};
const osm = JSON.parse(readFileSync(osmFile, 'utf8'));
let all = 0,
  ok = 0;
const missing: [number, number][] = [];
const [bx0, bz0] = geo.project(manifest.bbox[0], manifest.bbox[3]),
  [bx1, bz1] = geo.project(manifest.bbox[2], manifest.bbox[1]);
for (const e of osm) {
  const t = e.tags ?? {};
  if (e.type !== 'way' || !e.geometry) continue;
  if (kind === 'busway' ? t.highway !== 'busway' : t.aeroway !== kind) continue;
  if ((t.tunnel && t.tunnel !== 'no') || t.disused || t.abandoned) continue;
  const pts = e.geometry.map((g: { lat: number; lon: number }) => geo.project(g.lon, g.lat));
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, az] = pts[s],
      [bx, bz] = pts[s + 1];
    const L = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(L / 10));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * (k + 0.5)) / n,
        z = az + ((bz - az) * (k + 0.5)) / n;
      if (x < bx0 || x > bx1 || z < bz0 || z > bz1) continue;
      const w = near(x, z, 3);
      if (w === null) continue;
      all += L / n;
      if (w) ok += L / n;
      else if (missing.length < 10) missing.push(geo.unproject(x, z));
    }
  }
}
console.log(`${target} ${kind}: ${(all / 1000).toFixed(1)} km no OSM; no jogo ${((100 * ok) / Math.max(1, all)).toFixed(1)}%`);
for (const [lon, lat] of missing) console.log(`  falta em (${lat.toFixed(5)}, ${lon.toFixed(5)})`);
