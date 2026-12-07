/**
 * O carro, com física de arcada: a velocidade divide-se em para a frente e de lado; a aderência come a de
 * lado (pouco com o travão de mão, e o carro derrapa), o motor e os travões mexem na da frente, e a
 * gravidade puxa nas subidas (as ruas do Porto não são para fracos). Quatro rodas a tocar no chão (terreno
 * ou tabuleiro) dão a inclinação; sem chão por baixo, voa e cai. Os prédios empurram e tiram velocidade.
 */
import * as THREE from 'three';
import type { Ground } from '../world/ground.ts';
import { Input, KEY } from './input.ts';
import { WATER_LEVEL } from '../data/geo.ts';

const WHEELBASE = 2.6,
  TOP = 52, // m/s (~187 km/h)
  REVERSE = 12,
  GRAVITY = 9.8,
  HALF_W = 0.8,
  HALF_L = 1.3;

export class Car {
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  yaw = 0;
  steer = 0;
  pitch = 0;
  roll = 0;
  grounded = true;
  sunk = 0;
  /** Velocidade para a frente (m/s, negativa em marcha-atrás). */
  forward = 0;
  /** Último choque (0..1), para o som e o tremor. */
  impact = 0;
  private spin = 0;
  readonly group: THREE.Group;
  readonly wheels: THREE.Object3D[];
  readonly color: THREE.Color;
  constructor(body: THREE.Mesh, wheels: THREE.Object3D[], color: THREE.Color) {
    this.group = new THREE.Group();
    this.group.add(body);
    for (const w of wheels) this.group.add(w);
    this.wheels = wheels;
    this.color = color;
  }
  place(x: number, y: number, z: number, yaw: number): void {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.forward = 0;
    this.grounded = true;
    this.sunk = 0;
    this.sync();
  }
  /** Em cima de um tabuleiro (ponte ou túnel) no último passo: aí não há água, mesmo abaixo do nível do mar (os túneis do
   * Rio debaixo do porto). */
  private onDeck = false;
  get inWater(): boolean {
    return !this.onDeck && this.pos.y < WATER_LEVEL - 0.6;
  }
  update(dt: number, input: Input | null, ground: Ground): void {
    const fx = -Math.sin(this.yaw),
      fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw),
      rz = -Math.sin(this.yaw);
    let vf = this.vel.x * fx + this.vel.z * fz;
    let vl = this.vel.x * rx + this.vel.z * rz;
    const throttle = input ? input.axis(KEY.back, KEY.fwd) : 0;
    const steerIn = input ? input.axis(KEY.right, KEY.left) : 0;
    const hand = input ? input.held(...KEY.jump) : !input;
    this.impact = Math.max(0, this.impact - dt * 2);
    const under = ground.surface(this.pos.x, this.pos.z, this.pos.y + 0.5);
    this.onDeck = !!under?.deck && under.y > this.pos.y - 1.5;
    if (this.inWater) {
      // afunda devagar
      this.sunk += dt;
      this.vel.multiplyScalar(Math.exp(-dt * 2));
      this.pos.y = Math.max(WATER_LEVEL - 4, this.pos.y - dt * 0.6);
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      this.sync();
      return;
    }
    if (this.grounded) {
      if (throttle > 0) vf += vf < -0.5 ? 16 * dt : 10.5 * Math.max(0, 1 - vf / TOP) * dt;
      else if (throttle < 0) vf -= vf > 0.5 ? 15 * dt : 6 * Math.max(0, 1 + vf / REVERSE) * dt;
      else vf -= Math.sign(vf) * Math.min(Math.abs(vf), 0.9 * dt);
      if (hand) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 7 * dt);
      vf -= vf * Math.abs(vf) * 0.00035 * dt * 10; // ar
      vf -= GRAVITY * Math.sin(this.pitch) * dt; // subidas
      // aderência lateral (o travão de mão solta a traseira)
      vl *= Math.exp(-(hand ? 1.4 : 9) * dt);
    }
    const maxSteer = 0.62 / (1 + Math.abs(vf) / 14);
    this.steer += (steerIn * maxSteer - this.steer) * Math.min(1, dt * 7);
    if (this.grounded) this.yaw += ((vf * Math.tan(this.steer)) / WHEELBASE) * dt * (hand ? 1.35 : 1);
    const nfx = -Math.sin(this.yaw),
      nfz = -Math.cos(this.yaw);
    const nrx = Math.cos(this.yaw),
      nrz = -Math.sin(this.yaw);
    this.vel.x = nfx * vf + nrx * vl;
    this.vel.z = nfz * vf + nrz * vl;
    this.forward = vf;
    // move e bate nos prédios (três círculos ao longo do carro)
    let px = this.pos.x + this.vel.x * dt,
      pz = this.pos.z + this.vel.z * dt;
    for (const off of [-1.35, 0, 1.35]) {
      const cx = px + nfx * off,
        cz = pz + nfz * off;
      const hit = ground.push(cx, cz, 0.95, this.pos.y + 0.3, this.pos.y + 1.5);
      if (!hit) continue;
      px += hit.x - cx;
      pz += hit.z - cz;
      const dot = this.vel.x * hit.nx + this.vel.z * hit.nz;
      if (dot < 0) {
        this.vel.x -= hit.nx * dot * 1.4;
        this.vel.z -= hit.nz * dot * 1.4;
        this.vel.multiplyScalar(0.75);
        this.impact = Math.max(this.impact, Math.min(1, -dot / 15));
      }
    }
    // as rodas no chão
    const feet = this.pos.y + 0.9;
    const sample = (sx: number, sz: number) => {
      const x = px + nrx * sx + nfx * sz,
        z = pz + nrz * sx + nfz * sz;
      return ground.surface(x, z, feet)?.y;
    };
    const fl = sample(-HALF_W, HALF_L),
      fr = sample(HALF_W, HALF_L),
      bl = sample(-HALF_W, -HALF_L),
      br = sample(HALF_W, -HALF_L);
    if (fl === undefined || fr === undefined || bl === undefined || br === undefined) {
      // o bloco à frente ainda não chegou: espera
      this.vel.set(0, 0, 0);
      this.sync();
      return;
    }
    const target = (fl + fr + bl + br) / 4;
    // degrau alto demais (muro, beira de um tabuleiro por baixo): é parede
    if (this.grounded && target > this.pos.y + 0.7) {
      this.vel.multiplyScalar(-0.3);
      this.impact = Math.max(this.impact, Math.min(1, Math.abs(vf) / 15));
      this.sync();
      return;
    }
    this.pos.x = px;
    this.pos.z = pz;
    const pitch = Math.atan2((fl + fr) / 2 - (bl + br) / 2, HALF_L * 2);
    const roll = Math.atan2((fl + bl) / 2 - (fr + br) / 2, HALF_W * 2);
    if (this.grounded && target >= this.pos.y - 0.6) {
      this.vel.y = (target - this.pos.y) / Math.max(dt, 1e-3);
      this.pos.y = target;
      this.pitch += (pitch - this.pitch) * Math.min(1, dt * 14);
      this.roll += (roll - this.roll) * Math.min(1, dt * 14);
    } else {
      // no ar: mantém a subida que tinha (saltos nas lombas da Ribeira)
      if (this.grounded) this.vel.y = Math.min(this.vel.y, 8);
      this.grounded = false;
      this.vel.y -= GRAVITY * dt;
      this.pos.y += this.vel.y * dt;
      if (this.pos.y <= target) {
        this.impact = Math.max(this.impact, Math.min(1, -this.vel.y / 12));
        this.pos.y = target;
        this.vel.y = 0;
        this.grounded = true;
      }
    }
    this.spin += (vf * dt) / 0.33;
    this.sync();
  }
  private sync(): void {
    const g = this.group;
    g.position.copy(this.pos);
    g.rotation.set(0, 0, 0);
    g.rotation.order = 'YXZ';
    g.rotation.y = this.yaw;
    g.rotation.x = this.pitch;
    g.rotation.z = -this.roll;
    this.wheels.forEach((w, i) => {
      w.rotation.order = 'YXZ';
      w.rotation.x = -this.spin;
      w.rotation.y = i < 2 ? this.steer : 0;
    });
  }
}
