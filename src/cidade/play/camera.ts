/**
 * A câmara em terceira pessoa: gira com o rato à volta do jogador (ou do carro), aproxima com a roda, tem
 * duas distâncias (V) e olha para trás com C. A conduzir, volta sozinha para trás do carro quando o rato
 * para. Não entra no chão nem atravessa paredes: puxa-se para a frente do que tapa.
 */
import * as THREE from 'three';
import type { Ground } from '../world/ground.ts';
import { Input, KEY } from './input.ts';

export class ChaseCamera {
  readonly camera: THREE.PerspectiveCamera;
  yaw = 0;
  pitch = -0.18;
  private dist = 5;
  private far = false;
  private idle = 0;
  sensitivity = 1;
  private smoothed = new THREE.Vector3();
  private first = true;
  /** Quanto a câmara subiu para fugir de uma parede (suavizado). */
  private lift = 0;
  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }
  snap(): void {
    this.first = true;
  }
  /** target = ponto que a câmara segue; heading = para onde o carro aponta (ou null a pé). */
  update(dt: number, input: Input | null, target: THREE.Vector3, heading: number | null, speed: number, ground: Ground): void {
    if (input) {
      const s = 0.0024 * this.sensitivity;
      if (input.mouseX || input.mouseY) this.idle = 0;
      this.yaw -= input.mouseX * s;
      this.pitch = Math.max(-1.35, Math.min(0.55, this.pitch - input.mouseY * s));
      if (input.hit(...KEY.view)) this.far = !this.far;
      if (input.wheel) this.far = input.wheel > 0;
    }
    this.idle += dt;
    const driving = heading !== null;
    const want = driving ? (this.far ? 9 : 5.6) + Math.min(2.5, speed * 0.05) : this.far ? 7 : 4.2;
    this.dist += (want - this.dist) * Math.min(1, dt * 3);
    let yaw = this.yaw;
    if (driving) {
      // volta para trás do carro quando o rato fica parado e o carro anda
      if (this.idle > 0.8 && Math.abs(speed) > 1) {
        let d = heading - this.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.yaw += d * Math.min(1, dt * 3.2);
        this.pitch += (-0.13 - this.pitch) * Math.min(1, dt * 1.5);
      }
      yaw = this.yaw;
      if (input?.held(...KEY.lookBack)) yaw += Math.PI;
    }
    // o ponto seguido, suavizado (absorve os solavancos)
    if (this.first) this.smoothed.copy(target);
    else this.smoothed.lerp(target, 1 - Math.exp(-dt * (driving ? 14 : 20)));
    this.first = false;
    const t = this.smoothed;
    // anda para fora do alvo e para no primeiro obstáculo (prédio ou chão); tapada, a câmara sobe
    const reach = (pitch: number): number => {
      const cp = Math.cos(pitch);
      const dx = Math.sin(yaw) * cp,
        dy = -Math.sin(pitch),
        dz = Math.cos(yaw) * cp;
      const steps = Math.ceil(this.dist / 0.5);
      for (let i = 1; i <= steps; i++) {
        const k = (i / steps) * this.dist;
        const x = t.x + dx * k,
          y = t.y + dy * k,
          z = t.z + dz * k;
        const hit = ground.push(x, z, 0.25, y - 0.2, y + 0.2);
        const floor = ground.surface(x, z, y)?.y ?? -Infinity;
        if (hit || y < floor + 0.35) return Math.max(0.6, k - 0.4);
      }
      return this.dist;
    };
    let pitch = this.pitch,
      d = reach(pitch);
    if (d < this.dist * 0.6)
      for (const p of [pitch - 0.35, -0.75, -1.05, -1.3]) {
        if (p >= pitch) continue;
        const dd = reach(p);
        if (dd > d + 0.5) {
          pitch = p;
          d = dd;
          if (dd >= this.dist * 0.8) break;
        }
      }
    this.lift += (pitch - this.pitch - this.lift) * Math.min(1, dt * 5);
    pitch = this.pitch + this.lift;
    d = Math.min(d, reach(pitch));
    const cp = Math.cos(pitch);
    const dx = Math.sin(yaw) * cp,
      dy = -Math.sin(pitch),
      dz = Math.cos(yaw) * cp;
    this.camera.position.set(t.x + dx * d, t.y + dy * d, t.z + dz * d);
    this.camera.lookAt(t.x, t.y + (driving ? 0.4 : 0.1), t.z);
    // um pouco mais de campo de visão em velocidade
    const fov = 62 + Math.min(14, Math.max(0, speed - 12) * 0.35);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3);
      this.camera.updateProjectionMatrix();
    }
  }
  /** A direção para onde a câmara olha no chão (para andar a pé): a frente é (-sen, -cos). */
  get facing(): number {
    return this.yaw;
  }
}
