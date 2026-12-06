/**
 * O vão livre das pontes e viadutos sobre o que passa por baixo. Onde uma ponte cruza outra via sem nó em comum
 * (uma rua, uma linha de trem, um caminho, ou outra ponte de camada mais baixa), o topo do tabuleiro tem de ficar
 * pelo menos à altura do que passa por baixo, mais o gabarito, mais a espessura do tabuleiro. Antes o tabuleiro ia
 * em linha reta entre as duas pontas e só subia sobre a água: 75% dos viadutos do Rio e 70% dos do Porto
 * cruzavam em nível (AUDITORIA.md, B).
 *
 * terrain.ts usa estas exigências para levantar as pontas das pontes (e as rampas das vias que chegam a elas);
 * bridges.ts, para o perfil do tabuleiro.
 */
import { ROAD } from '../../src/cidade/data/format.ts';
import type { Road, P2 } from './osm.ts';
import type { Aqueduct } from './aqueducts.ts';

function inRing(x: number, z: number, r: P2[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i],
      [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Gabarito (m) por tipo do que passa por baixo. */
const GAUGE = { road: 5, rail: 6, path: 3 } as const;
/** Espessura do tabuleiro (m), como em bridges.ts. */
export const deckThick = (cls: number): number => (cls === ROAD.footway || cls === ROAD.steps ? 0.7 : 1.4);
/** A rampa máxima de um tabuleiro e das vias que chegam a ele (fração). */
export const maxGrade = (cls: number): number => (cls === ROAD.rail || cls === ROAD.tram ? 0.03 : cls <= ROAD.trunk ? 0.05 : cls >= ROAD.pedestrian && cls <= ROAD.steps ? 0.1 : 0.08);

/** Uma exigência: em (x, z), o topo do tabuleiro a pelo menos y. */
export interface Need {
  x: number;
  z: number;
  y: number;
}

const kindOf = (r: Road): keyof typeof GAUGE => (r.cls === ROAD.rail || r.cls === ROAD.tram ? 'rail' : r.cls >= ROAD.pedestrian && r.cls <= ROAD.steps || r.cls === ROAD.cycleway ? 'path' : 'road');

function cross(p: P2, q: P2, a: P2, b: P2): P2 | null {
  const d1x = q[0] - p[0],
    d1z = q[1] - p[1],
    d2x = b[0] - a[0],
    d2z = b[1] - a[1];
  const den = d1x * d2z - d1z * d2x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((a[0] - p[0]) * d2z - (a[1] - p[1]) * d2x) / den,
    u = ((a[0] - p[0]) * d1z - (a[1] - p[1]) * d1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [p[0] + d1x * t, p[1] + d1z * t] : null;
}

/**
 * As exigências de cada ponte (pelas vias que ela cruza por cima). `ground` dá o chão (o relevo antes dos perfis
 * das vias). As pontes de camada mais baixa contam com a altura que elas próprias vão ter: o chão mais as
 * exigências delas, camada a camada.
 */
export function clearanceNeeds(roads: Road[], ground: (x: number, z: number) => number, aqueducts: Aqueduct[] = []): Map<Road, Need[]> {
  const out = new Map<Road, Need[]>();
  // os aquedutos: o topo fica à altura deles acima do chão mais baixo ao longo do eixo, e as pontes que passam por
  // cima (o bonde nos Arcos da Lapa) assentam nele
  for (const aq of aqueducts) {
    const wm = (aq.w0 + aq.w1) / 2;
    let g = Infinity;
    for (let s = aq.s0; s <= aq.s1; s += 2) g = Math.min(g, ground(aq.cx + aq.ux * s - aq.uz * wm, aq.cz + aq.uz * s + aq.ux * wm));
    aq.top = g + aq.height;
    for (const r of roads) {
      if (!r.bridge || r.tunnel) continue;
      const needs: Need[] = [];
      for (let k = 0; k + 1 < r.pts.length; k++) {
        const [ax, az] = r.pts[k],
          [bx, bz] = r.pts[k + 1];
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
        for (let t = 0; t <= n; t++) {
          const x = ax + ((bx - ax) * t) / n,
            z = az + ((bz - az) * t) / n;
          if (inRing(x, z, aq.ring)) needs.push({ x, z, y: aq.top + 0.3 });
        }
      }
      if (needs.length) out.set(r, [...(out.get(r) ?? []), ...needs]);
    }
  }
  const G = 40;
  const grid = new Map<number, { r: Road; s: number }[]>();
  const key = (i: number, j: number) => i * 100003 + j;
  for (const r of roads) {
    if (r.tunnel) continue;
    for (let s = 0; s + 1 < r.pts.length; s++) {
      const [ax, az] = r.pts[s],
        [bx, bz] = r.pts[s + 1];
      for (let i = Math.floor(Math.min(ax, bx) / G); i <= Math.floor(Math.max(ax, bx) / G); i++)
        for (let j = Math.floor(Math.min(az, bz) / G); j <= Math.floor(Math.max(az, bz) / G); j++) {
          const k = key(i, j);
          let l = grid.get(k);
          if (!l) grid.set(k, (l = []));
          l.push({ r, s });
        }
    }
  }
  // a altura de uma ponte num ponto, já com as exigências das camadas de baixo (para empilhar)
  const deckAt = (r: Road, x: number, z: number): number => {
    let y = ground(x, z) + 0.6;
    for (const n of out.get(r) ?? []) y = Math.max(y, n.y - maxGrade(r.cls) * Math.hypot(n.x - x, n.z - z));
    return y;
  };
  const bridges = roads.filter(r => r.bridge && !r.tunnel).sort((a, b) => a.layer - b.layer);
  for (const br of bridges) {
    const mine = new Set(br.nodes);
    const needs: Need[] = [];
    const seen = new Set<string>();
    for (let s = 0; s + 1 < br.pts.length; s++) {
      const p = br.pts[s],
        q = br.pts[s + 1];
      const cand = new Set<{ r: Road; s: number }>();
      for (let i = Math.floor(Math.min(p[0], q[0]) / G); i <= Math.floor(Math.max(p[0], q[0]) / G); i++)
        for (let j = Math.floor(Math.min(p[1], q[1]) / G); j <= Math.floor(Math.max(p[1], q[1]) / G); j++) for (const c of grid.get(key(i, j)) ?? []) cand.add(c);
      for (const { r, s: os } of cand) {
        if (r === br) continue;
        // só o que passa por baixo: vias em terra (camada 0 ou menos) e pontes de camada mais baixa
        if (r.bridge ? r.layer >= br.layer : r.layer > 0 && r.layer >= br.layer) continue;
        if (mine.has(r.nodes[os]) || mine.has(r.nodes[os + 1])) continue;
        const x = cross(p, q, r.pts[os], r.pts[os + 1]);
        if (!x) continue;
        const k = `${Math.round(x[0])},${Math.round(x[1])}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const under = r.bridge ? deckAt(r, x[0], x[1]) : ground(x[0], x[1]);
        needs.push({ x: x[0], z: x[1], y: under + GAUGE[kindOf(r)] + deckThick(br.cls) });
      }
    }
    if (needs.length) out.set(br, [...(out.get(br) ?? []), ...needs]);
  }
  return out;
}

/**
 * A altura verdadeira dos tabuleiros, onde a cidade tem a superfície Lidar (o MDS da DGT no Porto, que tem as
 * pontes): ao longo de cada ponte com 60 m ou mais, a mediana do MDS numa janela de ±12 m, aceite onde fica pelo
 * menos 2,5 m acima do chão e é lisa (desvio mediano abaixo de 0,8 m; as copas das árvores não são lisas). Os
 * pontos debaixo de uma ponte mais alta (o tabuleiro de baixo da Luiz I) ficam de fora: lá o MDS vê o de cima.
 * A ponte de São João (de comboio, entre túneis) ficava 15 m acima do real com as pontas no alto das encostas.
 */
export function deckTargets(roads: Road[], ground: (x: number, z: number) => number, surface: (x: number, z: number) => number): Map<Road, Need[]> {
  const out = new Map<Road, Need[]>();
  const bridges = roads.filter(r => r.bridge && !r.tunnel);
  const G = 40;
  const grid = new Map<number, Road[]>();
  const key = (i: number, j: number) => i * 100003 + j;
  // ao longo de cada segmento (o tabuleiro de cima da Luiz I tem pontos só nas pontas, a 170 m um do outro)
  for (const r of bridges)
    for (let s = 0; s + 1 < r.pts.length; s++) {
      const [ax, az] = r.pts[s],
        [bx, bz] = r.pts[s + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (G / 2)));
      for (let t = 0; t <= n; t++) {
        const k = key(Math.floor((ax + ((bx - ax) * t) / n) / G), Math.floor((az + ((bz - az) * t) / n) / G));
        const l = grid.get(k);
        if (l) {
          if (!l.includes(r)) l.push(r);
        } else grid.set(k, [r]);
      }
    }
  const underHigher = (r: Road, x: number, z: number): boolean => {
    for (let i = Math.floor(x / G) - 1; i <= Math.floor(x / G) + 1; i++)
      for (let j = Math.floor(z / G) - 1; j <= Math.floor(z / G) + 1; j++)
        for (const o of grid.get(key(i, j)) ?? []) {
          if (o.layer <= r.layer) continue;
          for (let k = 0; k + 1 < o.pts.length; k++) {
            const [ax, az] = o.pts[k],
              [bx, bz] = o.pts[k + 1];
            const vx = bx - ax,
              vz = bz - az;
            const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
            if (Math.hypot(ax + vx * t - x, az + vz * t - z) < 10) return true;
          }
        }
    return false;
  };
  const median = (v: number[]) => {
    const a = [...v].sort((p, q) => p - q);
    return a[a.length >> 1];
  };
  for (const r of bridges) {
    const pts: [number, number][] = [];
    for (let k = 0; k + 1 < r.pts.length; k++) {
      const [ax, az] = r.pts[k],
        [bx, bz] = r.pts[k + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4));
      for (let t = 0; t < n; t++) pts.push([ax + ((bx - ax) * t) / n, az + ((bz - az) * t) / n]);
    }
    pts.push(r.pts[r.pts.length - 1]);
    if (pts.length * 4 < 60) continue;
    const mds = pts.map(([x, z]) => surface(x, z));
    const found: Need[] = [];
    for (let i = 0; i < pts.length; i++) {
      const win = mds.slice(Math.max(0, i - 3), i + 4).filter(v => !Number.isNaN(v));
      if (win.length < 5) continue;
      const med = median(win);
      const mad = median(win.map(v => Math.abs(v - med)));
      const [x, z] = pts[i];
      if (mad < 0.8 && med - ground(x, z) >= 2.5 && !underHigher(r, x, z)) found.push({ x, z, y: med });
    }
    if (found.length >= Math.max(3, pts.length * 0.3)) out.set(r, found);
  }
  return out;
}
