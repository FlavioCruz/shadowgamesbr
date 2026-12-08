/**
 * As peças das fachadas em relevo (gen/facade.ts): uma geometria por tipo, feita para um vão de 1 × 1 m, que o
 * shader estica como uma moldura de 9 partes (os cantos não deformam): cada vértice diz se acompanha o lado
 * esquerdo, o direito ou o centro do vão (e quanto), e se acompanha o topo. Cada parte pode ser ligada ou
 * desligada por instância (máscara de bits). Os materiais: cantaria ou reboco na cor da instância, ferro,
 * betão, vidro, madeira (portadas, na cor dos caixilhos), alumínio e pastilha.
 */
import * as THREE from 'three';
import { FKIT_COUNT, FKIT, FPART } from '../gen/facade.ts';
import { shared, COMMON, PHOTO } from './shaders.ts';

const U = shared as unknown as Record<string, THREE.IUniform>;

/** Materiais das peças (o número vai em cada vértice). */
const MAT = { trim: 0, iron: 1, concrete: 2, glass: 3, wood: 4, alu: 5, tile: 7 } as const;

type AX = 'auto' | 'stretch' | number;
interface BoxOpts {
  part: number;
  mat?: number;
  /** Como o x acompanha a largura do vão: 'auto' (os vértices fora de ±0,5 seguem o lado), 'stretch'
   * (proporcional) ou um número fixo para todos os vértices da caixa. */
  ax?: AX;
  /** Pares [x, âncora] para vértices com âncora própria (as portadas). */
  axAt?: [number, number][];
  /** Como o y acompanha a altura: 'auto' (os vértices acima de 1 seguem o topo) ou 0/1 para todos. */
  ay?: 'auto' | 0 | 1;
  /** Faces: f(rente, +z), k (trás, -z), t(opo), b(aixo), l (-x), r (+x). */
  faces?: string;
}

class KitBuilder {
  pos: number[] = [];
  nor: number[] = [];
  anc: number[] = [];
  mat: number[] = [];
  idx: number[] = [];
  private anchorX(x: number, o: BoxOpts): number {
    if (o.axAt) for (const [px, a] of o.axAt) if (Math.abs(px - x) < 1e-4) return a;
    const ax = o.ax ?? 'auto';
    if (typeof ax === 'number') return ax;
    if (ax === 'stretch') return 2 * x;
    return x <= -0.5 + 1e-4 ? -1 : x >= 0.5 - 1e-4 ? 1 : 0;
  }
  private anchorY(y: number, o: BoxOpts): number {
    const ay = o.ay ?? 'auto';
    if (ay !== 'auto') return ay;
    return y >= 1 - 1e-4 ? 1 : 0;
  }
  private vert(x: number, y: number, z: number, n: [number, number, number], o: BoxOpts): number {
    const i = this.pos.length / 3;
    this.pos.push(x, y, z);
    this.nor.push(...n);
    this.anc.push(this.anchorX(x, o), this.anchorY(y, o), o.part);
    this.mat.push(o.mat ?? MAT.trim);
    return i;
  }
  /** Quadrilátero (a, b, c, d em volta, com a frente para n). */
  quad(p: [number, number, number][], n: [number, number, number], o: BoxOpts): void {
    const [a, b, c, d] = p;
    // a ordem dos triângulos de acordo com a normal
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    const cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz = ux * vy - uy * vx;
    const [ia, ib, ic, id] = [a, b, c, d].map(v => this.vert(v[0], v[1], v[2], n, o));
    if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) this.idx.push(ia, ib, ic, ia, ic, id);
    else this.idx.push(ia, ic, ib, ia, id, ic);
  }
  tri(p: [number, number, number][], n: [number, number, number], o: BoxOpts): void {
    const [a, b, c] = p;
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    const cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz = ux * vy - uy * vx;
    for (const v of cx * n[0] + cy * n[1] + cz * n[2] >= 0 ? [a, b, c] : [a, c, b]) this.idx.push(this.vert(v[0], v[1], v[2], n, o));
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: BoxOpts): void {
    const f = o.faces ?? 'ftblr';
    if (f.includes('f')) this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], o);
    if (f.includes('k')) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], o);
    if (f.includes('t')) this.quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], o);
    if (f.includes('b')) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], o);
    if (f.includes('l')) this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], o);
    if (f.includes('r')) this.quad([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], o);
  }
  /** A mesma caixa e a simétrica em x. */
  pair(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: BoxOpts): void {
    this.box(x0, x1, y0, y1, z0, z1, o);
    const flip = o.faces?.replace(/l/g, '#').replace(/r/g, 'l').replace(/#/g, 'r');
    this.box(-x1, -x0, y0, y1, z0, z1, { ...o, faces: flip, axAt: o.axAt?.map(([x, a]) => [-x, -a]) });
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('anc', new THREE.Float32BufferAttribute(this.anc, 3));
    g.setAttribute('kmat', new THREE.Float32BufferAttribute(this.mat, 1));
    g.setIndex(this.idx);
    return g;
  }
}

