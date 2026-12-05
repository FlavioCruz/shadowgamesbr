/**
 * Geografia comum ao pipeline (Node) e ao jogo (navegador): as duas escalas do mapa, a projeção de
 * longitude/latitude para metros e a grelha de blocos de 500 m.
 *
 * Eixos do mundo: x para leste, y para cima, z para sul (o "para a frente" do three.js, -z, é o norte).
 * A origem fica na Ribeira; a projeção é plana (equiretangular à latitude da origem), o que num mapa de
 * 20 km dá um erro de poucos centímetros, abaixo do detalhe do relevo.
 */

/** [oeste, sul, leste, norte] em graus. */
export type BBox = readonly [number, number, number, number];

export interface Scale {
  readonly id: 'piloto' | 'completo';
  readonly name: string;
  readonly bbox: BBox;
}

/** Escala 1: Centro Histórico, Douro, Ponte Luiz I, Cais de Gaia e Serra do Pilar. Escala 2: Grande Porto. */
export const SCALES: readonly Scale[] = [
  { id: 'piloto', name: 'Zona piloto (Centro Histórico e Gaia)', bbox: [-8.635, 41.132, -8.595, 41.158] },
  { id: 'completo', name: 'Grande Porto', bbox: [-8.72, 41.08, -8.5, 41.26] }
];

export const ORIGIN = { lon: -8.611, lat: 41.141 } as const;
const LAT0 = (ORIGIN.lat * Math.PI) / 180;
// metros por grau no elipsoide WGS84, à latitude da origem
const M_PER_DEG_LAT = 111132.92 - 559.82 * Math.cos(2 * LAT0) + 1.175 * Math.cos(4 * LAT0);
const M_PER_DEG_LON = 111412.84 * Math.cos(LAT0) - 93.5 * Math.cos(3 * LAT0);

/** Longitude/latitude → metros do mundo (x leste, z sul). */
export function project(lon: number, lat: number): [number, number] {
  return [(lon - ORIGIN.lon) * M_PER_DEG_LON, -(lat - ORIGIN.lat) * M_PER_DEG_LAT];
}
/** Metros do mundo → longitude/latitude. */
export function unproject(x: number, z: number): [number, number] {
  return [ORIGIN.lon + x / M_PER_DEG_LON, ORIGIN.lat - z / M_PER_DEG_LAT];
}

/** Tamanho do bloco (m) e passo da grelha do terreno dentro dele. */
export const CHUNK = 500;
export const TERRAIN_STEP = 4;
export const TERRAIN_N = CHUNK / TERRAIN_STEP + 1; // 126 vértices por lado (o último é a borda do vizinho)

export const chunkOf = (x: number, z: number): [number, number] => [Math.floor(x / CHUNK), Math.floor(z / CHUNK)];
export const chunkKey = (cx: number, cz: number): string => `${cx}_${cz}`;

/** Os blocos (inclusive) que cobrem uma bbox. */
export function chunkRange(bbox: BBox): { x0: number; z0: number; x1: number; z1: number } {
  const [wx, nz] = project(bbox[0], bbox[3]);
  const [ex, sz] = project(bbox[2], bbox[1]);
  const [x0, z0] = chunkOf(wx, nz);
  const [x1, z1] = chunkOf(ex - 1e-6, sz - 1e-6);
  return { x0, z0, x1, z1 };
}

/** Nível da água do Douro e do Atlântico (cota zero). */
export const WATER_LEVEL = 0;
