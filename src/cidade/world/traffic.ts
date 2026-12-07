/**
 * O trânsito e os transportes públicos, à volta da câmara:
 * - o grafo das vias dos blocos carregados, juntado pelos ids dos nós do OSM;
 * - carros e autocarros nas ruas (faixa da direita, sentidos únicos, abrandam nas curvas e atrás de quem vai
 *   à frente, incluindo o carro do jogador), que aparecem longe e somem quando ficam para trás;
 * - metro, elétricos e comboios nas linhas reais (as arestas de carril do grafo, com o tipo de linha),
 *   articulados (cada módulo segue a linha), que vão até ao fim da linha, param e voltam.
 * Tudo desenhado em instâncias (uma malha por tipo de veículo).
 */
import * as THREE from 'three';
import type { ChunkView } from './chunkview.ts';
import { CAST } from '../render/shadows.ts';

const RAIL = { metro: 1, tram: 2, train: 3, funicular: 4, bonde: 5, subway: 6 } as const;

interface GNode {
  id: number;
  x: number;
  y: number;
  z: number;
  out: GEdge[];
  /** As arestas que chegam ao nó (para saber se é cruzamento e quem vem pela direita). */
  inn: GEdge[];
  /** Semáforo: o rumo de referência (as aproximações perto dele são o eixo A) e o desvio do ciclo (s). */
  signal?: { ref: number; offset: number };
}

/** O ciclo dos semáforos (s): eixo A verde 25, amarelo 4, todos vermelhos 1; o eixo B igual a seguir. */
const CYCLE = 60;
type Light = 'g' | 'y' | 'r';
function lightFor(n: GNode, e: GEdge, t: number): Light {
  if (!n.signal) return 'g';
  const ph = (((t + n.signal.offset) % CYCLE) + CYCLE) % CYCLE;
  const axisA = Math.abs(Math.cos(Math.atan2(e.dz, e.dx) - n.signal.ref)) >= Math.SQRT1_2;
  const p = axisA ? ph : (ph + CYCLE / 2) % CYCLE;
  return p < 25 ? 'g' : p < 29 ? 'y' : 'r';
}
interface GEdge {
  a: GNode;
  b: GNode;
  len: number;
  cls: number;
  kind: number;
  lanes: number;
  dx: number;
  dz: number;
  /** Só ônibus (os corredores do BRT). */
  bus?: boolean;
}

interface RoadCar {
  edge: GEdge;
  s: number;
  speed: number;
  bus: boolean;
  color: THREE.Color;
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  next: GEdge | null;
  stop: number;
  /** Tempo parado à espera num cruzamento (para desfazer impasses). */
  wait: number;
  id: number;
  /** Chegou ao fim de uma via sem saída longe da câmara: sai na próxima volta. */
  gone?: boolean;
  /** Há quanto tempo está parado (s). */
  still?: number;
  /** Retido antes do cruzamento (sinal ou preferência) nesta volta. */
  hold?: boolean;
}

interface Line {
  kind: number;
  pts: THREE.Vector3[];
  acc: number[];
  len: number;
  /** A caixa da linha no plano (para a distância à câmara). */
  box: [number, number, number, number];
}

interface RailUnit {
  line: Line;
  s: number;
  dir: 1 | -1;
  speed: number;
  wait: number;
  modules: number;
  moduleLen: number;
}

export interface TrafficMeshes {
  car: THREE.InstancedMesh;
  bus: THREE.InstancedMesh;
  metroNose: THREE.InstancedMesh;
  /** O elétrico moderno e articulado (o VLT do Rio), quando a cidade o tem. */
  vltNose: THREE.InstancedMesh;
  vltMid: THREE.InstancedMesh;
  metroMid: THREE.InstancedMesh;
  tram: THREE.InstancedMesh;
  /** O elétrico histórico de bitola estreita (o bonde de Santa Teresa), mesmo numa cidade com VLT. */
  bonde: THREE.InstancedMesh;
  trainCab: THREE.InstancedMesh;
  trainMid: THREE.InstancedMesh;
  /** O metro pesado (carruagens compridas, sem pantógrafo: o MetrôRio à superfície). */
  subwayCab: THREE.InstancedMesh;
  subwayMid: THREE.InstancedMesh;
}

const CAR_COLORS = [0xe8e8e4, 0x15161a, 0x8c9096, 0x23364f, 0x7a1c1c, 0xb8b2a2, 0x2c4a3a, 0x4a4f57, 0xd8c070, 0x5a6c88, 0x101010, 0xcfd2d6];
const SPEED: Record<number, number> = { 0: 22, 1: 18, 2: 14, 3: 12.5, 4: 11, 5: 8, 6: 6 };

/** O carro do jogador, para os outros o evitarem e baterem nele. */
export interface PlayerCar {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  forward: number;
  impact: number;
}

