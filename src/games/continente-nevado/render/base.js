/**
 * A base inicial: fábrica de bonecos, hangar da frota, árvore de Natal, postes, bandeiras,
 * cerca, estátuas de bonecos e as grandes estruturas da frota (estação orbital, engenho e sol).
 */
import { t } from '../i18n.js';
import { clamp } from '../core/math.js';
import { FACTORY_POS, HANGAR_POS } from '../config/constants.js';
import { state } from '../game/state.js';
import { BASE_HEIGHT } from '../world/terrain.js';
import { weather } from '../game/weather.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import {
  mat,
  mesh,
  B,
  SP,
  CY,
  CO,
  RB,
  merge,
  T,
  TX,
  VM,
  vcMat,
  winMat,
  bulbMat,
  ornR,
  ornG,
  ornB,
  beaconY,
  beaconB,
  glow
} from './materials.js';
import { pine, fenceSeg, PINE_TIERS } from './decor.js';
import { snowman } from './snowman.js';
import { addOutline } from './toon.js';

export function signTex(txt, bg = '#13203b') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1024, 160);
  x.fillStyle = '#fff';
  x.font = '700 84px Fredoka, Nunito, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(txt, 512, 86, 980); // texto comprido (outro idioma) encolhe para caber
  return new THREE.CanvasTexture(c);
}
const signM = (t, w, bg) =>
  new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.156), new THREE.MeshBasicMaterial({ map: signTex(t, bg) }));
export const base = new THREE.Group();
scene.add(base);
export function beacon(m, h) {
  const g = new THREE.Group();
  g.add(mesh(CY(0.3, 0.4, h, 8), mat.steel, 0, h / 2, 0));
  const b = new THREE.Mesh(SP(1.2, 12, 8), m);
  b.position.y = h + 1;
  g.add(b);
  g.userData.b = b;
  return g;
}
/* ---------- peças curvas reutilizáveis ---------- */
/** Contorno de arco (retângulo com topo em semicírculo), largura w, altura total h. */
function archShape(w, h) {
  const r = w / 2,
    sh = new THREE.Shape();
  sh.moveTo(-r, 0);
  sh.lineTo(r, 0);
  sh.lineTo(r, h - r);
  sh.absarc(0, h - r, r, 0, Math.PI, false);
  sh.lineTo(-r, 0);
  return sh;
}
export const archGeo = (w, h, d) => {
  const g = new THREE.ExtrudeGeometry(archShape(w, h), { depth: d, bevelEnabled: false, curveSegments: 16 });
  g.translate(0, 0, -d / 2);
  return g;
};
/** Moldura em arco (pilares + meia-volta) em volta de uma porta ou janela. */
export function archFrame(parent, w, h, x, y, z, m, t = 0.18) {
  const r = w / 2;
  for (const s of [-1, 1]) parent.add(mesh(B(t, h - r, t), m, x + s * r, y + (h - r) / 2, z));
  parent.add(mesh(new THREE.TorusGeometry(r, t / 2, 6, 20, Math.PI), m, x, y + h - r, z));
}
/** Grupo achatado em y (abóbadas e cúpulas mais baixas que um semicírculo). */
function squash(parent, k) {
  const g = new THREE.Group();
  g.scale.y = k;
  parent.add(g);
  return g;
}

