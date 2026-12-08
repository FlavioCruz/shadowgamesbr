/**
 * As ruas a partir das polilinhas (como os prédios a partir das plantas): a faixa, os passeios com o lancil e
 * as passadeiras. O mesmo desenho que o gerador fazia (pipeline/cidade/roads.ts, ribbon e sideWall), agora a
 * partir de pouco mais do que os pontos da via e a altura do terreno nos cantos de cada faixa, que vêm no
 * bloco: os mapas ficam com uma fração do tamanho (as malhas das ruas eram três quartos dos bytes).
 */
import { ROAD } from '../data/format.ts';
import { MeshBuilder, type V3 } from './mesh.ts';

/** Os bits das flags das vias (o mesmo FLAG de pipeline/cidade/roads.ts; o shader das ruas lê-os). */
export const RFLAG = { oneway: 1, cobble: 2, sidewalk: 4, bridge: 8, tunnel: 16, street: 32, curb: 64 } as const;

/**
 * Um troço de via dentro de um bloco. Os pontos são do mundo (x, z); o primeiro e o último podem ser só de
 * contexto (servem para a direção dos cantos, como na via inteira, mas não se desenha o segmento até eles).
 */
export interface RoadPlan {
  /** classe, flags, faixas, largura × 4 (o atributo da faixa). */
  attr: [number, number, number, number];
  half: number;
  lift: number;
  /** Largura de cada passeio (0: sem passeio). */
  sw: number;
  /** Distância ao longo da via no primeiro ponto desenhado (o v das texturas). */
  dist0: number;
  ctxPrev: boolean;
  ctxNext: boolean;
  /** x, z por ponto. */
  pts: Float32Array;
  /** O terreno nos cantos: à esquerda e à direita da faixa (± meia largura) e, com passeio, na borda de fora. */
  hL: Float32Array;
  hR: Float32Array;
  oL: Float32Array | null;
  oR: Float32Array | null;
  /** Um bit por segmento: sem passeio nem lancil (perto de um cruzamento). */
  skip: Uint8Array;
}

/** Passadeira: zebra de 3,4 m por cima da faixa. */
export interface Crossing {
  x: number;
  z: number;
  tx: number;
  tz: number;
  half: number;
  lanes: number;
  width4: number;
  /** A altura dos quatro cantos (já com o desvio por cima da faixa): -esq, -dir, +dir, +esq. */
  y: [number, number, number, number];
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

/** Os vetores para a esquerda em cada ponto (média das direções dos dois segmentos, como em ribbon). */
export function sideVectors(pts: ArrayLike<number>): [number, number][] {
  const n = pts.length / 2;
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1),
      b = Math.min(n - 1, i + 1);
    let tx = pts[b * 2] - pts[a * 2],
      tz = pts[b * 2 + 1] - pts[a * 2 + 1];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    out.push([-tz, tx]);
  }
  return out;
}

const WALK = [ROAD.footway, RFLAG.sidewalk, 0, 0] as const;
const CURB = [ROAD.footway, RFLAG.curb, 0, 0] as const;

/** Monta um troço: a faixa, e (se tem passeio) os dois passeios e os dois lancis. Nas plantas, os bits do passeio e do
 * lancil (4 e 64) do segundo byte dizem que não há passeio à esquerda ou à direita (um rio ao lado da faixa: o Maracanã
 * entre as duas faixas da avenida ficava debaixo dos passeios); a faixa leva o byte sem eles. */
