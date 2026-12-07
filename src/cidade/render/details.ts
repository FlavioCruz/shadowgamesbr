/**
 * Os pormenores dos prédios e a publicidade:
 * - varandas de sacada (laje de granito e grade de ferro), chaminés, aparelhos de ar condicionado, antenas,
 *   depósitos de água e toldos, em cor por vértice (o material dos objetos);
 * - letreiros das lojas e cartazes (MUPIs, abrigos, outdoors nos telhados) com marcas que não existem,
 *   pintados em dois atlas de canvas e acesos à noite.
 * Todas as marcas, nomes e slogans são inventados.
 */
import * as THREE from 'three';
import type { Shop, Ad } from '../city.ts';
import { shared, COMMON } from './shaders.ts';
import { merge } from './props.ts';

type RGB = [number, number, number];
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));

/* ------------------------------------------------------------------ geometrias (1 m de largura: a instância estica em x) */

/** Varanda de sacada: laje de granito saliente com moldura e a grade de ferro forjado (frente e lados). */
export function balcony(): THREE.BufferGeometry {
  const stone: RGB = [0.55, 0.53, 0.5];
  const iron: RGB = [0.03, 0.03, 0.035];
  const parts: Parameters<typeof merge>[0] = [
    { geo: new THREE.BoxGeometry(1, 0.1, 0.55), color: stone, m: at(0, 0, 0.275) },
    { geo: new THREE.BoxGeometry(1.04, 0.05, 0.58), color: [0.6, 0.58, 0.55], m: at(0, 0.06, 0.28) },
    // mísulas por baixo
    { geo: new THREE.BoxGeometry(0.08, 0.22, 0.4), color: stone, m: at(-0.42, -0.14, 0.2) },
    { geo: new THREE.BoxGeometry(0.08, 0.22, 0.4), color: stone, m: at(0.42, -0.14, 0.2) },
    // corrimão e travessa de baixo
    { geo: new THREE.BoxGeometry(1, 0.035, 0.035), color: iron, surf: 3, m: at(0, 1.0, 0.53) },
    { geo: new THREE.BoxGeometry(1, 0.025, 0.025), color: iron, surf: 3, m: at(0, 0.14, 0.53) },
    { geo: new THREE.BoxGeometry(0.035, 0.035, 0.5), color: iron, surf: 3, m: at(-0.49, 1.0, 0.28) },
    { geo: new THREE.BoxGeometry(0.035, 0.035, 0.5), color: iron, surf: 3, m: at(0.49, 1.0, 0.28) }
  ];
  // balaústres (prismas de 3 lados: leves, há dezenas de milhares) e um friso a meio
  const bar = new THREE.CylinderGeometry(0.009, 0.009, 0.86, 3, 1, true);
  for (let i = 0; i <= 8; i++) parts.push({ geo: bar.clone(), color: iron, surf: 3, m: at(-0.48 + i * 0.12, 0.57, 0.53) });
  for (const x of [-0.49, 0.49]) for (let i = 1; i <= 2; i++) parts.push({ geo: bar.clone(), color: iron, surf: 3, m: at(x, 0.57, 0.53 - i * 0.17) });
  parts.push({ geo: new THREE.BoxGeometry(1, 0.02, 0.02), color: iron, surf: 3, m: at(0, 0.78, 0.53) });
  return merge(parts);
}

/** Chaminé de tijolo rebocado com chapéu (1 m de altura: a instância estica em y). */
export function chimney(): THREE.BufferGeometry {
  const plaster: RGB = [0.62, 0.58, 0.52];
  return merge([
    { geo: new THREE.BoxGeometry(0.55, 1, 0.55), color: plaster, m: at(0, 0.5, 0) },
    { geo: new THREE.BoxGeometry(0.68, 0.06, 0.68), color: [0.4, 0.38, 0.36], m: at(0, 1.0, 0) },
    { geo: new THREE.BoxGeometry(0.3, 0.12, 0.3), color: [0.25, 0.22, 0.2], m: at(0, 1.09, 0) }
  ]);
}

/** Aparelho de ar condicionado (unidade de fora) num suporte. */
export function aircon(): THREE.BufferGeometry {
  return merge([
    { geo: new THREE.BoxGeometry(0.85, 0.58, 0.32), color: [0.82, 0.82, 0.8], m: at(0, 0.38, 0) },
    { geo: new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), color: [0.12, 0.12, 0.12], m: at(0.15, 0.38, 0.165, Math.PI / 2, 0, 0) },
    { geo: new THREE.BoxGeometry(0.9, 0.06, 0.36), color: [0.3, 0.3, 0.3], surf: 3, m: at(0, 0.06, 0) }
  ]);
}

/** Antena de televisão. */
export function antenna(): THREE.BufferGeometry {
  const metal: RGB = [0.45, 0.46, 0.48];
  const parts: Parameters<typeof merge>[0] = [{ geo: new THREE.CylinderGeometry(0.025, 0.03, 2.6, 6), color: metal, surf: 3, m: at(0, 1.3, 0) }];
  for (let i = 0; i < 4; i++) parts.push({ geo: new THREE.BoxGeometry(0.9 - i * 0.15, 0.02, 0.02), color: metal, surf: 3, m: at(0, 2.0 + i * 0.16, 0) });
  parts.push({ geo: new THREE.BoxGeometry(0.02, 0.02, 1.1), color: metal, surf: 3, m: at(0, 2.25, 0) });
  return merge(parts);
}

/** Depósito de água num estrado. */
export function tank(): THREE.BufferGeometry {
  return merge([
    // o corpo branco puro leva a cor da instância (cinzento, ou o azul das caixas d'água de fibra do Rio)
    { geo: new THREE.CylinderGeometry(0.62, 0.5, 1.2, 16), color: [1, 1, 1], m: at(0, 0.85, 0) },
    { geo: new THREE.CylinderGeometry(0.66, 0.66, 0.08, 16), color: [1, 1, 1], m: at(0, 1.48, 0) },
    { geo: new THREE.BoxGeometry(1.2, 0.25, 1.2), color: [0.35, 0.34, 0.33], m: at(0, 0.12, 0) }
  ]);
}

/** Fila de painéis solares inclinados no terraço, com a armação de alumínio (1 m de largura: a instância estica em x). */
export function solar(): THREE.BufferGeometry {
  const alu: RGB = [0.7, 0.71, 0.72];
  return merge([
    // o painel, a subir para +z
    { geo: new THREE.BoxGeometry(1, 0.04, 1.6), color: [0.07, 0.1, 0.2], surf: 2, m: at(0, 0.55, 0, -0.42, 0, 0) },
    { geo: new THREE.BoxGeometry(1, 0.05, 0.06), color: alu, surf: 3, m: at(0, 0.22, -0.74) },
    { geo: new THREE.BoxGeometry(1, 0.05, 0.06), color: alu, surf: 3, m: at(0, 0.88, 0.74) },
    // a armação de trás e os pés
    { geo: new THREE.BoxGeometry(1, 0.86, 0.03), color: alu, surf: 3, m: at(0, 0.43, 0.76) },
    { geo: new THREE.BoxGeometry(1, 0.04, 1.6), color: alu, surf: 3, m: at(0, 0.02, 0) }
  ]);
}

