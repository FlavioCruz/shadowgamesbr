/**
 * As rochas na tela: para cada tipo, algumas formas (esferas amassadas, de faces chatas) com pintas e
 * veios coloridos, desenhadas em lote. A rocha no laser sai do lote e ganha um modelo próprio que esquenta
 * (laranja, depois branco) conforme a carga; na sobrecarga, pisca em vermelho.
 */
import { createRng } from '../../../shared/arcade/math.js';
import { ROCKS } from '../config.js';
import { SHAPE_COUNT, rockCenter } from '../world/rocks.js';
import { scene } from './scene.js';

/* a cor dos veios de cada tipo de rocha (o que tem dentro, mais ou menos) */
const VEIN = { arenito: 0xd9783a, basalto: 0x9fc0dc, granito: 0xe8eef6, obsidiana: 0x5ff2ff };

/** Uma forma de rocha: icosaedro amassado pelo sorteio, de faces chatas, com pintas e veios. */
function rockGeometry(kind, shape) {
  const rng = createRng(shape * 131 + kind.length * 17 + 5),
    base = new THREE.IcosahedronGeometry(1, 2),
    position = base.attributes.position,
    bumps = Array.from({ length: 5 }, () => ({ dir: new THREE.Vector3(rng() - 0.5, rng() - 0.3, rng() - 0.5).normalize(), amount: 0.12 + rng() * 0.22 })),
    stretch = new THREE.Vector3(0.85 + rng() * 0.5, 0.65 + rng() * 0.3, 0.85 + rng() * 0.5),
    v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const n = v.clone().normalize();
    let r = 1;
    for (const bump of bumps) r += bump.amount * Math.max(0, n.dot(bump.dir)) ** 3;
    r += (rng() - 0.5) * 0.08;
    v.copy(n).multiplyScalar(r).multiply(stretch);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  const geometry = base.toNonIndexed(); // faces chatas
  geometry.computeVertexNormals();
  const def = ROCKS[kind],
    color = new THREE.Color(def.color),
    speck = new THREE.Color(def.speck),
    vein = new THREE.Color(VEIN[kind]),
    colors = new Float32Array(geometry.attributes.position.count * 3),
    p = geometry.attributes.position;
  for (let f = 0; f < p.count; f += 3) {
    // uma cor por face: pedra, pinta ou veio (faixas finas inclinadas)
    const cx = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3,
      cy = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3,
      cz = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3,
      band = Math.abs(Math.sin(cx * 3.1 + cy * 4.3 + cz * 1.7 + shape)),
      paint = band < 0.16 ? vein : rng() < 0.22 ? speck : color;
    for (let k = 0; k < 3; k++) paint.toArray(colors, (f + k) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  base.dispose();
  return geometry;
}

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
export const GEOMETRIES = Object.fromEntries(Object.keys(ROCKS).map(kind => [kind, Array.from({ length: SHAPE_COUNT }, (_, s) => rockGeometry(kind, s))]));

const batches = {}; // `${kind}:${shape}` → InstancedMesh
const dummy = new THREE.Object3D();
let shownVersion = -1,
  focused = null; // { rock, mesh }

/** Monta os lotes (uma vez) com a capacidade de cada tipo e forma. */
export function buildRocks(field) {
  const counts = {};
  for (const rock of field.rocks) counts[`${rock.kind}:${rock.shape}`] = (counts[`${rock.kind}:${rock.shape}`] || 0) + 1;
  for (const [key, count] of Object.entries(counts)) {
    const [kind, shape] = key.split(':'),
      mesh = new THREE.InstancedMesh(GEOMETRIES[kind][+shape], material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh); // (sem contorno: nas faces chatas ele vira um aramado)
    batches[key] = mesh;
  }
}

function place(rock) {
  const c = rockCenter(rock);
  dummy.position.set(c.x, c.y, c.z);
  dummy.rotation.set(0, rock.yaw, 0);
  dummy.scale.setScalar(rock.size);
  dummy.updateMatrix();
}

/** Refaz os lotes quando alguma rocha quebrou ou voltou (ou mudou a que está no laser). */
export function updateRocks(field) {
  if (field.version === shownVersion) return;
  shownVersion = field.version;
  for (const mesh of Object.values(batches)) mesh.count = 0;
  for (const rock of field.rocks) {
    if (rock.minedAt || rock === focused?.rock) continue;
    const mesh = batches[`${rock.kind}:${rock.shape}`];
    place(rock);
    mesh.setMatrixAt(mesh.count++, dummy.matrix);
  }
  for (const mesh of Object.values(batches)) mesh.instanceMatrix.needsUpdate = true;
}

/** A rocha no laser (ou null): sai do lote e ganha um modelo próprio, que pode esquentar. */
export function focusRock(rock, field) {
  if (focused?.rock === rock) return;
  if (focused) {
    scene.remove(focused.mesh);
    focused.mesh.material.dispose();
  }
  focused = null;
  if (rock) {
    const mesh = new THREE.Mesh(GEOMETRIES[rock.kind][rock.shape], new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000 }));
    mesh.castShadow = mesh.receiveShadow = true;
    place(rock);
    mesh.position.copy(dummy.position);
    mesh.rotation.copy(dummy.rotation);
    mesh.scale.copy(dummy.scale);
    scene.add(mesh);
    focused = { rock, mesh, base: dummy.position.clone() };
  }
  shownVersion = -1; // o lote precisa tirar (ou devolver) a rocha
  updateRocks(field);
}

const HOT = new THREE.Color(0xff6a1a),
  WHITE = new THREE.Color(0xfff2c8),
  RED = new THREE.Color(0xff2020);
/** Esquenta a rocha no laser: charge de 0 a 1; zone 'over' pisca em vermelho e treme. */
export function heatRock(charge, zone, time) {
  if (!focused) return;
  const emissive = focused.mesh.material.emissive,
    k = Math.min(1, charge * 1.1);
  emissive.copy(HOT).lerp(WHITE, Math.max(0, k - 0.6) / 0.4).multiplyScalar(k * 0.75);
  if (zone === 'over' && Math.sin(time * 30) > 0) emissive.copy(RED).multiplyScalar(0.9);
  const shake = zone === 'over' ? 0.04 : charge * 0.012;
  focused.mesh.position.set(focused.base.x + (Math.random() - 0.5) * shake, focused.base.y + (Math.random() - 0.5) * shake, focused.base.z + (Math.random() - 0.5) * shake);
}
