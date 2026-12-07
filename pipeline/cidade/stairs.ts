/**
 * As escadas (`highway=steps`): degraus de verdade sobre o perfil da via, que antes era só uma rampa com riscas.
 * Cada degrau é uma caixa (o topo é o patamar, a frente é o espelho, os lados fecham) com o topo à altura mais alta
 * do perfil no seu troço (o patamar nunca fica abaixo da rampa nem do terreno). O número de degraus vem do OSM
 * (`step_count`) ou da altura (17 cm cada).
 *
 * A Escadaria Selarón (o mosaico do OSM: o nome ou o nome alternativo): os patamares em pastilha vermelha, os
 * espelhos às cores e as muretas dos dois lados forradas de mosaico (CELL.mosaico, desenhado no shader).
 *
 * Para se pisar: um tabuleiro (deck) em escada ao longo dos degraus, dois pontos por patamar à mesma altura (o chão
 * do jogo escolhe o mais alto ao alcance do pé: sobe-se degrau a degrau, sem os pés entrarem na pedra).
 */
import { CELL } from '../../src/cidade/data/atlas.ts';
import { ROAD, DECK } from '../../src/cidade/data/format.ts';
import type { Profiled } from './terrain.ts';
import type { ChunkSet } from './chunks.ts';
import { city } from './city.ts';

const RISER = 0.17;

export function buildStairs(profiled: Profiled[], chunks: ChunkSet): { stairs: number; steps: number } {
  const stone = city().stairs === 'granito' ? ([150, 146, 140, CELL.granito + 128] as const) : ([198, 194, 186, CELL.betao + 128] as const);
  let stairs = 0,
    steps = 0;
  for (const { road, pts } of profiled) {
    if (road.cls !== ROAD.steps || road.bridge || road.tunnel || pts.length < 2) continue;
    // o comprimento ao longo do caminho e a altura em cada ponto
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    const L = acc[acc.length - 1];
    let lo = Infinity,
      hi = -Infinity;
    for (const p of pts) (lo = Math.min(lo, p[1])), (hi = Math.max(hi, p[1]));
    const H = Math.abs(pts[pts.length - 1][1] - pts[0][1]);
    if (L < 1.5 || hi - lo < 0.3) continue;
    const n = Math.max(2, Math.min(400, road.stepCount || Math.round(H / RISER)));
    const at = (s: number): [number, number, number, number, number] => {
      // posição, altura e direção em s
      let i = 1;
      while (i < acc.length - 1 && acc[i] < s) i++;
      const t = Math.min(1, Math.max(0, (s - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1])));
      const a = pts[i - 1],
        b = pts[i];
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (b[0] - a[0]) / len, (b[2] - a[2]) / len];
    };
    const w = road.width;
    const tread = L / n;
    const deck: number[] = [];
    // os patamares da Selarón: pastilha vermelha; os espelhos às cores; as muretas com mosaico misturado
    const RED = [196, 38, 30, CELL.mosaico + 128] as const;
    const RISERS = [
      [214, 170, 30],
      [30, 128, 60],
      [24, 70, 160],
      [196, 38, 30]
    ] as const;
    for (let k = 0; k < n; k++) {
      const s0 = k * tread,
        s1 = (k + 1) * tread;
      const [cx, , cz, dx, dz] = at((s0 + s1) / 2);
      // o topo do degrau: a altura mais alta do perfil no troço (+3 cm); a base enterrada
      let top = -Infinity,
        bot = Infinity;
      for (let q = 0; q <= 4; q++) {
        const y = at(s0 + ((s1 - s0) * q) / 4)[1];
        (top = Math.max(top, y)), (bot = Math.min(bot, y));
      }
      top += 0.03;
      bot -= 0.4;
      const [ax, , az] = at(s0 + 0.02),
        [bx, , bz] = at(s1 - 0.02);
      deck.push(ax, top, az, bx, top, bz);
      const parts = chunks.at(cx, cz);
      if (!parts) continue;
      const attr = road.mosaic ? ([...RISERS[k % RISERS.length], CELL.mosaico + 128] as const) : stone;
      parts.buildings.box(cx, bot, cz, dx, dz, tread + 0.02, w, top - bot, attr);
      // na Selarón, o patamar em vermelho por cima (a caixa do degrau leva a cor do espelho)
      if (road.mosaic) {
        parts.buildings.box(cx, top - 0.02, cz, dx, dz, tread + 0.02, w - 0.02, 0.025, RED);
        // as muretas dos dois lados (0,9 m acima do patamar, 25 cm de largura), em mosaico
        for (const side of [-1, 1]) {
          const ox = -dz * side * (w / 2 + 0.13),
            oz = dx * side * (w / 2 + 0.13);
          const wall = [[214, 170, 30], [30, 128, 60], [24, 70, 160], [196, 38, 30], [230, 228, 220]][(k * 7 + (side > 0 ? 3 : 0)) % 5];
          parts.buildings.box(cx + ox, bot, cz + oz, dx, dz, tread + 0.03, 0.26, top + 0.9 - bot, [wall[0], wall[1], wall[2], CELL.mosaico + 128] as const);
        }
      }
      steps++;
    }
    // o tabuleiro dos degraus, no bloco do primeiro
    const owner = chunks.at(deck[0], deck[2]);
    if (owner) owner.decks.push({ width: w, kind: DECK.foot, layer: 0, pts: Float32Array.from(deck.map((v, i) => (i % 3 === 0 ? v - owner.ox : i % 3 === 2 ? v - owner.oz : v))) });
    stairs++;
  }
  return { stairs, steps };
}
