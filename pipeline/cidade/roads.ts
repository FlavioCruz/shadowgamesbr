/**
 * Ruas em terra: faixa de asfalto (ou paralelepípedo) colada no terreno já aplainado, passeios com lancil
 * dos dois lados nas ruas da cidade (cortados perto dos cruzamentos), candeeiros a cada ~28 m, o nome da
 * rua (para o minimapa) e o grafo de vias (para o trânsito).
 */
import { ROAD, GROUND } from '../../src/cidade/data/format.ts';
import type { Terrain, Profiled } from './terrain.ts';
import type { Road, OsmData } from './osm.ts';
import type { ChunkSet } from './chunks.ts';
import type { V3 } from '../../src/cidade/gen/mesh.ts';
import { historicWeight } from './buildings.ts';
import { city } from './city.ts';
import { sideVectors } from '../../src/cidade/gen/roads.ts';

/** As lanternas de parede vão nos candeeiros com o ângulo + WALL_LAMP (o jogo desenha-as sem coluna). */
export const WALL_LAMP = 100;
/** Os outros objetos da rua vão no mesmo sítio, com o ângulo + o código (o jogo separa-os). */
export const PROP = { bollard: 200, bin: 300, bench: 400, signal: 500, bus: 600, mupi: 700, stop: 800, yield: 900, guideGreen: 1000, guideBlue: 1100, stall: 1200, lampModern: 1300 } as const;

export const FLAG = { oneway: 1, cobble: 2, sidewalk: 4, bridge: 8, tunnel: 16, street: 32, curb: 64, bus: 128 } as const;

/** Altura da faixa acima do terreno, por classe (as maiores por cima nos cruzamentos). */
export const LIFT: Record<number, number> = {
  [ROAD.motorway]: 0.13,
  [ROAD.trunk]: 0.12,
  [ROAD.primary]: 0.11,
  [ROAD.secondary]: 0.1,
  [ROAD.tertiary]: 0.09,
  [ROAD.residential]: 0.08,
  [ROAD.service]: 0.07,
  [ROAD.pedestrian]: 0.065,
  [ROAD.footway]: 0.05,
  [ROAD.steps]: 0.05,
  [ROAD.cycleway]: 0.055,
  [ROAD.track]: 0.045,
  [ROAD.tram]: 0.14,
  [ROAD.rail]: 0.1
};

/**
 * Altura da faixa: a da classe mais um desvio de poucos milímetros pelo id da via, para duas vias da mesma
 * classe que se sobrepõem (passeios mapeados duas vezes, os dois sentidos de um tabuleiro) não ficarem
 * exatamente no mesmo plano (o que faz o desenho "piscar").
 */
export const liftOf = (cls: number, id: number): number => (LIFT[cls] ?? 0.08) + ((Math.imul(id | 0, 2654435761 | 0) >>> 0) % 4096) / 4096 * 0.024;

export const drivable = (r: Road): boolean => r.cls <= ROAD.service && !r.air;
/** Vias que entram no grafo: as de carros e as linhas de carril (metro, elétrico, comboio, funicular). */
export const onGraph = (r: Road): boolean => drivable(r) || r.rail > 0;
const urbanStreet = (r: Road): boolean => r.cls >= ROAD.primary && r.cls <= ROAD.residential && !r.cobble && !r.bus && !r.air && !r.ramp;

export function flagsOf(r: Road): number {
  return (r.oneway ? FLAG.oneway : 0) | (r.cobble ? FLAG.cobble : 0) | (r.bridge ? FLAG.bridge : 0) | (r.tunnel ? FLAG.tunnel : 0) | (r.street ? FLAG.street : 0) | (r.bus ? FLAG.bus : 0);
}

/** Normal de uma faixa: perpendicular ao comprimento e à largura, para cima. */
function upNormal(a: V3, b: V3, l: V3): V3 {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2];
  const vx = l[0] - a[0],
    vy = l[1] - a[1],
    vz = l[2] - a[2];
  const n: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  return n[1] < 0 ? [-n[0], -n[1], -n[2]] : n;
}

/**
 * Faixa ao longo de `pts` (x, y, z) entre as distâncias laterais `off0` e `off1` (negativo = esquerda).
 * `y` dá a altura de cada lado (o terreno, ou o tabuleiro da ponte). `skip(i)` corta pedaços.
 */
