/**
 * O formato binário de um bloco do mapa (`chunk_X_Z.bin`), escrito pelo pipeline e lido pelo jogo.
 *
 * Cabeçalho: 'INVC' (u32), versão (u16), número de secções (u16), cx (i32), cz (i32). Depois, cada secção:
 * tipo (u16), 2 bytes de folga, tamanho em bytes (u32) e o conteúdo, sempre começando em múltiplo de 8
 * (os arrays tipados leem direto do buffer, sem cópia). Tudo em little-endian.
 *
 * Coordenadas das malhas e da colisão: metros, relativas ao canto noroeste do bloco (cx·500, 0, cz·500).
 */

import { ringArea, centroid } from '../gen/geom.ts';
import type { RoadPlan, Crossing } from '../gen/roads.ts';

export const MAGIC = 0x43564e49; // 'INVC'
export const FORMAT_VERSION = 5;

export const SECTION = {
  terrain: 1,
  buildings: 2, // prédios, pontes, túneis e marcos (o mesmo material de fachadas)
  roads: 3,
  trees: 5,
  lamps: 6,
  solids: 7,
  decks: 8,
  graph: 9,
  labels: 10,
  details: 11,
  plans: 12, // plantas dos prédios: o jogo monta-os (src/cidade/gen/) num worker
  roadPlans: 13, // as vias em polilinhas (faixa, passeios, lancis, passadeiras): o jogo monta-as no worker
  water: 14, // o nível da água interior (lagos, açudes, rios acima do mar) por ponto do terreno; opcional
  woods: 15, // as matas e os parques por ponto do terreno: as árvores deles nascem na leitura (versão 5)
  boxes: 16, // caixas simples (muros, cais, pilares) que o jogo monta (versão 5)
  signals: 17, // os semáforos (x, z do bloco), para o trânsito; opcional
  wires: 18, // os cabos das linhas elétricas (do bloco do meio do vão), que o jogo monta; opcional
  streams: 19 // os cursos d'água estreitos em fita (rios, córregos, canais e valas com menos de 12 m); opcional
} as const;

/** Pormenores dos prédios (desenhados em instâncias, só de perto). */
export const DETAIL = { balcony: 0, chimney: 1, aircon: 2, antenna: 3, tank: 4, awning: 5, sign: 6, billboard: 7, rebar: 8, dormer: 9, solar: 10, pool: 11, pylon: 12, pole: 13, crane: 14, ship: 15, transformer: 16, graffiti: 17, fence: 18, railing: 19, guardRail: 20, hedge: 21, pitch: 22, boat: 23, sailboat: 24, umbrella: 25 } as const;

/** Tipo de chão em cada vértice do terreno (cor e desenho no shader). */
export const GROUND = { urban: 0, grass: 1, sand: 2, rock: 3, forest: 4, water: 5, yard: 6, yardCovered: 7 } as const;

/** Classes de via (atributo das malhas de rua e do grafo). */
export const ROAD = {
  motorway: 0,
  trunk: 1,
  primary: 2,
  secondary: 3,
  tertiary: 4,
  residential: 5,
  service: 6,
  pedestrian: 7,
  footway: 8,
  steps: 9,
  tram: 10,
  rail: 11,
  cycleway: 12,
  track: 13,
  /** Passadeira (zebra) pintada por cima da via. */
  crossing: 14
} as const;
export type RoadClass = (typeof ROAD)[keyof typeof ROAD];

/** Tipo de cada célula do mapa em raster (`map.bin`). */
export const MAP_KIND = { land: 0, water: 1, green: 2, sand: 3, building: 4, path: 5, minor: 6, major: 7, rail: 8 } as const;

/** O mapa em raster: w × h células de `step` metros a partir de (x0, z0). */
export interface Overview {
  x0: number;
  z0: number;
  step: number;
  w: number;
  h: number;
  cells: Uint8Array;
}

export function decodeOverview(buf: ArrayBuffer): Overview {
  const v = new DataView(buf);
  const w = v.getUint32(0, true),
    h = v.getUint32(4, true);
  return { w, h, x0: v.getFloat32(8, true), z0: v.getFloat32(12, true), step: v.getFloat32(16, true), cells: new Uint8Array(buf, 24, w * h) };
}

/** Tipo de tabuleiro transitável (pontes, túneis, escadas): para a colisão. */
export const DECK = { road: 0, rail: 1, tunnel: 2, foot: 3 } as const;

export interface MeshData {
  /** x, y, z por vértice. */
  pos: Float32Array;
  /** Normal em -127..127, mais um byte livre (alinhamento). */
  nor: Int8Array;
  uv: Float32Array;
  /** 4 bytes por vértice: o significado depende da malha (cor + célula do atlas; classe da via…). */
  attr: Uint8Array;
  idx: Uint32Array;
}

export interface TerrainData {
  n: number;
  step: number;
  /** Altura em metros, n × n (linha a linha, de norte para sul). No bloco vai como a altura mínima, o passo e um
   * inteiro de 16 bits por ponto (o passo é de 1 cm, ou mais se o bloco tiver mais de 655 m de desnível: os
   * morros do Rio passam dos 327 m que cabiam em centímetros com sinal). */
  heights: Float32Array;
  ground: Uint8Array;
  /** Um bit por célula ((n-1)²): 1 = sem terreno (boca de túnel). */
  holes: Uint8Array;
  /** O nível da água interior em cada ponto (n × n), NaN onde não há (terra, ou o mar, que é o plano da água a 0). */
  water?: Float32Array;
}

export interface Solid {
  bottom: number;
  top: number;
  /** Contorno (x, z), sem repetir o primeiro ponto. */
  pts: Float32Array;
}

export interface Deck {
  width: number;
  kind: number;
  layer: number;
  /** Eixo (x, y, z) por ponto. */
  pts: Float32Array;
}

export interface Graph {
  /** Identificador do nó no OSM (junta as ruas entre blocos). */
  ids: Float64Array;
  /** x, y, z por nó. */
  nodes: Float32Array;
  /** a, b (índices locais) por aresta. */
  edges: Uint32Array;
  /** classe, mão única (bits 0-1: 1 = só de a para b, 2 = só de b para a; bit 2: tem passeio; bits 3-7: meia
   * largura da faixa em meios metros), faixas, velocidade máxima / 2 (km/h). */
  info: Uint8Array;
}

export interface Label {
  name: string;
  x: number;
  z: number;
  angle: number;
  kind: number;
}

