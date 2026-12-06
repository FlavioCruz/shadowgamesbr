// node auditoria/ferramentas/mapa-chao.ts <jogo>/<escala> <lon> <lat> <raio m> <saida.png>
// Vista de cima do terreno publicado à volta de um ponto: a cor do tipo de chão, sombreada pela altura, com a água
// interior em azul claro. Para achar placas de terra no mar, lagos fora do sítio e chão de areia onde não há.
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk } = await import(R + 'src/cidade/data/format.ts');
const geo = await import(R + 'src/cidade/data/geo.ts');
const [target, lonS, latS, radS, out] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
geo.setOrigin(manifest.origin.lon, manifest.origin.lat);
const [px, pz] = geo.project(+lonS, +latS);
const rad = +radS;
const step = 4;
const W = Math.round((2 * rad) / step);
const img = new Uint8Array(W * W * 3);
const COL = [[150, 150, 150], [110, 160, 70], [230, 210, 150], [120, 110, 100], [40, 100, 40], [40, 70, 150]];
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
    cache.set(key, c);
  }
  return cache.get(key);
};
let hmin = Infinity, hmax = -Infinity;
const hs = new Float32Array(W * W).fill(NaN);
const gs = new Int8Array(W * W).fill(-1);
const ws = new Uint8Array(W * W);
for (let j = 0; j < W; j++)
  for (let i = 0; i < W; i++) {
    const x = px - rad + (i + 0.5) * step, z = pz - rad + (j + 0.5) * step;
    const cx = Math.floor(x / 500), cz = Math.floor(z / 500);
    const c = chunk(cx, cz);
    if (!c?.terrain?.heights?.length) continue;
    const t = c.terrain;
    const ii = Math.min(t.n - 1, Math.round((x - cx * 500) / t.step)), jj = Math.min(t.n - 1, Math.round((z - cz * 500) / t.step));
    const q = ii + t.n * jj;
    hs[i + W * j] = t.heights[q];
    gs[i + W * j] = t.ground[q];
    if (t.water && !Number.isNaN(t.water[q])) ws[i + W * j] = 1;
    hmin = Math.min(hmin, t.heights[q]);
    hmax = Math.max(hmax, t.heights[q]);
  }
for (let j = 0; j < W; j++)
  for (let i = 0; i < W; i++) {
    const k = i + W * j;
    if (gs[k] < 0) continue;
    // sombreado: diferença com o vizinho do noroeste
    const hn = j > 0 && i > 0 && !Number.isNaN(hs[k - W - 1]) ? hs[k - W - 1] : hs[k];
    const sh = Math.max(0.5, Math.min(1.5, 1 + (hn - hs[k]) * 0.15));
    const c = ws[k] ? [120, 190, 240] : COL[gs[k]];
    for (let a = 0; a < 3; a++) img[k * 3 + a] = Math.max(0, Math.min(255, c[a] * sh));
  }
const ppm = Buffer.concat([Buffer.from(`P6 ${W} ${W} 255\n`), Buffer.from(img)]);
writeFileSync(out + '.ppm', ppm);
execFileSync('python', ['-c', `from PIL import Image;import sys;Image.open(sys.argv[1]).save(sys.argv[2])`, out + '.ppm', out]);
console.log(`${out}: ${W}×${W} px de ${step} m; altura ${hmin.toFixed(1)}…${hmax.toFixed(1)} m`);
