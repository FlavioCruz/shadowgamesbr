/**
 * A frota visível: unidades saem do hangar e trabalham ao redor da base (efeito visual).
 * Cada tipo tem animação própria: pessoas andam e cavam com a pá, robôs cavam com o braço,
 * drones inclinam na direção do voo, veículos giram rodas e esteiras. Todos aceleram, freiam e
 * fazem curvas suaves.
 */
import { HANGAR_POS } from '../config/constants.js';
import { state } from '../game/state.js';
import { surfaceAt } from '../world/snowField.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import { merge, B, SP, CY, CO, RB, vcMat, mesh, VM } from './materials.js';
import { buildVeh, animateVehicle } from './vehicleModels.js';
import { orbital, engenho, solart } from './base.js';
import { spray } from './particles.js';
import { lvl } from '../world/level.js';

/** Ponto ao acaso no campo do nível (modo Níveis). */
const fieldPoint = () => [lvl.x0 + (0.1 + 0.8 * Math.random()) * lvl.W, lvl.z0 + (0.1 + 0.8 * Math.random()) * lvl.L];

/* ---------- pessoa: boneco fofo de cabeça grande e olhos de desenho, gorro com pompom, cachecol ---------- */
const COATS = [0xe5483d, 0x3f9b56, 0x2f5fb3, 0xf08a24];
const HATS = { 0xe5483d: 0x2f5fb3, 0x3f9b56: 0xe5483d, 0x2f5fb3: 0xf2c230, 0xf08a24: 0x3f9b56 };
export function person(coat) {
  const g = new THREE.Group(),
    hat = HATS[coat] ?? 0xe5483d,
    skin = 0xf6cfa4;
  g.add(
    new THREE.Mesh(
      merge([
        // corpo arredondado (casaco), barra e cinto
        [CY(0.3, 0.36, 0.62, 16), coat, 0, 1.12, 0],
        [SP(0.31, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), coat, 0, 1.42, 0, 0, 0, 0, 1, 0.45, 1],
        [CY(0.37, 0.37, 0.07, 16), 0x3a2a1e, 0, 0.96, 0],
        [B(0.12, 0.1, 0.05), 0xffd166, 0, 0.96, 0.36],
        [B(0.04, 0.4, 0.03), 0x13203b, 0, 1.2, 0.33],
        // cachecol com a ponta caída
        [new THREE.TorusGeometry(0.22, 0.08, 8, 16), 0xffc93c, 0, 1.5, 0, Math.PI / 2, 0, 0],
        [B(0.13, 0.36, 0.06), 0xffc93c, 0.13, 1.33, 0.25, 0.2, 0, 0.15],
        // cabeça grande
        [SP(0.4, 18, 14), skin, 0, 1.98, 0],
        [SP(0.09, 10, 8), 0xf2a38a, -0.22, 1.88, 0.3, 0, 0, 0, 1, 0.7, 0.5],
        [SP(0.09, 10, 8), 0xf2a38a, 0.22, 1.88, 0.3, 0, 0, 0, 1, 0.7, 0.5],
        // olhos de desenho: brancos grandes com pupila
        [SP(0.12, 12, 10), 0xffffff, -0.13, 2.04, 0.32, 0, 0, 0, 1, 1.15, 0.6],
        [SP(0.12, 12, 10), 0xffffff, 0.13, 2.04, 0.32, 0, 0, 0, 1, 1.15, 0.6],
        [SP(0.055, 8, 6), 0x111111, -0.12, 2.03, 0.39],
        [SP(0.055, 8, 6), 0x111111, 0.12, 2.03, 0.39],
        [SP(0.045, 8, 6), 0x5a2a20, 0, 1.86, 0.38, 0, 0, 0, 1, 0.8, 0.5],
        // gorro com borda e pompom
        [new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 2.06, -0.02, -0.12, 0, 0, 1, 0.95, 1],
        [new THREE.TorusGeometry(0.39, 0.07, 8, 20), 0xf4f6fa, 0, 2.1, -0.01, Math.PI / 2 - 0.12, 0, 0],
        [SP(0.12, 10, 8), 0xf4f6fa, 0, 2.5, -0.08]
      ]),
      vcMat
    )
  );
  const limb = (x, y, parts) => {
    const p = new THREE.Group();
    p.position.set(x, y, 0);
    p.add(new THREE.Mesh(merge(parts), vcMat));
    g.add(p);
    return p;
  };
  const legPart = [[RB(0.2, 0.62, 0.22, 0.08), 0x2a3f75, 0, -0.32, 0], [RB(0.26, 0.18, 0.36, 0.08), 0x3a2a1e, 0, -0.66, 0.05]];
  const legL = limb(-0.14, 0.78, legPart),
    legR = limb(0.14, 0.78, legPart);
  const armPart = [[CY(0.09, 0.08, 0.56, 8), coat, 0, -0.27, 0], [SP(0.11, 10, 8), 0x2f5fb3, 0, -0.58, 0]];
  const armL = limb(-0.4, 1.42, armPart);
  const armR = limb(0.4, 1.42, [
    ...armPart,
    // pá na mão direita
    [CY(0.03, 0.03, 1.3, 6), 0x8a5a32, 0, -0.7, 0.35, 1.1, 0, 0],
    [RB(0.34, 0.05, 0.38, 0.02), 0x8d97a8, 0, -0.98, 0.95, 1.1, 0, 0]
  ]);
  g.userData.rig = { legL, legR, armL, armR };
  // o boneco é montado olhando para +z; no jogo a frente é -z (como a câmera): vira o conteúdo
  const inner = new THREE.Group();
  inner.add(...g.children);
  inner.rotation.y = Math.PI;
  g.add(inner);
  return g;
}

