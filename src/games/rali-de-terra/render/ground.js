/**
 * O chão da etapa em três malhas que usam as mesmas texturas (coordenadas do mundo, então emendam sem
 * costura):
 * - o terreno (grade de 3 m): grama manchada, rocha nas encostas íngremes, areia na beira dos riachos;
 * - a estrada (uma fita que segue o traçado, ~0,5 m de resolução): terra batida, cascalho, areia ou lama
 *   conforme o trecho, as duas faixas socadas por onde passam as rodas, a leira de pedrinhas na beira e a
 *   transição irregular para a grama;
 * - a lama (uma malha de 25 cm por trecho de lama) que acompanha os sulcos que os pneus cavam
 *   (track.muds[].depth) — molhada, mais brilhante no fundo dos sulcos, onde a água junta.
 */
import * as THREE from 'three';
import { SURF, RUT_CELL } from '../world/track.js';
import { groundTextures } from './textures.js';

const CHUNK_COMMON = /* glsl */ `
uniform sampler2D tGrass, tDirt, tMud, tGravel, tSand, tRock, tNoise;
uniform float uHalf;
varying vec3 vWPos;
varying vec4 vSplat;
varying float vD;
vec3 tex2(sampler2D t, vec2 p, float s) {
  return mix(texture2D(t, p / s).rgb, texture2D(t, p / (s * 3.7) + 0.31).rgb, 0.33);
}
vec3 grassAt(vec2 p) {
  vec3 nz = texture2D(tNoise, p / 190.0).rgb;
  vec3 g = tex2(tGrass, p, 5.0) * (0.8 + 0.4 * nz.r);
  return mix(g, g * vec3(1.22, 1.08, 0.72), smoothstep(0.55, 0.82, nz.b));
}
`;

/** Material do chão. mode: 'terrain' | 'road' | 'mud'. */
export function groundMaterial(mode, tex, half) {
  const Base = mode === 'mud' ? THREE.MeshPhongMaterial : THREE.MeshLambertMaterial;
  const mat = new Base(mode === 'mud' ? { color: 0xffffff, shininess: 70, specular: 0x6a5a48 } : { color: 0xffffff });
  const uniforms = {
    tGrass: { value: tex.grass },
    tDirt: { value: tex.dirt },
    tMud: { value: tex.mud },
    tGravel: { value: tex.gravel },
    tSand: { value: tex.sand },
    tRock: { value: tex.rock },
    tNoise: { value: tex.noise },
    uHalf: { value: half }
  };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSplat;\nattribute float aD;\nvarying vec3 vWPos;\nvarying vec4 vSplat;\nvarying float vD;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSplat = aSplat;\nvD = aD;');
    let body;
    if (mode === 'terrain')
      body = /* glsl */ `
      vec2 p = vWPos.xz;
      vec3 col = grassAt(p);
      col = mix(col, tex2(tSand, p, 4.0), vSplat.z);
      col = mix(col, tex2(tDirt, p, 4.0) * 0.92, vSplat.y);
      col = mix(col, tex2(tRock, p, 8.0), vSplat.x);
      diffuseColor.rgb *= col;`;
    else if (mode === 'road')
      body = /* glsl */ `
      vec2 p = vWPos.xz;
      float ad = abs(vD);
      float jit = (texture2D(tNoise, p / 11.0).g - 0.5) * 1.6;
      vec3 road = tex2(tDirt, p, 4.0) * vSplat.x + tex2(tMud, p, 4.0) * vSplat.y + tex2(tGravel, p, 3.0) * vSplat.z + tex2(tSand, p, 4.0) * vSplat.w;
      // as duas faixas socadas por onde as rodas passam (mais escuras e lisas)
      float lines = (smoothstep(0.85, 0.2, abs(ad - 2.0)) + 0.5 * smoothstep(0.6, 0.1, abs(ad - 0.6))) * (vSplat.x + vSplat.z * 0.7);
      road *= 1.0 - 0.15 * lines;
      // leira de pedrinhas soltas na beira
      float berm = smoothstep(uHalf - 1.4, uHalf - 0.2, ad + jit * 0.4) * (1.0 - smoothstep(uHalf + 0.3, uHalf + 1.5, ad + jit));
      road = mix(road, tex2(tGravel, p, 2.5) * 1.06, berm * 0.6 * (1.0 - vSplat.y));
      float e = smoothstep(uHalf + 0.5, uHalf + 2.8, ad + jit);
      diffuseColor.rgb *= mix(road, grassAt(p), e);`;
    else
      body = /* glsl */ `
      vec2 p = vWPos.xz;
      float ad = abs(vD);
      float jit = (texture2D(tNoise, p / 11.0).g - 0.5) * 1.6;
      vec3 col = tex2(tMud, p, 4.0);
      // no fundo do sulco a lama é mais escura e molhada (vSplat.x = profundidade); a borda empurrada, mais clara
      float wet = smoothstep(0.04, 0.2, vSplat.x);
      col *= 1.0 - 0.5 * wet;
      col = mix(col, tex2(tMud, p, 1.6) * 1.25, smoothstep(0.0, -0.05, vSplat.x) * 0.7);
      // nas pontas do trecho a lama vira terra; nos lados, grama (igual à estrada em volta)
      float endK = mix(0.5, 1.0, smoothstep(0.0, 7.0, vSplat.y + jit * 2.5));
      col = mix(tex2(tDirt, p, 4.0), col, endK);
      col = mix(col, grassAt(p), smoothstep(uHalf + 0.5, uHalf + 2.8, ad + jit));
      diffuseColor.rgb *= col;`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CHUNK_COMMON).replace('#include <map_fragment>', body);
    if (mode === 'mud')
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <specularmap_fragment>',
        'float specularStrength = (0.12 + 0.9 * max(smoothstep(0.55, 0.75, texture2D(tNoise, p / 5.0).g), smoothstep(0.06, 0.2, vSplat.x))) * (1.0 - smoothstep(uHalf, uHalf + 2.0, abs(vD)));'
      );
  };
  mat.customProgramCacheKey = () => 'rali-ground-' + mode;
  return mat;
}

