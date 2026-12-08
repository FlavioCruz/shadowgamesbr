/**
 * Gera os blocos de uma escala do mapa de uma cidade: node pipeline/cidade/build.ts <cidade> <escala>
 * (ex.: porto piloto; a cidade é pipeline/cidades/<cidade>.ts).
 *
 * Baixa (ou lê do cache) o OSM e o relevo, monta o terreno, as ruas, os prédios, as pontes, os túneis e as
 * árvores, e grava em public/<jogo>/<escala>/: um chunk_X_Z.bin por bloco de 500 m e o manifest.json.
 */
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ORIGIN, CHUNK, chunkRange, project } from '../../src/cidade/data/geo.ts';
import type { Manifest } from '../../src/cidade/data/format.ts';
import { GROUND } from '../../src/cidade/data/format.ts';
import { useCity } from './city.ts';
import { fetchOsm, fetchDem, fetchOverture, cacheDir } from './fetch.ts';
import { lidarDem } from './lidar.ts';
import { overtureBuildings } from './overture.ts';
import { ippBuildings } from './ipp.ts';
import { lidarHeights } from './heights.ts';
import { readOsm, pointInRing } from './osm.ts';
import { buildTerrain } from './terrain.ts';
import { ChunkSet, encodeAll } from './chunks.ts';
import { buildBuildings } from './buildings.ts';
import { fillLots } from './fill.ts';
import { buildRoads } from './roads.ts';
import { buildQuays } from './quays.ts';
import { buildBridges } from './bridges.ts';
import { buildStreams } from './streams.ts';
import { extendShortBridges } from './extend.ts';
import { isAqueduct, aqueductOf, buildAqueducts } from './aqueducts.ts';
import { buildStairs } from './stairs.ts';
import { buildProps } from './props.ts';
import { buildPower, buildCranes, buildStreetWires } from './power.ts';
import { tidyChunks } from './tidy.ts';
import { buildFences } from './fences.ts';
import { buildPitches } from './pitches.ts';
import { buildBoats } from './boats.ts';
import { buildUmbrellas } from './beach.ts';
import { fitRoads } from './fit.ts';
import { buildOverview, encodeOverview } from './overview.ts';
import { buildFar } from './far.ts';
import { encodeFar, FAR_BOX } from '../../src/cidade/data/far.ts';

const def = await useCity(process.argv[2] || 'porto');
const id = process.argv[3] || def.scales[0].id;
const scale = def.scales.find(s => s.id === id);
if (!scale) throw new Error(`escala desconhecida: ${id} (use ${def.scales.map(s => s.id).join(' ou ')})`);

