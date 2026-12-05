/** Só baixa os dados de uma escala (sem gerar os blocos): node pipeline/porto/download.ts piloto */
import { SCALES } from '../../src/games/a-invicta/data/geo.ts';
import { fetchOsm, fetchDem } from './fetch.ts';

const id = process.argv[2] || 'piloto';
const scale = SCALES.find(s => s.id === id);
if (!scale) throw new Error(`escala desconhecida: ${id} (use ${SCALES.map(s => s.id).join(' ou ')})`);
console.log(`Baixando ${scale.name}`);
const dem = await fetchDem(scale.id, scale.bbox);
console.log(`  relevo: ${dem.width} × ${dem.height} pixels`);
const osm = await fetchOsm(scale.id, scale.bbox);
console.log(`  OSM: ${osm.length} elementos`);
