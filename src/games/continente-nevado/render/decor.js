/**
 * Decoração procedural ao redor do jogador: árvores, arbustos, pedras, cercas, vilarejos,
 * acampamentos e pináculos de gelo. Tudo vem de hashes da posição, então o mesmo lugar
 * sempre tem as mesmas coisas. Cada tipo é um InstancedMesh (uma chamada de desenho).
 */
import { smoothstep } from '../core/math.js';
import { n2, hash2 } from '../core/noise.js';
import { groundAt, snowBaseAt } from '../world/terrain.js';
import { snowState, dugAt, snowAt, surfaceAt } from '../world/snowField.js';
import { lvl, inArea } from '../world/level.js';
import { player } from '../game/state.js';
import { scene } from './renderer.js';
import { origin } from './origin.js';
import { merge, B, SP, CY, CO, RB, vcMat, winMat, TX } from './materials.js';
import { addOutline } from './toon.js';
import { lodSplit } from './lod.js';

/* ---------- pinheiros de ilustração ----------
 * Cada camada é uma "saia" de cone com a borda ondulada e as pontas caídas; por cima, um manto de neve
 * que acompanha a saia e termina em pingentes irregulares (o verde aparece entre eles). As camadas se
 * sobrepõem e ficam mais estreitas para cima; no topo, uma bola de neve. */
const jit = (i, k) => hash2(i * 17 + k * 131, k * 7 - i * 3);
function skirt(r, h, seg, droop, seed, hs = 2) {
  const g = new THREE.ConeGeometry(r, h, seg, hs),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      rr = Math.hypot(x, z),
      a = Math.atan2(z, x),
      u = (h / 2 - y) / h; // 0 no topo, 1 na borda
    if (rr < 1e-4) {
      if (y < 0) p.setY(i, -h / 2 + h * 0.25); // fundo puxado para dentro
      continue;
    }
    // pontas caídas na borda, ondulação leve no meio, um pouco de irregularidade
    const tip = Math.pow(0.5 + 0.5 * Math.cos(a * seg * 0.5), 2),
      k = 1 + (jit(seed, Math.round(a * 50)) - 0.5) * 0.1 * u;
    p.setXYZ(i, x * k, y - h * droop * tip * u * u, z * k);
  }
  g.computeVertexNormals();
  return g;
}
function snowCap(r, h, seg, cover, seed, rad = seg * 2) {
  // manto de neve: cobre a parte de cima da saia (cover = fração da altura) e escorre em pingentes
  const hh = h * cover,
    g = new THREE.ConeGeometry(r * cover * 1.06, hh, rad, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      rr = Math.hypot(x, z),
      a = Math.atan2(z, x);
    if (rr < 1e-4) {
      if (y < 0) p.setY(i, -hh / 2 + hh * 0.3);
      continue;
    }
    if (y < -hh / 2 + 1e-3) {
      const d = Math.pow(jit(seed + 5, Math.round(((a + Math.PI) / (Math.PI * 2)) * rad)), 2.2);
      p.setXYZ(i, x * (1.02 + d * 0.06), y - h * (0.04 + d * 0.32), z * (1.02 + d * 0.06));
    }
  }
  g.computeVertexNormals();
  g.translate(0, h / 2 - hh / 2 + h * 0.02, 0);
  return g;
}
/** low: modelo simples para longe (mesma silhueta, bem menos triângulos; ver render/lod.js). */
function stylePine(tiers, trunk, green, seed, low = false) {
  const parts = [[CY(trunk[0] * 0.7, trunk[0], trunk[1], low ? 5 : 7), 0x6b4428, 0, trunk[1] / 2, 0]];
  tiers.forEach(([y, r, h], k) => {
    const seg = low ? 7 : 9 + (k % 2) * 2,
      c = green[k % green.length];
    parts.push([skirt(r, h, seg, 0.22, seed + k, low ? 1 : 2), c, 0, y + h / 2, 0, 0, jit(seed, k) * 6, 0]);
    parts.push([snowCap(r, h, seg, k === tiers.length - 1 ? 0.42 : 0.48, seed + k * 3, low ? seg : seg * 2), 0xf3f6ff, 0, y + h / 2, 0, 0, jit(seed, k) * 6, 0]);
  });
  const top = tiers[tiers.length - 1];
  parts.push([low ? SP(top[1] * 0.2, 5, 3) : SP(top[1] * 0.2, 7, 5), 0xffffff, 0, top[0] + top[2] * 1.0, 0]);
  return merge(parts);
}
/** Camadas do pinheiro: [altura da base, raio, altura] (a árvore de Natal da base usa para pôr os enfeites). */
export const PINE_TIERS = [
  [1.2, 2.55, 2.4],
  [2.65, 2.15, 2.2],
  [4.0, 1.72, 2.0],
  [5.25, 1.28, 1.85],
  [6.4, 0.86, 1.7]
];
const PINE = [PINE_TIERS, [0.34, 1.8], [0x2b6a50, 0x33785b], 11],
  SPRUCE = [
    [
      [1.4, 2.1, 2.3],
      [2.7, 1.85, 2.2],
      [3.95, 1.6, 2.1],
      [5.15, 1.34, 2.0],
      [6.3, 1.08, 1.9],
      [7.4, 0.8, 1.8],
      [8.4, 0.52, 1.6]
    ],
    [0.3, 2.2],
    [0x22584a, 0x2a6455],
    29
  ];
