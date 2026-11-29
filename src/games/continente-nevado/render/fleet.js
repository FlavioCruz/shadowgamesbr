/** A frota visível: unidades saem do hangar e trabalham ao redor da base (efeito visual). */
import { HANGAR_POS } from '../config/constants.js';
import { state } from '../game/state.js';
import { surfaceAt } from '../world/snowField.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import { merge, B, SP, CY, RB, vcMat } from './materials.js';
import { buildVeh } from './vehicleModels.js';
import { orbital, engenho, solart } from './base.js';
import { spray } from './particles.js';

const personG = c =>
  merge([
    [B(0.22, 0.75, 0.24), 0x2a3f75, -0.13, 0.45, 0],
    [B(0.22, 0.75, 0.24), 0x2a3f75, 0.13, 0.45, 0],
    [B(0.26, 0.16, 0.34), 0x3a2a1e, -0.13, 0.08, 0.04],
    [B(0.26, 0.16, 0.34), 0x3a2a1e, 0.13, 0.08, 0.04],
    [CY(0.28, 0.33, 0.85, 12), c, 0, 1.22, 0],
    [CY(0.08, 0.08, 0.65, 8), c, -0.36, 1.2, 0, 0, 0, 0.3],
    [CY(0.08, 0.08, 0.65, 8), c, 0.36, 1.2, 0.1, -0.6, 0, -0.2],
    [SP(0.09, 8, 6), 0x2f5fb3, -0.46, 0.92, 0],
    [SP(0.09, 8, 6), 0x2f5fb3, 0.42, 1.05, 0.35],
    [new THREE.TorusGeometry(0.2, 0.07, 6, 14), 0xffc93c, 0, 1.62, 0, Math.PI / 2, 0, 0],
    [SP(0.22, 12, 10), 0xf2c9a0, 0, 1.85, 0],
    [SP(0.235, 12, 8), 0xe5483d, 0, 1.95, 0, 0, 0, 0, 1, 0.55, 1],
    [SP(0.08, 8, 6), 0xffffff, 0, 2.13, 0],
    [SP(0.025, 5, 4), 0x111111, -0.07, 1.88, 0.2],
    [SP(0.025, 5, 4), 0x111111, 0.07, 1.88, 0.2],
    [CY(0.03, 0.03, 1.3, 5), 0x8a5a32, 0.38, 1.1, 0.45, 0.55, 0, 0],
    [B(0.34, 0.04, 0.38), 0x8d97a8, 0.38, 0.52, 0.85, 0.55, 0, 0]
  ]);
