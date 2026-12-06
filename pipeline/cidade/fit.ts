/**
 * As vias cabem entre as fachadas (Fase 5): a largura do OSM é a da classe (ou a da tag), e nas ruas antigas do Porto
 * e do Centro do Rio a faixa entrava pelos prédios dos dois lados (8.164 prédios com a faixa por dentro no Porto).
 *
 * - Nas vias de carros (de primária a serviço, fora das pontes e dos túneis), a cada 4 m mede-se o espaço livre até à
 *   primeira parede de cada lado, de través; cada troço entre dois vértices do OSM fica com a largura do ponto mais
 *   apertado (o lado mais perto, menos 0,8 m), e a via divide-se onde a largura muda (trechos de 12 m ou mais). Os
 *   pontos dentro de um prédio não contam. Nunca abaixo do mínimo da classe: 2,4 m numa rua residencial (as vielas
 *   da Ribeira), 2 m num acesso.
 * - As vias de serviço que entram num prédio (a rampa da garagem, o acesso que o atravessa) param na parede: os
 *   troços com o meio dentro de um prédio saem, e a via divide-se onde for preciso.
 *
 * Os prédios que contam são os do chão: sem as partes, as coberturas (building=roof, carport) e os que começam acima
 * do chão (min_height) ou abaixo dele (layer negativo).
 */
import { ROAD } from '../../src/cidade/data/format.ts';
import type { Building, Road } from './osm.ts';
import { pointInRing } from './osm.ts';

const G = 20;
const MIN_WIDTH: Record<number, number> = { [ROAD.primary]: 6, [ROAD.secondary]: 5, [ROAD.tertiary]: 4, [ROAD.residential]: 2.4, [ROAD.service]: 2.0 };

