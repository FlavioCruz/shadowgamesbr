/**
 * Muros de cais: onde a linha da costa ou o contorno de uma área de água encontra terra urbana bem mais alta que a
 * água, um muro de pedra vertical do fundo até à altura do cais. Sem eles, a grelha do terreno (4 m) fazia de cada
 * cais uma rampa clara até à água (as margens do Douro e da baía pareciam morros de areia).
 *
 * O muro fica do lado da terra, com a face na linha da água e o topo largo (a cantaria do cais) a cobrir a rampa
 * da grelha. Praias, matas, rochedos e relvados ficam sem muro.
 */
import { GROUND } from '../../src/cidade/data/format.ts';
import { CELL } from '../../src/cidade/data/atlas.ts';
import { WATER_LEVEL } from '../../src/cidade/data/geo.ts';
import type { Terrain } from './terrain.ts';
import type { ChunkSet } from './chunks.ts';
import type { P2, Area } from './osm.ts';

/** Passo da amostragem ao longo da linha da água e largura do topo do muro (m). */
const STEP = 4;
const WIDTH = 4.5;
/** O cais tem de ficar pelo menos isto acima da água (m). */
const MIN_RISE = 1.2;
/** Largura do cais calçado atrás do muro, onde o chão sem dado seria mato (m). */
const APRON = 10;

export function buildQuays(terrain: Terrain, chunks: ChunkSet, coastlines: P2[][], areas: Area[], color: readonly [number, number, number], grassIsUrban = false): number {
  const gAt = (x: number, z: number) => {
    const i = Math.max(0, Math.min(terrain.nx - 1, Math.round((x - terrain.x0) / terrain.step))),
      j = Math.max(0, Math.min(terrain.nz - 1, Math.round((z - terrain.z0) / terrain.step)));
    return i + terrain.nx * j;
  };
  const isWater = (x: number, z: number) => terrain.ground[gAt(x, z)] === GROUND.water;
  const level = (x: number, z: number) => {
    const v = terrain.wl?.[gAt(x, z)];
    return v !== undefined && !Number.isNaN(v) ? v : WATER_LEVEL;
  };
  const lines: P2[][] = [...coastlines];
  for (const a of areas) if (a.kind === 'water') lines.push([...a.outer, a.outer[0]], ...a.holes.map(h => [...h, h[0]]));
  let made = 0;
  for (const line of lines)
    for (let s = 0; s + 1 < line.length; s++) {
      const [ax, az] = line[s],
        [bx, bz] = line[s + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.5) continue;
      const tx = (bx - ax) / len,
        tz = (bz - az) / len;
      const n = Math.max(1, Math.round(len / STEP));
      for (let k = 0; k < n; k++) {
        const t0 = (k * len) / n,
          t1 = ((k + 1) * len) / n;
        const mx = ax + tx * ((t0 + t1) / 2),
          mz = az + tz * ((t0 + t1) / 2);
        // de que lado está a terra: a água de um lado (a 3 m) e terra do outro
        let side = 0;
        for (const sg of [-1, 1]) {
          const lx = mx - tz * sg * 3,
            lz = mz + tx * sg * 3;
          const wx = mx + tz * sg * 3,
            wz = mz - tx * sg * 3;
          if (!isWater(lx, lz) && isWater(wx, wz)) side = sg;
        }
        if (!side) continue;
        // só cais em terra urbana (praias, matas e rochedos ficam como estão); nas cidades em que o chão sem dado é
        // mato (o Rio), a orla urbana também é relvado
        const lx = mx - tz * side * 3,
          lz = mz + tx * side * 3;
        const lg = terrain.ground[gAt(lx, lz)];
        if (lg !== GROUND.urban && lg !== GROUND.yard && lg !== GROUND.yardCovered && !(grassIsUrban && lg === GROUND.grass)) continue;
        let land = -Infinity;
        for (const d of [2, 3.5, 5]) land = Math.max(land, terrain.at(mx - tz * side * d, mz + tx * side * d));
        const wl = level(mx + tz * side * 3, mz - tx * side * 3);
        if (land - wl < MIN_RISE) continue;
        const parts = chunks.at(mx, mz);
        if (!parts) continue;
        // a face na linha da água, o resto para dentro da terra
        const cx = mx - tz * side * (WIDTH / 2),
          cz = mz + tx * side * (WIDTH / 2);
        const bottom = wl - 2.5;
        parts.buildings.box(cx, bottom, cz, tx, tz, t1 - t0 + 0.2, WIDTH, land + 0.12 - bottom, [...color, CELL.muralha] as const);
        made++;
        // atrás do muro, o cais é calçado: nas cidades em que o chão sem dado é mato, o cais do Caju era um gramado
        if (grassIsUrban)
          for (let d = 2; d <= APRON; d += 2)
            for (const u of [-0.5, 0, 0.5]) {
              const k = gAt(mx - tz * side * d + tx * u * (t1 - t0), mz + tx * side * d + tz * u * (t1 - t0));
              if (terrain.ground[k] === GROUND.grass) terrain.ground[k] = GROUND.urban;
            }
      }
    }
  return made;
}
