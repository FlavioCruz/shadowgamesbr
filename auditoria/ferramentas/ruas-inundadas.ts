// node ruas-inundadas.ts <jogo>/<escala>: onde ha ruas de carro abaixo do nivel da agua (o mar invadiu a orla), por bloco, com o bairro mais perto
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk } = await import(R + 'src/cidade/data/format.ts');
const geo = await import(R + 'src/cidade/data/geo.ts');
const [target] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
geo.setOrigin(manifest.origin.lon, manifest.origin.lat);
const rows: { km: number; cx: number; cz: number }[] = [];
let total = 0;
for (const key of manifest.chunks) {
  const raw = gunzipSync(readFileSync(`${dir}chunk_${key}.bin`));
  const c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  let m = 0;
  for (const p of c.roadPlans?.plans ?? []) {
    if (p.attr[0] > 5) continue;
    const n = p.pts.length / 2, i0 = p.ctxPrev ? 1 : 0, i1 = n - (p.ctxNext ? 1 : 0);
    for (let i = i0; i + 1 < i1; i++) if (Math.min(p.hL[i], p.hR[i]) < -0.2) m += Math.hypot(p.pts[i * 2 + 2] - p.pts[i * 2], p.pts[i * 2 + 3] - p.pts[i * 2 + 1]);
  }
  if (m > 0) { rows.push({ km: m / 1000, cx: c.cx, cz: c.cz }); total += m / 1000; }
}
const areas: { name: string; x: number; z: number }[] = manifest.areas ?? [];
const by = new Map<string, number>();
for (const r of rows) {
  const x = r.cx * 500 + 250, z = r.cz * 500 + 250;
  let best = '?', bd = Infinity;
  for (const a of areas) { const d = Math.hypot(a.x - x, a.z - z); if (d < bd) (bd = d), (best = a.name); }
  by.set(best, (by.get(best) || 0) + r.km);
}
console.log(target, 'ruas de carro abaixo da agua:', total.toFixed(1), 'km em', rows.length, 'blocos');
console.log([...by].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([n, k]) => `${n} ${k.toFixed(1)} km`).join(' | '));