/** Um ponto (x, z) em metros do mundo. */
export type P2 = [number, number];

/**
 * A planta de um prédio: tudo o que o gerador (src/cidade/gen/buildings.ts) precisa para fazer as paredes, o
 * telhado, os pormenores e a colisão. Os contornos vêm quantizados (2 cm, ver quantRing).
 */
export interface BuildingPlan {
  id: number;
  /** Contorno (sentido positivo) e pátios (negativo), em coordenadas do mundo. */
  outer: P2[];
  holes: P2[][];
  /** Centro e área (calculados do contorno quantizado). */
  cx: number;
  cz: number;
  area: number;
  h: number;
  gmin: number;
  top: number;
  bottom: number;
  st: { cell: number; color: [number, number, number]; roof: number; roofColor: [number, number, number]; hip: boolean; spire: number; spireCell: number };
  /** Marco (estação, igreja, estádio…): mansarda, vão e pé-direito (0 = os normais) e, nos estádios abertos, a
   * largura da bancada (do muro de fora ao relvado). O `bowl` negativo marca um sólido de forma própria: -1 o
   * poliedro de faces inclinadas (a Casa da Música); entre -1 e 0 o tronco de cone com o topo encolhido por -bowl
   * (a Catedral do Rio); -2 ou menos a bancada em degraus, com a frente no lado -bowl - 2 do contorno (o Sambódromo). */
  lm: { mansard: number; bay: number; floor: number; bowl: number } | null;
  /** Um bit por lado do contorno: o lado dá para a rua. */
  street: Uint8Array;
  /** Cantarias em relevo: bits 0-1 cunhais nas esquinas e a cinta do primeiro andar (0 nenhuma, 1 pedra,
   * 2 reboco); bits 2-3 molduras das janelas e portas (0 nenhuma, 1 pedra, 2 pintadas). */
  trim: number;
  /** Um bit por lado do contorno: parede meeira (encostada a outro prédio). Calculado ao montar o bloco. */
  party?: Uint8Array;
}

/** Passo da quantização dos contornos (m) e o centro do bloco de onde se mede (cabe num int16). */
const Q = 0.02;
export function quantRing(r: readonly P2[], cx: number, cz: number): P2[] {
  const mx = (cx + 0.5) * 500,
    mz = (cz + 0.5) * 500;
  const q = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v / Q)));
  return r.map(([x, z]) => [q(x - mx) * Q + mx, q(z - mz) * Q + mz]);
}

/** Escreve as plantas num bloco de bytes (sem alinhamento: lido com DataView). */
/** Passo dos pontos das vias (m): 5 cm chega e um int16 cobre ±1,6 km do centro do bloco. */
const QR = 0.05;

export interface RoadPlans {
  plans: RoadPlan[];
  crossings: Crossing[];
}

/** As alturas dos cantos das vias (versão 5): a diferença, em cm, para o terreno do bloco no ponto da via, em
 * zigue-zague, com os bytes baixos de todos os pontos primeiro e os altos depois. A via assenta no terreno, então a
 * diferença é quase sempre de poucos centímetros (só as pontes e os túneis fogem dele) e o gzip quase a apaga. */
/** O terreno em cada canto de uma via (0: esquerda da faixa, 1: direita, 2 e 3: a borda de fora dos passeios), pela
 * mesma conta dos dois lados (os vetores laterais de gen/roads.ts sobre as posições já arredondadas). */
function cornerRef(pts: Float32Array, half: number, sw: number, edge: number, hAt: (x: number, z: number) => number): Float64Array {
  const n = pts.length / 2;
  const off = [half, -half, half + sw, -(half + sw)][edge];
  const ref = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const a = Math.max(0, k - 1),
      b = Math.min(n - 1, k + 1);
    let tx = pts[b * 2] - pts[a * 2],
      tz = pts[b * 2 + 1] - pts[a * 2 + 1];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    ref[k] = hAt(pts[k * 2] - tz * off, pts[k * 2 + 1] + tx * off);
  }
  return ref;
}

function encodeRoads(r: RoadPlans, cx: number, cz: number, hAt: (x: number, z: number) => number): Uint8Array {
  let size = 8;
  for (const p of r.plans) {
    const n = p.pts.length / 2;
    size += 4 + 1 + 1 + 2 + 1 + 2 + 4 + n * 4 + n * 2 * (p.sw ? 4 : 2) + p.skip.length;
  }
  size += r.crossings.length * 38;
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  let o = 0;
  const mx = (cx + 0.5) * 500,
    mz = (cz + 0.5) * 500;
  const i16 = (x: number) => Math.max(-32767, Math.min(32767, Math.round(x)));
  v.setUint32(o, r.plans.length, true);
  o += 4;
  for (const p of r.plans) {
    const n = p.pts.length / 2;
    out.set(p.attr, o);
    o += 4;
    out[o++] = (p.ctxPrev ? 1 : 0) | (p.ctxNext ? 2 : 0) | (p.sw ? 4 : 0);
    out[o++] = Math.min(255, Math.round(p.lift * 1000));
    v.setUint16(o, Math.round(p.half * 100), true);
    o += 2;
    out[o++] = Math.round(p.sw * 10);
    v.setUint16(o, n, true);
    o += 2;
    v.setFloat32(o, p.dist0, true);
    o += 4;
    const qp = new Float32Array(n * 2);
    for (let k = 0; k < n; k++, o += 4) {
      const qx = i16((p.pts[k * 2] - mx) / QR),
        qz = i16((p.pts[k * 2 + 1] - mz) / QR);
      v.setInt16(o, qx, true);
      v.setInt16(o + 2, qz, true);
      // a posição como a leitura a vai ver (já arredondada)
      qp[k * 2] = qx * QR + mx;
      qp[k * 2 + 1] = qz * QR + mz;
    }
    const edges = p.sw ? [p.hL, p.hR, p.oL!, p.oR!] : [p.hL, p.hR];
    for (let e0 = 0; e0 < edges.length; e0++) {
      const h = edges[e0];
      const ref = cornerRef(qp, Math.fround(Math.round(p.half * 100) / 100), Math.round(p.sw * 10) / 10, e0, hAt);
      for (let k = 0; k < n; k++) {
        const e = i16((h[k] - ref[k]) * 100);
        const z = ((e << 1) ^ (e >> 31)) & 0xffff;
        out[o + k] = z & 255;
        out[o + n + k] = z >> 8;
      }
      o += 2 * n;
    }
    out.set(p.skip, o);
    o += p.skip.length;
  }
  v.setUint32(o, r.crossings.length, true);
  o += 4;
  for (const c of r.crossings) {
    for (const f of [c.x, c.z, c.tx, c.tz, c.half, ...c.y]) {
      v.setFloat32(o, f, true);
      o += 4;
    }
    out[o++] = c.lanes;
    out[o++] = c.width4;
  }
  return out.subarray(0, o);
}

