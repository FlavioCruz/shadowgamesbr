/**
 * A gente do Shopping Aldeia (a PoC de auditoria/POC-BOULEVARD.md): quem anda no anel de cada piso de lojas (um
 * retângulo de cantos curvos à volta da ilha; nos cantos dos átrios a curva é larga e passa entre o buraco e as
 * lojas), quem pára às montras, quem sobe e desce nas escadas rolantes, quem está dentro das lojas, na fila dos
 * balcões da praça de alimentação, sentado às mesas dela e à porta do cinema. Desenhada pela multidão da cidade
 * (render/crowd.ts) no mesmo quadro que a da rua (People.extras); só de perto (o interior também só se mostra perto).
 */
import type * as THREE from 'three';
import type { Crowd } from '../render/crowd.ts';

/** A malha de perto só até 8 m (a da rua vai a 26: lá dentro há muita gente perto e cada uma de perto pesa) e sem
 * sombra (debaixo do telhado o sol não chega): a gente do shopping custava 2 a 4 ms de sombras na praça de alimentação. */
const MALL_NEAR = 8;
/** Quantas pessoas do shopping se desenham por quadro, no máximo (as mais perto). */
const MAX = 50;
import { LEVELS, foodTables, mallInRing, type MallPlan } from '../render/mall.ts';

type P2 = [number, number];

/** Um número fixo entre 0 e 1 a partir de três números. */
const hash = (a: number, b: number, c: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** O percurso do anel: os pontos, a normal de fora, o comprimento acumulado e o peso do canto de átrio (0 a 1). */
interface Loop {
  pts: P2[];
  nrm: P2[];
  cum: number[];
  w: number[];
  total: number;
}

function buildLoop(p: MallPlan): Loop {
  const corners = [
    [p.aN, p.bW],
    [p.aN, p.bE],
    [p.aS, p.bE],
    [p.aS, p.bW]
  ] as P2[];
  const pts: P2[] = [],
    w: number[] = [];
  for (let i = 0; i < 4; i++) {
    const P = corners[i],
      prev = corners[(i + 3) % 4],
      next = corners[(i + 1) % 4];
    const voidCorner = p.voids.some(v => Math.hypot(v.a - P[0], v.b - P[1]) < 1);
    // (largo também no canto do elevador, que está no meio da praça de sudeste)
    const R = voidCorner || Math.hypot(p.lift.a - P[0], p.lift.b - P[1]) < 1 ? 20 : 6;
    const li = Math.hypot(P[0] - prev[0], P[1] - prev[1]),
      lo = Math.hypot(next[0] - P[0], next[1] - P[1]);
    const di: P2 = [(P[0] - prev[0]) / li, (P[1] - prev[1]) / li],
      dout: P2 = [(next[0] - P[0]) / lo, (next[1] - P[1]) / lo];
    const S: P2 = [P[0] - di[0] * R, P[1] - di[1] * R];
    const C: P2 = [S[0] + dout[0] * R, S[1] + dout[1] * R];
    const t0 = Math.atan2(S[1] - C[1], S[0] - C[0]);
    // o sentido da volta (90°): o produto vetorial da entrada com a saída
    const turn = Math.sign(di[0] * dout[1] - di[1] * dout[0]);
    const n = voidCorner ? 28 : 10;
    for (let k = 0; k <= n; k++) {
      const t = t0 + (turn * (k / n) * Math.PI) / 2;
      pts.push([C[0] + Math.cos(t) * R, C[1] + Math.sin(t) * R]);
      w.push(voidCorner ? Math.sin((Math.PI * k) / n) : 0);
    }
  }
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [a0, b0] = pts[i],
      [a1, b1] = pts[(i + 1) % pts.length];
    area += a0 * b1 - a1 * b0;
  }
  const cum: number[] = [0],
    nrm: P2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [a0, b0] = pts[i],
      [a1, b1] = pts[(i + 1) % pts.length];
    const L = Math.hypot(a1 - a0, b1 - b0) || 1e-6;
    const ta = (a1 - a0) / L,
      tb = (b1 - b0) / L;
    nrm.push(area > 0 ? [tb, -ta] : [-tb, ta]);
    cum.push(cum[i] + L);
  }
  return { pts, nrm, cum, w, total: cum[pts.length] };
}

interface Walker {
  level: number;
  s: number;
  dir: 1 | -1;
  o: number;
  speed: number;
  kind: number;
  off: number;
  stop: number;
  next: number;
  yaw: number;
}

interface Still {
  x: number;
  y: number;
  z: number;
  yaw: number;
  clip: string;
  kind: number;
  off: number;
}

export class MallPeople {
  private loop: Loop;
  private walkers: Walker[] = [];
  private still: Still[] = [];
  private riders: { e: number; phase: number; kind: number; off: number }[] = [];
  private time = 0;
  private p: MallPlan;

