/**
 * Lê os elementos do OpenStreetMap e devolve o que o gerador usa, já em metros do mundo: vias (ruas,
 * caminhos, trilhos de elétrico, metro e comboio), prédios (com pátios), áreas (água, verde, areia…),
 * muralhas, árvores, candeeiros, semáforos e nomes de bairros.
 *
 * Os multipolígonos (o Douro, os quarteirões com pátio) chegam como pedaços de contorno: aqui os
 * pedaços são encadeados em anéis fechados.
 */
import { project } from '../../src/cidade/data/geo.ts';
import { ROAD, type RoadClass } from '../../src/cidade/data/format.ts';
import type { OsmElement, OsmNode, OsmWay, OsmRelation } from './fetch.ts';

export type P2 = [number, number];
export type Ring = P2[];

export interface Road {
  id: number;
  nodes: number[];
  pts: P2[];
  cls: RoadClass;
  width: number;
  lanes: number;
  /** 1: só no sentido do desenho; -1: só no contrário; 0: dois sentidos. */
  oneway: number;
  bridge: boolean;
  tunnel: boolean;
  layer: number;
  name: string;
  bridgeName: string;
  /** Gabarito de navegação sob a ponte (m), do OSM (`maxheight:marine`, `seamark:bridge:clearance_height`); 0 sem. */
  marine?: number;
  /** Só ônibus (os corredores do BRT): os carros não entram. */
  bus?: boolean;
  /** Ciclofaixa pintada na faixa de rodagem, à esquerda e à direita do sentido da via (cycleway:*=lane). */
  cycleL?: boolean;
  cycleR?: boolean;
  /** Caminho pedonal asfaltado (surface=asphalt ou concrete) e se é partilhado com as bicicletas. */
  paved?: boolean;
  sharedBike?: boolean;
  /** Pista ou caminho de circulação de aeroporto: asfalto, fora do trânsito e sem passeios nem candeeiros. */
  air?: boolean;
  maxspeed: number;
  /** Paralelepípedo (granito), comum na Ribeira. */
  cobble: boolean;
  /** Escadas: o número de degraus do OSM (`step_count`; 0 = pela altura) e o mosaico colorido (a Selarón). */
  stepCount?: number;
  mosaic?: boolean;
  /** Rampa curta que entra num túnel (build.ts): sem passeio (os peões andavam dentro da rampa, entre os muros). */
  ramp?: boolean;
  /** Elétrico/metro que corre no meio da rua. */
  street: boolean;
  /** Linha de carril: 0 nenhuma, 1 metro, 2 elétrico, 3 comboio, 4 funicular, 5 elétrico histórico de bitola estreita, 6 metro pesado (o
   * MetrôRio, `railway=subway`, à superfície: era desenhado como comboio) (RAIL). */
  rail: number;
}

export const RAIL = { metro: 1, tram: 2, train: 3, funicular: 4, bonde: 5, subway: 6 } as const;

export interface Building {
  id: number;
  outer: Ring;
  holes: Ring[];
  tags: Record<string, string>;
  part: boolean;
}

export type AreaKind = 'water' | 'park' | 'grass' | 'forest' | 'sand' | 'rock' | 'pitch' | 'urban' | 'plaza' | 'informal';
export interface Area {
  id: number;
  kind: AreaKind;
  outer: Ring;
  holes: Ring[];
  name: string;
  /** Limite oficial (as favelas da Prefeitura do Rio): manda no estilo dos prédios de dentro. */
  official?: boolean;
}

export interface Wall {
  id: number;
  pts: P2[];
  height: number;
  thick: number;
  kind: 'city' | 'wall';
}

/** Cercas, gradis, rails de proteção e sebes (barrier=fence, handrail, guard_rail, hedge). */
export interface Fence {
  id: number;
  pts: P2[];
  /** 'fence': o OSM não diz o tipo (a cidade sorteia rede ou gradil). */
  kind: 'chain' | 'railing' | 'guard' | 'hedge' | 'fence';
  /** Metros (do OSM, ou o típico do tipo). */
  height: number;
}