/** Molduras de janelas e portas: aro com filete, peitoril, cornija e frontão, fecho, portadas, degrau, almofada, grade. */
function surroundKit(): THREE.BufferGeometry {
  const k = new KitBuilder();
  const P = FPART.surround;
  // o aro (ombreiras e padieira), 4 cm saliente
  k.pair(-0.67, -0.5, 0, 1, 0, 0.04, { part: P.frame, faces: 'flr' });
  k.box(-0.67, 0.67, 1, 1.17, 0, 0.04, { part: P.frame, faces: 'ftblr' });
  // o filete junto ao vão (mais 3 cm)
  k.pair(-0.57, -0.5, 0, 1.07, 0.04, 0.07, { part: P.bead, faces: 'flr' });
  k.box(-0.57, 0.57, 1, 1.07, 0.04, 0.07, { part: P.bead, faces: 'ftb' });
  // peitoril
  k.box(-0.64, 0.64, -0.09, 0, 0, 0.13, { part: P.sill });
  // cornija por cima (friso e cornija com a face de baixo à vista)
  k.box(-0.67, 0.67, 1.17, 1.27, 0, 0.05, { part: P.hood, faces: 'flr' });
  k.box(-0.78, 0.78, 1.27, 1.37, 0, 0.16, { part: P.hood });
  // frontão triangular por cima da cornija
  {
    const o: BoxOpts = { part: P.pediment };
    const y0 = 1.37,
      y1 = 1.66,
      z = 0.13;
    k.tri([[-0.78, y0, z], [0.78, y0, z], [0, y1, z]], [0, 0, 1], o);
    const sl = Math.hypot(0.78, y1 - y0);
    k.quad([[-0.78, y0, 0], [-0.78, y0, z], [0, y1, z], [0, y1, 0]], [-(y1 - y0) / sl, 0.78 / sl, 0], o);
    k.quad([[0.78, y0, 0], [0.78, y0, z], [0, y1, z], [0, y1, 0]], [(y1 - y0) / sl, 0.78 / sl, 0], o);
  }
  // fecho (a pedra de cima ao meio)
  k.box(-0.08, 0.08, 0.92, 1.22, 0, 0.09, { part: P.keystone, ay: 1 });
  // degrau da porta
  k.box(-0.62, 0.62, -0.35, 0, 0, 0.32, { part: P.step, faces: 'ftlr' });
  // almofada por baixo do peitoril
  k.box(-0.5, 0.5, -0.88, -0.14, 0, 0.025, { part: P.apron });
  k.box(-0.42, 0.42, -0.8, -0.22, 0.025, 0.04, { part: P.apron, ax: 'stretch', faces: 'ftblr' });
  return k.geometry();
}

/** Portadas abertas, encostadas à parede (a de fora acompanha o dobro do vão). */
function shuttersKit(): THREE.BufferGeometry {
  const k = new KitBuilder();
  k.pair(-1.17, -0.67, 0.02, 0.98, 0.01, 0.045, { part: 0, mat: MAT.wood, faces: 'ftbl', axAt: [[-0.67, -1], [-1.17, -2]] });
  return k.geometry();
}