export function ribbon(
  chunks: ChunkSet,
  target: 'roads' | 'buildings',
  pts: V3[],
  off0: number,
  off1: number,
  y: (x: number, z: number, i: number) => number,
  attr: readonly [number, number, number, number],
  skip?: (i: number) => boolean,
  uvAcross = true
): void {
  const n = pts.length;
  if (n < 2) return;
  const side: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0],
      tz = b[2] - a[2];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    side.push([-tz, tx]); // esquerda
  }
  let dist = 0;
  for (let i = 0; i + 1 < n; i++) {
    const p = pts[i],
      q = pts[i + 1];
    const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
    if (skip?.(i) || len < 0.01) {
      dist += len;
      continue;
    }
    const parts = chunks.at((p[0] + q[0]) / 2, (p[2] + q[2]) / 2);
    if (!parts) {
      dist += len;
      continue;
    }
    const m = parts[target];
    const corner = (k: number, off: number): V3 => {
      const P = pts[k],
        s = side[k];
      const x = P[0] - s[0] * off,
        z = P[2] - s[1] * off;
      return [x, y(x, z, k), z];
    };
    const A = corner(i, off0),
      B = corner(i, off1),
      C = corner(i + 1, off1),
      D = corner(i + 1, off0);
    const nrm = upNormal(A, D, B);
    const u0 = uvAcross ? 0 : off0,
      u1 = uvAcross ? 1 : off1;
    m.quad(
      [A, B, C, D],
      nrm,
      [
        [u0, dist],
        [u1, dist],
        [u1, dist + len],
        [u0, dist + len]
      ],
      attr
    );
    dist += len;
  }
}

/** Parede vertical ao longo de `pts` a uma distância lateral (lancil, muro do tabuleiro). */
export function sideWall(
  chunks: ChunkSet,
  target: 'roads' | 'buildings',
  pts: V3[],
  off: number,
  y0: (x: number, z: number, i: number) => number,
  y1: (x: number, z: number, i: number) => number,
  attr: readonly [number, number, number, number],
  skip?: (i: number) => boolean,
  inward = false
): void {
  const n = pts.length;
  let dist = 0;
  for (let i = 0; i + 1 < n; i++) {
    const p = pts[i],
      q = pts[i + 1];
    const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
    if (skip?.(i) || len < 0.01) {
      dist += len;
      continue;
    }
    const parts = chunks.at((p[0] + q[0]) / 2, (p[2] + q[2]) / 2);
    if (!parts) {
      dist += len;
      continue;
    }
    const tx = (q[0] - p[0]) / len,
      tz = (q[2] - p[2]) / len;
    const sx = -tz,
      sz = tx; // esquerda
    const ax = p[0] - sx * off,
      az = p[2] - sz * off,
      bx = q[0] - sx * off,
      bz = q[2] - sz * off;
    // normal para fora da via
    const out = off < 0 !== inward;
    const nrm: V3 = out ? [sx, 0, sz] : [-sx, 0, -sz];
    const ya0 = y0(ax, az, i),
      yb0 = y0(bx, bz, i + 1),
      ya1 = y1(ax, az, i),
      yb1 = y1(bx, bz, i + 1);
    parts[target].quad(
      [
        [ax, ya0, az],
        [bx, yb0, bz],
        [bx, yb1, bz],
        [ax, ya1, az]
      ],
      nrm,
      [
        [dist / 4, ya0 / 4],
        [(dist + len) / 4, yb0 / 4],
        [(dist + len) / 4, yb1 / 4],
        [dist / 4, ya1 / 4]
      ],
      attr
    );
    dist += len;
  }
}

/**
 * As vias em polilinhas por bloco (o jogo monta a faixa, os passeios e os lancis, src/cidade/gen/roads.ts):
 * cada segmento fica no bloco do seu ponto do meio (como as faixas faziam), com um ponto de contexto em cada
 * ponta para a direção dos cantos sair igual, e a altura do terreno nos cantos.
 */
