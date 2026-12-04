/**
 * A obra: um quarteirão de 64 × 64 m em voxels de 0,5 m, com uma rua no meio e prédios dos dois lados.
 * O tipo de quarteirão acompanha a etapa (tema): casas da sua rua, o bairro com padaria e sobrados, a
 * cidade com prédios e galpões, a metrópole com torres, os arranha-céus de vidro, as cidades antigas
 * (tijolo, ardósia e taipa) e a estação polar da Antártida.
 *
 * Cada prédio guarda os seus voxels (chaves e material) para a conta de quanto ainda está de pé.
 * Sem desenho: os testes rodam isto no Node.
 */
import { VoxelWorld } from '../../../shared/voxel/voxels.js';
import { M, AIR } from '../../../shared/voxel/materials.js';
import { makeRng } from '../../../shared/voxel/noise.js';

export const SIZE = 128;
export const GROUND = 6; // a superfície fica em y = 6 (o primeiro ar é 7)
const Y0 = GROUND + 1;
export const FLOOR = 6; // um andar: 3 m

/** O que é prédio (estrutura que conta). O resto (chão, árvores, entulho) não conta. */
export const BUILDING = new Uint8Array(256);
for (const k of ['concrete', 'oldBrick', 'brick', 'plaster', 'tile', 'glass', 'planks', 'darkwood', 'slate', 'iron', 'cobble', 'rammed', 'paintBlue', 'paintYellow', 'paintGreen', 'paintPink', 'paintWhite', 'mirror', 'steel', 'redPaint', 'clothRed', 'clothBlue', 'clothCream', 'lamp']) BUILDING[M[k]] = 1;
/** Quanto cada material alcança para o lado (voxels) a partir de um apoio: o peso (shared/voxel/load.js). */
export const REACH = new Uint8Array(256);
Object.assign(REACH, {
  [M.concrete]: 8,
  [M.steel]: 10,
  [M.iron]: 10,
  [M.oldBrick]: 4,
  [M.brick]: 5,
  [M.cobble]: 4,
  [M.rammed]: 3,
  [M.plaster]: 4,
  [M.paintBlue]: 4,
  [M.paintYellow]: 4,
  [M.paintGreen]: 4,
  [M.paintPink]: 4,
  [M.paintWhite]: 4,
  [M.tile]: 6,
  [M.slate]: 6,
  [M.planks]: 6,
  [M.darkwood]: 6,
  [M.redPaint]: 6,
  [M.glass]: 8,
  [M.mirror]: 8,
  [M.clothRed]: 3,
  [M.clothBlue]: 3,
  [M.clothCream]: 3,
  [M.lamp]: 3
});
/** O entulho: tijolo e telha viram entulho avermelhado; o resto, cinza. */
export const rubbleOf = m => ([M.brick, M.oldBrick, M.tile, M.rammed, M.redPaint, M.paintPink].includes(m) ? M.brickRubble : M.rubble);
export const isRubble = m => m === M.rubble || m === M.brickRubble;

/** Altura do mundo para cada tema (voxels). */
export const HEIGHTS = { rua: 48, bairro: 64, cidade: 96, metropole: 128, arranhaceu: 192, velho: 80, polo: 64 };

const PAINTS = [M.paintBlue, M.paintYellow, M.paintGreen, M.paintPink, M.paintWhite, M.plaster];

/**
 * Gera o quarteirão do tema com a semente. Devolve { world, buildings, info }; cada prédio:
 * { id, kind, x0, z0, x1, z1, h, keys (Int32Array), mats (Uint8Array), total }.
 */
