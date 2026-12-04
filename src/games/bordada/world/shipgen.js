/**
 * Os navios são feitos de voxels, cada um na sua própria grade (que anda e gira com ele). O gerador monta
 * o casco pela receita da classe: a seção arredondada que afina na proa, o fundo que sobe na proa e na
 * popa, o costado de uma tábua com a faixa pintada, o convés, o castelo da popa (e o da proa nos grandes),
 * as portinholas dos canhões, os mastros com as vergas e as velas, o gurupés, o leme, as lanternas da popa,
 * a bandeira e o paiol de pólvora no porão.
 *
 * Coordenadas da grade: x de bombordo (0) a boreste, y do fundo para cima, z da proa (0) para a popa. A
 * frente do navio é -z. O casco é oco: o ar do porão conta para a flutuação (core/ship.js).
 */
import { VoxelWorld } from '../../../shared/voxel/voxels.js';
import { M, AIR, SOLID } from '../../../shared/voxel/materials.js';

/** Grade de navio: fora dela é ar (sem rocha-mãe embaixo, sem "pedra" nas bordas). */
export class ShipGrid extends VoxelWorld {
  get(x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return AIR;
    return super.get(x, y, z);
  }
  edge(x, y, z) {
    return this.get(x, y, z);
  }
}

const smooth = t => t * t * (3 - 2 * t);

/**
 * Monta o navio. cls: a classe (config/ships.js); team: 0 (azul) ou 1 (vermelho); opts.pirate: velas
 * negras. Devolve { grid, info } com tudo o que a simulação precisa saber da forma.
 */
