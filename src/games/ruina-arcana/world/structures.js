/**
 * Construções feitas de voxels: casas de vila (enxaimel com palha), sobrados de cidade (telha), taverna,
 * igreja com torre do sino, moinho, celeiro, poço, barracas de feira, cercas, muralhas com torres,
 * torre de menagem, acampamento de bandidos (paliçada, tendas, torre de vigia), ruínas e torres de
 * bruxo. Tudo é oco e tem porta: dá para entrar, se esconder e, claro, derrubar.
 *
 * As medidas são em voxels (1 = 0,5 m): uma porta tem 2 × 4 (1 × 2 m) e um andar tem 6 (3 m).
 * O Builder desenha em coordenadas locais (lx, ly, lz) com a frente em lz = 0, girado de 90° em 90°.
 */
import { M, AIR } from '../config/materials.js';

export class Builder {
  /** (ox, oy, oz) = canto do terreno; w × d = tamanho local; rot = 0..3 (quartos de volta). */
  constructor(world, ox, oy, oz, w, d, rot = 0) {
    Object.assign(this, { world, ox, oy, oz, w, d, rot });
  }
  pos(lx, lz) {
    const { w, d, rot } = this;
    switch (rot & 3) {
      case 1:
        return [d - 1 - lz, lx];
      case 2:
        return [w - 1 - lx, d - 1 - lz];
      case 3:
        return [lz, w - 1 - lx];
      default:
        return [lx, lz];
    }
  }
  set(lx, ly, lz, m) {
    const [x, z] = this.pos(lx, lz);
    this.world.setRaw(this.ox + x, this.oy + ly, this.oz + z, m);
  }
  get(lx, ly, lz) {
    const [x, z] = this.pos(lx, lz);
    return this.world.get(this.ox + x, this.oy + ly, this.oz + z);
  }
  box(x0, y0, z0, x1, y1, z1, m) {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, m);
  }
  /** Caixa só com as paredes (sem chão nem teto). */
  walls(x0, y0, z0, x1, y1, z1, m) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === z1) this.set(x, y, z, typeof m === 'function' ? m(x, y, z) : m);
  }
  /** Fundação: enche de pedra do chão do terreno até a base, para a casa não flutuar no morro. */
  foundation(x0, z0, x1, z1, m = M.cobble, depth = 14) {
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++)
        for (let y = -1; y >= -depth; y--) {
          const cur = this.get(x, y, z);
          if (cur !== AIR && cur !== M.water && cur !== M.tallgrass && cur !== M.flowers) break;
          this.set(x, y, z, m);
        }
  }
  /** Telhado de duas águas ao longo do eixo x (cumeeira em z do meio), com beiral de 1 voxel. */
  gable(x0, z0, x1, z1, y0, roof, gableWall) {
    const depth = z1 - z0 + 1;
    const half = Math.ceil(depth / 2);
    for (let i = 0; i <= half; i++) {
      const y = y0 + i;
      const za = z0 - 1 + i,
        zb = z1 + 1 - i;
      if (za > zb) break;
      // dois de espessura: cada degrau apoia no de baixo pela face (sem fresta e sem "ilha" solta)
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        this.set(x, y, za, roof);
        this.set(x, y, zb, roof);
        if (za + 1 < zb) {
          this.set(x, y, za + 1, roof);
          this.set(x, y, zb - 1, roof);
        }
      }
      // empena (o triângulo das pontas)
      if (gableWall && za + 2 <= zb - 2)
        for (let z = za + 2; z <= zb - 2; z++) {
          this.set(x0, y, z, gableWall);
          this.set(x1, y, z, gableWall);
        }
    }
  }
  /** Telhado de quatro águas / pirâmide (torres). */
  pyramid(x0, z0, x1, z1, y0, roof) {
    for (let i = 0; ; i++) {
      const a = x0 - 1 + i,
        b = x1 + 1 - i,
        c = z0 - 1 + i,
        e = z1 + 1 - i;
      if (a > b || c > e) break;
      for (let x = a; x <= b; x++) for (let z = c; z <= e; z++) this.set(x, y0 + i, z, roof);
    }
  }
  /** Ameias no topo de uma parede (um sim, um não). */
  crenel(x0, z0, x1, z1, y, m) {
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) if ((x === x0 || x === x1 || z === z0 || z === z1) && (x + z) % 2 === 0) this.set(x, y, z, m);
  }
}

