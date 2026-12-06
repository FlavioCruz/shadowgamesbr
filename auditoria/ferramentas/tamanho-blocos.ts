// node tamanho-blocos.ts <jogo>/<escala> [amostra]: quanto pesa cada parte dos blocos (gzip, como hoje) e quanto pesaria com
// um empacotamento melhor (brotli; relevo com previsao; arvores e alturas das ruas tiradas do bloco)
import { fileURLToPath } from 'node:url';
import { readFileSync, statSync } from 'node:fs';
import { gunzipSync, gzipSync, brotliCompressSync, constants } from 'node:zlib';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk, encodeChunk } = await import(R + 'src/cidade/data/format.ts');
const [target, nArg] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
const N = Math.min(manifest.chunks.length, Number(nArg) || 300);
const step = manifest.chunks.length / N;
const gz = (b: Uint8Array) => gzipSync(b, { level: 9 }).length;
const br = (b: Uint8Array) => brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 24 } }).length;
const empty = (c: any) => ({ cx: c.cx, cz: c.cz, terrain: null, buildings: null, roads: null, trees: new Float32Array(0), lamps: new Float32Array(0), solids: [], decks: [], graph: null, labels: [] });
const T: Record<string, number> = {};
const add = (k: string, v: number) => (T[k] = (T[k] || 0) + v);
let disk = 0, all = 0;
for (let s = 0; s < N; s++) {
  const key = manifest.chunks[Math.floor(s * step)];
  const file = `${dir}chunk_${key}.bin`;
  disk += statSync(file).size;
  const raw = gunzipSync(readFileSync(file));
  const c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const base = gz(encodeChunk(empty(c)));
  const part = (name: string, patch: any) => add(name, Math.max(0, gz(encodeChunk({ ...empty(c), ...patch })) - base));
  part('relevo', { terrain: c.terrain });
  // as árvores: as soltas e a camada das matas (que precisa do terreno para ser gravada; desconta-se o terreno)
  {
    const withT = gz(encodeChunk({ ...empty(c), terrain: c.terrain }));
    add('arvores', Math.max(0, gz(encodeChunk({ ...empty(c), terrain: c.terrain, trees: c.trees, woodTrees: c.woodTrees, woods: c.woods })) - withT));
  }
  part('predios (plantas)', { plans: c.plans });
  // as vias guardam a altura dos cantos como diferença para o terreno (versão 5): mede-se com o terreno no bloco
  {
    const withT = gz(encodeChunk({ ...empty(c), terrain: c.terrain }));
    add('ruas (polilinhas)', Math.max(0, gz(encodeChunk({ ...empty(c), terrain: c.terrain, roadPlans: c.roadPlans })) - withT));
  }
  part('malhas prontas (pontes, tuneis, muros)', { buildings: c.buildings, roads: c.roads, boxes: c.boxes });
  part('objetos de rua', { lamps: c.lamps });
  part('grafo do transito', { graph: c.graph });
  part('colisao, tabuleiros, nomes, fachada, pormenores', { solids: c.solids, decks: c.decks, labels: c.labels, facade: c.facade, details: c.details });
  // alternativas
  all += raw.length;
  add('ALT tudo em brotli', br(raw));
  if (c.terrain) {
    const t = c.terrain, n = t.n;
    // alturas em centimetros com previsao (esquerda + cima - diagonal), em zigzag de 16 bits
    const q = new Int32Array(n * n); for (let i = 0; i < n * n; i++) q[i] = Math.round(t.heights[i] * 100);
    const d = new Uint8Array(n * n * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = i + n * j;
      const pred = (i ? q[k - 1] : 0) + (j ? q[k - n] : 0) - (i && j ? q[k - n - 1] : 0);
      let e = q[k] - pred; e = (e << 1) ^ (e >> 31);
      d[k * 2] = e & 255; d[k * 2 + 1] = (e >> 8) & 255;
    }
    // separa os bytes baixos dos altos
    const lo = new Uint8Array(n * n), hi = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) { lo[i] = d[i * 2]; hi[i] = d[i * 2 + 1]; }
    add('ALT relevo com previsao + brotli', br(lo) + br(hi) + br(t.ground) + br(t.holes));
    add('ALT relevo de hoje em brotli', br(encodeChunk({ ...empty(c), terrain: c.terrain })) - br(encodeChunk(empty(c))));
  }
  // arvores: x, z em 2 cm (uint16), escala, rotacao e tipo num byte cada; a altura sai do relevo
  const nt = c.trees.length / 6; const tq = new Uint8Array(nt * 7);
  for (let i = 0; i < nt; i++) { const x = Math.round(c.trees[i * 6] * 50), z = Math.round(c.trees[i * 6 + 2] * 50); tq[i] = x & 255; tq[nt + i] = x >> 8; tq[2 * nt + i] = z & 255; tq[3 * nt + i] = z >> 8; tq[4 * nt + i] = Math.round(c.trees[i * 6 + 3] * 100) & 255; tq[5 * nt + i] = Math.round(c.trees[i * 6 + 4] * 40) & 255; tq[6 * nt + i] = c.trees[i * 6 + 5]; }
  add('ALT arvores em 7 bytes + brotli', br(tq));
  // ruas sem as alturas dos cantos (o jogo le-as do relevo)
  if (c.roadPlans) {
    const rp = { ...c.roadPlans, plans: c.roadPlans.plans.map((p: any) => ({ ...p, hL: new Float32Array(p.hL.length), hR: new Float32Array(p.hR.length), oL: p.oL ? new Float32Array(p.oL.length) : null, oR: p.oR ? new Float32Array(p.oR.length) : null })) };
    add('ALT ruas sem alturas (gzip)', Math.max(0, gz(encodeChunk({ ...empty(c), roadPlans: rp })) - base));
  }
}
const scale = manifest.chunks.length / N;
const mb = (v: number) => (v * scale / 1048576).toFixed(1).padStart(7) + ' MB';
console.log(`${target}: amostra de ${N} de ${manifest.chunks.length} blocos; no disco (gzip) ${mb(disk)}; sem compressao ${mb(all)}`);
const parts = Object.entries(T).filter(([k]) => !k.startsWith('ALT')); const sum = parts.reduce((a, [, v]) => a + v, 0);
for (const [k, v] of parts.sort((a, b) => b[1] - a[1])) console.log(`  ${mb(v)}  ${(100 * v / sum).toFixed(1).padStart(5)}%  ${k}`);
for (const [k, v] of Object.entries(T).filter(([k]) => k.startsWith('ALT'))) console.log(`  ${mb(v)}  ${k}`);
