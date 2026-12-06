/**
 * O terreno numa grelha global de 4 m:
 * 1. Relevo: o Copernicus é um modelo de superfície (pega telhados e copas). Um filtro de mínimo (±1 pixel,
 *    ~30 m) seguido de desfoque tira a maior parte dos prédios e deixa o chão; depois, interpolação bilinear.
 * 2. Água: o que está dentro dos polígonos de água desce para o leito (abaixo da cota zero) e o resto fica
 *    acima de 0,8 m; o plano de água na cota zero faz o resto (cais com parede de verdade).
 * 3. Ruas: cada via em terra (sem ponte, sem túnel) ganha um perfil de altura suavizado ao longo dela e o
 *    terreno embaixo é aplainado nesse perfil, com uma rampa de 6 m dos lados. Pontes e túneis não mexem
 *    no terreno.
 */
import { unproject, TERRAIN_STEP, CHUNK, WATER_LEVEL } from '../../src/cidade/data/geo.ts';
import { city } from './city.ts';
import { GROUND, ROAD } from '../../src/cidade/data/format.ts';
import type { Dem } from './fetch.ts';
import type { Area, Road, Ring, P2 } from './osm.ts';
import { ringArea } from './osm.ts';

export const BED = -5; // leito do rio (m)
const LAND_MIN = 0.8;

export interface Terrain {
  x0: number;
  z0: number;
  nx: number;
  nz: number;
  step: number;
  h: Float32Array;
  ground: Uint8Array;
  /** Um byte por célula (nx-1)×(nz-1): 1 = buraco (boca de túnel). */
  holes: Uint8Array;
  /** Altura bilinear em (x, z) metros. */
  at(x: number, z: number): number;
}

/**
 * Tira os prédios do DSM pelos contornos: os pixels (30 m) com mais de 30% de área construída saem e são
 * preenchidos a partir do chão à volta (ruas, praia, mata). A abertura de 3 × 3 só tira o que tem menos de ~60 m;
 * os quarteirões inteiros de prédios de Copacabana, do Centro ou da Tijuca ficavam como lombas de 20 a 35 m.
 */
