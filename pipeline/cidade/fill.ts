/**
 * Prédios que faltam no OSM: em muitos bairros (no Rio, sobretudo) só uma parte dos prédios está mapeada, e
 * o resto do quarteirão fica um descampado. Aqui, ao longo das ruas de bairros construídos (uso do solo
 * residencial, comercial ou favela), põem-se lotes onde não há nada mapeado: frente de 8 a 12 m para a rua,
 * 12 a 20 m de fundo, sem tocar em prédios, vias, praças, parques ou água. Saem como prédios normais (o
 * estilo, a altura e a fachada vêm das mesmas regras).
 */
import type { Building, Road, Area, Ring, P2 } from './osm.ts';
import { pointInRing } from './osm.ts';
import { ROAD } from '../../src/cidade/data/format.ts';
import { rnd } from '../../src/cidade/gen/geom.ts';
import { city } from './city.ts';
import type { Terrain } from './terrain.ts';

const G = 25;

/** Grelha de objetos por caixa envolvente (para achar depressa o que está perto). */
class Grid<T> {
  private map = new Map<string, T[]>();
  add(x0: number, z0: number, x1: number, z1: number, v: T): void {
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++)
      for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) {
        const k = `${gx},${gz}`;
        let l = this.map.get(k);
        if (!l) this.map.set(k, (l = []));
        l.push(v);
      }
  }
  near(x0: number, z0: number, x1: number, z1: number): Set<T> {
    const out = new Set<T>();
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++)
      for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) for (const v of this.map.get(`${gx},${gz}`) ?? []) out.add(v);
    return out;
  }
}

const bbox = (r: Ring): [number, number, number, number] => {
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (const [x, z] of r) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
  return [x0, z0, x1, z1];
};

/** Distância de um ponto a um segmento. */
function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax,
    vz = bz - az;
  const l2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2));
  return Math.hypot(ax + vx * t - x, az + vz * t - z);
}

/** Dois polígonos convexos ou não: algum vértice de um dentro do outro, ou lados que se cruzam. */
function overlaps(a: Ring, b: Ring): boolean {
  if (a.some(([x, z]) => pointInRing(x, z, b)) || b.some(([x, z]) => pointInRing(x, z, a))) return true;
  const cross = (p: P2, q: P2, r: P2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      const p1 = a[i],
        p2 = a[(i + 1) % a.length],
        q1 = b[j],
        q2 = b[(j + 1) % b.length];
      if (cross(p1, p2, q1) * cross(p1, p2, q2) < 0 && cross(q1, q2, p1) * cross(q1, q2, p2) < 0) return true;
    }
  return false;
}

