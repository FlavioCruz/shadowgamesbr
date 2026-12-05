/**
 * Os objetos 3D de um bloco: terreno, prédios (e pontes, túneis, muralhas), ruas, árvores, candeeiros e
 * carros estacionados. Poucas chamadas de desenho por bloco: uma malha por material e instâncias para o
 * que se repete.
 */
import * as THREE from 'three';
import { CHUNK } from '../data/geo.ts';
import { GROUND, ROAD, DETAIL, type ChunkData, type MeshData } from '../data/format.ts';
import { URBAN } from '../render/shaders.ts';
import { CAST } from '../render/shadows.ts';

export interface Kit {
  building: THREE.Material;
  terrain: THREE.Material;
  road: THREE.Material;
  prop: THREE.Material;
  sway: THREE.Material;
  tree: THREE.Material;
  treeDepth: THREE.Material;
  /** [espécie][perto, longe]: plátano e pinheiro-manso. */
  trees: [THREE.BufferGeometry, THREE.BufferGeometry][];
  lamp: THREE.BufferGeometry;
  wallLamp: THREE.BufferGeometry;
  /** Pilarete, papeleira, banco, semáforo, abrigo de autocarro, MUPI (os códigos 2 a 7 dos candeeiros). */
  street: THREE.BufferGeometry[];
  /** Os pormenores dos prédios por tipo (DETAIL) e os materiais dos letreiros e dos cartazes. */
  details: THREE.BufferGeometry[];
  signMat: THREE.Material;
  adMat: THREE.Material;
  /** Material dos objetos com cor por instância (toldos). O three r128 não recompila o programa quando a
   * cor por instância aparece: um material partilhado com objetos sem cor ficava sempre branco. */
  propTinted: THREE.Material;
  car: THREE.BufferGeometry;
  carMat: THREE.Material;
}

/** Carro estacionado: onde está e que cor tem (para o jogador poder levá-lo). */
export interface Parked {
  x: number;
  y: number;
  z: number;
  yaw: number;
  color: THREE.Color;
  index: number;
  taken: boolean;
}

export interface ChunkView {
  group: THREE.Group;
  parked: Parked[];
  parkedMesh: THREE.InstancedMesh | null;
  /** As lanternas dos candeeiros (x, y, z do mundo), para a luz à noite. */
  lights: Float32Array;
  /** Os pormenores (como no bloco: x, y, z locais, rotação, tipo, tamanho) e a origem do bloco. */
  details: Float32Array;
  origin: [number, number];
  /** O grafo das vias do bloco (nós em coordenadas locais). */
  graph: ChunkData['graph'];
  triangles: number;
  /** Troca as árvores de perto pelas de longe conforme a distância da câmara ao bloco. */
  lod(x: number, z: number): void;
  dispose(): void;
}

const GROUND_COLOR: Record<number, [number, number, number]> = {
  [GROUND.urban]: URBAN as [number, number, number],
  [GROUND.grass]: [0.3, 0.42, 0.2],
  [GROUND.sand]: [0.72, 0.65, 0.5],
  [GROUND.rock]: [0.45, 0.43, 0.4],
  [GROUND.forest]: [0.2, 0.3, 0.15],
  [GROUND.water]: [0.25, 0.24, 0.2]
};

const CAR_COLORS = [0xd8d8d4, 0x1f2023, 0x8c9096, 0x23364f, 0x7a1c1c, 0xb8b2a2, 0x2c4a3a, 0x4a4f57, 0xe0c060, 0x5a6c88];

function meshGeometry(m: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
  g.setAttribute('nor', new THREE.BufferAttribute(m.nor, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2));
  g.setAttribute('attr', new THREE.BufferAttribute(m.attr, 4, false));
  g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  g.computeBoundingSphere();
  return g;
}

function terrainGeometry(c: ChunkData): THREE.BufferGeometry {
  const t = c.terrain!;
  const n = t.n,
    step = t.step;
  const pos = new Float32Array(n * n * 3),
    nor = new Float32Array(n * n * 3),
    col = new Float32Array(n * n * 3);
  const H = (i: number, j: number) => t.heights[Math.max(0, Math.min(n - 1, i)) + n * Math.max(0, Math.min(n - 1, j))] / 100;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + n * j;
      pos[k * 3] = i * step;
      pos[k * 3 + 1] = t.heights[k] / 100;
      pos[k * 3 + 2] = j * step;
      const dx = H(i + 1, j) - H(i - 1, j),
        dz = H(i, j + 1) - H(i, j - 1);
      const l = Math.hypot(dx, 2 * step, dz);
      nor[k * 3] = -dx / l;
      nor[k * 3 + 1] = (2 * step) / l;
      nor[k * 3 + 2] = -dz / l;
      const g = GROUND_COLOR[t.ground[k]] ?? GROUND_COLOR[GROUND.urban];
      col[k * 3] = g[0];
      col[k * 3 + 1] = g[1];
      col[k * 3 + 2] = g[2];
    }
  const idx: number[] = [];
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const cell = i + (n - 1) * j;
      if (t.holes[cell >> 3] & (1 << (cell & 7))) continue;
      const a = i + n * j,
        b = a + 1,
        d = a + n,
        e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function hash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Lugares de estacionamento ao longo das ruas residenciais e terciárias (estáveis entre visitas). */
