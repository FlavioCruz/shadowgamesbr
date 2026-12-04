/**
 * O mar: a água é um plano (render/ocean.js); o que é de voxel são as ilhas — praia de areia, grama,
 * rochedos, palmeiras e bancos de areia logo abaixo da água — e os fortes costeiros (muralha de pedra com
 * canhões em cima). Tudo destrutível, como o resto. Sai igual da semente em todo navegador.
 */
import { VoxelWorld } from '../../../shared/voxel/voxels.js';
import { M, AIR, VOXEL } from '../../../shared/voxel/materials.js';
import { makeRng, makeNoise2, hash3, clamp, smoothstep } from '../../../shared/voxel/noise.js';

export const SEA = 12; // nível do mar em voxels (6 m acima do fundo da grade)
export const SEA_Y = SEA * VOXEL;

/**
 * spec: { seed, size (voxels), islands (quantas), big (tamanho), forts: [{ at: [fx, fz] }], storm }
 */
export function generateSea(spec) {
  const N = spec.size ?? 768,
    H = 48;
  const world = new VoxelWorld(N, H, N);
  const rng = makeRng(spec.seed);
  const nA = makeNoise2(spec.seed * 3 + 1),
    nB = makeNoise2(spec.seed * 11 + 7);
  // ilhas: manchas redondas com borda irregular, longe do meio (onde as frotas se encontram)
  const blobs = [];
  for (let i = 0; i < (spec.islands ?? 6); i++) {
    for (let tries = 0; tries < 60; tries++) {
      const r = rng.range(18, 46) * (spec.big ?? 1);
      const x = rng.range(70, N - 70),
        z = rng.range(70, N - 70);
      if (Math.hypot(x - N / 2, z - N / 2) < 90) continue;
      if (blobs.some(b => Math.hypot(b.x - x, b.z - z) < b.r + r + 40)) continue;
      blobs.push({ x, z, r, h: rng.range(8, 22) });
      break;
    }
  }
  for (const f of spec.forts || []) blobs.push({ x: f.at[0] * N, z: f.at[1] * N, r: 34, h: 9, fort: true });
  const height = (x, z) => {
    let h = -8;
    for (const b of blobs) {
      const d = Math.hypot(x - b.x, z - b.z) / b.r + nA(x / 30, z / 30) * 0.25;
      if (d > 1.6) continue;
      const k = 1 - smoothstep(0.55, 1.35, d);
      h = Math.max(h, -8 + k * (8 + b.h) + nB.fbm(x / 40, z / 40, 3) * 3 * k);
    }
    return h;
  };
  const top = new Int16Array(N * N);
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const h = height(x, z);
      const t = Math.round(SEA + h);
      top[x + N * z] = t;
      if (t < SEA - 4) continue; // fundo fundo: nada (a água é o plano)
      const steep = Math.abs(height(x + 1, z) - h) + Math.abs(height(x, z + 1) - h) > 2.4;
      for (let y = Math.max(0, SEA - 6); y <= Math.min(H - 6, t); y++) {
        let m;
        if (y === t) m = t <= SEA + 1 ? M.sand : steep ? M.stone : M.grass;
        else if (y > t - 3) m = t <= SEA + 1 ? M.sand : steep ? M.stone : M.dirt;
        else m = y < SEA - 3 ? M.bedrock : M.stone;
        world.setRaw(x, y, z, m);
      }
    }
  // palmeiras e pedras
  for (let gz = 0; gz < N; gz += 9)
    for (let gx = 0; gx < N; gx += 9) {
      const x = gx + Math.floor(hash3(gx, 1, gz, spec.seed) * 9),
        z = gz + Math.floor(hash3(gx, 2, gz, spec.seed) * 9);
      if (x >= N - 2 || z >= N - 2) continue;
      const t = top[x + N * z];
      if (t < SEA + 2 || world.get(x, t, z) !== M.grass) continue;
      if (blobs.some(b => b.fort && Math.hypot(b.x - x, b.z - z) < 24)) continue;
      const roll = hash3(gx, 3, gz, spec.seed);
      if (roll < 0.45) palm(x, t + 1, z);
      else if (roll < 0.55) for (let dy = 0; dy < 2; dy++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1]]) world.setRaw(x + dx, t + 1 + dy, z + dz, M.mossy);
    }
  function palm(x, y, z) {
    const h = rng.int(9, 14);
    const lean = rng() < 0.5 ? 1 : -1;
    let px = x;
    for (let k = 0; k < h; k++) {
      if (k > h * 0.5 && k % 3 === 0) px += lean;
      world.setRaw(px, y + k, z, M.log);
    }
    const ty = y + h;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
      for (let r = 1; r <= 4; r++) world.setRaw(px + dx * r, ty - (r > 2 ? 1 : 0), z + dz * r, M.leaves);
    world.setRaw(px, ty, z, M.leaves);
  }
  // fortes: muralha quadrada com torres e os canhões em cima
  const forts = [];
  for (const b of blobs.filter(q => q.fort)) {
    const fx = Math.round(b.x),
      fz = Math.round(b.z);
    const g = Math.max(SEA + 2, top[fx + N * fz]);
    const R = 12,
      wallH = 8;
    for (let z = fz - R - 2; z <= fz + R + 2; z++)
      for (let x = fx - R - 2; x <= fx + R + 2; x++) {
        for (let y = g + 1; y < g + 20; y++) world.setRaw(x, y, z, AIR);
        for (let y = SEA - 2; y <= g; y++) world.setRaw(x, y, z, y === g ? M.cobble : M.stone);
      }
    const cannons = [];
    for (let z = fz - R; z <= fz + R; z++)
      for (let x = fx - R; x <= fx + R; x++) {
        const edge = Math.max(Math.abs(x - fx), Math.abs(z - fz));
        if (edge < R - 1) continue;
        const corner = Math.abs(x - fx) >= R - 3 && Math.abs(z - fz) >= R - 3;
        const hh = wallH + (corner ? 4 : 0);
        for (let y = g + 1; y <= g + hh; y++) world.setRaw(x, y, z, M.castle);
        if (edge === R && (x + z) % 2 === 0) world.setRaw(x, g + hh + 1, z, M.castle); // ameias
      }
    // canhões: dois por lado, sobre a muralha
    for (const [dx, dz] of [[-6, -R], [6, -R], [-6, R], [6, R], [-R, -6], [-R, 6], [R, -6], [R, 6]]) {
      const x = fx + dx,
        z = fz + dz;
      cannons.push({ x: (x + 0.5) * VOXEL, y: (g + wallH + 1) * VOXEL, z: (z + 0.5) * VOXEL, vx: x, vy: g + wallH, vz: z, dir: Math.atan2(-dx, -dz) + Math.PI, hp: 1, cd: rng.range(2, 6) });
    }
    // bandeira no meio
    for (let y = g + 1; y <= g + 18; y++) world.setRaw(fx, y, fz, M.log);
    for (let y = g + 15; y <= g + 17; y++) for (let k = 1; k <= 4; k++) world.setRaw(fx + k, y, fz, M.clothRed);
    forts.push({ x: (fx + 0.5) * VOXEL, z: (fz + 0.5) * VOXEL, cannons });
  }
  world.changes.length = 0;
  world.dirty.clear();
  world.originals = new Map();
  return { world, info: { N, H, top, blobs, forts, size: N * VOXEL, center: (N / 2) * VOXEL } };
}

/** As ondas (a mesma conta no desenho da água e na flutuação dos navios). */
export function waveHeight(x, z, t, amp = 1) {
  return amp * (0.32 * Math.sin(0.11 * x + 0.9 * t) + 0.24 * Math.sin(0.13 * z - 0.75 * t) + 0.16 * Math.sin(0.07 * (x + z) + 1.25 * t));
}
export { clamp };