/* ------------------------------------------------------------------ peças de casa */

/** Parede de enxaimel: postes de madeira nos cantos e a cada 4, reboco entre eles, pedra embaixo. */
const timber = (x0, x1, z0, z1, frame) => (x, y, z) => {
  if (y === 0) return M.cobble;
  const corner = (x === x0 || x === x1) && (z === z0 || z === z1);
  const post = corner || ((z === z0 || z === z1) && (x - x0) % 4 === 0) || ((x === x0 || x === x1) && (z - z0) % 4 === 0);
  if (post || y === 5) return frame;
  return M.plaster;
};

function door(b, x, z, y = 1, w = 2, h = 4) {
  for (let i = 0; i < w; i++) for (let k = 0; k < h; k++) b.set(x + i, y + k, z, AIR);
}
function windowAt(b, x, y, z, glass = true, w = 2, h = 2) {
  for (let i = 0; i < w; i++) for (let k = 0; k < h; k++) b.set(x + i, y + k, z, glass ? M.glass : AIR);
}
/** Janelas numa parede de frente (z fixo) ou lateral (x fixo). */
function windowsX(b, x0, x1, z, y, skip = []) {
  for (let x = x0 + 2; x + 1 < x1 - 1; x += 4) if (!skip.some(s => x + 1 >= s && x <= s + 1)) windowAt(b, x, y, z, true);
}
function windowsZ(b, z0, z1, x, y) {
  for (let z = z0 + 2; z + 1 < z1 - 1; z += 4) {
    b.set(x, y, z, M.glass);
    b.set(x, y + 1, z, M.glass);
    b.set(x, y, z + 1, M.glass);
    b.set(x, y + 1, z + 1, M.glass);
  }
}

/* ------------------------------------------------------------------ construções */

/** Casa de vila: enxaimel e palha. 12 × 10. */
export function cottage(b, rng) {
  const W = b.w - 1,
    D = b.d - 1,
    frame = rng() < 0.5 ? M.darkwood : M.log;
  b.foundation(0, 0, W, D);
  b.box(0, 0, 0, W, 0, D, M.cobble);
  b.box(1, 0, 1, W - 1, 0, D - 1, M.planks);
  b.walls(0, 1, 0, W, 5, D, timber(0, W, 0, D, frame));
  const dx = Math.floor(W / 2) - 1;
  door(b, dx, 0);
  windowsX(b, 0, W, 0, 2, [dx]);
  windowsX(b, 0, W, D, 2);
  windowsZ(b, 0, D, 0, 2);
  windowsZ(b, 0, D, W, 2);
  b.gable(0, 0, W, D, 6, rng() < 0.75 ? M.thatch : M.tile, M.plaster);
  // chaminé
  if (rng() < 0.7) b.box(W - 2, 1, Math.floor(D / 2), W - 1, 6 + Math.ceil(D / 2) + 2, Math.floor(D / 2) + 1, M.cobble);
}