/** Uma barra da treliça de a até b (caixa fina ao longo do segmento). */
const strut = (a: [number, number, number], b: [number, number, number], w: number, color: RGB, surf = 3): Parameters<typeof merge>[0][number] => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new THREE.Vector3(1, 1, 1));
  return { geo: new THREE.BoxGeometry(w, len, w), color, surf, m };
};

/**
 * Torre de alta tensão em treliça de aço galvanizado, de 30 m (a instância escala-a pela altura): as quatro pernas a
 * afunilar, os anéis e as diagonais em X de cada face, os dois braços de través (em x: a linha corre em z) com as
 * cadeias de isoladores a pender e o pico do cabo de guarda. Os cabos prendem-se onde diz PYLON_WIRES
 * (pipeline/cidade/power.ts): pontas dos braços a 0,68 e 0,82 da altura e o pico.
 */
export function pylon(): THREE.BufferGeometry {
  const steel: RGB = [0.5, 0.52, 0.53];
  const parts: Parameters<typeof merge>[0] = [];
  const hw = (y: number) => 3 - (2.2 * Math.min(y, 26)) / 26;
  const C: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ];
  const rings = [0, 5.5, 11, 16, 21.6, 25.8];
  for (const [sx, sz] of C) parts.push(strut([sx * hw(0), 0, sz * hw(0)], [sx * hw(26), 26, sz * hw(26)], 0.28, steel));
  for (let r = 0; r < rings.length; r++) {
    const y = rings[r];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = C[k],
        [bx, bz] = C[(k + 1) % 4];
      if (r > 0) parts.push(strut([ax * hw(y), y, az * hw(y)], [bx * hw(y), y, bz * hw(y)], 0.14, steel));
      if (r + 1 < rings.length) {
        const y1 = rings[r + 1];
        parts.push(strut([ax * hw(y), y, az * hw(y)], [bx * hw(y1), y1, bz * hw(y1)], 0.1, steel));
        parts.push(strut([bx * hw(y), y, bz * hw(y)], [ax * hw(y1), y1, az * hw(y1)], 0.1, steel));
      }
    }
  }
  // os braços (em x): o banzo de baixo e os dois de cima, que sobem para a torre
  for (const [y, tip] of [
    [21.6, 7.2],
    [25.8, 5.4]
  ] as const)
    for (const s of [-1, 1]) {
      const w = hw(y);
      for (const z of [-w, w]) {
        parts.push(strut([s * w, y, z], [s * tip, y, 0], 0.16, steel));
        parts.push(strut([s * w, y + 1.6, z * 0.8], [s * tip, y, 0], 0.12, steel));
      }
      // a cadeia de isoladores (vidro esverdeado)
      parts.push({ geo: new THREE.CylinderGeometry(0.14, 0.14, 1.2, 6), color: [0.32, 0.42, 0.4], surf: 2, m: at(s * tip, y - 0.6, 0) });
    }
  // o pico do cabo de guarda
  for (const [sx, sz] of C) parts.push(strut([sx * hw(26), 26, sz * hw(26)], [0, 30, 0], 0.14, steel));
  return merge(parts);
}

/**
 * Grua de pórtico de cais, de 35 m (a instância escala-a pela altura): o pórtico de quatro pernas sobre os carris, a
 * plataforma giratória com a casa das máquinas, a torre, a lança inclinada para +z com o tirante, o contrapeso
 * atrás e o cabo do gancho. Cor de laranja e branca, como as de Leixões e do Caju.
 */
export function crane(): THREE.BufferGeometry {
  const paint: RGB = [0.78, 0.32, 0.1];
  const white: RGB = [0.88, 0.88, 0.85];
  const dark: RGB = [0.2, 0.2, 0.21];
  const parts: Parameters<typeof merge>[0] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(strut([sx * 5, 0, sz * 5], [sx * 3.2, 9.5, sz * 3.2], 0.8, paint, 0));
  for (const s of [-1, 1]) {
    parts.push(strut([-3.6, 9.6, s * 3.2], [3.6, 9.6, s * 3.2], 0.9, paint, 0));
    parts.push(strut([s * 3.2, 9.6, -3.6], [s * 3.2, 9.6, 3.6], 0.9, paint, 0));
  }
  parts.push({ geo: new THREE.BoxGeometry(7, 1.2, 7), color: paint, m: at(0, 10.6, 0) });
  parts.push({ geo: new THREE.BoxGeometry(5.5, 4, 6), color: white, m: at(0, 13.2, -1.2) });
  parts.push({ geo: new THREE.BoxGeometry(2.2, 2, 2), color: dark, surf: 2, m: at(0, 14.2, 2.6) });
  parts.push(strut([0, 11, 1], [0, 28, 0.6], 1.8, paint, 0));
  // a lança, o tirante e o contrapeso
  parts.push(strut([0, 15, 2.2], [0, 31, 28], 1.1, paint, 0));
  parts.push(strut([0, 28, 0.6], [0, 31, 28], 0.18, dark));
  parts.push(strut([0, 28, 0.6], [0, 22, -6], 0.5, paint, 0));
  parts.push({ geo: new THREE.BoxGeometry(3, 3, 2.4), color: [0.45, 0.45, 0.45], m: at(0, 20.5, -6.5) });
  parts.push({ geo: new THREE.BoxGeometry(1.4, 1.2, 1.4), color: white, m: at(0, 35, 0.6) });
  // o cabo e o gancho
  parts.push(strut([0, 30.4, 28], [0, 14, 28], 0.08, dark));
  parts.push({ geo: new THREE.BoxGeometry(0.8, 1, 0.5), color: [0.85, 0.7, 0.1], surf: 3, m: at(0, 13.5, 28) });
  return merge(parts);
}

/**
 * Navio de carga de 150 m amarrado (a instância escala-o pelo comprimento), com a linha de água em y = 0 e a proa para
 * +z: o casco escuro com a proa em bico, a ponte e a chaminé brancas à popa e o convés carregado de contentores de
 * várias cores em pilhas de alturas diferentes.
 */
