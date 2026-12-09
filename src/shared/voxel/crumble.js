/**
 * Desmoronar: em vez de um bloco inteiro, o que perde o apoio se parte em pedaços (como pedra e reboco
 * rachando) — cada um cai, tomba e assenta por conta própria. Usado pelo worldsim.js quando o jogo pede
 * (`crumble`), ao soltar e de novo quando um pedaço grande bate com força no chão.
 *
 * As rachaduras são células de Voronoi: uma semente sorteada em cada cubo de lado `cell` (voxels) e cada
 * voxel vai para a semente mais perto. A altura das células é um pouco menor (os andares racham antes).
 */
import { LOGS, LEAF } from './materials.js';

/** Um número de 0 a 1 fixo para cada célula (a posição da semente dentro dela). */
function hash(x, y, z, k) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.19) * 43758.5453;
  return s - Math.floor(s);
}

/** É árvore (tronco e folhas)? Árvore cortada cai inteira, como tronco. */
export function isTree(voxels) {
  let n = 0,
    tree = 0;
  for (let i = 3; i < voxels.length; i += 4 * 3) {
    n++;
    if (LOGS[voxels[i]] || LEAF[voxels[i]]) tree++;
  }
  return n > 0 && tree / n > 0.5;
}

/**
 * Parte a lista de voxels soltos ({ voxels: [x,y,z,m,…], min, max }) em pedaços de mais ou menos `cell`
 * voxels de lado (no máximo `maxPieces`: o pedaço cresce se precisar). Devolve a lista de pedaços no
 * mesmo formato; os de menos de 3 voxels vêm à parte em `crumbs` (viram lasca).
 */
export function fracture(loose, cell, maxPieces = 30) {
  const v = loose.voxels;
  const n = v.length / 4;
  const C = Math.max(cell, Math.cbrt(n / maxPieces) * 1.15);
  const CY = C * 0.8;
  const groups = new Map();
  for (let i = 0; i < v.length; i += 4) {
    const x = v[i] + 0.5,
      y = v[i + 1] + 0.5,
      z = v[i + 2] + 0.5;
    // as 8 células em volta do ponto (a da metade em que ele está e as vizinhas)
    const bx = Math.floor(x / C - 0.5),
      by = Math.floor(y / CY - 0.5),
      bz = Math.floor(z / C - 0.5);
    let best = Infinity,
      key = 0;
    for (let oy = 0; oy < 2; oy++)
      for (let oz = 0; oz < 2; oz++)
        for (let ox = 0; ox < 2; ox++) {
          const cx = bx + ox,
            cy = by + oy,
            cz = bz + oz;
          const sx = (cx + 0.15 + hash(cx, cy, cz, 1) * 0.7) * C,
            sy = (cy + 0.15 + hash(cx, cy, cz, 2) * 0.7) * CY,
            sz = (cz + 0.15 + hash(cx, cy, cz, 3) * 0.7) * C;
          const d = (x - sx) ** 2 + (y - sy) ** 2 + (z - sz) ** 2;
          if (d < best) {
            best = d;
            key = (cx & 1023) | ((cy & 1023) << 10) | ((cz & 1023) << 20);
          }
        }
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { voxels: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }));
    g.voxels.push(v[i], v[i + 1], v[i + 2], v[i + 3]);
    if (v[i] < g.min[0]) g.min[0] = v[i];
    if (v[i + 1] < g.min[1]) g.min[1] = v[i + 1];
    if (v[i + 2] < g.min[2]) g.min[2] = v[i + 2];
    if (v[i] > g.max[0]) g.max[0] = v[i];
    if (v[i + 1] > g.max[1]) g.max[1] = v[i + 1];
    if (v[i + 2] > g.max[2]) g.max[2] = v[i + 2];
  }
  const pieces = [],
    crumbs = [];
  for (const g of groups.values()) {
    if (g.voxels.length / 4 < 3) crumbs.push(...g.voxels);
    else pieces.push(g);
  }
  return { pieces, crumbs };
}

/** O centro (em voxels) de uma lista de voxels. */
export function centerOf(voxels) {
  let x = 0,
    y = 0,
    z = 0;
  const n = voxels.length / 4 || 1;
  for (let i = 0; i < voxels.length; i += 4) {
    x += voxels[i];
    y += voxels[i + 1];
    z += voxels[i + 2];
  }
  return [x / n + 0.5, y / n + 0.5, z / n + 0.5];
}
