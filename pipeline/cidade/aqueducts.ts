/**
 * Aquedutos de arcos (os Arcos da Lapa): o contorno que o OSM desenha como prédio (`historic=aqueduct`, ou ponte
 * de arco com `man_made=bridge`) vira arcaria: pilares e arcos de volta perfeita ao longo do eixo comprido do
 * contorno, em duas ordens quando passa dos 12 m, caiado de branco, com a cornija de cada ordem. Antes era um prédio
 * comprido de dois andares com janelas.
 *
 * A altura vem da definição da cidade (`aqueducts`, pelo nome) ou da tag `height`; o topo fica a essa altura acima
 * do chão mais baixo ao longo do eixo. O que corre por cima (o bonde de Santa Teresa) assenta no topo: clearance.ts
 * põe-no como exigência das pontes que cruzam o contorno.
 */
import { CELL } from '../../src/cidade/data/atlas.ts';
import type { V3 } from '../../src/cidade/gen/mesh.ts';
import type { Building, P2 } from './osm.ts';
import type { ChunkSet } from './chunks.ts';
import { city } from './city.ts';

export interface Aqueduct {
  name: string;
  ring: P2[];
  height: number;
  /** O eixo: o centro, a direção, o comprimento e a largura. */
  cx: number;
  cz: number;
  ux: number;
  uz: number;
  s0: number;
  s1: number;
  w0: number;
  w1: number;
  /** A cota do topo (preenchida com o chão, em clearance.ts). */
  top: number;
}

export const isAqueduct = (b: Building): boolean => b.tags.historic === 'aqueduct' || (b.tags.man_made === 'bridge' && b.tags['bridge:structure'] === 'arch');

/** O eixo comprido do contorno (componente principal) e a extensão ao longo dele e através. */
export function aqueductOf(b: Building): Aqueduct {
  const pts = b.outer;
  let cx = 0,
    cz = 0;
  for (const [x, z] of pts) (cx += x), (cz += z);
  cx /= pts.length;
  cz /= pts.length;
  let sxx = 0,
    szz = 0,
    sxz = 0;
  for (const [x, z] of pts) (sxx += (x - cx) ** 2), (szz += (z - cz) ** 2), (sxz += (x - cx) * (z - cz));
  const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const ux = Math.cos(ang),
    uz = Math.sin(ang);
  let s0 = Infinity,
    s1 = -Infinity,
    w0 = Infinity,
    w1 = -Infinity;
  for (const [x, z] of pts) {
    const s = (x - cx) * ux + (z - cz) * uz,
      w = -(x - cx) * uz + (z - cz) * ux;
    (s0 = Math.min(s0, s)), (s1 = Math.max(s1, s)), (w0 = Math.min(w0, w)), (w1 = Math.max(w1, w));
  }
  const name = b.tags.name ?? '';
  const def = (city().aqueducts ?? []).find(a => a.re.test(name));
  const height = def?.height ?? (parseFloat(b.tags.height ?? '') || 12);
  return { name, ring: pts, height, cx, cz, ux, uz, s0, s1, w0, w1, top: 0 };
}