/** Grade de sacada (portas-janelas sem varanda de laje). */
function railKit(): THREE.BufferGeometry {
  const k = new KitBuilder();
  const iron = { part: 0, mat: MAT.iron, ay: 0 as const };
  k.box(-0.5, 0.5, 0.95, 0.99, 0.03, 0.07, { ...iron, faces: 'ftb' });
  k.box(-0.5, 0.5, 0.12, 0.15, 0.03, 0.06, { ...iron, faces: 'ft' });
  k.box(-0.5, 0.5, 0.7, 0.72, 0.04, 0.055, { ...iron, faces: 'ft' });
  for (let i = 0; i <= 8; i++) {
    const x = -0.47 + (i * 0.94) / 8;
    k.box(x - 0.009, x + 0.009, 0.15, 0.95, 0.04, 0.058, { ...iron, ax: 'stretch', faces: 'flr' });
  }
  return k.geometry();
}

/** Fachada de loja: pilastras com base e capitel, friso (o letreiro fica à frente) com cornija, soco e degrau. */
function shopKit(): THREE.BufferGeometry {
  const k = new KitBuilder();
  const P = FPART.shop;
  k.pair(-0.8, -0.5, 0, 1, 0, 0.1, { part: P.pilasters, faces: 'flr' });
  k.pair(-0.83, -0.47, 0, 0.32, 0, 0.13, { part: P.pilasters, faces: 'ftlr' });
  k.pair(-0.84, -0.46, 1, 1.06, 0, 0.13, { part: P.pilasters });
  k.box(-0.84, 0.84, 1.06, 1.48, 0, 0.12, { part: P.fascia, faces: 'fblr' });
  k.box(-0.9, 0.9, 1.48, 1.58, 0, 0.2, { part: P.fascia });
  k.box(-0.5, 0.5, 0, 0.38, 0, 0.06, { part: P.riser, faces: 'ft' });
  k.box(-0.5, 0.5, -0.25, 0, 0, 0.25, { part: P.step, faces: 'ftlr' });
  return k.geometry();
}

/** Varanda de prédio de apartamentos: laje, parapeito (cheio, de vidro ou grade) e as abas dos lados. */
function balconyKit(): THREE.BufferGeometry {
  const k = new KitBuilder();
  const P = FPART.balcony;
  const D = 1.25;
  k.box(-0.5, 0.5, -0.16, 0, 0, D, { part: P.slab, mat: MAT.concrete, ay: 0 });
  // parapeito cheio (de pastilha, na cor do prédio)
  k.box(-0.5, 0.5, 0, 1.05, D - 0.12, D, { part: P.wall, mat: MAT.tile, ay: 0, faces: 'fktlr' });
  k.pair(-0.5, -0.38, 0, 1.05, 0, D - 0.12, { part: P.wall, mat: MAT.tile, ay: 0, faces: 'lrt' });
  // vidro com corrimão de alumínio
  k.box(-0.5, 0.5, 0.08, 0.98, D - 0.07, D - 0.05, { part: P.glass, mat: MAT.glass, ay: 0, faces: 'fk' });
  k.box(-0.5, 0.5, 0.98, 1.04, D - 0.1, D - 0.02, { part: P.glass, mat: MAT.alu, ay: 0, faces: 'fktb' });
  k.pair(-0.5, -0.47, 0, 0.98, D - 0.09, D - 0.03, { part: P.glass, mat: MAT.alu, ay: 0, faces: 'fklr' });
  // abas de betão a separar as varandas (até à laje de cima)
  k.box(-0.5, -0.44, -0.16, 1, 0, D, { part: P.finL, mat: MAT.concrete, faces: 'flr' });
  k.box(0.44, 0.5, -0.16, 1, 0, D, { part: P.finR, mat: MAT.concrete, faces: 'flr' });
  return k.geometry();
}

/** Montante vertical (do rés-do-chão ao topo) e friso horizontal. */
/** Grade de ferro das varandas de laje. */
function balconyRailKit(): THREE.BufferGeometry {
  const k = new KitBuilder();
  const D = 1.25;
  const iron = { part: 0, mat: MAT.iron, ay: 0 as const };
  k.box(-0.5, 0.5, 0.98, 1.02, D - 0.06, D - 0.02, { ...iron, faces: 'fktb' });
  k.box(-0.5, 0.5, 0.06, 0.09, D - 0.06, D - 0.03, { ...iron, faces: 'fkt' });
  k.pair(-0.5, -0.47, 0.98, 1.02, 0, D - 0.04, { ...iron, faces: 'tlr' });
  for (let i = 0; i <= 12; i++) {
    const x = -0.47 + (i * 0.94) / 12;
    k.box(x - 0.006, x + 0.006, 0.09, 0.98, D - 0.05, D - 0.035, { ...iron, ax: 'stretch', faces: 'flr' });
  }
  return k.geometry();
}