function parkingSpots(c: ChunkData, surface: (x: number, z: number) => number | null): Omit<Parked, 'index' | 'taken'>[] {
  const g = c.graph;
  if (!g) return [];
  const out: Omit<Parked, 'index' | 'taken'>[] = [];
  const ox = c.cx * CHUNK,
    oz = c.cz * CHUNK;
  for (let e = 0; e < g.edges.length / 2; e++) {
    const cls = g.info[e * 4],
      lanes = g.info[e * 4 + 2];
    if (cls !== ROAD.residential && cls !== ROAD.tertiary && cls !== ROAD.service) continue;
    const a = g.edges[e * 2],
      b = g.edges[e * 2 + 1];
    const ax = g.nodes[a * 3] + ox,
      ay = g.nodes[a * 3 + 1],
      az = g.nodes[a * 3 + 2] + oz;
    const bx = g.nodes[b * 3] + ox,
      bz = g.nodes[b * 3 + 2] + oz;
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 14) continue;
    const tx = (bx - ax) / len,
      tz = (bz - az) / len;
    const half = cls === ROAD.service ? 2.2 : Math.max(2.6, lanes * 1.75 + 0.6);
    for (let s = 7; s + 7 < len; s += 6.5) {
      const r = hash(e * 131 + c.cx * 7919, Math.round(s) + c.cz * 104729);
      if (r > 0.22) continue;
      const side = r < 0.11 ? 1 : -1;
      const off = half - 1.05;
      const x = ax + tx * s - tz * off * side,
        z = az + tz * s + tx * off * side;
      const y = surface(x, z);
      if (y === null || Math.abs(y - ay) > 6) continue;
      const yaw = Math.atan2(-tx, -tz) + (side > 0 ? 0 : Math.PI);
      out.push({ x, y, z, yaw, color: new THREE.Color(CAR_COLORS[Math.floor(hash(e, Math.round(s * 3)) * CAR_COLORS.length)]) });
    }
  }
  return out;
}

