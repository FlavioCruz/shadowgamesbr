/**
 * Os peões nos passeios, à volta da câmara: andam ao longo das ruas que têm passeio (o grafo dos blocos,
 * que diz a meia largura da faixa), cada um do seu lado e ao seu passo; nos cruzamentos seguem por outra rua
 * ou dão meia volta; alguns estão parados (à porta de uma loja, à espera do autocarro). Os que ficam longe
 * reaparecem noutra rua perto. Desenhados em instâncias (render/people.ts).
 */
import * as THREE from 'three';
import type { ChunkView } from './chunkview.ts';
import { CAST } from '../render/shadows.ts';
import { CROWD_NEAR, CROWD_SHADOW, type Crowd } from '../render/crowd.ts';

/** A altura a somar à base do banco para as ancas do clipe sentado caírem no assento (a cadeira da captura não é o
 * banco). */
const SEAT_DROP = 0;

interface WalkEdge {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  len: number;
  dx: number;
  dz: number;
  /** Distância do eixo da rua ao meio do passeio. */
  off: number;
  a: number;
  b: number;
  /** A largura em que as pessoas se espalham (de través) e a altura acima do chão (o passeio tem lancil). */
  spread: number;
  curb: number;
  /** O peso no sorteio de quem entra (por metro): as ruas de peões cheias, os caminhos dos parques mais vazios. */
  busy: number;
}