/** Um campo de jogos (leisure=pitch) com o desporto do OSM (as marcas pintadas, pitches.ts). */
export interface Pitch {
  id: number;
  outer: P2[];
  sport: string;
}

export interface PointFeature {
  x: number;
  z: number;
  tags: Record<string, string>;
}

export interface OsmData {
  roads: Road[];
  buildings: Building[];
  areas: Area[];
  walls: Wall[];
  fences: Fence[];
  pitches: Pitch[];
  /** As marinas (leisure=marina): os barcos amarrados (boats.ts). */
  marinas: Ring[];
  trees: PointFeature[];
  lamps: PointFeature[];
  signals: PointFeature[];
  places: (PointFeature & { name: string })[];
  /** Pontos de interesse com nome (para o mapa): estações, shoppings, estádios, hospitais, museus... */
  pois: { name: string; x: number; z: number; kind: PoiKind }[];
  /** Passadeiras (nós das vias com highway=crossing), pelo id do nó. */
  crossings: Map<number, P2>;
  /** Bancos, papeleiras, pilaretes e paragens de autocarro. */
  furniture: (PointFeature & { kind: 'bench' | 'bin' | 'bollard' | 'bus' })[];
  /** Cumes com altitude (natural=peak com ele): corrigem o relevo do satélite, que corta os morros a pique. */
  peaks: { x: number; z: number; ele: number; name: string }[];
  /** As gruas dos portos e estaleiros (man_made=crane, menos os pórticos de barcos): onde e para onde aponta a lança
   * (o rumo da linha, se a grua está desenhada como linha), com a altura. */
  cranes: { x: number; z: number; yaw: number; h: number; point?: boolean }[];
  /** As linhas elétricas aéreas (power=line e minor_line), com a tensão em kV (0 se não se sabe). */
  power: { pts: P2[]; minor: boolean; kv: number }[];
  /** A linha da costa (natural=coastline): o mar fica à direita do sentido da linha. */
  coastlines: P2[][];
  /** Cursos d'água em linha a céu aberto (rios, córregos, canais, valas), com a largura (m). Os trechos em
   * túnel ou bueiro ficam de fora. */
  waterways: { id: number; pts: P2[]; width: number; kind: string }[];
}

/** Largura (m) de um curso d'água em linha sem a tag width. */
const WATERWAY_WIDTH: Record<string, number> = { river: 12, canal: 8, tidal_channel: 8, stream: 3, drain: 2.5, ditch: 1.5 };

const ll = (g: { lat: number; lon: number }): P2 => project(g.lon, g.lat);

const num = (v: string | undefined): number => {
  if (!v) return NaN;
  const m = /-?\d+(?:[.,]\d+)?/.exec(v);
  return m ? parseFloat(m[0].replace(',', '.')) : NaN;
};

/** Estruturas de infraestrutura que viram prédio, com a altura típica quando o OSM não a dá (m). */
const INFRA: Record<string, number> = { storage_tank: 14, silo: 25, chimney: 35, lighthouse: 20, water_tower: 25 };

const HIGHWAY: Record<string, RoadClass> = {
  motorway: ROAD.motorway,
  motorway_link: ROAD.motorway,
  trunk: ROAD.trunk,
  trunk_link: ROAD.trunk,
  primary: ROAD.primary,
  primary_link: ROAD.primary,
  secondary: ROAD.secondary,
  secondary_link: ROAD.secondary,
  tertiary: ROAD.tertiary,
  tertiary_link: ROAD.tertiary,
  unclassified: ROAD.residential,
  residential: ROAD.residential,
  living_street: ROAD.residential,
  road: ROAD.residential,
  service: ROAD.service,
  pedestrian: ROAD.pedestrian,
  footway: ROAD.footway,
  path: ROAD.footway,
  bridleway: ROAD.footway,
  steps: ROAD.steps,
  cycleway: ROAD.cycleway,
  track: ROAD.track,
  // os corredores do BRT do Rio (TransOeste, TransCarioca, TransOlímpica, TransBrasil): só ônibus
  busway: ROAD.primary
};