export function buildShip(cls, team = 0, opts = {}) {
  const L = cls.L,
    B = cls.B,
    D = cls.D;
  const maxMast = Math.max(...cls.masts.map(m => m[1]));
  const W = B + 6,
    H = Math.max(D + cls.castle + 6, maxMast + 6),
    Z = L + 10;
  const grid = new ShipGrid(W, H, Z);
  const cx = W / 2;
  const z0 = 3; // a proa começa aqui (o gurupés passa na frente)
  const paint = team === 0 ? M.bluePaint : M.redPaint;
  const sailMat = opts.pirate ? M.blackSail : M.sail;

  // envoltório do casco: a meia-boca em cada altura de cada seção
  const inside = new Uint8Array(W * H * Z);
  const idx = (x, y, z) => x + W * (z + Z * y);
  const keelY = new Float32Array(L);
  const deckAt = new Int16Array(L);
  for (let k = 0; k < L; k++) {
    const t = (k + 0.5) / L;
    // o fundo sobe na proa e um pouco na popa
    keelY[k] = t < 0.2 ? (1 - smooth(t / 0.2)) * D * 0.55 : t > 0.9 ? smooth((t - 0.9) / 0.1) * D * 0.25 : 0;
    // castelo de popa e de proa
    deckAt[k] = D + (t > 0.76 ? cls.castle : 0) + (t < 0.12 && cls.castle > 3 ? 2 : 0);
    const bow = t < 0.32 ? Math.pow(Math.sin((t / 0.32) * Math.PI * 0.5), 0.75) : 1;
    const stern = t > 0.86 ? 1 - smooth((t - 0.86) / 0.14) * 0.32 : 1;
    const hb = (B / 2) * bow * stern;
    for (let y = 0; y <= deckAt[k]; y++) {
      if (y < keelY[k]) continue;
      const h = Math.min(1, (y - keelY[k] + 0.5) / Math.max(1, D - keelY[k]));
      const w = hb * (0.3 + 0.7 * Math.sqrt(h)) * (y > D ? 1 - (y - D) * 0.03 : 1);
      for (let x = 0; x < W; x++) if (Math.abs(x + 0.5 - cx) <= w) inside[idx(x, y, z0 + k)] = 1;
    }
  }
  const isIn = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < Z && inside[idx(x, y, z)] === 1;
  // costado (casca), convés e o porão vazio
  const layerVol = new Float32Array(H);
  const shell = new Map(); // chave → material original (o que é casco abaixo do convés)
  for (let z = 0; z < Z; z++)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!isIn(x, y, z)) continue;
        const k = z - z0;
        const deck = deckAt[Math.max(0, Math.min(L - 1, k))];
        if (y <= D) layerVol[y]++;
        const edge = !isIn(x - 1, y, z) || !isIn(x + 1, y, z) || !isIn(x, y, z - 1) || !isIn(x, y, z + 1) || !isIn(x, y - 1, z);
        let m = AIR;
        if (y === deck || (y === D && k < L * 0.76)) m = M.deck;
        else if (edge) m = y === D - 1 || y === D - 2 ? paint : M.hull;
        if (m !== AIR) {
          grid.setRaw(x, y, z, m);
          if (y < D && edge) shell.set(grid.key(x, y, z), m);
        }
      }
  // amurada: duas tábuas acima do convés na borda
  for (let k = 0; k < L; k++) {
    const z = z0 + k,
      deck = deckAt[k];
    for (let x = 0; x < W; x++) {
      if (!isIn(x, deck, z)) continue;
      const rim = !isIn(x - 1, deck, z) || !isIn(x + 1, deck, z) || (k === 0 && isIn(x, deck, z)) || !isIn(x, deck, z + 1);
      if (!rim) continue;
      grid.setRaw(x, deck + 1, z, M.hull);
      if ((x + k) % 3 !== 0) grid.setRaw(x, deck + 2, z, k > L * 0.76 || k < 3 ? M.gold : M.hull);
    }
  }
  // portinholas e canhões (dos dois bordos), no costado logo abaixo do convés
  const cannons = [];
  const openings = [];
  const gy = D - 2;
  for (let i = 0; i < cls.guns; i++) {
    const t = 0.2 + (i + 0.5) * (0.58 / cls.guns);
    const z = z0 + Math.round(t * L);
    for (const side of [-1, 1]) {
      // a casca daquele lado, naquela altura
      let x = side < 0 ? 0 : W - 1;
      while (x >= 0 && x < W && !isIn(x, gy, z)) x -= side;
      if (x < 0 || x >= W) continue;
      for (const yy of [gy, gy + 1]) {
        const k = grid.key(x, yy, z);
        grid.setRaw(x, yy, z, AIR);
        openings.push(k);
        shell.set(k, M.hull);
      }
      cannons.push({ x: x + 0.5 - side * 1.2, y: gy + 0.6, z: z + 0.5, side, vx: x - side, vz: z, i: cannons.length });
    }
  }
  // paiol de pólvora: no fundo do porão, no meio
  const magazine = [];
  {
    const mz = z0 + Math.round(L * 0.56),
      my = Math.ceil(keelY[Math.round(L * 0.56)]) + 1;
    for (let y = my; y < my + 2; y++)
      for (let z = mz; z < mz + 2; z++)
        for (let x = Math.floor(cx) - 1; x <= Math.floor(cx); x++) {
          grid.setRaw(x, y, z, M.powder);
          magazine.push(grid.key(x, y, z));
        }
  }
  // mastros, vergas e velas
  const masts = [];
  cls.masts.forEach(([tm, height], mi) => {
    const z = z0 + Math.round(tm * L);
    const x = Math.floor(cx);
    const base = Math.ceil(keelY[Math.round(tm * L)]) + 1;
    const mast = { x, z, base, deck: deckAt[Math.round(tm * L)], top: Math.min(H - 3, base + height), rig: [], column: [] };
    for (let y = base; y <= mast.top; y++) {
      grid.setRaw(x, y, z, M.log);
      mast.column.push(grid.key(x, y, z));
    }
    // vergas e velas (três panos, menores para cima)
    const yards = [0.42, 0.66, 0.88].map(f => Math.round(mast.deck + (mast.top - mast.deck) * f));
    yards.forEach((yy, j) => {
      const half = Math.round(B * (0.78 - j * 0.16));
      for (let dx = -half; dx <= half; dx++) {
        grid.setRaw(x + dx, yy, z - 1, M.log);
        mast.rig.push(grid.key(x + dx, yy, z - 1));
      }
      const bottom = j === 0 ? mast.deck + 5 : yards[j - 1] + 1;
      for (let y = yy - 1; y >= bottom; y--) {
        // a vela enfuna: a parte de baixo vai um pouco para a frente
        const belly = Math.round(((yy - y) / Math.max(1, yy - bottom)) * 1.2);
        for (let dx = -half + 1; dx <= half - 1; dx++) {
          if (y < bottom + 1 && Math.abs(dx) > half - 2) continue;
          grid.setRaw(x + dx, y, z - 1 - belly, sailMat);
          mast.rig.push(grid.key(x + dx, y, z - 1 - belly));
        }
      }
    });
    // bandeira no topo
    const flag = team === 0 ? M.clothBlue : opts.pirate ? M.blackSail : M.clothRed;
    for (let fy = 0; fy < 3; fy++)
      for (let fz = 1; fz <= 4; fz++) {
        grid.setRaw(x, mast.top - fy, z + fz, flag);
        mast.rig.push(grid.key(x, mast.top - fy, z + fz));
      }
    mast.index = mi;
    masts.push(mast);
  });
  // gurupés (na proa, para a frente e para cima) e a vela de estai
  {
    const x = Math.floor(cx);
    const y0 = D + 1;
    for (let i = 0; i < Math.round(L * 0.18); i++) grid.setRaw(x, y0 + Math.floor(i * 0.5), z0 + 1 - i, M.log);
  }
  // leme
  for (let y = 1; y < D - 1; y++) grid.setRaw(Math.floor(cx), y, z0 + L, M.hull);
  // lanternas da popa
  const sternDeck = deckAt[L - 1];
  for (const dx of [-3, 3]) grid.setRaw(Math.floor(cx) + dx, sternDeck + 2, z0 + L - 1, M.lamp);

  // o tamanho do porão: volume do envoltório até o convés, por camada
  grid.changes.length = 0;
  grid.dirty.clear();
  grid.originals = new Map();
  let total = 0;
  for (let y = 0; y <= D; y++) total += layerVol[y];
  return {
    grid,
    info: {
      cls,
      team,
      W,
      H,
      Z,
      cx,
      z0,
      L,
      B,
      D,
      layerVol,
      volume: total,
      shell,
      openings,
      cannons,
      masts,
      magazine,
      center: [cx * 0.5, 0, (z0 + L / 2) * 0.5], // o meio do navio (metros, na grade)
      solidCount: countSolid(grid)
    }
  };
}

function countSolid(grid) {
  let n = 0;
  for (let y = 0; y < grid.sy; y++) for (let z = 0; z < grid.sz; z++) for (let x = 0; x < grid.sx; x++) if (SOLID[grid.get(x, y, z)]) n++;
  return n;
}