export function ship(): THREE.BufferGeometry {
  const hull: RGB = [0.1, 0.16, 0.28];
  const white: RGB = [0.9, 0.9, 0.88];
  const parts: Parameters<typeof merge>[0] = [
    { geo: new THREE.BoxGeometry(24, 13, 132), color: hull, m: at(0, -4.5, -8) },
    // a proa: um prisma de três lados, com o bico para +z
    { geo: new THREE.CylinderGeometry(13.86, 13.86, 13, 3), color: hull, m: at(0, -4.5, 64.9) },
    { geo: new THREE.BoxGeometry(24.4, 0.6, 132), color: [0.55, 0.12, 0.08], m: at(0, -1.2, -8) },
    { geo: new THREE.BoxGeometry(20, 16, 12), color: white, m: at(0, 10, -64) },
    { geo: new THREE.BoxGeometry(28, 3, 6), color: white, m: at(0, 19.5, -61) },
    { geo: new THREE.BoxGeometry(18, 1.6, 0.4), color: [0.05, 0.07, 0.09], surf: 2, m: at(0, 19.6, -57.9) },
    { geo: new THREE.BoxGeometry(5, 9, 5), color: [0.85, 0.35, 0.1], m: at(0, 22, -68) },
    { geo: new THREE.BoxGeometry(5.2, 1.5, 5.2), color: [0.08, 0.08, 0.08], m: at(0, 27, -68) }
  ];
  const COLORS: RGB[] = [
    [0.7, 0.16, 0.12],
    [0.15, 0.3, 0.6],
    [0.2, 0.45, 0.3],
    [0.85, 0.85, 0.82],
    [0.85, 0.5, 0.12],
    [0.45, 0.45, 0.48]
  ];
  // nove baías de contentores de 12 m, em três filas de través, com 2 a 4 andares
  for (let b = 0; b < 9; b++)
    for (let r = 0; r < 3; r++) {
      const tiers = 2 + ((b * 7 + r * 3) % 3);
      for (let t = 0; t < tiers; t++)
        parts.push({ geo: new THREE.BoxGeometry(7.2, 2.5, 11.6), color: COLORS[(b * 5 + r * 3 + t * 2) % COLORS.length], m: at((r - 1) * 7.4, 3.3 + t * 2.6, -48 + b * 12.5) });
    }
  return merge(parts);
}

/** Poste de betão de 9 m (a instância escala-o pela altura), com a travessa de través (em x) e os três isoladores
 * (POLE_WIRES: as pontas a 0,95 da altura e o topo). */
export function pole(): THREE.BufferGeometry {
  const concrete: RGB = [0.62, 0.61, 0.58];
  const porcelain: RGB = [0.85, 0.85, 0.82];
  return merge([
    { geo: new THREE.CylinderGeometry(0.1, 0.17, 8.8, 8), color: concrete, m: at(0, 4.4, 0) },
    { geo: new THREE.BoxGeometry(1.9, 0.1, 0.1), color: [0.35, 0.36, 0.37], surf: 3, m: at(0, 8.3, 0) },
    { geo: new THREE.CylinderGeometry(0.05, 0.06, 0.2, 6), color: porcelain, m: at(-0.81, 8.45, 0) },
    { geo: new THREE.CylinderGeometry(0.05, 0.06, 0.2, 6), color: porcelain, m: at(0.81, 8.45, 0) },
    { geo: new THREE.CylinderGeometry(0.05, 0.06, 0.2, 6), color: porcelain, m: at(0, 8.9, 0) }
  ]);
}

/** Transformador de poste: o tambor cinzento com as alhetas e o suporte (preso ao poste pelo lado de +x). */
export function transformer(): THREE.BufferGeometry {
  const grey: RGB = [0.5, 0.52, 0.53];
  return merge([
    { geo: new THREE.CylinderGeometry(0.32, 0.32, 1.1, 12), color: grey, surf: 3, m: at(0.1, 0.55, 0) },
    { geo: new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12), color: [0.35, 0.36, 0.37], surf: 3, m: at(0.1, 1.12, 0) },
    { geo: new THREE.BoxGeometry(0.1, 0.9, 0.5), color: [0.3, 0.31, 0.32], surf: 3, m: at(0.42, 0.55, 0) },
    { geo: new THREE.BoxGeometry(0.42, 0.08, 0.08), color: [0.25, 0.25, 0.26], surf: 3, m: at(-0.12, 0.9, 0) },
    { geo: new THREE.CylinderGeometry(0.04, 0.05, 0.25, 6), color: [0.85, 0.85, 0.82], m: at(0.0, 1.25, 0.12) },
    { geo: new THREE.CylinderGeometry(0.04, 0.05, 0.25, 6), color: [0.85, 0.85, 0.82], m: at(0.2, 1.25, -0.12) }
  ]);
}

/** Piscina de cobertura: o tanque de borda branca com a água e o deque de madeira à volta (1 × 1 m: a instância
 * estica em x e em z). */
export function pool(): THREE.BufferGeometry {
  return merge([
    { geo: new THREE.BoxGeometry(1.3, 0.05, 1.3), color: [0.58, 0.43, 0.3], m: at(0, 0.025, 0) },
    { geo: new THREE.BoxGeometry(1, 0.35, 1), color: [0.93, 0.93, 0.91], m: at(0, 0.2, 0) },
    { geo: new THREE.BoxGeometry(0.92, 0.02, 0.88), color: [0.1, 0.52, 0.66], surf: 2, m: at(0, 0.38, 0) }
  ]);
}

/** Trapeira: janela no telhado com as faces de lado, o frontão e duas águas de telha (o fundo estica com a
 * instância, até entrar no telhado). Frente em +z, base à frente na água do telhado. */
export function dormer(): THREE.BufferGeometry {
  const wall: RGB = [0.86, 0.84, 0.8];
  const tile: RGB = [0.62, 0.27, 0.15];
  const frame: RGB = [0.92, 0.92, 0.9];
  const glass: RGB = [0.05, 0.06, 0.07];
  const parts: Parameters<typeof merge>[0] = [
    // as faces de lado (do telhado ao beiral da trapeira), de 1 m de fundo (a instância estica)
    { geo: new THREE.BoxGeometry(0.1, 1.32, 1), color: wall, m: at(-0.62, 0.66, -0.5) },
    { geo: new THREE.BoxGeometry(0.1, 1.32, 1), color: wall, m: at(0.62, 0.66, -0.5) },
    // a frente: peitoril, umbrais, padieira e o frontão
    { geo: new THREE.BoxGeometry(1.34, 0.3, 0.1), color: wall, m: at(0, 0.15, -0.05) },
    { geo: new THREE.BoxGeometry(1.34, 0.22, 0.1), color: wall, m: at(0, 1.25, -0.05) },
    { geo: new THREE.BoxGeometry(0.9, 0.06, 0.12), color: frame, m: at(0, 0.31, 0.0) },
    { geo: new THREE.BoxGeometry(0.07, 0.86, 0.12), color: frame, m: at(-0.42, 0.74, 0.0) },
    { geo: new THREE.BoxGeometry(0.07, 0.86, 0.12), color: frame, m: at(0.42, 0.74, 0.0) },
    { geo: new THREE.BoxGeometry(0.9, 0.06, 0.12), color: frame, m: at(0, 1.15, 0.0) },
    { geo: new THREE.BoxGeometry(0.04, 0.8, 0.06), color: frame, m: at(0, 0.74, -0.04) },
    { geo: new THREE.BoxGeometry(0.78, 0.8, 0.02), color: glass, surf: 2, m: at(0, 0.74, -0.08) },
    // as duas águas de telha (com beiral à frente)
    { geo: new THREE.BoxGeometry(0.82, 0.05, 1.25), color: tile, m: at(-0.34, 1.53, -0.45, 0, 0, 0.55) },
    { geo: new THREE.BoxGeometry(0.82, 0.05, 1.25), color: tile, m: at(0.34, 1.53, -0.45, 0, 0, -0.55) },
    // o tímpano (frente do frontão)
    { geo: new THREE.BoxGeometry(1.0, 0.3, 0.08), color: wall, m: at(0, 1.47, -0.04) }
  ];
  return merge(parts);
}

