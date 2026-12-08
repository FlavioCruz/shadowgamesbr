/**
 * O shopping de Vila Isabel (a PoC de auditoria/POC-BOULEVARD.md), feito no código sobre o contorno do OSM: por fora o
 * embasamento de granito vermelho-escuro, o corpo creme com pilastras e faixas de vidro, a faixa de janelas debaixo da
 * platibanda e o tambor de vidro da esquina com o letreiro; por dentro os três pisos de lojas (corredor, átrios com
 * escadas rolantes, montras), a praça de alimentação e o cinema no L3, e o estacionamento (G4, G5 e o terraço) com a
 * rampa em hélice. A planta (os pisos, o corredor, os átrios, as lojas, a hélice) vem de mallPlan, que a colisão
 * (world/mall.ts) também usa. Coordenadas: x, z do mundo menos o centro (cx, cz); y a partir do piso térreo.
 */
import * as THREE from 'three';
import { merge } from './props.ts';
import { shared, COMMON } from './shaders.ts';
import { CAST } from './shadows.ts';
import type { MallData } from '../data/format.ts';

type RGB = [number, number, number];
type Parts = Parameters<typeof merge>[0];
type P2 = [number, number];

/** Os pisos: a cota (a partir do térreo), o tipo e o pé-direito. */
export const LEVELS = [
  { name: 'L1', y: 0, kind: 'loja' as const, h: 5.5 },
  { name: 'L2', y: 5.5, kind: 'loja' as const, h: 5.5 },
  { name: 'L3', y: 11, kind: 'loja' as const, h: 5.5 },
  { name: 'G4', y: 16.5, kind: 'garagem' as const, h: 3.5 },
  { name: 'G5', y: 20, kind: 'garagem' as const, h: 3.5 },
  { name: 'terraço', y: 23.5, kind: 'terraco' as const, h: 0 }
];
const SLAB = 0.45;
/** O patamar de cada ponta das escadas rolantes (m): liga a ponta à laje, à beira do átrio. */
export const ESC_LANDING = 1.2;

/** Uma loja: o retângulo local, o lado da frente (a porta dá para o corredor), o piso, o tipo e o letreiro. */
export interface Shop {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
  front: 'a0' | 'a1' | 'b0' | 'b1';
  level: number;
  kind: 'loja' | 'ancora' | 'comida' | 'cinema' | 'banheiro';
  name: string;
  color: RGB;
  /** a célula do letreiro no atlas */
  sign: number;
}

/** A planta: o referencial (eixo comprido) e as peças, em coordenadas locais (a ao longo do eixo, b de lado). */
export interface MallPlan {
  cx: number;
  cz: number;
  base: number;
  height: number;
  /** eixo comprido (do sul, a rampa, para o norte, a entrada) e o de lado (oeste para leste), no mundo */
  ux: number;
  uz: number;
  vx: number;
  vz: number;
  /** o contorno em local (a, b) e o sentido dele (1 anti-horário, -1 horário: dá a normal de fora dos lados) */
  ring: P2[];
  orient: 1 | -1;
  amin: number;
  amax: number;
  /** o anel do corredor: as linhas do meio (norte, sul, oeste, leste) e a meia largura */
  aN: number;
  aS: number;
  bW: number;
  bE: number;
  hw: number;
  /** as praças redondas (nos cantos do anel) e, nelas, os átrios (buracos nas lajes do L2 e do L3) */
  plazas: { a: number; b: number; r: number }[];
  voids: { a: number; b: number; r: number }[];
  shops: Shop[];
  /** a esplanada da praça de alimentação (L3) */
  seating: [number, number, number, number][];
  /** as escadas rolantes: do piso k para k+1, ao longo de a, em b, a subir no sentido dir */
  escalators: { a0: number; a1: number; b: number; level: number; dir: 1 | -1 }[];
  /** a hélice do estacionamento: centro (a, b), raios, do térreo ao terraço; começa (y = 0) no ângulo start, virada
   * para a porta dos carros (helixDoor, na fachada) */
  helix: { a: number; b: number; r0: number; r1: number; pitch: number; turns: number; start: number };
  helixDoor: { a: number; b: number };
  /** o tambor da esquina (a entrada principal) e a entrada em semicírculo da Rua Barão de São Francisco */
  drum: { a: number; b: number; r: number };
  westDoor: { a: number; b: number };
  /** a entrada em arco do lado norte (as fotos da Rua Luís Barbosa) */
  northDoor: { a: number; b: number };
  /** o elevador panorâmico (na praça redonda de sudeste): do L1 ao terraço, com a porta virada para o meio do prédio */
  lift: { a: number; b: number; r: number; door: number };
}

const NAMES = ['Lumina', 'Casa Ipê', 'Maré Alta', 'Doce Aldeia', 'Ótica Prisma', 'Passo Leve', 'Tecido Vivo', 'Pão & Prosa', 'Livraria Sabiá', 'Brinca', 'Vinil 28', 'Farmácia Arco', 'Sabor da Vila', 'Moda Noel', 'Esporte Sul', 'Relojoaria Hora', 'Mundo Pet', 'Café Aldeia', 'Joia Rara', 'Celular Já', 'Bossa Calçados', 'Ateliê Rosa', 'Linha Fina', 'Perfumaria Brisa', 'Óculos Já', 'Kids Arara', 'Fio de Ouro', 'Jeans 61', 'Chocolates Serra', 'Papelaria Traço', 'Bolsa Nova', 'Surf Leme', 'Sapataria Aldeia', 'Lingerie Lua', 'Casa & Cia', 'Bijou Bela', 'Tênis Turbo', 'Presentes Vila', 'Moda Praia Onda', 'Eletro Fácil', 'Sorvetes Gelo', 'Cosméticos Íris', 'Barbearia Navalha', 'Bazar 28', 'Malas & Mapas', 'Ótica Lince', 'Livros & Cia', 'Games Pixel'];
const ANCHORS = ['Lojas Ameixa', 'Sono Bom', 'Papelaria Kaleo', 'Casa Varanda', 'Moda Rio', 'Esporte Total'];
const FOOD = ['Grelha 28', 'Massa Fina', 'Sushi Vila', 'Burguer Bom', 'Frango Dourado', 'Pastel do Barão', 'Açaí Tropical', 'Mar & Brasa', 'Tapioca da Vila', 'Pizza Noel'];
const COLORS: RGB[] = [
  [0.72, 0.16, 0.14],
  [0.12, 0.3, 0.58],
  [0.16, 0.46, 0.3],
  [0.85, 0.55, 0.1],
  [0.45, 0.2, 0.52],
  [0.1, 0.1, 0.12],
  [0.85, 0.36, 0.45],
  [0.1, 0.45, 0.5],
  [0.55, 0.33, 0.18],
  [0.2, 0.2, 0.55]
];