/** Largura de uma via de cada classe (m) quando o OSM não diz. */
const DEFAULT_WIDTH: Record<number, number> = {
  [ROAD.motorway]: 11,
  [ROAD.trunk]: 10,
  [ROAD.primary]: 9,
  [ROAD.secondary]: 8,
  [ROAD.tertiary]: 7,
  [ROAD.residential]: 6,
  [ROAD.service]: 4,
  [ROAD.pedestrian]: 6,
  [ROAD.footway]: 2.5,
  [ROAD.steps]: 2.5,
  [ROAD.tram]: 3,
  [ROAD.rail]: 4.2,
  [ROAD.cycleway]: 2,
  [ROAD.track]: 3
};
const DEFAULT_SPEED: Record<number, number> = {
  [ROAD.motorway]: 100,
  [ROAD.trunk]: 80,
  [ROAD.primary]: 50,
  [ROAD.secondary]: 50,
  [ROAD.tertiary]: 50,
  [ROAD.residential]: 40,
  [ROAD.service]: 20,
  [ROAD.track]: 20
};

function roadOf(w: OsmWay): Road | null {
  const t = w.tags || {};
  let cls: RoadClass | undefined;
  let street = false;
  if (t.highway) cls = HIGHWAY[t.highway];
  else if (t.aeroway === 'runway' || t.aeroway === 'taxiway') cls = t.aeroway === 'runway' ? ROAD.motorway : ROAD.service;
  else if (t.railway) {
    const bridge = !!t.bridge && t.bridge !== 'no';
    if (t.railway === 'tram' || t.railway === 'light_rail' || t.railway === 'funicular') cls = ROAD.tram;
    else if (t.railway === 'rail' || t.railway === 'subway' || t.railway === 'narrow_gauge') cls = ROAD.rail;
    else if (t.railway === 'disused' && bridge) cls = ROAD.rail; // a Ponte Maria Pia
    street = t.railway === 'tram' && t.embedded !== 'no';
  }
  if (cls === undefined) return null;
  if (t.area === 'yes' && t.highway === 'pedestrian') return null; // praça: vai como área
  // num corredor de ônibus, access=no quer dizer "nenhum outro"; designated e permissive também abrem
  const opened = ['bus', 'psv', 'taxi', 'foot', 'bicycle'].some(k => t[k] === 'yes' || t[k] === 'designated' || t[k] === 'permissive') || !!t['access:conditional'] || t.highway === 'busway';
  if (t.access === 'no' && cls <= ROAD.service && t.highway !== 'service' && !opened) return null;
  const tunnel = !!t.tunnel && t.tunnel !== 'no' && t.tunnel !== 'building_passage' && t.tunnel !== 'culvert';
  // o metro corre em túnel fundo: não aparece à superfície e não abre bocas no terreno
  if (tunnel && (cls === ROAD.rail || cls === ROAD.tram) && (t.railway === 'subway' || t.railway === 'light_rail' || (num(t.layer) || 0) <= -2)) return null;
  // garagens e corredores subterrâneos não se veem de fora; as passagens inferiores a pé e de bicicleta sim
  // (bridges.ts só as faz onde passam por baixo de uma via, com as rampas de entrada abertas)
  const footTunnel = tunnel && (cls === ROAD.footway || cls === ROAD.pedestrian || cls === ROAD.steps || cls === ROAD.cycleway) && (num(t.layer) || -1) > -2 && t.indoor !== 'yes' && t.location !== 'underground';
  if (tunnel && cls > ROAD.residential && cls !== ROAD.rail && !footTunnel) return null;
  const lanes = Math.max(1, num(t.lanes) || (cls <= ROAD.primary ? 2 : 1));
  const air = t.aeroway === 'runway' || t.aeroway === 'taxiway';
  let width = num(t.width);
  if (air) width = width > 8 && width < 100 ? width : t.aeroway === 'runway' ? 45 : 23;
  else if (!(width > 1 && width < 40)) width = t.highway === 'busway' ? Math.max(7, (num(t.lanes) || 2) * 3.5) : t.lanes && cls <= ROAD.service ? Math.max(DEFAULT_WIDTH[cls], lanes * 3.2) : DEFAULT_WIDTH[cls];
  const ow = t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout' || t.highway === 'motorway' ? 1 : t.oneway === '-1' ? -1 : 0;
  const pts = w.geometry.map(ll);
  if (pts.length < 2) return null;
  return {
    id: w.id,
    nodes: w.nodes,
    pts,
    cls,
    width,
    lanes,
    oneway: ow,
    bridge: !!t.bridge && t.bridge !== 'no',
    tunnel,
    layer: Math.max(-5, Math.min(5, Math.round(num(t.layer) || 0))),
    name: t.name || '',
    bridgeName: t['bridge:name'] || (t.bridge && t.name && /ponte|viaduto/i.test(t.name) ? t.name : ''),
    marine: parseFloat(t['maxheight:marine'] || t['seamark:bridge:clearance_height'] || t['seamark:bridge:clearance_height_closed'] || '') || 0,
    bus: t.highway === 'busway',
    // a ciclofaixa: de cada lado, ou nos dois; sem lado, à direita nas vias de sentido único e dos dois lados nas outras
    cycleL: t['cycleway:left'] === 'lane' || t['cycleway:both'] === 'lane' || (t.cycleway === 'lane' && ow === 0),
    cycleR: t['cycleway:right'] === 'lane' || t['cycleway:both'] === 'lane' || t.cycleway === 'lane',
    paved: /^(asphalt|concrete|paved)$/.test(t.surface || ''),
    sharedBike: t.bicycle === 'designated' || t.bicycle === 'yes',
    air,
    maxspeed: num(t.maxspeed) || DEFAULT_SPEED[cls] || 30,
    cobble: /sett|cobblestone|unhewn_cobblestone|paving_stones/.test(t.surface || '') || ((cls === ROAD.pedestrian || cls === ROAD.steps) && t.surface !== 'asphalt'),
    stepCount: cls === ROAD.steps ? num(t.step_count) || 0 : undefined,
    mosaic: cls === ROAD.steps && /selar[oó]n/i.test(`${t.name || ''} ${t.alt_name || ''} ${t.official_name || ''}`),
    street,
    rail: t.railway === 'light_rail' ? RAIL.metro : t.railway === 'tram' ? (parseFloat(t.gauge) < 1400 ? RAIL.bonde : RAIL.tram) : t.railway === 'funicular' ? RAIL.funicular : t.railway === 'subway' ? RAIL.subway : cls === ROAD.rail && t.railway !== 'disused' ? RAIL.train : 0
  };
}