/** Ferros de espera: quatro varões de aço a sair do pilar (1 m: a instância estica em y), com arame. */
export function rebar(): THREE.BufferGeometry {
  const steel: RGB = [0.22, 0.12, 0.08];
  const parts: Parameters<typeof merge>[0] = [{ geo: new THREE.BoxGeometry(0.22, 0.08, 0.22), color: [0.6, 0.59, 0.56], m: at(0, 0.04, 0) }];
  for (const [x, z] of [
    [-0.07, -0.07],
    [0.07, -0.07],
    [-0.07, 0.07],
    [0.07, 0.07]
  ])
    parts.push({ geo: new THREE.CylinderGeometry(0.008, 0.008, 1, 3, 1, true), color: steel, surf: 3, m: at(x + x * 0.3, 0.5, z, x * 0.6, 0, z * 0.6) });
  return merge(parts);
}

/** Toldo de lona às riscas (a cor vem da instância nas riscas brancas puras) e a sanefa. */
export function awning(): THREE.BufferGeometry {
  const parts: Parameters<typeof merge>[0] = [];
  const N = 8;
  for (let i = 0; i < N; i++) {
    const color: RGB = i % 2 ? [1, 1, 1] : [0.93, 0.92, 0.86];
    const x = -0.5 + (i + 0.5) / N;
    // a lona inclinada, da fachada para fora e para baixo
    parts.push({ geo: new THREE.BoxGeometry(1 / N, 0.015, 1.05), color, m: at(x, -0.3, 0.5, 0.55, 0, 0) });
    parts.push({ geo: new THREE.BoxGeometry(1 / N, 0.22, 0.012), color, m: at(x, -0.7, 0.95) });
  }
  parts.push({ geo: new THREE.BoxGeometry(1, 0.04, 0.04), color: [0.1, 0.1, 0.1], surf: 3, m: at(0, 0, 0.02) });
  return merge(parts);
}

/** Letreiro de loja: caixa de 0,34 m de altura (a face da frente tem uv para o atlas das marcas). */
export function signBoard(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 0.34, 0.07);
  g.translate(0, 0.17, 0.035);
  return g;
}

/** Outdoor de telhado (3 × 4,5 m, em dois pés) ou MUPI (1,2 × 1,75 m): o cartaz é a face da frente. */
export function billboard(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(3, 4.5, 0.2);
  g.translate(0, 3.65, 0);
  const legs = [-1, 1].map(x => {
    const l = new THREE.BoxGeometry(0.16, 1.5, 0.16);
    l.translate(x, 0.75, -0.05);
    return l;
  });
  return mergeUV([g, ...legs]);
}

export function mupi(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1.2, 1.75, 0.18);
  g.translate(0, 1.35, 0);
  const leg = new THREE.BoxGeometry(0.12, 0.5, 0.12);
  leg.translate(0, 0.25, 0);
  return mergeUV([g, leg]);
}

