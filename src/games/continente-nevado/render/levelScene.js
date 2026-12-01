/**
 * Cenário de cada nível do modo Níveis: o lugar do nome (casa e cerca no Quintal, escola e quadra no
 * Pátio, lojas e barracas na Rua do mercado, chafariz e igreja na Praça, traves e arquibancada no Campo,
 * carros, contêineres e guindastes no Porto, montanhas e pinheiros no Vale, cabanas de pesca no Lago,
 * turbinas e fazenda na Planície, estação de pesquisa e torres de gelo na Geleira).
 *
 * Cada objeto é uma geometria só, com cores por vértice, repetida com InstancedMesh (cor por instância
 * para variar carros, casas e contêineres). O que fica dentro do campo nasce enterrado na neve e aparece
 * conforme o jogador limpa. Os objetos sólidos viram colisores (render/base.js: colliders) com altura:
 * o jogador só esbarra no que já está descoberto.
 */
import { hash2 } from '../core/noise.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import { merge, B, SP, CY, CO, RB, vcMat } from './materials.js';
import { pine, pineLow } from './decor.js';
import { lodSplit } from './lod.js';
import { colliders } from './base.js';
import { BASE_HEIGHT } from '../world/terrain.js';
import { lvl, levelRelief } from '../world/level.js';
import { addOutline } from './toon.js';

const P2 = Math.PI / 2;
const group = new THREE.Group();
scene.add(group);

/* ---------- formas ---------- */
/** Telhado de duas águas: largura w (cumeeira em x), profundidade d, altura h; base em y = 0. */
function gable(w, d, h) {
  const sh = new THREE.Shape();
  sh.moveTo(-d / 2, 0);
  sh.lineTo(d / 2, 0);
  sh.lineTo(0, h);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2);
  g.rotateY(P2);
  return g;
}
/**
 * Neve fofa sobre um telhado de duas águas (mesmos w, d, h do gable, base em x, y, z, girado ry):
 * duas almofadas de cantos redondos que acompanham as águas e passam um pouco do beiral, com
 * pingentes de gelo pendurados nas bordas — como a neve de um desenho, e não uma tampa reta.
 */
function roofSnow(w, d, h, x, y, z, ry = 0, t = Math.min(0.45, Math.max(0.12, h * 0.16))) {
  const L = Math.hypot(d / 2, h),
    a = Math.atan2(h, d / 2),
    c = Math.cos(ry),
    s = Math.sin(ry),
    at = (ox, oy, oz) => [x + ox * c + oz * s, y + oy, z - ox * s + oz * c],
    parts = [],
    n = Math.max(2, Math.round(w / 1.6));
  for (const k of [-1, 1]) {
    // centro da água, afastado pela normal (meio enterrado) e puxado um pouco para o beiral
    const oy = h / 2 + Math.cos(a) * t * 0.4 - Math.sin(a) * 0.1,
      oz = k * (d / 4 + Math.sin(a) * t * 0.4 + Math.cos(a) * 0.1);
    parts.push([RB(w + 0.3, t, L + 0.3, t * 0.48, 2).rotateX(k * a), C.snow, ...at(0, oy, oz), 0, ry]);
    for (let i = 0; i < n; i++) {
      const r = hash2(i * 3 + k * 7, Math.round(w * 10 + d)),
        len = (0.25 + 0.45 * r) * Math.min(1, w / 4);
      parts.push([CO(0.06 + 0.05 * r * Math.min(1, w / 4), len, 5), C.ice, ...at(((i + 0.5) / n - 0.5) * w * 0.94, 0.04 - len / 2, k * (d / 2 + 0.04)), Math.PI]);
    }
  }
  return parts;
}
/** Almofada de neve (bloco de cantos bem redondos) em cima de alguma coisa. */
const pillow = (w, d, t, x, y, z, ry = 0) => [RB(w, t, d, t * 0.48, 2), C.snow, x, y, z, 0, ry];
/** Perfil lateral (pontos [z, y]) extrudado na largura w (em x), com quinas arredondadas. */
function prism(pts, w, bev = 0.06) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), {
    depth: w - 2 * bev,
    bevelEnabled: true,
    bevelThickness: bev,
    bevelSize: bev,
    bevelSegments: 2,
    curveSegments: 1
  });
  g.translate(0, 0, -(w - 2 * bev) / 2);
  g.rotateY(-P2);
  return g;
}
/** Faces chapadas (cristais e pedras lapidadas): cada triângulo com a sua normal. */
function facet(g) {
  const f = g.index ? g.toNonIndexed() : g;
  f.computeVertexNormals();
  return f;
}
const C = {
  white: 0xf1f3f6,
  snow: 0xffffff,
  ice: 0xbfe8fb,
  wood: 0x9a6a3e,
  darkWood: 0x5e3d22,
  roofRed: 0xb5473a,
  roofGrey: 0x5b6270,
  glass: 0x2f4a66,
  frame: 0xe8e2d6,
  steel: 0x8d97a8,
  dark: 0x2a2d33,
  black: 0x18191c,
  brick: 0xa8553f,
  yellow: 0xf2c230,
  red: 0xd8433a,
  green: 0x3f8b52,
  blue: 0x2f5fb3,
  orange: 0xe98a2b,
  stone: 0xa39d92,
  water: 0x7fb6d6
};
/* C.tint = a cor da variante sendo montada (casas, carros, contêineres…): só essas partes são pintadas */
let tintNow = 0xffffff;
Object.defineProperty(C, 'tint', { get: () => tintNow });
/** Janela com moldura e cruzeta (de frente para +z, centrada em x, y; z = fachada). */
const win = (x, y, z, w = 1, h = 1.2, ry = 0) => [
  [B(w + 0.2, h + 0.2, 0.08), C.frame, x, y, z, 0, ry],
  [B(w, h, 0.1), C.glass, x, y, z + (ry ? 0 : 0.02), 0, ry],
  [B(w, 0.06, 0.12), C.frame, x, y, z + 0.03, 0, ry],
  [B(0.06, h, 0.12), C.frame, x, y, z + 0.03, 0, ry]
];