interface Walker {
  e: WalkEdge;
  s: number;
  dir: 1 | -1;
  side: 1 | -1;
  lat: number;
  speed: number;
  phase: number;
  shirt: number;
  trousers: number;
  /** A pessoa (render/crowd.ts) e o desfasamento da animação (s). */
  kind: number;
  offset: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const SHIRTS = [0xf2f2ee, 0x1c1c20, 0x2f5fa8, 0xc8302c, 0xf0c63a, 0x3a8a4a, 0xe07a9a, 0x8a8f96, 0x2a3a5a, 0xe8e0c8, 0x6a2a8a, 0xf08a30, 0x18a0b0, 0xffffff];
const TROUSERS = [0x2a3a5a, 0x1c1c20, 0x4a5a70, 0xc8c0a8, 0x3a3a3c, 0x6a5a48, 0x22304a, 0xe8e4da, 0x8a2a2a];

const PIECE = 8;

export class People {
  private edges: WalkEdge[] = [];
  private byNode = new Map<number, WalkEdge[]>();
  private near: WalkEdge[] = [];
  private nearSum: number[] = [];
  /** Os bancos e as paragens dos blocos carregados (x, y, z, rumo, tipo) e quem está lá agora perto da câmara. */
  private seats: Float32Array[] = [];
  private sitters: { kind: number; x: number; y: number; z: number; yaw: number; clip: string; offset: number }[] = [];
  private nearAt = new THREE.Vector3(Infinity, 0, 0);
  private walkers: Walker[] = [];
  private key = '';
  private mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private buf: THREE.InstancedInterleavedBuffer;
  private seed = 1;
  /** As pessoas modeladas (quando carregam; até lá, o corpo simples do shader). */
  crowd: Crowd | null = null;
  /** O jogador a pé, desenhado como mais uma pessoa da multidão (posição, rumo para +z, clipe e ritmo). */
  player: { x: number; y: number; z: number; yaw: number; clip: string; t: number; kind: number } | null = null;
  /** Mais gente desenhada pela mesma multidão no mesmo quadro (a do shopping: world/mall.ts). */
  extras: ((crowd: Crowd, cam: THREE.Vector3, dt: number) => void)[] = [];
  max = 160;
  /** O máximo de dia (a qualidade); de noite há menos gente na rua. */
  maxBase = 160;
  /** Quantos prédios há perto de um ponto (world/ground.ts): sem prédios à volta não anda ninguém (as autoestradas, as
   * pontes, os terrenos industriais vazios). */
  builtNear: ((x: number, z: number) => number) | null = null;
  radius = 170;
  /** A altura do chão (o terreno já aplainado das ruas). */
  private height: (x: number, z: number, feet: number) => number;
  constructor(scene: THREE.Scene, base: THREE.BufferGeometry, mat: THREE.Material, depthMat: THREE.Material, height: (x: number, z: number, feet: number) => number) {
    this.height = height;
    const geo = new THREE.InstancedBufferGeometry();
    for (const name of ['position', 'normal', 'bone', 'slot']) geo.setAttribute(name, base.getAttribute(name));
    this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(this.max * PIECE), PIECE, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iP', new THREE.InterleavedBufferAttribute(this.buf, 4, 0));
    geo.setAttribute('iQ', new THREE.InterleavedBufferAttribute(this.buf, 4, 4));
    geo.instanceCount = 0;
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.layers.enable(CAST);
    this.mesh.userData.depthMat = depthMat;
    this.mesh.userData.cascades = 0b011;
    this.mesh.name = 'people';
    scene.add(this.mesh);
  }
  private rand(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  /** Refaz as ruas com passeio quando o conjunto de blocos muda. */
  sync(views: ChunkView[]): void {
    const key = views
      .map(v => v.origin.join(','))
      .sort()
      .join(';');
    if (key === this.key) return;
    this.key = key;
    this.edges = [];
    this.byNode.clear();
    this.seats = views.map(v => v.seats).filter(x => x && x.length);
    for (const v of views) {
      const g = v.graph;
      if (!g) continue;
      const [ox, oz] = v.origin;
      for (let e = 0; e < g.edges.length / 2; e++) {
        const cls = g.info[e * 4],
          b1 = g.info[e * 4 + 1];
        if (cls < 2 || cls > 5 || !(b1 & 4)) continue;
        const ia = g.edges[e * 2],
          ib = g.edges[e * 2 + 1];
        const ax = g.nodes[ia * 3] + ox,
          az = g.nodes[ia * 3 + 2] + oz,
          bx = g.nodes[ib * 3] + ox,
          bz = g.nodes[ib * 3 + 2] + oz;
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 4) continue;
        const half = (b1 >> 3) / 2;
        const sw = cls <= 3 ? 3 : 2.2;
        const edge: WalkEdge = { ax, ay: g.nodes[ia * 3 + 1], az, bx, by: g.nodes[ib * 3 + 1], bz, len, dx: (bx - ax) / len, dz: (bz - az) / len, off: half + sw * 0.5, a: g.ids[ia], b: g.ids[ib], spread: 0.9, curb: 0.25, busy: cls <= 3 ? 1.4 : 1 };
        this.addEdge(edge);
      }
    }
    // as ruas de peões e os caminhos (fora do grafo dos carros): cada troço é uma aresta; os nós são os pontos
    // arredondados a 0,5 m (o mesmo ponto nos dois blocos vizinhos, e onde os caminhos se cruzam)
    const ids = new Map<string, number>();
    const idOf = (x: number, z: number) => {
      const k = `${Math.round(x * 2)},${Math.round(z * 2)}`;
      let v = ids.get(k);
      if (v === undefined) ids.set(k, (v = -1 - ids.size));
      return v;
    };
    for (const v of views) {
      const W = v.walks;
      if (!W) continue;
      for (let o = 0; o < W.length; ) {
        const n = W[o],
          cls = W[o + 1],
          half = W[o + 2];
        const P = o + 3;
        o = P + n * 3;
        for (let k = 0; k + 1 < n; k++) {
          const ax = W[P + k * 3],
            ay = W[P + k * 3 + 1],
            az = W[P + k * 3 + 2],
            bx = W[P + k * 3 + 3],
            by = W[P + k * 3 + 4],
            bz = W[P + k * 3 + 5];
          const len = Math.hypot(bx - ax, bz - az);
          if (len < 0.5) continue;
          const street = cls === 7;
          this.addEdge({ ax, ay, az, bx, by, bz, len, dx: (bx - ax) / len, dz: (bz - az) / len, off: 0, a: idOf(ax, az), b: idOf(bx, bz), spread: Math.max(0.4, half * (street ? 1.6 : 1.2)), curb: 0.02, busy: street ? 3 : 0.45 });
        }
      }
    }
    // quem estava numa rua que continua carregada passa para a aresta nova (não somem todos)
    const byKey = new Map<string, WalkEdge>();
    for (const e of this.edges) byKey.set(`${e.a}:${e.b}`, e);
    this.walkers = this.walkers.filter(w => {
      const e = byKey.get(`${w.e.a}:${w.e.b}`);
      if (!e) return false;
      w.e = e;
      w.s = Math.min(w.s, e.len);
      return true;
    });
    this.nearAt.set(Infinity, 0, 0);
  }
  /** Quem está sentado nos bancos e à espera nas paragens perto da câmara: sempre os mesmos em cada lugar (sorteados
   * pela posição), um terço dos lugares dos bancos ocupados, e nas paragens alguém sentado e um ou dois de pé. */
  private placeSitters(cam: THREE.Vector3): void {
    const out: typeof this.sitters = [];
    const h = (a: number, b: number, k: number) => {
      const v = Math.sin(a * 12.9898 + b * 78.233 + k * 37.719) * 43758.5453;
      return v - Math.floor(v);
    };
    for (const S of this.seats)
      for (let i = 0; i < S.length; i += 5) {
        const sx = S[i],
          sy = S[i + 1],
          sz = S[i + 2],
          yaw = S[i + 3],
          kind = S[i + 4];
        if (Math.hypot(sx - cam.x, sz - cam.z) > this.radius) continue;
        const c = Math.cos(yaw),
          sn = Math.sin(yaw);
        // do referencial do banco (o assento a olhar para +z local) para o mundo
        const at = (lx: number, lz: number): [number, number] => [sx + lx * c + lz * sn, sz - lx * sn + lz * c];
        const seatZ = kind ? -0.42 : 0.16;
        for (const lx of [-0.45, 0.45]) {
          if (h(sx, sz, lx * 3 + 1) > (kind ? 0.25 : 0.33)) continue;
          const [x, z] = at(lx, seatZ);
          out.push({ kind: Math.floor(h(sx, sz, lx + 7) * 1000), x, y: sy, z, yaw, clip: 'sentado', offset: h(sz, sx, lx) * 10 });
        }
        if (kind) {
          // à espera de pé à frente da paragem, virados para a rua
          const n = Math.floor(h(sx, sz, 11) * 3);
          for (let k = 0; k < n; k++) {
            const [x, z] = at((h(sx, sz, k + 20) - 0.5) * 2.6, 0.9 + h(sx, sz, k + 30) * 0.8);
            out.push({ kind: Math.floor(h(sx, sz, k + 40) * 1000), x, y: sy, z, yaw: yaw + (h(sx, sz, k + 50) - 0.5) * 0.8, clip: 'esperar', offset: h(sx, sz, k + 60) * 10 });
          }
        }
      }
    this.sitters = out;
  }
  private addEdge(edge: WalkEdge): void {
    this.edges.push(edge);
    for (const id of [edge.a, edge.b]) {
      let l = this.byNode.get(id);
      if (!l) this.byNode.set(id, (l = []));
      l.push(edge);
    }
  }
  private place(w: Walker): void {
    const e = w.e;
    const t = w.s / e.len;
    const nx = -e.dz * w.side,
      nz = e.dx * w.side;
    const o = e.off + w.lat;
    w.x = e.ax + (e.bx - e.ax) * t + nx * o;
    w.z = e.az + (e.bz - e.az) * t + nz * o;
    // no passeio (25 cm acima do terreno aplainado da rua) ou no chão da rua de peões ou do caminho
    w.y = this.height(w.x, w.z, e.ay + (e.by - e.ay) * t + 1.5) + e.curb;
    w.yaw = Math.atan2(e.dx * w.dir, e.dz * w.dir);
  }
  private spawn(cam: THREE.Vector3): Walker | null {
    if (!this.near.length || !(this.nearSum[this.nearSum.length - 1] > 0)) return null;
    for (let tries = 0; tries < 6; tries++) {
      // a aresta sorteada pelo comprimento e pelo movimento da rua (antes cada aresta valia o mesmo, e as curtas
      // dos cruzamentos ficavam com quase toda a gente)
      const r = this.rand() * this.nearSum[this.nearSum.length - 1];
      let lo = 0,
        hi = this.nearSum.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (this.nearSum[mid] < r) lo = mid + 1;
        else hi = mid;
      }
      const e = this.near[lo];
      const s = this.rand() * e.len;
      const x = e.ax + e.dx * s,
        z = e.az + e.dz * s;
      const d = Math.hypot(x - cam.x, z - cam.z);
      if (d > this.radius || d < 25) continue;
      const standing = this.rand() < 0.12;
      const w: Walker = {
        e,
        s,
        dir: this.rand() < 0.5 ? 1 : -1,
        side: this.rand() < 0.5 ? 1 : -1,
        lat: (this.rand() - 0.5) * e.spread,
        speed: standing ? 0 : 1.05 + this.rand() * 0.55,
        phase: this.rand() * 100,
        shirt: SHIRTS[Math.floor(this.rand() * SHIRTS.length)],
        trousers: TROUSERS[Math.floor(this.rand() * TROUSERS.length)],
        kind: Math.floor(this.rand() * 1000),
        offset: this.rand() * 10,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0
      };
      this.place(w);
      return w;
    }
    return null;
  }
  /** Para as capturas: todos parados no sítio (mas a andar no lugar). */
  paused = false;
  update(dt: number, cam: THREE.Vector3): void {
    if (this.paused) dt = 0;
    // as ruas perto (refeitas a cada 30 m)
    if (Math.hypot(cam.x - this.nearAt.x, cam.z - this.nearAt.z) > 30) {
      this.nearAt.copy(cam);
      const r = this.radius + 40;
      this.near = this.edges.filter(e => Math.hypot((e.ax + e.bx) / 2 - cam.x, (e.az + e.bz) / 2 - cam.z) < r);
      let acc = 0;
      // o movimento da rua vezes o casario à volta (a 35 m do meio do troço): sem prédios, ninguém; os caminhos dos
      // parques com um mínimo (há sempre alguém a passear)
      const bn = this.builtNear;
      this.nearSum = this.near.map(e => {
        const n = bn ? bn((e.ax + e.bx) / 2, (e.az + e.bz) / 2) : 6;
        const dens = Math.min(1, n / 6);
        const k = e.curb < 0.1 && e.busy < 1 ? 0.5 + 0.5 * dens : dens;
        return (acc += e.len * e.busy * k);
      });
      this.placeSitters(cam);
    }
    // os que ficaram longe saem; entram novos (no máximo alguns por quadro)
    this.walkers = this.walkers.filter(w => Math.hypot(w.x - cam.x, w.z - cam.z) < this.radius + 30);
    if (this.walkers.length > this.max) this.walkers.length = this.max;
    for (let k = 0; k < 6 && this.walkers.length < this.max; k++) {
      const w = this.spawn(cam);
      if (w) this.walkers.push(w);
    }
    const arr = this.buf.array as Float32Array;
    let n = 0;
    const crowd = this.crowd;
    crowd?.begin();
    for (const w of this.walkers) {
      if (w.speed > 0) {
        w.s += w.dir * w.speed * dt;
        if (w.s < 0 || w.s > w.e.len) {
          // no fim da rua: segue por outra que parta do mesmo nó ou dá meia volta
          const node = w.s < 0 ? w.e.a : w.e.b;
          const next = (this.byNode.get(node) ?? []).filter(o => o !== w.e);
          if (next.length && this.rand() < 0.85) {
            const o = next[Math.floor(this.rand() * next.length)];
            const fromA = o.a === node;
            w.e = o;
            w.dir = fromA ? 1 : -1;
            w.s = fromA ? 0 : o.len;
          } else {
            w.dir = w.dir === 1 ? -1 : 1;
            w.s = Math.max(0, Math.min(w.e.len, w.s));
          }
        }
        this.place(w);
      }
      if (crowd) {
        // a pessoa modelada: de perto ou de longe; a andar ao ritmo do seu passo (os pés não escorregam), ou parada
        const dc = Math.hypot(w.x - cam.x, w.y - cam.y, w.z - cam.z);
        const near = dc < CROWD_NEAR;
        const walk = w.speed > 0;
        crowd.add(w.kind, near, w.x, w.y - 0.02, w.z, w.yaw, walk ? 'andar' : 'parado', w.offset, walk ? w.speed / crowd.walkSpeed(w.kind) : 1, dc < CROWD_SHADOW);
        continue;
      }
      arr[n * PIECE] = w.x;
      arr[n * PIECE + 1] = w.y;
      arr[n * PIECE + 2] = w.z;
      arr[n * PIECE + 3] = w.yaw;
      arr[n * PIECE + 4] = w.phase;
      arr[n * PIECE + 5] = w.speed;
      arr[n * PIECE + 6] = w.shirt;
      arr[n * PIECE + 7] = w.trousers;
      n++;
    }
    // sentados nos bancos e à espera nas paragens (só com as pessoas modeladas)
    if (crowd)
      for (const p of this.sitters) {
        const d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z);
        if (d > this.radius) continue;
        crowd.add(p.kind, d < CROWD_NEAR, p.x, p.y + (p.clip === 'sentado' ? SEAT_DROP : -0.02), p.z, p.yaw, crowd.has(p.kind, p.clip) ? p.clip : 'parado', p.offset, 1, d < CROWD_SHADOW);
      }
    if (crowd) for (const f of this.extras) f(crowd, cam, dt);
    const pl = this.player;
    // o tempo do clipe é o do jogador (acumulado ao ritmo dele: acelerar não faz a animação saltar)
    if (crowd && pl) crowd.add(pl.kind, true, pl.x, pl.y, pl.z, pl.yaw, pl.clip, pl.t, 0);
    crowd?.end();
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    this.buf.needsUpdate = true;
  }
  get count(): number {
    return this.walkers.length;
  }
  /** Quem está sentado ou à espera perto da câmara (para as capturas). */
  seated(): { x: number; y: number; z: number; yaw: number; clip: string }[] {
    return this.sitters.map(p => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, clip: p.clip }));
  }
  /** Onde estão os primeiros (para os testes e as capturas). */
  sample(n = 5): { x: number; y: number; z: number; yaw: number; speed: number }[] {
    return this.walkers.slice(0, n).map(w => ({ x: w.x, y: w.y, z: w.z, yaw: w.yaw, speed: w.speed }));
  }
}
