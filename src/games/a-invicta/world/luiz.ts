/**
 * A Ponte Luiz I (Théophile Seyrig, 1886), feita no jogo a partir do traçado real (manifest.landmarks.luiz,
 * gerado pelo pipeline com o OSM): o arco de ferro em crescente (duas nervuras treliçadas, inclinadas para
 * dentro, contraventadas), o tabuleiro de cima sobre vigas treliçadas, apoiado no arco por montantes e nas
 * encostas por pilares de treliça, o tabuleiro de baixo pendurado do arco, as torres de granito nas
 * cabeceiras do tabuleiro de baixo e os encontros nos arranques do arco.
 * O piso e a colisão continuam a vir dos blocos (o pipeline só deixou de desenhar a estrutura).
 */
import * as THREE from 'three';
import type { LuizData } from '../data/format.ts';
import { shared, COMMON, PHOTO } from '../render/shaders.ts';
import { CAST, PREPASS } from '../render/shadows.ts';

type V = THREE.Vector3;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const IRON = 0,
  GRANITE = 1,
  STEEL = 2;

class Geo {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  mat: number[] = [];
  /** Barra de secção w × h de a a b (`up` orienta a secção). */
  beam(a: V, b: V, w: number, h: number, mat = IRON, up: V = v3(0, 1, 0)): void {
    const f = b.clone().sub(a);
    const len = f.length();
    if (len < 1e-3) return;
    f.divideScalar(len);
    let side = up.clone().cross(f);
    if (side.lengthSq() < 1e-6) side = v3(1, 0, 0).cross(f);
    side.normalize();
    const u = f.clone().cross(side).normalize();
    const hw = w / 2,
      hh = h / 2;
    const corners = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh]
    ];
    const at = (p: V, c: number[]) => p.clone().addScaledVector(side, c[0]).addScaledVector(u, c[1]);
    for (let k = 0; k < 4; k++) {
      const c0 = corners[k],
        c1 = corners[(k + 1) % 4];
      const n = side
        .clone()
        .multiplyScalar(c0[0] + c1[0])
        .addScaledVector(u, c0[1] + c1[1])
        .normalize();
      const w2 = Math.abs(c1[0] - c0[0]) + Math.abs(c1[1] - c0[1]);
      this.quad(at(a, c0), at(a, c1), at(b, c1), at(b, c0), n, len, w2, mat);
    }
    // tampas
    this.quad(at(a, corners[0]), at(a, corners[3]), at(a, corners[2]), at(a, corners[1]), f.clone().negate(), w, h, mat);
    this.quad(at(b, corners[0]), at(b, corners[1]), at(b, corners[2]), at(b, corners[3]), f.clone(), w, h, mat);
  }
  quad(a: V, b: V, c: V, d: V, n: V, lu: number, lv: number, mat: number): void {
    // a ordem certa para a face apontar para n
    const cr = b.clone().sub(a).cross(c.clone().sub(a));
    const flip = cr.dot(n) < 0;
    const pts = flip ? [a, d, c, b] : [a, b, c, d];
    const uvs = flip
      ? [
          [0, 0],
          [0, lv],
          [lu, lv],
          [lu, 0]
        ]
      : [
          [0, 0],
          [lu, 0],
          [lu, lv],
          [0, lv]
        ];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(pts[k].x, pts[k].y, pts[k].z);
      this.nor.push(n.x, n.y, n.z);
      this.uv.push(uvs[k][0], uvs[k][1]);
      this.mat.push(mat);
    }
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('mat', new THREE.Float32BufferAttribute(this.mat, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Ponto e altura ao longo de uma polilinha [x, y, z], pela distância s (projetada no eixo). */
function profile(pts: [number, number, number][], A: V, d: V): { s: number[]; y: number[]; at: (s: number) => number } {
  const s = pts.map(([x, , z]) => (x - A.x) * d.x + (z - A.z) * d.z);
  const y = pts.map(p => p[1]);
  const at = (q: number) => {
    if (q <= s[0]) return y[0];
    for (let i = 0; i + 1 < s.length; i++) if (q <= s[i + 1]) return y[i] + ((y[i + 1] - y[i]) * (q - s[i])) / Math.max(1e-6, s[i + 1] - s[i]);
    return y[y.length - 1];
  };
  return { s, y, at };
}

export function buildLuiz(L: LuizData, groundAt: (x: number, z: number) => number): THREE.Mesh {
  const g = new Geo();
  const up = L.upper;
  const A = v3(up[0][0], 0, up[0][2]),
    Bp = v3(up[up.length - 1][0], 0, up[up.length - 1][2]);
  const d = Bp.clone().sub(A).normalize();
  const e = v3(-d.z, 0, d.x);
  const total = Bp.distanceTo(A);
  const P = (s: number, lat: number, y: number) => A.clone().addScaledVector(d, s).addScaledVector(e, lat).setY(y);
  const U = profile(up, A, d);
  // o arco: arranques projetados no eixo
  const sa = (L.arch.ax - A.x) * d.x + (L.arch.az - A.z) * d.z,
    sb = (L.arch.bx - A.x) * d.x + (L.arch.bz - A.z) * d.z;
  const s0 = Math.min(sa, sb),
    s1 = Math.max(sa, sb);
  const span = s1 - s0;
  const spring = L.arch.spring;
  const crownTop = L.arch.apex - 1.4; // o banzo de cima no fecho, logo por baixo da viga do tabuleiro
  const t01 = (s: number) => (s - s0) / span;
  const arcTop = (s: number) => spring + (crownTop - spring) * (1 - (2 * t01(s) - 1) ** 2);
  // crescente: a altura da nervura é zero nos arranques e ~8 m no fecho
  const depth = (s: number) => 0.6 + 7.4 * Math.pow(Math.max(0, Math.sin(Math.PI * t01(s))), 0.85);
  const arcBot = (s: number) => arcTop(s) - depth(s);
  // as nervuras inclinam para dentro: 9 m do eixo nos arranques, 4,6 m no fecho
  const ribLat = (s: number) => 9 - 4.4 * Math.sin(Math.PI * Math.min(1, Math.max(0, t01(s))));

  /* ---------------- o arco */
  const N = 56;
  for (const side of [-1, 1]) {
    const lat = (s: number) => side * ribLat(s);
    for (let k = 0; k < N; k++) {
      const sA = s0 + (span * k) / N,
        sB = s0 + (span * (k + 1)) / N;
      // banzos
      g.beam(P(sA, lat(sA), arcTop(sA)), P(sB, lat(sB), arcTop(sB)), 0.9, 0.7);
      g.beam(P(sA, lat(sA), arcBot(sA)), P(sB, lat(sB), arcBot(sB)), 0.9, 0.7);
      // alma treliçada: montante e diagonal
      g.beam(P(sA, lat(sA), arcBot(sA)), P(sA, lat(sA), arcTop(sA)), 0.35, 0.35);
      g.beam(P(sA, lat(sA), arcBot(sA)), P(sB, lat(sB), arcTop(sB)), 0.25, 0.25);
      if (k % 2) g.beam(P(sA, lat(sA), arcTop(sA)), P(sB, lat(sB), arcBot(sB)), 0.2, 0.2);
    }
  }
  // contraventamento entre as nervuras (em X, por cima e por baixo)
  for (let k = 0; k <= N; k += 4) {
    const sA = s0 + (span * k) / N,
      sB = s0 + (span * Math.min(N, k + 4)) / N;
    for (const f of [arcTop, arcBot]) {
      g.beam(P(sA, -ribLat(sA), f(sA)), P(sA, ribLat(sA), f(sA)), 0.4, 0.4);
      if (k < N) {
        g.beam(P(sA, -ribLat(sA), f(sA)), P(sB, ribLat(sB), f(sB)), 0.22, 0.22);
        g.beam(P(sA, ribLat(sA), f(sA)), P(sB, -ribLat(sB), f(sB)), 0.22, 0.22);
      }
    }
  }

  /* ---------------- o tabuleiro de cima: duas vigas treliçadas de 3,4 m, carlingas e guardas */
  const girderH = 3.4,
    girderLat = 4.3;
  const step = 4;
  for (let s = 0; s + step <= total + 0.01; s += step) {
    const sB = Math.min(total, s + step);
    const yA = U.at(s) - 0.35,
      yB = U.at(sB) - 0.35;
    for (const side of [-1, 1]) {
      const lat = side * girderLat;
      g.beam(P(s, lat, yA), P(sB, lat, yB), 0.45, 0.5);
      g.beam(P(s, lat, yA - girderH), P(sB, lat, yB - girderH), 0.45, 0.5);
      g.beam(P(s, lat, yA - girderH), P(s, lat, yA), 0.22, 0.22);
      g.beam(P(s, lat, yA - girderH), P(sB, lat, yB), 0.16, 0.16);
      g.beam(P(s, lat, yA), P(sB, lat, yB - girderH), 0.16, 0.16);
      // guarda de ferro (treliça baixa) à beira do passeio
      const gl = side * (girderLat + 0.05);
      g.beam(P(s, gl, yA + 1.15), P(sB, gl, yB + 1.15), 0.08, 0.1);
      g.beam(P(s, gl, yA + 0.35), P(sB, gl, yB + 0.35), 0.06, 0.06);
      g.beam(P(s, gl, yA + 0.35), P(sB, gl, yB + 1.15), 0.035, 0.035);
      g.beam(P(s, gl, yA + 1.15), P(sB, gl, yB + 0.35), 0.035, 0.035);
      g.beam(P(s, gl, yA), P(s, gl, yA + 1.2), 0.07, 0.07);
    }
    // carlinga e o fundo do tabuleiro
    g.beam(P(s, -girderLat, yA - girderH * 0.5), P(s, girderLat, yA - girderH * 0.5), 0.3, 0.6);
    g.beam(P(s, -girderLat, yA - girderH), P(sB, girderLat, yB - girderH), 0.12, 0.12);
    g.quad(P(s, -girderLat, yA - 0.6), P(sB, -girderLat, yB - 0.6), P(sB, girderLat, yB - 0.6), P(s, girderLat, yA - 0.6), v3(0, -1, 0), step, girderLat * 2, STEEL);
  }
  // candeeiros do tabuleiro de cima, alternados
  for (let s = 10; s < total - 5; s += 22) {
    for (const side of [-1, 1]) {
      if ((Math.round(s / 22) + (side > 0 ? 1 : 0)) % 2) continue;
      const y = U.at(s) - 0.35;
      const base = P(s, side * (girderLat - 0.1), y);
      g.beam(base, base.clone().setY(y + 5.2), 0.12, 0.12, STEEL);
      g.beam(base.clone().setY(y + 5.1), P(s, side * (girderLat - 1.2), y + 5.1), 0.08, 0.08, STEEL);
    }
  }

  /* ---------------- montantes do arco ao tabuleiro e pilares de treliça nas encostas */
  for (let s = s0 + 7; s < s1 - 3; s += 7.2) {
    const top = arcTop(s),
      deckBot = U.at(s) - 0.35 - girderH;
    if (deckBot - top < 0.8) continue;
    for (const side of [-1, 1]) {
      g.beam(P(s, side * ribLat(s), top), P(s, side * girderLat, deckBot), 0.55, 0.55);
      g.beam(P(s - 1.8, side * ribLat(s - 1.8), arcTop(s - 1.8)), P(s, side * girderLat, deckBot), 0.18, 0.18);
    }
    g.beam(P(s, -girderLat, deckBot), P(s, girderLat, deckBot), 0.3, 0.3);
  }
  const pier = (s: number) => {
    const deckBot = U.at(s) - 0.35 - girderH;
    const c = P(s, 0, 0);
    const gy = groundAt(c.x, c.z);
    const h = deckBot - gy;
    if (h < 4) return;
    // quatro pernas que afunilam (6 × 3 m em cima, até 11 × 5 m em baixo), travessas e cruzes
    const baseLat = Math.min(9, 4.5 + h * 0.07),
      baseLong = Math.min(4, 1.6 + h * 0.035);
    const leg = (i: number, j: number, y: number) => {
      const k = (deckBot - y) / h;
      return P(s + j * (1.6 + (baseLong - 1.6) * k), i * (girderLat + (baseLat - girderLat) * k), y);
    };
    for (const i of [-1, 1])
      for (const j of [-1, 1]) g.beam(leg(i, j, gy - 1), leg(i, j, deckBot), 0.6, 0.6);
    const levels = Math.max(2, Math.round(h / 6));
    for (let l = 0; l <= levels; l++) {
      const y = gy + (h * l) / levels,
        y2 = gy + (h * Math.min(levels, l + 1)) / levels;
      for (const j of [-1, 1]) {
        g.beam(leg(-1, j, y), leg(1, j, y), 0.3, 0.3);
        if (l < levels) {
          g.beam(leg(-1, j, y), leg(1, j, y2), 0.16, 0.16);
          g.beam(leg(1, j, y), leg(-1, j, y2), 0.16, 0.16);
        }
      }
      for (const i of [-1, 1]) {
        g.beam(leg(i, -1, y), leg(i, 1, y), 0.25, 0.25);
        if (l < levels) g.beam(leg(i, -1, y), leg(i, 1, y2), 0.14, 0.14);
      }
    }
    // sapata de granito
    const foot = P(s, 0, 0);
    g.beam(foot.clone().setY(gy - 2), foot.clone().setY(gy + 1.2), (baseLat + 1.2) * 2, baseLong * 2 + 1.6, GRANITE, d);
  };
  // os pilares: de 40 em 40 m a partir dos arranques, até às pontas
  for (let s = s0 - 38; s > 8; s -= 40) pier(s);
  for (let s = s1 + 38; s < total - 8; s += 40) pier(s);
  // nos arranques, os pilares grandes que sobem do encontro ao tabuleiro
  pier(s0 - 2);
  pier(s1 + 2);

  /* ---------------- o tabuleiro de baixo, pendurado */
  if (L.lower.length > 1) {
    const D = profile(L.lower, A, d);
    const l0 = D.s[0],
      l1 = D.s[D.s.length - 1];
    const lowLat = 4.4,
      lowH = 2.0;
    for (let s = l0; s < l1 - 0.01; s += 4) {
      const sB = Math.min(l1, s + 4);
      const yA = D.at(s) - 0.3,
        yB = D.at(sB) - 0.3;
      for (const side of [-1, 1]) {
        const lat = side * lowLat;
        // viga lateral treliçada (por cima do piso, a fazer de guarda alta)
        g.beam(P(s, lat, yA + lowH * 0.6), P(sB, lat, yB + lowH * 0.6), 0.3, 0.35);
        g.beam(P(s, lat, yA - lowH * 0.4), P(sB, lat, yB - lowH * 0.4), 0.35, 0.45);
        g.beam(P(s, lat, yA - lowH * 0.4), P(s, lat, yA + lowH * 0.6), 0.16, 0.16);
        g.beam(P(s, lat, yA - lowH * 0.4), P(sB, lat, yB + lowH * 0.6), 0.1, 0.1);
        g.beam(P(s, lat, yA + lowH * 0.6), P(sB, lat, yB - lowH * 0.4), 0.1, 0.1);
      }
      g.beam(P(s, -lowLat, yA - lowH * 0.4), P(s, lowLat, yA - lowH * 0.4), 0.25, 0.4);
      g.quad(P(s, -lowLat, yA - 0.5), P(sB, -lowLat, yB - 0.5), P(sB, lowLat, yB - 0.5), P(s, lowLat, yA - 0.5), v3(0, -1, 0), 4, lowLat * 2, STEEL);
    }
    // pendurais: do banzo de baixo do arco às vigas do tabuleiro
    for (let s = Math.max(l0, s0) + 3.6; s < Math.min(l1, s1) - 2; s += 7.2) {
      const yd = D.at(s) - 0.3 + lowH * 0.6;
      const ya = arcBot(s);
      if (ya - yd < 1.5) continue;
      for (const side of [-1, 1]) g.beam(P(s, side * lowLat, yd), P(s, side * ribLat(s), ya), 0.14, 0.14);
    }
    // as torres de granito nas cabeceiras do tabuleiro de baixo (duas de cada lado)
    for (const s of [l0 + 3, l1 - 3]) {
      const y = D.at(s);
      for (const side of [-1, 1]) {
        const c = P(s, side * (lowLat + 2.2), 0);
        const gy = Math.min(y - 1, groundAt(c.x, c.z));
        const hTop = y + 11;
        g.beam(c.clone().setY(gy - 1), c.clone().setY(hTop), 3.4, 3.4, GRANITE, d);
        g.beam(c.clone().setY(hTop), c.clone().setY(hTop + 0.6), 4.0, 4.0, GRANITE, d);
        g.beam(c.clone().setY(hTop + 0.6), c.clone().setY(hTop + 3.2), 1.0, 1.0, GRANITE, d);
      }
    }
  }
  // os encontros de granito onde o arco nasce
  for (const s of [s0, s1]) {
    const c = P(s, 0, 0);
    const gy = Math.min(spring - 1, groundAt(c.x, c.z));
    g.beam(c.clone().setY(gy - 3), c.clone().setY(spring + 0.6), 22, 7, GRANITE, d);
  }

  const mesh = new THREE.Mesh(g.build(), luizMaterial());
  mesh.layers.enable(CAST);
  mesh.layers.enable(PREPASS);
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = true;
  return mesh;
}

function luizMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      attribute float mat;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying float vMat;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        vMat = mat;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${PHOTO}
      varying vec3 vNormal;
      varying vec2 vUv;
      varying float vMat;
      void main() {
        vec3 n = normalize(vNormal);
        float m = floor(vMat + 0.5);
        vec3 nts;
        vec4 c;
        vec3 albedo;
        float rough, metal;
        if (m == 1.0) {
          c = photoNT(TEX_ASHLAR, vUv / 2.1, nts);
          albedo = c.rgb * vec3(0.95, 0.92, 0.86);
          rough = c.a;
          metal = 0.0;
        } else {
          // ferro pintado (cinzento-escuro acastanhado), com ferrugem e escorridos
          c = photoNT(TEX_METAL, vUv / 1.2, nts);
          float rust = smoothstep(0.55, 0.85, noise2(vWorld.xz * 0.3 + vWorld.y * 0.4)) * 0.6;
          albedo = mix(vec3(0.1, 0.095, 0.09), vec3(0.2, 0.1, 0.05), rust) * (0.7 + c.rgb * 0.6);
          if (m == 2.0) albedo = vec3(0.12, 0.12, 0.12) * (0.8 + c.rgb * 0.4);
          rough = mix(0.45, 0.8, rust);
          metal = 0.35;
          nts = normalize(mix(vec3(0.0, 0.0, 1.0), nts, 0.5));
        }
        mat3 tbn = cotangentFrame(n, vWorld, vUv);
        vec3 nn = normalize(tbn * nts);
        gl_FragColor = fogged(lit(albedo, nn, rough, metal, 1.0, vec3(0.0), sunShadow(vWorld, n)));
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}