function decodeRoads(bytes: Uint8Array, cx: number, cz: number, hAt: (x: number, z: number) => number): RoadPlans {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 0;
  const mx = (cx + 0.5) * 500,
    mz = (cz + 0.5) * 500;
  const np = v.getUint32(o, true);
  o += 4;
  const plans: RoadPlan[] = [];
  for (let i = 0; i < np; i++) {
    const attr = [bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]] as [number, number, number, number];
    o += 4;
    const fl = bytes[o++];
    const lift = bytes[o++] / 1000;
    const half = v.getUint16(o, true) / 100;
    o += 2;
    const sw = bytes[o++] / 10;
    const n = v.getUint16(o, true);
    o += 2;
    const dist0 = v.getFloat32(o, true);
    o += 4;
    const pts = new Float32Array(n * 2);
    for (let k = 0; k < n; k++, o += 4) {
      pts[k * 2] = v.getInt16(o, true) * QR + mx;
      pts[k * 2 + 1] = v.getInt16(o + 2, true) * QR + mz;
    }
    const hs = (fl & 4 ? [0, 1, 2, 3] : [0, 1]).map(e0 => {
      const ref = cornerRef(pts, Math.fround(half), sw, e0, hAt);
      const h = new Float32Array(n);
      for (let k = 0; k < n; k++) {
        const z = bytes[o + k] | (bytes[o + n + k] << 8);
        h[k] = ref[k] + ((z >>> 1) ^ -(z & 1)) / 100;
      }
      o += 2 * n;
      return h;
    });
    const segs = n - 1 - (fl & 1 ? 1 : 0) - (fl & 2 ? 1 : 0);
    const skip = bytes.slice(o, o + Math.ceil(Math.max(0, segs) / 8));
    o += skip.length;
    plans.push({ attr, half, lift, sw, dist0, ctxPrev: (fl & 1) !== 0, ctxNext: (fl & 2) !== 0, pts, hL: hs[0], hR: hs[1], oL: hs[2] ?? null, oR: hs[3] ?? null, skip });
  }
  const nc = v.getUint32(o, true);
  o += 4;
  const crossings: Crossing[] = [];
  for (let i = 0; i < nc; i++) {
    const f: number[] = [];
    for (let k = 0; k < 9; k++, o += 4) f.push(v.getFloat32(o, true));
    crossings.push({ x: f[0], z: f[1], tx: f[2], tz: f[3], half: f[4], y: [f[5], f[6], f[7], f[8]], lanes: bytes[o], width4: bytes[o + 1] });
    o += 2;
  }
  return { plans, crossings };
}

/**
 * As plantas dos prédios (versão 5), em colunas: a semente de cada prédio (32 bits: o id só serve de semente aos
 * sorteios da fachada), as nove medidas em centímetros (inteiros de 32 bits), os 13 bytes do estilo, o número de
 * pontos de cada anel e os pontos como diferença para o anterior (com volta em 16 bits), e os bits das ruas. Cada
 * coluna vai em planos de bytes (todos os bytes baixos, depois os seguintes): os bytes altos quase constantes e as
 * diferenças pequenas dão ao gzip muito mais repetição do que um prédio atrás do outro.
 */
function encodePlans(list: BuildingPlan[], cx: number, cz: number): Uint8Array {
  const mx = (cx + 0.5) * 500,
    mz = (cz + 0.5) * 500;
  const n = list.length;
  const rings: P2[][] = [];
  for (const b of list) rings.push(b.outer, ...b.holes);
  const np = rings.reduce((s, r) => s + r.length, 0);
  const nStreet = list.reduce((s, b) => s + b.street.length, 0);
  const out = new Uint8Array(4 + n * 4 + n * 9 * 4 + n * 13 + rings.length * 2 + np * 4 + nStreet);
  new DataView(out.buffer).setUint32(0, n, true);
  let o = 4;
  // uma coluna de inteiros de k bytes, em planos
  const column = (vals: ArrayLike<number>, k: number) => {
    const m = vals.length;
    for (let i = 0; i < m; i++) {
      let v = vals[i];
      for (let byte = 0; byte < k; byte++) {
        out[o + byte * m + i] = v & 255;
        v >>= 8;
      }
    }
    o += m * k;
  };
  column(Uint32Array.from(list, b => Math.floor(Math.abs(b.id)) % 4294967296), 4);
  const fields = (b: BuildingPlan) => [b.h, b.gmin, b.top, b.bottom, b.st.spire, b.lm?.mansard ?? 0, b.lm?.bay ?? 0, b.lm?.floor ?? 0, b.lm?.bowl ?? 0];
  for (let f = 0; f < 9; f++) column(Int32Array.from(list, b => Math.round(fields(b)[f] * 100)), 4);
  const bytes13 = (b: BuildingPlan) => [b.st.cell, ...b.st.color, b.st.roof, ...b.st.roofColor, b.st.hip ? 1 : 0, b.st.spireCell, b.lm ? 1 : 0, 1 + b.holes.length, b.trim];
  for (let f = 0; f < 13; f++) column(Uint8Array.from(list, b => bytes13(b)[f]), 1);
  column(Uint16Array.from(rings, r => r.length), 2);
  const q = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v / Q)));
  const dx = new Uint16Array(np),
    dz = new Uint16Array(np);
  let px = 0,
    pz = 0,
    k = 0;
  for (const r of rings)
    for (const [x, z] of r) {
      const qx = q(x - mx),
        qz = q(z - mz);
      const ex = ((qx - px) << 16) >> 16,
        ez = ((qz - pz) << 16) >> 16;
      dx[k] = ((ex << 1) ^ (ex >> 31)) & 0xffff;
      dz[k] = ((ez << 1) ^ (ez >> 31)) & 0xffff;
      px = qx;
      pz = qz;
      k++;
    }
  column(dx, 2);
  column(dz, 2);
  for (const b of list) {
    out.set(b.street, o);
    o += b.street.length;
  }
  return out.subarray(0, o);
}

