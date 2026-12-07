/**
 * O carro: um hatchback moderno feito no código. A carroçaria é uma superfície lisa construída por secções
 * ao longo do comprimento (ombro, linha de cintura, cabine que recolhe para o tejadilho, capot e traseira
 * arredondados, cavas das rodas); os materiais saem da posição em cada ponto, no shader: pintura metalizada
 * com verniz, vidros com os pilares, farolins LED de ponta a ponta, matrículas portuguesas, frisos das
 * portas, puxadores e plásticos pretos. As rodas têm pneu de flanco arredondado, jante de cinco raios e disco.
 * Frente em -z, eixo das rodas da frente em z = -1,32 e de trás em z = +1,32 (igual à física em play/car.ts).
 */
import * as THREE from 'three';
import { shared, COMMON } from './shaders.ts';

/* ------------------------------------------------------------------ a forma (também no shader) */

const LEN = 2.16; // meio comprimento
const AXLE = 1.32;
const WHEEL_R = 0.34;

const sstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Meia largura da carroçaria em z. */
const halfW = (z: number) => 0.9 - 0.12 * sstep(-1.7, -2.16, z) - 0.07 * sstep(1.85, 2.16, z);
/** Linha de cintura (o capot à frente, a mala atrás). */
const belt = (z: number) => 0.84 + 0.13 * sstep(-2.1, -1.0, z) + 0.03 * sstep(1.4, 2.0, z);
/** Topo: capot até ao para-brisas, tejadilho, óculo traseiro a descer. */
const roof = (z: number) => {
  if (z < -0.95) return belt(z) + 0.015;
  if (z < -0.12) return belt(-0.95) + (1.45 - belt(-0.95)) * sstep(-0.95, -0.12, z);
  if (z < 0.95) return 1.45 + 0.01 * Math.sin(((z + 0.12) / 1.07) * Math.PI);
  return 1.45 - (1.45 - 1.06) * sstep(0.95, 2.02, z) * (0.6 + 0.4 * sstep(1.5, 2.02, z));
};
/** Fundo da carroçaria (as cavas das rodas são recortadas no shader). */
const bottom = (z: number) => 0.27 + 0.08 * sstep(1.9, 2.16, z) + 0.06 * sstep(-1.95, -2.16, z);

const GLSL_SHAPE = /* glsl */ `
float sstep(float a, float b, float x) { return smoothstep(a, b, x); }
float halfW(float z) { return 0.9 - 0.12 * smoothstep(-1.7, -2.16, z) - 0.07 * smoothstep(1.85, 2.16, z); }
float beltY(float z) { return 0.84 + 0.13 * smoothstep(-2.1, -1.0, z) + 0.03 * smoothstep(1.4, 2.0, z); }
float roofY(float z) {
  if (z < -0.95) return beltY(z) + 0.015;
  if (z < -0.12) return beltY(-0.95) + (1.45 - beltY(-0.95)) * smoothstep(-0.95, -0.12, z);
  if (z < 0.95) return 1.45;
  return 1.45 - (1.45 - 1.06) * smoothstep(0.95, 2.02, z) * (0.6 + 0.4 * smoothstep(1.5, 2.02, z));
}
`;

/** A carroçaria: secções de 56 pontos em 70 estações ao longo do comprimento, fechadas nas pontas. `lod`: a versão
 * leve para os carros estacionados ao longe (18 estações de 22 pontos, sem retrovisores: ~1/10 dos triângulos). */
