// node water.ts <jogo>/<escala>: agua (chao 5) rodeada de terra alta = lago/rio afundado ate ao nivel do mar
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
const spots: { wall: number; cells: number; ll: number[] }[] = [];
let waterCells = 0, sunk5 = 0, sunk15 = 0, sunk50 = 0, chunksWith = 0;
for (const key of manifest.chunks) {
  const raw = gunzipSync(readFileSync(`${dir}chunk_${key}.bin`));
  const c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const t = c.terrain; if (!t) continue;
  const n = t.n, h = t.heights, g = t.ground;
  let worst = 0, cnt = 0, wx = 0, wz = 0;
  for (let j = 3; j < n - 3; j++) for (let i = 3; i < n - 3; i++) {
    const k = i + n * j; if (g[k] !== 5) continue;
    waterCells++;
    let mx = -Infinity;
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const q = k + di + n * dj; if (g[q] !== 5) mx = Math.max(mx, h[q]); }
    if (mx > 5) { sunk5++; cnt++; if (mx > 15) sunk15++; if (mx > 50) sunk50++; if (mx > worst) { worst = mx; wx = c.cx * 500 + i * 4; wz = c.cz * 500 + j * 4; } }
  }
  if (cnt > 3) { chunksWith++; spots.push({ wall: Math.round(worst), cells: cnt, ll: geo.unproject(wx, wz).map((v: number) => Math.round(v * 1e5) / 1e5) }); }
}
spots.sort((a, b) => b.wall - a.wall);
console.log(target, 'celulas de agua', waterCells, '| com terra >5 m a menos de 12 m:', sunk5, '| >15 m:', sunk15, '| >50 m:', sunk50, '| blocos afetados:', chunksWith);
console.log(spots.slice(0, 40).map(s => `${s.wall} m (${s.ll[1]}, ${s.ll[0]}; ${s.cells} cel.)`).join('\n'));