/** Sobrado de cidade: térreo de pedra ou tijolo, andar de enxaimel, telhado de telha. */
export function townhouse(b, rng) {
  const W = b.w - 1,
    D = b.d - 1,
    low = rng() < 0.5 ? M.cobble : M.brick;
  b.foundation(0, 0, W, D);
  b.box(0, 0, 0, W, 0, D, M.cobble);
  b.box(1, 0, 1, W - 1, 0, D - 1, M.planks);
  b.walls(0, 1, 0, W, 5, D, low);
  b.box(1, 6, 1, W - 1, 6, D - 1, M.planks); // assoalho do andar de cima
  b.walls(0, 6, 0, W, 11, D, (x, y, z) => timber(0, W, 0, D, M.darkwood)(x, y - 6, z) === M.cobble ? M.darkwood : timber(0, W, 0, D, M.darkwood)(x, y - 6, z));
  const dx = Math.floor(W / 2) - 1;
  door(b, dx, 0);
  windowsX(b, 0, W, 0, 2, [dx]);
  windowsX(b, 0, W, 0, 8);
  windowsX(b, 0, W, D, 8);
  windowsZ(b, 0, D, 0, 8);
  windowsZ(b, 0, D, W, 8);
  // buraco da escada (dá para subir pulando nos caixotes)
  b.box(1, 6, D - 3, 3, 6, D - 1, AIR);
  b.box(1, 1, D - 2, 2, 1, D - 1, M.planks);
  b.box(1, 2, D - 1, 2, 3, D - 1, M.planks);
  b.gable(0, 0, W, D, 12, rng() < 0.7 ? M.tile : M.slate, M.plaster);
}

/** Taverna: comprida, dois andares, placa na frente. */
export function tavern(b, rng) {
  townhouse(b, rng);
  const W = b.w - 1;
  b.box(Math.floor(W / 2) + 2, 7, -1, Math.floor(W / 2) + 2, 7, -2, M.darkwood);
  b.box(Math.floor(W / 2) + 2, 5, -2, Math.floor(W / 2) + 3, 6, -2, M.planks);
}

/** Celeiro: tábuas, portão grande, feno dentro. */
export function barn(b, rng) {
  const W = b.w - 1,
    D = b.d - 1;
  b.foundation(0, 0, W, D);
  b.box(0, 0, 0, W, 0, D, M.planks);
  b.walls(0, 1, 0, W, 7, D, (x, y, z) => ((x === 0 || x === W) && (z === 0 || z === D) ? M.darkwood : M.planks));
  const g = Math.floor(W / 2) - 2;
  for (let i = 0; i < 4; i++) for (let k = 1; k <= 6; k++) b.set(g + i, k, 0, AIR);
  b.gable(0, 0, W, D, 8, rng() < 0.5 ? M.thatch : M.planks, M.planks);
  for (let i = 0; i < 5; i++) {
    const x = 1 + Math.floor(rng() * (W - 3)),
      z = Math.floor(D / 2) + Math.floor(rng() * (D / 2 - 1));
    b.box(x, 1, z, x + 1, 1 + Math.floor(rng() * 2), z + 1, M.hay);
  }
}

/** Moinho: torre redonda, telhado em cone e pás de tábua e pano na frente. */
export function windmill(b) {
  const R = 4.6,
    c = 5;
  b.foundation(0, 0, 10, 10);
  for (let y = 0; y <= 20; y++) {
    const r = R - y * 0.06;
    for (let z = 0; z <= 10; z++)
      for (let x = 0; x <= 10; x++) {
        const dd = Math.hypot(x - c, z - c);
        if (dd <= r && (y === 0 || dd > r - 1.05)) b.set(x, y, z, y === 0 ? M.cobble : y < 3 ? M.cobble : M.plaster);
      }
  }
  door(b, c - 1, Math.round(c - R) + 0);
  for (let y = 21; y <= 28; y++) {
    const r = (R + 0.6) * (1 - (y - 21) / 8);
    for (let z = 0; z <= 10; z++) for (let x = 0; x <= 10; x++) if (Math.hypot(x - c, z - c) <= r + 0.3) b.set(x, y, z, M.thatch);
  }
  // eixo e pás (na frente, z negativo)
  b.box(c, 18, -1, c, 18, Math.round(c - R) + 1, M.darkwood);
  const hub = [c, 18, -2];
  for (let i = -11; i <= 11; i++) {
    if (Math.abs(i) < 1) continue;
    b.set(hub[0] + i, hub[1], hub[2], M.darkwood);
    b.set(hub[0], hub[1] + i, hub[2], M.darkwood);
    const sail = Math.abs(i) > 2;
    if (sail) {
      b.set(hub[0] + i, hub[1] + 1, hub[2], M.clothCream);
      b.set(hub[0] + i, hub[1] + 2, hub[2], M.clothCream);
      b.set(hub[0] - 1, hub[1] + i, hub[2], M.clothCream);
      b.set(hub[0] - 2, hub[1] + i, hub[2], M.clothCream);
    }
  }
  b.set(hub[0], hub[1], hub[2], M.darkwood);
}