export function carBodyGeometry(lod = false): THREE.BufferGeometry {
  const pos: number[] = [];
  const S = lod ? 18 : 70;
  const nBot = lod ? 4 : 10,
    nSide = lod ? 2 : 4,
    nTop = lod ? 5 : 13;
  const ring: [number, number][] = [];
  const section = (z: number, k: number): [number, number][] => {
    // k: 0 na ponta, 1 no corpo (arredonda o nariz e a traseira)
    const W = halfW(z) * (0.55 + 0.45 * Math.sqrt(k));
    const yb = bottom(z) + (1 - k) * 0.12,
      yM = 0.6,
      yBelt = belt(z),
      yT = roof(z) - (1 - k) * (roof(z) - yBelt) * 0.5 - (1 - k) * 0.08;
    const cabin = sstep(-1.0, -0.6, z) * (1 - sstep(1.7, 2.05, z));
    const half: [number, number][] = [];
    // de baixo (centro) até ao ombro: superelipse quadrada
    for (let i = 0; i <= nBot; i++) {
      const t = (i / nBot) * (Math.PI / 2);
      const c = Math.cos(t),
        s = Math.sin(t);
      half.push([W * Math.pow(s, 0.25), yb + (yM - yb) * (1 - Math.pow(c, 0.3))]);
    }
    // a ilharga, quase a direito, até à cintura
    for (let i = 1; i <= nSide; i++) {
      const t = i / nSide;
      half.push([W * (1 - 0.02 * t), yM + (yBelt - yM) * t]);
    }
    // a cabine (ou o capot): recolhe para o centro, mais redonda onde há cabine
    const gw = W * (0.97 - 0.12 * cabin);
    const ex = 3.2 + (1 - cabin) * 6;
    for (let i = 1; i <= nTop; i++) {
      const t = (i / nTop) * (Math.PI / 2);
      const c = Math.cos(t),
        s = Math.sin(t);
      half.push([gw * Math.pow(c, 2 / ex), yBelt + (yT - yBelt) * Math.pow(s, 2 / ex)]);
    }
    const out: [number, number][] = [];
    for (const p of half) out.push(p);
    for (let i = half.length - 2; i >= 0; i--) out.push([-half[i][0], half[i][1]]);
    return out;
  };
  const zs: number[] = [];
  for (let i = 0; i < S; i++) {
    const u = i / (S - 1);
    // mais estações nas pontas (arredondamento)
    zs.push(-LEN + 2 * LEN * (u - Math.sin(u * Math.PI * 2) * 0.06));
  }
  const rings = zs.map(z => {
    const k = Math.min(1, Math.min(z + LEN, LEN - z) / 0.22);
    return { z, pts: section(z, k) };
  });
  const M = rings[0].pts.length;
  ring.length = 0;
  const tri = (a: number[], b: number[], c: number[]) => pos.push(...a, ...b, ...c);
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i],
      B = rings[i + 1];
    for (let j = 0; j + 1 < M; j++) {
      const a = [A.pts[j][0], A.pts[j][1], A.z],
        b = [A.pts[j + 1][0], A.pts[j + 1][1], A.z],
        c = [B.pts[j + 1][0], B.pts[j + 1][1], B.z],
        d = [B.pts[j][0], B.pts[j][1], B.z];
      tri(a, b, c);
      tri(a, c, d);
    }
    // o fundo (fecha a secção por baixo)
    const a0 = [A.pts[0][0], A.pts[0][1], A.z],
      aM = [A.pts[M - 1][0], A.pts[M - 1][1], A.z],
      b0 = [B.pts[0][0], B.pts[0][1], B.z],
      bM = [B.pts[M - 1][0], B.pts[M - 1][1], B.z];
    tri(a0, bM, aM);
    tri(a0, b0, bM);
  }
  // tampas nas pontas
  for (const [R, flip] of [
    [rings[0], true],
    [rings[rings.length - 1], false]
  ] as const) {
    let cy = 0;
    for (const p of R.pts) cy += p[1];
    cy /= M;
    const ctr = [0, cy, R.z];
    for (let j = 0; j + 1 < M; j++) {
      const a = [R.pts[j][0], R.pts[j][1], R.z],
        b = [R.pts[j + 1][0], R.pts[j + 1][1], R.z];
      if (flip) tri(ctr, b, a);
      else tri(ctr, a, b);
    }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g = mergeClose(g);
  g.computeVertexNormals();
  // espelhos retrovisores
  const extras: THREE.BufferGeometry[] = [];
  for (const sx of lod ? [] : [-1, 1]) {
    // a caixa do espelho arredondada (um elipsoide achatado atrás) e o braço que a prende à porta (era um cubo)
    const m = new THREE.SphereGeometry(0.5, 14, 10);
    const mp = m.getAttribute('position');
    for (let i = 0; i < mp.count; i++) {
      const z = mp.getZ(i);
      mp.setXYZ(i, mp.getX(i) * 0.22, mp.getY(i) * 0.13, (z > 0 ? z * 0.35 : z) * 0.15);
    }
    m.rotateY(sx * 0.12);
    m.translate(sx * 1.02, 1.0, -0.62);
    extras.push(m);
    const arm = new THREE.CylinderGeometry(0.018, 0.024, 0.14, 6);
    arm.rotateZ(Math.PI / 2);
    arm.translate(sx * 0.9, 0.97, -0.6);
    extras.push(arm);
  }
  const parts = [g, ...extras].map(x => (x.index ? x.toNonIndexed() : x));
  const all = new THREE.BufferGeometry();
  const P: number[] = [],
    N: number[] = [],
    PT: number[] = [];
  parts.forEach((p, k) => {
    p.computeVertexNormals();
    const pa = p.getAttribute('position'),
      na = p.getAttribute('normal');
    for (let i = 0; i < pa.count; i++) {
      P.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      N.push(na.getX(i), na.getY(i), na.getZ(i));
      PT.push(k === 0 ? 0 : 4);
    }
  });
  all.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  all.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  all.setAttribute('part', new THREE.Float32BufferAttribute(PT, 1));
  all.computeBoundingSphere();
  return all;
}