function withoutBuildings(dem: Dem, built: Ring[]): Float32Array {
  const { width: W, height: H, data } = dem;
  const out = Float32Array.from(data);
  if (!built.length) return out;
  const cover = new Float32Array(W * H);
  const midLat = dem.north - (H * dem.dLat) / 2;
  const pxArea = dem.dLon * 111320 * Math.cos((midLat * Math.PI) / 180) * dem.dLat * 110540;
  for (const ring of built) {
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const [x, z] of ring) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    const area = Math.abs(ringArea(ring));
    if (area < 20) continue;
    const [lonA, latA] = unproject(x0, z0),
      [lonB, latB] = unproject(x1, z1);
    const fx0 = (Math.min(lonA, lonB) - dem.west) / dem.dLon,
      fx1 = (Math.max(lonA, lonB) - dem.west) / dem.dLon,
      fy0 = (dem.north - Math.max(latA, latB)) / dem.dLat,
      fy1 = (dem.north - Math.min(latA, latB)) / dem.dLat;
    // a área repartida pelos pixels que a caixa do prédio toca (na proporção da sobreposição)
    const bw = Math.max(fx1 - fx0, 1e-6),
      bh = Math.max(fy1 - fy0, 1e-6);
    for (let y = Math.max(0, Math.floor(fy0)); y <= Math.min(H - 1, Math.floor(fy1)); y++)
      for (let x = Math.max(0, Math.floor(fx0)); x <= Math.min(W - 1, Math.floor(fx1)); x++) {
        const ox = Math.min(fx1, x + 1) - Math.max(fx0, x),
          oy = Math.min(fy1, y + 1) - Math.max(fy0, y);
        if (ox > 0 && oy > 0) cover[x + W * y] += (area * (ox / bw) * (oy / bh)) / pxArea;
      }
  }
  const hole = new Uint8Array(W * H);
  let n = 0;
  for (let k = 0; k < W * H; k++) if (cover[k] > 0.3) (hole[k] = 1), n++;
  if (!n) return out;
  // primeiro, de fora para dentro: cada pixel tirado fica com a média dos vizinhos já conhecidos
  let front: number[] = [];
  for (let k = 0; k < W * H; k++) if (hole[k]) front.push(k);
  const known = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) known[k] = hole[k] ? 0 : 1;
  for (let round = 0; front.length && round < 400; round++) {
    const next: number[] = [],
      done: [number, number][] = [];
    for (const k of front) {
      const x = k % W,
        y = (k - x) / W;
      let s = 0,
        c = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const xx = x + dx,
          yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const q = xx + W * yy;
        if (known[q]) (s += out[q]), c++;
      }
      if (c) done.push([k, s / c]);
      else next.push(k);
    }
    for (const [k, v] of done) {
      out[k] = v;
      known[k] = 1;
    }
    front = next;
  }
  // depois, alisa por dentro (o chão por baixo do casario não tem os degraus do preenchimento)
  const idx: number[] = [];
  for (let k = 0; k < W * H; k++) if (hole[k]) idx.push(k);
  for (let it = 0; it < 80; it++)
    for (const k of idx) {
      const x = k % W,
        y = (k - x) / W;
      out[k] = (out[Math.max(0, x - 1) + W * y] + out[Math.min(W - 1, x + 1) + W * y] + out[x + W * Math.max(0, y - 1)] + out[x + W * Math.min(H - 1, y + 1)]) / 4;
    }
  // nas planícies (o preenchimento com menos de 10% de inclinação), o chão debaixo dos quarteirões não sobe mais de
  // 1% a partir do chão conhecido mais perto: entre a praia e o morro, a média fazia uma rampa (Copacabana subia
  // da areia a 13 m em 400 m, e é plana); nas encostas (as favelas nos morros) fica o preenchimento
  {
    const pxM = Math.sqrt(pxArea);
    const env = new Float32Array(W * H);
    // só chão firme (o mar, a 0 m, puxava a beira-mar para baixo da água)
    for (let k = 0; k < W * H; k++) env[k] = hole[k] || data[k] < 0.8 ? Infinity : data[k];
    const c1 = 0.01 * pxM,
      c2 = c1 * Math.SQRT2;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const k = x + W * y;
        let v = env[k];
        if (x > 0) v = Math.min(v, env[k - 1] + c1);
        if (y > 0) {
          v = Math.min(v, env[k - W] + c1);
          if (x > 0) v = Math.min(v, env[k - W - 1] + c2);
          if (x < W - 1) v = Math.min(v, env[k - W + 1] + c2);
        }
        env[k] = v;
      }
    for (let y = H - 1; y >= 0; y--)
      for (let x = W - 1; x >= 0; x--) {
        const k = x + W * y;
        let v = env[k];
        if (x < W - 1) v = Math.min(v, env[k + 1] + c1);
        if (y < H - 1) {
          v = Math.min(v, env[k + W] + c1);
          if (x < W - 1) v = Math.min(v, env[k + W + 1] + c2);
          if (x > 0) v = Math.min(v, env[k + W - 1] + c2);
        }
        env[k] = v;
      }
    const at = (x: number, y: number) => out[Math.min(W - 1, Math.max(0, x)) + W * Math.min(H - 1, Math.max(0, y))];
    const low: [number, number][] = [];
    for (const k of idx) {
      const x = k % W,
        y = (k - x) / W;
      const slope = Math.hypot(at(x + 2, y) - at(x - 2, y), at(x, y + 2) - at(x, y - 2)) / (4 * pxM);
      if (slope < 0.1 && env[k] < out[k]) low.push([k, env[k]]);
    }
    for (const [k, v] of low) out[k] = v;
  }
  // nunca acima do DSM (que tem os prédios por cima do chão)
  for (const k of idx) out[k] = Math.min(out[k], data[k]);
  console.log(`  prédios tirados do relevo: ${n} pixels de 30 m (${((n * pxArea) / 1e6).toFixed(1)} km²)`);
  return out;
}

