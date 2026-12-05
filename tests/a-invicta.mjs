// Testes d'A Invicta (Node lê os .ts direto): o formato dos blocos, a projeção, o mapa e os dados da zona
// piloto já gerados em public/a-invicta/piloto/ (a Luiz I com dois tabuleiros, o rio por baixo).
// Uso: node tests/a-invicta.mjs
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { project, unproject, chunkOf, chunkRange, TERRAIN_N } from '../src/cidade/data/geo.ts';
import { CITY as PORTO } from '../pipeline/cidades/porto.ts';
const SCALES = PORTO.scales;
import { generateChunk } from '../src/cidade/gen/chunk.ts';
import { PIECE, FKIT } from '../src/cidade/gen/facade.ts';
import { encodeChunk, decodeChunk, decodeOverview, MAP_KIND, SECTION } from '../src/cidade/data/format.ts';
import { Ground } from '../src/cidade/world/ground.ts';
import { encodeFar, decodeFar, FAR_BOX, rgb565 } from '../src/cidade/data/far.ts';

let failed = 0;
const ok = (cond, msg) => {
  console.log(`  ${cond ? '✓' : '✘'} ${msg}`);
  if (!cond) failed++;
};
const near = (a, b, eps) => Math.abs(a - b) <= eps;

console.log('Geografia');
{
  const [x, z] = project(-8.611, 41.141);
  ok(near(x, 0, 1e-6) && near(z, 0, 1e-6), 'a origem (Ribeira) é o ponto (0, 0)');
  const [lon, lat] = unproject(...project(-8.6142, 41.1459));
  ok(near(lon, -8.6142, 1e-9) && near(lat, 41.1459, 1e-9), 'projetar e desprojetar devolve o mesmo ponto');
  const [cx] = project(-8.6, 41.141),
    [, cz] = project(-8.611, 41.15);
  ok(near(cx, 921, 3) && near(cz, -999, 3), `0,011° de longitude ≈ 921 m e 0,009° de latitude ≈ 1 km (${cx.toFixed(0)}, ${cz.toFixed(0)})`);
  ok(chunkOf(-0.1, 499.9).join() === '-1,0', 'blocos de 500 m: o canto noroeste é o do bloco');
  const r = chunkRange(SCALES[0].bbox);
  ok((r.x1 - r.x0 + 1) * (r.z1 - r.z0 + 1) === 48, `zona piloto: ${r.x1 - r.x0 + 1} × ${r.z1 - r.z0 + 1} blocos`);
}

