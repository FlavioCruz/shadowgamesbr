// node agua-afundada.ts <jogo>/<escala>
// Corpos d'água afundados: junta o terreno de todos os blocos numa grelha só, separa cada corpo d'água (componente
// ligada das células de água) e compara a superfície dele (o nível da água interior, ou 0 se não tem) com a
// margem (o percentil 15 das alturas da terra à volta). O mar e o que está ligado a ele (a maior componente que
// toca a borda do mapa, e as que passam de 3 km²) ficam de fora. Afundado: a superfície mais de 3 m abaixo da margem.
//
// (Até 06/12 esta ferramenta contava cada célula de água com terra a mais de 5 m de altura a menos de 12 m; isso
// contava também o mar ao lado de um cais alto. A versão por componente só conta lagos e rios no fundo de um poço.)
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
const per = 125; // pontos por bloco (TERRAIN_N - 1)
const NX = (r.x1 - r.x0 + 1) * per + 1,
  NZ = (r.z1 - r.z0 + 1) * per + 1;
const N = NX * NZ;
const h = new Float32Array(N),
  surf = new Float32Array(N).fill(NaN);
const isW = new Uint8Array(N);
const have = new Uint8Array(N);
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
      h[k] = t.heights[q];
      have[k] = 1;
      if (t.ground[q] === GROUND.water) isW[k] = 1;
      if (t.water && !Number.isNaN(t.water[q])) {
        isW[k] = 1;
        surf[k] = t.water[q];
      }
    }
}
const comp = new Int32Array(N);
const stack = new Int32Array(N);
const step = 4;
let id = 0;
const res: { cells: number; drop: number; x: number; z: number; border: boolean; chunks: Set<string> }[] = [];
for (let s = 0; s < N; s++) {
  if (!isW[s] || comp[s]) continue;
  id++;
  let n = 0,
    top = 0,
    border = false,
    sx = 0,
    sz = 0;
  const shore: number[] = [];
  const surfs: number[] = [];
  const chunks = new Set<string>();
  stack[n++] = s;
  comp[s] = id;
  while (top < n) {
    const k = stack[top++];
    const i = k % NX,
      j = (k - i) / NX;
    if (i === 0 || j === 0 || i === NX - 1 || j === NZ - 1 || !have[k]) border = true;
    sx += i;
    sz += j;
    if (!Number.isNaN(surf[k])) surfs.push(surf[k]);
    chunks.add(`${Math.floor(i / per) + r.x0}_${Math.floor(j / per) + r.z0}`);
    for (const q of [k - 1, k + 1, k - NX, k + NX]) {
      if (q < 0 || q >= N) continue;
      if (isW[q]) {
        if (!comp[q]) {
          comp[q] = id;
          stack[n++] = q;
        }
      } else if (have[q] && shore.length < 200000) shore.push(h[q]);
    }
  }
  if (shore.length < 4) continue;
  shore.sort((a, b) => a - b);
  const p15 = shore[Math.floor(shore.length * 0.15)];
  surfs.sort((a, b) => a - b);
  const level = surfs.length > n / 2 ? surfs[Math.floor(surfs.length / 2)] : 0;
  res.push({ cells: n, drop: p15 - level, x: sx / n, z: sz / n, border, chunks });
}
// o mar: a maior componente que toca a borda, e as grandes (mais de 3 km²)
const seaId = res.filter(c => c.border).sort((a, b) => b.cells - a.cells)[0];
const inland = res.filter(c => c !== seaId && c.cells * step * step < 3e6);
const sunk = inland.filter(c => c.drop > 3);
const blocks = new Set<string>();
for (const c of sunk) for (const k of c.chunks) blocks.add(k);
// e ponto a ponto: água ao nível do mar (sem nível interior) com toda a terra a menos de 12 m mais de 6 m acima (um
// poço, ou um rio afundado por estar ligado ao mar). Pega o que a contagem por corpo d'água esconde dentro do mar.
let pits = 0;
const pitChunks = new Map<string, number>();
for (let k = 0; k < N; k++) {
  if (!isW[k] || !Number.isNaN(surf[k]) || !have[k]) continue;
  const i = k % NX,
    j = (k - i) / NX;
  let mn = Infinity,
    land = 0;
  for (let dj = -3; dj <= 3; dj++)
    for (let di = -3; di <= 3; di++) {
      const ii = i + di,
        jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue;
      const q = ii + NX * jj;
      if (isW[q] || !have[q]) continue;
      land++;
      mn = Math.min(mn, h[q]);
    }
  if (land >= 3 && mn > 6) {
    pits++;
    const key = `${Math.floor(i / per) + r.x0}_${Math.floor(j / per) + r.z0}`;
    pitChunks.set(key, (pitChunks.get(key) ?? 0) + 1);
  }
}
console.log(`${target}: células de água ao nível do mar com a terra toda à volta mais de 6 m acima: ${pits}, em ${pitChunks.size} blocos`);
for (const [k, n] of [...pitChunks].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
  const [cx, cz] = k.split('_').map(Number);
  const [lon, lat] = geo.unproject(cx * 500 + 250, cz * 500 + 250);
  console.log(`  bloco ${k}: ${n} células (${lat.toFixed(4)}, ${lon.toFixed(4)})`);
}
console.log(`${target}: ${res.length} corpos d'água; ${inland.length} fora do mar; afundados (superfície > 3 m abaixo da margem): ${sunk.length}, em ${blocks.size} blocos`);
for (const c of sunk.sort((a, b) => b.drop - a.drop).slice(0, 15)) {
  const [lon, lat] = geo.unproject((r.x0 * per + c.x) * step, (r.z0 * per + c.z) * step);
  console.log(`  ${c.drop.toFixed(0).padStart(4)} m abaixo da margem (${lat.toFixed(5)}, ${lon.toFixed(5)}; ${((c.cells * step * step) / 1e4).toFixed(1)} ha)`);
}