/** Poço: anel de pedra com água, dois postes e um telhadinho. */
export function well(b) {
  b.foundation(0, 0, 4, 4);
  b.walls(0, 0, 0, 4, 2, 4, M.cobble);
  b.box(1, -3, 1, 3, 0, 3, M.water);
  b.box(0, 3, 2, 0, 5, 2, M.darkwood);
  b.box(4, 3, 2, 4, 5, 2, M.darkwood);
  b.box(-1, 6, 0, 5, 6, 4, M.tile);
  b.box(0, 7, 1, 4, 7, 3, M.tile);
}

/** Barraca de feira: tábuas e um toldo de pano. */
export function stall(b, rng) {
  const cloth = rng.pick([M.clothRed, M.clothBlue, M.clothCream]);
  b.box(0, 0, 0, 5, 0, 3, M.planks);
  for (const [x, z] of [
    [0, 0],
    [5, 0],
    [0, 3],
    [5, 3]
  ])
    b.box(x, 1, z, x, 4, z, M.darkwood);
  b.box(0, 1, 0, 5, 2, 0, M.planks);
  b.box(-1, 5, -1, 6, 5, 4, cloth);
  b.box(1, 3, 1, 1, 3, 1, M.hay);
}

/** Igreja: nave de cantaria, telhado de ardósia e a torre do sino na frente. */
export function church(b) {
  const W = b.w - 1,
    D = b.d - 1;
  b.foundation(0, 0, W, D, M.castle);
  b.box(0, 0, 0, W, 0, D, M.castle);
  const T = 8; // fundo da torre (z)
  b.walls(0, 1, T, W, 11, D, M.castle);
  b.box(1, 0, T + 1, W - 1, 0, D - 1, M.planks);
  for (let z = T + 3; z < D - 2; z += 4)
    for (const x of [0, W]) {
      b.box(x, 3, z, x, 8, z, M.glass);
      b.box(x, 3, z + 1, x, 8, z + 1, M.glass);
    }
  b.gable(0, T, W, D, 12, M.slate, M.castle);
  // a torre
  const tx0 = Math.floor(W / 2) - 4,
    tx1 = tx0 + 8;
  b.walls(tx0, 1, 0, tx1, 30, T, M.castle);
  b.box(tx0 + 1, 0, 1, tx1 - 1, 0, T - 1, M.planks);
  b.box(tx0 + 1, 20, 1, tx1 - 1, 20, T - 1, M.planks);
  door(b, tx0 + 3, 0, 1, 3, 6);
  door(b, tx0 + 3, T, 1, 3, 6);
  for (const s of [0, T]) b.box(tx0 + 3, 22, s, tx0 + 5, 26, s, AIR);
  b.box(tx0, 22, 3, tx0, 26, 5, AIR);
  b.box(tx1, 22, 3, tx1, 26, 5, AIR);
  b.box(tx0 + 3, 25, 3, tx0 + 5, 26, 5, M.gold); // o sino
  b.pyramid(tx0, 0, tx1, T, 31, M.slate);
}

/** Muralha reta de (0,0) a (len,0) com 2 de espessura, ameias e passarela. */
export function wallSegment(world, x0, z0, x1, z1, baseY, height, m = M.cobble) {
  const len = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
  for (let i = 0; i <= len; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / len),
      z = Math.round(z0 + ((z1 - z0) * i) / len);
    for (let ox = 0; ox < 2; ox++)
      for (let oz = 0; oz < 2; oz++) {
        let y = baseY - 1;
        while (y > baseY - 16 && !world.solid(x + ox, y, z + oz)) world.setRaw(x + ox, y--, z + oz, m);
        for (let k = baseY; k <= baseY + height; k++) world.setRaw(x + ox, k, z + oz, m);
      }
    if (i % 2 === 0) world.setRaw(x, baseY + height + 1, z, m);
  }
}

