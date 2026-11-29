/**
 * A base inicial: fábrica de bonecos, hangar da frota, árvore de Natal, postes, bandeiras,
 * cerca, estátuas de bonecos e as grandes estruturas da frota (estação orbital, engenho e sol).
 */
import { clamp } from '../core/math.js';
import { FACTORY_POS, HANGAR_POS } from '../config/constants.js';
import { state } from '../game/state.js';
import { BASE_HEIGHT } from '../world/terrain.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import {
  mat,
  mesh,
  B,
  SP,
  CY,
  CO,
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
import { pine, fenceSeg } from './decor.js';
import { snowman } from './snowman.js';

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
  x.fillText(txt, 512, 86);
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
/* fábrica */
const fac = new THREE.Group();
fac.position.set(FACTORY_POS.x, 0, FACTORY_POS.z);
base.add(fac);
fac.add(
  mesh(B(24, 12, 16), new THREE.MeshLambertMaterial({ color: 0xffffff, map: T(TX.brick, 6, 3) }), 0, 6, 0),
  mesh(B(25, 1, 17), mat.red2, 0, 12.5, 0),
  mesh(B(6, 7, 0.3), mat.dark, 0, 3.5, 8.1)
);
{
  const w = mesh(B(18, 1.6, 0.2), winMat, 0, 8.5, 8.1, false);
  fac.add(w);
}
fac.add(
  mesh(
    new THREE.CylinderGeometry(5, 1.5, 5, 20, 1, true),
    new THREE.MeshLambertMaterial({ color: 0xd9e8ff, side: THREE.DoubleSide }),
    0,
    15.5,
    0
  )
);
const facHeap = mesh(SP(4.6, 16, 8), mat.snow, 0, 14.5, 0);
facHeap.scale.y = 0.02;
fac.add(facHeap);
fac.add(mesh(CY(1.2, 1.5, 10), mat.steel, 8, 17, -4));
{
  const s = signM('FÁBRICA DE BONECOS', 15);
  s.position.set(0, 10.3, 8.22);
  fac.add(s);
}
const facGear = new THREE.Group();
facGear.position.set(-8, 4, 8.3);
fac.add(facGear);
facGear.add(mesh(CY(1.6, 1.6, 0.4, 14), mat.gold));
for (let i = 0; i < 10; i++) {
  const a = (i / 10) * Math.PI * 2,
    t = mesh(B(0.6, 0.4, 0.7), mat.gold, Math.cos(a) * 1.75, 0, Math.sin(a) * 1.75);
  t.rotation.y = -a;
  facGear.add(t);
}
facGear.rotation.x = Math.PI / 2;
{
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    const o = mesh(geo, m, x, y, z, cast);
    o.rotation.set(rx, ry, rz);
    fac.add(o);
    return o;
  };
  add(B(24.3, 1, 16.3), VM.dark, 0, 0.5, 0);
  add(B(6.8, 0.45, 0.12), VM.hazard, 0, 7.25, 8.14);
  add(B(0.45, 7, 0.12), VM.hazard, -3.2, 3.5, 8.14);
  add(B(0.45, 7, 0.12), VM.hazard, 3.2, 3.5, 8.14);
  for (const x of [-9.5, -5.5, 5.5, 9.5]) add(B(2.6, 3, 0.1), winMat, x, 4.2, 8.06, 0, 0, 0, false);
  for (const x of [-9.5, -5.5, 5.5, 9.5]) add(B(2.9, 0.2, 0.18), VM.white, x, 2.6, 8.1);
  for (const sx of [-15.5, -20.5]) {
    add(CY(2.6, 2.6, 15, 24), VM.white, sx, 7.5, -2);
    add(new THREE.SphereGeometry(2.6, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), VM.white, sx, 15, -2);
    for (const y of [3, 7.5, 12]) add(CY(2.65, 2.65, 0.4, 24), VM.red, sx, y, -2);
    add(CY(0.35, 0.35, 4.5, 10), VM.chrome, sx + 2.4, 14.5, -2, 0, 0, Math.PI / 2);
  }
  add(B(0.1, 13, 0.1), VM.dark, -17.9, 6.5, -2.5);
  add(B(0.1, 13, 0.1), VM.dark, -17.9, 6.5, -1.5);
  for (let y = 0.5; y < 13; y += 0.6) add(B(0.1, 0.05, 1), VM.dark, -17.9, y, -2);
  add(B(2.2, 0.35, 18), VM.dark, 10.5, 7.5, 5, -0.62, 0, 0);
  add(B(2.4, 0.15, 18), VM.tread, 10.5, 7.75, 5, -0.62, 0, 0);
  for (const z of [11, 14]) add(CY(0.2, 0.2, 7, 8), VM.steel, 10.5, z === 11 ? 3.5 : 1.8, z);
  for (const x of [-6, 0, 6]) {
    add(B(1.6, 1.2, 1.6), VM.steel, x, 13.6, -5);
    add(B(2, 0.2, 2), VM.dark, x, 14.3, -5);
  }
  for (const z of [-6, 0, 6]) add(CY(0.4, 0.4, 10, 10), VM.chrome, 12.6, 9, z, 0, 0, 0);
}
const facBeacon = beacon(beaconY, 34);
facBeacon.position.set(-11, 0, -6);
fac.add(facBeacon);
const statues = new THREE.Group();
statues.position.set(FACTORY_POS.x, 0, FACTORY_POS.z);
base.add(statues);
/* hangar da frota */
const hang = new THREE.Group();
hang.position.set(HANGAR_POS.x, 0, HANGAR_POS.z);
base.add(hang);
hang.add(
  mesh(B(20, 7, 16), new THREE.MeshLambertMaterial({ color: 0x4a7bd0, map: T(TX.corr, 8, 1) }), 0, 3.5, 0)
);
{
  const r = mesh(new THREE.CylinderGeometry(10, 10, 16, 24, 1, false, 0, Math.PI), mat.white, 0, 7, 0);
  r.rotation.set(0, -Math.PI / 2, Math.PI / 2);
  hang.add(r);
}
hang.add(mesh(B(13, 8.5, 0.3), mat.dark, 0, 4.25, 8.05), mesh(B(20.2, 0.6, 16.2), mat.yellow, 0, 7.1, 0));
for (let i = 0; i < 6; i++)
  hang.add(mesh(B(1.1, 8.5, 0.32), i % 2 ? mat.yellow : mat.dark, -6 + i * 2.4, 4.25, 8.12, false));