function inRing(a: number, b: number, r: P2[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i],
      [xj, zj] = r[j];
    if (zi > b !== zj > b && a < ((xj - xi) * (b - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** O referencial e a planta a partir do contorno do OSM, com o anel das plantas do dono (auditoria/POC-BOULEVARD.md). */
export function mallPlan(d: MallData): MallPlan {
  const pts = d.outer;
  let cx = 0,
    cz = 0;
  for (const [x, z] of pts) (cx += x), (cz += z);
  cx /= pts.length;
  cz /= pts.length;
  let sxx = 0,
    szz = 0,
    sxz = 0;
  for (const [x, z] of pts) {
    const dx = x - cx,
      dz = z - cz;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
  }
  const th = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  let ux = Math.cos(th),
    uz = Math.sin(th);
  // a apontar para norte (z menor)
  if (uz > 0) (ux = -ux), (uz = -uz);
  // b para leste
  let vx = -uz,
    vz = ux;
  if (vx < 0) (vx = -vx), (vz = -vz);
  const ring: P2[] = pts.map(([x, z]) => [(x - cx) * ux + (z - cz) * uz, (x - cx) * vx + (z - cz) * vz]);
  let amin = Infinity,
    amax = -Infinity;
  for (const [a] of ring) (amin = Math.min(amin, a)), (amax = Math.max(amax, a));
  const widthAt = (a: number): [number, number] => {
    let lo = Infinity,
      hi = -Infinity;
    for (let b = -90; b <= 90; b += 0.5) if (inRing(a, b, ring)) (lo = Math.min(lo, b)), (hi = Math.max(hi, b));
    return [lo, hi];
  };
  const L = amax - amin;
  const aN = amin + 0.81 * L,
    aS = amin + 0.28 * L,
    am = (aN + aS) / 2;
  const [lo, hi] = widthAt(am);
  const bW = lo + 0.25 * (hi - lo),
    bE = lo + 0.71 * (hi - lo);
  const hw = 5;
  const [ea, eb] = [(d.entrance[0] - cx) * ux + (d.entrance[1] - cz) * uz, (d.entrance[0] - cx) * vx + (d.entrance[1] - cz) * vz];
  const drum = { a: ea, b: eb, r: 9 };
  const westDoor = { a: am, b: lo };
  // a hélice no canto sudoeste: a "Saída de Veículos" das fotos dá para a Rua Barão de São Francisco, na ponta sul da
  // fachada de oeste; o centro o mais a sul que caiba, com folga, no contorno (a ponta sul do contorno é a de leste,
  // que desce mais: só contam as linhas que chegam à fachada de oeste)
  let ha = amin + 10;
  for (; ha < aS; ha += 0.5) {
    const [l] = widthAt(ha);
    if (l > bW) continue;
    if (Array.from({ length: 24 }, (_, k) => (k / 24) * Math.PI * 2).every(t => inRing(ha + Math.cos(t) * 10.2, l + 13 + Math.sin(t) * 10.2, ring))) break;
  }
  const [loS] = widthAt(ha);
  // (5,5 m por volta até ao G4 e 3,5 m daí ao terraço: helixY; 3 + 2 voltas, as saídas todas do lado da partida; e um
  // patamar de 72° à cota do terraço, onde o carro sai: sem ele caía no buraco da laje para a volta de baixo)
  const helix = { a: ha, b: loS + 13, r0: 3.5, r1: 9.5, pitch: 5.5, turns: 5.2, start: -Math.PI / 2 };
  const helixDoor = { a: ha, b: loS };
  // a entrada do norte: a leste do meio do lado norte, já perto da praça de nordeste (os pares das fotos `mly-07` e
  // `-08` põem o arco a 15–22 m a leste do meio; o hall dela dá para a praça)
  const nb = bE - 11;
  let na = amax;
  while (na > aN && !inRing(na - 0.3, nb, ring)) na -= 0.25;
  const northDoor = { a: na, b: nb };
  const lift = { a: aS, b: bE, r: 1.5, door: Math.atan2(-bE, -aS) };
  const plazas = [
    { a: aN, b: bE, r: 11 },
    { a: aS, b: bW, r: 11 },
    { a: aN, b: bW, r: 8 },
    { a: aS, b: bE, r: 8 }
  ];
  const voids = [
    { a: aN, b: bE, r: 6.2 },
    { a: aS, b: bW, r: 6.2 }
  ];
  const escalators: MallPlan['escalators'] = [];
  for (const v of voids)
    for (let level = 0; level < 2; level++) escalators.push({ a0: v.a - 5, a1: v.a + 5, b: v.b - 1.6, level, dir: 1 }, { a0: v.a - 5, a1: v.a + 5, b: v.b + 1.6, level, dir: -1 });
  // onde não pode haver loja: as praças, a hélice e a porta dos carros, o tambor e o hall dele até ao anel, a entrada de
  // oeste e, no térreo, o hall da entrada do norte
  const blocked = (a0: number, a1: number, b0: number, b1: number, level: number) => {
    const near = (c: { a: number; b: number }, r: number) => {
      const qa = Math.max(a0, Math.min(a1, c.a)),
        qb = Math.max(b0, Math.min(b1, c.b));
      return Math.hypot(qa - c.a, qb - c.b) < r;
    };
    if (plazas.some(pz => near(pz, pz.r))) return true;
    if (near(helix, helix.r1 + 1.5) || near(helixDoor, 5.5)) return true;
    if (level === 0 && a1 > aN && b1 > northDoor.b - 4.5 && b0 < northDoor.b + 4.5) return true;
    if (near(drum, drum.r + 3)) return true;
    // o hall da entrada principal: do tambor ao canto noroeste do anel
    if (a1 > aN - hw && b0 < bW + hw && a0 < drum.a + drum.r && b1 > drum.b - drum.r) return true;
    if (a1 > westDoor.a - 7 && a0 < westDoor.a + 7 && b1 < bW - hw + 0.1) return true;
    return false;
  };
  const fits = (a0: number, a1: number, b0: number, b1: number, level: number) => {
    for (const [a, b] of [
      [a0, b0],
      [a1, b0],
      [a0, b1],
      [a1, b1],
      [(a0 + a1) / 2, b0],
      [(a0 + a1) / 2, b1],
      [a0, (b0 + b1) / 2],
      [a1, (b0 + b1) / 2]
    ] as P2[])
      if (!inRing(a, b, ring)) return false;
    return !blocked(a0, a1, b0, b1, level);
  };
  const shops: Shop[] = [];
  let k = 0,
    sign = 0;
  const add = (a0: number, a1: number, b0: number, b1: number, front: Shop['front'], level: number, kind: Shop['kind']) => {
    const list = kind === 'ancora' ? ANCHORS : kind === 'comida' ? FOOD : kind === 'cinema' ? ['Cine Aldeia'] : NAMES;
    const name = list[(k * 7 + level * 5) % list.length];
    shops.push({ a0, a1, b0, b1, front, level, kind, name, color: kind === 'cinema' ? [0.08, 0.08, 0.1] : COLORS[(k * 3 + level) % COLORS.length], sign: sign++ });
    k++;
  };
  // uma fila de lojas com a frente em b = bf, a crescer para o lado s (até maxD ou até à fachada), módulos de mod
  const stripA = (aFrom: number, aTo: number, bf: number, s: 1 | -1, level: number, maxD: number, mod: number, kind: Shop['kind']) => {
    for (let a0 = aFrom; a0 + mod <= aTo + 0.01; a0 += mod) {
      const a1 = a0 + mod;
      for (let dd = maxD; dd >= 6; dd -= 0.5) {
        const b0 = Math.min(bf, bf + s * dd),
          b1 = Math.max(bf, bf + s * dd);
        if (fits(a0 + 0.05, a1 - 0.05, b0 + 0.05, b1 - 0.05, level)) {
          add(a0, a1, b0, b1, s > 0 ? 'b0' : 'b1', level, kind);
          break;
        }
      }
    }
  };
  // uma fila com a frente em a = af, a crescer para o lado s, ao longo de b
  const stripB = (bFrom: number, bTo: number, af: number, s: 1 | -1, level: number, maxD: number, mod: number, kind: Shop['kind']) => {
    for (let b0 = bFrom; b0 + mod <= bTo + 0.01; b0 += mod) {
      const b1 = b0 + mod;
      for (let dd = maxD; dd >= 6; dd -= 0.5) {
        const a0 = Math.min(af, af + s * dd),
          a1 = Math.max(af, af + s * dd);
        if (fits(a0 + 0.05, a1 - 0.05, b0 + 0.05, b1 - 0.05, level)) {
          add(a0, a1, b0, b1, s > 0 ? 'a0' : 'a1', level, kind);
          break;
        }
      }
    }
  };
  const islandHalf = (bE - bW - 2 * hw) / 2;
  const seating: MallPlan['seating'] = [];
  for (let level = 0; level < 3; level++) {
    // a fila de oeste (entre o corredor e a Rua Barão de São Francisco), virada para leste
    stripA(aS + hw, aN - hw, bW - hw, -1, level, 22, 8, 'loja');
    // a ilha: as duas metades viradas para os corredores de oeste e de leste
    stripA(aS + hw, aN - hw, bW + hw, 1, level, islandHalf, 8, 'loja');
    stripA(aS + hw, aN - hw, bE - hw, -1, level, islandHalf, 8, 'loja');
    if (level === 2) {
      // o L3: a praça de alimentação a leste (os balcões contra a fachada, a esplanada entre eles e o corredor), o cinema
      // no norte
      stripA(aS + hw, aN - hw, bE + hw + 9, 1, level, 12, 7, 'comida');
      seating.push([aS + hw, aN - hw, bE + hw, bE + hw + 9]);
      // (o cinema entre as praças de noroeste e de nordeste: antes pedia a faixa toda, de uma praça à outra, e nunca
      // cabia; o Cine Aldeia não existia)
      const c0 = bW + 8.5,
        c1 = bE - 11.5;
      stripB(c0, c1, aN + hw, 1, level, 30, c1 - c0, 'cinema');
    } else {
      stripA(aS + hw, aN - hw, bE + hw, 1, level, 24, 8, 'loja');
      stripB(bW + hw, hi, aN + hw, 1, level, 30, 16, level === 0 ? 'ancora' : 'loja');
    }
    // a ponta sul: as âncoras (lojas grandes), viradas para o corredor do sul
    stripB(lo, hi, aS - hw, -1, level, 40, 18, 'ancora');
  }
  // os sanitários: em cada piso, a loja da ilha mais perto da praça de nordeste (a do átrio)
  for (let level = 0; level < 3; level++) {
    let best: Shop | null = null,
      bd = Infinity;
    for (const s of shops) {
      if (s.level !== level || s.kind !== 'loja' || s.b0 < bW || s.b1 > bE) continue;
      const d = Math.hypot((s.a0 + s.a1) / 2 - aN, (s.b0 + s.b1) / 2 - bE);
      if (d < bd) (bd = d), (best = s);
    }
    if (best) (best.kind = 'banheiro'), (best.name = 'Sanitários'), (best.color = [0.12, 0.3, 0.58]);
  }
  let area2 = 0;
  for (let i = 0; i < ring.length; i++) {
    const [a0, b0] = ring[i],
      [a1, b1] = ring[(i + 1) % ring.length];
    area2 += a0 * b1 - a1 * b0;
  }
  return { cx, cz, base: d.base, height: d.height, ux, uz, vx, vz, ring, orient: area2 > 0 ? 1 : -1, amin, amax, aN, aS, bW, bE, hw, plazas, voids, shops, seating, escalators, helix, helixDoor, drum, westDoor, northDoor, lift };
}

/** A cota da rampa da hélice `t` radianos depois da partida: `pitch` (5,5 m) por volta até ao G4, os pisos de lojas,
 * e 3,5 m por volta daí ao terraço, os de estacionamento; assim chega a todos os pisos de estacionamento no ângulo da
 * partida (do lado da fachada de oeste: o carro sai a direito para norte, para o piso). */
export function helixY(p: MallPlan, t: number): number {
  const T = Math.PI * 2;
  const k = LEVELS[3].y / p.helix.pitch;
  return t < k * T ? (t / T) * p.helix.pitch : Math.min(LEVELS[5].y, LEVELS[3].y + ((t - k * T) / T) * LEVELS[3].h);
}

/** Os pilares do estacionamento (G4 e G5): a grelha de 8 m, a 1 m do contorno pelo menos, fora da hélice. */
export function parkingPillars(p: MallPlan): P2[] {
  const out: P2[] = [];
  const hx = p.helix;
  for (let a = p.amin + 4; a < p.amax; a += 8)
    for (let b = -60; b <= 60; b += 8)
      if ([[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([da, db]) => inRing(a + da, b + db, p.ring)) && Math.hypot(a - hx.a, b - hx.b) >= hx.r1 + 1 && Math.hypot(a - p.lift.a, b - p.lift.b) >= p.lift.r + 1.2) out.push([a, b]);
  return out;
}

/** Os lugares pintados do estacionamento (G4, G5 e o terraço): 2,5 × 5 m, em filas a cada 16 m ao longo de b (o carro
 * virado para +b ou −b, fila sim fila não); sem os que caem num pilar, à volta da hélice ou na faixa de saída dela (a
 * oeste da hélice, para norte). */
export function parkingBays(p: MallPlan): { a: number; b: number; level: number; dir: 1 | -1 }[] {
  const out: { a: number; b: number; level: number; dir: 1 | -1 }[] = [];
  const hx = p.helix;
  const pillars = parkingPillars(p);
  for (const level of [3, 4, 5])
    for (let a = p.amin + 6; a < p.amax - 2; a += 2.5)
      for (let b = -56, row = 0; b <= 56; b += 16, row++) {
        const ca = a + 1.25,
          cb = b + 2.5;
        if (![[-1.3, -2.6], [1.3, -2.6], [-1.3, 2.6], [1.3, 2.6]].every(([da, db]) => inRing(ca + da, cb + db, p.ring))) continue;
        if (Math.hypot(ca - hx.a, cb - hx.b) < hx.r1 + 3.5 || Math.hypot(ca - p.lift.a, cb - p.lift.b) < p.lift.r + 4.5) continue;
        if (ca > hx.a - 4 && ca < hx.a + 30 && cb < hx.b - hx.r1 + 1.5) continue;
        if (level < 5 && pillars.some(([pa, pb]) => Math.abs(pa - ca) < 1.7 && Math.abs(pb - cb) < 2.9)) continue;
        out.push({ a: ca, b: cb, level, dir: row % 2 ? 1 : -1 });
      }
  return out;
}

/** Os carros estacionados (no mundo: x, y, z, o rumo como o dos carros da rua, a cor): 70% dos lugares do G4, 55% dos
 * do G5 e 35% dos do terraço. */
export function parkedCars(p: MallPlan): { x: number; y: number; z: number; yaw: number; color: number }[] {
  const COLORS = [0xd8d8d4, 0x1f2023, 0x8c9096, 0x23364f, 0x7a1c1c, 0xb8b2a2, 0x2c4a3a, 0x4a4f57, 0xe8e8e4, 0x5a6c88];
  const h = (a: number, b: number, c: number) => {
    const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
    return v - Math.floor(v);
  };
  const out: { x: number; y: number; z: number; yaw: number; color: number }[] = [];
  for (const s of parkingBays(p)) {
    if (h(s.a, s.b, s.level) > [0.7, 0.55, 0.35][s.level - 3]) continue;
    const [dx, dz] = toXZ(p, 0, s.dir);
    out.push({ x: p.cx + s.a * p.ux + s.b * p.vx, y: p.base + LEVELS[s.level].y, z: p.cz + s.a * p.uz + s.b * p.vz, yaw: Math.atan2(-dx, -dz), color: COLORS[Math.floor(h(s.b, s.a, s.level + 9) * COLORS.length)] });
  }
  return out;
}

/** Os vasos grandes da praça de alimentação: à beira da esplanada, virados para o corredor, a cada 9 m. */
export function foodPlanters(p: MallPlan): P2[] {
  const out: P2[] = [];
  for (const [a0, a1, b0] of p.seating)
    for (let a = a0 + 4; a < a1 - 2; a += 9) if (!p.plazas.some(pz => Math.hypot(a - pz.a, b0 + 0.7 - pz.b) < pz.r + 1)) out.push([a, b0 + 0.7]);
  return out;
}

/** Os totens do diretório: em cada praça redonda (nos três pisos de lojas), a 1,5 m da borda, do lado de fora (o da
 * ilha é o do caminho da gente, que curva para lá); a direção (na, nb) é a da praça para o meio da ilha (as faces
 * olham para os dois lados dela). */
export function totems(p: MallPlan): { a: number; b: number; na: number; nb: number }[] {
  const ca = (p.aN + p.aS) / 2,
    cb = (p.bW + p.bE) / 2;
  return p.plazas.map(pz => {
    const l = Math.hypot(ca - pz.a, cb - pz.b) || 1;
    const na = (ca - pz.a) / l,
      nb = (cb - pz.b) / l;
    return { a: pz.a - na * (pz.r - 1.5), b: pz.b - nb * (pz.r - 1.5), na, nb };
  });
}

/** O texto do totem de um piso de lojas (o piso, o que há nele, o que há nos outros e o elevador). */
function totemTexture(level: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = '#16294a';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#f2c46b';
  g.fillRect(0, 0, c.width, 200);
  g.fillStyle = '#16294a';
  g.font = 'bold 110px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`PISO ${level + 1}`, 256, 104);
  const lines = [
    ['Lojas · Âncoras', 'Piso 3 ↑ Praça de alimentação', 'Piso 3 ↑ Cine Aldeia', 'Elevador ↑ G4 · G5 · Terraço', 'Sanitários'],
    ['Lojas', 'Piso 3 ↑ Praça de alimentação', 'Piso 3 ↑ Cine Aldeia', 'Elevador ↑ G4 · G5 · Terraço', 'Sanitários'],
    ['Praça de alimentação', 'Cine Aldeia', 'Lojas', 'Elevador ↑ G4 · G5 · Terraço', 'Sanitários']
  ][level];
  g.fillStyle = '#ffffff';
  g.textAlign = 'left';
  lines.forEach((l, i) => {
    g.font = `${i === 0 ? 'bold ' : ''}${l.length > 22 ? 34 : 44}px sans-serif`;
    g.fillText(l, 36, 300 + i * 150);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(36, 370 + i * 150, 440, 3);
    g.fillStyle = '#ffffff';
  });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/** As mesas da praça de alimentação (o centro de cada uma; quatro cadeiras a 0,72 m, ao longo de a e de b). */
export function foodTables(p: MallPlan): P2[] {
  const out: P2[] = [];
  for (const [a0, a1, b0, b1] of p.seating)
    for (let a = a0 + 1.5; a < a1 - 1; a += 2.6)
      for (let b = b0 + 1.5; b < b1 - 1; b += 2.4) if (!p.plazas.some(pz => Math.hypot(a - pz.a, b - pz.b) < pz.r + 1)) out.push([a, b]);
  return out;
}

/** As paragens do elevador (os pisos, a subir e a descer) e o estado dele no tempo t (s): a cota da cabina e o piso
 * em que está parado (−1 a andar). 1,6 m/s, 6 s em cada piso, a arrancar e a parar devagar. */
export const LIFT_STOPS = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];
export function liftState(t: number): { y: number; stop: number } {
  const SPEED = 1.6,
    DWELL = 6;
  const n = LIFT_STOPS.length;
  let total = 0;
  for (let i = 0; i < n; i++) total += DWELL + Math.abs(LEVELS[LIFT_STOPS[(i + 1) % n]].y - LEVELS[LIFT_STOPS[i]].y) / SPEED;
  let u = ((t % total) + total) % total;
  for (let i = 0; i < n; i++) {
    const a = LEVELS[LIFT_STOPS[i]].y,
      b = LEVELS[LIFT_STOPS[(i + 1) % n]].y;
    if (u < DWELL) return { y: a, stop: LIFT_STOPS[i] };
    u -= DWELL;
    const d = Math.abs(b - a) / SPEED;
    if (u < d) {
      const s = u / d;
      return { y: a + (b - a) * s * s * (3 - 2 * s), stop: -1 };
    }
    u -= d;
  }
  return { y: 0, stop: 0 };
}

/** A meia largura do corredor dos carros no L1, da porta à hélice (entre duas paredes: os carros não entram nas lojas). */
export const PASSAGE = 3.2;

/** As duas paredes do corredor dos carros no L1: de onde à porta (b na fachada) até à volta da hélice. */
export function passageWalls(p: MallPlan): [number, number, number, number][] {
  const hx = p.helix;
  const re = hx.r1 + 1.2;
  const bIn = hx.b - Math.sqrt(re * re - PASSAGE * PASSAGE);
  return [-1, 1].map(s => [hx.a + s * PASSAGE, p.helixDoor.b - 0.3, hx.a + s * PASSAGE, bIn] as [number, number, number, number]);
}

/** Se a volta da hélice está fechada no piso `level`, no ângulo `ang` (à volta do centro dela): no L1 abre-se a
 * passagem para a porta dos carros (no ângulo de partida), no L2 e no L3 fecha-se toda, e nos pisos de estacionamento
 * e no terraço abre-se onde a rampa chega à cota do piso (a guarda da rampa abre aí também). */
export function helixClosed(p: MallPlan, level: number, ang: number): boolean {
  const HELIX_GATE = Math.asin(PASSAGE / (p.helix.r1 + 1.2));
  const hx = p.helix;
  const T = Math.PI * 2;
  const rel = (((ang - hx.start) % T) + T) % T;
  if (level === 0) return rel > HELIX_GATE && rel < T - HELIX_GATE;
  if (level <= 2) return true;
  const y = LEVELS[level].y;
  for (let n = 0; n <= Math.ceil(hx.turns); n++) {
    if (rel + n * T > hx.turns * T) break;
    const yr = helixY(p, rel + n * T);
    if (yr - y > -0.9 && yr - y < 0.6) return false;
  }
  return true;
}

/** Local (a, b) para o referencial do grupo (x, z do mundo menos o centro). */
const toXZ = (p: MallPlan, a: number, b: number): P2 => [a * p.ux + b * p.vx, a * p.uz + b * p.vz];

// (as cores entram lineares no shader: o granito bordô das fotos é escuro, o vidro verde-azulado quase preto de dia)
const GRANITE: RGB = [0.13, 0.04, 0.03];
const GRANITE_LIGHT: RGB = [0.2, 0.07, 0.05];
const CREAM: RGB = [0.7, 0.66, 0.58];
const CREAM_SHADE: RGB = [0.6, 0.57, 0.5];
const GLASS: RGB = [0.04, 0.09, 0.1];
const FRAME: RGB = [0.45, 0.47, 0.48];
const DARK: RGB = [0.08, 0.09, 0.1];

/** Uma caixa no referencial local (centro a, b; comprimento ao longo de a; largura ao longo de b), rodada pelo eixo. */
function lbox(parts: Parts, p: MallPlan, a: number, b: number, y: number, la: number, lb: number, h: number, color: RGB, extra: { glow?: number; surf?: number; yaw?: number } = {}): void {
  const [x, z] = toXZ(p, a, b);
  const yaw = Math.atan2(p.ux, p.uz) + (extra.yaw ?? 0);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1));
  parts.push({ geo: new THREE.BoxGeometry(lb, h, la), color, m, glow: extra.glow, surf: extra.surf });
}

/** Uma caixa ao longo de um lado do contorno (de P a Q, em local), afastada `off` para fora. */
function edgeBox(parts: Parts, p: MallPlan, P: P2, Q: P2, t0: number, t1: number, off: number, y0: number, y1: number, thick: number, color: RGB, surf?: number, glow?: number): void {
  const da = Q[0] - P[0],
    db = Q[1] - P[1];
  const L = Math.hypot(da, db);
  if (L < 1e-3 || t1 <= t0) return;
  const ta = da / L,
    tb = db / L;
  // a normal para fora, pelo sentido do contorno (o teste de um ponto ao lado falhava nos lados compridos e quase
  // retos: a corda passava por dentro e os dois lados davam "dentro"; a parede do norte ficava para dentro)
  const na = p.orient > 0 ? tb : -tb,
    nb = p.orient > 0 ? -ta : ta;
  const s = (t0 + t1) / 2;
  const ca = P[0] + ta * s + na * off,
    cb = P[1] + tb * s + nb * off;
  const [x, z] = toXZ(p, ca, cb);
  const [wx, wz] = toXZ(p, ta, tb);
  const yaw = Math.atan2(wx, wz);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1));
  parts.push({ geo: new THREE.BoxGeometry(thick, y1 - y0, t1 - t0), color, m, surf, glow });
}

/** Junta os lados quase alinhados do contorno (os cantos arredondados ficam em lados curtos); um lado acaba quando
 * vira mais de 7° ou quando a corda se afasta mais de 0,3 m de algum ponto do contorno entre as pontas (uma curva
 * suave juntava-se toda numa corda que passava por dentro). */
function sides(ring: P2[]): [P2, P2][] {
  const out: [P2, P2][] = [];
  let si = 0;
  const dev = (i0: number, i1: number) => {
    const [a0, b0] = ring[i0 % ring.length],
      [a1, b1] = ring[i1 % ring.length];
    const L = Math.hypot(a1 - a0, b1 - b0) || 1;
    let m = 0;
    for (let k = i0 + 1; k < i1; k++) {
      const [a, b] = ring[k % ring.length];
      m = Math.max(m, Math.abs((a - a0) * (b1 - b0) - (b - b0) * (a1 - a0)) / L);
    }
    return m;
  };
  for (let i = 1; i <= ring.length; i++) {
    const prev = ring[i - 1],
      cur = ring[i % ring.length],
      next = ring[(i + 1) % ring.length];
    const d1 = [cur[0] - prev[0], cur[1] - prev[1]],
      d2 = [next[0] - cur[0], next[1] - cur[1]];
    const ang = Math.abs(Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]));
    const breakHere = ang > 0.12 || i === ring.length || dev(si, i + 1) > 0.3;
    if (breakHere) {
      const start = ring[si % ring.length];
      if (Math.hypot(cur[0] - start[0], cur[1] - start[1]) > 0.05) out.push([start, cur]);
      si = i;
    }
  }
  return out;
}

const GLASS_GRID: RGB = [0.05, 0.12, 0.13];
const GLASS_TOP: RGB = [0.07, 0.15, 0.17];
const STEEL: RGB = [0.5, 0.52, 0.54];
const HEDGE: RGB = [0.13, 0.25, 0.08];
const PORTAL: RGB = [0.8, 0.8, 0.78];
const POT: RGB = [0.24, 0.12, 0.08];

/** Um anel de caixas à volta de (ca, cb): raio r, de y0 a y1, espessura th; keep(ângulo) escolhe os gomos. */
function ringParts(parts: Parts, p: MallPlan, ca: number, cb: number, r: number, y0: number, y1: number, th: number, color: RGB, opts: { surf?: number; glow?: number; seg?: number; keep?: (t: number) => boolean } = {}): void {
  const seg = opts.seg ?? 24;
  for (let k = 0; k < seg; k++) {
    const t0 = (k / seg) * Math.PI * 2,
      t1 = ((k + 1) / seg) * Math.PI * 2,
      tm = (t0 + t1) / 2;
    if (opts.keep && !opts.keep(tm)) continue;
    const [x, z] = toXZ(p, ca + Math.cos(tm) * r, cb + Math.sin(tm) * r);
    const [wx, wz] = toXZ(p, -Math.sin(tm), Math.cos(tm));
    parts.push({ geo: new THREE.BoxGeometry(th, y1 - y0, r * (t1 - t0) + 0.04), color, surf: opts.surf, glow: opts.glow, m: new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(wx, wz), 0)), new THREE.Vector3(1, 1, 1)) });
  }
}