/** Torre quadrada da muralha (oca, com piso no topo e ameias). */
export function wallTower(b, height, m = M.cobble) {
  const W = b.w - 1,
    D = b.d - 1;
  b.foundation(0, 0, W, D, m);
  b.walls(0, 0, 0, W, height, D, m);
  b.box(1, 0, 1, W - 1, 0, D - 1, M.planks);
  b.box(1, height, 1, W - 1, height, D - 1, M.planks);
  b.crenel(0, 0, W, D, height + 1, m);
  for (let y = 4; y < height - 2; y += 6) {
    b.set(Math.floor(W / 2), y, 0, AIR);
    b.set(Math.floor(W / 2), y + 1, 0, AIR);
    b.set(Math.floor(W / 2), y, D, AIR);
    b.set(Math.floor(W / 2), y + 1, D, AIR);
  }
  door(b, Math.floor(W / 2) - 1, 0, 1, 2, 4);
}

/** Torre de menagem do castelo: três andares, ameias e bandeiras. */
export function keep(b, rng, banner = M.clothBlue) {
  const W = b.w - 1,
    D = b.d - 1,
    H = 30;
  b.foundation(0, 0, W, D, M.castle);
  b.walls(0, 0, 0, W, H, D, M.castle);
  for (const y of [0, 10, 20, H]) b.box(1, y, 1, W - 1, y, D - 1, M.planks);
  b.crenel(0, 0, W, D, H + 1, M.castle);
  door(b, Math.floor(W / 2) - 2, 0, 1, 4, 6);
  for (const y of [13, 23]) {
    windowsX(b, 0, W, 0, y);
    windowsX(b, 0, W, D, y);
    windowsZ(b, 0, D, 0, y);
    windowsZ(b, 0, D, W, y);
  }
  // escada interna simplificada (blocos em degrau)
  for (let i = 0; i < 10; i++) b.box(2 + i, 1 + i, D - 2, 2 + i, 1 + i, D - 1, M.castle);
  b.box(2, 10, D - 3, 12, 10, D - 1, AIR);
  for (let i = 0; i < 10; i++) b.box(W - 2 - i, 11 + i, D - 2, W - 2 - i, 11 + i, D - 1, M.castle);
  b.box(W - 12, 20, D - 3, W - 2, 20, D - 1, AIR);
  for (let i = 0; i < 10; i++) b.box(2 + i, 21 + i, D - 2, 2 + i, 21 + i, D - 1, M.castle);
  b.box(2, H, D - 3, 12, H, D - 1, AIR);
  // mastro com bandeira
  b.box(2, H + 1, 2, 2, H + 9, 2, M.darkwood);
  b.box(3, H + 6, 2, 6, H + 8, 2, banner);
  void rng;
}

/** Tenda de bandido: lona em "A". */
export function tent(b, rng) {
  const cloth = rng.pick([M.clothCream, M.clothCream, M.clothRed]);
  const W = b.w - 1,
    D = b.d - 1,
    half = Math.ceil(D / 2);
  for (let i = 0; i <= half; i++)
    for (let x = 0; x <= W; x++) {
      b.set(x, i, i, cloth);
      b.set(x, i, D - i, cloth);
    }
  b.box(0, 0, 1, 0, half - 1, D - 1, AIR);
  b.box(W, 1, 2, W, half - 1, D - 2, cloth);
}

/** Torre de vigia de madeira: quatro troncos, plataforma com parapeito e telhadinho. */
export function watchtower(b) {
  const W = b.w - 1,
    H = 14;
  for (const [x, z] of [
    [0, 0],
    [W, 0],
    [0, W],
    [W, W]
  ]) {
    b.foundation(x, z, x, z, M.log);
    b.box(x, 0, z, x, H + 4, z, M.log);
  }
  b.box(0, H, 0, W, H, W, M.planks);
  b.walls(0, H + 1, 0, W, H + 1, W, M.planks);
  b.box(1, H + 1, 0, 2, H + 1, 0, AIR);
  b.gable(0, 0, W, W, H + 5, M.thatch, null);
  // escada (degraus de tábua num dos lados)
  for (let y = 1; y < H; y += 2) b.set(1, y, -1, M.planks);
}

