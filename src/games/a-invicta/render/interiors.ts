/**
 * A geometria dos interiores (cor por vértice, material dos objetos com luz de interior): lojas (café,
 * mercearia, barbearia ou loja genérica) e o átrio da Estação de São Bento, com painéis de azulejo pintados no
 * código (cenas azul-cobalto sobre branco, com cercadura). Coordenadas da sala: x ao longo da fachada, z para
 * fora (0 na fachada, negativo lá dentro), y a partir do chão.
 */
import * as THREE from 'three';
import { merge } from './props.ts';
import { shared, COMMON } from './shaders.ts';

type RGB = [number, number, number];
type Parts = Parameters<typeof merge>[0];
const at = (x: number, y: number, z: number, ry = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
const box = (p: Parts, w: number, h: number, d: number, x: number, y: number, z: number, color: RGB, extra: { glow?: number; surf?: number } = {}) =>
  p.push({ geo: new THREE.BoxGeometry(w, h, d), color, m: at(x, y + h / 2, z), ...extra });

function rng(seed: number): () => number {
  let s = (seed % 2147483646) + 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export type ShopKind = 'cafe' | 'mercearia' | 'barbearia' | 'loja';
/** O tipo de loja pelo letreiro (a ordem de SHOPS em render/details.ts). */
export function shopKind(sign: number): ShopKind {
  if ([0, 1, 6, 8].includes(sign)) return 'cafe';
  if ([2, 4, 10, 12].includes(sign)) return 'mercearia';
  if (sign === 5) return 'barbearia';
  return 'loja';
}

/** Chão, paredes, teto e luzes de uma sala (a parede da fachada fica de fora: é a do prédio). */
function shell(p: Parts, W: number, D: number, H: number, floorA: RGB, floorB: RGB, wall: RGB): void {
  const tile = 0.5;
  for (let x = -W; x < W - 1e-3; x += tile)
    for (let z = -D; z < -1e-3; z += tile) {
      const k = (Math.round((x + W) / tile) + Math.round((z + D) / tile)) % 2;
      box(p, Math.min(tile, W - x), 0.02, Math.min(tile, -z), x + Math.min(tile, W - x) / 2, -0.02, z + Math.min(tile, -z) / 2, k ? floorA : floorB, { surf: 2 });
    }
  box(p, W * 2, H, 0.12, 0, 0, -D - 0.06, wall);
  box(p, 0.12, H, D, -W - 0.06, 0, -D / 2, wall);
  box(p, 0.12, H, D, W + 0.06, 0, -D / 2, wall);
  box(p, W * 2 + 0.24, 0.12, D + 0.12, 0, H, -D / 2, [0.85, 0.84, 0.8]);
  // rodapé
  box(p, W * 2, 0.12, 0.03, 0, 0, -D + 0.02, [0.2, 0.18, 0.16]);
  // luzes do teto
  for (const z of [-D * 0.3, -D * 0.75]) box(p, Math.min(1.6, W * 1.2), 0.04, 0.35, 0, H - 0.05, z, [1, 0.95, 0.85], { glow: 1.2 });
}

export function shopInterior(kind: ShopKind, W: number, D: number, H: number, seed: number, material: THREE.Material, doorHalf = W * 0.8): THREE.Group {
  const r = rng(seed * 97 + 13);
  const p: Parts = [];
  // a parede da fachada vista de dentro: ombreiras e padieira à volta da porta
  const side = W - doorHalf;
  if (side > 0.02) {
    box(p, side, H, 0.15, -W + side / 2, 0, -0.08, [0.8, 0.78, 0.72]);
    box(p, side, H, 0.15, W - side / 2, 0, -0.08, [0.8, 0.78, 0.72]);
  }
  box(p, doorHalf * 2, H - 2.78, 0.15, 0, 2.78, -0.08, [0.8, 0.78, 0.72]);
  const wallColors: RGB[] = [
    [0.86, 0.82, 0.72],
    [0.7, 0.76, 0.74],
    [0.82, 0.74, 0.66],
    [0.9, 0.9, 0.88]
  ];
  shell(p, W, D, H, [0.85, 0.84, 0.8], kind === 'cafe' ? [0.15, 0.15, 0.16] : [0.62, 0.6, 0.56], wallColors[Math.floor(r() * wallColors.length)]);
  const goods = (n: number): RGB => {
    const h = r();
    const c = new THREE.Color().setHSL(h, 0.45 + r() * 0.3, 0.35 + r() * 0.3);
    void n;
    return [c.r, c.g, c.b];
  };
  if (kind === 'cafe') {
    // balcão com vitrina de bolos, máquina de café, garrafas na parede, mesas
    const cz = -D + 1.3;
    box(p, W * 1.4, 1.05, 0.6, 0, 0, cz, [0.32, 0.2, 0.12]);
    box(p, W * 1.4 + 0.05, 0.05, 0.65, 0, 1.05, cz, [0.75, 0.74, 0.7], { surf: 2 });
    box(p, W * 0.6, 0.35, 0.4, -W * 0.3, 1.1, cz + 0.05, [0.6, 0.7, 0.72], { surf: 2 });
    for (let i = 0; i < 6; i++) box(p, 0.12, 0.06, 0.12, -W * 0.55 + i * 0.12, 1.12, cz + 0.05, [0.85, 0.6 + r() * 0.2, 0.3]);
    box(p, 0.6, 0.45, 0.4, W * 0.4, 1.1, cz - 0.05, [0.7, 0.7, 0.72], { surf: 3 });
    box(p, W * 1.6, 0.04, 0.25, 0, 1.6, -D + 0.15, [0.3, 0.2, 0.12]);
    box(p, W * 1.6, 0.04, 0.25, 0, 2.0, -D + 0.15, [0.3, 0.2, 0.12]);
    for (let i = 0; i < 14; i++) box(p, 0.07, 0.3, 0.07, -W * 0.75 + i * ((W * 1.5) / 14), i % 2 ? 1.64 : 2.04, -D + 0.15, goods(i), { surf: 2 });
    box(p, 1.0, 0.6, 0.03, 0, 2.15, -D + 0.04, [0.08, 0.1, 0.08]);
    // mesas redondas com cadeiras
    for (let k = 0; k < Math.min(4, Math.floor(-cz / 1.4)); k++) {
      const tz = -0.9 - k * 1.5;
      if (tz < cz + 0.8) break;
      const tx = (k % 2 ? 0.5 : -0.5) * W * 0.8;
      p.push({ geo: new THREE.CylinderGeometry(0.35, 0.35, 0.04, 14), color: [0.8, 0.8, 0.78], surf: 2, m: at(tx, 0.74, tz) });
      p.push({ geo: new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), color: [0.1, 0.1, 0.1], surf: 3, m: at(tx, 0.37, tz) });
      for (const s of [-1, 1]) {
        box(p, 0.4, 0.04, 0.4, tx + s * 0.55, 0.45, tz, [0.12, 0.12, 0.12]);
        box(p, 0.04, 0.45, 0.4, tx + s * 0.75, 0.45, tz, [0.12, 0.12, 0.12]);
      }
    }
  } else if (kind === 'barbearia') {
    for (let k = 0; k < 2; k++) {
      const z = -D * 0.35 - k * 1.6;
      box(p, 0.6, 0.5, 0.6, W - 0.6, 0.0, z, [0.1, 0.1, 0.1], { surf: 3 });
      box(p, 0.6, 0.15, 0.65, W - 0.6, 0.5, z, [0.5, 0.08, 0.06], { surf: 1 });
      box(p, 0.15, 0.7, 0.6, W - 0.3, 0.6, z, [0.5, 0.08, 0.06], { surf: 1 });
      box(p, 0.03, 1.0, 1.0, W + 0.0, 1.0, z, [0.75, 0.8, 0.85], { surf: 2 });
    }
    box(p, 0.4, 1.0, D * 0.5, -W + 0.25, 0, -D * 0.6, [0.3, 0.22, 0.15]);
    for (let i = 0; i < 8; i++) box(p, 0.08, 0.2, 0.08, -W + 0.25, 1.0, -D * 0.4 - i * 0.25, goods(i), { surf: 2 });
  } else {
    // prateleiras com mercadoria e o balcão com a caixa
    const rows = Math.max(1, Math.floor((W * 2 - 1) / 1.4));
    for (let k = 0; k < rows; k++) {
      const x = -W + 0.7 + k * 1.4;
      box(p, 0.5, 1.8, D * 0.55, x, 0, -D * 0.55, [0.55, 0.55, 0.57], { surf: 3 });
      for (let lvl = 0; lvl < 4; lvl++)
        for (let j = 0; j < Math.floor(D * 0.55 / 0.25); j++) {
          const s = 0.12 + r() * 0.1;
          box(p, 0.42, s, 0.2, x, 0.15 + lvl * 0.42, -D * 0.55 - D * 0.27 + j * 0.25 + 0.12, goods(j), { surf: kind === 'mercearia' ? 1 : 0 });
        }
    }
    box(p, Math.min(1.8, W * 1.2), 1.0, 0.55, W * 0.2, 0, -0.9, [0.35, 0.3, 0.26]);
    box(p, 0.35, 0.25, 0.3, W * 0.2 + 0.4, 1.0, -0.9, [0.15, 0.15, 0.17], { surf: 3 });
    if (kind === 'mercearia') {
      // frigorífico com luz
      box(p, 0.8, 2.0, 0.7, -W + 0.45, 0, -D + 0.45, [0.85, 0.88, 0.9], { glow: 0.6, surf: 2 });
    }
  }
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(p), material));
  return group;
}

