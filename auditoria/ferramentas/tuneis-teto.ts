// Os túneis de carros com o teto à vista: em cada tabuleiro de túnel (deck tipo 2) dos blocos, os pontos a mais de 60 m
// das pontas (as rampas das bocas) cujo teto (chão + 6,1 m) fica acima do terreno. Uso:
//   node auditoria/ferramentas/tuneis-teto.ts public/<jogo>/<escala>
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeChunk } from '../../src/cidade/data/format.ts';

const dir = process.argv[2];
const files = readdirSync(dir).filter(f => f.startsWith('chunk_'));
const terr = new Map<string, ReturnType<typeof decodeChunk>['terrain']>();
const decks: { pts: number[] }[] = [];
for (const f of files) {
  const b = gunzipSync(readFileSync(`${dir}/${f}`));
  const c = decodeChunk(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  terr.set(`${c.cx}_${c.cz}`, c.terrain);
  for (const d of c.decks) {
    if (d.kind !== 2) continue;
    const pts: number[] = [];
    for (let i = 0; i < d.pts.length / 3; i++) pts.push(d.pts[i * 3] + c.cx * 500, d.pts[i * 3 + 1], d.pts[i * 3 + 2] + c.cz * 500);
    decks.push({ pts });
  }
}
const at = (x: number, z: number) => {
  const t = terr.get(`${Math.floor(x / 500)}_${Math.floor(z / 500)}`);
  if (!t) return NaN;
  const lx = x - Math.floor(x / 500) * 500,
    lz = z - Math.floor(z / 500) * 500;
  const i = Math.min(t.n - 1, Math.round(lx / t.step)),
    j = Math.min(t.n - 1, Math.round(lz / t.step));
  return t.heights[i + t.n * j];
};
let inside = 0,
  exposed = 0,
  tunnels = 0,
  bad = 0;
for (const d of decks) {
  const n = d.pts.length / 3;
  const acc = [0];
  for (let i = 1; i < n; i++) acc.push(acc[i - 1] + Math.hypot(d.pts[i * 3] - d.pts[i * 3 - 3], d.pts[i * 3 + 2] - d.pts[i * 3 - 1]));
  const L = acc[n - 1];
  let e = 0;
  for (let i = 0; i < n; i++) {
    if (acc[i] < 60 || L - acc[i] < 60) continue;
    const g = at(d.pts[i * 3], d.pts[i * 3 + 2]);
    if (Number.isNaN(g)) continue;
    inside++;
    if (d.pts[i * 3 + 1] + 6.1 > g) e++;
  }
  exposed += e;
  tunnels++;
  if (e > 2) bad++;
}
console.log(`${tunnels} tabuleiros de túnel; ${inside} pontos a mais de 60 m das bocas; com o teto acima do terreno: ${exposed} (${((100 * exposed) / Math.max(1, inside)).toFixed(1)}%); túneis com mais de 2 pontos à vista: ${bad}`);
