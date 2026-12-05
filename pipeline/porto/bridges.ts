/**
 * Pontes, viadutos e túneis: estruturas à parte do terreno.
 *
 * As vias com bridge=yes (ou tunnel=yes) são encadeadas pelos nós das pontas, por camada e tipo de via: uma
 * ponte dividida em vários caminhos no OSM vira um tabuleiro só. A altura vai em linha reta entre as
 * cotas das duas margens; sobre a água fica pelo menos a 7 m da cota zero e nunca abaixo do chão, com
 * transição suave. Os pilares descem até o chão (ou o leito), e as pontes de arco do Douro (Luiz I,
 * Maria Pia, Infante, Arrábida) ganham o arco: o tabuleiro de cima apoia nele e, na Luiz I, o de baixo
 * fica pendurado.
 *
 * Os túneis descem em linha reta entre as bocas; nas bocas, o terreno é aberto (buracos na grelha) e
 * muros de contenção seguram os lados.
 */
import type { LuizData } from '../../src/games/a-invicta/data/format.ts';
import { ROAD, DECK } from '../../src/games/a-invicta/data/format.ts';
import { CELL } from '../../src/games/a-invicta/data/atlas.ts';
import { WATER_LEVEL } from '../../src/games/a-invicta/data/geo.ts';
import type { Terrain } from './terrain.ts';
import { densify } from './terrain.ts';
import type { Road, P2 } from './osm.ts';
import type { ChunkSet } from './chunks.ts';
import type { MeshBuilder, V3 } from './mesh.ts';
import { liftOf, ribbon, sideWall, flagsOf, drivable, addGraph } from './roads.ts';

interface Chain {
  roads: Road[];
  /** Pontos originais (x, z) em ordem, com o id do nó do OSM. */
  orig: { x: number; z: number; id: number }[];
  name: string;
  layer: number;
  tunnel: boolean;
  cls: number;
  width: number;
}

const ARCH_RE = /luiz|lu[íi]s i|maria pia|infante|arr[áa]bida/i;
const IRON_RE = /luiz|lu[íi]s i|maria pia/i;

