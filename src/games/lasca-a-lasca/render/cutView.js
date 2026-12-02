/**
 * As árvores em corte. Saem da floresta instanciada e ganham um modelo próprio: a copa de sempre e um
 * tronco com entalhe de verdade (em cunha, do lado e na altura onde a ferramenta bate), que fica mais
 * fundo conforme a madeira acaba. A cada golpe a árvore treme; puxada por veículo, treme cada vez mais.
 * Quando cai, o modelo entalhado vai para a animação da queda (render/forestView.js).
 */
import { merge, CY, vcMat } from '../../../shared/three/materials.js';
import { addOutline } from '../../../shared/three/toon.js';
import { heightAt } from '../world/terrain.js';
import { scene } from './scene.js';
import { MODELS } from './treeModels.js';

const UP = new THREE.Vector3(0, 1, 0);
const NOTCH = {
  below: 0.6, // m de tronco detalhado abaixo do teto do entalhe
  above: 0.28, // e acima dele
  row: 0.04, // m entre as fileiras de vértices do trecho detalhado
  radial: 32,
  roofEdge: 0.035, // o teto do entalhe é quase reto
  minDepth: 0.2, // fração do raio: o entalhe já aparece no primeiro golpe…
  maxDepth: 0.8, // …e chega a 80% do tronco quando a árvore cai
  steps: 80, // o entalhe é refeito só quando muda 1/80 da profundidade máxima
  lowest: 0.7, // altura mínima (m) do entalhe
  fallback: 1.1 // altura (m) do entalhe de quem ainda não levou golpe nesta sessão (árvore cortada num save)
};
const SHAKE = { decay: 6, frequency: 24, max: 0.09 };
const SHAKE_ONLY_FOR = 1.2; // s que uma árvore só sacudida (sem entalhe) continua fora da floresta instanciada
/* madeira nova bem clara (um pouco acima de 1: continua clara mesmo na sombra), o teto mais escuro */
const CUT_WOOD = new THREE.Color(0xf6dca6).multiplyScalar(1.25),
  CUT_ROOF = new THREE.Color(0xc79a5e);

const tracked = new Map(); // id da árvore → em corte
let version = 0; // muda quando entra ou sai árvore (a floresta instanciada refaz as listas)

export const cutVersion = () => version;

const isWounded = tree => !tree.felledAt && tree.wood < tree.maxWood;

/** Raio do tronco (em unidades do modelo) na altura y. */
const radiusAt = (trunk, y) => trunk.radius * (1 - 0.3 * Math.min(1, y / trunk.height));

/**
 * O tronco em três partes: a de baixo e a de cima lisas, e o trecho do entalhe detalhado, que pode ser
 * deformado. No trecho detalhado o entalhe é montado virado para -z (a emenda do cilindro fica atrás).
 * roof: altura do teto do entalhe (uma fileira de vértices cai exatamente nele).
 */