const ONE_HOT = {
  [SURF.terra]: [1, 0, 0, 0],
  [SURF.lama]: [0, 1, 0, 0],
  [SURF.cascalho]: [0, 0, 1, 0],
  [SURF.agua]: [0, 0, 0, 1],
  [SURF.grama]: [1, 0, 0, 0],
  [SURF.asfalto]: [1, 0, 0, 0]
};
const sstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Qual trecho de lama cobre o segmento i → i+1 (ou -1). */
function mudIndex(track) {
  const of = new Int16Array(track.N).fill(-1);
  track.muds.forEach((m, k) => {
    for (let j = 0; j < m.len; j++) of[(m.i0 + j) % track.N] = k;
  });
  return of;
}

export function buildGround(track, renderer) {
  const tex = groundTextures(renderer);
  const W = track.width,
    half = W / 2;
  const HE = half + 1.5,
    R = half + 4.2;
  const mudOf = mudIndex(track);
  const group = new THREE.Group();

  /* ----------------------------------------------------------- terreno */
  const S = track.size,
    STEP = 3;
  const n = Math.round(S / STEP);
  const geo = new THREE.PlaneGeometry(S, S, n, n);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const splat = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const near = track.nearest(x, z);
    let h = track.height(x, z);
    const off = Math.abs(near.d);
    // embaixo da estrada o terreno desce um pouco (a fita da estrada fica por cima); na lama, mais (os sulcos)
    const deep = mudOf[near.j] >= 0 ? 0.75 : 0.32;
    h -= deep * (1 - sstep(R - 2.2, R + 1, off));
    pos.setY(i, h);
    // areia na margem dos riachos; terra pisada logo depois da beira da estrada
    const k = track.kind[near.i];
    splat[i * 4 + 2] = k === SURF.agua ? 1 - sstep(half + 4, half + 14, off) : 0;
    splat[i * 4 + 1] = 0.35 * (1 - sstep(R - 1, R + 4, off));
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    // encosta íngreme ou corte de morro: rocha
    const steep = sstep(0.86, 0.66, nrm.getY(i));
    const cut = pos.getY(i) - track.natural(pos.getX(i), pos.getZ(i));
    splat[i * 4] = Math.max(steep, sstep(2.5, 5, Math.abs(cut)) * 0.8) * (1 - splat[i * 4 + 2]);
  }
  geo.setAttribute('aSplat', new THREE.BufferAttribute(splat, 4));
  geo.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(pos.count), 1));
  const terrain = new THREE.Mesh(geo, groundMaterial('terrain', tex, half));
  terrain.receiveShadow = true;
  group.add(terrain);

  /* ----------------------------------------------------------- estrada */
  const offs = [];
  for (let k = 0; k <= 4; k++) offs.push(-R + ((R - HE) * k) / 4);
  for (let k = 1; k < 24; k++) offs.push(-HE + (2 * HE * k) / 24);
  for (let k = 0; k <= 4; k++) offs.push(HE + ((R - HE) * k) / 4);
  const C = offs.length;
  const N = track.N;
  const rp = new Float32Array(N * C * 3),
    rs = new Float32Array(N * C * 4),
    rd = new Float32Array(N * C);
  for (let i = 0; i < N; i++) {
    // mistura dos pisos ao longo (transição de uns 6 m)
    const w = [0, 0, 0, 0];
    for (let k = -3; k <= 3; k++) {
      const j = track.loop ? (i + k + N) % N : Math.max(0, Math.min(N - 1, i + k));
      const oh = ONE_HOT[track.kind[j]];
      for (let q = 0; q < 4; q++) w[q] += oh[q] / 7;
    }
    const [px, pz] = track.path[i],
      [sx, sz] = track.side[i];
    for (let c = 0; c < C; c++) {
      const d = offs[c];
      const x = px + sx * d,
        z = pz + sz * d;
      const v = i * C + c;
      rp[v * 3] = x;
      rp[v * 3 + 1] = track.height(x, z, i) + 0.03;
      rp[v * 3 + 2] = z;
      rd[v] = d;
      // a lama escorre um pouco para fora do trecho dela
      const mudW = w[1] * (1 - sstep(HE, HE + 1.6, Math.abs(d)));
      const rest = w[0] + w[2] + w[3] + (w[1] - mudW) || 1;
      const kk = (1 - mudW) / rest;
      rs[v * 4] = (w[0] + (w[1] - mudW)) * kk;
      rs[v * 4 + 1] = mudW;
      rs[v * 4 + 2] = w[2] * kk;
      rs[v * 4 + 3] = w[3] * kk;
    }
  }
  const idx = [];
  const segs = track.loop ? N : N - 1;
  for (let i = 0; i < segs; i++) {
    const i2 = (i + 1) % N;
    const inMud = mudOf[i] >= 0;
    for (let c = 0; c < C - 1; c++) {
      // dentro do trecho de lama quem desenha é a malha da lama
      if (inMud && Math.abs(offs[c]) <= HE + 1e-6 && Math.abs(offs[c + 1]) <= HE + 1e-6) continue;
      const a = i * C + c,
        b = i * C + c + 1,
        cc = i2 * C + c,
        d = i2 * C + c + 1;
      idx.push(a, b, cc, b, d, cc);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  roadGeo.setAttribute('aSplat', new THREE.BufferAttribute(rs, 4));
  roadGeo.setAttribute('aD', new THREE.BufferAttribute(rd, 1));
  roadGeo.setIndex(idx);
  roadGeo.computeVertexNormals();
  const road = new THREE.Mesh(roadGeo, groundMaterial('road', tex, half));
  road.receiveShadow = true;
  group.add(road);

  /* ----------------------------------------------------------- lama */
  const mudMat = groundMaterial('mud', tex, half);
  const muds = track.muds.map(m => {
    const rows = m.rows,
      cols = m.cols;
    const p = new Float32Array(rows * cols * 3),
      base = new Float32Array(rows * cols),
      sp = new Float32Array(rows * cols * 4),
      dd = new Float32Array(rows * cols),
      ends = new Float32Array(rows * cols);
    for (let r = 0; r < rows; r++) {
      const s = (r * RUT_CELL) / 2;
      let fl = Math.floor(s);
      if (fl >= m.len) fl = m.len - 1;
      const u = s - fl;
      const j = (m.i0 + fl) % N,
        j2 = track.loop ? (j + 1) % N : Math.min(N - 1, j + 1);
      for (let c = 0; c < cols; c++) {
        const d = c * RUT_CELL - m.half;
        const x = track.path[j][0] + track.side[j][0] * d + (track.path[j2][0] + track.side[j2][0] * d - track.path[j][0] - track.side[j][0] * d) * u;
        const z = track.path[j][1] + track.side[j][1] * d + (track.path[j2][1] + track.side[j2][1] * d - track.path[j][1] - track.side[j][1] * d) * u;
        const near = track.nearest(x, z, j);
        const v = r * cols + c;
        base[v] = track.height(x, z, j) + track.rutAt(near) + 0.035;
        p[v * 3] = x;
        p[v * 3 + 2] = z;
        dd[v] = d;
        ends[v] = Math.min(s, m.len - s) * 2;
      }
    }
    const ix = [];
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c,
          b = a + 1,
          cc = a + cols,
          d = cc + 1;
        ix.push(a, b, cc, b, d, cc);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aSplat', new THREE.BufferAttribute(sp, 4));
    for (let v = 0; v < rows * cols; v++) sp[v * 4 + 1] = ends[v];
    g.setAttribute('aD', new THREE.BufferAttribute(dd, 1));
    g.setIndex(ix);
    const mesh = new THREE.Mesh(g, mudMat);
    mesh.receiveShadow = true;
    group.add(mesh);
    const mid = track.path[(m.i0 + (m.len >> 1)) % N];
    const o = { m, mesh, base, drawn: -1, cx: mid[0], cz: mid[1], t: 0 };
    shapeMud(o);
    return o;
  });
  function shapeMud(o) {
    const { m, mesh, base } = o;
    const p = mesh.geometry.attributes.position,
      sp = mesh.geometry.attributes.aSplat;
    for (let v = 0; v < base.length; v++) {
      p.array[v * 3 + 1] = base[v] - m.depth[v];
      sp.array[v * 4] = m.depth[v];
    }
    p.needsUpdate = true;
    sp.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingSphere();
    o.drawn = m.ver;
  }
  return {
    group,
    terrain,
    road,
    /** Redesenha a lama que os pneus mexeram (só perto da câmera, no máximo 12 vezes por segundo). */
    update(cam, dt) {
      for (const o of muds) {
        o.t -= dt;
        if (o.drawn === o.m.ver || o.t > 0) continue;
        if (Math.hypot(o.cx - cam.x, o.cz - cam.z) > 220) continue;
        o.t = 0.08;
        shapeMud(o);
      }
    },
    dispose() {
      group.traverse(o => o.geometry?.dispose?.());
      terrain.material.dispose();
      road.material.dispose();
      mudMat.dispose();
    }
  };
}
