/**
 * Prédios: extrusão das plantas do OSM com a altura das tags (height, building:levels, min_height) ou,
 * sem elas, por tipo e zona. Paredes com uv em vãos × andares (o atlas desenha janelas e portas), pátios
 * internos, telhado de quatro águas nas casas retangulares do centro, telhado plano no resto e coruchéu
 * nas torres. Também a Muralha Fernandina e outros muros com tag.
 */
import { project } from '../../src/cidade/data/geo.ts';
import { city } from './city.ts';
import { CELL, FLOOR } from '../../src/cidade/data/atlas.ts';
import type { Terrain } from './terrain.ts';
import type { Building, Ring, Wall, Road, Area, P2 } from './osm.ts';
import { ROAD, DETAIL, quantRing } from '../../src/cidade/data/format.ts';
import { rnd, rgb, tint, centroid } from '../../src/cidade/gen/geom.ts';
import { ringArea, pointInRing } from './osm.ts';
import type { ChunkSet } from './chunks.ts';
import { fenceSize } from './fences.ts';

const num = (v: string | undefined): number => {
  if (!v) return NaN;
  const m = /-?\d+(?:[.,]\d+)?/.exec(v);
  return m ? parseFloat(m[0].replace(',', '.')) : NaN;
};

// zonas históricas (da definição da cidade)
let cores: { c: [number, number]; r: number }[] | null = null;
export const historicWeight = (x: number, z: number): number => {
  cores ??= city().cores.map(k => ({ c: project(k.lon, k.lat), r: k.r }));
  let w = 0;
  for (const { c, r } of cores) w = Math.max(w, 1 - Math.hypot(x - c[0], z - c[1]) / r);
  return Math.max(0, w);
};

interface Style {
  cell: number;
  color: [number, number, number];
  roof: number;
  roofColor: [number, number, number];
  hip: boolean;
  spire: number;
  spireCell: number;
}

function heightOf(b: Building, hw: number, area: number, informal: boolean, x = 0, z = 0): { h: number; minH: number } {
  const t = b.tags;
  let h = num(t.height);
  const lv = num(t['building:levels']),
    rl = num(t['roof:levels']);
  // a altura do OSM conta até ao cimo do telhado; a pirâmide e a cúpula desenham-se por cima das paredes
  const rh = num(t['roof:height']);
  if (h > 0 && rh > 0 && rh < h - 2 && /^(pyramidal|spire|dome|onion)$/.test(t['roof:shape'] || '')) h -= rh;
  if (!(h > 0)) h = lv > 0 ? lv * FLOOR + (rl > 0 ? rl * 2.5 : 1) : NaN;
  if (!(h > 0) && informal && (t.building === 'yes' || t.building === 'house' || t.building === 'residential' || !t.building)) {
    // casas das favelas: de 1 a 4 lajes, com o último andar às vezes por acabar
    const [f0, f1] = city().informalFloors ?? [2, 4];
    h = (f0 + Math.floor(rnd(b.id, 5) * (f1 - f0 + 1))) * FLOOR * 0.92 + 0.4;
  }
  if (!(h > 0) && (t.building === 'yes' || !t.building) && city().guessFloors) h = city().guessFloors!(area, rnd(b.id, 4), x, z) * FLOOR + 1;
  if (!(h > 0)) {
    const kind = t.building || t['building:part'] || 'yes';
    const floors =
      kind === 'house' || kind === 'detached' || kind === 'semidetached_house' || kind === 'terrace'
        ? 2 + (rnd(b.id, 1) < 0.4 ? 1 : 0)
        : kind === 'apartments' || kind === 'residential'
          ? hw > 0.3
            ? 4 + Math.floor(rnd(b.id, 2) * 2)
            : 5 + Math.floor(rnd(b.id, 2) * 4)
          : kind === 'commercial' || kind === 'office'
            ? hw > 0.3
              ? 4
              : 6 + Math.floor(rnd(b.id, 3) * 4)
            : kind === 'retail'
              ? 2
              : kind === 'hotel'
                ? 6
                : kind === 'hospital' || kind === 'university'
                  ? 5
                  : kind === 'school' || kind === 'public' || kind === 'civic'
                    ? 3
                    : kind === 'garage' || kind === 'garages' || kind === 'shed' || kind === 'hut' || kind === 'kiosk' || kind === 'carport'
                      ? 1
                      : kind === 'industrial' || kind === 'warehouse' || kind === 'train_station'
                        ? 3
                        : kind === 'church' || kind === 'chapel'
                          ? 5
                          : kind === 'cathedral'
                            ? 8
                            : kind === 'roof'
                              ? 1.2
                              : hw > 0.3
                                ? 3 + Math.floor(rnd(b.id, 4) * 3)
                                : area < 80
                                  ? 2
                                  : 3 + Math.floor(rnd(b.id, 4) * 3);
    h = floors * FLOOR + 1;
  }
  let minH = num(t.min_height);
  if (!(minH > 0)) {
    const ml = num(t['building:min_level']);
    minH = ml > 0 ? ml * FLOOR : 0;
  }
  // as coberturas (bombas de gasolina, portagens, cais de autocarros, garagens abertas): uma laje no alto, sobre
  // pilares (eram uma caixa cheia do chão, e os carros atravessavam-na)
  if (isCanopy(t) && !(minH > 0)) {
    h = Math.max(h, 4.5);
    return { h, minH: h - 0.6 };
  }
  return { h: Math.min(200, Math.max(2.5, h)), minH: Math.max(0, Math.min(minH, h - 1)) };
}

/** Cobertura sem paredes (building=roof, carport, canopy). */
export const isCanopy = (t: Record<string, string>): boolean => t.building === 'roof' || t.building === 'carport' || t.building === 'canopy' || t['building:part'] === 'roof';

/** A telha conforme a idade: nova (laranja vivo), antiga (mais escura), acastanhada, desbotada (acinzentada, o
 * verde e o azul a subir), muito velha (quase castanho-escura) e com musgo (esverdeada); cada uma com o brilho a
 * variar. Vista de cima, a cidade era um laranja só (pares aéreos da Fase 6); nas fotos a telha velha domina. */
const TILE_AGE: [number, number, number][] = [
  [1.04, 0.99, 0.95],
  [0.98, 0.95, 0.92],
  [0.86, 0.8, 0.76],
  [0.92, 0.84, 0.78],
  [0.9, 0.95, 1.0],
  [0.95, 1.04, 1.12],
  [0.76, 0.72, 0.7],
  [0.84, 0.88, 0.8],
  [0.88, 0.9, 0.94]
];
const tileAge = (id: number): [number, number, number] => {
  const v = TILE_AGE[Math.floor(rnd(id, 18) * TILE_AGE.length)];
  const k = 0.9 + rnd(id, 14) * 0.16;
  return v.map(c => Math.max(0, Math.min(255, Math.round(255 * c * k)))) as [number, number, number];
};

