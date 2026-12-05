/**
 * Os veículos do trânsito e dos transportes, feitos no código com cor por vértice (o material dos objetos):
 * o autocarro, os módulos do metro ligeiro, o elétrico histórico e as carruagens do comboio. A frente é -z
 * (como o carro). As riscas brancas puras levam a cor da instância (a pintura de cada um).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { merge } from './props.ts';

type RGB = [number, number, number];
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const box = (w: number, h: number, l: number) => new THREE.BoxGeometry(w, h, l, 1, 1, 1);
const GLASS: RGB = [0.04, 0.05, 0.06];
const BLACK: RGB = [0.03, 0.03, 0.035];
const TYRE: RGB = [0.03, 0.03, 0.03];

function wheelPair(parts: Parameters<typeof merge>[0], z: number, half: number, r = 0.5): void {
  for (const x of [-half, half]) {
    parts.push({ geo: new THREE.CylinderGeometry(r, r, 0.3, 14), color: TYRE, m: at(x, r, z, 0, 0, Math.PI / 2) });
    parts.push({ geo: new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.32, 10), color: [0.55, 0.56, 0.58], surf: 3, m: at(x * 1.01, r, z, 0, 0, Math.PI / 2) });
  }
}

/** Autocarro urbano de 12 m: carroçaria de cantos arredondados, janelas com os montantes, faixa da cor da
 * instância, ar condicionado no tejadilho, letreiro aceso, cavas das rodas. */
export function busGeometry(): THREE.BufferGeometry {
  const body: RGB = [0.92, 0.92, 0.9];
  const stripe: RGB = [1, 1, 1];
  const L = 12,
    W = 2.55;
  const rb = (w: number, h: number, l: number, r: number) => new RoundedBoxGeometry(w, h, l, 3, r);
  const parts: Parameters<typeof merge>[0] = [
    { geo: rb(W, 1.3, L, 0.16), color: body, surf: 1, m: at(0, 0.95, 0), smooth: true },
    { geo: box(W * 0.985, 1.28, L - 0.5), color: GLASS, surf: 2, m: at(0, 2.18, 0.1) },
    { geo: rb(W, 0.5, L, 0.2), color: body, surf: 1, m: at(0, 3.0, 0), smooth: true },
    { geo: rb(W * 0.7, 0.32, 3.2, 0.12), color: [0.78, 0.79, 0.8], m: at(0, 3.36, 1.5), smooth: true },
    { geo: box(W * 1.004, 0.3, L * 0.97), color: stripe, surf: 1, m: at(0, 1.3, 0) },
    // cavas das rodas
    { geo: box(W * 1.01, 0.55, 1.35), color: BLACK, m: at(0, 0.55, -3.6) },
    { geo: box(W * 1.01, 0.55, 1.35), color: BLACK, m: at(0, 0.55, 2.9) },
    // para-brisas grande e o letreiro de destino
    { geo: box(W * 0.9, 1.5, 0.05), color: GLASS, surf: 2, m: at(0, 1.95, -L / 2 - 0.01) },
    { geo: box(W * 0.8, 0.28, 0.05), color: [1, 0.62, 0.1], glow: 1.4, m: at(0, 2.85, -L / 2 - 0.02) },
    { geo: box(W * 0.9, 0.35, 0.08), color: BLACK, m: at(0, 0.5, -L / 2) },
    { geo: box(0.3, 0.12, 0.05), color: [1, 0.97, 0.9], glow: 1, surf: 2, m: at(-0.95, 0.75, -L / 2 - 0.03) },
    { geo: box(0.3, 0.12, 0.05), color: [1, 0.97, 0.9], glow: 1, surf: 2, m: at(0.95, 0.75, -L / 2 - 0.03) },
    { geo: box(0.25, 0.35, 0.05), color: [0.8, 0.04, 0.03], glow: 0.7, surf: 2, m: at(-1.0, 1.0, L / 2 + 0.02) },
    { geo: box(0.25, 0.35, 0.05), color: [0.8, 0.04, 0.03], glow: 0.7, surf: 2, m: at(1.0, 1.0, L / 2 + 0.02) },
    // portas (lado direito)
    { geo: box(0.03, 2.2, 1.2), color: GLASS, surf: 2, m: at(W / 2 + 0.01, 1.4, -4.6) },
    { geo: box(0.03, 2.2, 1.2), color: GLASS, surf: 2, m: at(W / 2 + 0.01, 1.4, 0.4) }
  ];
  // os montantes entre as janelas (dos dois lados)
  for (let z = -L / 2 + 1.6; z < L / 2 - 0.5; z += 1.42)
    for (const x of [-W / 2 + 0.005, W / 2 - 0.005]) parts.push({ geo: box(0.04, 1.28, 0.1), color: body, surf: 1, m: at(x, 2.18, z) });
  wheelPair(parts, -3.6, W / 2 - 0.12);
  wheelPair(parts, 2.9, W / 2 - 0.12);
  return merge(parts);
}

