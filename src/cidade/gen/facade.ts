/**
 * As fachadas em relevo: molduras, peitoris, cornijas, frontões e portadas das janelas, pilastras e frisos
 * das lojas, varandas de betão, palas e montantes. São peças em instâncias (render/facade.ts desenha-as perto
 * da câmara; de longe fica o desenho do shader, que é igual no sítio e no tamanho).
 *
 * O vão de cada janela tem de ser o mesmo aqui e no shader das paredes: as regras estão nos dois sítios
 * (aqui e em `opening()` de render/shaders.ts) e o que muda de prédio para prédio vai no código da fachada,
 * no 4.º número da normal das paredes.
 */
import { CELL, BAY, FLOOR } from '../data/atlas.ts';
import { rnd, shopBay } from './geom.ts';

/** Os tipos de peça (cada um é uma malha em instâncias). */
export const FKIT = { surround: 0, shop: 1, balcony: 2, fin: 3, band: 4, shutters: 5, rail: 6, balrail: 7, ac: 8 } as const;
export const FKIT_COUNT = 9;

/** As partes de cada tipo (bits da máscara: a instância só desenha as que tem ligadas). */
export const FPART = {
  surround: { frame: 0, sill: 1, hood: 2, pediment: 3, keystone: 4, step: 6, apron: 7, bead: 9 },
  shop: { pilasters: 0, fascia: 1, riser: 2, step: 3 },
  balcony: { slab: 0, wall: 1, glass: 2, finL: 4, finR: 5 },
  fin: { fin: 0 },
  band: { band: 0 }
} as const;

/** Números por peça: x, y, z (do bloco), rotação; largura do vão (em unidades do vão de 3,2 m), altura (m),
 * escala em x, bits (partes | caixilho << 12 | pedra << 14 | tipo << 15); cor (0xRRGGBB). */
export const PIECE = 9;

/**
 * O código da fachada de um prédio (0-255, nunca 128): largura das janelas (3 bits), largura das portas
 * (2 bits), cor dos caixilhos (2 bits) e portadas (1 bit). Nos prédios de pastilha os 3 bits de baixo são o
 * padrão das varandas.
 */
export function facadeCode(id: number): number {
  let c = Math.floor(rnd(id, 22) * 8) | (Math.floor(rnd(id, 23) * 4) << 3) | (Math.floor(rnd(id, 24) * 4) << 5) | (rnd(id, 25) < 0.45 ? 128 : 0);
  if (c === 128) c = 129; // -128 não sobrevive à normalização do int8
  return c;
}
export const codeW = (c: number) => 1.0 + (c & 7) * 0.04;
export const codeDoor = (c: number) => 1.15 + ((c >> 3) & 3) * 0.1;
export const codeJoinery = (c: number) => (c >> 5) & 3;
export const codeShutters = (c: number) => (c & 128) !== 0;

/** O vão de um andar (em unidades: x de 0 a BAY, y de 0 a FLOOR). kind: 0 janela de peitoril, 1 porta-janela,
 * 2 porta, 3 montra, 4 sem abertura. */
export interface Opening {
  lo: [number, number];
  hi: [number, number];
  kind: number;
}

/** Pastilha (prédios de apartamentos do Rio): padrão das varandas pelo código. */
export const pastilhaBalcony = (code: number, bay: number): boolean => {
  const p = code & 7;
  return p >= 2 && p <= 4 ? true : p >= 5 && p <= 6 ? bay % 2 === 0 : false;
};

/** As regras dos vãos, iguais às do shader (render/shaders.ts, opening()). */
/** Os estilos de prédio de apartamentos (pastilha e tijolinho): as mesmas janelas e varandas. */
export const apartmentCell = (cell: number) => cell === CELL.pastilha || cell === CELL.tijolinho;

/** O vão é uma loja: 2 em cada 5, ou todos os da rua (o +32 do vão) no rés-do-chão comercial. */
const shopHere = (bay: number, shops: boolean) => (shops && Math.floor(bay / 32) % 2 === 1) || shopBay(bay);