/* ------------------------------------------------------------------ o átrio de São Bento */

/** Painel de azulejo pintado (cena azul-cobalto sobre branco com cercadura e friso), 1024 × 640. */
function panelTexture(seed: number): THREE.CanvasTexture {
  const W = 1024,
    H = 640;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const r = rng(seed);
  const blue = (a: number) => `rgba(${Math.round(18 + r() * 20)},${Math.round(40 + r() * 30)},${Math.round(120 + r() * 50)},${a})`;
  c.fillStyle = '#eceee8';
  c.fillRect(0, 0, W, H);
  // o céu: pinceladas largas e nuvens
  for (let i = 0; i < 120; i++) {
    c.fillStyle = blue(0.04 + r() * 0.08);
    c.beginPath();
    c.ellipse(r() * W, r() * H * 0.45, 30 + r() * 90, 10 + r() * 25, 0, 0, Math.PI * 2);
    c.fill();
  }
  // colinas e casario ao fundo
  c.fillStyle = blue(0.35);
  c.beginPath();
  c.moveTo(0, H * 0.62);
  for (let x = 0; x <= W; x += 32) c.lineTo(x, H * 0.55 + Math.sin(x * 0.01 + seed) * 30 + r() * 12);
  c.lineTo(W, H);
  c.lineTo(0, H);
  c.fill();
  for (let i = 0; i < 18; i++) {
    const x = r() * W,
      y = H * 0.5 + r() * 40,
      w = 20 + r() * 40,
      h = 20 + r() * 50;
    c.fillStyle = blue(0.55);
    c.fillRect(x, y - h, w, h);
    c.beginPath();
    c.moveTo(x - 4, y - h);
    c.lineTo(x + w / 2, y - h - 18);
    c.lineTo(x + w + 4, y - h);
    c.fill();
  }
  // figuras (cortejo, cavaleiros, camponeses): silhuetas com pinceladas
  for (let i = 0; i < 16; i++) {
    const x = 60 + r() * (W - 120),
      y = H * 0.78 + r() * 50,
      s = 0.8 + r() * 0.6;
    c.fillStyle = blue(0.85);
    c.beginPath();
    c.ellipse(x, y - 70 * s, 10 * s, 12 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(x - 16 * s, y);
    c.lineTo(x - 10 * s, y - 58 * s);
    c.lineTo(x + 10 * s, y - 58 * s);
    c.lineTo(x + 18 * s, y);
    c.fill();
    if (r() < 0.3) {
      // um cavalo
      c.beginPath();
      c.ellipse(x + 40 * s, y - 30 * s, 34 * s, 16 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.fillRect(x + 12 * s, y - 20 * s, 5 * s, 22 * s);
      c.fillRect(x + 62 * s, y - 20 * s, 5 * s, 22 * s);
    }
  }
  // as juntas dos azulejos (14 cm: 8 × 5 azulejos de 128 px)
  c.strokeStyle = 'rgba(120,120,110,0.35)';
  c.lineWidth = 2;
  for (let x = 0; x <= W; x += 128) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  for (let y = 0; y <= H; y += 128) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  // cercadura de volutas
  c.strokeStyle = blue(0.9);
  c.lineWidth = 18;
  c.strokeRect(9, 9, W - 18, H - 18);
  c.lineWidth = 4;
  c.strokeRect(34, 34, W - 68, H - 68);
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}

/** Material dos painéis (textura com a luz do mundo). */
export function panelMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...(shared as unknown as Record<string, THREE.IUniform>), tex: { value: panelTexture(7) } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D tex;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vec3 col = pow(texture(tex, vUv).rgb, vec3(2.2));
        // vidrado: brilha um pouco
        gl_FragColor = fogged(lit(col, normalize(vNormal), 0.18, 0.0, 0.5, col * 0.04, sunShadow(vWorld, normalize(vNormal))));
      }`
  });
}

export function stationHall(W: number, D: number, H: number, material: THREE.Material, panel: THREE.Material, bays = 8): THREE.Group {
  const p: Parts = [];
  // a fachada vista de dentro: pilares entre os arcos (um arco por troço da fachada) e a parede por cima
  const bay = (W * 2) / bays;
  const archW = bay * 0.62;
  for (let k = 0; k <= bays; k++) {
    const x = -W + k * bay;
    const w = k === 0 || k === bays ? (bay - archW) / 2 : bay - archW;
    box(p, w, 4.85, 0.6, k === 0 ? x + w / 2 : k === bays ? x - w / 2 : x, 0, -0.3, [0.8, 0.77, 0.7]);
  }
  box(p, W * 2, H - 4.85, 0.6, 0, 4.85, -0.3, [0.9, 0.86, 0.76]);
  // chão de pedra em xadrez, lambril de granito, paredes creme, cornija e teto de caixotões
  const stone: RGB = [0.62, 0.6, 0.56];
  for (let x = -W; x < W - 1e-3; x += 1)
    for (let z = -D; z < -1e-3; z += 1) {
      const k = (Math.round(x + W) + Math.round(z + D)) % 2;
      box(p, Math.min(1, W - x), 0.03, Math.min(1, -z), x + Math.min(1, W - x) / 2, -0.03, z + Math.min(1, -z) / 2, k ? [0.7, 0.68, 0.64] : [0.38, 0.36, 0.34], { surf: 2 });
    }
  const cream: RGB = [0.9, 0.86, 0.76];
  box(p, W * 2, H, 0.4, 0, 0, -D - 0.2, cream);
  box(p, 0.4, H, D, -W - 0.2, 0, -D / 2, cream);
  box(p, 0.4, H, D, W + 0.2, 0, -D / 2, cream);
  box(p, W * 2, 1.1, 0.1, 0, 0, -D + 0.05, stone);
  box(p, 0.1, 1.1, D, -W + 0.05, 0, -D / 2, stone);
  box(p, 0.1, 1.1, D, W - 0.05, 0, -D / 2, stone);
  // friso policromo por cima dos painéis
  for (const [w, d, x, z] of [
    [W * 2, 0.08, 0, -D + 0.08],
    [0.08, D, -W + 0.08, -D / 2],
    [0.08, D, W - 0.08, -D / 2]
  ] as [number, number, number, number][]) {
    box(p, w, 0.5, d, x, 6.4, z, [0.75, 0.55, 0.25]);
    box(p, w, 0.12, d, x, 6.9, z, [0.15, 0.25, 0.55]);
  }
  // cornija e teto com vigas de madeira escura
  box(p, W * 2, 0.5, D, 0, H - 0.5, -D / 2, [0.88, 0.85, 0.78]);
  for (let x = -W + 2; x < W; x += 3) box(p, 0.35, 0.5, D, x, H - 1.0, -D / 2, [0.25, 0.16, 0.1]);
  for (let z = -D + 2; z < 0; z += 3) box(p, W * 2, 0.4, 0.3, 0, H - 0.9, z, [0.25, 0.16, 0.1]);
  // candeeiros suspensos
  for (const f of [-0.6, -0.2, 0.2, 0.6]) {
    box(p, 0.05, 2.2, 0.05, W * f, H - 3.2, -D * 0.5, [0.1, 0.1, 0.1], { surf: 3 });
    p.push({ geo: new THREE.SphereGeometry(0.45, 12, 8), color: [1, 0.9, 0.7], glow: 1.5, surf: 2, m: at(W * f, H - 3.4, -D * 0.5) });
  }
  // bilheteiras de madeira na parede do fundo e o relógio por cima da porta para os cais
  for (let k = -2; k <= 2; k++) {
    const x = k * 3.2;
    box(p, 2.4, 2.6, 0.5, x, 0, -D + 0.3, [0.3, 0.18, 0.1]);
    box(p, 1.6, 0.9, 0.05, x, 1.2, -D + 0.56, [0.55, 0.6, 0.62], { surf: 2 });
    box(p, 1.8, 0.3, 0.05, x, 2.25, -D + 0.56, [1, 0.85, 0.5], { glow: 0.6 });
  }
  p.push({ geo: new THREE.CylinderGeometry(0.9, 0.9, 0.12, 24), color: [0.95, 0.94, 0.9], m: new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 4.6, -D + 0.12) });
  box(p, 0.06, 0.7, 0.03, 0, 4.25, -D + 0.2, [0.05, 0.05, 0.05]);
  box(p, 0.5, 0.06, 0.03, 0.2, 4.6, -D + 0.2, [0.05, 0.05, 0.05]);
  // bancos de madeira ao meio
  for (const x of [-W * 0.45, W * 0.45])
    for (const z of [-D * 0.35, -D * 0.6]) {
      box(p, 3.0, 0.08, 0.5, x, 0.45, z, [0.35, 0.22, 0.12]);
      box(p, 3.0, 0.5, 0.06, x, 0.5, z - 0.25, [0.35, 0.22, 0.12]);
      for (const s of [-1.3, 1.3]) box(p, 0.08, 0.45, 0.45, x + s, 0, z, [0.08, 0.08, 0.08], { surf: 3 });
    }
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(p), material));
  // os painéis de azulejo (entre o lambril e o friso), nas três paredes
  const panels: THREE.BufferGeometry[] = [];
  const addPanel = (w: number, x: number, z: number, ry: number) => {
    const g = new THREE.PlaneGeometry(w, 5.2);
    g.rotateY(ry);
    g.translate(x, 1.1 + 2.6, z);
    panels.push(g);
  };
  for (let x = -W + 3; x + 6 <= W - 1; x += 7) addPanel(6.4, x + 3.2, -D + 0.12, 0);
  for (let z = -D + 2; z + 5 <= -1; z += 6) {
    addPanel(5.6, -W + 0.12, z + 2.8, Math.PI / 2);
    addPanel(5.6, W - 0.12, z + 2.8, -Math.PI / 2);
  }
  for (const g of panels) group.add(new THREE.Mesh(g, panel));
  return group;
}
