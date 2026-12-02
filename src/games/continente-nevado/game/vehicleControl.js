/** Entrar, sair, chamar e dirigir o veículo. */
import { t } from '../i18n.js';
import { clamp, lerp } from '../core/math.js';
import { distanceLabel } from '../core/format.js';
import { MAP_HALF } from '../config/constants.js';
import { VEHICLES } from '../config/catalog.js';
import { surfaceAt, compress, FINE, COARSE } from '../world/snowField.js';
import { state, player, ride, view } from './state.js';
import { keys } from '../input/inputState.js';
import { scene } from '../render/renderer.js';
import { place, origin } from '../render/origin.js';
import { buildVeh } from '../render/vehicleModels.js';
import { addOutline } from '../render/toon.js';
import { toast } from '../ui/toast.js';
import { vSpeed } from './economy.js';
import { confine } from '../world/level.js';

/** O modelo 3D do veículo atual (ou null). */
export const vehicle = { obj: null };
export function spawnVehicle() {
  if (vehicle.obj) scene.remove(vehicle.obj.g);
  vehicle.obj = null;
  if (state.cur < 0) return;
  vehicle.obj = buildVeh(VEHICLES[state.cur].id, { driver: true });
  addOutline(vehicle.obj.g, Math.max(0.12, VEHICLES[state.cur].len * 0.04)); // só as peças maiores
  scene.add(vehicle.obj.g);
}
export const fwdXZ = () => [-Math.sin(view.yaw), -Math.cos(view.yaw)];
export function callVehicle(i) {
  if (state.inV) exitVehicle();
  state.cur = i;
  const V = VEHICLES[i],
    [fx, fz] = fwdXZ(),
    d = V.len / 2 + 6;
  ride.x = player.x + fx * d;
  ride.z = player.z + fz * d;
  ride.yaw = view.yaw;
  ride.speed = 0;
  confine(ride, V.w * 0.45);
  ride.y = surfaceAt(ride.x, ride.z);
  spawnVehicle();
}
export const seatW = new THREE.Vector3();
export function toggleVehicle() {
  if (state.inV) {
    exitVehicle();
    return;
  }
  if (state.cur < 0) {
    toast(t('Você ainda não tem veículo. Compre um na loja (B).'), '', 'noveh');
    return;
  }
  const V = VEHICLES[state.cur],
    d = Math.hypot(player.x - ride.x, player.z - ride.z);
  if (d < V.len / 2 + V.w / 2 + 5) {
    state.inV = true;
    view.lookYaw = 0;
    view.lookPitch = -0.08;
    ride.speed = 0;
  } else toast(t('{vehicle} está a {distance}. Chame pela loja se estiver longe.', { vehicle: V.n, distance: distanceLabel(d) }), '', 'far');
}
export function exitVehicle() {
  const V = VEHICLES[state.cur],
    rx = Math.cos(ride.yaw),
    rz = -Math.sin(ride.yaw),
    o = V.w / 2 + 2;
  state.inV = false;
  player.x = ride.x + rx * o;
  player.z = ride.z + rz * o;
  player.y = Math.max(surfaceAt(player.x, player.z), seatW.y - 1.6);
  player.vy = 0;
  view.yaw = ride.yaw + view.lookYaw;
  view.pitch = view.lookPitch;
}
/** Física do veículo: aceleração, direção, subida máxima de ~35°, inclinação e rastros. ix/iz = direção pedida. */
export function driveVehicle(dt, ix, iz) {
  const V = VEHICLES[state.cur];
  {
    const fx = -Math.sin(ride.yaw),
      fz = -Math.cos(ride.yaw),
      rx = Math.cos(ride.yaw),
      rz = -Math.sin(ride.yaw);
    ride.speed = lerp(
      ride.speed,
      iz * vSpeed(state.cur) * (keys.ShiftLeft || keys.ShiftRight ? 1.4 : 1),
      Math.min(1, dt * (iz ? 0.9 : 1.6))
    );
    ride.yaw -=
      ix *
      dt *
      (V.fly ? 0.45 : 1.1) *
      clamp(Math.abs(ride.speed) / 5 + 0.25, 0, 1) *
      (ride.speed < -0.1 ? -1 : 1);
    const nx = clamp(ride.x + fx * ride.speed * dt, -MAP_HALF + 200, MAP_HALF - 200),
      nz = clamp(ride.z + fz * ride.speed * dt, -MAP_HALF + 200, MAP_HALF - 200);
    if (V.fly) {
      ride.x = nx;
      ride.z = nz;
      confine(ride, V.w * 0.3);
      if (keys.Space) ride.alt += 20 * dt;
      if (keys.KeyX) ride.alt -= 20 * dt;
      ride.alt = clamp(ride.alt, 6, 600);
      const s = surfaceAt(ride.x, ride.z);
      ride.y = lerp(ride.y, Math.max(s + ride.alt, s + 5), Math.min(1, dt * 1.5));
      ride.pitch = lerp(ride.pitch, (-ride.speed / vSpeed(state.cur)) * 0.05, dt * 2);
      ride.roll = lerp(ride.roll, ix * 0.08, dt * 2);
    } else {
      const h = V.len / 2,
        hf = surfaceAt(nx + fx * h, nz + fz * h),
        hb = surfaceAt(nx - fx * h, nz - fz * h),
        pn = Math.atan2(hf - hb, V.len);
      if ((pn > 0.62 && ride.speed > 0) || (pn < -0.62 && ride.speed < 0)) {
        ride.speed *= -0.2;
        toast(t('Íngreme demais! Escave a parede à frente para passar.'), 'warn', 'steep');
      } else {
        ride.x = nx;
        ride.z = nz;
      }
      if (confine(ride, V.w * 0.45)) ride.speed *= 0.5; // modo Níveis: o barranco segura o veículo
      const cf = surfaceAt(ride.x + fx * h, ride.z + fz * h),
        cb = surfaceAt(ride.x - fx * h, ride.z - fz * h),
        cl = surfaceAt(ride.x - (rx * V.w) / 2, ride.z - (rz * V.w) / 2),
        cr = surfaceAt(ride.x + (rx * V.w) / 2, ride.z + (rz * V.w) / 2),
        cc = surfaceAt(ride.x, ride.z);
      ride.y = Math.max(cc, (cf + cb) / 2);
      ride.pitch = lerp(ride.pitch, Math.atan2(cf - cb, V.len), Math.min(1, dt * 6));
      ride.roll = lerp(ride.roll, Math.atan2(cr - cl, V.w), Math.min(1, dt * 6));
      if (Math.abs(ride.speed) > 0.5 && V.trk) {
        const L = V.w > 10 ? COARSE : FINE;
        for (const sd of [-1, 1])
          compress(
            'trk' + sd,
            ride.x - fx * h * 0.6 + rx * sd * V.w * 0.33,
            ride.z - fz * h * 0.6 + rz * sd * V.w * 0.33,
            V.trk,
            L
          );
      }
    }
    player.x = ride.x;
    player.z = ride.z;
  }
}
/** Posiciona o modelo e calcula onde fica o assento (seatW) em coordenadas do mundo. */
export function placeVehicleModel() {
  if (vehicle.obj) {
    place(vehicle.obj.g, ride.x, ride.y, ride.z);
    vehicle.obj.g.rotation.set(ride.pitch, ride.yaw, ride.roll, 'YXZ');
    vehicle.obj.g.updateMatrixWorld();
    const sv = VEHICLES[state.cur].seat;
    seatW.set(sv[0], sv[1], sv[2]).applyMatrix4(vehicle.obj.g.matrixWorld);
    seatW.x += origin.x;
    seatW.z += origin.z;
  }
}