/* ---------- robô de esteira com braço escavador ---------- */
function robot() {
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(
      merge([
        [RB(0.45, 0.35, 1.15, 0.12), 0x2a2d33, -0.36, 0.2, 0],
        [RB(0.45, 0.35, 1.15, 0.12), 0x2a2d33, 0.36, 0.2, 0],
        ...[-0.4, 0, 0.4].flatMap(z => [[CY(0.13, 0.13, 0.95, 10), 0x8d97a8, 0, 0.18, z, 0, 0, Math.PI / 2]])
      ]),
      vcMat
    )
  );
  const top = new THREE.Group();
  top.position.y = 0.4;
  g.add(top);
  top.add(
    new THREE.Mesh(
      merge([
        [RB(0.8, 0.75, 0.7, 0.15), 0x8d97a8, 0, 0.45, 0],
        [RB(0.82, 0.12, 0.72, 0.05), 0xffc93c, 0, 0.15, 0],
        [RB(0.55, 0.45, 0.5, 0.15), 0xb0b8c4, 0, 1.1, 0],
        [RB(0.42, 0.12, 0.06, 0.03), 0x7df9ff, 0, 1.13, 0.26],
        [CY(0.02, 0.02, 0.4, 4), 0x1e1f24, 0, 1.55, 0],
        [SP(0.07, 8, 6), 0xe5483d, 0, 1.77, 0]
      ]),
      vcMat
    )
  );
  const arm = new THREE.Group();
  arm.position.set(0.48, 0.6, 0.2);
  arm.add(new THREE.Mesh(merge([[CY(0.06, 0.06, 0.75, 8), 0x5f6b80, 0, 0, 0.35, Math.PI / 2, 0, 0], [RB(0.5, 0.08, 0.5, 0.03), 0x5f6b80, 0, -0.1, 0.8]]), vcMat));
  top.add(arm);
  g.userData.rig = { top, arm };
  return g;
}

