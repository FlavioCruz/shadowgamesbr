/**
 * O shopping de Vila Isabel no mundo (a PoC de auditoria/POC-BOULEVARD.md): monta-o quando os blocos à volta chegam,
 * mostra o interior só de perto e faz a colisão por pisos (world/ground.ts, `rooms`): o chão de cada piso (sem os
 * átrios e o buraco da hélice), as escadas rolantes e a rampa em hélice como rampas, e as paredes (as de fora com as
 * portas, as montras com a porta, as paredes das lojas, os guarda-corpos dos átrios, as guardas da hélice, os pilares
 * do estacionamento).
 */
import * as THREE from 'three';
import type { MallData } from '../data/format.ts';
import type { Ground } from './ground.ts';
import { buildMall, ESC_LANDING, helixClosed, helixY, liftDoorAt, liftState, parkingPillars, passageWalls, PASSAGE, totems, foodPlanters, LEVELS, mallInRing, type MallPlan, type Shop } from '../render/mall.ts';
import { shared } from '../render/shaders.ts';

interface Wall {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  y0: number;
  y1: number;
  /** a porta do elevador neste piso: só fecha com a cabina noutro piso ou a andar */
  door?: number;
}

/** Círculo contra segmento: o ponto mais perto e a distância. */
function segNear(x: number, z: number, w: Wall): [number, number, number] {
  const vx = w.bx - w.ax,
    vz = w.bz - w.az;
  const l2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((x - w.ax) * vx + (z - w.az) * vz) / l2));
  const px = w.ax + vx * t,
    pz = w.az + vz * t;
  return [px, pz, Math.hypot(x - px, z - pz)];
}

export class Mall {
  readonly group: THREE.Group;
  readonly plan: MallPlan;
  private inside: THREE.Group;
  private cab: THREE.Mesh;
  private time = 0;
  /** a cota da cabina do elevador (a partir do térreo) e o piso em que está parada (−1 a andar) */
  liftY = 0;
  liftStop = 0;
  private walls: Wall[] = [];
  private grid = new Map<string, Wall[]>();
  private base: number;
  private bbox: [number, number, number, number];
  /** o contorno no mundo */
  readonly outer: [number, number][];