export class Traffic {
  private nodes = new Map<number, GNode>();
  private roadEdges: GEdge[] = [];
  private lines: Line[] = [];
  private cars: RoadCar[] = [];
  private rail: RailUnit[] = [];
  private key = '';
  /** O relógio dos semáforos (s). */
  private clock = 0;
  /** Batidas entre carros do trânsito desde o começo (dois a menos de 2 m), e os pares já contados. */
  collisions = 0;
  /** Cruzamentos com semáforo no grafo carregado. */
  signals = 0;
  get count(): number {
    return this.cars.length;
  }
  /** As composições de carril: o centro do primeiro módulo, o rumo e o tipo (RAIL), para as capturas de perto. */
  trains(): { x: number; y: number; z: number; yaw: number; kind: number }[] {
    return this.rail.map(u => {
      const front = u.dir > 0 ? u.s : u.s - u.modules * u.moduleLen;
      const center = u.dir > 0 ? front - 0.5 * u.moduleLen : front + 0.5 * u.moduleLen;
      let yaw = this.sample(u.line, center, this.tmp);
      if (u.dir < 0) yaw += Math.PI;
      return { x: this.tmp.x, y: this.tmp.y, z: this.tmp.z, yaw, kind: u.line.kind };
    });
  }
  /** Quantos carros estão a menos de r metros de (x, z): para medir se o trânsito está onde se vê. */
  carsNear(x: number, z: number, r: number, minY = -Infinity): number {
    return this.cars.filter(c => Math.hypot(c.pos.x - x, c.pos.z - z) < r && c.pos.y >= minY).length;
  }
  /** Os autocarros que andam (posição e rumo), para as capturas de perto. */
  buses(): { x: number; y: number; z: number; yaw: number }[] {
    return this.cars.filter(c => c.bus).map(c => ({ x: c.pos.x, y: c.pos.y, z: c.pos.z, yaw: c.yaw }));
  }
  /** A fração dos carros a andar (mais de 1 m/s) e a velocidade média (m/s): para ver se o trânsito flui. */
  flow(): { moving: number; speed: number; stuck: number } {
    if (!this.cars.length) return { moving: 0, speed: 0, stuck: 0 };
    let m = 0,
      v = 0,
      st = 0;
    for (const c of this.cars) {
      if (c.speed > 1) m++;
      v += c.speed;
      if ((c.still ?? 0) > 30) st++;
    }
    return { moving: m / this.cars.length, speed: v / this.cars.length, stuck: st };
  }
  /** Os carros parados há mais de 30 s e porquê (para depurar os engarrafamentos). */
  stuckInfo(): unknown[] {
    return this.cars
      .filter(c => (c.still ?? 0) > 30)
      .map(c => ({
        id: c.id,
        edge: `${c.edge.a.id}>${c.edge.b.id}`,
        s: +c.s.toFixed(1),
        len: +c.edge.len.toFixed(1),
        cls: c.edge.cls,
        hold: !!c.hold,
        light: c.edge.b.signal ? lightFor(c.edge.b, c.edge, this.clock) : '-',
        by: this.blocker.get(c)?.o?.id ?? (this.blocker.get(c) ? 'jogador' : null),
        d: this.blocker.get(c)?.d ?? null,
        next: c.next ? `${c.next.a.id}>${c.next.b.id}` : null,
        jn: c.edge.b.inn.length + '/' + c.edge.b.out.length
      }));
  }

