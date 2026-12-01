/**
 * A floresta na tela. Cada espécie tem um modelo detalhado (perto, com contorno) e um simples (longe);
 * tocos e mudas usam os mesmos modelos. As listas de instâncias são refeitas quando o jogador anda ou
 * alguma árvore muda. Árvore derrubada cai de verdade; arrancada por veículo sobe e some na caçamba.
 */
import { stylePine, tuftTree } from '../../../shared/three/trees.js';
import { merge, CY, vcMat } from '../../../shared/three/materials.js';
import { addOutline } from '../../../shared/three/toon.js';
import { growthOf } from '../world/forest.js';
import { heightAt } from '../world/terrain.js';
import { scene } from './scene.js';

const NEAR = 75; // até aqui: modelo detalhado com contorno
const FAR = 240; // até aqui: modelo simples (depois, a neblina esconde)
const REBUILD_MOVE = 6; // m andados para refazer as listas
const REBUILD_EVERY = 1; // s (mudas crescendo)
const SAPLING_MIN = 0.15; // tamanho da muda recém-plantada
const FALL_TIME = 1.3;
const SINK_AFTER = 1.0;
const LIFT_TIME = 0.9;

/* ---------- modelos ---------- */
/* saias começando acima dos olhos: dá para chegar no tronco sem a copa tapar a vista */
const PINE_TIERS = [
  [2.5, 2.3, 2.2],
  [3.9, 1.95, 2.0],
  [5.1, 1.6, 1.9],
  [6.2, 1.2, 1.75],
  [7.2, 0.8, 1.6]
];
const pine = low => stylePine(PINE_TIERS, [0.35, 3], [0x2f7a4f, 0x3a8a5a], 23, low, { snow: false });
const eucalyptus = low =>
  tuftTree({
    trunk: [0.32, 7.4],
    bark: 0xd9cfbf,
    branches: [[0.6, 5.8, 1.6, 0.7], [3.4, 6.2, 1.4, 0.6]],
    tufts: [[0, 8.4, 0, 1.6], [0.9, 7.7, 0.4, 1.2], [-0.8, 7.9, -0.5, 1.3], [0.2, 9.5, 0.1, 1.1], [-0.3, 7.1, 0.8, 1]],
    greens: [0x5e9460, 0x6ea56c, 0x547f57],
    low
  });
const oak = low =>
  tuftTree({
    trunk: [0.6, 3.6],
    bark: 0x6b4a2f,
    branches: [[0.4, 3.2, 2.4, 0.9], [2.5, 3.4, 2.2, 0.8], [4.4, 3.1, 2.1, 0.9]],
    tufts: [[0, 5.6, 0, 2.6], [1.9, 5, 0.6, 1.9], [-1.8, 5.1, -0.4, 2], [0.4, 6.8, -0.3, 1.9], [-0.6, 4.7, 1.7, 1.7], [0.8, 4.8, -1.7, 1.7]],
    greens: [0x3f7f3c, 0x4b8c45, 0x356f34],
    low
  });
const stump = merge([
  [CY(0.32, 0.42, 0.5, 10), 0x6b4a2f, 0, 0.25, 0],
  [CY(0.3, 0.3, 0.04, 10), 0xe2c48e, 0, 0.51, 0]
]);
const MODELS = {
  pinheiro: { near: pine(false), far: pine(true) },
  eucalipto: { near: eucalyptus(false), far: eucalyptus(true) },
  carvalho: { near: oak(false), far: oak(true) }
};