/** Junta pedaços de contorno (listas de pontos) em anéis fechados, pelas pontas iguais. */
export function joinRings(parts: P2[][]): Ring[] {
  const same = (a: P2, b: P2) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;
  const rest = parts.filter(p => p.length >= 2).map(p => p.slice());
  const rings: Ring[] = [];
  while (rest.length) {
    let cur = rest.shift()!;
    let grew = true;
    while (!same(cur[0], cur[cur.length - 1]) && grew) {
      grew = false;
      for (let i = 0; i < rest.length; i++) {
        const p = rest[i];
        const end = cur[cur.length - 1];
        if (same(end, p[0])) cur = cur.concat(p.slice(1));
        else if (same(end, p[p.length - 1])) cur = cur.concat(p.slice(0, -1).reverse());
        else if (same(cur[0], p[p.length - 1])) cur = p.concat(cur.slice(1));
        else if (same(cur[0], p[0])) cur = p.slice().reverse().concat(cur.slice(1));
        else continue;
        rest.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (same(cur[0], cur[cur.length - 1])) cur.pop();
    if (cur.length >= 3) rings.push(cur); // anel aberto (cortado na borda do pedido) fecha em linha reta
  }
  return rings;
}

export function ringArea(r: Ring): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2;
}

export function pointInRing(x: number, z: number, r: Ring): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i],
      [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Contorno de um caminho fechado (sem repetir o primeiro ponto). */
function closedRing(w: OsmWay): Ring | null {
  const pts = w.geometry.map(ll);
  if (pts.length < 4 || w.nodes[0] !== w.nodes[w.nodes.length - 1]) return null;
  pts.pop();
  return pts;
}

function polygonsOfRelation(r: OsmRelation): { outer: Ring; holes: Ring[] }[] {
  const outers = joinRings(r.members.filter(m => m.type === 'way' && m.role !== 'inner' && m.geometry).map(m => m.geometry!.map(ll)));
  const inners = joinRings(r.members.filter(m => m.type === 'way' && m.role === 'inner' && m.geometry).map(m => m.geometry!.map(ll)));
  const out = outers.map(o => ({ outer: o, holes: [] as Ring[] }));
  for (const h of inners) {
    const owner = out.find(o => pointInRing(h[0][0], h[0][1], o.outer));
    if (owner) owner.holes.push(h);
  }
  return out;
}

function areaKind(t: Record<string, string>): AreaKind | null {
  if (t.natural === 'water' || t.waterway === 'riverbank' || t.waterway === 'dock') return 'water';
  if (t.leisure === 'park' || t.leisure === 'garden') return 'park';
  if (t.leisure === 'pitch' || t.leisure === 'stadium' || t.leisure === 'playground') return 'pitch';
  if (t.natural === 'wood' || t.landuse === 'forest') return 'forest';
  if (t.natural === 'scrub' || t.natural === 'heath' || t.natural === 'grassland') return 'grass';
  if (t.natural === 'beach' || t.natural === 'sand') return 'sand';
  if (t.natural === 'bare_rock') return 'rock';
  if (t.landuse === 'grass' || t.landuse === 'meadow' || t.landuse === 'recreation_ground' || t.landuse === 'village_green' || t.landuse === 'cemetery' || t.landuse === 'allotments' || t.landuse === 'farmland' || t.landuse === 'orchard' || t.landuse === 'vineyard')
    return 'grass';
  if (t.highway === 'pedestrian' || t.amenity === 'marketplace' || t.place === 'square') return 'plaza';
  // bairros informais (favelas): casas de tijolo e laje
  if (t.landuse === 'residential' && (t.residential === 'informal' || t.residential === 'irregular_settlement' || t.residential === 'favela')) return 'informal';
  if (t.landuse === 'residential' || t.landuse === 'commercial' || t.landuse === 'retail' || t.landuse === 'industrial' || t.landuse === 'railway' || t.amenity === 'parking' || t.landuse === 'construction' || t.landuse === 'port')
    return 'urban';
  return null;
}

export type PoiKind = 'transport' | 'shopping' | 'culture' | 'sport' | 'health' | 'education' | 'park' | 'religion' | 'civic' | 'monument';

/** O tipo de ponto de interesse (ou null): os mesmos critérios de want_poi em pipeline/osm_extract.py. */
export function poiKind(t: Record<string, string>): PoiKind | null {
  if (!t.name) return null;
  // árvores notáveis e ruas marcadas como atração não são pontos no mapa (as pontes ficam)
  if (t.natural === 'tree' || (t.highway && t.bridge !== 'yes' && t.man_made !== 'bridge')) return null;
  const a = t.amenity,
    l = t.leisure,
    tr = t.tourism;
  if (t.railway === 'station' || t.railway === 'halt' || t.public_transport === 'station' || a === 'bus_station' || a === 'ferry_terminal' || t.aeroway === 'aerodrome' || t.aeroway === 'terminal' || t.building === 'train_station') return 'transport';
  if (t.shop === 'mall' || t.shop === 'department_store' || a === 'marketplace') return 'shopping';
  if (l === 'stadium' || a === 'stadium' || t.building === 'stadium' || l === 'sports_centre') return 'sport';
  if (a === 'hospital') return 'health';
  if (a === 'university' || a === 'college') return 'education';
  if (a === 'theatre' || a === 'cinema' || a === 'arts_centre' || tr === 'museum' || tr === 'gallery' || tr === 'attraction' || tr === 'theme_park' || tr === 'aquarium' || tr === 'zoo') return 'culture';
  if (l === 'park' || l === 'water_park' || l === 'nature_reserve' || tr === 'viewpoint' || t.natural === 'peak') return 'park';
  if (a === 'place_of_worship' || t.building === 'cathedral' || t.historic === 'church') return 'religion';
  if (a === 'townhall' || a === 'library' || a === 'courthouse') return 'civic';
  if (t.historic === 'monument' || t.historic === 'castle' || t.historic === 'fort' || t.historic === 'palace' || t.historic === 'building' || t.historic === 'aqueduct' || t.man_made === 'lighthouse') return 'monument';
  return null;
}

export function readOsm(elements: OsmElement[]): OsmData {
  const out: OsmData = { roads: [], buildings: [], areas: [], walls: [], fences: [], pitches: [], marinas: [], trees: [], lamps: [], signals: [], places: [], pois: [], crossings: new Map(), furniture: [], peaks: [], cranes: [], power: [], coastlines: [], waterways: [] };
  const poiAt = (t: Record<string, string>, pts: { lat: number; lon: number }[]) => {
    const k = poiKind(t);
    if (!k || !pts.length) return;
    let lat = 0,
      lon = 0;
    for (const p of pts) (lat += p.lat), (lon += p.lon);
    const [x, z] = project(lon / pts.length, lat / pts.length);
    out.pois.push({ name: t.name, x, z, kind: k });
  };
  for (const e of elements) {
    const t = e.tags || {};
    if (e.type === 'node') poiAt(t, [e as OsmNode]);
    else if (e.type === 'way') poiAt(t, (e as OsmWay).geometry ?? []);
    else poiAt(t, (e as OsmRelation).members.filter(m => m.role === 'outer' || m.role === '').flatMap(m => m.geometry ?? []));
    if (e.type === 'node') {
      const n = e as OsmNode;
      const [x, z] = project(n.lon, n.lat);
      if (t.natural === 'tree') out.trees.push({ x, z, tags: t });
      else if (t.highway === 'street_lamp') out.lamps.push({ x, z, tags: t });
      // chaminés, faróis e tanques marcados num ponto: um cilindro (o diâmetro da tag ou o típico)
      else if (INFRA[t.man_made] && !t.building) {
        const r = (num(t.diameter) || (t.man_made === 'chimney' ? 3 : t.man_made === 'lighthouse' ? 6 : 14)) / 2;
        const ring: Ring = Array.from({ length: 12 }, (_, k) => [x + r * Math.cos((k * Math.PI) / 6), z + r * Math.sin((k * Math.PI) / 6)] as P2);
        out.buildings.push({ id: n.id, outer: ring, holes: [], tags: { ...t, building: t.man_made, height: t.height || String(INFRA[t.man_made]) }, part: false });
      }
      else if (t.man_made === 'crane' && t['crane:type'] !== 'travel_lift') out.cranes.push({ x, z, yaw: 0, h: num(t.height) > 8 && num(t.height) < 120 ? num(t.height) : 35, point: true });
      else if (t.highway === 'traffic_signals') {
        out.signals.push({ x, z, tags: t });
        // os semáforos de peões têm passadeira
        if (t.crossing !== 'no') out.crossings.set(n.id, [x, z]);
      } else if (t.highway === 'crossing' && t.crossing !== 'unmarked' && t.crossing !== 'no') out.crossings.set(n.id, [x, z]);
      else if (t.highway === 'bus_stop') out.furniture.push({ x, z, tags: t, kind: 'bus' });
      else if (t.amenity === 'bench') out.furniture.push({ x, z, tags: t, kind: 'bench' });
      else if (t.amenity === 'waste_basket') out.furniture.push({ x, z, tags: t, kind: 'bin' });
      else if (t.barrier === 'bollard') out.furniture.push({ x, z, tags: t, kind: 'bollard' });
      else if (t.place && t.name) out.places.push({ x, z, tags: t, name: t.name });
      if (t.natural === 'peak' && t.ele && Number.isFinite(parseFloat(t.ele))) out.peaks.push({ x, z, ele: parseFloat(t.ele), name: t.name ?? '' });
      continue;
    }
    if (e.type === 'way') {
      const w = e as OsmWay;
      if (!w.geometry) continue;
      if (t.natural === 'coastline') {
        out.coastlines.push(w.geometry.map(ll));
        continue;
      }
      if (t.waterway && WATERWAY_WIDTH[t.waterway] !== undefined && !t.building) {
        const under = (t.tunnel && t.tunnel !== 'no') || t.covered === 'yes' || t.location === 'underground';
        const wd = num(t.width);
        if (!under && w.geometry.length >= 2) out.waterways.push({ id: w.id, pts: w.geometry.map(ll), width: wd > 0.5 && wd < 200 ? wd : WATERWAY_WIDTH[t.waterway], kind: t.waterway });
        // um curso d'água também pode ser área (fechado, com natural=water): segue para baixo
        if (!t.natural && !t.landuse) continue;
      }
      // tanques, silos, chaminés e faróis desenhados como área sem tag de prédio: viram prédio (redondos, como o
      // contorno), com a altura da tag ou a típica
      if (t.man_made === 'crane' && t['crane:type'] !== 'travel_lift' && !t.building) {
        // a grua desenhada como linha (o carril ou a lança): no meio, com a lança de través
        const g = w.geometry.map(ll);
        let cx = 0,
          cz = 0;
        for (const [x, z] of g) (cx += x), (cz += z);
        const [ax, az] = g[0],
          [bx, bz] = g[g.length - 1];
        out.cranes.push({ x: cx / g.length, z: cz / g.length, yaw: Math.atan2(bx - ax, bz - az) + Math.PI / 2, h: num(t.height) > 8 && num(t.height) < 120 ? num(t.height) : 35 });
        continue;
      }
      if (!t.building && INFRA[t.man_made]) {
        const ring = closedRing(w);
        if (ring) out.buildings.push({ id: w.id, outer: ring, holes: [], tags: { ...t, building: t.man_made, height: t.height || String(INFRA[t.man_made]) }, part: false });
        continue;
      }
      if (t.building || t['building:part']) {
        // building:part=no num prédio (building=yes) quer dizer "não é uma parte": os Arcos da Lapa ficavam de fora
        if (t.building === 'no' || (!t.building && t['building:part'] === 'no')) continue;
        // debaixo do chão (estações de metro, garagens): o telhado ficaria no plano do terreno
        if (t.location === 'underground' || t.building === 'underground' || t.parking === 'underground' || (num(t.layer) < 0 && !t.height && !t['building:levels'])) continue;
        const ring = closedRing(w);
        // tanques, silos e chaminés mapeados como prédio sem altura: a típica (a regra dos andares não serve)
        const tt = INFRA[t.building] && !t.height && !t['building:levels'] ? { ...t, height: String(INFRA[t.building]) } : t;
        if (ring) out.buildings.push({ id: w.id, outer: ring, holes: [], tags: tt, part: !t.building });
        continue;
      }
      // as linhas elétricas aéreas (as enterradas e as submarinas ficam de fora)
      if ((t.power === 'line' || t.power === 'minor_line') && t.location !== 'underground' && t.location !== 'underwater' && w.geometry.length >= 2) {
        const kv = Math.max(0, ...String(t.voltage ?? '').split(/[;,]/).map(v => Number(v) / 1000).filter(v => v > 0 && v < 2000));
        out.power.push({ pts: w.geometry.map(ll), minor: t.power === 'minor_line', kv });
        continue;
      }
      if (t.barrier === 'city_wall' || t.barrier === 'wall') {
        const city = t.barrier === 'city_wall' || t.historic === 'citywalls';
        const h = num(t.height);
        out.walls.push({ id: w.id, pts: w.geometry.map(ll), height: h > 0 ? h : city ? 9 : 1.8, thick: city ? 2.6 : 0.4, kind: city ? 'city' : 'wall' });
        continue;
      }
      // as cercas: rede de arame, gradil de ferro, rail de proteção das estradas, sebe (a que não diz o tipo fica com
      // rede ou gradil, sorteado em fences.ts pela cidade)
      if (t.barrier === 'fence' || t.barrier === 'handrail' || t.barrier === 'guard_rail' || t.barrier === 'hedge') {
        const ft = t.fence_type ?? '';
        const kind: Fence['kind'] =
          t.barrier === 'guard_rail' ? 'guard'
          : t.barrier === 'hedge' || ft === 'hedge' ? 'hedge'
          : t.barrier === 'handrail' || /^(railing|bars|metal_bars|metal|steel|wood|paling|glass)$/.test(ft) ? 'railing'
          : /^(chain_link|wire|chain|barbed_wire|pole|plastic)$/.test(ft) ? 'chain'
          : 'fence';
        const typical = { chain: 2, fence: 1.8, railing: t.barrier === 'handrail' ? 1 : 1.6, guard: 0.8, hedge: 1.3 }[kind];
        const h = num(t.height);
        if (w.geometry.length >= 2) out.fences.push({ id: w.id, pts: w.geometry.map(ll), kind, height: kind === 'guard' ? 0.8 : h > 0.4 && h < 8 ? h : typical });
        continue;
      }
      // os pátios dos aeroportos: chão calçado
      if (t.aeroway === 'apron') {
        const ring = closedRing(w);
        if (ring) out.areas.push({ id: w.id, kind: 'urban', outer: ring, holes: [], name: '' });
        continue;
      }
      if (t.highway || t.railway || t.aeroway === 'runway' || t.aeroway === 'taxiway') {
        const isArea = t.area === 'yes' && (t.highway === 'pedestrian' || t.highway === 'footway');
        if (isArea) {
          const ring = closedRing(w);
          if (ring) out.areas.push({ id: w.id, kind: 'plaza', outer: ring, holes: [], name: t.name || '' });
          continue;
        }
        const r = roadOf(w);
        if (r) out.roads.push(r);
        continue;
      }
      if (t.leisure === 'marina') {
        const ring = closedRing(w);
        if (ring) out.marinas.push(ring);
      }
      const kind = areaKind(t);
      if (kind) {
        const ring = closedRing(w);
        if (ring) out.areas.push({ id: w.id, kind, outer: ring, holes: [], name: t.name || '' });
        if (ring && t.leisure === 'pitch') out.pitches.push({ id: w.id, outer: ring, sport: t.sport || '' });
      }
      continue;
    }
    const r = e as OsmRelation;
    if (t.type !== 'multipolygon' && t.type !== 'building') continue;
    if ((t.building || t['building:part']) && !(t.location === 'underground' || t.building === 'underground' || t.parking === 'underground')) {
      for (const p of polygonsOfRelation(r)) out.buildings.push({ id: r.id, outer: p.outer, holes: p.holes, tags: t, part: !t.building });
      continue;
    }
    const kind = areaKind(t);
    if (kind) for (const p of polygonsOfRelation(r)) out.areas.push({ id: r.id, kind, outer: p.outer, holes: p.holes, name: t.name || '' });
  }
  return out;
}
