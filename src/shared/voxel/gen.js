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
 */
import { VoxelWorld, CS } from './voxels.js';
import { M, AIR, BEDROCK, SOLID } from './materials.js';
import { makeRng, makeNoise2, hash3, clamp, lerp, smoothstep } from './noise.js';
import * as S from './structures.js';

const BEDROCK_DEPTH = 16; // quanto do chão dá para cavar (8 m)

export function generateWorld(spec) {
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
  for (const t of spec.towns || []) addPlace(places.towns, 'town', t.at[0], t.at[1], t.r ?? 58, { name: t.name, walls: t.walls !== false });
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
  const world = new VoxelWorld(W, H, D);
  const top = new Int16Array(W * D);
  for (let i = 0; i < W * D; i++) top[i] = clamp(Math.round(height[i]), 2, H - 20);
  const slopeAt = (x, z) => {
    const h = top[x + W * z];
    let s = 0;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ]) {
      const xx = clamp(x + dx, 0, W - 1),
        zz = clamp(z + dz, 0, D - 1);
      s = Math.max(s, Math.abs(top[xx + W * zz] - h));
    }
    return s;
  };
  // pedaços inteiros abaixo da rocha-mãe não ocupam memória
  const firstY = new Int16Array(world.ncx * world.ncz);
  for (let cz = 0; cz < world.ncz; cz++)
    for (let cx = 0; cx < world.ncx; cx++) {
      let minBed = Infinity;
      for (let z = cz * CS; z < Math.min(D, cz * CS + CS); z++) for (let x = cx * CS; x < Math.min(W, cx * CS + CS); x++) minBed = Math.min(minBed, top[x + W * z] - BEDROCK_DEPTH);
      let first = 0;
      for (let cy = 0; cy < world.ncy; cy++)
        if ((cy + 1) * CS <= minBed) {
          world.fill[world.chunkIndex(cx, cy, cz)] = BEDROCK;
          first = cy + 1;
        }
      firstY[cx + world.ncx * cz] = first * CS;
    }
  const snowLine = spec.snow ?? 999;
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      const i = x + W * z,
        t = top[i],
        bed = t - BEDROCK_DEPTH;
      const slope = slopeAt(x, z);
      const n = hash3(x, 0, z, spec.seed);
      let surf = M.grass,
        sub = M.dirt;
      if (t < waterY) {
        surf = n < 0.4 ? M.gravel : n < 0.75 ? M.sand : M.dirt;
        sub = M.dirt;
      } else if (t <= waterY + 1 && riverDist[i] < 2.5) surf = sub = M.sand;
      else if (t <= waterY + 1) surf = M.sand;
      if (t > snowLine + nA(x / 30, z / 30) * 6) {
        surf = slope > 3 ? M.stone : M.snow;
        sub = M.stone;
      } else if (slope >= 3 || (t > snowLine - 18 && slope >= 2)) {
        surf = n < 0.5 ? M.stone : M.darkstone;
        sub = M.stone;
      }
      if (roadMask[i] && t >= waterY) surf = n < 0.15 ? M.gravel : M.path;
      const cx = x >> 5,
        cz = z >> 5;
      for (let y = firstY[cx + world.ncx * cz]; y <= Math.max(t, waterY); y++) {
        let m;
        if (y < bed) m = BEDROCK;
        else if (y > t) m = M.water;
        else if (y === t) m = surf;
        else if (y > t - 4) m = sub;
        else m = M.stone;
        world.setRaw(x, y, z, m);
      }
    }
  const groundY = (x, z) => top[clamp(x, 0, W - 1) + W * clamp(z, 0, D - 1)];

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
        if (top[x + W * z] < waterY) return false;
      }
    return true;
  };
  /** Põe uma construção w × d (antes de girar) com o canto em (x, z), virada para `rot`. */
  const place = (fn, x, z, w, d, rot, opts = {}) => {
    const sw = rot & 1 ? d : w,
      sd = rot & 1 ? w : d;
    if (!opts.force && !plotFree(x, z, x + sw - 1, z + sd - 1)) return null;
    let y = -Infinity;
    for (let zz = z; zz < z + sd; zz++) for (let xx = x; xx < x + sw; xx++) y = Math.max(y, groundY(xx, zz));
    y += 1;
    // limpa o espaço (plantas, terreno que sobra) e encosta a fundação
    for (let zz = z - 1; zz <= z + sd; zz++)
      for (let xx = x - 1; xx <= x + sw; xx++) for (let yy = y; yy < y + (opts.clear ?? 40); yy++) if (world.get(xx, yy, zz) !== AIR && yy >= y) world.setRaw(xx, yy, zz, AIR);
    const b = new S.Builder(world, x, y, z, w, d, rot);
    fn(b, rng);
    markPlot(x, z, x + sw - 1, z + sd - 1);
    return { x, z, y, w: sw, d: sd, cx: x + sw / 2, cz: z + sd / 2 };
  };
  /** Rotação para a frente da casa olhar para (tx, tz). */
  const facing = (x, z, tx, tz) => {
    const dx = tx - x,
      dz = tz - z;
    if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 1 : 3;
    return dz > 0 ? 2 : 0;
  };

  for (const v of places.villages) {
    v.buildings = [];
    const well = place(S.well, v.x - 2, v.z - 2, 5, 5, 0);
    if (well) v.buildings.push({ kind: 'well', ...well });
    let placed = 0;
    for (let tries = 0; placed < v.houses && tries < 220; tries++) {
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
        const got = place(S.windmill, x, z, 11, 11, 0);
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
        for (let z = z0; z <= z0 + fd && ok; z++) for (let x = x0; x <= x0 + fw; x++) if (Math.abs(groundY(x, z) - groundY(x0, z0)) > 3 || slopeAt(x, z) > 1) ok = false;
        if (!ok) continue;
        for (let z = z0 + 1; z < z0 + fd; z++)
          for (let x = x0 + 1; x < x0 + fw; x++) {
            const g = groundY(x, z);
            if (world.get(x, g, z) !== M.grass) continue;
            if ((z - z0) % 4 === 0) world.setRaw(x, g, z, M.dirt);
            else world.setRaw(x, g + 1, z, M.crop);
          }
        S.fence(world, x0, z0, x0 + fw, z0, groundY);
        S.fence(world, x0, z0 + fd, x0 + fw, z0 + fd, groundY);
        S.fence(world, x0, z0, x0, z0 + fd, groundY);
        S.fence(world, x0 + fw, z0, x0 + fw, z0 + fd, groundY);
        markPlot(x0, z0, x0 + fw, z0 + fd);
        places.fields.push({ x: x0 + fw / 2, z: z0 + fd / 2, w: fw, d: fd });
      }
    }
  }

  for (const t of places.towns) {
    t.buildings = [];
    const R = t.r;
    // praça com poço e barracas
    const well = place(S.well, t.x - 2, t.z - 2, 5, 5, 0, { force: true });
    if (well) t.buildings.push({ kind: 'well', ...well });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const got = place(S.stall, Math.round(t.x + Math.cos(a) * 11 - 3), Math.round(t.z + Math.sin(a) * 11 - 2), 6, 4, facing(t.x + Math.cos(a) * 11, t.z + Math.sin(a) * 11, t.x, t.z));
      if (got) t.buildings.push({ kind: 'stall', ...got });
    }
    // igreja
    for (let tries = 0; tries < 30; tries++) {
      const a = rng() * Math.PI * 2;
      const x = Math.round(t.x + Math.cos(a) * 26 - 8),
        z = Math.round(t.z + Math.sin(a) * 26 - 16);
      const got = place(S.church, x, z, 16, 32, facing(x + 8, z + 16, t.x, t.z), { clear: 50 });
      if (got) {
        t.buildings.push({ kind: 'church', ...got });
        break;
      }
    }
    // sobrados em anéis
    let n = 0;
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
        const got = place(big ? S.tavern : S.townhouse, x, z, w, d, facing(x + w / 2, z + d / 2, t.x, t.z));
        if (got) {
          n++;
          t.buildings.push({ kind: big ? 'tavern' : 'townhouse', ...got });
        }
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
        S.wallSegment(world, p0x, p0z, q0x, q0z, y, h);
        const [p1x, p1z] = at(g1),
          [q1x, q1z] = at(len);
        S.wallSegment(world, p1x, p1z, q1x, q1z, y, h);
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
        place((b, r) => S.wallTower(b, 20), cx - 4, cz - 4, 10, 10, 0, { force: true });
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
    S.wallSegment(world, c.x - R, c.z - R, c.x + R, c.z - R, y, 14, M.castle);
    S.wallSegment(world, c.x - R, c.z + R, c.x - 4, c.z + R, y, 14, M.castle);
    S.wallSegment(world, c.x + 4, c.z + R, c.x + R, c.z + R, y, 14, M.castle);
    S.wallSegment(world, c.x - R, c.z - R, c.x - R, c.z + R, y, 14, M.castle);
    S.wallSegment(world, c.x + R, c.z - R, c.x + R, c.z + R, y, 14, M.castle);
    for (const [cx, cz] of [
      [c.x - R, c.z - R],
      [c.x + R, c.z - R],
      [c.x - R, c.z + R],
      [c.x + R, c.z + R]
    ])
    {
      const tw = place((b, r) => S.wallTower(b, 22, M.castle), cx - 4, cz - 4, 10, 10, 0, { force: true });
      if (tw) c.buildings.push({ kind: 'tower', ...tw });
    }
    // portão de madeira no vão da muralha (é nele que o aríete bate)
    for (let x = c.x - 4; x <= c.x + 4; x++)
      for (let zz = c.z + R; zz <= c.z + R + 1; zz++) {
        const g = groundY(x, zz);
        for (let k = g + 1; k <= y + 9; k++) world.setRaw(x, k, zz, k === y + 9 ? M.iron : M.darkwood);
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
    sides.forEach((s, i) => S.palisade(world, ...s, groundY, i === gapAt ? [R - 3, R + 3] : null));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const got = place(S.tent, Math.round(c.x + Math.cos(a) * (R - 8) - 3), Math.round(c.z + Math.sin(a) * (R - 8) - 4), 7, 8, facing(c.x + Math.cos(a) * (R - 8), c.z + Math.sin(a) * (R - 8), c.x, c.z));
      if (got) c.buildings.push({ kind: 'tent', ...got });
    }
    const tw = place(S.watchtower, c.x + R - 9, c.z - R + 3, 6, 6, 0, { force: true });
    if (tw) c.buildings.push({ kind: 'watchtower', ...tw });
    // fogueira
    const g = groundY(c.x, c.z);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) world.setRaw(c.x + dx, g + 1, c.z + dz, M.cobble);
    world.setRaw(c.x, g + 1, c.z, M.char);
    c.fire = { x: c.x, y: g + 2, z: c.z };
    for (let i = 0; i < 6; i++) {
      const x = c.x + rng.int(-R + 3, R - 3),
        z = c.z + rng.int(-R + 3, R - 3);
      const gy = groundY(x, z) + 1;
      world.setRaw(x, gy, z, rng() < 0.5 ? M.hay : M.planks);
      if (rng() < 0.5) world.setRaw(x, gy + 1, z, M.planks);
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
    const g = Math.round(b.y);
    for (let dz = -b.r; dz <= b.r; dz++)
      for (let dx = -b.r; dx <= b.r; dx++) {
        const d = Math.hypot(dx, dz);
        const x = b.x + dx,
          z = b.z + dz;
        for (let y = g + 1; y < g + 12; y++) if (world.get(x, y, z) !== AIR) world.setRaw(x, y, z, AIR);
        if (d > b.r) continue;
        // spec.plainBases: só a clareira plana, com grama (o jogo põe o que quiser em cima)
        if (spec.plainBases) world.setRaw(x, g, z, M.grass);
        else world.setRaw(x, g, z, d > b.r - 1.2 || (d < 3.2 && d > 2.2) ? M.conjured : M.cobble);
      }
    if (!spec.plainBases) {
      for (let y = g + 1; y <= g + 2; y++) world.setRaw(b.x, y, b.z, M.conjured);
      world.setRaw(b.x, g + 3, b.z, M.gold);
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
        world.setRaw(x, y, z, M.planks);
        for (let k = 1; k < 4; k++) if (world.get(x, y + k, z) !== AIR) world.setRaw(x, y + k, z, AIR);
        if (Math.abs(o) === 2) world.setRaw(x, y + 1, z, Math.round(i) % 3 === 0 ? M.log : M.planks);
      }
      if (Math.round(i * 2) % 12 === 0)
        for (const o of [-2, 2]) {
          const x = Math.round(cx - uz * o),
            z = Math.round(cz + ux * o);
          for (let yy = y - 1; yy > y - 12 && !world.solid(x, yy, z); yy--) world.setRaw(x, yy, z, M.log);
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
      const surf = world.get(x, g, z);
      if (surf !== M.grass && surf !== M.snow && surf !== M.dirt) continue;
      const dens = forest(x, z) * 0.9 + 0.04;
      const roll = hash3(gx, 3, gz, spec.seed);
      if (roll > dens) {
        if (roll < dens + 0.06 && treeFree(x, z, 1)) bush(x, g + 1, z);
        else if (roll > 0.985 && treeFree(x, z, 2)) boulder(x, g, z);
        continue;
      }
      if (slopeAt(x, z) > 2 || g <= waterY + 1) continue;
      if (!treeFree(x, z, 2)) continue;
      const alt = g - waterY;
      const kind = alt > 40 || surf === M.snow ? 'pine' : roll < dens * 0.22 ? 'birch' : roll < dens * 0.45 ? 'pine' : 'oak';
      if (kind === 'oak') oak(x, g + 1, z, autumn(x, z) ? M.autumn : M.leaves);
      else if (kind === 'birch') birch(x, g + 1, z, autumn(x, z) ? M.autumn : M.leaves);
      else pine(x, g + 1, z, surf === M.snow);
    }
  function oak(x, y, z, leaf) {
    const big = rng() < 0.4;
    const trunk = rng.int(7, 11) + (big ? 2 : 0);
    const t2 = big ? 2 : 1;
    for (let k = -2; k < trunk; k++) for (let dx = 0; dx < t2; dx++) for (let dz = 0; dz < t2; dz++) world.setRaw(x + dx, y + k, z + dz, M.log);
    const rx = big ? rng.range(4.5, 6) : rng.range(3.2, 4.5),
      ry = rx * rng.range(0.7, 0.9);
    const cy = y + trunk - 1 + ry * 0.35,
      cx = x + t2 / 2 - 0.5,
      cz = z + t2 / 2 - 0.5;
    for (let yy = Math.floor(cy - ry); yy <= cy + ry; yy++)
      for (let zz = Math.floor(cz - rx); zz <= cz + rx; zz++)
        for (let xx = Math.floor(cx - rx); xx <= cx + rx; xx++) {
          const d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 + ((zz - cz) / rx) ** 2;
          if (d > 1) continue;
          if (d > 0.72 && hash3(xx, yy, zz, spec.seed) < 0.35) continue;
          if (world.get(xx, yy, zz) === AIR) world.setRaw(xx, yy, zz, leaf);
        }
    // galhos
    for (let b = 0; b < 3; b++) {
      const a = rng() * 6.283;
      for (let k = 1; k < rx - 0.5; k++) world.setRaw(Math.round(cx + Math.cos(a) * k), Math.round(y + trunk - 3 + k * 0.6), Math.round(cz + Math.sin(a) * k), M.log);
    }
  }
  function birch(x, y, z, leaf) {
    const trunk = rng.int(9, 13);
    for (let k = -2; k < trunk; k++) world.setRaw(x, y + k, z, M.birch);
    const rx = rng.range(2.6, 3.4),
      ry = rx * 1.3,
      cy = y + trunk - 1;
    for (let yy = Math.floor(cy - ry); yy <= cy + ry; yy++)
      for (let zz = Math.floor(z - rx); zz <= z + rx; zz++)
        for (let xx = Math.floor(x - rx); xx <= x + rx; xx++) {
          const d = ((xx - x) / rx) ** 2 + ((yy - cy) / ry) ** 2 + ((zz - z) / rx) ** 2;
          if (d > 1 || (d > 0.7 && hash3(xx, yy, zz, spec.seed + 1) < 0.35)) continue;
          if (world.get(xx, yy, zz) === AIR) world.setRaw(xx, yy, zz, leaf);
        }
  }
  function pine(x, y, z, snowy) {
    const trunk = rng.int(13, 20);
    for (let k = -2; k < trunk; k++) world.setRaw(x, y + k, z, M.log);
    const r0 = rng.range(3.4, 4.6);
    for (let k = 3; k <= trunk + 1; k++) {
      const t = (k - 3) / (trunk - 2);
      const r = r0 * (1 - t) * (k % 3 === 0 ? 0.75 : 1) + 0.6;
      for (let dz = -Math.ceil(r); dz <= r; dz++)
        for (let dx = -Math.ceil(r); dx <= r; dx++) {
          if (dx * dx + dz * dz > r * r) continue;
          if (world.get(x + dx, y + k, z + dz) === AIR) world.setRaw(x + dx, y + k, z + dz, snowy && k % 3 === 1 && dx * dx + dz * dz > (r - 1.2) ** 2 ? M.snow : M.pine);
        }
    }
    world.setRaw(x, y + trunk + 2, z, M.pine);
  }
  function bush(x, y, z) {
    const r = rng.range(1.2, 2);
    for (let dy = 0; dy <= 1; dy++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) if (dx * dx + dz * dz + dy * dy * 2 <= r * r && world.get(x + dx, y + dy, z + dz) === AIR && world.solid(x + dx, y - 1, z + dz)) world.setRaw(x + dx, y + dy, z + dz, M.bush);
  }
  function boulder(x, y, z) {
    const r = rng.range(1.5, 3.2),
      m = rng() < 0.5 ? M.stone : M.mossy;
    for (let dy = -1; dy <= r; dy++)
      for (let dz = -Math.ceil(r); dz <= r; dz++)
        for (let dx = -Math.ceil(r); dx <= r; dx++) if (dx * dx + dz * dz + dy * dy * 1.6 <= r * r) world.setRaw(x + dx, y + dy, z + dz, m);
  }
  // capim e flores nos campos abertos
  for (let z = 1; z < D - 1; z++)
    for (let x = 1; x < W - 1; x++) {
      const i = x + W * z;
      if (occupied[i]) continue;
      const g = top[i];
      if (world.get(x, g, z) !== M.grass || world.get(x, g + 1, z) !== AIR) continue;
      const meadow = nA(x / 40 + 7, z / 40 - 3) * 0.5 + 0.5;
      const r = hash3(x, 7, z, spec.seed);
      if (r < 0.1 * meadow * meadow + 0.01) world.setRaw(x, g + 1, z, r < 0.012 * meadow ? M.flowers : M.tallgrass);
    }

  /* ---------------- pontos de nascer ---------------- */
  const spawns = [];
  for (let tries = 0; spawns.length < 16 && tries < 400; tries++) {
    const x = rng.int(edge + 12, W - edge - 12),
      z = rng.int(edge + 12, D - edge - 12);
    const g = world.top(x, z);
    if (g < waterY || !SOLID[world.get(x, g, z)] || spawns.some(s => Math.hypot(s.x - x, s.z - z) < 40)) continue;
    if (world.get(x, g + 1, z) !== AIR && world.get(x, g + 1, z) !== M.tallgrass && world.get(x, g + 1, z) !== M.flowers) continue;
    spawns.push({ x, z, y: g + 1 });
  }

  world.changes.length = 0;
  world.dirty.clear();
  world.originals = new Map(); // daqui em diante, guarda o estado original de cada pedaço que mudar
  return {
    world,
    info: { spec, waterY, top, height, rawHeight, rivers, roads, places, spawns, W, H, D, edge, groundY }
  };
}