function finKit(): THREE.BufferGeometry {
  const k = new KitBuilder();
  k.box(-0.045, 0.045, 0, 1, 0, 0.28, { part: 0 });
  return k.geometry();
}
/** O ar condicionado de janela: a caixa (62 × 40 × 45 cm) por baixo do peitoril, a grelha escura à frente e o suporte. */
function acKit(): THREE.BufferGeometry {
  const k = new KitBuilder();
  const fix = { part: 0, ax: 0 as AX, ay: 0 as const };
  k.box(-0.31, 0.31, -0.5, -0.1, 0.0, 0.45, fix);
  for (let i = 0; i < 4; i++) k.box(-0.26, 0.26, -0.44 + i * 0.075, -0.41 + i * 0.075, 0.45, 0.465, { ...fix, mat: MAT.iron });
  k.box(-0.28, -0.25, -0.62, -0.5, 0.0, 0.4, { ...fix, mat: MAT.iron });
  k.box(0.25, 0.28, -0.62, -0.5, 0.0, 0.4, { ...fix, mat: MAT.iron });
  return k.geometry();
}
function bandKit(): THREE.BufferGeometry {
  const k = new KitBuilder();
  k.box(-0.5, 0.5, 0, 0.2, 0, 0.12, { part: 0, ay: 0 });
  return k.geometry();
}

export function facadeKits(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  out[FKIT.surround] = surroundKit();
  out[FKIT.shop] = shopKit();
  out[FKIT.balcony] = balconyKit();
  out[FKIT.fin] = finKit();
  out[FKIT.band] = bandKit();
  out[FKIT.shutters] = shuttersKit();
  out[FKIT.rail] = railKit();
  out[FKIT.balrail] = balconyRailKit();
  out[FKIT.ac] = acKit();
  if (out.length !== FKIT_COUNT) throw new Error('facade: faltam peças');
  return out;
}

/** A transformação comum (material e sombras): partes desligadas, moldura de 9 partes, rotação e posição. */
const KIT_VERTEX = /* glsl */ `
attribute vec3 anc;
attribute float kmat;
attribute vec4 iA;
attribute vec4 iB;
attribute float iC;
vec3 kitPosition(out vec3 nrm) {
  float bits = iB.w;
  float mask = mod(bits, 4096.0);
  float on = mod(floor(mask / exp2(anc.z) + 0.001), 2.0);
  vec3 p = position;
  p.x += anc.x * (iB.x - 1.0) * 0.5;
  p.y += anc.y * (iB.y - 1.0);
  p.x *= iB.z;
  if (on < 0.5) p = vec3(0.0);
  float c = cos(iA.w), s = sin(iA.w);
  nrm = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c);
  return vec3(iA.x + p.x * c + p.z * s, iA.y + p.y, iA.z - p.x * s + p.z * c);
}
`;

