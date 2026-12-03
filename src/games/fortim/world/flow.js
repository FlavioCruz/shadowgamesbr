/**
 * Caminho dos Ocos até o Coração: uma grade de células de 1 m (2 × 2 colunas de voxels) com a altura do
 * "chão" de cada uma — o primeiro voxel sólido com 2 m livres em cima (debaixo de um telhado conta o
 * chão, não o telhado). Uma busca a partir do Coração dá, para cada célula, quanto falta até ele; cada
 * Oco vai para a vizinha que tem menos.
 *
 * Subir até 1 m custa 1 (eles pulam). Uma parede custa o quanto dá trabalho arrombar (soma da dureza do
 * que tem no caminho): por isso, se houver uma volta, eles dão a volta — e se o forte estiver fechado,
 * atacam onde a parede é mais fraca. Para quem escala, a parede custa só a altura.
 */
import { SOLID, HARD, isWater } from '../../../shared/voxel/materials.js';

const CLEAR = 4; // voxels livres em cima do chão (2 m)

export function createFlow(world, heart) {
  const GW = Math.ceil(world.sx / 2),
    GD = Math.ceil(world.sz / 2);
  const N = GW * GD;
  const floor = new Int16Array(N); // altura do chão (voxel em cima do sólido)
  const wall = new Float32Array(N); // dureza somada acima do chão do vizinho (calculada na hora)
  const wet = new Uint8Array(N);
  const fields = { walk: new Float32Array(N).fill(Infinity), climb: new Float32Array(N).fill(Infinity) };
  const colFloor = new Int16Array(world.sx * world.sz);
  const dirtyCols = new Set();
  let dirty = true;

  /** O chão de uma coluna: de baixo para cima, o primeiro sólido com 2 m livres em cima. */
  function columnFloor(x, z, from = 0) {
    let run = 0;
    for (let y = world.sy - 1; y >= from; y--) {
      // de cima para baixo: o primeiro sólido com espaço em cima
      const s = SOLID[world.get(x, y, z)];
      if (s) {
        if (run >= CLEAR) return y + 1;
        run = 0;
      } else run++;
    }
    return 0;
  }
  // de cima para baixo pega o telhado se não houver 2 m livres em cima dele — mas acha o chão debaixo
  // de um telhado alto (o telhado tem ar em cima também). Para achar o chão de baixo: varre de baixo.
  function columnFloorUp(x, z, start) {
    let best = -1;
    for (let y = Math.max(0, start); y < world.sy - CLEAR; y++) {
      if (!SOLID[world.get(x, y, z)]) continue;
      let free = true;
      for (let k = 1; k <= CLEAR; k++)
        if (SOLID[world.get(x, y + k, z)]) {
          free = false;
          break;
        }
      if (free) {
        best = y + 1;
        break;
      }
    }
    return best < 0 ? columnFloor(x, z) : best;
  }
  function initColumns(top) {
    for (let z = 0; z < world.sz; z++)
      for (let x = 0; x < world.sx; x++) {
        const t = top ? top[x + world.sx * z] : world.top(x, z);
        colFloor[x + world.sx * z] = columnFloorUp(x, z, t - 6);
      }
    for (let c = 0; c < N; c++) cellFrom(c);
    dirty = true;
  }
  function cellFrom(c) {
    const gx = c % GW,
      gz = (c - gx) / GW;
    let f = 0,
      w = 0;
    for (let dz = 0; dz < 2; dz++)
      for (let dx = 0; dx < 2; dx++) {
        const x = Math.min(world.sx - 1, gx * 2 + dx),
          z = Math.min(world.sz - 1, gz * 2 + dz);
        f = Math.max(f, colFloor[x + world.sx * z]);
        if (isWater(world.get(x, colFloor[x + world.sx * z], z))) w = 1;
      }
    floor[c] = f;
    wet[c] = w;
  }

  /** Um voxel mudou: a coluna e a célula dele são refeitas na próxima atualização. */
  function noteVoxel(x, z) {
    dirtyCols.add(x + world.sx * z);
    dirty = true;
  }

  /** Quanto custa arrombar o caminho da célula a para a b (dureza do que está acima do chão de a). */
  function wallCost(a, b) {
    const gx = b % GW,
      gz = (b - gx) / GW;
    let sum = 0;
    for (let dz = 0; dz < 2; dz++)
      for (let dx = 0; dx < 2; dx++) {
        const x = Math.min(world.sx - 1, gx * 2 + dx),
          z = Math.min(world.sz - 1, gz * 2 + dz);
        for (let y = floor[a]; y < Math.min(floor[b], floor[a] + 7); y++) {
          const m = world.get(x, y, z);
          if (SOLID[m]) sum += Math.min(HARD[m], 14);
        }
      }
    return sum / 4;
  }

  /* Dijkstra com fila de prioridade (heap binário) */
  const heapI = new Int32Array(N * 4),
    heapD = new Float32Array(N * 4);
  let hn = 0;
  const push = (i, d) => {
    let k = hn++;
    heapI[k] = i;
    heapD[k] = d;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heapD[p] <= heapD[k]) break;
      [heapI[p], heapI[k]] = [heapI[k], heapI[p]];
      [heapD[p], heapD[k]] = [heapD[k], heapD[p]];
      k = p;
    }
  };
  const pop = () => {
    const i = heapI[0];
    hn--;
    heapI[0] = heapI[hn];
    heapD[0] = heapD[hn];
    let k = 0;
    for (;;) {
      const l = k * 2 + 1,
        r = l + 1;
      let m = k;
      if (l < hn && heapD[l] < heapD[m]) m = l;
      if (r < hn && heapD[r] < heapD[m]) m = r;
      if (m === k) break;
      [heapI[m], heapI[k]] = [heapI[k], heapI[m]];
      [heapD[m], heapD[k]] = [heapD[k], heapD[m]];
      k = m;
    }
    return i;
  };
  const DIRS = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.42],
    [1, -1, 1.42],
    [-1, 1, 1.42],
    [-1, -1, 1.42]
  ];

  function solve(field, climb) {
    const dist = fields[field];
    dist.fill(Infinity);
    hn = 0;
    const hx = Math.floor(heart.vx / 2),
      hz = Math.floor(heart.vz / 2);
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const x = hx + dx,
          z = hz + dz;
        if (x < 0 || z < 0 || x >= GW || z >= GD) continue;
        const c = x + GW * z;
        dist[c] = Math.hypot(dx, dz) * 0.5;
        push(c, dist[c]);
      }
    while (hn > 0) {
      const d0 = heapD[0];
      const b = pop();
      if (d0 > dist[b]) continue;
      // b é o destino: quem está em a (vizinho) e vai para b paga o custo a → b
      const bx = b % GW,
        bz = (b - bx) / GW;
      for (const [dx, dz, len] of DIRS) {
        const ax = bx + dx,
          az = bz + dz;
        if (ax < 0 || az < 0 || ax >= GW || az >= GD) continue;
        const a = ax + GW * az;
        const up = floor[b] - floor[a];
        let cost = len;
        if (up > 2) cost += climb ? up * 0.3 : 0.6 * wallCost(a, b) + 1;
        else if (up < -8) cost += 3;
        if (wet[b]) cost += 2.5;
        const nd = d0 + cost;
        if (nd < dist[a]) {
          dist[a] = nd;
          if (hn < heapI.length) push(a, nd);
        }
      }
    }
  }

  let timer = 0;
  /** Refaz o que mudou (a cada `every` segundos, se algo mudou). */
  function update(dt, every = 1.6) {
    timer -= dt;
    if (!dirty || timer > 0) return false;
    timer = every;
    for (const ci of dirtyCols) {
      const x = ci % world.sx,
        z = (ci - x) / world.sx;
      colFloor[ci] = columnFloorUp(x, z, 0);
      cellFrom(Math.floor(x / 2) + GW * Math.floor(z / 2));
    }
    dirtyCols.clear();
    solve('walk', false);
    solve('climb', true);
    dirty = false;
    return true;
  }

  const cellOf = (x, z) => {
    const gx = Math.max(0, Math.min(GW - 1, Math.floor(x / 1))),
      gz = Math.max(0, Math.min(GD - 1, Math.floor(z / 1)));
    return gx + GW * gz;
  };
  /**
   * Para onde ir saindo de (x, z) em metros: { x, z } do centro da melhor vizinha, a diferença de
   * altura (voxels) até ela e a distância que falta.
   */
  function next(x, z, field = 'walk') {
    const dist = fields[field];
    const c = cellOf(x, z);
    const cx = c % GW,
      cz = (c - cx) / GW;
    let best = c,
      bd = dist[c];
    for (const [dx, dz] of DIRS) {
      const nx = cx + dx,
        nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= GW || nz >= GD) continue;
      const n = nx + GW * nz;
      if (dist[n] < bd) {
        bd = dist[n];
        best = n;
      }
    }
    const bx = best % GW,
      bz = (best - bx) / GW;
    return { x: bx + 0.5, z: bz + 0.5, up: floor[best] - floor[c], left: dist[c], stuck: best === c };
  }

  return { initColumns, noteVoxel, update, next, floorAt: (x, z) => floor[cellOf(x, z)] * 0.5, fields, solve, GW, GD };
}