export function generateBlock(theme = 'rua', seed = 1) {
  const H = HEIGHTS[theme] || 96;
  const world = new VoxelWorld(SIZE, H, SIZE);
  const rng = makeRng(seed);
  const polar = theme === 'polo';
  // chão: rocha-mãe, terra, e a superfície (grama, neve no polo)
  for (let z = 0; z < SIZE; z++)
    for (let x = 0; x < SIZE; x++) {
      world.setRaw(x, 0, z, M.bedrock);
      for (let y = 1; y < GROUND; y++) world.setRaw(x, y, z, polar ? M.ice : M.dirt);
      world.setRaw(x, GROUND, z, polar ? M.snow : M.grass);
    }
  const buildings = [];
  const info = { theme, seed, height: H, street: null };
  if (polar) polarStation(world, rng, buildings);
  else {
    // a rua (asfalto) no meio, com calçadas
    const sz0 = 56,
      sz1 = 72;
    info.street = [sz0, sz1];
    for (let z = sz0 - 3; z < sz1 + 3; z++)
      for (let x = 0; x < SIZE; x++) world.setRaw(x, GROUND, z, z < sz0 || z >= sz1 ? M.sidewalk : (z === 63 || z === 64) && x % 8 < 4 ? M.paintWhite : M.asphalt);
    // os lotes dos dois lados
    const plan = LOTS[theme] || LOTS.cidade;
    for (const side of [0, 1]) {
      const zA = side ? sz1 + 5 : 6,
        zB = side ? SIZE - 6 : sz0 - 5;
      const widths = splitLots(plan, rng);
      let x = 6;
      for (const w of widths) {
        const kind = plan.kinds[Math.floor(rng() * plan.kinds.length)];
        const lot = { x0: x, x1: x + w - 1, z0: zA, z1: zB, front: side ? 0 : 1 };
        const b = build(world, kind, lot, rng, theme);
        if (b) buildings.push(b);
        x += w + plan.gap;
      }
    }
    // árvores na calçada (enfeite: não contam)
    for (let x = 10; x < SIZE - 6; x += 14 + Math.floor(rng() * 6)) for (const z of [sz0 - 2, sz1 + 1]) if (rng() < 0.6) tree(world, x, z, rng);
  }
  // as chaves de cada prédio (para a conta do que está de pé); um voxel é de um prédio só
  const claimed = new Set();
  buildings.forEach((b, i) => {
    b.id = i + 1;
    collect(world, b, claimed);
  });
  return { world, buildings, info };
}

/** Os lotes de cada tema: largura (min, max) dos prédios, espaço entre eles e o que pode ter. */
const LOTS = {
  rua: { min: 15, max: 17, n: 6, gap: 3, kinds: ['casa', 'casa', 'sobrado'] },
  bairro: { min: 18, max: 22, n: 5, gap: 3, kinds: ['casa', 'sobrado', 'comercio', 'predinho'] },
  cidade: { min: 22, max: 30, n: 4, gap: 3, kinds: ['predio', 'predio', 'galpao', 'comercio'] },
  metropole: { min: 26, max: 34, n: 3, gap: 4, kinds: ['predio', 'torre', 'torre'] },
  arranhaceu: { min: 30, max: 36, n: 3, gap: 4, kinds: ['arranhaceu', 'torre', 'arranhaceu'] },
  velho: { min: 18, max: 22, n: 5, gap: 3, kinds: ['antigo', 'antigo', 'taipa', 'igreja'] }
};
function splitLots(plan, rng) {
  const out = [];
  let left = SIZE - 12;
  for (let i = 0; i < plan.n; i++) {
    const rest = plan.n - i;
    let w = plan.min + Math.floor(rng() * (plan.max - plan.min + 1));
    w = Math.min(w, left - (rest - 1) * (plan.min + plan.gap));
    if (w < plan.min - 2) break;
    out.push(w);
    left -= w + plan.gap;
  }
  return out;
}

/* ------------------------------------------------------------------ desenho */
function makeDraw(world) {
  const set = (x, y, z, m) => world.setRaw(x, y, z, m);
  const box = (x0, y0, z0, x1, y1, z1, m) => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, typeof m === 'function' ? m(x, y, z) : m);
  };
  const shell = (x0, y0, z0, x1, y1, z1, m) => {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === z1) set(x, y, z, typeof m === 'function' ? m(x, y, z) : m);
  };
  return { set, box, shell };
}

/** Janelas numa parede: a cada `step` voxels, `w` de largura e `h` de altura, `sill` acima do piso. */
const isWindow = (u, yl, { step = 4, w = 2, h = 2, sill = 2, off = 1 }) => (u - off) % step >= 0 && (u - off) % step < w && yl >= sill && yl < sill + h;