function decodePlans(bytes: Uint8Array, cx: number, cz: number): BuildingPlan[] {
  const mx = (cx + 0.5) * 500,
    mz = (cz + 0.5) * 500;
  const n = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true);
  let o = 4;
  const column = (m: number, k: number, signed: boolean) => {
    const vals = new Float64Array(m);
    for (let i = 0; i < m; i++) {
      let v = 0;
      for (let byte = 0; byte < k; byte++) v |= bytes[o + byte * m + i] << (8 * byte);
      vals[i] = k === 4 ? (signed ? v | 0 : v >>> 0) : signed && k === 2 ? (v << 16) >> 16 : v;
    }
    o += m * k;
    return vals;
  };
  const seed = column(n, 4, false);
  const f: Float64Array[] = [];
  for (let i = 0; i < 9; i++) f.push(column(n, 4, true).map(v => v / 100));
  const u: Float64Array[] = [];
  for (let i = 0; i < 13; i++) u.push(column(n, 1, false));
  let nr = 0;
  for (let i = 0; i < n; i++) nr += u[11][i];
  const lens = column(nr, 2, false);
  let np = 0;
  for (let r = 0; r < nr; r++) np += lens[r];
  const dx = column(np, 2, false),
    dz = column(np, 2, false);
  const unz = (z: number) => (z >>> 1) ^ -(z & 1);
  const rings: P2[][] = [];
  let px = 0,
    pz = 0,
    k = 0;
  for (let r = 0; r < nr; r++) {
    const ring: P2[] = [];
    for (let j = 0; j < lens[r]; j++, k++) {
      px = (((px + unz(dx[k])) << 16) >> 16);
      pz = (((pz + unz(dz[k])) << 16) >> 16);
      ring.push([px * Q + mx, pz * Q + mz]);
    }
    rings.push(ring);
  }
  const out: BuildingPlan[] = [];
  let ri = 0;
  for (let i = 0; i < n; i++) {
    const cnt = u[11][i];
    const outer = rings[ri];
    const holes = rings.slice(ri + 1, ri + cnt);
    ri += cnt;
    const street = bytes.slice(o, o + Math.ceil(outer.length / 8));
    o += street.length;
    const [ccx, ccz] = centroid(outer);
    out.push({
      id: seed[i],
      outer,
      holes,
      cx: ccx,
      cz: ccz,
      area: Math.abs(ringArea(outer)),
      h: f[0][i],
      gmin: f[1][i],
      top: f[2][i],
      bottom: f[3][i],
      st: { cell: u[0][i], color: [u[1][i], u[2][i], u[3][i]], roof: u[4][i], roofColor: [u[5][i], u[6][i], u[7][i]], hip: u[8][i] === 1, spire: f[4][i], spireCell: u[9][i] },
      lm: u[10][i] ? { mansard: f[5][i], bay: f[6][i], floor: f[7][i], bowl: f[8][i] } : null,
      street,
      trim: u[12][i]
    });
  }
  return out;
}

export interface ChunkData {
  cx: number;
  cz: number;
  terrain: TerrainData | null;
  buildings: MeshData | null;
  roads: MeshData | null;
  /** x, y, z, escala, rotação, tipo por árvore. Na leitura, as das matas e parques (de `woods`) vêm no fim. */
  trees: Float32Array;
  /** Quantas das últimas árvores de `trees` nasceram de `woods` (a escrita não as grava). */
  woodTrees?: number;
  /** As matas e os parques: as árvores nascem na leitura, com sorteio estável por ponto. */
  woods?: Woods;
  /** Caixas por montar (gen/chunk.ts): x, y0, z (do bloco), ângulo, comprimento, largura, altura, r, g, b, célula. */
  boxes?: Float32Array;
  /** x, y, z, rotação por poste. */
  lamps: Float32Array;
  /** x, y, z, rotação, tipo (DETAIL), tamanho (largura ou altura) por pormenor. */
  details?: Float32Array;
  /** Os cabos das linhas elétricas: x0, y0, z0, x1, y1, z1 (do bloco), flecha e espessura por cabo. */
  wires?: Float32Array;
  /** Os cursos d'água estreitos (a fita de água ao longo da linha do OSM): por linha, o número de pontos, a meia
   * largura e x, y, z de cada ponto (x e z do bloco, y à superfície da água). */
  streams?: Float32Array;
  /** Prédios por montar (o worker monta-os e junta-os a buildings, details e solids). */
  plans?: BuildingPlan[];
  /** As peças das fachadas em relevo, montadas com os prédios (gen/facade.ts, PIECE números cada). */
  facade?: Float32Array;
  /** As vias por montar (o worker monta-as e junta-as a roads). */
  roadPlans?: RoadPlans;
  /** As ruas de peões e os caminhos (tirados das vias pelo worker, para os peões): por linha, o número de pontos, a
   * classe, a meia largura e x, y, z de cada ponto (no mundo). */
  walks?: Float32Array;
  solids: Solid[];
  decks: Deck[];
  graph: Graph | null;
  labels: Label[];
  /** Os semáforos do OSM: x, z (do bloco) por semáforo. */
  signals?: Float32Array;
}

/** A regra de uma classe de mata: a fração dos pontos com árvore, e a fração delas que é do tipo `alt`. */
export interface WoodRule {
  density: number;
  share: number;
  alt: number;
}

/** As matas de um bloco: a classe de cada ponto do terreno (n × n; 0 = nenhuma, k = rules[k - 1]). */
export interface Woods {
  cls: Uint8Array;
  rules: WoodRule[];
}

/** Sorteio estável por ponto (i, j absolutos na grelha de 4 m) e semente: o gerador e a leitura usam o mesmo. */
export function woodHash(i: number, j: number, s: number): number {
  let h = (i * 374761393 + j * 668265263 + s * 2147483647) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A altura do terreno do bloco em (x, z) locais (bilinear; 0 sem terreno). */
function heightAt(t: TerrainData | null, x: number, z: number): number {
  if (!t || !t.heights.length) return 0;
  const fx = Math.max(0, Math.min(t.n - 1.0001, x / t.step)),
    fz = Math.max(0, Math.min(t.n - 1.0001, z / t.step));
  const i = Math.floor(fx),
    j = Math.floor(fz);
  const u = fx - i,
    v = fz - j;
  const k = i + t.n * j;
  const h = t.heights;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + t.n] * (1 - u) + h[k + t.n + 1] * u) * v;
}

/** O terreno como a leitura o vai ver: as alturas com o mesmo arredondamento da escrita (para as diferenças das
 * vias darem as mesmas alturas dos dois lados). */