  constructor(p: MallPlan) {
    this.p = p;
    this.loop = buildLoop(p);
    // no anel: 40 por piso de lojas, nos dois sentidos, espalhados pela largura do corredor
    for (let level = 0; level < 3; level++)
      for (let i = 0; i < 40; i++) {
        const h = (k: number) => hash(level, i, k);
        this.walkers.push({
          level,
          s: h(1) * this.loop.total,
          dir: h(2) < 0.5 ? 1 : -1,
          o: (h(3) - 0.5) * 5,
          speed: 0.85 + h(4) * 0.5,
          kind: Math.floor(h(5) * 1000),
          off: h(6) * 10,
          stop: 0,
          next: 4 + h(7) * 20,
          yaw: 0
        });
      }
    // nas escadas rolantes: três em cada uma
    p.escalators.forEach((_, e) => {
      for (let k = 0; k < 3; k++) this.riders.push({ e, phase: (k + hash(e, k, 3) * 0.6) / 3, kind: Math.floor(hash(e, k, 4) * 1000), off: hash(e, k, 5) * 10 });
    });
    const Y = (level: number) => p.base + LEVELS[level].y;
    const add = (a: number, b: number, level: number, fa: number, fb: number, clip: string, seed: number) => {
      const [x, z] = this.world(a, b);
      const [dx, dz] = this.dir(fa, fb);
      this.still.push({ x, y: Y(level), z, yaw: Math.atan2(dx, dz), clip, kind: Math.floor(hash(a, b, seed) * 1000), off: hash(b, a, seed) * 10 });
    };
    // dentro das lojas (as âncoras mais cheias), na fila dos balcões e à porta do cinema
    for (const s of p.shops) {
      const sd = Math.abs(Math.round(s.a0 * 13 + s.b0 * 7 + s.level * 101));
      const [fa, fb] = s.front === 'a0' ? [-1, 0] : s.front === 'a1' ? [1, 0] : s.front === 'b0' ? [0, -1] : [0, 1];
      const fx = s.front === 'a0' ? s.a0 : s.front === 'a1' ? s.a1 : (s.a0 + s.a1) / 2,
        fy = s.front === 'b0' ? s.b0 : s.front === 'b1' ? s.b1 : (s.b0 + s.b1) / 2;
      if (s.kind === 'comida') {
        for (let k = 0; k < 1 + (sd % 3); k++) add(fx + fa * (1.2 + k * 0.8), fy + fb * (1.2 + k * 0.8), s.level, -fa, -fb, 'esperar', sd + k);
        continue;
      }
      if (s.kind === 'cinema') {
        for (let k = 0; k < 5; k++) add(fx + fa * (1.5 + hash(sd, k, 1) * 3) + fb * (hash(sd, k, 2) - 0.5) * 8, fy + fb * (1.5 + hash(sd, k, 1) * 3) + fa * (hash(sd, k, 2) - 0.5) * 8, s.level, -fa, -fb, 'esperar', sd + k);
        continue;
      }
      if (s.kind === 'banheiro') continue;
      const n = s.kind === 'ancora' ? 2 + (sd % 3) : sd % 3;
      for (let k = 0; k < n; k++) {
        const a = s.a0 + 1.5 + hash(sd, k, 7) * Math.max(0, s.a1 - s.a0 - 3),
          b = s.b0 + 1.5 + hash(sd, k, 8) * Math.max(0, s.b1 - s.b0 - 3);
        const t = hash(sd, k, 9) * Math.PI * 2;
        add(a, b, s.level, Math.cos(t), Math.sin(t), hash(sd, k, 10) < 0.6 ? 'parado' : 'esperar', sd + k * 3);
      }
    }
    // sentados às mesas da praça de alimentação (um terço das cadeiras), virados para a mesa
    for (const [a, b] of foodTables(p))
      for (const [da, db] of [
        [0.72, 0],
        [-0.72, 0],
        [0, 0.72],
        [0, -0.72]
      ]) {
        if (hash(a + da, b + db, 11) > 0.24) continue;
        add(a + da * 0.95, b + db * 0.95, 2, -da, -db, 'sentado', 12);
      }
  }

  private world(a: number, b: number): P2 {
    const p = this.p;
    return [p.cx + a * p.ux + b * p.vx, p.cz + a * p.uz + b * p.vz];
  }
  private dir(a: number, b: number): P2 {
    const p = this.p;
    return [a * p.ux + b * p.vx, a * p.uz + b * p.vz];
  }