export function openingOf(cell: number, fl: number, bay: number, code: number, french: boolean, shops = false): Opening | null {
  if (apartmentCell(cell)) {
    if (fl < 1) {
      if (shopHere(bay, shops)) return { lo: [0.32, 0], hi: [BAY - 0.32, 2.75], kind: 3 };
      const w = 1.6;
      return { lo: [BAY / 2 - w / 2, 0], hi: [BAY / 2 + w / 2, 2.6], kind: 2 };
    }
    if (pastilhaBalcony(code, bay)) return { lo: [0.3, 0.02], hi: [BAY - 0.3, 2.45], kind: 1 };
    return { lo: [0.5, 1.0], hi: [BAY - 0.5, 2.3], kind: 0 };
  }
  if (cell !== CELL.reboco && cell !== CELL.azulejo && cell !== CELL.granito) return null;
  if (fl < 1) {
    if (shopHere(bay, shops)) return { lo: [0.32, 0], hi: [BAY - 0.32, 2.75], kind: 3 };
    const w = codeDoor(code);
    return { lo: [BAY / 2 - w / 2, 0], hi: [BAY / 2 + w / 2, 2.7], kind: 2 };
  }
  const w = codeW(code);
  if (french) return { lo: [BAY / 2 - w / 2, 0.08], hi: [BAY / 2 + w / 2, 2.6], kind: 1 };
  return { lo: [BAY / 2 - w / 2, 0.88], hi: [BAY / 2 + w / 2, 2.55], kind: 0 };
}

/** Quantos andares (a contar do rés-do-chão) têm a janela inteira abaixo do topo da parede. */
export function floorsWithWindows(gmin: number, top: number, floorH: number, winTop = 2.7): number {
  return Math.max(0, Math.floor((top - gmin - (winTop * floorH) / FLOOR - 0.15) / floorH) + 1);
}

export interface FacadeWall {
  ax: number;
  az: number;
  /** Direção da parede (de a para b) e a normal para fora. */
  dx: number;
  dz: number;
  nx: number;
  nz: number;
  bays: number;
  bayLen: number;
  /** O número do primeiro vão (o mesmo u do shader: identifica a parede e as lojas). */
  base: number;
  street: boolean;
}

export interface FacadeBuilding {
  id: number;
  cell: number;
  code: number;
  french: boolean;
  gmin: number;
  floorH: number;
  /** Andares com janela. */
  floors: number;
  /** Molduras: 0 nenhuma, 1 de pedra, 2 pintadas. */
  surround: number;
  color: [number, number, number];
  /** Rés-do-chão comercial: todos os vãos da rua são montras. */
  shops?: boolean;
  /** Prédio sobre pilotis: o rés-do-chão é aberto (sem peças). */
  pilotis?: boolean;
  /** Com ar condicionado de janela (bit 6 do trim, sorteado pela cidade). */
  ac?: boolean;
}

const pack = (c: readonly number[]) => (c[0] << 16) | (c[1] << 8) | c[2];

