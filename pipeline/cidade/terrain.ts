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
import { GROUND, ROAD, type WoodRule } from '../../src/cidade/data/format.ts';
import type { Dem } from './fetch.ts';
import type { Area, Road, Ring, P2 } from './osm.ts';
import { ringArea } from './osm.ts';
import { clearanceNeeds, deckTargets, maxGrade, type Need } from './clearance.ts';
import type { Aqueduct } from './aqueducts.ts';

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
  /** A altura como o jogo desenha o terreno (dois triângulos por célula, com a diagonal de (i+1, j) a (i, j+1)). */
  atTri?(x: number, z: number): number;
  /** A altura antes de as vias aplainarem o terreno (o chão de verdade debaixo das pontes). */
  at0?(x: number, z: number): number;
  /** O nível da água interior (lagos, açudes, rios acima do mar) em cada ponto; NaN no resto (terra e o mar, a 0). */
  wl?: Float32Array;
  /** O nível da água dos pontos que só têm um curso estreito (desenhado em fita, streams.ts, e não na grelha); NaN no
   * resto. */
  stream?: Float32Array;
  /** A classe de mata de cada ponto (props.ts) e as regras de cada classe: as árvores nascem na leitura do bloco. */
  woods?: Uint8Array;
  woodRules?: WoodRule[];
}

/** Os cursos d'água em linha mais estreitos que isto (m) desenham-se em fita (streams.ts) e não na grelha. Com 12, os rios
 * largos do OSM sem polígono (o Joana e o Maracanã entre as faixas das avenidas, 12 m por omissão) ficavam na grelha, e
 * as margens das faixas deixavam pontos soltos de água. */
export const STREAM_MAX = 30;

/**
 * O nível da água acima do mar, ponto a ponto. O relevo nas células de água (o Lidar regista a superfície da água nos
 * rios largos e o fundo do vale nos córregos) dá o nível: o mínimo numa janela de 5 × 5 células de água, alisado ao
 * longo da água. Abaixo de 1,5 m é maré (o plano do mar, NaN). Os corpos d'água de nível quase constante (lagos, açudes,
 * tanques: menos de 3 m entre o mais alto e o mais baixo) ficam planos, na mediana.
 *
 * (A primeira versão dava a cada componente ligada um nível só; com os córregos em linha, a rede de rios inteira
 * ligava-se ao Douro e ao mar e afundava até ao nível do mar a 165 m de altitude.)
 */
/** A água ligada ao mar por água mais baixa que isto (m) é de maré: fica ao nível do mar. */
const TIDE = 4;
/** O rio que chega ao mar desce até ele ao longo de tantas células (de 4 m), se chega a menos de FALL_MAX (m). */
const RAMP = 40;
const FALL_MAX = 8;

function inlandWaterLevels(water: Uint8Array, sea: Uint8Array, h: Float32Array, nx: number, nz: number): { wl: Float32Array; lakes: number; rivers: number } {
  const N = nx * nz;
  const wl = new Float32Array(N).fill(NaN);
  // 1. o mínimo do relevo numa janela de 5 × 5 só com células de água (fora do mar)
  const raw = new Float32Array(N).fill(NaN);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = i + nx * j;
      if (!water[k] || sea[k]) continue;
      let m = Infinity;
      for (let dj = -2; dj <= 2; dj++) {
        const jj = j + dj;
        if (jj < 0 || jj >= nz) continue;
        for (let di = -2; di <= 2; di++) {
          const ii = i + di;
          if (ii < 0 || ii >= nx) continue;
          const q = ii + nx * jj;
          if (water[q] && !sea[q] && h[q] < m) m = h[q];
        }
      }
      raw[k] = m;
    }
  // 2. alisado ao longo da água (média 3 × 3 das células de água), 4 passagens
  let lv = raw;
  for (let pass = 0; pass < 4; pass++) {
    const next = new Float32Array(N).fill(NaN);
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const k = i + nx * j;
        if (Number.isNaN(lv[k])) continue;
        let sum = 0,
          c = 0;
        for (let dj = -1; dj <= 1; dj++) {
          const jj = j + dj;
          if (jj < 0 || jj >= nz) continue;
          for (let di = -1; di <= 1; di++) {
            const ii = i + di;
            if (ii < 0 || ii >= nx) continue;
            const v = lv[ii + nx * jj];
            if (!Number.isNaN(v)) (sum += v), c++;
          }
        }
        next[k] = sum / c;
      }
    lv = next;
  }
  const neighbours = (k: number, f: (q: number) => void) => {
    const i = k % nx;
    if (i > 0) f(k - 1);
    if (i < nx - 1) f(k + 1);
    if (k >= nx) f(k - nx);
    if (k + nx < N) f(k + nx);
  };
  // 2b. a maré: a água ligada ao mar por água abaixo de TIDE fica ao nível do mar. O Lidar mede a superfície do rio
  // na hora do voo (o Douro a 2,85 m, a doca de Leixões a 2 m); com um limiar fixo de 1,5 m pedaços do Douro e das
  // docas ficavam como lagos a 2–3 m ao lado do mar a 0, e o degrau entre os dois aparecia como uma linha tracejada
  // no meio do rio
  const tidal = new Uint8Array(N);
  {
    const queue = new Int32Array(N);
    let qn = 0;
    const push = (q: number) => {
      if (!tidal[q] && !Number.isNaN(lv[q]) && lv[q] < TIDE) {
        tidal[q] = 1;
        queue[qn++] = q;
      }
    };
    for (let k = 0; k < N; k++) {
      if (Number.isNaN(lv[k])) continue;
      if (lv[k] < 1.5) push(k);
      else neighbours(k, q => sea[q] && push(k));
    }
    for (let t = 0; t < qn; t++) neighbours(queue[t], push);
  }
  // 3. os corpos d'água (componentes das células com nível acima da maré): os de nível quase constante ficam planos
  const comp = new Int32Array(N);
  const cells: number[] = [];
  let lakes = 0,
    rivers = 0,
    id = 0;
  for (let st = 0; st < N; st++) {
    if (Number.isNaN(lv[st]) || tidal[st] || comp[st]) continue;
    id++;
    cells.length = 0;
    cells.push(st);
    comp[st] = id;
    let lo = Infinity,
      hi = -Infinity;
    for (let t = 0; t < cells.length; t++) {
      const k = cells[t];
      lo = Math.min(lo, lv[k]);
      hi = Math.max(hi, lv[k]);
      const i = k % nx;
      for (const q of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx])
        if (q >= 0 && q < N && !comp[q] && !Number.isNaN(lv[q]) && !tidal[q]) {
          comp[q] = id;
          cells.push(q);
        }
    }
    if (hi - lo < 3) {
      const sorted = cells.map(k => lv[k]).sort((a, b) => a - b);
      const L = sorted[sorted.length >> 1];
      for (const k of cells) wl[k] = L;
      lakes++;
    } else {
      for (const k of cells) wl[k] = lv[k];
      rivers++;
    }
  }
  // 4. a foz: o rio que chega ao mar (ou à água de maré) acima de TIDE desce até ele ao longo de RAMP células, em vez
  // de acabar num degrau. Acima de FALL_MAX é uma queda de verdade (um córrego que cai de uma escarpa) e fica
  {
    const J = new Float32Array(N).fill(NaN);
    const dist = new Int32Array(N).fill(-1);
    const queue = new Int32Array(N);
    let qn = 0;
    for (let k = 0; k < N; k++) {
      if (Number.isNaN(wl[k]) || wl[k] > FALL_MAX) continue;
      let mouth = false;
      neighbours(k, q => {
        if (sea[q] || tidal[q]) mouth = true;
      });
      if (!mouth) continue;
      J[k] = wl[k];
      dist[k] = 0;
      queue[qn++] = k;
    }
    for (let t = 0; t < qn; t++) {
      const k = queue[t];
      if (dist[k] >= RAMP) continue;
      neighbours(k, q => {
        if (dist[q] < 0 && !Number.isNaN(wl[q])) {
          dist[q] = dist[k] + 1;
          J[q] = J[k];
          queue[qn++] = q;
        }
      });
    }
    for (let k = 0; k < N; k++) {
      if (dist[k] < 0) continue;
      const f = 1 - dist[k] / RAMP;
      const v = wl[k] - J[k] * f * f;
      wl[k] = v < 0.3 ? NaN : v;
    }
  }
  return { wl, lakes, rivers };
}