function build(world, kind, lot, rng, theme) {
  const d = makeDraw(world);
  // recua do fundo do lote e fica perto da calçada
  const w = lot.x1 - lot.x0 + 1;
  const depthMax = lot.z1 - lot.z0 + 1;
  let depth = Math.min(depthMax, kind === 'casa' ? 16 + Math.floor(rng() * 4) : kind === 'galpao' ? depthMax : Math.min(depthMax, w + 2));
  depth = Math.max(10, depth);
  const z0 = lot.front ? lot.z1 - depth + 1 : lot.z0,
    z1 = z0 + depth - 1;
  const x0 = lot.x0,
    x1 = lot.x1;
  const b = { kind, x0, z0, x1, z1, h: 0, lot };
  const paint = PAINTS[Math.floor(rng() * PAINTS.length)];
  const fz = lot.front ? z1 : z0; // a frente (para a rua)
  const H = world.sy;
  if (kind === 'casa' || kind === 'sobrado') {
    const floors = kind === 'casa' ? 1 : 2;
    const top = Y0 + floors * FLOOR - 1;
    d.box(x0, Y0 - 1, z0, x1, Y0 - 1, z1, M.concrete); // contrapiso
    d.shell(x0, Y0, z0, x1, top, z1, (x, y, z) => {
      const yl = (y - Y0) % FLOOR;
      const u = x === x0 || x === x1 ? z - z0 : x - x0;
      if (z === fz && y - Y0 < 4 && Math.abs(x - (x0 + x1) / 2) < 1.5) return AIR; // porta
      return isWindow(u, yl, { step: 5, w: 2, h: 2, sill: 2, off: 2 }) && u > 1 && u < (x === x0 || x === x1 ? depth : w) - 2 ? M.glass : paint;
    });
    for (let f = 1; f < floors; f++) d.box(x0 + 1, Y0 + f * FLOOR - 1, z0 + 1, x1 - 1, Y0 + f * FLOOR - 1, z1 - 1, M.concrete);
    // telhado de duas águas (telha) com a cumeeira no meio
    gable(d, x0 - 1, z0 - 1, x1 + 1, z1 + 1, top + 1, rng() < 0.8 ? M.tile : M.slate, paint);
    b.h = top + Math.ceil(depth / 2) + 2;
  } else if (kind === 'comercio') {
    const floors = 1 + Math.floor(rng() * 2);
    const top = Y0 + floors * FLOOR - 1;
    d.box(x0, Y0 - 1, z0, x1, Y0 - 1, z1, M.concrete);
    d.shell(x0, Y0, z0, x1, top, z1, (x, y, z) => {
      const yl = y - Y0;
      // vitrine no térreo, na frente; letreiro em cima dela
      if (z === fz && yl < 4 && x > x0 + 1 && x < x1 - 1) return yl < 4 && Math.abs(x - (x0 + x1) / 2) < 1.5 ? AIR : M.glass;
      if (z === fz && yl === 4) return rng() < 0.5 ? M.clothRed : M.clothBlue;
      const u = x === x0 || x === x1 ? z - z0 : x - x0;
      return yl >= FLOOR && isWindow(u, yl % FLOOR, { step: 4, w: 2, h: 2, sill: 2, off: 2 }) ? M.glass : paint;
    });
    for (let f = 1; f <= floors; f++) d.box(x0 + 1, Y0 + f * FLOOR - 1, z0 + 1, x1 - 1, Y0 + f * FLOOR - 1, z1 - 1, M.concrete);
    d.shell(x0, top + 1, z0, x1, top + 1, z1, paint); // platibanda
    b.h = top + 2;
  } else if (kind === 'galpao') {
    const top = Y0 + 9;
    d.box(x0, Y0 - 1, z0, x1, Y0 - 1, z1, M.concrete);
    d.shell(x0, Y0, z0, x1, top, z1, (x, y, z) => {
      const yl = y - Y0;
      if (z === fz && yl < 7 && Math.abs(x - (x0 + x1) / 2) < 3) return AIR; // portão
      if ((x - x0) % 6 === 0 || (z - z0) % 6 === 0) return M.concrete;
      return yl > 6 && yl < 9 && (x + z) % 3 ? M.glass : M.brick;
    });
    // telhado de chapa em arco
    const cx = (x0 + x1) / 2,
      half = (x1 - x0) / 2;
    for (let x = x0; x <= x1; x++) {
      const k = (x - cx) / half;
      const yy = top + 1 + Math.round(4 * (1 - k * k));
      for (let z = z0; z <= z1; z++) d.set(x, yy, z, M.steel);
    }
    b.h = top + 6;
  } else if (kind === 'predinho' || kind === 'predio' || kind === 'torre' || kind === 'antigo') {
    const floors = kind === 'predinho' ? 3 + Math.floor(rng() * 2) : kind === 'predio' ? 5 + Math.floor(rng() * 5) : kind === 'antigo' ? 3 + Math.floor(rng() * 2) : Math.min(Math.floor((H - Y0 - 10) / FLOOR), 12 + Math.floor(rng() * 8));
    const old = kind === 'antigo';
    const wall = old ? (rng() < 0.5 ? M.oldBrick : M.cobble) : kind === 'torre' ? M.concrete : rng() < 0.5 ? M.brick : paint;
    const glass = kind === 'torre' && rng() < 0.6 ? M.mirror : M.glass;
    frameBuilding(d, { x0, z0, x1, z1, floors, wall, glass, fz, old, band: kind === 'torre' });
    const top = Y0 + floors * FLOOR - 1;
    if (old) gable(d, x0 - 1, z0 - 1, x1 + 1, z1 + 1, top + 1, M.slate, wall);
    else {
      d.shell(x0, top + 1, z0, x1, top + 1, z1, M.concrete);
      // caixa-d'água no telhado
      const cx = Math.floor((x0 + x1) / 2),
        cz = Math.floor((z0 + z1) / 2);
      d.box(cx - 2, top + 1, cz - 2, cx + 2, top + 4, cz + 2, M.concrete);
    }
    b.h = top + (old ? Math.ceil(depth / 2) + 2 : 5);
  } else if (kind === 'arranhaceu') {
    const floors = Math.min(Math.floor((H - Y0 - 14) / FLOOR), 22 + Math.floor(rng() * 6));
    frameBuilding(d, { x0, z0, x1, z1, floors, wall: M.mirror, glass: M.mirror, fz, curtain: true });
    const top = Y0 + floors * FLOOR - 1;
    // coroa e antena
    const cx = Math.floor((x0 + x1) / 2),
      cz = Math.floor((z0 + z1) / 2);
    d.shell(x0 + 2, top + 1, z0 + 2, x1 - 2, top + 3, z1 - 2, M.steel);
    for (let y = top + 1; y < Math.min(H - 1, top + 12); y++) d.set(cx, y, cz, M.steel);
    b.h = Math.min(H - 1, top + 12);
  } else if (kind === 'taipa') {
    // casa de taipa: paredes grossas de terra batida, teto plano com vigas de madeira
    const top = Y0 + 6;
    d.box(x0, Y0, z0, x1, top, z1, (x, y, z) => {
      const edge = x - x0 < 2 || x1 - x < 2 || z - z0 < 2 || z1 - z < 2;
      if (!edge) return AIR;
      const yl = y - Y0;
      if (z === fz && yl < 4 && Math.abs(x - (x0 + x1) / 2) < 1.5) return AIR;
      if (z === fz && yl >= 2 && yl < 4 && (x - x0) % 6 === 2) return AIR;
      return M.rammed;
    });
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) d.set(x, top + 1, z, (x - x0) % 3 === 0 ? M.darkwood : M.rammed);
    b.h = top + 2;
  } else if (kind === 'igreja') {
    const top = Y0 + 11;
    d.box(x0, Y0 - 1, z0, x1, Y0 - 1, z1, M.cobble);
    d.shell(x0, Y0, z0, x1, top, z1, (x, y, z) => {
      const yl = y - Y0;
      if (z === fz && yl < 6 && Math.abs(x - (x0 + x1) / 2) < 2) return AIR;
      const u = x === x0 || x === x1 ? z - z0 : x - x0;
      return yl > 3 && yl < 9 && u % 5 === 2 ? M.glass : M.paintWhite;
    });
    gable(d, x0 - 1, z0 - 1, x1 + 1, z1 + 1, top + 1, M.tile, M.paintWhite);
    // torre do sino na frente
    const cx = Math.floor((x0 + x1) / 2);
    const tz0 = lot.front ? z1 - 4 : z0,
      tz1 = tz0 + 4;
    const tTop = Math.min(H - 6, top + 14);
    d.shell(cx - 2, Y0, tz0, cx + 2, tTop, tz1, (x, y) => (y > tTop - 4 && (x === cx || y % 2) ? AIR : M.paintWhite));
    for (let k = 0; k < 4; k++) d.box(cx - 2 + k, tTop + 1 + k, tz0 + k, cx + 2 - k, tTop + 1 + k, tz1 - k, M.tile);
    b.h = tTop + 5;
  } else return null;
  return b;
}