/**
 * Um módulo do metro ligeiro (7 m): cinza-claro com a faixa da cor da instância e janelas largas. `nose`:
 * o módulo da ponta, com a frente inclinada e os faróis.
 */
export function metroModule(nose: boolean): THREE.BufferGeometry {
  const body: RGB = [0.8, 0.81, 0.83];
  const stripe: RGB = [1, 1, 1];
  const L = 7,
    W = 2.65;
  const parts: Parameters<typeof merge>[0] = [
    { geo: box(W, 1.05, L), color: body, surf: 1, m: at(0, 0.95, 0) },
    { geo: box(W * 0.995, 1.25, L - 0.2), color: GLASS, surf: 2, m: at(0, 2.1, 0) },
    { geo: box(W, 0.45, L), color: body, surf: 1, m: at(0, 2.95, 0) },
    { geo: box(W * 1.003, 0.22, L), color: stripe, surf: 1, m: at(0, 1.35, 0) },
    { geo: box(1.6, 0.3, 2.2), color: [0.35, 0.36, 0.38], m: at(0, 3.3, 0) },
    // fole da articulação
    { geo: box(W * 0.9, 2.8, 0.4), color: BLACK, m: at(0, 1.8, L / 2 + 0.15) }
  ];
  if (nose) {
    parts.push({ geo: box(W, 2.2, 1.0), color: body, surf: 1, m: at(0, 1.6, -L / 2 - 0.45, -0.18, 0, 0) });
    parts.push({ geo: box(W * 0.85, 1.2, 0.05), color: GLASS, surf: 2, m: at(0, 2.1, -L / 2 - 0.85, -0.32, 0, 0) });
    parts.push({ geo: box(0.35, 0.12, 0.05), color: [1, 0.97, 0.9], glow: 1, surf: 2, m: at(-0.9, 1.0, -L / 2 - 0.97) });
    parts.push({ geo: box(0.35, 0.12, 0.05), color: [1, 0.97, 0.9], glow: 1, surf: 2, m: at(0.9, 1.0, -L / 2 - 0.97) });
    parts.push({ geo: box(1.4, 0.22, 0.05), color: [1, 0.62, 0.1], glow: 1.2, m: at(0, 2.85, -L / 2 - 0.9) });
    // pantógrafo
    parts.push({ geo: box(0.05, 1.0, 0.05), color: BLACK, m: at(0, 3.9, 1, 0.6, 0, 0) });
    parts.push({ geo: box(1.6, 0.05, 0.08), color: BLACK, m: at(0, 4.3, 0.75) });
  }
  for (const z of [-2.4, 2.4]) wheelPair(parts, z, W / 2 - 0.4, 0.38);
  return merge(parts);
}

