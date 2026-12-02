/**
 * Os ajudantes na tela: bonecos de desenho (calça jeans, camisa e chapéu da cor do tipo, a ferramenta na
 * mão direita e um fardo de madeira nas costas que cresce com a carga). Andam balançando braços e pernas
 * e cortam com a mesma batida dos golpes (game/crew.js): o machado sobe e desce, o canivete espeta, o
 * serrote vai e volta, a motosserra treme. Longe demais, somem (a neblina já esconderia).
 */
import { merge, CY, B, RB, SP, vcMat } from '../../../shared/three/materials.js';
import { addOutline } from '../../../shared/three/toon.js';
import { heightAt } from '../world/terrain.js';
import { scene } from './scene.js';

const JEANS = 0x34495e;
const SKIN = 0xf1c27d;
const BOOT = 0x4a3020;
const STEEL = 0xb8c2cf;
const HANDLE = 0x8a5a32;
const LOG = 0xa8743f;
const SHOW_WITHIN = 140; // m
const BLOW_EVERY = { stab: 0.45, swing: 0.8, saw: 0.5, buzz: 0.3, rip: 0.5 }; // o mesmo de game/crew.js
const STRIDE = 1.7; // m por passada

/* ferramentas na mão direita, ao longo do braço (-y do braço é para onde ele aponta) */
const TOOLS = {
  stab: () => [
    [RB(0.04, 0.12, 0.035, 0.01), 0xd8433a, 0, -0.05, 0],
    [B(0.012, 0.12, 0.03), STEEL, 0, -0.16, 0]
  ],
  swing: () => [
    [CY(0.025, 0.03, 0.8, 8), HANDLE, 0, -0.3, 0],
    [B(0.05, 0.2, 0.24), 0xc0392b, 0, -0.62, -0.1],
    [B(0.03, 0.18, 0.08), STEEL, 0, -0.62, -0.25]
  ],
  saw: () => [
    [RB(0.05, 0.14, 0.12, 0.02), HANDLE, 0, -0.04, 0],
    [B(0.01, 0.62, 0.16), STEEL, 0, -0.42, -0.03]
  ],
  buzz: () => [
    [RB(0.2, 0.18, 0.32, 0.04), 0xe67e22, 0, -0.06, 0.04],
    [B(0.04, 0.6, 0.09), STEEL, 0, -0.42, 0],
    [CY(0.02, 0.02, 0.2, 8), 0x2a2d33, 0, 0.02, -0.14, Math.PI / 2, 0, 0]
  ]
};

function part(geometry, x, y, z) {
  const mesh = new THREE.Mesh(geometry, vcMat);
  mesh.castShadow = true;
  mesh.position.set(x, y, z);
  return mesh;
}
/** Um braço (pendurado do ombro, -y) com a mão; o direito leva a ferramenta. */
function arm(shirt, side, tool) {
  const pivot = new THREE.Group();
  pivot.position.set(side * 0.31, 1.42, 0);
  pivot.add(
    part(
      merge([
        [CY(0.065, 0.06, 0.52, 8), shirt, 0, -0.26, 0],
        [SP(0.07, 8, 6), SKIN, 0, -0.56, 0]
      ]),
      0,
      0,
      0
    )
  );
  if (tool) {
    const holder = part(merge(TOOLS[tool]()), 0, -0.58, -0.02);
    pivot.add(holder);
  }
  return pivot;
}
function leg(side) {
  const pivot = new THREE.Group();
  pivot.position.set(side * 0.12, 0.86, 0);
  pivot.add(
    part(
      merge([
        [CY(0.085, 0.075, 0.78, 8), JEANS, 0, -0.4, 0],
        [RB(0.15, 0.1, 0.26, 0.03), BOOT, 0, -0.81, -0.04]
      ]),
      0,
      0,
      0
    )
  );
  return pivot;
}