/** Abertura morfológica (mínimo e depois máximo, 3×3) e desfoque no raster do relevo: tira prédios e árvores
 * do DSM sem baixar o topo das escarpas, que a abertura devolve ao sítio. */
function demToGround(dem: Dem, built: Ring[] = []): Float32Array {
  const { width: W, height: H } = dem;
  // o Lidar já é o chão: só o desfoque (σ ≈ 1 pixel) para tirar os degraus de 2 m
  const data = dem.bare ? Float32Array.from(dem.data) : withoutBuildings(dem, built);
  const pass = (src: Float32Array, pick: (a: number, b: number) => number, init: number) => {
    const dst = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let m = init;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) m = pick(m, src[Math.min(W - 1, Math.max(0, x + dx)) + W * Math.min(H - 1, Math.max(0, y + dy))]);
        dst[x + W * y] = m;
      }
    return dst;
  };
  const min = dem.bare ? data : pass(pass(Float32Array.from(data), Math.min, Infinity), Math.max, -Infinity);
  // desfoque gaussiano separável (σ ≈ 1 pixel)
  const K = [0.06, 0.24, 0.4, 0.24, 0.06];
  const tmp = new Float32Array(W * H),
    out = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let k = -2; k <= 2; k++) s += K[k + 2] * min[Math.min(W - 1, Math.max(0, x + k)) + W * y];
      tmp[x + W * y] = s;
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let k = -2; k <= 2; k++) s += K[k + 2] * tmp[x + W * Math.min(H - 1, Math.max(0, y + k))];
      out[x + W * y] = s;
    }
  return out;
}

/** Preenche as células da grelha dentro de um polígono (com buracos), linha a linha. */
export function rasterPolygon(rings: Ring[], x0: number, z0: number, step: number, nx: number, nz: number, fill: (i: number, j: number) => void): void {
  let zmin = Infinity,
    zmax = -Infinity;
  for (const r of rings) for (const p of r) (zmin = Math.min(zmin, p[1])), (zmax = Math.max(zmax, p[1]));
  const j0 = Math.max(0, Math.ceil((zmin - z0) / step)),
    j1 = Math.min(nz - 1, Math.floor((zmax - z0) / step));
  const xs: number[] = [];
  for (let j = j0; j <= j1; j++) {
    const z = z0 + j * step;
    xs.length = 0;
    for (const r of rings)
      for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
        const [xa, za] = r[a],
          [xb, zb] = r[b];
        if (za > z !== zb > z) xs.push(xa + ((z - za) * (xb - xa)) / (zb - za));
      }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((xs[k] - x0) / step)),
        i1 = Math.min(nx - 1, Math.floor((xs[k + 1] - x0) / step));
      for (let i = i0; i <= i1; i++) fill(i, j);
    }
  }
}

/** Uma via em terra com o perfil de altura já suavizado (o mesmo usado pela malha da rua). */
export interface Profiled {
  road: Road;
  /** Pontos densos (a cada ≤ 4 m) com a altura do perfil. */
  pts: [number, number, number][];
}

/** Distância de (px, pz) ao segmento ab; devolve [distância, t]. */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): [number, number] {
  const vx = bx - ax,
    vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return [Math.hypot(px - ax - vx * t, pz - az - vz * t), t];
}

/** Densifica uma linha: no máximo `max` metros entre pontos. */
export function densify(pts: P2[], max: number): P2[] {
  const out: P2[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1],
      [bx, bz] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / max));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

/**
 * Os cumes que o satélite corta: o radar não vê bem os morros a pique (o Pão de Açúcar sai com 330 m em vez de
 * 396, o Corcovado com 630 em vez de 710). Onde o OSM dá a altitude do cume e o relevo fica abaixo dela, sobe-se
 * o morro com uma lomba suave até lá.
 */