/**
 * Estrutura de concreto: pilares a cada 6 voxels, uma laje por andar, paredes entre os pilares com
 * janelas (ou pele de vidro), porta no térreo.
 */
function frameBuilding(d, { x0, z0, x1, z1, floors, wall, glass, fz, old = false, band = false, curtain = false }) {
  const top = Y0 + floors * FLOOR - 1;
  d.box(x0, Y0 - 1, z0, x1, Y0 - 1, z1, M.concrete);
  // pilares
  const pillar = (x, z) => (x - x0) % 6 === 0 || x === x1 ? ((z - z0) % 6 === 0 || z === z1) : false;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (pillar(x, z) && !old) for (let y = Y0; y <= top; y++) d.set(x, y, z, M.concrete);
  // lajes
  for (let f = 1; f <= floors; f++) {
    const y = Y0 + f * FLOOR - 1;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) d.set(x, y, z, M.concrete);
    // vão da escada
    if (f < floors) d.box(x0 + 2, y, z0 + 2, x0 + 3, y, z0 + 4, AIR);
  }
  // paredes
  d.shell(x0, Y0, z0, x1, top, z1, (x, y, z) => {
    const cur = pillar(x, z) && !old;
    if (cur) return M.concrete;
    const yl = (y - Y0) % FLOOR;
    if (yl === FLOOR - 1) return M.concrete; // borda da laje
    if (z === fz && y - Y0 < 4 && Math.abs(x - (x0 + x1) / 2) < 2) return AIR; // entrada
    if (curtain) return yl === 0 ? M.steel : glass;
    const u = x === x0 || x === x1 ? z - z0 : x - x0;
    if (band) return yl >= 1 && yl < 4 ? glass : wall;
    return isWindow(u, yl, { step: 3, w: 2, h: 3, sill: 1, off: 1 }) ? glass : wall;
  });
}

