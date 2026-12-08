/**
 * Gerador de mapas: relevo (colinas, vales, montanhas com neve, um anel de serras nas bordas), rios
 * que descem de uma borda à outra, lagos, praias, florestas de carvalho, bétula e pinheiro, capim e
 * flores, pedras soltas e as povoações — vilas com casas, campos de trigo, moinho e poço; cidade murada
 * com igreja, feira e taverna; castelo; acampamento de bandidos; ruínas; torres de bruxo — ligadas por
 * estradas, com pontes de tábua sobre os rios.
 *
 * Tudo sai da semente (spec.seed): o mesmo mapa em todo navegador. Devolve o mundo de voxels e um
 * resumo (`info`) com a altura do terreno, o nível da água e os lugares (para as missões, as bases e
 * os pontos de nascer).
 *
 * Escala: o plano do mapa (relevo, rios, lugares, estradas, lotes) é sempre feito em unidades de 0,5 m
 * (spec.size). Com spec.scale = 2 (voxel de 0,25 m) o mundo tem o dobro de voxels em cada direção: o
 * relevo é interpolado (encostas mais lisas), as árvores, as plantas e as construções detalhadas
 * (spec.detailed, em buildings.js) são desenhadas em metros e ganham o detalhe fino; o que ainda é feito
 * em unidades de 0,5 m (cercas, muralhas, paliçadas) passa por uma "vista grossa" que pinta blocos de
 * S × S × S. Tudo que sai em `info` (lugares, alturas, tamanho) já vem em voxels do mundo de verdade.
 */
import { VoxelWorld, CS } from './voxels.js';
import { M, AIR, BEDROCK, SOLID } from './materials.js';
import { makeRng, makeNoise2, hash3, clamp, lerp, smoothstep } from './noise.js';
import * as S from './structures.js';
import * as B from './buildings.js';

const BEDROCK_DEPTH = 16; // quanto do chão dá para cavar (8 m)

/**
 * Vista "grossa" do mundo fino: coordenadas em unidades de 0,5 m; cada voxel grosso pinta um bloco de
 * sc³ voxels finos. Com sc = 1, é o próprio mundo.
 */
function coarseView(world, sc) {
  if (sc === 1) return world;
  return {
    sx: world.sx / sc,
    sy: world.sy / sc,
    sz: world.sz / sc,
    get: (x, y, z) => world.get(x * sc, y * sc, z * sc),
    solid: (x, y, z) => world.solid(x * sc, y * sc, z * sc),
    inside: (x, y, z) => world.inside(x * sc, y * sc, z * sc),
    setRaw(x, y, z, m) {
      for (let a = 0; a < sc; a++) for (let b = 0; b < sc; b++) for (let c = 0; c < sc; c++) world.setRaw(x * sc + c, y * sc + a, z * sc + b, m);
    },
    top(x, z) {
      const t = world.top(x * sc, z * sc);
      return t < 0 ? -1 : Math.floor((t + 1) / sc) - 1;
    }
  };
}

/**
 * Vista "de 0,25 m" de um mundo mais fino (voxel de 0,125 m ou 0,1 m): as construções detalhadas foram
 * desenhadas para o voxel de 0,25 m (porta de 4 voxels, parede de 2…); aqui cada voxel de 0,25 m pinta
 * um bloco de k × k × k voxels finos (k = 2 ou 2,5: blocos de 2 e 3 alternados) e lê o do meio.
 */
function scaledView(world, k) {
  const lo = i => Math.floor(i * k + 1e-9);
  const mid = i => Math.floor((i + 0.5) * k);
  return {
    get: (x, y, z) => world.get(mid(x), mid(y), mid(z)),
    setRaw(x, y, z, m) {
      const x1 = lo(x + 1),
        y1 = lo(y + 1),
        z1 = lo(z + 1);
      for (let yy = lo(y); yy < y1; yy++) for (let zz = lo(z); zz < z1; zz++) for (let xx = lo(x); xx < x1; xx++) world.setRaw(xx, yy, zz, m);
    },
    /** Ponto de saída (chaminé, porta, lampião) do desenho de 0,25 m no mundo fino: o meio do bloco, embaixo. */
    point: ([x, y, z]) => [mid(x), lo(y), mid(z)]
  };
}