function roadPlans(chunks: ChunkSet, pts: V3[], attr: readonly [number, number, number, number], half: number, lift: number, sw: number, terrainAt: (x: number, z: number) => number, skip: (i: number) => boolean, cross = 0.06, wet?: (x: number, z: number) => boolean): void {
  const n = pts.length;
  if (n < 2) return;
  const flat = new Float32Array(n * 2);
  pts.forEach((p, i) => ((flat[i * 2] = p[0]), (flat[i * 2 + 1] = p[2])));
  const side = sideVectors(flat);
  const at = (k: number, off: number) => terrainAt(flat[k * 2] - side[k][0] * off, flat[k * 2 + 1] - side[k][1] * off);
  // os cantos da faixa: no máximo 6% de inclinação de través a partir do eixo (com a grelha de 4 m, a borda de uma
  // rua estreita na encosta lia o vértice de fora, e a faixa saía torta)
  const edge = (k: number, off: number) => {
    const c = at(k, 0),
      e = at(k, off),
      lim = cross * Math.abs(off);
    return c + Math.max(-lim, Math.min(lim, e - c));
  };
  // a borda de fora dos passeios: no máximo 10% de través a partir do lancil (antes ia até ao terreno de verdade, e
  // na encosta o passeio virava uma rampa: as "rampas brancas" do Dragão e de Miragaia nos pares da Fase 6). O resto
  // da diferença fica para o terreno (que sobe por cima da borda) ou para o muro que o jogo desenha por baixo dela
  const outer = (k: number, off: number) => {
    const c = edge(k, Math.sign(off) * half),
      e = at(k, off),
      lim = 0.1 * sw + 0.03;
    return c + Math.max(-lim, Math.min(lim, e - c));
  };
  let dist = 0;
  let i = 0;
  while (i < n - 1) {
    const mid = (k: number) => chunks.at((flat[k * 2] + flat[k * 2 + 2]) / 2, (flat[k * 2 + 1] + flat[k * 2 + 3]) / 2);
    const segLen = (k: number) => Math.hypot(flat[k * 2 + 2] - flat[k * 2], flat[k * 2 + 3] - flat[k * 2 + 1]);
    const parts = mid(i);
    if (!parts) {
      dist += segLen(i);
      i++;
      continue;
    }
    // os segmentos seguidos que caem no mesmo bloco
    let j = i;
    while (j + 1 < n - 1 && mid(j + 1) === parts) j++;
    const k0 = Math.max(0, i - 1),
      k1 = Math.min(n - 1, j + 2);
    const ctxPrev = k0 < i,
      ctxNext = k1 > j + 1;
    const idx: number[] = [];
    for (let k = k0; k <= k1; k++) idx.push(k);
    const take = (f: (k: number) => number) => Float32Array.from(idx, f);
    const segs = j - i + 1;
    const skipBits = new Uint8Array(Math.ceil(segs / 8));
    for (let s = 0; s < segs; s++) if (skip(i + s)) skipBits[s >> 3] |= 1 << (s & 7);
    // sem passeio do lado de um rio (a água do curso estreito debaixo do meio do passeio em 40% dos pontos ou mais): o
    // Maracanã e o Joana entre as faixas das avenidas ficavam debaixo dos dois passeios (bits 4 e 64 da planta, ver
    // src/cidade/gen/roads.ts)
    let bits = 0;
    if (sw && wet) {
      let l = 0,
        r = 0,
        tot = 0;
      for (let k = i; k <= j + 1; k++) {
        const o = half + sw / 2;
        if (wet(flat[k * 2] + side[k][0] * o, flat[k * 2 + 1] + side[k][1] * o)) l++;
        if (wet(flat[k * 2] - side[k][0] * o, flat[k * 2 + 1] - side[k][1] * o)) r++;
        tot++;
      }
      if (l >= tot * 0.4) bits |= 4;
      if (r >= tot * 0.4) bits |= 64;
    }
    parts.roadPlans.push({
      attr: [attr[0], attr[1] | bits, attr[2], attr[3]],
      half,
      lift,
      sw,
      dist0: dist,
      ctxPrev,
      ctxNext,
      pts: Float32Array.from(idx.flatMap(k => [flat[k * 2], flat[k * 2 + 1]])),
      hL: take(k => edge(k, -half)),
      hR: take(k => edge(k, half)),
      oL: sw ? take(k => outer(k, -(half + sw))) : null,
      oR: sw ? take(k => outer(k, half + sw)) : null,
      skip: skipBits
    });
    for (let s = i; s <= j; s++) dist += segLen(s);
    i = j + 1;
  }
}

