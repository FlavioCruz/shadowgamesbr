/**
 * O peso numa construção: o motor comum só derruba o que perde a ligação com o chão — e aí um pilar
 * sozinho seguraria um prédio inteiro. Aqui cada material só alcança uma distância para o lado a partir
 * de algo que o apoie por baixo (a tabela `reach`, em voxels; zero = não faz parte da estrutura); subir e
 * descer não gasta. A conta olha o pedaço inteiro ligado às sementes de uma vez: o que passou do alcance
 * vira um grupo solto, que o motor faz cair e tombar. Também tomba o que ficou com o centro de massa fora
 * da base (um lado cortado).
 *
 * Usado pelo Implosão e pelo Bota-Abaixo (cada um com a sua tabela de alcance).
 */
import { SOLID, AIR } from './materials.js';

/**
 * Memória de trabalho por mundo (do tamanho da grade): marca de "já visto" por rodada e a distância de
 * cada voxel até um apoio. Arrays tipados em vez de Map: a conta de um arranha-céu cai de ~150 ms para
 * poucos ms.
 */
const UNSET = 255;
function scratch(world) {
  const n = world.sx * world.sy * world.sz;
  let w = world._load;
  if (!w || w.n !== n) w = world._load = { n, mark: new Uint8Array(n), dist: new Uint8Array(n), idx: new Int32Array(n), stamp: 0 };
  if (++w.stamp > 250) {
    w.mark.fill(0);
    w.stamp = 1;
  }
  return w;
}

/**
 * Procura, a partir das sementes (chaves de voxels), os pedaços da construção que ficaram sem alcance e
 * os tira do mundo. Devolve os grupos ({ voxels: [x, y, z, m…], min, max }) para o motor fazer cair.
 */
export function checkLoad(world, seeds, REACH, limit = 60000) {
  const { sx, sy, sz } = world;
  const plane = sx * sz;
  const w = scratch(world);
  const { mark, dist } = w;
  const stamp = w.stamp;
  // coordenadas de cada voxel do pedaço (em paralelo, para não dividir de novo)
  const cx = [],
    cy = [],
    cz = [],
    ck = [],
    cm = [];
  const add = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return;
    const k = x + sx * (z + sz * y);
    if (mark[k] === stamp) return;
    const m = world.get(x, y, z);
    if (!REACH[m]) return;
    mark[k] = stamp;
    dist[k] = UNSET;
    cx.push(x);
    cy.push(y);
    cz.push(z);
    ck.push(k);
    cm.push(m);
  };
  // 1) o pedaço (6 vizinhos) de material com alcance, ligado às sementes
  const xyz = [0, 0, 0];
  for (const k of seeds) {
    world.unkey(k, xyz);
    const [x, y, z] = xyz;
    add(x, y, z);
    add(x + 1, y, z);
    add(x - 1, y, z);
    add(x, y + 1, z);
    add(x, y - 1, z);
    add(x, y, z + 1);
    add(x, y, z - 1);
  }
  for (let i = 0; i < ck.length; i++) {
    const x = cx[i],
      y = cy[i],
      z = cz[i];
    add(x + 1, y, z);
    add(x - 1, y, z);
    add(x, y + 1, z);
    add(x, y - 1, z);
    add(x, y, z + 1);
    add(x, y, z - 1);
    if (ck.length > limit) return [];
  }
  const N = ck.length;
  if (!N) return [];
  // índice de cada chave no pedaço (vale só para os voxels marcados nesta rodada)
  const idx = w.idx;
  for (let i = 0; i < N; i++) idx[ck[i]] = i;
  const inComp = k => k >= 0 && k < w.n && mark[k] === stamp;
  // 2) apoios: em cima de algo que não é da construção (chão, rocha-mãe)
  let layer = [];
  for (let i = 0; i < N; i++) {
    const below = world.get(cx[i], cy[i] - 1, cz[i]);
    if ((SOLID[below] && !REACH[below]) || cy[i] === 0) {
      dist[ck[i]] = 0;
      layer.push(i);
    }
  }
  // 3) busca 0-1: subir e descer não gasta; para o lado, 1 por voxel (até o alcance do material)
  let d = 0;
  while (layer.length) {
    const next = [];
    for (let li = 0; li < layer.length; li++) {
      const i = layer[li];
      const k = ck[i];
      for (const kk of [k + plane, k - plane]) {
        if (!inComp(kk) || dist[kk] !== UNSET) continue;
        dist[kk] = d;
        layer.push(idx[kk]);
      }
    }
    for (let li = 0; li < layer.length; li++) {
      const i = layer[li];
      const x = cx[i],
        z = cz[i],
        k = ck[i];
      for (let n = 0; n < 4; n++) {
        const nx = n === 0 ? x + 1 : n === 1 ? x - 1 : x,
          nz = n === 2 ? z + 1 : n === 3 ? z - 1 : z;
        if (nx < 0 || nz < 0 || nx >= sx || nz >= sz) continue;
        const kk = k + (nx - x) + sx * (nz - z);
        if (mark[kk] !== stamp || dist[kk] !== UNSET) continue;
        const j = idx[kk];
        if (d + 1 > REACH[cm[j]]) continue;
        dist[kk] = d + 1;
        next.push(j);
      }
    }
    layer = next;
    d = Math.min(d + 1, 250);
  }
  // 4) os sem alcance
  const loose = new Uint8Array(N);
  let nLoose = 0;
  for (let i = 0; i < N; i++)
    if (dist[ck[i]] === UNSET) {
      loose[i] = 1;
      nLoose++;
    }
  // 5) tombar: em cada altura, o centro de massa de tudo o que está acima tem que ficar sobre a seção
  //    daquela altura; se sair (a base foi cortada de um lado), o que está acima tomba
  nLoose += tip(cx, cy, cz, loose, N);
  if (!nLoose) return [];
  // 6) os grupos soltos (6 vizinhos)
  const groups = [];
  for (let i0 = 0; i0 < N; i0++) {
    if (loose[i0] !== 1) continue;
    const g = { voxels: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    const st = [i0];
    loose[i0] = 2;
    while (st.length) {
      const i = st.pop();
      const x = cx[i],
        y = cy[i],
        z = cz[i];
      g.voxels.push(x, y, z, cm[i]);
      if (x < g.min[0]) g.min[0] = x;
      if (y < g.min[1]) g.min[1] = y;
      if (z < g.min[2]) g.min[2] = z;
      if (x > g.max[0]) g.max[0] = x;
      if (y > g.max[1]) g.max[1] = y;
      if (z > g.max[2]) g.max[2] = z;
      const k = ck[i];
      for (let n = 0; n < 6; n++) {
        let kk;
        if (n === 0) kk = x + 1 < sx ? k + 1 : -1;
        else if (n === 1) kk = x > 0 ? k - 1 : -1;
        else if (n === 2) kk = y + 1 < sy ? k + plane : -1;
        else if (n === 3) kk = y > 0 ? k - plane : -1;
        else if (n === 4) kk = z + 1 < sz ? k + sx : -1;
        else kk = z > 0 ? k - sx : -1;
        if (kk < 0 || mark[kk] !== stamp) continue;
        const j = idx[kk];
        if (loose[j] !== 1) continue;
        loose[j] = 2;
        st.push(j);
      }
    }
    groups.push(g);
  }
  for (const g of groups) for (let i = 0; i < g.voxels.length; i += 4) world.set(g.voxels[i], g.voxels[i + 1], g.voxels[i + 2], AIR);
  return groups;
}

