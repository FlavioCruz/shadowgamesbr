// node hsample.ts <jogo>/<escala> <pontos.json [[lon,lat],...]> <saida.json>: a altura do terreno do jogo (e o tipo de chao) em cada ponto
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk } = await import(R + 'src/cidade/data/format.ts');
const geo = await import(R + 'src/cidade/data/geo.ts');
const [target, ptsFile, out] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
geo.setOrigin(manifest.origin.lon, manifest.origin.lat);
const pts: [number, number][] = JSON.parse(readFileSync(ptsFile, 'utf8'));
const cache = new Map<string, any>();
const terr = (cx: number, cz: number) => {
  const k = `${cx}_${cz}`;
  if (!cache.has(k)) {
    const f = `${dir}chunk_${k}.bin`;
    if (!existsSync(f)) cache.set(k, null);
    else { const raw = gunzipSync(readFileSync(f)); cache.set(k, decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)).terrain); }
    if (cache.size > 400) cache.delete(cache.keys().next().value);
  }
  return cache.get(k);
};
const res = pts.map(([lon, lat]) => {
  const [x, z] = geo.project(lon, lat);
  const cx = Math.floor(x / 500), cz = Math.floor(z / 500);
  const t = terr(cx, cz); if (!t) return null;
  const fx = Math.min(t.n - 1.001, (x - cx * 500) / t.step), fz = Math.min(t.n - 1.001, (z - cz * 500) / t.step);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = i + t.n * j, h = t.heights;
  return [Math.round(((h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + t.n] * (1 - u) + h[k + t.n + 1] * u) * v) * 100) / 100, t.ground[Math.round(fx) + t.n * Math.round(fz)]];
});
writeFileSync(out, JSON.stringify(res));
console.log(out, res.filter(Boolean).length, 'de', pts.length);
