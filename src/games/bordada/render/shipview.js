/**
 * O desenho de um navio: as malhas da grade dele (motor comum, em coordenadas da própria grade, para o
 * desenho da madeira andar junto), os canhões nas portinholas, a esteira de espuma, a fumaça e as chamas
 * do que está pegando fogo, e o mastro que cai (vira um bloco de cubos que tomba e afunda).
 */
import * as THREE from 'three';
import { createChunkView } from '../../../shared/voxel/render/chunks.js';
import { VOXEL, PALETTE } from '../../../shared/voxel/materials.js';
import { toWorld } from '../core/ship.js';

const cannonGeo = new THREE.CylinderGeometry(0.16, 0.2, 1.5, 8);
cannonGeo.rotateZ(Math.PI / 2);
const cannonMat = new THREE.MeshPhongMaterial({ color: 0x24262a, shininess: 60, specular: 0x666666 });

export function createShipView(scene, s) {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const inner = new THREE.Group();
  group.add(inner);
  scene.add(group);
  const chunks = createChunkView(s.grid, scene, { local: true, parent: inner });
  // canhões
  const guns = new THREE.InstancedMesh(cannonGeo, cannonMat, s.info.cannons.length);
  const m4 = new THREE.Matrix4();
  s.info.cannons.forEach((c, i) => {
    m4.makeTranslation((c.x + c.side * 0.55) * VOXEL, c.y * VOXEL, c.z * VOXEL);
    guns.setMatrixAt(i, m4);
  });
  guns.castShadow = true;
  inner.add(guns);
  const local = new THREE.Vector3();
  const v = {
    group,
    inner,
    chunks,
    falling: [],
    wakeT: 0,
    smokeT: 0,
    update(dt, camPos, fx, time) {
      group.position.set(s.x, s.y, s.z);
      group.rotation.set(s.pitch, s.yaw, s.roll);
      inner.position.set(-s.info.center[0], -s.draft * VOXEL, -s.info.center[2]);
      // a câmera nas coordenadas da grade (para escolher que pedaços montar primeiro)
      local.copy(camPos);
      group.worldToLocal(local);
      local.x += s.info.center[0];
      local.y += s.draft * VOXEL;
      local.z += s.info.center[2];
      chunks.update(local, 1e4, dt, 4);
      // esteira: espuma na proa e atrás
      v.wakeT -= dt;
      if (v.wakeT <= 0 && s.alive && !s.sinking && Math.abs(s.speed) > 0.8) {
        v.wakeT = 0.08;
        const fx2 = -Math.sin(s.yaw),
          fz2 = -Math.cos(s.yaw);
        const half = s.info.L * VOXEL * 0.48;
        const sx = -fz2,
          sz = fx2; // para o lado
        for (const side of [-1, 1]) fx.burst('splash', [s.x + fx2 * half * 0.8 + sx * side * 1.2, s.y + 0.1, s.z + fz2 * half * 0.8 + sz * side * 1.2], 1, 0xf0f8ff, 0.5);
        if (Math.random() < 0.5) fx.burst('splash', [s.x - fx2 * half, s.y + 0.05, s.z - fz2 * half], 1, 0xe8f4fa, 0.4);
      }
      // fogo a bordo: chamas e fumaça nos voxels queimando
      v.smokeT -= dt;
      if (v.smokeT <= 0 && s.fire.burning.size) {
        v.smokeT = 0.12;
        const xyz = [0, 0, 0],
          w = [0, 0, 0];
        let n = 0;
        for (const k of s.fire.burning.keys()) {
          if (n++ > 24) break;
          if (Math.random() > 0.5) continue;
          s.grid.unkey(k, xyz);
          toWorld(s, xyz[0] + 0.5, xyz[1] + 0.8, xyz[2] + 0.5, w);
          fx.burst('fire', w, 1, 0xff7a20, 0.5);
          if (Math.random() < 0.4) fx.burst('smoke', [w[0], w[1] + 0.6, w[2]], 1, 0x2a2a2a);
        }
      }
      // mastros caindo
      for (let i = v.falling.length - 1; i >= 0; i--) {
        const f = v.falling[i];
        f.t += dt;
        f.mesh.rotateOnAxis(f.axis, dt * Math.min(1.2, 0.2 + f.t * 0.9));
        f.mesh.position.y -= dt * Math.max(0, f.t - 1.2) * 2.5;
        if (f.t > 1.4 && !f.splashed) {
          f.splashed = true;
          fx.burst('splash', [f.mesh.position.x, s.y, f.mesh.position.z], 40, 0xf0f8ff, 4);
        }
        if (f.t > 7) {
          scene.remove(f.mesh);
          f.mesh.geometry.dispose();
          v.falling.splice(i, 1);
        }
      }
      void time;
    },
    /** O mastro cai: os voxels dele viram cubos que tombam para o lado e afundam. */
    dropMast(fell, mastIndex) {
      if (!fell.length) return;
      const m = s.info.masts[mastIndex];
      const geo = new THREE.BoxGeometry(VOXEL, VOXEL, VOXEL);
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), fell.length);
      const pivotLocal = [m.x + 0.5, fell.reduce((a, f) => Math.min(a, f[1]), 999), m.z + 0.5];
      const pw = toWorld(s, ...pivotLocal);
      const color = new THREE.Color();
      const tmp = new THREE.Matrix4();
      fell.forEach(([x, y, z, mat], i) => {
        tmp.makeTranslation((x + 0.5 - pivotLocal[0]) * VOXEL, (y + 0.5 - pivotLocal[1]) * VOXEL, (z + 0.5 - pivotLocal[2]) * VOXEL);
        mesh.setMatrixAt(i, tmp);
        color.setRGB(PALETTE[mat * 3] / 255, PALETTE[mat * 3 + 1] / 255, PALETTE[mat * 3 + 2] / 255);
        mesh.setColorAt(i, color);
      });
      mesh.position.set(pw[0], pw[1], pw[2]);
      mesh.rotation.copy(group.rotation);
      mesh.castShadow = true;
      scene.add(mesh);
      // tomba para um dos bordos
      const side = Math.random() < 0.5 ? 1 : -1;
      const axis = new THREE.Vector3(0, 0, side);
      v.falling.push({ mesh, axis, t: 0 });
    },
    dispose() {
      chunks.dispose();
      scene.remove(group);
      for (const f of v.falling) scene.remove(f.mesh);
    }
  };
  return v;
}