/** Telhado de duas águas ao longo de x, com oitão (parede triangular) nas pontas. */
function gable(d, x0, z0, x1, z1, y0, roof, gableWall) {
  const depth = z1 - z0 + 1;
  const half = Math.ceil(depth / 2);
  for (let k = 0; k < half; k++) {
    const y = y0 + k;
    for (let x = x0; x <= x1; x++) {
      d.set(x, y, z0 + k, roof);
      d.set(x, y, z1 - k, roof);
    }
    // oitão
    for (let z = z0 + k + 1; z < z1 - k; z++) {
      d.set(x0 + 1, y, z, gableWall);
      d.set(x1 - 1, y, z, gableWall);
    }
  }
}

function tree(world, x, z, rng) {
  const h = 5 + Math.floor(rng() * 3);
  for (let y = Y0; y < Y0 + h; y++) world.setRaw(x, y, z, M.log);
  for (let y = Y0 + h - 2; y <= Y0 + h + 1; y++)
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dz) + Math.abs(y - Y0 - h) < 4 && world.get(x + dx, y, z + dz) === AIR) world.setRaw(x + dx, y, z + dz, M.leaves);
}

/**
 * A Antártida: a última construção do planeta. Módulos da estação sobre pernas de aço, uma cúpula,
 * a torre da antena e os tanques — tudo ligado por passarelas.
 */