/** Se o ângulo t (à volta do elevador) está na porta dele (±0,5 rad). */
export function liftDoorAt(p: MallPlan, t: number): boolean {
  const d = Math.abs(((t - p.lift.door + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return d < 0.5;
}

/** A cabina do elevador (no referencial dela: o centro do poço, o chão a 0): o chão, a luz do teto, o vidro até à
 * cintura com o corrimão, o painel do fundo; a porta virada para p.lift.door. O grupo move-se (world/mall.ts). */
function liftCab(p: MallPlan, material: THREE.Material): THREE.Mesh {
  const parts: Parts = [];
  const L = p.lift;
  // (no referencial do grupo do shopping, com o centro do poço na origem: toXZ só roda)
  const keep = (t: number) => !liftDoorAt(p, t);
  const disc = (r: number, y: number, h: number, color: RGB, extra: { glow?: number; surf?: number } = {}) => parts.push({ geo: new THREE.CylinderGeometry(r, r, h, 24), color, glow: extra.glow, surf: extra.surf, m: new THREE.Matrix4().makeTranslation(0, y, 0) });
  disc(L.r - 0.08, -0.04, 0.08, [0.55, 0.55, 0.57], { surf: 3 });
  disc(L.r - 0.08, 2.62, 0.08, [0.85, 0.85, 0.85]);
  disc(L.r - 0.5, 2.56, 0.03, [1, 0.97, 0.9], { glow: 1.3 });
  ringParts(parts, p, 0, 0, L.r - 0.1, 0.05, 1.0, 0.04, [0.45, 0.6, 0.62], { surf: 2, keep });
  ringParts(parts, p, 0, 0, L.r - 0.12, 0.98, 1.04, 0.08, FRAME, { surf: 3, keep });
  // o painel do fundo (o lado oposto à porta)
  ringParts(parts, p, 0, 0, L.r - 0.1, 1.0, 2.6, 0.05, [0.3, 0.32, 0.34], { surf: 3, keep: t => Math.abs(((t - L.door + Math.PI * 2) % (Math.PI * 2)) - Math.PI) < 1.0 });
  const mesh = new THREE.Mesh(merge(parts), material);
  return mesh;
}

/** Uma barra de A a B (local a, b, y), de secção quadrada (as treliças). */
function beam(parts: Parts, p: MallPlan, A: [number, number, number], B: [number, number, number], thick: number, color: RGB, surf?: number): void {
  const [ax, az] = toXZ(p, A[0], A[1]),
    [bx, bz] = toXZ(p, B[0], B[1]);
  const d = new THREE.Vector3(bx - ax, B[2] - A[2], bz - az);
  const L = d.length();
  if (L < 1e-3) return;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.divideScalar(L));
  parts.push({ geo: new THREE.BoxGeometry(thick, thick, L), color, surf, m: new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (A[2] + B[2]) / 2, (az + bz) / 2), q, new THREE.Vector3(1, 1, 1)) });
}

/** Um pano de vidro em grelha num lado (de t0 a t1, de y0 a y1, recuado `off`): o vidro e os caixilhos claros. */
function gridGlass(parts: Parts, p: MallPlan, P: P2, Q: P2, t0: number, t1: number, y0: number, y1: number, off: number, cell: number, glass: RGB, lit?: { g: number; split?: number; hi?: number }): void {
  // (lit: aceso de noite por dentro, surf 9; com split, por cima dele (o estacionamento) com a força hi)
  if (lit && lit.split !== undefined && lit.split > y0 && lit.split < y1) {
    edgeBox(parts, p, P, Q, t0, t1, off, y0, lit.split, 0.1, glass, 9, lit.g);
    edgeBox(parts, p, P, Q, t0, t1, off, lit.split, y1, 0.1, glass, 9, lit.hi ?? lit.g);
  } else edgeBox(parts, p, P, Q, t0, t1, off, y0, y1, 0.1, glass, lit ? 9 : 2, lit?.g);
  const nx = Math.max(1, Math.round((t1 - t0) / cell)),
    ny = Math.max(1, Math.round((y1 - y0) / cell));
  for (let i = 0; i <= nx; i++) {
    const x = t0 + (i * (t1 - t0)) / nx;
    edgeBox(parts, p, P, Q, Math.max(t0, x - 0.05), Math.min(t1, x + 0.05), off + 0.07, y0, y1, 0.1, FRAME, 3);
  }
  for (let j = 0; j <= ny; j++) {
    const y = y0 + (j * (y1 - y0)) / ny;
    edgeBox(parts, p, P, Q, t0, t1, off + 0.07, Math.max(y0, y - 0.05), Math.min(y1, y + 0.05), 0.1, FRAME, 3);
  }
}

type BayKind = 'normal' | 'oeste' | 'carros' | 'arco';
/** Os vãos de um lado: as portas (de oeste, dos carros, do norte) num vão só delas, centrado na porta (as aberturas da
 * colisão, world/mall.ts, ficam no mesmo sítio), e o resto em vãos de ~7,8 m. */
function bays(L: number, fixed: { t: number; w: number; kind: BayKind }[]): { t0: number; t1: number; kind: BayKind }[] {
  const out: { t0: number; t1: number; kind: BayKind }[] = [];
  const fill = (a: number, b: number) => {
    if (b - a < 0.05) return;
    const n = Math.max(1, Math.round((b - a) / 7.8));
    for (let i = 0; i < n; i++) out.push({ t0: a + ((b - a) * i) / n, t1: a + ((b - a) * (i + 1)) / n, kind: 'normal' });
  };
  let cur = 0;
  for (const f of [...fixed].sort((x, y) => x.t - y.t)) {
    const s0 = Math.max(cur, f.t - f.w / 2),
      s1 = Math.min(L, f.t + f.w / 2);
    if (s1 - s0 < 2) continue;
    fill(cur, s0);
    out.push({ t0: s0, t1: s1, kind: f.kind });
    cur = s1;
  }
  fill(cur, L);
  return out;
}

/** O exterior: embasamento, corpo, faixas de vidro, janelas altas, faixa de janelas, platibanda, as portas e o tambor
 * da esquina. A fachada de oeste (a da Rua Barão de São Francisco, auditoria/trabalho/fotos/blv) tem o embasamento de
 * granito até ao L2, com janelas em grelha, e por cima as pilastras creme com os panos de vidro em grelha entre elas;
 * na ponta sul as pilastras sobem acima da platibanda, com treliças de aço. O norte tem a entrada em arco. */