function instanced(geometry, capacity, { outline = false, shadow = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, vcMat, capacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  if (outline) addOutline(mesh);
  scene.add(mesh);
  return mesh;
}
const layers = Object.fromEntries(
  Object.entries(MODELS).map(([kind, model]) => [kind, { near: instanced(model.near, 700, { outline: true }), far: instanced(model.far, 3500, { shadow: false }) }])
);
const stumps = instanced(stump, 1500, { outline: true });

/* ---------- listas de instâncias ---------- */
const dummy = new THREE.Object3D();
function place(mesh, x, z, yaw, scale) {
  dummy.position.set(x, heightAt(x, z) - 0.05, z);
  dummy.rotation.set(0, yaw, 0);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(mesh.count++, dummy.matrix);
}

const last = { x: Infinity, z: Infinity, version: -1, time: 0 };
/** Refaz as listas se o jogador andou, alguma árvore mudou ou passou o tempo das mudas. */
export function updateForestView(forest, viewer, now, dt) {
  last.time += dt;
  const moved = (viewer.x - last.x) ** 2 + (viewer.z - last.z) ** 2 > REBUILD_MOVE ** 2;
  if (!moved && forest.version === last.version && last.time < REBUILD_EVERY) return;
  Object.assign(last, { x: viewer.x, z: viewer.z, version: forest.version, time: 0 });
  for (const layer of Object.values(layers)) layer.near.count = layer.far.count = 0;
  stumps.count = 0;
  for (const tree of forest.near(viewer.x, viewer.z, FAR)) {
    const growth = growthOf(tree, now),
      far = (tree.x - viewer.x) ** 2 + (tree.z - viewer.z) ** 2 > NEAR * NEAR,
      layer = layers[tree.kind][far ? 'far' : 'near'];
    if (growth <= 0) {
      if (!far) place(stumps, tree.x, tree.z, tree.yaw, tree.r / 0.35);
    } else if (layer.count < layer.instanceMatrix.count) place(layer, tree.x, tree.z, tree.yaw, tree.scale * (growth < 1 ? SAPLING_MIN + (1 - SAPLING_MIN) * growth : 1));
  }
  for (const mesh of [...Object.values(layers).flatMap(l => [l.near, l.far]), stumps]) mesh.instanceMatrix.needsUpdate = true;
}

/* ---------- árvore caindo e árvore arrancada ---------- */
const animations = [];
function treeMesh(tree) {
  const pivot = new THREE.Group(),
    mesh = new THREE.Mesh(MODELS[tree.kind].near, vcMat);
  mesh.castShadow = true;
  mesh.rotation.y = tree.yaw;
  mesh.scale.setScalar(tree.scale);
  addOutline(mesh);
  pivot.add(mesh);
  pivot.position.set(tree.x, heightAt(tree.x, tree.z), tree.z);
  scene.add(pivot);
  return pivot;
}

/** A árvore tomba para longe de quem a derrubou (from = posição do jogador). */
export function fallTree(tree, from, onLand) {
  const pivot = treeMesh(tree),
    away = new THREE.Vector3(tree.x - from.x, 0, tree.z - from.z).normalize(),
    axis = new THREE.Vector3(away.z, 0, -away.x); // horizontal, de lado para a queda
  animations.push({ pivot, age: 0, kind: 'fall', axis, onLand, landed: false });
}

/** A árvore sai do chão e voa encolhendo até `to` (a caçamba do veículo). */
export function liftTree(tree, to) {
  animations.push({ pivot: treeMesh(tree), age: 0, kind: 'lift', from: new THREE.Vector3(tree.x, heightAt(tree.x, tree.z), tree.z), to: to.clone() });
}

export function updateTreeAnimations(dt) {
  for (let i = animations.length - 1; i >= 0; i--) {
    const a = animations[i];
    a.age += dt;
    const done = a.kind === 'fall' ? animateFall(a) : animateLift(a);
    if (done) {
      scene.remove(a.pivot);
      animations.splice(i, 1);
    }
  }
}

function animateFall(a) {
  const t = Math.min(1, a.age / FALL_TIME),
    angle = (Math.PI / 2) * t * t; // acelera como quem cai
  a.pivot.quaternion.setFromAxisAngle(a.axis, angle);
  if (t >= 1 && !a.landed) {
    a.landed = true;
    a.onLand?.(a.pivot.position);
  }
  const sinking = a.age - FALL_TIME - SINK_AFTER;
  if (sinking > 0) a.pivot.position.y -= sinking * 0.12;
  return sinking > 1.2;
}

function animateLift(a) {
  const t = Math.min(1, a.age / LIFT_TIME);
  a.pivot.position.lerpVectors(a.from, a.to, t * t);
  a.pivot.position.y += Math.sin(t * Math.PI) * 4;
  a.pivot.scale.setScalar(Math.max(0.01, 1 - t * 0.9));
  a.pivot.rotation.z = t * 1.2;
  return t >= 1;
}
