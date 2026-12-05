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

const RAIL = { metro: 1, tram: 2, train: 3, funicular: 4 } as const;

interface GNode {
  id: number;
  x: number;
  y: number;
  z: number;
  out: GEdge[];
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
}

interface Line {
  kind: number;
  pts: THREE.Vector3[];
  acc: number[];
  len: number;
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
  trainCab: THREE.InstancedMesh;
  trainMid: THREE.InstancedMesh;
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
    this.roadEdges = [];
    const railEdges: GEdge[] = [];
    const node = (id: number, x: number, y: number, z: number): GNode => {
      let n = this.nodes.get(id);
      if (!n) {
        n = { id, x, y, z, out: [] };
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
          lanes = g.info[e * 4 + 2];
        const rail = cls === 10 || cls === 11;
        const mk = (p: GNode, q: GNode): GEdge => {
          const len = Math.hypot(q.x - p.x, q.z - p.z) || 0.01;
          return { a: p, b: q, len, cls, kind: rail ? lanes : 0, lanes: rail ? 1 : lanes, dx: (q.x - p.x) / len, dz: (q.z - p.z) / len };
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
          this.roadEdges.push(f);
        }
        if (ow !== 1) {
          const r = mk(b, a);
          b.out.push(r);
          this.roadEdges.push(r);
        }
      }
    }
    this.buildLines(railEdges);
    // os carros que estavam em arestas que já não existem são retirados
    const alive = new Set(this.roadEdges);
    this.cars = this.cars.filter(c => alive.has(c.edge));
    // as unidades de carril mantêm-se se a linha (pelos extremos) continuar a existir
    this.rail = [];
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
      if (len > (e.kind === RAIL.funicular ? 40 : 160)) this.lines.push({ kind: e.kind, pts, acc, len });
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

  update(dt: number, cam: THREE.Vector3, player: PlayerCar | null, time: number): void {
    dt = Math.min(dt, 0.05);
    this.updateRoad(dt, cam, player);
    this.updateRail(dt, cam);
    this.draw(time);
  }

  private spawnCar(cam: THREE.Vector3, bus: boolean): void {
    if (!this.roadEdges.length) return;
    for (let tries = 0; tries < 30; tries++) {
      const e = this.roadEdges[Math.floor(Math.random() * this.roadEdges.length)];
      if (e.cls < 2 || e.cls > (bus ? 4 : 5) || e.len < 8) continue;
      const s = Math.random() * e.len;
      const x = e.a.x + e.dx * s,
        z = e.a.z + e.dz * s;
      const d = Math.hypot(x - cam.x, z - cam.z);
      if (d < 50 || d > this.radius * 0.9) continue;
      if (this.cars.some(c => c.pos.distanceTo(this.tmp.set(x, c.pos.y, z)) < 14)) continue;
      const color = new THREE.Color(bus ? [0x1c5a9a, 0x9a1c2a, 0x2a7a3a][Math.floor(Math.random() * 3)] : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]);
      const car: RoadCar = { edge: e, s, speed: SPEED[e.cls] * 0.6, bus, color, pos: new THREE.Vector3(x, e.a.y, z), yaw: Math.atan2(-e.dx, -e.dz), pitch: 0, next: null, stop: 0 };
      this.cars.push(car);
      return;
    }
  }

  private chooseNext(e: GEdge, bus: boolean): GEdge | null {
    const opts = e.b.out.filter(o => o.b !== e.a && o.kind === 0 && o.cls <= (bus ? 4 : 6));
    if (!opts.length) {
      const back = e.b.out.find(o => o.b === e.a);
      return back ?? null;
    }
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

  private updateRoad(dt: number, cam: THREE.Vector3, player: PlayerCar | null): void {
    // aparecem e somem
    this.cars = this.cars.filter(c => Math.hypot(c.pos.x - cam.x, c.pos.z - cam.z) < this.radius);
    const buses = this.cars.filter(c => c.bus).length;
    if (this.cars.length < this.maxCars) this.spawnCar(cam, buses < this.maxBuses && Math.random() < 0.25);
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
      const fx = -Math.sin(c.yaw),
        fz = -Math.cos(c.yaw);
      let ahead = Infinity;
      const check = (x: number, z: number, r: number) => {
        const dx = x - c.pos.x,
          dz = z - c.pos.z;
        const along = dx * fx + dz * fz;
        if (along <= 0 || along > 22) return;
        const side = Math.abs(dx * fz - dz * fx);
        if (side < r) ahead = Math.min(ahead, along);
      };
      for (const o of this.cars) if (o !== c) check(o.pos.x, o.pos.z, o.bus || c.bus ? 2.2 : 1.8);
      if (player) check(player.pos.x, player.pos.z, 2.0);
      const gap = c.bus ? 9 : 6.5;
      if (ahead < Infinity) target = Math.min(target, Math.max(0, (ahead - gap) * 1.3));
      if (c.stop > 0) {
        c.stop -= dt;
        target = 0;
      }
      const acc = target > c.speed ? 2.6 : 7;
      c.speed += Math.max(-acc * dt, Math.min(acc * dt, target - c.speed));
      c.s += c.speed * dt;
      while (c.s >= c.edge.len) {
        c.s -= c.edge.len;
        const n = c.next ?? this.chooseNext(c.edge, c.bus);
        if (!n) {
          c.speed = 0;
          c.s = c.edge.len - 0.01;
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

  private updateRail(dt: number, cam: THREE.Vector3): void {
    // uma ou duas unidades por linha perto da câmara
    if (!this.rail.length)
      for (const line of this.lines.slice(0, 10)) {
        const near = line.pts.some(p => Math.hypot(p.x - cam.x, p.z - cam.z) < 900);
        if (!near) continue;
        const spec =
          line.kind === RAIL.metro
            ? { modules: 5, moduleLen: 7.3, speed: 13, count: 2 }
            : line.kind === RAIL.tram
              ? this.modernTram
                ? { modules: 4, moduleLen: 7.3, speed: 7, count: 2 }
                : { modules: 1, moduleLen: 8.5, speed: 6, count: 1 }
              : line.kind === RAIL.train
                ? { modules: 3, moduleLen: 25.3, speed: 15, count: 1 }
                : null;
        if (!spec) continue;
        const total = spec.modules * spec.moduleLen;
        if (line.len < total + 10) continue;
        for (let k = 0; k < spec.count; k++)
          this.rail.push({ line, s: k ? line.len - 5 : total + 5, dir: k ? -1 : 1, speed: spec.speed, wait: 0, modules: spec.modules, moduleLen: spec.moduleLen });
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
    const counts = { metroNose: 0, metroMid: 0, tram: 0, vltNose: 0, vltMid: 0, trainCab: 0, trainMid: 0 };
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
        else if (u.line.kind === RAIL.train) {
          if (first || last) put(m.trainCab, 'trainCab', pos, first ? yaw : yaw + Math.PI);
          else put(m.trainMid, 'trainMid', pos, yaw);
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