const t0 = performance.now();
const lap = (what: string) => console.log(`  ${what} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
console.log(`${def.name}: gerando ${scale.name}`);
const dem = await fetchDem(scale.id, scale.bbox);
// o terreno do Lidar, onde a cidade o tem (NaN fora da cobertura)
const fine = def.lidar ? await lidarDem(scale.id, scale.bbox, def.lidar) : null;
// a superfície (com as pontes): só para a altura dos tabuleiros
const surface = def.lidarSurface ? await lidarDem(`${scale.id}-mds`, scale.bbox, def.lidarSurface) : null;
const osm = readOsm(await fetchOsm(scale.id, scale.bbox));
lap(`dados: ${osm.roads.length} vias, ${osm.buildings.length} prédios, ${osm.areas.length} áreas, ${osm.trees.length} árvores`);
// os limites oficiais das favelas: áreas de favela que mandam no estilo dos prédios de dentro
if (def.favelaLimits) {
  const file = new URL(def.favelaLimits, cacheDir());
  if (existsSync(file)) {
    const fav = JSON.parse(readFileSync(file, 'utf8')) as { nome: string; rings: number[][][] }[];
    let id = 9e12;
    for (const f of fav)
      for (const ring of f.rings) {
        const outer = ring.map(([lon, lat]) => project(lon, lat) as [number, number]);
        if (outer.length >= 3) osm.areas.push({ id: id++, kind: 'informal', outer, holes: [], name: f.nome ?? '', official: true });
      }
    lap(`favelas: ${fav.length} limites oficiais`);
  }
}
// a base de edificações da Prefeitura (Rio): a altura de cada prédio e as novas, antes do Overture
let ippUsed = false;
if (def.ipp) {
  const file = new URL(def.ipp, cacheDir());
  if (existsSync(file)) {
    const ipp = ippBuildings(file, osm.buildings, osm.roads);
    for (const b of ipp.added) osm.buildings.push(b);
    ippUsed = true;
    lap(`IPP: ${ipp.added.length} edificações novas, altura dada a ${ipp.heights} prédios do OSM (${ipp.skipped} repetidas ou na rua)`);
  } else console.log(`  IPP: falta ${def.ipp} (python pipeline/baixar_ipp_edificacoes.py)`);
}
if (def.overture) {
  const ov = overtureBuildings(await fetchOverture(scale.id, scale.bbox), osm.buildings, osm.roads, osm.areas);
  for (const b of ov.added) osm.buildings.push(b);
  lap(`Overture: ${ov.added.length} prédios que o OSM não tem (${ov.skipped} repetidos ou na rua)`);
}

// os monumentos com modelo próprio substituem os prédios que lá estão
for (const s of def.statues ?? []) {
  if (!s.clear) continue;
  const [sx, sz] = project(s.lon, s.lat);
  const before = osm.buildings.length;
  osm.buildings = osm.buildings.filter(b => {
    let cx = 0,
      cz = 0;
    for (const [x, z] of b.outer) (cx += x), (cz += z);
    return Math.hypot(cx / b.outer.length - sx, cz / b.outer.length - sz) > s.clear!;
  });
  if (before > osm.buildings.length) lap(`${s.kind}: ${before - osm.buildings.length} prédios substituídos pelo modelo`);
}

// o shopping com modelo próprio (a PoC): sai o prédio do OSM e o que está dentro do contorno dele (as partes, as
// projeções do IPP no telhado); o contorno vai para o manifesto
let mallRing: [number, number][] | null = null;
if (def.mall) {
  const m = osm.buildings.find(b => b.id === def.mall!.osmId && !b.part);
  if (m) {
    mallRing = m.outer.map(([x, z]) => [x, z] as [number, number]);
    const inside = (x: number, z: number) => {
      let c = false;
      for (let i = 0, j = mallRing!.length - 1; i < mallRing!.length; j = i++) {
        const [xi, zi] = mallRing![i],
          [xj, zj] = mallRing![j];
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
      }
      return c;
    };
    const before = osm.buildings.length;
    osm.buildings = osm.buildings.filter(b => {
      if (b === m) return false;
      let cx = 0,
        cz = 0;
      for (const [x, z] of b.outer) (cx += x), (cz += z);
      return !inside(cx / b.outer.length, cz / b.outer.length);
    });
    lap(`${def.mall.name}: ${before - osm.buildings.length} prédios e partes substituídos pelo modelo`);
  } else console.log(`  shopping ${def.mall.osmId} não encontrado no OSM`);
}

const range = chunkRange(scale.bbox);
// a altura dos prédios pelo Lidar (a superfície menos o terreno), onde a cidade tem as duas coleções (o Porto)
if (fine && surface) {
  const lh = lidarHeights(osm.buildings, fine, surface);
  lap(`altura pelo Lidar: ${lh.given} prédios`);
}
// os aquedutos de arcos saem dos prédios (aqueducts.ts)
const aqueducts = osm.buildings.filter(isAqueduct).map(aqueductOf);
// e com eles as partes do modelo 3D do OSM (os Arcos da Lapa têm os pilares e as ordens como building:part): sem
// isto saíam como prédios com janelas por cima da arcaria e dentro dos arcos
const inAqueduct = (b: (typeof osm.buildings)[number]): boolean => {
  let x = 0,
    z = 0;
  for (const [px, pz] of b.outer) (x += px), (z += pz);
  (x /= b.outer.length), (z /= b.outer.length);
  return aqueducts.some(a => {
    if (pointInRing(x, z, a.ring)) return true;
    if (!b.part) return false;
    const s = (x - a.cx) * a.ux + (z - a.cz) * a.uz,
      w = -(x - a.cx) * a.uz + (z - a.cz) * a.ux;
    return s > a.s0 - 1 && s < a.s1 + 1 && w > a.w0 - 1 && w < a.w1 + 1;
  });
};
const aqueductParts = aqueducts.length ? osm.buildings.filter(b => !isAqueduct(b) && inAqueduct(b)).length : 0;
osm.buildings = osm.buildings.filter(b => !isAqueduct(b) && !(aqueducts.length && inAqueduct(b)));
if (aqueductParts) lap(`${aqueductParts} partes de prédio dentro dos aquedutos tiradas`);
// as vias cabem entre as fachadas; os acessos param na parede dos prédios
const fit = fitRoads(osm.roads, osm.buildings);
osm.roads = fit.roads;
// as rampas curtas (menos de 200 m) que acabam na boca de um túnel: sem passeio
{
  const portals = new Set(osm.roads.filter(r => r.tunnel).flatMap(r => [r.nodes[0], r.nodes[r.nodes.length - 1]]));
  let ramps = 0;
  for (const r of osm.roads) {
    if (r.tunnel || r.bridge || !(portals.has(r.nodes[0]) || portals.has(r.nodes[r.nodes.length - 1]))) continue;
    let len = 0;
    for (let i = 1; i < r.pts.length; i++) len += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
    if (len < 200) (r.ramp = true), ramps++;
  }
  lap(`${ramps} rampas de túnel sem passeio`);
}
lap(`vias: ${fit.narrowed} estreitadas entre as fachadas, ${fit.cut} acessos cortados na parede`);
{
  const ext = extendShortBridges(osm.roads);
  lap(`pontes curtas alongadas: ${ext.extended} pontas, ${ext.meters.toFixed(0)} m`);
  if (process.env.PONTAS) console.log(JSON.stringify(ext.where.slice(0, 12).map(([x, z]) => [Math.round(x), Math.round(z)])));
}
const { terrain, profiled, anchors, needs } = buildTerrain(dem, range, osm.areas, osm.roads, osm.peaks, osm.coastlines, osm.buildings.filter(b => !b.part).map(b => b.outer), fine, osm.waterways, aqueducts, surface);
lap(`terreno ${terrain.nx} × ${terrain.nz} (passo ${terrain.step} m), ${profiled.length} perfis de via`);

const chunks = new ChunkSet(range);
const br = buildBridges(osm.roads, terrain, chunks, anchors, needs, aqueducts.map(a => a.ring), !surface);
if (aqueducts.length) lap(`${buildAqueducts(aqueducts, terrain.at, chunks)} arcos em ${aqueducts.length} aqueduto(s) (${aqueducts.map(a => `${a.name || '?'} ${a.top.toFixed(1)} m`).join(', ')})`);
// as escadas: degraus de verdade (antes eram rampas com riscas)
const st = buildStairs(profiled, chunks);
lap(`${st.steps} degraus em ${st.stairs} escadas`);
lap(`${br.bridges} pontes e viadutos, ${br.arches} arcos, ${br.tunnels} túneis`);
for (const d of br.decks.filter(d => def.reportBridges?.test(d.name))) console.log(`    ${d.name} (camada ${d.layer}): tabuleiro a ${d.midY.toFixed(1)} m no meio`);
const rd = buildRoads(profiled, osm.roads, terrain, chunks, osm);
lap(`ruas: ${rd.segments} troços, ${rd.props} objetos de rua`);
const sm = buildStreams(osm.waterways, terrain, chunks);
lap(`cursos d'água estreitos em fita: ${sm.lines} troços, ${sm.km.toFixed(1)} km`);
// com os contornos do Overture, os vazios que sobram junto às ruas são reais (terrenos, muros, parques de
// estacionamento): não se inventam prédios
const filled = def.overture ? 0 : fillLots(osm.buildings, osm.roads, osm.areas, terrain);
if (filled) lap(`${filled} lotes sem prédio no OSM preenchidos`);
const nb = buildBuildings(osm.buildings, osm.walls, terrain, chunks, osm.roads, osm.areas);
lap(`${nb} prédios`);
const pw = buildPower(osm.power, terrain, chunks);
const cr = buildCranes(osm.cranes, terrain, chunks);
const sw = def.streetWires ? buildStreetWires(osm.roads, terrain, chunks, def.streetWires, def.streetWiresPrimary ?? 0) : { poles: 0 };
lap(`fiação das ruas: ${sw.poles} postes`);
lap(`linhas elétricas: ${pw.supports} apoios, ${pw.spans} vãos, ${pw.km.toFixed(0)} km; ${cr.cranes} gruas, ${cr.ships} navios`);
const fc = buildFences(osm.fences, terrain, chunks);
lap(`cercas: ${fc.panels} painéis (${Object.entries(fc.km).map(([k, v]) => `${k} ${v.toFixed(1)} km`).join(', ')})`);
lap(`${buildPitches(osm.pitches, terrain, chunks)} campos de jogos com as marcas`);
lap(`${buildBoats(osm.marinas, terrain, chunks)} barcos em ${osm.marinas.length} marinas`);
lap(`${buildUmbrellas(osm.areas, terrain, chunks)} guarda-sóis nas praias`);
const qc = def.quayColor ?? 0xb4ab9e;
const nq = buildQuays(terrain, chunks, osm.coastlines, osm.areas, [(qc >> 16) & 255, (qc >> 8) & 255, qc & 255], def.bareGround === 'grass');
lap(`${nq} trechos de muro de cais (${((nq * 4) / 1000).toFixed(1)} km)`);
const pr = buildProps(osm, profiled, terrain, chunks);
lap(`${pr.trees} árvores${pr.sea !== undefined ? ` (palmeiras pela distância ao mar: ${(pr.sea * 100).toFixed(1)}% do mapa é mar, ${pr.parksInland} pontos de parque no interior)` : ''}`);
// nem árvores onde está um monumento (no lugar do prédio que ele substitui)
for (const s of def.statues ?? []) {
  if (!s.clear) continue;
  const [sx, sz] = project(s.lon, s.lat);
  for (const parts of chunks.map.values()) {
    if (Math.abs(parts.ox + 250 - sx) > 300 || Math.abs(parts.oz + 250 - sz) > 300) continue;
    const keep: number[] = [];
    for (let i = 0; i < parts.trees.length; i += 6)
      if (Math.hypot(parts.trees[i] + parts.ox - sx, parts.trees[i + 2] + parts.oz - sz) > s.clear) keep.push(...parts.trees.slice(i, i + 6));
    parts.trees.length = 0;
    for (const v of keep) parts.trees.push(v);
  }
  // e as matas e parques à volta (as árvores deles nascem na leitura)
  if (terrain.woods) {
    const r = Math.ceil(s.clear / terrain.step);
    const ci = Math.round((sx - terrain.x0) / terrain.step),
      cj = Math.round((sz - terrain.z0) / terrain.step);
    for (let j = Math.max(0, cj - r); j <= Math.min(terrain.nz - 1, cj + r); j++)
      for (let i = Math.max(0, ci - r); i <= Math.min(terrain.nx - 1, ci + r); i++)
        if (Math.hypot(i - ci, j - cj) * terrain.step <= s.clear) terrain.woods[i + terrain.nx * j] = 0;
  }
}

// a arrumação final: nada de árvore ou objeto de rua na faixa, nos trilhos ou dentro de um prédio
const td = tidyChunks(chunks, terrain);
lap(`arrumação: ${td.moved} árvores e objetos de rua afastados, ${td.removed} tirados, ${td.woods} pontos de mata sem árvores, ${td.hidden} partes escondidas dentro de prédios, ${td.fences} painéis de cerca tirados`);
// nem árvores dentro do shopping (depois da arrumação, que afastava as das ruas para lá), o terreno lá dentro nunca
// acima do piso térreo (o chão do modelo tapa-o) e o chão de cidade (o capim espetava no piso)
let mallInfo: { name: string; outer: [number, number][]; base: number; height: number; entrance: [number, number] } | null = null;
if (def.mall && mallRing) {
  const ring = mallRing;
  const inside = (x: number, z: number) => {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i],
        [xj, zj] = ring[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  // e as de fora coladas à parede (a copa atravessava-a: 5 m); no passeio da fachada de oeste (a da Rua Barão de São
  // Francisco) as do OSM e da rua saem até 12 m, longe da esquina da entrada: lá são as palmeiras-imperiais das fotos,
  // que o jogo põe (render/mall.ts, mallPlants)
  const [ex, ez] = project(def.mall.entrance[0], def.mall.entrance[1]);
  let area2 = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area2 += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  const near = (x: number, z: number, r: number) => {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i],
        [xj, zj] = ring[j];
      const dx = xi - xj,
        dz = zi - zj,
        l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - xj) * dx + (z - zj) * dz) / l2));
      const d = Math.hypot(x - xj - t * dx, z - zj - t * dz);
      if (d < r) return true;
      // a normal de fora do lado (pelo sentido do contorno): oeste é x negativo
      const L = Math.sqrt(l2);
      const nx = area2 > 0 ? dz / L : -dz / L;
      if (nx < -0.8 && d < 12 && t > 0 && t < 1 && Math.hypot(x - ex, z - ez) > 30) return true;
    }
    return false;
  };
  const base = terrain.at(ex, ez);
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (const [x, z] of ring) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
  for (const parts of chunks.map.values()) {
    if (parts.ox + 500 < x0 || parts.ox > x1 || parts.oz + 500 < z0 || parts.oz > z1) continue;
    const keep: number[] = [];
    for (let i = 0; i < parts.trees.length; i += 6) if (!inside(parts.trees[i] + parts.ox, parts.trees[i + 2] + parts.oz) && !near(parts.trees[i] + parts.ox, parts.trees[i + 2] + parts.oz, 5)) keep.push(...parts.trees.slice(i, i + 6));
    parts.trees.length = 0;
    for (const v of keep) parts.trees.push(v);
  }
  let lo = Infinity,
    hi = -Infinity,
    lowered = 0;
  // a mata e os quintais à volta também (as árvores das matas, feitas na escrita dos blocos a partir da grelha, caem até
  // 2 m ao lado do ponto dela e a copa tem 4: a mata do morro, a leste, punha árvores dentro da praça de alimentação)
  const ringDist = (x: number, z: number) => {
    let m = Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i],
        [xj, zj] = ring[j];
      const dx = xi - xj,
        dz = zi - zj,
        l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - xj) * dx + (z - zj) * dz) / l2));
      m = Math.min(m, Math.hypot(x - xj - t * dx, z - zj - t * dz));
    }
    return m;
  };
  let clearedWoods = 0;
  for (let j = Math.floor((z0 - 8 - terrain.z0) / terrain.step); j <= Math.ceil((z1 + 8 - terrain.z0) / terrain.step); j++)
    for (let i = Math.floor((x0 - 8 - terrain.x0) / terrain.step); i <= Math.ceil((x1 + 8 - terrain.x0) / terrain.step); i++) {
      if (i < 0 || j < 0 || i >= terrain.nx || j >= terrain.nz) continue;
      const k = i + terrain.nx * j;
      const gx = terrain.x0 + i * terrain.step,
        gz = terrain.z0 + j * terrain.step;
      if (!inside(gx, gz)) {
        const d = ringDist(gx, gz);
        if (d < 6.5 && terrain.woods && terrain.woods[k]) (terrain.woods[k] = 0), clearedWoods++;
        if (d < 3 && terrain.ground[k] === GROUND.yard) terrain.ground[k] = GROUND.urban;
        continue;
      }
      lo = Math.min(lo, terrain.h[k]);
      hi = Math.max(hi, terrain.h[k]);
      if (terrain.h[k] > base - 0.1) (terrain.h[k] = base - 0.1), lowered++;
      if (terrain.woods) terrain.woods[k] = 0;
      terrain.ground[k] = GROUND.urban;
    }
  mallInfo = { name: def.mall.name, outer: ring.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]), base: Math.round(base * 100) / 100, height: def.mall.height, entrance: [Math.round(ex * 100) / 100, Math.round(ez * 100) / 100] };
  lap(`${def.mall.name}: piso térreo a ${base.toFixed(2)} m (o terreno dentro ia de ${lo.toFixed(1)} a ${hi.toFixed(1)} m; ${lowered} pontos rebaixados; ${clearedWoods} de mata tirados à volta)`);
}


