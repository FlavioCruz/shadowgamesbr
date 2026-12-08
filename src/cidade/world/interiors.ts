/**
 * Interiores: as lojas com letreiro abrem-se quando se chega perto a pé (a montra da porta desaparece da
 * fachada e há uma loja de verdade lá dentro: café, mercearia, barbearia ou loja), e o átrio da Estação de São
 * Bento abre as arcadas da fachada. Cada interior é uma sala (caixa orientada pela fachada) com colisão própria
 * (world/ground.ts: rooms) e geometria feita no código (render/interiors.ts).
 */
import * as THREE from 'three';
import { DETAIL } from '../data/format.ts';
import type { Ground } from './ground.ts';
import type { ChunkView } from './chunkview.ts';
import { shared } from '../render/shaders.ts';
import { shopInterior, stationHall } from '../render/interiors.ts';
import type { City } from '../city.ts';

/** Sala: x ao longo da fachada, z para fora (0 na fachada, negativo lá dentro), y a partir do chão. */
export class Room {
  readonly tx: number;
  readonly tz: number;
  readonly nx: number;
  readonly nz: number;
  readonly cx: number;
  readonly cz: number;
  readonly yaw: number;
  readonly halfW: number;
  readonly depth: number;
  readonly floorY: number;
  readonly height: number;
  readonly doorHalf: number;
  constructor(cx: number, cz: number, yaw: number, halfW: number, depth: number, floorY: number, height: number, doorHalf: number) {
    this.cx = cx;
    this.cz = cz;
    this.yaw = yaw;
    this.halfW = halfW;
    this.depth = depth;
    this.floorY = floorY;
    this.height = height;
    this.doorHalf = doorHalf;
    this.nx = Math.sin(yaw);
    this.nz = Math.cos(yaw);
    this.tx = this.nz;
    this.tz = -this.nx;
  }
  local(x: number, z: number): [number, number] {
    const dx = x - this.cx,
      dz = z - this.cz;
    return [dx * this.tx + dz * this.tz, dx * this.nx + dz * this.nz];
  }
  world(lx: number, lz: number): [number, number] {
    return [this.cx + this.tx * lx + this.nx * lz, this.cz + this.tz * lx + this.nz * lz];
  }
  /** A altura do soalho em (x, z), ou null fora da sala (a soleira conta: 0,6 m para fora da fachada). */
  floorAt(x: number, z: number): number | null {
    const [lx, lz] = this.local(x, z);
    if (Math.abs(lx) > this.halfW || lz < -this.depth || lz > (Math.abs(lx) < this.doorHalf ? 0.6 : 0)) return null;
    return this.floorY;
  }
  /** undefined: a sala não tem nada a ver (os prédios empurram como sempre); null: livre; senão, a correção. */
  contain(x: number, z: number, r: number, y0: number, y1: number): { x: number; z: number; nx: number; nz: number } | null | undefined {
    if (y1 < this.floorY - 0.5 || y0 > this.floorY + this.height) return undefined;
    let [lx, lz] = this.local(x, z);
    if (Math.abs(lx) > this.halfW + 0.6 || lz < -this.depth - 0.6 || lz > 1.4) return undefined;
    if (lz > 0) return Math.abs(lx) < this.doorHalf - r * 0.5 ? null : undefined;
    let moved = false;
    let nlx = 0,
      nlz = 0;
    if (lx > this.halfW - r) (lx = this.halfW - r), (moved = true), (nlx = -1);
    if (lx < -this.halfW + r) (lx = -this.halfW + r), (moved = true), (nlx = 1);
    if (lz < -this.depth + r) (lz = -this.depth + r), (moved = true), (nlz = 1);
    // a parede da fachada, menos o vão da porta
    if (lz > -r && Math.abs(lx) > this.doorHalf - r * 0.5) (lz = -r), (moved = true), (nlz = -1);
    if (!moved) return null;
    const [wx, wz] = this.world(lx, lz);
    return { x: wx, z: wz, nx: this.tx * nlx + this.nx * nlz, nz: this.tz * nlx + this.nz * nlz };
  }
}


export class Interiors {
  active: Room | null = null;
  private key = '';
  private group: THREE.Group | null = null;
  /** As luzes do interior (x, y, z, intensidade), juntadas às dos candeeiros. */
  lights: THREE.Vector4[] = [];
  private scene: THREE.Scene;
  private ground: Ground;
  private material: THREE.Material;
  private panel: THREE.Material;
  private city: City;
  constructor(scene: THREE.Scene, ground: Ground, material: THREE.Material, panel: THREE.Material, city: City) {
    this.city = city;
    this.scene = scene;
    this.ground = ground;
    this.material = material;
    this.panel = panel;
  }