export const pine = stylePine(...PINE),
  pineLow = stylePine(...PINE, true);
const spruce = stylePine(...SPRUCE),
  spruceLow = stylePine(...SPRUCE, true);
const birch = (() => {
  const p = [[CY(0.18, 0.26, 9, 7), 0xebe8e0, 0, 4.5, 0]];
  for (let i = 0; i < 6; i++) p.push([B(0.34, 0.08, 0.36), 0x2b2b2b, 0, 1 + i * 1.3, 0, 0, i, 0]);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.1,
      h = 3.5 + i * 0.9;
    p.push([
      CY(0.05, 0.08, 2.6, 5),
      0x6e5b4d,
      Math.cos(a) * 0.8,
      h,
      Math.sin(a) * 0.8,
      Math.sin(a) * 0.9,
      0,
      -Math.cos(a) * 0.9
    ]);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 1.37,
      h = 4 + i * 0.55;
    p.push([SP(0.45, 6, 5), i % 3 ? 0xd99a2b : 0xc4532c, Math.cos(a) * 1.5, h + 0.6, Math.sin(a) * 1.5]);
  }
  return merge(p);
})();
const sequoia = merge([
  [CY(1.3, 2.2, 32, 10), 0x8a4a2e, 0, 16, 0],
  [CO(7, 12, 10), 0x24502e, 0, 26, 0],
  [CO(5.6, 11, 10), 0x2b5c36, 0, 33, 0],
  [CO(4, 10, 10), 0x24502e, 0, 40, 0],
  [CO(2.4, 8, 10), 0x2b5c36, 0, 46, 0],
  [CO(2.5, 1.6, 10), 0xffffff, 0, 49.2, 0],
  [CO(6, 1.2, 10), 0xf2f7ff, 0, 30.4, 0],
  [CO(4.4, 1.1, 10), 0xf2f7ff, 0, 37.2, 0]
]);
const bush = (() => {
  const p = [
    [SP(1, 8, 6), 0x24452c, 0, 0.6, 0, 0, 0, 0, 1.2, 0.8, 1.2],
    [SP(0.8, 8, 6), 0x2b5233, 0.8, 0.5, 0.3],
    [SP(0.7, 8, 6), 0x2b5233, -0.7, 0.45, -0.3],
    [SP(0.9, 8, 5), 0xffffff, 0, 1.15, 0, 0, 0, 0, 1.1, 0.25, 1.1]
  ];
  for (let i = 0; i < 12; i++) {
    const a = i * 1.9,
      r = 0.8 + (i % 3) * 0.25;
    p.push([SP(0.12, 5, 4), 0xd61f2c, Math.cos(a) * r, 0.4 + (i % 4) * 0.22, Math.sin(a) * r]);
  }
  return merge(p);
})();
const rock = merge([
  [new THREE.DodecahedronGeometry(1, 0), 0xffffff, 0, 0.4, 0, 0, 0, 0, 1.3, 0.8, 1],
  [new THREE.DodecahedronGeometry(0.6, 0), 0xffffff, 0.9, 0.25, 0.4]
]);
/* chapéu de neve das pedras (desenhado à parte para não pegar a cor da pedra) */
const rockCap = merge([
  [new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xf6f8ff, 0, 0.78, 0, 0, 0, 0, 1.22, 0.42, 0.92],
  [new THREE.SphereGeometry(0.55, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xf6f8ff, 0.9, 0.6, 0.4, 0, 0, 0, 1, 0.45, 1]
]);
export const fenceSeg = merge([
  [B(0.14, 1.5, 0.14), 0xffffff, 0, 0.75, 0],
  [B(3, 0.12, 0.07), 0xffffff, 1.5, 0.55, 0],
  [B(3, 0.12, 0.07), 0xffffff, 1.5, 1.1, 0],
  [B(0.2, 0.12, 0.2), 0xffffff, 0, 1.56, 0]
]);
const cabinWall = merge([
  [B(6, 3.2, 5), 0xffffff, 0, 1.6, 0],
  [B(6.1, 0.25, 5.1), 0xdddddd, 0, 0.12, 0],
  [B(2.5, 2.5, 4.9), 0xffffff, 0, 3.2, 0, 0, 0, 0.785]
]);
const cabinRoof = (() => {
  const p = [
    [B(3.7, 0.3, 5.8), 0xf6f9ff, -1.45, 3.95, 0, 0, 0, 0.62],
    [B(3.7, 0.3, 5.8), 0xf6f9ff, 1.45, 3.95, 0, 0, 0, -0.62],
    [B(3.7, 0.1, 5.8), 0x4a3022, -1.45, 3.78, 0, 0, 0, 0.62],
    [B(3.7, 0.1, 5.8), 0x4a3022, 1.45, 3.78, 0, 0, 0, -0.62],
    [B(0.7, 1.8, 0.7), 0x8e3b2b, 1.7, 4.4, -1.2],
    [B(0.85, 0.25, 0.85), 0xffffff, 1.7, 5.35, -1.2],
    [B(1.1, 2.1, 0.1), 0x5a3a24, 0, 1.05, 2.52],
    [SP(0.05, 6, 4), 0xffd166, 0.4, 1.05, 2.6],
    [B(1.7, 0.25, 0.7), 0x6b4a30, 0, 0.12, 2.85],
    [B(2.3, 0.12, 1.3), 0xf6f9ff, 0, 2.62, 3.05, -0.25, 0, 0],
    [B(0.1, 2.5, 0.1), 0x5a3a24, -1, 1.25, 3.55],
    [B(0.1, 2.5, 0.1), 0x5a3a24, 1, 1.25, 3.55]
  ];
  for (const [x, z, ry] of [
    [-1.8, 2.56, 0],
    [1.8, 2.56, 0],
    [0, -2.56, 0],
    [3.06, 0, 1.5708],
    [-3.06, 0, 1.5708]
  ]) {
    p.push(
      [B(1.15, 0.09, 0.09), 0xf2f2f2, x, 2, z, 0, ry, 0],
      [B(0.09, 0.95, 0.09), 0xf2f2f2, x, 2, z, 0, ry, 0],
      [B(1.25, 0.1, 0.16), 0xf2f2f2, x, 1.55, z, 0, ry, 0]
    );
  }
  for (const sx of [-1, 1])
    for (let k = 0; k < 12; k++)
      p.push([
        CO(0.05 + (k % 3) * 0.02, 0.25 + ((k * 7) % 5) * 0.08, 5),
        0xcfefff,
        sx * 3.02,
        2.7,
        -2.75 + k * 0.5,
        Math.PI,
        0,
        0
      ]);
  for (const [x, z] of [
    [-3, -2.5],
    [3, -2.5],
    [-3, 2.5],
    [3, 2.5]
  ])
    p.push([B(0.22, 3.2, 0.22), 0x4a3022, x, 1.6, z]);
  return merge(p);
})();
const cabinWin = merge([
  [B(1, 0.8, 0.06), 0xffffff, -1.8, 2, 2.53],
  [B(1, 0.8, 0.06), 0xffffff, 1.8, 2, 2.53],
  [B(0.06, 0.8, 1), 0xffffff, 3.03, 2, 0],
  [B(0.06, 0.8, 1), 0xffffff, -3.03, 2, 0],
  [B(1, 0.8, 0.06), 0xffffff, 0, 2, -2.53]
]);
const wildMan = merge([
  [SP(0.5, 12, 10), 0xffffff, 0, 0.45, 0],
  [SP(0.36, 12, 10), 0xffffff, 0, 1.12, 0],
  [SP(0.26, 12, 10), 0xffffff, 0, 1.62, 0],
  [CO(0.05, 0.3, 6), 0xf08a24, 0, 1.6, 0.38, Math.PI / 2, 0, 0],
  [SP(0.04, 5, 4), 0x111111, -0.09, 1.68, 0.23],
  [SP(0.04, 5, 4), 0x111111, 0.09, 1.68, 0.23],
  [new THREE.TorusGeometry(0.25, 0.07, 6, 12), 0x2f9e5a, 0, 1.38, 0, Math.PI / 2, 0, 0],
  [CY(0.2, 0.22, 0.25, 10), 0xd63c3c, 0, 1.9, 0],
  [SP(0.08, 6, 4), 0xffffff, 0, 2.06, 0],
  [CY(0.025, 0.035, 0.8, 5), 0x6b4a30, 0.62, 1.3, 0, 0, 0, -1.0],
  [CY(0.025, 0.035, 0.8, 5), 0x6b4a30, -0.62, 1.3, 0, 0, 0, 1.0],
  [CY(0.015, 0.02, 0.25, 4), 0x6b4a30, 0.95, 1.55, 0, 0, 0, -0.3],
  [CY(0.015, 0.02, 0.25, 4), 0x6b4a30, -0.95, 1.55, 0, 0, 0, 0.3],
  ...[-2, -1, 0, 1, 2].map(k => [
    SP(0.025, 5, 4),
    0x111111,
    k * 0.05,
    1.5 - Math.abs(k) * -0.012 + k * k * 0.006,
    0.24
  ])
]);
const iceSpire = merge([
  [CO(2.2, 14, 6), 0xa8dcf2, 0, 7, 0],
  [CO(1.4, 9, 6), 0xc4ecff, 2.2, 4.5, 0.8, 0, 0, -0.25],
  [CO(1.1, 7, 5), 0x8fcde8, -1.8, 3.5, -0.6, 0, 0, 0.3],
  [CO(0.9, 5, 5), 0xd6f3ff, 0.4, 2.5, -2, 0.3, 0, 0]
]);
const tent = merge([
  [
    new THREE.SphereGeometry(1.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    0xffffff,
    0,
    0,
    0,
    0,
    0,
    0,
    1.3,
    1,
    1
  ],
  [B(0.8, 1, 0.1), 0x2a2a2a, 0, 0.5, 1.55],
  [CY(0.03, 0.03, 2.6, 4), 0x555555, 0, 1.3, 0, 0, 0, 0.4]
]);
const pole = merge([
  [CY(0.08, 0.1, 7, 6), 0x5f6b80, 0, 3.5, 0],
  [B(1.6, 1, 0.04), 0xe5483d, 0.8, 6.3, 0],
  [B(1.6, 0.33, 0.05), 0xffffff, 0.8, 6.3, 0]
]);
const TENTC = [
  [0.95, 0.45, 0.15],
  [0.95, 0.8, 0.2],
  [0.85, 0.2, 0.25],
  [0.2, 0.6, 0.4],
  [0.3, 0.5, 0.9]
];
const tColA = new THREE.Color();
function IM(geo, max, m = vcMat, cast = true) {
  const o = new THREE.InstancedMesh(geo, m, max);
  if (m !== winMat) {
    const ca = new Float32Array(max * 3).fill(1);
    o.instanceColor = new THREE.InstancedBufferAttribute(ca, 3);
    o.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  o.frustumCulled = false;
  o.castShadow = cast;
  o.receiveShadow = true;
  o.count = 0;
  o.max = max;
  o.n = 0;
  scene.add(o);
  return o;
}
const D = {
  pine: IM(pine, 2600),
  spruce: IM(spruce, 1800),
  birch: IM(birch, 1400),
  seq: IM(sequoia, 700),
  bush: IM(bush, 1400),
  rock: IM(rock, 1100),
  rockCap: IM(rockCap, 1100),
  fence: IM(fenceSeg, 3200),
  wall: IM(cabinWall, 260, new THREE.MeshLambertMaterial({ vertexColors: true, map: TX.plank })),
  roof: IM(cabinRoof, 260),
  win: IM(cabinWin, 260, winMat, false),
  man: IM(wildMan, 160),
  ice: IM(iceSpire, 500),
  tent: IM(tent, 300),
  pole: IM(pole, 80)
};
for (const k of ['birch', 'seq', 'bush', 'rock', 'rockCap', 'wall', 'roof', 'man', 'tent', 'ice']) if (D[k]) addOutline(D[k]);
// pinheiros: milhares em volta do jogador — detalhe por distância (o contorno vem de lá)
lodSplit(D.pine, pineLow);
lodSplit(D.spruce, spruceLow);
const dm = new THREE.Object3D();
function put(m, x, y, z, ry, sx, sy, sz, r = 1, g = 1, b = 1) {
  if (m.n >= m.max) return;
  if (lvl.on && inArea(x, z, -4)) return; // modo Níveis: nada no campo (só no barranco em volta)
  dm.position.set(x - origin.x, y, z - origin.z);
  dm.rotation.set(0, ry, 0);
  dm.scale.set(sx, sy, sz);
  dm.updateMatrix();
  m.setMatrixAt(m.n, dm.matrix);
  if (m.material !== winMat) {
    tColA.setRGB(r, g, b);
    m.setColorAt(m.n, tColA);
  }
  m.n++;
}
const buried = (x, z, h) => snowBaseAt(x, z) * (1 - snowState.gf) - dugAt(x, z) > h;
const FENCEC = [
    [0.82, 0.2, 0.17],
    [0.95, 0.95, 0.95],
    [0.62, 0.43, 0.28],
    [0.3, 0.45, 0.78],
    [0.92, 0.76, 0.3]
  ],
  CABC = [
    [0.85, 0.22, 0.18],
    [0.95, 0.78, 0.25],
    [0.25, 0.48, 0.82],
    [0.3, 0.65, 0.42],
    [0.95, 0.55, 0.2],
    [0.6, 0.38, 0.7],
    [0.92, 0.92, 0.9]
  ],
  ROCKC = [
    [0.62, 0.47, 0.38],
    [0.56, 0.42, 0.34],
    [0.7, 0.5, 0.36],
    [0.5, 0.46, 0.52],
    [0.66, 0.54, 0.42]
  ];
function fenceLine(x, z, ang, n, c, seed) {
  for (let s = 0; s < n; s++) {
    put(D.fence, x, surfaceAt(x, z) - 0.05, z, ang, 1, 1, 1, ...c);
    const a2 = ang + (hash2(seed, s) - 0.5) * 0.35;
    x += Math.cos(ang) * 3;
    z -= Math.sin(ang) * 3;
    ang = a2;
  }
}
const decoAt = { x: 1e12, z: 1e12, ox: NaN, oz: NaN };
function regenDecor() {
  for (const k in D) D[k].n = 0;
  if (lvl.on) {
    // modo Níveis: o cenário vem de render/levelScene.js
    for (const k in D) D[k].count = 0;
    Object.assign(decoAt, { x: player.x, z: player.z, ox: origin.x, oz: origin.z });
    return;
  }
  const px = player.x,
    pz = player.z;
  const scat = (cs, R, fn) => {
    const ci = Math.floor(px / cs),
      cj = Math.floor(pz / cs),
      n = Math.ceil(R / cs);
    for (let j = cj - n; j <= cj + n; j++)
      for (let i = ci - n; i <= ci + n; i++) {
        if ((i - ci) ** 2 + (j - cj) ** 2 > n * n) continue;
        fn(i, j, cs);
      }
  };
  const pos = (i, j, cs, s) => [(i + hash2(i + s, j)) * cs, (j + hash2(i, j + s)) * cs];
  scat(12, 460, (i, j, cs) => {
    const h = hash2(i, j);
    if (h > 0.45) return;
    const [x, z] = pos(i, j, cs, 7);
    if (x * x + z * z < 6400) return;
    const fm = n2(x / 2600 + 3, z / 2600 - 1);
    if (h > 0.45 * smoothstep(-0.25, 0.2, fm)) return;
    const g = groundAt(x, z);
    if (g > 1750) return;
    const sc = 0.7 + hash2(i + 3, j + 5) * 1.1;
    if (buried(x, z, 8 * sc)) return;
    const sm = n2(x / 1800 - 5, z / 1800 + 2);
    const v = 0.85 + hash2(j, i) * 0.3;
    put(
      sm > 0.15 ? D.spruce : D.pine,
      x,
      g - 0.3,
      z,
      h * 40,
      sc,
      sc * (0.9 + hash2(j, i) * 0.4),
      sc,
      v,
      v,
      v
    );
  });
  scat(15, 420, (i, j, cs) => {
    const h = hash2(i + 91, j - 7);
    if (h > 0.35) return;
    const [x, z] = pos(i, j, cs, 13);
    if (x * x + z * z < 6400) return;
    if (h > 0.35 * smoothstep(0.05, 0.45, n2(x / 2200 + 9, z / 2200 + 4))) return;
    const g = groundAt(x, z);
    if (g > 1400) return;
    const sc = 0.8 + hash2(i + 1, j + 9) * 0.6;
    if (buried(x, z, 8 * sc)) return;
    put(D.birch, x, g - 0.2, z, h * 30, sc, sc, sc);
  });
  scat(70, 1900, (i, j, cs) => {
    const h = hash2(i - 33, j + 71);
    if (h > 0.42) return;
    const [x, z] = pos(i, j, cs, 21);
    if (x * x + z * z < 90000) return;
    if (h > 0.42 * (0.35 + 0.65 * smoothstep(-0.3, 0.3, n2(x / 9000 + 1, z / 9000 - 6)))) return;
    const g = groundAt(x, z);
    if (g > 1600) return;
    const sc = 0.8 + hash2(i, j + 3) * 0.8;
    if (buried(x, z, 46 * sc)) return;
    put(D.seq, x, g - 1, z, h * 50, sc, sc, sc);
  });
  scat(9, 230, (i, j, cs) => {
    const h = hash2(i + 5, j + 55);
    if (h > 0.22) return;
    const [x, z] = pos(i, j, cs, 3);
    if (x * x + z * z < 4900) return;
    if (buried(x, z, 1.1)) return;
    const sc = 0.7 + h * 2;
    put(D.bush, x, groundAt(x, z) - 0.1, z, h * 20, sc, sc, sc);
  });
  scat(22, 520, (i, j, cs) => {
    const h = hash2(i - 12, j - 40);
    const [x, z] = pos(i, j, cs, 17);
    const g = groundAt(x, z),
      p = 0.1 + 0.3 * smoothstep(1100, 1700, g);
    if (h > p || x * x + z * z < 6400) return;
    const sc = 0.6 + hash2(i, j) * 2.6;
    if (buried(x, z, 1.4 * sc)) return;
    const c = ROCKC[Math.floor(hash2(j, i + 2) * 5)];
    put(D.rock, x, g - 0.2 * sc, z, h * 30, sc, sc * (0.7 + h), sc, ...c);
    put(D.rockCap, x, g - 0.2 * sc, z, h * 30, sc, sc * (0.7 + h), sc);
  });
  scat(160, 720, (i, j, cs) => {
    const h = hash2(i + 202, j - 11);
    if (h > 0.25 * smoothstep(-0.1, 0.3, n2((i * 160) / 5000 + 7, (j * 160) / 5000 + 2)) + 0.04) return;
    const [x, z] = pos(i, j, cs, 41);
    if (x * x + z * z < 40000) return;
    fenceLine(
      x,
      z,
      hash2(i, j + 1) * 6.28,
      10 + Math.floor(hash2(j, i) * 30),
      FENCEC[Math.floor(hash2(i + 3, j) * 5)],
      i * 977 + j
    );
  });
  scat(1100, 2700, (i, j, cs) => {
    const h = hash2(i + 600, j + 600);
    if (h > 0.4) return;
    const vx = (i + 0.2 + 0.6 * hash2(i, j + 66)) * cs,
      vz = (j + 0.2 + 0.6 * hash2(i + 66, j)) * cs;
    if (vx * vx + vz * vz < 250000) return;
    const n = 4 + Math.floor(hash2(i + 1, j + 2) * 6),
      base = hash2(i, j + 9) * 6.28;
    for (let c = 0; c < n; c++) {
      const a = base + c * 2.4 + hash2(c, i) * 0.5,
        r = 25 + hash2(c, j) * 70,
        x = vx + Math.cos(a) * r,
        z = vz + Math.sin(a) * r,
        g = surfaceAt(x, z) - 0.15;
      const ry = Math.round((a + 1.57) / 1.57) * 1.57 + (hash2(c, c + i) - 0.5) * 0.3,
        col = CABC[Math.floor(hash2(c + i, j) * 7)];
      put(D.wall, x, g, z, ry, 1, 1, 1, ...col);
      put(D.roof, x, g, z, ry, 1, 1, 1);
      put(D.win, x, g, z, ry, 1, 1, 1);
    }
    for (let w = 0; w < 3; w++) {
      const a = base + w * 2,
        x = vx + Math.cos(a) * 15,
        z = vz + Math.sin(a) * 15;
      put(D.man, x, surfaceAt(x, z) - 0.05, z, a, 1, 1, 1);
    }
    if (h > 0.22) return;
    const fc = FENCEC[Math.floor(h * 12) % 5];
    let fa = 0;
    const fr = 70,
      steps = Math.ceil((2 * Math.PI * fr) / 3);
    for (let s = 0; s < steps; s++) {
      if (s % 37 < 4) continue;
      fa = (s / steps) * Math.PI * 2;
      const x = vx + Math.cos(fa) * fr,
        z = vz + Math.sin(fa) * fr;
      put(D.fence, x, surfaceAt(x, z) - 0.05, z, -fa - Math.PI / 2, 1, 1, 1, ...fc);
    }
  });
  scat(45, 950, (i, j, cs) => {
    const h = hash2(i + 77, j - 77);
    if (h > 0.09) return;
    const [x, z] = pos(i, j, cs, 29);
    const sn = snowAt(x, z);
    if (sn < 12) return;
    const sc = 0.6 + hash2(j, i + 4) * 1.6;
    put(D.ice, x, groundAt(x, z) + sn - 0.5, z, h * 60, sc, sc * (0.8 + h * 4), sc, 0.85 + h, 0.95, 1);
  });
  scat(320, 1400, (i, j, cs) => {
    const h = hash2(i - 500, j + 500);
    if (h > 0.16) return;
    const [cx, cz] = pos(i, j, cs, 31);
    if (cx * cx + cz * cz < 90000) return;
    const n = 2 + Math.floor(hash2(i, j - 3) * 4);
    for (let t = 0; t < n; t++) {
      const a = t * 2.3 + h * 9,
        x = cx + Math.cos(a) * (5 + t * 3),
        z = cz + Math.sin(a) * (5 + t * 3),
        c = TENTC[Math.floor(hash2(t + i, j) * 5)];
      put(D.tent, x, surfaceAt(x, z) - 0.1, z, a, 1, 1, 1, ...c);
    }
    put(D.pole, cx, surfaceAt(cx, cz) - 0.2, cz, 0, 1, 1, 1);
  });
  for (const k in D) {
    const m = D[k];
    m.count = m.n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  Object.assign(decoAt, { x: px, z: pz, ox: origin.x, oz: origin.z });
}
/** Regera quando o jogador anda 70 m ou a origem muda. */
export function updateDecor() {
  if (
    Math.hypot(player.x - decoAt.x, player.z - decoAt.z) > 70 ||
    decoAt.ox !== origin.x ||
    decoAt.oz !== origin.z
  )
    regenDecor();
}
export function forceDecorRegen() {
  decoAt.x = 1e12;
}