export function genRoad(plan: RoadPlan, m: MeshBuilder): void {
  const noL = (plan.attr[1] & RFLAG.sidewalk) !== 0,
    noR = (plan.attr[1] & RFLAG.curb) !== 0;
  const p = noL || noR ? { ...plan, attr: [plan.attr[0], plan.attr[1] & ~(RFLAG.sidewalk | RFLAG.curb), plan.attr[2], plan.attr[3]] as RoadPlan['attr'] } : plan;
  const n = p.pts.length / 2;
  if (n < 2) return;
  const P = p.pts;
  const side = sideVectors(P);
  const first = p.ctxPrev ? 1 : 0,
    last = p.ctxNext ? n - 2 : n - 1;
  const corner = (k: number, off: number, y: number): V3 => [P[k * 2] - side[k][0] * off, y, P[k * 2 + 1] - side[k][1] * off];
  // a faixa (u de 0 a 1 de um lado ao outro, v ao longo)
  let dist = p.dist0;
  for (let i = first; i < last; i++) {
    const len = Math.hypot(P[i * 2 + 2] - P[i * 2], P[i * 2 + 3] - P[i * 2 + 1]);
    if (len < 0.01) {
      dist += len;
      continue;
    }
    const A = corner(i, -p.half, p.hL[i] + p.lift),
      B = corner(i, p.half, p.hR[i] + p.lift),
      C = corner(i + 1, p.half, p.hR[i + 1] + p.lift),
      D = corner(i + 1, -p.half, p.hL[i + 1] + p.lift);
    m.quad([A, B, C, D], upNormal(A, D, B), [[0, dist], [1, dist], [1, dist + len], [0, dist + len]], p.attr);
    dist += len;
  }
  if (!p.sw || !p.oL || !p.oR) return;
  const top = 0.25;
  for (const sgn of [-1, 1]) {
    // sem passeio deste lado (o rio ao lado): fica só o lancil, que é a beira do canal
    const bare = sgn < 0 ? noL : noR;
    // o passeio (u = a distância ao eixo, como no gerador)
    const off0 = sgn < 0 ? -(p.half + p.sw) : p.half,
      off1 = sgn < 0 ? -p.half : p.half + p.sw;
    const y0 = (k: number) => (sgn < 0 ? p.oL![k] : p.hR[k]) + top,
      y1 = (k: number) => (sgn < 0 ? p.hL[k] : p.oR![k]) + top;
    dist = p.dist0;
    for (let i = first; i < (bare ? first : last); i++) {
      const len = Math.hypot(P[i * 2 + 2] - P[i * 2], P[i * 2 + 3] - P[i * 2 + 1]);
      if (len < 0.01 || (p.skip[(i - first) >> 3] >> ((i - first) & 7)) & 1) {
        dist += len;
        continue;
      }
      const A = corner(i, off0, y0(i)),
        B = corner(i, off1, y1(i)),
        C = corner(i + 1, off1, y1(i + 1)),
        D = corner(i + 1, off0, y0(i + 1));
      m.quad([A, B, C, D], upNormal(A, D, B), [[off0, dist], [off1, dist], [off1, dist + len], [off0, dist + len]], WALK);
      dist += len;
    }
    // a borda de fora do passeio: um muro de granito para baixo (o passeio fica quase plano na encosta; onde o
    // terreno desce, vê-se o muro de suporte; onde sobe, o terreno tapa-o)
    if (!bare) {
      const oo = sgn * (p.half + p.sw);
      const ho = sgn < 0 ? p.oL : p.oR;
      dist = p.dist0;
      for (let i = first; i < last; i++) {
        const qx = P[i * 2 + 2],
          qz = P[i * 2 + 3],
          px = P[i * 2],
          pz = P[i * 2 + 1];
        const len = Math.hypot(qx - px, qz - pz);
        if (len < 0.01 || (p.skip[(i - first) >> 3] >> ((i - first) & 7)) & 1) {
          dist += len;
          continue;
        }
        const A = corner(i, oo, ho[i] + top),
          B = corner(i + 1, oo, ho[i + 1] + top);
        const tx = (qx - px) / len,
          tz = (qz - pz) / len;
        // as duas faces (a de dentro fica por baixo do passeio)
        for (const nrm of [[-tz, 0, tx], [tz, 0, -tx]] as V3[])
          m.quad(
            [
              [A[0], A[1] - 2.5, A[2]],
              [B[0], B[1] - 2.5, B[2]],
              B,
              A
            ],
            nrm,
            [
              [dist / 4, (A[1] - 2.5) / 4],
              [(dist + len) / 4, (B[1] - 2.5) / 4],
              [(dist + len) / 4, B[1] / 4],
              [dist / 4, A[1] / 4]
            ],
            CURB
          );
        dist += len;
      }
    }
    // o lancil: a parede da faixa ao passeio (com a normal por segmento, como em sideWall)
    const off = sgn * p.half;
    const h = sgn < 0 ? p.hL : p.hR;
    dist = p.dist0;
    for (let i = first; i < last; i++) {
      const qx = P[i * 2 + 2],
        qz = P[i * 2 + 3],
        px = P[i * 2],
        pz = P[i * 2 + 1];
      const len = Math.hypot(qx - px, qz - pz);
      if (len < 0.01 || (p.skip[(i - first) >> 3] >> ((i - first) & 7)) & 1) {
        dist += len;
        continue;
      }
      const tx = (qx - px) / len,
        tz = (qz - pz) / len;
      const sx = -tz,
        sz = tx;
      const ax = px - sx * off,
        az = pz - sz * off,
        bx = qx - sx * off,
        bz = qz - sz * off;
      const nrm: V3 = off < 0 ? [sx, 0, sz] : [-sx, 0, -sz];
      const ya0 = h[i] + p.lift,
        yb0 = h[i + 1] + p.lift,
        ya1 = h[i] + top,
        yb1 = h[i + 1] + top;
      m.quad(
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
        CURB
      );
      // sem passeio (o rio ao lado): a parede do canal, virada para fora e até 2,5 m abaixo da faixa
      if (bare)
        m.quad(
          [
            [bx, yb0 - 2.5, bz],
            [ax, ya0 - 2.5, az],
            [ax, ya1, az],
            [bx, yb1, bz]
          ],
          [-nrm[0], 0, -nrm[2]],
          [
            [(dist + len) / 4, (yb0 - 2.5) / 4],
            [dist / 4, (ya0 - 2.5) / 4],
            [dist / 4, ya1 / 4],
            [(dist + len) / 4, yb1 / 4]
          ],
          CURB
        );
      dist += len;
    }
  }
}

/** Monta uma passadeira (a zebra é desenhada no shader pela classe). */
export function genCrossing(c: Crossing, m: MeshBuilder): void {
  const p0: [number, number] = [c.x - c.tx * 1.7, c.z - c.tz * 1.7],
    p1: [number, number] = [c.x + c.tx * 1.7, c.z + c.tz * 1.7];
  const s: [number, number] = [-c.tz, c.tx];
  const at = (p: [number, number], off: number, y: number): V3 => [p[0] - s[0] * off, y, p[1] - s[1] * off];
  const A = at(p0, -c.half, c.y[0]),
    B = at(p0, c.half, c.y[1]),
    C = at(p1, c.half, c.y[2]),
    D = at(p1, -c.half, c.y[3]);
  m.quad([A, B, C, D], upNormal(A, D, B), [[0, 0], [1, 0], [1, 3.4], [0, 3.4]], [ROAD.crossing, 0, c.lanes, c.width4]);
}