function chainsOf(list: Road[], tunnel: boolean): Chain[] {
  // grupo: mesma camada, tipo de via (rua / ferrovia / pé) e nome da ponte
  const kindOf = (r: Road) => (r.cls === ROAD.rail || r.cls === ROAD.tram ? 'f' : r.cls >= ROAD.pedestrian && r.cls <= ROAD.steps ? 'p' : 'r');
  const groups = new Map<string, Road[]>();
  for (const r of list) {
    const k = `${r.layer}|${kindOf(r)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const chains: Chain[] = [];
  for (const roads of groups.values()) {
    const byEnd = new Map<number, Road[]>();
    for (const r of roads)
      for (const id of [r.nodes[0], r.nodes[r.nodes.length - 1]]) {
        if (!byEnd.has(id)) byEnd.set(id, []);
        byEnd.get(id)!.push(r);
      }
    const used = new Set<Road>();
    const degree = (id: number) => byEnd.get(id)!.length;
    // começa pelas pontas soltas (grau 1), depois o que sobrar (anéis)
    const starts = [...roads].sort((a, b) => Math.min(degree(a.nodes[0]), degree(a.nodes[a.nodes.length - 1])) - Math.min(degree(b.nodes[0]), degree(b.nodes[b.nodes.length - 1])));
    for (const first of starts) {
      if (used.has(first)) continue;
      used.add(first);
      let pts = first.pts.map(([x, z], k) => ({ x, z, id: first.nodes[k] }));
      if (degree(first.nodes[0]) > 1 && degree(first.nodes[first.nodes.length - 1]) === 1) pts = pts.reverse();
      const members = [first];
      // anda para a frente enquanto houver uma única continuação
      for (;;) {
        const endId = pts[pts.length - 1].id;
        const next = (byEnd.get(endId) || []).filter(r => !used.has(r));
        if (next.length !== 1) break;
        const r = next[0];
        used.add(r);
        members.push(r);
        let add = r.pts.map(([x, z], k) => ({ x, z, id: r.nodes[k] }));
        if (add[0].id !== endId) add = add.reverse();
        pts = pts.concat(add.slice(1));
      }
      const main = members.reduce((a, b) => (b.width > a.width ? b : a));
      chains.push({
        roads: members,
        orig: pts,
        name: members.map(r => r.bridgeName || (tunnel ? '' : r.name)).find(n => n) || '',
        layer: main.layer,
        tunnel,
        cls: main.cls,
        width: main.width
      });
    }
  }
  return chains;
}

/** Comprimento acumulado de uma lista de pontos. */
function cumulative(pts: { x: number; z: number }[]): number[] {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return s;
}

/** Viga de secção retangular de p a q (3D): `w` de largura, `h` de altura. */
function beam(m: MeshBuilder, p: V3, q: V3, w: number, h: number, a: readonly [number, number, number, number]): void {
  const dx = q[0] - p[0],
    dy = q[1] - p[1],
    dz = q[2] - p[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.01) return;
  const f: V3 = [dx / len, dy / len, dz / len];
  // lado: horizontal e perpendicular (vertical pura: usa x)
  let sx = -f[2],
    sz = f[0];
  const sl = Math.hypot(sx, sz);
  if (sl < 1e-3) ((sx = 1), (sz = 0));
  else ((sx /= sl), (sz /= sl));
  const side: V3 = [sx, 0, sz];
  const up: V3 = [f[1] * side[2] - f[2] * side[1], f[2] * side[0] - f[0] * side[2], f[0] * side[1] - f[1] * side[0]];
  const off = (c: V3, a1: number, b1: number): V3 => [c[0] + side[0] * a1 + up[0] * b1, c[1] + side[1] * a1 + up[1] * b1, c[2] + side[2] * a1 + up[2] * b1];
  const hw = w / 2,
    hh = h / 2;
  const corners: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh]
  ];
  for (let k = 0; k < 4; k++) {
    const [a0, b0] = corners[k],
      [a1, b1] = corners[(k + 1) % 4];
    const n: V3 = [side[0] * (a0 + a1) + up[0] * (b0 + b1), side[1] * (a0 + a1) + up[1] * (b0 + b1), side[2] * (a0 + a1) + up[2] * (b0 + b1)];
    const ew = Math.hypot(a1 - a0, b1 - b0);
    m.quad(
      [off(p, a0, b0), off(p, a1, b1), off(q, a1, b1), off(q, a0, b0)],
      n,
      [
        [0, 0],
        [ew / 4, 0],
        [ew / 4, len / 4],
        [0, len / 4]
      ],
      a
    );
  }
}

interface Arch {
  name: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  spring: number;
  apex: number;
  half: number;
}

const archKey = (name: string) =>
  /luiz|lu[íi]s i/i.test(name) ? 'luiz' : /maria pia/i.test(name) ? 'mariapia' : /infante/i.test(name) ? 'infante' : /arr[áa]bida/i.test(name) ? 'arrabida' : '';

function archY(a: Arch, x: number, z: number): number | null {
  const vx = a.bx - a.ax,
    vz = a.bz - a.az;
  const l2 = vx * vx + vz * vz;
  const s = ((x - a.ax) * vx + (z - a.az) * vz) / l2;
  if (s < 0 || s > 1) return null;
  const lat = Math.abs((x - a.ax) * vz - (z - a.az) * vx) / Math.sqrt(l2);
  if (lat > a.half + 12) return null;
  return a.spring + (a.apex - a.spring) * (1 - (2 * s - 1) ** 2);
}


export function buildBridges(
  roads: Road[],
  terrain: Terrain,
  chunks: ChunkSet,
  anchors: Map<number, number>
): { bridges: number; tunnels: number; arches: number; decks: { name: string; layer: number; maxY: number; midY: number; x: number; z: number }[]; luiz: LuizData | null } {
  const bridgeChains = chainsOf(
    roads.filter(r => r.bridge && !r.tunnel),
    false
  );
  const tunnelChains = chainsOf(
    roads.filter(r => r.tunnel),
    true
  );
  const report: { name: string; layer: number; maxY: number; midY: number; x: number; z: number }[] = [];
  // perfis das pontes
  const profiles = new Map<Chain, { dense: P2[]; s: number[]; y: number[] }>();
  for (const c of bridgeChains) {
    const dense = densify(
      c.orig.map(p => [p.x, p.z] as P2),
      4
    );
    const s = cumulative(dense.map(([x, z]) => ({ x, z })));
    const L = s[s.length - 1] || 1;
    const hA = anchors.get(c.orig[0].id) ?? terrain.at(dense[0][0], dense[0][1]),
      hB = anchors.get(c.orig[c.orig.length - 1].id) ?? terrain.at(dense[dense.length - 1][0], dense[dense.length - 1][1]);
    const clear = WATER_LEVEL + (c.layer >= 2 ? 9 : 7);
    let y = dense.map(([x, z], i) => {
      const lin = hA + ((hB - hA) * s[i]) / L;
      const g = terrain.at(x, z);
      const overWater = g < WATER_LEVEL + 0.2;
      return Math.max(lin, overWater ? clear : g + 0.6);
    });
    // suaviza o envelope (rampas), mantendo as pontas nas margens
    for (let pass = 0; pass < 4; pass++) {
      const next = y.slice();
      for (let i = 1; i < y.length - 1; i++) {
        let sum = 0,
          n = 0;
        for (let k = -4; k <= 4; k++) {
          const v = y[i + k];
          if (v !== undefined) ((sum += v), n++);
        }
        next[i] = Math.max(y[i], sum / n);
      }
      y = next;
    }
    y[0] = hA;
    y[y.length - 1] = hB;
    profiles.set(c, { dense, s, y });
  }
  // arcos: um por ponte com nome, no tabuleiro mais alto
  const arches: Arch[] = [];
  const byName = new Map<string, Chain[]>();
  for (const c of bridgeChains) {
    const k = archKey(c.name);
    if (!k || !ARCH_RE.test(c.name)) continue;
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k)!.push(c);
  }
  for (const [key, list] of byName) {
    const top = list.reduce((a, b) => (b.layer > a.layer || (b.layer === a.layer && profiles.get(b)!.s.at(-1)! > profiles.get(a)!.s.at(-1)!) ? b : a));
    const pr = profiles.get(top)!;
    const wet = pr.dense.map(([x, z]) => terrain.at(x, z) < WATER_LEVEL + 0.2);
    const i0 = wet.indexOf(true),
      i1 = wet.lastIndexOf(true);
    if (i0 < 0 || i1 - i0 < 4) continue;
    const ext = Math.max(2, Math.round((i1 - i0) * 0.06));
    const a = pr.dense[Math.max(0, i0 - ext)],
      b = pr.dense[Math.min(pr.dense.length - 1, i1 + ext)];
    const mid = Math.floor((i0 + i1) / 2);
    const spring = Math.max(WATER_LEVEL + 1.5, Math.min(terrain.at(a[0], a[1]), terrain.at(b[0], b[1])) + 0.5);
    const apex = pr.y[mid] - 1.6;
    const half = key === 'luiz' || key === 'mariapia' ? 4.5 : Math.max(4, top.width / 2);
    arches.push({ name: key, ax: a[0], az: a[1], bx: b[0], bz: b[1], spring, apex, half });
  }
  // pilares, tabuleiro, guardas e a faixa de rodagem
  for (const c of bridgeChains) {
    const { dense, y } = profiles.get(c)!;
    const pts: V3[] = dense.map(([x, z], i) => [x, y[i], z]);
    const half = c.width / 2;
    const iron = IRON_RE.test(c.name);
    const cell = iron ? CELL.ferro : CELL.betao;
    const tone = iron ? ([150, 132, 120] as const) : ([215, 210, 200] as const);
    const structA = [...tone, cell] as const;
    const thick = c.cls === ROAD.footway || c.cls === ROAD.steps ? 0.7 : iron ? 2.2 : 1.4;
    const road = c.roads[0];
    const lift = liftOf(c.cls, c.roads[0].id);
    const top = (_x: number, _z: number, i: number) => y[i] + lift;
    ribbon(chunks, 'roads', pts, -half, half, top, [c.cls, flagsOf(road), Math.min(8, road.lanes), Math.min(255, Math.round(c.width * 4))] as const);
    // a Luiz I tem um modelo próprio no jogo (world/luiz.ts): daqui só sai o piso, a colisão e o grafo
    const custom = archKey(c.name) === 'luiz';
    if (!custom) {
      // laterais da viga e fundo
      const under = (_x: number, _z: number, i: number) => y[i] - thick;
      const deckTop = (_x: number, _z: number, i: number) => y[i] + lift;
      for (const sgn of [-1, 1]) sideWall(chunks, 'buildings', pts, sgn * (half + 0.35), under, deckTop, structA);
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i],
          q = pts[i + 1];
        const parts = chunks.at((p[0] + q[0]) / 2, (p[2] + q[2]) / 2);
        if (!parts) continue;
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
        const sx = (-(q[2] - p[2]) / len) * (half + 0.35),
          sz = ((q[0] - p[0]) / len) * (half + 0.35);
        parts.buildings.quad(
          [
            [p[0] + sx, p[1] - thick, p[2] + sz],
            [q[0] + sx, q[1] - thick, q[2] + sz],
            [q[0] - sx, q[1] - thick, q[2] - sz],
            [p[0] - sx, p[1] - thick, p[2] - sz]
          ],
          [0, -1, 0],
          [
            [0, 0],
            [len / 4, 0],
            [len / 4, 1],
            [0, 1]
          ],
          structA
        );
        // guardas (parapeitos) dos dois lados
        const gy = (p[1] + q[1]) / 2 + lift;
        for (const sgn of [-1, 1])
          parts.buildings.box(
            (p[0] + q[0]) / 2 + (sgn * sx * (half + 0.15)) / (half + 0.35),
            gy,
            (p[2] + q[2]) / 2 + (sgn * sz * (half + 0.15)) / (half + 0.35),
            q[0] - p[0],
            q[2] - p[2],
            len + 0.05,
            0.3,
            1.1,
            structA
          );
      }
      // pilares (menos no vão do arco)
      const arch = arches.find(a => a.name === archKey(c.name));
      let acc = 18;
      for (let i = 1; i + 1 < pts.length; i++) {
        acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
        if (acc < 36) continue;
        const [x, yy, z] = pts[i];
        const g = terrain.at(x, z);
        if (yy - thick - g < 3) continue;
        if (arch && archY(arch, x, z) !== null) continue;
        acc = 0;
        const parts = chunks.at(x, z);
        if (!parts) continue;
        const prev = pts[i - 1];
        parts.buildings.box(x, g - 2, z, x - prev[0], z - prev[2], 2.4, Math.max(2.4, c.width * 0.6), yy - thick - g + 2, structA);
      }
      // tabuleiro pendurado no arco (ou apoiado nele)
      if (arch) {
        acc = 0;
        for (let i = 1; i + 1 < pts.length; i++) {
          acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
          if (acc < 11) continue;
          acc = 0;
          const [x, yy, z] = pts[i];
          const ay = archY(arch, x, z);
          if (ay === null) continue;
          const parts = chunks.at(x, z);
          if (!parts) continue;
          const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]) || 1;
          const sx = -(pts[i][2] - pts[i - 1][2]) / len,
            sz = (pts[i][0] - pts[i - 1][0]) / len;
          for (const sgn of [-1, 1]) {
            const px = x + sx * sgn * arch.half,
              pz = z + sz * sgn * arch.half;
            if (ay < yy - thick - 0.5) beam(parts.buildings, [px, ay, pz], [px, yy - thick, pz], 0.9, 0.9, structA);
            else if (ay > yy + 1.5) beam(parts.buildings, [px, yy + lift, pz], [px, ay, pz], 0.35, 0.35, structA);
          }
        }
      }
    }
    // colisão e grafo
    pushDecks(chunks, pts, c.width + 0.6, c.cls === ROAD.rail || c.cls === ROAD.tram ? DECK.rail : c.cls >= ROAD.pedestrian ? DECK.foot : DECK.road, Math.max(1, c.layer), lift);
    const s = cumulative(c.orig);
    const sDense = cumulative(dense.map(([x, z]) => ({ x, z })));
    const deckAt = (dist: number): number => {
      let k = 0;
      while (k + 1 < sDense.length && sDense[k + 1] < dist) k++;
      const t = sDense[k + 1] !== undefined ? (dist - sDense[k]) / Math.max(1e-6, sDense[k + 1] - sDense[k]) : 0;
      return y[k] + ((y[k + 1] ?? y[k]) - y[k]) * Math.max(0, Math.min(1, t));
    };
    for (const r of c.roads) {
      if (!drivable(r)) continue;
      const ys = r.nodes.map(id => {
        const k = c.orig.findIndex(o => o.id === id);
        return k >= 0 ? deckAt(s[k]) + lift : terrain.at(r.pts[0][0], r.pts[0][1]);
      });
      addGraph(chunks, r, ys);
    }
    const mid = Math.floor(pts.length / 2);
    if (c.name) report.push({ name: c.name, layer: c.layer, maxY: Math.max(...y), midY: y[mid], x: pts[mid][0], z: pts[mid][2] });
  }
  // arcos (a Luiz I tem modelo próprio no jogo)
  for (const a of arches) {
    if (a.name === 'luiz') continue;
    const N = 48;
    const vx = a.bx - a.ax,
      vz = a.bz - a.az;
    const l = Math.hypot(vx, vz);
    const sx = -vz / l,
      sz = vx / l;
    const iron = a.name === 'luiz' || a.name === 'mariapia';
    const structA = [...(iron ? ([150, 132, 120] as const) : ([215, 210, 200] as const)), iron ? CELL.ferro : CELL.betao] as const;
    for (let k = 0; k < N; k++) {
      const s0 = k / N,
        s1 = (k + 1) / N;
      const yOf = (s: number) => a.spring + (a.apex - a.spring) * (1 - (2 * s - 1) ** 2);
      for (const sgn of [-1, 1]) {
        const p: V3 = [a.ax + vx * s0 + sx * sgn * a.half, yOf(s0), a.az + vz * s0 + sz * sgn * a.half];
        const q: V3 = [a.ax + vx * s1 + sx * sgn * a.half, yOf(s1), a.az + vz * s1 + sz * sgn * a.half];
        const parts = chunks.at((p[0] + q[0]) / 2, (p[2] + q[2]) / 2);
        if (parts) beam(parts.buildings, p, q, iron ? 1.6 : 2.2, iron ? 3.2 : 2.4, structA);
      }
      // travessas entre os dois arcos
      if (k % 4 === 0) {
        const s = s0;
        const y0 = yOf(s);
        const cx = a.ax + vx * s,
          cz = a.az + vz * s;
        const parts = chunks.at(cx, cz);
        if (parts) beam(parts.buildings, [cx - sx * a.half, y0, cz - sz * a.half], [cx + sx * a.half, y0, cz + sz * a.half], 0.8, 0.8, structA);
      }
    }
  }
  // túneis
  for (const c of tunnelChains) {
    const dense = densify(
      c.orig.map(p => [p.x, p.z] as P2),
      4
    );
    const s = cumulative(dense.map(([x, z]) => ({ x, z })));
    const L = s[s.length - 1] || 1;
    const hA = terrain.at(dense[0][0], dense[0][1]),
      hB = terrain.at(dense[dense.length - 1][0], dense[dense.length - 1][1]);
    const y = dense.map((_, i) => hA + ((hB - hA) * s[i]) / L);
    const pts: V3[] = dense.map(([x, z], i) => [x, y[i], z]);
    const half = c.width / 2;
    const road = c.roads[0];
    const lift = liftOf(c.cls, c.roads[0].id);
    const H = 5.5;
    ribbon(chunks, 'roads', pts, -half, half, (_x, _z, i) => y[i] + lift, [c.cls, flagsOf(road), Math.min(8, road.lanes), Math.min(255, Math.round(c.width * 4))] as const);
    const wallA = [200, 196, 188, CELL.betao] as const;
    const wallTop = (x: number, z: number, i: number) => {
      const g = terrain.at(x, z);
      return g > y[i] + H + 1.5 ? y[i] + H : Math.max(y[i] + H, g + 0.4);
    };
    const floor = (_x: number, _z: number, i: number) => y[i];
    for (const sgn of [-1, 1]) {
      sideWall(chunks, 'buildings', pts, sgn * (half + 0.5), floor, wallTop, wallA, undefined, true);
      sideWall(chunks, 'buildings', pts, sgn * (half + 0.9), floor, wallTop, wallA);
    }
    // teto (por dentro e por fora)
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i],
        q = pts[i + 1];
      const parts = chunks.at((p[0] + q[0]) / 2, (p[2] + q[2]) / 2);
      if (!parts) continue;
      const len = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
      const sx = (-(q[2] - p[2]) / len) * (half + 0.9),
        sz = ((q[0] - p[0]) / len) * (half + 0.9);
      for (const [dy, ny] of [
        [H, -1],
        [H + 0.6, 1]
      ] as [number, number][])
        parts.buildings.quad(
          [
            [p[0] + sx, p[1] + dy, p[2] + sz],
            [q[0] + sx, q[1] + dy, q[2] + sz],
            [q[0] - sx, q[1] + dy, q[2] - sz],
            [p[0] - sx, p[1] + dy, p[2] - sz]
          ],
          [0, ny, 0],
          [
            [0, 0],
            [len / 4, 0],
            [len / 4, 1],
            [0, 1]
          ],
          wallA
        );
    }
    // bocas: abre o terreno onde ele fica abaixo do teto (+ margem)
    for (let i = 0; i < pts.length; i++) {
      const [x, yy, z] = pts[i];
      const g = terrain.at(x, z);
      if (g > yy + H + 2.5) continue;
      const r = half + 1;
      const i0 = Math.floor((x - r - terrain.x0) / terrain.step),
        i1 = Math.ceil((x + r - terrain.x0) / terrain.step);
      const j0 = Math.floor((z - r - terrain.z0) / terrain.step),
        j1 = Math.ceil((z + r - terrain.z0) / terrain.step);
      for (let j = Math.max(0, j0); j < Math.min(terrain.nz - 1, j1); j++)
        for (let ii = Math.max(0, i0); ii < Math.min(terrain.nx - 1, i1); ii++) {
          const ccx = terrain.x0 + (ii + 0.5) * terrain.step,
            ccz = terrain.z0 + (j + 0.5) * terrain.step;
          if (Math.hypot(ccx - x, ccz - z) <= r + terrain.step * 0.5) terrain.holes[ii + (terrain.nx - 1) * j] = 1;
        }
    }
    pushDecks(chunks, pts, c.width + 0.6, DECK.tunnel, c.layer, lift);
    const sOrig = cumulative(c.orig);
    for (const r of c.roads) {
      if (!drivable(r)) continue;
      const ys = r.nodes.map(id => {
        const k = c.orig.findIndex(o => o.id === id);
        return k >= 0 ? hA + ((hB - hA) * sOrig[k]) / (sOrig[sOrig.length - 1] || 1) + lift : hA;
      });
      addGraph(chunks, r, ys);
    }
  }
  // a Luiz I para o modelo do jogo: o arco e os perfis dos dois tabuleiros (de 4 em 4 m)
  let luiz: LuizData | null = null;
  const la = arches.find(a => a.name === 'luiz');
  const lc = byName.get('luiz') ?? [];
  if (la && lc.length) {
    const longest = (list: Chain[]) => list.reduce((a, b) => (profiles.get(b)!.s.at(-1)! > profiles.get(a)!.s.at(-1)! ? b : a));
    const maxLayer = Math.max(...lc.map(c => c.layer)),
      minLayer = Math.min(...lc.map(c => c.layer));
    const sample = (c: Chain) => {
      const pr = profiles.get(c)!;
      const out: [number, number, number][] = [];
      let last = -Infinity;
      pr.dense.forEach(([x, z], i) => {
        if (pr.s[i] - last >= 4 || i === pr.dense.length - 1) {
          out.push([Math.round(x * 100) / 100, Math.round((pr.y[i] + liftOf(c.cls, c.roads[0].id)) * 100) / 100, Math.round(z * 100) / 100]);
          last = pr.s[i];
        }
      });
      return out;
    };
    luiz = {
      arch: { ax: la.ax, az: la.az, bx: la.bx, bz: la.bz, spring: la.spring, apex: la.apex },
      upper: sample(longest(lc.filter(c => c.layer === maxLayer))),
      lower: maxLayer !== minLayer ? sample(longest(lc.filter(c => c.layer === minLayer))) : []
    };
  }
  return { bridges: bridgeChains.length, tunnels: tunnelChains.length, arches: arches.length, decks: report, luiz };
}

/** Tabuleiro transitável (colisão), cortado por bloco (cada pedaço repete o ponto da emenda). */
function pushDecks(chunks: ChunkSet, pts: V3[], width: number, kind: number, layer: number, lift: number): void {
  let run: V3[] = [];
  let owner: ReturnType<ChunkSet['at']> = null;
  const flush = () => {
    if (owner && run.length >= 2)
      owner.decks.push({ width, kind, layer: Math.max(0, layer) & 255, pts: Float32Array.from(run.flatMap(([x, y, z]) => [x - owner!.ox, y + lift, z - owner!.oz])) });
  };
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i],
      q = pts[i + 1];
    const parts = chunks.at((p[0] + q[0]) / 2, (p[2] + q[2]) / 2);
    if (parts !== owner) {
      flush();
      owner = parts;
      run = [p];
    }
    run.push(q);
  }
  flush();
}