const robotG = merge([
  [B(0.9, 0.35, 1.1), 0x2a2d33, -0.35, 0.2, 0],
  [B(0.9, 0.35, 1.1), 0x2a2d33, 0.35, 0.2, 0],
  [B(0.8, 0.75, 0.7), 0x8d97a8, 0, 0.85, 0],
  [B(0.82, 0.12, 0.72), 0xffc93c, 0, 0.55, 0],
  [B(0.55, 0.45, 0.5), 0xb0b8c4, 0, 1.5, 0],
  [B(0.4, 0.1, 0.05), 0x7df9ff, 0, 1.53, 0.26],
  [CY(0.02, 0.02, 0.4, 4), 0x1e1f24, 0, 1.95, 0],
  [SP(0.07, 6, 4), 0xe5483d, 0, 2.17, 0],
  [CY(0.06, 0.06, 0.7, 8), 0x5f6b80, 0.5, 1, 0.3, 1.1, 0, 0],
  [B(0.5, 0.06, 0.55), 0x5f6b80, 0.5, 0.55, 0.75, 0.3, 0, 0]
]);
const droneG = merge([
  [RB(0.8, 0.25, 0.8, 0.1), 0x2f5fb3, 0, 0, 0],
  [B(2, 0.06, 0.08), 0x1e1f24, 0, 0.05, 0, 0, 0.785, 0],
  [B(2, 0.06, 0.08), 0x1e1f24, 0, 0.05, 0, 0, -0.785, 0],
  ...[
    [0.7, 0.7],
    [-0.7, 0.7],
    [0.7, -0.7],
    [-0.7, -0.7]
  ].flatMap(([x, z]) => [
    [CY(0.4, 0.4, 0.03, 14), 0xdde4ee, x, 0.12, z],
    [new THREE.TorusGeometry(0.45, 0.03, 4, 18), 0x1e1f24, x, 0.12, z, Math.PI / 2, 0, 0],
    [CY(0.05, 0.05, 0.12, 6), 0x1e1f24, x, 0.08, z]
  ]),
  [CY(0.3, 0.6, 0.8, 12), 0x9fd3ff, 0, -0.45, 0],
  [SP(0.06, 6, 4), 0x7dff9a, 0, 0.05, 0.42]
]);
const FT = { tgt: [150, 240, 420, 700, 950, 1300], sp: [2.5, 4, 9, 16, 7, 13] };
export const units = [];
function unitMesh(t) {
  if (t === 0)
    return new THREE.Mesh(personG([0xe5483d, 0x3f9b56, 0x2f5fb3, 0xf08a24][units.length % 4]), vcMat);
  if (t === 1) return new THREE.Mesh(robotG, vcMat);
  if (t === 3) return new THREE.Mesh(droneG, vcMat);
  const v = buildVeh(t === 2 ? 1 : t === 4 ? 4 : 3).g;
  v.scale.setScalar(t === 4 ? 0.35 : t === 5 ? 0.9 : 0.9);
  return v;
}
function newTarget(u) {
  for (let n = 0; n < 10; n++) {
    const a = Math.random() * Math.PI * 2,
      r = 90 + Math.random() * FT.tgt[u.t];
    u.tx = Math.cos(a) * r;
    u.tz = Math.sin(a) * r;
    if (Math.hypot(u.tx - HANGAR_POS.x, u.tz - HANGAR_POS.z) > 80) break;
  }
  u.timer = 8 + Math.random() * 10;
}
export function syncFleet(fromDoor) {
  for (let t = 0; t < 6; t++) {
    const want = Math.min(3, state.help[t]);
    let have = units.filter(u => u.t === t).length;
    while (have < want) {
      const g = unitMesh(t);
      g.traverse(o => {
        o.castShadow = true;
      });
      scene.add(g);
      const u = {
        t,
        g,
        x: HANGAR_POS.x,
        z: HANGAR_POS.z + 12,
        tx: 0,
        tz: 0,
        timer: 0,
        ph: Math.random() * 6
      };
      if (!fromDoor) {
        const a = Math.random() * 6.28,
          r = 100 + Math.random() * FT.tgt[t];
        u.x = Math.cos(a) * r;
        u.z = Math.sin(a) * r;
      }
      newTarget(u);
      units.push(u);
      have++;
    }
  }
  orbital.visible = state.help[6] > 0;
  engenho.visible = state.help[7] > 0;
  solart.visible = state.help[8] > 0;
}
export function clearFleet() {
  units.forEach(u => scene.remove(u.g));
  units.length = 0;
}
export function updateFleet(dt, now, camW) {
  for (const u of units) {
    const dx = u.tx - u.x,
      dz = u.tz - u.z,
      d = Math.hypot(dx, dz),
      sp = FT.sp[u.t];
    u.timer -= dt;
    if (d > 1) {
      u.x += (dx / d) * Math.min(d, sp * dt);
      u.z += (dz / d) * Math.min(d, sp * dt);
      u.g.rotation.y = Math.atan2(-dx, -dz);
    } else if (Math.random() < dt * 4 && Math.hypot(u.x - camW.x, u.z - camW.z) < 350)
      spray(
        u.x + Math.sin(u.g.rotation.y) * -2,
        surfaceAt(u.x, u.z),
        u.z + Math.cos(u.g.rotation.y) * -2,
        1,
        u.t >= 4 ? 2 : 0.6
      );
    if (u.timer <= 0 && d <= 1) newTarget(u);
    const y = surfaceAt(u.x, u.z);
    place(u.g, u.x, u.t === 3 ? y + 5 + Math.sin(now * 0.002 + u.ph) * 0.5 : y, u.z);
  }
}