export function facadeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec3 vCol;
      varying float vMat;
      varying float vStone;
      varying float vJoin;
      ${KIT_VERTEX}
      void main() {
        vec3 nrm;
        vec3 p = kitPosition(nrm);
        vNormal = nrm;
        float col = iC;
        vCol = vec3(floor(col / 65536.0), mod(floor(col / 256.0), 256.0), mod(col, 256.0)) / 255.0;
        vMat = kmat;
        vStone = mod(floor(iB.w / 16384.0), 2.0);
        vJoin = mod(floor(iB.w / 4096.0), 4.0);
        vec4 wp = vec4(p, 1.0);
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${PHOTO}
      varying vec3 vNormal;
      varying vec3 vCol;
      varying float vMat;
      varying float vStone;
      varying float vJoin;
      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        float sh = sunShadow(vWorld, n);
        // o referencial da face (para as texturas e o relevo delas)
        vec3 T = abs(n.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x));
        vec3 Bv = abs(n.y) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        vec2 uv = vec2(dot(vWorld, T), dot(vWorld, Bv));
        float m = floor(vMat + 0.5);
        vec3 nts = vec3(0.0, 0.0, 1.0);
        vec3 albedo = vCol;
        float rough = 0.8, metal = 0.0, occ = 1.0;
        float px = length(fwidth(vWorld));
        float fine = 1.0 - smoothstep(0.004, 0.012, px);
        if (m == ${MAT.trim}.0) {
          vec4 g = vStone > 0.5 ? photo(TEX_ASHLAR, uv / 2.1 + 0.37, nts) : photo(TEX_PLASTER, uv / 2.0 + 0.11, nts);
          albedo = g.rgb * min(vCol, vec3(0.86)) * (vStone > 0.5 ? 1.05 : 1.0);
          rough = g.a;
          // o pó assenta nas faces de cima
          if (n.y > 0.5) albedo *= 0.82;
        } else if (m == ${MAT.iron}.0) {
          albedo = vec3(0.03, 0.03, 0.035); rough = 0.45; metal = 0.6; nts = vec3(0.0, 0.0, 1.0);
        } else if (m == ${MAT.concrete}.0) {
          vec4 g = photo(TEX_CONCRETE, uv / 2.0 + 1.3, nts);
          albedo = g.rgb * vec3(0.96, 0.95, 0.92);
          rough = g.a;
          if (n.y < -0.5) albedo *= 0.9;
        } else if (m == ${MAT.glass}.0) {
          vec3 V = normalize(vWorld - cameraPosition);
          vec3 R = reflect(V, n);
          float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(n, -V), 0.0, 1.0), 5.0);
          vec3 c = vec3(0.05, 0.07, 0.07) * texture(irrMap, n).rgb + envSpec(R, 0.04) * mix(0.25, 1.0, F);
          gSSR = 0.5;
          gl_FragColor = fogged(vec4(c, 0.3));
          return;
        } else if (m == ${MAT.wood}.0) {
          // portadas de lâminas na cor dos caixilhos
          vec3 joinery = vJoin < 0.5 ? vec3(0.82, 0.82, 0.78) : (vJoin < 1.5 ? vec3(0.08, 0.2, 0.13) : (vJoin < 2.5 ? vec3(0.22, 0.13, 0.08) : vec3(0.35, 0.06, 0.05)));
          vec4 w = photo(TEX_WOOD, uv / 1.6, nts);
          albedo = joinery * (0.85 + (w.rgb - 0.7) * 0.35);
          float sl = fract(vWorld.y / 0.07);
          if (n.z * n.z + n.x * n.x > 0.5) nts = normalize(vec3(0.0, (sl - 0.5) * 0.9 * fine, 1.0));
          albedo *= mix(1.0, 1.0 - 0.2 * smoothstep(0.7, 1.0, sl), fine);
          rough = 0.55;
        } else if (m == ${MAT.alu}.0) {
          albedo = vec3(0.72, 0.73, 0.75); rough = 0.35; metal = 0.8;
        } else {
          // pastilha cerâmica na cor do prédio
          vec2 tq = uv / 0.025;
          vec2 tf = fract(tq);
          float tv = hash12(floor(tq));
          float grout = max(step(tf.x, 0.12), step(tf.y, 0.12));
          vec3 tile = vCol * (0.86 + 0.24 * tv);
          albedo = mix(mix(vCol, vec3(0.78), 0.22), mix(tile, vec3(0.8, 0.79, 0.76), grout), fine);
          rough = mix(0.62, mix(0.42, 0.85, grout), fine);
        }
        vec3 nn = normalize(mat3(T, Bv, n) * nts);
        gl_FragColor = fogged(lit(albedo, nn, rough, metal, occ, vec3(0.0), sh));
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/** O material das sombras das peças (a mesma transformação). */
export function facadeDepthMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      ${KIT_VERTEX}
      void main() {
        vec3 nrm;
        vec3 p = kitPosition(nrm);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
    side: THREE.DoubleSide
  });
}