/** O boneco de um tipo de ajudante (def de HELPERS), virado para -z. */
function buildMember(def) {
  const root = new THREE.Group(),
    helmet = def.kind === 'buzz';
  const body = part(
    merge([
      [RB(0.5, 0.62, 0.3, 0.08), def.shirt, 0, 1.18, 0],
      [B(0.52, 0.06, 0.32), 0x2a1a10, 0, 0.9, 0], // cinto
      [SP(0.17, 12, 10), SKIN, 0, 1.68, 0],
      ...(helmet
        ? [
            [new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), def.hat, 0, 1.72, 0],
            [B(0.06, 0.12, 0.12), 0x2a2d33, 0.18, 1.67, 0],
            [B(0.06, 0.12, 0.12), 0x2a2d33, -0.18, 1.67, 0]
          ]
        : [
            [CY(0.2, 0.2, 0.05, 12), def.hat, 0, 1.79, 0],
            [CY(0.14, 0.16, 0.14, 12), def.hat, 0, 1.86, 0]
          ]),
      [B(0.05, 0.03, 0.02), 0x2a1a10, 0.06, 1.71, -0.16], // olhos
      [B(0.05, 0.03, 0.02), 0x2a1a10, -0.06, 1.71, -0.16]
    ]),
    0,
    0,
    0
  );
  const bundle = part(
    merge([
      [CY(0.07, 0.07, 0.5, 8), LOG, -0.08, 0, 0, 0, 0, Math.PI / 2],
      [CY(0.07, 0.07, 0.5, 8), LOG, 0.08, 0, 0, 0, 0, Math.PI / 2],
      [CY(0.07, 0.07, 0.5, 8), LOG, 0, 0.12, 0, 0, 0, Math.PI / 2],
      [B(0.04, 0.3, 0.2), 0x5a3b22, 0, 0.05, 0]
    ]),
    0,
    1.25,
    0.27
  );
  const legs = [leg(-1), leg(1)],
    arms = [arm(def.shirt, -1, null), arm(def.shirt, 1, def.kind)];
  root.add(body, bundle, ...legs, ...arms);
  addOutline(root, 0.05);
  scene.add(root);
  return { root, legs, arms, bundle, stride: 0 };
}

const views = new Map(); // ajudante (de game/crew.js) → boneco

/** Pose dos braços cortando: u = fração do intervalo entre golpes (o golpe acontece em u = 0). */
function cutPose(view, kind, u, time) {
  const [left, right] = view.arms;
  left.position.z = right.position.z = 0;
  if (kind === 'swing') {
    // levanta devagar e desce rápido no tronco
    const lift = u < 0.15 ? 1 - u / 0.15 : u < 0.8 ? (u - 0.15) / 0.65 : 1 - (u - 0.8) / 0.2;
    right.rotation.x = left.rotation.x = 1.25 + 1.6 * Math.max(0, Math.min(1, lift));
    left.rotation.z = -0.35;
    right.rotation.z = 0.15;
  } else if (kind === 'stab') {
    right.rotation.x = 1.15 + 0.35 * Math.cos(u * Math.PI * 2);
    left.rotation.x = 0.5;
    left.rotation.z = right.rotation.z = 0;
  } else if (kind === 'saw') {
    right.rotation.x = 1.35;
    left.rotation.x = 1.2;
    right.position.z = -0.12 * Math.cos(u * Math.PI * 2);
    left.rotation.z = -0.25;
    right.rotation.z = 0.1;
  } else {
    right.rotation.x = left.rotation.x = 1.15 + Math.sin(time * 60) * 0.02;
    left.rotation.z = -0.3;
    right.rotation.z = 0.1;
  }
}

/** Todo quadro: cria o que falta, tira quem saiu e põe cada um no lugar, andando ou cortando. */
export function updateCrewView(crew, viewer, dt, time) {
  for (const member of crew.members) if (!views.has(member)) views.set(member, buildMember(member.def));
  for (const [member, view] of views)
    if (!crew.members.includes(member)) {
      scene.remove(view.root);
      views.delete(member);
    }
  for (const [member, view] of views) {
    const visible = (member.x - viewer.x) ** 2 + (member.z - viewer.z) ** 2 < SHOW_WITHIN ** 2;
    view.root.visible = visible;
    if (!visible) continue;
    view.root.position.set(member.x, heightAt(member.x, member.z), member.z);
    view.root.rotation.y = member.yaw;
    const [legL, legR] = view.legs,
      [armL, armR] = view.arms;
    if (member.moving) view.stride += (dt * member.def.speed) / STRIDE;
    const swing = member.moving ? Math.sin(view.stride * Math.PI * 2) * 0.55 : 0;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    if (member.cutting) cutPose(view, member.def.kind, member.blow / BLOW_EVERY[member.def.kind], time);
    else {
      armL.rotation.set(-swing * 0.8, 0, -0.08);
      armR.rotation.set(swing * 0.8 + (member.load > 0 ? 0.2 : 0), 0, 0.08);
      armL.position.z = armR.position.z = 0;
    }
    const full = member.load / member.capacity;
    view.bundle.visible = full > 0.02;
    view.bundle.scale.setScalar(0.5 + 0.7 * Math.min(1, full));
  }
}