/** Torre de bruxo: redonda, alta, com telhado em cone de ardósia e uma janela que brilha. */
export function wizardTower(b, rng, height = 40) {
  const c = Math.floor(b.w / 2),
    R = c - 0.4;
  b.foundation(0, 0, b.w - 1, b.d - 1, M.darkstone);
  for (let y = 0; y <= height; y++)
    for (let z = 0; z < b.d; z++)
      for (let x = 0; x < b.w; x++) {
        const dd = Math.hypot(x - c, z - c);
        if (dd > R) continue;
        if (y === 0 || y % 10 === 0) b.set(x, y, z, y === 0 ? M.darkstone : M.planks);
        if (dd > R - 1.1) b.set(x, y, z, y % 10 === 0 ? M.darkstone : rng() < 0.08 ? M.mossy : M.darkstone);
      }
  door(b, c - 1, Math.round(c - R), 1, 2, 5);
  for (let y = 6; y < height; y += 10) {
    b.set(c, y, 0, M.glass);
    b.set(c, y + 1, 0, M.glass);
    b.set(0, y + 3, c, M.glass);
    b.set(b.w - 1, y + 3, c, M.glass);
  }
  for (let y = height + 1; y <= height + 14; y++) {
    const r = (R + 1.4) * (1 - (y - height - 1) / 14);
    for (let z = -1; z <= b.d; z++) for (let x = -1; x <= b.w; x++) if (Math.hypot(x - c, z - c) <= r + 0.2) b.set(x, y, z, M.slate);
  }
}

/** Ruína: pedaços de muro com musgo e colunas quebradas. */
export function ruin(b, rng) {
  const W = b.w - 1,
    D = b.d - 1;
  for (let z = 0; z <= D; z++)
    for (let x = 0; x <= W; x++) {
      const edge = x === 0 || x === W || z === 0 || z === D;
      if (edge) {
        const h = Math.floor(rng() * rng() * 12);
        b.foundation(x, z, x, z, M.mossy, 6);
        for (let y = 0; y < h; y++) b.set(x, y, z, rng() < 0.6 ? M.mossy : M.cobble);
      } else if (rng() < 0.05) b.set(x, 0, z, M.mossy);
    }
  for (let i = 0; i < 4; i++) {
    const x = 2 + Math.floor(rng() * (W - 4)),
      z = 2 + Math.floor(rng() * (D - 4)),
      h = 3 + Math.floor(rng() * 10);
    b.box(x, 0, z, x + 1, h, z + 1, M.castle);
  }
}

/** Cerca de madeira de (x0, z0) a (x1, z1), seguindo o chão. */
export function fence(world, x0, z0, x1, z1, groundY) {
  const len = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) || 1;
  for (let i = 0; i <= len; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / len),
      z = Math.round(z0 + ((z1 - z0) * i) / len);
    const g = groundY(x, z) + 1;
    if (i % 4 === 0) for (let k = 0; k < 3; k++) world.setRaw(x, g + k, z, M.darkwood);
    else world.setRaw(x, g + 1, z, M.planks);
  }
}

/** Paliçada: troncos em pé, altura 6, seguindo o chão. */
export function palisade(world, x0, z0, x1, z1, groundY, gap = null) {
  const len = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) || 1;
  for (let i = 0; i <= len; i++) {
    if (gap && i >= gap[0] && i <= gap[1]) continue;
    const x = Math.round(x0 + ((x1 - x0) * i) / len),
      z = Math.round(z0 + ((z1 - z0) * i) / len);
    const g = groundY(x, z) + 1;
    const h = 6 + ((i * 7) % 3 === 0 ? 1 : 0);
    for (let k = -2; k < h; k++) world.setRaw(x, g + k, z, M.log);
  }
}