/** Junta os vértices iguais (para as normais saírem lisas). */
function mergeClose(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const map = new Map<string, number>();
  const verts: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    let v = map.get(k);
    if (v === undefined) {
      v = verts.length / 3;
      verts.push(p.getX(i), p.getY(i), p.getZ(i));
      map.set(k, v);
    }
    idx.push(v);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  out.setIndex(idx);
  return out;
}

/** Uma roda (eixo em x, centro na origem): pneu (parte 1), jante (2) e disco do travão (3). */
export function carWheelGeometry(lod = false): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; part: number }[] = [];
  if (lod) {
    // ao longe: o pneu e a jante, em cilindros de 10 lados
    const t = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.22, 10);
    t.rotateZ(Math.PI / 2);
    parts.push({ g: t, part: 1 });
    const r = new THREE.CylinderGeometry(0.235, 0.235, 0.03, 10);
    r.rotateZ(Math.PI / 2);
    r.translate(0.1, 0, 0);
    parts.push({ g: r, part: 2 });
  }
  for (const _ of lod ? [] : [0]) {
  // pneu: perfil de flanco arredondado em torno do eixo
  const prof: THREE.Vector2[] = [];
  const W = 0.115;
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI;
    prof.push(new THREE.Vector2(WHEEL_R - 0.04 + Math.cos(a) * 0.045, Math.sin(a) * W));
  }
  prof.unshift(new THREE.Vector2(0.24, -W * 0.9));
  prof.push(new THREE.Vector2(0.24, W * 0.9));
  const tyre = new THREE.LatheGeometry(prof, 28);
  tyre.rotateZ(Math.PI / 2);
  parts.push({ g: tyre, part: 1 });
  // jante: disco com cinco raios e o cubo
  const rim = new THREE.CylinderGeometry(0.235, 0.235, 0.03, 28);
  rim.rotateZ(Math.PI / 2);
  rim.translate(W * 0.75, 0, 0);
  parts.push({ g: rim, part: 2 });
  for (let k = 0; k < 5; k++) {
    const sp = new THREE.BoxGeometry(0.05, 0.2, 0.06);
    sp.translate(0, 0.11, 0);
    sp.rotateX((k / 5) * Math.PI * 2);
    sp.translate(W * 0.82, 0, 0);
    parts.push({ g: sp, part: 2 });
  }
  const hub = new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12);
  hub.rotateZ(Math.PI / 2);
  hub.translate(W * 0.85, 0, 0);
  parts.push({ g: hub, part: 2 });
  const disc = new THREE.CylinderGeometry(0.17, 0.17, 0.03, 20);
  disc.rotateZ(Math.PI / 2);
  disc.translate(W * 0.2, 0, 0);
  parts.push({ g: disc, part: 3 });
  }
  const P: number[] = [],
    N: number[] = [],
    PT: number[] = [];
  for (const { g, part } of parts) {
    const ng = g.index ? g.toNonIndexed() : g;
    ng.computeVertexNormals();
    const pa = ng.getAttribute('position'),
      na = ng.getAttribute('normal');
    for (let i = 0; i < pa.count; i++) {
      P.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      N.push(na.getX(i), na.getY(i), na.getZ(i));
      PT.push(part);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('part', new THREE.Float32BufferAttribute(PT, 1));
  out.computeBoundingSphere();
  return out;
}

export const WHEEL_SPOTS: [number, number][] = [
  [-0.79, -AXLE],
  [0.79, -AXLE],
  [-0.79, AXLE],
  [0.79, AXLE]
];
export const WHEEL_Y = WHEEL_R;

/** O carro inteiro numa geometria (para os carros estacionados e o trânsito, em instâncias); `lod`: a versão leve. */
export function carWholeGeometry(lod = false): THREE.BufferGeometry {
  const body = carBodyGeometry(lod);
  const geos = [body];
  for (const [x, z] of WHEEL_SPOTS) {
    const w = carWheelGeometry(lod);
    if (x < 0) w.rotateY(Math.PI);
    w.translate(x, WHEEL_Y, z);
    geos.push(w);
  }
  const names = ['position', 'normal', 'part'];
  const out = new THREE.BufferGeometry();
  for (const n of names) {
    const size = n === 'part' ? 1 : 3;
    const arr: number[] = [];
    for (const g of geos) arr.push(...(g.getAttribute(n).array as Float32Array));
    out.setAttribute(n, new THREE.Float32BufferAttribute(arr, size));
  }
  out.computeBoundingSphere();
  return out;
}

/* ------------------------------------------------------------------ as matrículas */

/**
 * Atlas das matrículas: 4 × 4 matrículas inventadas (256 × 56 cada), no modelo do país da cidade: Portugal
 * (faixa azul da UE à esquerda e a amarela do ano à direita, 00-AA-00), Mercosul (faixa azul com BRASIL,
 * ABC1D23) ou Bélgica (letras vermelho-escuras, 1-ABC-234).
 */
export function plateTexture(style: 'pt' | 'br' | 'be' = 'pt'): THREE.CanvasTexture {
  const W = 256,
    H = 56;
  const cv = document.createElement('canvas');
  cv.width = W * 4;
  cv.height = H * 4;
  const c = cv.getContext('2d')!;
  let seed = 4242;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXZ';
  const letter = () => L[Math.floor(r() * L.length)];
  const digit = () => String(Math.floor(r() * 10));
  const euBand = (x: number, y: number, code: string) => {
    c.fillStyle = '#1f3d99';
    c.fillRect(x, y, 26, H);
    c.fillStyle = '#ffcc00';
    c.beginPath();
    c.arc(x + 13, y + 18, 7, 0, Math.PI * 2);
    c.fill();
    c.font = 'bold 11px sans-serif';
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.fillText(code, x + 13, y + 44);
  };
  for (let k = 0; k < 16; k++) {
    const x = (k % 4) * W,
      y = Math.floor(k / 4) * H;
    c.fillStyle = '#f4f4ee';
    c.fillRect(x, y, W, H);
    c.textAlign = 'center';
    if (style === 'br') {
      // Mercosul: faixa azul em cima com BRASIL e a bandeira, letras pretas
      c.fillStyle = '#1d47a8';
      c.fillRect(x, y, W, 13);
      c.fillStyle = '#fff';
      c.font = 'bold 10px sans-serif';
      c.fillText('BRASIL', x + W / 2, y + 10);
      c.fillStyle = '#1f9a3c';
      c.fillRect(x + W - 22, y + 2, 16, 10);
      c.fillStyle = '#f2d200';
      c.fillRect(x + W - 18, y + 4, 8, 6);
      c.fillStyle = '#111';
      c.font = 'bold 36px "Arial Narrow", Arial, sans-serif';
      c.fillText(`${letter()}${letter()}${letter()}${digit()}${letter()}${digit()}${digit()}`, x + W / 2, y + 49);
    } else if (style === 'be') {
      euBand(x, y, 'B');
      c.fillStyle = '#8c1420';
      c.font = 'bold 38px "Arial Narrow", Arial, sans-serif';
      c.fillText(`${1 + Math.floor(r() * 2)}-${letter()}${letter()}${letter()}-${digit()}${digit()}${digit()}`, x + 26 + (W - 26) / 2, y + 43);
    } else {
      euBand(x, y, 'P');
      c.fillStyle = '#f2c500';
      c.fillRect(x + W - 22, y, 22, H);
      c.fillStyle = '#111';
      c.font = 'bold 40px "Arial Narrow", Arial, sans-serif';
      c.fillText(`${Math.floor(r() * 90 + 10)}-${letter()}${letter()}-${Math.floor(r() * 90 + 10)}`, x + 26 + (W - 48) / 2, y + 43);
    }
    c.strokeStyle = '#222';
    c.lineWidth = 2;
    c.strokeRect(x + 1, y + 1, W - 2, H - 2);
  }
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 4;
  return t;
}

/* ------------------------------------------------------------------ o material */

export const carShared = {
  plates: { value: null as THREE.Texture | null }
};

/**
 * O material do carro. `paint` pinta o carro do jogador (os outros usam a cor da instância); `brake` acende os
 * farolins de travão e `lights` os faróis (0..1).
 */
export function carMaterial(opts: { instanced?: boolean; dynamic?: boolean } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...(shared as unknown as Record<string, THREE.IUniform>),
      plates: carShared.plates,
      paint: { value: new THREE.Color(0.6, 0.05, 0.05) },
      brake: { value: 0 },
      lights: { value: 0 },
      plateId: { value: 3 }
    },
    // PARKED: os estacionados (instâncias paradas), com as luzes apagadas
    defines: opts.dynamic ? { DYNAMIC: 1 } : opts.instanced ? { PARKED: 1 } : {},
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      attribute float part;
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec3 vPaint;
      varying float vPart;
      varying float vSeed;
      varying vec3 vLN;
      varying vec3 vCamLocal;
      uniform vec3 paint;
      void main() {
        vLN = normal;
        vec3 p = position;
        vec3 nn = normal;
        vPaint = paint;
        vSeed = 0.0;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          nn = mat3(instanceMatrix) * nn;
          vSeed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.291);
          #ifdef USE_INSTANCING_COLOR
            vPaint = instanceColor;
          #endif
        #endif
        vLocal = position;
        vPart = part;
        // a câmara no referencial do carro (para ver o habitáculo pelos vidros)
        mat4 toWorld = modelMatrix;
        #ifdef USE_INSTANCING
          toWorld = modelMatrix * instanceMatrix;
        #endif
        vCamLocal = (inverse(toWorld) * vec4(cameraPosition, 1.0)).xyz;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * nn);
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${GLSL_SHAPE}
      uniform sampler2D plates;
      uniform float brake;
      uniform float lights;
      uniform float plateId;
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec3 vPaint;
      varying float vPart;
      varying float vSeed;
      varying vec3 vLN;
      varying vec3 vCamLocal;

      /* o habitáculo visto pelos vidros: bancos com encosto de cabeça, banco de trás, tablier e volante */
      float boxHit(vec3 ro, vec3 rd, vec3 c, vec3 h, out vec3 nrm) {
        vec3 inv = 1.0 / rd;
        vec3 t0 = (c - h - ro) * inv, t1 = (c + h - ro) * inv;
        vec3 tn = min(t0, t1), tf = max(t0, t1);
        float a = max(max(tn.x, tn.y), tn.z), b = min(min(tf.x, tf.y), tf.z);
        if (a > b || b < 0.0) return 1e9;
        nrm = -sign(rd) * step(tn.yzx, tn.xyz) * step(tn.zxy, tn.xyz);
        return max(a, 0.0);
      }
      vec3 cabin(vec3 ro, vec3 rd, vec3 nWorld) {
        float best = 1e9;
        vec3 nb = vec3(0.0, 1.0, 0.0), nr;
        float kind = 0.0;
        float t;
        for (int i = 0; i < 2; i++) {
          float sx = i == 0 ? -0.4 : 0.4;
          t = boxHit(ro, rd, vec3(sx, 0.92, 0.44), vec3(0.24, 0.3, 0.07), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
          t = boxHit(ro, rd, vec3(sx, 1.3, 0.47), vec3(0.13, 0.09, 0.06), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
          t = boxHit(ro, rd, vec3(sx, 0.58, 0.18), vec3(0.24, 0.07, 0.26), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
          t = boxHit(ro, rd, vec3(sx * 1.1, 1.18, 1.4), vec3(0.12, 0.08, 0.05), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
        }
        t = boxHit(ro, rd, vec3(0.0, 0.84, 1.36), vec3(0.72, 0.3, 0.08), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
        t = boxHit(ro, rd, vec3(0.0, 0.86, -0.74), vec3(0.82, 0.12, 0.2), nr); if (t < best) { best = t; nb = nr; kind = 2.0; }
        // volante (aro no plano z = -0,52)
        float tw = (-0.52 - ro.z) / rd.z;
        if (tw > 0.0 && tw < best) {
          vec3 hp = ro + rd * tw;
          float r = length(hp.xy - vec2(-0.4, 1.0));
          if (abs(r - 0.17) < 0.022 || (r < 0.17 && abs(hp.y - 1.0) < 0.02)) { best = tw; nb = vec3(0.0, 0.0, -1.0); kind = 2.0; }
        }
        // o forro (tejadilho claro, o resto escuro)
        vec3 c;
        if (best > 50.0) {
          c = rd.y > 0.0 ? vec3(0.32, 0.31, 0.29) : vec3(0.05);
          nb = rd.y > 0.0 ? vec3(0.0, -1.0, 0.0) : vec3(0.0, 1.0, 0.0);
        } else c = kind == 1.0 ? vec3(0.06, 0.06, 0.065) * (0.8 + 0.4 * hash12(floor((ro + rd * best).yz * 40.0))) : vec3(0.025);
        // luz: o céu e um pouco de sol a entrar pelos vidros
        vec3 amb = texture(irrMap, vec3(0.0, 1.0, 0.0)).rgb * (0.8 + 0.3 * nb.y);
        return c * (amb + sunRadiance * 0.04 * max(sunDir.y, 0.0));
      }

      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) {
          // o lado de dentro (vê-se pelas cavas das rodas): escuro
          gl_FragColor = fogged(vec4(vec3(0.004), 0.0));
          return;
        }
        vec3 V = normalize(cameraPosition - vWorld);
        float part = floor(vPart + 0.5);
        vec3 L = vLocal;
        float sh = sunShadow(vWorld, n);
        vec3 albedo = vPaint;
        float rough = 0.42, metal = 0.0;
        vec3 emissive = vec3(0.0);
        // os carros estacionados (instâncias paradas) têm as luzes apagadas; o do jogador e o trânsito, acesas
        float engineOn = 1.0;
        #ifdef PARKED
          engineOn = 0.0;
        #endif
        bool coat = false, glass = false, seeIn = false;
        float ax = abs(L.x);
        if (part == 1.0) { albedo = vec3(0.025); rough = 0.85; }
        else if (part == 2.0) { albedo = vec3(0.62, 0.63, 0.65); rough = 0.22; metal = 1.0; }
        else if (part == 3.0) { albedo = vec3(0.3); rough = 0.4; metal = 1.0; }
        else if (part == 4.0) { coat = true; }
        else {
          // cavas das rodas: recorte em arco na carroçaria
          for (int k = 0; k < 2; k++) {
            float az = k == 0 ? -1.32 : 1.32;
            if (length(vec2(L.y - 0.34, L.z - az)) < 0.44 && L.y < 0.82) discard;
          }
          float by = beltY(L.z), ry = roofY(L.z);
          float W = halfW(L.z);
          coat = true;
          // vidros: acima da cintura, abaixo do tejadilho, com os pilares A, B e C e o aro preto
          bool cab = L.z > -0.98 && L.z < 2.0;
          vec3 ln = normalize(vLN);
          // janelas laterais: na ilharga da cabine, entre a cintura e o tejadilho
          bool sideWin = cab && abs(ln.x) > 0.45 && L.y > by + 0.03 && L.y < 1.38 - 0.25 * smoothstep(1.0, 1.95, L.z);
          // para-brisas (virado para a frente) e óculo traseiro (para trás), sem as bordas (pilares A e C)
          float gw = W * 0.85;
          bool wind = L.z > -0.93 && L.z < -0.16 && ln.z < -0.25 && ln.y < 0.96 && ax < gw * 0.86;
          bool rear = L.z > 1.05 && L.z < 1.97 && ln.z > 0.2 && ax < gw * 0.84 && L.y > by + 0.05;
          if (sideWin || wind || rear) {
            bool pillarB = sideWin && abs(L.z - 0.32) < 0.055;
            bool pillarC = sideWin && L.z > 1.5;
            bool pillarA = sideWin && L.z < -0.12;
            float edge = sideWin ? min(L.y - by - 0.03, 1.38 - 0.25 * smoothstep(1.0, 1.95, L.z) - L.y) : 1.0;
            if (pillarB || pillarC || pillarA || edge < 0.02) { albedo = vec3(0.02); rough = 0.35; coat = false; }
            else { glass = true; coat = false; seeIn = true; }
          }
          // plásticos: saias, cavas, para-choques em baixo
          if (L.y < 0.36 || (L.z < -2.0 && L.y < 0.46) || (L.z > 2.0 && L.y < 0.42)) { albedo = vec3(0.03); rough = 0.6; coat = false; }
          // grelha da frente
          if (L.z < -2.0 && L.y > 0.47 && L.y < 0.62 && ax < 0.55) {
            albedo = vec3(0.015) * (0.6 + 0.4 * step(0.5, fract(L.x * 25.0)));
            rough = 0.5; coat = false;
          }
          // faróis da frente: tira de LED e a ótica
          if (L.z < -1.96 && L.y > 0.7 && L.y < 0.8 && ax > 0.32 && ax < W - 0.04) {
            albedo = vec3(0.05); coat = false; glass = true;
            float led = step(L.y, 0.73) * step(0.7, L.y + 0.005);
            emissive = vec3(1.0, 0.97, 0.92) * (led * 6.0 * engineOn + lights * 30.0 * step(ax, 0.68) * step(0.45, ax));
          }
          // farolins atrás: barra de LED de lado a lado
          if (L.z > 1.98 && L.y > 0.86 && L.y < 0.95 && ax < W - 0.02) {
            albedo = vec3(0.18, 0.01, 0.01); coat = false; glass = true;
            float bar = step(abs(L.y - 0.905), 0.012);
            emissive = vec3(1.0, 0.05, 0.02) * ((bar * 4.0 + 2.0 * step(0.55, ax)) * engineOn + brake * 22.0 * step(0.45, ax) + lights * 3.0);
          }
          // matrículas
          vec2 pq = vec2(-1.0);
          if (L.z > 2.0 && abs(L.y - 0.52) < 0.06 && ax < 0.27) pq = vec2((L.x + 0.27) / 0.54, (L.y - 0.46) / 0.12);
          if (L.z < -2.05 && abs(L.y - 0.42) < 0.06 && ax < 0.27) pq = vec2((-L.x + 0.27) / 0.54, (L.y - 0.36) / 0.12);
          if (pq.x >= 0.0) {
            float id = floor(mix(vSeed * 16.0, plateId, step(0.0, -vSeed + 0.0) * step(vSeed, 0.0)));
            vec2 cell = vec2(mod(id, 4.0), floor(id / 4.0));
            vec3 t = texture(plates, (cell + vec2(pq.x, pq.y)) / 4.0).rgb;
            albedo = pow(t, vec3(2.2)) * 0.85; rough = 0.5; coat = false; glass = false;
          }
          // frisos das portas e puxadores
          if (coat && ax > W * 0.9 && L.y > 0.38 && L.y < by) {
            float seam = min(min(abs(L.z + 0.62), abs(L.z - 0.32)), abs(L.z - 1.2));
            float aa = fwidth(L.z) * 1.5 + 0.002;
            float line = 1.0 - smoothstep(0.003, 0.003 + aa, seam);
            float handle = step(abs(L.y - (by - 0.1)), 0.018) * (step(abs(L.z + 0.05), 0.09) + step(abs(L.z - 0.95), 0.09));
            albedo *= 1.0 - line * 0.85;
            if (handle > 0.5) { albedo = mix(albedo, vec3(0.6), 0.3); n = normalize(n + vec3(0.0, -0.3, 0.0)); }
          }
        }
        vec4 c;
        if (glass) {
          // vidro ligeiramente fumado: vê-se o habitáculo e o reflexo da rua e do céu por cima
          float NoV = clamp(dot(n, V), 0.0, 1.0);
          float F = 0.04 + 0.96 * pow(1.0 - NoV, 5.0);
          vec3 R = reflect(-V, n);
          vec3 refl = envSpec(R, 0.03) * mix(0.35, 1.0, smoothstep(-0.15, 0.15, R.y));
          vec3 inside = seeIn ? cabin(vLocal, normalize(vLocal - vCamLocal), n) * vec3(0.8, 0.84, 0.86) : albedo * 0.05;
          c = vec4(mix(inside, refl, min(1.0, F + 0.08)) + emissive, 0.05);
          gSSR = F;
        } else {
          c = lit(albedo, n, rough, metal, 1.0, emissive, sh);
          if (coat) {
            // verniz por cima da pintura metalizada (reflexo nítido e brilho do sol)
            float NoV = clamp(dot(n, V), 0.0, 1.0);
            float F = 0.04 + 0.96 * pow(1.0 - NoV, 5.0);
            vec3 R = reflect(-V, n);
            c.rgb = c.rgb * (1.0 - F) + envSpec(R, 0.02) * F * mix(0.35, 1.0, smoothstep(-0.2, 0.1, R.y));
            vec3 H = normalize(V + sunDir);
            float nh = max(dot(n, H), 0.0);
            c.rgb += sunRadiance * sh * F * pow(nh, 800.0) * 12.0;
            // flocos metálicos
            c.rgb += albedo * sunRadiance * sh * pow(nh, 40.0) * 0.05 * hash12(floor(vWorld.xy * 300.0));
            gSSR = max(gSSR, F);
          }
        }
        #ifdef DYNAMIC
          c.a += 2.0;
        #endif
        gl_FragColor = fogged(c);
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}