/** As lajes das casas das favelas vistas de cima: betão cru, betão escuro e manchado, tijolo à vista, reboco claro e
 * betão com limo (eram todas do mesmo cinzento: pares aéreos da Rocinha e do Jacarezinho). */
// (o tijolo mais baço e só numa das sete: vistas de cima as favelas são cinzentas, quase sem cor de telha nos ortofotos)
const FAVELA_SLAB = [0xc4c0b8, 0x96938c, 0xa8927f, 0xe0dcd2, 0xa4a690, 0xaaa59c, 0xb3aea5];

/** As cores da pastilha dos prédios dos anos 50 a 70: bege, azul, verde, castanho, salmão, branco, cinzento. */
const PASTILHA = [0xd0b88e, 0x7f9fc0, 0x8fb89a, 0x9c7a5c, 0xc0785a, 0xe0d8c8, 0x9aa4ac, 0xd8b860, 0x8a9aa8, 0xb89a78, 0x6f8fa0, 0xc8a070];

function styleOf(b: Building, hw: number, h: number, area: number, informal: boolean, x: number, z: number): Style {
  const t = b.tags;
  const kind = t.building || t['building:part'] || 'yes';
  const name = t.name || '';
  const mat = (t['building:material'] || t['building:facade:material'] || '').toLowerCase();
  const r = rnd(b.id, 7);
  let cell: number;
  if (/stone|granite|masonry/.test(mat) || /church|cathedral|chapel|monastery|basilica|palace|castle/.test(kind) || t.historic) cell = CELL.granito;
  else if (/glass/.test(mat)) cell = CELL.vidro;
  else if (kind === 'stadium' || kind === 'grandstand') cell = CELL.betao;
  else if (/metal|steel|brick/.test(mat) || kind === 'industrial' || kind === 'warehouse' || kind === 'garage' || kind === 'garages' || kind === 'shed') cell = CELL.industrial;
  else cell = city().facade(r, hw, h, { kind, area, informal, x, z });
  let spire = 0,
    spireCell: number = CELL.ardosia;
  let lmColor: number | undefined;
  for (const lm of city().landmarks)
    if (lm.re.test(name) && !lm.skip?.test(kind)) {
      cell = lm.cell;
      lmColor = lm.color;
      if (lm.spire) (spire = lm.spire), (spireCell = lm.spireCell ?? CELL.ardosia);
      break;
    }
  if (!spire && (t['roof:shape'] === 'pyramidal' || t['roof:shape'] === 'spire') && area < 400) {
    const rh = num(t['roof:height']);
    spire = rh > 0.5 && rh < 40 ? rh : Math.min(14, Math.sqrt(area) * 1.2);
  }
  // cúpula (semiesfera) e bolbo: a altura negativa marca a cúpula (o jogo desenha-a redonda, não em cone); a altura
  // é o raio da planta (a da tag roof:height se houver), um pouco mais no bolbo
  if (!spire && (t['roof:shape'] === 'dome' || t['roof:shape'] === 'onion') && area < 2500) {
    const rh = parseFloat(t['roof:height'] || '');
    spire = -(rh > 0.5 && rh < 60 ? rh : Math.sqrt(area / Math.PI) * (t['roof:shape'] === 'onion' ? 1.3 : 1));
  }
  let color: [number, number, number];
  const colour = t['building:colour'];
  if (colour && /^#?[0-9a-f]{6}$/i.test(colour)) color = rgb(parseInt(colour.replace('#', ''), 16));
  else if (lmColor !== undefined) color = tint(lmColor, 0.97 + rnd(b.id, 9) * 0.06);
  else if (cell === CELL.reboco || cell === CELL.tijolo) color = tint(city().palette[Math.floor(rnd(b.id, 9) * city().palette.length)], 0.92 + rnd(b.id, 10) * 0.12);
  else if (cell === CELL.pastilha) color = tint(PASTILHA[Math.floor(rnd(b.id, 9) * PASTILHA.length)], 0.9 + rnd(b.id, 10) * 0.15);
  else if (cell === CELL.granito) color = tint(0xffffff, 0.82 + rnd(b.id, 11) * 0.2);
  else if (cell === CELL.vidro) color = tint(0xc8dcec, 0.9 + rnd(b.id, 12) * 0.15);
  else color = tint(0xffffff, 0.86 + rnd(b.id, 13) * 0.16);
  const shape = t['roof:shape'];
  const flatTag = shape === 'flat';
  const tileShare = city().tileRoofs;
  // os pavilhões e armazéns grandes (mais de 1500 m² de planta) não levam telha, a não ser que o OSM a diga ou estejam no
  // centro histórico (as caves de Gaia, de telha, em naves paralelas): vistos
  // de cima eram manchas vermelhas onde as fotos têm coberturas claras (VCI, Dragão)
  const tileRoof = !informal && !flatTag && (area < 1500 || shape === 'gabled' || shape === 'hipped' || hw > 0.3) && (tileShare === undefined || shape === 'gabled' || shape === 'hipped' || rnd(b.id, 16) < tileShare) && (shape === 'gabled' || shape === 'hipped' || (hw > 0.1 && h < 26) || (cell === CELL.reboco && h < 20));
  // os prédios altos do centro histórico com telhado de ardósia (os da Avenida dos Aliados e de Sá da Bandeira)
  const slate = !informal && !flatTag && hw > 0.5 && h >= 15 && area < 2500 && (cell === CELL.granito || cell === CELL.reboco) && rnd(b.id, 20) < (city().slateRoofs ?? 0);
  // casas baixas: telhado de fibrocimento ondulado em parte das que não têm telha
  const fibro = !tileRoof && !informal && !flatTag && h < 9 && area < 250 && (cell === CELL.reboco || cell === CELL.azulejo) && rnd(b.id, 17) < (city().fibroRoofs ?? 0);
  return {
    cell,
    color,
    roof: slate ? CELL.ardosia : tileRoof ? CELL.telha : fibro ? CELL.fibro : CELL.terraco,
    roofColor: slate ? tint(0xffffff, 0.85 + rnd(b.id, 15) * 0.2) : tileRoof ? tileAge(b.id) : informal ? tint(FAVELA_SLAB[Math.floor(rnd(b.id, 19) * FAVELA_SLAB.length)], 0.9 + rnd(b.id, 15) * 0.15) : tint(0xffffff, 0.85 + rnd(b.id, 15) * 0.2),
    hip: ((tileRoof || fibro) && area < 900) || slate,
    spire,
    spireCell
  };
}

/** Deixa o contorno externo no sentido positivo e os pátios no negativo (a normal da parede sai certa). */
/** O parâmetro (0 a 1) em p-q onde o segmento p-q corta a-b, ou null. */
function segX(p: P2, q: P2, a: P2, b: P2): number | null {
  const d1x = q[0] - p[0],
    d1z = q[1] - p[1],
    d2x = b[0] - a[0],
    d2z = b[1] - a[1];
  const den = d1x * d2z - d1z * d2x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((a[0] - p[0]) * d2z - (a[1] - p[1]) * d2x) / den,
    u = ((a[0] - p[0]) * d1z - (a[1] - p[1]) * d1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/** O contorno cortado pelo semiplano f(v) ≥ 0 (Sutherland-Hodgman). */
function clipHalf(ring: P2[], f: (v: P2) => number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length];
    const fa = f(a),
      fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function orient(r: Ring, positive: boolean): Ring {
  return ringArea(r) > 0 === positive ? r : r.slice().reverse();
}

/** Tira pontos quase repetidos e quase alinhados (plantas do OSM têm muitos). */
function simplify(r: Ring): Ring {
  const out: Ring = [];
  for (const p of r) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.25) out.push(p);
  }
  if (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.25) out.pop();
  return out;
}


export function buildBuildings(list: Building[], walls: Wall[], terrain: Terrain, chunks: ChunkSet, roads: Road[] = [], areas: Area[] = []): number {
  // os bairros informais (favelas), numa grelha de 100 m para achar depressa
  const IG = 100;
  const informalGrid = new Map<string, Area[]>();
  for (const a of areas) {
    if (a.kind !== 'informal') continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of a.outer) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    for (let gx = Math.floor(x0 / IG); gx <= Math.floor(x1 / IG); gx++)
      for (let gz = Math.floor(z0 / IG); gz <= Math.floor(z1 / IG); gz++) {
        const k = `${gx},${gz}`;
        if (!informalGrid.has(k)) informalGrid.set(k, []);
        informalGrid.get(k)!.push(a);
      }
  }
  // as praias: na areia só há quiosques e postos de salvamento
  const sandGrid = new Map<string, Area[]>();
  for (const a of areas) {
    if (a.kind !== 'sand') continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of a.outer) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    for (let gx = Math.floor(x0 / IG); gx <= Math.floor(x1 / IG); gx++)
      for (let gz = Math.floor(z0 / IG); gz <= Math.floor(z1 / IG); gz++) {
        const k = `${gx},${gz}`;
        if (!sandGrid.has(k)) sandGrid.set(k, []);
        sandGrid.get(k)!.push(a);
      }
  }
  const onSand = (x: number, z: number): boolean => (sandGrid.get(`${Math.floor(x / IG)},${Math.floor(z / IG)}`) ?? []).some(a => pointInRing(x, z, a.outer) && !a.holes.some(h => pointInRing(x, z, h)));
  const zones = (city().informalZones ?? []).map(zn => ({ c: project(zn.lon, zn.lat), r: zn.r }));
  // as áreas com regra própria (condomínios): os polígonos do OSM com o nome
  const ruled = (city().zones ?? []).flatMap(zr => areas.filter(a => zr.area.test(a.name)).map(a => ({ rule: zr, a })));
  const ruleAt = (x: number, z: number) => ruled.find(({ a }) => pointInRing(x, z, a.outer))?.rule;
  const hasOfficial = areas.some(a => a.official);
  const inOfficial = (x: number, z: number): boolean =>
    hasOfficial && (informalGrid.get(`${Math.floor(x / IG)},${Math.floor(z / IG)}`) ?? []).some(a => a.official && pointInRing(x, z, a.outer) && !a.holes.some(h => pointInRing(x, z, h)));
  const inArea = (x: number, z: number): boolean =>
    (informalGrid.get(`${Math.floor(x / IG)},${Math.floor(z / IG)}`) ?? []).some(a => pointInRing(x, z, a.outer) && !a.holes.some(h => pointInRing(x, z, h)));
  const inZone = (x: number, z: number, area: number): boolean => area < 220 && zones.some(zn => Math.hypot(x - zn.c[0], z - zn.c[1]) < zn.r);
  // as favelas que o OSM não marca: casas pequenas, juntas e na encosta
  const auto = city().informalAuto;
  const NG = 20;
  const small = new Map<string, [number, number][]>();
  if (auto)
    for (const b of list) {
      if (b.part || Math.abs(ringArea(b.outer)) > auto.maxArea) continue;
      const [x, z] = centroid(b.outer);
      const k = `${Math.floor(x / NG)},${Math.floor(z / NG)}`;
      if (!small.has(k)) small.set(k, []);
      small.get(k)!.push([x, z]);
    }
  const autoInformal = (x: number, z: number, area: number): boolean => {
    if (!auto || area > auto.maxArea) return false;
    const slope = Math.hypot(terrain.at(x + 6, z) - terrain.at(x - 6, z), terrain.at(x, z + 6) - terrain.at(x, z - 6)) / 12;
    const flat = slope < auto.minSlope;
    if (flat && !auto.flatNeighbours) return false;
    let n = 0;
    const gx = Math.floor(x / NG),
      gz = Math.floor(z / NG);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const [px, pz] of small.get(`${gx + dx},${gz + dz}`) ?? []) if (Math.hypot(px - x, pz - z) < 20) n++;
    return n - 1 >= (flat ? auto.flatNeighbours! : auto.minNeighbours);
  };
  // grelha das vias (para saber que paredes dão para a rua)
  const RG = 25;
  const roadGrid = new Map<string, [number, number, number, number, number, number][]>();
  for (const r of roads) {
    if (r.cls > ROAD.pedestrian || r.tunnel || r.cls === ROAD.rail) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i],
        [bx, bz] = r.pts[i + 1];
      for (let gx = Math.floor(Math.min(ax, bx) / RG); gx <= Math.floor(Math.max(ax, bx) / RG); gx++)
        for (let gz = Math.floor(Math.min(az, bz) / RG); gz <= Math.floor(Math.max(az, bz) / RG); gz++) {
          const k = `${gx},${gz}`;
          if (!roadGrid.has(k)) roadGrid.set(k, []);
          roadGrid.get(k)!.push([ax, az, bx, bz, r.width / 2, r.cls]);
        }
    }
  }
  // perto de uma via principal (primária, secundária ou terciária: as ruas de comércio)
  const nearMain = (x: number, z: number, extra: number): boolean => {
    for (const s of roadGrid.get(`${Math.floor(x / RG)},${Math.floor(z / RG)}`) ?? []) {
      if (s[5] < ROAD.primary || s[5] > ROAD.tertiary) continue;
      const vx = s[2] - s[0],
        vz = s[3] - s[1];
      const l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - s[0]) * vx + (z - s[1]) * vz) / l2));
      if (Math.hypot(s[0] + vx * t - x, s[1] + vz * t - z) < s[4] + extra) return true;
    }
    return false;
  };
  const nearRoad = (x: number, z: number, extra: number): boolean => {
    for (const s of roadGrid.get(`${Math.floor(x / RG)},${Math.floor(z / RG)}`) ?? []) {
      const vx = s[2] - s[0],
        vz = s[3] - s[1];
      const l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - s[0]) * vx + (z - s[1]) * vz) / l2));
      if (Math.hypot(s[0] + vx * t - x, s[1] + vz * t - z) < s[4] + extra) return true;
    }
    return false;
  };
  // os prédios numa grelha (os muros da frente não podem atravessar outro prédio)
  const solidGrid = new Map<string, Ring[]>();
  for (const b of list) {
    if (b.part) continue;
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of b.outer) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    for (let gx = Math.floor(x0 / RG); gx <= Math.floor(x1 / RG); gx++)
      for (let gz = Math.floor(z0 / RG); gz <= Math.floor(z1 / RG); gz++) {
        const k = `${gx},${gz}`;
        if (!solidGrid.has(k)) solidGrid.set(k, []);
        solidGrid.get(k)!.push(b.outer);
      }
  }
  const inSolid = (x: number, z: number) => (solidGrid.get(`${Math.floor(x / RG)},${Math.floor(z / RG)}`) ?? []).some(r => pointInRing(x, z, r));
  // partes de prédio (building:part) substituem o contorno onde existem
  const parts = list.filter(b => b.part);
  const covered = new Set<Building>();
  // cada parte fica a saber de que prédio é (para herdar o estilo dos marcos: as alas da estação, etc.)
  const parent = new Map<Building, Building>();
  // (as partes numa grelha de 50 m pelo centro: cada prédio só olha para as que caem na sua caixa)
  const PG = 50;
  const partGrid = new Map<string, { p: Building; c: [number, number]; a: number }[]>();
  for (const p of parts) {
    const c = centroid(p.outer);
    const k = `${Math.floor(c[0] / PG)},${Math.floor(c[1] / PG)}`;
    if (!partGrid.has(k)) partGrid.set(k, []);
    partGrid.get(k)!.push({ p, c, a: Math.abs(ringArea(p.outer)) });
  }
  for (const b of list) {
    if (b.part) continue;
    const area = Math.abs(ringArea(b.outer));
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of b.outer) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    const near: { p: Building; c: [number, number]; a: number }[] = [];
    for (let gx = Math.floor(x0 / PG); gx <= Math.floor(x1 / PG); gx++) for (let gz = Math.floor(z0 / PG); gz <= Math.floor(z1 / PG); gz++) near.push(...(partGrid.get(`${gx},${gz}`) ?? []));
    // o contorno só dá lugar às partes se elas o cobrirem quase todo (há prédios com uma ou duas partes
    // mapeadas, como as torres de um estádio: sem isto o prédio desaparecia)
    let partArea = 0;
    const seenP = new Set<Building>();
    for (const { p, c, a } of near) {
      if (seenP.has(p) || !pointInRing(c[0], c[1], b.outer) || a >= area * 1.01) continue;
      seenP.add(p);
      // as projeções do IPP (os andares recuados por cima) não substituem o prédio: sem ele ficavam a flutuar
      if (p.tags.source !== 'ipp') partArea += a;
      const cur = parent.get(p);
      if (!cur || Math.abs(ringArea(cur.outer)) > area) parent.set(p, b);
    }
    if (partArea >= area * 0.5) covered.add(b);
  }
  // os marcos de forma própria (o tronco de cone da Catedral do Rio, o poliedro da Casa da Música) desenham-se pelo
  // contorno: as partes do OSM abaixo do topo (as 200 lajes inclinadas do cone, que o jogo fazia em degraus) ficam
  // de fora; as de cima (a cruz de vidro no topo da Catedral) ficam
  // as bancadas (building=grandstand): a frente é o lado virado para as outras bancadas à volta (o relvado de um
  // estádio, a Passarela do Sambódromo)
  const stands = list.filter(b => b.tags.building === 'grandstand').map(b => centroid(b.outer));
  const standFront = (outer: Ring, cx: number, cz: number): number => {
    let tx = 0,
      tz = 0,
      n = 0;
    for (const [x, z] of stands) {
      const d = Math.hypot(x - cx, z - cz);
      if (d > 5 && d < 300) (tx += x), (tz += z), n++;
    }
    if (!n) return -1;
    (tx /= n), (tz /= n);
    let longest = 0;
    for (let i = 0; i < outer.length; i++) longest = Math.max(longest, Math.hypot(outer[(i + 1) % outer.length][0] - outer[i][0], outer[(i + 1) % outer.length][1] - outer[i][1]));
    let best = -1,
      bestDot = 0.3;
    for (let i = 0; i < outer.length; i++) {
      const [ax, az] = outer[i],
        [bx, bz] = outer[(i + 1) % outer.length];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < longest * 0.3) continue;
      // a normal de fora do lado (o contorno está no sentido positivo)
      const nx = (bz - az) / len,
        nz = -(bx - ax) / len;
      const vx = tx - (ax + bx) / 2,
        vz = tz - (az + bz) / 2;
      const dot = (nx * vx + nz * vz) / (Math.hypot(vx, vz) || 1);
      if (dot > bestDot) (bestDot = dot), (best = i);
    }
    return best;
  };
  const grounds = new Map<Building, { gmin: number; gmax: number; base: number }>();
  const groundOf = (b: Building) => {
    let g = grounds.get(b);
    if (!g) {
      let gmin = Infinity,
        gmax = -Infinity;
      for (const [x, z] of b.outer) {
        const t = terrain.at(x, z);
        gmin = Math.min(gmin, t);
        gmax = Math.max(gmax, t);
      }
      const [cx, cz] = centroid(b.outer);
      const t0 = terrain.at(cx, cz);
      gmin = Math.min(gmin, t0);
      gmax = Math.max(gmax, t0);
      // o chão do prédio: a meio da encosta (até 6 m acima do canto mais baixo; por baixo, o embasamento de pedra)
      grounds.set(b, (g = { gmin, gmax, base: gmin + Math.min(gmax - gmin, 12) * 0.5 }));
    }
    return g;
  };
  const landmarkOf = (b: Building, name: string) => city().landmarks.find(l => l.re.test(name) && !l.skip?.test(b.tags.building || b.tags['building:part'] || 'yes'));
  const skipPart = new Set<Building>();
  for (const b of list) {
    if (b.part) continue;
    const lmB = landmarkOf(b, b.tags.name || '');
    if (!lmB?.taper && !lmB?.facet) continue;
    covered.delete(b);
    const hb = num(b.tags.height) || 0;
    for (const [p, par] of parent) if (par === b && !(num(p.tags.min_height) >= hb - 0.5)) skipPart.add(p);
  }
  // as passagens por baixo dos prédios: uma via em terra (de carro ou pedonal) que atravessa o contorno de um lado ao
  // outro passa num vão de 4,5 m de altura; a parte do prédio por cima dela fica no ar (num prédio de um piso, sai).
  // Antes o prédio era sólido do chão ao telhado e a rua acabava contra a parede (no Porto, 4,7 km de ruas com um
  // prédio em cima do eixo: as passagens para as ilhas, as ruas por baixo de prédios)
  const parents = new Set(parent.values());
  const passGrid = new Map<string, Road[]>();
  const RGP = 50;
  for (const r of roads) {
    if (r.tunnel || r.bridge || r.pts.length < 2) continue;
    const seen = new Set<string>();
    for (const [x, z] of r.pts) {
      const k = `${Math.floor(x / RGP)},${Math.floor(z / RGP)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      if (!passGrid.has(k)) passGrid.set(k, []);
      passGrid.get(k)!.push(r);
    }
  }
  // (os troços longos também caem nas células do meio)
  for (const r of roads) {
    if (r.tunnel || r.bridge) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i],
        [bx, bz] = r.pts[i + 1];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (RGP / 2));
      for (let k = 1; k < n; k++) {
        const key = `${Math.floor((ax + ((bx - ax) * k) / n) / RGP)},${Math.floor((az + ((bz - az) * k) / n) / RGP)}`;
        const l = passGrid.get(key) ?? [];
        if (!l.includes(r)) passGrid.set(key, [...l, r]);
      }
    }
  }
  const roadsNear = (x0: number, z0: number, x1: number, z1: number): Road[] => {
    const out = new Set<Road>();
    for (let gx = Math.floor(x0 / RGP); gx <= Math.floor(x1 / RGP); gx++) for (let gz = Math.floor(z0 / RGP); gz <= Math.floor(z1 / RGP); gz++) for (const r of passGrid.get(`${gx},${gz}`) ?? []) out.add(r);
    return [...out];
  };
  const work: Building[] = [];
  let passages = 0;
  for (const b of list) {
    if (b.part || covered.has(b) || b.holes.length || parents.has(b) || isCanopy(b.tags) || landmarkOf(b, b.tags.name || '')) {
      work.push(b);
      continue;
    }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of b.outer) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    let cut: { p: P2; u: P2; hw: number } | null = null;
    for (const r of roadsNear(x0, z0, x1, z1)) {
      if (r.cls > ROAD.pedestrian) continue;
      // os pontos onde a via corta o contorno, pela distância ao longo dela
      const xs: { s: number; p: P2 }[] = [];
      let acc = 0;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const a = r.pts[i],
          c = r.pts[i + 1];
        const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        for (let k = 0; k < b.outer.length; k++) {
          const e0 = b.outer[k],
            e1 = b.outer[(k + 1) % b.outer.length];
          const x = segX(a, c, e0, e1);
          if (x !== null) xs.push({ s: acc + L * x, p: [a[0] + (c[0] - a[0]) * x, a[1] + (c[1] - a[1]) * x] });
        }
        acc += L;
      }
      if (xs.length < 2) continue;
      xs.sort((m, n) => m.s - n.s);
      const p = xs[0].p,
        q = xs[xs.length - 1].p;
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L < 2) continue;
      cut = { p, u: [(q[0] - p[0]) / L, (q[1] - p[1]) / L], hw: Math.max(1.6, r.width / 2 + 0.4) };
      break;
    }
    if (!cut) {
      work.push(b);
      continue;
    }
    const { p, u, hw } = cut;
    const side = (v: P2) => -(v[0] - p[0]) * u[1] + (v[1] - p[1]) * u[0];
    const left = clipHalf(b.outer, v => -side(v) - hw),
      right = clipHalf(b.outer, v => side(v) - hw),
      mid = clipHalf(clipHalf(b.outer, v => side(v) + hw), v => hw - side(v));
    const lv = num(b.tags['building:levels']),
      ht = num(b.tags.height);
    // (as casas pequenas, as das favelas: o beco passa entre as duas metades, sem uma laje no ar por cima dele)
    const low = (ht > 0 && ht < 7) || (lv > 0 && lv < 2) || Math.abs(ringArea(b.outer)) < 200 || /^(garage|garages|shed|hut|kiosk|roof)$/.test(b.tags.building ?? '');
    const g = groundOf(b);
    for (const [ring, air] of [
      [left, false],
      [right, false],
      [mid, true]
    ] as [P2[], boolean][]) {
      if (ring.length < 3 || Math.abs(ringArea(ring)) < 6 || (air && low)) continue;
      const piece: Building = { ...b, outer: ring, tags: air ? { ...b.tags, min_height: '4.5' } : b.tags };
      grounds.set(piece, g);
      work.push(piece);
    }
    passages++;
  }
  if (passages) console.log(`  passagens por baixo de prédios: ${passages}`);
  let made = 0;
  // os prédios primeiro e as partes depois: a parte por cima de um prédio que subiu (o telhado acima do terreno à
  // volta, mais abaixo) sobe o mesmo
  const raised = new Map<Building, number>(),
    tops = new Map<Building, number>();
  for (const b of [...work.filter(b => !b.part), ...work.filter(b => b.part)]) {
    if (covered.has(b) || skipPart.has(b)) continue;
    const raw = orient(simplify(b.outer), true);
    if (raw.length < 3 || Math.abs(ringArea(raw)) < 4) continue;
    const parts = chunks.at(...centroid(raw));
    if (!parts) continue;
    // o contorno quantizado como fica no bloco (o jogo monta o prédio com este)
    const outer = quantRing(raw, parts.cx, parts.cz);
    const area = Math.abs(ringArea(outer));
    const holes = b.holes.map(h => quantRing(orient(simplify(h), false), parts.cx, parts.cz)).filter(h => h.length >= 3);
    const [cx, cz] = centroid(outer);
    // na areia da praia: o que é pequeno vira quiosque (um andar); o resto, sem nome, não existe (em Copacabana e
    // Ipanema havia casas de telhado laranja e um prédio em U na faixa de areia)
    if (!b.tags.name && !b.tags.amenity && onSand(cx, cz)) {
      if (area > 120) continue;
      b.tags = { ...b.tags, building: 'kiosk' };
      delete b.tags.height;
      delete b.tags['building:levels'];
    }
    const hw = historicWeight(cx, cz);
    const lmName = b.tags.name || (b.part ? parent.get(b)?.tags.name : '') || '';
    const lm0 = landmarkOf(b, lmName);
    // os torreões dos marcos sobem mais
    const lm = lm0 && lm0.mansard && /torre[ãa]o/i.test(b.tags.name || '') ? { ...lm0, minH: (lm0.minH ?? 0) + 4, mansard: lm0.mansard + 2.5 } : lm0;
    // os limites oficiais das favelas e a marca da base do IPP (o Tipo "..._FAVELA") são dados e valem antes das
    // regras; onde há os limites oficiais e a base do IPP (o município do Rio: o prédio tem a marca), as regras de
    // adivinhar (zonas, casas pequenas juntas na encosta) não se usam; fora dele (Niterói, São Gonçalo, a Baixada)
    // continuam
    const guess = () => inArea(cx, cz) || (!b.tags.name && (inZone(cx, cz, area) || autoInformal(cx, cz, area)));
    const informal = hasOfficial
      ? inOfficial(cx, cz) || (b.tags['ipp:favela'] === undefined && guess())
      : b.tags['ipp:favela'] === 'yes' || (b.tags['ipp:favela'] !== 'no' && guess());
    // a parte de um prédio assenta no chão dele (na encosta, com o chão da própria planta, a parte de cima ficava a
    // flutuar acima do telhado do prédio)
    const ground = groundOf(b.part ? (parent.get(b) ?? b) : b);
    const gmin = ground.gmin,
      gmax = Math.max(ground.gmax, ...outer.map(([x, z]) => terrain.at(x, z)));
    // o "chão" do prédio (rua de baixo + meia rampa); a cobertura fica por cima do canto mais alto (os pilares descem)
    const base = isCanopy(b.tags) && !(num(b.tags.min_height) > 0) ? gmax : ground.base;
    const hm = heightOf(b, hw, area, informal, cx, cz);
    // a altura explícita do OSM vale por cima do mínimo e do máximo do marco: as partes dos marcos mapeados em 3D (a
    // torre dos Clérigos por andares, 40, 50, 60 e 75 m) herdam o nome do prédio, e o mínimo da torre (66 m) fazia de
    // todas elas, da igreja inteira, uma caixa de 66 m
    const ownH = num(b.tags.height) > 0 && !b.tags['height:source'];
    let h = ownH ? hm.h : Math.min(Math.max(hm.h, lm?.minH ?? 0), lm?.maxH ?? Infinity);
    // a altura medida pelo Lidar (heights.ts): o topo na cota do telhado medida, com pelo menos 2 m de parede acima
    // do canto mais alto do terreno
    const roof = num(b.tags['lidar:roof']);
    if (roof > 0 && !lm && b.tags['height:source'] === 'lidar') h = Math.max(roof - base, gmax + 2 - base, 2.2);
    // nenhum telhado abaixo do terreno à volta: pelo menos 2 m de parede acima do canto mais alto (os prédios no chão)
    if (!(hm.minH > 0) && !(lm && (lm.bowl || lm.taper || lm.facet))) {
      const h0 = h;
      h = Math.max(h, gmax + 2 - base);
      if (h > h0) raised.set(b, h - h0);
    }
    let minH = hm.minH;
    const up = b.part && minH > 0 ? raised.get(parent.get(b)!) ?? 0 : 0;
    if (up > 0) (h += up), (minH += up);
    const rule = !lm && !b.tags.height && !b.tags['building:levels'] ? ruleAt(cx, cz) : undefined;
    const ruleBlock = rule && area >= rule.minArea && area <= (rule.maxArea ?? Infinity);
    if (rule) h = ruleBlock ? rule.floors * FLOOR + 1 : area > (rule.maxArea ?? Infinity) ? 2 * FLOOR + 1 : FLOOR + 0.6;
    const st = styleOf(b, hw, h, area, informal, cx, cz);
    if (lm) st.cell = lm.cell;
    if (rule) st.cell = ruleBlock ? rule.cell : CELL.reboco;
    // a cobertura é uma laje lisa de betão (sem telha nem águas); as grandes (600 a 8000 m²: as palas das partidas, as
    // gares) de vidro sobre a estrutura branca (o par do aeroporto do Porto: "a cobertura é uma laje lisa"); as enormes
    // (a cobertura do terminal) de chapa clara: de vidro pareciam um campo de painéis solares
    if (isCanopy(b.tags) && !lm) {
      const big = area >= 600;
      const glass = big && area <= 8000;
      st.roof = glass ? CELL.vidro : CELL.terraco;
      st.hip = false;
      st.cell = CELL.betao;
      st.color = big ? tint(0xf2f2ee, 1) : st.color;
      st.roofColor = glass ? [205, 220, 228] : big ? tint(0xffffff, 1.0) : tint(0xffffff, 0.9);
    }
    // as projeções do IPP numa igreja com a planta redonda ou octogonal (o tambor da cúpula, o alto das torres da
    // Candelária) levam cúpula: a base do IPP só tem a planta e a altura do topo
    const par = b.part ? parent.get(b) : undefined;
    const religious = !!par && (/church|cathedral|chapel|basilica/.test(par.tags.building || '') || par.tags.amenity === 'place_of_worship');
    if (b.tags.source === 'ipp' && religious && !st.spire) {
      let per = 0;
      for (let i = 0; i < outer.length; i++) per += Math.hypot(outer[(i + 1) % outer.length][0] - outer[i][0], outer[(i + 1) % outer.length][1] - outer[i][1]);
      if ((4 * Math.PI * area) / (per * per) >= 0.7 && area < 900) {
        const r = Math.sqrt(area / Math.PI);
        h = Math.max(2.5, h - r * 0.8);
        st.spire = -r;
        st.spireCell = CELL.terraco;
        st.roofColor = [226, 224, 216];
      }
    }
    // as claraboias (partes com window=skylight ou cobertura de vidro: o Pátio das Nações da Bolsa) são uma cúpula de
    // vidro a sair 2,5 m acima do prédio; antes eram uma caixa de metal acima do telhado
    if (b.part && !ownH && (b.tags.window === 'skylight' || /glass/.test(b.tags['roof:material'] || ''))) {
      h += 2.5;
      st.cell = CELL.vidro;
      st.spire = -Math.min(8, Math.sqrt(area / Math.PI) * 0.6);
      st.spireCell = CELL.vidro;
      st.roofColor = [200, 214, 222];
    }
    const top = base + h;
    // a parte por cima de um prédio que acaba abaixo do telhado dele fica escondida lá dentro (o prédio subiu para
    // ficar acima do terreno de cima): não entra
    if (b.part && minH > 0 && !lm) {
      const pt = tops.get(parent.get(b)!);
      if (pt !== undefined && top <= pt + 0.05) continue;
    }
    if (!b.part) tops.set(b, top);
    // a bancada em degraus, virada para a frente (lm.bowl = -(2 + o lado da frente))
    const front = !lm && b.tags.building === 'grandstand' && !holes.length ? standFront(outer, cx, cz) : -1;
    const bottom = minH > 0 ? base + minH : gmin - 1.2;
    // a planta (o jogo monta o prédio a partir dela, src/cidade/gen/buildings.ts)
    const street = new Uint8Array(Math.ceil(outer.length / 8));
    let mainFront = false;
    for (let i = 0; i < outer.length; i++) {
      const [ax, az] = outer[i],
        [bx, bz] = outer[(i + 1) % outer.length];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const nx = (bz - az) / len,
        nz = -(bx - ax) / len;
      // (o ponto a 6 m da fachada na rua; ou a 12 m, nos passeios largos e praças, como a Avenida dos Aliados, se não há
      // outro prédio pelo meio: lá as fachadas ficavam sem nenhum lado de rua e sem as montras, as trapeiras e as cúpulas)
      const mx = (ax + bx) / 2,
        mz = (az + bz) / 2;
      if (nearRoad(mx + nx * 6, mz + nz * 6, 3) || (len > 4 && nearRoad(mx + nx * 12, mz + nz * 12, 3) && !inSolid(mx + nx * 4, mz + nz * 4) && !inSolid(mx + nx * 9, mz + nz * 9))) {
        street[i >> 3] |= 1 << (i & 7);
        if (len > 4 && nearMain((ax + bx) / 2 + nx * 6, (az + bz) / 2 + nz * 6, 3)) mainFront = true;
      }
    }
    // o rés-do-chão comercial (todas as montras da rua com letreiro): as lojas do OSM e, nas vias principais, a parte
    // da cidade (City.shopStreets) dos prédios baixos e médios. Nos pares foto × jogo as ruas de comércio de Madureira,
    // da Penha e do Méier saíam residenciais
    const shopKind = /^(retail|commercial|supermarket|kiosk)$/.test(b.tags.building ?? '') || !!b.tags.shop;
    const commercial = !lm && !b.part && h <= 24 && st.cell !== CELL.vidro && st.cell !== CELL.industrial && (shopKind || (mainFront && rnd(b.id, 152) < (city().shopStreets ?? 0)));
    parts.plans.push({
      id: b.id,
      outer,
      holes,
      cx,
      cz,
      area,
      h: Math.fround(h),
      gmin: Math.fround(gmin),
      top: Math.fround(top),
      bottom: Math.fround(bottom),
      st: { ...st, spire: Math.fround(st.spire) },
      lm: lm
        ? { mansard: Math.fround(lm.mansard ?? 0), bay: Math.fround(lm.bay ?? 0), floor: Math.fround(lm.floor ?? 0), bowl: Math.fround(b.part ? (lm.bowl ?? 0) : lm.facet ? -1 : lm.taper ? -lm.taper : (lm.bowl ?? 0)) }
        : front >= 0
          ? { mansard: 0, bay: 0, floor: 0, bowl: -(2 + front) }
          : null,
      street,
      // bits 0-1: cunhais e cinta; bits 2-3: molduras das janelas e portas (pedra ou pintadas); bit 4: rés-do-chão
      // comercial; bit 5: sobre pilotis (os prédios de apartamentos altos, a parte da cidade); bit 6: ar condicionado de
      // janela (City.acUnits: no Rio em quase todos os prédios de habitação)
      trim:
        (commercial ? 16 : 0) |
        (!lm && !b.part && h > 5 && h < 60 && (st.cell === CELL.reboco || st.cell === CELL.pastilha || st.cell === CELL.tijolinho || st.cell === CELL.azulejo) && rnd(b.id, 154) < (city().acUnits ?? 0) ? 64 : 0) |
        (!commercial && !lm && !b.part && (st.cell === CELL.pastilha || st.cell === CELL.tijolinho) && h >= 15 && area > 150 && area < 2500 && rnd(b.id, 153) < (city().pilotis ?? 0) ? 32 : 0) |
        ((st.cell === CELL.reboco || st.cell === CELL.azulejo) && !lm && h > 6 && rnd(b.id, 150) < 0.25 + hw * 0.6 ? (city().trims === 'paint' ? 2 : 1) : 0) |
        ((st.cell === CELL.reboco || st.cell === CELL.azulejo || st.cell === CELL.granito) && !lm && rnd(b.id, 151) < 0.8 + hw * 0.2 ? (city().trims === 'paint' && st.cell !== CELL.granito ? 2 : 1) << 2 : 0)
    });
    // o muro e o portão da frente: nas casas recuadas da rua (o recuo entre 2,5 e 9 m), um muro de 1,8 m junto ao
    // passeio com o portão de ferro a meio, e os muros dos lados até à casa
    if (!lm && !b.part && !isCanopy(b.tags) && h < 13 && area < 500 && hw < 0.3 && rnd(b.id, 190) < 0.85) {
      const wallA = [...tint([0xe8e2d6, 0xd8cfc0, 0xf0ebe0, 0xc9c2b4][Math.floor(rnd(b.id, 191) * 4)], 0.9 + rnd(b.id, 192) * 0.15), CELL.reboco + 128] as const;
      const gateA = [...tint(0x3a3c3e, 1), CELL.industrial + 128] as const;
      // o tipo da frente (City.fronts): sebe, muro baixo com gradil de ferro em cima, ou muro alto (o resto)
      const fr = city().fronts ?? { hedge: 0, railing: 0 };
      const pick = rnd(b.id, 193);
      const front: 'hedge' | 'railing' | 'wall' = pick < fr.hedge ? 'hedge' : pick < fr.hedge + fr.railing ? 'railing' : 'wall';
      // painéis de gradil ou de sebe de a até b (no chão mais baixo de cada um, ou à altura `at` do topo do muro baixo)
      const panels = (x0: number, z0: number, x1: number, z1: number, kind: number, hh: number, at: number | null) => {
        const L = Math.hypot(x1 - x0, z1 - z0);
        if (L < 0.6) return;
        const n = Math.max(1, Math.round(L / 2.4)),
          pl = L / n;
        const ux = (x1 - x0) / L,
          uz = (z1 - z0) / L;
        for (let k = 0; k < n; k++) {
          const x = x0 + ux * pl * (k + 0.5),
            z = z0 + uz * pl * (k + 0.5);
          const y = at ?? Math.min(terrain.at(x - ux * pl * 0.5, z - uz * pl * 0.5), terrain.at(x + ux * pl * 0.5, z + uz * pl * 0.5));
          parts.details.push(x - parts.ox, y, z - parts.oz, Math.atan2(-uz, ux), kind, fenceSize(pl, hh));
        }
      };
      for (let i = 0; i < outer.length; i++) {
        const [ax, az] = outer[i],
          [bx, bz] = outer[(i + 1) % outer.length];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 4) continue;
        const nx = (bz - az) / len,
          nz = -(bx - ax) / len;
        const mx = (ax + bx) / 2,
          mz = (az + bz) / 2;
        let d = 0;
        for (let t = 1; t <= 9; t += 0.5)
          if (nearRoad(mx + nx * t, mz + nz * t, 1.2)) {
            d = t;
            break;
          }
        if (d < 2.5) continue;
        const o = d - 0.4;
        const fa: [number, number] = [ax + nx * o, az + nz * o],
          fb: [number, number] = [bx + nx * o, bz + nz * o];
        if (inSolid(fa[0], fa[1]) || inSolid(fb[0], fb[1]) || inSolid((fa[0] + fb[0]) / 2, (fa[1] + fb[1]) / 2)) continue;
        const dx = (bx - ax) / len,
          dz = (bz - az) / len;
        const gy = Math.min(terrain.at(fa[0], fa[1]), terrain.at(fb[0], fb[1]), terrain.at((fa[0] + fb[0]) / 2, (fa[1] + fb[1]) / 2));
        const top = Math.max(terrain.at(fa[0], fa[1]), terrain.at(fb[0], fb[1])) + 1.8;
        // a frente: muro, portão (3 m), muro
        const gate = Math.min(3, len * 0.4);
        const side = (len - gate) / 2;
        const seg = (s0: number, s1: number, a: readonly [number, number, number, number], hh: number) => {
          const cxw = fa[0] + dx * ((s0 + s1) / 2),
            czw = fa[1] + dz * ((s0 + s1) / 2);
          parts.buildings.box(cxw, gy - 0.3, czw, dx, dz, s1 - s0, 0.22, hh - gy + 0.3, a);
          // o gradil por cima do muro baixo, ou a sebe no lugar do muro
          if (a === wallA && front !== 'wall')
            panels(fa[0] + dx * s0, fa[1] + dz * s0, fa[0] + dx * s1, fa[1] + dz * s1, front === 'hedge' ? DETAIL.hedge : DETAIL.railing, front === 'hedge' ? 1.5 : 1.0, front === 'hedge' ? null : hh - 0.05);
        };
        // o muro: alto (1,8 m), baixo com o gradil (0,8 m) ou só o lancil da sebe (0,25 m)
        const wallTop = front === 'wall' ? top : top - (front === 'railing' ? 1.0 : 1.55);
        seg(0, side, wallA, wallTop);
        seg(side, side + gate, gateA, top - 0.1);
        seg(side + gate, len, wallA, wallTop);
        // a pichação na face do muro virada para a rua (num dos dois troços de muro)
        if (side > 1.2 && rnd(b.id, 200 + i) < (city().graffiti ?? 0)) {
          const s0 = rnd(b.id, 210 + i) < 0.5 ? side / 2 : side + gate + side / 2;
          const gx = fa[0] + dx * s0 + nx * 0.13,
            gz = fa[1] + dz * s0 + nz * 0.13;
          parts.details.push(gx - parts.ox, terrain.at(gx, gz) + 0.35, gz - parts.oz, Math.atan2(nx, nz), DETAIL.graffiti, Math.min(side - 0.2, 2.8));
        }
        // os lados, da frente até à casa
        for (const [px, pz] of [
          [ax, az],
          [bx, bz]
        ]) {
          const sx = px + nx * (o / 2),
            sz = pz + nz * (o / 2);
          const sy = Math.min(terrain.at(px, pz), terrain.at(px + nx * o, pz + nz * o));
          if (front === 'hedge') panels(px + nx * 0.3, pz + nz * 0.3, px + nx * o, pz + nz * o, DETAIL.hedge, 1.5, null);
          else parts.buildings.box(sx, sy - 0.3, sz, nx, nz, o, 0.2, Math.max(terrain.at(px, pz), terrain.at(px + nx * o, pz + nz * o)) + 1.8 - sy + 0.3, wallA);
        }
      }
    }
    // os pilares da cobertura: nos cantos do contorno (no máximo 12, os mais afastados entre si), um pouco para dentro;
    // nas grandes, brancos e mais grossos, a cada 14 m ao longo da borda, 1,5 m para dentro
    if (isCanopy(b.tags) && area > 12 && minH > 2) {
      const big = area >= 600;
      const spots: [number, number][] = [];
      if (big)
        for (let i = 0; i < outer.length; i++) {
          const [ax, az] = outer[i],
            [bx, bz] = outer[(i + 1) % outer.length];
          const len = Math.hypot(bx - ax, bz - az);
          for (let t = 0; t < len; t += 14) {
            const x = ax + ((bx - ax) * t) / len,
              z = az + ((bz - az) * t) / len;
            const l = Math.hypot(cx - x, cz - z) || 1;
            spots.push([x + ((cx - x) / l) * 1.5, z + ((cz - z) / l) * 1.5]);
          }
        }
      else {
        const step = Math.max(1, Math.ceil(outer.length / 12));
        for (let i = 0; i < outer.length; i += step) {
          const [x, z] = outer[i];
          const l = Math.hypot(cx - x, cz - z) || 1;
          spots.push([x + ((cx - x) / l) * 0.5, z + ((cz - z) / l) * 0.5]);
        }
      }
      const col = big ? ([...tint(0xf4f4f0, 1), CELL.betao] as const) : ([...tint(0xd8d8d4, 1), CELL.betao] as const);
      for (const [px, pz] of spots) {
        if (!pointInRing(px, pz, outer)) continue;
        const g = terrain.at(px, pz);
        if (base + minH - g > 0.5) parts.buildings.box(px, g - 0.3, pz, 1, 0, big ? 0.6 : 0.35, big ? 0.6 : 0.35, base + minH - g + 0.3, col);
      }
    }
    made++;
  }
  // muralhas e muros; onde um muro corta uma via (em terra), fica o vão dela (o portão do OSM aberto): antes o muro
  // fechava a via, e no Porto 4,9 km de vias de serviço acabavam num muro
  const wallPieces = (w: Wall, ax: number, az: number, bx: number, bz: number): [number, number, number, number][] => {
    const gaps: [number, number][] = [];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    for (const r of roadsNear(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) {
      if (r.cls > ROAD.track || r.cls === ROAD.tram || r.cls === ROAD.rail) continue;
      const g = (Math.max(1.2, r.width / 2 + 0.5) + w.thick / 2) / len;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const t = segX([ax, az], [bx, bz], r.pts[i], r.pts[i + 1]);
        if (t !== null) gaps.push([t - g, t + g]);
      }
    }
    if (!gaps.length) return [[ax, az, bx, bz]];
    gaps.sort((m, n) => m[0] - n[0]);
    const out: [number, number, number, number][] = [];
    let t0 = 0;
    for (const [g0, g1] of gaps) {
      if (g0 > t0) out.push([ax + (bx - ax) * t0, az + (bz - az) * t0, ax + (bx - ax) * Math.min(1, g0), az + (bz - az) * Math.min(1, g0)]);
      t0 = Math.max(t0, g1);
    }
    if (t0 < 1) out.push([ax + (bx - ax) * t0, az + (bz - az) * t0, bx, bz]);
    return out;
  };
  for (const w of walls) {
    for (let i = 0; i + 1 < w.pts.length; i++)
      for (const [ax, az, bx, bz] of wallPieces(w, w.pts[i][0], w.pts[i][1], w.pts[i + 1][0], w.pts[i + 1][1])) {
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.3) continue;
      const mx = (ax + bx) / 2,
        mz = (az + bz) / 2;
      const parts = chunks.at(mx, mz);
      if (!parts) continue;
      const g = Math.min(terrain.at(ax, az), terrain.at(bx, bz), terrain.at(mx, mz));
      // muralhas e muros de suporte do Porto: granito (o reboco claro parecia neve nas margens do Douro)
      const color = w.kind === 'city' ? tint(0xffffff, 0.9) : tint(0xc8c0b4, 1);
      parts.buildings.box(mx, g - 1, mz, bx - ax, bz - az, len + w.thick * 0.5, w.thick, w.height + 1, [...color, CELL.muralha] as const);
      const sx = (-(bz - az) / len) * (w.thick / 2),
        sz = ((bx - ax) / len) * (w.thick / 2);
      parts.solids.push({
        bottom: g - 1,
        top: g + w.height,
        pts: Float32Array.from([ax - sx - parts.ox, az - sz - parts.oz, bx - sx - parts.ox, bz - sz - parts.oz, bx + sx - parts.ox, bz + sz - parts.oz, ax + sx - parts.ox, az + sz - parts.oz])
      });
    }
  }
  return made;
}