const files = encodeAll(chunks, terrain);
const dir = new URL(`../../public/${def.game}/${scale.id}/`, import.meta.url);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
let bytes = 0;
for (const [key, data] of files) {
  // comprimido com gzip (o jogo abre com DecompressionStream): o GitHub Pages não comprime .bin
  const gz = gzipSync(data, { level: 9 });
  writeFileSync(new URL(`chunk_${key}.bin`, dir), gz);
  bytes += gz.length;
}

// o mapa em raster
const ov = buildOverview(osm, terrain, scale.mapRes);
const ovBytes = gzipSync(encodeOverview(ov), { level: 9 });
writeFileSync(new URL('map.bin', dir), ovBytes);
bytes += ovBytes.length;
lap(`mapa ${ov.w} × ${ov.h} (${(ovBytes.length / 1024).toFixed(0)} KB)`);

// o horizonte (o mapa inteiro em pouca resolução, para lá dos blocos carregados)
const far = buildFar(terrain, chunks);
const farBytes = gzipSync(encodeFar(far), { level: 9 });
writeFileSync(new URL('far.bin', dir), farBytes);
bytes += farBytes.length;
lap(`horizonte ${far.w} × ${far.h}, ${far.boxes.length / FAR_BOX} caixas (${(farBytes.length / 1024).toFixed(0)} KB)`);

