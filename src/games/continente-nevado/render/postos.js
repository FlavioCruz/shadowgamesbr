/** Postos de coleta construídos pelo jogador e a lista de lugares onde se pode descarregar. */
import { FACTORY_POS } from '../config/constants.js';
import { state } from '../game/state.js';
import { surfaceAt } from '../world/snowField.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import { mat, mesh, B, winMat, beaconB } from './materials.js';
import { beacon } from './base.js';

const postoObjs = [];
export function buildPostos() {
  postoObjs.forEach(o => scene.remove(o.g));
  postoObjs.length = 0;
  state.postos.forEach(p => {
    const g = new THREE.Group();
    g.add(
      mesh(B(5, 4, 5), mat.red, 0, 2, 0),
      mesh(B(5.6, 0.5, 5.6), mat.red2, 0, 4.2, 0),
      mesh(
        new THREE.CylinderGeometry(2.2, 0.8, 2.4, 16, 1, true),
        new THREE.MeshLambertMaterial({ color: 0xd9e8ff, side: THREE.DoubleSide }),
        0,
        5.6,
        0
      ),
      mesh(B(1.4, 0.9, 0.1), winMat, 0, 2.4, 2.52, false)
    );
    const b = beacon(beaconB, 22);
    b.position.x = 3.5;
    g.add(b);
    scene.add(g);
    postoObjs.push({ g, b: b.userData.b, p });
  });
}

export const stations = () => [
  { x: FACTORY_POS.x, z: FACTORY_POS.z, r: 24, fac: 1 },
  ...state.postos.map(p => ({ x: p.x, z: p.z, r: 12 }))
];
export function updatePostos(camW) {
  postoObjs.forEach(o => {
    if (o.p.y == null) o.p.y = surfaceAt(o.p.x, o.p.z);
    place(o.g, o.p.x, o.p.y, o.p.z);
    o.b.scale.setScalar(Math.max(1, Math.hypot(camW.x - o.p.x, camW.z - o.p.z) / 120));
  });
}
