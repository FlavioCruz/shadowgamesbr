/**
 * Os pormenores dos prédios e a publicidade:
 * - varandas de sacada (laje de granito e grade de ferro), chaminés, aparelhos de ar condicionado, antenas,
 *   depósitos de água e toldos, em cor por vértice (o material dos objetos);
 * - letreiros das lojas e cartazes (MUPIs, abrigos, outdoors nos telhados) com marcas que não existem,
 *   pintados em dois atlas de canvas e acesos à noite.
 * Todas as marcas, nomes e slogans são inventados.
 */
import * as THREE from 'three';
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
  // balaústres de 11 em 11 cm, com um friso de volutas a meio
  for (let i = 0; i <= 9; i++) parts.push({ geo: new THREE.BoxGeometry(0.014, 0.86, 0.014), color: iron, surf: 3, m: at(-0.48 + i * 0.106, 0.57, 0.53) });
  for (let i = 0; i < 5; i++) parts.push({ geo: new THREE.TorusGeometry(0.06, 0.008, 4, 10), color: iron, surf: 3, m: at(-0.38 + i * 0.19, 0.78, 0.53) });
  for (const x of [-0.49, 0.49]) for (let i = 1; i <= 4; i++) parts.push({ geo: new THREE.BoxGeometry(0.014, 0.86, 0.014), color: iron, surf: 3, m: at(x, 0.57, 0.53 - i * 0.11) });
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
    { geo: new THREE.CylinderGeometry(0.55, 0.55, 1.2, 16), color: [0.85, 0.85, 0.82], m: at(0, 0.85, 0) },
    { geo: new THREE.BoxGeometry(1.2, 0.25, 1.2), color: [0.35, 0.34, 0.33], m: at(0, 0.12, 0) }
  ]);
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

/** Nomes de lojas para os letreiros (todos inventados). */
const SHOPS: [string, string, string][] = [
  // nome, cor de fundo, cor das letras
  ['Café Invicta', '#1d3b2a', '#f2e6c8'],
  ['Pastelaria Nata Feliz', '#f4efe2', '#7a2b1c'],
  ['Talho do Tripeiro', '#7a1414', '#ffffff'],
  ['Ourivesaria Ouro Fino', '#0e0e0e', '#d8b45a'],
  ['Mercearia da Esquina', '#2b4a7a', '#ffffff'],
  ['Barbearia O Bigode', '#141414', '#e0e0e0'],
  ['Tasca do Zé Gordo', '#5a3a1a', '#f6d98c'],
  ['Farmácia Saudável', '#ffffff', '#1c8a3c'],
  ['Francesinha Express', '#c8281e', '#ffe08a'],
  ['Livraria Página Torta', '#2a2a40', '#e8e4d0'],
  ['Bacalhau 24 Horas', '#123a5c', '#f0f0f0'],
  ['Sapataria Pé de Chumbo', '#3a2a20', '#f0d0a0'],
  ['Conservas Sardinha Lda.', '#e8c840', '#1a2a5a'],
  ['Óptica Vê Melhor', '#f0f0f0', '#1a1a1a'],
  ['Papelaria Clips', '#e8742a', '#ffffff'],
  ['Retrosaria Linha Fina', '#6a2a4a', '#f4e0ea']
];

/** Os cartazes: marcas que não existem, com slogans do Porto. */
const ADS: { brand: string; line: string; sub: string; bg: string; fg: string; accent: string }[] = [
  { brand: 'TRIPEIRO COLA', line: 'Sabe a tripas.\nNão sabe mal.', sub: 'Refrigerante oficial do Norte.', bg: '#b3121f', fg: '#ffffff', accent: '#ffd24a' },
  { brand: 'NEVOEIRO', line: 'O seguro que\nnão se vê.', sub: 'Também não paga. Mas é barato.', bg: '#2b3b52', fg: '#e8eef6', accent: '#8fb3d8' },
  { brand: 'ALUGA-SE', line: 'T0 com vista\npara o T1 ao lado.', sub: '1450 €/mês. Despesas à parte.', bg: '#f2efe8', fg: '#1a1a1a', accent: '#e0402a' },
  { brand: 'PIMBA FM', line: 'A rádio que\nnão sai da cabeça.', sub: '99,9 · Por mais que tentes.', bg: '#5a1a8a', fg: '#ffffff', accent: '#ffcf3a' },
  { brand: 'FRANCESINHA+', line: '3000 calorias.\nZero arrependimentos.', sub: 'Agora com molho de entrega.', bg: '#e2a21a', fg: '#2a1408', accent: '#b3121f' },
  { brand: 'METRO DA PRAIA', line: 'Chega à Foz\nem 45 minutos.', sub: 'Ou 90. Depende da maré.', bg: '#1a7a8a', fg: '#ffffff', accent: '#ffe27a' },
  { brand: 'BANCO DO TACHO', line: 'Crédito a 50 anos.\nA casa é dos netos.', sub: 'Juros? Não perguntes.', bg: '#1d2a1d', fg: '#e8f0d8', accent: '#7ac84a' },
  { brand: 'TELEMÓVEL 9', line: 'Ecrã partido\nde série.', sub: 'Já vem pronto para a calçada.', bg: '#101014', fg: '#ffffff', accent: '#3ad2ff' }
];

/** Atlas dos letreiros: 4 × 4 nomes (512 × 96 cada). */
export function signAtlas(): THREE.CanvasTexture {
  const W = 512,
    H = 96;
  const cv = document.createElement('canvas');
  cv.width = W * 4;
  cv.height = H * 4;
  const c = cv.getContext('2d')!;
  SHOPS.forEach(([name, bg, fg], k) => {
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
export function adAtlas(): THREE.CanvasTexture {
  const W = 512,
    H = 768;
  const cv = document.createElement('canvas');
  cv.width = W * 4;
  cv.height = H * 2;
  const c = cv.getContext('2d')!;
  ADS.forEach((a, k) => {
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

/* ------------------------------------------------------------------ o material dos letreiros e cartazes */

export const adShared = {
  signs: { value: null as THREE.Texture | null },
  ads: { value: null as THREE.Texture | null }
};

/** `kind` 0: letreiro (atlas 4 × 4, sem luz própria de dia); 1: cartaz (atlas 4 × 2, retroiluminado). */
export function adMaterial(kind: 0 | 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...(shared as unknown as Record<string, THREE.IUniform>), tex: kind ? adShared.ads : adShared.signs },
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
        #if AD_KIND == 0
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
        vec3 col = pow(texture(tex, uv).rgb, vec3(2.2));
        // os cartazes são retroiluminados; os letreiros acendem à noite
        vec3 em = col * (AD_KIND == 1 ? 1.2 + night * 3.5 : night * 2.2);
        vec4 c = lit(col * 0.9, n, AD_KIND == 1 ? 0.15 : 0.5, 0.0, 1.0, em, sh);
        gl_FragColor = fogged(c);
      }`
  });
}
