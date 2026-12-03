/**
 * Apoio das construções. O motor comum já derruba o que perde a ligação com o chão; aqui entra o peso:
 * cada material construído aguenta só uma distância para o lado (SPAN, em voxels) a partir de um voxel
 * que esteja apoiado por baixo. Subir e descer não gasta (uma torre fina fica de pé); andar para o lado
 * gasta 1 por voxel. Passou do limite do material, o pedaço se solta e cai (vira um corpo do motor).
 *
 * A conta é local: uma caixa de ±R voxels em volta de onde mudou. O que encosta na borda da caixa conta
 * como apoiado (não dá para saber o que tem do lado de fora sem olhar o forte inteiro).
 */
import { SOLID, BEDROCK, AIR } from '../../../shared/voxel/materials.js';
import { SPAN } from '../config/blocks.js';

const R = 14;
const N4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
];

export function createSupport(world) {
  const seeds = new Set();
  const xyz = [0, 0, 0];

  /** Uma mudança do mundo (chave do voxel): confere em volta depois. */
  function note(key) {
    world.unkey(key, xyz);
    const [x, y, z] = xyz;
    for (const [dx, dy, dz] of [
      [0, 0, 0],
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1]
    ]) {
      const m = world.get(x + dx, y + dy, z + dz);
      if (SPAN[m]) seeds.add(world.key(x + dx, y + dy, z + dz));
    }
  }

  /**
   * Analisa o pedaço construído ligado a (x, y, z) dentro da caixa. get(x, y, z) dá o material (dá para
   * passar um mundo "com peças a mais" para testar uma construção). Devolve os voxels sem apoio
   * ([x, y, z, m]…) e a lista dos que olhou.
   */
  function analyze(sx, sy, sz, get = (x, y, z) => world.get(x, y, z), done = null) {
    const x0 = sx - R,
      y0 = sy - R,
      z0 = sz - R;
    const S = R * 2 + 1;
    const idx = (x, y, z) => x - x0 + S * (z - z0 + S * (y - y0));
    const inBox = (x, y, z) => x >= x0 && y >= y0 && z >= z0 && x < x0 + S && y < y0 + S && z < z0 + S;
    const dist = new Map(); // índice → distância (para o lado) até um apoio
    const mats = new Map();
    // 1) o pedaço ligado (6 vizinhos), só material construído
    const comp = [];
    const stack = [[sx, sy, sz]];
    const seen = new Set([idx(sx, sy, sz)]);
    let edge = false;
    while (stack.length) {
      const [x, y, z] = stack.pop();
      const m = get(x, y, z);
      if (!SPAN[m]) continue;
      comp.push([x, y, z]);
      mats.set(idx(x, y, z), m);
      if (done) done.add(world.key(x, y, z));
      for (const [dx, dy, dz] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
      ]) {
        const nx = x + dx,
          ny = y + dy,
          nz = z + dz;
        if (!inBox(nx, ny, nz)) {
          if (SPAN[get(nx, ny, nz)]) edge = true;
          continue;
        }
        const k = idx(nx, ny, nz);
        if (seen.has(k)) continue;
        seen.add(k);
        if (SPAN[get(nx, ny, nz)]) stack.push([nx, ny, nz]);
      }
    }
    if (!comp.length) return { loose: [], comp };
    // 2) apoios: em cima de algo que não é construído (terreno, rocha-mãe), ou na borda da caixa
    const dq = [];
    for (const [x, y, z] of comp) {
      const below = get(x, y - 1, z);
      const ground = (SOLID[below] && !SPAN[below]) || below === BEDROCK || y - 1 < 0;
      const border = edge && (x === x0 || y === y0 || z === z0 || x === x0 + S - 1 || y === y0 + S - 1 || z === z0 + S - 1);
      if (ground || border) {
        dist.set(idx(x, y, z), 0);
        dq.push([x, y, z]);
      }
    }
    // 3) busca 0-1: subir/descer custa 0, para o lado custa 1
    let head = 0;
    const front = [];
    const relax = (x, y, z, d, zeroCost) => {
      if (!inBox(x, y, z)) return;
      const k = idx(x, y, z);
      if (!mats.has(k)) return;
      const old = dist.get(k);
      if (old !== undefined && old <= d) return;
      dist.set(k, d);
      if (zeroCost) dq.push([x, y, z]);
      else front.push([x, y, z]);
    };
    for (;;) {
      while (head < dq.length) {
        const [x, y, z] = dq[head++];
        const d = dist.get(idx(x, y, z));
        relax(x, y + 1, z, d, true);
        relax(x, y - 1, z, d, true);
        for (const [dx, dz] of N4) {
          const nk = idx(x + dx, y, z + dz);
          if (!mats.has(nk)) continue;
          const m = mats.get(nk);
          if (d + 1 > SPAN[m] + 1) continue; // nem adianta: já passou do limite de qualquer jeito
          const old = dist.get(nk);
          if (old === undefined || old > d + 1) {
            dist.set(nk, d + 1);
            front.push([x + dx, y, z + dz]);
          }
        }
      }
      if (!front.length) break;
      // a próxima camada (distância +1) vira a fila de custo zero
      dq.length = 0;
      head = 0;
      for (const p of front) dq.push(p);
      front.length = 0;
    }
    const loose = [];
    for (const [x, y, z] of comp) {
      const k = idx(x, y, z);
      const d = dist.get(k);
      const m = mats.get(k);
      if (d === undefined || d > SPAN[m]) loose.push([x, y, z, m]);
    }
    return { loose, comp };
  }

  /** Confere as mudanças anotadas. Devolve os grupos que caem ({ voxels, min, max }, como o motor). */
  function check(limit = 6) {
    const out = [];
    const done = new Set();
    let n = 0;
    for (const key of seeds) {
      seeds.delete(key);
      if (done.has(key)) continue;
      if (n++ >= limit) break;
      world.unkey(key, xyz);
      const [x, y, z] = xyz;
      if (!SPAN[world.get(x, y, z)]) continue;
      const { loose } = analyze(x, y, z, undefined, done);
      if (!loose.length) continue;
      const group = { voxels: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
      for (const [lx, ly, lz, m] of loose) {
        group.voxels.push(lx, ly, lz, m);
        group.min[0] = Math.min(group.min[0], lx);
        group.min[1] = Math.min(group.min[1], ly);
        group.min[2] = Math.min(group.min[2], lz);
        group.max[0] = Math.max(group.max[0], lx);
        group.max[1] = Math.max(group.max[1], ly);
        group.max[2] = Math.max(group.max[2], lz);
      }
      for (const [lx, ly, lz] of loose) world.set(lx, ly, lz, AIR);
      out.push(group);
    }
    return out;
  }

  /**
   * Testa uma construção antes de pôr: extra = Map(chave → material). Devolve quantos voxels da peça
   * ficariam sem apoio.
   */
  function test(extra) {
    const get = (x, y, z) => extra.get(world.key(x, y, z)) ?? world.get(x, y, z);
    const done = new Set();
    let bad = 0;
    for (const key of extra.keys()) {
      if (done.has(key)) continue;
      world.unkey(key, xyz);
      const { loose } = analyze(xyz[0], xyz[1], xyz[2], get, done);
      for (const [x, y, z] of loose) if (extra.has(world.key(x, y, z))) bad++;
    }
    return bad;
  }

  return { note, check, test, analyze, pending: () => seeds.size };
}