/** Elétrico histórico do Porto (8,5 m): caixa de madeira creme e grená, plataformas, trólei. */
export function tramGeometry(): THREE.BufferGeometry {
  const cream: RGB = [0.88, 0.82, 0.66];
  const wine: RGB = [0.42, 0.08, 0.08];
  const wood: RGB = [0.36, 0.22, 0.12];
  const L = 8.5,
    W = 2.2;
  const parts: Parameters<typeof merge>[0] = [
    { geo: box(W, 1.0, L - 2), color: wine, surf: 1, m: at(0, 1.05, 0) },
    { geo: box(W * 0.995, 1.05, L - 2.2), color: GLASS, surf: 2, m: at(0, 2.08, 0) },
    { geo: box(W, 0.4, L - 2), color: cream, surf: 1, m: at(0, 2.8, 0) },
    { geo: box(W + 0.1, 0.12, L - 0.4), color: wine, surf: 1, m: at(0, 3.06, 0) },
    // plataformas das pontas, mais estreitas, com o vidro da frente
    { geo: box(W - 0.3, 1.0, 0.9), color: cream, surf: 1, m: at(0, 1.05, -L / 2 + 0.55) },
    { geo: box(W - 0.3, 1.0, 0.9), color: cream, surf: 1, m: at(0, 1.05, L / 2 - 0.55) },
    { geo: box(W - 0.35, 1.0, 0.05), color: GLASS, surf: 2, m: at(0, 2.05, -L / 2 + 0.1) },
    { geo: box(W - 0.35, 1.0, 0.05), color: GLASS, surf: 2, m: at(0, 2.05, L / 2 - 0.1) },
    // frisos de madeira entre as janelas
    { geo: box(W + 0.02, 0.06, L - 2), color: wood, m: at(0, 1.58, 0) },
    { geo: box(0.22, 0.14, 0.05), color: [1, 0.95, 0.8], glow: 1, surf: 2, m: at(0, 1.35, -L / 2 + 0.08) },
    { geo: box(0.8, 0.2, 0.05), color: [1, 0.85, 0.4], glow: 0.8, m: at(0, 2.8, -L / 2 + 0.08) },
    // o trólei (vara até ao fio)
    { geo: box(0.04, 0.04, 3.2), color: BLACK, m: at(0, 4.2, 0.6, 0.35, 0, 0) },
    { geo: box(0.4, 0.15, 0.6), color: BLACK, m: at(0, 3.25, 1.5) }
  ];
  for (let i = 0; i < 6; i++) parts.push({ geo: box(W + 0.03, 1.0, 0.05), color: wood, m: at(0, 2.08, -2.6 + i * 1.04) });
  wheelPair(parts, -1.6, W / 2 - 0.25, 0.4);
  wheelPair(parts, 1.6, W / 2 - 0.25, 0.4);
  return merge(parts);
}

/** Carruagem de comboio suburbano (25 m): prateada com a faixa da cor da instância. */
export function trainCar(cab: boolean): THREE.BufferGeometry {
  const body: RGB = [0.72, 0.73, 0.75];
  const stripe: RGB = [1, 1, 1];
  const L = 25,
    W = 2.9;
  const parts: Parameters<typeof merge>[0] = [
    { geo: box(W, 1.3, L), color: body, surf: 1, m: at(0, 1.35, 0) },
    { geo: box(W * 0.995, 1.05, L - 1), color: GLASS, surf: 2, m: at(0, 2.5, 0) },
    { geo: box(W, 0.7, L), color: body, surf: 1, m: at(0, 3.37, 0) },
    { geo: box(W * 1.003, 0.3, L), color: stripe, surf: 1, m: at(0, 1.75, 0) },
    { geo: box(W * 0.85, 0.2, L - 2), color: [0.4, 0.4, 0.42], m: at(0, 3.82, 0) }
  ];
  if (cab) {
    parts.push({ geo: box(W * 0.9, 1.0, 0.05), color: GLASS, surf: 2, m: at(0, 2.6, -L / 2 - 0.01) });
    parts.push({ geo: box(0.4, 0.15, 0.05), color: [1, 0.97, 0.9], glow: 1, surf: 2, m: at(-0.9, 1.2, -L / 2 - 0.02) });
    parts.push({ geo: box(0.4, 0.15, 0.05), color: [1, 0.97, 0.9], glow: 1, surf: 2, m: at(0.9, 1.2, -L / 2 - 0.02) });
  }
  for (const z of [-9.5, -7.5, 7.5, 9.5]) wheelPair(parts, z, W / 2 - 0.5, 0.45);
  return merge(parts);
}