// lugares para começar e para a viagem rápida
const deckAt = (re: RegExp, layer: number) => br.decks.filter(d => re.test(d.name) && d.layer === layer).sort((a, b) => b.maxY - a.maxY)[0];
const place = (pid: string, name: string, lon: number, lat: number) => {
  const [x, z] = project(lon, lat);
  return { id: pid, name, x: Math.round(x * 10) / 10, y: Math.round((terrain.at(x, z) + 1) * 10) / 10, z: Math.round(z * 10) / 10 };
};
const places = def.places.map(([pid, name, lon, lat]) => place(pid, name, lon, lat));
for (const [pid, name, re, layer] of def.deckPlaces ?? []) {
  const d = deckAt(re, layer);
  if (d) places.push({ id: pid, name, x: Math.round(d.x * 10) / 10, y: Math.round((d.midY + 1.2) * 10) / 10, z: Math.round(d.z * 10) / 10 });
}
const manifest: Manifest = {
  scale: scale.id,
  name: scale.name,
  bbox: scale.bbox,
  origin: { lon: ORIGIN.lon, lat: ORIGIN.lat },
  chunk: CHUNK,
  range,
  chunks: [...files.keys()],
  places,
  built: new Date().toISOString().slice(0, 10),
  areas: osm.places.filter(p => /^(suburb|quarter|neighbourhood|town|city|village)$/.test(p.tags.place || '')).map(p => ({ name: p.name, x: Math.round(p.x), z: Math.round(p.z) })),
  landmarks: {
    ...(br.luiz ? { luiz: br.luiz } : {}),
    ...(mallInfo ? { mall: mallInfo } : {}),
    ...(def.statues?.length
      ? {
          statues: def.statues.map(s => {
            const [x, z] = project(s.lon, s.lat);
            return { kind: s.kind, x: Math.round(x * 10) / 10, y: Math.round(terrain.at(x, z) * 10) / 10, z: Math.round(z * 10) / 10, heading: s.heading };
          })
        }
      : {}),
    ...(def.cables?.length
      ? {
          cables: def.cables.map(c => {
            const end = ([lon, lat]: [number, number]): [number, number, number] => {
              const [x, z] = project(lon, lat);
              return [Math.round(x * 10) / 10, Math.round((terrain.at(x, z) + 9) * 10) / 10, Math.round(z * 10) / 10];
            };
            return { a: end(c.a), b: end(c.b) };
          })
        }
      : {})
  },
  far: true,
  pois: (() => {
    // um por nome (a estação e as plataformas, o parque e o portão: o primeiro chega), dentro do mapa
    const out: { name: string; x: number; z: number; kind: string }[] = [];
    const seen = new Map<string, [number, number][]>();
    const [bx0, bz0] = project(scale.bbox[0], scale.bbox[3]),
      [bx1, bz1] = project(scale.bbox[2], scale.bbox[1]);
    for (const p of osm.pois) {
      if (p.x < bx0 || p.x > bx1 || p.z < bz0 || p.z > bz1) continue;
      const near = seen.get(p.name) ?? [];
      if (near.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 500)) continue;
      near.push([p.x, p.z]);
      seen.set(p.name, near);
      out.push({ name: p.name, x: Math.round(p.x), z: Math.round(p.z), kind: p.kind });
    }
    return out;
  })(),
  attribution:
    '© contribuidores do OpenStreetMap (ODbL) · Copernicus DEM GLO-30 © DLR e Airbus, fornecido pela ESA' +
    (ippUsed ? ' · Edificações: Prefeitura do Rio de Janeiro, Instituto Pereira Passos (CC BY 4.0)' : '') +
    (def.overture ? ' · Overture Maps Foundation (ODbL; prédios da Microsoft e do Google Open Buildings)' : '') +
    (fine && def.lidarCredit ? ` · Relevo: ${def.lidarCredit}` : '')
};
writeFileSync(new URL('manifest.json', dir), JSON.stringify(manifest, null, 1));
lap(`${files.size} blocos gravados (${(bytes / 1048576).toFixed(1)} MB) em public/${def.game}/${scale.id}/; memória no pico ${(process.resourceUsage().maxRSS / 1048576).toFixed(1)} GB`);
