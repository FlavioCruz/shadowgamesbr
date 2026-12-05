/**
 * A definição de uma cidade para o gerador (pipeline/cidades/<cidade>.ts): o que muda de uma cidade para
 * outra. O resto do gerador (pipeline/cidade/) é o mesmo para todas.
 *
 * Uso: node pipeline/cidade/build.ts <cidade> <escala>   (ex.: porto piloto)
 */
import type { BBox } from '../../src/cidade/data/geo.ts';
import { setOrigin } from '../../src/cidade/data/geo.ts';

export interface CityScale {
  id: string;
  name: string;
  bbox: BBox;
  /** Resolução do mapa em raster (m por pixel). */
  mapRes: number;
}

export interface Landmark {
  re: RegExp;
  cell: number;
  minH?: number;
  spire?: number;
  spireCell?: number;
  mansard?: number;
  bay?: number;
  floor?: number;
}

export interface CityDef {
  /** Pasta do cache (pipeline/cache/<id>/). */
  id: string;
  /** O jogo: os dados vão para public/<game>/<escala>/. */
  game: string;
  name: string;
  /** A origem do mundo (lon, lat): perto do centro do que se joga primeiro. */
  origin: { lon: number; lat: number };
  scales: CityScale[];
  /** Zonas históricas (lon, lat, raio em m): mais reboco e azulejo, ruas de pedra, candeeiros de parede. */
  cores: { lon: number; lat: number; r: number }[];
  landmarks: Landmark[];
  /** Cores do reboco (0xRRGGBB). */
  palette: number[];
  /**
   * A fachada de um prédio comum (sem material no OSM): r em [0, 1) sorteado por prédio, hw o peso histórico do
   * sítio, h a altura. Devolve a célula do atlas (CELL.*).
   */
  facade: (r: number, hw: number, h: number) => number;
  /** Pontes de arco (o arco por baixo do tabuleiro) e quais são de ferro. */
  arches: { key: string; re: RegExp; iron?: boolean }[];
  /** Ponte com modelo próprio no jogo (só o piso, a colisão e o grafo saem daqui). */
  customBridge?: string;
  /** Pontes a mostrar no relatório do gerador. */
  reportBridges?: RegExp;
  /** Lugares de partida e de viagem rápida. */
  places: [id: string, name: string, lon: number, lat: number][];
  /** Lugares nos tabuleiros das pontes: [id, nome, ponte, camada]. */
  deckPlaces?: [id: string, name: string, re: RegExp, layer: number][];
}

let current: CityDef | null = null;

/** A cidade que se está a gerar (build.ts escolhe-a pelo nome). */
export function city(): CityDef {
  if (!current) throw new Error('nenhuma cidade escolhida (useCity)');
  return current;
}

export async function useCity(id: string): Promise<CityDef> {
  const mod = (await import(`../cidades/${id}.ts`)) as { CITY: CityDef };
  current = mod.CITY;
  setOrigin(current.origin.lon, current.origin.lat);
  return current;
}
