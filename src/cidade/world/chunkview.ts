/**
 * Os objetos 3D de um bloco: terreno, prédios (e pontes, túneis, muralhas), ruas, árvores, candeeiros e
 * carros estacionados. Poucas chamadas de desenho por bloco: uma malha por material e instâncias para o
 * que se repete.
 */
import * as THREE from 'three';
import { CHUNK } from '../data/geo.ts';
import { GROUND, ROAD, DETAIL, type ChunkData, type MeshData } from '../data/format.ts';
import { URBAN, YARD } from '../render/shaders.ts';
import { CAST, PREPASS } from '../render/shadows.ts';
import { FENCE_HEIGHT } from '../render/details.ts';
import type { Source } from './instances.ts';

export interface Kit {
  building: THREE.Material;
  terrain: THREE.Material;
  /** A água interior (lagos, açudes, rios acima do mar): o mesmo material do plano do mar. */
  water: THREE.Material;
  /** Os cursos d'água estreitos em fita (o material da água sem o corte da beira). */
  stream: THREE.Material;
  road: THREE.Material;
  prop: THREE.Material;
  sway: THREE.Material;
  tree: THREE.Material;
  treeDepth: THREE.Material;
  /** [espécie][perto, longe] (render/trees.ts, SPECIES). */
  trees: [THREE.BufferGeometry, THREE.BufferGeometry][];
  /** O retalho de capim (4 × 4 m nas células de relva, perto da câmara). */
  grass: THREE.BufferGeometry;
  /** As espécies de cada tipo de árvore do mapa (0 folhosa, 1 pinheiro, 2 palmeira). */
  treeSpecies: number[][];
  lamp: THREE.BufferGeometry;
  wallLamp: THREE.BufferGeometry;
  /** Pilarete, papeleira, banco, semáforo, abrigo de autocarro, MUPI (os códigos 2 a 7 dos candeeiros). */
  street: THREE.BufferGeometry[];
  /** Os pormenores dos prédios por tipo (DETAIL) e os materiais dos letreiros e dos cartazes. */
  details: THREE.BufferGeometry[];
  signMat: THREE.Material;
  graffitiMat: THREE.Material;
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
  /** 0 nos carros estacionados que o jogador levou. */
  parkedAlive: Uint8Array;
  /** As listas de instâncias deste bloco, por camada global. */
  sources: Record<string, Source>;
  /** As lanternas dos candeeiros (x, y, z do mundo), para a luz à noite. */
  lights: Float32Array;
  /** Os pormenores (como no bloco: x, y, z locais, rotação, tipo, tamanho) e a origem do bloco. */
  details: Float32Array;
  /** As peças das fachadas em relevo (gen/facade.ts), no referencial do bloco. */
  facade?: Float32Array;
  origin: [number, number];
  /** O grafo das vias do bloco (nós em coordenadas locais). */
  graph: ChunkData['graph'];
  /** As ruas de peões e os caminhos (ChunkData.walks, no mundo). */
  walks?: Float32Array;
  /** Os bancos (tipo 0) e as paragens de autocarro (tipo 1): x, y, z no mundo, rumo e tipo, para os peões. */
  seats: Float32Array;
  /** Os semáforos do OSM (x, z locais). */
  signals?: Float32Array;
  triangles: number;
  dispose(): void;
}

/** Os tipos de mobiliário da rua (o candeeiro, a lanterna de parede e os de `kit.street`: pilarete, papeleira, banco,
 * semáforo, paragem, mupi, STOP, cedência, direção verde e azul, camelô). */
const STREET_KINDS = 14;