/**
 * Tira os prédios do DSM pelos contornos: os pixels (30 m) com mais de 30% de área construída saem e são
 * preenchidos a partir do chão à volta (ruas, praia, mata). A abertura de 3 × 3 só tira o que tem menos de ~60 m;
 * os quarteirões inteiros de prédios de Copacabana, do Centro ou da Tijuca ficavam como lombas de 20 a 35 m.
 */
/** O máximo que a envoltória das planícies rebaixa o chão (m): o bastante para Copacabana (a areia a ~3 m e o
 * preenchimento a 13), sem apagar os morros habitados de pouca inclinação, que perdiam até 45 m. */
const ENV_MAX_DROP = 12;
/** Largura da transição entre o Lidar e o Copernicus, na borda da cobertura (m). */
const LIDAR_BLEND = 300;

/**
 * Os buracos sem dado no meio do Lidar (pixels de prédios, lagos mascarados): preenchidos de fora para dentro com a
 * média dos vizinhos que têm dado. Só a região sem dado ligada à borda da grelha (o mar alto, fora do município) fica
 * NaN; antes, cada buraquinho virava uma borda de cobertura e puxava o Copernicus num raio de 300 m.
 */
function fillHoles(data: Float32Array, W: number, H: number): void {
  const N = W * H;
  const outside = new Uint8Array(N);
  const nan = (k: number) => Number.isNaN(data[k]);
  for (let x = 0; x < W; x++) {
    if (nan(x)) outside[x] = 1;
    if (nan(x + W * (H - 1))) outside[x + W * (H - 1)] = 1;
  }
  for (let y = 0; y < H; y++) {
    if (nan(W * y)) outside[W * y] = 1;
    if (nan(W - 1 + W * y)) outside[W - 1 + W * y] = 1;
  }
  // o "fora" espalha-se pelos NaN ligados (varrimentos nos dois sentidos até não mudar)
  for (let it = 0; it < 60; it++) {
    let changed = false;
    for (let k = 0; k < N; k++) {
      if (outside[k] || !nan(k)) continue;
      const x = k % W;
      if ((x > 0 && outside[k - 1]) || (k >= W && outside[k - W])) (outside[k] = 1), (changed = true);
    }
    for (let k = N - 1; k >= 0; k--) {
      if (outside[k] || !nan(k)) continue;
      const x = k % W;
      if ((x < W - 1 && outside[k + 1]) || (k + W < N && outside[k + W])) (outside[k] = 1), (changed = true);
    }
    if (!changed) break;
  }
  const filled = fillFront(data, W, H, k => !outside[k]);
  if (filled) console.log(`  Lidar: ${filled} pixels de buracos internos preenchidos`);
}