/** Junta caixas com posição, normal e uv (as pernas ficam com uv < 0: sem cartaz). */
function mergeUV(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const P: number[] = [],
    N: number[] = [],
    U: number[] = [];
  list.forEach((g, k) => {
    const ng = g.index ? g.toNonIndexed() : g;
    const p = ng.getAttribute('position'),
      n = ng.getAttribute('normal'),
      u = ng.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      U.push(k === 0 ? u.getX(i) : -1, k === 0 ? u.getY(i) : -1);
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  out.computeBoundingSphere();
  return out;
}

/* ------------------------------------------------------------------ as marcas (inventadas) */

/** Atlas dos letreiros: 4 × 4 nomes (512 × 96 cada). */
export function signAtlas(shops: readonly Shop[]): THREE.CanvasTexture {
  const W = 512,
    H = 96;
  const cv = document.createElement('canvas');
  cv.width = W * 4;
  cv.height = H * 4;
  const c = cv.getContext('2d')!;
  shops.slice(0, 16).forEach(({ name, bg, fg }, k) => {
    const x = (k % 4) * W,
      y = Math.floor(k / 4) * H;
    c.fillStyle = bg;
    c.fillRect(x, y, W, H);
    c.strokeStyle = fg;
    c.globalAlpha = 0.5;
    c.lineWidth = 3;
    c.strokeRect(x + 6, y + 6, W - 12, H - 12);
    c.globalAlpha = 1;
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = 54;
    c.font = `700 ${size}px Georgia, 'Times New Roman', serif`;
    while (c.measureText(name).width > W - 50 && size > 20) c.font = `700 ${--size}px Georgia, 'Times New Roman', serif`;
    c.fillText(name, x + W / 2, y + H / 2 + 2);
  });
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}

/** Atlas dos cartazes: 4 × 2 cartazes (512 × 768 cada). */
export function adAtlas(ads: readonly Ad[]): THREE.CanvasTexture {
  const W = 512,
    H = 768;
  const cv = document.createElement('canvas');
  cv.width = W * 4;
  cv.height = H * 2;
  const c = cv.getContext('2d')!;
  ads.slice(0, 8).forEach((a, k) => {
    const x = (k % 4) * W,
      y = Math.floor(k / 4) * H;
    c.fillStyle = a.bg;
    c.fillRect(x, y, W, H);
    // formas grandes ao fundo
    c.fillStyle = a.accent;
    c.globalAlpha = 0.85;
    c.beginPath();
    c.arc(x + W * 0.78, y + H * 0.3, W * 0.42, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = a.bg;
    c.beginPath();
    c.arc(x + W * 0.78, y + H * 0.3, W * 0.28, 0, Math.PI * 2);
    c.fill();
    // a marca
    c.fillStyle = a.fg;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    let size = 76;
    c.font = `900 ${size}px 'Arial Black', Impact, sans-serif`;
    while (c.measureText(a.brand).width > W - 60 && size > 30) c.font = `900 ${--size}px 'Arial Black', Impact, sans-serif`;
    c.fillText(a.brand, x + 30, y + H * 0.62);
    c.fillStyle = a.accent;
    c.fillRect(x + 30, y + H * 0.645, 120, 8);
    // a frase
    c.fillStyle = a.fg;
    c.font = `700 40px Arial, sans-serif`;
    a.line.split('\n').forEach((l, i) => c.fillText(l, x + 30, y + H * 0.73 + i * 48));
    c.globalAlpha = 0.8;
    c.font = `400 26px Arial, sans-serif`;
    c.fillText(a.sub, x + 30, y + H * 0.92);
    c.globalAlpha = 1;
  });
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}

/**
 * Atlas das pichações e grafites: 4 × 4 (512 × 256 cada), fundo transparente. Letras inventadas (nenhuma marca, nome
 * ou frase de verdade): a pichação carioca em letras altas e finas a preto, as tags redondas a spray de cor, com os
 * escorridos.
 */
export function graffitiAtlas(): THREE.CanvasTexture {
  const W = 512,
    H = 256;
  const cv = document.createElement('canvas');
  cv.width = W * 4;
  cv.height = H * 4;
  const c = cv.getContext('2d')!;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const LET = 'AEIKMNRSTXZVWYHL';
  const word = (n: number) => Array.from({ length: n }, () => LET[Math.floor(rnd() * LET.length)]).join('');
  for (let k = 0; k < 16; k++) {
    const x = (k % 4) * W,
      y = Math.floor(k / 4) * H;
    c.save();
    c.beginPath();
    c.rect(x, y, W, H);
    c.clip();
    if (k % 3 !== 2) {
      // a pichação: letras altas, finas e angulosas, a preto (às vezes duas linhas)
      c.fillStyle = 'rgba(20,20,22,0.92)';
      const lines = rnd() < 0.5 ? 1 : 2;
      for (let l = 0; l < lines; l++) {
        c.save();
        c.translate(x + 14 + rnd() * 20, y + (lines === 1 ? 150 : 95 + l * 115) + rnd() * 10);
        c.scale(0.62, lines === 1 ? 2.3 : 1.6);
        c.rotate((rnd() - 0.5) * 0.12);
        c.font = `700 ${66 + rnd() * 14}px Impact, 'Arial Narrow', sans-serif`;
        c.fillText(word(5 + Math.floor(rnd() * 4)), 0, 20);
        c.restore();
      }
    } else {
      // a tag de spray: letras gordas com contorno, numa cor viva, com escorridos
      const cols = ['#e0402a', '#2a78d8', '#f2c12e', '#36b05a', '#c040c0', '#f07820'];
      const col = cols[Math.floor(rnd() * cols.length)];
      c.translate(x + W / 2, y + H / 2);
      c.rotate((rnd() - 0.5) * 0.25);
      c.font = `900 ${130 + rnd() * 30}px 'Arial Black', Impact, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const w = word(3 + Math.floor(rnd() * 2));
      c.lineWidth = 12;
      c.strokeStyle = '#151515';
      c.strokeText(w, 0, 0);
      c.fillStyle = col;
      c.fillText(w, 0, 0);
      c.fillStyle = col;
      for (let d = 0; d < 6; d++) c.fillRect(-150 + rnd() * 300, 30, 4, 30 + rnd() * 60);
    }
    c.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}

/** A pichação no muro: um quadrado de 1 m (a instância estica em x pela largura do muro), virado para +z. */
export function graffitiQuad(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 0.9);
  g.translate(0, 0.45, 0);
  return g;
}

/* ------------------------------------------------------------------ cercas (painel de 1 m em x: a instância estica pelo
   comprimento do painel, ~2,75 m; e em y pela altura do OSM sobre a típica de cada tipo). Os postes ficam só na
   ponta de -x (o painel seguinte põe o dele na outra ponta) e são finos em x, para não engrossarem com a escala. */

/** A altura típica de cada tipo de cerca (a geometria é feita a esta altura). */
export const FENCE_HEIGHT = { fence: 2, railing: 1.6, guardRail: 0.8, hedge: 1.3 } as const;

/** Rede de arame: o poste e o tubo de cima galvanizados, o arame de baixo (a rede é a malha à parte, chainMesh). */
export function chainFence(): THREE.BufferGeometry {
  const zinc: RGB = [0.6, 0.61, 0.62];
  return merge([
    { geo: new THREE.BoxGeometry(0.018, 2.45, 0.045), color: zinc, surf: 3, m: at(-0.5, 0.825, 0) },
    { geo: new THREE.BoxGeometry(1, 0.04, 0.04), color: zinc, surf: 3, m: at(0, 1.98, 0) },
    { geo: new THREE.BoxGeometry(1, 0.012, 0.012), color: zinc, surf: 3, m: at(0, 0.06, 0) }
  ]);
}

/** A malha da rede de arame: um plano virado para +z, das fundações (enterrado 0,3 m) ao tubo de cima. */
export function chainMesh(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 2.27);
  g.translate(0, 0.835, 0);
  return g;
}

/** Gradil de ferro pintado: poste, três travessas e 20 barras (o branco toma a cor da instância). */
export function railingFence(): THREE.BufferGeometry {
  const paint: RGB = [1, 1, 1];
  const parts: Parameters<typeof merge>[0] = [
    { geo: new THREE.BoxGeometry(0.022, 1.95, 0.06), color: paint, surf: 0, m: at(-0.5, 0.675, 0) },
    { geo: new THREE.BoxGeometry(1, 0.05, 0.05), color: paint, surf: 0, m: at(0, 1.5, 0) },
    { geo: new THREE.BoxGeometry(1, 0.035, 0.035), color: paint, surf: 0, m: at(0, 1.36, 0) },
    { geo: new THREE.BoxGeometry(1, 0.045, 0.045), color: paint, surf: 0, m: at(0, 0.1, 0) }
  ];
  for (let i = 0; i < 20; i++) {
    const x = -0.5 + (i + 0.5) / 20;
    parts.push({ geo: new THREE.BoxGeometry(0.0055, 1.68, 0.016), color: paint, surf: 0, m: at(x, 0.76, 0) });
    // a ponta de lança das barras
    parts.push({ geo: new THREE.ConeGeometry(0.018, 0.1, 4), color: paint, surf: 0, m: at(x, 1.65, 0) });
  }
  return merge(parts);
}

/** Rail de proteção (guarda-corpo das estradas): a lâmina em W galvanizada sobre postes a cada 2 m. */
export function guardRail(): THREE.BufferGeometry {
  const zinc: RGB = [0.68, 0.69, 0.7];
  const dark: RGB = [0.42, 0.43, 0.44];
  return merge([
    { geo: new THREE.BoxGeometry(0.035, 1.05, 0.1), color: dark, surf: 3, m: at(-0.5, 0.225, -0.02) },
    { geo: new THREE.BoxGeometry(0.035, 1.05, 0.1), color: dark, surf: 3, m: at(0, 0.225, -0.02) },
    { geo: new THREE.BoxGeometry(0.03, 0.16, 0.12), color: dark, surf: 3, m: at(-0.5, 0.6, 0.06) },
    { geo: new THREE.BoxGeometry(0.03, 0.16, 0.12), color: dark, surf: 3, m: at(0, 0.6, 0.06) },
    // a lâmina: duas ondas (em cima e em baixo) e o vinco do meio
    { geo: new THREE.BoxGeometry(1, 0.1, 0.025), color: zinc, surf: 3, m: at(0, 0.69, 0.15, 0.35, 0, 0) },
    { geo: new THREE.BoxGeometry(1, 0.1, 0.025), color: zinc, surf: 3, m: at(0, 0.51, 0.15, -0.35, 0, 0) },
    { geo: new THREE.BoxGeometry(1, 0.1, 0.025), color: zinc, surf: 3, m: at(0, 0.6, 0.12) }
  ]);
}

/** Sebe aparada: a massa de folhas (enterrada 0,3 m) com tufos arredondados por cima e dos lados (as esferas
 * esticam com o painel e fazem um topo ondulado). Superfície 6: a folhagem miúda da sebe. */
export function hedge(): THREE.BufferGeometry {
  const leaf: RGB = [0.085, 0.165, 0.055];
  const parts: Parameters<typeof merge>[0] = [{ geo: new THREE.BoxGeometry(1.0, 1.35, 0.78), color: leaf, surf: 6, m: at(0, 0.375, 0) }];
  for (const [x, y, sx, sy] of [[-0.36, 1.03, 0.5, 0.24], [-0.02, 1.06, 0.56, 0.28], [0.3, 1.02, 0.46, 0.22], [0.5, 1.0, 0.3, 0.18]] as const) {
    const g = new THREE.SphereGeometry(0.5, 12, 6);
    g.scale(sx, sy, 0.84);
    parts.push({ geo: g, color: leaf, surf: 6, m: at(x, y, 0) });
  }
  return merge(parts);
}

/** A malha da rede de arame, desenhada no shader: losangos de 5,5 cm de arame de 4 mm, recortados por pontilhado
 * (o TAA alisa); ao longe, onde os losangos ficam mais finos que um píxel, a cobertura média (um véu cinzento). */
export function fenceMeshMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec2 vM;
      void main() {
        vec3 p = position;
        mat3 nm = mat3(modelMatrix);
        float sx = 1.0, sy = 1.0;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          nm = nm * mat3(instanceMatrix);
          sx = length(instanceMatrix[0].xyz);
          sy = length(instanceMatrix[1].xyz);
        #endif
        // em metros no plano da rede (o padrão não estica com o painel)
        vM = vec2((position.x + 0.5) * sx, position.y * sy);
        vNormal = normalize(nm * normal);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vNormal;
      varying vec2 vM;
      float wire(float t) {
        float f = abs(fract(t) - 0.5);
        float w = fwidth(t);
        const float hw = 0.004 / 0.055 * 0.5;
        float sharp = clamp((f - (0.5 - hw)) / max(w, 1e-4) + 0.5, 0.0, 1.0);
        return mix(sharp, hw * 2.0, smoothstep(0.25, 0.7, w));
      }
      void main() {
        float a1 = wire((vM.x + vM.y) / 0.055), a2 = wire((vM.x - vM.y) / 0.055);
        float a = 1.0 - (1.0 - a1) * (1.0 - a2);
        // de lado a rede fecha-se (os arames tapam-se uns aos outros)
        vec3 n = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorld);
        a = min(1.0, a / max(abs(dot(n, V)), 0.25));
        float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy + frame * 5.588238, vec2(0.06711056, 0.00583715))));
        if (a < d) discard;
        if (!gl_FrontFacing) n = -n;
        float sh = sunShadow(vWorld, n);
        gl_FragColor = fogged(lit(vec3(0.5, 0.51, 0.52), n, 0.45, 0.8, 1.0, vec3(0.0), sh));
      }`
  });
}

/* ------------------------------------------------------------------ capim */

/** Um retalho de capim de 1 × 1 (a instância estica 4 × 4 m e inclina-o com o chão da célula): 1400 folhas finas de
 * relvado cortado (5 a 16 cm, uma em cada dez mais alta), cada uma um triângulo, mais escuras na base (superfície 4, a
 * folhagem). De perto o relvado deixa de ser uma textura lisa. */
export function grassPatch(): THREE.BufferGeometry {
  const P: number[] = [],
    N: number[] = [],
    C: number[] = [],
    G: number[] = [],
    S: number[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i++) {
    const x = rnd(),
      z = rnd();
    const a = rnd() * Math.PI * 2;
    const w = 0.0012 + rnd() * 0.0012; // 0,5 a 1 cm de meia largura em 4 m
    const tall = rnd() < 0.1;
    const h = tall ? 0.16 + rnd() * 0.14 : 0.05 + rnd() * 0.11;
    const lean = (rnd() - 0.5) * 0.012;
    const dx = Math.cos(a) * w,
      dz = Math.sin(a) * w;
    P.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + lean, h, z + lean * 0.7);
    for (let k = 0; k < 3; k++) N.push(Math.sin(a) * 0.25, 0.97, -Math.cos(a) * 0.25);
    const t = 0.85 + rnd() * 0.3;
    const dry = rnd() < 0.12 ? 1.0 : 0.0;
    C.push(0.075 * t, 0.115 * t, 0.032 * t, 0.075 * t, 0.115 * t, 0.032 * t, (0.15 + dry * 0.07) * t, (0.23 + dry * 0.02) * t, (0.06 + dry * 0.02) * t);
    G.push(0, 0, 0);
    S.push(4, 4, 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('glow', new THREE.Float32BufferAttribute(G, 1));
  g.setAttribute('surf', new THREE.Float32BufferAttribute(S, 1));
  g.computeBoundingSphere();
  return g;
}

/* ------------------------------------------------------------------ barcos das marinas */

/** O casco de um barco de 10 m (a instância escala-o pelo comprimento), a proa em +z: secções ao longo do comprimento
 * (a borda, o encolamento e a quilha em V), que afilam para a proa e fecham no painel de popa; branco por cima, a faixa
 * azul-marinho e o vermelho do fundo; o convés de madeira por cima. */
function hullGeometry(part: 'side' | 'deck'): THREE.BufferGeometry {
  const S = 14;
  // da borda à quilha: branco até 0,5 m, a faixa azul-marinho, o vermelho do fundo (pontos aos pares nas mudanças de
  // cor, para a cor do vértice não se misturar)
  const ys = [0.52, 0.48, 0.3, 0.26];
  const st: [number, number][][] = [];
  const decks: number[] = [];
  for (let i = 0; i <= S; i++) {
    const z = -5 + (10 * i) / S;
    // meia boca: cheia até 1,5 m antes da proa, depois afila (a proa em bico, um pouco levantada)
    const t = Math.max(0, (z - 1.5) / 3.5);
    const w = 1.6 * (1 - Math.pow(t, 1.6)) + 0.02;
    const deck = 0.95 + 0.25 * t * t;
    const keel = -0.55 + 0.35 * t;
    decks.push(deck);
    const half: [number, number][] = [[w, deck], ...ys.map(y => [w * (0.97 - (0.52 - y) * 0.1), y] as [number, number]), [w * 0.92, 0.15]];
    st.push([...half, [0, keel], ...half.slice().reverse().map(([x, y]) => [-x, y] as [number, number])]);
  }
  const M = st[0].length;
  const pos: number[] = [];
  const P = (i: number, k: number): number[] => [st[i][k][0], st[i][k][1], -5 + (10 * i) / S];
  if (part === 'side') {
    for (let i = 0; i < S; i++)
      for (let k = 0; k + 1 < M; k++) {
        const a = P(i, k),
          b = P(i + 1, k),
          c = P(i + 1, k + 1),
          d = P(i, k + 1);
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    // o painel de popa (um leque a partir da quilha)
    const ctr = P(0, Math.floor(M / 2));
    for (let k = 0; k + 1 < M; k++) pos.push(...ctr, ...P(0, k + 1), ...P(0, k));
  } else {
    // o convés, 1 cm acima da borda
    for (let i = 0; i < S; i++) {
      const a = P(i, 0),
        b = P(i + 1, 0),
        c = P(i + 1, M - 1),
        d = P(i, M - 1);
      a[1] += 0.01;
      b[1] += 0.01;
      c[1] += 0.01;
      d[1] += 0.01;
      pos.push(...a, ...d, ...c, ...a, ...c, ...b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function hull(): Parameters<typeof merge>[0] {
  const white: RGB = [0.9, 0.9, 0.88];
  const navy: RGB = [0.07, 0.11, 0.2];
  const bottom: RGB = [0.35, 0.08, 0.06];
  return [
    { geo: hullGeometry('side'), color: (y: number) => (y > 0.5 ? white : y > 0.28 ? navy : bottom) },
    { geo: hullGeometry('deck'), color: [0.55, 0.43, 0.3] }
  ];
}

/** Lancha: o casco e a cabine com o para-brisas. */
export function motorBoat(): THREE.BufferGeometry {
  return merge([
    ...hull(),
    { geo: new THREE.BoxGeometry(2.2, 0.9, 3.0, 1, 1, 1), color: [0.93, 0.93, 0.91], m: at(0, 1.4, -0.6) },
    { geo: new THREE.BoxGeometry(2.22, 0.34, 2.6), color: [0.05, 0.07, 0.09], surf: 2, m: at(0, 1.58, -0.5) },
    { geo: new THREE.BoxGeometry(1.9, 0.08, 2.0), color: [0.9, 0.9, 0.88], m: at(0, 2.2, -1.6) }
  ]);
}

/** Veleiro: o casco, a cabine baixa, o mastro de 12 m e a retranca com a vela enrolada. */
export function sailBoat(): THREE.BufferGeometry {
  const metal: RGB = [0.78, 0.79, 0.8];
  return merge([
    ...hull(),
    { geo: new THREE.BoxGeometry(1.9, 0.5, 3.0), color: [0.93, 0.93, 0.91], m: at(0, 1.2, -1.0) },
    { geo: new THREE.BoxGeometry(1.92, 0.16, 2.6), color: [0.05, 0.07, 0.09], surf: 2, m: at(0, 1.25, -1.0) },
    { geo: new THREE.CylinderGeometry(0.07, 0.09, 12, 6), color: metal, surf: 3, m: at(0, 6.9, 0.6) },
    { geo: new THREE.CylinderGeometry(0.06, 0.06, 4.4, 6), color: metal, surf: 3, m: at(0, 2.2, -1.6, Math.PI / 2, 0, 0) },
    { geo: new THREE.CylinderGeometry(0.16, 0.16, 4.2, 8), color: [0.85, 0.85, 0.82], m: at(0, 2.42, -1.6, Math.PI / 2, 0, 0) }
  ]);
}

/* ------------------------------------------------------------------ guarda-sóis de praia */

/** Guarda-sol de praia com duas cadeiras: o pau de alumínio, a copa de oito gomos (branca: toma a cor da instância,
 * com os gomos alternados mais claros) e as cadeiras de lona baixas. */
export function beachUmbrella(): THREE.BufferGeometry {
  const parts: Parameters<typeof merge>[0] = [
    { geo: new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6), color: [0.8, 0.8, 0.8], surf: 3, m: at(0, 1.05, 0) }
  ];
  for (let k = 0; k < 8; k++) {
    // um gomo: um triângulo do topo à borda, inclinado
    const a0 = (k / 8) * Math.PI * 2,
      a1 = ((k + 1) / 8) * Math.PI * 2;
    const g = new THREE.BufferGeometry();
    const R = 1.15;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 2.35, 0, Math.cos(a0) * R, 1.95, Math.sin(a0) * R, Math.cos(a1) * R, 1.95, Math.sin(a1) * R], 3));
    g.computeVertexNormals();
    parts.push({ geo: g, color: k % 2 ? [1, 1, 1] : [0.999, 0.999, 0.999] });
  }
  for (const s of [-1, 1]) {
    const seat = new THREE.BoxGeometry(0.55, 0.05, 1.3);
    parts.push({ geo: seat, color: [0.95, 0.95, 0.92], m: at(s * 0.55, 0.32, 0.9, -0.25, 0, 0) });
    parts.push({ geo: new THREE.BoxGeometry(0.55, 0.6, 0.04), color: [0.95, 0.95, 0.92], m: at(s * 0.55, 0.6, 0.3, 0.5, 0, 0) });
  }
  return merge(parts);
}

/* ------------------------------------------------------------------ campos de jogos */

/** O plano de um campo: 1 × 1 m no chão (a instância estica pelo comprimento em x e pela largura em z; o desporto vai
 * na escala em y). */
export function pitchQuad(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** O piso e as marcas de um campo, desenhados em metros: o futebol (relva sintética às riscas, as linhas, o círculo do
 * meio e as grandes e pequenas áreas, à escala do campo), o ténis (o campo azul, a orla verde e as linhas) e o
 * polidesportivo (o piso cinzento-azulado com as linhas e as áreas do basquetebol). */
export function pitchMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      varying vec2 vM;
      varying vec2 vSize;
      varying float vSport;
      void main() {
        vec3 p = position;
        float sx = 1.0, sz = 1.0, sy = 1.0;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          sx = length(instanceMatrix[0].xyz);
          sy = length(instanceMatrix[1].xyz);
          sz = length(instanceMatrix[2].xyz);
        #endif
        vSize = vec2(sx, sz);
        vM = vec2((position.x + 0.5) * sx, (position.z + 0.5) * sz);
        vSport = floor(sy - 0.5);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec2 vM;
      varying vec2 vSize;
      varying float vSport;
      /* 1 na linha de largura w (m) à distância d (m) */
      float ln(float d, float w) { float aa = fwidth(d) + 0.01; return 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, abs(d)); }
      /* o contorno de um retângulo centrado em c, de meia medida h */
      float box(vec2 p, vec2 c, vec2 h, float w) {
        vec2 d = abs(p - c) - h;
        float inside = step(max(d.x, d.y), w * 0.5);
        return max(ln(d.x, w) * step(d.y, w * 0.5), ln(d.y, w) * step(d.x, w * 0.5)) * inside;
      }
      void main() {
        vec2 p = vM, S = vSize, c = S * 0.5;
        vec3 albedo;
        float lines = 0.0;
        float rough = 0.85;
        if (vSport < 0.5) {
          // futebol: relva às riscas de 5 m (o corte), as linhas a 1 m da borda
          float stripe = step(0.5, fract(p.x / (2.0 * S.x / max(2.0, floor(S.x / 5.0)))));
          albedo = vec3(0.085, 0.21, 0.065) * mix(0.88, 1.08, stripe) * (0.9 + 0.2 * noise2(p * 0.7));
          vec2 h = c - 1.0;
          float lw = 0.12;
          lines = box(p, c, h, lw);
          lines = max(lines, ln(p.x - c.x, lw) * step(abs(p.y - c.y), h.y));
          float r = min(9.15, S.y * 0.13);
          lines = max(lines, ln(length(p - c) - r, lw));
          vec2 pa = vec2(min(16.5, S.x * 0.16), min(20.15, S.y * 0.3));
          vec2 ga = vec2(min(5.5, S.x * 0.055), min(9.15, S.y * 0.135));
          for (int e = 0; e < 2; e++) {
            float x0 = e == 0 ? 1.0 : S.x - 1.0;
            float sgn = e == 0 ? 1.0 : -1.0;
            lines = max(lines, box(p, vec2(x0 + sgn * pa.x * 0.5, c.y), vec2(pa.x * 0.5, pa.y), lw));
            lines = max(lines, box(p, vec2(x0 + sgn * ga.x * 0.5, c.y), vec2(ga.x * 0.5, ga.y), lw));
          }
        } else if (vSport < 1.5) {
          // ténis: a orla verde, o campo azul, as linhas
          vec2 court = vec2(min(23.77, S.x - 6.0), min(10.97, S.y - 3.0)) * 0.5;
          bool inCourt = all(lessThan(abs(p - c), court));
          albedo = inCourt ? vec3(0.08, 0.17, 0.32) : vec3(0.1, 0.24, 0.12);
          rough = 0.6;
          float lw = 0.06;
          lines = box(p, c, court, lw);
          lines = max(lines, box(p, c, vec2(court.x, court.y * 0.75), lw));
          lines = max(lines, ln(p.x - c.x, 0.1) * step(abs(p.y - c.y), court.y));
          float sv = court.x * 0.54;
          lines = max(lines, ln(abs(p.x - c.x) - sv, lw) * step(abs(p.y - c.y), court.y * 0.75));
          lines = max(lines, ln(p.y - c.y, lw) * step(abs(p.x - c.x), sv));
        } else {
          // polidesportivo: piso de resina cinzento-azulado, as linhas e as áreas
          albedo = vec3(0.16, 0.2, 0.25) * (0.92 + 0.16 * noise2(p * 0.4));
          rough = 0.55;
          vec2 h = c - 1.0;
          float lw = 0.06;
          lines = box(p, c, h, lw);
          lines = max(lines, ln(p.x - c.x, lw) * step(abs(p.y - c.y), h.y));
          lines = max(lines, ln(length(p - c) - 1.8, lw));
          for (int e = 0; e < 2; e++) {
            float x0 = e == 0 ? 1.0 : S.x - 1.0;
            float sgn = e == 0 ? 1.0 : -1.0;
            lines = max(lines, box(p, vec2(x0 + sgn * 2.9, c.y), vec2(2.9, 2.45), lw));
            lines = max(lines, ln(length(p - vec2(x0, c.y)) - min(6.75, S.y * 0.45), lw) * step(0.0, sgn * (p.x - x0)));
          }
        }
        albedo = mix(albedo, vec3(0.8, 0.8, 0.77), lines * 0.92);
        vec3 n = vec3(0.0, 1.0, 0.0);
        gl_FragColor = fogged(lit(albedo, n, rough, 0.0, 1.0, vec3(0.0), sunShadow(vWorld, n)));
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/* ------------------------------------------------------------------ o material dos letreiros e cartazes */

export const adShared = {
  signs: { value: null as THREE.Texture | null },
  ads: { value: null as THREE.Texture | null },
  graffiti: { value: null as THREE.Texture | null }
};

/** `kind` 0: letreiro (atlas 4 × 4, sem luz própria de dia); 1: cartaz (atlas 4 × 2, retroiluminado); 2: pichação
 * (atlas 4 × 4, recortada pela transparência, sem luz própria). */
export function adMaterial(kind: 0 | 1 | 2): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...(shared as unknown as Record<string, THREE.IUniform>), tex: kind === 2 ? adShared.graffiti : kind ? adShared.ads : adShared.signs },
    defines: { AD_KIND: kind },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying float vPick;
      varying float vFront;
      void main() {
        vec3 p = position;
        mat3 nm = mat3(modelMatrix);
        vPick = 0.0;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          nm = nm * mat3(instanceMatrix);
          vPick = fract(instanceMatrix[3].x * 0.731 + instanceMatrix[3].z * 0.419 + instanceMatrix[3].y * 0.13);
        #endif
        vFront = normal.z > 0.5 ? 1.0 : 0.0;
        vNormal = normalize(nm * normal);
        vUv = uv;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D tex;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying float vPick;
      varying float vFront;
      void main() {
        vec3 n = normalize(vNormal);
        float sh = sunShadow(vWorld, n);
        if (vFront < 0.5 || vUv.x < 0.0) {
          // caixa e pés: alumínio escuro
          gl_FragColor = fogged(lit(vec3(0.08, 0.085, 0.09), n, 0.4, 0.6, 1.0, vec3(0.0), sh));
          return;
        }
        #if AD_KIND == 0 || AD_KIND == 2
          float id = floor(vPick * 16.0);
          vec2 cell = vec2(mod(id, 4.0), floor(id / 4.0));
          vec2 uv = (cell + vec2(vUv.x, 1.0 - vUv.y)) / 4.0;
          uv.y = 1.0 - uv.y;
        #else
          float id = floor(vPick * 8.0);
          vec2 cell = vec2(mod(id, 4.0), floor(id / 4.0));
          // o cartaz é mais alto do que largo nos MUPIs; nos outdoors corta-se ao meio
          vec2 uv = (cell + vec2(vUv.x, vUv.y)) / vec2(4.0, 2.0);
          uv.y = 1.0 - (cell.y + 1.0 - vUv.y) / 2.0;
        #endif
        vec4 tx = texture(tex, uv);
        #if AD_KIND == 2
          if (tx.a < 0.45) discard;
        #endif
        vec3 col = pow(tx.rgb, vec3(2.2));
        // os cartazes são retroiluminados; os letreiros acendem à noite
        vec3 em = col * (AD_KIND == 1 ? 1.2 + night * 3.5 : AD_KIND == 2 ? 0.0 : night * 2.2);
        vec4 c = lit(col * 0.9, n, AD_KIND == 1 ? 0.15 : 0.5, 0.0, 1.0, em, sh);
        gl_FragColor = fogged(c);
      }`
  });
}
