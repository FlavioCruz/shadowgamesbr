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

/** Uma loja: o retângulo local, o lado da frente (a porta dá para o corredor), o piso, o tipo e o letreiro. */
export interface Shop {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
  front: 'a0' | 'a1' | 'b0' | 'b1';
  level: number;
  kind: 'loja' | 'ancora' | 'comida' | 'cinema';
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
  /** a hélice do estacionamento: centro (a, b), raios, do térreo ao terraço */
  helix: { a: number; b: number; r0: number; r1: number; pitch: number; turns: number };
  /** o tambor da esquina (a entrada principal) e a entrada em semicírculo da Rua Barão de São Francisco */
  drum: { a: number; b: number; r: number };
  westDoor: { a: number; b: number };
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
  // a hélice no canto sudeste (a "Saída de Veículos")
  const [, hiS] = widthAt(amin + 14);
  const helix = { a: amin + 14, b: hiS - 13, r0: 3.5, r1: 9.5, pitch: 5.5, turns: 23.5 / 5.5 };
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
  // onde não pode haver loja: as praças, a hélice, o tambor e o hall dele até ao anel, a entrada de oeste
  const blocked = (a0: number, a1: number, b0: number, b1: number) => {
    const near = (c: { a: number; b: number }, r: number) => {
      const qa = Math.max(a0, Math.min(a1, c.a)),
        qb = Math.max(b0, Math.min(b1, c.b));
      return Math.hypot(qa - c.a, qb - c.b) < r;
    };
    if (plazas.some(pz => near(pz, pz.r))) return true;
    if (near(helix, helix.r1 + 1.5)) return true;
    if (near(drum, drum.r + 3)) return true;
    // o hall da entrada principal: do tambor ao canto noroeste do anel
    if (a1 > aN - hw && b0 < bW + hw && a0 < drum.a + drum.r && b1 > drum.b - drum.r) return true;
    if (a1 > westDoor.a - 7 && a0 < westDoor.a + 7 && b1 < bW - hw + 0.1) return true;
    return false;
  };
  const fits = (a0: number, a1: number, b0: number, b1: number) => {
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
    return !blocked(a0, a1, b0, b1);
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
        if (fits(a0 + 0.05, a1 - 0.05, b0 + 0.05, b1 - 0.05)) {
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
        if (fits(a0 + 0.05, a1 - 0.05, b0 + 0.05, b1 - 0.05)) {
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
      stripB(bW + hw, hi, aN + hw, 1, level, 40, Math.max(16, hi - bW - hw - 1), 'cinema');
    } else {
      stripA(aS + hw, aN - hw, bE + hw, 1, level, 24, 8, 'loja');
      stripB(bW + hw, hi, aN + hw, 1, level, 30, 16, level === 0 ? 'ancora' : 'loja');
    }
    // a ponta sul: as âncoras (lojas grandes), viradas para o corredor do sul
    stripB(lo, hi, aS - hw, -1, level, 40, 18, 'ancora');
  }
  let area2 = 0;
  for (let i = 0; i < ring.length; i++) {
    const [a0, b0] = ring[i],
      [a1, b1] = ring[(i + 1) % ring.length];
    area2 += a0 * b1 - a1 * b0;
  }
  return { cx, cz, base: d.base, height: d.height, ux, uz, vx, vz, ring, orient: area2 > 0 ? 1 : -1, amin, amax, aN, aS, bW, bE, hw, plazas, voids, shops, seating, escalators, helix, drum, westDoor };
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

/** O exterior: embasamento, corpo, faixas de vidro, janelas altas, faixa de janelas, platibanda e o tambor da esquina. */
function exterior(p: MallPlan): THREE.BufferGeometry {
  const parts: Parts = [];
  const top = LEVELS[5].y;
  const H = p.height;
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
    const bays = Math.max(1, Math.round(L / 7.8));
    const bw = L / bays;
    for (let i = 0; i < bays; i++) {
      const t0 = i * bw,
        t1 = (i + 1) * bw;
      const seed = Math.abs(Math.round(P[0] * 7 + P[1] * 13 + i * 31));
      // a entrada de oeste (a do semicírculo da planta): o vão de vidro com as portas, sem o embasamento
      const ta = (Q[0] - P[0]) / L,
        tb = (Q[1] - P[1]) / L;
      const ma = P[0] + ta * (t0 + t1) / 2,
        mb = P[1] + tb * (t0 + t1) / 2;
      if (Math.hypot(ma - p.westDoor.a, mb - p.westDoor.b) < 6) {
        edgeBox(parts, p, P, Q, t0, t1, -0.6, 0, 0.12, 0.1, GRANITE_LIGHT, 1);
        edgeBox(parts, p, P, Q, t0, t1, -0.6, 3.6, 5.5, 0.4, GRANITE, 1);
        for (let x = t0; x <= t1 + 1e-3; x += (t1 - t0) / 4) edgeBox(parts, p, P, Q, x - 0.06, x + 0.06, -0.6, 0, 3.6, 0.14, FRAME, 3);
        edgeBox(parts, p, P, Q, t0, t1, 0.1, 5.5, p.height, 0.4, CREAM);
        continue;
      }
      // o embasamento: granito polido, com o painel cego creme recuado no meio (ou a montra de vidro)
      edgeBox(parts, p, P, Q, t0, t1, 0.25, 0, 0.6, 0.6, GRANITE_LIGHT, 1);
      edgeBox(parts, p, P, Q, t0, t0 + 1.1, 0.35, 0, 5.5, 0.7, GRANITE, 1);
      edgeBox(parts, p, P, Q, t1 - 1.1, t1, 0.35, 0, 5.5, 0.7, GRANITE, 1);
      edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.25, 4.3, 5.5, 0.5, GRANITE, 1);
      const shopFront = seed % 3 === 0;
      if (shopFront) {
        edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.05, 0.6, 4.3, 0.12, GLASS, 2);
        for (let x = t0 + 1.1; x <= t1 - 1.1 + 1e-3; x += (t1 - t0 - 2.2) / 3) edgeBox(parts, p, P, Q, x - 0.05, x + 0.05, 0.12, 0.6, 4.3, 0.14, FRAME, 3);
      } else if (seed % 5 === 1) {
        // a porta de enrolar verde (cargas)
        edgeBox(parts, p, P, Q, t0 + 1.4, t1 - 1.4, 0.1, 0.6, 3.6, 0.15, [0.12, 0.42, 0.2]);
        edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.0, 3.6, 4.3, 0.2, CREAM_SHADE);
      } else edgeBox(parts, p, P, Q, t0 + 1.1, t1 - 1.1, 0.0, 0.6, 4.3, 0.2, CREAM_SHADE);
      // o corpo: as pilastras salientes e, entre elas, a parede creme ou a faixa de pano de vidro
      edgeBox(parts, p, P, Q, t0, t0 + 1.3, 0.45, 5.5, top, 0.9, CREAM);
      edgeBox(parts, p, P, Q, t1 - 1.3, t1, 0.45, 5.5, top, 0.9, CREAM);
      const glass = seed % 4 === 2;
      const arch = seed % 4 === 0;
      if (glass) {
        edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 0.1, 5.5, 7.5, 0.4, CREAM);
        edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, -0.2, 7.5, 21, 0.1, GLASS, 2);
        for (let y = 7.5; y <= 21 + 1e-3; y += 1.5) edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, -0.12, y - 0.05, y + 0.05, 0.12, FRAME, 3);
        for (let x = t0 + 1.3; x <= t1 - 1.3 + 1e-3; x += (t1 - t0 - 2.6) / 3) edgeBox(parts, p, P, Q, x - 0.05, x + 0.05, -0.12, 7.5, 21, 0.12, FRAME, 3);
        edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 0.1, 21, top, 0.4, CREAM);
      } else if (arch) {
        // a janela alta com o topo em arco (aproximado por degraus de vidro)
        edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 0.1, 5.5, top, 0.4, CREAM);
        const w = t1 - t0 - 3.6;
        const c = (t0 + t1) / 2;
        edgeBox(parts, p, P, Q, c - w / 2, c + w / 2, 0.16, 9, 16, 0.06, GLASS, 2);
        for (let k = 0; k < 6; k++) {
          const yy = 16 + (k * w) / 12;
          const hw = (w / 2) * Math.sqrt(Math.max(0, 1 - ((k + 0.5) / 6) ** 2));
          edgeBox(parts, p, P, Q, c - hw, c + hw, 0.16, yy, yy + w / 12, 0.06, GLASS, 2);
        }
        edgeBox(parts, p, P, Q, c - w / 2 - 0.15, c + w / 2 + 0.15, 0.2, 8.8, 9, 0.1, FRAME, 3);
      } else edgeBox(parts, p, P, Q, t0 + 1.3, t1 - 1.3, 0.1, 5.5, top, 0.4, CREAM);
      // a faixa de janelas pequenas debaixo da platibanda
      for (let x = t0 + 1.6; x + 0.9 <= t1 - 1.4; x += 1.5) edgeBox(parts, p, P, Q, x, x + 0.9, 0.32, 21.9, 22.9, 0.05, GLASS, 2);
    }
    // a cornija e a platibanda
    edgeBox(parts, p, P, Q, 0, L, 0.6, top, top + 0.35, 1.2, CREAM_SHADE);
    edgeBox(parts, p, P, Q, 0, L, 0.3, top + 0.35, H, 0.45, CREAM);
  }
  // o tambor da esquina: anel de granito com a porta, a pala, o vidro curvo, a faixa do letreiro, o vidro de cima
  const d = p.drum;
  const ring = (r: number, y0: number, y1: number, color: RGB, surf?: number, glow?: number, seg = 40) => {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2,
        a1 = ((k + 1) / seg) * Math.PI * 2;
      const P: P2 = [d.a + Math.cos(a0) * r, d.b + Math.sin(a0) * r],
        Q: P2 = [d.a + Math.cos(a1) * r, d.b + Math.sin(a1) * r];
      const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
      const [x, z] = toXZ(p, (P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2);
      const [wx, wz] = toXZ(p, Q[0] - P[0], Q[1] - P[1]);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, (y0 + y1) / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(wx, wz), 0)), new THREE.Vector3(1, 1, 1));
      parts.push({ geo: new THREE.BoxGeometry(0.4, y1 - y0, L + 0.05), color, m, surf, glow });
    }
  };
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
  ring(d.r, 0, 0.6, GRANITE_LIGHT, 1);
  ring(d.r, 0.6, 4.6, GLASS, 2);
  ring(d.r + 0.1, 4.6, 5.5, GRANITE, 1);
  ring(d.r + 1.4, 5.3, 5.8, GRANITE, 1);
  ring(d.r - 0.4, 5.8, 10.2, GLASS, 2);
  ring(d.r + 1.6, 10.2, 11.8, GRANITE, 1);
  ring(d.r - 0.2, 11.8, 16.5, GLASS, 2);
  ring(d.r + 0.6, 16.5, 17.2, GRANITE, 1);
  ring(d.r - 1.0, 17.2, 22.5, GLASS, 2, 0, 32);
  ring(d.r - 0.8, 22.5, 23.2, CREAM_SHADE);
  // os montantes do vidro curvo
  for (let k = 0; k < 20; k++) {
    const ang = (k / 20) * Math.PI * 2;
    for (const [r, y0, y1] of [
      [d.r, 0.6, 4.6],
      [d.r - 0.35, 5.8, 10.2],
      [d.r - 0.15, 11.8, 16.5],
      [d.r - 0.95, 17.2, 22.5]
    ] as [number, number, number][]) {
      const [x, z] = toXZ(p, d.a + Math.cos(ang) * r, d.b + Math.sin(ang) * r);
      parts.push({ geo: new THREE.BoxGeometry(0.12, y1 - y0, 0.12), color: FRAME, surf: 3, m: new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z) });
    }
  }
  return merge(parts);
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
function interior(p: MallPlan): { geo: THREE.BufferGeometry; extra: THREE.BufferGeometry[]; signs: THREE.Mesh } {
  const parts: Parts = [];
  const extra: THREE.BufferGeometry[] = [];
  const holes = p.voids.map(v => circle(v.a, v.b, v.r));
  const STONE: RGB = [0.62, 0.58, 0.52];
  const CEIL: RGB = [0.9, 0.89, 0.86];
  const WALL: RGB = [0.82, 0.8, 0.76];
  const CONCRETE: RGB = [0.36, 0.36, 0.35];
  const signs = { pos: [] as number[], uv: [] as number[], nor: [] as number[], idx: [] as number[] };
  // as lajes
  for (const [i, L] of LEVELS.entries()) {
    if (i === 5) continue;
    const hs = i === 1 || i === 2 ? holes : [];
    if (L.kind === 'loja') extra.push(...slab(p, L.y, hs, STONE, CEIL, 7));
    else extra.push(...slab(p, L.y, [], CONCRETE, i === 3 ? CEIL : [0.5, 0.5, 0.48], 8));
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
    // as paredes de lado e a de trás (por dentro, claras), o chão de dentro, as luzes
    const sideWall = (aa0: number, aa1: number, bb0: number, bb1: number) => lbox(parts, p, (aa0 + aa1) / 2, (bb0 + bb1) / 2, y, Math.max(0.2, aa1 - aa0), Math.max(0.2, bb1 - bb0), H, wall);
    if (fa) {
      sideWall(s.a0, s.a1, s.b0, s.b0 + 0.2);
      sideWall(s.a0, s.a1, s.b1 - 0.2, s.b1);
      sideWall(fa < 0 ? s.a1 - 0.2 : s.a0, fa < 0 ? s.a1 : s.a0 + 0.2, s.b0, s.b1);
    } else {
      sideWall(s.a0, s.a0 + 0.2, s.b0, s.b1);
      sideWall(s.a1 - 0.2, s.a1, s.b0, s.b1);
      sideWall(s.a0, s.a1, fb < 0 ? s.b1 - 0.2 : s.b0, fb < 0 ? s.b1 : s.b0 + 0.2);
    }
    const floorC: RGB = s.kind === 'cinema' ? [0.25, 0.08, 0.1] : seed % 3 === 0 ? [0.5, 0.36, 0.24] : seed % 3 === 1 ? [0.75, 0.74, 0.72] : [0.35, 0.33, 0.32];
    lbox(parts, p, am, bm, y + 0.01, la - 0.4, lb - 0.4, 0.02, floorC, { surf: 1 });
    for (let a = s.a0 + 2; a < s.a1 - 1; a += 3.5) for (let b = s.b0 + 2; b < s.b1 - 1; b += 3.5) lbox(parts, p, a, b, y + H - 0.08, 0.6, 0.6, 0.05, [1, 0.95, 0.85], { glow: 1.5 });
    // o recheio, conforme a loja: araras de roupa, prateleiras com caixas, mesas com produtos, manequins, o caixa
    if (s.kind === 'loja' || s.kind === 'ancora') {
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
      // o átrio do cinema: a bombonnière e as filas de cadeiras ao fundo não se veem; a bilheteira
      lbox(parts, p, am, bm, y, fa ? 1 : la * 0.5, fa ? lb * 0.5 : 1, 1.1, [0.35, 0.1, 0.12], { surf: 1 });
      lbox(parts, p, am, bm, y + 2.4, fa ? 0.1 : la * 0.5, fa ? lb * 0.5 : 0.1, 0.9, [0.9, 0.75, 0.25], { glow: 1.0 });
    }
  }
  // a esplanada da praça de alimentação: mesas e cadeiras
  for (const [a0, a1, b0, b1] of p.seating) {
    const y = LEVELS[2].y;
    for (let a = a0 + 1.5; a < a1 - 1; a += 2.6)
      for (let b = b0 + 1.5; b < b1 - 1; b += 2.4) {
        if (p.plazas.some(pz => Math.hypot(a - pz.a, b - pz.b) < pz.r + 1)) continue;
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
  // as escadas rolantes: os degraus, as saias de aço e os corrimãos
  for (const e of p.escalators) {
    const y0 = LEVELS[e.level].y,
      y1 = LEVELS[e.level + 1].y;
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
    for (let a = p.amin + 4; a < p.amax; a += 8)
      for (let b = -60; b <= 60; b += 8) {
        // (a 1 m do contorno, pelo menos: senão o pilar saía da parede)
        if (![[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([da, db]) => inRing(a + da, b + db, p.ring)) || Math.hypot(a - hx.a, b - hx.b) < hx.r1 + 1) continue;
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
    const th0 = Math.PI + (k / 36) * Math.PI * 2,
      th1 = Math.PI + ((k + 1) / 36) * Math.PI * 2;
    const ym = ((k + 0.5) / 36) * hx.pitch;
    const thm = (th0 + th1) / 2;
    const rm = (hx.r0 + hx.r1) / 2;
    const [x, z] = toXZ(p, hx.a + Math.cos(thm) * rm, hx.b + Math.sin(thm) * rm);
    const [tx, tz] = toXZ(p, -Math.sin(thm), Math.cos(thm));
    const len = (th1 - th0) * hx.r1 + 0.1;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(tx, tz), 0));
    parts.push({ geo: new THREE.BoxGeometry(hx.r1 - hx.r0, 0.4, len), color: CONCRETE, surf: 8, m: new THREE.Matrix4().compose(new THREE.Vector3(x, ym - 0.2, z), q, new THREE.Vector3(1, 1, 1)) });
    const [gx, gz] = toXZ(p, hx.a + Math.cos(thm) * (hx.r1 + 0.1), hx.b + Math.sin(thm) * (hx.r1 + 0.1));
    parts.push({ geo: new THREE.BoxGeometry(0.2, 1.0, len), color: [0.55, 0.55, 0.53], m: new THREE.Matrix4().compose(new THREE.Vector3(gx, ym + 0.5, gz), q, new THREE.Vector3(1, 1, 1)) });
  }
  {
    const [x, z] = toXZ(p, hx.a, hx.b);
    parts.push({ geo: new THREE.CylinderGeometry(hx.r0 - 0.2, hx.r0 - 0.2, LEVELS[5].y + 1, 20), color: CONCRETE, m: new THREE.Matrix4().makeTranslation(x, (LEVELS[5].y + 1) / 2, z) });
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(signs.pos, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(signs.uv, 2));
  sg.setAttribute('normal', new THREE.Float32BufferAttribute(signs.nor, 3));
  sg.setIndex(signs.idx);
  const signMesh = new THREE.Mesh(sg, signMaterial(signAtlas(p.shops)));
  return { geo: merge(parts), extra, signs: signMesh };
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
  const r = d.r + 1.65;
  const geo = new THREE.CylinderGeometry(r, r, 1.5, 48, 1, true, 0, Math.PI * 0.55);
  // (o cilindro do three começa no eixo z; roda-se para o meio do arco ficar virado para fora)
  const mesh = new THREE.Mesh(geo, logoMaterial(logoTexture(name)));
  const [x, z] = toXZ(p, d.a, d.b);
  const [ox, oz] = toXZ(p, Math.cos(out), Math.sin(out));
  mesh.position.set(x, 11.0, z);
  mesh.rotation.y = Math.atan2(ox, oz) - Math.PI * 0.275;
  return mesh;
}

/** Monta o shopping: o grupo no centro do contorno (o chamador põe-no à cota do térreo). */
export function buildMall(d: MallData, material: THREE.Material, indoor: THREE.Material): { group: THREE.Group; plan: MallPlan; inside: THREE.Group } {
  const plan = mallPlan(d);
  const group = new THREE.Group();
  group.position.set(plan.cx, plan.base, plan.cz);
  const ext = new THREE.Mesh(exterior(plan), material);
  ext.castShadow = true;
  group.add(ext);
  group.add(logo(plan, d.name));
  // o terraço (o estacionamento a céu aberto do 6.º piso): betão com as linhas dos lugares
  for (const g of slab(plan, LEVELS[5].y, [], [0.4, 0.4, 0.39], [0.5, 0.5, 0.48], 8)) group.add(new THREE.Mesh(g, material));
  // o telhado (o terraço) e a laje de cobertura vista de fora ficam no exterior; o resto do interior fica num grupo à
  // parte, que só se mostra perto
  const inside = new THREE.Group();
  const { geo, extra, signs } = interior(plan);
  inside.add(new THREE.Mesh(geo, indoor));
  for (const g of extra) inside.add(new THREE.Mesh(g, indoor));
  inside.add(signs);
  group.add(inside);
  return { group, plan, inside };
}

export { inRing as mallInRing, toXZ as mallToXZ };