  /** Escolhe o interior aberto: o átrio se a pessoa estiver perto dele, senão a loja mais perto (a pé). */
  update(px: number, py: number, pz: number, onFoot: boolean, views: Iterable<ChunkView>): void {
    let best: { key: string; make: () => { room: Room; group: THREE.Group; mode: number; lights: THREE.Vector4[] } } | null = null;
    if (onFoot) {
      // os átrios (a estação…)
      const hall = this.city.halls.find(h => Math.hypot(px - (h.a[0] + h.b[0]) / 2, pz - (h.a[1] + h.b[1]) / 2) < 45);
      if (hall) {
        const [ax, az] = hall.a,
          [bx, bz] = hall.b;
        const mx = (ax + bx) / 2,
          mz = (az + bz) / 2;
        best = {
          key: hall.id,
          make: () => {
            const len = Math.hypot(bx - ax, bz - az);
            // a normal para fora é perpendicular a a→b, do lado da rua
            let nx = (bz - az) / len,
              nz = -(bx - ax) / len;
            if (Math.sign(nx) !== hall.outward) (nx = -nx), (nz = -nz);
            const yaw = Math.atan2(nx, nz);
            const floorY = (this.ground.surface(mx + nx * 3, mz + nz * 3, py + 3)?.y ?? py) + 0.02;
            const room = new Room(mx - nx * 0.45, mz - nz * 0.45, yaw, len / 2 - 0.6, hall.depth, floorY, hall.height, len / 2 - 2.5);
            const group = stationHall(room.halfW, room.depth, room.height, this.material, this.panel);
            const lights = [-0.6, -0.2, 0.2, 0.6].map(f => {
              const [lx, lz] = room.world(room.halfW * f, -room.depth * 0.5);
              return new THREE.Vector4(lx, floorY + room.height - 1.6, lz, 70);
            });
            return { room, group, mode: 2, lights };
          }
        };
      } else {
        // a loja com letreiro mais perto (a menos de 12 m)
        let bd = 12;
        for (const v of views) {
          const d = v.details;
          for (let i = 0; i < d.length; i += 6) {
            if (d[i + 4] !== DETAIL.sign) continue;
            const wx = d[i] + v.origin[0],
              wz = d[i + 2] + v.origin[1];
            const dd = Math.hypot(wx - px, wz - pz);
            if (dd >= bd || Math.abs(d[i + 1] - 2.83 - py) > 2.5) continue;
            bd = dd;
            const sy = d[i + 1],
              yaw = d[i + 3],
              width = d[i + 5] > 50 ? d[i + 5] - 100 : d[i + 5]; // + 100: o letreiro grande
            best = {
              key: `${wx.toFixed(1)},${wz.toFixed(1)}`,
              make: () => {
                const bay = width / 0.78;
                const nx = Math.sin(yaw),
                  nz = Math.cos(yaw);
                // até onde vai o prédio para dentro (no máximo 7 m)
                let depth = 1.5;
                for (let k = 2; k <= 7.5; k += 0.5) {
                  const tx = wx - nx * k,
                    tz = wz - nz * k;
                  if (!this.ground.push(tx, tz, 0.05, sy - 2.5, sy - 1.5)) break;
                  depth = k - 0.4;
                }
                const floorY = sy - 2.83;
                const room = new Room(wx - nx * 0.05, wz - nz * 0.05, yaw, bay / 2 - 0.15, depth, floorY, 3.0, bay * 0.4);
                // o tipo vem do letreiro (o mesmo sorteio do shader dos letreiros)
                const pick = (((wx * 0.731 + wz * 0.419 + sy * 0.13) % 1) + 1) % 1;
                const shops = this.city.shops;
                const kind = shops[Math.floor(pick * 16) % shops.length]?.kind ?? 'loja';
                const group = shopInterior(kind, room.halfW, room.depth, room.height, Math.floor(pick * 1000), this.material, room.doorHalf);
                const [lx1, lz1] = room.world(0, -room.depth * 0.3);
                const [lx2, lz2] = room.world(0, -room.depth * 0.75);
                return { room, group, mode: 1, lights: [new THREE.Vector4(lx1, floorY + 2.7, lz1, 22), new THREE.Vector4(lx2, floorY + 2.7, lz2, 22)] };
              }
            };
          }
        }
      }
    }
    const key = best?.key ?? '';
    if (key === this.key) return;
    this.key = key;
    this.close();
    if (!best) return;
    const { room, group, mode, lights } = best.make();
    this.active = room;
    this.group = group;
    group.position.set(room.cx, room.floorY, room.cz);
    group.rotation.y = room.yaw;
    group.updateMatrixWorld(true);
    group.traverse(o => (o.renderOrder = -1));
    this.scene.add(group);
    // (as outras salas ficam: o shopping de world/mall.ts)
    this.ground.rooms = [...this.ground.rooms.filter(r => !(r instanceof Room)), room];
    this.lights = lights;
    // a fachada abre-se na porta (loja) ou nos arcos (estação)
    shared.cutCenter.value.set(room.cx, room.floorY, room.cz);
    shared.cutAxis.value.set(room.nx, room.nz);
    shared.cutSize.value.set(mode === 2 ? room.halfW + 0.5 : room.doorHalf, 0.9, mode === 2 ? 5.4 : 2.78);
    shared.cutMode.value = mode;
    // o terreno e as vias não se desenham dentro da sala (o prédio pode estar encostado à encosta)
    shared.roomCenter.value.set(room.cx, room.floorY, room.cz);
    shared.roomAxis.value.set(room.nx, room.nz);
    shared.roomSize.value.set(room.halfW, room.depth, room.height);
    shared.roomOn.value = 1;
  }

  close(): void {
    if (this.group) {
      this.scene.remove(this.group);
      this.group.traverse(o => (o as THREE.Mesh).geometry?.dispose());
      this.group = null;
    }
    this.active = null;
    this.ground.rooms = this.ground.rooms.filter(r => !(r instanceof Room));
    this.lights = [];
    shared.cutMode.value = 0;
    shared.roomOn.value = 0;
  }
}