/* ---------- objetos (protótipos) ---------- */
const PROTO = {
  /** Casa térrea com telhado de duas águas coberto de neve, porta, janelas e chaminé (frente +z). */
  house: () => {
    const w = 9,
      d = 7,
      h = 3.2;
    return merge([
      [RB(w, h, d, 0.1), C.tint, 0, h / 2, 0],
      [RB(w + 0.2, 0.3, d + 0.2, 0.08), C.stone, 0, 0.15, 0],
      [gable(w + 0.8, d + 1, 2.6), C.roofRed, 0, h, 0],
      ...roofSnow(w + 0.8, d + 1, 2.6, 0, h, 0),
      [RB(0.7, 1.6, 0.7, 0.05), C.brick, w * 0.28, h + 1.8, -1],
      pillow(0.85, 0.85, 0.22, w * 0.28, h + 2.65, -1),
      [B(1.1, 2.1, 0.12), C.darkWood, 0, 1.05, d / 2 + 0.03],
      [SP(0.06, 6, 4), C.yellow, 0.4, 1.05, d / 2 + 0.12],
      [B(1.6, 0.15, 0.9), C.stone, 0, 0.08, d / 2 + 0.5],
      ...win(-2.8, 1.8, d / 2 + 0.03),
      ...win(2.8, 1.8, d / 2 + 0.03),
      ...win(-2.8, 1.8, -d / 2 - 0.03),
      ...win(2.8, 1.8, -d / 2 - 0.03)
    ]);
  },
  /** Sobrado: dois andares, varanda e telhado escuro. */
  townhouse: () => {
    const w = 7,
      d = 8,
      h = 6.4;
    const parts = [
      [RB(w, h, d, 0.08), C.tint, 0, h / 2, 0],
      [gable(w + 0.6, d + 0.8, 2.4), C.roofGrey, 0, h, 0],
      ...roofSnow(w + 0.6, d + 0.8, 2.4, 0, h, 0),
      [B(1.1, 2.1, 0.12), C.darkWood, -1.6, 1.05, d / 2 + 0.03],
      [B(w * 0.9, 0.15, 1.2), C.white, 0, 3.3, d / 2 + 0.6],
      [B(w * 0.9, 0.7, 0.06), C.white, 0, 3.75, d / 2 + 1.17]
    ];
    for (const x of [-1.8, 1.8]) parts.push(...win(x, 4.8, d / 2 + 0.03));
    parts.push(...win(1.6, 1.8, d / 2 + 0.03));
    return merge(parts);
  },
  /** Cerca de madeira (2 m): estacas pontudas e travessas. */
  picket: () => {
    const parts = [
      [B(2, 0.08, 0.05), C.white, 0, 0.35, 0],
      [B(2, 0.08, 0.05), C.white, 0, 0.8, 0]
    ];
    for (let i = 0; i < 8; i++) {
      const x = -0.875 + i * 0.25;
      parts.push([B(0.09, 1, 0.03), C.white, x, 0.5, 0.03], [CO(0.065, 0.14, 4), C.white, x, 1.07, 0.03, 0, Math.PI / 4]);
    }
    parts.push([B(0.12, 1.15, 0.12), C.white, -1, 0.57, 0]);
    return merge(parts);
  },
  /** Muro de tijolo com grade (3 m). */
  wall: () =>
    merge([
      [RB(3, 1.1, 0.35, 0.04), C.brick, 0, 0.55, 0],
      [B(3.05, 0.1, 0.42), C.stone, 0, 1.12, 0],
      ...Array.from({ length: 10 }, (_, i) => [CY(0.02, 0.02, 1, 5), C.dark, -1.35 + i * 0.3, 1.65, 0]),
      [B(3, 0.05, 0.05), C.dark, 0, 2.1, 0],
      [RB(0.45, 2.3, 0.45, 0.05), C.brick, -1.5, 1.15, 0],
      pillow(0.6, 0.6, 0.18, -1.5, 2.36, 0),
      pillow(3.1, 0.5, 0.14, 0, 1.2, 0)
    ]),
  /** Casinha de cachorro. */
  doghouse: () =>
    merge([
      [RB(1.2, 0.8, 1.4, 0.05), C.red, 0, 0.4, 0],
      [gable(1.5, 1.6, 0.6), C.darkWood, 0, 0.8, 0],
      ...roofSnow(1.5, 1.6, 0.6, 0, 0.8, 0),
      [B(0.5, 0.55, 0.08), C.black, 0, 0.3, 0.68],
      [B(0.5, 0.12, 0.04), C.white, 0, 0.95, 0.71]
    ]),
  /** Balanço: estrutura em A com dois assentos. */
  swing: () => {
    const parts = [[CY(0.06, 0.06, 3.2, 8), C.blue, 0, 2.2, 0, 0, 0, P2]];
    for (const s of [-1, 1]) for (const k of [-1, 1]) parts.push([CY(0.05, 0.05, 2.4, 8), C.blue, s * 1.55, 1.1, k * 0.55, k * 0.45, 0, 0]);
    for (const x of [-0.6, 0.6]) {
      parts.push([CY(0.01, 0.01, 1.6, 4), C.steel, x - 0.2, 1.4, 0], [CY(0.01, 0.01, 1.6, 4), C.steel, x + 0.2, 1.4, 0], [RB(0.5, 0.05, 0.2, 0.02), C.red, x, 0.6, 0]);
    }
    return merge(parts);
  },
  /** Varal com roupas. */
  clothesline: () => {
    const parts = [
      [CY(0.04, 0.04, 1.8, 6), C.steel, -2, 0.9, 0],
      [CY(0.04, 0.04, 1.8, 6), C.steel, 2, 0.9, 0],
      [CY(0.008, 0.008, 4, 4), C.white, 0, 1.75, 0, 0, 0, P2]
    ];
    [C.red, C.blue, C.yellow, C.green].forEach((c, i) => parts.push([B(0.5, 0.6, 0.02), c, -1.3 + i * 0.85, 1.42, 0]));
    return merge(parts);
  },
  /** Árvore de copa redonda (folhas cobertas de neve). */
  roundTree: () => {
    // copa em tufos (bolas de tamanhos diferentes), cada tufo com o seu chapéu de neve
    const parts = [
      [CY(0.16, 0.3, 2.6, 8), C.darkWood, 0, 1.3, 0],
      [CY(0.07, 0.1, 1.1, 6), C.darkWood, 0.35, 2.3, 0.1, 0, 0, -0.7]
    ];
    for (const [x, y, z, r, g] of [
      [0, 3.3, 0, 1.45, 0x3b7f55],
      [1.05, 3.0, 0.35, 1.0, 0x468c5c],
      [-0.95, 3.1, -0.3, 1.05, 0x346f4b],
      [0.2, 4.25, -0.15, 1.0, 0x468c5c],
      [-0.2, 3.0, 1.0, 0.85, 0x3b7f55]
    ])
      parts.push([SP(r, 12, 9), g, x, y, z], [SP(r * 0.9, 12, 7), C.snow, x, y + r * 0.42, z, 0, 0, 0, 1, 0.5, 1]);
    return merge(parts);
  },
  /** Boneco de jardim (anão). */
  gnome: () =>
    merge([
      [CY(0.14, 0.2, 0.35, 8), C.blue, 0, 0.18, 0],
      [SP(0.1, 8, 6), 0xf2c9a0, 0, 0.42, 0],
      [CO(0.13, 0.3, 8), C.red, 0, 0.6, 0],
      [SP(0.09, 8, 6), C.white, 0, 0.33, 0.07]
    ]),
  /** Banco de praça. */
  bench: () =>
    merge([
      [B(1.8, 0.06, 0.45), C.wood, 0, 0.45, 0],
      [B(1.8, 0.4, 0.05), C.wood, 0, 0.75, -0.22, -0.15],
      [B(0.06, 0.45, 0.45), C.black, -0.8, 0.22, 0],
      [B(0.06, 0.45, 0.45), C.black, 0.8, 0.22, 0],
      pillow(1.8, 0.48, 0.1, 0, 0.52, 0)
    ]),
  /** Poste de luz de rua. */
  lamp: () =>
    merge([
      [CY(0.12, 0.16, 0.4, 8), C.dark, 0, 0.2, 0],
      [CY(0.06, 0.08, 4.4, 8), C.dark, 0, 2.4, 0],
      [CY(0.03, 0.03, 0.8, 6), C.dark, 0, 4.5, 0.35, P2],
      [CO(0.3, 0.3, 8), C.dark, 0, 4.55, 0.75, Math.PI],
      [SP(0.16, 8, 6), 0xfff2c4, 0, 4.4, 0.75]
    ]),
  /** Lixeira. */
  bin: () =>
    merge([
      [CY(0.3, 0.26, 0.9, 10), C.green, 0, 0.45, 0],
      [CY(0.33, 0.33, 0.08, 10), C.dark, 0, 0.93, 0]
    ]),
  /** Hidrante. */
  hydrant: () =>
    merge([
      [CY(0.15, 0.18, 0.7, 10), C.red, 0, 0.35, 0],
      [SP(0.16, 10, 6), C.red, 0, 0.72, 0],
      [CY(0.06, 0.06, 0.45, 6), C.yellow, 0, 0.5, 0, 0, 0, P2]
    ]),
  /** Carro (frente +z), pintado pela cor da instância. */
  car: () => {
    // carroceria gordinha, cabine de vidro com colunas na cor do carro, rodas grandes com calota,
    // faróis redondos e neve acumulada no teto, no capô e no porta-malas
    const y0 = 0.98,
      parts = [
        [RB(1.9, 0.72, 4.2, 0.3), C.tint, 0, 0.68, 0],
        [prism([[-1.22, 0], [0.8, 0], [0.18, 0.56], [-0.95, 0.56]], 1.56, 0.07), C.glass, 0, y0, 0],
        [RB(1.6, 0.12, 1.36, 0.05), C.tint, 0, y0 + 0.66, -0.4],
        [B(1.62, 0.6, 0.14), C.tint, 0, y0 + 0.31, -0.33],
        ...[-1, 1].flatMap(s => [
          [B(0.09, 0.86, 0.1), C.tint, s * 0.76, y0 + 0.31, 0.5, -Math.atan2(0.62, 0.56)],
          [B(0.12, 0.62, 0.32), C.tint, s * 0.76, y0 + 0.3, -1.1, Math.atan2(0.27, 0.56)]
        ]),
        pillow(1.66, 1.42, 0.22, 0, y0 + 0.8, -0.4),
        pillow(1.62, 1.05, 0.12, 0, 1.06, 1.5),
        pillow(1.62, 0.65, 0.12, 0, 1.06, -1.78),
        [RB(1.98, 0.24, 0.3, 0.1), C.dark, 0, 0.42, 2.08],
        [RB(1.98, 0.24, 0.3, 0.1), C.dark, 0, 0.42, -2.08],
        [RB(0.8, 0.2, 0.06, 0.03), C.dark, 0, 0.7, 2.1],
        [RB(0.36, 0.18, 0.08, 0.03), 0xe0453a, -0.62, 0.86, -2.09],
        [RB(0.36, 0.18, 0.08, 0.03), 0xe0453a, 0.62, 0.86, -2.09]
      ];
    for (const s of [-1, 1]) {
      parts.push([CY(0.16, 0.16, 0.08, 12), 0xfff2c4, s * 0.62, 0.8, 2.09, P2]);
      for (const z of [-1.35, 1.35]) parts.push([CY(0.4, 0.4, 0.3, 14), C.black, s * 0.84, 0.4, z, 0, 0, P2], [CY(0.2, 0.2, 0.32, 10), 0xd5dbe3, s * 0.84, 0.4, z, 0, 0, P2]);
    }
    return merge(parts);
  },
  /** Ônibus escolar (frente +z): bico do motor, faixa de janelas, placa de pare e neve no teto. */
  bus: () => {
    const parts = [
      [RB(2.5, 2.5, 9.6, 0.4), C.yellow, 0, 1.75, -0.6],
      [RB(2.3, 1.1, 1.6, 0.32), C.yellow, 0, 1.05, 4.75],
      [B(2.54, 0.85, 7.4), C.glass, 0, 2.3, -1.2],
      [RB(2.2, 1.0, 0.1, 0.05), C.glass, 0, 2.3, 4.2],
      [B(2.54, 0.12, 9.4), C.black, 0, 1.45, -0.6],
      [B(2.54, 0.08, 9.4), C.black, 0, 1.15, -0.6],
      [RB(1.3, 0.6, 0.08, 0.04), C.dark, 0, 1.05, 5.56],
      [RB(2.4, 0.26, 0.3, 0.1), C.dark, 0, 0.5, 5.6],
      [RB(2.4, 0.26, 0.3, 0.1), C.dark, 0, 0.5, -5.45],
      [CY(0.32, 0.32, 0.05, 8), C.red, 1.32, 2.0, 3.4, 0, 0, P2],
      [RB(0.5, 0.2, 0.12, 0.04), C.orange, -0.7, 2.86, 4.15],
      [RB(0.5, 0.2, 0.12, 0.04), C.orange, 0.7, 2.86, 4.15],
      pillow(2.4, 9.3, 0.28, 0, 3.08, -0.65),
      pillow(2.1, 1.3, 0.14, 0, 1.64, 4.8)
    ];
    for (let i = 0; i < 6; i++) parts.push([B(2.56, 0.85, 0.14), C.yellow, 0, 2.3, -4.6 + i * 1.36]);
    for (const s of [-1, 1]) {
      parts.push([CY(0.17, 0.17, 0.08, 12), 0xfff2c4, s * 0.8, 1.3, 5.56, P2]);
      for (const z of [-3.3, 3.9]) parts.push([CY(0.56, 0.56, 0.42, 14), C.black, s * 1.1, 0.56, z, 0, 0, P2], [CY(0.27, 0.27, 0.44, 10), 0xd5dbe3, s * 1.1, 0.56, z, 0, 0, P2]);
    }
    return merge(parts);
  },
  /** Prédio da escola: dois andares, muitas janelas, relógio, entrada com marquise (frente +z). */
  school: () => {
    const w = 34,
      d = 12,
      h = 8;
    const parts = [
      [RB(w, h, d, 0.2), 0xe8c77a, 0, h / 2, 0],
      [RB(w + 0.4, 0.5, d + 0.4, 0.1), C.white, 0, h + 0.25, 0],
      pillow(w + 0.1, d + 0.1, 0.4, 0, h + 0.62, 0),
      [RB(8, 3, 3, 0.2), C.white, 0, 1.5, d / 2 + 1.5],
      [B(8.4, 0.3, 3.4), C.roofRed, 0, 3.1, d / 2 + 1.5],
      [B(2.6, 2.4, 0.1), C.glass, 0, 1.2, d / 2 + 3.02],
      [RB(6, 3, 0.6, 0.2), C.white, 0, h + 1.8, d / 2 - 0.3],
      [CY(1, 1, 0.15, 24), C.white, 0, h + 1.8, d / 2 + 0.05, P2],
      [B(0.08, 0.7, 0.05), C.black, 0, h + 2, d / 2 + 0.15],
      [B(0.5, 0.08, 0.05), C.black, 0.22, h + 1.8, d / 2 + 0.15]
    ];
    for (let i = 0; i < 10; i++) {
      const x = -w / 2 + 2 + i * ((w - 4) / 9);
      if (Math.abs(x) > 4.5) parts.push(...win(x, 2, d / 2 + 0.03, 1.6, 1.6));
      parts.push(...win(x, 5.6, d / 2 + 0.03, 1.6, 1.6), ...win(x, 5.6, -d / 2 - 0.03, 1.6, 1.6));
    }
    return merge(parts);
  },
  /** Tabela de basquete (aro para +z). */
  hoop: () =>
    merge([
      [CY(0.1, 0.12, 3.2, 8), C.blue, 0, 1.6, -0.8],
      [B(0.1, 0.1, 0.9), C.blue, 0, 3.1, -0.4],
      [B(1.8, 1.1, 0.06), C.white, 0, 3.3, 0.05],
      [B(0.6, 0.45, 0.07), C.red, 0, 3.15, 0.06],
      [new THREE.TorusGeometry(0.23, 0.02, 6, 16), C.orange, 0, 3.05, 0.35, P2]
    ]),
  /** Mastro com bandeira. */
  flagpole: () =>
    merge([
      [CY(0.06, 0.08, 9, 8), C.steel, 0, 4.5, 0],
      [SP(0.12, 8, 6), C.yellow, 0, 9.05, 0],
      [B(1.8, 1.2, 0.03), C.green, 0.95, 8.2, 0],
      [B(0.8, 0.6, 0.04), C.yellow, 0.95, 8.2, 0]
    ]),
  /** Escorregador. */
  slide: () =>
    merge([
      [B(0.9, 0.08, 3.4), C.red, 0, 1.15, 1.2, -0.62],
      [B(0.08, 0.3, 3.4), C.red, -0.45, 1.3, 1.2, -0.62],
      [B(0.08, 0.3, 3.4), C.red, 0.45, 1.3, 1.2, -0.62],
      [B(1, 0.1, 1), C.yellow, 0, 2.1, -0.6],
      ...[-1, 1].flatMap(s => [-1.05, -0.15].map(z => [CY(0.05, 0.05, 2.1, 6), C.blue, s * 0.45, 1.05, z])),
      ...Array.from({ length: 5 }, (_, i) => [B(0.9, 0.05, 0.12), C.blue, 0, 0.35 + i * 0.4, -1.3])
    ]),
  /** Loja de esquina: fachada colorida, vitrine, toldo listrado e placa (frente +z). */
  shop: () => {
    const w = 9,
      d = 10,
      h = 7;
    const parts = [
      [RB(w, h, d, 0.1), C.tint, 0, h / 2, 0],
      [B(w + 0.3, 0.4, d + 0.3), C.white, 0, h + 0.2, 0],
      pillow(w + 0.1, d + 0.1, 0.36, 0, h + 0.55, 0),
      [B(w - 1.6, 2.2, 0.1), C.glass, 0, 1.6, d / 2 + 0.03],
      [B(w - 1.4, 0.15, 0.15), C.frame, 0, 2.75, d / 2 + 0.06],
      [RB(w - 2, 0.9, 0.25, 0.08), C.black, 0, 3.6, d / 2 + 0.1],
      ...win(-2, 5.4, d / 2 + 0.03),
      ...win(2, 5.4, d / 2 + 0.03)
    ];
    for (let i = 0; i < 6; i++) parts.push([B(w / 6, 0.08, 1.6), i % 2 ? C.white : C.red, -w / 2 + (i + 0.5) * (w / 6), 3, d / 2 + 0.75, 0.35]);
    return merge(parts);
  },
  /** Barraca de feira: mesa, caixotes de frutas e toldo listrado. */
  stall: () => {
    const parts = [
      [B(3, 0.08, 1.4), C.wood, 0, 0.9, 0],
      ...[-1, 1].flatMap(s => [-0.6, 0.6].map(z => [CY(0.04, 0.04, 2.4, 6), C.steel, s * 1.45, 1.2, z])),
      [B(0.7, 0.3, 0.5), C.wood, -0.9, 1.1, 0],
      [B(0.7, 0.3, 0.5), C.wood, 0, 1.1, 0],
      [B(0.7, 0.3, 0.5), C.wood, 0.9, 1.1, 0]
    ];
    // montinhos de frutas: bolinhas empilhadas em cada caixote
    [C.orange, C.red, 0x7cc243].forEach((c, k) => {
      for (let i = 0; i < 7; i++) {
        const top = i === 6;
        parts.push([SP(0.11, 8, 6), c, (k - 1) * 0.9 + (top ? 0 : ((i % 3) - 1) * 0.2), top ? 1.42 : 1.29, top ? 0 : (Math.floor(i / 3) - 0.5) * 0.2]);
      }
    });
    for (let i = 0; i < 6; i++) parts.push([B(0.5, 0.06, 1.7), i % 2 ? C.white : C.tint, -1.25 + i * 0.5, 2.45, 0, 0.12]);
    return merge(parts);
  },
  /** Mercado municipal: galpão com arcos e telhado curvo (frente +z). */
  market: () => {
    const w = 30,
      d = 18,
      h = 7;
    const parts = [
      [RB(w, h, d, 0.2), 0xd9b98a, 0, h / 2, 0],
      [new THREE.CylinderGeometry(d / 2 + 0.6, d / 2 + 0.6, w + 0.8, 24, 1, false, -P2, Math.PI), C.roofRed, 0, h, 0, 0, 0, P2],
      [B(w - 4, 2, 0.4), C.white, 0, h + 0.4, d / 2 + 0.2]
    ];
    for (let i = 0; i < 5; i++) parts.push([B(3.6, 4.2, 0.12), C.glass, -12 + i * 6, 2.3, d / 2 + 0.03], [new THREE.TorusGeometry(1.8, 0.15, 6, 16, Math.PI), C.white, -12 + i * 6, 4.4, d / 2 + 0.08]);
    return merge(parts);
  },
  /** Chafariz de três pratos. */
  fountain: () =>
    merge([
      [CY(7, 7.3, 0.9, 40), C.stone, 0, 0.45, 0],
      [CY(6.5, 6.5, 0.1, 40), C.water, 0, 0.75, 0],
      [CY(0.6, 0.8, 2.6, 16), C.stone, 0, 1.6, 0],
      [CY(2.6, 1.2, 0.4, 24), C.stone, 0, 2.9, 0],
      [CY(0.35, 0.45, 1.6, 12), C.stone, 0, 3.8, 0],
      [CY(1.4, 0.6, 0.3, 20), C.stone, 0, 4.6, 0],
      [SP(0.35, 10, 8), C.stone, 0, 5, 0],
      [CY(6.9, 6.9, 0.25, 40, 1, true), C.snow, 0, 0.95, 0]
    ]),
  /** Igreja: nave, torre com sino e cruz, rosácea (frente +z). */
  church: () => {
    const parts = [
      [RB(14, 9, 26, 0.2), C.white, 0, 4.5, 0],
      [gable(26.4, 15, 6), C.roofRed, 0, 9, 0, 0, P2],
      ...roofSnow(26.4, 15, 6, 0, 9, 0, P2),
      [RB(6, 22, 6, 0.2), C.white, 0, 11, 13],
      [CO(4.4, 7, 4), C.roofRed, 0, 25.5, 13, 0, Math.PI / 4],
      [B(0.3, 2.2, 0.3), C.yellow, 0, 30, 13],
      [B(1.3, 0.3, 0.3), C.yellow, 0, 30.4, 13],
      [CY(1.6, 1.6, 0.15, 24), C.glass, 0, 15, 16.05, P2],
      [B(2.4, 4, 0.12), C.darkWood, 0, 2, 16.05],
      [new THREE.TorusGeometry(1.2, 0.2, 6, 16, Math.PI), C.stone, 0, 4, 16.1]
    ];
    for (const z of [-8, -2, 4]) for (const s of [-1, 1]) parts.push([B(0.12, 3.4, 1.4), C.glass, s * 7.05, 4.5, z]);
    return merge(parts);
  },
  /** Coreto: octógono com colunas e cúpula. */
  bandstand: () => {
    const parts = [
      [CY(5, 5.2, 1, 8), C.stone, 0, 0.5, 0],
      [CO(5.8, 2.6, 8), C.green, 0, 5.6, 0],
      [CO(5.9, 0.8, 8), C.snow, 0, 6.4, 0],
      [SP(0.4, 8, 6), C.yellow, 0, 7, 0]
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      parts.push([CY(0.18, 0.18, 3.4, 8), C.white, Math.cos(a) * 4.5, 2.7, Math.sin(a) * 4.5]);
    }
    return merge(parts);
  },
  /** Estátua sobre pedestal. */
  statue: () =>
    merge([
      [RB(2, 2.2, 2, 0.1), C.stone, 0, 1.1, 0],
      [CY(0.35, 0.45, 1.6, 10), 0x6f8f7a, 0, 3, 0],
      [SP(0.35, 10, 8), 0x6f8f7a, 0, 4.05, 0],
      [CY(0.1, 0.1, 1, 6), 0x6f8f7a, 0.45, 3.3, 0, 0, 0, -0.6]
    ]),
  /** Trave de futebol com rede (boca para +x): a rede desce do travessão para trás do gol (-x). */
  goal: () => {
    const D = 1.7, // fundo da rede
      parts = [
        [CY(0.06, 0.06, 2.44, 8), C.white, 0, 1.22, -3.66],
        [CY(0.06, 0.06, 2.44, 8), C.white, 0, 1.22, 3.66],
        [CY(0.06, 0.06, 7.32, 8), C.white, 0, 2.44, 0, P2],
        // armação de trás
        [CY(0.035, 0.035, 7.32, 6), 0xcfd6df, -D, 0.04, 0, P2],
        [CY(0.035, 0.035, Math.hypot(D, 2.44), 6), 0xcfd6df, -D / 2, 1.22, -3.66, 0, 0, -Math.atan2(D, 2.44)],
        [CY(0.035, 0.035, Math.hypot(D, 2.44), 6), 0xcfd6df, -D / 2, 1.22, 3.66, 0, 0, -Math.atan2(D, 2.44)]
      ];
    return merge(parts);
  },
  /** Rede da trave (mesma posição da trave): do travessão até o chão atrás, em malha. */
  goalNet: () => {
    const D = 1.7,
      Lr = Math.hypot(D, 2.44),
      a = -Math.atan2(D, 2.44),
      parts = [];
    for (let i = 0; i <= 12; i++) parts.push([CY(0.016, 0.016, Lr, 3), 0xf4f7fb, -D / 2, 1.22, -3.66 + i * 0.61, 0, 0, a]);
    for (let i = 0; i <= 6; i++) parts.push([CY(0.016, 0.016, 7.32, 3), 0xf4f7fb, -D + (i / 6) * D, 0.05 + (i / 6) * 2.39, 0, P2]);
    // laterais: triângulos de fios verticais
    for (const z of [-3.66, 3.66]) for (let i = 1; i < 4; i++) parts.push([CY(0.016, 0.016, 2.44 * (1 - i / 4), 3), 0xf4f7fb, -(i / 4) * D, 1.22 * (1 - i / 4), z]);
    return merge(parts);
  },
  /** Arquibancada (10 m, 6 degraus) com cobertura (frente +z). */
  bleacher: () => {
    const parts = [];
    for (let i = 0; i < 6; i++) parts.push([RB(10, 0.45, 0.9, 0.06), i % 2 ? C.blue : C.white, 0, 0.25 + i * 0.45, -i * 0.9], pillow(9.9, 0.7, 0.1, 0, 0.5 + i * 0.45, -i * 0.9 + 0.05));
    parts.push(
      [RB(10, 6.9, 0.3, 0.06), 0x9fb2cf, 0, 3.45, -5.6],
      [RB(10.3, 0.34, 6.8, 0.12), C.blue, 0, 6.5, -2.4, 0.12],
      [RB(10.2, 0.3, 6.6, 0.14), C.snow, 0, 6.78, -2.4, 0.12]
    );
    for (const x of [-4.7, 4.7]) parts.push([CY(0.13, 0.16, 6, 8), C.steel, x, 3, 0.4], [B(0.16, 0.16, 6.6), C.steel, x, 6.27, -2.4, 0.12]);
    return merge(parts);
  },
  /** Torre de refletores. */
  floodlight: () => {
    const parts = [
      [CY(0.35, 0.5, 22, 10), C.steel, 0, 11, 0],
      [B(4.4, 2.6, 0.4), C.dark, 0, 23, 0.2]
    ];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) parts.push([CY(0.38, 0.38, 0.2, 10), 0xfff6d8, -1.6 + i * 1.07, 22.2 + j * 0.8, 0.45, P2]);
    return merge(parts);
  },
  /** Placar. */
  scoreboard: () =>
    merge([
      [CY(0.25, 0.25, 6, 8), C.steel, -3, 3, 0],
      [CY(0.25, 0.25, 6, 8), C.steel, 3, 3, 0],
      [RB(9, 3.4, 0.5, 0.1), C.black, 0, 7.2, 0],
      [B(2, 1.2, 0.1), 0xff5a3a, -2.4, 7.3, 0.27],
      [B(2, 1.2, 0.1), 0xff5a3a, 2.4, 7.3, 0.27],
      pillow(9.1, 0.66, 0.24, 0, 9.0, 0)
    ]),
  /** Contêiner (12 m), pintado pela cor da instância. */
  container: () => {
    const parts = [[B(2.45, 2.6, 12), C.tint, 0, 1.3, 0]];
    for (let i = 0; i < 16; i++) for (const s of [-1, 1]) parts.push([B(0.05, 2.4, 0.18), C.tint, s * 1.24, 1.3, -5.6 + i * 0.75]);
    parts.push(pillow(2.4, 11.9, 0.22, 0, 2.66, 0), [B(2.3, 2.4, 0.08), C.dark, 0, 1.3, 6.01]);
    return merge(parts);
  },
  /** Guindaste de pórtico do porto. */
  crane: () => {
    const parts = [];
    for (const x of [-6, 6]) for (const z of [-4, 4]) parts.push([B(0.8, 26, 0.8), C.orange, x, 13, z]);
    parts.push([B(13, 1.6, 1.6), C.orange, 0, 25, -4], [B(13, 1.6, 1.6), C.orange, 0, 25, 4], [B(1.4, 1.4, 44), C.orange, 0, 27, -6], [RB(3.2, 2.6, 3.2, 0.2), C.white, 0, 25.8, 2], [B(1.2, 7, 0.08), C.dark, 0, 22, -16], [RB(2.4, 1, 3, 0.1), C.steel, 0, 18, -16]);
    for (const x of [-6, 6]) parts.push([B(1.2, 0.8, 9.6), C.dark, x, 0.4, 0]);
    return merge(parts);
  },
  /** Galpão do porto (frente +z). */
  warehouse: () => {
    const w = 30,
      d = 24,
      h = 10;
    return merge([
      [RB(w, h, d, 0.2), C.tint, 0, h / 2, 0],
      [new THREE.CylinderGeometry(d / 2 + 0.5, d / 2 + 0.5, w + 0.6, 24, 1, false, -0.7, 1.4), C.roofGrey, 0, h - 9.3, 0, 0, 0, P2],
      [B(8, 7, 0.12), C.dark, -6, 3.5, d / 2 + 0.03],
      [B(8, 7, 0.12), C.dark, 6, 3.5, d / 2 + 0.03],
      [RB(w - 6, 1.6, 0.2, 0.08), C.white, 0, h - 1.3, d / 2 + 0.05]
    ]);
  },
  /** Barco de pesca preso no gelo. */
  boat: () =>
    merge([
      [RB(3.6, 1.8, 11, 0.6), C.tint, 0, 0.6, 0],
      [CO(1.8, 3, 4), C.tint, 0, 0.6, 6.8, P2, Math.PI / 4],
      [B(3.62, 0.25, 11), C.white, 0, 1.45, 0],
      [RB(2.6, 2.2, 3.4, 0.2), C.white, 0, 2.6, -1.5],
      [B(2.62, 0.6, 3.42), C.glass, 0, 3.1, -1.5],
      [CY(0.08, 0.08, 6, 6), C.dark, 0, 4.5, 1.5],
      pillow(2.6, 3.4, 0.26, 0, 3.8, -1.5),
      pillow(3.2, 6, 0.2, 0, 1.62, 2.3)
    ]),
  /** Farol listrado. */
  lighthouse: () => {
    const parts = [];
    for (let i = 0; i < 6; i++) parts.push([CY(2.4 - i * 0.2, 2.6 - i * 0.2, 3, 16), i % 2 ? C.white : C.red, 0, 1.5 + i * 3, 0]);
    parts.push([CY(1.6, 1.6, 2, 16), C.glass, 0, 19, 0], [SP(0.8, 10, 8), 0xfff2c4, 0, 19, 0], [CO(2, 2, 16), C.red, 0, 21, 0], [CY(2.2, 2.2, 0.3, 16), C.dark, 0, 18, 0]);
    return merge(parts);
  },
  /** Cabana de troncos com telhado nevado (frente +z). */
  cabin: () => {
    const parts = [];
    for (let i = 0; i < 8; i++) {
      parts.push([CY(0.18, 0.18, 7, 8), C.wood, 0, 0.2 + i * 0.36, 2.8, 0, 0, P2], [CY(0.18, 0.18, 7, 8), C.wood, 0, 0.2 + i * 0.36, -2.8, 0, 0, P2]);
      parts.push([CY(0.18, 0.18, 6, 8), C.darkWood, 3.3, 0.38 + i * 0.36, 0, P2], [CY(0.18, 0.18, 6, 8), C.darkWood, -3.3, 0.38 + i * 0.36, 0, P2]);
    }
    parts.push([gable(7.8, 7.2, 2.6), C.darkWood, 0, 2.9, 0], ...roofSnow(7.8, 7.2, 2.6, 0, 2.9, 0), [B(1, 1.9, 0.1), C.darkWood, 0, 0.95, 3], ...win(2, 1.6, 3), [RB(0.7, 2, 0.7, 0.05), C.stone, -2.2, 4.3, -0.8]);
    return merge(parts);
  },
  /** Cabana de pesca no gelo, com buraco e banquinho. */
  fishhut: () =>
    merge([
      [RB(2.4, 2.1, 2.4, 0.08), C.tint, 0, 1.05, 0],
      [gable(2.7, 2.8, 0.9), C.roofGrey, 0, 2.1, 0],
      ...roofSnow(2.7, 2.8, 0.9, 0, 2.1, 0),
      [B(0.8, 1.6, 0.06), C.darkWood, 0, 0.8, 1.22],
      [CY(0.3, 0.3, 0.05, 12), 0x1d3a52, 1.6, 0.03, 1.2],
      [CY(0.25, 0.25, 0.35, 8), C.wood, 1.9, 0.18, 0.4]
    ]),
  /** Píer de madeira (10 m para +z). */
  dock: () => {
    const parts = [[B(2.4, 0.15, 10), C.wood, 0, 0.9, 5]];
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) parts.push([CY(0.12, 0.12, 2, 6), C.darkWood, s * 1.1, 0.3, 1 + i * 2]);
    parts.push(pillow(2.35, 9.9, 0.16, 0, 1.03, 5));
    return merge(parts);
  },
  /** Rocha (escala variável). */
  rock: () =>
    merge([
      [new THREE.DodecahedronGeometry(1, 0), 0x7d8088, 0, 0.5, 0, 0.3, 0.5, 0, 1.3, 0.8, 1],
      [new THREE.DodecahedronGeometry(0.7, 0), 0x6c6f78, 0.8, 0.35, 0.3, 0.5, 0, 0.4],
      [new THREE.DodecahedronGeometry(0.9, 0), C.snow, 0, 1, 0, 0, 0.3, 0, 1.25, 0.35, 0.95]
    ]),
  /** Turbina eólica (as pás giram: guardadas à parte). */
  turbine: () =>
    merge([
      [CY(0.9, 1.6, 60, 12), C.white, 0, 30, 0],
      [RB(2.4, 2.4, 6, 0.6), C.white, 0, 61, -1]
    ]),
  blades: () => {
    const parts = [[SP(1, 12, 8), C.white, 0, 0, 0]];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      parts.push([RB(1.4, 26, 0.3, 0.1), C.white, Math.sin(a) * 13, Math.cos(a) * 13, 0, 0, 0, -a]);
    }
    return merge(parts);
  },
  /** Torre de linha de transmissão. */
  pylon: () => {
    const parts = [];
    for (const s of [-1, 1]) for (const k of [-1, 1]) parts.push([B(0.3, 26, 0.3), C.steel, s * 1.6, 13, k * 1.6, k * 0.06, 0, -s * 0.06]);
    for (const y of [16, 22]) parts.push([B(12, 0.3, 0.4), C.steel, 0, y, 0]);
    for (let i = 0; i < 6; i++) parts.push([B(3.4, 0.15, 0.15), C.steel, 0, 3 + i * 3.6, 1.6, 0, 0, i % 2 ? 0.7 : -0.7]);
    return merge(parts);
  },
  /** Celeiro e silo. */
  barn: () =>
    merge([
      [RB(14, 8, 20, 0.2), C.red, 0, 4, 0],
      [gable(20.6, 15, 6), C.roofGrey, 0, 8, 0, 0, P2],
      ...roofSnow(20.6, 15, 6, 0, 8, 0, P2),
      [SP(3.1, 16, 8), C.snow, 11, 18.65, -4, 0, 0, 0, 1, 0.45, 1],
      [B(5, 6, 0.12), C.white, 0, 3, 10.03],
      [B(5, 0.25, 0.14), C.white, 0, 3, 10.05, 0, 0, 0.85],
      [CY(3.5, 3.5, 18, 20), C.steel, 11, 9, -4],
      [SP(3.6, 16, 8), C.steel, 11, 18, -4, 0, 0, 0, 1, 0.5, 1]
    ]),
  /** Estação de pesquisa polar: módulos em palafitas, cúpula de radar e antena. */
  station: () => {
    const parts = [];
    for (let i = 0; i < 3; i++) {
      parts.push([RB(6, 3.4, 14, 1.2), i === 1 ? C.red : C.orange, -8 + i * 8, 4.2, 0]);
      for (const s of [-1, 1]) for (const z of [-5, 5]) parts.push([CY(0.2, 0.2, 2.6, 6), C.steel, -8 + i * 8 + s * 2.4, 1.3, z]);
      parts.push(pillow(4.4, 12.8, 0.4, -8 + i * 8, 5.95, 0));
    }
    parts.push([SP(4, 16, 12), C.white, 14, 4, 0], [CY(0.3, 0.3, 18, 6), C.steel, -16, 9, 5], [CY(1.6, 0.1, 0.3, 12), C.white, -16, 16, 5.6, 0.6]);
    return merge(parts);
  },
  /** Torre de gelo (serac). */
  serac: () =>
    merge([
      [facet(CO(2.8, 14, 5)), 0x9fd4ef, 0, 6.8, 0, 0, 0.3, 0.05],
      [facet(CO(1.7, 9, 5)), 0xc9eefc, 2.1, 4.1, 0.8, 0, 1.1, -0.3],
      [facet(CO(2, 10, 5)), 0x86c3e3, -2, 4.5, -1, -0.15, 0.6, 0.26],
      [facet(CO(1.1, 5.5, 5)), 0xdff6ff, 0.6, 2.4, -2.2, -0.38, 0.2, 0],
      [facet(CO(0.9, 4, 5)), 0xb3e2f6, -0.9, 1.8, 2.1, 0.35, 0.9, 0.1],
      [SP(3.7, 14, 8), C.snow, 0, 0.1, 0, 0, 0, 0, 1, 0.3, 1]
    ]),
  /** Bandeirinha de rota (vermelha). */
  marker: () =>
    merge([
      [CY(0.05, 0.05, 3, 6), C.dark, 0, 1.5, 0],
      [B(0.8, 0.5, 0.03), C.red, 0.4, 2.7, 0]
    ]),
  /** Ponte de madeira sobre o rio congelado (para +z). */
  bridge: () => {
    const parts = [[B(4, 0.3, 22), C.wood, 0, 1.6, 0]];
    for (const s of [-1, 1]) {
      parts.push([B(0.15, 0.15, 22), C.darkWood, s * 1.9, 2.6, 0]);
      for (let i = 0; i < 8; i++) parts.push([CY(0.08, 0.08, 1, 6), C.darkWood, s * 1.9, 2.1, -10 + i * 2.85]);
    }
    for (const z of [-9, 9]) for (const s of [-1, 1]) parts.push([CY(0.25, 0.25, 2.4, 8), C.darkWood, s * 1.7, 0.4, z]);
    parts.push(pillow(3.9, 21.8, 0.18, 0, 1.82, 0));
    return merge(parts);
  },
  pine: () => pine
};