console.log('Horizonte (far.bin)');
{
  const w = 7,
    h = 5,
    n = w * h;
  const box = [1234.5, -987.5, 11.2, 6.4, 1.2, 37.25, 42.3, rgb565(200, 120, 60), 15, 4, -300, 400, 3, 2, 0.3, -1.5, 9.9, rgb565(10, 20, 30), 4, 8];
  const far = {
    x0: -2000,
    z0: -1500,
    step: 50,
    w,
    h,
    height: Float32Array.from({ length: n }, (_, i) => i * 3.25 - 20),
    ground: Uint8Array.from({ length: n }, (_, i) => i % 6),
    cover: Uint8Array.from({ length: n }, (_, i) => (i * 37) % 256),
    lowH: Uint8Array.from({ length: n }, (_, i) => (i * 11) % 256),
    roof: Uint16Array.from({ length: n }, (_, i) => (i * 997) % 65536),
    boxes: Float32Array.from(box)
  };
  const bytes = encodeFar(far);
  const back = decodeFar(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  ok(back.w === w && back.h === h && back.x0 === -2000 && back.step === 50, 'cabeçalho do horizonte');
  ok(back.height.every((v, i) => near(v, far.height[i], 0.125)) && back.ground.every((v, i) => v === far.ground[i]), 'relevo (a 25 cm) e tipo de chão');
  ok(back.cover.every((v, i) => v === far.cover[i]) && back.lowH.every((v, i) => v === far.lowH[i]) && back.roof.every((v, i) => v === far.roof[i]), 'casario baixo e cor dos telhados');
  const tol = [0.5, 0.5, 0.05, 0.05, 0.007, 0.125, 0.05, 0, 0, 0];
  ok(back.boxes.length === 2 * FAR_BOX && box.every((v, i) => near(back.boxes[i], v, tol[i % FAR_BOX])), 'caixas dos prédios (posição, tamanho, ângulo, altura, cor, fachada e bloco)');
}

console.log('Formato dos blocos');
{
  const n = TERRAIN_N;
  // alturas de -3 m a 1 km (os morros do Rio passam dos 327 m que cabiam em centímetros)
  const heights = new Float32Array(n * n).map((_, i) => (i % 97) * 10.37 - 3);
  const chunk = {
    cx: -2,
    cz: 3,
    terrain: { n, step: 4, heights, ground: new Uint8Array(n * n).fill(1), holes: new Uint8Array(Math.ceil(((n - 1) * (n - 1)) / 8)).fill(0b1010) },
    buildings: { pos: Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0]), nor: Int8Array.from([0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0]), uv: Float32Array.from([0, 0, 1, 0, 0, 1]), attr: Uint8Array.from([255, 200, 100, 6, 1, 2, 3, 4, 5, 6, 7, 8]), idx: Uint32Array.from([0, 1, 2]) },
    roads: null,
    trees: Float32Array.from([1, 2, 3, 1.2, 0.5, 1]),
    lamps: Float32Array.from([4, 5, 6, 0.3]),
    solids: [{ bottom: -1, top: 12, pts: Float32Array.from([0, 0, 10, 0, 10, 10]) }],
    decks: [{ width: 8, kind: 0, layer: 2, pts: Float32Array.from([0, 60, 0, 100, 61, 0]) }],
    graph: { ids: Float64Array.from([2467188257, 9007199254740]), nodes: Float32Array.from([0, 1, 2, 3, 4, 5]), edges: Uint32Array.from([0, 1]), info: Uint8Array.from([3, 0, 2, 25]) },
    labels: [{ name: 'Rua das Flores', x: 1, z: 2, angle: 0.5, kind: 0 }, { name: 'Sé', x: 3, z: 4, angle: 0, kind: 1 }]
  };
  const bytes = encodeChunk(chunk);
  const back = decodeChunk(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  ok(back.cx === -2 && back.cz === 3, 'cabeçalho: o bloco (-2, 3)');
  ok(back.terrain.heights.every((h, i) => near(h, heights[i], 0.01)) && back.terrain.holes[0] === 0b1010, 'terreno: alturas (até 1 km, a 1,5 cm) e buracos iguais');
  ok(back.buildings.attr[3] === 6 && back.buildings.idx[2] === 2 && back.buildings.nor[2] === 127, 'malha dos prédios igual');
  ok(back.roads === null, 'secção ausente continua ausente');
  ok(back.trees[5] === 1 && back.lamps[3] === Math.fround(0.3), 'árvores e candeeiros');
  ok(back.solids[0].top === 12 && back.solids[0].pts.length === 6, 'colisão dos prédios');
  ok(back.decks[0].layer === 2 && back.decks[0].pts[4] === 61, 'tabuleiro com a camada');
  ok(back.graph.ids[1] === 9007199254740 && back.graph.info[3] === 25, 'grafo das ruas (ids grandes do OSM)');
  ok(back.labels.map(l => l.name).join() === 'Rua das Flores,Sé', 'nomes com acentos');
  ok(Object.values(SECTION).length === new Set(Object.values(SECTION)).size, 'tipos de secção sem repetição');
}