function exterior(p: MallPlan): THREE.BufferGeometry {
  const parts: Parts = [];
  const top = LEVELS[5].y;
  const H = p.height;
  const GB = 9.4;
  for (const [P, Q] of sides(p.ring)) {
    const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
    // perto do tambor da esquina não há fachada (o tambor tapa)
    const mid: P2 = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2];
    if (Math.hypot(mid[0] - p.drum.a, mid[1] - p.drum.b) < p.drum.r - 1 && L < p.drum.r * 2) continue;
    if (L < 6) {
      // lados curtos (os cantos arredondados): só a parede, nos dois materiais
      edgeBox(parts, p, P, Q, 0, L, 0.2, 0, 5.5, 0.5, GRANITE, 1);
      edgeBox(parts, p, P, Q, 0, L, 0.1, 5.5, H, 0.4, CREAM);
      continue;
    }
    const ta = (Q[0] - P[0]) / L,
      tb = (Q[1] - P[1]) / L;
    const na = p.orient > 0 ? tb : -tb,
      nb = p.orient > 0 ? -ta : ta;
    const west = nb < -0.8;
    // as portas deste lado
    const fixed: { t: number; w: number; kind: BayKind }[] = [];
    for (const [door, w, kind] of [
      [p.westDoor, 12, 'oeste'],
      [p.helixDoor, 9, 'carros'],
      [p.northDoor, 8, 'arco']
    ] as [{ a: number; b: number }, number, BayKind][]) {
      const t = (door.a - P[0]) * ta + (door.b - P[1]) * tb;
      const dn = Math.abs((door.a - P[0]) * na + (door.b - P[1]) * nb);
      if (dn < 1.5 && t > -1 && t < L + 1) fixed.push({ t, w, kind });
    }
    const at = (t: number, off: number): P2 => [P[0] + ta * t + na * off, P[1] + tb * t + nb * off];
    for (const { t0, t1, kind } of bays(L, fixed)) {
      const ma = P[0] + (ta * (t0 + t1)) / 2,
        mb = P[1] + (tb * (t0 + t1)) / 2;
      const seed = Math.abs(Math.round(P[0] * 7 + P[1] * 13 + t0 * 31));
      // a força da luz de dentro, de noite, deste vão (umas lojas mais acesas do que outras)
      const v = 0.8 + 0.4 * ((seed * 0.618) % 1);
      // a parte de oeste junto do tambor fica como nas fotos da esquina (o corpo creme com a janela em arco)
      const street = west && Math.hypot(ma - p.drum.a, mb - p.drum.b) > p.drum.r + 22;
      const gb = street ? GB : 5.5;
      if (t1 - t0 < 4) {
        edgeBox(parts, p, P, Q, t0, t1, 0.2, 0, gb, 0.5, GRANITE, 1);
        edgeBox(parts, p, P, Q, t0, t1, 0.1, gb, top, 0.4, CREAM);
        continue;
      }
      if (kind === 'oeste') {
        // a entrada de oeste (a do semicírculo da planta): o vão de vidro com as portas, sem o embasamento
        edgeBox(parts, p, P, Q, t0, t1, -0.6, 0, 0.12, 0.1, GRANITE_LIGHT, 1);
        edgeBox(parts, p, P, Q, t0, t1, -0.6, 3.6, gb, 0.4, GRANITE, 1);
        for (let x = t0; x <= t1 + 1e-3; x += (t1 - t0) / 4) edgeBox(parts, p, P, Q, x - 0.06, x + 0.06, -0.6, 0, 3.6, 0.14, FRAME, 3);
      } else if (kind === 'carros') {
        // a "Saída de Veículos": o vão aberto com o pórtico branco (o letreiro é à parte, em textPanel)
        edgeBox(parts, p, P, Q, t0, t0 + 1.4, 0.35, 0, gb, 0.7, GRANITE, 1);
        edgeBox(parts, p, P, Q, t1 - 1.4, t1, 0.35, 0, gb, 0.7, GRANITE, 1);
        edgeBox(parts, p, P, Q, t0 + 1.4, t0 + 1.9, 0.5, 0, 4.6, 0.5, PORTAL);
        edgeBox(parts, p, P, Q, t1 - 1.9, t1 - 1.4, 0.5, 0, 4.6, 0.5, PORTAL);
        edgeBox(parts, p, P, Q, t0 + 1.4, t1 - 1.4, 0.5, 4.6, 5.6, 0.6, PORTAL);
        edgeBox(parts, p, P, Q, t0 + 1.4, t1 - 1.4, 0.25, 5.6, gb, 0.5, GRANITE, 1);
        // as faixas amarelas e pretas no chão da saída
        for (let x = t0 + 2; x < t1 - 2; x += 0.8) edgeBox(parts, p, P, Q, x, x + 0.4, 0.2, 0, 0.03, 1.2, [0.75, 0.6, 0.05]);
      } else if (kind === 'arco') {
        // a entrada do norte: o pórtico de granito com o arco de volta inteira, recuado, e o letreiro por cima
        const tc = (t0 + t1) / 2,
          R = 3.0,
          spring = 3.6;
        const g2 = 9.6;
        edgeBox(parts, p, P, Q, t0, tc - R, 0.45, 0, g2, 0.9, GRANITE, 1);
        edgeBox(parts, p, P, Q, tc + R, t1, 0.45, 0, g2, 0.9, GRANITE, 1);
        for (let k = 0; k < 10; k++) {
          const y = spring + (k * R) / 10,
            hwk = R * Math.sqrt(Math.max(0, 1 - ((k + 0.5) / 10) ** 2));
          edgeBox(parts, p, P, Q, tc - R, tc - hwk, 0.45, y, y + R / 10, 0.9, GRANITE, 1);
          edgeBox(parts, p, P, Q, tc + hwk, tc + R, 0.45, y, y + R / 10, 0.9, GRANITE, 1);
          // o vidro do arco (o meio-círculo por cima das portas), recuado
          edgeBox(parts, p, P, Q, tc - hwk, tc + hwk, -1.0, y, y + R / 10, 0.08, GLASS, 9, 0.8);
        }
        edgeBox(parts, p, P, Q, tc - R, tc + R, 0.45, spring + R, g2, 0.9, GRANITE, 1);
        // a moldura do arco (uma aduela mais clara) e a bandeira de vidro por cima das portas abertas
        edgeBox(parts, p, P, Q, tc - R, tc + R, -1.0, 2.9, spring, 0.08, GLASS, 9, 0.8);
        edgeBox(parts, p, P, Q, tc - R, tc + R, -0.95, 2.8, 2.95, 0.14, FRAME, 3);
        for (const x of [tc - R, tc + R]) edgeBox(parts, p, P, Q, x - 0.08, x + 0.08, -0.95, 0, spring, 0.14, FRAME, 3);
        edgeBox(parts, p, P, Q, t0, t1, 0.95, g2 - 0.4, g2, 0.3, GRANITE_LIGHT, 1);
        edgeBox(parts, p, P, Q, t0, t1, 0.1, g2, top, 0.4, CREAM);
      } else {
        // o embasamento: granito polido, com o painel cego creme recuado no meio (ou a montra de vidro, ou a porta verde)
        edgeBox(parts, p, P, Q, t0, t1, 0.25, 0, 0.6, 0.6, GRANITE_LIGHT, 1);
        edgeBox(parts, p, P, Q, t0, t0 + 1.1, 0.35, 0, gb, 0.7, GRANITE, 1);
        edgeBox(parts, p, P, Q, t1 - 1.1, t1, 0.35, 0, gb, 0.7, GRANITE, 1);
        edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.25, 4.3, 5.5, 0.5, GRANITE, 1);
        const shopFront = seed % 3 === 0;
        if (shopFront) {
          edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.05, 0.6, 4.3, 0.12, GLASS, 9, 0.75 * v);
          for (let x = t0 + 1.1; x <= t1 - 1.1 + 1e-3; x += (t1 - t0 - 2.2) / 3) edgeBox(parts, p, P, Q, x - 0.05, x + 0.05, 0.12, 0.6, 4.3, 0.14, FRAME, 3);
        } else if (seed % 5 === 1 && !street) {
          // a porta de enrolar verde (cargas)
          edgeBox(parts, p, P, Q, t0 + 1.4, t1 - 1.4, 0.1, 0.6, 3.6, 0.15, [0.12, 0.42, 0.2]);
          for (let y = 0.8; y < 3.6; y += 0.25) edgeBox(parts, p, P, Q, t0 + 1.4, t1 - 1.4, 0.19, y, y + 0.04, 0.04, [0.09, 0.32, 0.15]);
          edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.0, 3.6, 4.3, 0.2, CREAM_SHADE);
        } else edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.0, 0.6, 4.3, 0.2, CREAM_SHADE);
        if (street) {
          // o L2 ainda no granito: a janela recuada em grelha, entre a faixa de baixo e a de cima
          edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.25, 5.5, 5.9, 0.5, GRANITE, 1);
          gridGlass(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 5.9, 8.7, -0.15, 1.3, GLASS_GRID, { g: 0.7 * v });
          edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.25, 8.7, GB, 0.5, GRANITE, 1);
          // a sebe no canteiro baixo de granito, encostada ao embasamento (as fotos da Barão de São Francisco)
          edgeBox(parts, p, P, Q, t0 + 0.4, t1 - 0.4, 0.95, 0, 0.45, 1.3, GRANITE_LIGHT, 1);
          edgeBox(parts, p, P, Q, t0 + 0.5, t1 - 0.5, 0.95, 0.45, 1.25, 1.1, HEDGE, 6);
        }
      }
      if (street && kind !== 'arco') {
        // o corpo da rua: as pilastras creme salientes e, entre elas, o pano de vidro em grelha; na ponta sul as
        // pilastras sobem acima da platibanda, ligadas por uma treliça de aço
        const south = ma < p.aS - 10;
        const pilTop = south ? H + 3.2 : top;
        edgeBox(parts, p, P, Q, t0, t0 + 1.5, 0.6, GB, pilTop, 1.2, CREAM);
        edgeBox(parts, p, P, Q, t1 - 1.5, t1, 0.6, GB, pilTop, 1.2, CREAM);
        if (south) for (const x of [t0, t1 - 1.5]) edgeBox(parts, p, P, Q, x - 0.05, x + 1.55, 0.6, pilTop, pilTop + 0.25, 1.3, CREAM_SHADE);
        edgeBox(parts, p, P, Q, t0 + 1.5, t1 - 1.5, 0.1, GB, GB + 0.4, 0.4, CREAM_SHADE);
        gridGlass(parts, p, P, Q, t0 + 1.5, t1 - 1.5, GB + 0.4, 22.4, -0.2, 1.35, GLASS_GRID, { g: 0.7 * v, split: LEVELS[3].y, hi: 0.3 * v });
        edgeBox(parts, p, P, Q, t0 + 1.5, t1 - 1.5, 0.1, 22.4, top, 0.4, CREAM);
        if (south) {
          const ya = H + 1.3,
            yb = H + 2.9;
          const s0 = t0 + 1.5,
            s1 = t1 - 1.5;
          const A = at(s0, 0.6),
            B = at(s1, 0.6);
          beam(parts, p, [A[0], A[1], ya], [B[0], B[1], ya], 0.16, STEEL, 3);
          beam(parts, p, [A[0], A[1], yb], [B[0], B[1], yb], 0.16, STEEL, 3);
          const n = 4;
          for (let i = 0; i < n; i++) {
            const u0 = at(s0 + ((s1 - s0) * i) / n, 0.6),
              u1 = at(s0 + ((s1 - s0) * (i + 1)) / n, 0.6);
            beam(parts, p, [u0[0], u0[1], i % 2 ? yb : ya], [u1[0], u1[1], i % 2 ? ya : yb], 0.1, STEEL, 3);
            if (i) beam(parts, p, [u0[0], u0[1], ya], [u0[0], u0[1], yb], 0.1, STEEL, 3);
          }
        }
      } else if (kind !== 'arco') {
        // o corpo: as pilastras salientes e, entre elas, a parede creme, a faixa de pano de vidro ou a janela em arco
        edgeBox(parts, p, P, Q, t0, t0 + 1.3, 0.45, 5.5, top, 0.9, CREAM);
        edgeBox(parts, p, P, Q, t1 - 1.3, t1, 0.45, 5.5, top, 0.9, CREAM);
        // (a oeste, junto do tambor, como na foto da esquina `mly-00`: a janela alta em arco no vão ao lado dele e as faixas
        // de vidro a seguir; nos outros lados, conforme o vão)
        const nearDrum = west ? Math.hypot(ma - p.drum.a, mb - p.drum.b) : Infinity;
        const glass = kind === 'normal' && (west ? nearDrum >= p.drum.r + 9 : seed % 4 === 2);
        const arch = kind === 'normal' && (west ? nearDrum < p.drum.r + 9 : seed % 4 === 0);
        const square = kind === 'normal' && seed % 4 === 1 && !west;
        if (glass) {
          edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 0.1, 5.5, 7.5, 0.4, CREAM);
          gridGlass(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 7.5, 21, -0.2, 1.5, GLASS, { g: 0.65 * v, split: LEVELS[3].y, hi: 0.3 * v });
          edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 0.1, 21, top, 0.4, CREAM);
        } else if (arch) {
          // a janela alta com o topo em arco (aproximado por degraus de vidro)
          edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 0.1, 5.5, top, 0.4, CREAM);
          const w = t1 - t0 - 3.6;
          const c = (t0 + t1) / 2;
          edgeBox(parts, p, P, Q, c - w / 2, c + w / 2, 0.16, 9, 16, 0.06, GLASS, 9, 0.6 * v);
          for (let k = 0; k < 8; k++) {
            const yy = 16 + (k * w) / 16;
            const hw = (w / 2) * Math.sqrt(Math.max(0, 1 - ((k + 0.5) / 8) ** 2));
            edgeBox(parts, p, P, Q, c - hw, c + hw, 0.16, yy, yy + w / 16, 0.06, GLASS, 9, 0.35 * v);
          }
          for (const x of [c - w / 6, c + w / 6]) edgeBox(parts, p, P, Q, x - 0.05, x + 0.05, 0.2, 9, 16 + w / 2 - 0.3, 0.06, FRAME, 3);
          for (const y of [11.3, 13.6]) edgeBox(parts, p, P, Q, c - w / 2, c + w / 2, 0.2, y - 0.05, y + 0.05, 0.06, FRAME, 3);
          edgeBox(parts, p, P, Q, c - w / 2 - 0.15, c + w / 2 + 0.15, 0.2, 8.8, 9, 0.1, FRAME, 3);
        } else if (square) {
          // as janelas quadradas em grelha do lado norte (2 × 2 m, duas por piso de lojas)
          edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 0.1, 5.5, top, 0.4, CREAM);
          const c = (t0 + t1) / 2;
          for (const y of [7.2, 12.7]) gridGlass(parts, p, P, Q, c - 1.1, c + 1.1, y, y + 2.2, 0.0, 0.75, GLASS_GRID, { g: 0.6 * v });
        } else edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 0.1, 5.5, top, 0.4, CREAM);
      }
      // a faixa de janelas pequenas debaixo da platibanda
      if (!street) for (let x = t0 + 1.6; x + 0.9 <= t1 - 1.4; x += 1.5) edgeBox(parts, p, P, Q, x, x + 0.9, 0.32, 21.9, 22.9, 0.05, GLASS, 9, 0.3);
    }
    // os projetores no chão, a 2,5 m das fachadas de oeste e de norte (as luzes deles estão em mallLamps)
    if (L >= 10 && (nb < -0.8 || na > 0.8))
      for (let t = 6; t < L - 4; t += 16) {
        const [la, lb] = at(t, 2.5);
        lbox(parts, p, la, lb, 0, 0.4, 0.4, 0.22, [0.25, 0.25, 0.27], { surf: 3 });
        lbox(parts, p, la, lb, 0.22, 0.3, 0.3, 0.03, [1, 0.93, 0.78], { glow: 0.9 });
      }
    // a cornija e a platibanda
    edgeBox(parts, p, P, Q, 0, L, 0.6, top, top + 0.35, 1.2, CREAM_SHADE);
    edgeBox(parts, p, P, Q, 0, L, 0.3, top + 0.35, H, 0.45, CREAM);
  }
  // o tambor da esquina (as fotos da esquina): o embasamento de granito com as janelas altas e a porta, o vidro do L2,
  // a faixa saliente do letreiro, o vidro do L3, a cornija funda e, por cima, o tambor de vidro em grelha, mais estreito
  const d = p.drum;
  const out = Math.atan2(d.b, d.a);
  const SEG = 36;
  // (a metade de dentro do contorno fica dentro do prédio: não se desenha, como na colisão)
  const inner = (tm: number) => {
    const ma = d.a + Math.cos(tm) * d.r,
      mb = d.b + Math.sin(tm) * d.r;
    return inRing(ma, mb, p.ring) && Math.hypot(ma, mb) < Math.hypot(d.a, d.b);
  };
  const arc = (r: number, y0: number, y1: number, color: RGB, surf?: number, th = 0.4, seg = SEG, keep: (tm: number) => boolean = () => true, glow?: number) => {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2,
        a1 = ((k + 1) / seg) * Math.PI * 2;
      if (!keep((a0 + a1) / 2) || inner((a0 + a1) / 2)) continue;
      const rr = r - th / 2 + 0.2;
      const P: P2 = [d.a + Math.cos(a0) * rr, d.b + Math.sin(a0) * rr],
        Q: P2 = [d.a + Math.cos(a1) * rr, d.b + Math.sin(a1) * rr];
      const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
      const [x, z] = toXZ(p, (P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2);
      const [wx, wz] = toXZ(p, Q[0] - P[0], Q[1] - P[1]);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(wx, wz), 0)), new THREE.Vector3(1, 1, 1));
      parts.push({ geo: new THREE.BoxGeometry(th, y1 - y0, L + 0.05 + th * 0.18), color, m, surf, glow });
    }
  };
  const angDiff = (tm: number) => Math.abs(((tm - out + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const isDoor = (tm: number) => angDiff(tm) < 0.36;
  // (as fotos: o granito domina, com uma janela alta e estreita a cada quatro gomos)
  const isPier = (tm: number) => !isDoor(tm) && Math.round((tm / (Math.PI * 2)) * SEG - 0.5) % 4 !== 1;
  // o térreo: pilares de granito, janelas altas recuadas, e a porta (vão aberto com a bandeira de vidro)
  arc(d.r + 0.2, 0, 6.8, GRANITE, 1, 0.6, SEG, isPier);
  arc(d.r + 0.2, 0, 0.9, GRANITE_LIGHT, 1, 0.6, SEG, tm => !isPier(tm) && !isDoor(tm));
  arc(d.r - 0.2, 0.9, 5.4, GLASS, 9, 0.1, SEG, tm => !isPier(tm) && !isDoor(tm), 0.6);
  arc(d.r + 0.2, 5.4, 6.8, GRANITE, 1, 0.6, SEG, tm => !isPier(tm));
  arc(d.r - 0.2, 3.4, 5.4, GLASS, 9, 0.1, SEG, isDoor, 0.85);
  arc(d.r + 0.5, 6.8, 7.5, GRANITE_LIGHT, 1, 1.0);
  // o L2 e o L3 de vidro, a faixa do letreiro e a cornija funda (uma pala de 2 m)
  arc(d.r - 0.3, 7.5, 11, GLASS_TOP, 9, 0.1, SEG, undefined, 0.8);
  arc(d.r + 1.6, 11, 13.2, GRANITE, 1, 2.0);
  arc(d.r - 0.2, 13.2, 16.4, GLASS_TOP, 9, 0.1, SEG, undefined, 0.8);
  arc(d.r + 2.2, 16.4, 17.8, GRANITE, 1, 2.6);
  // o tambor de cima: vidro em grelha de quadrados, a coroa creme e a tampa
  arc(d.r - 1.6, 17.8, 24.8, GLASS_TOP, 9, 0.1, 40, undefined, 0.55);
  arc(d.r - 1.4, 24.8, 25.5, CREAM_SHADE, 0, 0.6, 40);
  {
    const [x, z] = toXZ(p, d.a, d.b);
    parts.push({ geo: new THREE.CylinderGeometry(d.r - 1.5, d.r - 1.5, 0.3, 40), color: CREAM_SHADE, m: new THREE.Matrix4().makeTranslation(x, 25.3, z) });
  }
  // os montantes e as travessas dos vidros curvos
  const mull = (r: number, y0: number, y1: number, n: number, rows: number[]) => {
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2;
      if (inner(ang)) continue;
      const [x, z] = toXZ(p, d.a + Math.cos(ang) * r, d.b + Math.sin(ang) * r);
      parts.push({ geo: new THREE.BoxGeometry(0.12, y1 - y0, 0.12), color: FRAME, surf: 3, m: new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z) });
    }
    for (const y of rows) arc(r - 0.15, y - 0.05, y + 0.05, FRAME, 3, 0.1, n);
  };
  // (por fora do vidro: o vidro de arc(r) fica a r - 0,05 m)
  mull(d.r - 0.05, 7.5, 11, 28, [9.2]);
  mull(d.r + 0.05, 13.2, 16.4, 28, [14.8]);
  mull(d.r - 1.35, 17.8, 24.8, 40, [19.2, 20.6, 22.0, 23.4]);
  // o chão do tambor (a parte fora do contorno: o resto é a laje do L1)
  {
    const [x, z] = toXZ(p, d.a, d.b);
    parts.push({ geo: new THREE.CylinderGeometry(d.r - 0.1, d.r - 0.1, 0.12, 36), color: [0.78, 0.75, 0.7], surf: 7, m: new THREE.Matrix4().makeTranslation(x, -0.04, z) });
  }
  // os vasos grandes com as árvores pequenas, dos dois lados da porta (as árvores são à parte, em mallPlants)
  for (const s of [-1, 1]) {
    const ang = out + s * 0.62;
    const [x, z] = toXZ(p, d.a + Math.cos(ang) * (d.r + 2.4), d.b + Math.sin(ang) * (d.r + 2.4));
    parts.push({ geo: new THREE.CylinderGeometry(0.75, 0.6, 1.0, 16), color: POT, m: new THREE.Matrix4().makeTranslation(x, 0.5, z) });
  }
  // a entrada de oeste: a pala em semicírculo sobre colunas
  {
    const w = p.westDoor;
    for (let k = 0; k < 16; k++) {
      const a0 = (k / 16) * Math.PI - Math.PI / 2,
        a1 = ((k + 1) / 16) * Math.PI - Math.PI / 2;
      for (const [r, y0, y1, c, sf] of [
        [7, 4.6, 5.2, GRANITE, 1],
        [6.6, 4.4, 4.6, CREAM_SHADE, 0]
      ] as [number, number, number, RGB, number][]) {
        const P: P2 = [w.a + Math.sin(a0) * r, w.b - Math.cos(a0) * r],
          Q: P2 = [w.a + Math.sin(a1) * r, w.b - Math.cos(a1) * r];
        const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
        const [x, z] = toXZ(p, (P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2);
        const [wx, wz] = toXZ(p, Q[0] - P[0], Q[1] - P[1]);
        parts.push({ geo: new THREE.BoxGeometry(0.6, y1 - y0, L + 0.05), color: c, surf: sf, m: new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(wx, wz), 0)), new THREE.Vector3(1, 1, 1)) });
      }
    }
    // a laje da pala (um leque de fatias) e as duas colunas
    for (let k = 0; k < 16; k++) {
      const am = ((k + 0.5) / 16) * Math.PI - Math.PI / 2;
      const [x, z] = toXZ(p, w.a + Math.sin(am) * 3.4, w.b - Math.cos(am) * 3.4);
      const [tx, tz] = toXZ(p, Math.cos(am), Math.sin(am));
      parts.push({ geo: new THREE.BoxGeometry(6.9, 0.25, 1.4), color: CREAM_SHADE, m: new THREE.Matrix4().compose(new THREE.Vector3(x, 4.9, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(tx, tz) + Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1)) });
    }
    for (const s of [-1, 1]) {
      const [x, z] = toXZ(p, w.a + s * 6.2, w.b - 3);
      parts.push({ geo: new THREE.CylinderGeometry(0.3, 0.3, 4.6, 12), color: GRANITE, surf: 1, m: new THREE.Matrix4().makeTranslation(x, 2.3, z) });
    }
  }
  return merge(parts);
}

/** As plantas de fora (no mundo: x, z; a espécie de render/trees.ts e a escala): as palmeiras-imperiais do passeio da
 * Rua Barão de São Francisco (a cada 9 m, a 4,5 m da fachada, longe das portas e do tambor) e as árvores dos vasos do
 * tambor. */
export function mallPlants(p: MallPlan): { x: number; z: number; species: number; scale: number; potY: number }[] {
  const out: { x: number; z: number; species: number; scale: number; potY: number }[] = [];
  const W = (a: number, b: number) => ({ x: p.cx + a * p.ux + b * p.vx, z: p.cz + a * p.uz + b * p.vz });
  for (const [P, Q] of sides(p.ring)) {
    const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
    if (L < 6) continue;
    const ta = (Q[0] - P[0]) / L,
      tb = (Q[1] - P[1]) / L;
    const na = p.orient > 0 ? tb : -tb,
      nb = p.orient > 0 ? -ta : ta;
    if (nb > -0.8) continue;
    for (let t = 4; t < L - 2; t += 9) {
      const a = P[0] + ta * t + na * 4.5,
        b = P[1] + tb * t + nb * 4.5;
      if (Math.hypot(a - p.drum.a, b - p.drum.b) < p.drum.r + 22) continue;
      if (Math.hypot(a - p.westDoor.a, b - p.westDoor.b) < 9 || Math.hypot(a - p.helixDoor.a, b - p.helixDoor.b) < 7) continue;
      out.push({ ...W(a, b), species: 10, scale: 1 + ((Math.round(t) * 7) % 5) * 0.04, potY: -1 });
    }
  }
  const d = p.drum;
  const o = Math.atan2(d.b, d.a);
  for (const s of [-1, 1]) {
    const ang = o + s * 0.62;
    out.push({ ...W(d.a + Math.cos(ang) * (d.r + 2.4), d.b + Math.sin(ang) * (d.r + 2.4)), species: 4, scale: 0.75, potY: 1.0 });
  }
  return out;
}

/** A laje de um piso (o contorno, menos os buracos), a face de cima (chão, com o `surf` dele) e a de baixo (teto). */
function slab(p: MallPlan, y: number, holes: P2[][], top: RGB, under: RGB, topSurf = 1): THREE.BufferGeometry[] {
  const shapeOf = (sign: number) => {
    const s = new THREE.Shape(
      p.ring.map(([a, b]) => {
        const [x, z] = toXZ(p, a, b);
        return new THREE.Vector2(x, sign * z);
      })
    );
    for (const h of holes)
      s.holes.push(
        new THREE.Path(
          h.map(([a, b]) => {
            const [x, z] = toXZ(p, a, b);
            return new THREE.Vector2(x, sign * z);
          })
        )
      );
    return s;
  };
  const up = new THREE.ShapeGeometry(shapeOf(-1));
  up.rotateX(-Math.PI / 2);
  up.translate(0, y, 0);
  const down = new THREE.ShapeGeometry(shapeOf(1));
  down.rotateX(Math.PI / 2);
  down.translate(0, y - SLAB, 0);
  const paint = (g: THREE.BufferGeometry, c: RGB, surf: number) => {
    const n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, k) => c[k % 3]), 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('surf', new THREE.Float32BufferAttribute(new Float32Array(n).fill(surf), 1));
    return g;
  };
  return [paint(up, top, topSurf), paint(down, under, 0)];
}

/** O círculo local como polígono (os buracos dos átrios). */
const circle = (a: number, b: number, r: number, n = 28): P2[] => Array.from({ length: n }, (_, k) => [a + Math.cos((k / n) * Math.PI * 2) * r, b + Math.sin((k / n) * Math.PI * 2) * r] as P2);

