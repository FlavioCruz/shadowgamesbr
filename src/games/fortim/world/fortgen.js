/**
 * O mapa do Fortim: o terreno do gerador comum (relevo, rios, lagos, florestas) e, por cima, o que é do
 * jogo — o pedestal do Coração no meio da clareira (de rocha-mãe: ninguém derruba), veios de minério de
 * ferro e de cristal na pedra das encostas e as fendas de onde os Ocos saem à noite, num anel em volta.
 */
import { generateWorld } from '../../../shared/voxel/gen.js';
import { M, AIR, SOLID, BEDROCK, VOXEL, isWater } from '../../../shared/voxel/materials.js';
import { makeRng, hash3 } from '../../../shared/voxel/noise.js';

export function generateFort(spec) {
  const { world, info } = generateWorld({ ...spec, villages: [], towns: [], castles: [], camps: [], ruins: [], towers: [] });
  const rng = makeRng(spec.seed * 17 + 3);
  world.originals = null; // as mudanças da geração não contam como "estrago"
  const base = info.places.bases[0];
  const hx = base.x,
    hz = base.z,
    hy = base.y;

  /* pedestal do Coração: 3 × 3 m, meio metro acima do chão; por dentro, rocha-mãe (ninguém derruba),
     por fora, a borda de cantaria */
  for (let z = hz - 3; z <= hz + 2; z++)
    for (let x = hx - 3; x <= hx + 2; x++) {
      for (let y = hy - 6; y <= hy + 1; y++) world.setRaw(x, y, z, BEDROCK);
      for (let y = hy + 2; y < hy + 14; y++) world.setRaw(x, y, z, AIR);
    }
  for (let z = hz - 4; z <= hz + 3; z++)
    for (let x = hx - 4; x <= hx + 3; x++) {
      const edge = x === hx - 4 || x === hx + 3 || z === hz - 4 || z === hz + 3;
      if (edge) world.setRaw(x, hy, z, M.castle);
    }
  // a clareira em volta fica sem árvore (o forte cabe)
  const CLEAR = 22;
  for (let z = hz - CLEAR; z <= hz + CLEAR; z++)
    for (let x = hx - CLEAR; x <= hx + CLEAR; x++) {
      if (Math.hypot(x - hx, z - hz) > CLEAR || (Math.abs(x - hx + 0.5) < 4 && Math.abs(z - hz + 0.5) < 4)) continue;
      const g = info.top[x + info.W * z];
      for (let y = g + 1; y < g + 40; y++) {
        const m = world.get(x, y, z);
        if (m === M.log || m === M.birch || m === M.leaves || m === M.pine || m === M.autumn || m === M.bush || m === M.stone || m === M.mossy) world.setRaw(x, y, z, AIR);
      }
    }

  /* veios de minério na pedra perto da superfície */
  const ore = spec.ore ?? 1;
  const W = info.W,
    D = info.D;
  let veins = 0;
  for (let tries = 0; tries < 9000 * ore && veins < 260 * ore; tries++) {
    const x = rng.int(4, W - 5),
      z = rng.int(4, D - 5);
    const g = info.top[x + W * z];
    const y = g - rng.int(0, 5);
    const m = world.get(x, y, z);
    if (m !== M.stone && m !== M.darkstone && m !== M.snow) continue;
    if (Math.hypot(x - hx, z - hz) < 30) continue;
    const crystal = rng() < 0.16 + (g - info.waterY > 30 ? 0.12 : 0);
    const mat = crystal ? M.crystalOre : M.ironOre;
    const r = crystal ? rng.range(0.9, 1.6) : rng.range(1.2, 2.4);
    for (let dy = -2; dy <= 2; dy++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) {
          if (dx * dx + dy * dy + dz * dz > r * r) continue;
          if (hash3(x + dx, y + dy, z + dz, spec.seed) < 0.25) continue;
          const cur = world.get(x + dx, y + dy, z + dz);
          if (cur === M.stone || cur === M.darkstone || cur === M.dirt || cur === M.snow) world.setRaw(x + dx, y + dy, z + dz, mat);
        }
    veins++;
  }
  // pedras com minério na clareira de fora (para começar sem precisar ir longe)
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2,
      d = rng.range(30, 46);
    const x = Math.round(hx + Math.cos(a) * d),
      z = Math.round(hz + Math.sin(a) * d);
    const g = world.top(x, z);
    if (g < info.waterY || isWater(world.get(x, g + 1, z))) continue;
    const r = rng.range(1.8, 2.8);
    for (let dy = -1; dy <= 3; dy++)
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++) {
          if (dx * dx + dz * dz + dy * dy * 1.5 > r * r) continue;
          world.setRaw(x + dx, g + dy, z + dz, hash3(x + dx, g + dy, z + dz, 99) < 0.3 ? M.ironOre : M.stone);
        }
  }

  /* fendas: num anel a 50-62 m do Coração, onde dá para pisar */
  const rifts = [];
  const want = 4;
  const a0 = rng() * Math.PI * 2;
  for (let k = 0; k < want; k++) {
    for (let tries = 0; tries < 40; tries++) {
      const a = a0 + (k / want) * Math.PI * 2 + rng.range(-0.35, 0.35);
      const d = rng.range(100, 124); // voxels
      const x = Math.round(hx + Math.cos(a) * d),
        z = Math.round(hz + Math.sin(a) * d);
      if (x < info.edge || z < info.edge || x >= W - info.edge || z >= D - info.edge) continue;
      const g = world.top(x, z);
      if (g <= info.waterY || isWater(world.get(x, g + 1, z))) continue;
      rifts.push({ x, y: g + 1, z });
      // a cratera: borda de rocha escura e o fundo em brasa
      for (let dz = -4; dz <= 4; dz++)
        for (let dx = -4; dx <= 4; dx++) {
          const dd = Math.hypot(dx, dz);
          if (dd > 4.3) continue;
          for (let y = g + 1; y < g + 12; y++) if (world.get(x + dx, y, z + dz) !== AIR && !SOLID[world.get(x + dx, y, z + dz)]) world.setRaw(x + dx, y, z + dz, AIR);
          if (dd < 1.8) {
            world.setRaw(x + dx, g, z + dz, M.magma);
            world.setRaw(x + dx, g - 1, z + dz, M.darkstone);
          } else if (dd < 3.2) world.setRaw(x + dx, g, z + dz, M.darkstone);
          else if (hash3(x + dx, 3, z + dz, 5) < 0.5) world.setRaw(x + dx, g + 1, z + dz, M.darkstone);
        }
      break;
    }
  }

  world.changes.length = 0;
  world.dirty.clear();
  world.originals = new Map();
  info.heart = { x: hx * VOXEL, y: (hy + 2) * VOXEL, z: hz * VOXEL, vx: hx, vy: hy + 2, vz: hz };
  info.rifts = rifts.map(r => ({ x: (r.x + 0.5) * VOXEL, y: r.y * VOXEL, z: (r.z + 0.5) * VOXEL, vx: r.x, vy: r.y, vz: r.z }));
  return { world, info };
}
