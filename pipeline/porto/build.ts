/**
 * Gera os blocos de uma escala do mapa: node pipeline/porto/build.ts piloto
 *
 * Baixa (ou lê do cache) o OSM e o relevo, monta o terreno, as ruas, os prédios, as pontes, os túneis e as
 * árvores, e grava em public/a-invicta/<escala>/: um chunk_X_Z.bin por bloco de 500 m e o manifest.json.
 */
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { SCALES, ORIGIN, CHUNK, chunkRange, project } from '../../src/games/a-invicta/data/geo.ts';
import type { Manifest } from '../../src/games/a-invicta/data/format.ts';
import { fetchOsm, fetchDem } from './fetch.ts';
import { readOsm } from './osm.ts';
import { buildTerrain } from './terrain.ts';
import { ChunkSet, encodeAll } from './chunks.ts';
import { buildBuildings } from './buildings.ts';
import { buildRoads } from './roads.ts';
import { buildBridges } from './bridges.ts';
import { buildProps } from './props.ts';
import { buildOverview, encodeOverview } from './overview.ts';

const id = process.argv[2] || 'piloto';
const scale = SCALES.find(s => s.id === id);
if (!scale) throw new Error(`escala desconhecida: ${id} (use ${SCALES.map(s => s.id).join(' ou ')})`);

const t0 = performance.now();
const lap = (what: string) => console.log(`  ${what} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
console.log(`Invicta: gerando ${scale.name}`);
const dem = await fetchDem(scale.id, scale.bbox);
const osm = readOsm(await fetchOsm(scale.id, scale.bbox));
lap(`dados: ${osm.roads.length} vias, ${osm.buildings.length} prédios, ${osm.areas.length} áreas, ${osm.trees.length} árvores`);

const range = chunkRange(scale.bbox);
const { terrain, profiled, anchors } = buildTerrain(dem, range, osm.areas, osm.roads);
lap(`terreno ${terrain.nx} × ${terrain.nz} (passo ${terrain.step} m), ${profiled.length} perfis de via`);

const chunks = new ChunkSet(range);
const br = buildBridges(osm.roads, terrain, chunks, anchors);
lap(`${br.bridges} pontes e viadutos, ${br.arches} arcos, ${br.tunnels} túneis`);
for (const d of br.decks.filter(d => /luiz|infante|maria pia|arr[áa]bida|s[ãa]o jo[ãa]o|freixo/i.test(d.name))) console.log(`    ${d.name} (camada ${d.layer}): tabuleiro a ${d.midY.toFixed(1)} m no meio`);
const rd = buildRoads(profiled, osm.roads, terrain, chunks, osm);
lap(`ruas: ${rd.segments} troços, ${rd.props} objetos de rua`);
const nb = buildBuildings(osm.buildings, osm.walls, terrain, chunks, osm.roads);
lap(`${nb} prédios`);
const pr = buildProps(osm, profiled, terrain, chunks);
lap(`${pr.trees} árvores`);

const files = encodeAll(chunks, terrain);
const dir = new URL(`../../public/a-invicta/${scale.id}/`, import.meta.url);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
let bytes = 0;
for (const [key, data] of files) {
  // comprimido com gzip (o jogo abre com DecompressionStream): o GitHub Pages não comprime .bin
  const gz = gzipSync(data, { level: 9 });
  writeFileSync(new URL(`chunk_${key}.bin`, dir), gz);
  bytes += gz.length;
}

// o mapa em raster (2 m na zona piloto, 4 m no Grande Porto)
const ov = buildOverview(osm, terrain, scale.id === 'piloto' ? 2 : 4);
const ovBytes = gzipSync(encodeOverview(ov), { level: 9 });
writeFileSync(new URL('map.bin', dir), ovBytes);
bytes += ovBytes.length;
lap(`mapa ${ov.w} × ${ov.h} (${(ovBytes.length / 1024).toFixed(0)} KB)`);

// lugares para começar e para a viagem rápida
const deckAt = (re: RegExp, layer: number) => br.decks.filter(d => re.test(d.name) && d.layer === layer).sort((a, b) => b.maxY - a.maxY)[0];
const place = (pid: string, name: string, lon: number, lat: number) => {
  const [x, z] = project(lon, lat);
  return { id: pid, name, x: Math.round(x * 10) / 10, y: Math.round((terrain.at(x, z) + 1) * 10) / 10, z: Math.round(z * 10) / 10 };
};
const places = [
  place('aliados', 'Avenida dos Aliados', -8.611, 41.148),
  place('ribeira', 'Cais da Ribeira', -8.6133, 41.1405),
  place('clerigos', 'Torre dos Clérigos', -8.6142, 41.1459),
  place('se', 'Sé do Porto', -8.6112, 41.1424),
  place('sao-bento', 'Estação de São Bento', -8.6106, 41.1455),
  place('fontainhas', 'Fontainhas', -8.6045, 41.1418),
  place('gaia', 'Cais de Gaia', -8.614, 41.1375),
  place('serra-do-pilar', 'Serra do Pilar', -8.6078, 41.1383)
];
for (const [pid, name, layer] of [
  ['luiz-inferior', 'Ponte Luiz I (tabuleiro inferior)', 1],
  ['luiz-superior', 'Ponte Luiz I (tabuleiro superior)', 2]
] as [string, string, number][]) {
  const d = deckAt(/luiz|lu[íi]s i/i, layer);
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
  landmarks: br.luiz ? { luiz: br.luiz } : {},
  attribution: '© contribuidores do OpenStreetMap (ODbL) · Copernicus DEM GLO-30 © DLR e Airbus, fornecido pela ESA'
};
writeFileSync(new URL('manifest.json', dir), JSON.stringify(manifest, null, 1));
lap(`${files.size} blocos gravados (${(bytes / 1048576).toFixed(1)} MB) em public/a-invicta/${scale.id}/`);