console.log('Zona piloto (dados gerados)');
const DIR = new URL('../public/a-invicta/piloto/', import.meta.url);
if (!existsSync(new URL('manifest.json', DIR))) {
  ok(false, 'falta public/a-invicta/piloto/ (rode node pipeline/cidade/build.ts porto piloto)');
} else {
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', DIR), 'utf8'));
  const read = name => {
    const raw = readFileSync(new URL(name, DIR));
    const buf = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw;
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  };
  ok(manifest.chunks.length === 48 && manifest.chunks.every(k => existsSync(new URL(`chunk_${k}.bin`, DIR))), `${manifest.chunks.length} blocos no manifesto, todos no disco`);
  ok(/OpenStreetMap/.test(manifest.attribution) && /Copernicus/.test(manifest.attribution), 'atribuição do OSM e do Copernicus');
  const ov = decodeOverview(read('map.bin'));
  let water = 0,
    building = 0;
  for (const c of ov.cells) (water += c === MAP_KIND.water), (building += c === MAP_KIND.building);
  ok(ov.cells.length === ov.w * ov.h && water > ov.cells.length * 0.03 && building > ov.cells.length * 0.08, `mapa ${ov.w} × ${ov.h}: o Douro e os prédios aparecem`);

  const upper = manifest.places.find(p => p.id === 'luiz-superior'),
    lower = manifest.places.find(p => p.id === 'luiz-inferior');
  ok(upper && lower, 'a Luiz I tem os dois tabuleiros como lugares');
  if (upper && lower) {
    // carrega os blocos à volta da ponte
    const ground = new Ground();
    const [ccx, ccz] = chunkOf(upper.x, upper.z);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const key = `${ccx + dx}_${ccz + dz}`;
        if (manifest.chunks.includes(key)) ground.add(key, generateChunk(decodeChunk(read(`chunk_${key}.bin`))));
      }
    const top = ground.surface(upper.x, upper.z, Infinity);
    ok(top && top.deck && top.y > 50 && top.y < 70, `tabuleiro de cima a ${top?.y.toFixed(1)} m (a ponte real: ~60 m)`);
    const low = ground.surface(lower.x, lower.z, 12);
    ok(low && low.deck && low.y > 5 && low.y < 14, `tabuleiro de baixo a ${low?.y.toFixed(1)} m, junto ao rio`);
    // por baixo do tabuleiro de cima, no meio do rio: o leito (a ponte não puxou o terreno)
    const under = ground.surface(upper.x, upper.z, 1);
    ok(under && !under.deck && under.y < 0, `por baixo da ponte, o leito do Douro (${under?.y.toFixed(1)} m): o terreno não foi deformado`);
    // os dois tabuleiros num mesmo ponto: andar de cima e de baixo
    const hiHere = ground.surface(lower.x, lower.z, Infinity);
    ok(hiHere && hiHere.y - (low?.y ?? 0) > 35, `no sítio do tabuleiro de baixo, o de cima passa ${((hiHere?.y ?? 0) - (low?.y ?? 0)).toFixed(0)} m acima`);
    // colisão: um prédio da Ribeira empurra para fora
    const ribeira = manifest.places.find(p => p.id === 'ribeira');
    ok(!!ribeira && ground.height(ribeira.x, ribeira.z) < 15, 'o Cais da Ribeira fica junto à água');
  }
  // as fachadas em relevo: o bloco da estação monta peças de todos os tipos principais, todas válidas, e há
  // paredes meeiras (empenas cegas) nos quarteirões fechados
  {
    const sb = manifest.places.find(p => p.id === 'sao-bento');
    const [scx, scz] = chunkOf(sb.x, sb.z);
    const raw = decodeChunk(read(`chunk_${scx}_${scz}.bin`));
    const plans = raw.plans.slice();
    const c = generateChunk(raw);
    const f = c.facade;
    const n = f.length / PIECE;
    const kinds = new Set();
    let bad = 0;
    for (let i = 0; i < n; i++) {
      const bits = f[i * PIECE + 7];
      kinds.add(Math.floor(bits / 32768) & 7);
      if (!(f[i * PIECE + 4] > 0.5 && f[i * PIECE + 4] < 40 && f[i * PIECE + 5] > 0.1 && f[i * PIECE + 6] > 0.3 && f[i * PIECE + 6] < 3)) bad++;
    }
    ok(n > 1000 && bad === 0, `fachadas em relevo: ${n} peças no bloco da estação, todas com medidas válidas`);
    ok([FKIT.surround, FKIT.shop, FKIT.shutters].every(k => kinds.has(k)), `tipos de peça: ${[...kinds].sort().join(', ')}`);
    let party = 0;
    for (const p of plans) for (const b of p.party ?? []) for (let k = 0; k < 8; k++) party += (b >> k) & 1;
    ok(party > 200, `${party} paredes meeiras (empenas cegas)`);
  }
  // tamanho total (o site é estático: cada bloco deve ser leve)
  let total = 0;
  for (const k of manifest.chunks) total += readFileSync(new URL(`chunk_${k}.bin`, DIR)).length;
  ok(total < 30 * 1048576, `zona piloto com ${(total / 1048576).toFixed(1)} MB (comprimida)`);
}

console.log(failed ? `\n${failed} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(failed ? 1 : 0);