function liftPeaks(h: Float32Array, nx: number, nz: number, x0: number, z0: number, step: number, peaks: { x: number; z: number; ele: number; name: string }[]): string[] {
  const done: string[] = [];
  for (const p of peaks) {
    const ci = Math.round((p.x - x0) / step),
      cj = Math.round((p.z - z0) / step);
    if (ci < 0 || cj < 0 || ci >= nx || cj >= nz) continue;
    // o mais alto do relevo a menos de 120 m do cume (o radar também o desloca um pouco)
    const r0 = Math.ceil(120 / step);
    let top = -Infinity;
    for (let j = Math.max(0, cj - r0); j <= Math.min(nz - 1, cj + r0); j++)
      for (let i = Math.max(0, ci - r0); i <= Math.min(nx - 1, ci + r0); i++) if (Math.hypot(i - ci, j - cj) <= r0) top = Math.max(top, h[i + nx * j]);
    // o relevo já chega lá perto: nada a fazer; senão, a lomba leva o próprio cume (onde o OSM o põe) à altitude
    if (!(p.ele - top > 8)) continue;
    const d = p.ele - h[ci + nx * cj];
    if (!(d > 8 && d < 300)) continue;
    const R = Math.max(150, Math.min(450, d * 4));
    const rr = Math.ceil(R / step);
    for (let j = Math.max(0, cj - rr); j <= Math.min(nz - 1, cj + rr); j++)
      for (let i = Math.max(0, ci - rr); i <= Math.min(nx - 1, ci + rr); i++) {
        const q = Math.hypot(i - ci, j - cj) * step / R;
        // sem passar da altitude do cume (o cume do radar, deslocado, ficava mais alto que o verdadeiro)
        if (q < 1) h[i + nx * j] = Math.min(h[i + nx * j] + d * (1 - q * q) ** 2, Math.max(h[i + nx * j], p.ele));
      }
    done.push(`${p.name || '?'} +${d.toFixed(0)} m`);
  }
  return done;
}

/**
 * O mar a partir da linha da costa (o OSM não tem o mar em polígonos: só a linha, com a água à direita do
 * sentido): a linha é uma barreira na grelha, as células logo à direita dela são sementes, e o mar enche a
 * partir delas sem a atravessar e só pelo que está baixo (menos de 3 m; uma falha na linha não alaga a cidade).
 */
function seaFromCoast(coast: P2[][], h: Float32Array, nx: number, nz: number, x0: number, z0: number, step: number): Uint8Array {
  const N = nx * nz;
  const sea = new Uint8Array(N);
  if (!coast.length) return sea;
  const barrier = new Uint8Array(N);
  const cell = (x: number, z: number) => {
    const i = Math.round((x - x0) / step),
      j = Math.round((z - z0) / step);
    return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : i + nx * j;
  };
  for (const line of coast)
    for (let s = 0; s + 1 < line.length; s++) {
      const [ax, az] = line[s],
        [bx, bz] = line[s + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (step * 0.4)));
      for (let k = 0; k <= n; k++) {
        const c = cell(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
        if (c >= 0) barrier[c] = 1;
      }
    }
  const queue = new Int32Array(N);
  let qn = 0;
  const LOW = 3;
  for (const line of coast)
    for (let s = 0; s + 1 < line.length; s++) {
      const [ax, az] = line[s],
        [bx, bz] = line[s + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.1) continue;
      // à direita (com x para leste e z para sul): (-dz, dx)
      const rx = -(bz - az) / len,
        rz = (bx - ax) / len;
      const n = Math.max(1, Math.ceil(len / step));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const c = cell(ax + (bx - ax) * t + rx * step * 1.6, az + (bz - az) * t + rz * step * 1.6);
        if (c >= 0 && !barrier[c] && !sea[c] && h[c] < LOW) {
          sea[c] = 1;
          queue[qn++] = c;
        }
      }
    }
  for (let q = 0; q < qn; q++) {
    const c = queue[q];
    const i = c % nx,
      j = (c - i) / nx;
    const visit = (d: number) => {
      if (!barrier[d] && !sea[d] && h[d] < LOW) {
        sea[d] = 1;
        queue[qn++] = d;
      }
    };
    if (i > 0) visit(c - 1);
    if (i < nx - 1) visit(c + 1);
    if (j > 0) visit(c - nx);
    if (j < nz - 1) visit(c + nx);
  }
  // a própria linha: água se tem mar dos dois lados ou de um lado e está baixa
  for (let c = 0; c < N; c++) {
    if (!barrier[c] || h[c] >= 1.5) continue;
    const i = c % nx;
    if ((i > 0 && sea[c - 1]) || (i < nx - 1 && sea[c + 1]) || (c >= nx && sea[c - nx]) || (c + nx < N && sea[c + nx])) sea[c] = 2;
  }
  return sea;
}

