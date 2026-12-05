/**
 * O mapa em raster da escala inteira (minimapa e mapa da viagem rápida): uma grelha de bytes com o tipo de
 * cada célula, gravada comprimida em `map.bin`. O jogo pinta as cores; assim o mapa existe por inteiro
 * antes de os blocos chegarem.
 */
import { MAP_KIND, ROAD, type Overview } from '../../src/games/a-invicta/data/format.ts';
import type { Terrain } from './terrain.ts';
import { rasterPolygon } from './terrain.ts';
import type { OsmData, P2 } from './osm.ts';

/** Classe da via → tipo no mapa. */
function roadKind(cls: number): number {
  if (cls === ROAD.rail || cls === ROAD.tram) return MAP_KIND.rail;
  if (cls <= ROAD.secondary) return MAP_KIND.major;
  if (cls <= ROAD.service) return MAP_KIND.minor;
  return MAP_KIND.path;
}

export function buildOverview(osm: OsmData, terrain: Terrain, step: number): Overview {
  const x0 = terrain.x0,
    z0 = terrain.z0;
  const w = Math.floor(((terrain.nx - 1) * terrain.step) / step) + 1,
    h = Math.floor(((terrain.nz - 1) * terrain.step) / step) + 1;
  const cells = new Uint8Array(w * h);
  // chão e água pelo relevo
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) cells[i + w * j] = terrain.at(x0 + i * step, z0 + j * step) < 0 ? MAP_KIND.water : MAP_KIND.land;
  const paint = (rings: P2[][], kind: number, overWater = false) =>
    rasterPolygon(rings, x0, z0, step, w, h, (i, j) => {
      const k = i + w * j;
      if (overWater || cells[k] !== MAP_KIND.water) cells[k] = kind;
    });
  for (const a of osm.areas) {
    const kind = a.kind === 'park' || a.kind === 'grass' || a.kind === 'forest' || a.kind === 'pitch' ? MAP_KIND.green : a.kind === 'sand' || a.kind === 'rock' ? MAP_KIND.sand : a.kind === 'plaza' ? MAP_KIND.path : -1;
    if (kind >= 0) paint([a.outer, ...a.holes], kind);
  }
  for (const b of osm.buildings) if (!b.part) paint([b.outer, ...b.holes], MAP_KIND.building);
  // vias por ordem de importância (as maiores por cima); as pontes passam por cima da água
  const order = [...osm.roads].filter(r => !r.tunnel).sort((a, b) => roadKind(a.cls) - roadKind(b.cls));
  for (const r of order) {
    const kind = roadKind(r.cls);
    const half = Math.max(step * 0.6, r.width / 2);
    for (let s = 0; s + 1 < r.pts.length; s++) {
      const [ax, az] = r.pts[s],
        [bx, bz] = r.pts[s + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.01) continue;
      const nx = (-(bz - az) / len) * half,
        nz = ((bx - ax) / len) * half;
      const ex = ((bx - ax) / len) * half * 0.5,
        ez = ((bz - az) / len) * half * 0.5;
      paint(
        [
          [
            [ax + nx - ex, az + nz - ez],
            [bx + nx + ex, bz + nz + ez],
            [bx - nx + ex, bz - nz + ez],
            [ax - nx - ex, az - nz - ez]
          ]
        ],
        kind,
        r.bridge
      );
    }
  }
  return { x0, z0, step, w, h, cells };
}

/** Cabeçalho de 24 bytes (w, h: u32; x0, z0, step: f32; folga) e as células. */
export function encodeOverview(o: Overview): Uint8Array {
  const out = new Uint8Array(24 + o.cells.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, o.w, true);
  v.setUint32(4, o.h, true);
  v.setFloat32(8, o.x0, true);
  v.setFloat32(12, o.z0, true);
  v.setFloat32(16, o.step, true);
  out.set(o.cells, 24);
  return out;
}