for (let z = -8; z <= 8; z += 2) {
  const r = mesh(new THREE.TorusGeometry(10.05, 0.16, 6, 28, Math.PI), VM.white, 0, 7, z);
  hang.add(r);
}
hang.add(
  mesh(B(0.1, 1.2, 12), winMat, 10.05, 4.6, 0, false),
  mesh(B(0.1, 1.2, 12), winMat, -10.05, 4.6, 0, false),
  mesh(B(16, 0.08, 10), VM.dark, 0, 0.04, 13),
  mesh(B(14, 0.5, 0.15), VM.hazard, 0, 8.7, 8.15)
);
{
  const s = signM('HANGAR DA FROTA', 12, '#244a8f');
  s.position.set(0, 9.4, 8.3);
  hang.add(s);
  const b = beacon(beaconB, 24);
  b.position.set(9, 0, -6);
  hang.add(b);
}
/* árvore de Natal, postes, bandeiras, placa, cerca */
const xmas = new THREE.Group();
xmas.position.set(24, 0, -12);
base.add(xmas);
{
  const t = mesh(pine, vcMat);
  t.scale.setScalar(1.7);
  xmas.add(t);
  const om = [ornR, ornG, ornB];
  for (let i = 0; i < 34; i++) {
    const h = 1.8 + i * 0.33,
      r = (2.4 - ((h - 1.8) / 5.5) * 2) * 1.7 * 0.62,
      a = i * 2.4;
    xmas.add(mesh(SP(0.28, 8, 6), om[i % 3], Math.cos(a) * r, h * 1.08, Math.sin(a) * r, false));
  }
  const st = mesh(new THREE.OctahedronGeometry(0.9), ornG, 0, 15.2, 0, false);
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
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(
    mesh(CY(0.15, 0.22, 6, 8), mat.black, 0, 3, 0),
    mesh(B(0.9, 0.25, 0.9), mat.black, 0, 6.1, 0),
    mesh(SP(0.38, 10, 8), bulbMat, 0, 5.75, 0, false)
  );
  base.add(g);
});
[
  [-16, mat.red],
  [-13, mat.yellow],
  [13, mat.blue],
  [16, mat.green]
].forEach(([x, m]) => {
  base.add(mesh(CY(0.1, 0.12, 9, 6), mat.steel, x, 4.5, -24));
  const f = mesh(B(2.2, 1.4, 0.06), m, x + 1.15, 8.2, -24);
  base.add(f);
});
{
  const s = signM('BASE INICIAL', 4.4, '#e5483d');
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
for (let i = 0; i < 14; i++) {
  const m = new THREE.Mesh(
    SP(1.4, 8, 6),
    new THREE.MeshLambertMaterial({ color: 0xf0f4fa, transparent: true, opacity: 0.6 })
  );
  base.add(m);
  smoke.push({ m, t: (i / 14) * 4 });
}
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
export function updateBase(dt, active, camW, facRateNow) {
  place(base, 0, BASE_HEIGHT, 0);
  facGear.rotation.y += active ? dt * 3 : 0;
  facHeap.scale.y = clamp(state.hop / (facRateNow * 20 + 1), 0.02, 0.6);
  showStatues(state.auto ? (active ? 4 : 0) : state.men);
  facBeacon.userData.b.scale.setScalar(
    Math.max(1, Math.hypot(camW.x - FACTORY_POS.x, camW.z - FACTORY_POS.z) / 120)
  );
  xmas.userData.star.rotation.y += dt;
  smoke.forEach(s => {
    s.t += dt * (active ? 1 : 0.4);
    if (s.t > 4) s.t -= 4;
    const k = s.t / 4;
    s.m.position.set(FACTORY_POS.x + 8 + k * 6, 22 + k * 18, FACTORY_POS.z - 4 + k * 3);
    s.m.scale.setScalar(0.6 + k * 2.5);
    s.m.material.opacity = 0.6 * (1 - k);
  });
  orbital.rotation.y += dt * 0.05;
  engRings.forEach((r, i) => (r.rotation.z += dt * (0.6 + i * 0.3)));
}
export function resetStatues() {
  statueKey = '';
}