  constructor(data: MallData, material: THREE.Material, indoor: THREE.Material) {
    const built = buildMall(data, material, indoor);
    this.group = built.group;
    this.plan = built.plan;
    this.inside = built.inside;
    this.cab = built.cab;
    this.base = data.base;
    this.outer = data.outer;
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of data.outer) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    this.bbox = [x0 - 12, z0 - 12, x1 + 12, z1 + 12];
    this.buildWalls();
  }

  /** Local (a, b) do mundo. */
  private local(x: number, z: number): [number, number] {
    const p = this.plan;
    const dx = x - p.cx,
      dz = z - p.cz;
    return [dx * p.ux + dz * p.uz, dx * p.vx + dz * p.vz];
  }
  private world(a: number, b: number): [number, number] {
    const p = this.plan;
    return [p.cx + a * p.ux + b * p.vx, p.cz + a * p.uz + b * p.vz];
  }

  private wall(a0: number, b0: number, a1: number, b1: number, y0: number, y1: number, door?: number): void {
    const [ax, az] = this.world(a0, b0),
      [bx, bz] = this.world(a1, b1);
    const w: Wall = { ax, az, bx, bz, y0: this.base + y0, y1: this.base + y1, door };
    this.walls.push(w);
    const G = 10;
    for (let i = Math.floor(Math.min(ax, bx) / G) - 1; i <= Math.floor(Math.max(ax, bx) / G) + 1; i++)
      for (let j = Math.floor(Math.min(az, bz) / G) - 1; j <= Math.floor(Math.max(az, bz) / G) + 1; j++) {
        const k = `${i},${j}`;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k)!.push(w);
      }
  }

  private buildWalls(): void {
    const p = this.plan;
    const top = LEVELS[5].y;
    // as paredes de fora: o contorno inteiro, menos as portas no térreo (o tambor da esquina, a entrada de oeste, a do
    // norte e a dos carros, na ponta sul da fachada de oeste, onde começa a hélice)
    const gaps: { a: number; b: number; r: number }[] = [
      { a: p.drum.a, b: p.drum.b, r: p.drum.r + 1.5 },
      { a: p.westDoor.a, b: p.westDoor.b, r: 6 },
      { a: p.northDoor.a, b: p.northDoor.b, r: 3.3 },
      { a: p.helixDoor.a, b: p.helixDoor.b, r: 4.5 }
    ];
    for (let i = 0; i < p.ring.length; i++) {
      const [a0, b0] = p.ring[i],
        [a1, b1] = p.ring[(i + 1) % p.ring.length];
      const L = Math.hypot(a1 - a0, b1 - b0);
      const n = Math.max(1, Math.ceil(L / 2));
      for (let k = 0; k < n; k++) {
        const s0 = k / n,
          s1 = (k + 1) / n;
        const pa0 = a0 + (a1 - a0) * s0,
          pb0 = b0 + (b1 - b0) * s0,
          pa1 = a0 + (a1 - a0) * s1,
          pb1 = b0 + (b1 - b0) * s1;
        const cm = [(pa0 + pa1) / 2, (pb0 + pb1) / 2];
        const open = gaps.some(g => Math.hypot(cm[0] - g.a, cm[1] - g.b) < g.r);
        this.wall(pa0, pb0, pa1, pb1, open ? 5.0 : -1, top + 1.2);
      }
    }
    // o tambor da esquina: o anel de vidro com a porta virada para fora
    const d = p.drum;
    const out = Math.atan2(d.b, d.a);
    for (let k = 0; k < 32; k++) {
      const t0 = (k / 32) * Math.PI * 2,
        t1 = ((k + 1) / 32) * Math.PI * 2;
      const tm = (t0 + t1) / 2;
      const diff = Math.abs(((tm - out + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const [ma, mb] = [d.a + Math.cos(tm) * d.r, d.b + Math.sin(tm) * d.r];
      if (mallInRing(ma, mb, p.ring) && Math.hypot(ma, mb) < Math.hypot(d.a, d.b)) continue;
      this.wall(d.a + Math.cos(t0) * d.r, d.b + Math.sin(t0) * d.r, d.a + Math.cos(t1) * d.r, d.b + Math.sin(t1) * d.r, diff < 0.3 ? 4.6 : -1, 5.5);
    }
    // as lojas: os quatro lados, com a porta no da frente (o balcão da comida é um muro baixo)
    for (const s of p.shops) {
      const y = LEVELS[s.level].y,
        H = LEVELS[s.level].h;
      const door = s.kind === 'ancora' ? 8 : s.kind === 'cinema' ? 10 : 3;
      const sides: [Shop['front'], number, number, number, number][] = [
        ['a0', s.a0, s.b0, s.a0, s.b1],
        ['a1', s.a1, s.b0, s.a1, s.b1],
        ['b0', s.a0, s.b0, s.a1, s.b0],
        ['b1', s.a0, s.b1, s.a1, s.b1]
      ];
      for (const [f, a0, b0, a1, b1] of sides) {
        if (f !== s.front) {
          this.wall(a0, b0, a1, b1, y, y + H);
          continue;
        }
        if (s.kind === 'comida') {
          this.wall(a0, b0, a1, b1, y, y + 1.1);
          continue;
        }
        const L = Math.hypot(a1 - a0, b1 - b0);
        const ta = (a1 - a0) / L,
          tb = (b1 - b0) / L;
        const g0 = L / 2 - door / 2,
          g1 = L / 2 + door / 2;
        this.wall(a0, b0, a0 + ta * g0, b0 + tb * g0, y, y + H);
        this.wall(a0 + ta * g1, b0 + tb * g1, a1, b1, y, y + H);
      }
    }
    // os guarda-corpos dos átrios redondos (no L2 e no L3), abertos onde chegam as escadas rolantes
    for (let level = 1; level < 3; level++) {
      const y = LEVELS[level].y;
      for (const v of p.voids)
        for (let k = 0; k < 28; k++) {
          const t0 = (k / 28) * Math.PI * 2,
            t1 = ((k + 1) / 28) * Math.PI * 2;
          const tm = (t0 + t1) / 2;
          const pa = v.a + Math.cos(tm) * v.r,
            pb = v.b + Math.sin(tm) * v.r;
          if (Math.abs(Math.abs(pa - v.a) - 5) < 1.4 && Math.abs(Math.abs(pb - v.b) - 1.6) < 1.0) continue;
          this.wall(v.a + Math.cos(t0) * v.r, v.b + Math.sin(t0) * v.r, v.a + Math.cos(t1) * v.r, v.b + Math.sin(t1) * v.r, y, y + 1.1);
        }
    }
    // as escadas rolantes: as saias de lado (de baixo a cima)
    for (const e of p.escalators) {
      const y0 = LEVELS[e.level].y,
        y1 = LEVELS[e.level + 1].y;
      for (const db of [-0.7, 0.7]) this.wall(e.a0, e.b + db, e.a1, e.b + db, y0 - 0.5, y1 + 1.2);
    }
    // a hélice: a guarda de fora (com as saídas para cada piso de estacionamento e a entrada do térreo) e o pilar
    const hx = p.helix;
    const exits = [0, 3, 4, 5].map(l => LEVELS[l].y);
    for (let k = 0; k < Math.ceil(hx.turns * 36); k++) {
      const th0 = hx.start + (k / 36) * Math.PI * 2,
        th1 = hx.start + ((k + 1) / 36) * Math.PI * 2;
      const ym = helixY(p, ((k + 0.5) / 36) * Math.PI * 2);
      // a saída: 30° antes de chegar à cota de um piso, a guarda abre (o carro sai para a laje)
      const open = exits.some(e => ym > e - 0.9 && ym < e + 0.6);
      if (!open) this.wall(hx.a + Math.cos(th0) * hx.r1, hx.b + Math.sin(th0) * hx.r1, hx.a + Math.cos(th1) * hx.r1, hx.b + Math.sin(th1) * hx.r1, ym - 0.4, ym + 1.0);
      this.wall(hx.a + Math.cos(th0) * hx.r0, hx.b + Math.sin(th0) * hx.r0, hx.a + Math.cos(th1) * hx.r0, hx.b + Math.sin(th1) * hx.r0, ym - 0.4, ym + 3.0);
    }
    // à volta do buraco da hélice, em cada piso (como no desenho: render/mall.ts, helixClosed)
    for (const [i, L] of LEVELS.entries()) {
      const shop = i <= 2;
      const r = shop ? hx.r1 + 1.2 : hx.r1 + 0.15;
      for (let k = 0; k < 48; k++) {
        const t0 = hx.start + (k / 48) * Math.PI * 2,
          t1 = hx.start + ((k + 1) / 48) * Math.PI * 2;
        if (!helixClosed(p, i, (t0 + t1) / 2)) continue;
        this.wall(hx.a + Math.cos(t0) * r, hx.b + Math.sin(t0) * r, hx.a + Math.cos(t1) * r, hx.b + Math.sin(t1) * r, L.y - 0.2, shop ? L.y + L.h : L.y + 1.1);
      }
    }
    for (const [a0, b0, a1, b1] of passageWalls(p)) this.wall(a0, b0, a1, b1, -0.2, LEVELS[0].h);
    // o totem da cancela (render/mall.ts): encostado à parede de norte do corredor
    {
      const ta = hx.a + PASSAGE - 0.55,
        tb = p.helixDoor.b + 3.2;
      this.wall(ta - 0.3, tb - 0.3, ta - 0.3, tb + 0.85, -0.2, 1.4);
      this.wall(ta - 0.3, tb - 0.3, ta + 0.3, tb - 0.3, -0.2, 1.4);
      this.wall(ta - 0.3, tb + 0.85, ta + 0.3, tb + 0.85, -0.2, 1.4);
    }
    // os totens das praças e os vasos da praça de alimentação
    for (let level = 0; level < 3; level++)
      for (const t of totems(p)) {
        const y = LEVELS[level].y;
        const ta = -t.nb,
          tb = t.na;
        const c = (u: number, v: number): [number, number] => [t.a + ta * u + t.na * v, t.b + tb * u + t.nb * v];
        const pts = [c(-0.45, -0.1), c(0.45, -0.1), c(0.45, 0.1), c(-0.45, 0.1)];
        for (let k = 0; k < 4; k++) this.wall(pts[k][0], pts[k][1], pts[(k + 1) % 4][0], pts[(k + 1) % 4][1], y, y + 2.3);
      }
    for (const [a, b] of foodPlanters(p)) {
      const y = LEVELS[2].y;
      for (let k = 0; k < 8; k++) {
        const t0 = (k / 8) * Math.PI * 2,
          t1 = ((k + 1) / 8) * Math.PI * 2;
        this.wall(a + Math.cos(t0) * 0.55, b + Math.sin(t0) * 0.55, a + Math.cos(t1) * 0.55, b + Math.sin(t1) * 0.55, y, y + 0.8);
      }
    }
    // o poço do elevador: o vidro à volta em cada piso (até ao piso de cima), com a porta que só abre com a cabina parada
    // nesse piso (contain)
    {
      const L = p.lift;
      for (const [i, lv] of LEVELS.entries()) {
        const y1 = i < 5 ? LEVELS[i + 1].y : lv.y + 3;
        for (let k = 0; k < 24; k++) {
          const t0 = (k / 24) * Math.PI * 2,
            t1 = ((k + 1) / 24) * Math.PI * 2;
          const door = liftDoorAt(p, (t0 + t1) / 2);
          this.wall(L.a + Math.cos(t0) * L.r, L.b + Math.sin(t0) * L.r, L.a + Math.cos(t1) * L.r, L.b + Math.sin(t1) * L.r, lv.y - 0.2, door ? lv.y + 2.6 : y1, door ? i : undefined);
        }
      }
    }
    // os pilares do estacionamento (quadrados de 0,6 m)
    for (let level = 3; level < 5; level++) {
      const y = LEVELS[level].y,
        H = LEVELS[level].h;
      for (const [a, b] of parkingPillars(p)) {
          this.wall(a - 0.3, b - 0.3, a + 0.3, b - 0.3, y, y + H);
          this.wall(a + 0.3, b - 0.3, a + 0.3, b + 0.3, y, y + H);
          this.wall(a + 0.3, b + 0.3, a - 0.3, b + 0.3, y, y + H);
          this.wall(a - 0.3, b + 0.3, a - 0.3, b - 0.3, y, y + H);
        }
    }
  }

  /** O chão em (x, z) para quem tem os pés a `feet`: o piso mais alto que não passe de feet + 1,1 m. */
  floorAt(x: number, z: number, feet = Infinity): number | null {
    if (x < this.bbox[0] || z < this.bbox[1] || x > this.bbox[2] || z > this.bbox[3]) return null;
    const p = this.plan;
    const [a, b] = this.local(x, z);
    const inRing = mallInRing(a, b, p.ring);
    const hx = p.helix;
    const rh = Math.hypot(a - hx.a, b - hx.b);
    const cands: number[] = [];
    // dentro do poço do elevador o chão é só o da cabina
    if (Math.hypot(a - p.lift.a, b - p.lift.b) < p.lift.r) {
      return this.liftY <= feet - this.base + 1.1 ? this.base + this.liftY : null;
    }
    if (inRing) {
      for (const [i, L] of LEVELS.entries()) {
        if ((i === 1 || i === 2) && p.voids.some(v => Math.hypot(a - v.a, b - v.b) < v.r)) continue;
        if (i >= 1 && rh < hx.r1) continue;
        // no térreo, dentro da hélice o chão é a própria rampa (que começa a 0)
        if (i === 0 && rh < hx.r1 && rh > hx.r0) continue;
        cands.push(L.y);
      }
      // as escadas rolantes, com um patamar de 1,2 m em cada ponta (a ponta fica dentro do buraco do átrio, que tem 6,2 m
      // de raio, e a laje só começa aí: sem o patamar caía-se no átrio ao sair da escada)
      for (const e of p.escalators) {
        if (a < e.a0 - ESC_LANDING || a > e.a1 + ESC_LANDING || Math.abs(b - e.b) > 0.65) continue;
        const t = Math.max(0, Math.min(1, (a - e.a0) / (e.a1 - e.a0)));
        const y0 = LEVELS[e.level].y,
          y1 = LEVELS[e.level + 1].y;
        cands.push(e.dir > 0 ? y0 + (y1 - y0) * t : y1 - (y1 - y0) * t);
      }
      if (rh >= hx.r0 && rh <= hx.r1) {
        // a hélice: começa no térreo virada para o lado da porta (ângulo start) e sobe `pitch` por volta
        let th = Math.atan2(b - hx.b, a - hx.a) - hx.start;
        th = ((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        for (let k = 0; k <= Math.ceil(hx.turns); k++) {
          if (th + k * Math.PI * 2 > hx.turns * Math.PI * 2) break;
          const y = helixY(p, th + k * Math.PI * 2);
          if (y <= LEVELS[5].y + 0.01) cands.push(y);
        }
      }
    } else if (rh >= hx.r0 && rh <= hx.r1) return null;
    // o chão do tambor da esquina (a parte de fora do contorno, ao nível do térreo)
    else if (Math.hypot(a - p.drum.a, b - p.drum.b) < p.drum.r) cands.push(0);
    if (!cands.length) return null;
    const rel = feet - this.base;
    let best = -Infinity;
    for (const c of cands) if (c <= rel + 1.1 && c > best) best = c;
    return best > -Infinity ? this.base + best : null;
  }

  /** As paredes: devolve a posição corrigida e a normal, null se não toca (dentro do contorno), undefined fora dele. */
  contain(x: number, z: number, r: number, y0: number, y1: number): { x: number; z: number; nx: number; nz: number } | null | undefined {
    if (x < this.bbox[0] || z < this.bbox[1] || x > this.bbox[2] || z > this.bbox[3]) return undefined;
    const [a, b] = this.local(x, z);
    const near = mallInRing(a, b, this.plan.ring);
    let px = x,
      pz = z,
      hit = false,
      nx = 0,
      nz = 0;
    const seen = new Set<Wall>();
    for (const w of this.grid.get(`${Math.floor(x / 10)},${Math.floor(z / 10)}`) ?? []) {
      if (seen.has(w)) continue;
      seen.add(w);
      if (w.y1 < y0 || w.y0 > y1) continue;
      if (w.door !== undefined && w.door === this.liftStop) continue;
      const [qx, qz, dd] = segNear(px, pz, w);
      if (dd >= r) continue;
      let dx = px - qx,
        dz = pz - qz;
      const l = Math.hypot(dx, dz) || 1e-6;
      dx /= l;
      dz /= l;
      px = qx + dx * r;
      pz = qz + dz * r;
      nx = dx;
      nz = dz;
      hit = true;
    }
    if (hit) return { x: px, z: pz, nx, nz };
    return near ? null : undefined;
  }

  /** Se (x, z) está dentro do contorno. */
  holdsXZ(x: number, z: number): boolean {
    if (x < this.bbox[0] || z < this.bbox[1] || x > this.bbox[2] || z > this.bbox[3]) return false;
    const [a, b] = this.local(x, z);
    return mallInRing(a, b, this.plan.ring);
  }

  /** Se (x, y, z) está dentro dos pisos de lojas (para o som). */
  holds(x: number, y: number, z: number): boolean {
    if (x < this.bbox[0] || z < this.bbox[1] || x > this.bbox[2] || z > this.bbox[3]) return false;
    const [a, b] = this.local(x, z);
    return y > this.base - 1 && y < this.base + LEVELS[3].y && mallInRing(a, b, this.plan.ring);
  }

  /** O interior só de perto (a 260 m). */
  update(camX: number, camZ: number, dt = 0): void {
    // o elevador (anda sempre: quem está lá dentro sobe e desce com ele)
    this.time += dt;
    const ls = liftState(this.time);
    this.liftY = ls.y;
    this.liftStop = ls.stop;
    this.cab.position.y = ls.y;
    const d = Math.hypot(camX - this.plan.cx, camZ - this.plan.cz);
    this.inside.visible = d < 260;
    if (!this.inside.visible) return;
    // os pedaços do interior (render/mall.ts, interior): só a menos de 100 m da câmara (mais longe, por dentro, as
    // paredes das lojas tapam; por fora vê-se pouco pelas portas)
    const lx = camX - this.plan.cx,
      lz = camZ - this.plan.cz;
    for (const o of this.inside.children) {
      const c = o.userData.cell as [number, number, number] | undefined;
      if (c) o.visible = Math.hypot(lx - c[0], lz - c[1]) < 100;
    }
  }
}

export function attachMall(ground: Ground, mall: Mall): void {
  ground.rooms.push(mall);
  // a máscara do contorno para o terreno não se desenhar lá dentro (0,25 m para dentro das paredes)
  const ring = mall.outer;
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (const [x, z] of ring) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const sx = N / (x1 - x0),
    sz = N / (z1 - z0);
  g.fillStyle = '#000';
  g.fillRect(0, 0, N, N);
  g.beginPath();
  ring.forEach(([x, z], i) => (i ? g.lineTo((x - x0) * sx, (z - z0) * sz) : g.moveTo((x - x0) * sx, (z - z0) * sz)));
  g.closePath();
  g.fillStyle = '#fff';
  g.fill();
  g.strokeStyle = '#000';
  g.lineWidth = 0.5 * Math.max(sx, sz);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  shared.mallMask.value = tex;
  shared.mallRect.value.set(x0, z0, x1 - x0, z1 - z0);
  shared.mallY.value.set(mall.plan.base, mall.plan.base + mall.plan.height + 2);
}
