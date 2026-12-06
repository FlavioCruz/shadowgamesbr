/**
 * Os prédios que o OSM não tem, do Overture Maps (tema "buildings": contornos detetados por IA nas imagens de
 * satélite pela Microsoft e pelo Google, licença ODbL). Baixados por `download.ts` com o programa oficial em
 * Python (python -m overturemaps.cli download ... -t building), para pipeline/cache/<cidade>/overture-<escala>.geojsonseq.
 *
 * Entram só os que não vêm do OSM (esses já cá estão), que não caem em cima de um prédio do OSM nem de uma
 * rua. Não trazem altura: a altura sai das mesmas regras dos prédios sem tags.
 */
import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import { project } from '../../src/cidade/data/geo.ts';
import { ROAD } from '../../src/cidade/data/format.ts';
import type { Building, Road, Ring, Area } from './osm.ts';
import { pointInRing, ringArea } from './osm.ts';

const G = 25;

/** As linhas de um ficheiro, lido aos bocados (o da Zona Sul do Rio passa dos 512 MB que cabem numa string). */
function* lines(file: URL): Generator<string> {
  const fd = openSync(file, 'r');
  const buf = Buffer.alloc(1 << 24);
  let rest = Buffer.alloc(0);
  try {
    for (;;) {
      const n = readSync(fd, buf, 0, buf.length, null);
      if (!n) break;
      const chunk = rest.length ? Buffer.concat([rest, buf.subarray(0, n)]) : buf.subarray(0, n);
      let start = 0;
      for (let i = chunk.indexOf(10); i !== -1; i = chunk.indexOf(10, start)) {
        yield chunk.toString('utf8', start, i);
        start = i + 1;
      }
      rest = Buffer.from(chunk.subarray(start));
    }
    if (rest.length) yield rest.toString('utf8');
  } finally {
    closeSync(fd);
  }
}

export function overtureBuildings(file: URL, osm: Building[], roads: Road[], areas: Area[] = []): { added: Building[]; skipped: number } {
  if (!existsSync(file)) return { added: [], skipped: 0 };
  // grelha dos prédios do OSM e das ruas
  const bgrid = new Map<string, Building[]>();
  const add = <T>(m: Map<string, T[]>, x0: number, z0: number, x1: number, z1: number, v: T) => {
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++)
      for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) {
        const k = `${gx},${gz}`;
        let l = m.get(k);
        if (!l) m.set(k, (l = []));
        l.push(v);
      }
  };
  const bbox = (r: Ring) => {
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of r) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    return [x0, z0, x1, z1] as const;
  };
  for (const b of osm) {
    const [x0, z0, x1, z1] = bbox(b.outer);
    add(bgrid, x0, z0, x1, z1, b);
  }
  const rgrid = new Map<string, [number, number, number, number, number][]>();
  for (const r of roads) {
    if (r.tunnel || r.bridge || r.cls > ROAD.service) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i],
        [bx, bz] = r.pts[i + 1];
      const h = r.width / 2 + 0.8;
      add(rgrid, Math.min(ax, bx) - h, Math.min(az, bz) - h, Math.max(ax, bx) + h, Math.max(az, bz) + h, [ax, az, bx, bz, h]);
    }
  }
  const onRoad = (x: number, z: number) => {
    for (const [ax, az, bx, bz, h] of rgrid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []) {
      const vx = bx - ax,
        vz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
      if (Math.hypot(ax + vx * t - x, az + vz * t - z) < h) return true;
    }
    return false;
  };
  // praças, parques, campos e água: o que a IA vê lá são coretos, quiosques e bancas (um andar) ou nada
  const agrid = new Map<string, Area[]>();
  for (const a of areas) {
    if (a.kind !== 'park' && a.kind !== 'grass' && a.kind !== 'pitch' && a.kind !== 'plaza' && a.kind !== 'water' && a.kind !== 'sand') continue;
    const [x0, z0, x1, z1] = bbox(a.outer);
    add(agrid, x0, z0, x1, z1, a);
  }
  const openAt = (x: number, z: number) => (agrid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).find(a => pointInRing(x, z, a.outer) && !a.holes.some(h => pointInRing(x, z, h)));
  const inOsm = (x: number, z: number) => (bgrid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).some(b => pointInRing(x, z, b.outer));
  // as edificações da Prefeitura (IPP) são a base no município: o contorno do Overture que encosta numa delas é
  // repetido (o Overture junta várias casas num polígono só, com o centro no vão entre elas, e ficava por cima)
  const inIpp = (x: number, z: number) => (bgrid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).some(b => b.tags.source === 'ipp' && pointInRing(x, z, b.outer));
  const added: Building[] = [];
  let skipped = 0;
  let id = 7e12;
  for (const line of lines(file)) {
    if (!line.trim()) continue;
    const f = JSON.parse(line) as {
      geometry: { type: string; coordinates: number[][][] | number[][][][] };
      properties: { sources?: { dataset: string }[]; height?: number; num_floors?: number; is_underground?: boolean };
    };
    const p = f.properties;
    if (p.is_underground || (p.sources ?? []).some(s => s.dataset === 'OpenStreetMap')) continue;
    const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []) as number[][][][];
    for (const poly of polys) {
      const rings = poly.map(r => {
        const pts = r.map(([lon, lat]) => project(lon, lat) as [number, number]);
        if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
        return pts;
      });
      const outer = rings[0];
      if (!outer || outer.length < 3 || Math.abs(ringArea(outer)) < 8) continue;
      // o centro e os cantos: nem dentro de um prédio do OSM, nem na rua
      let cx = 0,
        cz = 0;
      for (const [x, z] of outer) (cx += x), (cz += z);
      cx /= outer.length;
      cz /= outer.length;
      const probes: [number, number][] = [[cx, cz], ...outer.map(([x, z]) => [x * 0.8 + cx * 0.2, z * 0.8 + cz * 0.2] as [number, number])];
      if (probes.filter(([x, z]) => inOsm(x, z)).length >= 2 || inOsm(cx, cz) || probes.some(([x, z]) => onRoad(x, z) || inIpp(x, z))) {
        skipped++;
        continue;
      }
      const open = openAt(cx, cz);
      if (open?.kind === 'water') {
        skipped++;
        continue;
      }
      const tags: Record<string, string> = { building: open ? 'kiosk' : 'yes', source: 'overture' };
      if (p.height && p.height > 2) tags.height = String(p.height);
      if (p.num_floors && p.num_floors > 0) tags['building:levels'] = String(p.num_floors);
      added.push({ id: id++, outer, holes: rings.slice(1).filter(r => r.length >= 3), tags, part: false });
    }
  }
  return { added, skipped };
}