/** Marca como soltos (loose = 1) os de cima de uma seção que não segura o centro de massa. Devolve quantos. */
function tip(cx, cy, cz, loose, N) {
  const levels = new Map(); // y → { n, sx, sz, x0, x1, z0, z1 }
  let yMin = Infinity,
    yMax = -Infinity;
  for (let i = 0; i < N; i++) {
    if (loose[i]) continue;
    const x = cx[i],
      y = cy[i],
      z = cz[i];
    let L = levels.get(y);
    if (!L) levels.set(y, (L = { n: 0, sx: 0, sz: 0, x0: x, x1: x, z0: z, z1: z }));
    L.n++;
    L.sx += x;
    L.sz += z;
    if (x < L.x0) L.x0 = x;
    if (x > L.x1) L.x1 = x;
    if (z < L.z0) L.z0 = z;
    if (z > L.z1) L.z1 = z;
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
  }
  if (!levels.size) return 0;
  // somas de cima para baixo
  let n = 0,
    sx = 0,
    sz = 0,
    cut = null;
  for (let y = yMax; y > yMin + 1; y--) {
    const L = levels.get(y);
    if (!L) {
      n = sx = sz = 0; // pedaço separado: a conta recomeça
      continue;
    }
    n += L.n;
    sx += L.sx;
    sz += L.sz;
    if (n < 40) continue;
    const mx = sx / n,
      mz = sz / n,
      ccx = L.sx / L.n,
      ccz = L.sz / L.n;
    const ex = (L.x1 - L.x0 + 1) / 2,
      ez = (L.z1 - L.z0 + 1) / 2;
    const off = Math.hypot((mx - ccx) / Math.max(1, ex), (mz - ccz) / Math.max(1, ez));
    if (off > 0.42) cut = y;
  }
  if (cut == null) return 0;
  // tudo o que está acima da seção fraca solta
  let added = 0;
  for (let i = 0; i < N; i++)
    if (!loose[i] && cy[i] > cut) {
      loose[i] = 1;
      added++;
    }
  return added;
}