function quantizedTerrain(t: TerrainData | null): TerrainData | null {
  if (!t || !t.heights.length) return t;
  let lo = Infinity,
    hi = -Infinity;
  for (const v of t.heights) (lo = Math.min(lo, v)), (hi = Math.max(hi, v));
  // como na escrita: o inteiro com o passo em precisão dupla; a altura com o passo gravado (32 bits)
  const unit = Math.max(0.01, (hi - lo) / 65535);
  const lo32 = Math.fround(lo),
    unit32 = Math.fround(unit);
  const heights = Float32Array.from(t.heights, v => lo32 + Math.max(0, Math.min(65535, Math.round((v - lo) / unit))) * unit32);
  return { ...t, heights };
}

/** As árvores das matas e parques do bloco (x, y, z, escala, rotação, tipo), com a altura do terreno. */
function woodTrees(c: ChunkData): number[] {
  const out: number[] = [];
  const w = c.woods,
    t = c.terrain;
  if (!t) return out;
  const n = t.n,
    per = n - 1;
  for (let lj = 0; w && lj < per; lj++)
    for (let li = 0; li < per; li++) {
      const cls = w.cls[li + n * lj];
      if (!cls) continue;
      const r = w.rules[cls - 1];
      if (!r) continue;
      const i = c.cx * per + li,
        j = c.cz * per + lj;
      if (woodHash(i, j, 7) > r.density) continue;
      const x = (li + woodHash(i, j, 8) - 0.5) * t.step,
        z = (lj + woodHash(i, j, 9) - 0.5) * t.step;
      out.push(x, heightAt(t, x, z), z, 0.75 + woodHash(i, j, 10) * 0.6, woodHash(i, j, 12) * 6.283, woodHash(i, j, 11) < r.share ? r.alt : 0);
    }
  // os arbustos dos quintais (tipo 3: o jogo escolhe a espécie), um a cada ~200 m² de quintal descoberto
  for (let lj = 0; lj < per; lj++)
    for (let li = 0; li < per; li++) {
      if (t.ground[li + n * lj] !== GROUND.yard) continue;
      const i = c.cx * per + li,
        j = c.cz * per + lj;
      if (woodHash(i, j, 13) > 0.08) continue;
      const x = (li + woodHash(i, j, 14) - 0.5) * t.step,
        z = (lj + woodHash(i, j, 15) - 0.5) * t.step;
      out.push(x, heightAt(t, x, z), z, 0.6 + woodHash(i, j, 16) * 0.6, woodHash(i, j, 17) * 6.283, 3);
    }
  return out;
}

/* ------------------------------------------------------------------ escrita */

class Writer {
  private buf = new Uint8Array(1 << 16);
  private view = new DataView(this.buf.buffer);
  len = 0;
  private grow(n: number): void {
    if (this.len + n <= this.buf.length) return;
    let size = this.buf.length;
    while (size < this.len + n) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
    this.view = new DataView(next.buffer);
  }
  align(n: number): void {
    const pad = (n - (this.len % n)) % n;
    this.grow(pad);
    this.buf.fill(0, this.len, this.len + pad);
    this.len += pad;
  }
  u8(v: number): void {
    this.grow(1);
    this.view.setUint8(this.len, v);
    this.len += 1;
  }
  u16(v: number): void {
    this.grow(2);
    this.view.setUint16(this.len, v, true);
    this.len += 2;
  }
  u32(v: number): void {
    this.grow(4);
    this.view.setUint32(this.len, v, true);
    this.len += 4;
  }
  i32(v: number): void {
    this.grow(4);
    this.view.setInt32(this.len, v, true);
    this.len += 4;
  }
  f32(v: number): void {
    this.grow(4);
    this.view.setFloat32(this.len, v, true);
    this.len += 4;
  }
  setU32(at: number, v: number): void {
    this.view.setUint32(at, v, true);
  }
  array(a: ArrayBufferView): void {
    const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    this.grow(bytes.length);
    this.buf.set(bytes, this.len);
    this.len += bytes.length;
  }
  bytes(): Uint8Array {
    return this.buf.slice(0, this.len);
  }
}

function writeMesh(w: Writer, m: MeshData): void {
  const vc = m.pos.length / 3;
  w.u32(vc);
  w.u32(m.idx.length);
  w.array(m.pos);
  w.array(m.nor);
  w.array(m.uv);
  w.array(m.attr);
  w.array(m.idx);
}

