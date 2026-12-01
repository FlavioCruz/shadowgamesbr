/** Postos de coleta construídos pelo jogador e a lista de lugares onde se pode descarregar. */
import { FACTORY_POS } from '../config/constants.js';
import { state } from '../game/state.js';
import { surfaceAt } from '../world/snowField.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import { mat, mesh, B, SP, CY, CO, RB, VM, winMat, bulbMat, beaconB } from './materials.js';
import { beacon, archGeo, archFrame } from './base.js';
import { addOutline } from './toon.js';

/** Torre de coleta: corpo cilíndrico com faixas, cúpula, funil, porta em arco, plataforma e escada. */
function postoModel() {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true, parent = g) => {
    const o = mesh(geo, m, x, y, z, cast);
    o.rotation.set(rx, ry, rz);
    parent.add(o);
    return o;
  };
  add(CY(3.3, 3.5, 0.6, 28), VM.dark, 0, 0.3, 0);
  add(CY(2.6, 2.8, 4.6, 28), VM.red, 0, 2.9, 0);
  for (const y of [1.2, 4.4]) add(new THREE.TorusGeometry(2.75 - (y - 1) * 0.04, 0.14, 6, 28), VM.white, 0, y, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(2.6, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), VM.white, 0, 5.2, 0).scale.y = 0.55;
  add(new THREE.TorusGeometry(2.6, 0.12, 6, 28), VM.red2, 0, 5.2, 0, Math.PI / 2);
  // funil no alto, com aro
  add(CY(0.7, 0.7, 1.2, 16), VM.steel, 0, 6.3, 0);
  add(new THREE.CylinderGeometry(2.2, 0.75, 2.2, 24, 1, true), new THREE.MeshLambertMaterial({ color: 0xd9e8ff, side: THREE.DoubleSide }), 0, 7.9, 0);
  add(new THREE.TorusGeometry(2.2, 0.12, 6, 28), VM.steel, 0, 9, 0, Math.PI / 2);
  // porta em arco e janela redonda
  // porta à frente da parede curva (a parede cilíndrica chega a z≈2,75 nessa altura)
  add(archGeo(1.6, 2.6, 0.3), VM.dark, 0, 0.6, 2.9);
  archFrame(g, 1.8, 2.75, 0, 0.6, 3.02, VM.white, 0.14);
  add(new THREE.TorusGeometry(0.45, 0.08, 8, 18), VM.white, 0, 4, 2.68);
  add(new THREE.CircleGeometry(0.42, 18), winMat, 0, 4, 2.64, 0, 0, 0, false);
  // plataforma com corrimão curvo e escada
  add(new THREE.TorusGeometry(2.9, 0.08, 6, 32, Math.PI * 1.4), VM.yel, 0, 5.75, 0, Math.PI / 2, 0, 0.6);
  for (let k = 0; k < 8; k++) {
    const a = 0.6 + (k / 7) * Math.PI * 1.4;
    add(CY(0.05, 0.05, 0.6, 6), VM.yel, Math.cos(a) * 2.9, 5.45, Math.sin(a) * 2.9);
  }
  add(CY(0.04, 0.04, 5.4, 6), VM.dark, -2.65, 2.7, 0.6);
  add(CY(0.04, 0.04, 5.4, 6), VM.dark, -2.65, 2.7, 1.1);
  for (let y = 0.4; y < 5.4; y += 0.35) add(CY(0.025, 0.025, 0.5, 6), VM.dark, -2.65, y, 0.85, Math.PI / 2);
  // lâmpadas de parede
  for (const s of [-1, 1]) {
    add(CY(0.04, 0.04, 0.5, 6), VM.dark, s * 1.3, 3.5, 2.78, Math.PI / 2);
    add(SP(0.18, 10, 8), bulbMat, s * 1.3, 3.4, 3.05, 0, 0, 0, false);
  }
  return g;
}

const postoObjs = [];
export function buildPostos() {
  postoObjs.forEach(o => scene.remove(o.g));
  postoObjs.length = 0;
  state.postos.forEach(p => {
    const g = addOutline(postoModel(), 0.3);
    const b = beacon(beaconB, 22);
    b.position.x = 4.2;
    g.add(b);
    scene.add(g);
    postoObjs.push({ g, b: b.userData.b, p, t: Math.random() * 6 });
  });
}

export const stations = () => [
  { x: FACTORY_POS.x, z: FACTORY_POS.z, r: FACTORY_POS.r, fac: 1 },
  ...state.postos.map(p => ({ x: p.x, z: p.z, r: 12 }))
];
export function updatePostos(camW, dt = 0) {
  postoObjs.forEach(o => {
    if (o.p.y == null) o.p.y = surfaceAt(o.p.x, o.p.z);
    place(o.g, o.p.x, o.p.y, o.p.z);
    o.t += dt;
    // o farol pulsa de leve e cresce com a distância para continuar visível
    o.b.scale.setScalar(Math.max(1, Math.hypot(camW.x - o.p.x, camW.z - o.p.z) / 120) * (1 + Math.sin(o.t * 2.5) * 0.08));
  });
}
