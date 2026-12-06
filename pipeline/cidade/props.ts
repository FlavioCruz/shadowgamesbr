/**
 * Árvores (as do OSM, mais as que enchem parques, jardins e matas, fora de prédios e vias) e os nomes dos
 * bairros para o mapa.
 */
import type { Terrain, Profiled } from './terrain.ts';
import { rasterPolygon, segDist } from './terrain.ts';
import type { OsmData } from './osm.ts';
import type { ChunkSet } from './chunks.ts';
import { city } from './city.ts';
import { GROUND } from '../../src/cidade/data/format.ts';

function hash(i: number, j: number, s: number): number {
  let h = (i * 374761393 + j * 668265263 + s * 2147483647) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function buildProps(osm: OsmData, profiled: Profiled[], terrain: Terrain, chunks: ChunkSet): { trees: number } {
  const { nx, nz, x0, z0, step } = terrain;
  // ocupação: prédios e vias (as árvores não nascem em cima)
  const busy = new Uint8Array(nx * nz);
  for (const b of osm.buildings) rasterPolygon([b.outer], x0, z0, step, nx, nz, (i, j) => (busy[i + nx * j] = 1));
  for (const { road, pts } of profiled) {
    const r = road.width / 2 + 1.5;
    for (let s = 0; s + 1 < pts.length; s++) {
      const [ax, , az] = pts[s],
        [bx, , bz] = pts[s + 1];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - x0) / step)),
        i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + r - x0) / step));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - z0) / step)),
        j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + r - z0) / step));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (segDist(x0 + i * step, z0 + j * step, ax, az, bx, bz)[0] <= r) busy[i + nx * j] = 1;
    }
  }
  let trees = 0;
  const plant = (x: number, z: number, scale: number, kind: number, rot: number) => {
    const parts = chunks.at(x, z);
    if (!parts) return;
    parts.trees.push(x - parts.ox, terrain.at(x, z), z - parts.oz, scale, rot, kind);
    trees++;
  };
  const cfg = city().trees ?? {};
  const PALM = /arecaceae|palm|palmeira|roystonea|syagrus|cocos|phoenix|washingtonia|archontophoenix|livistona|dypsis|euterpe|butia/i;
  for (const t of osm.trees) {
    const taxon = `${t.tags.genus || ''} ${t.tags.species || ''} ${t.tags.taxon || ''} ${t.tags['species:pt'] || ''}`;
    const needle = /needle/.test(t.tags.leaf_type || '') || /pinus|cupressus|cedrus/i.test(taxon);
    const palm = PALM.test(taxon) || (!taxon.trim() && !needle && hash(Math.round(t.x), Math.round(t.z), 5) < (cfg.palms ?? 0));
    const h = parseFloat(t.tags.height || '');
    const sc = h > 2 && h < 40 ? h / 9 : 0.8 + hash(Math.round(t.x), Math.round(t.z), 3) * 0.5;
    plant(t.x, t.z, sc, palm ? 2 : needle ? 1 : 0, hash(Math.round(t.x), Math.round(t.z), 4) * 6.283);
  }
  // árvores de alinhamento nos passeios das ruas da cidade (uma a cada ~11 m, fora dos cruzamentos e longe
  // dos prédios)
  if (cfg.street || cfg.avenue) {
    const bld = new Uint8Array(nx * nz);
    for (const b of osm.buildings) rasterPolygon([b.outer], x0, z0, step, nx, nz, (i, j) => (bld[i + nx * j] = 1));
    const use = new Map<number, number>();
    for (const { road } of profiled) for (const id of road.nodes) use.set(id, (use.get(id) || 0) + 1);
    const ends: [number, number][] = [];
    for (const { road } of profiled) road.nodes.forEach((id, k) => (use.get(id) || 0) > 1 && ends.push(road.pts[k]));
    const JG = 20;
    const jgrid = new Map<string, [number, number][]>();
    for (const e of ends) {
      const k = `${Math.floor(e[0] / JG)},${Math.floor(e[1] / JG)}`;
      if (!jgrid.has(k)) jgrid.set(k, []);
      jgrid.get(k)!.push(e);
    }
    const nearJ = (x: number, z: number, r: number) => {
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) for (const [jx, jz] of jgrid.get(`${Math.floor(x / JG) + dx},${Math.floor(z / JG) + dz}`) ?? []) if (Math.hypot(jx - x, jz - z) < r) return true;
      return false;
    };
    for (const { road, pts } of profiled) {
      if (road.cls < 2 || road.cls > 5 || road.cobble || road.tunnel || road.bridge) continue;
      const share = road.cls <= 3 ? (cfg.avenue ?? 0) : (cfg.street ?? 0);
      if (hash(road.id % 100000, 1, 31) >= share) continue;
      const SW = road.cls <= 3 ? 3 : 2.2;
      const off = road.width / 2 + SW * 0.62;
      for (const side of [-1, 1]) {
        let acc = 5 + hash(road.id % 100000, side, 32) * 6;
        for (let i = 0; i + 1 < pts.length; i++) {
          const [ax, , az] = pts[i],
            [bx, , bz] = pts[i + 1];
          const len = Math.hypot(bx - ax, bz - az);
          if (len < 0.01) continue;
          const tx = (bx - ax) / len,
            tz = (bz - az) / len;
          for (; acc < len; acc += 9.5 + hash(Math.round(ax), Math.round(acc), 33) * 3) {
            const x = ax + tx * acc - tz * off * side,
              z = az + tz * acc + tx * off * side;
            const ci = Math.round((x - x0) / step),
              cj = Math.round((z - z0) / step);
            if (ci < 1 || cj < 1 || ci >= nx - 1 || cj >= nz - 1 || bld[ci + nx * cj] || nearJ(x, z, road.width / 2 + 7)) continue;
            if (hash(Math.round(x), Math.round(z), 34) < 0.12) continue; // falhas (uma árvore que caiu, uma garagem)
            // com a fachada colada ao passeio, a copa é mais pequena (não entra pelas janelas)
            const bx2 = Math.round((x - tz * side * 3 - x0) / step),
              bz2 = Math.round((z + tx * side * 3 - z0) / step);
            const tight = bx2 >= 0 && bz2 >= 0 && bx2 < nx && bz2 < nz && bld[bx2 + nx * bz2] === 1;
            const sc = (tight ? 0.5 : road.cls <= 3 ? 0.75 : 0.62) + hash(Math.round(x), Math.round(z), 35) * 0.35;
            plant(x, z, sc, 0, hash(Math.round(x), Math.round(z), 36) * 6.283);
          }
          acc -= len;
        }
      }
    }
  }
  // parques e matas: uma árvore a cada ~2-3 células livres, com sorteio estável
  for (const a of osm.areas) {
    if (a.kind !== 'park' && a.kind !== 'forest') continue;
    const forest = a.kind === 'forest';
    rasterPolygon([a.outer, ...a.holes], x0, z0, step, nx, nz, (i, j) => {
      if (busy[i + nx * j]) return;
      const r = hash(i, j, 7);
      if (r > (forest ? 0.32 : 0.13)) return;
      const x = x0 + (i + hash(i, j, 8) - 0.5) * step,
        z = z0 + (j + hash(i, j, 9) - 0.5) * step;
      const k = forest ? (hash(i, j, 11) < (cfg.forestNeedles ?? 0.45) ? 1 : 0) : hash(i, j, 11) < (cfg.parkPalms ?? 0) ? 2 : 0;
      plant(x, z, 0.75 + hash(i, j, 10) * 0.6, k, hash(i, j, 12) * 6.283);
    });
  }
  // as encostas por mapear (cidades com mato onde o OSM não diz nada): mata fechada a partir de um declive
  if (cfg.hillForest !== undefined) {
    const h = terrain.h;
    for (let j = 1; j < nz - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const k = i + nx * j;
        if (busy[k] || terrain.ground[k] !== GROUND.grass) continue;
        // a beira da água não é encosta: o declive até ao leito fazia uma fila de árvores em cada cais (o Caju)
        const g = terrain.ground;
        if (g[k - 1] === GROUND.water || g[k + 1] === GROUND.water || g[k - nx] === GROUND.water || g[k + nx] === GROUND.water) continue;
        const slope = Math.hypot(h[k + 1] - h[k - 1], h[k + nx] - h[k - nx]) / (2 * step);
        if (slope < cfg.hillForest) continue;
        terrain.ground[k] = GROUND.forest;
        if (hash(i, j, 21) > 0.3) continue;
        const x = x0 + (i + hash(i, j, 22) - 0.5) * step,
          z = z0 + (j + hash(i, j, 23) - 0.5) * step;
        plant(x, z, 0.75 + hash(i, j, 24) * 0.6, hash(i, j, 25) < (cfg.forestNeedles ?? 0.45) ? 1 : 0, hash(i, j, 26) * 6.283);
      }
  }
  // bairros
  for (const p of osm.places) {
    const parts = chunks.at(p.x, p.z);
    if (parts) parts.labels.push({ name: p.name, x: p.x - parts.ox, z: p.z - parts.oz, angle: 0, kind: 1 });
  }
  return { trees };
}