export function encodeChunk(c: ChunkData): Uint8Array {
  const w = new Writer();
  w.u32(MAGIC);
  w.u16(FORMAT_VERSION);
  const countAt = w.len;
  w.u16(0);
  w.i32(c.cx);
  w.i32(c.cz);
  let count = 0;
  const section = (type: number, body: () => void): void => {
    w.align(8);
    w.u16(type);
    w.u16(0);
    const sizeAt = w.len;
    w.u32(0);
    w.align(8);
    const start = w.len;
    body();
    w.setU32(sizeAt, w.len - start);
    count++;
  };
  if (c.terrain) {
    const t = c.terrain;
    section(SECTION.terrain, () => {
      w.u32(t.n);
      w.f32(t.step);
      let lo = Infinity,
        hi = -Infinity;
      for (const v of t.heights) {
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      const unit = Math.max(0.01, (hi - lo) / 65535);
      w.f32(lo);
      w.f32(unit);
      // versão 5: o resto da previsão (esquerda + cima - diagonal), em 16 bits com volta e zigue-zague, com os bytes
      // baixos de todos os pontos primeiro e os altos depois (o relevo liso dá quase só zeros nos altos)
      const qv = Uint16Array.from(t.heights, v => Math.max(0, Math.min(65535, Math.round((v - lo) / unit))));
      const nn = t.n * t.n;
      const planes = new Uint8Array(nn * 2);
      for (let j = 0; j < t.n; j++)
        for (let i = 0; i < t.n; i++) {
          const k = i + t.n * j;
          const pred = i && j ? qv[k - 1] + qv[k - t.n] - qv[k - t.n - 1] : i ? qv[k - 1] : j ? qv[k - t.n] : 0;
          const e = ((qv[k] - pred) << 16) >> 16;
          const z = ((e << 1) ^ (e >> 31)) & 0xffff;
          planes[k] = z & 255;
          planes[nn + k] = z >> 8;
        }
      w.array(planes);
      w.align(4);
      w.array(t.ground);
      w.align(4);
      w.u32(t.holes.length);
      w.array(t.holes);
    });
    // a água interior: como as alturas (mínimo, passo de 1 cm ou mais, 16 bits), com 65535 = sem água
    if (t.water && t.water.some(v => !Number.isNaN(v))) {
      const wt = t.water;
      section(SECTION.water, () => {
        let lo = Infinity,
          hi = -Infinity;
        for (const v of wt) if (!Number.isNaN(v)) (lo = Math.min(lo, v)), (hi = Math.max(hi, v));
        const unit = Math.max(0.01, (hi - lo) / 65534);
        w.u32(t.n);
        w.f32(lo);
        w.f32(unit);
        w.array(Uint16Array.from(wt, v => (Number.isNaN(v) ? 65535 : Math.max(0, Math.min(65534, Math.round((v - lo) / unit))))));
      });
    }
  }
  if (c.buildings) {
    const m = c.buildings;
    section(SECTION.buildings, () => writeMesh(w, m));
  }
  if (c.roads) {
    const m = c.roads;
    section(SECTION.roads, () => writeMesh(w, m));
  }
  // as árvores soltas (as do OSM e as das ruas): x e z em 2 cm, escala em 2%, rotação e tipo num byte cada, em
  // planos; a altura sai do terreno na leitura. As que nasceram das matas na leitura não se gravam
  const nTrees = c.trees.length / 6 - (c.woodTrees ?? 0);
  if (nTrees > 0)
    section(SECTION.trees, () => {
      w.u32(nTrees);
      const b = new Uint8Array(nTrees * 7);
      for (let i = 0; i < nTrees; i++) {
        const x = Math.max(0, Math.min(65535, Math.round(c.trees[i * 6] * 50))),
          z = Math.max(0, Math.min(65535, Math.round(c.trees[i * 6 + 2] * 50)));
        b[i] = x & 255;
        b[nTrees + i] = x >> 8;
        b[2 * nTrees + i] = z & 255;
        b[3 * nTrees + i] = z >> 8;
        b[4 * nTrees + i] = Math.max(1, Math.min(255, Math.round(c.trees[i * 6 + 3] * 50)));
        b[5 * nTrees + i] = Math.round(((((c.trees[i * 6 + 4] % 6.283185307) + 6.283185307) % 6.283185307) / 6.283185307) * 256) & 255;
        b[6 * nTrees + i] = c.trees[i * 6 + 5];
      }
      w.array(b);
    });
  // as caixas: x, z em 2 cm a partir de -300 m, y0 em cm, ângulo em 1/65536 de volta, medidas em cm, cor e célula,
  // em planos de bytes
  if (c.boxes?.length) {
    const bx = c.boxes;
    const nb = bx.length / 11;
    section(SECTION.boxes, () => {
      w.u32(nb);
      const b = new Uint8Array(nb * 20);
      const put = (plane: number, i: number, v: number) => (b[plane * nb + i] = v & 255);
      for (let i = 0; i < nb; i++) {
        const o = i * 11;
        const x = Math.max(0, Math.min(65535, Math.round((bx[o] + 300) * 50))),
          z = Math.max(0, Math.min(65535, Math.round((bx[o + 2] + 300) * 50)));
        const y = Math.round(bx[o + 1] * 100) | 0;
        const a = Math.round(((((bx[o + 3] / 6.283185307) % 1) + 1) % 1) * 65536) & 0xffff;
        const len = Math.min(65535, Math.round(bx[o + 4] * 100)),
          wid = Math.min(65535, Math.round(bx[o + 5] * 100)),
          hei = Math.min(65535, Math.round(bx[o + 6] * 100));
        put(0, i, x);
        put(1, i, x >> 8);
        put(2, i, z);
        put(3, i, z >> 8);
        put(4, i, y);
        put(5, i, y >> 8);
        put(6, i, y >> 16);
        put(7, i, y >> 24);
        put(8, i, a);
        put(9, i, a >> 8);
        put(10, i, len);
        put(11, i, len >> 8);
        put(12, i, wid);
        put(13, i, wid >> 8);
        put(14, i, hei);
        put(15, i, hei >> 8);
        put(16, i, bx[o + 7]);
        put(17, i, bx[o + 8]);
        put(18, i, bx[o + 9]);
        put(19, i, bx[o + 10]);
      }
      w.array(b);
    });
  }
  if (c.woods && c.terrain && c.woods.cls.some(v => v)) {
    const wd = c.woods;
    section(SECTION.woods, () => {
      w.u16(c.terrain!.n);
      w.u8(wd.rules.length);
      for (const r of wd.rules) {
        w.u8(Math.round(r.density * 255));
        w.u8(Math.round(r.share * 255));
        w.u8(r.alt);
      }
      w.array(wd.cls);
    });
  }
  if (c.lamps.length)
    section(SECTION.lamps, () => {
      w.u32(c.lamps.length / 4);
      w.array(c.lamps);
    });
  if (c.details?.length) {
    const d = c.details;
    section(SECTION.details, () => {
      w.u32(d.length / 6);
      w.array(d);
    });
  }
  if (c.plans?.length) {
    const bytes = encodePlans(c.plans, c.cx, c.cz);
    section(SECTION.plans, () => w.array(bytes));
  }
  if (c.roadPlans && (c.roadPlans.plans.length || c.roadPlans.crossings.length)) {
    const tq = quantizedTerrain(c.terrain);
    const bytes = encodeRoads(c.roadPlans, c.cx, c.cz, (x, z) => heightAt(tq, x - c.cx * 500, z - c.cz * 500));
    section(SECTION.roadPlans, () => w.array(bytes));
  }
  if (c.solids.length)
    section(SECTION.solids, () => {
      w.u32(c.solids.length);
      for (const s of c.solids) {
        w.f32(s.bottom);
        w.f32(s.top);
        w.u32(s.pts.length / 2);
        w.array(s.pts);
      }
    });
  if (c.decks.length)
    section(SECTION.decks, () => {
      w.u32(c.decks.length);
      for (const d of c.decks) {
        w.f32(d.width);
        w.u8(d.kind);
        w.u8(d.layer);
        w.u16(0);
        w.u32(d.pts.length / 3);
        w.array(d.pts);
      }
    });
  if (c.graph && c.graph.ids.length) {
    const g = c.graph;
    section(SECTION.graph, () => {
      w.u32(g.ids.length);
      w.u32(g.edges.length / 2);
      w.array(g.ids);
      w.array(g.nodes);
      w.array(g.edges);
      w.array(g.info);
    });
  }
  if (c.wires?.length) {
    const wr = c.wires;
    section(SECTION.wires, () => {
      w.u32(wr.length / 8);
      w.array(wr);
    });
  }
  if (c.streams?.length) {
    const st = c.streams;
    section(SECTION.streams, () => {
      w.u32(st.length);
      w.array(st);
    });
  }
  if (c.signals?.length) {
    const sg = c.signals;
    section(SECTION.signals, () => {
      w.u32(sg.length / 2);
      w.array(sg);
    });
  }
  if (c.labels.length)
    section(SECTION.labels, () => {
      const enc = new TextEncoder();
      w.u32(c.labels.length);
      for (const l of c.labels) {
        const b = enc.encode(l.name);
        w.f32(l.x);
        w.f32(l.z);
        w.f32(l.angle);
        w.u8(l.kind);
        w.u8(0);
        w.u16(b.length);
        w.array(b);
        w.align(4);
      }
    });
  const out = w.bytes();
  new DataView(out.buffer).setUint16(countAt, count, true);
  return out;
}

/* ------------------------------------------------------------------ leitura */

function readMesh(buf: ArrayBuffer, view: DataView, at: number): MeshData {
  const vc = view.getUint32(at, true),
    ic = view.getUint32(at + 4, true);
  let p = at + 8;
  const pos = new Float32Array(buf, p, vc * 3);
  p += vc * 12;
  const nor = new Int8Array(buf, p, vc * 4);
  p += vc * 4;
  const uv = new Float32Array(buf, p, vc * 2);
  p += vc * 8;
  const attr = new Uint8Array(buf, p, vc * 4);
  p += vc * 4;
  const idx = new Uint32Array(buf, p, ic);
  return { pos, nor, uv, attr, idx };
}

export function decodeChunk(buf: ArrayBuffer): ChunkData {
  const view = new DataView(buf);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('bloco inválido (assinatura)');
  const version = view.getUint16(4, true);
  if (version !== FORMAT_VERSION) throw new Error(`bloco na versão ${version}, o jogo lê a ${FORMAT_VERSION}`);
  const count = view.getUint16(6, true);
  const out: ChunkData = {
    cx: view.getInt32(8, true),
    cz: view.getInt32(12, true),
    terrain: null,
    buildings: null,
    roads: null,
    trees: new Float32Array(0),
    lamps: new Float32Array(0),
    details: new Float32Array(0),
    solids: [],
    decks: [],
    graph: null,
    labels: []
  };
  let p = 16;
  for (let s = 0; s < count; s++) {
    p = (p + 7) & ~7;
    const type = view.getUint16(p, true);
    const size = view.getUint32(p + 4, true);
    p = (p + 8 + 7) & ~7;
    const at = p;
    switch (type) {
      case SECTION.terrain: {
        const n = view.getUint32(at, true);
        const step = view.getFloat32(at + 4, true);
        const lo = view.getFloat32(at + 8, true),
          unit = view.getFloat32(at + 12, true);
        let q = at + 16;
        const nn = n * n;
        const pl = new Uint8Array(buf, q, nn * 2);
        const qv = new Uint16Array(nn);
        const heights = new Float32Array(nn);
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const k = i + n * j;
            const pred = i && j ? qv[k - 1] + qv[k - n] - qv[k - n - 1] : i ? qv[k - 1] : j ? qv[k - n] : 0;
            const z = pl[k] | (pl[nn + k] << 8);
            qv[k] = (pred + ((z >>> 1) ^ -(z & 1))) & 0xffff;
            heights[k] = lo + qv[k] * unit;
          }
        q = (q + nn * 2 + 3) & ~3;
        const ground = new Uint8Array(buf, q, n * n);
        q = (q + n * n + 3) & ~3;
        const hl = view.getUint32(q, true);
        const holes = new Uint8Array(buf, q + 4, hl);
        out.terrain = { n, step, heights, ground, holes, ...(out.terrain?.water ? { water: out.terrain.water } : {}) };
        break;
      }
      case SECTION.water: {
        const n = view.getUint32(at, true);
        const lo = view.getFloat32(at + 4, true),
          unit = view.getFloat32(at + 8, true);
        const raw = new Uint16Array(buf.slice(at + 12, at + 12 + n * n * 2));
        const water = new Float32Array(n * n);
        for (let i = 0; i < n * n; i++) water[i] = raw[i] === 65535 ? NaN : lo + raw[i] * unit;
        // a secção vem depois do terreno; se viesse antes, o terreno junta-a quando chega
        if (out.terrain) out.terrain.water = water;
        else out.terrain = { n, step: 0, heights: new Float32Array(0), ground: new Uint8Array(0), holes: new Uint8Array(0), water };
        break;
      }
      case SECTION.buildings:
        out.buildings = readMesh(buf, view, at);
        break;
      case SECTION.roads:
        out.roads = readMesh(buf, view, at);
        break;
      case SECTION.trees: {
        const nt = view.getUint32(at, true);
        const b = new Uint8Array(buf, at + 4, nt * 7);
        const tr = new Float32Array(nt * 6);
        for (let i = 0; i < nt; i++) {
          tr[i * 6] = (b[i] | (b[nt + i] << 8)) / 50;
          tr[i * 6 + 2] = (b[2 * nt + i] | (b[3 * nt + i] << 8)) / 50;
          tr[i * 6 + 3] = b[4 * nt + i] / 50;
          tr[i * 6 + 4] = (b[5 * nt + i] / 256) * 6.283185307;
          tr[i * 6 + 5] = b[6 * nt + i];
        }
        out.trees = tr;
        break;
      }
      case SECTION.signals:
        out.signals = new Float32Array(buf, at + 4, view.getUint32(at, true) * 2);
        break;
      case SECTION.wires:
        out.wires = new Float32Array(buf, at + 4, view.getUint32(at, true) * 8);
        break;
      case SECTION.streams:
        out.streams = new Float32Array(buf, at + 4, view.getUint32(at, true));
        break;
      case SECTION.boxes: {
        const nb = view.getUint32(at, true);
        const b = new Uint8Array(buf, at + 4, nb * 20);
        const g = (plane: number, i: number) => b[plane * nb + i];
        const out2 = new Float32Array(nb * 11);
        for (let i = 0; i < nb; i++) {
          const o = i * 11;
          out2[o] = (g(0, i) | (g(1, i) << 8)) / 50 - 300;
          out2[o + 1] = (g(4, i) | (g(5, i) << 8) | (g(6, i) << 16) | (g(7, i) << 24)) / 100;
          out2[o + 2] = (g(2, i) | (g(3, i) << 8)) / 50 - 300;
          out2[o + 3] = ((g(8, i) | (g(9, i) << 8)) / 65536) * 6.283185307;
          out2[o + 4] = (g(10, i) | (g(11, i) << 8)) / 100;
          out2[o + 5] = (g(12, i) | (g(13, i) << 8)) / 100;
          out2[o + 6] = (g(14, i) | (g(15, i) << 8)) / 100;
          out2[o + 7] = g(16, i);
          out2[o + 8] = g(17, i);
          out2[o + 9] = g(18, i);
          out2[o + 10] = g(19, i);
        }
        out.boxes = out2;
        break;
      }
      case SECTION.woods: {
        const n = view.getUint16(at, true),
          nr = view.getUint8(at + 2);
        const rules: WoodRule[] = [];
        for (let r = 0; r < nr; r++) rules.push({ density: view.getUint8(at + 3 + r * 3) / 255, share: view.getUint8(at + 4 + r * 3) / 255, alt: view.getUint8(at + 5 + r * 3) });
        out.woods = { cls: new Uint8Array(buf, at + 3 + nr * 3, n * n), rules };
        break;
      }
      case SECTION.lamps:
        out.lamps = new Float32Array(buf, at + 4, view.getUint32(at, true) * 4);
        break;
      case SECTION.details:
        out.details = new Float32Array(buf, at + 4, view.getUint32(at, true) * 6);
        break;
      case SECTION.plans:
        out.plans = decodePlans(new Uint8Array(buf, at, size), out.cx, out.cz);
        break;
      case SECTION.roadPlans:
        out.roadPlans = decodeRoads(new Uint8Array(buf, at, size), out.cx, out.cz, (x, z) => heightAt(out.terrain, x - out.cx * 500, z - out.cz * 500));
        break;
      case SECTION.solids: {
        const n = view.getUint32(at, true);
        let q = at + 4;
        for (let i = 0; i < n; i++) {
          const bottom = view.getFloat32(q, true),
            top = view.getFloat32(q + 4, true),
            np = view.getUint32(q + 8, true);
          out.solids.push({ bottom, top, pts: new Float32Array(buf, q + 12, np * 2) });
          q += 12 + np * 8;
        }
        break;
      }
      case SECTION.decks: {
        const n = view.getUint32(at, true);
        let q = at + 4;
        for (let i = 0; i < n; i++) {
          const width = view.getFloat32(q, true),
            kind = view.getUint8(q + 4),
            layer = view.getUint8(q + 5),
            np = view.getUint32(q + 8, true);
          out.decks.push({ width, kind, layer, pts: new Float32Array(buf, q + 12, np * 3) });
          q += 12 + np * 12;
        }
        break;
      }
      case SECTION.graph: {
        const nn = view.getUint32(at, true),
          ne = view.getUint32(at + 4, true);
        let q = at + 8;
        const ids = new Float64Array(buf, q, nn);
        q += nn * 8;
        const nodes = new Float32Array(buf, q, nn * 3);
        q += nn * 12;
        const edges = new Uint32Array(buf, q, ne * 2);
        q += ne * 8;
        const info = new Uint8Array(buf, q, ne * 4);
        out.graph = { ids, nodes, edges, info };
        break;
      }
      case SECTION.labels: {
        const dec = new TextDecoder();
        const n = view.getUint32(at, true);
        let q = at + 4;
        for (let i = 0; i < n; i++) {
          const x = view.getFloat32(q, true),
            z = view.getFloat32(q + 4, true),
            angle = view.getFloat32(q + 8, true),
            kind = view.getUint8(q + 12),
            len = view.getUint16(q + 14, true);
          out.labels.push({ name: dec.decode(new Uint8Array(buf, q + 16, len)), x, z, angle, kind });
          q = (q + 16 + len + 3) & ~3;
        }
        break;
      }
      default:
        break; // secção de uma versão mais nova: pula
    }
    p = at + size;
  }
  // a altura das árvores soltas sai do terreno; as das matas nascem agora
  for (let i = 0; i < out.trees.length; i += 6) out.trees[i + 1] = heightAt(out.terrain, out.trees[i], out.trees[i + 2]);
  const wt = woodTrees(out);
  if (wt.length) {
    const all = new Float32Array(out.trees.length + wt.length);
    all.set(out.trees);
    all.set(wt, out.trees.length);
    out.trees = all;
    out.woodTrees = wt.length / 6;
  }
  return out;
}