/** Preenche os NaN que `target` aceita, de fora para dentro, com a média dos vizinhos que têm dado. */
function fillFront(data: Float32Array, W: number, H: number, target: (k: number) => boolean): number {
  const N = W * H;
  const nan = (k: number) => Number.isNaN(data[k]);
  let front: number[] = [];
  for (let k = 0; k < N; k++) {
    if (!nan(k) || !target(k)) continue;
    const x = k % W;
    if ((x > 0 && !nan(k - 1)) || (x < W - 1 && !nan(k + 1)) || (k >= W && !nan(k - W)) || (k + W < N && !nan(k + W))) front.push(k);
  }
  let filled = 0;
  const queued = new Set<number>(front);
  while (front.length) {
    const vals = front.map(k => {
      const x = k % W;
      let s = 0,
        c = 0;
      for (const q of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < N && !nan(q)) (s += data[q]), c++;
      return c ? s / c : NaN;
    });
    const next: number[] = [];
    front.forEach((k, i) => {
      data[k] = vals[i];
      filled++;
    });
    for (const k of front) {
      const x = k % W;
      for (const q of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W])
        if (q >= 0 && q < N && nan(q) && target(q) && !queued.has(q)) {
          queued.add(q);
          next.push(q);
        }
    }
    front = next;
  }
  return filled;
}

/**
 * O Lidar pronto para o terreno: desfoque leve (σ ≈ 1 pixel, só com os vizinhos que têm dado) e o peso de cada
 * ponto, que vai de 0 na borda da cobertura a 1 a LIDAR_BLEND metros dela (distância de chanfro, em pixels).
 */
