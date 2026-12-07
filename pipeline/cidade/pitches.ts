/**
 * As marcas dos campos de jogos (leisure=pitch do OSM): cada campo quase retangular vira um pormenor do bloco
 * (DETAIL.pitch) no meio dele, virado ao longo do lado maior. O tamanho leva o desporto nos milhões, a largura nos
 * milhares e o comprimento nas unidades (em metros inteiros): o jogo desenha a relva às riscas e as linhas do futebol,
 * o campo de ténis ou o piso do polidesportivo. Vistos de cima eram relva lisa (pares aéreos da Fase 6).
 */
import { DETAIL } from '../../src/cidade/data/format.ts';
import type { ChunkSet } from './chunks.ts';
import type { Pitch } from './osm.ts';
import { ringArea } from './osm.ts';
import type { Terrain } from './terrain.ts';

/** 0 futebol (e o que não diz), 1 ténis, 2 basquetebol, andebol, voleibol e polidesportivo. */
export const sportCode = (sport: string): number =>
  /tennis|padel/.test(sport) ? 1 : /basketball|handball|volleyball|multi|futsal/.test(sport) && !/soccer/.test(sport) ? 2 : 0;

export function buildPitches(pitches: Pitch[], terrain: Terrain, chunks: ChunkSet): number {
  let made = 0;
  for (const p of pitches) {
    const r = p.outer;
    if (r.length < 4) continue;
    // o eixo: o lado mais comprido do contorno
    let best = 0,
      ux = 1,
      uz = 0;
    for (let i = 0; i < r.length; i++) {
      const [ax, az] = r[i],
        [bx, bz] = r[(i + 1) % r.length];
      const l = Math.hypot(bx - ax, bz - az);
      if (l > best) (best = l), (ux = (bx - ax) / l), (uz = (bz - az) / l);
    }
    // o retângulo orientado: as projeções dos pontos no eixo e na perpendicular
    let a0 = Infinity,
      a1 = -Infinity,
      b0 = Infinity,
      b1 = -Infinity;
    for (const [x, z] of r) {
      const a = x * ux + z * uz,
        b = -x * uz + z * ux;
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      b0 = Math.min(b0, b);
      b1 = Math.max(b1, b);
    }
    let L = a1 - a0,
      W = b1 - b0;
    // só os quase retangulares (a planta enche 80% do retângulo) e de tamanho de campo
    if (Math.abs(ringArea(r)) < 0.8 * L * W || L < 12 || W < 7 || L > 140 || W > 100) continue;
    let yaw = Math.atan2(-uz, ux);
    if (W > L) {
      [L, W] = [W, L];
      yaw += Math.PI / 2;
    }
    const am = (a0 + a1) / 2,
      bm = (b0 + b1) / 2;
    const cx = am * ux - bm * uz,
      cz = am * uz + bm * ux;
    const parts = chunks.at(cx, cz);
    if (!parts) continue;
    // a altura: a média do chão no meio e nos cantos, um pouco acima (os campos são planos)
    const hs: number[] = [terrain.at(cx, cz)];
    for (const [sa, sb] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ])
      hs.push(terrain.at(cx + ((ux * sa * (a1 - a0)) / 2) * 0.8 - ((uz * sb * (b1 - b0)) / 2) * 0.8, cz + ((uz * sa * (a1 - a0)) / 2) * 0.8 + ((ux * sb * (b1 - b0)) / 2) * 0.8));
    const y = Math.max(...hs) + 0.04;
    parts.details.push(cx - parts.ox, y, cz - parts.oz, yaw, DETAIL.pitch, sportCode(p.sport) * 1e6 + Math.round(W) * 1000 + Math.round(L));
    made++;
  }
  return made;
}
