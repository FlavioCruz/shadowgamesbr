/**
 * As cercas do OSM (Fase 6, rua): redes de arame, gradis de ferro, rails de proteção e sebes. Cada troço da linha
 * é cortado em painéis iguais de ~2,75 m (os rails de 4 m), cada um um pormenor do bloco (DETAIL) com o rumo, no
 * chão do meio do painel; o tamanho leva o comprimento nas unidades e a altura, em décimos de metro, nas dezenas
 * (comprimento + 10 × altura em dm). A arrumação final (tidy.ts) tira os painéis que caem na faixa de rodagem, nos
 * trilhos ou dentro de um prédio.
 *
 * Só se veem, não fazem colisão: os parques e os campos cercados no OSM raramente têm os portões marcados, e o
 * jogador ficaria preso de fora (ou de dentro).
 */
import { DETAIL } from '../../src/cidade/data/format.ts';
import type { ChunkSet } from './chunks.ts';
import type { Fence } from './osm.ts';
import type { Terrain } from './terrain.ts';
import { city } from './city.ts';

export const FENCE_KINDS: ReadonlySet<number> = new Set([DETAIL.fence, DETAIL.railing, DETAIL.guardRail, DETAIL.hedge]);

/** O tamanho de um painel: comprimento (< 10 m) + 10 × altura em décimos de metro. */
export const fenceSize = (len: number, h: number): number => Math.round(h * 10) * 10 + Math.min(len, 9.99);

export function buildFences(fences: Fence[], terrain: Terrain, chunks: ChunkSet): { panels: number; km: Record<string, number> } {
  let panels = 0;
  const km: Record<string, number> = {};
  const railing = city().fenceRailing ?? 0.5;
  for (const f of fences) {
    // a cerca sem tipo: gradil ou rede, sorteado pela linha inteira (a mesma cerca não muda a meio)
    const kind = f.kind === 'fence' ? (((f.id * 2654435761) >>> 0) % 1000 < railing * 1000 ? 'railing' : 'chain') : f.kind;
    const code = kind === 'chain' ? DETAIL.fence : kind === 'railing' ? DETAIL.railing : kind === 'guard' ? DETAIL.guardRail : DETAIL.hedge;
    const target = kind === 'guard' ? 4 : 2.75;
    for (let i = 0; i + 1 < f.pts.length; i++) {
      const [ax, az] = f.pts[i],
        [bx, bz] = f.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 0.5) continue;
      const n = Math.max(1, Math.round(L / target)),
        len = L / n;
      const dx = (bx - ax) / L,
        dz = (bz - az) / L;
      // o painel corre ao longo do x local: rumo tal que x local = (dx, dz)
      const yaw = Math.atan2(-dz, dx);
      for (let k = 0; k < n; k++) {
        const x = ax + dx * len * (k + 0.5),
          z = az + dz * len * (k + 0.5);
        const parts = chunks.at(x, z);
        if (!parts) continue;
        // o chão mais baixo do painel (a rede desce até lá; o lado de cima enterra-se)
        const y = Math.min(terrain.at(x - dx * len * 0.5, z - dz * len * 0.5), terrain.at(x, z), terrain.at(x + dx * len * 0.5, z + dz * len * 0.5));
        parts.details.push(x - parts.ox, y, z - parts.oz, yaw, code, fenceSize(len, f.height));
        panels++;
      }
      km[kind] = (km[kind] ?? 0) + L / 1000;
    }
  }
  return { panels, km };
}