export function buildRoads(profiled: Profiled[], roads: Road[], terrain: Terrain, chunks: ChunkSet, osm: Pick<OsmData, 'crossings' | 'furniture' | 'signals'>): { segments: number; props: number } {
  let props = 0;
  const putProp = (x: number, y: number, z: number, yaw: number, code: number) => {
    const parts = chunks.at(x, z);
    if (!parts) return;
    parts.lamps.push(x - parts.ox, y, z - parts.oz, yaw + code);
    props++;
  };
  // cruzamentos: nós do OSM usados por mais de uma via (ou mais de uma vez)
  const use = new Map<number, number>();
  const widest = new Map<number, number>();
  for (const r of roads) {
    if (r.cls > ROAD.steps) continue;
    for (const id of r.nodes) {
      use.set(id, (use.get(id) || 0) + 1);
      widest.set(id, Math.max(widest.get(id) || 0, r.width));
    }
  }
  const junctions: [number, number, number][] = []; // x, z, raio
  for (const r of roads)
    r.nodes.forEach((id, k) => {
      if ((use.get(id) || 0) > 1) junctions.push([r.pts[k][0], r.pts[k][1], (widest.get(id) || 6) / 2 + 2.6]);
    });
  // grelha de 20 m para achar cruzamentos perto rápido
  const grid = new Map<string, [number, number, number][]>();
  const gk = (x: number, z: number) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
  for (const j of junctions) {
    const k = gk(j[0], j[1]);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k)!.push(j);
  }
  const nearJunction = (x: number, z: number, extra: number): boolean => {
    const cx = Math.floor(x / 20),
      cz = Math.floor(z / 20);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) for (const [jx, jz, r] of grid.get(`${cx + dx},${cz + dz}`) || []) if (Math.hypot(x - jx, z - jz) < r + extra) return true;
    return false;
  };
  // água em (x, z): o peso dos pontos com água à volta (os cursos estreitos em fita, terrain.stream, e o tipo de chão
  // água: os rios largos, os canais e o mar; o Maracanã na Tijuca é um rio largo do OSM)
  const S = terrain.stream;
  const G = terrain.ground;
  const wetAt = S
    ? (x: number, z: number): boolean => {
        const fx = (x - terrain.x0) / terrain.step,
          fz = (z - terrain.z0) / terrain.step;
        const i = Math.floor(fx),
          j = Math.floor(fz);
        if (i < 0 || j < 0 || i >= terrain.nx - 1 || j >= terrain.nz - 1) return false;
        const tx = fx - i,
          tz = fz - j,
          nx = terrain.nx;
        const w = (k: number, f: number) => (Number.isNaN(S[k]) && G[k] !== GROUND.water ? 0 : f);
        return w(i + nx * j, (1 - tx) * (1 - tz)) + w(i + 1 + nx * j, tx * (1 - tz)) + w(i + nx * (j + 1), (1 - tx) * tz) + w(i + 1 + nx * (j + 1), tx * tz) >= 0.3;
      }
    : undefined;
  let segments = 0;
  for (const { road, pts } of profiled) {
    const lift = liftOf(road.cls, road.id);
    const half = road.width / 2;
    const ground = (x: number, z: number) => terrain.at(x, z) + lift;
    // as faixas (até 8) e, nos bits 16 e 32, a ciclofaixa pintada à esquerda e à direita do sentido da via
    // e, nos caminhos pedonais, o asfalto (64) e a partilha com as bicicletas (128)
    const walk = road.cls === ROAD.footway || road.cls === ROAD.pedestrian;
    const attr = [road.cls, flagsOf(road), Math.min(8, road.lanes) | (road.cycleL ? 16 : 0) | (road.cycleR ? 32 : 0) | (walk && road.paved ? 64 : 0) | (walk && road.paved && road.sharedBike ? 128 : 0), Math.min(255, Math.round(road.width * 4))] as const;
    // asfalto, paralelepípedo ou via-férrea (os carris e as marcas são desenhados no shader pela classe), com
    // os passeios e o lancil nas ruas da cidade: tudo em polilinhas que o jogo monta (gen/roads.ts)
    const street = urbanStreet(road);
    const SW = road.cls <= ROAD.secondary ? 3 : 2.2;
    const skip = (i: number) => {
      const p = pts[i],
        q = pts[i + 1];
      return nearJunction((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, 0);
    };
    // (os caminhos pedonais seguem o chão também de través: não aplanam o terreno). Seguem-no como o jogo o desenha (os
    // triângulos da grelha de 4 m, e não a altura bilinear), de 2 em 2 m e sem limite de través: com pontos de 4 em 4 m,
    // a altura bilinear e o limite de 60% de través, o chão rompia os caminhos dos jardins e os passeios mapeados à parte
    // nas encostas (o Palácio de Cristal: caminhos aos pedaços por baixo da relva)
    if (road.cls === ROAD.footway && terrain.atTri) {
      const dense: V3[] = [];
      pts.forEach((p, i) => {
        if (i) {
          const q = pts[i - 1];
          const n = Math.ceil(Math.hypot(p[0] - q[0], p[2] - q[2]) / 2);
          for (let k = 1; k < n; k++) dense.push([q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n, q[2] + ((p[2] - q[2]) * k) / n]);
        }
        dense.push(p);
      });
      const tri = terrain.atTri;
      // (o salto de um cruzamento conta pelos pontos de origem: um troço novo entre dois de origem herda o deles)
      const orig: number[] = [];
      pts.forEach((p, i) => {
        if (i) {
          const q = pts[i - 1];
          const n = Math.ceil(Math.hypot(p[0] - q[0], p[2] - q[2]) / 2);
          for (let k = 1; k < n; k++) orig.push(i - 1);
        }
        orig.push(i);
      });
      roadPlans(chunks, dense, attr, half, lift, 0, (x, z) => tri(x, z), k => skip(Math.min(pts.length - 2, orig[k])), 100);
    } else roadPlans(chunks, pts, attr, half, lift, street ? SW : 0, (x, z) => terrain.at(x, z), skip, road.cls === ROAD.footway ? 0.6 : 0.06, wetAt);
    void ground;
    segments += pts.length - 1;
    // candeeiros também nas ruas de paralelepípedo e nas de peões (sem passeio: não entravam na regra de baixo, e de noite
    // o centro histórico ficava às escuras; nas fotos de noite de São Bento e das Flores as ruas estão todas acesas)
    if (!street && !road.bridge && !road.tunnel && !road.air && (road.cobble || road.cls === ROAD.pedestrian) && road.cls <= ROAD.pedestrian) {
      let acc = 10 + (road.id % 9);
      let sideSign = road.id % 2 ? 1 : -1;
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i],
          q = pts[i + 1];
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
        acc += len;
        if (acc < 26) continue;
        acc = 0;
        const tx = (q[0] - p[0]) / (len || 1),
          tz = (q[2] - p[2]) / (len || 1);
        const off = sideSign * (half + 0.25);
        sideSign = -sideSign;
        const x = p[0] - tz * off,
          z = p[2] + tx * off;
        if (nearJunction(x, z, 1)) continue;
        const parts = chunks.at(x, z);
        if (!parts) continue;
        parts.lamps.push(x - parts.ox, terrain.at(x, z) + 0.05, z - parts.oz, Math.atan2(-tz, tx) + (off > 0 ? Math.PI : 0) + (historicWeight(x, z) < 0.15 ? PROP.lampModern : 0));
      }
    }
    // passeios com lancil
    if (street) {
      // candeeiros
      let acc = 14 + (road.id % 11);
      let sideSign = 1;
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i],
          q = pts[i + 1];
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
        acc += len;
        if (acc < 28) continue;
        acc = 0;
        const tx = (q[0] - p[0]) / (len || 1),
          tz = (q[2] - p[2]) / (len || 1);
        const off = sideSign * (half + SW - 0.5);
        sideSign = -sideSign;
        const x = p[0] - tz * off,
          z = p[2] + tx * off;
        if (nearJunction(x, z, 1)) continue;
        const parts = chunks.at(x, z);
        if (!parts) continue;
        // fora dos centros históricos, o candeeiro moderno (coluna alta com braço); no centro, o de ferro
        parts.lamps.push(x - parts.ox, terrain.at(x, z) + 0.25, z - parts.oz, Math.atan2(-tz, tx) + (off > 0 ? Math.PI : 0) + (historicWeight(x, z) < 0.15 ? PROP.lampModern : 0));
        // uma papeleira presa a cada terceiro candeeiro; MUPIs com publicidade de vez em quando
        if ((road.id + i) % 3 === 0) putProp(x + tx * 0.9, terrain.at(x, z) + 0.25, z + tz * 0.9, Math.atan2(-tz, tx) + (off > 0 ? Math.PI : 0), PROP.bin);
        else if ((road.id * 7 + i) % 5 === 0) putProp(x - tx * 2.5, terrain.at(x, z) + 0.25, z - tz * 2.5, Math.atan2(-tz, tx) + (off > 0 ? Math.PI / 2 : -Math.PI / 2), PROP.mupi);
      }
      // pilaretes de ferro na beira do passeio, na Baixa e no centro histórico
      if (road.cls >= ROAD.secondary && historicWeight(pts[0][0], pts[0][2]) > 0.35) {
        let run = road.id % 3;
        for (let i = 0; i + 1 < pts.length; i++) {
          const p = pts[i],
            q = pts[i + 1];
          const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
          if (len < 0.01) continue;
          const tx = (q[0] - p[0]) / len,
            tz = (q[2] - p[2]) / len;
          for (; run < len; run += 2.6) {
            const cx = p[0] + tx * run,
              cz = p[2] + tz * run;
            if (nearJunction(cx, cz, 2)) continue;
            for (const sgn of [-1, 1]) {
              const off = sgn * (half + 0.32);
              putProp(cx - tz * off, terrain.at(cx, cz) + 0.25, cz + tx * off, Math.atan2(-tz, tx), PROP.bollard);
            }
          }
          run -= len;
        }
      }
    }
    // ruas estreitas do centro histórico (sem passeio): lanternas de ferro presas às fachadas
    if (!urbanStreet(road) && road.cls >= ROAD.secondary && road.cls <= ROAD.pedestrian && road.cls !== ROAD.rail && !road.tunnel && !road.bridge) {
      let acc = 9 + (road.id % 7);
      let sideSign = road.id % 2 ? 1 : -1;
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i],
          q = pts[i + 1];
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
        acc += len;
        if (acc < 22) continue;
        acc = 0;
        if (historicWeight(p[0], p[2]) < 0.05) continue;
        const tx = (q[0] - p[0]) / (len || 1),
          tz = (q[2] - p[2]) / (len || 1);
        const off = sideSign * (half + 0.35);
        sideSign = -sideSign;
        const x = p[0] - tz * off,
          z = p[2] + tx * off;
        if (nearJunction(x, z, -1)) continue;
        const parts = chunks.at(x, z);
        if (!parts) continue;
        parts.lamps.push(x - parts.ox, terrain.at(x, z), z - parts.oz, Math.atan2(-tz, tx) + (off > 0 ? Math.PI : 0) + WALL_LAMP);
      }
    }
    // nome da rua: no ponto do meio
    if (road.name && road.cls <= ROAD.pedestrian && pts.length >= 2) {
      const mid = pts[Math.floor(pts.length / 2)],
        nxt = pts[Math.min(pts.length - 1, Math.floor(pts.length / 2) + 1)];
      const parts = chunks.at(mid[0], mid[2]);
      if (parts && !parts.labels.some(l => l.name === road.name && Math.hypot(l.x + parts.ox - mid[0], l.z + parts.oz - mid[2]) < 120))
        parts.labels.push({ name: road.name, x: mid[0] - parts.ox, z: mid[2] - parts.oz, angle: Math.atan2(nxt[2] - mid[2], nxt[0] - mid[0]), kind: 0 });
    }
  }
  // passadeiras: zebras de 3,4 m por cima da via, nos nós com passadeira
  let zebras = 0;
  for (const { road, pts } of profiled) {
    if (road.cls > ROAD.service || road.bridge || road.tunnel || road.cls === ROAD.rail || road.cls === ROAD.tram) continue;
    road.nodes.forEach((id, k) => {
      if (!osm.crossings.has(id)) return;
      const [x, z] = road.pts[k];
      const [ax, az] = road.pts[Math.max(0, k - 1)],
        [bx, bz] = road.pts[Math.min(road.pts.length - 1, k + 1)];
      const l = Math.hypot(bx - ax, bz - az);
      if (l < 0.5) return;
      const tx = (bx - ax) / l,
        tz = (bz - az) / l;
      const lift = liftOf(road.cls, road.id) + 0.012;
      const y = (px: number, pz: number) => terrain.at(px, pz) + lift;
      const half = road.width / 2;
      const parts = chunks.at(x, z);
      if (!parts) return;
      // os quatro cantos (o mesmo desenho de genCrossing): -esq, -dir, +dir, +esq
      const sx = -tz,
        sz = tx;
      const c = (s: number, off: number) => y(x + tx * 1.7 * s - sx * off, z + tz * 1.7 * s - sz * off);
      parts.crossings.push({ x, z, tx, tz, half, lanes: Math.min(255, road.lanes), width4: Math.min(255, Math.round(road.width * 4)), y: [c(-1, -half), c(-1, half), c(1, half), c(1, -half)] });
      zebras++;
    });
    void pts;
  }
  // semáforos: um poste em cada berma, virado para quem chega
  const near = (x: number, z: number): { tx: number; tz: number; half: number } | null => {
    let best = Infinity,
      out: { tx: number; tz: number; half: number } | null = null;
    for (const r of roads) {
      if (r.cls > ROAD.residential || r.bridge || r.tunnel) continue;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i],
          [bx, bz] = r.pts[i + 1];
        if (Math.min(ax, bx) > x + 12 || Math.max(ax, bx) < x - 12 || Math.min(az, bz) > z + 12 || Math.max(az, bz) < z - 12) continue;
        const vx = bx - ax,
          vz = bz - az;
        const l2 = vx * vx + vz * vz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2));
        const d = Math.hypot(ax + vx * t - x, az + vz * t - z);
        if (d < best) {
          best = d;
          const l = Math.sqrt(l2);
          out = { tx: vx / l, tz: vz / l, half: r.width / 2 };
        }
      }
    }
    return best < 6 ? out : null;
  };
  for (const s of osm.signals) {
    // o ponto do semáforo, para o trânsito (o jogo liga-o ao cruzamento mais perto)
    const sp = chunks.at(s.x, s.z);
    if (sp) sp.signals.push(s.x - sp.ox, s.z - sp.oz);
    const r = near(s.x, s.z);
    if (!r) continue;
    for (const sgn of [-1, 1]) {
      const off = sgn * (r.half + 0.9);
      const x = s.x - r.tz * off,
        z = s.z + r.tx * off;
      // o poste à direita de quem chega, antes do cruzamento, com as luzes viradas para ele
      const yaw = Math.atan2(-r.tz, r.tx) + (sgn < 0 ? Math.PI : 0);
      putProp(x + r.tx * sgn * 1.5, terrain.at(x, z) + 0.25, z + r.tz * sgn * 1.5, yaw, PROP.signal);
    }
  }
  // as placas de STOP e de cedência de passagem: na ponta da via que chega a um cruzamento com uma via mais importante
  // e sem semáforo (a menos de 25 m), 4 m antes dele, à direita de quem chega, virada para ele; STOP quando a outra é
  // primária ou secundária, ou duas classes acima
  {
    const SG = 25;
    const sigGrid = new Set<string>();
    for (const s of osm.signals) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) sigGrid.add(`${Math.floor(s.x / SG) + dx},${Math.floor(s.z / SG) + dz}`);
    const best = new Map<number, number>();
    for (const r of roads) {
      if (r.cls > ROAD.service || r.bridge || r.tunnel) continue;
      for (const id of [r.nodes[0], r.nodes[r.nodes.length - 1]]) best.set(id, Math.min(best.get(id) ?? 99, r.cls));
      for (let k = 1; k + 1 < r.nodes.length; k++) best.set(r.nodes[k], Math.min(best.get(r.nodes[k]) ?? 99, r.cls));
    }
    for (const r of roads) {
      if (r.cls < ROAD.tertiary || r.cls > ROAD.service || r.bridge || r.tunnel || r.air || r.rail || r.pts.length < 2) continue;
      for (const end of [0, 1]) {
        // o sentido único que sai do cruzamento por esta ponta não precisa de placa
        if ((r.oneway === 1 && end === 0) || (r.oneway === -1 && end === 1)) continue;
        const n = r.nodes.length;
        const id = end ? r.nodes[n - 1] : r.nodes[0];
        if ((use.get(id) || 0) < 2) continue;
        // a classe da via mais importante no nó (se for esta, não há placa)
        const other = best.get(id) ?? 99;
        if (other >= r.cls) continue;
        const [jx, jz] = end ? r.pts[n - 1] : r.pts[0];
        if (sigGrid.has(`${Math.floor(jx / SG)},${Math.floor(jz / SG)}`)) continue;
        const [ox, oz] = end ? r.pts[n - 2] : r.pts[1];
        const L = Math.hypot(jx - ox, jz - oz);
        if (L < 6) continue;
        // o sentido de quem chega (do vértice anterior para o cruzamento)
        const dx = (jx - ox) / L,
          dz = (jz - oz) / L;
        const back = Math.min(4 + (widest.get(id) || 6) / 2, L - 1);
        const off = r.width / 2 + 0.8;
        const x = jx - dx * back - dz * off,
          z = jz - dz * back + dx * off;
        const stop = other <= ROAD.secondary || r.cls - other >= 2;
        putProp(x, terrain.at(x, z) + 0.15, z, Math.atan2(-dx, -dz), stop ? PROP.stop : PROP.yield);
      }
    }
  }
  // as placas de direção (o painel verde das avenidas do Rio, o azul do Porto): nas vias primárias e secundárias, 35 m
  // antes de um cruzamento com outra via importante, à direita de quem chega
  {
    const major = new Map<number, number>();
    for (const r of roads) {
      if (r.cls > ROAD.tertiary || r.bridge || r.tunnel || r.air) continue;
      for (const id of r.nodes) major.set(id, (major.get(id) ?? 0) + 1);
    }
    const code = city().guideSigns === 'blue' ? PROP.guideBlue : PROP.guideGreen;
    for (const r of roads) {
      if (r.cls < ROAD.primary || r.cls > ROAD.secondary || r.bridge || r.tunnel || r.air || r.rail || r.pts.length < 2) continue;
      for (const end of [0, 1]) {
        if ((r.oneway === 1 && end === 0) || (r.oneway === -1 && end === 1)) continue;
        const n = r.nodes.length;
        const id = end ? r.nodes[n - 1] : r.nodes[0];
        if ((major.get(id) ?? 0) < 2) continue;
        // 35 m para trás ao longo da via, a partir do cruzamento
        const pts = end ? r.pts : [...r.pts].reverse();
        let need = 35,
          k = pts.length - 1;
        let x = pts[k][0],
          z = pts[k][1],
          dx = 0,
          dz = 0;
        while (k > 0) {
          const [ax, az] = pts[k - 1];
          const L = Math.hypot(x - ax, z - az);
          if (L > 0.01) (dx = (x - ax) / L), (dz = (z - az) / L);
          if (L >= need) {
            x -= dx * need;
            z -= dz * need;
            need = 0;
            break;
          }
          need -= L;
          x = ax;
          z = az;
          k--;
        }
        if (need > 0 || (!dx && !dz)) continue;
        const off = r.width / 2 + 1.2;
        const px = x - dz * off,
          pz = z + dx * off;
        putProp(px, terrain.at(px, pz) + 0.1, pz, Math.atan2(-dx, -dz), code);
      }
    }
  }
  // os camelôs: bancas com guarda-sol nas ruas de pedestres (uma parte delas, `vendors` da cidade), a cada ~12 m,
  // alternando os lados
  if (city().vendors) {
    const rnd = (id: number, k: number) => {
      const x = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    for (const r of roads) {
      if (r.cls !== ROAD.pedestrian || r.bridge || r.tunnel || r.pts.length < 2 || r.width < 4) continue;
      if (rnd(r.id, 1) >= city().vendors!) continue;
      let carry = 5,
        k = 0;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i],
          [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.01) continue;
        const dx = (bx - ax) / L,
          dz = (bz - az) / L;
        let s = carry;
        for (; s < L; s += 12, k++) {
          const sgn = k % 2 ? 1 : -1;
          const off = sgn * (r.width / 2 - 1);
          const x = ax + dx * s - dz * off,
            z = az + dz * s + dx * off;
          putProp(x, terrain.at(x, z), z, Math.atan2(dz * sgn, -dx * sgn), PROP.stall);
        }
        carry = s - L;
      }
    }
    // e no passeio de uma parte das ruas de comércio (secundárias e terciárias, `vendorsMain`): uma banca a cada ~30 m,
    // alternando os lados, fora dos cruzamentos (Madureira, Icaraí: os camelôs ocupam meio passeio)
    for (const r of roads) {
      if ((r.cls !== ROAD.secondary && r.cls !== ROAD.tertiary) || r.bridge || r.tunnel || r.pts.length < 2 || !urbanStreet(r)) continue;
      if (rnd(r.id, 2) >= (city().vendorsMain ?? 0)) continue;
      const SW = r.cls <= ROAD.secondary ? 3 : 2.2;
      let carry = 8,
        k = 0;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i],
          [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.01) continue;
        const dx = (bx - ax) / L,
          dz = (bz - az) / L;
        let s = carry;
        for (; s < L; s += 30, k++) {
          const sgn = k % 2 ? 1 : -1;
          const off = sgn * (r.width / 2 + SW * 0.62);
          const x = ax + dx * s - dz * off,
            z = az + dz * s + dx * off;
          if (nearJunction(x, z, 3)) continue;
          putProp(x, terrain.at(x, z) + 0.25, z, Math.atan2(dz * sgn, -dx * sgn), PROP.stall);
        }
        carry = s - L;
      }
    }
  }
  // bancos, papeleiras, pilaretes e paragens do OSM
  for (const f of osm.furniture) {
    const r = f.kind === 'bus' || f.kind === 'bench' ? near(f.x, f.z) : null;
    const yaw = r ? Math.atan2(-r.tz, r.tx) : 0;
    putProp(f.x, terrain.at(f.x, f.z) + 0.25, f.z, yaw, PROP[f.kind === 'bus' ? 'bus' : f.kind]);
  }
  void zebras;
  // grafo das vias em terra (os tabuleiros entram em bridges.ts)
  for (const road of roads) {
    if (!onGraph(road) || road.bridge || road.tunnel) continue;
    addGraph(chunks, road, road.pts.map(([x, z]) => terrain.at(x, z)));
  }
  return { segments, props };
}