export function buildTerrain(dem: Dem, range: { x0: number; z0: number; x1: number; z1: number }, areas: Area[], roads: Road[], peaks: { x: number; z: number; ele: number; name: string }[] = [], coast: P2[][] = [], built: Ring[] = []): { terrain: Terrain; profiled: Profiled[]; anchors: Map<number, number> } {
  const step = TERRAIN_STEP;
  const x0 = range.x0 * CHUNK,
    z0 = range.z0 * CHUNK;
  const nx = (range.x1 - range.x0 + 1) * (CHUNK / step) + 1,
    nz = (range.z1 - range.z0 + 1) * (CHUNK / step) + 1;
  const ground = demToGround(dem, built);
  const h = new Float32Array(nx * nz);
  // 1. relevo
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const [lon, lat] = unproject(x0 + i * step, z0 + j * step);
      const fx = (lon - dem.west) / dem.dLon - 0.5,
        fy = (dem.north - lat) / dem.dLat - 0.5;
      const ix = Math.max(0, Math.min(dem.width - 2, Math.floor(fx))),
        iy = Math.max(0, Math.min(dem.height - 2, Math.floor(fy)));
      const tx = Math.max(0, Math.min(1, fx - ix)),
        ty = Math.max(0, Math.min(1, fy - iy));
      const a = ground[ix + dem.width * iy],
        b = ground[ix + 1 + dem.width * iy],
        c = ground[ix + dem.width * (iy + 1)],
        d = ground[ix + 1 + dem.width * (iy + 1)];
      h[i + nx * j] = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    }
  const lifted = dem.bare ? [] : liftPeaks(h, nx, nz, x0, z0, step, peaks);
  if (lifted.length) console.log(`  cumes corrigidos: ${lifted.join(', ')}`);
  // 2. chão (tipo) e água
  // onde o OSM não diz nada: cidade (pavimento) ou mato, conforme a cidade
  const gnd = new Uint8Array(nx * nz).fill(city().bareGround === 'grass' ? GROUND.grass : GROUND.urban);
  const water = new Uint8Array(nx * nz);
  const PRIORITY: Record<string, number> = { urban: 0, informal: 0, plaza: 0, grass: 1, park: 1, pitch: 1, forest: 2, sand: 3, rock: 4, water: 9 };
  const prio = new Uint8Array(nx * nz);
  const GKIND: Record<string, number> = { urban: GROUND.urban, informal: GROUND.urban, plaza: GROUND.urban, grass: GROUND.grass, park: GROUND.grass, pitch: GROUND.grass, forest: GROUND.forest, sand: GROUND.sand, rock: GROUND.rock, water: GROUND.water };
  for (const a of areas) {
    const p = PRIORITY[a.kind];
    rasterPolygon([a.outer, ...a.holes], x0, z0, step, nx, nz, (i, j) => {
      const k = i + nx * j;
      if (a.kind === 'water') water[k] = 1;
      if (p >= prio[k]) {
        prio[k] = p;
        gnd[k] = GKIND[a.kind];
      }
    });
  }
  // o mar, da linha da costa
  {
    const sea = seaFromCoast(coast, h, nx, nz, x0, z0, step);
    let n = 0;
    for (let k = 0; k < nx * nz; k++)
      if (sea[k] && !water[k]) {
        water[k] = 1;
        gnd[k] = GROUND.water;
        n++;
      }
    if (n) console.log(`  mar pela linha da costa: ${((n * step * step) / 1e6).toFixed(1)} km²`);
  }
  // distância (em células) até a margem, para o leito descer aos poucos
  const shore = new Float32Array(nx * nz).fill(0);
  {
    const INF = 1e9;
    const d = new Float32Array(nx * nz);
    for (let k = 0; k < nx * nz; k++) d[k] = water[k] ? INF : 0;
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const k = i + nx * j;
        if (!d[k]) continue;
        if (i > 0) d[k] = Math.min(d[k], d[k - 1] + 1);
        if (j > 0) d[k] = Math.min(d[k], d[k - nx] + 1);
      }
    for (let j = nz - 1; j >= 0; j--)
      for (let i = nx - 1; i >= 0; i--) {
        const k = i + nx * j;
        if (!d[k]) continue;
        if (i < nx - 1) d[k] = Math.min(d[k], d[k + 1] + 1);
        if (j < nz - 1) d[k] = Math.min(d[k], d[k + nx] + 1);
      }
    shore.set(d);
  }
  for (let k = 0; k < nx * nz; k++) {
    if (water[k]) h[k] = Math.min(WATER_LEVEL - 1.2 - Math.min(1, shore[k] / 6) * (WATER_LEVEL - BED - 1.2), h[k]);
    else h[k] = Math.max(h[k], LAND_MIN);
  }
  const at = (x: number, z: number): number => {
    const fx = (x - x0) / step,
      fz = (z - z0) / step;
    const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))),
      j = Math.max(0, Math.min(nz - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - i)),
      tz = Math.max(0, Math.min(1, fz - j));
    const k = i + nx * j;
    return (h[k] * (1 - tx) + h[k + 1] * tx) * (1 - tz) + (h[k + nx] * (1 - tx) + h[k + nx + 1] * tx) * tz;
  };
  // 2b. pontas das pontes sobre a água: o relevo de 30 m arredonda a beira das escarpas, então a ponta do
  // tabuleiro vai à altura do chão logo adiante dela (no prolongamento da ponte), e as vias que chegam ali
  // sobem ou descem até ela
  const anchors = new Map<number, number>();
  {
    const br = roads.filter(r => r.bridge && !r.tunnel);
    const parent = br.map((_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const byNode = new Map<number, number[]>();
    br.forEach((r, i) => {
      for (const n of [r.nodes[0], r.nodes[r.nodes.length - 1]]) {
        const list = byNode.get(n);
        if (list) list.push(i);
        else byNode.set(n, [i]);
      }
    });
    for (const list of byNode.values()) for (const i of list) if (br[i].layer === br[list[0]].layer) parent[find(i)] = find(list[0]);
    const wet = new Set<number>();
    br.forEach((r, i) => {
      if (densify(r.pts, 8).some(([x, z]) => at(x, z) < WATER_LEVEL + 0.2)) wet.add(find(i));
    });
    // tabuleiro de baixo de uma ponte de dois andares (Luiz I): as pontas ficam no cais, não no alto
    const under = new Set<number>();
    br.forEach((r, i) => {
      const g = find(i);
      if (!wet.has(g) || under.has(g)) return;
      const mid = r.pts[r.pts.length >> 1];
      for (let k = 0; k < br.length; k++) {
        const o = br[k];
        if (o.layer <= r.layer || !wet.has(find(k))) continue;
        for (let s = 0; s + 1 < o.pts.length; s++)
          if (segDist(mid[0], mid[1], o.pts[s][0], o.pts[s][1], o.pts[s + 1][0], o.pts[s + 1][1])[0] < 15) {
            under.add(g);
            return;
          }
      }
    });
    for (const [node, list] of byNode) {
      if (list.length !== 1 || !wet.has(find(list[0])) || under.has(find(list[0]))) continue;
      const r = br[list[0]];
      const first = node === r.nodes[0];
      const p = first ? r.pts[0] : r.pts[r.pts.length - 1],
        q = first ? r.pts[1] : r.pts[r.pts.length - 2];
      const len = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
      const dx = (p[0] - q[0]) / len,
        dz = (p[1] - q[1]) / len;
      let m = at(p[0], p[1]);
      for (const d of [8, 16, 24]) m = Math.max(m, at(p[0] + dx * d, p[1] + dz * d));
      anchors.set(node, m);
    }
  }
  // 3. perfis das vias em terra
  const profiled: Profiled[] = [];
  for (const road of roads) {
    if (road.bridge || road.tunnel) continue;
    const dense = densify(road.pts, 4);
    let ys = dense.map(([x, z]) => at(x, z));
    // média móvel (±3 pontos, ~12 m), três passadas; as pontas ficam (encostam nas vizinhas)
    for (let pass = 0; pass < 3; pass++) {
      const next = ys.slice();
      for (let i = 1; i < ys.length - 1; i++) {
        let s = 0,
          n = 0;
        for (let k = -3; k <= 3; k++) {
          const v = ys[i + k];
          if (v !== undefined) (s += v), n++;
        }
        next[i] = s / n;
      }
      ys = next;
    }
    // em cima da água (cais, pontões sem tag de ponte) não desce abaixo do cais
    ys = ys.map(y => Math.max(y, LAND_MIN));
    // pontas presas a uma ponte: rampa até à altura do tabuleiro (no máximo ~15 %)
    for (const end of [0, 1]) {
      const hEnd = anchors.get(end ? road.nodes[road.nodes.length - 1] : road.nodes[0]);
      if (hEnd === undefined) continue;
      const n = ys.length;
      const e = end ? n - 1 : 0;
      const reach = Math.min(160, Math.max(24, Math.abs(hEnd - ys[e]) * 7));
      for (let i = 0; i < n; i++) {
        const dist = Math.abs(i - e) * 4;
        if (dist >= reach) continue;
        ys[i] += (hEnd - ys[i]) * (1 - smooth(dist / reach));
      }
    }
    profiled.push({ road, pts: dense.map(([x, z], i) => [x, ys[i], z]) });
  }
  // 4. aplaina o terreno embaixo das vias (a via mais perto de cada vértice manda)
  const best = new Float32Array(nx * nz).fill(Infinity);
  const target = new Float32Array(nx * nz);
  const weight = new Float32Array(nx * nz);
  const BLEND = 6;
  for (const { road, pts } of profiled) {
    // camada acima do chão (rampa, aterro marcado com layer) não puxa o terreno
    if (road.layer > 0 || (road.cls === ROAD.rail && road.layer < 0)) continue;
    const half = road.width / 2 + 0.6;
    for (let s = 0; s + 1 < pts.length; s++) {
      const [ax, ay, az] = pts[s],
        [bx, by, bz] = pts[s + 1];
      const r = half + BLEND;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - x0) / step)),
        i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + r - x0) / step));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - z0) / step)),
        j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + r - z0) / step));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const k = i + nx * j;
          if (water[k]) continue;
          const [d, t] = segDist(x0 + i * step, z0 + j * step, ax, az, bx, bz);
          if (d > r) continue;
          const excess = Math.max(0, d - half);
          if (excess < best[k]) {
            best[k] = excess;
            target[k] = ay + (by - ay) * t;
            weight[k] = excess <= 0 ? 1 : 1 - smooth(excess / BLEND);
          }
        }
    }
  }
  for (let k = 0; k < nx * nz; k++) if (weight[k] > 0) h[k] = Math.max(LAND_MIN, h[k] + (target[k] - h[k]) * weight[k]);
  const holes = new Uint8Array((nx - 1) * (nz - 1));
  return { terrain: { x0, z0, nx, nz, step, h, ground: gnd, holes, at }, profiled, anchors };
}

const smooth = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
