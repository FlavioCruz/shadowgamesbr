/**
 * O chão: uma malha grossa (um vértice a cada 4 m) com a altura e a cor de world/terrain.js e, onde uma
 * rocha estourou, blocos de 16 m bem detalhados (um vértice a cada 40 cm) que mostram a cratera. Embaixo
 * desses blocos a malha grossa é afundada (fica escondida); nas bordas que encostam na malha grossa o
 * bloco segue exatamente a malha grossa, sem fresta.
 */
import { heightAt, groundColor } from '../world/terrain.js';
import { WORLD } from '../config.js';
import { scene } from './scene.js';

const SIZE = (WORLD.radius + 140) * 2;
const SEGMENTS = 240;
const CELL = SIZE / SEGMENTS; // 4 m
const HALF = SIZE / 2;
const TILE = 16; // m (4 células da malha grossa)
const DETAIL = 40; // células por bloco detalhado (40 cm)
const BLEND = 3; // m de transição até a malha grossa nas bordas
const SINK = 8; // m que a malha grossa afunda embaixo dos blocos

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const geometry = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
geometry.rotateX(-Math.PI / 2);
const positions = geometry.attributes.position,
  colors = new Float32Array(positions.count * 3),
  original = new Float32Array(positions.count); // a altura de cada vértice grosso antes de afundar
for (let i = 0; i < positions.count; i++) {
  const x = positions.getX(i),
    z = positions.getZ(i);
  original[i] = heightAt(x, z);
  positions.setY(i, original[i]);
  colors.set(groundColor(x, z), i * 3);
}
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
geometry.computeVertexNormals();
const ground = new THREE.Mesh(geometry, material);
ground.receiveShadow = true;
scene.add(ground);

const vertexIndex = (ix, iz) => iz * (SEGMENTS + 1) + ix;
/** A altura da malha grossa em (x, z), como o triângulo dela desenha (com as alturas originais). */
function coarseAt(x, z) {
  const fx = (x + HALF) / CELL,
    fz = (z + HALF) / CELL,
    ix = Math.min(SEGMENTS - 1, Math.max(0, Math.floor(fx))),
    iz = Math.min(SEGMENTS - 1, Math.max(0, Math.floor(fz))),
    u = fx - ix,
    v = fz - iz,
    a = original[vertexIndex(ix, iz)],
    b = original[vertexIndex(ix, iz + 1)],
    c = original[vertexIndex(ix + 1, iz + 1)],
    d = original[vertexIndex(ix + 1, iz)];
  // a PlaneGeometry divide cada célula pela diagonal de (x0, z1) a (x1, z0)
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}

/* ---------- blocos detalhados ---------- */
const tiles = new Map(); // "tx,tz" → malha
const tileKey = (tx, tz) => `${tx},${tz}`;
const isDetailed = (tx, tz) => tiles.has(tileKey(tx, tz));
const smooth = t => t * t * (3 - 2 * t);

/** Peso do chão detalhado em (x, z) do bloco: 0 onde encosta na malha grossa, 1 longe das bordas. */
function blendWeight(tx, tz, x, z) {
  const x0 = tx * TILE,
    z0 = tz * TILE;
  let d = Infinity;
  if (!isDetailed(tx - 1, tz)) d = Math.min(d, x - x0);
  if (!isDetailed(tx + 1, tz)) d = Math.min(d, x0 + TILE - x);
  if (!isDetailed(tx, tz - 1)) d = Math.min(d, z - z0);
  if (!isDetailed(tx, tz + 1)) d = Math.min(d, z0 + TILE - z);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    if (!isDetailed(tx + dx, tz + dz)) d = Math.min(d, Math.hypot(x - (x0 + (dx > 0 ? TILE : 0)), z - (z0 + (dz > 0 ? TILE : 0))));
  return smooth(Math.min(1, Math.max(0, d / BLEND)));
}

function buildTile(tx, tz) {
  const key = tileKey(tx, tz);
  if (tiles.get(key)?.mesh) {
    scene.remove(tiles.get(key).mesh);
    tiles.get(key).mesh.geometry.dispose();
  }
  const g = new THREE.PlaneGeometry(TILE, TILE, DETAIL, DETAIL);
  g.rotateX(-Math.PI / 2);
  g.translate(tx * TILE + TILE / 2, 0, tz * TILE + TILE / 2);
  const p = g.attributes.position,
    c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      w = blendWeight(tx, tz, x, z),
      exact = heightAt(x, z);
    p.setY(i, w >= 1 ? exact : coarseAt(x, z) + (exact - coarseAt(x, z)) * w);
    c.set(groundColor(x, z), i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  scene.add(mesh);
  tiles.set(key, { mesh });
}

/** Afunda os vértices grossos que só tocam blocos detalhados (os da borda continuam no lugar). */
function sinkCoarse(tx, tz) {
  const first = Math.round((tx * TILE + HALF) / CELL),
    firstZ = Math.round((tz * TILE + HALF) / CELL),
    span = TILE / CELL;
  for (let ix = first; ix <= first + span; ix++)
    for (let iz = firstZ; iz <= firstZ + span; iz++) {
      if (ix < 0 || iz < 0 || ix > SEGMENTS || iz > SEGMENTS) continue;
      const x = ix * CELL - HALF,
        z = iz * CELL - HALF,
        // os blocos que tocam este vértice (1, 2 ou 4)
        touching = [];
      for (const ox of x % TILE === 0 ? [-1, 0] : [0]) for (const oz of z % TILE === 0 ? [-1, 0] : [0]) touching.push([Math.floor(x / TILE) + ox, Math.floor(z / TILE) + oz]);
      const all = touching.every(([a, b]) => isDetailed(a, b)),
        i = vertexIndex(ix, iz);
      positions.setY(i, all ? original[i] - SINK : original[i]);
    }
  positions.needsUpdate = true;
}

/**
 * Crateras novas ({ x, z, r }) já somadas no terreno: os blocos em volta viram detalhados (e os vizinhos
 * detalhados são refeitos, para as bordas continuarem certas).
 */
export function showCraters(craters) {
  const fresh = new Set();
  for (const c of craters) {
    const reach = c.r * 1.45 + BLEND + 1;
    for (let tx = Math.floor((c.x - reach) / TILE); tx <= Math.floor((c.x + reach) / TILE); tx++)
      for (let tz = Math.floor((c.z - reach) / TILE); tz <= Math.floor((c.z + reach) / TILE); tz++) {
        if (!isDetailed(tx, tz)) tiles.set(tileKey(tx, tz), {});
        fresh.add(tileKey(tx, tz));
      }
  }
  const rebuild = new Set(fresh);
  for (const key of fresh) {
    const [tx, tz] = key.split(',').map(Number);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (isDetailed(tx + dx, tz + dz)) rebuild.add(tileKey(tx + dx, tz + dz));
  }
  for (const key of rebuild) {
    const [tx, tz] = key.split(',').map(Number);
    buildTile(tx, tz);
    sinkCoarse(tx, tz);
  }
  geometry.computeVertexNormals();
}
