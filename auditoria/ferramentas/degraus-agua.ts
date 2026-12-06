// node auditoria/ferramentas/degraus-agua.ts <jogo>/<escala>
// Degraus na superfície da água: duas células de água vizinhas com a superfície a alturas diferentes (o mar a 0 ao
// lado de um rio ou lago com nível próprio, ou dois níveis interiores). Um degrau de mais de 1 m aparece como uma
// parede ou uma linha tracejada no meio do rio (o Douro em Gaia, em 0.15.0 por fazer). Conta os metros de borda com
// degrau, por faixa de altura, e os blocos com mais. Os degraus entre dois níveis interiores contam à parte.
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk, GROUND } = await import(R + 'src/cidade/data/format.ts');
const geo = await import(R + 'src/cidade/data/geo.ts');
const [target] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
geo.setOrigin(manifest.origin.lon, manifest.origin.lat);
const r = manifest.range;
const per = 125;
const NX = (r.x1 - r.x0 + 1) * per + 1,
  NZ = (r.z1 - r.z0 + 1) * per + 1;
const N = NX * NZ;
// superfície: NaN = não é água; 0 = mar
const surf = new Float32Array(N).fill(NaN);
for (const key of manifest.chunks) {
  const raw = gunzipSync(readFileSync(`${dir}chunk_${key}.bin`));
  const c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const t = c.terrain;
  if (!t || !t.heights.length) continue;
  const i0 = (c.cx - r.x0) * per,
    j0 = (c.cz - r.z0) * per;
  for (let j = 0; j < t.n; j++)
    for (let i = 0; i < t.n; i++) {
      const k = i0 + i + NX * (j0 + j),
        q = i + t.n * j;
      if (t.water && !Number.isNaN(t.water[q])) surf[k] = t.water[q];
      else if (t.ground[q] === GROUND.water) surf[k] = 0;
    }
}
const BANDS = [1, 2, 4, 8];
// dois tipos: entre o mar (a 0) e uma água com nível próprio (o defeito: o mar não tem degrau), e entre dois níveis
// interiores (quase sempre um córrego de serra a descer mais de 1 m em 4 m, que é verdade)
const len = [0, 0, 0, 0];
let inner = 0;
const perChunk = new Map<string, number>();
for (let k = 0; k < N; k++) {
  if (Number.isNaN(surf[k])) continue;
  const i = k % NX,
    j = (k - i) / NX;
  for (const q of [i + 1 < NX ? k + 1 : -1, j + 1 < NZ ? k + NX : -1]) {
    if (q < 0 || Number.isNaN(surf[q])) continue;
    const d = Math.abs(surf[q] - surf[k]);
    if (d <= BANDS[0]) continue;
    if (surf[q] !== 0 && surf[k] !== 0) {
      inner += 4;
      continue;
    }
    let b = 0;
    while (b + 1 < BANDS.length && d > BANDS[b + 1]) b++;
    len[b] += 4;
    const key = `${Math.floor(i / per) + r.x0}_${Math.floor(j / per) + r.z0}`;
    perChunk.set(key, (perChunk.get(key) ?? 0) + 4);
  }
}
const tot = len.reduce((a, b) => a + b, 0);
console.log(`${target}: entre dois níveis interiores (córregos a descer): ${(inner / 1000).toFixed(2)} km`);
console.log(`${target}: borda entre o mar e água com nível próprio, degrau > 1 m: ${(tot / 1000).toFixed(2)} km (1–2 m ${(len[0] / 1000).toFixed(2)}; 2–4 m ${(len[1] / 1000).toFixed(2)}; 4–8 m ${(len[2] / 1000).toFixed(2)}; > 8 m ${(len[3] / 1000).toFixed(2)}), em ${perChunk.size} blocos`);
for (const [k, n] of [...perChunk].sort((a, b) => b[1] - a[1]).slice(0, 10)) {
  const [cx, cz] = k.split('_').map(Number);
  const [lon, lat] = geo.unproject(cx * 500 + 250, cz * 500 + 250);
  console.log(`  bloco ${k}: ${n} m (${lat.toFixed(4)}, ${lon.toFixed(4)})`);
}
