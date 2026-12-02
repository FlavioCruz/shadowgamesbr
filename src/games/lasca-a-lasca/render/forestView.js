/**
 * A floresta na tela. Cada espécie tem um modelo detalhado (perto, com contorno) e um simples (longe);
 * tocos e mudas usam os mesmos modelos. As listas de instâncias são refeitas quando o jogador anda ou
 * alguma árvore muda. As árvores em corte ficam de fora: têm modelo próprio, com entalhe (render/cutView.js).
 * Árvore derrubada cai de verdade; arrancada por veículo sobe e some na caçamba.
 */
import { vcMat } from '../../../shared/three/materials.js';
import { addOutline } from '../../../shared/three/toon.js';
import { growthOf } from '../world/forest.js';
import { heightAt } from '../world/terrain.js';
import { scene } from './scene.js';
import { MODELS, GOLDEN_MODELS, STUMP, modelFor } from './treeModels.js';
import { syncCutTrees, cutVersion, releaseCutTree, removeTreeModel } from './cutView.js';

const NEAR = 75; // até aqui: modelo detalhado com contorno
const view = { far: 240 }; // até aqui: modelo simples (depois, a neblina esconde); menor no gráfico leve
/** Até onde a floresta é desenhada (m): o gráfico leve desenha menos árvores. */
export function setForestRange(far) {
  view.far = far;
  last.time = Infinity; // refaz as listas no próximo quadro
}
const REBUILD_MOVE = 6; // m andados para refazer as listas
const REBUILD_EVERY = 1; // s (mudas crescendo)
const SAPLING_MIN = 0.15; // tamanho da muda recém-plantada
const FALL_TIME = 1.3;
const SINK_AFTER = 1.0;
const LIFT_TIME = 0.9;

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
const goldenLayers = Object.fromEntries(
  Object.entries(GOLDEN_MODELS).map(([kind, model]) => [kind, { near: instanced(model.near, 60, { outline: true }), far: instanced(model.far, 160, { shadow: false }) }])
);
const allLayers = [...Object.values(layers), ...Object.values(goldenLayers)];
const stumps = instanced(STUMP, 1500, { outline: true });

/* ---------- listas de instâncias ---------- */
const dummy = new THREE.Object3D();
function place(mesh, x, z, yaw, scale) {
  dummy.position.set(x, heightAt(x, z) - 0.05, z);
  dummy.rotation.set(0, yaw, 0);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(mesh.count++, dummy.matrix);
}

const last = { x: Infinity, z: Infinity, version: -1, cutVersion: -1, time: 0 };
/** Refaz as listas se o jogador andou, alguma árvore mudou (ou entrou em corte) ou passou o tempo das mudas. */
export function updateForestView(forest, viewer, now, dt) {
  last.time += dt;
  const moved = (viewer.x - last.x) ** 2 + (viewer.z - last.z) ** 2 > REBUILD_MOVE ** 2;
  if (!moved && forest.version === last.version && cutVersion() === last.cutVersion && last.time < REBUILD_EVERY) return;
  const cutting = syncCutTrees(forest.near(viewer.x, viewer.z, NEAR));
  Object.assign(last, { x: viewer.x, z: viewer.z, version: forest.version, cutVersion: cutVersion(), time: 0 });
  for (const layer of allLayers) layer.near.count = layer.far.count = 0;
  stumps.count = 0;
  for (const tree of forest.near(viewer.x, viewer.z, view.far)) {
    if (cutting.has(tree.id)) continue;
    const growth = growthOf(tree, now),
      far = (tree.x - viewer.x) ** 2 + (tree.z - viewer.z) ** 2 > NEAR * NEAR,
      layer = (tree.golden ? goldenLayers : layers)[tree.kind][far ? 'far' : 'near'];
    if (growth <= 0) {
      if (!far) place(stumps, tree.x, tree.z, tree.yaw, tree.r / 0.35);
    } else if (layer.count < layer.instanceMatrix.count) place(layer, tree.x, tree.z, tree.yaw, tree.scale * (growth < 1 ? SAPLING_MIN + (1 - SAPLING_MIN) * growth : 1));
  }
  for (const mesh of [...allLayers.flatMap(l => [l.near, l.far]), stumps]) mesh.instanceMatrix.needsUpdate = true;
}

/* ---------- árvore caindo e árvore arrancada ---------- */
const animations = [];
function treeMesh(tree) {
  const pivot = new THREE.Group(),
    mesh = new THREE.Mesh(modelFor(tree).near, vcMat);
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
  const pivot = releaseCutTree(tree) || treeMesh(tree),
    away = new THREE.Vector3(tree.x - from.x, 0, tree.z - from.z).normalize(),
    axis = new THREE.Vector3(away.z, 0, -away.x); // horizontal, de lado para a queda
  animations.push({ pivot, age: 0, kind: 'fall', axis, onLand, landed: false });
}

/** A árvore sai do chão e voa encolhendo até `to` (a caçamba do veículo). */
export function liftTree(tree, to) {
  animations.push({ pivot: releaseCutTree(tree) || treeMesh(tree), age: 0, kind: 'lift', from: new THREE.Vector3(tree.x, heightAt(tree.x, tree.z), tree.z), to: to.clone() });
}

export function updateTreeAnimations(dt) {
  for (let i = animations.length - 1; i >= 0; i--) {
    const a = animations[i];
    a.age += dt;
    const done = a.kind === 'fall' ? animateFall(a) : animateLift(a);
    if (done) {
      removeTreeModel(a.pivot);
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