/* ---------- drone com quatro hélices que giram ---------- */
function drone() {
  const g = new THREE.Group(),
    tilt = new THREE.Group();
  g.add(tilt);
  tilt.add(
    new THREE.Mesh(
      merge([
        [RB(0.8, 0.25, 0.8, 0.12), 0x2f5fb3, 0, 0, 0],
        [B(2, 0.06, 0.08), 0x1e1f24, 0, 0.05, 0, 0, 0.785, 0],
        [B(2, 0.06, 0.08), 0x1e1f24, 0, 0.05, 0, 0, -0.785, 0],
        [CY(0.3, 0.6, 0.8, 14), 0x9fd3ff, 0, -0.45, 0],
        [SP(0.06, 6, 4), 0x7dff9a, 0, 0.05, 0.42]
      ]),
      vcMat
    )
  );
  const rotors = [];
  for (const [x, z] of [[0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
    tilt.add(mesh(new THREE.TorusGeometry(0.45, 0.03, 4, 20), VM.dark, x, 0.12, z, false).rotateX(Math.PI / 2));
    const r = new THREE.Group();
    r.position.set(x, 0.14, z);
    r.add(mesh(B(0.85, 0.02, 0.08), VM.white, 0, 0, 0, false), mesh(B(0.08, 0.02, 0.85), VM.white, 0, 0, 0, false));
    tilt.add(r);
    rotors.push(r);
  }
  g.userData.rig = { tilt, rotors };
  return g;
}

const FT = { tgt: [150, 240, 420, 700, 950, 1300], sp: [2.5, 4, 9, 16, 7, 13], acc: [3, 3, 4, 10, 2, 3] };
export const units = [];
function unitMesh(t) {
  if (t === 0) return person(COATS[units.length % 4]);
  if (t === 1) return robot();
  if (t === 3) return drone();
  // tratores autônomos, dragas e comboio usam os modelos dos veículos (com rodas/esteiras animadas)
  const o = buildVeh(t === 2 ? 'trator' : t === 4 ? 'draga' : 'fresadora');
  o.g.scale.setScalar(t === 4 ? 0.35 : 0.9);
  o.g.userData.veh = o;
  return o.g;
}
function newTarget(u) {
  for (let n = 0; n < 10; n++) {
    const a = Math.random() * Math.PI * 2,
      r = 90 + Math.random() * FT.tgt[u.t];
    u.tx = Math.cos(a) * r;
    u.tz = Math.sin(a) * r;
    if (lvl.on) [u.tx, u.tz] = fieldPoint(); // modo Níveis: trabalham no campo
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
      const u = { t, g, x: HANGAR_POS.x, z: HANGAR_POS.z + 12, tx: 0, tz: 0, timer: 0, ph: Math.random() * 6, v: 0, yaw: 0, walk: 0, dig: 0 };
      if (!fromDoor) {
        const a = Math.random() * 6.28,
          r = 100 + Math.random() * FT.tgt[t];
        u.x = Math.cos(a) * r;
        u.z = Math.sin(a) * r;
        if (lvl.on) [u.x, u.z] = fieldPoint();
      }
      newTarget(u);
      u.yaw = Math.atan2(-(u.tx - u.x), -(u.tz - u.z));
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
  const t = now / 1000;
  for (const u of units) {
    const dx = u.tx - u.x,
      dz = u.tz - u.z,
      d = Math.hypot(dx, dz),
      sp = FT.sp[u.t];
    u.timer -= dt;
    // acelera até a velocidade de cruzeiro e freia ao chegar (sem trancos)
    const want = d > 1 ? Math.min(sp, d * 0.8) : 0;
    u.v += Math.sign(want - u.v) * Math.min(Math.abs(want - u.v), FT.acc[u.t] * dt);
    if (d > 0.05 && u.v > 0) {
      const step = Math.min(d, u.v * dt);
      u.x += (dx / d) * step;
      u.z += (dz / d) * step;
      // curva suave até a direção do alvo
      let dy = Math.atan2(-dx, -dz) - u.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      u.yaw += dy * Math.min(1, dt * 3);
      u.walk += step;
    }
    const working = d <= 1;
    u.dig += ((working ? 1 : 0) - u.dig) * Math.min(1, dt * 3);
    if (working && Math.random() < dt * 4 && Math.hypot(u.x - camW.x, u.z - camW.z) < 350)
      spray(u.x - Math.sin(u.yaw) * 2, surfaceAt(u.x, u.z), u.z - Math.cos(u.yaw) * 2, 1, u.t >= 4 ? 2 : 0.6);
    if (u.timer <= 0 && working) newTarget(u);
    u.g.rotation.y = u.yaw;
    const y = surfaceAt(u.x, u.z),
      rig = u.g.userData.rig;
    if (u.t === 0) {
      // passo: pernas e braço esquerdo balançam; ao chegar, cava com a pá (embalo, golpe, joga)
      const sw = Math.sin(u.walk * 2.4) * Math.min(1, u.v / 1.5);
      rig.legL.rotation.x = sw * 0.7;
      rig.legR.rotation.x = -sw * 0.7;
      rig.armL.rotation.x = -sw * 0.5;
      const c = (t * 1.1 + u.ph) % 1,
        dig = c < 0.4 ? -0.3 + 1.6 * (c / 0.4) : c < 0.6 ? 1.3 : 1.3 - 2 * ((c - 0.6) / 0.4);
      rig.armR.rotation.x = sw * 0.5 * (1 - u.dig) + dig * u.dig;
      place(u.g, u.x, y + Math.abs(sw) * 0.06, u.z);
      u.g.rotation.x = u.dig * Math.max(0, Math.sin(c * Math.PI * 2)) * 0.15;
    } else if (u.t === 1) {
      const c = t * 1.6 + u.ph;
      rig.arm.rotation.x = u.dig * (0.4 + Math.sin(c) * 0.6);
      rig.top.rotation.y = u.dig * Math.sin(c * 0.5) * 0.4;
      rig.top.position.y = 0.4 + Math.sin(t * 9 + u.ph) * 0.015 * (u.v > 0.2 ? 1 : 0.3);
      place(u.g, u.x, y, u.z);
    } else if (u.t === 3) {
      // drone: inclina para a frente ao acelerar, balança ao pairar; hélices sempre girando
      rig.rotors.forEach((r, i) => (r.rotation.y += dt * (28 + i)));
      rig.tilt.rotation.x = -Math.min(0.35, u.v / FT.sp[3]) * 0.35 + Math.sin(t * 1.7 + u.ph) * 0.04;
      rig.tilt.rotation.z = Math.sin(t * 1.3 + u.ph) * 0.05;
      place(u.g, u.x, y + 5 + Math.sin(t * 2 + u.ph) * 0.5 - u.dig * 1.5, u.z);
    } else {
      animateVehicle(u.g.userData.veh, dt, u.v, working, 0, t);
      if (working) u.g.userData.veh.spin.forEach(([o]) => (o.rotation.y += dt * 9));
      place(u.g, u.x, y, u.z);
    }
  }
}
