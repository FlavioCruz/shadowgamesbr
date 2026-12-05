/** Só baixa os dados de uma escala (sem gerar os blocos): node pipeline/cidade/download.ts <cidade> <escala> */
import { useCity } from './city.ts';
import { fetchOsm, fetchDem, fetchOverture } from './fetch.ts';

const def = await useCity(process.argv[2] || 'porto');
const id = process.argv[3] || def.scales[0].id;
const scale = def.scales.find(s => s.id === id);
if (!scale) throw new Error(`escala desconhecida: ${id} (use ${def.scales.map(s => s.id).join(' ou ')})`);
console.log(`Baixando ${def.name}: ${scale.name}`);
const dem = await fetchDem(scale.id, scale.bbox);
console.log(`  relevo: ${dem.width} × ${dem.height} pixels`);
const osm = await fetchOsm(scale.id, scale.bbox);
console.log(`  OSM: ${osm.length} elementos`);
if (def.overture) console.log(`  Overture: ${(await fetchOverture(scale.id, scale.bbox)).pathname}`);