/** Arestas de uma via no grafo (cada aresta no bloco do primeiro nó). */
export function addGraph(chunks: ChunkSet, road: Road, ys: number[]): void {
  const ow = road.oneway === 1 ? 1 : road.oneway === -1 ? 2 : 0;
  for (let k = 0; k + 1 < road.nodes.length; k++) {
    const [ax, az] = road.pts[k],
      [bx, bz] = road.pts[k + 1];
    const parts = chunks.at(ax, az);
    if (!parts) continue;
    const a = chunks.node(parts, road.nodes[k], ax, ys[k], az);
    const b = chunks.node(parts, road.nodes[k + 1], bx, ys[k + 1], bz);
    parts.graph.edges.push(a, b);
    // nas linhas de carril, o campo das faixas leva o tipo de linha (RAIL); o segundo byte leva a mão única
    // (bits 0-1), se há passeio (bit 2) e a meia largura da faixa em meios metros (bits 3-7: os peões)
    const sw = urbanStreet(road) && !road.bridge && !road.tunnel ? 4 : 0;
    const half = Math.min(31, Math.round(road.width));
    // o quarto byte: a velocidade máxima em km/h / 2 (até 127) e, no bit 7, só ônibus (o BRT)
    parts.graph.info.push(road.cls, road.rail ? 0 : ow | sw | (half << 3), road.rail ? road.rail : Math.min(255, road.lanes), Math.min(127, Math.round(road.maxspeed / 2)) | (road.bus ? 128 : 0));
  }
}
