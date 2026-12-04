/**
 * Os carros desenhados: carroceria em caixas (cada modelo com o seu jeito — hatch, sedã, picape com
 * caçamba, buggy de gaiola), vidros, faróis, o número no capô e as quatro rodas, que giram, esterçam e
 * sobem e descem com a suspensão. O fantasma é o mesmo carro, transparente.
 */
import * as THREE from 'three';
import { rot } from '../core/car.js';

const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14).rotateZ(Math.PI / 2);
const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 8).rotateZ(Math.PI / 2);
const tireMat = new THREE.MeshLambertMaterial({ color: 0x1c1c1e });
const hubMat = new THREE.MeshPhongMaterial({ color: 0xb8b8c0, shininess: 60 });
const glassMat = new THREE.MeshPhongMaterial({ color: 0x223040, shininess: 90, specular: 0x8899aa });
const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
const darkMat = new THREE.MeshLambertMaterial({ color: 0x222226 });

function numberTexture(n, color) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(32, 32, 28, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#' + new THREE.Color(color).multiplyScalar(0.5).getHexString();
  c.font = 'bold 38px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(n), 32, 34);
  return new THREE.CanvasTexture(cv);
}

export function buildCar(car, ghost = false) {
  const s = car.spec;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const paint = new THREE.MeshPhongMaterial({ color: car.color, shininess: 70, specular: 0x666666, transparent: ghost, opacity: ghost ? 0.35 : 1, depthWrite: !ghost });
  const L = s.wheelbase + 1.3,
    Wd = s.track + 0.25;
  const box = (w, h, d, m, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = !ghost;
    body.add(mesh);
    return mesh;
  };
  if (s.id === 'buggy') {
    box(Wd * 0.9, 0.35, L, paint, 0, 0.05, 0);
    // gaiola
    for (const x of [-0.6, 0.6])
      for (const z of [-0.3, 0.7]) {
        const bar = box(0.08, 0.9, 0.08, darkMat, x, 0.65, z);
        bar.castShadow = false;
      }
    box(1.3, 0.08, 1.1, darkMat, 0, 1.1, 0.2);
    box(0.9, 0.5, 0.6, paint, 0, 0.45, 1.3);
  } else {
    const bed = s.id === 'picape';
    box(Wd, 0.55, L, paint, 0, 0.15, 0);
    const cabinL = bed ? L * 0.38 : s.id === 'seda' ? L * 0.48 : L * 0.55;
    const cabinZ = bed ? -0.15 : s.id === 'seda' ? 0.05 : 0.2;
    box(Wd * 0.86, 0.5, cabinL, paint, 0, 0.67, cabinZ);
    box(Wd * 0.88, 0.36, cabinL * 0.9, glassMat, 0, 0.66, cabinZ);
    if (bed) {
      box(Wd, 0.32, L * 0.36, darkMat, 0, 0.55, L * 0.3);
      box(0.06, 0.32, L * 0.36, paint, -Wd / 2, 0.58, L * 0.3);
      box(0.06, 0.32, L * 0.36, paint, Wd / 2, 0.58, L * 0.3);
    }
    if (s.id !== 'seda') box(Wd * 0.9, 0.06, 0.35, darkMat, 0, 0.95, cabinZ + cabinL / 2 - 0.1); // aerofólio
    // número no capô
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: numberTexture(car.id + 1, car.color), transparent: ghost, opacity: ghost ? 0.4 : 1 }));
    num.rotation.x = -Math.PI / 2;
    num.position.set(0, 0.44, -L * 0.33);
    body.add(num);
  }
  box(0.28, 0.14, 0.05, lampMat, -Wd * 0.33, 0.25, -L / 2 - 0.01);
  box(0.28, 0.14, 0.05, lampMat, Wd * 0.33, 0.25, -L / 2 - 0.01);
  box(Wd, 0.18, 0.12, darkMat, 0, -0.05, -L / 2); // para-choque
  const wheels = car.wheels.map(w => {
    const p = new THREE.Group();
    const steerG = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, ghost ? new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.3 }) : tireMat);
    tire.add(new THREE.Mesh(hubGeo, hubMat));
    tire.castShadow = !ghost;
    steerG.add(tire);
    p.add(steerG);
    p.position.set(w.mount[0] + w.side * 0.06, w.mount[1], w.mount[2]);
    g.add(p);
    return { p, steerG, tire };
  });
  return { group: g, body, wheels, ghost };
}

export function poseCar(m, car) {
  m.group.position.set(car.pos[0], car.pos[1], car.pos[2]);
  m.group.quaternion.set(car.q[0], car.q[1], car.q[2], car.q[3]);
  car.wheels.forEach((w, i) => {
    const v = m.wheels[i];
    // a roda desce até onde a suspensão deixa
    const drop = w.contact ? car.rest - w.comp : car.rest;
    v.p.position.y = w.mount[1] - drop;
    v.steerG.rotation.y = w.front ? -car.steer : 0;
    v.tire.rotation.x = -w.spin;
  });
  // a carroceria balança um pouco com a suspensão (inclinação nas curvas)
  const fl = car.wheels[0].comp,
    fr = car.wheels[1].comp,
    rl = car.wheels[2].comp,
    rr = car.wheels[3].comp;
  m.body.rotation.z = ((fl + rl - fr - rr) / 2) * 0.35;
  m.body.rotation.x = ((rl + rr - fl - fr) / 2) * 0.25;
}
/** O fantasma: só posição e rumo gravados. */
export function poseGhost(m, g, track) {
  m.group.position.set(g[0], g[1], g[2]);
  m.group.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), g[3]);
  void track;
}
export const wheelWorld = (car, i) => {
  const r = rot(car.q, car.wheels[i].mount);
  return [car.pos[0] + r[0], car.pos[1] + r[1] - car.rest, car.pos[2] + r[2]];
};
export function disposeCar(m) {
  m.group.parent?.remove(m.group);
  m.group.traverse(o => o.isMesh && o.geometry !== wheelGeo && o.geometry !== hubGeo && o.geometry.dispose());
}