function polarStation(world, rng, buildings) {
  const d = makeDraw(world);
  const add = (kind, x0, z0, x1, z1, h) => buildings.push({ kind, x0, z0, x1, z1, h, lot: null });
  // módulos sobre pernas
  const mods = [
    [20, 24, 60, 40],
    [70, 22, 104, 40],
    [26, 76, 58, 98],
    [72, 80, 100, 104]
  ];
  for (const [x0, z0, x1, z1] of mods) {
    const yb = Y0 + 4;
    for (let x = x0; x <= x1; x += 6) for (const z of [z0, z1]) for (let y = Y0; y < yb; y++) d.set(x, y, z, M.steel);
    d.box(x0, yb, z0, x1, yb, z1, M.steel);
    d.shell(x0, yb + 1, z0, x1, yb + 7, z1, (x, y, z) => {
      const yl = y - yb - 1;
      const u = x === x0 || x === x1 ? z - z0 : x - x0;
      if (yl >= 2 && yl < 4 && u % 5 === 2) return M.glass;
      return yl === 6 ? M.paintWhite : M.redPaint;
    });
    d.box(x0, yb + 8, z0, x1, yb + 8, z1, M.paintWhite);
    add('modulo', x0, z0, x1, z1, yb + 8);
  }
  // cúpula
  const cx = 64,
    cz = 64,
    R = 12;
  for (let y = 0; y <= R; y++)
    for (let z = -R; z <= R; z++)
      for (let x = -R; x <= R; x++) {
        const r = Math.hypot(x, y, z);
        if (r <= R && r > R - 1.4) d.set(cx + x, Y0 + y, cz + z, y % 4 === 0 ? M.steel : M.paintWhite);
      }
  add('cupula', cx - R, cz - R, cx + R, cz + R, Y0 + R);
  // torre da antena (treliça de aço)
  const tx = 108,
    tz = 60;
  for (let y = Y0; y < Y0 + 44; y++) {
    for (const [dx, dz] of [
      [0, 0],
      [3, 0],
      [0, 3],
      [3, 3]
    ])
      d.set(tx + dx, y, tz + dz, M.steel);
    if (y % 4 === 0) d.shell(tx, y, tz, tx + 3, y, tz + 3, M.steel);
  }
  d.box(tx - 1, Y0 + 44, tz + 1, tx + 4, Y0 + 45, tz + 2, M.paintWhite);
  add('antena', tx, tz, tx + 3, tz + 3, Y0 + 46);
  // tanques de combustível
  for (const [x, z] of [
    [14, 56],
    [14, 66]
  ]) {
    for (let y = Y0; y < Y0 + 8; y++)
      for (let dz = -4; dz <= 4; dz++)
        for (let dx = -4; dx <= 4; dx++) {
          const r = Math.hypot(dx, dz);
          if (r <= 4 && (r > 3 || y === Y0 + 7)) d.set(x + dx, y, z + dz, M.paintYellow);
        }
    add('tanque', x - 4, z - 4, x + 4, z + 4, Y0 + 8);
  }
  void rng;
}

/** Junta as chaves dos voxels de prédio dentro da caixa do prédio (com folga de 1 para o beiral). */
function collect(world, b, claimed) {
  const keys = [],
    mats = [];
  const pad = 1;
  // o contrapiso (no nível do chão) não conta: só o que está acima dele
  for (let y = Y0; y < world.sy; y++)
    for (let z = b.z0 - pad; z <= b.z1 + pad; z++)
      for (let x = b.x0 - pad; x <= b.x1 + pad; x++) {
        const m = world.get(x, y, z);
        if (!BUILDING[m]) continue;
        const k = world.key(x, y, z);
        if (claimed.has(k)) continue;
        claimed.add(k);
        keys.push(k);
        mats.push(m);
      }
  b.keys = Int32Array.from(keys);
  b.mats = Uint8Array.from(mats);
  b.total = keys.length;
  b.left = b.total;
  b.down = false;
}

/** Quantos voxels do prédio ainda estão no lugar. */
export function standing(world, b) {
  let n = 0;
  const { keys, mats } = b;
  const xyz = [0, 0, 0];
  for (let i = 0; i < keys.length; i++) {
    world.unkey(keys[i], xyz);
    if (world.get(xyz[0], xyz[1], xyz[2]) === mats[i]) n++;
  }
  return n;
}
