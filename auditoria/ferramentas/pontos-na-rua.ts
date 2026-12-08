// Prende cada ponto dos pares de rua ao eixo da via mais perto (até 12 m), de preferência a que vai no rumo da foto:
// as fotos são tiradas na rua (dashcam, telemóvel no carro), mas o GPS delas e o traçado do OSM desviam-se uns metros,
// e a captura ficava num quintal, contra um muro ou dentro de um relvado (notas f6w: Ilha, Afurada, Camões, Praça XV,
// Icaraí). Grava `rua: [x, z]` (metros do mundo) em cada ponto; `captura-rua.mjs` usa-o no lugar da posição da foto.
// Uso: node auditoria/ferramentas/pontos-na-rua.ts <dir dos blocos> <pontos.json> [...mais pontos.json]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeChunk } from '../../src/cidade/data/format.ts';
import { setOrigin, project } from '../../src/cidade/data/geo.ts';

const [dir, ...files] = process.argv.slice(2);
const man = JSON.parse(readFileSync(`${dir}/manifest.json`, 'utf8'));
setOrigin(man.origin.lon, man.origin.lat);
const cache = new Map<string, ReturnType<typeof decodeChunk> | null>();
const chunk = (cx: number, cz: number) => {
  const k = `${cx}_${cz}`;
  if (!cache.has(k)) {
    const f = `${dir}/chunk_${k}.bin`;
    let c = null;
    if (existsSync(f)) {
      const b = gunzipSync(readFileSync(f));
      c = decodeChunk(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    }
    cache.set(k, c);
  }
  return cache.get(k);
};
for (const file of files) {
  const raw = readFileSync(file, 'utf8');
  const crlf = raw.includes('\r\n');
  const pts = JSON.parse(raw);
  let moved = 0;
  for (const p of pts) {
    const [px, pz] = project(p.lon, p.lat);
    const h = ((p.heading ?? 0) * Math.PI) / 180;
    const fx = Math.sin(h),
      fz = -Math.cos(h);
    let best: { x: number; z: number; score: number; d: number } | null = null;
    const cx = Math.floor(px / 500),
      cz = Math.floor(pz / 500);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const c = chunk(cx + dx, cz + dz);
        const g = c?.graph;
        if (!g) continue;
        const ox = (cx + dx) * 500,
          oz = (cz + dz) * 500;
        for (let e = 0; e < g.edges.length / 2; e++) {
          if (g.info[e * 4] > 7) continue;
          const a = g.edges[e * 2],
            b = g.edges[e * 2 + 1];
          const ax = g.nodes[a * 3] + ox,
            az = g.nodes[a * 3 + 2] + oz,
            bx = g.nodes[b * 3] + ox,
            bz = g.nodes[b * 3 + 2] + oz;
          const vx = bx - ax,
            vz = bz - az,
            l2 = vx * vx + vz * vz;
          if (!l2) continue;
          const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2));
          const qx = ax + vx * t,
            qz = az + vz * t;
          const d = Math.hypot(qx - px, qz - pz);
          if (d > 12) continue;
          // a via no rumo da foto vale mais (um cruzamento perto: a rua de lado não serve)
          const along = Math.abs((vx * fx + vz * fz) / Math.sqrt(l2));
          const score = d + (1 - along) * 6;
          if (!best || score < best.score) best = { x: qx, z: qz, score, d };
        }
      }
    if (best && best.d > 1) {
      p.rua = [Math.round(best.x * 10) / 10, Math.round(best.z * 10) / 10];
      moved++;
    } else delete p.rua;
  }
  const out = JSON.stringify(pts, null, 1);
  writeFileSync(file, (crlf ? out.replace(/\n/g, '\r\n') : out) + (crlf ? '\r\n' : '\n'));
  console.log(`${file}: ${moved} de ${pts.length} pontos presos à via`);
}
