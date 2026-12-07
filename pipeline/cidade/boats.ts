/**
 * Os barcos amarrados nas marinas (leisure=marina do OSM): lugares em filas ao longo do lado comprido da marina (um
 * barco a cada 4,5 m, filas a 16 m, com o passadiço ao meio), só onde o casco inteiro fica na água; 45% ocupados, uns
 * veleiros (com mastro) e outros lanchas, de 7 a 14 m. Cada um é um pormenor do bloco (DETAIL.boat ou sailboat, o
 * tamanho é o comprimento), à cota do mar. Vistas de cima, as marinas do Freixo e da Glória estavam vazias.
 */
import { DETAIL, GROUND } from '../../src/cidade/data/format.ts';
import { CELL } from '../../src/cidade/data/atlas.ts';
import type { ChunkSet } from './chunks.ts';
import { pointInRing, type Ring } from './osm.ts';
import type { Terrain } from './terrain.ts';

const h = (a: number, b: number, k: number) => {
  const x = Math.sin(a * 12.9898 + b * 78.233 + k * 37.719) * 43758.5453;
  return x - Math.floor(x);
};

export function buildBoats(marinas: Ring[], terrain: Terrain, chunks: ChunkSet): number {
  const waterAt = (x: number, z: number) => {
    const i = Math.round((x - terrain.x0) / terrain.step),
      j = Math.round((z - terrain.z0) / terrain.step);
    return i >= 0 && j >= 0 && i < terrain.nx && j < terrain.nz && terrain.ground[i + j * terrain.nx] === GROUND.water;
  };
  let made = 0;
  for (const r of marinas) {
    if (r.length < 3) continue;
    // o eixo das filas: o lado mais comprido
    let best = 0,
      ux = 1,
      uz = 0;
    for (let i = 0; i < r.length; i++) {
      const [ax, az] = r[i],
        [bx, bz] = r[(i + 1) % r.length];
      const l = Math.hypot(bx - ax, bz - az);
      if (l > best) (best = l), (ux = (bx - ax) / l), (uz = (bz - az) / l);
    }
    const vx = -uz,
      vz = ux;
    let a0 = Infinity,
      a1 = -Infinity,
      b0 = Infinity,
      b1 = -Infinity;
    for (const [x, z] of r) {
      const a = x * ux + z * uz,
        b = x * vx + z * vz;
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      b0 = Math.min(b0, b);
      b1 = Math.max(b1, b);
    }
    if ((a1 - a0) * (b1 - b0) > 400000) continue; // um polígono enorme (a baía inteira) não é uma marina
    for (let b = b0 + 8; b < b1 - 6; b += 16) {
      // o passadiço da fila: de onde começa a onde acaba a água dos barcos dela
      let pa0 = Infinity,
        pa1 = -Infinity;
      for (let a = a0 + 3; a < a1 - 3; a += 4.5) {
        const px = a * ux + b * vx,
          pz = a * uz + b * vz;
        if (!pointInRing(px, pz, r) || !waterAt(px, pz)) continue;
        pa0 = Math.min(pa0, a);
        pa1 = Math.max(pa1, a);
        if (h(a, b, 1) > 0.45) continue;
        // as duas filas de cada passadiço: os barcos de um lado e do outro, de proa para ele
        for (const side of [-1, 1]) {
          const L = 7 + h(a, b + side, 2) * 7;
          const cb = b + side * (L / 2 + 0.8);
          const x = a * ux + cb * vx,
            z = a * uz + cb * vz;
          if (!pointInRing(x, z, r)) continue;
          const bowx = x - vx * side * L * 0.5,
            bowz = z - vz * side * L * 0.5,
            sternx = x + vx * side * L * 0.5,
            sternz = z + vz * side * L * 0.5;
          if (!waterAt(x, z) || !waterAt(bowx, bowz) || !waterAt(sternx, sternz)) continue;
          const parts = chunks.at(x, z);
          if (!parts) continue;
          // a proa para o passadiço (o modelo tem a proa em +z local)
          const yaw = Math.atan2(-vx * side, -vz * side);
          parts.details.push(x - parts.ox, 0, z - parts.oz, yaw, h(a, b, side + 5) < 0.4 ? DETAIL.sailboat : DETAIL.boat, L);
          made++;
        }
      }
      if (pa1 - pa0 > 10) {
        const am = (pa0 + pa1) / 2;
        const cx = am * ux + b * vx,
          cz = am * uz + b * vz;
        const parts = chunks.at(cx, cz);
        // o passadiço flutuante: tábuas cinzentas de 2,2 m, 35 cm acima da água
        if (parts) parts.buildings.box(cx, -0.3, cz, ux, uz, pa1 - pa0 + 4, 2.2, 0.65, [150, 142, 128, CELL.betao] as const);
      }
    }
  }
  return made;
}