const GROUND_COLOR: Record<number, [number, number, number]> = {
  [GROUND.urban]: URBAN as [number, number, number],
  [GROUND.grass]: [0.3, 0.42, 0.2],
  [GROUND.sand]: [0.72, 0.65, 0.5],
  [GROUND.rock]: [0.45, 0.43, 0.4],
  [GROUND.forest]: [0.2, 0.3, 0.15],
  [GROUND.water]: [0.25, 0.24, 0.2],
  [GROUND.yard]: YARD as [number, number, number],
  [GROUND.yardCovered]: YARD as [number, number, number]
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
  const H = (i: number, j: number) => t.heights[Math.max(0, Math.min(n - 1, i)) + n * Math.max(0, Math.min(n - 1, j))];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + n * j;
      pos[k * 3] = i * step;
      pos[k * 3 + 1] = t.heights[k];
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

/**
 * A superfície da água interior, ao nível de cada ponto (os rios descem): as células com algum canto com água, e o
 * atributo `wet` (1 nos pontos com água, 0 nos outros) corta-a a meio caminho (o material da água com WET). A beira sai
 * em diagonal e não aos degraus da grelha de 4 m, e um rio de uma só fila de pontos vê-se (antes só as células com três
 * cantos com água tinham triângulos: um rio estreito sumia e via-se o chão, a calçada no Porto). Os pontos sem água ficam
 * ao nível médio dos vizinhos com água (debaixo da margem, que os tapa).
 */
function waterGeometry(c: ChunkData): THREE.BufferGeometry | null {
  const t = c.terrain!;
  const W = t.water;
  if (!W) return null;
  const n = t.n,
    step = t.step;
  const has = (k: number) => !Number.isNaN(W[k]);
  const pos = new Float32Array(n * n * 3);
  const wet = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + n * j;
      let y = 0;
      if (has(k)) {
        y = W[k];
        wet[k] = 1;
      } else {
        let sum = 0,
          cnt = 0;
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) {
            const a = i + di,
              b = j + dj;
            if (a < 0 || b < 0 || a >= n || b >= n) continue;
            const q = a + n * b;
            if (has(q)) (sum += W[q]), cnt++;
          }
        if (cnt) y = sum / cnt;
      }
      pos[k * 3] = i * step;
      pos[k * 3 + 1] = y;
      pos[k * 3 + 2] = j * step;
    }
  const idx: number[] = [];
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = i + n * j,
        b = a + 1,
        d = a + n,
        e = d + 1;
      if (has(a) || has(d) || has(b)) idx.push(a, d, b);
      if (has(b) || has(d) || has(e)) idx.push(b, d, e);
    }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('wet', new THREE.BufferAttribute(wet, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Os cursos d'água estreitos (c.streams): uma fita por linha, com a meia largura dela, à altura da água de cada ponto, e
 * o sentido da corrente em cada ponto (`flow`: as linhas do OSM vão rio abaixo), para a água correr. */
function streamGeometry(c: ChunkData): THREE.BufferGeometry | null {
  const S = c.streams;
  if (!S?.length) return null;
  const pos: number[] = [],
    flow: number[] = [],
    idx: number[] = [];
  for (let o = 0; o < S.length; ) {
    const n = S[o],
      h = S[o + 1];
    const p = o + 2;
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1),
        b = Math.min(n - 1, i + 1);
      let tx = S[p + b * 3] - S[p + a * 3],
        tz = S[p + b * 3 + 2] - S[p + a * 3 + 2];
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      const x = S[p + i * 3],
        y = S[p + i * 3 + 1],
        z = S[p + i * 3 + 2];
      pos.push(x - tz * h, y, z + tx * h, x + tz * h, y, z - tx * h);
      flow.push(tx, tz, tx, tz);
      if (i) {
        const q = base + (i - 1) * 2;
        idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
      }
    }
    o = p + n * 3;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function hash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A parte dos lugares de cada lado ocupada, por tipo de via (as fotos das ruas do Porto e do Rio: os dois lados
 * quase cheios nas residenciais, menos nas vias maiores; nas de serviço, um lado). */
const PARK_SHARE: Partial<Record<number, number>> = { [ROAD.secondary]: 0.35, [ROAD.tertiary]: 0.52, [ROAD.residential]: 0.66, [ROAD.service]: 0.3 };

/** Lugares de estacionamento ao longo das ruas (estáveis entre visitas): de 5,8 em 5,8 m, cada lado sorteado à
 * parte; nas ruas estreitas (meia largura abaixo de 3,2 m) e nas de serviço, só de um lado. */
function parkingSpots(c: ChunkData, surface: (x: number, z: number) => number | null): Omit<Parked, 'index' | 'taken'>[] {
  const g = c.graph;
  if (!g) return [];
  const out: Omit<Parked, 'index' | 'taken'>[] = [];
  const ox = c.cx * CHUNK,
    oz = c.cz * CHUNK;
  for (let e = 0; e < g.edges.length / 2; e++) {
    const cls = g.info[e * 4],
      lanes = g.info[e * 4 + 2];
    const share = PARK_SHARE[cls];
    if (!share) continue;
    const a = g.edges[e * 2],
      b = g.edges[e * 2 + 1];
    const ax = g.nodes[a * 3] + ox,
      ay = g.nodes[a * 3 + 1],
      az = g.nodes[a * 3 + 2] + oz;
    const bx = g.nodes[b * 3] + ox,
      by = g.nodes[b * 3 + 1],
      bz = g.nodes[b * 3 + 2] + oz;
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 14) continue;
    const tx = (bx - ax) / len,
      tz = (bz - az) / len;
    const half = cls === ROAD.service ? 2.2 : Math.max(2.6, lanes * 1.75 + 0.6);
    const oneSide = cls === ROAD.service || half < 3.2;
    for (let s = 7; s + 7 < len; s += 5.8)
      for (const side of oneSide ? [hash(e, 77) < 0.5 ? 1 : -1] : [1, -1]) {
        const r = hash(e * 131 + c.cx * 7919 + (side > 0 ? 0 : 50021), Math.round(s * 10) + c.cz * 104729);
        if (r > share) continue;
        const off = half - 1.05;
        const x = ax + tx * s - tz * off * side,
          z = az + tz * s + tx * off * side;
        const y = surface(x, z);
        // à altura da rua (no acesso a um túnel o chão ao lado é o muro ou o passeio de cima, e o carro ficava lá
        // em cima; numa rua com degrau para o passeio, até 0,8 m)
        const yc = surface(ax + tx * s, az + tz * s);
        // (e o eixo à altura da aresta: dentro de um túnel o chão mais alto é o monte por cima)
        if (y === null || yc === null || Math.abs(y - yc) > 0.8 || Math.abs(yc - (ay + ((by - ay) * s) / len)) > 3) continue;
        const yaw = Math.atan2(-tx, -tz) + (side > 0 ? 0 : Math.PI);
        out.push({ x, y, z, yaw, color: new THREE.Color(CAR_COLORS[Math.floor(hash(e + (side > 0 ? 0 : 999), Math.round(s * 3)) * CAR_COLORS.length)]) });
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
  if (c.terrain) add(terrainGeometry(c), kit.terrain).layers.enable(PREPASS);
  if (c.terrain?.water) {
    const wg = waterGeometry(c);
    if (wg) add(wg, kit.water, 0, false);
  }
  const sg = streamGeometry(c);
  if (sg) add(sg, kit.stream, 0, false);
  if (c.roads && c.roads.idx.length) add(meshGeometry(c.roads), kit.road, 1, false);
  if (c.buildings && c.buildings.idx.length) add(meshGeometry(c.buildings), kit.building).layers.enable(PREPASS);

  // as instâncias deste bloco (matrizes no mundo) para as camadas globais (world/instances.ts)
  const ox = c.cx * CHUNK,
    oz = c.cz * CHUNK;
  const dummy = new THREE.Object3D();
  const sources: Record<string, Source> = {};
  const source = (name: string, count: number, fill: (i: number) => void, color?: (i: number) => THREE.Color, post?: (i: number, m: THREE.Matrix4) => void): Source => {
    const mats = new Float32Array(count * 16),
      pos = new Float32Array(count * 2);
    const cols = color ? new Float32Array(count * 3) : null;
    for (let i = 0; i < count; i++) {
      fill(i);
      dummy.position.x += ox;
      dummy.position.z += oz;
      dummy.updateMatrix();
      // o passo depois da matriz (o capim inclina-se com o chão: um cisalhamento que a posição e a escala não dão)
      post?.(i, dummy.matrix);
      dummy.matrix.toArray(mats, i * 16);
      pos[i * 2] = dummy.position.x;
      pos[i * 2 + 1] = dummy.position.z;
      if (cols && color) color(i).toArray(cols, i * 3);
    }
    const s: Source = { mats, cols, pos };
    sources[name] = s;
    return s;
  };
  // árvores: o tipo do mapa (folhosa, pinheiro, palmeira) vira uma das espécies da cidade pelo sítio da árvore (as
  // camadas de perto e de longe usam a mesma lista)
  const tr = c.trees;
  const bySpecies = new Map<number, number[]>();
  for (let i = 0; i < tr.length / 6; i++) {
    const opts = kit.treeSpecies[tr[i * 6 + 5]] ?? kit.treeSpecies[0];
    const h = Math.abs(Math.floor(Math.sin((tr[i * 6] + c.cx * 500) * 12.9898 + (tr[i * 6 + 2] + c.cz * 500) * 78.233) * 43758.5453));
    const sp = opts[h % opts.length];
    let l = bySpecies.get(sp);
    if (!l) bySpecies.set(sp, (l = []));
    l.push(i);
  }
  for (let sp = 0; sp < kit.trees.length; sp++) {
    const list = bySpecies.get(sp) ?? [];
    source(`tree${sp}`, list.length, j => {
      const i = list[j];
      const s = tr[i * 6 + 3] * 0.95;
      dummy.position.set(tr[i * 6], tr[i * 6 + 1] - 0.2, tr[i * 6 + 2]);
      dummy.rotation.set(0, tr[i * 6 + 4], 0);
      dummy.scale.set(s, s * (0.9 + (i % 5) * 0.05), s);
    });
  }
  // os pormenores dos prédios (varandas, letreiros, toldos, chaminés, terraços, outdoors)
  const dt = c.details ?? new Float32Array(0);
  // um grupo por tipo de pormenor (os tipos novos entram sozinhos: antes eram 10 fixos, e os painéis solares viravam
  // trapeiras de 40 m)
  const KINDS = Object.keys(DETAIL).length;
  const byKind: number[][] = Array.from({ length: KINDS }, () => []);
  for (let i = 0; i < dt.length / 6; i++) byKind[Math.min(KINDS - 1, dt[i * 6 + 4] | 0)].push(i);
  const AWNING = [0x8a1c1c, 0x1f4a2a, 0x1c2a5a, 0x5a1a3a, 0xb89a5a, 0x2a2a2a];
  // as cores dos gradis: ferro preto, verde-escuro, cinzento e branco (a mesma cor na cerca toda: pelo rumo)
  const RAILING = [0x1c1d1e, 0x1f3626, 0x55585b, 0xdedfdb, 0x1c1d1e, 0x2b2c2e];
  // as cores dos guarda-sóis da praia (o índice vai no tamanho)
  const UMBRELLA = [0xd8322a, 0x1f5fb8, 0xf2c12e, 0x2a9a52, 0xf07a20, 0xe8e6e0, 0xc0307a, 0x27a8b8];
  const FENCE_H: Record<number, number> = { [DETAIL.fence]: FENCE_HEIGHT.fence, [DETAIL.railing]: FENCE_HEIGHT.railing, [DETAIL.guardRail]: FENCE_HEIGHT.guardRail, [DETAIL.hedge]: FENCE_HEIGHT.hedge };
  const col = new THREE.Color();
  byKind.forEach((list, kind) =>
    source(
      `detail${kind}`,
      list.length,
      k => {
        const i = list[k];
        const size = dt[i * 6 + 5];
        dummy.position.set(dt[i * 6], dt[i * 6 + 1], dt[i * 6 + 2]);
        dummy.rotation.set(0, dt[i * 6 + 3], 0);
        if (kind === DETAIL.chimney || kind === DETAIL.rebar) dummy.scale.set(1, size, 1);
        else if (kind === DETAIL.dormer) dummy.scale.set(1, 1, size);
        else if (kind === DETAIL.sign && size > 50) dummy.scale.set(size - 100, 2.6, 1);
        else if (kind === DETAIL.balcony || kind === DETAIL.awning || kind === DETAIL.sign || kind === DETAIL.solar || kind === DETAIL.graffiti) dummy.scale.set(size, 1, 1);
        else if (kind === DETAIL.pool) dummy.scale.set(size, 1, size * 0.5);
        else if (kind === DETAIL.pylon) dummy.scale.setScalar(size / 30);
        else if (kind === DETAIL.pole) dummy.scale.setScalar(size / 9);
        else if (kind === DETAIL.crane) dummy.scale.setScalar(size / 35);
        else if (kind === DETAIL.ship) dummy.scale.setScalar(size / 150);
        else if (kind === DETAIL.boat || kind === DETAIL.sailboat) dummy.scale.setScalar(size / 10);
        else if (kind === DETAIL.pitch) {
          // o tamanho: desporto × 10⁶ + largura × 1000 + comprimento (pipeline/cidade/pitches.ts); o desporto vai na
          // escala em y (o plano não tem altura)
          const sport = Math.floor(size / 1e6),
            w = Math.floor((size % 1e6) / 1000);
          dummy.scale.set(size % 1000, sport + 1, w);
        } else if (FENCE_H[kind]) {
          // o tamanho: comprimento + 10 × altura em décimos de metro (pipeline/cidade/fences.ts)
          const h = Math.floor(size / 10) / 10;
          dummy.scale.set(size - Math.floor(size / 10) * 10, h / FENCE_H[kind], 1);
        } else dummy.scale.set(1, 1, 1);
      },
      kind === DETAIL.awning
        ? k => col.setHex(AWNING[(list[k] * 7) % AWNING.length])
        : kind === DETAIL.umbrella
          ? k => col.setHex(UMBRELLA[(dt[list[k] * 6 + 5] | 0) % UMBRELLA.length])
          : kind === DETAIL.railing
          ? k => col.setHex(RAILING[Math.floor(Math.abs(Math.sin(dt[list[k] * 6 + 3] * 3.7 + Math.floor((ox + dt[list[k] * 6]) / 60) * 1.3) * 977)) % RAILING.length])
        : kind === DETAIL.tank
          ? k => col.setHex(dt[list[k] * 6 + 5] >= 2 ? 0x2d64a8 : 0xd6d6d0)
          : undefined
    )
  );
  // candeeiros de coluna (código 0), lanternas de parede (1) e o resto do mobiliário da rua (2 a 7): o
  // código vai nas centenas do ângulo
  const lp = c.lamps;
  const groups: number[][] = Array.from({ length: STREET_KINDS }, () => []);
  for (let i = 0; i < lp.length / 4; i++) groups[Math.min(STREET_KINDS - 1, Math.floor((lp[i * 4 + 3] + 10) / 100))].push(i);
  groups.forEach((list, code) =>
    source(`street${code}`, list.length, k => {
      const i = list[k];
      dummy.position.set(lp[i * 4], lp[i * 4 + 1], lp[i * 4 + 2]);
      dummy.rotation.set(0, lp[i * 4 + 3] - code * 100, 0);
      dummy.scale.set(1, 1, 1);
    })
  );
  // os bancos (código 4) e as paragens (6), para as pessoas sentadas e à espera
  const seatList = [...groups[4].map(i => [i, 0]), ...groups[6].map(i => [i, 1])];
  const seats = new Float32Array(seatList.length * 5);
  for (const [j, [i, kind]] of seatList.entries()) {
    const code = kind ? 6 : 4;
    seats.set([ox + lp[i * 4], lp[i * 4 + 1], oz + lp[i * 4 + 2], lp[i * 4 + 3] - code * 100, kind], j * 5);
  }
  // a lanterna de cada candeeiro (o braço aponta para +x local): de coluna (0), de parede (1) e moderno (13)
  const lit = [...groups[0], ...groups[1], ...groups[13]];
  const lights = new Float32Array(lit.length * 3);
  for (const [j, i] of lit.entries()) {
    const code = Math.floor((lp[i * 4 + 3] + 10) / 100);
    const yaw = lp[i * 4 + 3] - code * 100;
    const arm = code === 1 ? 0.42 : code === 13 ? 1.55 : 1.0;
    lights[j * 3] = ox + lp[i * 4] + Math.cos(yaw) * arm;
    lights[j * 3 + 1] = lp[i * 4 + 1] + (code === 1 ? 4.3 : code === 13 ? 8.3 : 4.75);
    lights[j * 3 + 2] = oz + lp[i * 4 + 2] - Math.sin(yaw) * arm;
  }
  // o capim: um retalho de 4 × 4 m em dois terços das células de relva, inclinado com o chão da célula; fora dos
  // campos de jogos (a relva sintética não tem folhas)
  if (c.terrain) {
    const t = c.terrain,
      n = t.n,
      st = t.step;
    const pitches: number[][] = [];
    for (let i = 0; i < dt.length / 6; i++)
      if ((dt[i * 6 + 4] | 0) === DETAIL.pitch) {
        const size = dt[i * 6 + 5];
        pitches.push([dt[i * 6], dt[i * 6 + 2], dt[i * 6 + 3], (size % 1000) / 2 + 1, Math.floor((size % 1e6) / 1000) / 2 + 1]);
      }
    const inPitch = (x: number, z: number) =>
      pitches.some(([px, pz, yaw, hl, hw]) => {
        const dx = x - px,
          dz = z - pz;
        const a = dx * Math.cos(yaw) - dz * Math.sin(yaw),
          b = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        return Math.abs(a) < hl && Math.abs(b) < hw;
      });
    const cells: number[] = [];
    for (let lj = 0; lj + 1 < n; lj++)
      for (let li = 0; li + 1 < n; li++) {
        if (t.ground[li + n * lj] !== GROUND.grass) continue;
        // (nem nas bocas dos túneis: o capim ficava a flutuar por cima da vala)
        const cell = li + (n - 1) * lj;
        if (t.holes[cell >> 3] & (1 << (cell & 7))) continue;
        const hsh = ((li * 73856093) ^ (lj * 19349663) ^ (c.cx * 83492791) ^ (c.cz * 2654435761)) >>> 0;
        if (hsh % 3 === 0) continue;
        if (pitches.length && inPitch((li + 0.5) * st, (lj + 0.5) * st)) continue;
        cells.push(li, lj);
      }
    const h = (li: number, lj: number) => t.heights[li + n * lj];
    source(
      'grass',
      cells.length / 2,
      k => {
        const li = cells[k * 2],
          lj = cells[k * 2 + 1];
        dummy.position.set(li * st, h(li, lj), lj * st);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(st, 1, st);
      },
      undefined,
      (k, m) => {
        const li = cells[k * 2],
          lj = cells[k * 2 + 1];
        // o eixo x sobe com o declive em x, o z com o declive em z
        m.elements[1] = h(li + 1, lj) - h(li, lj);
        m.elements[9] = h(li, lj + 1) - h(li, lj);
      }
    );
  }
  // carros estacionados
  const spots = parkingSpots(c, surface);
  const parked: Parked[] = spots.map((s, index) => ({ ...s, index, taken: false }));
  const parkedSrc = source(
    'parked',
    parked.length,
    i => {
      const p = parked[i];
      dummy.position.set(p.x - ox, p.y, p.z - oz);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(1, 1, 1);
    },
    i => parked[i].color
  );
  parkedSrc.alive = new Uint8Array(parked.length).fill(1);
  return {
    group,
    parked,
    parkedAlive: parkedSrc.alive,
    sources,
    lights,
    details: dt,
    facade: c.facade,
    origin: [ox, oz],
    graph: c.graph,
    walks: c.walks,
    seats,
    signals: c.signals,
    triangles,
    dispose() {
      for (const g of geos) g.dispose();
      group.clear();
    }
  };
}

/** Esconde um carro estacionado (o jogador levou-o): a camada global refaz-se a seguir. */
export function takeParked(v: ChunkView, p: Parked): void {
  p.taken = true;
  v.parkedAlive[p.index] = 0;
}