  /** O ponto do anel em s (com o desvio de lado o), a tangente e a normal de fora. */
  private at(s: number, o: number): { a: number; b: number; ta: number; tb: number; na: number; nb: number } {
    const L = this.loop;
    s = ((s % L.total) + L.total) % L.total;
    let lo = 0,
      hi = L.pts.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (L.cum[m] <= s) lo = m;
      else hi = m - 1;
    }
    const i = lo,
      j = (i + 1) % L.pts.length;
    const f = (s - L.cum[i]) / (L.cum[i + 1] - L.cum[i] || 1);
    const [a0, b0] = L.pts[i],
      [a1, b1] = L.pts[j];
    const n = L.nrm[i];
    const w = L.w[i] + (L.w[j] - L.w[i]) * f;
    // (no canto dos átrios, quem vai do lado de fora encosta-se para dentro: o buraco está desse lado)
    const oe = o - Math.max(0, o - 0.6) * w;
    const len = L.cum[i + 1] - L.cum[i] || 1;
    return { a: a0 + (a1 - a0) * f + n[0] * oe, b: b0 + (b1 - b0) * f + n[1] * oe, ta: (a1 - a0) / len, tb: (b1 - b0) / len, na: n[0], nb: n[1] };
  }

  /** Anda e desenha (só se a câmara está a menos de 160 m; cada pessoa a menos de 75 m). */
  draw(crowd: Crowd, cam: THREE.Vector3, dt: number): void {
    const p = this.p;
    if (Math.hypot(cam.x - p.cx, cam.z - p.cz) > 160) return;
    this.time += dt;
    // (só a menos de 55 m e no piso da câmara ou nos vizinhos, que se veem pelos átrios: as lajes tapam o resto; de fora
    // só a menos de 30 m, que se veem pelas portas)
    const la = (cam.x - p.cx) * p.ux + (cam.z - p.cz) * p.uz,
      lb = (cam.x - p.cx) * p.vx + (cam.z - p.cz) * p.vz;
    const R = mallInRing(la, lb, p.ring) ? 55 : 30;
    // (no máximo as 50 mais perto: na praça de alimentação eram mais de 150 à vista, 2 ms)
    const cand: [number, number, number, number, number, number, string, number, number][] = [];
    const put = (kind: number, x: number, y: number, z: number, yaw: number, clip: string, off: number, rate: number) => {
      if (Math.abs(y + 1.6 - cam.y) > 7.5) return;
      const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
      if (d > R) return;
      cand.push([d, kind, x, y, z, yaw, clip, off, rate]);
    };
    for (const w of this.walkers) {
      let q = this.at(w.s, w.o);
      if (w.stop > 0) {
        w.stop -= dt;
        // virado para a montra do lado em que vai
        const sg = w.o >= 0 ? 1 : -1;
        const [dx, dz] = this.dir(q.na * sg, q.nb * sg);
        w.yaw = Math.atan2(dx, dz);
      } else {
        w.s += w.dir * w.speed * dt;
        w.next -= dt;
        if (w.next < 0) {
          const h = hash(w.s, w.o, w.next);
          if (h < 0.4) w.stop = 3 + h * 15;
          w.next = 8 + hash(w.o, w.s, 3) * 20;
        }
        q = this.at(w.s, w.o);
        const [dx, dz] = this.dir(q.ta * w.dir, q.tb * w.dir);
        w.yaw = Math.atan2(dx, dz);
      }
      const [x, z] = this.world(q.a, q.b);
      const walk = w.stop <= 0;
      put(w.kind, x, p.base + LEVELS[w.level].y - 0.02, z, w.yaw, walk ? 'andar' : 'parado', w.off, walk ? w.speed / crowd.walkSpeed(w.kind % 1000) : 1);
    }
    // nas escadas rolantes: a subir (ou a descer) a 0,5 m/s, parados no degrau
    for (const r of this.riders) {
      const e = p.escalators[r.e];
      const len = e.a1 - e.a0;
      const t = (((r.phase + (this.time * 0.5) / len) % 1) + 1) % 1;
      const y0 = LEVELS[e.level].y,
        y1 = LEVELS[e.level + 1].y;
      const y = e.dir > 0 ? y0 + (y1 - y0) * t : y1 - (y1 - y0) * t;
      const [x, z] = this.world(e.a0 + len * t, e.b);
      const [dx, dz] = this.dir(1, 0);
      put(r.kind, x, p.base + y + 0.05, z, Math.atan2(dx, dz), 'parado', r.off, 1);
    }
    for (const s of this.still) put(s.kind, s.x, s.y + (s.clip === 'sentado' ? 0 : -0.02), s.z, s.yaw, s.clip, s.off, 1);
    cand.sort((u, v) => u[0] - v[0]);
    for (const [d, kind, x, y, z, yaw, clip, off, rate] of cand.slice(0, MAX))
      crowd.add(kind, d < MALL_NEAR, x, y, z, yaw, crowd.has(kind, clip) ? clip : 'parado', off, rate, false);
  }
}