function fineGround(dem: Dem, coarse: Dem, coarseGround: Float32Array, roads: Road[] = []): { g: Float32Array; w: Float32Array } {
  const { width: W, height: H } = dem;
  const data = Float32Array.from(dem.data);
  // os tabuleiros das pontes e viadutos: o MDT da DGT guarda alguns (a Ponte da Arrábida é uma linha de 2 m a 68 m
  // por cima do Douro), que viravam um muro debaixo de água e uma crista ao longo dos viadutos em terra. O corredor
  // de cada ponte sai do Lidar e é preenchido a partir do chão dos lados
  {
    const mLat = dem.dLat * 111132,
      mLon = dem.dLon * 111320 * Math.cos(((dem.north - (H * dem.dLat) / 2) * Math.PI) / 180);
    const cutMask = new Uint8Array(W * H);
    let cut = 0;
    for (const r of roads) {
      if (!r.bridge) continue;
      const rad = r.width / 2 + 4;
      // as pontas ficam (o encontro com o aterro é chão de verdade): só o vão, a mais de END metros de cada ponta
      let total = 0;
      for (let s = 0; s + 1 < r.pts.length; s++) total += Math.hypot(r.pts[s + 1][0] - r.pts[s][0], r.pts[s + 1][1] - r.pts[s][1]);
      // nas pontes curtas (um viaduto de 20 m sobre uma rua) fica um quarto de cada lado
      const END = Math.min(rad + 6, total / 4);
      const pix = r.pts.map(([x, z]) => {
        const [lon, lat] = unproject(x, z);
        return [(lon - dem.west) / dem.dLon - 0.5, (dem.north - lat) / dem.dLat - 0.5];
      });
      let along = 0;
      for (let s = 0; s + 1 < pix.length; s++) {
        const [ax, ay] = pix[s],
          [bx, by] = pix[s + 1];
        const segLen = Math.hypot(r.pts[s + 1][0] - r.pts[s][0], r.pts[s + 1][1] - r.pts[s][1]);
        const n = Math.max(1, Math.ceil(Math.hypot((bx - ax) * mLon, (by - ay) * mLat) / 1.5));
        for (let k = 0; k <= n; k++) {
          const d = along + (segLen * k) / n;
          if (d < END || d > total - END) continue;
          const px = ax + ((bx - ax) * k) / n,
            py = ay + ((by - ay) * k) / n;
          const rx = Math.ceil(rad / mLon),
            ry = Math.ceil(rad / mLat);
          // só sai o que fica acima do chão dos dois lados (o tabuleiro que o MDT guardou): a trincheira ou o vale
          // por baixo da ponte ficam (refeitos dos lados, enchiam a trincheira da linha de Leixões debaixo do
          // Viaduto de Ramalde, e a via de baixo subia)
          const dl = Math.hypot((bx - ax) * mLon, (by - ay) * mLat) || 1;
          const qx = (-(by - ay) * mLat) / dl,
            qy = ((bx - ax) * mLon) / dl;
          const side = (o: number) => {
            const sx = Math.round(px + (qx * o) / mLon),
              sy = Math.round(py + (qy * o) / mLat);
            return sx < 0 || sy < 0 || sx >= W || sy >= H ? NaN : dem.data[sx + W * sy];
          };
          const sides = [side(rad + 3), side(-(rad + 3))].filter(v => !Number.isNaN(v));
          const limit = sides.length ? Math.max(...sides) + 2 : -Infinity;
          for (let y = Math.max(0, Math.round(py) - ry); y <= Math.min(H - 1, Math.round(py) + ry); y++)
            for (let x = Math.max(0, Math.round(px) - rx); x <= Math.min(W - 1, Math.round(px) + rx); x++) {
              if (Math.hypot((x - px) * mLon, (y - py) * mLat) > rad) continue;
              const q = x + W * y;
              if (!Number.isNaN(data[q]) && dem.data[q] > limit) (data[q] = NaN), (cutMask[q] = 1), cut++;
            }
        }
        along += segLen;
      }
    }
    // só os pixels cortados (onde o Lidar tinha dado): a ponte que sai para o mar sem Lidar não leva o chão da
    // margem para dentro de água
    if (cut) console.log(`  Lidar: ${fillFront(data, W, H, k => cutMask[k] === 1)} de ${cut} pixels debaixo de pontes e viadutos refeitos a partir do chão dos lados`);
  }
  fillHoles(data, W, H);
  // onde o Lidar acaba no mar (o Copernicus abaixo de 2 m), não há transição: a costa fica com o Lidar até à água.
  // Só onde acaba em terra (a divisa do município) é que a borda conta
  const coarseAt = (x: number, y: number) => {
    const lon = dem.west + (x + 0.5) * dem.dLon,
      lat = dem.north - (y + 0.5) * dem.dLat;
    const fx = (lon - coarse.west) / coarse.dLon - 0.5,
      fy = (coarse.north - lat) / coarse.dLat - 0.5;
    const i = Math.max(0, Math.min(coarse.width - 1, Math.round(fx))),
      j = Math.max(0, Math.min(coarse.height - 1, Math.round(fy)));
    return coarseGround[i + coarse.width * j];
  };
  const K = [0.06, 0.24, 0.4, 0.24, 0.06];
  const blur = (src: Float32Array, dx: number, dy: number) => {
    const out = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const k0 = x + W * y;
        if (Number.isNaN(src[k0])) {
          out[k0] = NaN;
          continue;
        }
        let s = 0,
          ws = 0;
        for (let t = -2; t <= 2; t++) {
          const xx = Math.min(W - 1, Math.max(0, x + t * dx)),
            yy = Math.min(H - 1, Math.max(0, y + t * dy));
          const v = src[xx + W * yy];
          if (!Number.isNaN(v)) (s += K[t + 2] * v), (ws += K[t + 2]);
        }
        out[k0] = s / ws;
      }
    return out;
  };
  const g = blur(blur(data, 1, 0), 0, 1);
  const d = new Float32Array(W * H);
  for (let k = 0; k < W * H; k++) d[k] = Number.isNaN(data[k]) && coarseAt(k % W, Math.floor(k / W)) >= 2 ? 0 : 1e9;
  const D = Math.SQRT2;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = x + W * y;
      if (!d[k]) continue;
      let v = d[k];
      if (x > 0) v = Math.min(v, d[k - 1] + 1);
      if (y > 0) {
        v = Math.min(v, d[k - W] + 1);
        if (x > 0) v = Math.min(v, d[k - W - 1] + D);
        if (x < W - 1) v = Math.min(v, d[k - W + 1] + D);
      }
      // a borda da grelha conta como borda da cobertura (se for terra): fora dela não se sabe o que há
      if ((x === 0 || y === 0) && coarseAt(x, y) >= 2) v = Math.min(v, 1);
      d[k] = v;
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const k = x + W * y;
      if (!d[k]) continue;
      let v = d[k];
      if (x < W - 1) v = Math.min(v, d[k + 1] + 1);
      if (y < H - 1) {
        v = Math.min(v, d[k + W] + 1);
        if (x < W - 1) v = Math.min(v, d[k + W + 1] + D);
        if (x > 0) v = Math.min(v, d[k + W - 1] + D);
      }
      if ((x === W - 1 || y === H - 1) && coarseAt(x, y) >= 2) v = Math.min(v, 1);
      d[k] = v;
    }
  const stepM = dem.dLat * 111132;
  const w = new Float32Array(W * H);
  for (let k = 0; k < W * H; k++) {
    const t = Math.min(1, (d[k] * stepM) / LIDAR_BLEND);
    w[k] = t * t * (3 - 2 * t);
  }
  return { g, w };
}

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
      if (slope < 0.1 && env[k] < out[k]) low.push([k, Math.max(env[k], out[k] - ENV_MAX_DROP)]);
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
  const data = withoutBuildings(dem, built);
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
  const min = pass(pass(Float32Array.from(data), Math.min, Infinity), Math.max, -Infinity);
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
function seaFromCoast(coast: P2[][], h: Float32Array, nx: number, nz: number, x0: number, z0: number, step: number, blocked?: Uint8Array): Uint8Array {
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
        if (c >= 0 && !barrier[c] && !sea[c] && h[c] < LOW && !blocked?.[c]) {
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
      // onde há prédio ou rua é terra, mesmo baixa: por uma falha na linha da costa o mar entrava pela orla
      // (o Centro de Niterói, os cais de Leixões)
      if (!barrier[d] && !sea[d] && h[d] < LOW && !blocked?.[d]) {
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

export function buildTerrain(dem: Dem, range: { x0: number; z0: number; x1: number; z1: number }, areas: Area[], roads: Road[], peaks: { x: number; z: number; ele: number; name: string }[] = [], coast: P2[][] = [], built: Ring[] = [], fine: Dem | null = null, waterways: { pts: P2[]; width: number }[] = [], aqueducts: Aqueduct[] = [], surface: Dem | null = null): { terrain: Terrain; profiled: Profiled[]; anchors: Map<number, number>; needs: Map<Road, Need[]>; targets: Map<Road, Need[]> } {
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
  const lifted = liftPeaks(h, nx, nz, x0, z0, step, peaks);
  if (lifted.length) console.log(`  cumes corrigidos: ${lifted.join(', ')}`);
  // 1b. o Lidar (terreno sem prédios) onde a cidade o tem, com uma transição para o Copernicus na borda da cobertura
  if (fine) {
    const f = fineGround(fine, dem, ground, roads);
    let n = 0;
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const [lon, lat] = unproject(x0 + i * step, z0 + j * step);
        const fx = (lon - fine.west) / fine.dLon - 0.5,
          fy = (fine.north - lat) / fine.dLat - 0.5;
        if (fx < 0 || fy < 0 || fx > fine.width - 1 || fy > fine.height - 1) continue;
        const ix = Math.min(fine.width - 2, Math.floor(fx)),
          iy = Math.min(fine.height - 2, Math.floor(fy));
        const tx = fx - ix,
          ty = fy - iy;
        const k = ix + fine.width * iy;
        const w = (f.w[k] * (1 - tx) + f.w[k + 1] * tx) * (1 - ty) + (f.w[k + fine.width] * (1 - tx) + f.w[k + fine.width + 1] * tx) * ty;
        if (!(w > 0)) continue;
        // a cota: bilinear onde os quatro têm dado, senão o mais perto (a borda já tem peso perto de 0)
        const a = f.g[k],
          b = f.g[k + 1],
          c = f.g[k + fine.width],
          d = f.g[k + fine.width + 1];
        const g = Number.isNaN(a + b + c + d) ? f.g[Math.round(fx) + fine.width * Math.round(fy)] : (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
        if (Number.isNaN(g)) continue;
        const kk = i + nx * j;
        h[kk] = g * w + h[kk] * (1 - w);
        n++;
      }
    console.log(`  relevo Lidar em ${((100 * n) / (nx * nz)).toFixed(1)}% do terreno`);
  }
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
  // os cursos d'água em linha (rios, córregos, canais, valas): os pontos a meia largura do eixo menos meia célula (o
  // jogo desenha a água até meio caminho dos pontos sem água: com o raio inteiro mais meia célula, como antes, um
  // córrego de 3 m saía com 11) e no mínimo a pouco mais de meia célula, para cada curso ter pelo menos uma fila de
  // pontos com água
  const lineWater = new Uint8Array(nx * nz);
  // os pontos com água só de um curso estreito (abaixo de STREAM_MAX: córregos, valas, canais e rios estreitos): a água
  // deles desenha-se em fita, ao longo da linha (streams.ts), e não na grelha (aos degraus de 4 m)
  const areaWater = water.slice();
  const narrow = new Uint8Array(nx * nz);
  for (const wy of waterways) {
    const r = Math.max(wy.width / 2 - step * 0.5, step * 0.55);
    for (let s = 0; s + 1 < wy.pts.length; s++) {
      const [ax, az] = wy.pts[s],
        [bx, bz] = wy.pts[s + 1];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - x0) / step)),
        i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + r - x0) / step));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - z0) / step)),
        j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + r - z0) / step));
      const vx = bx - ax,
        vz = bz - az,
        l2 = vx * vx + vz * vz || 1;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const px = x0 + i * step,
            pz = z0 + j * step;
          const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2));
          if (Math.hypot(ax + vx * t - px, az + vz * t - pz) > r) continue;
          const k = i + nx * j;
          water[k] = 1;
          // (um ponto de um curso largo nunca é só de um estreito)
          if (wy.width < STREAM_MAX && lineWater[k] !== 2) narrow[k] = 1;
          else narrow[k] = 0;
          lineWater[k] = wy.width < STREAM_MAX ? Math.max(lineWater[k], 1) : 2;
          gnd[k] = GROUND.water;
          prio[k] = PRIORITY.water;
        }
    }
  }
  // terra firme: debaixo dos prédios e das ruas (fora das pontes e dos túneis). Nunca é água: as áreas de rio do OSM
  // que passam por cima da rua do cais afundavam-na, e o mar entrava pela orla por uma falha na linha da costa
  const blocked = new Uint8Array(nx * nz);
  // só a faixa (mais 1 m) e os prédios: o que tira a água dos cursos em linha (os rios entre as duas faixas de uma
  // avenida, o Maracanã, o canal do Leblon: com os 2 m de passeio de cada lado sobrava uma fila de pontos e o rio
  // sumia)
  const blockedCore = new Uint8Array(nx * nz);
  for (const ring of built)
    rasterPolygon([ring], x0, z0, step, nx, nz, (i, j) => {
      blocked[i + nx * j] = 1;
      blockedCore[i + nx * j] = 1;
    });
  for (const r of roads) {
    if (r.bridge || r.tunnel || r.cls > ROAD.steps) continue;
    // a faixa e mais 2 m de cada lado (a borda e o passeio também não podem ficar na água)
    const rr = r.width / 2 + 2;
    for (let s = 0; s + 1 < r.pts.length; s++) {
      const [ax, az] = r.pts[s],
        [bx, bz] = r.pts[s + 1];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - rr - x0) / step)),
        i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + rr - x0) / step));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - rr - z0) / step)),
        j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + rr - z0) / step));
      const vx = bx - ax,
        vz = bz - az,
        l2 = vx * vx + vz * vz || 1;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const px = x0 + i * step,
            pz = z0 + j * step;
          const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2));
          const d = Math.hypot(ax + vx * t - px, az + vz * t - pz);
          if (d <= rr) blocked[i + nx * j] = 1;
          if (d <= r.width / 2 + 1) blockedCore[i + nx * j] = 1;
        }
    }
  }
  // picos isolados na cidade: um ponto mais de 1,2 m acima da mediana dos 8 vizinhos e acima dos 4 do lado é um erro
  // do Lidar (debaixo das palas e dos rés-do-chão abertos o chão sai à altura do primeiro andar), e fazia pirâmides
  // de calçada nos passeios (os "cones" junto ao parque de estacionamento do Dragão). Só onde há prédio ou rua a menos
  // de dois pontos: os cumes dos morros e das pedras não se tocam
  {
    let flat = 0;
    const near = (i: number, j: number) => {
      for (let dj = -2; dj <= 2; dj++)
        for (let di = -2; di <= 2; di++) {
          const a = i + di,
            b = j + dj;
          if (a >= 0 && b >= 0 && a < nx && b < nz && blocked[a + nx * b]) return true;
        }
      return false;
    };
    for (let pass = 0; pass < 2; pass++)
      for (let j = 1; j < nz - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const k = i + nx * j;
          const v = h[k];
          const n4 = Math.max(h[k - 1], h[k + 1], h[k - nx], h[k + nx]);
          if (v - n4 < 0.5) continue;
          const nb = [h[k - 1], h[k + 1], h[k - nx], h[k + nx], h[k - nx - 1], h[k - nx + 1], h[k + nx - 1], h[k + nx + 1]].sort((a, b) => a - b);
          const med = (nb[3] + nb[4]) / 2;
          if (v - med < 1.2 || !near(i, j)) continue;
          h[k] = med;
          flat++;
        }
    if (flat) console.log(`  picos isolados do Lidar na cidade aplanados: ${flat}`);
  }
  // os quintais: dentro dos quarteirões construídos (mais de 12% de prédios num quadrado de 36 m), o chão que o OSM
  // não classifica (nem parque, nem relvado, nem praça) é quintal, pátio, lote cimentado ou de terra (o shader faz o
  // mosaico); no Rio era tudo relvado (75% das quadras construídas) e no Porto um cinza liso
  {
    const bmask = new Uint8Array(nx * nz);
    for (const ring of built) rasterPolygon([ring], x0, z0, step, nx, nz, (i, j) => (bmask[i + nx * j] = 1));
    const plaza = new Uint8Array(nx * nz);
    for (const a of areas) if (a.kind === 'plaza') rasterPolygon([a.outer, ...a.holes], x0, z0, step, nx, nz, (i, j) => (plaza[i + nx * j] = 1));
    // e a faixa de 5 m além da borda das ruas (o passeio e a frente dos prédios): calçada, não quintal
    const nearRoad = new Uint8Array(nx * nz);
    for (const r of roads) {
      if (r.bridge || r.tunnel || r.cls > ROAD.steps) continue;
      const rr = r.width / 2 + 5;
      for (let s = 0; s + 1 < r.pts.length; s++) {
        const [ax, az] = r.pts[s],
          [bx, bz] = r.pts[s + 1];
        const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - rr - x0) / step)),
          i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + rr - x0) / step));
        const j0 = Math.max(0, Math.floor((Math.min(az, bz) - rr - z0) / step)),
          j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + rr - z0) / step));
        const vx = bx - ax,
          vz = bz - az,
          l2 = vx * vx + vz * vz || 1;
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const px = x0 + i * step,
              pz = z0 + j * step;
            const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2));
            if (Math.hypot(ax + vx * t - px, az + vz * t - pz) <= rr) nearRoad[i + nx * j] = 1;
          }
      }
    }
    // soma em janela (imagem integral)
    const S = new Uint32Array((nx + 1) * (nz + 1));
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) S[i + 1 + (nx + 1) * (j + 1)] = bmask[i + nx * j] + S[i + (nx + 1) * (j + 1)] + S[i + 1 + (nx + 1) * j] - S[i + (nx + 1) * j];
    const R = Math.max(1, Math.round(18 / step));
    let yards = 0;
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const k = i + nx * j;
        // (debaixo dos prédios também: os vértices na borda da planta faziam triângulos do pavimento à volta deles)
        if (prio[k] > 0 || plaza[k] || water[k]) continue;
        const a0 = Math.max(0, i - R),
          a1 = Math.min(nx, i + R + 1),
          b0 = Math.max(0, j - R),
          b1 = Math.min(nz, j + R + 1);
        const sum = S[a1 + (nx + 1) * b1] - S[a0 + (nx + 1) * b1] - S[a1 + (nx + 1) * b0] + S[a0 + (nx + 1) * b0];
        if (sum > (a1 - a0) * (b1 - b0) * 0.12) {
          if (nearRoad[k]) gnd[k] = GROUND.urban;
          else {
            // debaixo dos prédios o mesmo chão, com outro número (o jogo não põe lá arbustos)
            gnd[k] = bmask[k] ? GROUND.yardCovered : GROUND.yard;
            yards++;
          }
        }
      }
    console.log(`  quintais e lotes: ${((yards * step * step) / 1e6).toFixed(1)} km²`);
  }
  let unflooded = 0;
  for (let k = 0; k < nx * nz; k++)
    if (water[k] && (lineWater[k] ? blockedCore[k] : blocked[k])) {
      water[k] = 0;
      gnd[k] = city().bareGround === 'grass' ? GROUND.grass : GROUND.urban;
      unflooded++;
    }
  if (unflooded) console.log(`  água tirada de debaixo de ruas e prédios: ${((unflooded * step * step) / 1e6).toFixed(2)} km²`);
  // o mar, da linha da costa
  const seaCell = new Uint8Array(nx * nz);
  {
    const sea = seaFromCoast(coast, h, nx, nz, x0, z0, step, blocked);
    seaCell.set(sea);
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
  // a água acima do mar fica à altura da margem (antes descia toda até ao nível do mar e abria poços de dezenas de
  // metros nos açudes das serras)
  const levels = inlandWaterLevels(water, seaCell, h, nx, nz);
  const wl = levels.wl;
  if (levels.lakes + levels.rivers) console.log(`  água acima do mar: ${levels.lakes} lagos e açudes, ${levels.rivers} rios e canais`);
  for (let k = 0; k < nx * nz; k++) {
    if (water[k]) h[k] = Number.isNaN(wl[k]) ? Math.min(WATER_LEVEL - 1.2 - Math.min(1, shore[k] / 6) * (WATER_LEVEL - BED - 1.2), h[k]) : Math.min(h[k], wl[k] - 0.5 - Math.min(1, shore[k] / 6) * 2);
    else h[k] = Math.max(h[k], LAND_MIN);
  }
  // a beira das praias: a altura dos pontos dos dois lados da linha da costa proporcional à distância a ela (positiva em
  // terra, negativa no mar), para a linha da água cair na linha do OSM. Antes a terra ficava a 0,8 m e o mar a -1,2 m
  // de um ponto da grelha para o outro, e a beira saía aos degraus da grelha (de cima, em Ipanema, degraus de 40 m)
  if (coast.length) {
    const G = 32;
    const segs = new Map<string, number[]>();
    coast.forEach((line, li) => {
      for (let si = 0; si + 1 < line.length; si++) {
        const [ax, az] = line[si],
          [bx, bz] = line[si + 1];
        for (let gx = Math.floor(Math.min(ax, bx) / G); gx <= Math.floor(Math.max(ax, bx) / G); gx++)
          for (let gz = Math.floor(Math.min(az, bz) / G); gz <= Math.floor(Math.max(az, bz) / G); gz++) {
            const key = `${gx},${gz}`;
            let l = segs.get(key);
            if (!l) segs.set(key, (l = []));
            l.push(li, si);
          }
      }
    });
    const dist = (x: number, z: number): number => {
      let best = Infinity;
      for (let gx = Math.floor(x / G) - 1; gx <= Math.floor(x / G) + 1; gx++)
        for (let gz = Math.floor(z / G) - 1; gz <= Math.floor(z / G) + 1; gz++)
          for (const l = segs.get(`${gx},${gz}`) ?? [], q = { i: 0 }; q.i < l.length; q.i += 2) {
            const line = coast[l[q.i]],
              si = l[q.i + 1];
            best = Math.min(best, segDist(x, z, line[si][0], line[si][1], line[si + 1][0], line[si + 1][1])[0]);
          }
      return best;
    };
    let shaped = 0;
    for (let j = 1; j < nz - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const k = i + nx * j;
        const sea = !!seaCell[k];
        // só na fronteira: um vizinho do outro lado, e do lado de terra areia (nos cais o muro fica)
        const other = (d: number) => !!seaCell[d] !== sea && (sea ? gnd[d] === GROUND.sand : true);
        if (!(other(k - 1) || other(k + 1) || other(k - nx) || other(k + nx))) continue;
        if (!sea && gnd[k] !== GROUND.sand) continue;
        const d = dist(x0 + i * step, z0 + j * step);
        if (!Number.isFinite(d) || d > step * 2) continue;
        const v = Math.max(0.05, Math.min(1.2, d * 0.3));
        h[k] = sea ? -v : Math.min(h[k], v);
        shaped++;
      }
    if (shaped) console.log(`  beira das praias pela linha da costa: ${shaped} pontos`);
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
  let needs = new Map<Road, Need[]>();
  let targets = new Map<Road, Need[]>();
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
    // o vão livre sobre o que passa por baixo (clearance.ts): a ponta da ponte sobe o bastante para o tabuleiro
    // chegar à altura exigida com a rampa máxima, e as vias que chegam sobem com ela (em aterro)
    needs = clearanceNeeds(roads, at, aqueducts);
    // a altura verdadeira dos tabuleiros, da superfície Lidar (onde há)
    if (surface) {
      const S = surface;
      const surfAt = (x: number, z: number): number => {
        const [lon, lat] = unproject(x, z);
        const fx = (lon - S.west) / S.dLon - 0.5,
          fy = (S.north - lat) / S.dLat - 0.5;
        const i = Math.floor(fx),
          j = Math.floor(fy);
        if (i < 0 || j < 0 || i >= S.width - 1 || j >= S.height - 1) return NaN;
        const u = fx - i,
          v = fy - j;
        const k = i + S.width * j;
        return (S.data[k] * (1 - u) + S.data[k + 1] * u) * (1 - v) + (S.data[k + S.width] * (1 - u) + S.data[k + S.width + 1] * u) * v;
      };
      // só como mínimo: sobre o rio o MDS às vezes não tem o tabuleiro (lê a água), e o eixo do OSM pode passar ao
      // lado dele; as correções que contam são para cima (a Ponte do Infante, a do Freixo, a das Andresas)
      targets = deckTargets(roads, (x, z) => Math.max(at(x, z), WATER_LEVEL), surfAt);
      for (const [r, t] of targets) needs.set(r, [...(needs.get(r) ?? []), ...t]);
      if (targets.size) console.log(`  tabuleiros com a altura mínima do Lidar de superfície: ${targets.size} troços de ponte`);
    }
    const groupNeeds = new Map<number, Need[]>();
    br.forEach((r, i) => {
      const n = needs.get(r);
      if (!n) return;
      const g = find(i);
      const l = groupNeeds.get(g);
      if (l) l.push(...n);
      else groupNeeds.set(g, [...n]);
    });
    // todas as pontas de troços de ponte: as soltas (onde chega a via em terra) e as junções entre troços (onde um
    // viaduto se divide): as duas pontas da junção ficam à mesma altura, e o tabuleiro não salta lá
    const height = new Map<number, { h: number }>();
    for (const [node, list] of byNode) {
      const r = br[list[0]];
      const first = node === r.nodes[0];
      const p = first ? r.pts[0] : r.pts[r.pts.length - 1],
        q = first ? r.pts[1] : r.pts[r.pts.length - 2];
      const ground = at(p[0], p[1]);
      let m = ground;
      let anchored = false;
      if (list.length === 1 && wet.has(find(list[0])) && !under.has(find(list[0]))) {
        const len = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
        const dx = (p[0] - q[0]) / len,
          dz = (p[1] - q[1]) / len;
        for (const d of [8, 16, 24]) m = Math.max(m, at(p[0] + dx * d, p[1] + dz * d));
        anchored = true;
      }
      for (const g of new Set(list.map(find)))
        for (const n of groupNeeds.get(g) ?? []) {
          const need = n.y - maxGrade(r.cls) * Math.hypot(n.x - p[0], n.z - p[1]);
          if (need > m) m = need;
        }
      // a ponta sobre a água (um troço partido no meio do rio) fica à altura de passar sobre ela
      if (ground < WATER_LEVEL + 0.2) m = Math.max(m, WATER_LEVEL + (r.layer >= 2 ? 9 : 7));
      // e o próprio tabuleiro: o chão por baixo dele (+0,6 m) e a água (o vão de navegação) a descer até à ponta com
      // a rampa máxima. Sem isto a ponta ficava no pé de um muro de suporte (o Lidar tem-nos a prumo) ou na borda do
      // cais, e o tabuleiro subia 3 a 6 m nos primeiros 4 m
      for (const i of list) {
        const rr = br[i];
        const g = find(i);
        const pts = densify(rr.nodes[0] === node ? rr.pts : [...rr.pts].reverse(), 4);
        const G = maxGrade(rr.cls);
        let d = 0;
        for (let k = 1; k < pts.length - 1; k++) {
          d += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
          const gy = at(pts[k][0], pts[k][1]);
          const lb = gy < WATER_LEVEL + 0.2 ? (under.has(g) ? gy : WATER_LEVEL + Math.max(rr.layer >= 2 ? 9 : 7, (rr.marine ?? 0) * 1.2)) : gy + 0.6 * Math.min(1, d / 8);
          m = Math.max(m, lb - G * d);
        }
      }
      height.set(node, { h: m });
      void anchored;
    }
    // as alturas propagam-se pela rede das pontes: nenhum troço pode subir mais do que a rampa máxima do tipo de via
    // (um ramal de 12 m que liga o chão a um viaduto 5 m acima era uma rampa de 45%). Só sobe: a ponta mais baixa
    // vai ao encontro da mais alta, e a via em terra que chega a ela sobe em aterro
    for (let pass = 0, changed = true; changed && pass < 200; pass++) {
      changed = false;
      for (const r of br) {
        const a = height.get(r.nodes[0]),
          b = height.get(r.nodes[r.nodes.length - 1]);
        if (!a || !b) continue;
        let len = 0;
        for (let k = 0; k + 1 < r.pts.length; k++) len += Math.hypot(r.pts[k + 1][0] - r.pts[k][0], r.pts[k + 1][1] - r.pts[k][1]);
        const drop = maxGrade(r.cls) * len;
        if (a.h < b.h - drop - 0.01) (a.h = b.h - drop), (changed = true);
        if (b.h < a.h - drop - 0.01) (b.h = a.h - drop), (changed = true);
      }
    }
    // todas as pontas ficam com a altura daqui: o terreno final (depois das vias em terra, que o aplainam e levantam
    // aterros) já não é o mesmo, e a ponta lida dele saía metros acima ou abaixo da do outro lado
    for (const [node, v] of height) anchors.set(node, v.h);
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
      // a rampa de acesso com a inclinação de estrada do tipo da via (5% nas vias rápidas, 8% nas outras)
      const reach = Math.min(400, Math.max(24, Math.abs(hEnd - ys[e]) / maxGrade(road.cls)));
      for (let i = 0; i < n; i++) {
        const dist = Math.abs(i - e) * 4;
        if (dist >= reach) continue;
        ys[i] += (hEnd - ys[i]) * (1 - smooth(dist / reach));
      }
    }
    profiled.push({ road, pts: dense.map(([x, z], i) => [x, ys[i], z]) });
  }
  // o chão antes de as vias o aplainarem (o das pontes: o tabuleiro passa a 0,6 m do chão de verdade, não dos
  // aterros das rampas de acesso, que vêm depois e invadem o começo do tabuleiro)
  const h0 = Float32Array.from(h);
  const at0 = (x: number, z: number): number => {
    const fx = (x - x0) / step,
      fz = (z - z0) / step;
    const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))),
      j = Math.max(0, Math.min(nz - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - i)),
      tz = Math.max(0, Math.min(1, fz - j));
    const k = i + nx * j;
    return (h0[k] * (1 - tx) + h0[k + 1] * tx) * (1 - tz) + (h0[k + nx] * (1 - tx) + h0[k + nx + 1] * tx) * tz;
  };
  // 4. aplaina o terreno embaixo das vias (a via mais perto de cada vértice manda)
  const best = new Float32Array(nx * nz).fill(Infinity);
  const target = new Float32Array(nx * nz);
  const weight = new Float32Array(nx * nz);
  const BLEND = 6;
  for (const { road, pts } of profiled) {
    // camada acima do chão (rampa, aterro marcado com layer) não puxa o terreno; os caminhos pedonais também não: seguem
    // o chão como ele é (cada um aplanava o terreno à sua maneira, e numa praça em declive os caminhos que se cruzam
    // abriam socalcos e rampas: as "rampas brancas" de Miragaia e do Dragão nos pares)
    if (road.layer > 0 || (road.cls === ROAD.rail && road.layer < 0) || road.cls === ROAD.footway) continue;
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
  // os pontos só de cursos estreitos: o nível deles passa para `stream` (a fita) e sai da grelha da água
  const stream = new Float32Array(nx * nz).fill(NaN);
  let streamPts = 0;
  for (let k = 0; k < nx * nz; k++)
    if (narrow[k] && water[k] && !areaWater[k] && !seaCell[k] && !Number.isNaN(wl[k])) {
      stream[k] = wl[k];
      wl[k] = NaN;
      streamPts++;
    }
  if (streamPts) console.log(`  cursos estreitos em fita: ${streamPts} pontos tirados da grelha da água`);
  const atTri = (x: number, z: number): number => {
    const fx = (x - x0) / step,
      fz = (z - z0) / step;
    const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))),
      j = Math.max(0, Math.min(nz - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - i)),
      tz = Math.max(0, Math.min(1, fz - j));
    const k = i + nx * j;
    const a = h[k],
      b = h[k + 1],
      d = h[k + nx],
      e = h[k + nx + 1];
    return tx + tz <= 1 ? a + (b - a) * tx + (d - a) * tz : e + (d - e) * (1 - tx) + (b - e) * (1 - tz);
  };
  return { terrain: { x0, z0, nx, nz, step, h, ground: gnd, holes, at, at0, atTri, wl, stream }, profiled, anchors, needs, targets };
}

const smooth = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