/* ---------- fábrica ---------- */
const fac = new THREE.Group();
fac.position.set(FACTORY_POS.x, 0, FACTORY_POS.z);
base.add(fac);
const brickM = new THREE.MeshLambertMaterial({ color: 0xffffff, map: T(TX.brick, 6, 3) });
const brickDS = brickM.clone();
brickDS.side = THREE.DoubleSide;
const roofM = new THREE.MeshLambertMaterial({ color: 0xc23a30, map: T(TX.corr, 14, 1), side: THREE.DoubleSide });
const canopyM = new THREE.MeshLambertMaterial({ color: 0xb8352c, side: THREE.DoubleSide });
{
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, cast = true, parent = fac) => {
    const o = mesh(geo, m, x, y, z, cast);
    o.rotation.set(rx, ry, rz);
    parent.add(o);
    return o;
  };
  // base e paredes de tijolo, com frisos brancos
  add(RB(25.4, 1, 17.4, 0.3), VM.dark, 0, 0.5, 0);
  add(B(24, 10, 16), brickM, 0, 6, 0);
  add(RB(24.6, 0.7, 16.6, 0.25), VM.white, 0, 10.9, 0);
  add(RB(24.4, 0.4, 16.4, 0.15), VM.white, 0, 1.2, 0);
  // colunas arredondadas nos cantos, com capitel e bola vermelha
  for (const [x, z] of [[-12, -8], [12, -8], [-12, 8], [12, 8]]) {
    add(CY(0.85, 0.95, 10.4, 20), VM.white, x, 5.9, z);
    add(CY(1.15, 1.15, 0.5, 20), VM.white, x, 11.2, z);
    add(SP(0.7, 16, 10), VM.red, x, 11.8, z);
  }
  // telhado em abóbada (meio cilindro achatado) com nervuras e frontões semicirculares
  const vault = squash(fac, 0.42);
  vault.position.y = 11.2;
  add(new THREE.CylinderGeometry(8.6, 8.6, 24.8, 40, 1, true, 0, Math.PI), roofM, 0, 0, 0, 0, 0, Math.PI / 2, true, vault);
  for (let x = -12; x <= 12; x += 3) add(new THREE.TorusGeometry(8.65, 0.13, 6, 28, Math.PI), VM.red2, x, 0, 0, 0, Math.PI / 2, 0, true, vault);
  for (const z of [8.02, -8.02]) add(new THREE.CircleGeometry(8.6, 32, 0, Math.PI), brickDS, 0, 0, z, 0, 0, 0, true, vault);
  // janela redonda (óculo) com raios
  add(new THREE.TorusGeometry(2.1, 0.28, 10, 32), VM.white, 0, 13.5, 8.25);
  add(new THREE.CircleGeometry(2, 28), winMat, 0, 13.5, 8.12, 0, 0, 0, false);
  for (let k = 0; k < 6; k++) add(B(0.12, 3.9, 0.06), VM.white, 0, 13.5, 8.2, 0, 0, (k / 6) * Math.PI);
  // porta em arco: moldura de alerta, folhas de madeira, maçaneta, marquise curva e degraus
  add(archGeo(6, 7.2, 0.3), VM.dark, 0, 0.9, 8.1);
  add(archGeo(5.2, 6.6, 0.32), new THREE.MeshLambertMaterial({ color: 0x6b4428, map: T(TX.plank, 2, 3) }), 0, 0.9, 8.12);
  archFrame(fac, 6.4, 7.5, 0, 0.9, 8.3, VM.hazard, 0.36);
  add(SP(0.16, 10, 8), VM.chrome, 1.6, 4, 8.35);
  const canopy = squash(fac, 0.5);
  canopy.position.set(0, 9.4, 9.9);
  add(new THREE.CylinderGeometry(2.2, 2.2, 8.4, 24, 1, true, 0, Math.PI), canopyM, 0, 0, 0, 0, 0, Math.PI / 2, true, canopy);
  for (const x of [-3.9, 3.9]) add(CY(0.16, 0.2, 8.4, 12), VM.chrome, x, 5.2, 11.9);
  for (let k = 0; k < 3; k++) add(RB(8 - k * 0.8, 0.3, 1.8 - k * 0.5, 0.08), VM.gray, 0, 0.15 + k * 0.3, 9.5 - k * 0.25);
  // janelas em arco com peitoril
  for (const x of [-9.3, -5.6, 5.6, 9.3]) {
    add(archGeo(2.4, 3.6, 0.12), winMat, x, 3.2, 8.06, 0, 0, 0, false);
    archFrame(fac, 2.6, 3.75, x, 3.1, 8.14, VM.white, 0.16);
    add(RB(3, 0.22, 0.45, 0.08), VM.white, x, 3.05, 8.2);
  }
  // letreiro
  const sg = signM(t('FÁBRICA DE BONECOS'), 15);
  sg.position.set(0, 9.6, 8.24);
  fac.add(sg);
  // funil no telhado, com anéis
  add(new THREE.CylinderGeometry(5, 1.5, 5, 28, 1, true), new THREE.MeshLambertMaterial({ color: 0xd9e8ff, side: THREE.DoubleSide }), 0, 17.5, -1);
  for (const [y, r] of [[19.9, 5], [17.6, 3.3]]) add(new THREE.TorusGeometry(r, 0.16, 6, 30), VM.steel, 0, y, -1, Math.PI / 2);
  add(CY(1.6, 1.6, 3, 18), VM.steel, 0, 13.6, -1);
  // chaminé afunilada com anéis e coroa
  add(CY(1.1, 1.6, 14, 20), brickM, 8, 18, -4);
  for (const y of [13, 17, 21]) add(new THREE.TorusGeometry(1.5 - (y - 11) * 0.035, 0.14, 6, 24), VM.red, 8, y, -4, Math.PI / 2);
  add(CY(1.45, 1.2, 0.8, 20), VM.dark, 8, 25.3, -4);
  // canos laterais com cotovelos
  for (const z of [-6, 0, 6]) {
    add(CY(0.38, 0.38, 8.5, 12), VM.chrome, 12.8, 5.25, z);
    add(new THREE.TorusGeometry(0.8, 0.38, 10, 14, Math.PI / 2), VM.chrome, 12, 9.5, z);
    add(CY(0.5, 0.5, 0.3, 12), VM.dark, 12.8, 1.2, z);
  }
  // silos com cúpula, base cônica, faixas, escada e tubo curvo
  for (const sx of [-15.5, -20.5]) {
    add(CY(2.6, 2.6, 15, 28), VM.white, sx, 7.5, -2);
    add(new THREE.SphereGeometry(2.6, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), VM.white, sx, 15, -2);
    for (const y of [3, 7.5, 12]) add(new THREE.TorusGeometry(2.64, 0.18, 6, 28), VM.red, sx, y, -2, Math.PI / 2);
    add(new THREE.TorusGeometry(2.4, 0.3, 10, 18, Math.PI / 2), VM.chrome, sx + 2.4, 15.6, -2);
  }
  add(B(0.1, 13, 0.1), VM.dark, -17.9, 6.5, -2.5);
  add(B(0.1, 13, 0.1), VM.dark, -17.9, 6.5, -1.5);
  for (let y = 0.5; y < 13; y += 0.6) add(CY(0.04, 0.04, 1, 6), VM.dark, -17.9, y, -2, Math.PI / 2);
  // esteira lateral (a textura corre quando a fábrica trabalha)
  add(B(2.2, 0.35, 18), VM.dark, 10.5, 7.5, 5, -0.62, 0, 0);
  const beltM = VM.tread.clone();
  beltM.map = VM.tread.map.clone();
  beltM.map.needsUpdate = true;
  add(B(2.4, 0.15, 18), beltM, 10.5, 7.75, 5, -0.62, 0, 0);
  fac.userData.belt = beltM;
  for (const z of [11, 14]) add(CY(0.2, 0.2, 7, 8), VM.steel, 10.5, z === 11 ? 3.5 : 1.8, z);
  // exaustores no telhado (giram)
  fac.userData.fans = [];
  for (const x of [-6, 6]) {
    add(CY(1, 1.1, 1.2, 18), VM.steel, x, 15.6, -5.5);
    add(new THREE.TorusGeometry(1, 0.08, 6, 20), VM.dark, x, 16.25, -5.5, Math.PI / 2);
    const fan = new THREE.Group();
    fan.position.set(x, 16.3, -5.5);
    for (let k = 0; k < 4; k++) {
      const bl = mesh(RB(0.25, 0.06, 0.9, 0.03), VM.dark, Math.cos((k * Math.PI) / 2) * 0.45, 0, Math.sin((k * Math.PI) / 2) * 0.45);
      bl.rotation.set(0.35, -(k * Math.PI) / 2, 0);
      fan.add(bl);
    }
    fac.add(fan);
    fac.userData.fans.push(fan);
  }
}
const facHeap = mesh(SP(4.6, 16, 8), mat.snow, 0, 16.6, -1);
facHeap.scale.y = 0.02;
fac.add(facHeap);
const facGear = new THREE.Group();
facGear.position.set(-8, 7.6, 8.4);
fac.add(facGear);
facGear.add(mesh(CY(1.3, 1.3, 0.4, 24), mat.gold), mesh(CY(0.4, 0.4, 0.5, 12), VM.chrome));
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2,
    t = mesh(RB(0.5, 0.4, 0.55, 0.08), mat.gold, Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45);
  t.rotation.y = -a;
  facGear.add(t);
}
facGear.rotation.x = Math.PI / 2;
// mascote: boneco de neve gigante no telhado, com a decoração atual
const mascot = new THREE.Group();
mascot.position.set(-7.5, 11.2, 5.2);
mascot.scale.setScalar(3.4);
fac.add(mascot);
let mascotDeco = -1;
const facBeacon = beacon(beaconY, 34);
facBeacon.position.set(-11, 0, -6);
fac.add(facBeacon);
const statues = new THREE.Group();
fac.add(statues);
/* hangar da frota: galpão em arco com contrafortes, porta de enrolar, claraboia, radar e biruta */
const hang = new THREE.Group();
hang.position.set(HANGAR_POS.x, 0, HANGAR_POS.z);
base.add(hang);
{
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, cast = true, parent = hang) => {
    const o = mesh(geo, m, x, y, z, cast);
    o.rotation.set(rx, ry, rz);
    parent.add(o);
    return o;
  };
  const wallM = new THREE.MeshLambertMaterial({ color: 0x4a7bd0, map: T(TX.corr, 8, 1) });
  add(RB(20.6, 0.8, 16.6, 0.25), VM.dark, 0, 0.4, 0);
  add(B(20, 6.4, 16), wallM, 0, 3.6, 0);
  const roof = add(new THREE.CylinderGeometry(10, 10, 16, 40, 1, false, 0, Math.PI), new THREE.MeshLambertMaterial({ color: 0xeef2f7, map: T(TX.corr, 1, 16) }), 0, 6.8, 0, 0, -Math.PI / 2, Math.PI / 2);
  roof.scale.y = 1;
  for (let z = -8; z <= 8; z += 2) add(new THREE.TorusGeometry(10.05, 0.16, 6, 36, Math.PI), VM.white, 0, 6.8, z);
  // claraboia ao longo do topo
  add(RB(2.2, 0.4, 15, 0.15), VM.glass, 0, 16.8, 0);
  for (let z = -7; z <= 7; z += 1.75) add(B(2.3, 0.45, 0.12), VM.dark, 0, 16.8, z);
  // contrafortes curvos nas laterais
  for (const sd of [-1, 1])
    for (const z of [-6, -2, 2, 6]) {
      add(RB(1.2, 6.4, 0.8, 0.2), mat.blue2, sd * 10.4, 3.6, z);
      add(new THREE.TorusGeometry(1.2, 0.35, 8, 12, Math.PI / 2), VM.blue, sd * 10.1, 6.6, z, 0, 0, sd > 0 ? 0 : Math.PI / 2);
    }
  // fachada: arco grosso, porta de enrolar com ripas listradas e janelas laterais redondas
  add(new THREE.TorusGeometry(10.1, 0.5, 10, 40, Math.PI), VM.yel, 0, 6.8, 8.2);
  for (const sd of [-1, 1]) add(RB(1, 6.8, 1, 0.25), VM.yel, sd * 10.1, 3.4, 8.2);
  add(B(14, 9, 0.3), VM.dark, 0, 4.9, 8.05);
  const door = new THREE.Group();
  door.position.set(0, 0, 8.22);
  hang.add(door);
  for (let k = 0; k < 14; k++) door.add(mesh(RB(13.2, 0.58, 0.14, 0.05), k % 2 ? VM.yel : VM.steel, 0, 0.4 + k * 0.62, 0, false));
  hang.userData.door = door;
  add(CY(0.5, 0.5, 14.2, 16), VM.dark, 0, 9.5, 8.35, 0, 0, Math.PI / 2);
  for (const x of [-8.6, 8.6]) {
    add(new THREE.TorusGeometry(0.75, 0.12, 8, 20), VM.white, x, 6.3, 8.22);
    add(new THREE.CircleGeometry(0.7, 20), winMat, x, 6.3, 8.18, 0, 0, 0, false);
  }
  add(B(0.1, 1.2, 12), winMat, 10.05, 4.6, 0, 0, 0, 0, false);
  add(B(0.1, 1.2, 12), winMat, -10.05, 4.6, 0, 0, 0, 0, false);
  add(B(16, 0.08, 10), VM.dark, 0, 0.04, 13);
  for (let k = -3; k <= 3; k++) add(B(0.3, 0.09, 1.6), VM.yel, k * 2.2, 0.06, 13.5);
  const sg = signM(t('HANGAR DA FROTA'), 12, '#244a8f');
  sg.position.set(0, 11.1, 8.7);
  hang.add(sg);
  const bc = beacon(beaconB, 24);
  bc.position.set(9, 0, -6);
  hang.add(bc);
  // torre do radar com antena parabólica que gira
  add(CY(0.35, 0.5, 6, 10), VM.steel, -7, 16, -5);
  add(CY(1, 1, 0.5, 16), VM.dark, -7, 19.2, -5);
  const radar = new THREE.Group();
  radar.position.set(-7, 19.6, -5);
  hang.add(radar);
  const dish = mesh(new THREE.SphereGeometry(1.8, 20, 8, 0, Math.PI * 2, 0, 1), VM.white, 0, 0.8, -0.4);
  dish.rotation.x = -1.9;
  radar.add(dish, mesh(CY(0.06, 0.06, 1.6, 6), VM.dark, 0, 1.1, -1.2, 1.2), mesh(CY(0.15, 0.2, 0.8, 10), VM.dark, 0, 0.4, 0));
  hang.userData.radar = radar;
  // biruta (cone listrado que balança com o vento)
  add(CY(0.08, 0.1, 7, 8), VM.steel, 11.5, 3.5, 10);
  const sock = new THREE.Group();
  sock.position.set(11.5, 6.8, 10);
  hang.add(sock);
  for (let k = 0; k < 4; k++) {
    const seg = mesh(CY(0.45 - k * 0.07, 0.38 - k * 0.07, 0.55, 14, 1, true), k % 2 ? VM.white : VM.orange, 0, 0, -0.35 - k * 0.55);
    seg.rotation.x = Math.PI / 2;
    sock.add(seg);
  }
  hang.userData.sock = sock;
}
/* árvore de Natal, postes, bandeiras, placa, cerca */
const lamps = [],
  flags = [];
