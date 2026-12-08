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
import type { LuizData } from '../../src/cidade/data/format.ts';
import { ROAD, DECK } from '../../src/cidade/data/format.ts';
import { CELL } from '../../src/cidade/data/atlas.ts';
import { WATER_LEVEL } from '../../src/cidade/data/geo.ts';
import { city } from './city.ts';
import type { Terrain } from './terrain.ts';
import { densify } from './terrain.ts';
import type { Road, P2 } from './osm.ts';
import type { ChunkSet } from './chunks.ts';
import type { MeshBuilder, V3 } from '../../src/cidade/gen/mesh.ts';
import { liftOf, ribbon, sideWall, flagsOf, onGraph, addGraph } from './roads.ts';
import { maxGrade, type Need } from './clearance.ts';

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

function inRing(x: number, z: number, r: P2[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i],
      [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** O ponto onde os segmentos p-q e a-b se cruzam, ou null. */
function segCross(p: P2, q: P2, a: P2, b: P2): P2 | null {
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

/** Distância ao quadrado de (x, z) ao segmento a-b. */
function segDist2(x: number, z: number, a: P2, b: P2): number {
  const vx = b[0] - a[0],
    vz = b[1] - a[1];
  const l2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
  const dx = a[0] + vx * t - x,
    dz = a[1] + vz * t - z;
  return dx * dx + dz * dz;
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

/** A ponte de arco (da definição da cidade) pelo nome. */
const archOf = (name: string) => city().arches.find(a => a.re.test(name));
const archKey = (name: string) => archOf(name)?.key ?? '';
const ironArch = (key: string) => !!city().arches.find(a => a.key === key)?.iron;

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
  anchors: Map<number, number>,
  needs: Map<Road, Need[]> = new Map(),
  /** Contornos dos aquedutos: o tabuleiro assenta neles, sem pilares. */
  carriers: P2[][] = [],
  /** Sem a superfície Lidar dos tabuleiros (o Rio): os viadutos longos ficam com uma altura mínima (ver o perfil). */
  viaductFloor = false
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
    const clear = WATER_LEVEL + (c.layer >= 2 ? 9 : 7);
    // a ponta que fica sobre a água (um troço de ponte partido no meio do rio, um pontão) não desce ao leito: fica à
    // altura de passar sobre a água
    const endH = (id: number, x: number, z: number) => {
      const g = terrain.at(x, z);
      const h = anchors.get(id) ?? g;
      return g < WATER_LEVEL + 0.2 ? Math.max(h, clear) : h;
    };
    const hA = endH(c.orig[0].id, dense[0][0], dense[0][1]),
      hB = endH(c.orig[c.orig.length - 1].id, dense[dense.length - 1][0], dense[dense.length - 1][1]);
    // o vão livre sobre o que passa por baixo (clearance.ts): em cada cruzamento, a altura exigida, e daí para os
    // lados a descer com a rampa máxima
    const grade = maxGrade(c.cls);
    const marks: { s: number; y: number }[] = [];
    for (const r of c.roads)
      for (const n of needs.get(r) ?? []) {
        let bi = 0,
          bd = Infinity;
        dense.forEach(([x, z], i) => {
          const d = Math.hypot(x - n.x, z - n.z);
          if (d < bd) (bd = d), (bi = i);
        });
        marks.push({ s: s[bi], y: n.y - liftOf(c.cls, c.roads[0].id) });
      }
    // o perfil: a reta entre as pontas, levantada pelo envoltório dos mínimos (o chão + 0,6 m, a água, o vão livre
    // sobre o que passa por baixo), cada mínimo a descer para os lados com a rampa máxima. Assim o tabuleiro passa por
    // cima de tudo com a menor subida possível e nunca é mais íngreme que a rampa do tipo de via (a não ser que o
    // próprio chão seja). A folga sobre o chão cresce desde as pontas, que assentam no chão
    // o gabarito de navegação do OSM (o vão central da Rio–Niterói: 60 m), mais a altura da viga (um quinto do vão
    // livre nas pontes de navegação: a viga-caixão de aço do vão central tem 7 a 13 m)
    const marineRoads = c.roads.filter(r => (r.marine ?? 0) > 0);
    const marineAt = (x: number, z: number): number => {
      let best = 0;
      for (const r of marineRoads)
        for (let k = 0; k + 1 < r.pts.length; k++)
          if (segDist2(x, z, r.pts[k], r.pts[k + 1]) < 9) best = Math.max(best, r.marine! * 1.2);
      return best;
    };
    const lb = dense.map(([x, z], i) => {
      const g = (terrain.at0 ?? terrain.at)(x, z);
      if (g < WATER_LEVEL + 0.2) return Math.max(clear, WATER_LEVEL + (marineRoads.length ? marineAt(x, z) : 0));
      // e nunca mais de 1 m abaixo do terreno final (o aterro de uma via vizinha pode subir debaixo dele)
      return Math.max(g + 0.6 * Math.min(1, Math.min(s[i], L - s[i]) / 8), terrain.at(x, z) - 1);
    });
    for (const m of marks) {
      let bi = 0;
      while (bi + 1 < s.length && s[bi + 1] <= m.s) bi++;
      lb[bi] = Math.max(lb[bi], m.y);
    }
    // sem o Lidar dos tabuleiros, um viaduto longo só subia nos cruzamentos e no resto ia rente ao chão (0,6 m): a
    // Linha Vermelha em São Cristóvão, a 4 m, não se via nos pares. Nos viadutos de carro ou de comboio com espaço para
    // subir e descer, o tabuleiro fica pelo menos a 5,5 m do chão (mais 5 m por camada acima da primeira), a subir das
    // pontas com a rampa máxima (as pontas ficam onde estavam)
    if (viaductFloor && c.layer >= 1 && (c.cls <= ROAD.tertiary || c.cls === ROAD.rail || c.cls === ROAD.tram)) {
      const floorH = 5.5 + 5 * (c.layer - 1);
      const ramp = floorH / grade;
      if (L >= 2 * ramp + 30)
        dense.forEach(([x, z], i) => {
          const g = (terrain.at0 ?? terrain.at)(x, z);
          if (g < WATER_LEVEL + 0.2) return;
          lb[i] = Math.max(lb[i], g + floorH * Math.min(1, Math.min(s[i], L - s[i]) / ramp));
        });
    }
    const y = dense.map((_, i) => hA + ((hB - hA) * s[i]) / L);
    // o envoltório em duas varridas (para a frente e para trás), O(n)
    const env = lb.slice();
    for (let i = 1; i < env.length; i++) env[i] = Math.max(env[i], env[i - 1] - grade * (s[i] - s[i - 1]));
    for (let i = env.length - 2; i >= 0; i--) env[i] = Math.max(env[i], env[i + 1] - grade * (s[i + 1] - s[i]));
    for (let i = 1; i < y.length - 1; i++) y[i] = Math.max(y[i], env[i]);
    y[0] = hA;
    y[y.length - 1] = hB;
    const dbg = process.env.DEBUG_BRIDGE?.split(',').map(Number);
    if (dbg && dense.some(([x, z]) => Math.hypot(x - dbg[0], z - dbg[1]) < 30))
      console.log('PONTE', c.name, 'camada', c.layer, 'nós', c.orig[0].id, c.orig.at(-1)!.id, 'âncoras', anchors.get(c.orig[0].id), anchors.get(c.orig.at(-1)!.id), 'pontas', hA.toFixed(1), hB.toFixed(1), 'marcas', marks.map(m => `${m.s.toFixed(0)}:${m.y.toFixed(1)}`).join(' '), 'y', y.slice(0, 4).map(v => v.toFixed(1)).join(' '), '…', y.slice(-3).map(v => v.toFixed(1)).join(' '));
    profiles.set(c, { dense, s, y });
  }
  // arcos: um por ponte com nome, no tabuleiro mais alto
  const arches: Arch[] = [];
  const byName = new Map<string, Chain[]>();
  for (const c of bridgeChains) {
    const k = archKey(c.name);
    if (!k) continue;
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
    const half = ironArch(key) ? 4.5 : Math.max(4, top.width / 2);
    arches.push({ name: key, ax: a[0], az: a[1], bx: b[0], bz: b[1], spring, apex, half });
  }
  // pilares, tabuleiro, guardas e a faixa de rodagem
  for (const c of bridgeChains) {
    const { dense, y } = profiles.get(c)!;
    const pts: V3[] = dense.map(([x, z], i) => [x, y[i], z]);
    const half = c.width / 2;
    const iron = ironArch(archKey(c.name));
    const cell = iron ? CELL.ferro : CELL.betao;
    const tone = iron ? ([150, 132, 120] as const) : ([215, 210, 200] as const);
    const structA = [...tone, cell] as const;
    const thick = c.cls === ROAD.footway || c.cls === ROAD.steps ? 0.7 : iron ? 2.2 : 1.4;
    const road = c.roads[0];
    const lift = liftOf(c.cls, c.roads[0].id);
    const top = (_x: number, _z: number, i: number) => y[i] + lift;
    ribbon(chunks, 'roads', pts, -half, half, top, [c.cls, flagsOf(road), Math.min(8, road.lanes), Math.min(255, Math.round(c.width * 4))] as const);
    // a ponte com modelo próprio no jogo (world/luiz.ts): daqui só sai o piso, a colisão e o grafo
    const custom = !!city().customBridge && archKey(c.name) === city().customBridge;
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
      // candeeiros no tabuleiro das pontes de carros, junto à guarda, dos dois lados alternados, a cada 32 m (nos pares
      // foto × jogo da Arrábida o tabuleiro era escuro e vazio)
      if (c.cls <= ROAD.tertiary) {
        let run = 14;
        let sgn = 1;
        for (let i = 0; i + 1 < pts.length; i++) {
          const p = pts[i],
            q = pts[i + 1];
          const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
          run += len;
          if (run < 32 || len < 0.01) continue;
          run = 0;
          const tx = (q[0] - p[0]) / len,
            tz = (q[2] - p[2]) / len;
          const off = sgn * (half - 0.15);
          sgn = -sgn;
          const x = p[0] - tz * off,
            z = p[2] + tx * off;
          const parts = chunks.at(x, z);
          if (!parts) continue;
          // o candeeiro moderno (código 13 nas centenas do rumo)
          parts.lamps.push(x - parts.ox, p[1] + lift, z - parts.oz, Math.atan2(-tz, tx) + (off > 0 ? Math.PI : 0) + 1300);
        }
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
        if (carriers.some(r => inRing(x, z, r))) continue;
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
      if (!onGraph(r)) continue;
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
    if (a.name === city().customBridge) continue;
    const N = 48;
    const vx = a.bx - a.ax,
      vz = a.bz - a.az;
    const l = Math.hypot(vx, vz);
    const sx = -vz / l,
      sz = vx / l;
    const iron = ironArch(a.name);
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
  // as vias que podem passar por cima de uma passagem inferior (em terra ou em ponte, de carro ou de comboio)
  const overRoads = roads.filter(r => !r.tunnel && (r.cls <= ROAD.service || r.cls === ROAD.rail || r.cls === ROAD.tram));
  const box = (pts: P2[]) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of pts) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    return [x0, z0, x1, z1];
  };
  const overBox = overRoads.map(r => box(r.pts));
  for (const c of tunnelChains) {
    const dense = densify(
      c.orig.map(p => [p.x, p.z] as P2),
      4
    );
    const s = cumulative(dense.map(([x, z]) => ({ x, z })));
    const L = s[s.length - 1] || 1;
    // as bocas à altura da via que chega (o perfil dela), como nas pontes: com o terreno bruto, a boca ficava acima da
    // estrada de acesso (1,7 m no Rebouças, na Lagoa) e o degrau fechava o túnel
    const hA = anchors.get(c.orig[0].id) ?? terrain.at(dense[0][0], dense[0][1]),
      hB = anchors.get(c.orig[c.orig.length - 1].id) ?? terrain.at(dense[dense.length - 1][0], dense[dense.length - 1][1]);
    const y = dense.map((_, i) => hA + ((hB - hA) * s[i]) / L);
    // passagem inferior a pé ou de bicicleta: o chão fica 3,6 m abaixo da via que passa por cima (2,8 m de pé-direito,
    // a laje e o pavimento), descendo das bocas com 15% no máximo (rampa ou escada); sem via por cima não se faz
    const foot = c.cls === ROAD.footway || c.cls === ROAD.pedestrian || c.cls === ROAD.steps || c.cls === ROAD.cycleway;
    // túnel de carros: o chão fica debaixo do terreno com o túnel, a laje e 1,2 m de terra por cima (5,5 + 0,6 + 1,2 m),
    // e desce das bocas com 7% no máximo (rampa aberta até ter cobertura). Antes era uma reta entre as bocas: debaixo de
    // um morro servia, mas debaixo da cidade plana (o Marcello Alencar, o túnel de Ceuta) o túnel ficava à altura da
    // rua, com o caixão de 5,5 m por cima do terreno e os muros a fechar as ruas que passam por cima
    if (!foot) {
      const COVER = 5.5 + 0.6 + 1.2,
        SLOPE = 0.07;
      const half0 = c.width / 2;
      for (let i = 0; i < y.length; i++) {
        // o terreno mais baixo da secção (o eixo e as duas bordas)
        const [x, z] = dense[i];
        const j = Math.min(dense.length - 1, i + 1),
          k = Math.max(0, i - 1);
        const tx = dense[j][0] - dense[k][0],
          tz = dense[j][1] - dense[k][1];
        const tl = Math.hypot(tx, tz) || 1;
        const nx = -tz / tl,
          nz = tx / tl;
        const g = Math.min(terrain.at(x, z), terrain.at(x + nx * half0, z + nz * half0), terrain.at(x - nx * half0, z - nz * half0));
        const cover = g - COVER;
        // o mais fundo que as rampas das bocas deixam chegar
        const reach = Math.max(hA - SLOPE * s[i], hB - SLOPE * (L - s[i]));
        y[i] = Math.max(Math.min(y[i], cover), reach);
      }
    }
    if (foot) {
      const mine = new Set(c.roads.flatMap(r => r.nodes));
      const marks: { s: number; y: number }[] = [];
      const [cx0, cz0, cx1, cz1] = box(dense);
      for (let oi = 0; oi < overRoads.length; oi++) {
        const o = overRoads[oi],
          ob = overBox[oi];
        if (ob[2] < cx0 || ob[0] > cx1 || ob[3] < cz0 || ob[1] > cz1) continue;
        if (o.nodes.some(n => mine.has(n))) continue;
        for (let k = 0; k + 1 < o.pts.length; k++)
          for (let i = 0; i + 1 < dense.length; i++) {
            const x = segCross(dense[i], dense[i + 1], o.pts[k], o.pts[k + 1]);
            if (x) marks.push({ s: s[i] + Math.hypot(x[0] - dense[i][0], x[1] - dense[i][1]), y: terrain.at(x[0], x[1]) - 3.6 });
          }
      }
      if (!marks.length) continue;
      for (let i = 0; i < y.length; i++) for (const m of marks) y[i] = Math.min(y[i], m.y + 0.15 * Math.abs(s[i] - m.s));
      // toda debaixo do chão (o teto com 0,2 m de terra por cima), a subir às pontas como uma escada (50%): antes subia a
      // 15% a partir da rua que passa por cima, e de cada lado ficava uma vala aberta de mais de 20 m no passeio (a
      // passagem da estação do Catete; e abaixo do nível do mar enchia-se de água)
      const L = s[s.length - 1];
      const yA = y[0],
        yB = y[y.length - 1];
      for (let i = 0; i < y.length; i++) {
        const [x, z] = dense[i];
        const deep = terrain.at(x, z) - (2.8 + 0.8);
        y[i] = Math.max(Math.min(y[i], deep), yA - 0.5 * s[i], yB - 0.5 * (L - s[i]));
      }
    }
    // as vias em terra que passam por cima de um túnel de carros ou de comboio (a rua por cima de uma passagem inferior):
    // ali o terreno fica, como a laje da rua (antes abria-se por baixo dela o buraco da boca e o carro parava sem chão ou
    // caía na vala: as autoestradas do Porto paravam em cada passagem inferior), os muros acabam debaixo dela e o teto é a
    // laje; o chão do túnel desce até 4,8 m abaixo dela (4,2 m de pé-direito e a laje), no máximo 2,5 m além do perfil.
    // As vias que vão ao comprido por cima de um túnel raso (a Avenida da República, em Gaia, por cima do metro) também
    // ficam com o chão: a vala da boca fica mais estreita, mas a rua não acaba num buraco
    const over: { pts: P2[]; half: number }[] = [];
    if (!foot) {
      const mine = new Set(c.roads.flatMap(r => r.nodes));
      const [cx0, cz0, cx1, cz1] = box(dense);
      const marks: { s: number; y: number }[] = [];
      for (let oi = 0; oi < overRoads.length; oi++) {
        const o = overRoads[oi],
          ob = overBox[oi];
        if (o.bridge || ob[2] < cx0 || ob[0] > cx1 || ob[3] < cz0 || ob[1] > cz1) continue;
        if (o.nodes.some(n => mine.has(n))) continue;
        let hit = false;
        const reach2 = (o.width / 2 + c.width / 2 + 1) ** 2;
        for (let k = 0; k + 1 < o.pts.length; k++)
          for (let i = 0; i + 1 < dense.length; i++) {
            const x = segCross(dense[i], dense[i + 1], o.pts[k], o.pts[k + 1]);
            if (!x) {
              if (!hit && segDist2(dense[i][0], dense[i][1], o.pts[k], o.pts[k + 1]) <= reach2) hit = true;
              continue;
            }
            hit = true;
            marks.push({ s: s[i] + Math.hypot(x[0] - dense[i][0], x[1] - dense[i][1]), y: terrain.at(x[0], x[1]) - 4.8 });
          }
        if (hit) over.push({ pts: o.pts, half: o.width / 2 + 0.6 });
      }
      const y0 = y.slice();
      for (let i = 0; i < y.length; i++) for (const m of marks) y[i] = Math.max(Math.min(y[i], m.y + 0.1 * Math.abs(s[i] - m.s)), y0[i] - 2.5);
    }
    const underOver = (x: number, z: number): boolean => over.some(o => o.pts.some((p, k) => k + 1 < o.pts.length && segDist2(x, z, p, o.pts[k + 1]) <= o.half * o.half));
    const pts: V3[] = dense.map(([x, z], i) => [x, y[i], z]);
    const half = c.width / 2;
    const road = c.roads[0];
    const lift = liftOf(c.cls, c.roads[0].id);
    const H = foot ? 2.8 : 5.5;
    ribbon(chunks, 'roads', pts, -half, half, (_x, _z, i) => y[i] + lift, [c.cls, flagsOf(road), Math.min(8, road.lanes), Math.min(255, Math.round(c.width * 4))] as const);
    const wallA = [200, 196, 188, CELL.betao] as const;
    // nas passagens a pé, onde o teto ficaria acima do chão é rampa aberta: os muros só até ao chão, mais o guarda-corpo
    const wallTop = (x: number, z: number, i: number) => {
      const g = terrain.at(x, z);
      if (foot) return g > y[i] + H + 0.6 ? y[i] + H : Math.max(y[i] + 1.1, g + 1);
      // debaixo de uma via que passa por cima, o muro acaba debaixo dela (antes subia 1 m acima e fechava-a)
      if (g <= y[i] + H + 1.5 && underOver(x, z)) return Math.max(y[i] + 2.5, g - 0.25);
      // na rampa aberta das bocas, um parapeito de 1 m acima do chão (antes subiam até ao teto e ficavam à vista)
      return g > y[i] + H + 1.5 ? y[i] + H : Math.max(y[i] + 1.1, g + 1);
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
      // sem teto onde ele ficaria à vista (acima do chão): a rampa aberta das bocas; debaixo de uma via que passa por cima,
      // o teto é a laje dela, logo abaixo do chão (só a face de baixo)
      const cover = Math.min(terrain.at(p[0], p[2]) - p[1], terrain.at(q[0], q[2]) - q[1]);
      let top = H;
      if (cover < H + 0.6) {
        if (!underOver((p[0] + q[0]) / 2, (p[2] + q[2]) / 2)) continue;
        top = Math.min(H, cover - 0.7);
        if (top < 2.5) continue;
      }
      const len = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
      const sx = (-(q[2] - p[2]) / len) * (half + 0.9),
        sz = ((q[0] - p[0]) / len) * (half + 0.9);
      for (const [dy, ny] of (top < H ? [[top, -1]] : [
        [H, -1],
        [H + 0.6, 1]
      ]) as [number, number][])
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
    // a estrada de acesso: o terreno nos 30 m antes de cada boca vira uma rampa contínua até à altura da boca (no Rebouças,
    // na Lagoa, subia 1,7 m nos últimos 8 m, a quase 30%, e o carro parava ali como num muro)
    if (!foot && pts.length >= 2)
      for (const [e, o] of [
        [pts[0], pts[1]],
        [pts[pts.length - 1], pts[pts.length - 2]]
      ] as [V3, V3][]) {
        const l = Math.hypot(o[0] - e[0], o[2] - e[2]) || 1;
        const ux = -(o[0] - e[0]) / l,
          uz = -(o[2] - e[2]) / l;
        const D = 30;
        const hOut = terrain.at(e[0] + ux * D, e[2] + uz * D);
        const hEnd = e[1];
        const reach = half + 2.5;
        const i0 = Math.max(0, Math.floor((Math.min(e[0], e[0] + ux * D) - reach - terrain.x0) / terrain.step)),
          i1 = Math.min(terrain.nx - 1, Math.ceil((Math.max(e[0], e[0] + ux * D) + reach - terrain.x0) / terrain.step));
        const j0 = Math.max(0, Math.floor((Math.min(e[2], e[2] + uz * D) - reach - terrain.z0) / terrain.step)),
          j1 = Math.min(terrain.nz - 1, Math.ceil((Math.max(e[2], e[2] + uz * D) + reach - terrain.z0) / terrain.step));
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const gx = terrain.x0 + i * terrain.step,
              gz = terrain.z0 + j * terrain.step;
            const along = (gx - e[0]) * ux + (gz - e[2]) * uz,
              side = Math.abs(-(gx - e[0]) * uz + (gz - e[2]) * ux);
            if (along < -2 || along > D || side > reach) continue;
            const ramp = hEnd + (hOut - hEnd) * Math.max(0, along) / D;
            const w = side <= half + 0.5 ? 1 : 1 - (side - half - 0.5) / 2;
            const k = i + terrain.nx * j;
            terrain.h[k] = terrain.h[k] * (1 - w) + ramp * w;
          }
      }
    // bocas: abre o terreno onde ele fica abaixo do teto (+ margem); nas pontas só para dentro do túnel (para fora da
    // boca o buraco ficava sem chão: a estrada de acesso vê-se, mas o carro parava ali, sem terreno nem tabuleiro)
    const inward = (i: number, cx: number, cz: number): boolean => {
      if (i !== 0 && i !== pts.length - 1) return true;
      const o = i === 0 ? pts[1] : pts[pts.length - 2];
      return (cx - pts[i][0]) * (o[0] - pts[i][0]) + (cz - pts[i][2]) * (o[2] - pts[i][2]) >= 0;
    };
    for (let i = 0; i < pts.length; i++) {
      const [x, yy, z] = pts[i];
      const g = terrain.at(x, z);
      // nas passagens a pé só abre onde o teto já está acima do chão (as rampas de entrada), nunca por baixo da rua
      if (g > yy + H + (foot ? -0.3 : 2.5)) continue;
      const r = half + 1;
      const i0 = Math.floor((x - r - terrain.x0) / terrain.step),
        i1 = Math.ceil((x + r - terrain.x0) / terrain.step);
      const j0 = Math.floor((z - r - terrain.z0) / terrain.step),
        j1 = Math.ceil((z + r - terrain.z0) / terrain.step);
      for (let j = Math.max(0, j0); j < Math.min(terrain.nz - 1, j1); j++)
        for (let ii = Math.max(0, i0); ii < Math.min(terrain.nx - 1, i1); ii++) {
          const ccx = terrain.x0 + (ii + 0.5) * terrain.step,
            ccz = terrain.z0 + (j + 0.5) * terrain.step;
          if (Math.hypot(ccx - x, ccz - z) <= r + terrain.step * 0.5 && inward(i, ccx, ccz) && !underOver(ccx, ccz)) terrain.holes[ii + (terrain.nx - 1) * j] = 1;
        }
    }
    // na rampa aberta das bocas, uma faixa de 2,8 m à altura do chão por fora de cada muro: os buracos do terreno vão um
    // pouco além dos muros e, sem ela, via-se o vazio (a água do nível do mar) entre o muro e o terreno
    if (!foot)
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i],
          q = pts[i + 1];
        const gp = terrain.at(p[0], p[2]),
          gq = terrain.at(q[0], q[2]);
        if (gp > p[1] + H + 2.5 && gq > q[1] + H + 2.5) continue;
        const parts = chunks.at((p[0] + q[0]) / 2, (p[2] + q[2]) / 2);
        if (!parts) continue;
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
        const nx = -(q[2] - p[2]) / len,
          nz = (q[0] - p[0]) / len;
        for (const sgn of [-1, 1]) {
          const a = half + 0.9,
            b = half + 0.9 + 2.8;
          const P = (pt: V3, o: number): V3 => {
            const x = pt[0] + nx * o * sgn,
              z = pt[2] + nz * o * sgn;
            return [x, terrain.at(x, z) + 0.02, z];
          };
          parts.buildings.quad([P(p, a), P(q, a), P(q, b), P(p, b)], [0, 1, 0], [[0, 0], [len / 4, 0], [len / 4, 0.7], [0, 0.7]], [176, 172, 164, CELL.betao + 128] as const);
        }
      }
    // o tabuleiro prolonga-se 5 m para fora de cada boca, à mesma altura (a passagem da estrada para o túnel sem falhas)
    const ext = (a: V3, b: V3): V3 => {
      const l = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1;
      return [a[0] + ((a[0] - b[0]) / l) * 5, a[1], a[2] + ((a[2] - b[2]) / l) * 5];
    };
    const deckPts = pts.length >= 2 ? [ext(pts[0], pts[1]), ...pts, ext(pts[pts.length - 1], pts[pts.length - 2])] : pts;
    pushDecks(chunks, deckPts, c.width + 0.6, DECK.tunnel, c.layer, lift);
    const sOrig = cumulative(c.orig);
    for (const r of c.roads) {
      if (!onGraph(r)) continue;
      // a altura de cada nó: a do perfil do túnel na mesma distância ao longo dele
      const yAt = (d: number) => {
        const t = (d / (sOrig[sOrig.length - 1] || 1)) * L;
        let i = 1;
        while (i < s.length - 1 && s[i] < t) i++;
        const u = Math.min(1, Math.max(0, (t - s[i - 1]) / Math.max(1e-6, s[i] - s[i - 1])));
        return y[i - 1] + (y[i] - y[i - 1]) * u;
      };
      const ys = r.nodes.map(id => {
        const k = c.orig.findIndex(o => o.id === id);
        return k >= 0 ? yAt(sOrig[k]) + lift : hA;
      });
      addGraph(chunks, r, ys);
    }
  }
  // a Luiz I para o modelo do jogo: o arco e os perfis dos dois tabuleiros (de 4 em 4 m)
  let luiz: LuizData | null = null;
  const la = arches.find(a => a.name === city().customBridge);
  const lc = byName.get(city().customBridge ?? '') ?? [];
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
