/**
 * Os veículos de carril (o metro ligeiro, o VLT e as carruagens do comboio), feitos no código como o carro e o
 * autocarro: a caixa é uma superfície lisa por secções, com o nariz inclinado e arredondado na ponta da cabina, e os
 * pormenores saem da posição em cada ponto, no shader: a banda das janelas com os montantes, as portas de correr dos
 * dois lados (vidro, caixilho e a junta a meio), a libré na cor da instância, o para-brisas, os faróis e o letreiro de
 * destino aceso. Pelos vidros vê-se o salão (bancos, varões, o chão). O pantógrafo, o equipamento do tejadilho, os
 * bogies com as rodas e o fole da articulação são geometria. Frente em -z.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { shared, COMMON } from './shaders.ts';

export interface RailSpec {
  /** Comprimento (m) do módulo, largura, altura do tejadilho e do soalho (a saia em baixo). */
  L: number;
  W: number;
  roof: number;
  floor: number;
  /** A cabina na frente (-z): nariz inclinado com o para-brisas. */
  cab: boolean;
  /** O fole da articulação atrás (os módulos do metro ligeiro). */
  bellows: boolean;
  /** O meio das portas de cada lado (z) e a largura de cada uma. */
  doors: number[];
  doorW: number;
  /** A banda das janelas (altura de baixo e de cima). */
  winLo: number;
  winHi: number;
  /** Os eixos dos bogies (z) e o raio das rodas. */
  bogies: number[];
  wheelR: number;
  /** Pantógrafo no tejadilho (no meio do módulo). */
  pantograph: boolean;
  /** A cor de cima da caixa (a de baixo é a da instância). */
  upper: [number, number, number];
}

export const RAIL: Record<'metro' | 'metroCab' | 'train' | 'trainCab', RailSpec> = {
  metro: { L: 7.3, W: 2.65, roof: 3.35, floor: 0.38, cab: false, bellows: true, doors: [0], doorW: 1.3, winLo: 1.15, winHi: 2.55, bogies: [-2.3, 2.3], wheelR: 0.36, pantograph: false, upper: [0.93, 0.93, 0.92] },
  metroCab: { L: 7.3, W: 2.65, roof: 3.35, floor: 0.38, cab: true, bellows: true, doors: [1.2], doorW: 1.3, winLo: 1.15, winHi: 2.55, bogies: [-1.6, 2.6], wheelR: 0.36, pantograph: true, upper: [0.93, 0.93, 0.92] },
  train: { L: 25.3, W: 2.9, roof: 3.9, floor: 0.6, cab: false, bellows: false, doors: [-8.2, 0, 8.2], doorW: 1.6, winLo: 1.55, winHi: 2.75, bogies: [-9.6, -7.6, 7.6, 9.6], wheelR: 0.45, pantograph: false, upper: [0.8, 0.81, 0.83] },
  trainCab: { L: 25.3, W: 2.9, roof: 3.9, floor: 0.6, cab: true, bellows: false, doors: [-6.5, 2, 9.5], doorW: 1.6, winLo: 1.55, winHi: 2.75, bogies: [-9.6, -7.6, 7.6, 9.6], wheelR: 0.45, pantograph: true, upper: [0.8, 0.81, 0.83] }
};