const xmas = new THREE.Group();
xmas.position.set(24, 0, -12);
base.add(xmas);
{
  const t = mesh(pine, vcMat);
  t.scale.setScalar(1.7);
  xmas.add(t);
  const om = [ornR, ornG, ornB];
  // enfeites pendurados na borda de cada camada (perto das pontas, onde aparecem)
  for (let i = 0; i < 34; i++) {
    const [y0, r0, hh] = PINE_TIERS[i % PINE_TIERS.length],
      f = 0.72 + 0.12 * ((i * 7) % 3),
      a = i * 2.4 + Math.floor(i / PINE_TIERS.length) * 0.9;
    const o = mesh(SP(0.28, 10, 8), om[i % 3], Math.cos(a) * r0 * f * 1.7, (y0 + hh * (1 - f) + 0.1) * 1.7, Math.sin(a) * r0 * f * 1.7, false);
    xmas.add(o);
    (xmas.userData.orn ||= []).push(o);
  }
  const top = PINE_TIERS[PINE_TIERS.length - 1],
    st = mesh(new THREE.OctahedronGeometry(0.9), ornG, 0, (top[0] + top[2]) * 1.7 + 1.1, 0, false);
  xmas.add(st);
  xmas.userData.star = st;
}
[
  [18, 18],
  [-18, 18],
  [0, 28],
  [32, 4],
  [-24, 4],
  [30, -34],
  [-18, -36],
  [40, -16]
].forEach(([x, z]) => {
  // poste com pescoço curvo e lanterna pendurada
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(-x, -z); // lanterna virada para o centro da base
  g.add(
    mesh(CY(0.35, 0.45, 0.6, 12), mat.black, 0, 0.3, 0),
    mesh(CY(0.13, 0.2, 6.2, 10), mat.black, 0, 3.4, 0),
    mesh(SP(0.18, 10, 8), mat.black, 0, 6.5, 0)
  );
  const neck = mesh(new THREE.TorusGeometry(0.8, 0.09, 8, 16, Math.PI / 2), mat.black, 0, 6.5, -0.8);
  neck.rotation.y = Math.PI / 2;
  g.add(neck);
  const lamp = new THREE.Group();
  lamp.position.set(0, 7.1, -0.8);
  lamp.add(
    mesh(CO(0.5, 0.35, 14), mat.black, 0, -0.2, 0),
    mesh(CY(0.32, 0.24, 0.6, 12), VM.glass, 0, -0.65, 0, false),
    mesh(SP(0.22, 10, 8), bulbMat, 0, -0.6, 0, false),
    mesh(CY(0.26, 0.2, 0.08, 12), mat.black, 0, -0.98, 0)
  );
  g.add(lamp);
  g.userData.lamp = lamp;
  lamps.push(lamp);
  base.add(g);
});
// bandeiras que ondulam (a malha é deformada a cada quadro em updateBase)
[
  [-16, mat.red],
  [-13, mat.yellow],
  [13, mat.blue],
  [16, mat.green]
].forEach(([x, m]) => {
  base.add(mesh(CY(0.1, 0.13, 9, 8), mat.steel, x, 4.5, -24), mesh(SP(0.2, 10, 8), mat.gold, x, 9.1, -24));
  const geo = new THREE.PlaneGeometry(2.2, 1.4, 12, 6);
  geo.translate(1.1, 0, 0);
  const fm = m.clone();
  fm.side = THREE.DoubleSide;
  const fl = mesh(geo, fm, x + 0.08, 8.2, -24);
  fl.userData.base = Float32Array.from(geo.attributes.position.array);
  flags.push(fl);
  base.add(fl);
});
{
  const s = signM(t('BASE INICIAL'), 4.4, '#e5483d');
  s.position.set(6, 2.6, 10.06);
  base.add(
    s,
    mesh(CY(0.1, 0.1, 2.6, 6), mat.wood, 4.2, 1.3, 10),
    mesh(CY(0.1, 0.1, 2.6, 6), mat.wood, 7.8, 1.3, 10)
  );
}
{
  const p = [];
  const R = 58,
    st = Math.ceil((2 * Math.PI * R) / 3);
  for (let s = 0; s < st; s++) {
    const a = (s / st) * Math.PI * 2;
    if (Math.abs(Math.sin(a * 2)) < 0.07) continue;
    p.push([fenceSeg, 0, Math.cos(a) * R, -0.05, Math.sin(a) * R, 0, -a - Math.PI / 2, 0]);
  }
  const per = fenceSeg.attributes.position.count,
    fm = merge(p.map(q => [q[0], 0xffffff, q[2], q[3], q[4], q[5], q[6], q[7]]));
  const col = fm.attributes.color.array;
  for (let i = 0; i < col.length; i += 3) {
    const red = Math.floor(i / 3 / per) % 2;
    col[i] = red ? 0.85 : 0.96;
    col[i + 1] = red ? 0.22 : 0.96;
    col[i + 2] = red ? 0.2 : 0.96;
  }
  base.add(mesh(fm, vcMat));
}
const smoke = [];
for (let i = 0; i < 18; i++) {
  const m = new THREE.Mesh(
    SP(1.4, 10, 8),
    new THREE.MeshLambertMaterial({ color: 0xf0f4fa, transparent: true, opacity: 0.6 })
  );
  fac.add(m);
  smoke.push({ m, t: (i / 18) * 5, sx: Math.random() - 0.5, sz: Math.random() - 0.5 });
}
addOutline(fac, 0.45);
addOutline(hang, 0.45);
export const colliders = [
  { x: FACTORY_POS.x, z: FACTORY_POS.z, r: 14 },
  { x: HANGAR_POS.x, z: HANGAR_POS.z, r: 12 },
  { x: 24, z: -12, r: 2.6 }
];
export const orbital = new THREE.Group();
orbital.position.set(0, 1100, -300);
base.add(orbital);
orbital.add(
  mesh(new THREE.TorusGeometry(150, 12, 10, 48), mat.white, 0, 0, 0, false),
  mesh(SP(30, 16, 12), mat.steel, 0, 0, 0, false)
);
orbital.children[0].rotation.x = Math.PI / 2;
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2,
    s = mesh(B(150, 4, 4), mat.steel, Math.cos(a) * 75, 0, Math.sin(a) * 75, false);
  s.rotation.y = -a;
  orbital.add(s);
}
{
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(18, 40, 1100, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x9fd3ff,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  beam.position.y = -550;
  orbital.add(beam);
}
export const engenho = new THREE.Group();
engenho.position.set(80, 0, -80);
base.add(engenho);
engenho.add(
  mesh(CY(5, 8, 140, 16), mat.steel, 0, 70, 0),
  mesh(SP(9, 16, 12), glow(0xff9f43, 0xffc36b), 0, 146, 0, false)
);
const engRings = [30, 70, 110].map(h => {
  const r = mesh(new THREE.TorusGeometry(14, 1.6, 8, 32), glow(0xff7a3d, 0xffb070), 0, h, 0, false);
  r.rotation.x = Math.PI / 2;
  engenho.add(r);
  return r;
});
export const solart = new THREE.Mesh(
  SP(90, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false })
);
solart.position.set(0, 2400, -1600);
base.add(solart);
{
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,230,160,.9)');
  g.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending
    })
  );
  sp.scale.set(900, 900, 1);
  solart.add(sp);
}
let statueKey = '';
function showStatues(n) {
  n = Math.min(16, Math.ceil(n));
  const key = n + ':' + state.deco;
  if (key === statueKey) return;
  statueKey = key;
  statues.clear();
  for (let i = 0; i < n; i++) {
    const s = snowman(state.deco);
    s.scale.setScalar(1.3);
    s.position.set(-10.5 + (i % 8) * 3, 0, 12 + Math.floor(i / 8) * 3.2);
    statues.add(s);
  }
}
/**
 * Anima a base. active = a fábrica está processando neve; camW = câmera no mundo.
 * O farol cresce com a distância para continuar visível no horizonte.
 */
