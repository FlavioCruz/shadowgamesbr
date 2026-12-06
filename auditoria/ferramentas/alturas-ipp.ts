// node auditoria/ferramentas/alturas-ipp.ts <jogo>/<escala> [amostras]
// A altura dos prédios do jogo contra a base de edificações do IPP (pipeline/cache/rio/ipp-edificacoes.geojsonseq):
// pega uma amostra das edificações do IPP com altura, procura o prédio do jogo onde cai o centro de cada uma e
// compara a altura das paredes. Conta como "altura de dado real" quem fica a menos de 1,5 m ou de 15% do IPP; e
// os prédios altos de verdade (25 m ou mais) que saem com menos de 13 m.
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync, openSync, readSync, closeSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const R = new URL('../../', import.meta.url).href;
const { decodeChunk } = await import(R + 'src/cidade/data/format.ts');
const geo = await import(R + 'src/cidade/data/geo.ts');
const [target, nArg] = process.argv.slice(2);
const WANT = Number(nArg) || 20000;
const dir = fileURLToPath(new URL(`../../public/${target}/`, import.meta.url));
const manifest = JSON.parse(readFileSync(dir + 'manifest.json', 'utf8'));
geo.setOrigin(manifest.origin.lon, manifest.origin.lat);
const file = fileURLToPath(new URL('../../pipeline/cache/rio/ipp-edificacoes.geojsonseq', import.meta.url));
const inRing = (x: number, z: number, r: [number, number][]) => {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i],
      [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
};
const cache = new Map<string, { outer: [number, number][]; h: number }[] | null>();
const plansAt = (cx: number, cz: number) => {
  const key = `${cx}_${cz}`;
  if (!cache.has(key)) {
    const f = `${dir}chunk_${key}.bin`;
    let v = null;
    if (existsSync(f)) {
      const raw = gunzipSync(readFileSync(f));
      const c = decodeChunk(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
      // só os prédios que assentam no chão (as partes por cima, as projeções do IPP sobre o telhado, ficam de fora)
      v = (c.plans ?? []).filter((p: { bottom: number; gmin: number }) => p.bottom <= p.gmin + 0.5).map((p: { outer: [number, number][]; h: number }) => ({ outer: p.outer, h: p.h }));
    }
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
    cache.set(key, v);
  }
  return cache.get(key);
};
// uma linha a cada `step` do arquivo (sem o ler inteiro para a memória)
const total = 2295829;
const step = Math.max(1, Math.floor(total / (WANT * 1.3)));
const fd = openSync(file, 'r');
const buf = Buffer.alloc(1 << 24);
let rest = '';
let line = 0,
  n = 0,
  ok = 0,
  missing = 0,
  tall = 0,
  tallLow = 0;
const samples: { x: number; z: number; h: number }[] = [];
outer: for (;;) {
  const got = readSync(fd, buf, 0, buf.length, null);
  if (!got) break;
  const parts = (rest + buf.toString('utf8', 0, got)).split('\n');
  rest = parts.pop()!;
  for (const l of parts) {
    if (line++ % step) continue;
    const f = JSON.parse(l);
    const t = f.properties?.Tipo ?? '';
    const alt = f.properties?.ALTURA ?? 0;
    if (!/EDIFICACAO/.test(t) || !(alt > 2 && alt < 300) || f.geometry?.type !== 'Polygon') continue;
    const ring = f.geometry.coordinates[0];
    let cx = 0,
      cz = 0;
    for (const [lon, lat] of ring) {
      const [x, z] = geo.project(lon, lat);
      cx += x;
      cz += z;
    }
    samples.push({ x: cx / ring.length, z: cz / ring.length, h: alt });
    if (samples.length >= WANT) break outer;
  }
}
closeSync(fd);
samples.sort((a, b) => Math.floor(a.x / 500) - Math.floor(b.x / 500) || Math.floor(a.z / 500) - Math.floor(b.z / 500));
for (const s of samples) {
  const plans = plansAt(Math.floor(s.x / 500), Math.floor(s.z / 500));
  if (!plans) continue;
  n++;
  const hit = plans.find(p => inRing(s.x, s.z, p.outer));
  if (s.h >= 25) tall++;
  if (!hit) {
    missing++;
    continue;
  }
  if (Math.abs(hit.h - s.h) <= Math.max(1.5, s.h * 0.15)) ok++;
  else if (process.env.ERROS && Math.random() < 0.02) console.log(`    erro: IPP ${s.h.toFixed(1)} m, jogo ${hit.h.toFixed(1)} m em ${geo.unproject(s.x, s.z).map((v: number) => v.toFixed(5)).join(', ')}`);
  if (s.h >= 25 && hit.h < 13) tallLow++;
}
console.log(`${target}: ${n} edificações do IPP na amostra; com prédio no jogo ${(100 * (n - missing) / n).toFixed(1)}%`);
console.log(`  altura do jogo a menos de 1,5 m ou 15% da do IPP: ${(100 * ok / n).toFixed(1)}%`);
console.log(`  altas de verdade (>= 25 m): ${tall}; no jogo com menos de 13 m: ${(100 * tallLow / Math.max(1, tall)).toFixed(1)}%`);