/** Os letreiros: um atlas de 8 × 16 células (256 × 128) com o nome de cada loja, branco sobre a cor dela. */
function signAtlas(shops: Shop[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 2048;
  const g = c.getContext('2d')!;
  const to = (v: number) => Math.round(Math.pow(Math.min(1, v), 1 / 2.2) * 255);
  for (const s of shops) {
    const i = s.sign % 128;
    const x = (i % 8) * 256,
      y = Math.floor(i / 8) * 128;
    g.fillStyle = `rgb(${to(s.color[0])},${to(s.color[1])},${to(s.color[2])})`;
    g.fillRect(x, y, 256, 128);
    g.fillStyle = s.kind === 'cinema' ? '#ffcf3a' : '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 64;
    g.font = `bold ${size}px sans-serif`;
    while (g.measureText(s.name).width > 230 && size > 20) g.font = `bold ${(size -= 4)}px sans-serif`;
    g.fillText(s.name, x + 128, y + 66);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function signMaterial(tex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...(shared as unknown as Record<string, THREE.IUniform>), tex: { value: tex } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D tex;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vec3 col = pow(texture(tex, vUv).rgb, vec3(2.2));
        // os letreiros das lojas estão acesos (luz por trás)
        gl_FragColor = fogged(lit(col, normalize(vNormal), 0.3, 0.0, 0.2, col * 1.6, 1.0));
      }`
  });
}

/** O plano de um letreiro (no referencial do grupo), com as UV da célula dele. */
function signQuad(p: MallPlan, a: number, b: number, y: number, w: number, h: number, faceA: number, faceB: number, cell: number, out: { pos: number[]; uv: number[]; nor: number[]; idx: number[] }): void {
  const [cxw, czw] = toXZ(p, a, b);
  const [nx, nz] = toXZ(p, faceA, faceB);
  // o lado do letreiro: perpendicular à normal, no plano horizontal
  const tx = -nz,
    tz = nx;
  // (u ao contrário: com o lado tx, tz as letras saíam espelhadas)
  const u1 = ((cell % 8) * 256 + 4) / 2048,
    u0 = ((cell % 8) * 256 + 252) / 2048;
  const v1 = 1 - (Math.floor((cell % 128) / 8) * 128 + 4) / 2048,
    v0 = 1 - (Math.floor((cell % 128) / 8) * 128 + 124) / 2048;
  const base = out.pos.length / 3;
  for (const [s, t, u, v] of [
    [-1, 0, u0, v0],
    [1, 0, u1, v0],
    [1, 1, u1, v1],
    [-1, 1, u0, v1]
  ] as [number, number, number, number][]) {
    out.pos.push(cxw + nx * 0.02 + tx * s * (w / 2), y + t * h, czw + nz * 0.02 + tz * s * (w / 2));
    out.uv.push(u, v);
    out.nor.push(nx, 0, nz);
  }
  // (a face da frente virada para o corredor)
  out.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
}

/** O interior: os pisos de lojas (o anel, as praças, a ilha, as filas, as âncoras, a praça de alimentação e o cinema) e
 * o estacionamento. */
function interior(p: MallPlan): { geos: { geo: THREE.BufferGeometry; x: number; z: number; level: number }[]; extra: THREE.BufferGeometry[]; signs: THREE.Mesh; meshes: THREE.Mesh[] } {
  const parts: Parts = [];
  const extra: THREE.BufferGeometry[] = [];
  const holes = p.voids.map(v => circle(v.a, v.b, v.r));
  const helixHole = circle(p.helix.a, p.helix.b, p.helix.r1 + 0.2, 36);
  const liftHole = circle(p.lift.a, p.lift.b, p.lift.r + 0.15, 24);
  const STONE: RGB = [0.62, 0.58, 0.52];
  const CEIL: RGB = [0.9, 0.89, 0.86];
  const WALL: RGB = [0.82, 0.8, 0.76];
  const CONCRETE: RGB = [0.36, 0.36, 0.35];
  const signs = { pos: [] as number[], uv: [] as number[], nor: [] as number[], idx: [] as number[] };
  // as placas do interior com textura própria (os pictogramas dos sanitários, os números das salas do cinema)
  type Plate = { a: number; b: number; y: number; w: number; h: number; na: number; nb: number };
  const wcPlates: Plate[] = [];
  const salaPlates: Plate[][] = Array.from({ length: 7 }, () => []);
  const totemPlates: Plate[][] = [[], [], []];
  // as lajes
  for (const [i, L] of LEVELS.entries()) {
    if (i === 5) continue;
    // (os átrios no L2 e no L3; o buraco da hélice de cima a baixo: a rampa passava pelas lajes)
    const hs = [...(i === 1 || i === 2 ? holes : []), ...(i >= 1 ? [helixHole, liftHole] : [])];
    if (L.kind === 'loja') extra.push(...slab(p, L.y, hs, STONE, CEIL, 7));
    else extra.push(...slab(p, L.y, hs, CONCRETE, i === 3 ? CEIL : [0.5, 0.5, 0.48], 8));
  }
  const seedOf = (s: Shop) => Math.abs(Math.round(s.a0 * 13 + s.b0 * 7 + s.level * 101));
  for (let level = 0; level < 3; level++) {
    const y = LEVELS[level].y;
    const H = LEVELS[level].h - SLAB;
    // as luminárias do anel (faixas de luz no teto, ao longo de cada corredor) e as sancas
    const lightRow = (a0: number, a1: number, b0: number, b1: number) => {
      const alongA = a1 - a0 > b1 - b0;
      const len = alongA ? a1 - a0 : b1 - b0;
      for (let t = 2; t < len - 1; t += 3.5)
        for (const off of [-2.2, 2.2]) {
          const a = alongA ? a0 + t : (a0 + a1) / 2 + off;
          const b = alongA ? (b0 + b1) / 2 + off : b0 + t;
          if (p.voids.some(v => Math.hypot(a - v.a, b - v.b) < v.r + 0.8) && level > 0) continue;
          lbox(parts, p, a, b, y + H - 0.1, alongA ? 1.6 : 0.35, alongA ? 0.35 : 1.6, 0.05, [1, 0.97, 0.9], { glow: 1.3 });
        }
      // os caixotões do teto: três vigas ao comprido (no meio e a 3,6 m) e uma de través entre cada par de luzes; nas
      // praças não (têm a sanca redonda)
      const RIB: RGB = [CEIL[0] * 0.93, CEIL[1] * 0.93, CEIL[2] * 0.93];
      for (let t = 0.25; t < len - 0.25; t += 3.5) {
        const tc = Math.min(len - 0.25, t + 3.5);
        const am = alongA ? a0 + (t + tc) / 2 : (a0 + a1) / 2,
          bm = alongA ? (b0 + b1) / 2 : b0 + (t + tc) / 2;
        if (p.plazas.some(pz => Math.hypot(am - pz.a, bm - pz.b) < pz.r + 1.5)) continue;
        for (const off of [-3.6, 0, 3.6]) lbox(parts, p, alongA ? am : am + off, alongA ? bm + off : bm, y + H - 0.32, alongA ? tc - t : 0.28, alongA ? 0.28 : tc - t, 0.32, RIB);
        const ta = alongA ? a0 + tc : (a0 + a1) / 2,
          tb = alongA ? (b0 + b1) / 2 : b0 + tc;
        if (tc < len - 0.3) lbox(parts, p, ta, tb, y + H - 0.32, alongA ? 0.28 : 7.5, alongA ? 7.5 : 0.28, 0.32, RIB);
      }
    };
    lightRow(p.aS, p.aN, p.bW - p.hw, p.bW + p.hw);
    lightRow(p.aS, p.aN, p.bE - p.hw, p.bE + p.hw);
    lightRow(p.aN - p.hw, p.aN + p.hw, p.bW, p.bE);
    lightRow(p.aS - p.hw, p.aS + p.hw, p.bW, p.bE);
    // as praças: o desenho redondo no chão (anel escuro), a sanca circular e, nos átrios, os guarda-corpos de vidro
    for (const pz of p.plazas) {
      for (let k = 0; k < 40; k++) {
        const t = (k / 40) * Math.PI * 2;
        const [ca, cb] = [pz.a + Math.cos(t) * (pz.r - 1.2), pz.b + Math.sin(t) * (pz.r - 1.2)];
        lbox(parts, p, ca, cb, y + 0.005, 1.2, 1.2, 0.01, [0.32, 0.27, 0.24], { surf: 1 });
        if (level > 0 && p.voids.some(v => v.a === pz.a && v.b === pz.b)) continue;
        const [la, lb] = [pz.a + Math.cos(t) * (pz.r * 0.55), pz.b + Math.sin(t) * (pz.r * 0.55)];
        if (k % 2 === 0) lbox(parts, p, la, lb, y + H - 0.1, 0.5, 0.5, 0.05, [1, 0.96, 0.88], { glow: 1.4 });
      }
    }
    if (level > 0)
      for (const v of p.voids) {
        for (let k = 0; k < 28; k++) {
          const t0 = (k / 28) * Math.PI * 2,
            t1 = ((k + 1) / 28) * Math.PI * 2;
          const tm = (t0 + t1) / 2;
          // onde chega uma escada rolante, o guarda-corpo abre
          const pa = v.a + Math.cos(tm) * v.r,
            pb = v.b + Math.sin(tm) * v.r;
          if (Math.abs(Math.abs(pa - v.a) - 5) < 1.4 && Math.abs(Math.abs(pb - v.b) - 1.6) < 1.0) continue;
          const len = v.r * (t1 - t0) + 0.05;
          const [x, z] = toXZ(p, pa, pb);
          const [wx, wz] = toXZ(p, -Math.sin(tm), Math.cos(tm));
          const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(wx, wz), 0));
          parts.push({ geo: new THREE.BoxGeometry(0.04, 1.0, len), color: [0.45, 0.6, 0.62], surf: 2, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y + 0.5, z), q, new THREE.Vector3(1, 1, 1)) });
          parts.push({ geo: new THREE.BoxGeometry(0.1, 0.06, len), color: FRAME, surf: 3, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y + 1.03, z), q, new THREE.Vector3(1, 1, 1)) });
          parts.push({ geo: new THREE.BoxGeometry(0.35, SLAB, len), color: CEIL, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y - SLAB / 2, z), q, new THREE.Vector3(1, 1, 1)) });
        }
      }
    // por cima dos átrios, no teto do L3: a cúpula de luz (um disco aceso, como uma claraboia, com nervuras radiais, dois
    // anéis e a sanca à volta; por cima é o estacionamento, não pode ser vidro para o céu)
    if (level === 2)
      for (const v of p.voids) {
        const yt = y + H;
        const [cx, cz] = toXZ(p, v.a, v.b);
        parts.push({ geo: new THREE.CylinderGeometry(v.r + 0.4, v.r + 0.4, 0.05, 40), color: [0.92, 0.95, 1.0], glow: 1.15, m: new THREE.Matrix4().makeTranslation(cx, yt - 0.06, cz) });
        parts.push({ geo: new THREE.CylinderGeometry(0.7, 0.7, 0.4, 20), color: CEIL, m: new THREE.Matrix4().makeTranslation(cx, yt - 0.25, cz) });
        for (let k = 0; k < 12; k++) {
          const t = (k / 12) * Math.PI * 2;
          const rm = (v.r + 0.4) / 2;
          const [x, z] = toXZ(p, v.a + Math.cos(t) * rm, v.b + Math.sin(t) * rm);
          const [tx, tz] = toXZ(p, Math.cos(t), Math.sin(t));
          parts.push({ geo: new THREE.BoxGeometry(0.18, 0.3, v.r + 0.4), color: CEIL, m: new THREE.Matrix4().compose(new THREE.Vector3(x, yt - 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(tx, tz), 0)), new THREE.Vector3(1, 1, 1)) });
        }
        for (const [rr, dep, w] of [
          [v.r * 0.5, 0.3, 0.18],
          [v.r + 0.4, 0.3, 0.22],
          [v.r + 1.0, 0.7, 1.0]
        ] as [number, number, number][])
          for (let k = 0; k < 40; k++) {
            const t0 = (k / 40) * Math.PI * 2,
              t1 = ((k + 1) / 40) * Math.PI * 2;
            const tm = (t0 + t1) / 2;
            const [x, z] = toXZ(p, v.a + Math.cos(tm) * rr, v.b + Math.sin(tm) * rr);
            const [wx, wz] = toXZ(p, -Math.sin(tm), Math.cos(tm));
            parts.push({ geo: new THREE.BoxGeometry(w, dep, rr * (t1 - t0) + 0.05), color: CEIL, m: new THREE.Matrix4().compose(new THREE.Vector3(x, yt - dep / 2 - 0.05, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(wx, wz), 0)), new THREE.Vector3(1, 1, 1)) });
          }
      }
    // os pilares redondos nos cantos das praças e ao longo do anel
    for (const pz of p.plazas)
      for (let k = 0; k < 4; k++) {
        const t = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const [x, z] = toXZ(p, pz.a + Math.cos(t) * (pz.r - 0.6), pz.b + Math.sin(t) * (pz.r - 0.6));
        parts.push({ geo: new THREE.CylinderGeometry(0.5, 0.5, H, 16), color: [0.86, 0.85, 0.82], surf: 1, m: new THREE.Matrix4().makeTranslation(x, y + H / 2, z) });
      }
  }
  // as lojas
  for (const s of p.shops) {
    const y = LEVELS[s.level].y;
    const H = LEVELS[s.level].h - SLAB;
    const seed = seedOf(s);
    const am = (s.a0 + s.a1) / 2,
      bm = (s.b0 + s.b1) / 2;
    const la = s.a1 - s.a0,
      lb = s.b1 - s.b0;
    // a frente: o lado `front` do retângulo; a normal para o corredor
    const fa = s.front === 'a0' ? -1 : s.front === 'a1' ? 1 : 0,
      fb = s.front === 'b0' ? -1 : s.front === 'b1' ? 1 : 0;
    const frontA = fa ? (fa < 0 ? s.a0 : s.a1) : am,
      frontB = fb ? (fb < 0 ? s.b0 : s.b1) : bm;
    const fw = fa ? lb : la;
    // as caixas ao longo da frente (o comprimento ao longo dela)
    const fbox = (t0: number, t1: number, y0: number, y1: number, depth: number, off: number, color: RGB, extra: { glow?: number; surf?: number } = {}) => {
      const tm = (t0 + t1) / 2 - fw / 2;
      const a = fa ? frontA + fa * off : am + tm,
        b = fa ? bm + tm : frontB + fb * off;
      lbox(parts, p, a, b, y0, fa ? depth : t1 - t0, fa ? t1 - t0 : depth, y1 - y0, color, extra);
    };
    const wall: RGB = s.kind === 'cinema' ? [0.12, 0.12, 0.14] : WALL;
    // o friso de cima com o letreiro (de ponta a ponta) e a moldura
    fbox(0, fw, 3.7, H, 0.35, 0.0, s.kind === 'comida' ? [0.9, 0.88, 0.84] : wall);
    const signW = Math.min(fw * 0.7, s.kind === 'ancora' || s.kind === 'cinema' ? 12 : 4.6);
    signQuad(p, fa ? frontA + fa * 0.2 : am, fa ? bm : frontB + fb * 0.2, y + 3.85, signW, s.kind === 'ancora' || s.kind === 'cinema' ? 1.4 : 0.95, fa, fb, s.sign, signs);
    if (s.kind === 'comida') {
      // o balcão e o painel do menu, por cima, aceso
      fbox(0.4, fw - 0.4, 0, 1.1, 0.7, -0.4, [0.75, 0.74, 0.7], { surf: 1 });
      fbox(0.4, fw - 0.4, 1.1, 1.14, 0.8, -0.4, [0.3, 0.3, 0.32], { surf: 1 });
      fbox(0.8, fw - 0.8, 2.3, 3.3, 0.06, -(Math.abs(fa ? la : lb) - 0.3), [0.95, 0.85, 0.55], { glow: 0.9 });
    } else if (s.kind === 'banheiro') {
      // os sanitários: a frente de azulejo claro, a porta no meio e o pictograma ao lado
      const door = 3,
        TILE: RGB = [0.86, 0.88, 0.9];
      fbox(0, fw / 2 - door / 2, 0, 3.7, 0.25, 0, TILE);
      fbox(fw / 2 + door / 2, fw, 0, 3.7, 0.25, 0, TILE);
      fbox(fw / 2 - door / 2, fw / 2 + door / 2, 3.0, 3.7, 0.25, 0, TILE);
      const t = fw / 2 - door / 2 - 0.9;
      wcPlates.push({ a: fa ? frontA + fa * 0.14 : s.a0 + t, b: fa ? s.b0 + t : frontB + fb * 0.14, y: y + 1.9, w: 1.1, h: 0.55, na: fa, nb: fb });
    } else if (s.kind === 'cinema') {
      // a fachada escura com os cartazes acesos e as portas largas
      fbox(0, fw * 0.3, 0, 3.7, 0.3, 0, [0.1, 0.1, 0.12]);
      fbox(fw * 0.7, fw, 0, 3.7, 0.3, 0, [0.1, 0.1, 0.12]);
      for (let k = 0; k < 3; k++) fbox(fw * 0.05 + k * fw * 0.08, fw * 0.05 + k * fw * 0.08 + 1.2, 0.8, 2.8, 0.06, 0.2, COLORS[(k + 2) % COLORS.length], { glow: 1.2 });
      for (let k = 0; k < 3; k++) fbox(fw * 0.72 + k * fw * 0.08, fw * 0.72 + k * fw * 0.08 + 1.2, 0.8, 2.8, 0.06, 0.2, COLORS[(k + 5) % COLORS.length], { glow: 1.2 });
    } else {
      // a montra: os montantes, a bandeira de vidro em cima, a porta larga no meio
      const door = s.kind === 'ancora' ? 8 : 3;
      for (let t = 0; t <= fw + 1e-3; t += fw / Math.max(2, Math.round(fw / 2.4))) if (Math.abs(t - fw / 2) > door / 2 - 0.1) fbox(t - 0.05, t + 0.05, 0, 3.7, 0.12, 0, FRAME, { surf: 3 });
      fbox(0, fw, 3.2, 3.7, 0.06, 0.02, GLASS, { surf: 2 });
      fbox(0, fw / 2 - door / 2, 0, 0.35, 0.15, 0, [0.25, 0.25, 0.27], { surf: 1 });
      fbox(fw / 2 + door / 2, fw, 0, 0.35, 0.15, 0, [0.25, 0.25, 0.27], { surf: 1 });
    }
    // as paredes de lado (em tons diferentes de loja para loja: branco quente, madeira, cinzento, bege) e a do fundo
    // na cor da loja, o chão de dentro, as luzes
    const TONES: RGB[] = [
      [0.85, 0.82, 0.76],
      [0.58, 0.45, 0.33],
      [0.74, 0.76, 0.78],
      [0.86, 0.79, 0.68]
    ];
    const shopy = s.kind === 'loja' || s.kind === 'ancora';
    const sideC = shopy ? TONES[seed % 4] : wall;
    const backC: RGB = shopy ? [WALL[0] * 0.5 + s.color[0] * 0.5, WALL[1] * 0.5 + s.color[1] * 0.5, WALL[2] * 0.5 + s.color[2] * 0.5] : wall;
    const sideWall = (aa0: number, aa1: number, bb0: number, bb1: number, c: RGB) => lbox(parts, p, (aa0 + aa1) / 2, (bb0 + bb1) / 2, y, Math.max(0.2, aa1 - aa0), Math.max(0.2, bb1 - bb0), H, c);
    if (fa) {
      sideWall(s.a0, s.a1, s.b0, s.b0 + 0.2, sideC);
      sideWall(s.a0, s.a1, s.b1 - 0.2, s.b1, sideC);
      sideWall(fa < 0 ? s.a1 - 0.2 : s.a0, fa < 0 ? s.a1 : s.a0 + 0.2, s.b0, s.b1, backC);
    } else {
      sideWall(s.a0, s.a0 + 0.2, s.b0, s.b1, sideC);
      sideWall(s.a1 - 0.2, s.a1, s.b0, s.b1, sideC);
      sideWall(s.a0, s.a1, fb < 0 ? s.b1 - 0.2 : s.b0, fb < 0 ? s.b1 : s.b0 + 0.2, backC);
    }
    if (shopy) {
      // a montra: um estrado claro atrás da frente, dos dois lados da porta, com manequins ou produtos, e a faixa de luz
      const door = s.kind === 'ancora' ? 8 : 3;
      for (const [t0, t1] of [
        [0.35, fw / 2 - door / 2 - 0.2],
        [fw / 2 + door / 2 + 0.2, fw - 0.35]
      ]) {
        if (t1 - t0 < 0.9) continue;
        fbox(t0, t1, 0, 0.38, 0.9, -0.75, [0.93, 0.92, 0.9], { surf: 1 });
        fbox(t0, t1, 0.38, 0.41, 0.06, -0.32, [1, 0.96, 0.88], { glow: 1.0 });
        let k = 0;
        for (let t = t0 + 0.5; t < t1 - 0.3; t += 1.1, k++) {
          const a = fa ? frontA - fa * 0.8 : s.a0 + t,
            b = fa ? s.b0 + t : frontB - fb * 0.8;
          const c = COLORS[(seed + k * 5) % COLORS.length];
          if ((seed + k) % 3 !== 2) {
            const [x, z] = toXZ(p, a, b);
            parts.push({ geo: new THREE.CylinderGeometry(0.17, 0.12, 1.25, 10), color: c, m: new THREE.Matrix4().makeTranslation(x, y + 0.4 + 0.75, z) });
            parts.push({ geo: new THREE.CylinderGeometry(0.06, 0.06, 0.4, 6), color: [0.85, 0.85, 0.85], m: new THREE.Matrix4().makeTranslation(x, y + 0.4 + 0.1, z) });
            parts.push({ geo: new THREE.SphereGeometry(0.12, 10, 8), color: [0.92, 0.9, 0.88], m: new THREE.Matrix4().makeTranslation(x, y + 0.4 + 1.5, z) });
          } else for (let r = 0; r < 3; r++) lbox(parts, p, a, b, y + 0.4 + r * 0.26, 0.5 - r * 0.1, 0.5 - r * 0.1, 0.24, COLORS[(seed + k + r * 3) % COLORS.length]);
        }
      }
    }
    const floorC: RGB = s.kind === 'cinema' ? [0.25, 0.08, 0.1] : s.kind === 'banheiro' ? [0.82, 0.84, 0.85] : seed % 3 === 0 ? [0.5, 0.36, 0.24] : seed % 3 === 1 ? [0.75, 0.74, 0.72] : [0.35, 0.33, 0.32];
    lbox(parts, p, am, bm, y + 0.01, la - 0.4, lb - 0.4, 0.02, floorC, { surf: 1 });
    for (let a = s.a0 + 2; a < s.a1 - 1; a += 3.5) for (let b = s.b0 + 2; b < s.b1 - 1; b += 3.5) lbox(parts, p, a, b, y + H - 0.08, 0.6, 0.6, 0.05, [1, 0.95, 0.85], { glow: 1.5 });
    // o recheio, conforme a loja: araras de roupa, prateleiras com caixas, mesas com produtos, manequins, o caixa
    // (pelo nome, as lojas com recheio próprio: café, livraria, farmácia, barbearia)
    const special = /Café|Pão|Sorvete|Doce|Chocolate/.test(s.name) ? 'cafe' : /Livr/.test(s.name) ? 'livros' : /Farmácia|Cosmét|Perfum/.test(s.name) ? 'farmacia' : /Barbearia/.test(s.name) ? 'barbearia' : '';
    if (s.kind === 'loja' && special) {
      const depthIn = fa ? la : lb;
      const pos = (d: number, t: number): P2 => [fa ? frontA - fa * d : s.a0 + t, fa ? s.b0 + t : frontB - fb * d];
      const backD = depthIn - 0.6;
      if (special === 'cafe') {
        // o balcão de vitrine aceso ao fundo, a máquina, e mesinhas redondas com dois bancos
        for (let t = 0.8; t < fw - 0.8; t += 1.2) {
          const [a, b] = pos(backD - 0.6, t);
          lbox(parts, p, a, b, y, fa ? 0.8 : 1.2, fa ? 1.2 : 0.8, 1.0, [0.42, 0.28, 0.18], { surf: 1 });
          lbox(parts, p, a, b, y + 1.0, fa ? 0.7 : 1.1, fa ? 1.1 : 0.7, 0.35, [0.95, 0.9, 0.8], { glow: 0.7 });
        }
        for (let d = 2.2; d < depthIn - 2.5; d += 2.2)
          for (let t = 1.2; t < fw - 1; t += 2.2) {
            const [a, b] = pos(d, t);
            const [x, z] = toXZ(p, a, b);
            parts.push({ geo: new THREE.CylinderGeometry(0.35, 0.35, 0.04, 14), color: [0.2, 0.15, 0.12], surf: 1, m: new THREE.Matrix4().makeTranslation(x, y + 0.75, z) });
            parts.push({ geo: new THREE.CylinderGeometry(0.04, 0.04, 0.75, 6), color: [0.2, 0.2, 0.22], surf: 3, m: new THREE.Matrix4().makeTranslation(x, y + 0.37, z) });
            for (const o of [-0.6, 0.6]) {
              const [sa, sb] = pos(d, t + o);
              const [sx, sz] = toXZ(p, sa, sb);
              parts.push({ geo: new THREE.CylinderGeometry(0.18, 0.18, 0.46, 10), color: COLORS[(seed + Math.round(t * 3)) % COLORS.length], m: new THREE.Matrix4().makeTranslation(sx, y + 0.23, sz) });
            }
          }
      } else if (special === 'livros') {
        // filas de estantes altas, cheias de lombadas de todas as cores
        for (let d = 2.4; d < depthIn - 1; d += 1.8)
          for (let t = 0.9; t < fw - 0.9; t += 1.1) {
            const [a, b] = pos(d, t);
            lbox(parts, p, a, b, y, fa ? 0.5 : 1.0, fa ? 1.0 : 0.5, 2.1, [0.45, 0.32, 0.22]);
            for (let r = 0; r < 5; r++) lbox(parts, p, a, b, y + 0.15 + r * 0.4, fa ? 0.54 : 0.9, fa ? 0.9 : 0.54, 0.28, COLORS[(seed + r * 7 + Math.round(t * 5 + d * 3)) % COLORS.length]);
          }
      } else if (special === 'farmacia') {
        // corredores brancos com prateleiras e o balcão iluminado
        for (let d = 2.2; d < depthIn - 1.2; d += 2.0) {
          const [a, b] = pos(d, fw / 2);
          lbox(parts, p, a, b, y, fa ? 0.6 : fw - 2.4, fa ? fw - 2.4 : 0.6, 1.7, [0.95, 0.95, 0.95]);
          for (let r = 0; r < 4; r++) lbox(parts, p, a, b, y + 0.2 + r * 0.38, fa ? 0.66 : fw - 2.6, fa ? fw - 2.6 : 0.66, 0.18, r % 2 ? [0.3, 0.55, 0.75] : [0.85, 0.35, 0.35]);
        }
        const [a, b] = pos(backD - 0.3, fw / 2);
        lbox(parts, p, a, b, y, fa ? 0.7 : fw - 1, fa ? fw - 1 : 0.7, 1.05, [0.2, 0.55, 0.35], { surf: 1 });
      } else {
        // a barbearia: as cadeiras viradas para os espelhos da parede de lado
        for (let d = 2; d < depthIn - 1; d += 1.8) {
          const [ma, mb] = pos(d, 0.35);
          lbox(parts, p, ma, mb, y + 1.0, fa ? 1.2 : 0.05, fa ? 0.05 : 1.2, 1.1, [0.7, 0.78, 0.82], { surf: 2 });
          const [a, b] = pos(d, 1.3);
          lbox(parts, p, a, b, y, 0.7, 0.7, 0.5, [0.15, 0.15, 0.16], { surf: 1 });
          lbox(parts, p, a, b, y + 0.5, 0.6, 0.6, 0.12, [0.55, 0.12, 0.1], { surf: 1 });
        }
      }
    }
    if ((s.kind === 'loja' && !special) || s.kind === 'ancora') {
      const kind = seed % 4;
      const backA = fa ? (fa < 0 ? s.a1 - 0.6 : s.a0 + 0.6) : 0,
        backB = fb ? (fb < 0 ? s.b1 - 0.6 : s.b0 + 0.6) : 0;
      // as prateleiras da parede do fundo, com caixas coloridas
      for (let t = 0.8; t < fw - 0.8; t += 1.6) {
        const a = fa ? backA : s.a0 + t,
          b = fa ? s.b0 + t : backB;
        lbox(parts, p, a, b, y, fa ? 0.5 : 1.4, fa ? 1.4 : 0.5, 2.4, [0.88, 0.87, 0.84]);
        for (let r = 0; r < 4; r++) lbox(parts, p, a, b, y + 0.35 + r * 0.55, fa ? 0.42 : 1.2, fa ? 1.2 : 0.42, 0.3, COLORS[(seed + r * 3 + Math.round(t)) % COLORS.length]);
      }
      // o meio: araras (roupa), mesas (sapatos e presentes) ou expositores (eletrónica)
      const depthIn = fa ? la : lb;
      for (let d = 2.5; d < depthIn - 2; d += 3)
        for (let t = 1.5; t < fw - 1.2; t += 2.6) {
          const a = fa ? frontA - fa * d : s.a0 + t,
            b = fa ? s.b0 + t : frontB - fb * d;
          if (kind === 0) {
            lbox(parts, p, a, b, y + 1.45, fa ? 0.05 : 1.6, fa ? 1.6 : 0.05, 0.05, [0.6, 0.6, 0.62], { surf: 3 });
            for (let c = -3; c <= 3; c++) lbox(parts, p, fa ? a : a + c * 0.2, fa ? b + c * 0.2 : b, y + 0.6, fa ? 0.5 : 0.08, fa ? 0.08 : 0.5, 0.85, COLORS[(seed + c + 9) % COLORS.length]);
          } else if (kind === 1) {
            lbox(parts, p, a, b, y, 1.3, 1.3, 0.8, [0.86, 0.84, 0.8], { surf: 1 });
            for (let c = 0; c < 4; c++) lbox(parts, p, a + (c % 2) * 0.5 - 0.25, b + Math.floor(c / 2) * 0.5 - 0.25, y + 0.8, 0.3, 0.2, 0.15, COLORS[(seed + c) % COLORS.length]);
          } else if (kind === 2) {
            lbox(parts, p, a, b, y, 0.9, 0.9, 1.0, [0.2, 0.2, 0.22], { surf: 1 });
            lbox(parts, p, a, b, y + 1.0, 0.7, 0.5, 0.05, [0.05, 0.05, 0.08], { glow: 0.6 });
          } else {
            // manequim: pedestal, corpo, cabeça
            lbox(parts, p, a, b, y, 0.5, 0.5, 0.1, [0.85, 0.85, 0.85]);
            const [x, z] = toXZ(p, a, b);
            parts.push({ geo: new THREE.CylinderGeometry(0.16, 0.12, 1.3, 10), color: COLORS[(seed + Math.round(t)) % COLORS.length], m: new THREE.Matrix4().makeTranslation(x, y + 0.8, z) });
            parts.push({ geo: new THREE.SphereGeometry(0.12, 10, 8), color: [0.92, 0.9, 0.88], m: new THREE.Matrix4().makeTranslation(x, y + 1.6, z) });
          }
        }
      // o caixa perto da porta, num dos lados
      const ca = fa ? frontA - fa * 1.6 : s.a0 + 1.2,
        cb = fa ? s.b0 + 1.2 : frontB - fb * 1.6;
      lbox(parts, p, ca, cb, y, 1.4, 1.4, 1.05, [0.3, 0.28, 0.27], { surf: 1 });
      lbox(parts, p, ca, cb, y + 1.05, 0.4, 0.3, 0.3, [0.08, 0.08, 0.1], { glow: 0.4 });
    } else if (s.kind === 'cinema') {
      // o átrio do cinema: a bilheteira com o painel aceso, as filas de postes com fita, a bombonnière (o balcão com a
      // vitrine acesa e a máquina das pipocas), os cartazes acesos nas paredes de lado e as portas das 7 salas ao fundo
      lbox(parts, p, am, bm, y, fa ? 1 : la * 0.5, fa ? lb * 0.5 : 1, 1.1, [0.35, 0.1, 0.12], { surf: 1 });
      lbox(parts, p, am, bm, y + 2.4, fa ? 0.1 : la * 0.5, fa ? lb * 0.5 : 0.1, 0.9, [0.9, 0.75, 0.25], { glow: 1.0 });
      const depthIn = fa ? la : lb;
      const at = (d: number, t: number): P2 => [fa ? frontA - fa * d : s.a0 + t, fa ? s.b0 + t : frontB - fb * d];
      for (let k = 0; k < 6; k++) {
        const [qa, qb] = at(depthIn / 2 - 2.5, fw / 2 - 5 + k * 2);
        const [x, z] = toXZ(p, qa, qb);
        parts.push({ geo: new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), color: FRAME, surf: 3, m: new THREE.Matrix4().makeTranslation(x, y + 0.48, z) });
        if (k < 5) {
          const [ra, rb] = at(depthIn / 2 - 2.5, fw / 2 - 4 + k * 2);
          lbox(parts, p, ra, rb, y + 0.85, fa ? 0.03 : 2, fa ? 2 : 0.03, 0.06, [0.6, 0.08, 0.1]);
        }
      }
      {
        const [ca, cb] = at(depthIn * 0.7, fw * 0.18);
        lbox(parts, p, ca, cb, y, fa ? 0.9 : 4.5, fa ? 4.5 : 0.9, 1.0, [0.4, 0.08, 0.1], { surf: 1 });
        lbox(parts, p, ca, cb, y + 1.0, fa ? 0.8 : 4.3, fa ? 4.3 : 0.8, 0.45, [1, 0.85, 0.6], { glow: 0.9 });
        const [pa, pb] = at(depthIn * 0.7 + 1.2, fw * 0.18 - 1.5);
        lbox(parts, p, pa, pb, y, 0.8, 0.8, 1.8, [0.8, 0.12, 0.1], { surf: 1 });
        lbox(parts, p, pa, pb, y + 1.1, 0.7, 0.7, 0.6, [1, 0.9, 0.5], { glow: 1.1 });
      }
      for (let k = 0; k < Math.floor((depthIn - 4) / 3); k++)
        for (const t of [0.26, fw - 0.26]) {
          const [qa, qb] = at(2.5 + k * 3, t);
          lbox(parts, p, qa, qb, y + 0.9, fa ? 1.1 : 0.06, fa ? 0.06 : 1.1, 1.6, COLORS[(k * 3 + (t > 1 ? 4 : 0)) % COLORS.length], { glow: 1.0 });
        }
      for (let k = 0; k < 7; k++) {
        const t = fw * ((k + 0.5) / 7);
        const [qa, qb] = at(depthIn - 0.25, t);
        lbox(parts, p, qa, qb, y, fa ? 0.1 : 1.8, fa ? 1.8 : 0.1, 2.4, [0.16, 0.12, 0.13]);
        const [la2, lb2] = at(depthIn - 0.32, t);
        salaPlates[k].push({ a: la2, b: lb2, y: y + 2.75, w: 1.3, h: 0.32, na: fa, nb: fb });
      }
    } else if (s.kind === 'banheiro') {
      // dentro: o balcão dos lavatórios com o espelho numa parede de lado e as cabines ao fundo
      const depthIn = fa ? la : lb;
      const at = (d: number, t: number): P2 => [fa ? frontA - fa * d : s.a0 + t, fa ? s.b0 + t : frontB - fb * d];
      for (let d = 1.5; d < depthIn - 3; d += 1.2) {
        const [qa, qb] = at(d, 0.55);
        lbox(parts, p, qa, qb, y, fa ? 1.1 : 0.7, fa ? 0.7 : 1.1, 0.85, [0.9, 0.9, 0.9], { surf: 1 });
        const [ma, mb] = at(d, 0.22);
        lbox(parts, p, ma, mb, y + 1.15, fa ? 1.0 : 0.04, fa ? 0.04 : 1.0, 1.0, [0.7, 0.78, 0.82], { surf: 2 });
      }
      for (let t = 1.2; t < fw - 1; t += 1.3) {
        const [qa, qb] = at(depthIn - 1.1, t);
        lbox(parts, p, qa, qb, y, fa ? 2.0 : 0.05, fa ? 0.05 : 2.0, 2.1, [0.45, 0.55, 0.65]);
      }
    }
  }
  // a esplanada da praça de alimentação: mesas e cadeiras
  {
    const y = LEVELS[2].y;
    // os pendentes por cima das mesas (o fio e a cúpula acesa) e os vasos à beira da esplanada (a planta é à parte)
    const Hc = LEVELS[2].h - SLAB;
    // (a folhagem em bolas de sebe, no material de dentro: as árvores da rua ficavam escuras debaixo do telhado)
    for (const [a, b] of foodPlanters(p)) {
      const [x, z] = toXZ(p, a, b);
      parts.push({ geo: new THREE.CylinderGeometry(0.55, 0.45, 0.8, 14), color: POT, m: new THREE.Matrix4().makeTranslation(x, y + 0.4, z) });
      for (const [dx, dy, dz, r] of [
        [0, 1.25, 0, 0.55],
        [0.3, 1.0, 0.2, 0.42],
        [-0.28, 1.05, -0.15, 0.45],
        [0.05, 1.7, -0.05, 0.38]
      ])
        parts.push({ geo: new THREE.IcosahedronGeometry(r, 1), color: HEDGE, surf: 6, m: new THREE.Matrix4().makeTranslation(x + dx, y + dy, z + dz) });
    }
    for (const [a, b] of foodTables(p)) {
        lbox(parts, p, a, b, y + 2.75, 0.02, 0.02, Hc - 2.75, [0.15, 0.15, 0.16]);
        {
          const [x, z] = toXZ(p, a, b);
          parts.push({ geo: new THREE.CylinderGeometry(0.12, 0.3, 0.22, 12), color: [0.95, 0.6, 0.25], glow: 0.9, m: new THREE.Matrix4().makeTranslation(x, y + 2.64, z) });
        }
        lbox(parts, p, a, b, y, 0.12, 0.12, 0.72, [0.3, 0.3, 0.32], { surf: 3 });
        const [x, z] = toXZ(p, a, b);
        parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.42, 0.04, 16), color: [0.92, 0.92, 0.9], surf: 1, m: new THREE.Matrix4().makeTranslation(x, y + 0.74, z) });
        // as cadeiras: o assento, o encosto (do lado de fora da mesa) e as pernas
        for (const [da, db] of [
          [0.72, 0],
          [-0.72, 0],
          [0, 0.72],
          [0, -0.72]
        ]) {
          const chair: RGB = [0.75, 0.25, 0.12];
          lbox(parts, p, a + da, b + db, y + 0.44, 0.44, 0.44, 0.05, chair, { surf: 1 });
          lbox(parts, p, a + da * 1.27, b + db * 1.27, y + 0.47, da ? 0.04 : 0.42, db ? 0.04 : 0.42, 0.42, chair, { surf: 1 });
          for (const [la, lb] of [
            [-0.18, -0.18],
            [0.18, -0.18],
            [-0.18, 0.18],
            [0.18, 0.18]
          ])
            lbox(parts, p, a + da + la, b + db + lb, y, 0.03, 0.03, 0.44, [0.2, 0.2, 0.22], { surf: 3 });
        }
      }
  }
  // os totens do diretório nas praças (o corpo; as faces com o texto são placas)
  for (let level = 0; level < 3; level++)
    for (const t of totems(p)) {
      const [x, z] = toXZ(p, t.a, t.b);
      const [dx, dz] = toXZ(p, t.na, t.nb);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(dx, dz), 0));
      parts.push({ geo: new THREE.BoxGeometry(0.9, 2.3, 0.2), color: [0.12, 0.2, 0.36], m: new THREE.Matrix4().compose(new THREE.Vector3(x, LEVELS[level].y + 1.15, z), q, new THREE.Vector3(1, 1, 1)) });
      for (const s of [-1, 1]) totemPlates[level].push({ a: t.a + t.na * s * 0.105, b: t.b + t.nb * s * 0.105, y: LEVELS[level].y + 1.2, w: 0.8, h: 1.6, na: t.na * s, nb: t.nb * s });
    }
  // as escadas rolantes: os degraus, as saias de aço e os corrimãos
  for (const e of p.escalators) {
    const y0 = LEVELS[e.level].y,
      y1 = LEVELS[e.level + 1].y;
    // os patamares de chapa nas duas pontas (até à laje)
    for (const [ac, y] of [
      [e.a0 - ESC_LANDING / 2, e.dir > 0 ? y0 : y1],
      [e.a1 + ESC_LANDING / 2, e.dir > 0 ? y1 : y0]
    ] as [number, number][]) {
      lbox(parts, p, ac, e.b, y - 0.06, ESC_LANDING + 0.1, 1.3, 0.06, [0.62, 0.63, 0.65], { surf: 3 });
      lbox(parts, p, ac, e.b, y - SLAB, ESC_LANDING + 0.1, 1.3, SLAB - 0.06, [0.82, 0.81, 0.78]);
    }
    const run = e.a1 - e.a0;
    const steps = 24;
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      const a = e.dir > 0 ? e.a0 + run * t : e.a1 - run * t;
      lbox(parts, p, a, e.b, y0 + (y1 - y0) * t - 0.15, run / steps + 0.02, 1.1, 0.15, [0.3, 0.31, 0.33], { surf: 3 });
    }
    const ang = Math.atan2(y1 - y0, run) * (e.dir > 0 ? 1 : -1);
    const len = Math.hypot(run, y1 - y0);
    for (const db of [-0.65, 0.65]) {
      const [x, z] = toXZ(p, (e.a0 + e.a1) / 2, e.b + db);
      const yaw = Math.atan2(p.ux, p.uz);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-ang, yaw, 0, 'YXZ'));
      parts.push({ geo: new THREE.BoxGeometry(0.12, 0.8, len), color: [0.62, 0.64, 0.66], surf: 3, m: new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2 - 0.3, z), q, new THREE.Vector3(1, 1, 1)) });
      parts.push({ geo: new THREE.BoxGeometry(0.04, 0.9, len), color: [0.45, 0.6, 0.62], surf: 2, m: new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2 + 0.55, z), q, new THREE.Vector3(1, 1, 1)) });
      parts.push({ geo: new THREE.BoxGeometry(0.1, 0.08, len), color: DARK, m: new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2 + 1.0, z), q, new THREE.Vector3(1, 1, 1)) });
    }
    // a caixa por baixo (o volume da escada, revestido)
    const [x, z] = toXZ(p, (e.a0 + e.a1) / 2, e.b);
    const yaw = Math.atan2(p.ux, p.uz);
    parts.push({ geo: new THREE.BoxGeometry(1.4, 0.6, len), color: [0.82, 0.81, 0.78], m: new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2 - 0.75, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-ang, yaw, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)) });
  }
  // o estacionamento: pilares (grelha de 8 m) com a faixa amarela, luzes, lugares pintados, setas
  const hx = p.helix;
  for (let level = 3; level < 5; level++) {
    const y = LEVELS[level].y;
    const H = LEVELS[level].h - SLAB;
    for (const [a, b] of parkingPillars(p)) {
        lbox(parts, p, a, b, y, 0.6, 0.6, H, [0.5, 0.5, 0.48]);
        lbox(parts, p, a, b, y + 0.15, 0.62, 0.62, 0.5, [0.75, 0.58, 0.08]);
        lbox(parts, p, a, b, y + 0.65, 0.62, 0.62, 0.15, [0.08, 0.08, 0.08]);
        lbox(parts, p, a + 4, b, y + H - 0.08, 1.4, 0.15, 0.06, [1, 0.98, 0.94], { glow: 1.3 });
      }
    for (let a = p.amin + 6; a < p.amax - 2; a += 2.5)
      for (let b = -56; b <= 56; b += 16) {
        if (!inRing(a, b, p.ring) || !inRing(a, b + 5, p.ring) || Math.hypot(a - hx.a, b - hx.b) < hx.r1 + 3) continue;
        lbox(parts, p, a, b + 2.5, y + 0.01, 0.1, 5, 0.01, [0.85, 0.85, 0.8]);
      }
  }
  // a hélice: a rampa em espiral, a guarda e o pilar do meio
  const segs = Math.ceil(hx.turns * 36);
  for (let k = 0; k < segs; k++) {
    const th0 = hx.start + (k / 36) * Math.PI * 2,
      th1 = hx.start + ((k + 1) / 36) * Math.PI * 2;
    const ym = helixY(p, ((k + 0.5) / 36) * Math.PI * 2);
    const thm = (th0 + th1) / 2;
    const rm = (hx.r0 + hx.r1) / 2;
    const [x, z] = toXZ(p, hx.a + Math.cos(thm) * rm, hx.b + Math.sin(thm) * rm);
    const [tx, tz] = toXZ(p, -Math.sin(thm), Math.cos(thm));
    // (cada gomo inclinado com a rampa: direitos, faziam uma escada de degraus de 15 cm)
    const dy = helixY(p, ((k + 1) / 36) * Math.PI * 2) - helixY(p, (k / 36) * Math.PI * 2);
    const slope = Math.atan2(dy, (th1 - th0) * rm);
    const len = ((th1 - th0) * hx.r1 + 0.1) / Math.cos(slope);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-slope, Math.atan2(tx, tz), 0, 'YXZ'));
    parts.push({ geo: new THREE.BoxGeometry(hx.r1 - hx.r0, 0.4, len), color: CONCRETE, surf: 8, m: new THREE.Matrix4().compose(new THREE.Vector3(x, ym - 0.2, z), q, new THREE.Vector3(1, 1, 1)) });
    const [gx, gz] = toXZ(p, hx.a + Math.cos(thm) * (hx.r1 + 0.1), hx.b + Math.sin(thm) * (hx.r1 + 0.1));
    parts.push({ geo: new THREE.BoxGeometry(0.2, 1.0, len), color: [0.55, 0.55, 0.53], m: new THREE.Matrix4().compose(new THREE.Vector3(gx, ym + 0.5, gz), q, new THREE.Vector3(1, 1, 1)) });
  }
  {
    const [x, z] = toXZ(p, hx.a, hx.b);
    parts.push({ geo: new THREE.CylinderGeometry(hx.r0 - 0.2, hx.r0 - 0.2, LEVELS[5].y + 1, 20), color: CONCRETE, m: new THREE.Matrix4().makeTranslation(x, (LEVELS[5].y + 1) / 2, z) });
    // o chão de betão da entrada dos carros no L1 (a roda da hélice e o corredor até à porta)
    parts.push({ geo: new THREE.CylinderGeometry(hx.r1 + 1.2, hx.r1 + 1.2, 0.03, 40), color: CONCRETE, surf: 8, m: new THREE.Matrix4().makeTranslation(x, 0.0, z) });
    const b0 = p.helixDoor.b,
      b1 = hx.b - hx.r1;
    lbox(parts, p, hx.a, (b0 + b1) / 2, -0.015, 6.4, Math.abs(b1 - b0) + 0.4, 0.03, CONCRETE, { surf: 8 });
    for (const [a0, w0, , w1] of passageWalls(p)) lbox(parts, p, a0, (w0 + w1) / 2, 0, 0.3, Math.abs(w1 - w0), LEVELS[0].h - SLAB, WALL);
    // a cancela: o totem dos bilhetes encostado à parede de norte do corredor e a barra levantada (às riscas)
    const ta = hx.a + PASSAGE - 0.55,
      tb = p.helixDoor.b + 3.2;
    lbox(parts, p, ta, tb, 0, 0.5, 0.45, 1.35, [0.85, 0.62, 0.1], { surf: 1 });
    lbox(parts, p, ta - 0.26, tb, 0.9, 0.04, 0.3, 0.25, [0.05, 0.05, 0.07], { glow: 0.5 });
    lbox(parts, p, ta, tb + 0.6, 0, 0.35, 0.35, 1.1, [0.3, 0.3, 0.32], { surf: 1 });
    for (let k = 0; k < 8; k++) lbox(parts, p, ta - 0.05, tb + 0.6, 1.1 + k * 0.4, 0.08, 0.08, 0.4, k % 2 ? [0.9, 0.12, 0.1] : [0.95, 0.95, 0.95])
  }
  // o elevador panorâmico: seis colunas de aço do L1 até 3 m acima do terraço (duas são os umbrais da porta), o aro de
  // cada laje, a guarda de vidro baixa em cada piso (aberta na porta), o lintel da porta e a tampa
  {
    const L = p.lift;
    const top = LEVELS[5].y + 3;
    for (let k = 0; k < 6; k++) {
      const t = L.door + 0.52 + (k / 6) * Math.PI * 2;
      const [x, z] = toXZ(p, L.a + Math.cos(t) * (L.r + 0.12), L.b + Math.sin(t) * (L.r + 0.12));
      parts.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, top, 8), color: FRAME, surf: 3, m: new THREE.Matrix4().makeTranslation(x, top / 2, z) });
    }
    for (const [i, lv] of LEVELS.entries()) {
      if (i >= 1) ringParts(parts, p, L.a, L.b, L.r + 0.2, lv.y - SLAB, lv.y, 0.12, [0.82, 0.81, 0.78]);
      ringParts(parts, p, L.a, L.b, L.r + 0.15, lv.y, lv.y + 1.1, 0.03, [0.45, 0.6, 0.62], { surf: 2, keep: t => !liftDoorAt(p, t) });
      ringParts(parts, p, L.a, L.b, L.r + 0.15, lv.y + 1.07, lv.y + 1.13, 0.08, FRAME, { surf: 3, keep: t => !liftDoorAt(p, t) });
      ringParts(parts, p, L.a, L.b, L.r + 0.15, lv.y + 2.6, lv.y + 2.8, 0.1, FRAME, { surf: 3, keep: t => liftDoorAt(p, t) });
    }
    const [x, z] = toXZ(p, L.a, L.b);
    parts.push({ geo: new THREE.CylinderGeometry(L.r + 0.4, L.r + 0.4, 0.2, 24), color: FRAME, surf: 3, m: new THREE.Matrix4().makeTranslation(x, top + 0.1, z) });
  }
  // à volta do buraco da hélice: nos pisos de lojas a parede (no L1 com a passagem para a porta dos carros), nos de
  // estacionamento e no terraço o parapeito, aberto onde a rampa chega ao piso (helixClosed, a mesma da colisão)
  for (const [i, L] of LEVELS.entries()) {
    const shop = i <= 2;
    const r = shop ? hx.r1 + 1.2 : hx.r1 + 0.15;
    const N = 48;
    for (let k = 0; k < N; k++) {
      const t0 = hx.start + (k / N) * Math.PI * 2,
        t1 = hx.start + ((k + 1) / N) * Math.PI * 2;
      if (!helixClosed(p, i, (t0 + t1) / 2)) continue;
      const tm = (t0 + t1) / 2;
      const [x, z] = toXZ(p, hx.a + Math.cos(tm) * r, hx.b + Math.sin(tm) * r);
      const [tx, tz] = toXZ(p, -Math.sin(tm), Math.cos(tm));
      const y0 = L.y + (shop ? 0 : 0),
        y1 = shop ? L.y + L.h - SLAB : L.y + 1.1;
      parts.push({ geo: new THREE.BoxGeometry(0.3, y1 - y0, (t1 - t0) * r + 0.05), color: shop ? WALL : [0.55, 0.55, 0.53], m: new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(tx, tz), 0)), new THREE.Vector3(1, 1, 1)) });
      if (!shop) parts.push({ geo: new THREE.BoxGeometry(0.32, 0.25, (t1 - t0) * r + 0.05), color: [0.75, 0.6, 0.06], m: new THREE.Matrix4().compose(new THREE.Vector3(x, y1 - 0.125, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(tx, tz), 0)), new THREE.Vector3(1, 1, 1)) });
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(signs.pos, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(signs.uv, 2));
  sg.setAttribute('normal', new THREE.Float32BufferAttribute(signs.nor, 3));
  sg.setIndex(signs.idx);
  const signMesh = new THREE.Mesh(sg, signMaterial(signAtlas(p.shops)));
  // em pedaços por piso e por células de 32 m (eram 400 mil triângulos numa malha só: sem recorte nenhum, desenhava-se
  // tudo de qualquer sítio); cada pedaço com o centro, para o recorte pela distância (world/mall.ts, update)
  const buckets = new Map<string, Parts>();
  for (const part of parts) {
    const e = part.m?.elements;
    const x = e ? e[12] : 0,
      y = e ? e[13] : 0,
      z = e ? e[14] : 0;
    let level = 0;
    for (const [i, L] of LEVELS.entries()) if (y >= L.y - 0.6) level = i;
    const key = `${level},${Math.floor(x / 32)},${Math.floor(z / 32)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(part);
  }
  const geos = [...buckets.entries()].map(([key, list]) => {
    const [level, i, j] = key.split(',').map(Number);
    return { geo: merge(list), x: (i + 0.5) * 32, z: (j + 0.5) * 32, level };
  });
  const meshes: THREE.Mesh[] = [];
  if (wcPlates.length) meshes.push(plates(p, wcTexture(), wcPlates));
  salaPlates.forEach((l, k) => l.length && meshes.push(plates(p, panelTexture([`SALA ${k + 1}`], '#141018', '#f2c46b'), l)));
  totemPlates.forEach((l, k) => l.length && meshes.push(plates(p, totemTexture(k), l)));
  return { geos, extra, signs: signMesh, meshes };
}

/** O letreiro (canvas): "SHOPPING" pequeno por cima de "ALDEIA" grande, e o símbolo inventado (um A em arco). */
function logoTexture(name: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgb(76,32,24)';
  g.fillRect(0, 0, c.width, c.height);
  // o símbolo: um arco em três cores com um A branco
  const cols = ['#f2a33a', '#e0485a', '#3b7dd8'];
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    g.strokeStyle = cols[k];
    g.lineWidth = 18;
    g.arc(130, 140, 78 - k * 20, Math.PI * (0.9 + k * 0.1), Math.PI * (2.1 - k * 0.1));
    g.stroke();
  }
  g.fillStyle = '#fff';
  g.font = 'bold 120px sans-serif';
  g.textAlign = 'center';
  g.fillText('A', 130, 182);
  const [first, ...rest] = name.toUpperCase().split(' ');
  g.textAlign = 'left';
  g.font = 'bold 44px sans-serif';
  g.fillText(first, 250, 90);
  g.font = 'bold 120px sans-serif';
  g.fillText(rest.join(' ') || first, 245, 205);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function logoMaterial(tex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...(shared as unknown as Record<string, THREE.IUniform>), tex: { value: tex } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D tex;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vec3 col = pow(texture(tex, vUv).rgb, vec3(2.2));
        float letters = smoothstep(0.35, 0.8, max(max(col.r, col.g), col.b) - 0.25);
        // as letras acendem-se de noite
        vec3 em = col * letters * (0.15 + night * 3.0);
        gl_FragColor = fogged(lit(col, normalize(vNormal), 0.3, 0.0, 1.0, em, sunShadow(vWorld, normalize(vNormal))));
      }`
  });
}

/** O letreiro curvo na faixa de granito do tambor (de frente para fora da esquina). */
function logo(p: MallPlan, name: string): THREE.Mesh {
  const d = p.drum;
  // virado para fora: do centro do prédio para o tambor
  const out = Math.atan2(d.b, d.a);
  // (na frente da faixa saliente do tambor, que acaba a r + 1,8)
  const r = d.r + 1.85;
  const geo = new THREE.CylinderGeometry(r, r, 1.7, 48, 1, true, 0, Math.PI * 0.55);
  // (o cilindro do three começa no eixo z; roda-se para o meio do arco ficar virado para fora)
  const mesh = new THREE.Mesh(geo, logoMaterial(logoTexture(name)));
  const [x, z] = toXZ(p, d.a, d.b);
  const [ox, oz] = toXZ(p, Math.cos(out), Math.sin(out));
  mesh.position.set(x, 12.1, z);
  mesh.rotation.y = Math.atan2(ox, oz) - Math.PI * 0.275;
  return mesh;
}

/** Um painel de texto (canvas): as linhas sobre o fundo, para as placas de fora. */
function panelTexture(lines: string[], bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(10, 10, c.width - 20, c.height - 20);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  g.font = `bold ${n > 1 ? 64 : 96}px sans-serif`;
  lines.forEach((l, i) => g.fillText(l, c.width / 2, (c.height * (i + 0.5)) / n + 4));
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/** O pictograma dos sanitários: o homem e a mulher em branco sobre azul. */
function wcTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1e4f9a';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#ffffff';
  const person = (x: number, dress: boolean) => {
    g.beginPath();
    g.arc(x, 52, 24, 0, Math.PI * 2);
    g.fill();
    if (dress) {
      g.beginPath();
      g.moveTo(x - 14, 84);
      g.lineTo(x + 14, 84);
      g.lineTo(x + 40, 170);
      g.lineTo(x - 40, 170);
      g.closePath();
      g.fill();
    } else g.fillRect(x - 26, 84, 52, 90);
    g.fillRect(x - 20, 168, 14, 66);
    g.fillRect(x + 6, 168, 14, 66);
  };
  person(150, false);
  person(362, true);
  g.fillRect(253, 30, 6, 200);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/** A normal de fora do lado do contorno mais perto de (a, b) e o ponto do lado mais perto (as portas da planta vêm de
 * uma varredura de 0,5 m e ficam até meio metro para dentro). */
function faceNormal(p: MallPlan, a: number, b: number): { n: P2; q: P2 } {
  let best = Infinity,
    n: P2 = [0, -1],
    q: P2 = [a, b];
  for (const [P, Q] of sides(p.ring)) {
    const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
    if (L < 1e-3) continue;
    const ta = (Q[0] - P[0]) / L,
      tb = (Q[1] - P[1]) / L;
    const t = Math.max(0, Math.min(L, (a - P[0]) * ta + (b - P[1]) * tb));
    const dd = Math.hypot(P[0] + ta * t - a, P[1] + tb * t - b);
    if (dd < best) (best = dd), (n = p.orient > 0 ? [tb, -ta] : [-tb, ta]), (q = [P[0] + ta * t, P[1] + tb * t]);
  }
  return { n, q };
}

/** Uma placa plana na fachada: no ponto (a, b) do contorno, `off` para fora, de y a y + h. */
function flatSign(p: MallPlan, tex: THREE.Texture, a: number, b: number, off: number, y: number, w: number, h: number): THREE.Mesh {
  const {
    n: [na, nb],
    q: [qa, qb]
  } = faceNormal(p, a, b);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), logoMaterial(tex));
  const [x, z] = toXZ(p, qa + na * off, qb + nb * off);
  const [nx, nz] = toXZ(p, na, nb);
  mesh.position.set(x, y + h / 2, z);
  mesh.rotation.y = Math.atan2(nx, nz);
  return mesh;
}

/** Várias placas com a mesma textura numa malha: cada uma no ponto (a, b), à cota y (o meio), virada para (na, nb). */
function plates(p: MallPlan, tex: THREE.Texture, list: { a: number; b: number; y: number; w: number; h: number; na: number; nb: number }[]): THREE.Mesh {
  const geos = list.map(q => {
    const g = new THREE.PlaneGeometry(q.w, q.h);
    const [x, z] = toXZ(p, q.a, q.b);
    const [nx, nz] = toXZ(p, q.na, q.nb);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, q.y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(nx, nz), 0)), new THREE.Vector3(1, 1, 1)));
    return g;
  });
  const pos: number[] = [],
    uv: number[] = [],
    nor: number[] = [],
    idx: number[] = [];
  for (const g of geos) {
    const base = pos.length / 3;
    pos.push(...(g.getAttribute('position').array as Float32Array));
    uv.push(...(g.getAttribute('uv').array as Float32Array));
    nor.push(...(g.getAttribute('normal').array as Float32Array));
    for (const i of g.getIndex()!.array as Uint16Array) idx.push(base + i);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return new THREE.Mesh(out, logoMaterial(tex));
}

/** Os postes de luz do terraço: a cada 16 m ao longo de a, atrás das filas, onde não há lugar. */
function terracePoles(p: MallPlan): P2[] {
  const hx = p.helix;
  const bays = parkingBays(p).filter(s => s.level === 5);
  const out: P2[] = [];
  for (let a = p.amin + 12; a < p.amax - 4; a += 16)
    for (let b = -56; b <= 56; b += 16) {
      const pb = b - 0.6;
      if (!inRing(a, pb, p.ring) || !inRing(a + 1, pb + 1, p.ring) || !inRing(a - 1, pb - 1, p.ring)) continue;
      if (Math.hypot(a - hx.a, pb - hx.b) < hx.r1 + 2 || bays.some(s => Math.abs(s.a - a) < 1.5 && Math.abs(s.b - pb) < 2.8)) continue;
      out.push([a, pb]);
    }
  return out;
}

/** As luzes de noite do shopping, para os candeeiros da cidade (x, y da base, z do mundo, de 3 em 3): os projetores ao
 * pé das fachadas de oeste e de norte (a 2,5 m, a cada ~16 m: acendem a parede e o passeio) e os postes do terraço. */
export function mallLamps(p: MallPlan): Float32Array {
  const out: number[] = [];
  const W = (a: number, b: number) => [p.cx + a * p.ux + b * p.vx, p.cz + a * p.uz + b * p.vz];
  for (const [P, Q] of sides(p.ring)) {
    const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
    if (L < 10) continue;
    const ta = (Q[0] - P[0]) / L,
      tb = (Q[1] - P[1]) / L;
    const na = p.orient > 0 ? tb : -tb,
      nb = p.orient > 0 ? -ta : ta;
    if (!(nb < -0.8 || na > 0.8)) continue;
    for (let t = 6; t < L - 4; t += 16) {
      const [x, z] = W(P[0] + ta * t + na * 2.5, P[1] + tb * t + nb * 2.5);
      out.push(x, p.base, z);
    }
  }
  // (a lanterna fica 4,75 m acima da base, como nos candeeiros: o poste tem 7)
  for (const [a, b] of terracePoles(p)) {
    const [x, z] = W(a, b);
    out.push(x, p.base + LEVELS[5].y + 7 - 4.75, z);
  }
  return Float32Array.from(out);
}

/** O terraço: os lugares pintados, os postes de luz e as setas (no exterior: vê-se de longe e de cima). */
function terrace(p: MallPlan): THREE.BufferGeometry {
  const parts: Parts = [];
  const y = LEVELS[5].y;
  const hx = p.helix;
  const LINE: RGB = [0.85, 0.85, 0.8];
  const bays = parkingBays(p).filter(s => s.level === 5);
  for (const s of bays) {
    lbox(parts, p, s.a - 1.25, s.b, y + 0.01, 0.1, 5, 0.012, LINE);
    lbox(parts, p, s.a + 1.25, s.b, y + 0.01, 0.1, 5, 0.012, LINE);
  }
  for (const [a, pb] of terracePoles(p)) {
      const [x, z] = toXZ(p, a, pb);
      parts.push({ geo: new THREE.CylinderGeometry(0.09, 0.13, 7, 8), color: [0.45, 0.47, 0.48], surf: 3, m: new THREE.Matrix4().makeTranslation(x, y + 3.5, z) });
      parts.push({ geo: new THREE.CylinderGeometry(0.35, 0.35, 0.5, 8), color: [0.85, 0.85, 0.82], m: new THREE.Matrix4().makeTranslation(x, y + 0.25, z) });
      for (const s of [-1, 1]) lbox(parts, p, a, pb + s * 0.55, y + 6.85, 0.35, 0.9, 0.18, [1, 0.96, 0.85], { glow: 1.0 });
    }
  // as setas de sentido nas faixas entre as filas (para a saída, a oeste da hélice)
  for (let a = p.amin + 20; a < p.amax - 8; a += 24)
    for (let b = -56; b <= 40; b += 16) {
      const ab = b + 10.5;
      if (!inRing(a, ab, p.ring) || Math.hypot(a - hx.a, ab - hx.b) < hx.r1 + 3) continue;
      lbox(parts, p, a, ab, y + 0.01, 3, 0.25, 0.012, LINE);
      for (const s of [-1, 1]) lbox(parts, p, a - 1.2, ab + s * 0.35, y + 0.01, 0.8, 0.22, 0.012, LINE, { yaw: s * 0.6 });
    }
  return merge(parts);
}

/** A sinalização do estacionamento (no grupo de dentro): os nomes dos pisos nos pilares perto da rampa, as placas
 * verdes da saída na faixa da hélice (em cada piso e no terraço) e a do térreo. */
function parkingSigns(p: MallPlan): THREE.Mesh[] {
  const hx = p.helix;
  const pillars = parkingPillars(p)
    .map(q => ({ q, d: Math.hypot(q[0] - hx.a, q[1] - hx.b) }))
    .sort((u, v) => u.d - v.d)
    .slice(0, 10)
    .map(u => u.q);
  const out: THREE.Mesh[] = [];
  for (const [level, name] of [
    [3, 'G4'],
    [4, 'G5']
  ] as [number, string][]) {
    const list: { a: number; b: number; y: number; w: number; h: number; na: number; nb: number }[] = [];
    for (const [a, b] of pillars)
      for (const [na, nb] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ])
        list.push({ a: a + na * 0.32, b: b + nb * 0.32, y: LEVELS[level].y + 1.9, w: 0.56, h: 0.56, na, nb });
    out.push(plates(p, panelTexture([name], '#f2c21b', '#111111'), list));
  }
  // as placas verdes da saída, penduradas por cima da faixa da hélice, viradas para quem vem do norte
  const exits: { a: number; b: number; y: number; w: number; h: number; na: number; nb: number }[] = [];
  const lane = (hx.b - hx.r1 + p.helixDoor.b) / 2;
  for (const level of [3, 4, 5]) {
    const y = LEVELS[level].y + (level === 5 ? 3.2 : LEVELS[level].h - SLAB - 0.55);
    exits.push({ a: hx.a + 16, b: lane, y, w: 3.0, h: 0.6, na: 1, nb: 0 });
  }
  out.push(plates(p, panelTexture(['↓  SAÍDA  ·  RAMPA'], '#1e7a3c', '#ffffff'), exits));
  return out;
}

/** Monta o shopping: o grupo no centro do contorno (o chamador põe-no à cota do térreo). */
export function buildMall(d: MallData, material: THREE.Material, indoor: THREE.Material): { group: THREE.Group; plan: MallPlan; inside: THREE.Group; cab: THREE.Mesh } {
  const plan = mallPlan(d);
  const group = new THREE.Group();
  group.position.set(plan.cx, plan.base, plan.cz);
  // (a sombra vai pela camada CAST, como a ponte: o castShadow sozinho não a fazia, e o sol entrava pelo telhado)
  const ext = new THREE.Mesh(exterior(plan), material);
  ext.layers.enable(CAST);
  group.add(ext);
  group.add(logo(plan, d.name));
  // o letreiro por cima do arco do norte e a placa da porta dos carros (no lintel do pórtico)
  group.add(flatSign(plan, logoTexture(d.name), plan.northDoor.a, plan.northDoor.b, 0.97, 7.75, 5.6, 1.4));
  group.add(flatSign(plan, panelTexture(['↓ Estacionamento', 'Saída de Veículos →'], '#f2f2ee', '#1d2a3a'), plan.helixDoor.a, plan.helixDoor.b, 0.83, 4.65, 5.0, 0.94));
  // o terraço (o estacionamento a céu aberto do 6.º piso): betão com as linhas dos lugares
  for (const g of slab(plan, LEVELS[5].y, [circle(plan.helix.a, plan.helix.b, plan.helix.r1 + 0.2, 36), circle(plan.lift.a, plan.lift.b, plan.lift.r + 0.15, 24)], [0.4, 0.4, 0.39], [0.5, 0.5, 0.48], 8)) {
    const m = new THREE.Mesh(g, material);
    m.layers.enable(CAST);
    group.add(m);
  }
  // o telhado (o terraço) e a laje de cobertura vista de fora ficam no exterior; o resto do interior fica num grupo à
  // parte, que só se mostra perto
  {
    const t = new THREE.Mesh(terrace(plan), material);
    t.layers.enable(CAST);
    group.add(t);
  }
  const inside = new THREE.Group();
  for (const m of parkingSigns(plan)) inside.add(m);
  // a cabina do elevador (anda: world/mall.ts) e a placa por cima da porta em cada piso
  const cab = liftCab(plan, indoor);
  {
    const [x, z] = toXZ(plan, plan.lift.a, plan.lift.b);
    cab.position.set(x, 0, z);
    inside.add(cab);
    const L = plan.lift;
    const na = Math.cos(L.door),
      nb = Math.sin(L.door);
    LEVELS.forEach((lv, i) =>
      inside.add(plates(plan, panelTexture([`Elevador · ${['L1', 'L2', 'L3', 'G4', 'G5', 'Terraço'][i]}`], '#1d3a6e', '#ffffff'), [{ a: L.a + na * (L.r + 0.22), b: L.b + nb * (L.r + 0.22), y: lv.y + 3.0, w: 1.7, h: 0.36, na, nb }]))
    );
  }
  const { geos, extra, signs, meshes } = interior(plan);
  for (const m of meshes) inside.add(m);
  for (const g of geos) {
    const m = new THREE.Mesh(g.geo, indoor);
    m.userData.cell = [g.x, g.z, g.level];
    inside.add(m);
  }
  for (const g of extra) inside.add(new THREE.Mesh(g, indoor));
  inside.add(signs);
  group.add(inside);
  return { group, plan, inside, cab };
}

export { inRing as mallInRing, toXZ as mallToXZ };
