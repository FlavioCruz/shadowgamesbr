/**
 * O que aparece das ferramentas na obra: a mira (o tamanho do golpe; na implosão, a caixa do prédio), a
 * bola de demolição balançando no cabo até o alvo, as dinamites acesas e o feixe do raio orbital.
 */
import * as THREE from 'three';
import { VOXEL } from '../../../shared/voxel/materials.js';

export function createToolView(scene) {
  const group = new THREE.Group();
  scene.add(group);
  // mira: uma esfera de arame com o raio do golpe
  const aim = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffd24a, wireframe: true, transparent: true, opacity: 0.35, depthTest: false }));
  aim.renderOrder = 8;
  aim.visible = false;
  group.add(aim);
  const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xff6a3a, transparent: true, opacity: 0.85, depthTest: false }));
  box.renderOrder = 8;
  box.visible = false;
  group.add(box);
  // bola e cabo
  const ballGeo = new THREE.SphereGeometry(0.95, 20, 14);
  const ballMat = new THREE.MeshPhongMaterial({ color: 0x2a2c30, shininess: 40 });
  const cableMat = new THREE.LineBasicMaterial({ color: 0x222222 });
  const balls = [];
  // dinamite
  const stickGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.55, 8);
  const stickMat = new THREE.MeshPhongMaterial({ color: 0xd8382a, emissive: 0x401008 });
  const charges = new Map();
  // raio
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true);
  beamGeo.translate(0, 0.5, 0);
  const beams = [];

  function setAim(hit, tool, building) {
    if (!hit || !tool) {
      aim.visible = box.visible = false;
      return;
    }
    if (tool.id === 'implosao') {
      aim.visible = false;
      box.visible = !!building;
      if (building) {
        const w = (building.x1 - building.x0 + 3) * VOXEL,
          d = (building.z1 - building.z0 + 3) * VOXEL,
          h = (building.h - 6) * VOXEL;
        box.scale.set(w, h, d);
        box.position.set(((building.x0 + building.x1 + 1) / 2) * VOXEL, 3.5 + h / 2, ((building.z0 + building.z1 + 1) / 2) * VOXEL);
      }
      return;
    }
    box.visible = false;
    aim.visible = true;
    const r = tool.id === 'bola' ? tool.radius : tool.radius || 0.6;
    aim.scale.setScalar(Math.max(0.4, r));
    aim.position.set((hit.x + 0.5) * VOXEL, (hit.y + 0.5) * VOXEL, (hit.z + 0.5) * VOXEL);
    aim.material.color.set(tool.id === 'raio' ? 0x7af0ff : tool.id === 'dinamite' ? 0xff6a3a : 0xffd24a);
  }

  function swing(from, to, time = 0.55) {
    const m = new THREE.Mesh(ballGeo, ballMat);
    m.castShadow = true;
    const top = new THREE.Vector3(from[0], from[1] + 26, from[2]);
    const g = new THREE.BufferGeometry().setFromPoints([top, top.clone()]);
    const line = new THREE.Line(g, cableMat);
    group.add(m, line);
    balls.push({ m, line, top, from: new THREE.Vector3(...from), to: new THREE.Vector3(...to), t: 0, time, back: 0 });
  }

  function syncCharges(list) {
    const ids = new Set(list.map(c => c.id));
    for (const [id, g] of charges)
      if (!ids.has(id)) {
        group.remove(g);
        charges.delete(id);
      }
    for (const c of list) {
      if (charges.has(c.id)) continue;
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(stickGeo, stickMat);
        s.position.x = (i - 1) * 0.19;
        g.add(s);
      }
      g.position.set(c.x + c.nx * 0.45, c.y + c.ny * 0.45, c.z + c.nz * 0.45);
      g.lookAt(g.position.x + c.nx, g.position.y + c.ny, g.position.z + c.nz);
      group.add(g);
      charges.set(c.id, g);
    }
  }

  function beam(x, z, top, r) {
    const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0x8af4ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, 3, z);
    m.scale.set(r * 0.7, top + 60, r * 0.7);
    group.add(m);
    beams.push({ m, t: 0.28 });
  }

  function update(dt, time) {
    // a bola vem num arco (do lado e de cima) e volta depois do golpe
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.t += dt;
      let k;
      if (b.t <= b.time) k = b.t / b.time;
      else {
        b.back += dt;
        k = 1 - b.back / 0.8;
      }
      if (k <= 0 && b.t > b.time) {
        group.remove(b.m, b.line);
        b.line.geometry.dispose();
        balls.splice(i, 1);
        continue;
      }
      const e = k * k * (3 - 2 * k);
      b.m.position.lerpVectors(b.from, b.to, e);
      b.m.position.y += Math.sin(e * Math.PI) * 4;
      const pos = b.line.geometry.attributes.position;
      pos.setXYZ(1, b.m.position.x, b.m.position.y + 0.9, b.m.position.z);
      pos.needsUpdate = true;
    }
    for (const g of charges.values()) g.scale.setScalar(1 + Math.sin(time * 18) * 0.08);
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      b.t -= dt;
      b.m.material.opacity = Math.max(0, b.t / 0.28) * 0.75;
      if (b.t <= 0) {
        group.remove(b.m);
        b.m.material.dispose();
        beams.splice(i, 1);
      }
    }
    aim.rotation.y += dt * 0.8;
  }
  function clear() {
    for (const b of balls) group.remove(b.m, b.line);
    balls.length = 0;
    for (const g of charges.values()) group.remove(g);
    charges.clear();
    for (const b of beams) group.remove(b.m);
    beams.length = 0;
    aim.visible = box.visible = false;
  }
  return { setAim, swing, syncCharges, beam, update, clear };
}