export function buildChunkView(c: ChunkData, kit: Kit, surface: (x: number, z: number) => number | null): ChunkView {
  const group = new THREE.Group();
  group.position.set(c.cx * CHUNK, 0, c.cz * CHUNK);
  group.matrixAutoUpdate = false;
  group.updateMatrix();
  const geos: THREE.BufferGeometry[] = [];
  let triangles = 0;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, order = 0, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    if (cast) m.layers.enable(CAST);
    m.matrixAutoUpdate = false;
    m.renderOrder = order;
    group.add(m);
    geos.push(geo);
    triangles += (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
    return m;
  };
  if (c.terrain) add(terrainGeometry(c), kit.terrain);
  if (c.roads && c.roads.idx.length) add(meshGeometry(c.roads), kit.road, 1, false);
  if (c.buildings && c.buildings.idx.length) add(meshGeometry(c.buildings), kit.building);

  const dummy = new THREE.Object3D();
  const instances: THREE.InstancedMesh[] = [];
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, count: number, fill: (i: number) => void) => {
    if (!count) return null;
    const im = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      fill(i);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    im.matrixAutoUpdate = false;
    // as instâncias espalham-se pelo bloco inteiro (a esfera de recorte da geometria não serve)
    im.frustumCulled = false;
    im.layers.enable(CAST);
    group.add(im);
    instances.push(im);
    triangles += (((geo.index ? geo.index.count : geo.getAttribute('position').count) / 3) * count) | 0;
    return im;
  };
  // árvores (duas espécies, cada uma com a versão de perto e a de longe)
  const tr = c.trees;
  const near: THREE.InstancedMesh[] = [],
    far: THREE.InstancedMesh[] = [];
  for (const kind of [0, 1]) {
    const list: number[] = [];
    for (let i = 0; i < tr.length / 6; i++) if (tr[i * 6 + 5] === kind) list.push(i);
    kit.trees[kind].forEach((geo, k) => {
      const im = instanced(geo, kit.tree, list.length, j => {
        const i = list[j];
        const s = tr[i * 6 + 3] * 0.95;
        dummy.position.set(tr[i * 6], tr[i * 6 + 1] - 0.2, tr[i * 6 + 2]);
        dummy.rotation.set(0, tr[i * 6 + 4], 0);
        dummy.scale.set(s, s * (0.9 + (i % 5) * 0.05), s);
      });
      if (!im) return;
      im.userData.depthMat = kit.treeDepth;
      (k ? far : near).push(im);
    });
  }
  // os pormenores dos prédios (varandas, letreiros, toldos, chaminés, terraços): só de perto
  const dt = c.details ?? new Float32Array(0);
  const byKind: number[][] = Array.from({ length: 8 }, () => []);
  for (let i = 0; i < dt.length / 6; i++) byKind[Math.min(7, dt[i * 6 + 4] | 0)].push(i);
  const AWNING = [0x8a1c1c, 0x1f4a2a, 0x1c2a5a, 0x5a1a3a, 0xb89a5a, 0x2a2a2a];
  byKind.forEach((list, kind) => {
    const mat = kind === DETAIL.sign ? kit.signMat : kind === DETAIL.billboard ? kit.adMat : kind === DETAIL.awning ? kit.propTinted : kit.prop;
    const im = instanced(kit.details[kind], mat, list.length, k => {
      const i = list[k];
      const size = dt[i * 6 + 5];
      dummy.position.set(dt[i * 6], dt[i * 6 + 1], dt[i * 6 + 2]);
      dummy.rotation.set(0, dt[i * 6 + 3], 0);
      if (kind === DETAIL.chimney) dummy.scale.set(1, size, 1);
      else if (kind === DETAIL.balcony || kind === DETAIL.awning || kind === DETAIL.sign) dummy.scale.set(size, 1, 1);
      else dummy.scale.set(1, 1, 1);
    });
    if (!im) return;
    if (kind === DETAIL.awning) {
      const col = new THREE.Color();
      for (let k = 0; k < list.length; k++) im.setColorAt(k, col.setHex(AWNING[(list[k] * 7) % AWNING.length]));
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    near.push(im);
  });
  // as de perto contam nos triângulos só uma vez (as de longe ficam escondidas)
  for (const im of far) triangles -= ((im.geometry.index ? im.geometry.index.count : 0) / 3) * im.count;
  let nearOn = true;
  const setLod = (on: boolean) => {
    if (on === nearOn) return;
    nearOn = on;
    for (const im of near) im.visible = on;
    for (const im of far) im.visible = !on;
  };
  setLod(false);
  // candeeiros de coluna (código 0), lanternas de parede (1) e o resto do mobiliário da rua (2 a 6): o
  // código vai nas centenas do ângulo
  const lp = c.lamps;
  const groups: number[][] = Array.from({ length: 8 }, () => []);
  for (let i = 0; i < lp.length / 4; i++) groups[Math.min(7, Math.floor((lp[i * 4 + 3] + 10) / 100))].push(i);
  const geoOf = [kit.lamp, kit.wallLamp, ...kit.street];
  groups.forEach((list, code) =>
    instanced(geoOf[code], code === 7 ? kit.adMat : kit.prop, list.length, k => {
      const i = list[k];
      dummy.position.set(lp[i * 4], lp[i * 4 + 1], lp[i * 4 + 2]);
      dummy.rotation.set(0, lp[i * 4 + 3] - code * 100, 0);
      dummy.scale.set(1, 1, 1);
    })
  );
  // a lanterna de cada candeeiro (o braço aponta para +x local)
  const lights = new Float32Array((groups[0].length + groups[1].length) * 3);
  for (const [j, i] of [...groups[0], ...groups[1]].entries()) {
    const wallType = lp[i * 4 + 3] > 50;
    const yaw = wallType ? lp[i * 4 + 3] - 100 : lp[i * 4 + 3];
    const arm = wallType ? 0.42 : 1.0;
    lights[j * 3] = c.cx * CHUNK + lp[i * 4] + Math.cos(yaw) * arm;
    lights[j * 3 + 1] = lp[i * 4 + 1] + (wallType ? 4.3 : 4.75);
    lights[j * 3 + 2] = c.cz * CHUNK + lp[i * 4 + 2] - Math.sin(yaw) * arm;
  }
  // carros estacionados
  const spots = parkingSpots(c, surface);
  const parked: Parked[] = spots.map((s, index) => ({ ...s, index, taken: false }));
  const parkedMesh = instanced(kit.car, kit.carMat, parked.length, i => {
    const p = parked[i];
    dummy.position.set(p.x - c.cx * CHUNK, p.y, p.z - c.cz * CHUNK);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
  });
  if (parkedMesh) {
    for (const p of parked) parkedMesh.setColorAt(p.index, p.color);
    if (parkedMesh.instanceColor) parkedMesh.instanceColor.needsUpdate = true;
  }
  return {
    group,
    parked,
    parkedMesh,
    lights,
    details: dt,
    origin: [c.cx * CHUNK, c.cz * CHUNK],
    graph: c.graph,
    triangles,
    lod(x: number, z: number) {
      const cx = (c.cx + 0.5) * CHUNK,
        cz = (c.cz + 0.5) * CHUNK;
      setLod(Math.hypot(cx - x, cz - z) < CHUNK * 0.95);
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const im of instances) im.dispose();
      group.clear();
    }
  };
}

/** Esconde um carro estacionado (o jogador levou-o). */
export function takeParked(v: ChunkView, p: Parked): void {
  if (!v.parkedMesh) return;
  p.taken = true;
  const m = new THREE.Matrix4().makeScale(0, 0, 0);
  v.parkedMesh.setMatrixAt(p.index, m);
  v.parkedMesh.instanceMatrix.needsUpdate = true;
}