export function fitRoads(roads: Road[], buildings: Building[]): { roads: Road[]; narrowed: number; cut: number } {
  const solid = buildings.filter(b => {
    const t = b.tags;
    if (b.part || t.building === 'roof' || t.building === 'carport' || t.building === 'canopy') return false;
    if (parseFloat(t.min_height ?? '') > 0.5 || parseFloat(t['building:min_level'] ?? '') > 0) return false;
    if (parseFloat(t.layer ?? '') < 0 || t.location === 'underground') return false;
    return true;
  });
  // as paredes numa grelha, e os prédios para "o ponto está dentro?"
  const edges = new Map<string, [number, number, number, number][]>();
  const owners = new Map<string, Building[]>();
  const put = <T>(m: Map<string, T[]>, k: string, v: T) => {
    let l = m.get(k);
    if (!l) m.set(k, (l = []));
    l.push(v);
  };
  for (const b of solid) {
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const ring of [b.outer, ...b.holes])
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i],
          [bx, bz] = ring[(i + 1) % ring.length];
        (x0 = Math.min(x0, ax)), (z0 = Math.min(z0, az)), (x1 = Math.max(x1, ax)), (z1 = Math.max(z1, az));
        for (let gx = Math.floor(Math.min(ax, bx) / G); gx <= Math.floor(Math.max(ax, bx) / G); gx++)
          for (let gz = Math.floor(Math.min(az, bz) / G); gz <= Math.floor(Math.max(az, bz) / G); gz++) put(edges, `${gx},${gz}`, [ax, az, bx, bz]);
      }
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++) for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) put(owners, `${gx},${gz}`, b);
  }
  const inside = (x: number, z: number) => (owners.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).some(b => pointInRing(x, z, b.outer) && !b.holes.some(h => pointInRing(x, z, h)));
  /** A distância (até `max`) do ponto à primeira parede na direção (dx, dz). */
  const ray = (x: number, z: number, dx: number, dz: number, max: number): number => {
    let best = max;
    const ex = x + dx * max,
      ez = z + dz * max;
    const seen = new Set<[number, number, number, number]>();
    for (let gx = Math.floor(Math.min(x, ex) / G); gx <= Math.floor(Math.max(x, ex) / G); gx++)
      for (let gz = Math.floor(Math.min(z, ez) / G); gz <= Math.floor(Math.max(z, ez) / G); gz++)
        for (const e of edges.get(`${gx},${gz}`) ?? []) {
          if (seen.has(e)) continue;
          seen.add(e);
          const [ax, az, bx, bz] = e;
          const sx = bx - ax,
            sz = bz - az;
          const den = dx * sz - dz * sx;
          if (Math.abs(den) < 1e-9) continue;
          const t = ((ax - x) * sz - (az - z) * sx) / den,
            u = ((ax - x) * dz - (az - z) * dx) / den;
          if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
        }
    return best;
  };
  const car = (r: Road) => r.cls >= ROAD.primary && r.cls <= ROAD.service && !r.bridge && !r.tunnel && !r.air;
  let narrowed = 0,
    cut = 0,
    synthetic = -1e12;
  const out: Road[] = [];
  for (let r of roads) {
    if (!car(r) || r.pts.length < 2) {
      out.push(r);
      continue;
    }
    // os acessos que entram nos prédios param na parede
    if (r.cls === ROAD.service) {
      // os pontos a cada 2 m no máximo (o corte fica na parede, não no vértice seguinte); os novos com um nó próprio,
      // negativo (não ligam a nada)
      const pts: [number, number][] = [],
        nodes: number[] = [];
      for (let i = 0; i < r.pts.length; i++) {
        if (i) {
          const [ax, az] = r.pts[i - 1],
            [bx, bz] = r.pts[i];
          const k = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
          for (let q = 1; q < k; q++) pts.push([ax + ((bx - ax) * q) / k, az + ((bz - az) * q) / k]), nodes.push(synthetic--);
        }
        pts.push(r.pts[i]);
        nodes.push(r.nodes[i]);
      }
      const anyIn = pts.some((p, i) => i + 1 < pts.length && inside((p[0] + pts[i + 1][0]) / 2, (p[1] + pts[i + 1][1]) / 2));
      if (anyIn) r = { ...r, pts, nodes };
      const inSeg = (i: number) => inside((r.pts[i][0] + r.pts[i + 1][0]) / 2, (r.pts[i][1] + r.pts[i + 1][1]) / 2);
      const runs: number[][] = [];
      let cur: number[] = [];
      for (let i = 0; i + 1 < r.pts.length; i++) {
        if (inSeg(i)) {
          if (cur.length >= 2) runs.push(cur);
          cur = [];
          continue;
        }
        if (!cur.length) cur.push(i);
        cur.push(i + 1);
      }
      if (cur.length >= 2) runs.push(cur);
      const whole = runs.length === 1 && runs[0].length === r.pts.length;
      if (!whole) {
        cut++;
        runs.forEach((run, k) => {
          let L = 0;
          for (let q = 0; q + 1 < run.length; q++) L += Math.hypot(r.pts[run[q + 1]][0] - r.pts[run[q]][0], r.pts[run[q + 1]][1] - r.pts[run[q]][1]);
          if (L < 5) return;
          out.push({ ...r, id: k ? r.id * 16 + k : r.id, pts: run.map(i => r.pts[i]), nodes: run.map(i => r.nodes[i]) });
        });
        continue;
      }
    }
    // a largura entre as fachadas, troço a troço (entre dois vértices do OSM): o espaço no ponto mais apertado dele
    const max = r.width / 2 + 6;
    const minW = MIN_WIDTH[r.cls] ?? 3.5;
    const segW: number[] = [],
      segL: number[] = [];
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i],
        [bx, bz] = r.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      segL.push(L);
      let a = Infinity;
      if (L >= 0.01) {
        const dx = (bx - ax) / L,
          dz = (bz - az) / L;
        const n = Math.max(1, Math.round(L / 4));
        for (let q = 0; q < n; q++) {
          const s = ((q + 0.5) * L) / n;
          const x = ax + dx * s,
            z = az + dz * s;
          if (inside(x, z)) continue;
          a = Math.min(a, ray(x, z, -dz, dx, max), ray(x, z, dz, -dx, max));
        }
      }
      segW.push(Number.isFinite(a) ? Math.max(minW, Math.min(r.width, 2 * (a - 0.8))) : r.width);
    }
    // os troços seguidos com larguras parecidas (até 1 m) formam um trecho com a largura do mais estreito; os trechos
    // de menos de 12 m juntam-se ao vizinho mais estreito
    let runs: { a: number; b: number; w: number; L: number }[] = [];
    for (let i = 0; i < segW.length; i++) {
      const last = runs[runs.length - 1];
      if (last && Math.abs(last.w - segW[i]) <= 1) (last.b = i + 1), (last.w = Math.min(last.w, segW[i])), (last.L += segL[i]);
      else runs.push({ a: i, b: i + 1, w: segW[i], L: segL[i] });
    }
    for (let changed = true; changed && runs.length > 1; ) {
      changed = false;
      for (let k = 0; k < runs.length; k++) {
        if (runs[k].L >= 12) continue;
        const left = runs[k - 1],
          right = runs[k + 1];
        const into = !left ? right : !right ? left : left.w <= right.w ? left : right;
        (into.a = Math.min(into.a, runs[k].a)), (into.b = Math.max(into.b, runs[k].b)), (into.w = Math.min(into.w, runs[k].w)), (into.L += runs[k].L);
        runs.splice(k, 1);
        changed = true;
        break;
      }
    }
    runs = runs.filter(x => x.b > x.a);
    if (runs.length === 1) {
      if (runs[0].w < r.width - 0.2) narrowed++;
      out.push(runs[0].w < r.width - 0.2 ? { ...r, width: runs[0].w } : r);
      continue;
    }
    narrowed++;
    runs.forEach((x, k) => out.push({ ...r, id: k ? r.id * 64 + k : r.id, width: x.w, pts: r.pts.slice(x.a, x.b + 1), nodes: r.nodes.slice(x.a, x.b + 1) }));
  }
  // as pontas sem saída (o nó não é de mais nenhuma via) que encostam num prédio recuam até a faixa, com a ponta
  // redonda, ficar fora dele (até 8 m; a via fica com pelo menos 5 m)
  const uses = new Map<number, number>();
  for (const r of out) for (const n of r.nodes) uses.set(n, (uses.get(n) ?? 0) + 1);
  const touches = (x: number, z: number, rad: number) => {
    if (inside(x, z)) return true;
    for (let k = 0; k < 8; k++) if (inside(x + Math.cos((k * Math.PI) / 4) * rad, z + Math.sin((k * Math.PI) / 4) * rad)) return true;
    return false;
  };
  let trimmed = 0;
  for (let k = 0; k < out.length; k++) {
    const r = out[k];
    if (!car(r) || r.pts.length < 2) continue;
    const rad = Math.max(0.5, r.width / 2 - 0.4) + 0.8;
    let pts = r.pts.slice(),
      nodes = r.nodes.slice(),
      changed = false;
    for (const end of [0, 1]) {
      if ((uses.get(end ? nodes[nodes.length - 1] : nodes[0]) ?? 0) > 1) continue;
      if (end) (pts = pts.reverse()), (nodes = nodes.reverse());
      let total = 0;
      for (let i = 0; i + 1 < pts.length; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      let back = 0;
      while (back < 8 && total - back > 5 && touches(pts[0][0], pts[0][1], rad)) {
        // recua 1 m ao longo do primeiro troço (o vértice seguinte vira a ponta se o troço acabar)
        const [ax, az] = pts[0],
          [bx, bz] = pts[1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L <= 1) {
          pts.shift();
          nodes.shift();
          // não passa de um cruzamento (o vértice que é de outra via fica a ponta)
          if (pts.length < 2 || (uses.get(nodes[0]) ?? 0) > 1) break;
        } else pts[0] = [ax + ((bx - ax) / L) * 1, az + ((bz - az) / L) * 1];
        back += Math.min(1, L);
        changed = true;
      }
      if (end) (pts = pts.reverse()), (nodes = nodes.reverse());
    }
    if (changed && pts.length >= 2) {
      out[k] = { ...r, pts, nodes };
      trimmed++;
    }
  }
  return { roads: out, narrowed, cut: cut + trimmed };
}
