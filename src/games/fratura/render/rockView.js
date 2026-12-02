/**
 * As rochas na tela: para cada tipo, algumas formas (pedras amassadas, lajes achatadas, pedras com
 * cristais, cachos de cubos, meteoritos esburacados; de faces chatas) com pintas e veios coloridos,
 * desenhadas em lote. A rocha no laser sai do lote e ganha um modelo próprio que esquenta
 * (laranja, depois branco) conforme a carga; na sobrecarga, pisca em vermelho.
 */
import { createRng } from '../../../shared/arcade/math.js';
import { ROCKS } from '../config.js';
import { SHAPE_COUNT, rockCenter } from '../world/rocks.js';
import { scene } from './scene.js';

/* deformação de cada formato: bumps = calombos (negativos = buracos), stretch = achatamento */
const STYLE = {
  boulder: { bumps: [0.12, 0.34], pits: 0, stretchY: [0.65, 0.95], veins: 0.16 },
  slab: { bumps: [0.08, 0.2], pits: 0, stretchY: [0.42, 0.58], veins: 0.12 },
  crystal: { bumps: [0.05, 0.15], pits: 0, stretchY: [0.55, 0.75], veins: 0.1 },
  pitted: { bumps: [0.02, 0.08], pits: 6, stretchY: [0.8, 0.95], veins: 0.06 },
  cubic: null
};

/** A geometria sem índice (cada face com os próprios vértices: faces chatas). */
const flat = g => (g.index ? g.toNonIndexed() : g);
/** Junta geometrias sem índice que já têm cor (as faces continuam chatas). */
function concat(list) {
  const total = list.reduce((n, g) => n + g.attributes.position.count, 0),
    out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const array = new Float32Array(total * 3);
    let offset = 0;
    for (const g of list) {
      array.set(g.attributes[name].array, offset);
      offset += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(array, 3));
  }
  list.forEach(g => g.dispose());
  return out;
}
/** Pinta uma geometria sem índice face por face: fn(centro da face) → cor. */
function paintFaces(geometry, fn) {
  const p = geometry.attributes.position,
    colors = new Float32Array(p.count * 3),
    center = new THREE.Vector3();
  for (let f = 0; f < p.count; f += 3) {
    center.set((p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3, (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3, (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3);
    const color = fn(center);
    for (let k = 0; k < 3; k++) color.toArray(colors, (f + k) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Um número de 0 a 1 que só depende da direção (e da forma): o mesmo para vértices no mesmo lugar. */
function grain(n, seed) {
  const h = Math.sin(Math.round(n.x * 1e4) * 12.9898 + Math.round(n.y * 1e4) * 78.233 + Math.round(n.z * 1e4) * 37.719 + seed) * 43758.5453;
  return h - Math.floor(h);
}

/** O corpo da pedra: icosaedro amassado pelo sorteio (calombos, buracos, achatamento), de faces chatas. */
function bodyGeometry(style, rng) {
  const seed = rng() * 100;
  const base = new THREE.IcosahedronGeometry(1, 2),
    position = base.attributes.position,
    bumps = Array.from({ length: 5 }, () => ({ dir: new THREE.Vector3(rng() - 0.5, rng() - 0.3, rng() - 0.5).normalize(), amount: style.bumps[0] + rng() * (style.bumps[1] - style.bumps[0]) })),
    pits = Array.from({ length: style.pits }, () => ({ dir: new THREE.Vector3(rng() - 0.5, rng() * 0.8, rng() - 0.5).normalize(), amount: 0.12 + rng() * 0.1 })),
    stretch = new THREE.Vector3(0.85 + rng() * 0.45, style.stretchY[0] + rng() * (style.stretchY[1] - style.stretchY[0]), 0.85 + rng() * 0.45),
    v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const n = v.clone().normalize();
    let r = 1;
    for (const bump of bumps) r += bump.amount * Math.max(0, n.dot(bump.dir)) ** 3;
    for (const pit of pits) r -= pit.amount * Math.max(0, (n.dot(pit.dir) - 0.9) / 0.1);
    r += (grain(n, seed) - 0.5) * 0.08; // (pela posição: os vértices que se encostam andam juntos, sem fresta)
    v.copy(n).multiplyScalar(r).multiply(stretch);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  const geometry = flat(base); // faces chatas
  geometry.computeVertexNormals();
  if (geometry !== base) base.dispose();
  return geometry;
}

/** Cristais saindo da pedra (prismas de 6 lados com ponta), na cor dos veios. */
function crystals(rng, color) {
  const list = [],
    count = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < count; i++) {
    const length = 0.5 + rng() * 0.7,
      radius = 0.09 + rng() * 0.08,
      prism = new THREE.CylinderGeometry(radius, radius, length, 6),
      tip = new THREE.ConeGeometry(radius, radius * 2.2, 6);
    tip.translate(0, length / 2 + radius * 1.1, 0);
    const one = concat([paintFaces(flat(prism), () => color), paintFaces(flat(tip), () => color)]);
    const dir = new THREE.Vector3(rng() - 0.5, 0.4 + rng(), rng() - 0.5).normalize();
    one.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)));
    one.translate(dir.x * (0.45 + length / 2), dir.y * (0.35 + length / 2) - 0.05, dir.z * (0.45 + length / 2));
    one.computeVertexNormals();
    list.push(one);
  }
  return list;
}

/** Pirita: um cacho de cubos. */
function cubes(rng, paint) {
  const list = [],
    count = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < count; i++) {
    const size = i === 0 ? 1.1 : 0.45 + rng() * 0.45,
      box = flat(new THREE.BoxGeometry(size, size, size));
    box.rotateY(rng() * Math.PI);
    box.rotateX((rng() - 0.5) * 0.6);
    if (i) box.translate((rng() - 0.5) * 1.1, size * 0.3 + rng() * 0.3, (rng() - 0.5) * 1.1);
    box.computeVertexNormals();
    list.push(paintFaces(box, paint));
  }
  return concat(list);
}

/** Uma forma de rocha do tipo `kind` (cada `shape` sorteia uma diferente), com pintas e veios. */
function rockGeometry(kind, shape) {
  const def = ROCKS[kind],
    rng = createRng(shape * 131 + kind.length * 17 + kind.charCodeAt(0) * 7 + 5),
    color = new THREE.Color(def.color),
    speck = new THREE.Color(def.speck),
    vein = new THREE.Color(def.vein),
    style = STYLE[def.style];
  if (!style) return cubes(rng, () => (rng() < 0.25 ? speck : rng() < 0.15 ? vein : color));
  const body = paintFaces(bodyGeometry(style, rng), c => {
    // uma cor por face: pedra, pinta ou veio (faixas finas inclinadas)
    const band = Math.abs(Math.sin(c.x * 3.1 + c.y * 4.3 + c.z * 1.7 + shape));
    return band < style.veins ? vein : rng() < 0.22 ? speck : color;
  });
  return def.style === 'crystal' ? concat([body, ...crystals(rng, vein)]) : body;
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