function buildTrunk(trunk, roof) {
  const bottom = roof - NOTCH.below,
    top = roof + NOTCH.above,
    rows = Math.max(2, Math.round((top - bottom) / NOTCH.row)),
    group = new THREE.Group(),
    smooth = (from, to) => [CY(radiusAt(trunk, to), radiusAt(trunk, from), to - from, 12), trunk.bark, 0, (from + to) / 2, 0];
  const plain = [];
  if (bottom > 0.01) plain.push(smooth(0, bottom));
  if (trunk.height - top > 0.01) plain.push(smooth(top, trunk.height));
  if (plain.length) group.add(ownMesh(merge(plain)));

  const geometry = new THREE.CylinderGeometry(radiusAt(trunk, top), radiusAt(trunk, bottom), top - bottom, NOTCH.radial, rows, true);
  geometry.translate(0, (bottom + top) / 2 - roof, 0); // y = 0 no teto do entalhe
  const colors = new Float32Array(geometry.attributes.position.count * 3),
    bark = new THREE.Color(trunk.bark);
  for (let i = 0; i < colors.length; i += 3) bark.toArray(colors, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const band = ownMesh(geometry);
  band.position.y = roof;
  band.userData.rest = geometry.attributes.position.array.slice();
  band.userData.bark = bark;
  band.userData.roofRadius = radiusAt(trunk, roof);
  group.add(band);
  return { group, band };
}
function ownMesh(geometry) {
  const mesh = new THREE.Mesh(geometry, vcMat);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.own = true; // geometria só desta árvore: descartada junto com ela
  return mesh;
}

/**
 * Entalhe em cunha: teto quase reto em y = 0 e piso inclinado descendo até a casca (a face clara fica
 * virada para o céu e para quem olha de cima). depth = fração do raio. O trecho detalhado está virado
 * para -z: o que passa do plano de corte é empurrado de volta para ele.
 */
function carve(band, depth) {
  const position = band.geometry.attributes.position,
    color = band.geometry.attributes.color,
    rest = band.userData.rest;
  const cut = depth * band.userData.roofRadius,
    opening = Math.max(0.14, cut * 1.15);
  for (let i = 0; i < position.count; i++) {
    const x = rest[i * 3],
      y = rest[i * 3 + 1],
      z = rest[i * 3 + 2],
      radius = Math.hypot(x, z),
      profile = y <= 0 ? Math.max(0, 1 + y / opening) : Math.max(0, 1 - y / NOTCH.roofEdge),
      plane = radius - cut * profile,
      inside = cut > 0 && profile > 0 && -z > plane;
    position.setXYZ(i, x, y, inside ? -plane : z);
    const paint = !inside ? band.userData.bark : Math.abs(y) < 1e-4 ? CUT_ROOF : CUT_WOOD;
    color.setXYZ(i, paint.r, paint.g, paint.b);
  }
  position.needsUpdate = color.needsUpdate = true;
  band.geometry.computeVertexNormals();
}

/**
 * Tira a árvore da floresta instanciada e monta o modelo dela. mark = { height, facing, real }: altura do
 * teto do entalhe (m acima do chão), de que lado ele fica (direção horizontal, no mundo) e se veio de um
 * golpe de verdade (senão, o primeiro golpe muda o entalhe de lugar).
 */
function track(tree, mark) {
  const model = MODELS[tree.kind],
    pivot = new THREE.Group(), // na base da árvore; inclina quando ela treme
    body = new THREE.Group(); // com o giro e o tamanho da árvore
  const roof = Math.min(model.trunk.height - NOTCH.above, Math.max(NOTCH.lowest, mark.height) / tree.scale),
    trunk = buildTrunk(model.trunk, roof),
    crown = new THREE.Mesh(model.crown, vcMat),
    local = mark.facing.clone().applyAxisAngle(UP, -tree.yaw);
  crown.castShadow = true;
  trunk.band.rotation.y = Math.atan2(-local.x, -local.z); // -z do trecho detalhado aponta para o lado do golpe
  body.add(crown, trunk.group);
  body.rotation.y = tree.yaw;
  body.scale.setScalar(tree.scale);
  addOutline(body);
  pivot.add(body);
  pivot.position.set(tree.x, heightAt(tree.x, tree.z) - 0.05, tree.z);
  scene.add(pivot);
  const entry = { tree, pivot, band: trunk.band, marked: !!mark.real, depthStep: -1, shake: { axis: new THREE.Vector3(1, 0, 0), amplitude: 0, age: 0 }, lastShake: -Infinity, clock: 0 };
  tracked.set(tree.id, entry);
  version++;
  return entry;
}

function untrack(entry, { keepInScene = false } = {}) {
  tracked.delete(entry.tree.id);
  version++;
  if (!keepInScene) removeTreeModel(entry.pivot);
}

/** Tira da cena um modelo de árvore e descarta as geometrias que eram só dele (o tronco entalhado). */
export function removeTreeModel(pivot) {
  scene.remove(pivot);
  pivot.traverse(node => {
    if (node.userData.own || node.parent?.userData.own) node.geometry.dispose();
  });
}

const facingFrom = (tree, from) => {
  const facing = new THREE.Vector3(from.x - tree.x, 0, from.z - tree.z);
  return facing.lengthSq() > 1e-6 ? facing.normalize() : new THREE.Vector3(Math.sin(tree.yaw), 0, Math.cos(tree.yaw));
};
/* sem golpe para saber o lado: virado para a fábrica, de onde o jogador costuma vir */
const FACTORY = { x: 0, z: 0 };
const guessedMark = (tree, from = FACTORY) => ({ height: NOTCH.fallback, facing: facingFrom(tree, from), real: false });

/** Primeiro golpe numa árvore: o entalhe fica na altura do golpe (hit) e virado para quem bate (from). */
export function markCut(tree, hit, from) {
  const entry = tracked.get(tree.id);
  if (entry?.marked) return;
  if (entry) untrack(entry);
  track(tree, { height: hit.y - heightAt(tree.x, tree.z), facing: facingFrom(tree, from), real: true });
}

/** Um golpe (ou um puxão): a árvore treme para longe de from, mais forte quanto maior strength (rad). */
export function shakeTree(tree, from, strength) {
  const entry = tracked.get(tree.id) || track(tree, guessedMark(tree, from)),
    { shake } = entry,
    away = facingFrom(tree, from).negate();
  shake.amplitude = Math.min(SHAKE.max, shake.amplitude * Math.exp(-SHAKE.decay * shake.age) + strength);
  shake.age = 0;
  shake.axis.set(away.z, 0, -away.x); // horizontal, de lado para o tremor: o topo vai para longe de from
  entry.lastShake = entry.clock;
}

/**
 * Árvores perto (até onde a floresta tem modelo detalhado) que já levaram golpes ganham o modelo próprio;
 * as que caíram, cresceram de novo ou ficaram longe voltam para a floresta. Devolve os ids em corte.
 */
export function syncCutTrees(nearby) {
  const present = new Set();
  for (const tree of nearby) {
    present.add(tree.id);
    if (isWounded(tree) && !tracked.has(tree.id)) track(tree, guessedMark(tree));
  }
  for (const entry of [...tracked.values()]) if (entry.tree.felledAt || !present.has(entry.tree.id)) untrack(entry);
  return new Set(tracked.keys());
}

/** A árvore caiu: o modelo entalhado (ou null) passa para quem anima a queda. */
export function releaseCutTree(tree) {
  const entry = tracked.get(tree.id);
  if (!entry) return null;
  untrack(entry, { keepInScene: true });
  entry.pivot.quaternion.identity();
  return entry.pivot;
}

/** Todo quadro: entalhe acompanhando a madeira que sobrou e o tremor diminuindo. */
export function updateCutTrees(dt) {
  for (const entry of [...tracked.values()]) {
    const { tree, shake } = entry;
    entry.clock += dt;
    if (!isWounded(tree) && entry.clock - entry.lastShake > SHAKE_ONLY_FOR) {
      untrack(entry);
      continue;
    }
    const damage = isWounded(tree) ? 1 - tree.wood / tree.maxWood : 0,
      depth = damage > 0 ? NOTCH.minDepth + (NOTCH.maxDepth - NOTCH.minDepth) * Math.sqrt(damage) : 0,
      step = Math.round((depth / NOTCH.maxDepth) * NOTCH.steps);
    if (step !== entry.depthStep) {
      entry.depthStep = step;
      carve(entry.band, depth);
    }
    shake.age += dt;
    const angle = shake.amplitude * Math.exp(-SHAKE.decay * shake.age) * Math.sin(SHAKE.frequency * shake.age);
    entry.pivot.quaternion.setFromAxisAngle(shake.axis, angle);
  }
}