/** As peças de uma parede. `out` recebe PIECE números por peça (coordenadas do mundo; o bloco tira a origem). */
export function facadeWall(b: FacadeBuilding, w: FacadeWall, out: number[], ox: number, oz: number): void {
  const yaw = Math.atan2(w.nx, w.nz);
  const s = w.bayLen / BAY;
  const yk = b.floorH / FLOOR;
  const joinery = codeJoinery(b.code);
  const r = (k: number) => rnd(b.id, 300 + k);
  const piece = (cxBay: number, k: number, y: number, ww: number, h: number, kit: number, parts: number, stone: boolean, color: number, sx = s) => {
    const t = k * w.bayLen + cxBay * s;
    out.push(w.ax + w.dx * t - ox, y, w.az + w.dz * t - oz, yaw, ww, h, sx, parts | (joinery << 12) | (stone ? 1 << 14 : 0) | (kit << 15), color);
  };
  const P = FPART.surround;
  if (apartmentCell(b.cell)) {
    // prédios de apartamentos: varandas de betão (com parapeito cheio, de vidro ou grade), lojas em baixo
    const kindBal = r(1) < 0.45 ? FPART.balcony.wall : r(1) < 0.75 ? FPART.balcony.glass : -1;
    const fins = r(2) < 0.5;
    const white = pack([236, 234, 228]);
    for (let k = 0; k < w.bays; k++) {
      const bay = w.base + k;
      for (let fl = b.pilotis ? 1 : 0; fl < b.floors; fl++) {
        const o = openingOf(b.cell, fl, bay, b.code, b.french, b.shops);
        if (!o) continue;
        const y = b.gmin + fl * b.floorH;
        if (fl === 0) {
          if (o.kind === 3 && w.street) piece(BAY / 2, k, y, (o.hi[0] - o.lo[0]), (o.hi[1] - o.lo[1]) * yk, FKIT.shop, bit(FPART.shop.pilasters) | bit(FPART.shop.fascia) | bit(FPART.shop.riser), false, white);
          continue;
        }
        if (o.kind === 1) {
          let parts = bit(FPART.balcony.slab) | (kindBal >= 0 ? bit(kindBal) : 0);
          if (fins) parts |= bit(FPART.balcony.finL) | (k === w.bays - 1 || !pastilhaBalcony(b.code, bay + 1) ? bit(FPART.balcony.finR) : 0);
          piece(BAY / 2, k, y, BAY, b.floorH, FKIT.balcony, parts, false, pack(b.color));
          if (kindBal < 0) piece(BAY / 2, k, y, BAY, b.floorH, FKIT.balrail, 1, false, white);
        } else {
          piece((o.lo[0] + o.hi[0]) / 2, k, y + o.lo[1] * yk, o.hi[0] - o.lo[0], (o.hi[1] - o.lo[1]) * yk, FKIT.surround, bit(P.sill), false, white);
          // o ar condicionado de janela por baixo do peitoril (nos prédios de apartamentos do Rio estão por todo o lado:
          // os pares de Copacabana, da Tijuca, do Grajaú); um terço das janelas, sempre as mesmas
          if (b.ac && rnd(b.id * 7 + bay * 131 + fl * 7919, 77) < 0.33) piece((o.lo[0] + o.hi[0]) / 2, k, y + o.lo[1] * yk, 1, 1, FKIT.ac, 1, false, pack([226, 226, 220]));
        }
      }
    }
    return;
  }
  if (b.cell === CELL.vidro || b.cell === CELL.moderno) {
    // montantes verticais nas divisões dos vãos e palas a cada andar (só nas paredes da rua)
    if (!w.street) return;
    const color = b.cell === CELL.vidro ? pack([150, 156, 162]) : pack([214, 210, 202]);
    const h = b.floors * b.floorH + 0.3;
    for (let k = 0; k <= w.bays; k++) piece(0, k, b.gmin + b.floorH, 1, h - b.floorH, FKIT.fin, 1, false, color);
    if (b.cell === CELL.moderno)
      for (let fl = 1; fl <= b.floors; fl++) {
        const t = (w.bays * w.bayLen) / 2;
        out.push(w.ax + w.dx * t - ox, b.gmin + fl * b.floorH - 0.18, w.az + w.dz * t - oz, yaw, w.bays * w.bayLen, 1, 1, 1 | (FKIT.band << 15), color);
      }
    return;
  }
  if (!b.surround) return;
  const stone = b.surround === 1;
  const color = stone ? pack([210 + Math.round(r(3) * 16), 204 + Math.round(r(3) * 14), 192 + Math.round(r(3) * 12)]) : pack(b.color.map(c => Math.min(255, Math.round(c * 1.08 + 26))));
  // o que cada prédio tem (o mesmo em todas as janelas, como num prédio de verdade)
  const hood = r(4) < (stone ? 0.45 : 0.35);
  const pediment1 = hood && r(5) < 0.3;
  const keystone = !hood && r(6) < 0.35;
  const apron = r(7) < 0.3;
  const bead = r(8) < 0.6;
  const shutters = codeShutters(b.code) && b.cell !== CELL.granito;
  for (let k = 0; k < w.bays; k++) {
    const bay = w.base + k;
    for (let fl = b.pilotis ? 1 : 0; fl < b.floors; fl++) {
      const o = openingOf(b.cell, fl, bay, b.code, b.french, b.shops);
      if (!o) continue;
      const y = b.gmin + fl * b.floorH + o.lo[1] * yk;
      const ww = o.hi[0] - o.lo[0],
        hh = (o.hi[1] - o.lo[1]) * yk;
      const cx = (o.lo[0] + o.hi[0]) / 2;
      if (o.kind === 3) {
        if (w.street) piece(cx, k, y, ww, hh, FKIT.shop, bit(FPART.shop.pilasters) | bit(FPART.shop.fascia) | bit(FPART.shop.riser) | bit(FPART.shop.step), stone, color);
        continue;
      }
      let parts = bit(P.frame) | (bead ? bit(P.bead) : 0);
      if (o.kind === 0) parts |= bit(P.sill) | (apron ? bit(P.apron) : 0);
      if (o.kind === 2) parts |= bit(P.step);
      // portadas e grades de sacada: peças à parte (só as janelas que as têm pagam por elas)
      if (shutters && o.kind <= 1) piece(cx, k, y, ww, hh, FKIT.shutters, 1, stone, color);
      if (o.kind === 1 && !w.street) piece(cx, k, y, ww, hh, FKIT.rail, 1, stone, color);
      if (hood && fl >= 1) parts |= bit(P.hood) | (pediment1 && fl === 1 ? bit(P.pediment) : 0);
      if (keystone && fl >= 1) parts |= bit(P.keystone);
      if (o.kind === 2 && r(9) < 0.5) parts |= bit(P.hood);
      piece(cx, k, y, ww, hh, FKIT.surround, parts, stone, color);
      // o ar condicionado de janela (nas janelas, não nas portas nem nas sacadas)
      if (b.ac && o.kind === 0 && fl >= 1 && rnd(b.id * 7 + bay * 131 + fl * 7919, 77) < 0.3) piece(cx, k, y, 1, 1, FKIT.ac, 1, false, pack([226, 226, 220]));
    }
  }
}

const bit = (i: number) => 1 << i;
