/**
 * Os ajudantes no mundo: cada unidade comprada é desenhada onde a simulação (game/helpers.js) diz.
 * Cada tipo tem animação própria: pessoas andam e cavam com a pá, robôs cavam com o braço,
 * drones inclinam na direção do voo, veículos giram rodas e esteiras. Todos aceleram, freiam e
 * fazem curvas suaves.
 */
import { FLEET } from '../config/catalog.js';
import { state } from '../game/state.js';
import { surfaceAt } from '../world/snowField.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import { merge, B, SP, CY, CO, RB, vcMat, mesh, VM } from './materials.js';
import { buildVeh, animateVehicle } from './vehicleModels.js';
import { orbital, engenho, solart } from './base.js';
import { spray } from './particles.js';
import { addOutline } from './toon.js';
import { crew, syncCrew, clearCrew, updateCrew, MODE } from '../game/helpers.js';
import { hPace, hSpeed } from '../game/economy.js';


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
  // caçamba nas costas, onde vai a neve cavada
  top.add(new THREE.Mesh(merge([[RB(0.62, 0.32, 0.42, 0.06), 0x5f6b80, 0, 0.3, -0.58], [RB(0.66, 0.06, 0.46, 0.03), 0xffc93c, 0, 0.47, -0.58]]), vcMat));
  g.userData.rig = { top, arm };
  // montado olhando para +z (braço na frente); no jogo a frente é -z: vira o conteúdo
  const inner = new THREE.Group();
  inner.add(...g.children);
  inner.rotation.y = Math.PI;
  g.add(inner);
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

