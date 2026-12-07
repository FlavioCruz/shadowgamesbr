/**
 * O jogador a pé: anda em relação à câmara, corre com Shift, salta, sobe lancis e degraus, desce rampas sem
 * "voar", nada no rio e não atravessa paredes. O boneco balança braços e pernas conforme a velocidade.
 */
import * as THREE from 'three';
import type { Ground } from '../world/ground.ts';
import { Input, KEY } from './input.ts';
import type { Person } from '../render/props.ts';
import { WATER_LEVEL } from '../data/geo.ts';

const WALK = 3.4,
  RUN = 7.8,
  SWIM = 1.6,
  GRAVITY = 22,
  JUMP = 6.2,
  RADIUS = 0.32;

export class Walker {
  readonly pos = new THREE.Vector3();
  vx = 0;
  vz = 0;
  vy = 0;
  yaw = 0;
  grounded = false;
  swimming = false;
  private phase = 0;
  readonly model: Person;
  constructor(model: Person) {
    this.model = model;
  }
  place(x: number, y: number, z: number, yaw = this.yaw): void {
    this.pos.set(x, y, z);
    this.vx = this.vz = this.vy = 0;
    this.yaw = yaw;
    this.grounded = false;
  }
  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }
  update(dt: number, input: Input | null, camYaw: number, ground: Ground): void {
    const p = this.pos;
    const here = ground.surface(p.x, p.z, p.y);
    if (!here) return; // o bloco ainda não chegou: fica parado
    const f = input ? input.axis(KEY.back, KEY.fwd) : 0,
      s = input ? input.axis(KEY.left, KEY.right) : 0;
    let mx = -Math.sin(camYaw) * f + Math.cos(camYaw) * s,
      mz = -Math.cos(camYaw) * f - Math.sin(camYaw) * s;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) (mx /= ml), (mz /= ml);
    const top = this.swimming ? SWIM : input?.held(...KEY.run) ? RUN : WALK;
    const k = 1 - Math.exp(-(this.grounded || this.swimming ? 12 : 2) * dt);
    this.vx += (mx * top - this.vx) * k;
    this.vz += (mz * top - this.vz) * k;
    if (input?.hit(...KEY.jump) && this.grounded) {
      this.vy = JUMP;
      this.grounded = false;
    }
    // movimento horizontal, com paredes
    let nx = p.x + this.vx * dt,
      nz = p.z + this.vz * dt;
    const wall = ground.push(nx, nz, RADIUS, p.y + 0.3, p.y + 1.7);
    if (wall) {
      nx = wall.x;
      nz = wall.z;
      const dot = this.vx * wall.nx + this.vz * wall.nz;
      if (dot < 0) {
        this.vx -= wall.nx * dot;
        this.vz -= wall.nz * dot;
      }
    }
    const next = ground.surface(nx, nz, p.y);
    if (next && next.y <= p.y + (this.grounded ? 0.65 : 0.3)) {
      p.x = nx;
      p.z = nz;
    } else {
      this.vx *= 0.3;
      this.vz *= 0.3;
    }
    // vertical: cola ao chão ao descer (até 0,8 m por passo), cai de mais alto, nada na água
    const fs = ground.surface(p.x, p.z, p.y);
    const floor = fs?.y ?? here.y;
    // num tabuleiro (os túneis abaixo do nível do mar: o Marcello Alencar) não se nada
    const onDeck = !!fs?.deck;
    const swimY = WATER_LEVEL - 1.35;
    if (this.grounded && floor >= p.y - 0.8 && (floor > swimY || onDeck)) {
      p.y = floor;
      this.vy = 0;
    } else {
      this.vy -= GRAVITY * dt;
      p.y += this.vy * dt;
      this.grounded = false;
      if (p.y <= floor) {
        p.y = floor;
        this.vy = 0;
        this.grounded = true;
      }
    }
    this.swimming = !onDeck && floor < swimY && p.y <= swimY + 0.05;
    if (this.swimming) {
      p.y = swimY;
      this.vy = 0;
      this.grounded = false;
    }
    // vira o boneco para onde anda
    const sp = this.speed;
    if (sp > 0.3) {
      const want = Math.atan2(-this.vx, -this.vz);
      let d = want - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 12);
    }
    this.animate(dt, sp);
  }
  private animate(dt: number, sp: number): void {
    const m = this.model;
    m.root.position.copy(this.pos);
    m.root.rotation.y = this.yaw;
    this.phase += dt * (this.swimming ? 3 : 2.1 + sp * 1.15);
    const amp = this.swimming ? 1.2 : Math.min(1, sp / RUN) * 0.95 + (sp > 0.2 ? 0.15 : 0);
    const a = Math.sin(this.phase) * amp;
    m.legL.rotation.x = this.swimming ? 0.3 + a * 0.3 : a;
    m.legR.rotation.x = this.swimming ? 0.3 - a * 0.3 : -a;
    m.armL.rotation.x = this.swimming ? -2.6 + a * 0.8 : -a * 0.8;
    m.armR.rotation.x = this.swimming ? -2.6 - a * 0.8 : a * 0.8;
    if (!this.grounded && !this.swimming) {
      m.legL.rotation.x = 0.4;
      m.legR.rotation.x = -0.25;
      m.armL.rotation.x = m.armR.rotation.x = -0.9;
    }
  }
}