export function fillLots(buildings: Building[], roads: Road[], areas: Area[], terrain: Terrain): number {
  const cfg = city().fill;
  if (!cfg) return 0;
  // o que não se pode tocar
  // (o contorno e a caixa: a caixa descarta depressa os que nem se aproximam)
  const solid = new Grid<[Ring, number, number, number, number]>();
  for (const b of buildings) {
    const [x0, z0, x1, z1] = bbox(b.outer);
    solid.add(x0, z0, x1, z1, [b.outer, x0, z0, x1, z1]);
  }
  const open = new Grid<Area>();
  const built = new Grid<Area>();
  for (const a of areas) {
    const [x0, z0, x1, z1] = bbox(a.outer);
    if (a.kind === 'urban' || a.kind === 'informal') built.add(x0, z0, x1, z1, a);
    else open.add(x0, z0, x1, z1, a);
  }
  const inAreas = (g: Grid<Area>, x: number, z: number) => [...g.near(x, z, x, z)].some(a => pointInRing(x, z, a.outer) && !a.holes.some(h => pointInRing(x, z, h)));
  const roadGrid = new Grid<[number, number, number, number, number]>();
  for (const r of roads) {
    if (r.tunnel) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i],
        [bx, bz] = r.pts[i + 1];
      const half = r.width / 2 + (r.cls <= ROAD.service ? 2.2 : 0.6);
      roadGrid.add(Math.min(ax, bx) - half, Math.min(az, bz) - half, Math.max(ax, bx) + half, Math.max(az, bz) + half, [ax, az, bx, bz, half]);
    }
  }
  const onRoad = (x: number, z: number) => [...roadGrid.near(x, z, x, z)].some(([ax, az, bx, bz, half]) => segDist(x, z, ax, az, bx, bz) < half);

  const slopeAt = (x: number, z: number) => Math.hypot(terrain.at(x + 6, z) - terrain.at(x - 6, z), terrain.at(x, z + 6) - terrain.at(x, z - 6)) / 12;
  let made = 0;
  let id = 9e12; // ids que não existem no OSM
  for (const r of roads) {
    if (r.tunnel || r.bridge || r.cls > ROAD.service || r.cls === ROAD.motorway || r.cls === ROAD.trunk) continue;
    // as ruas de bairro contam como bairro construído, mesmo sem uso do solo no OSM
    const streetOfBlock = r.cls >= ROAD.primary && r.cls <= ROAD.residential;
    const setback = r.width / 2 + 2.6; // a rua e o passeio
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i],
        [bx, bz] = r.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 10) continue;
      const dx = (bx - ax) / len,
        dz = (bz - az) / len;
      for (const side of [-1, 1]) {
        const nx = -dz * side,
          nz = dx * side;
        let s = 3;
        while (s < len - 3) {
          const salt = Math.round(ax * 7 + az * 13 + s * 3 + side * 5);
          // na encosta, lotes de favela: pequenos e colados
          const hill = slopeAt(ax + dx * s + nx * (setback + 6), az + dz * s + nz * (setback + 6)) > 0.13;
          const w = hill ? 5 + rnd(salt, 1) * 3 : cfg.width[0] + rnd(salt, 1) * (cfg.width[1] - cfg.width[0]);
          const d = hill ? 6 + rnd(salt, 2) * 4 : cfg.depth[0] + rnd(salt, 2) * (cfg.depth[1] - cfg.depth[0]);
          if (s + w > len - 2) break;
          const p0: P2 = [ax + dx * s + nx * setback, az + dz * s + nz * setback];
          const ring: Ring = [
            p0,
            [p0[0] + dx * w, p0[1] + dz * w],
            [p0[0] + dx * w + nx * d, p0[1] + dz * w + nz * d],
            [p0[0] + nx * d, p0[1] + nz * d]
          ];
          const cx = p0[0] + dx * w * 0.5 + nx * d * 0.5,
            cz = p0[1] + dz * w * 0.5 + nz * d * 0.5;
          const [x0, z0, x1, z1] = bbox(ring);
          const probes: P2[] = [...ring, [cx, cz], [(ring[0][0] + ring[1][0]) / 2, (ring[0][1] + ring[1][1]) / 2], [(ring[2][0] + ring[3][0]) / 2, (ring[2][1] + ring[3][1]) / 2]];
          const ok =
            (streetOfBlock || inAreas(built, cx, cz)) &&
            !probes.some(([x, z]) => onRoad(x, z) || inAreas(open, x, z)) &&
            ![...solid.near(x0, z0, x1, z1)].some(([o, ox0, oz0, ox1, oz1]) => ox0 <= x1 && ox1 >= x0 && oz0 <= z1 && oz1 >= z0 && overlaps(ring, o));
          if (ok) {
            // a planta no sentido do contorno dos prédios (o pipeline orienta-a de novo)
            // na encosta sem andares marcados: a altura vem da regra das favelas
            const tags: Record<string, string> = { building: 'yes' };
            if (!hill) tags['building:levels'] = String(cfg.levels[0] + Math.floor(rnd(salt, 3) * (cfg.levels[1] - cfg.levels[0] + 1)));
            buildings.push({ id: id++, outer: ring, holes: [], tags, part: false });
            solid.add(x0, z0, x1, z1, [ring, x0, z0, x1, z1]);
            made++;
          }
          s += w + (hill ? 0.6 : 0.02);
        }
      }
    }
  }
  return made;
}