/* ---------- as unidades no mundo (a simulação fica em game/helpers.js) ---------- */
export { crew as units };
const drawn = new Map(); // unidade → { g, walk, dig, load, dumped }
const snowLoad = new THREE.MeshLambertMaterial({ color: 0xf4f8ff });
const sackMat = new THREE.MeshLambertMaterial({ color: 0xb88a55 });
function unitMesh(t, k) {
  if (t === 0) return addOutline(person(COATS[k % 4]));
  if (t === 1) return addOutline(robot());
  if (t === 3) return addOutline(drone(), 0.2);
  // tratores autônomos, dragas e comboio usam os modelos dos veículos (com rodas/esteiras animadas)
  const o = buildVeh(t === 2 ? 'trator' : t === 4 ? 'draga' : 'fresadora');
  addOutline(o.g, t === 4 ? 1.2 : 0.4);
  o.g.scale.setScalar(t === 4 ? 0.35 : 0.9);
  o.g.userData.veh = o;
  return o.g;
}
/** A carga visível: saco nas costas do vizinho, monte de neve no robô e no drone (veículos: a caçamba). */
function loadMesh(t, g) {
  if (t === 0) {
    const s = new THREE.Group(),
      sack = new THREE.Mesh(SP(0.36, 12, 9), sackMat),
      top = new THREE.Mesh(SP(0.3, 12, 7), snowLoad);
    sack.scale.set(1, 1.15, 0.8);
    top.position.y = 0.3;
    top.scale.set(1, 0.45, 0.85);
    s.add(sack, top);
    s.position.set(0, 1.3, -0.45);
    g.children[0].add(s); // (dentro do grupo que vira o boneco de frente)
    return s;
  }
  const m = new THREE.Mesh(SP(t === 3 ? 0.42 : 0.3, 12, 8), snowLoad);
  if (t === 1) {
    m.position.set(0, 0.5, -0.58); // na caçamba das costas
    g.userData.rig.top.add(m);
  } else if (t === 3) {
    m.position.set(0, -0.5, 0);
    g.userData.rig.tilt.add(m);
  } else return null;
  return m;
}
function draw(u) {
  const k = crew.filter(o => o.t === u.t).indexOf(u),
    g = unitMesh(u.t, Math.max(0, k));
  g.traverse(o => {
    o.castShadow = true;
  });
  scene.add(g);
  return { g, walk: 0, dig: 0, load: loadMesh(u.t, g), dumped: false };
}
export function syncFleet(fromDoor) {
  syncCrew(fromDoor);
  orbital.visible = state.help[6] > 0;
  engenho.visible = state.help[7] > 0;
  solart.visible = state.help[8] > 0;
}
export function clearFleet() {
  clearCrew();
  for (const r of drawn.values()) scene.remove(r.g);
  drawn.clear();
}
export function updateFleet(dt, now, camW) {
  const t = now / 1000;
  updateCrew(dt);
  for (const [u, r] of drawn)
    if (!crew.includes(u)) {
      scene.remove(r.g);
      drawn.delete(u);
    }
  for (const u of crew) {
    let r = drawn.get(u);
    if (!r) drawn.set(u, (r = draw(u)));
    const F = FLEET[u.t],
      working = u.mode === MODE.DIG,
      fill = Math.min(1, u.bag / F.bag),
      g = r.g;
    r.walk += u.v * dt;
    r.dig += ((working ? 1 : 0) - r.dig) * Math.min(1, dt * 3);
    if (working && Math.random() < dt * 4 && Math.hypot(u.x - camW.x, u.z - camW.z) < 350)
      spray(u.x - Math.sin(u.yaw) * F.r * 0.7, surfaceAt(u.x, u.z), u.z - Math.cos(u.yaw) * F.r * 0.7, 1, u.t >= 4 ? 2 : 0.6);
    if (r.load) {
      const s = fill > 0.02 ? 0.25 + 0.75 * Math.sqrt(fill) : 0.001;
      r.load.scale.x += (s - r.load.scale.x) * Math.min(1, dt * 6);
      r.load.scale.z = r.load.scale.x;
      if (u.t !== 0) r.load.scale.y = r.load.scale.x * 0.6;
      else r.load.scale.y = r.load.scale.x;
    }
    g.rotation.y = u.yaw;
    const y = surfaceAt(u.x, u.z),
      rig = g.userData.rig;
    if (u.t === 0) {
      // passo: pernas e braço esquerdo balançam; cavando, a pá vai e vem (embalo, golpe, joga)
      const sw = Math.sin(r.walk * 2.4) * Math.min(1, u.v / 1.5);
      rig.legL.rotation.x = sw * 0.7;
      rig.legR.rotation.x = -sw * 0.7;
      rig.armL.rotation.x = -sw * 0.5;
      const c = (t * 1.1 * hPace(0) + u.id.length) % 1,
        dig = c < 0.4 ? -0.3 + 1.6 * (c / 0.4) : c < 0.6 ? 1.3 : 1.3 - 2 * ((c - 0.6) / 0.4);
      rig.armR.rotation.x = sw * 0.5 * (1 - r.dig) + dig * r.dig;
      place(g, u.x, y + Math.abs(sw) * 0.06, u.z);
      g.rotation.x = r.dig * Math.max(0, Math.sin(c * Math.PI * 2)) * 0.15;
    } else if (u.t === 1) {
      const c = t * 1.6 * hPace(1);
      rig.arm.rotation.x = r.dig * (0.4 + Math.sin(c) * 0.6);
      rig.top.rotation.y = r.dig * Math.sin(c * 0.5) * 0.4;
      rig.top.position.y = 0.4 + Math.sin(t * 9) * 0.015 * (u.v > 0.2 ? 1 : 0.3);
      place(g, u.x, y, u.z);
    } else if (u.t === 3) {
      // drone: inclina para a frente ao acelerar, balança ao pairar e desce para sugar a neve
      rig.rotors.forEach((o, i) => (o.rotation.y += dt * (28 + i)));
      rig.tilt.rotation.x = -Math.min(0.35, u.v / hSpeed(3)) * 0.35 + Math.sin(t * 1.7) * 0.04;
      rig.tilt.rotation.z = Math.sin(t * 1.3) * 0.05;
      place(g, u.x, y + 5 + Math.sin(t * 2) * 0.5 - r.dig * 3, u.z);
    } else {
      const veh = g.userData.veh;
      // chegou na fábrica: a caçamba basculante levanta e despeja
      if (u.mode === MODE.DUMP && !r.dumped && veh.anim) veh.anim.dump = 1;
      r.dumped = u.mode === MODE.DUMP;
      animateVehicle(veh, dt, u.v, working, 0, t, fill);
      if (working) veh.spin.forEach(([o]) => (o.rotation.y += dt * 9));
      place(g, u.x, y, u.z);
    }
  }
}