/** A arcaria no bloco certo (cada tramo no bloco do seu meio). Devolve o número de arcos. */
export function buildAqueducts(list: Aqueduct[], ground: (x: number, z: number) => number, chunks: ChunkSet): number {
  // caiado: o reboco branco, parede cega (+128: sem vãos); com o betão, a fotografia cinzenta da textura deixava-o
  // cinzento-claro
  const tone = [246, 244, 236] as const;
  const A = [...tone, CELL.reboco + 128] as const;
  let arches = 0;
  for (const aq of list) {
    const L = aq.s1 - aq.s0;
    const D = Math.max(3, Math.min(12, aq.w1 - aq.w0));
    const wm = (aq.w0 + aq.w1) / 2;
    const at = (s: number, w: number, y: number): V3 => [aq.cx + aq.ux * s - aq.uz * w, y, aq.cz + aq.uz * s + aq.ux * w];
    const n = Math.max(1, Math.round(L / 12.9));
    const bay = L / n;
    const pw = bay * 0.3;
    const two = aq.height > 12;
    const tiers = two
      ? [
          { base: aq.top - aq.height, top: aq.top - aq.height * 0.42 },
          { base: aq.top - aq.height * 0.42, top: aq.top }
        ]
      : [{ base: aq.top - aq.height, top: aq.top }];
    const front = wm - D / 2,
      back = wm + D / 2;
    for (const [ti, tier] of tiers.entries()) {
      const cornice = 0.7;
      // na ordem de cima os arcos são mais baixos (e as aduelas mais estreitas)
      const span = bay - pw * (ti ? 0.8 : 1);
      const r = span / 2;
      const spring = tier.top - cornice - 0.6 - r;
      for (let k = 0; k <= n; k++) {
        const s = aq.s0 + k * bay;
        const [px, , pz] = at(s, wm, 0);
        const parts = chunks.at(px, pz);
        if (!parts) continue;
        const g = ti ? tier.base : Math.min(ground(px, pz), tier.base) - 1;
        parts.buildings.box(px, g, pz, aq.ux, aq.uz, bay - span + 0.02, D, tier.top - g, A);
        // a colisão dos pilares de baixo (o jogador passa pelos arcos, não pelos pilares)
        if (ti === 0) {
          const hp = (bay - span) / 2;
          const corners = [at(s - hp, front, 0), at(s + hp, front, 0), at(s + hp, back, 0), at(s - hp, back, 0)];
          parts.solids.push({ bottom: g, top: tier.top, pts: Float32Array.from(corners.flatMap(([x, , z]) => [x - parts.ox, z - parts.oz])) });
        }
      }
      for (let k = 0; k < n; k++) {
        const mid = aq.s0 + (k + 0.5) * bay;
        const [mx, , mz] = at(mid, wm, 0);
        const parts = chunks.at(mx, mz);
        if (!parts) continue;
        // onde o chão sobe até ao arco (a ponta da encosta), o vão fica cheio
        const g = ground(mx, mz);
        if (ti === 0 && g > spring - 1.5) {
          parts.buildings.box(mx, g - 1, mz, aq.ux, aq.uz, span, D, tier.top - g + 1, A);
          continue;
        }
        arches++;
        const N = 10;
        const arc = (j: number): [number, number] => {
          const a = Math.PI * (1 - j / N);
          return [mid + r * Math.cos(a), spring + r * Math.sin(a)];
        };
        for (let j = 0; j < N; j++) {
          const [s0, y0] = arc(j),
            [s1, y1] = arc(j + 1);
          // os tímpanos (as faces de cima do arco até à cornija), dos dois lados
          for (const [w, sgn] of [
            [front, -1],
            [back, 1]
          ] as const)
            parts.buildings.quad([at(s0, w, y0), at(s1, w, y1), at(s1, w, tier.top), at(s0, w, tier.top)], [-aq.uz * sgn, 0, aq.ux * sgn], [
              [s0 / 4, y0 / 4],
              [s1 / 4, y1 / 4],
              [s1 / 4, tier.top / 4],
              [s0 / 4, tier.top / 4]
            ], A);
          // o intradorso (a curva de baixo do arco), virado para o centro do arco
          const am = Math.PI * (1 - (j + 0.5) / N);
          const nrm: V3 = [-Math.cos(am) * aq.ux, -Math.sin(am), -Math.cos(am) * aq.uz];
          parts.buildings.quad([at(s0, front, y0), at(s1, front, y1), at(s1, back, y1), at(s0, back, y0)], nrm, [
            [0, j],
            [0, j + 1],
            [D / 4, j + 1],
            [D / 4, j]
          ], A);
        }
      }
      // a cornija da ordem, a todo o comprimento (por tramo, no bloco de cada um)
      for (let k = 0; k < n; k++) {
        const [mx, , mz] = at(aq.s0 + (k + 0.5) * bay, wm, 0);
        const parts = chunks.at(mx, mz);
        if (parts) parts.buildings.box(mx, tier.top - cornice, mz, aq.ux, aq.uz, bay + 0.02, D + 0.5, cornice, A);
      }
    }
  }
  return arches;
}
