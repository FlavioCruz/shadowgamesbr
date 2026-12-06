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
export const FORMAT_VERSION = 4;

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
  water: 14 // o nível da água interior (lagos, açudes, rios acima do mar) por ponto do terreno; opcional
} as const;

/** Pormenores dos prédios (desenhados em instâncias, só de perto). */
export const DETAIL = { balcony: 0, chimney: 1, aircon: 2, antenna: 3, tank: 4, awning: 5, sign: 6, billboard: 7, rebar: 8, dormer: 9 } as const;

/** Tipo de chão em cada vértice do terreno (cor e desenho no shader). */
export const GROUND = { urban: 0, grass: 1, sand: 2, rock: 3, forest: 4, water: 5 } as const;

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
   * largura da bancada (do muro de fora ao relvado). */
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

function encodeRoads(r: RoadPlans, cx: number, cz: number): Uint8Array {
  let size = 8;
  for (const p of r.plans) {
    const n = p.pts.length / 2;
    size += 4 + 1 + 1 + 2 + 1 + 2 + 4 + 4 + n * 4 + n * 2 * (p.sw ? 4 : 2) + p.skip.length;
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
    const base = p.hL[0];
    v.setFloat32(o, base, true);
    o += 4;
    for (let k = 0; k < n; k++, o += 4) {
      v.setInt16(o, i16((p.pts[k * 2] - mx) / QR), true);
      v.setInt16(o + 2, i16((p.pts[k * 2 + 1] - mz) / QR), true);
    }
    for (const h of p.sw ? [p.hL, p.hR, p.oL!, p.oR!] : [p.hL, p.hR]) for (let k = 0; k < n; k++, o += 2) v.setInt16(o, i16((h[k] - base) * 100), true);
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

function decodeRoads(bytes: Uint8Array, cx: number, cz: number): RoadPlans {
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
    const base = v.getFloat32(o, true);
    o += 4;
    const pts = new Float32Array(n * 2);
    for (let k = 0; k < n; k++, o += 4) {
      pts[k * 2] = v.getInt16(o, true) * QR + mx;
      pts[k * 2 + 1] = v.getInt16(o + 2, true) * QR + mz;
    }
    const hs = (fl & 4 ? [0, 1, 2, 3] : [0, 1]).map(() => {
      const h = new Float32Array(n);
      for (let k = 0; k < n; k++, o += 2) h[k] = base + v.getInt16(o, true) / 100;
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

function encodePlans(list: BuildingPlan[], cx: number, cz: number): Uint8Array {
  let size = 4;
  for (const b of list) size += 8 + 4 * 9 + 13 + [b.outer, ...b.holes].reduce((s, r) => s + 2 + r.length * 4, 0) + b.street.length;
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  let o = 0;
  const mx = (cx + 0.5) * 500,
    mz = (cz + 0.5) * 500;
  v.setUint32(o, list.length, true);
  o += 4;
  for (const b of list) {
    v.setFloat64(o, b.id, true);
    o += 8;
    for (const f of [b.h, b.gmin, b.top, b.bottom, b.st.spire, b.lm?.mansard ?? 0, b.lm?.bay ?? 0, b.lm?.floor ?? 0, b.lm?.bowl ?? 0]) {
      v.setFloat32(o, f, true);
      o += 4;
    }
    for (const u of [b.st.cell, ...b.st.color, b.st.roof, ...b.st.roofColor, b.st.hip ? 1 : 0, b.st.spireCell, b.lm ? 1 : 0, 1 + b.holes.length, b.trim]) out[o++] = u;
    for (const r of [b.outer, ...b.holes]) {
      v.setUint16(o, r.length, true);
      o += 2;
      for (const [x, z] of r) {
        v.setInt16(o, Math.round((x - mx) / Q), true);
        v.setInt16(o + 2, Math.round((z - mz) / Q), true);
        o += 4;
      }
    }
    out.set(b.street, o);
    o += b.street.length;
  }
  return out;
}

function decodePlans(bytes: Uint8Array, cx: number, cz: number): BuildingPlan[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 0;
  const mx = (cx + 0.5) * 500,
    mz = (cz + 0.5) * 500;
  const n = v.getUint32(o, true);
  o += 4;
  const out: BuildingPlan[] = [];
  for (let i = 0; i < n; i++) {
    const id = v.getFloat64(o, true);
    o += 8;
    const f: number[] = [];
    for (let k = 0; k < 9; k++, o += 4) f.push(v.getFloat32(o, true));
    const u = bytes.subarray(o, o + 13);
    o += 13;
    const rings: P2[][] = [];
    for (let r = 0; r < u[11]; r++) {
      const len = v.getUint16(o, true);
      o += 2;
      const ring: P2[] = [];
      for (let k = 0; k < len; k++, o += 4) ring.push([v.getInt16(o, true) * Q + mx, v.getInt16(o + 2, true) * Q + mz]);
      rings.push(ring);
    }
    const outer = rings[0];
    const street = bytes.slice(o, o + Math.ceil(outer.length / 8));
    o += street.length;
    const [ccx, ccz] = centroid(outer);
    out.push({
      id,
      outer,
      holes: rings.slice(1),
      cx: ccx,
      cz: ccz,
      area: Math.abs(ringArea(outer)),
      h: f[0],
      gmin: f[1],
      top: f[2],
      bottom: f[3],
      st: { cell: u[0], color: [u[1], u[2], u[3]], roof: u[4], roofColor: [u[5], u[6], u[7]], hip: u[8] === 1, spire: f[4], spireCell: u[9] },
      lm: u[10] ? { mansard: f[5], bay: f[6], floor: f[7], bowl: f[8] } : null,
      street,
      trim: u[12]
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
  /** x, y, z, escala, rotação, tipo por árvore. */
  trees: Float32Array;
  /** x, y, z, rotação por poste. */
  lamps: Float32Array;
  /** x, y, z, rotação, tipo (DETAIL), tamanho (largura ou altura) por pormenor. */
  details?: Float32Array;
  /** Prédios por montar (o worker monta-os e junta-os a buildings, details e solids). */
  plans?: BuildingPlan[];
  /** As peças das fachadas em relevo, montadas com os prédios (gen/facade.ts, PIECE números cada). */
  facade?: Float32Array;
  /** As vias por montar (o worker monta-as e junta-as a roads). */
  roadPlans?: RoadPlans;
  solids: Solid[];
  decks: Deck[];
  graph: Graph | null;
  labels: Label[];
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
      w.array(Uint16Array.from(t.heights, v => Math.max(0, Math.min(65535, Math.round((v - lo) / unit)))));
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
  if (c.trees.length)
    section(SECTION.trees, () => {
      w.u32(c.trees.length / 6);
      w.array(c.trees);
    });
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
    const bytes = encodeRoads(c.roadPlans, c.cx, c.cz);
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
        const raw = new Uint16Array(buf, q, n * n);
        const heights = new Float32Array(n * n);
        for (let i = 0; i < n * n; i++) heights[i] = lo + raw[i] * unit;
        q = (q + n * n * 2 + 3) & ~3;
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
      case SECTION.trees:
        out.trees = new Float32Array(buf, at + 4, view.getUint32(at, true) * 6);
        break;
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
        out.roadPlans = decodeRoads(new Uint8Array(buf, at, size), out.cx, out.cz);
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
  landmarks?: { luiz?: LuizData; statues?: { kind: string; x: number; y: number; z: number; heading: number }[]; cables?: { a: [number, number, number]; b: [number, number, number] }[] };
  /** Há far.bin (o horizonte: src/cidade/data/far.ts). */
  far?: boolean;
}

/** A Ponte Luiz I: o arco (arranques a e b, altura dos arranques e do fecho) e os perfis dos tabuleiros. */
export interface LuizData {
  arch: { ax: number; az: number; bx: number; bz: number; spring: number; apex: number };
  upper: [number, number, number][];
  lower: [number, number, number][];
}
