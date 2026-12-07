/**
 * Os guarda-sóis das praias de mar (City.beachUmbrellas: a densidade; o Rio sim, o Porto não): nas áreas de areia
 * (natural=beach/sand), entre 12 e 55 m da água do mar, em manchas (mais gente perto dos postos, menos entre eles).
 * Cada um é um pormenor do bloco (DETAIL.umbrella) com o rumo e, no tamanho, o índice da cor (o jogo pinta a copa).
 * Vistas de cima, as praias de Copacabana e de Ipanema estavam vazias.
 */
import { DETAIL, GROUND } from '../../src/cidade/data/format.ts';
import type { ChunkSet } from './chunks.ts';
import { pointInRing, type Area } from './osm.ts';
import type { Terrain } from './terrain.ts';
import { city } from './city.ts';

const h = (a: number, b: number, k: number) => {
  const x = Math.sin(a * 12.9898 + b * 78.233 + k * 37.719) * 43758.5453;
  return x - Math.floor(x);
};

export function buildUmbrellas(areas: Area[], terrain: Terrain, chunks: ChunkSet): number {
  const density = city().beachUmbrellas ?? 0;
  if (!density) return 0;
  const sea = (x: number, z: number) => {
    const i = Math.round((x - terrain.x0) / terrain.step),
      j = Math.round((z - terrain.z0) / terrain.step);
    return i >= 0 && j >= 0 && i < terrain.nx && j < terrain.nz && terrain.ground[i + j * terrain.nx] === GROUND.water && terrain.at(x, z) < 0.5;
  };
  // a distância ao mar mais perto (até 60 m), em 16 direções a cada 4 m
  const toSea = (x: number, z: number) => {
    for (let r = 4; r <= 60; r += 4)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        if (sea(x + Math.cos(a) * r, z + Math.sin(a) * r)) return r;
      }
    return Infinity;
  };
  let made = 0;
  for (const a of areas) {
    if (a.kind !== 'sand') continue;
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const [x, z] of a.outer) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
    for (let z = z0 + 2; z < z1; z += 4)
      for (let x = x0 + 2; x < x1; x += 4) {
        // as manchas: a densidade sobe e desce ao longo da praia (os postos e os quiosques)
        const crowd = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(x * 0.013 + z * 0.009) * Math.cos(x * 0.004 - z * 0.011));
        if (h(x, z, 1) > density * crowd) continue;
        if (!pointInRing(x, z, a.outer)) continue;
        const d = toSea(x, z);
        if (d < 12 || d > 55) continue;
        const px = x + (h(x, z, 2) - 0.5) * 3,
          pz = z + (h(x, z, 3) - 0.5) * 3;
        const parts = chunks.at(px, pz);
        if (!parts) continue;
        parts.details.push(px - parts.ox, terrain.at(px, pz), pz - parts.oz, h(x, z, 4) * Math.PI * 2, DETAIL.umbrella, Math.floor(h(x, z, 5) * 8));
        made++;
      }
  }
  return made;
}