/** O manifesto de uma escala: o que o jogo precisa antes de pedir os blocos. */
export interface Manifest {
  scale: string;
  name: string;
  bbox: readonly [number, number, number, number];
  origin: { lon: number; lat: number };
  chunk: number;
  range: { x0: number; z0: number; x1: number; z1: number };
  /** Blocos que existem (chave "cx_cz"). */
  chunks: string[];
  /** Pontos de partida e marcos (para o mapa e a viagem rápida). */
  places: { id: string; name: string; x: number; y: number; z: number }[];
  built: string;
  attribution: string;
  /** Nomes dos bairros para o mapa (x, z do mundo). */
  areas: { name: string; x: number; z: number }[];
  /** Pontos de interesse com nome (estações, shoppings, estádios, hospitais, museus...), para o mapa. */
  pois?: { name: string; x: number; z: number; kind: string }[];
  /** Monumentos com modelo próprio no jogo. */
  landmarks?: { luiz?: LuizData; mall?: MallData; statues?: { kind: string; x: number; y: number; z: number; heading: number }[]; cables?: { a: [number, number, number]; b: [number, number, number] }[] };
  /** Há far.bin (o horizonte: src/cidade/data/far.ts). */
  far?: boolean;
}

/** A Ponte Luiz I: o arco (arranques a e b, altura dos arranques e do fecho) e os perfis dos tabuleiros. */
/** O shopping com modelo próprio (a PoC de auditoria/POC-BOULEVARD.md): o contorno (x, z do mundo), a cota do piso
 * térreo, a altura e a entrada principal; o jogo monta-o (src/cidade/world/mall.ts). */
export interface MallData {
  name: string;
  outer: [number, number][];
  base: number;
  height: number;
  entrance: [number, number];
}

export interface LuizData {
  arch: { ax: number; az: number; bx: number; bz: number; spring: number; apex: number };
  upper: [number, number, number][];
  lower: [number, number, number][];
}