/** A caixa por secções. */
function body(s: RailSpec, lod: boolean): THREE.BufferGeometry {
  const HL = s.L / 2,
    HW = s.W / 2;
  const S = lod ? 12 : 48;
  const corner = lod ? 2 : 6;
  const section = (z: number): [number, number][] => {
    // a cabina: o nariz recolhe no alto (para-brisas inclinado) e estreita na ponta (planta arredondada)
    const nose = s.cab ? Math.max(0, Math.min(1, (z + HL) / 1.6)) : 1;
    const w = HW * (0.78 + 0.22 * Math.sqrt(nose));
    const top = s.roof - (1 - nose) * 0.55;
    const yb = s.floor + (1 - nose) * 0.15;
    const rTop = 0.32,
      rBot = 0.12;
    const half: [number, number][] = [[0, yb]];
    for (let i = 0; i <= corner; i++) {
      const t = (i / corner) * (Math.PI / 2);
      half.push([w - rBot + Math.sin(t) * rBot, yb + rBot - Math.cos(t) * rBot]);
    }
    // a ilharga recolhe um pouco para o tejadilho (o gabarito do carril)
    for (let i = 0; i <= corner; i++) {
      const t = (i / corner) * (Math.PI / 2);
      half.push([w * 0.96 - rTop + Math.cos(t) * rTop, top - rTop + Math.sin(t) * rTop]);
    }
    half.push([0, top]);
    const out = half.slice();
    for (let i = half.length - 2; i >= 1; i--) out.push([-half[i][0], half[i][1]]);
    return out;
  };
  const zs: number[] = [];
  for (let i = 0; i < S; i++) {
    const u = i / (S - 1);
    // mais estações no nariz
    zs.push(-HL + s.L * (s.cab ? Math.pow(u, 1.25) : u));
  }
  const pos: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => pos.push(...a, ...b, ...c);
  const rings = zs.map(z => ({ z, pts: section(z) }));
  const M = rings[0].pts.length;
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i],
      B = rings[i + 1];
    for (let j = 0; j < M; j++) {
      const j2 = (j + 1) % M;
      tri([A.pts[j][0], A.pts[j][1], A.z], [A.pts[j2][0], A.pts[j2][1], A.z], [B.pts[j2][0], B.pts[j2][1], B.z]);
      tri([A.pts[j][0], A.pts[j][1], A.z], [B.pts[j2][0], B.pts[j2][1], B.z], [B.pts[j][0], B.pts[j][1], B.z]);
    }
  }
  for (const [R, flip] of [
    [rings[0], true],
    [rings[rings.length - 1], false]
  ] as const) {
    let cy = 0;
    for (const p of R.pts) cy += p[1];
    cy /= M;
    for (let j = 0; j < M; j++) {
      const a = [R.pts[j][0], R.pts[j][1], R.z],
        b = [R.pts[(j + 1) % M][0], R.pts[(j + 1) % M][1], R.z];
      if (flip) tri([0, cy, R.z], b, a);
      else tri([0, cy, R.z], a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return weldNormals(g);
}

function weldNormals(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const map = new Map<string, number>();
  const verts: number[] = [],
    idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    let v = map.get(k);
    if (v === undefined) {
      v = verts.length / 3;
      map.set(k, v);
      verts.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    idx.push(v);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  out.setIndex(idx);
  out.computeVertexNormals();
  return out;
}

/** O módulo inteiro: a caixa (parte 0), as rodas (1, 2), o equipamento, o pantógrafo e o fole (3). */
export function railGeometry(s: RailSpec, lod = false): THREE.BufferGeometry {
  const HL = s.L / 2,
    HW = s.W / 2;
  const parts: [THREE.BufferGeometry, number][] = [[body(s, lod), 0]];
  for (const z of s.bogies)
    for (const sx of [-1, 1]) {
      const w = new THREE.CylinderGeometry(s.wheelR, s.wheelR, 0.14, lod ? 8 : 18, 1);
      w.rotateZ(Math.PI / 2);
      w.translate(sx * (0.72), s.wheelR, z);
      parts.push([w, 2]);
    }
  if (!lod) {
    // a armação dos bogies (preta, entre as rodas)
    const zs = s.bogies;
    for (let i = 0; i < zs.length; i += zs.length > 2 ? 2 : 1) {
      const z0 = zs[i],
        z1 = zs.length > 2 ? zs[i + 1] : zs[i];
      const frame = new THREE.BoxGeometry(HW * 1.45, 0.32, Math.abs(z1 - z0) + 1.6);
      frame.translate(0, s.wheelR + 0.05, (z0 + z1) / 2);
      parts.push([frame, 1]);
    }
    // o equipamento do tejadilho (caixas do ar condicionado e dos conversores)
    const ac = new RoundedBoxGeometry(s.W * 0.62, 0.3, Math.min(3.2, s.L * 0.35), 3, 0.1);
    ac.translate(0, s.roof + 0.1, s.cab ? 1.2 : 0);
    parts.push([ac, 4]);
    if (s.pantograph) {
      // o pantógrafo: base, os dois braços em losango e a escova
      const base = new THREE.BoxGeometry(1.0, 0.2, 1.2);
      base.translate(0, s.roof + 0.1, s.cab ? -0.6 : 0);
      parts.push([base, 3]);
      for (const [dy, dz, rx] of [
        [0.45, -0.2, 0.9],
        [1.05, -0.2, -0.9]
      ] as const) {
        const arm = new THREE.BoxGeometry(0.05, 0.05, 1.2);
        arm.rotateX(rx);
        arm.translate(0, s.roof + dy, (s.cab ? -0.6 : 0) + dz);
        parts.push([arm, 3]);
      }
      const head = new THREE.BoxGeometry(1.5, 0.06, 0.12);
      head.translate(0, s.roof + 1.4, s.cab ? -0.8 : -0.2);
      parts.push([head, 3]);
    }
    if (s.bellows) {
      const b = new THREE.BoxGeometry(s.W * 0.86, s.roof - s.floor - 0.4, 0.42);
      b.translate(0, (s.roof + s.floor) / 2, HL + 0.18);
      parts.push([b, 1]);
    }
  }
  const P: number[] = [],
    N: number[] = [],
    PT: number[] = [];
  for (const [geo, part] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (part !== 0) g.computeVertexNormals();
    const pa = g.getAttribute('position'),
      na = g.getAttribute('normal');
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

export function railMaterial(s: RailSpec): THREE.ShaderMaterial {
  const doorsGLSL = s.doors.map(z => `min(1e9, abs(Lc.z - (${z.toFixed(2)})))`).reduce((a, b) => `min(${a}, ${b})`);
  return new THREE.ShaderMaterial({
    uniforms: { ...(shared as unknown as Record<string, THREE.IUniform>) },
    defines: { DYNAMIC: 1 },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      attribute float part;
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec3 vLN;
      varying vec3 vPaint;
      varying float vPart;
      varying float vSeed;
      varying vec3 vCamLocal;
      void main() {
        vec3 p = position;
        vec3 nn = normal;
        vPaint = vec3(0.9, 0.7, 0.1);
        vSeed = 0.0;
        mat4 toWorld = modelMatrix;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          nn = mat3(instanceMatrix) * nn;
          toWorld = modelMatrix * instanceMatrix;
          vSeed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.291);
          #ifdef USE_INSTANCING_COLOR
            vPaint = instanceColor;
          #endif
        #endif
        vLocal = position;
        vLN = normal;
        vPart = part;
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
      const float HL = ${(s.L / 2).toFixed(2)};
      const float HW = ${(s.W / 2).toFixed(3)};
      const float ROOF = ${s.roof.toFixed(2)};
      const float FLOOR = ${s.floor.toFixed(2)};
      const float WLO = ${s.winLo.toFixed(2)};
      const float WHI = ${s.winHi.toFixed(2)};
      const float DOORW = ${(s.doorW / 2).toFixed(2)};
      const float CAB = ${s.cab ? '1.0' : '0.0'};
      const vec3 UPPER = vec3(${s.upper.map(v => v.toFixed(3)).join(', ')});
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec3 vLN;
      varying vec3 vPaint;
      varying float vPart;
      varying float vSeed;
      varying vec3 vCamLocal;
      float boxHit(vec3 ro, vec3 rd, vec3 c, vec3 h, out vec3 nrm) {
        vec3 inv = 1.0 / rd;
        vec3 t0 = (c - h - ro) * inv, t1 = (c + h - ro) * inv;
        vec3 tn = min(t0, t1), tf = max(t0, t1);
        float a = max(max(tn.x, tn.y), tn.z), b = min(min(tf.x, tf.y), tf.z);
        if (a > b || b < 0.0) return 1e9;
        nrm = -sign(rd) * step(tn.yzx, tn.xyz) * step(tn.zxy, tn.xyz);
        return max(a, 0.0);
      }
      // o salão: bancos aos pares virados uns para os outros, varões e o chão
      vec3 saloon(vec3 ro, vec3 rd) {
        float best = 1e9;
        vec3 nb = vec3(0.0, 1.0, 0.0), nr;
        float kind = 0.0;
        for (int sd = 0; sd < 2; sd++) {
          float sx = sd == 0 ? -(HW - 0.55) : (HW - 0.55);
          for (int r = 0; r < 4; r++) {
            float z0 = floor((ro.z + 0.9) / 1.8) * 1.8 + float(r - 1) * 1.8;
            if (abs(z0) > HL - 1.0) continue;
            float t = boxHit(ro, rd, vec3(sx, FLOOR + 0.5, z0), vec3(0.42, 0.06, 0.25), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
            t = boxHit(ro, rd, vec3(sx, FLOOR + 0.8, z0 + 0.25), vec3(0.42, 0.3, 0.04), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
            t = boxHit(ro, rd, vec3(sx * 0.35, FLOOR + 1.3, z0 + 0.9), vec3(0.025, 1.2, 0.025), nr); if (t < best) { best = t; nb = nr; kind = 2.0; }
          }
        }
        vec3 c;
        if (best > 50.0) {
          c = rd.y > 0.0 ? vec3(0.66, 0.66, 0.64) : vec3(0.22, 0.22, 0.23);
          nb = rd.y > 0.0 ? vec3(0.0, -1.0, 0.0) : vec3(0.0, 1.0, 0.0);
        } else if (kind == 1.0) {
          vec3 hp = ro + rd * best;
          c = vec3(0.12, 0.13, 0.2) * (0.75 + 0.5 * hash12(floor(hp.xz * 30.0 + hp.y * 7.0)));
        } else c = vec3(0.7, 0.72, 0.74);
        vec3 amb = texture(irrMap, vec3(0.0, 1.0, 0.0)).rgb * (0.75 + 0.35 * nb.y);
        // de noite o salão está aceso
        return c * (amb + sunRadiance * 0.03 * max(sunDir.y, 0.0)) + c * night * 0.25;
      }
      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) { gl_FragColor = fogged(vec4(vec3(0.004), 0.0)); return; }
        vec3 V = normalize(cameraPosition - vWorld);
        float part = floor(vPart + 0.5);
        vec3 Lc = vLocal;
        float ax = abs(Lc.x);
        float sh = sunShadow(vWorld, n);
        vec3 ln = normalize(vLN);
        vec3 albedo = UPPER;
        float rough = 0.32, metal = 0.0;
        vec3 emissive = vec3(0.0);
        bool coat = false, glass = false, seeIn = false;
        if (part == 1.0) { albedo = vec3(0.03); rough = 0.7; }
        else if (part == 2.0) { albedo = vec3(0.5, 0.5, 0.52); rough = 0.35; metal = 1.0; }
        else if (part == 3.0) { albedo = vec3(0.05); rough = 0.5; }
        else if (part == 4.0) { albedo = vec3(0.78, 0.79, 0.8); rough = 0.5; }
        else {
          coat = true;
          // a libré: a cor da instância por baixo das janelas e numa faixa por cima delas
          albedo = Lc.y < WLO - 0.05 || (Lc.y > WHI + 0.12 && Lc.y < WHI + 0.3) ? vPaint : UPPER;
          bool side = abs(ln.x) > 0.6;
          bool frontF = ln.z < -0.5 && Lc.z < -HL + 1.8;
          // as janelas dos lados: montantes a cada 1,8 m, caixilho preto
          if (side && Lc.y > WLO && Lc.y < WHI && abs(Lc.z) < HL - (CAB > 0.5 && Lc.z < 0.0 ? 1.7 : 0.4)) {
            float m = fract((Lc.z + 50.0) / 1.8) * 1.8;
            float frame = min(min(m, 1.8 - m), min(Lc.y - WLO, WHI - Lc.y));
            if (frame < 0.07) { albedo = vec3(0.02); coat = false; rough = 0.5; }
            else { glass = true; seeIn = true; coat = false; }
          }
          // as portas de correr (dos dois lados): vidro alto, caixilho, a junta a meio e o friso
          float dd = ${doorsGLSL};
          if (side && dd < DOORW && Lc.y > FLOOR + 0.1 && Lc.y < WHI + 0.08) {
            coat = false;
            albedo = vPaint * 0.85;
            bool gl = Lc.y > FLOOR + 0.9 && Lc.y < WHI - 0.05 && abs(dd - DOORW * 0.5) < DOORW * 0.5 - 0.1 && dd > 0.06;
            if (gl) { glass = true; seeIn = true; }
            if (dd < 0.015 || abs(dd - DOORW) < 0.03) { albedo = vec3(0.01); glass = false; seeIn = false; }
          }
          // a cabina: para-brisas grande, faróis, o letreiro de destino
          if (frontF) {
            if (Lc.y > 1.4 && Lc.y < ROOF - 0.45 && ax < HW * 0.85) { glass = true; coat = false; seeIn = false; albedo = vec3(0.02); }
            if (Lc.y >= ROOF - 0.45 && Lc.y < ROOF - 0.15 && ax < HW * 0.6) {
              coat = false;
              albedo = vec3(0.02);
              vec2 d = vec2(Lc.x * 50.0, Lc.y * 50.0);
              float led = step(length(fract(d) - 0.5), 0.36);
              float txt = step(0.45, hash12(floor(vec2(Lc.x * 9.0, Lc.y * 14.0) + vSeed * 37.0)));
              emissive = vec3(1.0, 0.55, 0.05) * led * txt * 2.2;
            }
            if (Lc.y > 0.75 && Lc.y < 0.95 && ax > HW * 0.45 && ax < HW * 0.8) {
              albedo = vec3(0.05); coat = false; glass = true;
              emissive = vec3(1.0, 0.96, 0.9) * 4.0;
            }
          }
          // a saia e os para-choques em baixo
          if (Lc.y < FLOOR + 0.1) { albedo = vec3(0.04); rough = 0.6; coat = false; }
        }
        vec4 c;
        if (glass) {
          float NoV = clamp(dot(n, V), 0.0, 1.0);
          float F = 0.04 + 0.96 * pow(1.0 - NoV, 5.0);
          vec3 R = reflect(-V, n);
          vec3 refl = envSpec(R, 0.03) * mix(0.35, 1.0, smoothstep(-0.15, 0.15, R.y));
          vec3 inside = seeIn ? saloon(vLocal, normalize(vLocal - vCamLocal)) * vec3(0.78, 0.82, 0.84) : albedo * 0.05;
          c = vec4(mix(inside, refl, min(1.0, F + 0.1)) + emissive, 0.05);
          gSSR = F;
        } else {
          c = lit(albedo, n, rough, metal, 1.0, emissive, sh);
          if (coat) {
            float NoV = clamp(dot(n, V), 0.0, 1.0);
            float F = 0.04 + 0.96 * pow(1.0 - NoV, 5.0);
            vec3 R = reflect(-V, n);
            c.rgb = c.rgb * (1.0 - F) + envSpec(R, 0.03) * F * mix(0.35, 1.0, smoothstep(-0.2, 0.1, R.y));
            gSSR = max(gSSR, F * 0.6);
          }
        }
        c.a += 2.0;
        gl_FragColor = fogged(c);
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}
