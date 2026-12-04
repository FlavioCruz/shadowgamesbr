/**
 * Primeira pessoa: o braço direito com a varinha no canto da tela, preso à câmera. Balança ao andar,
 * dá um tranco quando conjura, estica para a frente nas magias seguradas e a ponta da varinha brilha
 * na cor da magia escolhida. Desenhado por cima de tudo (não entra na parede).
 */
import * as THREE from 'three';
import { ROBES } from './actors.js';
import { spellById } from '../config/spells.js';

const SKIN = 0xe8b896;

function mat(color, emissive = 0) {
  const m = new THREE.MeshLambertMaterial({ color, emissive });
  m.depthTest = false; // sempre na frente
  m.depthWrite = false;
  return m;
}
function box(w, h, d, m, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.renderOrder = 999;
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  return mesh;
}

export function createViewModel(camera) {
  const root = new THREE.Group();
  root.visible = false;
  camera.add(root);
  // o braço sai de baixo, à direita, e aponta para o centro da tela
  const arm = new THREE.Group();
  arm.position.set(0.3, -0.3, -0.42);
  root.add(arm);
  const sleeveM = mat(ROBES[0]),
    cuffM = mat(0xd8b850),
    skinM = mat(SKIN),
    woodM = mat(0x4a2e1a),
    tipM = mat(0xffffff, 0x8a7aff);
  arm.add(box(0.13, 0.13, 0.42, sleeveM, 0, -0.02, 0.2));
  arm.add(box(0.14, 0.14, 0.05, cuffM, 0, -0.02, -0.02));
  arm.add(box(0.1, 0.1, 0.12, skinM, 0, -0.02, -0.1));
  arm.add(box(0.03, 0.03, 0.12, skinM, -0.055, 0.01, -0.12)); // polegar
  const wand = new THREE.Group();
  wand.position.set(0, 0.0, -0.12);
  wand.rotation.x = 0.12;
  arm.add(wand);
  wand.add(box(0.028, 0.028, 0.34, woodM, 0, 0, -0.15));
  wand.add(box(0.036, 0.036, 0.05, mat(0xd8b850), 0, 0, -0.02));
  const tip = box(0.045, 0.045, 0.045, tipM, 0, 0, -0.33);
  wand.add(tip);
  const glow = new THREE.PointLight(0x8a7aff, 0, 2.2);
  glow.position.set(0, 0, -0.34);
  wand.add(glow);

  let bob = 0,
    kick = 0,
    lastSpell = null,
    lastRobe = -1;
  const col = new THREE.Color();

  function update(me, visible, dt, time) {
    root.visible = visible;
    if (!visible || !me) return;
    // cor do manto e da magia escolhida
    if (me.robe !== lastRobe) {
      lastRobe = me.robe;
      sleeveM.color.setHex(ROBES[(me.robe ?? 0) % ROBES.length]);
    }
    const sp = spellById(me.spells?.[me.slot]);
    if (sp && sp.id !== lastSpell) {
      lastSpell = sp.id;
      col.setHex(sp.color);
      tipM.emissive.copy(col);
      glow.color.copy(col);
    }
    // balanço ao andar
    const speed = Math.hypot(me.vx, me.vz);
    if (me.onGround && speed > 0.5) bob += dt * speed * 2.1;
    const k = Math.min(1, speed / 5);
    const bx = Math.sin(bob) * 0.018 * k,
      by = -Math.abs(Math.cos(bob)) * 0.022 * k;
    // tranco da conjuração e braço esticado nas canalizadas
    if ((me.anim.cast || 0) > 0.3) kick = 1;
    kick = Math.max(0, kick - dt * 5);
    const ch = me.channel ? 1 : 0;
    arm.position.set(0.3 - ch * 0.14 + bx, -0.3 + ch * 0.1 + by + Math.sin(time * 1.6) * 0.004, -0.42 + kick * 0.09 - ch * 0.08);
    arm.rotation.set(0.06 + kick * 0.35 + ch * 0.05, 0.12 - ch * 0.1, 0);
    // a ponta pulsa (mais forte segurando a magia)
    const pulse = 0.6 + Math.sin(time * 6) * 0.2 + ch * 0.8 + kick;
    glow.intensity = pulse * 0.9;
    tip.scale.setScalar(1 + ch * 0.4 + kick * 0.5);
  }
  function dispose() {
    camera.remove(root);
    root.traverse(o => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
  return { update, dispose };
}