const anim = { gear: 0, t: 0 };
export function updateBase(dt, active, camW, facRateNow) {
  place(base, 0, BASE_HEIGHT, 0);
  const t = (anim.t += dt),
    wind = 0.35 + weather.k * 0.9; // vento mais forte na nevasca
  // engrenagem, esteira e exaustores aceleram e freiam aos poucos
  anim.gear += ((active ? 1 : 0) - anim.gear) * Math.min(1, dt * 1.5);
  facGear.rotation.y += anim.gear * dt * 3;
  if (fac.userData.belt) fac.userData.belt.map.offset.y -= anim.gear * dt * 0.6;
  fac.userData.fans.forEach((fn, i) => (fn.rotation.y += dt * (2 + anim.gear * 6 + i)));
  facHeap.scale.y += (clamp(state.hop / (facRateNow * 20 + 1), 0.02, 0.6) - facHeap.scale.y) * Math.min(1, dt * 3);
  showStatues(state.auto ? (active ? 4 : 0) : state.men);
  if (mascotDeco !== state.deco) {
    mascotDeco = state.deco;
    mascot.clear();
    mascot.add(snowman(state.deco));
  }
  mascot.rotation.y = Math.sin(t * 0.4) * 0.25;
  mascot.position.y = 11.2 + Math.abs(Math.sin(t * 1.6)) * 0.12 * anim.gear;
  facBeacon.userData.b.scale.setScalar(Math.max(1, Math.hypot(camW.x - FACTORY_POS.x, camW.z - FACTORY_POS.z) / 120));
  // árvore: estrela gira e brilha, enfeites piscam em ondas
  xmas.userData.star.rotation.y += dt;
  xmas.userData.star.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
  (xmas.userData.orn || []).forEach((o, i) => o.scale.setScalar(0.85 + 0.3 * Math.max(0, Math.sin(t * 2.4 - i * 0.55))));
  // fumaça: sobe da chaminé, abre e é levada pelo vento
  smoke.forEach(p => {
    p.t += dt * (0.5 + anim.gear * 0.7);
    if (p.t > 5) {
      p.t -= 5;
      p.sx = Math.random() - 0.5;
      p.sz = Math.random() - 0.5;
    }
    const k = p.t / 5,
      e = 1 - Math.pow(1 - k, 2);
    p.m.position.set(
      8 + e * (5 + 8 * wind) + p.sx * 2 * k,
      25.8 + e * 16 + Math.sin(t * 1.3 + p.sx * 5) * 0.4,
      -4 + e * 2 + p.sz * 3 * k
    );
    p.m.scale.setScalar(0.5 + k * 3);
    p.m.material.opacity = 0.65 * Math.min(1, k * 6) * (1 - k);
  });
  // hangar: radar gira, biruta balança com o vento
  hang.userData.radar.rotation.y += dt * 0.8;
  hang.userData.sock.rotation.y = -0.6 + Math.sin(t * 0.7) * 0.35 * wind;
  hang.userData.sock.rotation.x = 0.35 - wind * 0.3 + Math.sin(t * 2.3) * 0.06;
  // lanternas balançam de leve
  lamps.forEach((l, i) => {
    l.rotation.z = Math.sin(t * 1.4 + i) * 0.05 * wind;
    l.rotation.x = Math.sin(t * 1.1 + i * 2) * 0.04 * wind;
  });
  // bandeiras: onda que corre do mastro para a ponta, mais forte na ponta
  flags.forEach((fl, i) => {
    const p = fl.geometry.attributes.position,
      b0 = fl.userData.base;
    for (let v = 0; v < p.count; v++) {
      const x = b0[v * 3],
        y = b0[v * 3 + 1],
        amp = (x / 2.2) * (0.18 + 0.22 * wind);
      p.setZ(v, Math.sin(x * 2.6 - t * (4 + wind * 3) + i) * amp + Math.sin(y * 3 + t * 2) * amp * 0.25);
      p.setY(v, y - (x / 2.2) * (1 - wind) * 0.25);
    }
    p.needsUpdate = true;
    fl.geometry.computeVertexNormals();
  });
  orbital.rotation.y += dt * 0.05;
  engRings.forEach((r, i) => (r.rotation.z += dt * (0.6 + i * 0.3)));
}
/**
 * Modo Níveis: só a fábrica fica, pequena, na borda sul do mapa e de frente para a neve (o hangar, a
 * árvore de Natal, postes e bandeiras da base do Infinito somem). A frota sai da própria fábrica.
 */
export function setupLevelBase(L) {
  for (const c of base.children) if (c !== fac && c !== orbital && c !== engenho && c !== solart) c.visible = false;
  fac.position.set(L.fac.x, 0, L.fac.z);
  fac.rotation.y = L.fac.yaw;
  fac.scale.setScalar(L.fac.s);
  Object.assign(FACTORY_POS, { x: L.fac.x, z: L.fac.z, r: L.fac.r });
  Object.assign(HANGAR_POS, { x: L.fac.x, z: L.fac.z - 10 * L.fac.s });
  colliders.length = 0;
  colliders.push({ x: L.fac.x, z: L.fac.z, r: 10 * L.fac.s });
}
export function resetStatues() {
  statueKey = '';
  mascotDeco = -1;
}