  /** Os pares de carros a menos de 2 m (para depurar as batidas). */
  closePairs(): unknown[] {
    const out: unknown[] = [];
    const info = (c: RoadCar) => ({ id: c.id, edge: `${c.edge.a.id}>${c.edge.b.id}`, cls: c.edge.cls, len: +c.edge.len.toFixed(1), s: +c.s.toFixed(1), v: +c.speed.toFixed(1), yaw: +c.yaw.toFixed(2), next: c.next ? `${c.next.a.id}>${c.next.b.id}` : null, blocked: this.blocker.get(c)?.d ?? null, by: this.blocker.get(c)?.o?.id ?? null, sig: !!c.edge.b.signal, wait: +c.wait.toFixed(1) });
    for (let i = 0; i < this.cars.length; i++)
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i],
          b = this.cars[j];
        const d = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
        const fx = -Math.sin(a.yaw),
          fz = -Math.cos(a.yaw);
        const along = Math.abs((b.pos.x - a.pos.x) * fx + (b.pos.z - a.pos.z) * fz),
          side = Math.abs((b.pos.x - a.pos.x) * fz - (b.pos.z - a.pos.z) * fx);
        if (along < ((a.bus ? 12 : 4.4) + (b.bus ? 12 : 4.4)) * 0.4 && side < ((a.bus ? 2.5 : 1.8) + (b.bus ? 2.5 : 1.8)) * 0.4) out.push({ d: +d.toFixed(2), along: +along.toFixed(1), side: +side.toFixed(1), a: info(a), b: info(b) });
      }
    return out;
  }
  private hits = new Map<string, number>();
  private serial = 0;
  private dummy = new THREE.Object3D();
  private tmp = new THREE.Vector3();
  maxCars = 60;
  /** Os elétricos são modernos e articulados (VLT) em vez do histórico de um módulo. */
  modernTram = false;
  maxBuses = 5;
  radius = 260;

  readonly meshes: TrafficMeshes;

  constructor(meshes: TrafficMeshes) {
    this.meshes = meshes;
    for (const m of Object.values(meshes)) {
      m.count = 0;
      m.frustumCulled = false;
      m.layers.enable(CAST);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
  }

  /** Refaz o grafo quando o conjunto de blocos carregados muda. */
  sync(views: ChunkView[]): void {
    const key = views
      .map(v => v.origin.join(','))
      .sort()
      .join(';');
    if (key === this.key) return;
    this.key = key;
    this.nodes.clear();
    this.signals = 0;
    this.roadEdges = [];
    const railEdges: GEdge[] = [];
    const node = (id: number, x: number, y: number, z: number): GNode => {
      let n = this.nodes.get(id);
      if (!n) {
        n = { id, x, y, z, out: [], inn: [] };
        this.nodes.set(id, n);
      }
      return n;
    };
    for (const v of views) {
      const g = v.graph;
      if (!g) continue;
      const [ox, oz] = v.origin;
      for (let e = 0; e < g.edges.length / 2; e++) {
        const ia = g.edges[e * 2],
          ib = g.edges[e * 2 + 1];
        const a = node(g.ids[ia], g.nodes[ia * 3] + ox, g.nodes[ia * 3 + 1], g.nodes[ia * 3 + 2] + oz);
        const b = node(g.ids[ib], g.nodes[ib * 3] + ox, g.nodes[ib * 3 + 1], g.nodes[ib * 3 + 2] + oz);
        const cls = g.info[e * 4],
          ow = g.info[e * 4 + 1] & 3,
          lanes = g.info[e * 4 + 2],
          busOnly = (g.info[e * 4 + 3] & 128) !== 0;
        const rail = cls === 10 || cls === 11;
        const mk = (p: GNode, q: GNode): GEdge => {
          const len = Math.hypot(q.x - p.x, q.z - p.z) || 0.01;
          return { a: p, b: q, len, cls, kind: rail ? lanes : 0, lanes: rail ? 1 : lanes, dx: (q.x - p.x) / len, dz: (q.z - p.z) / len, bus: busOnly };
        };
        if (rail) {
          const f = mk(a, b),
            r = mk(b, a);
          railEdges.push(f);
          a.out.push(f);
          b.out.push(r);
          continue;
        }
        if (cls > 6) continue;
        if (ow !== 2) {
          const f = mk(a, b);
          a.out.push(f);
          b.inn.push(f);
          this.roadEdges.push(f);
        }
        if (ow !== 1) {
          const r = mk(b, a);
          b.out.push(r);
          a.inn.push(r);
          this.roadEdges.push(r);
        }
      }
    }
    this.buildLines(railEdges);
    // os semáforos: cada um vai para o cruzamento (três ou mais vias) mais perto, a menos de 30 m
    const junctions: GNode[] = [];
    for (const n of this.nodes.values()) {
      const nb = new Set<number>();
      for (const e of n.out) if (e.kind === 0) nb.add(e.b.id);
      for (const e of n.inn) if (e.kind === 0) nb.add(e.a.id);
      if (nb.size >= 3) junctions.push(n);
    }
    const G = 40;
    const grid = new Map<string, GNode[]>();
    for (const n of junctions) {
      const k = `${Math.floor(n.x / G)},${Math.floor(n.z / G)}`;
      const l = grid.get(k);
      if (l) l.push(n);
      else grid.set(k, [n]);
    }
    for (const v of views) {
      const sg = v.signals;
      if (!sg) continue;
      const [ox, oz] = v.origin;
      for (let i = 0; i < sg.length; i += 2) {
        const x = sg[i] + ox,
          z = sg[i + 1] + oz;
        let best: GNode | null = null,
          bd = 30;
        for (let gx = Math.floor(x / G) - 1; gx <= Math.floor(x / G) + 1; gx++)
          for (let gz = Math.floor(z / G) - 1; gz <= Math.floor(z / G) + 1; gz++)
            for (const n of grid.get(`${gx},${gz}`) ?? []) {
              const d = Math.hypot(n.x - x, n.z - z);
              if (d < bd) (bd = d), (best = n);
            }
        if (best && !best.signal) {
          this.signals++;
          const first = best.inn.find(e => e.kind === 0) ?? best.out[0];
          best.signal = { ref: first ? Math.atan2(first.dz, first.dx) : 0, offset: (best.id % 997) % CYCLE };
        }
      }
    }
    // os carros que estavam em arestas que já não existem são retirados
    const alive = new Set(this.roadEdges);
    this.cars = this.cars.filter(c => alive.has(c.edge));
    // as composições ficam onde estavam, na linha nova que passa por lá (antes eram todas tiradas a cada bloco que
    // carregava, e voltavam noutro sítio)
    const keep: RailUnit[] = [];
    for (const u of this.rail) {
      const total = u.modules * u.moduleLen;
      const yaw = this.sample(u.line, u.s, this.tmp);
      const hit = this.project(u.line.kind, this.tmp.x, this.tmp.z);
      if (!hit) continue;
      // o sentido da linha nova: se for ao contrário, a ponta alta passa a ser a baixa
      const same = -Math.sin(yaw) * hit.dx + -Math.cos(yaw) * hit.dz >= 0;
      const s2 = same ? hit.s : hit.s + total;
      if (s2 < total || s2 > hit.line.len) continue;
      keep.push({ ...u, line: hit.line, s: s2, dir: (same ? u.dir : -u.dir) as 1 | -1 });
    }
    this.rail = keep;
  }

  /** O ponto mais perto (a menos de 4 m) numa linha do tipo dado: a linha, a distância ao longo dela e o rumo. */
  private project(kind: number, x: number, z: number): { line: Line; s: number; dx: number; dz: number } | null {
    let best: { line: Line; s: number; dx: number; dz: number } | null = null,
      bd = 4;
    for (const l of this.lines) {
      if (l.kind !== kind || x < l.box[0] - bd || x > l.box[2] + bd || z < l.box[1] - bd || z > l.box[3] + bd) continue;
      for (let i = 0; i + 1 < l.pts.length; i++) {
        const a = l.pts[i],
          b = l.pts[i + 1];
        const ex = b.x - a.x,
          ez = b.z - a.z;
        const L2 = ex * ex + ez * ez;
        if (L2 < 1e-6) continue;
        const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / L2));
        const d = Math.hypot(a.x + ex * t - x, a.z + ez * t - z);
        if (d < bd) {
          const L = Math.sqrt(L2);
          bd = d;
          best = { line: l, s: l.acc[i] + t * L, dx: ex / L, dz: ez / L };
        }
      }
    }
    return best;
  }

  /** Junta as arestas de carril em linhas (caminhos longos, sempre pela continuação mais a direito). */
  private buildLines(edges: GEdge[]): void {
    this.lines = [];
    const used = new Set<GEdge>();
    const twin = (e: GEdge) => e.b.out.find(o => o.b === e.a && o.kind === e.kind);
    const walk = (start: GEdge): GEdge[] => {
      const path: GEdge[] = [start];
      used.add(start);
      const tw = twin(start);
      if (tw) used.add(tw);
      let cur = start;
      for (let guard = 0; guard < 5000; guard++) {
        let best: GEdge | null = null,
          bd = -2;
        for (const o of cur.b.out) {
          if (o.kind !== start.kind || o.b === cur.a || used.has(o)) continue;
          const d = o.dx * cur.dx + o.dz * cur.dz;
          if (d > bd && d > 0.5) (bd = d), (best = o);
        }
        if (!best) break;
        used.add(best);
        const t = twin(best);
        if (t) used.add(t);
        path.push(best);
        cur = best;
      }
      return path;
    };
    // começa nas pontas (nós com uma só ligação do mesmo tipo), depois o resto
    const sorted = [...edges].sort((p, q) => p.a.out.filter(o => o.kind === p.kind).length - q.a.out.filter(o => o.kind === q.kind).length);
    for (const e of sorted) {
      if (used.has(e)) continue;
      const fwd = walk(e);
      const pts = [new THREE.Vector3(fwd[0].a.x, fwd[0].a.y, fwd[0].a.z), ...fwd.map(f => new THREE.Vector3(f.b.x, f.b.y, f.b.z))];
      const acc = [0];
      for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
      const len = acc[acc.length - 1];
      const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const p of pts) (box[0] = Math.min(box[0], p.x)), (box[1] = Math.min(box[1], p.z)), (box[2] = Math.max(box[2], p.x)), (box[3] = Math.max(box[3], p.z));
      if (len > (e.kind === RAIL.funicular ? 40 : 160)) this.lines.push({ kind: e.kind, pts, acc, len, box });
    }
    this.lines.sort((a, b) => b.len - a.len);
  }

  /** Ponto e direção a uma distância s ao longo da linha. */
  private sample(line: Line, s: number, out: THREE.Vector3): number {
    s = Math.max(0, Math.min(line.len, s));
    let lo = 0,
      hi = line.acc.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (line.acc[mid] < s) lo = mid;
      else hi = mid;
    }
    const a = line.pts[lo],
      b = line.pts[hi];
    const t = (s - line.acc[lo]) / Math.max(1e-6, line.acc[hi] - line.acc[lo]);
    out.lerpVectors(a, b, t);
    return Math.atan2(-(b.x - a.x), -(b.z - a.z));
  }

  /** Para as capturas: o trânsito parado onde está. */
  paused = false;
  update(dt: number, cam: THREE.Vector3, player: PlayerCar | null, time: number): void {
    if (this.paused) dt = 0;
    dt = Math.min(dt, 0.05);
    this.updateRoad(dt, cam, player);
    this.updateRail(dt, cam);
    this.draw(time);
  }

  /** As arestas onde um carro pode entrar perto da câmara, com o peso acumulado (refeitas a cada 40 m ou grafo novo). */
  private spawnAt = new THREE.Vector3(Infinity, 0, 0);
  private spawnEdges: GEdge[] = [];
  private spawnSum: number[] = [];
  private spawnGraph: GEdge[] | null = null;
  private spawnCar(cam: THREE.Vector3, bus: boolean): void {
    if (!this.roadEdges.length) return;
    // o sorteio pelo comprimento e pela importância da via, só entre as que estão perto (antes: uma aresta qualquer
    // do grafo carregado, quase sempre longe, e nunca nas autoestradas nem nas vias rápidas, que ficavam vazias: a
    // Ponte da Arrábida sem um carro)
    if (this.spawnGraph !== this.roadEdges || Math.hypot(cam.x - this.spawnAt.x, cam.z - this.spawnAt.z) > 40) {
      this.spawnGraph = this.roadEdges;
      this.spawnAt.copy(cam);
      const W: Record<number, number> = { 0: 2.6, 1: 2.2, 2: 1.7, 3: 1.4, 4: 1, 5: 0.55 };
      let acc = 0;
      this.spawnEdges = this.roadEdges.filter(e => e.cls <= 5 && e.len >= 8 && Math.hypot(e.a.x + e.dx * e.len * 0.5 - cam.x, e.a.z + e.dz * e.len * 0.5 - cam.z) < this.radius * 0.9 + e.len * 0.5);
      this.spawnSum = this.spawnEdges.map(e => (acc += e.len * W[e.cls]));
    }
    if (!this.spawnEdges.length) return;
    for (let tries = 0; tries < 30; tries++) {
      const r = Math.random() * this.spawnSum[this.spawnSum.length - 1];
      let lo = 0,
        hi = this.spawnSum.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (this.spawnSum[mid] < r) lo = mid + 1;
        else hi = mid;
      }
      const e = this.spawnEdges[lo];
      if (e.cls > (bus ? 4 : 5) || (bus && e.cls < 2) || (e.bus && !bus)) continue;
      const s = Math.random() * e.len;
      const x = e.a.x + e.dx * s,
        z = e.a.z + e.dz * s;
      const d = Math.hypot(x - cam.x, z - cam.z);
      if (d < 50 || d > this.radius * 0.9) continue;
      if (this.cars.some(c => c.pos.distanceTo(this.tmp.set(x, c.pos.y, z)) < 14)) continue;
      const color = new THREE.Color(bus ? [0x1c5a9a, 0x9a1c2a, 0x2a7a3a][Math.floor(Math.random() * 3)] : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]);
      const car: RoadCar = { edge: e, s, speed: SPEED[e.cls] * 0.6, bus, color, pos: new THREE.Vector3(x, e.a.y, z), yaw: Math.atan2(-e.dx, -e.dz), pitch: 0, next: null, stop: 0, wait: 0, id: ++this.serial };
      this.cars.push(car);
      return;
    }
  }

  private chooseNext(e: GEdge, bus: boolean): GEdge | null {
    const opts = e.b.out.filter(o => o.b !== e.a && o.kind === 0 && o.cls <= (bus ? 4 : 6) && (bus || !o.bus));
    // beco sem saída: sem meia-volta (cruzava a outra faixa por cima de quem vinha atrás); o carro sai do mundo
    if (!opts.length) return null;
    // prefere seguir em frente e por vias da mesma importância
    let total = 0;
    const w = opts.map(o => {
      const straight = o.dx * e.dx + o.dz * e.dz;
      const k = Math.max(0.05, 0.6 + straight) * (o.cls <= e.cls ? 1.6 : 1) * (o.cls >= 6 ? 0.25 : 1);
      total += k;
      return k;
    });
    let r = Math.random() * total;
    for (let i = 0; i < opts.length; i++) if ((r -= w[i]) <= 0) return opts[i];
    return opts[0];
  }

  private blocker = new Map<RoadCar, { d: number; o: RoadCar | null }>();

  /** A faixa (o desvio para a direita) de uma aresta de rua. */
  private laneOf(e: GEdge): number {
    return e.b.out.some(o => o.b === e.a) ? Math.max(1.5, e.lanes * 0.8) : 0;
  }

  /** A continuação mais a direito de uma aresta (sem meia-volta), para olhar à frente além da próxima. */
  private straight(e: GEdge, bus: boolean): GEdge | null {
    let best: GEdge | null = null,
      bd = -2;
    for (const o of e.b.out) {
      if (o.b === e.a || o.kind !== 0 || (o.bus && !bus)) continue;
      const d = o.dx * e.dx + o.dz * e.dz;
      if (d > bd) (bd = d), (best = o);
    }
    return best;
  }

  /** Os próximos 20 m da rota do carro, na faixa, a cada 2 m: a aresta, a próxima escolhida e, depois dela, as
   * continuações mais a direito (os cruzamentos do OSM têm troços de 1 m, e olhar só uma aresta à frente era ver 2 m). */
  private pathOf(c: RoadCar): { x: number; z: number; d: number }[] {
    const out: { x: number; z: number; d: number }[] = [];
    let e: GEdge | null = c.edge,
      s = c.s;
    let hops = 0;
    for (let d = 2; d <= 20 && e; d += 2) {
      s += 2;
      while (e && s > e.len) {
        s -= e.len;
        e = e === c.edge ? c.next : this.straight(e, c.bus);
        if (++hops > 12) e = null;
      }
      if (!e) break;
      const lat = this.laneOf(e);
      out.push({ x: e.a.x + e.dx * s - e.dz * lat, z: e.a.z + e.dz * s + e.dx * lat, d });
    }
    return out;
  }

  /** Deve parar antes do cruzamento no fim da aresta? (sinal vermelho ou amarelo, ou a vez de outro) */
  private mustYield(c: RoadCar, toEnd: number, player: PlayerCar | null): boolean {
    const e = c.edge,
      n = e.b;
    if (n.signal) {
      const l = lightFor(n, e, this.clock);
      // no amarelo passa quem já está perto da linha e não consegue parar
      return l === 'r' || (l === 'y' && toEnd > 6 + c.speed * 0.8);
    }
    if (n.inn.length + n.out.length < 5 && n.out.length < 3) return false;
    // cruzamento sem semáforo: quem está dentro dele, a via maior e quem vem pela direita passam primeiro
    for (const o of this.cars) {
      if (o === c) continue;
      const inside = o.edge.a === n && o.s < 7 && o.edge !== c.next;
      const coming = o.edge.b === n && o.edge.len - o.s < 18 && o.edge.a !== e.a && !o.hold;
      if (inside && Math.hypot(o.pos.x - n.x, o.pos.z - n.z) < 9) return true;
      if (!coming) continue;
      if (o.edge.cls < e.cls) return true;
      if (o.edge.cls > e.cls) continue;
      // a mesma importância: cede a quem vem pela direita (a direita de (dx, dz) é (-dz, dx)), a não ser que já
      // espere há muito (impasse nos quatro lados)
      const rx = o.pos.x - n.x,
        rz = o.pos.z - n.z;
      if (rx * -e.dz + rz * e.dx > 0 && c.wait < 5) return true;
    }
    // o carro do jogador parado ou a passar no cruzamento
    if (player && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 9) return true;
    return false;
  }

  private updateRoad(dt: number, cam: THREE.Vector3, player: PlayerCar | null): void {
    this.clock += dt;
    // aparecem e somem
    // os engarrafamentos em anel (uma rotunda cheia, cada um à espera do da frente) desfazem-se: quem está parado há
    // mais de 25 s longe da câmara (ou há mais de 60 s em qualquer lugar) sai do mundo; e não nascem carros novos
    // enquanto mais de 30% estiverem parados
    this.cars = this.cars.filter(c => {
      const d = Math.hypot(c.pos.x - cam.x, c.pos.z - cam.z);
      const still = c.still ?? 0;
      return !c.gone && d < this.radius && !(still > 25 && d > 70) && still < 60;
    });
    const buses = this.cars.filter(c => c.bus).length;
    const jammed = this.cars.filter(c => (c.still ?? 0) > 10).length;
    if (this.cars.length < this.maxCars && jammed <= this.cars.length * 0.3) this.spawnCar(cam, buses < this.maxBuses && Math.random() < 0.25);
    this.keepApart();
    // os caminhos (pontos a cada 2 m nos próximos 20 m) e quem bloqueia cada carro; se dois se bloqueiam um ao outro,
    // passa o de número menor
    const paths = new Map<RoadCar, { x: number; z: number; d: number }[]>();
    // quem está retido (sinal vermelho, a vez de outro) só reclama a rota até à linha de parada: senão o carro parado
    // no vermelho "chegava primeiro" ao cruzamento e quem tinha verde esperava por ele para sempre
    for (const c of this.cars) {
      if (!c.next) c.next = this.chooseNext(c.edge, c.bus);
      const toEnd = c.edge.len - c.s;
      c.hold = toEnd < 45 && toEnd > 4 && this.mustYield(c, toEnd, player);
      const pts = this.pathOf(c);
      paths.set(c, c.hold ? pts.filter(p => p.d <= toEnd - 6) : pts);
    }
    this.blocker.clear();
    for (const c of this.cars) {
      const pts = paths.get(c)!;
      let best: { d: number; o: RoadCar | null } | null = null;
      const test = (x: number, z: number, r: number, o: RoadCar | null) => {
        // atrás de mim não conta
        if ((x - c.pos.x) * -Math.sin(c.yaw) + (z - c.pos.z) * -Math.cos(c.yaw) < 0.5) return;
        for (const p of pts) {
          if (best && p.d >= best.d) break;
          if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && Math.hypot(p.x - x, p.z - z) < r) {
            best = { d: p.d, o };
            break;
          }
        }
      };
      for (const o of this.cars) {
        if (o === c || Math.abs(o.pos.x - c.pos.x) > 26 || Math.abs(o.pos.z - c.pos.z) > 26) continue;
        // na mesma aresta manda a ordem ao longo dela (dois carros no mesmo ponto não se viam: cada um achava o outro
        // atrás de si, e andavam juntos, um dentro do outro)
        if (o.edge === c.edge) {
          if (o.s > c.s || (o.s === c.s && o.id < c.id)) {
            const d = o.s - c.s;
            if (!best || d < (best as { d: number }).d) best = { d, o };
          }
          continue;
        }
        test(o.pos.x, o.pos.z, o.bus || c.bus ? 2.6 : 2.1, o);
        // as rotas que se encontram nos próximos 12 m (uma junção, um cruzamento): espera quem chega depois ao ponto
        // de encontro (no empate, o de número maior)
        const op = paths.get(o)!;
        const r2 = (o.bus || c.bus ? 3 : 2.4) ** 2;
        for (const p of pts) {
          if (p.d > 12 || (best && p.d >= (best as { d: number }).d)) break;
          let hit: number | null = null;
          for (const q of op) {
            if (q.d > 12) break;
            if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 < r2) {
              hit = q.d;
              break;
            }
          }
          if (hit === null) continue;
          if (hit < p.d || (hit === p.d && o.id < c.id)) best = { d: p.d, o };
          break;
        }
      }
      if (player) test(player.pos.x, player.pos.z, 2.3, null);
      if (best) this.blocker.set(c, best);
    }
    for (const [c, b] of this.blocker) {
      const o = b.o;
      if (o && o.edge !== c.edge && this.blocker.get(o)?.o === c && c.id < o.id) this.blocker.delete(c);
    }
    for (const c of this.cars) {
      const e = c.edge;
      if (!c.next) c.next = this.chooseNext(e, c.bus);
      // velocidade alvo: a da via, menos nas curvas, menos atrás de alguém
      let target = SPEED[e.cls] * (c.bus ? 0.8 : 1);
      const toEnd = e.len - c.s;
      if (c.next && toEnd < 14) {
        const turn = 1 - (c.next.dx * e.dx + c.next.dz * e.dz);
        target = Math.min(target, 3 + (1 - Math.min(1, turn)) * 10 + toEnd * 0.5);
      }
      // semáforo e preferência: para na linha (6 m antes do meio do cruzamento)
      if (c.hold) {
        target = Math.min(target, Math.max(0, (toEnd - 6) * 0.7));
        if (c.speed < 0.5) c.wait += dt;
      } else c.wait = 0;
      // quem está no caminho: os próximos 20 m da rota de verdade (a aresta e a seguinte, na faixa), não só em frente
      // em linha reta; assim trava para quem cruza o cruzamento ou está depois da curva
      // a distância de centro a centro até quem bloqueia: meio comprimento de cada um (carro 4,4 m, ônibus 12 m) e 1 m;
      // a velocidade cai a zero 1,5 m antes disso
      const block = this.blocker.get(c);
      const keepTo = (o: RoadCar | null) => ((c.bus ? 12 : 4.4) + (o ? (o.bus ? 12 : 4.4) : 4.6)) / 2 + 1;
      if (block) target = Math.min(target, Math.max(0, (block.d - keepTo(block.o) - 1.5) * 1.3));
      if (c.stop > 0) {
        c.stop -= dt;
        target = 0;
      }
      const acc = target > c.speed ? 2.6 : 7;
      c.speed += Math.max(-acc * dt, Math.min(acc * dt, target - c.speed));
      // e nunca avança mais do que o espaço até quem bloqueia (na mesma aresta, a distância ao longo dela; nas outras,
      // até ao ponto da rota onde ele está, menos um carro)
      let adv = c.speed * dt;
      const blk = this.blocker.get(c);
      if (blk) {
        const keep = keepTo(blk.o);
        const room = Math.max(0, blk.d - keep);
        if (adv > room) {
          adv = room;
          c.speed = Math.min(c.speed, room / Math.max(dt, 1e-3));
        }
      }
      c.s += adv;
      c.still = c.speed < 0.3 ? (c.still ?? 0) + dt : 0;
      while (c.s >= c.edge.len) {
        c.s -= c.edge.len;
        const n = c.next ?? this.chooseNext(c.edge, c.bus);
        if (!n) {
          // fim da via: some se estiver longe da câmara; perto, espera (e some quando ela se afastar)
          c.speed = 0;
          c.s = c.edge.len - 0.01;
          if (Math.hypot(c.pos.x - cam.x, c.pos.z - cam.z) > 80) c.gone = true;
          break;
        }

        c.edge = n;
        c.next = null;
      }
      // posição: na faixa da direita (vias de dois sentidos), suavizada nas curvas
      const ce = c.edge;
      const tt = c.s / ce.len;
      const twoWay = ce.b.out.some(o => o.b === ce.a);
      const lateral = twoWay ? Math.max(1.5, ce.lanes * 0.8) : 0;
      // a direita de quem segue (dx, dz) é (-dz, dx): conduz-se pela direita
      const tx = ce.a.x + ce.dx * c.s - ce.dz * lateral,
        tz = ce.a.z + ce.dz * c.s + ce.dx * lateral;
      const ty = ce.a.y + (ce.b.y - ce.a.y) * tt;
      const k = 1 - Math.exp(-dt * 8);
      c.pos.x += (tx - c.pos.x) * k;
      c.pos.z += (tz - c.pos.z) * k;
      c.pos.y += (ty - c.pos.y) * Math.min(1, k * 2);
      let dy = Math.atan2(-ce.dx, -ce.dz) - c.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      c.yaw += dy * Math.min(1, dt * 5);
      c.pitch = Math.atan2(ce.b.y - ce.a.y, ce.len);
      // batidas entre carros (para a medida da auditoria): dois a menos de 2 m, contados uma vez a cada 5 s
      for (const o of this.cars) {
        if (o === c || Math.abs(o.pos.x - c.pos.x) > 8 || Math.abs(o.pos.z - c.pos.z) > 8) continue;
        // a planta dos dois (carro 4,4 × 1,8 m, ônibus 12 × 2,5 m) no referencial deste: sobrepõem-se?
        const fx = -Math.sin(c.yaw),
          fz = -Math.cos(c.yaw);
        const dx = o.pos.x - c.pos.x,
          dz = o.pos.z - c.pos.z;
        const along = Math.abs(dx * fx + dz * fz),
          side = Math.abs(dx * fz - dz * fx);
        const L = ((c.bus ? 12 : 4.4) + (o.bus ? 12 : 4.4)) / 2,
          W = ((c.bus ? 2.5 : 1.8) + (o.bus ? 2.5 : 1.8)) / 2;
        if (along < L * 0.8 && side < W * 0.8) {
          const key = c.id < o.id ? `${c.id}-${o.id}` : `${o.id}-${c.id}`;
          if ((this.hits.get(key) ?? -1e9) < this.clock - 5) {
            this.hits.set(key, this.clock);
            this.collisions++;
          }
        }
      }
      // bater no carro do jogador
      if (player) {
        const dx = player.pos.x - c.pos.x,
          dz = player.pos.z - c.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = c.bus ? 3.2 : 2.3;
        if (d < minD && d > 0.01) {
          const nx = dx / d,
            nz = dz / d;
          const push = minD - d;
          player.pos.x += nx * push;
          player.pos.z += nz * push;
          const vn = player.vel.x * nx + player.vel.z * nz;
          if (vn < 0) {
            player.vel.x -= nx * vn * 1.4;
            player.vel.z -= nz * vn * 1.4;
            player.impact = Math.max(player.impact, Math.min(1, -vn / 12));
          }
          c.speed = 0;
          c.stop = 2.5;
        }
      }
    }
  }

  /** O s mais pequeno dos carros em cada aresta (para não entrar numa aresta sem espaço no começo). */
  private firstS = new Map<GEdge, number>();

  /** Na mesma aresta, nunca a menos de 5,5 m do da frente (pela ordem ao longo dela). */
  private keepApart(): void {
    const byEdge = new Map<GEdge, RoadCar[]>();
    for (const c of this.cars) {
      const l = byEdge.get(c.edge);
      if (l) l.push(c);
      else byEdge.set(c.edge, [c]);
    }
    this.firstS.clear();
    for (const [e, list] of byEdge) {
      this.firstS.set(e, Math.min(...list.map(c => c.s)));
      if (list.length < 2) continue;
      list.sort((a, b) => b.s - a.s || a.id - b.id);
      for (let i = 1; i < list.length; i++) {
        const min = list[i - 1].s - ((list[i].bus ? 12 : 4.4) + (list[i - 1].bus ? 12 : 4.4)) / 2 - 1;
        if (list[i].s > min && min >= 0) {
          list[i].s = min;
          list[i].speed = Math.min(list[i].speed, list[i - 1].speed);
        }
      }
    }
  }

  private railCheck = 0;
  private updateRail(dt: number, cam: THREE.Vector3): void {
    // uma ou duas composições por linha perto da câmara: as das linhas que ficam longe saem, as das que chegam
    // perto entram (antes só havia as de onde o jogo começava, e depois de uma viagem a cidade ficava sem comboios)
    this.railCheck -= dt;
    if (this.railCheck <= 0) {
      this.railCheck = 1;
      const away = (l: Line) => Math.hypot(Math.max(l.box[0] - cam.x, 0, cam.x - l.box[2]), Math.max(l.box[1] - cam.z, 0, cam.z - l.box[3]));
      this.rail = this.rail.filter(u => away(u.line) < 1400);
      const have = new Set(this.rail.map(u => u.line));
      const near = this.lines.filter(l => !have.has(l) && away(l) < 900).sort((a, b) => away(a) - away(b));
      // o limite de composições por tipo (as malhas em instâncias têm um número fixo)
      const cap: Record<number, number> = { [RAIL.metro]: 6, [RAIL.tram]: this.modernTram ? 6 : 5, [RAIL.train]: 4, [RAIL.bonde]: 3, [RAIL.subway]: 4 };
      const used: Record<number, number> = {};
      for (const u of this.rail) used[u.line.kind] = (used[u.line.kind] ?? 0) + 1;
      for (const line of near) {
        const spec =
          line.kind === RAIL.metro
            ? { modules: 5, moduleLen: 7.3, speed: 13, count: 2 }
            : line.kind === RAIL.tram
              ? this.modernTram
                ? { modules: 4, moduleLen: 7.3, speed: 7, count: 2 }
                : { modules: 1, moduleLen: 8.5, speed: 6, count: 1 }
              : line.kind === RAIL.bonde
                ? { modules: 1, moduleLen: 8.5, speed: 5, count: 1 }
                : line.kind === RAIL.train
                  ? { modules: 3, moduleLen: 25.3, speed: 15, count: 1 }
                  : line.kind === RAIL.subway
                    ? { modules: 4, moduleLen: 22, speed: 16, count: 2 }
                    : null;
        if (!spec) continue;
        const total = spec.modules * spec.moduleLen;
        if (line.len < total + 10) continue;
        if ((used[line.kind] ?? 0) + spec.count > (cap[line.kind] ?? 0)) continue;
        used[line.kind] = (used[line.kind] ?? 0) + spec.count;
        // entram a uns 500 m do ponto da linha mais perto da câmara, a vir para cá (nas linhas longas, as pontas
        // ficavam a quilómetros e a composição nunca chegava)
        let sNear = 0,
          dBest = Infinity;
        line.pts.forEach((p, i) => {
          const d = Math.hypot(p.x - cam.x, p.z - cam.z);
          if (d < dBest) (dBest = d), (sNear = line.acc[i]);
        });
        const lo = total + 5,
          hi = line.len - 5;
        for (let k = 0; k < spec.count; k++)
          this.rail.push({ line, s: Math.min(hi, Math.max(lo, k ? sNear + 500 : sNear - 500 + total)), dir: k ? -1 : 1, speed: spec.speed, wait: 0, modules: spec.modules, moduleLen: spec.moduleLen });
      }
    }
    for (const u of this.rail) {
      if (u.wait > 0) {
        u.wait -= dt;
        if (u.wait <= 0) u.dir = (u.dir * -1) as 1 | -1;
        continue;
      }
      const total = u.modules * u.moduleLen;
      // abranda a chegar às pontas
      const toEnd = u.dir > 0 ? u.line.len - u.s : u.s - total;
      const v = Math.min(u.speed, 1.5 + toEnd * 0.4);
      u.s += u.dir * v * dt;
      if (u.dir > 0 && u.s >= u.line.len - 1) {
        u.s = u.line.len - 1;
        u.wait = 12;
        // ao voltar, a frente passa a ser a outra ponta
        u.s = u.line.len - 1;
      } else if (u.dir < 0 && u.s <= total + 1) {
        u.s = total + 1;
        u.wait = 12;
      }
    }
  }

  private draw(time: number): void {
    const m = this.meshes;
    const d = this.dummy;
    let nCar = 0,
      nBus = 0;
    for (const c of this.cars) {
      const mesh = c.bus ? m.bus : m.car;
      const i = c.bus ? nBus++ : nCar++;
      if (i >= mesh.instanceMatrix.count) continue;
      d.position.copy(c.pos);
      d.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      mesh.setColorAt(i, c.color);
    }
    m.car.count = Math.min(nCar, m.car.instanceMatrix.count);
    m.bus.count = Math.min(nBus, m.bus.instanceMatrix.count);
    // carril: cada módulo segue a linha (articulado nas curvas)
    const counts = { metroNose: 0, metroMid: 0, tram: 0, bonde: 0, vltNose: 0, vltMid: 0, trainCab: 0, trainMid: 0, subwayCab: 0, subwayMid: 0 };
    const put = (mesh: THREE.InstancedMesh, key: keyof typeof counts, pos: THREE.Vector3, yaw: number) => {
      const i = counts[key]++;
      if (i >= mesh.instanceMatrix.count) return;
      d.position.copy(pos);
      d.rotation.set(0, yaw, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    };
    for (const u of this.rail) {
      // a frente está em s (no sentido de dir); os módulos vêm atrás
      const front = u.dir > 0 ? u.s : u.s - u.modules * u.moduleLen;
      for (let k = 0; k < u.modules; k++) {
        const center = u.dir > 0 ? front - (k + 0.5) * u.moduleLen : front + (k + 0.5) * u.moduleLen;
        let yaw = this.sample(u.line, center, this.tmp);
        if (u.dir < 0) yaw += Math.PI;
        const pos = this.tmp.clone();
        const first = k === 0,
          last = k === u.modules - 1;
        if (u.line.kind === RAIL.metro) {
          if (first || last) put(m.metroNose, 'metroNose', pos, first ? yaw : yaw + Math.PI);
          else put(m.metroMid, 'metroMid', pos, yaw);
        } else if (u.line.kind === RAIL.tram && this.modernTram) {
          if (first || last) put(m.vltNose, 'vltNose', pos, first ? yaw : yaw + Math.PI);
          else put(m.vltMid, 'vltMid', pos, yaw);
        } else if (u.line.kind === RAIL.tram) put(m.tram, 'tram', pos, yaw);
        else if (u.line.kind === RAIL.bonde) put(m.bonde, 'bonde', pos, yaw);
        else if (u.line.kind === RAIL.train) {
          if (first || last) put(m.trainCab, 'trainCab', pos, first ? yaw : yaw + Math.PI);
          else put(m.trainMid, 'trainMid', pos, yaw);
        } else if (u.line.kind === RAIL.subway) {
          if (first || last) put(m.subwayCab, 'subwayCab', pos, first ? yaw : yaw + Math.PI);
          else put(m.subwayMid, 'subwayMid', pos, yaw);
        }
      }
    }
    for (const k of Object.keys(counts) as (keyof typeof counts)[]) m[k].count = Math.min(counts[k], m[k].instanceMatrix.count);
    for (const mesh of Object.values(m)) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    void time;
  }

  get stats(): { cars: number; rail: number; lines: number } {
    return { cars: this.cars.length, rail: this.rail.length, lines: this.lines.length };
  }
}