/* ---------- montagem ---------- */
const placed = {}; // nome → [[x, z, ry, s, cor, y?], …]
const NO_OUTLINE = new Set(['goalNet']);
let spinners = [];
function put(name, x, z, ry = 0, s = 1, color = 0xffffff, solid = 0, y = null) {
  (placed[name] ||= []).push([x, z, ry, s, color, y]);
  // colisor com altura: o jogador só esbarra quando o objeto já apareceu da neve
  if (solid) colliders.push({ x, z, r: solid * s, h: (PROTO_H[name] || 2) * s });
}
const PROTO_H = { house: 5, townhouse: 8, doghouse: 1, swing: 2.2, roundTree: 4, bench: 0.8, lamp: 4, bin: 0.9, hydrant: 0.8, car: 1.8, bus: 3, school: 8, hoop: 3, flagpole: 9, slide: 2, shop: 7, stall: 2.4, market: 7, fountain: 1, church: 9, bandstand: 6, statue: 3, goal: 2.4, bleacher: 3, floodlight: 22, scoreboard: 9, container: 2.6, crane: 26, warehouse: 10, boat: 3, lighthouse: 20, cabin: 3, fishhut: 2, rock: 1, turbine: 60, pylon: 26, barn: 8, station: 6, serac: 14, pine: 6 };
const rnd = (i, j) => hash2(i * 7 + lvl.n * 131, j * 13 - lvl.n * 17);
const CAR_COLORS = [0xd8433a, 0x2f5fb3, 0xf1f3f6, 0x2a2d33, 0x8d97a8, 0x3f8b52, 0xf2c230, 0x7a3fb0];
const HOUSE_COLORS = [0xf3e3c3, 0xd9e8f5, 0xf5d0c5, 0xd4ecd0, 0xfff1b8, 0xe6d4f2];
const BOX_COLORS = [0xc0392b, 0x2f6fb3, 0x2e8b57, 0xe67e22, 0x8e44ad, 0x7f8c8d, 0xd4ac0d];
/** Cerca/muro em volta do retângulo (menos a borda da fábrica, que ganha um portão). */
function ring(name, step, m = 0.3, gate = 3) {
  const { x0, x1, z0, zs } = lvl;
  for (let x = x0 + step / 2; x < x1; x += step) {
    put(name, x, z0 - m, 0);
    if (Math.abs(x) > gate) put(name, x, zs + m, 0);
  }
  for (let z = z0 + step / 2; z < zs; z += step) {
    put(name, x0 - m, z, P2);
    put(name, x1 + m, z, P2);
  }
}
/** Pinheiros espalhados fora da área (entre d0 e d1 m da borda), em grupos. */
function forest(n, d0, d1, dens = 0.5) {
  const { x0, x1, z0, zs } = lvl;
  for (let i = 0; i < n; i++) {
    const side = Math.floor(rnd(i, 1) * 4),
      t = rnd(i, 2),
      d = d0 + (d1 - d0) * Math.pow(rnd(i, 3), 0.7);
    let x, z;
    if (side === 0) [x, z] = [x0 - d, z0 + t * (zs - z0)];
    else if (side === 1) [x, z] = [x1 + d, z0 + t * (zs - z0)];
    else if (side === 2) [x, z] = [x0 - d1 + t * (x1 - x0 + 2 * d1), z0 - d];
    else [x, z] = [x0 - d1 + t * (x1 - x0 + 2 * d1), zs + d];
    if (rnd(i, 5) > dens) continue;
    put('pine', x, z, rnd(i, 6) * 6, 0.8 + rnd(i, 7) * 1.4, 0xffffff);
  }
}
const THEMES = {
  quintal() {
    const { x0, x1, z0, zs, z1 } = lvl;
    ring('picket', 2, 0.2, 1.5);
    put('house', x0 - 6.5, (z0 + zs) / 2 + 2, P2, 1, HOUSE_COLORS[0]);
    put('townhouse', x1 + 7, z0 + 6, -P2, 1, HOUSE_COLORS[2]);
    put('house', 0, z0 - 9, 0, 1, HOUSE_COLORS[3]);
    put('house', x1 + 8, zs - 2, -P2, 1, HOUSE_COLORS[1]);
    put('doghouse', x0 + 2.2, z0 + 2.5, 0.4, 1, 0xffffff, 0.8);
    put('swing', x1 - 4, (z0 + z1) / 2 - 2, P2, 1, 0xffffff, 1.6);
    put('roundTree', x1 - 2.6, z0 + 2.6, 0, 1, 0xffffff, 0.5);
    put('roundTree', x0 + 3, z1 - 3, 1, 0.8, 0xffffff, 0.5);
    put('clothesline', -3, z0 + 5, 0.2);
    put('gnome', 2, z0 + 7, 2.5);
    put('gnome', x0 + 4.5, z1 - 2, 0.7);
    put('bench', 4, z1 - 1.5, Math.PI, 1, 0xffffff, 1);
    forest(60, 16, 40, 0.6);
  },
  escola() {
    const { x0, x1, z0, zs, L } = lvl;
    ring('wall', 3, 0.3, 3);
    put('school', 0, z0 - 9, 0);
    const cz = z0 + L * 0.55;
    put('hoop', -10.6, cz, P2, 1, 0xffffff, 0.4);
    put('hoop', 10.6, cz, -P2, 1, 0xffffff, 0.4);
    put('flagpole', -14, z0 + 3, 0, 1, 0xffffff, 0.3);
    put('slide', x1 - 4, z0 + 5, -0.5, 1, 0xffffff, 1.4);
    put('roundTree', x0 + 4, z0 + 4, 0, 1.1, 0xffffff, 0.5);
    put('roundTree', x1 - 4, cz + 12, 2, 1, 0xffffff, 0.5);
    for (const z of [cz - 4, cz + 4]) {
      put('bench', x0 + 1.5, z, P2, 1, 0xffffff, 1);
      put('bench', x1 - 1.5, z, -P2, 1, 0xffffff, 1);
    }
    put('bin', x0 + 1.2, cz, 0, 1, 0xffffff, 0.4);
    put('bin', x1 - 1.2, cz + 9, 0, 1, 0xffffff, 0.4);
    put('bus', x1 + 9, zs - 10, 0, 1, 0xffffff);
    for (let i = 0; i < 4; i++) put('townhouse', x0 - 10, z0 + 8 + i * 9, P2, 1, HOUSE_COLORS[i % 6]);
    forest(80, 14, 50, 0.5);
  },
  rua() {
    const { x0, x1, z0, zs, z1, W } = lvl;
    // lojas dos dois lados, o mercado municipal no fundo
    for (let z = zs - 5, i = 0; z > z0 - 4; z -= 10, i++) {
      put('shop', x0 - 5.2, z, P2, 1, HOUSE_COLORS[i % 6]);
      put('shop', x1 + 5.2, z, -P2, 1, HOUSE_COLORS[(i + 3) % 6]);
    }
    put('market', 0, z0 - 10, 0);
    const sw = W / 2 - 1.6;
    for (let z = z1 - 6; z > z0 + 3; z -= 15) {
      put('lamp', x0 + 0.8, z, P2);
      put('lamp', x1 - 0.8, z - 7, -P2);
    }
    // barracas da feira no meio da rua, carros estacionados junto ao meio-fio, hidrantes
    for (let z = z1 - 12, i = 0; z > z0 + 8; z -= 9, i++) put('stall', 0, z, rnd(i, 9) > 0.5 ? 0 : Math.PI, 1, BOX_COLORS[i % 7], 1.4);
    for (let z = z1 - 8, i = 0; z > z0 + 4; z -= 7, i++) {
      if (rnd(i, 1) < 0.6) put('car', -(sw - 3.4), z, Math.PI, 1, CAR_COLORS[i % 8], 1.6);
      if (rnd(i, 2) < 0.6) put('car', sw - 3.4, z - 3, 0, 1, CAR_COLORS[(i + 3) % 8], 1.6);
    }
    for (let z = z1 - 20; z > z0; z -= 30) {
      put('hydrant', x0 + 2.4, z, 0, 1, 0xffffff, 0.3);
      put('bin', x1 - 2.4, z + 6, 0, 1, 0xffffff, 0.4);
    }
  },
  praca() {
    const { x0, x1, z0, zs, L, W } = lvl,
      cz = z0 + L / 2;
    put('fountain', 0, cz, 0, 1, 0xffffff, 7.2);
    put('church', 0, z0 - 18, 0);
    put('bandstand', W * 0.28, cz - L * 0.28, 0, 1, 0xffffff, 5);
    put('statue', -W * 0.28, cz + L * 0.28, 0.5, 1, 0xffffff, 1.4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      put('bench', Math.cos(a) * 11, cz + Math.sin(a) * 11, -a - P2, 1, 0xffffff, 1);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      put('lamp', Math.cos(a) * 24, cz + Math.sin(a) * 24, -a - P2, 1, 0xffffff, 0.2);
    }
    // árvores nos canteiros dos cantos
    for (let i = 0; i < 28; i++) {
      const qx = rnd(i, 1) < 0.5 ? -1 : 1,
        qz = rnd(i, 2) < 0.5 ? -1 : 1,
        x = qx * (W * 0.3 + rnd(i, 3) * W * 0.17),
        z = cz + qz * (L * 0.3 + rnd(i, 4) * L * 0.17);
      put('roundTree', x, z, rnd(i, 5) * 6, 0.9 + rnd(i, 6) * 0.7, 0xffffff, 0.5);
    }
    // casario colorido em volta
    for (let z = zs - 6, i = 0; z > z0; z -= 9, i++) {
      put('townhouse', x0 - 6, z, P2, 1, HOUSE_COLORS[i % 6]);
      put('townhouse', x1 + 6, z, -P2, 1, HOUSE_COLORS[(i + 2) % 6]);
    }
    for (let x = x0 + 6, i = 0; x < x1; x += 9, i++) if (Math.abs(x) > 12) put('townhouse', x, z0 - 7, 0, 1, HOUSE_COLORS[(i + 4) % 6]);
  },
  campo() {
    const { x0, x1, z0, zs, z1 } = lvl,
      m = 5,
      cz = (z0 + m + z1 - m) / 2;
    for (const [x, ry] of [[x0 + m, 0], [x1 - m, Math.PI]]) {
      put('goal', x, cz, ry);
      put('goalNet', x, cz, ry);
    }
    for (let x = x0 + 6; x < x1 - 4; x += 10.4) put('bleacher', x, z0 - 4, 0);
    for (let z = z0 + 8; z < z1 - 8; z += 10.4) {
      put('bleacher', x0 - 4, z, P2);
      put('bleacher', x1 + 4, z, -P2);
    }
    for (const [x, z] of [[x0 - 8, z0 - 8], [x1 + 8, z0 - 8], [x0 - 8, zs + 6], [x1 + 8, zs + 6]]) put('floodlight', x, z, Math.atan2(-(0 - x), -(cz - z)));
    put('scoreboard', 0, z0 - 12, 0);
    put('bench', -12, z1 - 2, Math.PI, 1.6, 0xffffff, 1.4);
    put('bench', 12, z1 - 2, Math.PI, 1.6, 0xffffff, 1.4);
    put('bus', x1 + 14, zs - 6, 0.2, 1, 0xffffff);
    forest(160, 25, 90, 0.5);
  },
  porto() {
    const { x0, x1, z0, zs, z1 } = lvl;
    // carros nas vagas (blocos de 40 × 26 m: duas fileiras de 13 vagas)
    let k = 0;
    for (let bx = Math.ceil((x0 + 2) / 40) * 40; bx + 34 < x1; bx += 40)
      for (let bz = Math.ceil((z0 + 2) / 26) * 26; bz + 19 < z1; bz += 26)
        for (let s = 0; s < 13; s++)
          for (const [row, ry] of [[2.75, 0], [15.75, Math.PI]]) {
            k++;
            if (rnd(k, 3) < 0.55) put('car', bx + 1.25 + s * 2.5, bz + row, ry + (rnd(k, 4) - 0.5) * 0.1, 1, CAR_COLORS[Math.floor(rnd(k, 5) * 8)], 1.6);
          }
    for (let bx = Math.ceil((x0 + 2) / 40) * 40 + 37; bx < x1; bx += 40) for (let z = z1 - 10; z > z0 + 5; z -= 26) put('lamp', bx, z, 0, 1.4, 0xffffff, 0.3);
    // contêineres empilhados ao longo do cais, guindastes, galpões, barcos presos no mar congelado e o farol
    for (let i = 0; i < 18; i++) {
      const x = x0 + 12 + i * ((x1 - x0 - 24) / 17);
      for (let h = 0; h < 1 + Math.floor(rnd(i, 8) * 3); h++) put('container', x, z0 - 12, 0, 1, BOX_COLORS[Math.floor(rnd(i, h + 9) * 7)], 0, levelRelief(x, z0 - 12) + h * 2.62);
    }
    for (const x of [x0 + 50, 0, x1 - 50]) put('crane', x, z0 - 20, 0);
    for (let z = zs - 20, i = 0; z > z0; z -= 34, i++) {
      put('warehouse', x0 - 18, z, P2, 1, HOUSE_COLORS[i % 6]);
      put('warehouse', x1 + 18, z, -P2, 1, HOUSE_COLORS[(i + 2) % 6]);
    }
    for (let i = 0; i < 9; i++) put('boat', x0 + 20 + i * ((x1 - x0 - 40) / 8), z0 - 45 - rnd(i, 1) * 30, rnd(i, 2) * 0.6 - 0.3, 1, BOX_COLORS[i % 7]);
    put('lighthouse', x1 + 30, z0 - 40, 0);
  },
  vale() {
    const { x0, x1, z0, zs, L, W } = lvl;
    forest(2600, 0, 380, 0.75);
    // pinheiros espalhados no fundo do vale, cabanas, ponte sobre o rio, rochas
    for (let i = 0; i < 260; i++) {
      const x = x0 + rnd(i, 11) * W,
        z = z0 + rnd(i, 12) * L,
        rx = Math.sin(z / 140) * W * 0.12 + Math.sin(z / 47) * 8;
      if (Math.abs(x - rx) < 14) continue;
      put('pine', x, z, rnd(i, 13) * 6, 0.7 + rnd(i, 14) * 1.2, 0xffffff, 0.6);
    }
    for (let i = 0; i < 9; i++) put('cabin', x0 + 40 + rnd(i, 21) * (W - 80), z0 + 40 + rnd(i, 22) * (L - 80), rnd(i, 23) * 6, 1, 0xffffff, 3.6);
    for (const z of [z0 + L * 0.3, z0 + L * 0.7]) put('bridge', Math.sin(z / 140) * W * 0.12 + Math.sin(z / 47) * 8, z, P2, 1, 0xffffff);
    for (let i = 0; i < 60; i++) put('rock', x0 + rnd(i, 31) * W, z0 + rnd(i, 32) * L, rnd(i, 33) * 6, 1 + rnd(i, 34) * 3, 0xffffff, 1);
  },
  lago() {
    const { x0, x1, z0, zs, L, W } = lvl;
    forest(2600, 0, 300, 0.8);
    for (let i = 0; i < 18; i++) put('fishhut', x0 + 60 + rnd(i, 41) * (W - 120), z0 + 60 + rnd(i, 42) * (L - 120), rnd(i, 43) * 6, 1, HOUSE_COLORS[i % 6], 1.5);
    for (let i = 0; i < 10; i++) {
      const side = i % 3,
        t = 0.1 + rnd(i, 51) * 0.8;
      const [x, z, ry] = side === 0 ? [x0 + 6, z0 + t * L, P2] : side === 1 ? [x1 - 6, z0 + t * L, -P2] : [x0 + t * W, z0 + 6, 0];
      put('dock', x, z, ry);
      put('cabin', side === 0 ? x - 30 : side === 1 ? x + 30 : x, side === 2 ? z - 30 : z, ry + Math.PI, 1, 0xffffff);
    }
    for (let i = 0; i < 12; i++) put('boat', x0 + 30 + rnd(i, 61) * (W - 60), z0 + 30 + rnd(i, 62) * (L - 60), rnd(i, 63) * 6, 0.6, BOX_COLORS[i % 7], 2);
  },
  planicie() {
    const { x0, x1, z0, zs, L, W } = lvl;
    for (let i = 0; i < 14; i++) put('turbine', x0 - 160 + i * ((W + 320) / 13), z0 - 220, 0);
    for (let i = 0; i < 10; i++) put('turbine', x1 + 260, z0 + i * (L / 9), -P2);
    for (let i = 0; i < 18; i++) put('pylon', x0 - 90, z0 + i * ((zs - z0) / 17), 0);
    put('barn', x1 - 260, z0 + L * 0.35, 0.4, 1, 0xffffff, 10);
    put('barn', x0 + 380, z0 + L * 0.7, -0.6, 1, 0xffffff, 10);
    for (let i = 0; i < 260; i++) put('rock', x0 + rnd(i, 71) * W, z0 + rnd(i, 72) * L, rnd(i, 73) * 6, 1 + rnd(i, 74) * 4, 0xffffff, 1.2);
    for (let g = 0; g < 40; g++) {
      const cx = x0 + rnd(g, 81) * W,
        cz = z0 + rnd(g, 82) * L;
      for (let i = 0; i < 6; i++) put('pine', cx + (rnd(g * 9 + i, 83) - 0.5) * 30, cz + (rnd(g * 9 + i, 84) - 0.5) * 30, rnd(i, g) * 6, 0.8 + rnd(i + 3, g) * 1.2, 0xffffff, 0.6);
    }
    forest(1200, 40, 900, 0.5);
  },
  geleira() {
    const { x0, x1, z0, zs, L, W } = lvl;
    put('station', -60, zs + 40, 0);
    for (let i = 0; i < 320; i++) put('serac', x0 + rnd(i, 91) * W, z0 + rnd(i, 92) * L, rnd(i, 93) * 6, 0.8 + rnd(i, 94) * 2.5, 0xffffff, 3);
    for (let i = 0; i < 900; i++) {
      const o = 30 + rnd(i, 95) * 500,
        t = rnd(i, 96),
        side = i % 4;
      const [x, z] = side === 0 ? [x0 - o, z0 + t * L] : side === 1 ? [x1 + o, z0 + t * L] : side === 2 ? [x0 + t * W, z0 - o] : [x0 + t * W, zs + o];
      put('serac', x, z, rnd(i, 97) * 6, 2 + rnd(i, 98) * 5);
    }
    for (let z = zs - 20; z > z0; z -= 120) put('marker', Math.sin(z / 300) * 80, z, 0);
  }
};
/** Monta o cenário do nível (uma vez, ao carregar). */
export function buildLevelScene(L) {
  group.clear();
  for (const k in placed) delete placed[k];
  spinners = [];
  (THEMES[L.theme] || (() => {}))();
  const dm = new THREE.Object3D(),
    WHITE = new THREE.Color(1, 1, 1);
  // uma malha instanciada por objeto e cor (a cor entra na geometria, só nas partes pintáveis)
  const byKind = {};
  for (const [name, list] of Object.entries(placed)) for (const it of list) (byKind[name + '|' + it[4]] ||= []).push(it);
  for (const [key, list] of Object.entries(byKind)) {
    const [name, color] = key.split('|');
    tintNow = +color;
    const geo = PROTO[name](),
      im = new THREE.InstancedMesh(geo, vcMat, list.length);
    list.forEach(([x, z, ry, s, c, y], i) => {
      dm.position.set(x, y ?? levelRelief(x, z) - 0.02, z);
      dm.rotation.set(0, ry, 0);
      dm.scale.setScalar(s);
      dm.updateMatrix();
      im.setMatrixAt(i, dm.matrix);
      im.setColorAt(i, WHITE); // (o material é o mesmo da decoração, que usa cor por instância)
    });
    im.castShadow = list.length < 400;
    if (!NO_OUTLINE.has(name) && name !== 'pine') addOutline(im);
    im.receiveShadow = true;
    im.frustumCulled = false;
    group.add(im);
    if (name === 'pine') lodSplit(im, pineLow); // milhares no Vale e no Lago: detalhe por distância
    if (name === 'turbine') {
      // pás das turbinas: uma malha por turbina para girar
      const bg = PROTO.blades();
      for (const [x, z, ry, s] of list) {
        const b = new THREE.Mesh(bg, vcMat);
        b.position.set(x + Math.sin(ry) * 4.2 * s, levelRelief(x, z) + 61 * s, z + Math.cos(ry) * 4.2 * s);
        b.rotation.y = ry;
        b.scale.setScalar(s);
        group.add(b);
        spinners.push(b);
      }
    }
  }
}
/** Posição (origem flutuante) e as pás das turbinas girando. */
export function updateLevelScene(dt) {
  if (!lvl.on) return;
  place(group, 0, BASE_HEIGHT, 0);
  for (const b of spinners) b.rotation.z += dt * 0.7;
}