export function generateWorld(spec) {
  const SC = spec.scale ?? 1; // voxels por 0,5 m
  const W = spec.size[0],
    H = spec.size[1],
    D = spec.size[2];
  const rng = makeRng(spec.seed);
  const nA = makeNoise2(spec.seed * 7 + 1),
    nB = makeNoise2(spec.seed * 13 + 5),
    nC = makeNoise2(spec.seed * 31 + 9);
  const waterY = spec.water ?? 30;
  const base = spec.base ?? waterY + 8;
  const edge = spec.edge ?? 56;

  /* ---------------- relevo ---------------- */
  /** Altura "natural" (em voxels) em qualquer ponto, até fora do mapa (o horizonte usa). */
  const rawHeight = (x, z) => {
    let h = base + nA.fbm(x / 190, z / 190, 5) * (spec.hills ?? 13) + nB.fbm(x / 70, z / 70, 2) * 1.6;
    const ridge = nC.ridged(x / 230, z / 230, 5);
    const mask = smoothstep(0.15, 0.75, nB.fbm(x / 520 + 9, z / 520 - 3, 2) * 0.5 + 0.5) * (spec.mountains ?? 0.5);
    const dEdge = Math.min(x, z, W - 1 - x, D - 1 - z);
    const ring = smoothstep(edge, 0, dEdge);
    h += ridge * ridge * (spec.peak ?? 82) * Math.max(mask, ring) + ring * 22;
    return h;
  };
  const height = new Float32Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) height[x + W * z] = rawHeight(x, z);

  const occupied = new Uint8Array(W * D); // 1 estrada, 2 lote/construção, 3 rio
  const places = { villages: [], towns: [], castles: [], camps: [], ruins: [], towers: [], bridges: [], bases: [], fields: [] };

  /* ---------------- rios ---------------- */
  const rivers = [];
  for (let r = 0; r < (spec.river?.length ?? spec.rivers ?? 1); r++) {
    const fixed = spec.river?.[r];
    const horizontal = fixed ? fixed.horizontal : rng() < 0.5;
    const a = fixed ? fixed.at + rng.range(-0.04, 0.04) : rng.range(0.25, 0.75),
      b = fixed ? fixed.at + rng.range(-0.04, 0.04) : rng.range(0.25, 0.75);
    const pts = [];
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const across = lerp(a, b, t) + nA(t * 3 + r * 7, 0.5 + r) * 0.16;
      pts.push(horizontal ? [t * (W + 40) - 20, across * D] : [across * W, t * (D + 40) - 20]);
    }
    rivers.push({ pts, half: rng.range(5, 8) });
  }
  const distSeg = (px, pz, ax, az, bx, bz) => {
    const vx = bx - ax,
      vz = bz - az,
      l2 = vx * vx + vz * vz;
    const t = l2 ? clamp(((px - ax) * vx + (pz - az) * vz) / l2, 0, 1) : 0;
    return Math.hypot(px - ax - vx * t, pz - az - vz * t);
  };
  const riverDist = new Float32Array(W * D).fill(1e9);
  for (const river of rivers) {
    for (let i = 0; i + 1 < river.pts.length; i++) {
      const [ax, az] = river.pts[i],
        [bx, bz] = river.pts[i + 1];
      const pad = river.half + 18;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - pad)),
        x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + pad));
      const z0 = Math.max(0, Math.floor(Math.min(az, bz) - pad)),
        z1 = Math.min(D - 1, Math.ceil(Math.max(az, bz) + pad));
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const d = distSeg(x, z, ax, az, bx, bz) / river.half;
          if (d < riverDist[x + W * z]) riverDist[x + W * z] = d;
        }
    }
  }
  for (let i = 0; i < W * D; i++) {
    const d = riverDist[i];
    if (d > 3.2) continue;
    const bed = waterY - 1 - 3 * clamp(1 - d, 0, 1);
    const bank = lerp(bed, height[i], smoothstep(0.95, 3.2, d));
    height[i] = Math.min(height[i], d < 1 ? bed : bank);
    if (d < 1.05) occupied[i] = 3;
  }

  /* ---------------- lago ---------------- */
  if (spec.lake) {
    const [fx, fz, fr] = spec.lake;
    const lx = fx * W,
      lz = fz * D,
      lr = fr * Math.min(W, D);
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - lx, z - lz) / lr + nA(x / 40, z / 40) * 0.15;
        if (d > 1.4) continue;
        const i = x + W * z;
        height[i] = Math.min(height[i], lerp(waterY - 5, height[i], smoothstep(0.75, 1.4, d)));
        if (d < 0.9) occupied[i] = 3;
        if (d < 1.1) riverDist[i] = Math.min(riverDist[i], d);
      }
  }

  /* ---------------- lugares planos ---------------- */
  const hAt = (x, z) => height[clamp(Math.round(x), 0, W - 1) + W * clamp(Math.round(z), 0, D - 1)];
  const roughness = (cx, cz, r) => {
    let sum = 0,
      sum2 = 0,
      n = 0,
      wet = 0;
    for (let a = 0; a < 16; a++)
      for (const f of [0.35, 0.7, 1]) {
        const x = cx + Math.cos((a / 16) * 6.283) * r * f,
          z = cz + Math.sin((a / 16) * 6.283) * r * f;
        const h = hAt(x, z);
        sum += h;
        sum2 += h * h;
        n++;
        if (h < waterY + 2 || riverDist[clamp(Math.round(x), 0, W - 1) + W * clamp(Math.round(z), 0, D - 1)] < 2.2) wet++;
      }
    const mean = sum / n;
    return { mean, score: Math.sqrt(Math.max(0, sum2 / n - mean * mean)) + wet * 4 };
  };
  /** Acha um lugar plano e seco de raio r perto de (fx, fz) (frações do mapa). */
  const findSpot = (fx, fz, r, spread = 0.12) => {
    let best = null;
    for (let i = 0; i < 40; i++) {
      const x = clamp((fx + rng.range(-spread, spread)) * W, edge + r, W - edge - r),
        z = clamp((fz + rng.range(-spread, spread)) * D, edge + r, D - edge - r);
      if (places.villages.concat(places.towns, places.castles, places.camps, places.ruins, places.towers, places.bases).some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + 10)) continue;
      const q = roughness(x, z, r);
      if (q.mean > waterY + 34) q.score += 20;
      if (!best || q.score < best.score) best = { x, z, score: q.score, mean: q.mean };
    }
    return best;
  };
  /** Aplaina o terreno num círculo, com borda suave. */
  const flatten = (cx, cz, r, y, soft = 14) => {
    for (let z = Math.floor(cz - r - soft); z <= cz + r + soft; z++)
      for (let x = Math.floor(cx - r - soft); x <= cx + r + soft; x++) {
        if (x < 0 || z < 0 || x >= W || z >= D) continue;
        const d = Math.hypot(x - cx, z - cz);
        const k = smoothstep(r + soft, r, d);
        const i = x + W * z;
        if (occupied[i] === 3) continue;
        height[i] = lerp(height[i], y, k);
      }
  };
  const addPlace = (list, type, fx, fz, r, extra = {}) => {
    const spot = findSpot(fx, fz, r, extra.spread ?? 0.12);
    if (!spot) return null;
    const y = Math.round(Math.max(spot.mean, waterY + 3));
    flatten(spot.x, spot.z, r, y);
    const p = { type, x: Math.round(spot.x), z: Math.round(spot.z), r, y, ...extra };
    list.push(p);
    return p;
  };
  for (const v of spec.villages || []) addPlace(places.villages, 'village', v.at[0], v.at[1], v.r ?? 44, { houses: v.houses ?? 9, windmill: v.windmill !== false, fields: v.fields !== false, name: v.name });
  for (const t of spec.towns || []) addPlace(places.towns, 'town', t.at[0], t.at[1], t.r ?? 58, { name: t.name, walls: t.walls !== false, capital: !!t.capital });
  for (const c of spec.castles || []) addPlace(places.castles, 'castle', c.at[0], c.at[1], c.r ?? 30, { name: c.name, spread: 0.08 });
  for (const c of spec.camps || []) addPlace(places.camps, 'camp', c.at[0], c.at[1], c.r ?? 18, { name: c.name });
  for (const c of spec.ruins || []) addPlace(places.ruins, 'ruin', c.at[0], c.at[1], c.r ?? 14, { name: c.name });
  for (const c of spec.towers || []) addPlace(places.towers, 'tower', c.at[0], c.at[1], c.r ?? 12, { name: c.name });
  for (const c of spec.bases || []) addPlace(places.bases, 'base', c.at[0], c.at[1], c.r ?? 9, { team: c.team, spread: 0.04 });

  /* ---------------- estradas ---------------- */
  const roadMask = new Uint8Array(W * D);
  const hubs = [...places.towns, ...places.villages, ...places.castles, ...places.bases, ...places.towers];
  const roads = [];
  const road = (a, b) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(len / 2);
    const path = [];
    const nx = -(b.z - a.z) / len,
      nz = (b.x - a.x) / len;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const wig = nA(t * 4 + a.x * 0.01, a.z * 0.01 + 3) * Math.min(1, t * 4, (1 - t) * 4) * len * 0.08;
      path.push([a.x + (b.x - a.x) * t + nx * wig, a.z + (b.z - a.z) * t + nz * wig]);
    }
    roads.push(path);
    let crossing = null;
    for (const [px, pz] of path) {
      const ix = Math.round(px),
        iz = Math.round(pz);
      const wet = riverDist[clamp(ix, 0, W - 1) + W * clamp(iz, 0, D - 1)] < 1.4;
      if (wet && !crossing) crossing = { x: ix, z: iz, pts: [] };
      if (crossing && wet) crossing.pts.push([ix, iz]);
      if (crossing && !wet) {
        places.bridges.push(crossing);
        crossing = null;
      }
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) {
          const x = ix + dx,
            z = iz + dz;
          if (x < 0 || z < 0 || x >= W || z >= D || dx * dx + dz * dz > 5) continue;
          const i = x + W * z;
          if (occupied[i] === 3 || riverDist[i] < 1.4) continue;
          roadMask[i] = 1;
          if (!occupied[i]) occupied[i] = 1;
        }
    }
  };
  for (let i = 1; i < hubs.length; i++) {
    // liga cada lugar ao mais próximo dos anteriores
    let best = hubs[0],
      bd = Infinity;
    for (let j = 0; j < i; j++) {
      const d = Math.hypot(hubs[i].x - hubs[j].x, hubs[i].z - hubs[j].z);
      if (d < bd) (bd = d), (best = hubs[j]);
    }
    road(hubs[i], best);
  }
  // suaviza a estrada (média com os vizinhos)
  const smooth = height.slice();
  for (let z = 1; z < D - 1; z++)
    for (let x = 1; x < W - 1; x++) {
      const i = x + W * z;
      if (!roadMask[i]) continue;
      let s = 0;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) s += height[clamp(x + dx, 0, W - 1) + W * clamp(z + dz, 0, D - 1)];
      smooth[i] = Math.max(s / 49, waterY + 1);
    }
  height.set(smooth);

  /* ---------------- voxels do terreno ---------------- */
  // FW × FH × FD: o mundo de verdade (fino). top: o voxel sólido mais alto de cada coluna fina.
  const FW = W * SC,
    FH = H * SC,
    FD = D * SC;
  const world = new VoxelWorld(FW, FH, FD);
  const cw = coarseView(world, SC);
  const top = new Int16Array(FW * FD);
  /** Altura grossa interpolada (bilinear) em (gx, gz), unidades de 0,5 m. */
  const heightLerp = (gx, gz) => {
    const x0 = clamp(Math.floor(gx), 0, W - 1),
      z0 = clamp(Math.floor(gz), 0, D - 1);
    const x1 = Math.min(W - 1, x0 + 1),
      z1 = Math.min(D - 1, z0 + 1);
    const fx = clamp(gx - x0, 0, 1),
      fz = clamp(gz - z0, 0, 1);
    const a = height[x0 + W * z0],
      b = height[x1 + W * z0],
      c = height[x0 + W * z1],
      d = height[x1 + W * z1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
  // estradas e beiras de rio ficam com o passo de 0,5 m (a vista grossa casa com elas)
  for (let z = 0; z < FD; z++)
    for (let x = 0; x < FW; x++) {
      const gi = ((x / SC) | 0) + W * ((z / SC) | 0);
      const h = SC === 1 || roadMask[gi] ? height[gi] : heightLerp((x + 0.5) / SC - 0.5, (z + 0.5) / SC - 0.5);
      top[x + FW * z] = clamp(Math.round((h + 1) * SC - 1), 2 * SC, FH - 20 * SC);
    }
  /** Índice da célula grossa (planejamento) de uma coluna fina. */
  const gIdx = (x, z) => ((x / SC) | 0) + W * ((z / SC) | 0);
  const slopeAt = (x, z) => {
    const h = top[x + FW * z];
    let s = 0;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ]) {
      const xx = clamp(x + dx * SC, 0, FW - 1),
        zz = clamp(z + dz * SC, 0, FD - 1);
      s = Math.max(s, Math.abs(top[xx + FW * zz] - h) / SC);
    }
    return s;
  };
  const WY = (waterY + 1) * SC - 1; // o último voxel de água (fino)
  // pedaços inteiros abaixo da rocha-mãe não ocupam memória
  const firstY = new Int16Array(world.ncx * world.ncz);
  for (let cz = 0; cz < world.ncz; cz++)
    for (let cx = 0; cx < world.ncx; cx++) {
      let minBed = Infinity;
      for (let z = cz * CS; z < Math.min(FD, cz * CS + CS); z++) for (let x = cx * CS; x < Math.min(FW, cx * CS + CS); x++) minBed = Math.min(minBed, top[x + FW * z] - BEDROCK_DEPTH * SC);
      let first = 0;
      for (let cy = 0; cy < world.ncy; cy++)
        if ((cy + 1) * CS <= minBed) {
          world.fill[world.chunkIndex(cx, cy, cz)] = BEDROCK;
          first = cy + 1;
        }
      firstY[cx + world.ncx * cz] = first * CS;
    }
  const snowLine = spec.snow ?? 999;
  for (let z = 0; z < FD; z++)
    for (let x = 0; x < FW; x++) {
      const gi = gIdx(x, z),
        t = top[x + FW * z],
        tg = (t + 1) / SC - 1, // a mesma altura em unidades de 0,5 m
        bed = t - BEDROCK_DEPTH * SC;
      const slope = slopeAt(x, z);
      const n = SC === 1 ? hash3(x, 0, z, spec.seed) : hash3((x / SC) | 0, 0, (z / SC) | 0, spec.seed) * 0.7 + hash3(x, 5, z, spec.seed) * 0.3;
      let surf = M.grass,
        sub = M.dirt;
      if (tg < waterY) {
        surf = n < 0.4 ? M.gravel : n < 0.75 ? M.sand : M.dirt;
        sub = M.dirt;
      } else if (tg <= waterY + 1 && riverDist[gi] < 2.5) surf = sub = M.sand;
      else if (tg <= waterY + 1) surf = M.sand;
      if (tg > snowLine + nA(x / SC / 30, z / SC / 30) * 6) {
        surf = slope > 3 ? M.stone : M.snow;
        sub = M.stone;
      } else if (slope >= 3 || (tg > snowLine - 18 && slope >= 2)) {
        surf = n < 0.5 ? M.stone : M.darkstone;
        sub = M.stone;
      }
      if (roadMask[gi] && tg >= waterY) surf = n < 0.15 ? M.gravel : M.path;
      const cx = x >> 5,
        cz = z >> 5;
      for (let y = firstY[cx + world.ncx * cz]; y <= Math.max(t, WY); y++) {
        let m;
        if (y < bed) m = BEDROCK;
        else if (y > t) m = M.water;
        else if (y === t) m = surf;
        else if (y > t - 4 * SC) m = sub;
        else m = M.stone;
        world.setRaw(x, y, z, m);
      }
    }
  /** Chão (voxel sólido mais alto) em unidades de 0,5 m: o bloco grosso que fica todo abaixo da superfície. */
  const groundY = (x, z) => (SC === 1 ? top[clamp(x, 0, W - 1) + W * clamp(z, 0, D - 1)] : Math.floor((top[clamp(x * SC, 0, FW - 1) + FW * clamp(z * SC, 0, FD - 1)] + 1) / SC) - 1);
  /** Chão fino (voxel sólido mais alto da coluna fina). */
  const groundF = (x, z) => top[clamp(x, 0, FW - 1) + FW * clamp(z, 0, FD - 1)];

  /* ---------------- construções ---------------- */
  const markPlot = (x0, z0, x1, z1) => {
    for (let z = Math.max(0, z0 - 1); z <= Math.min(D - 1, z1 + 1); z++) for (let x = Math.max(0, x0 - 1); x <= Math.min(W - 1, x1 + 1); x++) occupied[x + W * z] = 2;
  };
  const plotFree = (x0, z0, x1, z1) => {
    for (let z = z0 - 1; z <= z1 + 1; z++)
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        if (x < 0 || z < 0 || x >= W || z >= D) return false;
        const o = occupied[x + W * z];
        if (o === 2 || o === 3) return false;
        if (groundY(x, z) < waterY) return false;
      }
    return true;
  };
  /** Põe uma construção w × d (antes de girar) com o canto em (x, z), virada para `rot`. */
  const place = (fn, x, z, w, d, rot, opts = {}) => {
    const sw = rot & 1 ? d : w,
      sd = rot & 1 ? w : d;
    if (!opts.force && !plotFree(x, z, x + sw - 1, z + sd - 1)) return null;
    // chão: o mais alto do lote (fino)
    let yF = -Infinity;
    for (let zz = z * SC; zz < (z + sd) * SC; zz++) for (let xx = x * SC; xx < (x + sw) * SC; xx++) yF = Math.max(yF, groundF(xx, zz));
    yF += 1;
    // limpa o espaço (plantas, terreno que sobra) e encosta a fundação
    // (margin 0: torre de muralha, que não pode apagar a ponta da muralha encostada nela)
    const clear = (opts.clear ?? 40) * SC,
      mg = opts.margin ?? 1;
    for (let zz = (z - mg) * SC; zz < (z + sd + mg) * SC; zz++)
      for (let xx = (x - mg) * SC; xx < (x + sw + mg) * SC; xx++) for (let yy = yF; yy < yF + clear; yy++) if (world.get(xx, yy, zz) !== AIR) world.setRaw(xx, yy, zz, AIR);
    let out = null;
    if (fn.fine) {
      // construção detalhada (buildings.js): desenha em voxels finos, medidas em metros
      if (SC > 2) {
        // voxel mais fino que 0,25 m: desenha em 0,25 m e amplia (portas, janelas e paredes no tamanho certo)
        const k = SC / 2,
          sv = scaledView(world, k);
        const b = new B.FineBuilder(sv, x * 2, Math.ceil(yF / k), z * 2, w * 2, d * 2, rot, 2);
        out = fn(b, rng, opts.arg);
        if (out && typeof out === 'object') for (const key of ['chimneys', 'doors', 'lamps']) if (out[key]) out[key] = out[key].map(sv.point);
      } else {
        const b = new B.FineBuilder(world, x * SC, yF, z * SC, w * SC, d * SC, rot, SC);
        out = fn(b, rng, opts.arg);
      }
    } else {
      const b = new S.Builder(cw, x, Math.floor(yF / SC), z, w, d, rot);
      fn(b, rng);
    }
    markPlot(x, z, x + sw - 1, z + sd - 1);
    return { x, z, y: yF / SC, w: sw, d: sd, cx: x + sw / 2, cz: z + sd / 2, rot, ...(out && typeof out === 'object' ? { parts: out } : {}) };
  };
  /** Rotação para a frente da casa olhar para (tx, tz). */
  const facing = (x, z, tx, tz) => {
    const dx = tx - x,
      dz = tz - z;
    if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 1 : 3;
    return dz > 0 ? 2 : 0;
  };

  // construções detalhadas (spec.detailed): a vila tem oficinas de verdade antes das casas
  const DET = !!spec.detailed;
  const VILLAGE_KINDS = [
    ['forge', B.smithy, 12, 12],
    ['bakery', B.bakery, 14, 10],
    ['tavern', B.tavern, 18, 12],
    ['carpenter', B.carpenter, 16, 10],
    ['barn', B.barn, 16, 12]
  ];
  for (const v of places.villages) {
    v.buildings = [];
    const well = place(DET ? B.well : S.well, v.x - 2, v.z - 2, 5, 5, 0);
    if (well) v.buildings.push({ kind: 'well', ...well });
    let placed = 0;
    if (DET)
      for (let tries = 0; placed < v.houses && tries < 260; tries++) {
        const a = rng() * Math.PI * 2,
          dist = rng.range(10, v.r * 0.85);
        const [kind, fn, w, d] = VILLAGE_KINDS[placed] ?? (rng() < 0.12 ? VILLAGE_KINDS[4] : ['house', B.cottage, 12, 10]);
        const x = Math.round(v.x + Math.cos(a) * dist - w / 2),
          z = Math.round(v.z + Math.sin(a) * dist - d / 2);
        const got = place(fn, x, z, w, d, facing(x + w / 2, z + d / 2, v.x, v.z));
        if (got) {
          placed++;
          v.buildings.push({ kind, ...got });
        }
      }
    for (let tries = 0; !DET && placed < v.houses && tries < 220; tries++) {
      const a = rng() * Math.PI * 2,
        dist = rng.range(10, v.r * 0.85);
      const big = rng() < 0.25;
      const w = big ? 16 : 12,
        d = big ? 12 : 10;
      const x = Math.round(v.x + Math.cos(a) * dist - w / 2),
        z = Math.round(v.z + Math.sin(a) * dist - d / 2);
      const rot = facing(x + w / 2, z + d / 2, v.x, v.z);
      const fn = big ? (rng() < 0.5 ? S.barn : S.tavern) : S.cottage;
      const got = place(fn, x, z, w, d, rot);
      if (got) {
        placed++;
        v.buildings.push({ kind: fn === S.barn ? 'barn' : fn === S.tavern ? 'tavern' : 'house', ...got });
      }
    }
    if (v.windmill) {
      for (let tries = 0; tries < 40; tries++) {
        const a = rng() * Math.PI * 2;
        const x = Math.round(v.x + Math.cos(a) * (v.r + 8)),
          z = Math.round(v.z + Math.sin(a) * (v.r + 8));
        const got = place(DET ? B.windmill : S.windmill, x, z, 11, 11, 0);
        if (got) {
          v.buildings.push({ kind: 'windmill', ...got });
          break;
        }
      }
    }
    if (v.fields) {
      // campos de trigo em volta, com cerca
      for (let f = 0; f < 3; f++) {
        const a = rng() * Math.PI * 2,
          dist = v.r + rng.range(14, 30);
        const fw = rng.int(18, 30),
          fd = rng.int(14, 24);
        const x0 = Math.round(v.x + Math.cos(a) * dist - fw / 2),
          z0 = Math.round(v.z + Math.sin(a) * dist - fd / 2);
        if (!plotFree(x0, z0, x0 + fw, z0 + fd)) continue;
        let ok = true;
        for (let z = z0; z <= z0 + fd && ok; z++) for (let x = x0; x <= x0 + fw; x++) if (Math.abs(groundY(x, z) - groundY(x0, z0)) > 3 || slopeAt(x * SC, z * SC) > 1) ok = false;
        if (!ok) continue;
        // sulcos a cada 2 m; o trigo tem meio metro (dois voxels finos com voxel de 0,25 m)
        for (let z = (z0 + 1) * SC; z < (z0 + fd) * SC; z++)
          for (let x = (x0 + 1) * SC; x < (x0 + fw) * SC; x++) {
            const g = groundF(x, z);
            if (world.get(x, g, z) !== M.grass) continue;
            if ((z - z0 * SC) % (4 * SC) === 0) world.setRaw(x, g, z, M.dirt);
            else for (let k = 1; k <= SC; k++) world.setRaw(x, g + k, z, M.crop);
          }
        if (DET && SC > 1)
          for (const [ax, az, bx, bz] of [
            [x0, z0, x0 + fw, z0],
            [x0, z0 + fd, x0 + fw, z0 + fd],
            [x0, z0, x0, z0 + fd],
            [x0 + fw, z0, x0 + fw, z0 + fd]
          ])
            B.fineFence(world, ax * SC, az * SC, bx * SC, bz * SC, groundF, SC);
        else {
          S.fence(cw, x0, z0, x0 + fw, z0, groundY);
          S.fence(cw, x0, z0 + fd, x0 + fw, z0 + fd, groundY);
          S.fence(cw, x0, z0, x0, z0 + fd, groundY);
          S.fence(cw, x0 + fw, z0, x0 + fw, z0 + fd, groundY);
        }
        markPlot(x0, z0, x0 + fw, z0 + fd);
        places.fields.push({ x: x0 + fw / 2, z: z0 + fd / 2, w: fw, d: fd });
      }
    }
  }

  for (const t of places.towns) {
    t.buildings = [];
    const R = t.r;
    // capital: catedral, avenidas dos portões até a praça, praça do mercado e mais torres na muralha
    const cap = !!t.capital;
    // praça com poço e barracas
    const well = place(DET ? B.well : S.well, t.x - 2, t.z - 2, 5, 5, 0, { force: true });
    if (well) t.buildings.push({ kind: 'well', ...well });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const got = place(DET ? B.stall : S.stall, Math.round(t.x + Math.cos(a) * 11 - 3), Math.round(t.z + Math.sin(a) * 11 - 2), 6, 4, facing(t.x + Math.cos(a) * 11, t.z + Math.sin(a) * 11, t.x, t.z));
      if (got) t.buildings.push({ kind: 'stall', ...got });
    }
    // igreja (na capital, a catedral: maior, ao norte da praça e de frente para ela)
    if (cap) {
      const got = place(DET ? B.church : S.church, t.x + 6, t.z - 61, 24, 46, 2, { clear: 50 });
      if (got) t.buildings.push({ kind: 'church', cathedral: true, ...got });
    } else
      for (let tries = 0; tries < 30; tries++) {
        const a = rng() * Math.PI * 2;
        const x = Math.round(t.x + Math.cos(a) * 26 - 8),
          z = Math.round(t.z + Math.sin(a) * 26 - 16);
        const got = place(DET ? B.church : S.church, x, z, 16, 32, facing(x + 8, z + 16, t.x, t.z), { clear: 50 });
        if (got) {
          t.buildings.push({ kind: 'church', ...got });
          break;
        }
      }
    if (cap) {
      // praça do mercado, entre duas avenidas, com poço, barracas e uma igreja de bairro perto
      for (const [ma, md] of [
        [Math.PI * 1.25, R * 0.62],
        [Math.PI * 0.75, R * 0.66]
      ]) {
        const mx = t.x + Math.cos(ma) * md,
          mz = t.z + Math.sin(ma) * md;
        const w2 = place(DET ? B.well : S.well, Math.round(mx - 2), Math.round(mz - 2), 5, 5, 0);
        if (w2) t.buildings.push({ kind: 'well', ...w2 });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.5;
          const got = place(DET ? B.stall : S.stall, Math.round(mx + Math.cos(a) * 9 - 3), Math.round(mz + Math.sin(a) * 9 - 2), 6, 4, facing(mx + Math.cos(a) * 9, mz + Math.sin(a) * 9, mx, mz));
          if (got) t.buildings.push({ kind: 'stall', ...got });
        }
      }
      for (let tries = 0; tries < 20; tries++) {
        const a = Math.PI * (0.25 + rng.range(-0.1, 0.1)),
          dd = R * (0.55 + rng() * 0.2);
        const x = Math.round(t.x + Math.cos(a) * dd - 8),
          z = Math.round(t.z + Math.sin(a) * dd - 16);
        const got = place(DET ? B.church : S.church, x, z, 16, 32, facing(x + 8, z + 16, t.x, t.z), { clear: 50 });
        if (got) {
          t.buildings.push({ kind: 'church', ...got });
          break;
        }
      }
    }
    // sobrados (detalhado: alguns viram forja e padaria; os grandes, taverna)
    let n = 0;
    const house = (x, z, big, rot) => {
      const shop = DET && !big ? (n % 7 === 3 ? 'forge' : n % 7 === 5 ? 'bakery' : null) : null;
      const fn = shop === 'forge' ? B.smithy : shop === 'bakery' ? B.bakery : big ? (DET ? B.tavern : S.tavern) : DET ? B.townhouse : S.townhouse;
      const got = place(fn, x, z, big ? 18 : 12, 12, rot);
      if (got) {
        n++;
        t.buildings.push({ kind: shop ?? (big ? 'tavern' : 'townhouse'), ...got });
      }
    };
    if (cap) {
      // capital: quarteirões em grade (2 × 2 sobrados, ruas de 3 m), avenidas em cruz dos portões até a
      // praça do meio; cada sobrado dá a porta para a rua de cima ou de baixo do quarteirão
      const AV = 5,
        BLK = 26,
        ST = 6,
        lim = R - 9;
      const starts = [];
      for (let o = AV; o + BLK <= lim; o += BLK + ST) starts.push(o);
      const xs = [...starts.map(o => t.x + o), ...starts.map(o => t.x - o - BLK)],
        zs = [...starts.map(o => t.z + o), ...starts.map(o => t.z - o - BLK)];
      for (const bz of zs)
        for (const bx of xs) {
          if (Math.max(Math.abs(bx + BLK / 2 - t.x), Math.abs(bz + BLK / 2 - t.z)) < 30) continue; // a praça
          for (const oz of [0, 14]) {
            const big = rng() < 0.15;
            const rot = oz ? 2 : 0;
            if (big) house(bx + (rng() < 0.5 ? 0 : 8), bz + oz, true, rot);
            else for (const ox of [0, 14]) house(bx + ox, bz + oz, false, rot);
          }
        }
    } else
      // em anéis em volta da praça
      for (let ring = 0; ring < 3; ring++) {
        const dist = 22 + ring * 15;
        const count = Math.floor((dist * 6.283) / 18);
        for (let k = 0; k < count; k++) {
          const a = (k / count) * Math.PI * 2 + ring * 0.4 + rng.range(-0.1, 0.1);
          const big = rng() < 0.2;
          const w = big ? 18 : 12,
            d = 12;
          const x = Math.round(t.x + Math.cos(a) * dist - w / 2),
            z = Math.round(t.z + Math.sin(a) * dist - d / 2);
          if (Math.hypot(x + w / 2 - t.x, z + d / 2 - t.z) > R - 8) continue;
          house(x, z, big, facing(x + w / 2, z + d / 2, t.x, t.z));
        }
      }
    if (t.walls) {
      // muralha quadrada com torres nos cantos e portões nos quatro lados
      const h = 12,
        y = t.y + 1;
      const x0 = t.x - R,
        x1 = t.x + R,
        z0 = t.z - R,
        z1 = t.z + R;
      const gate = (a, b, len) => [Math.floor(len / 2) - 3, Math.floor(len / 2) + 3];
      const seg = (ax, az, bx, bz) => {
        const len = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
        const [g0, g1] = gate(ax, az, len);
        const at = i => [Math.round(ax + ((bx - ax) * i) / len), Math.round(az + ((bz - az) * i) / len)];
        const [p0x, p0z] = at(0),
          [q0x, q0z] = at(g0);
        S.wallSegment(cw, p0x, p0z, q0x, q0z, y, h);
        const [p1x, p1z] = at(g1),
          [q1x, q1z] = at(len);
        S.wallSegment(cw, p1x, p1z, q1x, q1z, y, h);
        // o portão: arco por cima do vão (a muralha continua inteira lá em cima) e a grade levadiça erguida
        for (let i = g0 + 1; i < g1; i++) {
          const [gx, gz] = at(i);
          for (let ox = 0; ox < 2; ox++)
            for (let oz = 0; oz < 2; oz++) {
              for (let k = y + 7; k <= y + h; k++) cw.setRaw(gx + ox, k, gz + oz, M.cobble);
              if ((i + ox + oz) % 2 === 0) cw.setRaw(gx + ox, y + 6, gz + oz, M.iron);
            }
          if (i % 2 === 0) cw.setRaw(gx, y + h + 1, gz, M.cobble);
        }
      };
      seg(x0, z0, x1, z0);
      seg(x0, z1, x1, z1);
      seg(x0, z0, x0, z1);
      seg(x1, z0, x1, z1);
      for (const [cx, cz] of [
        [x0, z0],
        [x1, z0],
        [x0, z1],
        [x1, z1]
      ])
        place((b, r) => S.wallTower(b, 20), cx - 4, cz - 4, 10, 10, 0, { force: true, margin: 0 });
      if (cap)
        // capital: mais duas torres em cada lado (longe do portão)
        for (const f of [0.22, 0.78])
          for (const [cx, cz] of [
            [x0 + (x1 - x0) * f, z0],
            [x0 + (x1 - x0) * f, z1],
            [x0, z0 + (z1 - z0) * f],
            [x1, z0 + (z1 - z0) * f]
          ])
            place((b, r) => S.wallTower(b, 18), Math.round(cx) - 4, Math.round(cz) - 4, 10, 10, 0, { force: true, margin: 0 });
      t.walls = { x0, z0, x1, z1 };
    }
  }

  for (const c of places.castles) {
    c.buildings = [];
    const k = place((b, r) => S.keep(b, r, spec.banner ?? M.clothBlue), c.x - 11, c.z - 11, 22, 22, 0, { force: true, clear: 50 });
    if (k) c.buildings.push({ kind: 'keep', ...k });
    const R = c.r - 2,
      y = c.y + 1;
    c.walls = { x0: c.x - R, z0: c.z - R, x1: c.x + R, z1: c.z + R, gate: [c.x, c.z + R] };
    S.wallSegment(cw, c.x - R, c.z - R, c.x + R, c.z - R, y, 14, M.castle);
    S.wallSegment(cw, c.x - R, c.z + R, c.x - 4, c.z + R, y, 14, M.castle);
    S.wallSegment(cw, c.x + 4, c.z + R, c.x + R, c.z + R, y, 14, M.castle);
    S.wallSegment(cw, c.x - R, c.z - R, c.x - R, c.z + R, y, 14, M.castle);
    S.wallSegment(cw, c.x + R, c.z - R, c.x + R, c.z + R, y, 14, M.castle);
    for (const [cx, cz] of [
      [c.x - R, c.z - R],
      [c.x + R, c.z - R],
      [c.x - R, c.z + R],
      [c.x + R, c.z + R]
    ])
    {
      const tw = place((b, r) => S.wallTower(b, 22, M.castle), cx - 4, cz - 4, 10, 10, 0, { force: true, margin: 0 });
      if (tw) c.buildings.push({ kind: 'tower', ...tw });
    }
    // portão de madeira no vão da muralha (é nele que o aríete bate)
    for (let x = c.x - 4; x <= c.x + 4; x++)
      for (let zz = c.z + R; zz <= c.z + R + 1; zz++) {
        const g = groundY(x, zz);
        for (let k = g + 1; k <= y + 9; k++) cw.setRaw(x, k, zz, k === y + 9 ? M.iron : M.darkwood);
        // a muralha fecha por cima do portão
        for (let k = y + 10; k <= y + 14; k++) cw.setRaw(x, k, zz, M.castle);
        if (zz === c.z + R && (x - c.x) % 2 === 0) cw.setRaw(x, y + 15, zz, M.castle);
      }
  }

  for (const c of places.camps) {
    c.buildings = [];
    const R = c.r - 2;
    const gapAt = rng.int(0, 3);
    const sides = [
      [c.x - R, c.z - R, c.x + R, c.z - R],
      [c.x + R, c.z - R, c.x + R, c.z + R],
      [c.x + R, c.z + R, c.x - R, c.z + R],
      [c.x - R, c.z + R, c.x - R, c.z - R]
    ];
    sides.forEach((s, i) => S.palisade(cw, ...s, groundY, i === gapAt ? [R - 3, R + 3] : null));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const got = place(S.tent, Math.round(c.x + Math.cos(a) * (R - 8) - 3), Math.round(c.z + Math.sin(a) * (R - 8) - 4), 7, 8, facing(c.x + Math.cos(a) * (R - 8), c.z + Math.sin(a) * (R - 8), c.x, c.z));
      if (got) c.buildings.push({ kind: 'tent', ...got });
    }
    const tw = place(S.watchtower, c.x + R - 9, c.z - R + 3, 6, 6, 0, { force: true });
    if (tw) c.buildings.push({ kind: 'watchtower', ...tw });
    // fogueira
    const g = groundY(c.x, c.z);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) cw.setRaw(c.x + dx, g + 1, c.z + dz, M.cobble);
    cw.setRaw(c.x, g + 1, c.z, M.char);
    c.fire = { x: c.x, y: g + 2, z: c.z };
    for (let i = 0; i < 6; i++) {
      const x = c.x + rng.int(-R + 3, R - 3),
        z = c.z + rng.int(-R + 3, R - 3);
      const gy = groundY(x, z) + 1;
      cw.setRaw(x, gy, z, rng() < 0.5 ? M.hay : M.planks);
      if (rng() < 0.5) cw.setRaw(x, gy + 1, z, M.planks);
    }
    markPlot(c.x - R, c.z - R, c.x + R, c.z + R);
  }

  for (const r of places.ruins) {
    const got = place(S.ruin, r.x - r.r + 2, r.z - r.r + 2, r.r * 2 - 4, r.r * 2 - 4, 0, { force: true, clear: 20 });
    if (got) r.buildings = [{ kind: 'ruin', ...got }];
  }
  for (const t of places.towers) {
    const got = place((b, rr) => S.wizardTower(b, rr, t.height ?? 40), t.x - 7, t.z - 7, 15, 15, 0, { force: true, clear: 60 });
    if (got) t.buildings = [{ kind: 'tower', ...got }];
  }
  for (const b of places.bases) {
    // círculo mágico de pedra conjurada e um altar no meio (onde se troca de magias)
    // (em voxels finos: o círculo fica redondo de verdade com voxel de 0,25 m)
    const g = Math.round(b.y);
    const gF = (g + 1) * SC - 1,
      cx = b.x * SC + SC / 2 - 0.5,
      cz = b.z * SC + SC / 2 - 0.5;
    for (let fz = (b.z - b.r) * SC; fz < (b.z + b.r + 1) * SC; fz++)
      for (let fx = (b.x - b.r) * SC; fx < (b.x + b.r + 1) * SC; fx++) {
        const d = Math.hypot(fx - cx, fz - cz) / SC;
        for (let y = gF + 1; y < gF + 12 * SC; y++) if (world.get(fx, y, fz) !== AIR) world.setRaw(fx, y, fz, AIR);
        if (d > b.r) continue;
        for (let y = gF; y > gF - 3 * SC && !world.solid(fx, y, fz); y--) world.setRaw(fx, y, fz, M.cobble);
        // spec.plainBases: só a clareira plana, com grama (o jogo põe o que quiser em cima)
        if (spec.plainBases) world.setRaw(fx, gF, fz, M.grass);
        else {
          const ring = d > b.r - 1.2 || (d < 3.2 && d > 2.2);
          // runas: pontos de ouro no anel de fora (só aparecem no voxel fino)
          const rune = SC > 1 && d > b.r - 0.9 && d < b.r - 0.3 && Math.floor((Math.atan2(fz - cz, fx - cx) + Math.PI) * 6) % 4 === 0;
          world.setRaw(fx, gF, fz, rune ? M.gold : ring ? M.conjured : d < 2.2 ? M.castle : M.cobble);
        }
      }
    if (!spec.plainBases) {
      for (let y = gF + 1; y <= gF + 2 * SC; y++) for (let a = 0; a < SC; a++) for (let c = 0; c < SC; c++) world.setRaw(b.x * SC + a, y, b.z * SC + c, M.conjured);
      for (let k = 1; k <= SC; k++) for (let a = 0; a < SC; a++) for (let c = 0; c < SC; c++) world.setRaw(b.x * SC + a, gF + 2 * SC + k, b.z * SC + c, M.gold);
    }
    b.y = g + 1;
    markPlot(b.x - b.r, b.z - b.r, b.x + b.r, b.z + b.r);
  }

  /* ---------------- pontes ---------------- */
  for (const br of places.bridges) {
    if (br.pts.length < 2) continue;
    const a = br.pts[0],
      b = br.pts[br.pts.length - 1];
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const ux = dx / len,
      uz = dz / len;
    const sx = a[0] - ux * 6,
      sz = a[1] - uz * 6;
    const total = len + 12;
    const y = waterY + 2;
    for (let i = 0; i <= total; i += 0.5) {
      const cx = sx + ux * i,
        cz = sz + uz * i;
      for (let o = -2; o <= 2; o++) {
        const x = Math.round(cx - uz * o),
          z = Math.round(cz + ux * o);
        cw.setRaw(x, y, z, M.planks);
        for (let k = 1; k < 4; k++) if (cw.get(x, y + k, z) !== AIR) cw.setRaw(x, y + k, z, AIR);
        if (Math.abs(o) === 2) cw.setRaw(x, y + 1, z, Math.round(i) % 3 === 0 ? M.log : M.planks);
      }
      if (Math.round(i * 2) % 12 === 0)
        for (const o of [-2, 2]) {
          const x = Math.round(cx - uz * o),
            z = Math.round(cz + ux * o);
          for (let yy = y - 1; yy > y - 12 && !cw.solid(x, yy, z); yy--) cw.setRaw(x, yy, z, M.log);
        }
    }
    br.x = Math.round(sx + ux * (total / 2));
    br.z = Math.round(sz + uz * (total / 2));
    br.y = y;
    br.dir = [ux, uz];
    br.len = total;
  }

  /* ---------------- árvores, arbustos, pedras e capim ---------------- */
  const forest = (x, z) => {
    const f = nB.fbm(x / 140 + 40, z / 140 - 20, 3) * 0.5 + 0.5;
    return smoothstep(1 - (spec.forest ?? 0.5), 1.05 - (spec.forest ?? 0.5) * 0.6, f);
  };
  const autumn = (x, z) => nC(x / 260 + 5, z / 260 + 2) > (spec.autumn ?? 0.45);
  const treeFree = (x, z, r) => {
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        const xx = x + dx,
          zz = z + dz;
        if (xx < 2 || zz < 2 || xx >= W - 2 || zz >= D - 2) return false;
        if (occupied[xx + W * zz]) return false;
      }
    return true;
  };
  const CELL = 7;
  for (let gz = 0; gz < D; gz += CELL)
    for (let gx = 0; gx < W; gx += CELL) {
      const x = gx + Math.floor(hash3(gx, 1, gz, spec.seed) * CELL),
        z = gz + Math.floor(hash3(gx, 2, gz, spec.seed) * CELL);
      if (x >= W || z >= D) continue;
      const g = groundY(x, z);
      const fx = x * SC,
        fz = z * SC,
        gF = groundF(fx, fz);
      const surf = world.get(fx, gF, fz);
      if (surf !== M.grass && surf !== M.snow && surf !== M.dirt) continue;
      const dens = forest(x, z) * 0.9 + 0.04;
      const roll = hash3(gx, 3, gz, spec.seed);
      if (roll > dens) {
        if (roll < dens + 0.06 && treeFree(x, z, 1)) bush(fx, gF + 1, fz);
        else if (roll > 0.985 && treeFree(x, z, 2)) boulder(fx, gF, fz);
        continue;
      }
      if (slopeAt(fx, fz) > 2 || g <= waterY + 1) continue;
      if (!treeFree(x, z, 2)) continue;
      const alt = g - waterY;
      const kind = alt > 40 || surf === M.snow ? 'pine' : roll < dens * 0.22 ? 'birch' : roll < dens * 0.45 ? 'pine' : 'oak';
      if (kind === 'oak') oak(fx, gF + 1, fz, autumn(x, z) ? M.autumn : M.leaves);
      else if (kind === 'birch') birch(fx, gF + 1, fz, autumn(x, z) ? M.autumn : M.leaves);
      else pine(fx, gF + 1, fz, surf === M.snow);
    }
  /* As árvores recebem a base em voxels finos; as medidas são em unidades de 0,5 m vezes SC. */
  function blob(cx, cy, cz, rx, ry, rz, leaf, holes, seed) {
    for (let yy = Math.floor(cy - ry); yy <= cy + ry; yy++)
      for (let zz = Math.floor(cz - rz); zz <= cz + rz; zz++)
        for (let xx = Math.floor(cx - rx); xx <= cx + rx; xx++) {
          const d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 + ((zz - cz) / rz) ** 2;
          if (d > 1) continue;
          if (d > 0.72 && hash3(xx, yy, zz, seed) < holes) continue;
          if (world.get(xx, yy, zz) === AIR) world.setRaw(xx, yy, zz, leaf);
        }
  }
  function oak(x, y, z, leaf) {
    const big = rng() < 0.4;
    const trunk = (rng.int(7, 11) + (big ? 2 : 0)) * SC;
    const t2 = (big ? 2 : 1) * SC;
    for (let k = -2 * SC; k < trunk; k++)
      for (let dx = 0; dx < t2; dx++)
        for (let dz = 0; dz < t2; dz++) {
          // tronco grosso arredondado (sem os cantos), mais largo no pé
          const corner = t2 >= 4 && (dx === 0 || dx === t2 - 1) && (dz === 0 || dz === t2 - 1);
          if (corner && k > SC) continue;
          world.setRaw(x + dx, y + k, z + dz, M.log);
        }
    if (SC > 1)
      for (const [dx, dz] of [
        [-1, 0],
        [t2, 0],
        [0, -1],
        [0, t2]
      ])
        for (let k = -1; k < SC; k++) world.setRaw(x + dx + (dz ? Math.floor(t2 / 2) : 0), y + k, z + dz + (dx ? Math.floor(t2 / 2) : 0), M.log);
    const rx = (big ? rng.range(4.5, 6) : rng.range(3.2, 4.5)) * SC,
      ry = rx * rng.range(0.7, 0.9);
    const cy = y + trunk - SC + ry * 0.35,
      cx = x + t2 / 2 - 0.5,
      cz = z + t2 / 2 - 0.5;
    blob(cx, cy, cz, rx, ry, rx, leaf, 0.35, spec.seed);
    if (SC > 1)
      // copa em tufos: bolas menores em volta da principal (sem tirar números do rng: o mapa não muda)
      for (let k = 0; k < 4; k++) {
        const a = hash3(x, k, z, spec.seed + 3) * 6.283,
          rr = rx * (0.45 + hash3(x, k, z, spec.seed + 4) * 0.2);
        blob(cx + Math.cos(a) * rx * 0.7, cy - ry * 0.15 + hash3(z, k, x, spec.seed) * ry * 0.4, cz + Math.sin(a) * rx * 0.7, rr, rr * 0.75, rr, leaf, 0.4, spec.seed + k);
      }
    // galhos
    for (let b = 0; b < 3; b++) {
      const a = rng() * 6.283;
      for (let k = 1; k < rx - 0.5 * SC; k++) world.setRaw(Math.round(cx + Math.cos(a) * k), Math.round(y + trunk - 3 * SC + k * 0.6), Math.round(cz + Math.sin(a) * k), M.log);
    }
  }
  function birch(x, y, z, leaf) {
    const trunk = rng.int(9, 13) * SC;
    for (let k = -2 * SC; k < trunk; k++) world.setRaw(x, y + k, z, M.birch);
    const rx = rng.range(2.6, 3.4) * SC,
      ry = rx * 1.3,
      cy = y + trunk - SC;
    blob(x, cy, z, rx, ry, rx, leaf, 0.35, spec.seed + 1);
    if (SC > 1)
      // galhinhos finos saindo do tronco
      for (let k = 0; k < 5; k++) {
        const a = hash3(x, k, z, spec.seed + 7) * 6.283,
          h = y + trunk * (0.45 + 0.1 * k);
        for (let j = 1; j <= 3; j++) world.setRaw(Math.round(x + Math.cos(a) * j), Math.round(h + j * 0.7), Math.round(z + Math.sin(a) * j), M.birch);
      }
  }
  function pine(x, y, z, snowy) {
    const trunk = rng.int(13, 20) * SC;
    const tw = SC > 1 ? 2 : 1;
    for (let k = -2 * SC; k < trunk; k++) for (let a = 0; a < tw; a++) for (let c = 0; c < tw; c++) world.setRaw(x + a, y + k, z + c, M.log);
    const r0 = rng.range(3.4, 4.6);
    const cx = x + (tw - 1) / 2,
      cz = z + (tw - 1) / 2;
    const tier = 3 * SC;
    for (let k = 3 * SC; k <= trunk + SC; k++) {
      const t = (k - 3 * SC) / (trunk - 2 * SC);
      // em camadas: cada uma mais larga embaixo (a "saia" do pinheiro)
      const f = SC > 1 ? 1 - 0.4 * ((k - 3 * SC) % tier) / tier : Math.floor(k / SC) % 3 === 0 ? 0.75 : 1;
      const r = (r0 * (1 - t) * f + 0.6) * SC;
      const r2 = r * r;
      for (let dz = -Math.ceil(r); dz <= r; dz++)
        for (let dx = -Math.ceil(r); dx <= r; dx++) {
          const xx = Math.round(cx + dx),
            zz = Math.round(cz + dz);
          const d2 = (xx - cx) ** 2 + (zz - cz) ** 2;
          if (d2 > r2) continue;
          if (world.get(xx, y + k, zz) !== AIR) continue;
          const edge = d2 > (r - 1.2 * SC) ** 2;
          const snowTop = SC > 1 ? (k - 3 * SC) % tier >= tier - 2 : k % 3 === 1;
          world.setRaw(xx, y + k, zz, snowy && snowTop && edge ? M.snow : M.pine);
        }
    }
    for (let k = 1; k <= SC; k++) world.setRaw(x, y + trunk + SC + k, z, M.pine);
  }
  function bush(x, y, z) {
    const r = rng.range(1.2, 2) * SC;
    const R = Math.ceil(r);
    for (let dy = 0; dy <= 2 * SC - 1; dy++)
      for (let dz = -R; dz <= R; dz++)
        for (let dx = -R; dx <= R; dx++) {
          const yy = dy / SC;
          if ((dx * dx + dz * dz) / (SC * SC) + yy * yy * 2 > (r / SC) ** 2 * (SC > 1 ? 0.85 + hash3(x + dx, y + dy, z + dz, spec.seed) * 0.3 : 1)) continue;
          if (world.get(x + dx, y + dy, z + dz) === AIR && world.solid(x + dx, y + dy - 1, z + dz)) world.setRaw(x + dx, y + dy, z + dz, M.bush);
          // arbusto em cima de outro arbusto (dois voxels finos de altura)
          else if (dy > 0 && world.get(x + dx, y + dy - 1, z + dz) === M.bush && world.get(x + dx, y + dy, z + dz) === AIR) world.setRaw(x + dx, y + dy, z + dz, M.bush);
        }
  }
  function boulder(x, y, z) {
    const r = rng.range(1.5, 3.2) * SC,
      m = rng() < 0.5 ? M.stone : M.mossy;
    const R = Math.ceil(r);
    for (let dy = -SC; dy <= r; dy++)
      for (let dz = -R; dz <= R; dz++)
        for (let dx = -R; dx <= R; dx++) {
          // pedra irregular (no voxel fino, a borda ganha calombos)
          const bump = SC > 1 ? 0.8 + hash3((x + dx) >> 1, (y + dy) >> 1, (z + dz) >> 1, spec.seed + 9) * 0.4 : 1;
          if (dx * dx + dz * dz + dy * dy * 1.6 > r * r * bump) continue;
          const top = SC > 1 && dy > r * 0.55 && m === M.stone && hash3(x + dx, y + dy, z + dz, spec.seed) < 0.3;
          world.setRaw(x + dx, y + dy, z + dz, top ? M.mossy : m);
        }
  }
  // capim e flores nos campos abertos (no voxel fino: tufos menores, mais numerosos, de 1 ou 2 de altura)
  for (let z = SC; z < FD - SC; z++)
    for (let x = SC; x < FW - SC; x++) {
      if (occupied[gIdx(x, z)]) continue;
      const g = top[x + FW * z];
      if (world.get(x, g, z) !== M.grass || world.get(x, g + 1, z) !== AIR) continue;
      const meadow = nA(x / SC / 40 + 7, z / SC / 40 - 3) * 0.5 + 0.5;
      const r = hash3(x, 7, z, spec.seed);
      if (r < (0.1 * meadow * meadow + 0.01) / SC) {
        const m = r < (0.012 * meadow) / SC ? M.flowers : M.tallgrass;
        world.setRaw(x, g + 1, z, m);
        if (SC > 1 && m === M.tallgrass && hash3(x, 8, z, spec.seed) < 0.5) world.setRaw(x, g + 2, z, m);
      }
    }

  /* ---------------- pontos de nascer ---------------- */
  const spawns = [];
  for (let tries = 0; spawns.length < 16 && tries < 400; tries++) {
    const x = rng.int(edge + 12, W - edge - 12) * SC,
      z = rng.int(edge + 12, D - edge - 12) * SC;
    const g = world.top(x, z);
    if (g < WY || !SOLID[world.get(x, g, z)] || spawns.some(s => Math.hypot(s.x - x, s.z - z) < 40 * SC)) continue;
    if (world.get(x, g + 1, z) !== AIR && world.get(x, g + 1, z) !== M.tallgrass && world.get(x, g + 1, z) !== M.flowers) continue;
    spawns.push({ x, z, y: g + 1 });
  }

  /* ---------------- tudo em voxels do mundo de verdade ---------------- */
  if (SC !== 1) {
    const K = ['x', 'z', 'cx', 'cz', 'r', 'w', 'd', 'x0', 'x1', 'z0', 'z1', 'y', 'len'];
    const scaleObj = o => {
      for (const k of K) if (typeof o[k] === 'number') o[k] *= SC;
    };
    for (const list of Object.values(places))
      for (const p of list) {
        scaleObj(p);
        if (p.walls && typeof p.walls === 'object') {
          scaleObj(p.walls);
          if (p.walls.gate) p.walls.gate = p.walls.gate.map(v => v * SC);
        }
        if (p.fire) scaleObj(p.fire);
        if (p.pts) p.pts = p.pts.map(([a, b]) => [a * SC, b * SC]);
        for (const b of p.buildings || []) scaleObj(b);
      }
    for (const r of rivers) {
      r.pts = r.pts.map(([a, b]) => [a * SC, b * SC]);
      r.half *= SC;
    }
    for (let i = 0; i < roads.length; i++) roads[i] = roads[i].map(([a, b]) => [a * SC, b * SC]);
  }
  world.compact();
  world.changes.length = 0;
  world.dirty.clear();
  world.originals = new Map(); // daqui em diante, guarda o estado original de cada pedaço que mudar
  // altura natural em qualquer ponto (voxels finos), até fora do mapa (o horizonte usa)
  const rawFine = SC === 1 ? rawHeight : (x, z) => (rawHeight(x / SC, z / SC) + 1) * SC - 1;
  return {
    world,
    info: { spec, S: SC, waterY: WY, top, height, rawHeight: rawFine, rivers, roads, places, spawns, W: FW, H: FH, D: FD, edge: edge * SC, groundY: groundF }
  };
}
