/**
 * O autocarro urbano de 12 m, feito no código como o carro: a carroçaria é uma superfície lisa por secções
 * (cantos arredondados, o para-brisas a recolher para o tejadilho, a traseira direita), e os pormenores saem da
 * posição em cada ponto, no shader: a banda das janelas com os caixilhos de borracha e os montantes, as bandeiras
 * de correr, o letreiro de destino aceso, as portas da direita com os vidros e as juntas, a pintura da instância em
 * baixo, os faróis, os farolins e a grelha do motor atrás. Pelos vidros vê-se o salão: os bancos aos pares, os
 * varões amarelos e o chão. Os espelhos pendurados, o ar condicionado no tejadilho e as rodas (pneu, jante e cubo)
 * são geometria. Frente em -z (como o carro e os outros veículos).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { shared, COMMON } from './shaders.ts';

const L = 12; // comprimento
const HL = L / 2;
const W = 2.55; // largura
const HW = W / 2;
const ROOF = 3.12;
const FLOOR = 0.34; // a saia em baixo
const AXLE_F = -HL + 2.65,
  AXLE_R = HL - 3.25;
const WHEEL_R = 0.5;

const GLSL = /* glsl */ `
const float BL = ${L.toFixed(2)};
const float BHL = ${HL.toFixed(2)};
const float BHW = ${HW.toFixed(3)};
const float BROOF = ${ROOF.toFixed(2)};
const float AXF = ${AXLE_F.toFixed(2)};
const float AXR = ${AXLE_R.toFixed(2)};
const float WR = ${WHEEL_R.toFixed(2)};
const float FLOOR = ${FLOOR.toFixed(2)};
`;

/** A carroçaria por secções (em z, da frente para trás): retângulos de cantos arredondados. */
function bodyGeometry(lod: boolean): THREE.BufferGeometry {
  const S = lod ? 10 : 46;
  const corner = lod ? 2 : 6;
  const section = (z: number): [number, number][] => {
    // a frente: o para-brisas recolhe no alto (o tejadilho arredonda à frente e atrás)
    const front = Math.max(0, Math.min(1, (z + HL) / 0.5));
    const back = Math.max(0, Math.min(1, (HL - z) / 0.25));
    const k = Math.min(front, back);
    const w = HW * (0.9 + 0.1 * Math.sqrt(k));
    const top = ROOF - (1 - front) * 0.35 - (1 - back) * 0.12;
    const yb = FLOOR + (1 - k) * 0.08;
    const rTop = 0.26,
      rBot = 0.1;
    const half: [number, number][] = [[0, yb]];
    for (let i = 0; i <= corner; i++) {
      const t = (i / corner) * (Math.PI / 2);
      half.push([w - rBot + Math.sin(t) * rBot, yb + rBot - Math.cos(t) * rBot]);
    }
    for (let i = 0; i <= corner; i++) {
      const t = (i / corner) * (Math.PI / 2);
      half.push([w - rTop + Math.cos(t) * rTop, top - rTop + Math.sin(t) * rTop]);
    }
    half.push([0, top]);
    const out = half.slice();
    for (let i = half.length - 2; i >= 1; i--) out.push([-half[i][0], half[i][1]]);
    return out;
  };
  const zs: number[] = [];
  for (let i = 0; i < S; i++) {
    const u = i / (S - 1);
    zs.push(-HL + L * (u - Math.sin(u * Math.PI * 2) * 0.045));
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
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g = weld(g);
  g.computeVertexNormals();
  return g;
}

/** Junta os vértices iguais (normais lisas). */
function weld(g: THREE.BufferGeometry): THREE.BufferGeometry {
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
  return out;
}

/** O autocarro inteiro: a carroçaria (parte 0), as rodas (pneu 1, jante 2), os espelhos e o ar condicionado (3). */
export function busGeometry(lod = false): THREE.BufferGeometry {
  const parts: [THREE.BufferGeometry, number][] = [[bodyGeometry(lod), 0]];
  // as rodas: pneu (toro achatado), jante e cubo
  for (const z of [AXLE_F, AXLE_R])
    for (const sx of [-1, 1]) {
      const tyre = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.3, lod ? 10 : 22, 1);
      tyre.rotateZ(Math.PI / 2);
      tyre.translate(sx * (HW - 0.2), WHEEL_R, z);
      parts.push([tyre, 1]);
      const rim = new THREE.CylinderGeometry(WHEEL_R * 0.6, WHEEL_R * 0.6, 0.31, lod ? 8 : 16, 1);
      rim.rotateZ(Math.PI / 2);
      rim.translate(sx * (HW - 0.19), WHEEL_R, z);
      parts.push([rim, 2]);
    }
  if (!lod) {
    // os espelhos pendurados à frente (braço e caixa) dos dois lados
    for (const sx of [-1, 1]) {
      const arm = new THREE.BoxGeometry(0.05, 0.05, 0.5);
      arm.rotateY(sx * 0.6);
      arm.translate(sx * (HW + 0.12), 2.75, -HL - 0.12);
      parts.push([arm, 3]);
      const mir = new RoundedBoxGeometry(0.08, 0.42, 0.24, 2, 0.03);
      mir.translate(sx * (HW + 0.3), 2.42, -HL - 0.3);
      parts.push([mir, 3]);
    }
    // o ar condicionado no tejadilho
    const ac = new RoundedBoxGeometry(1.7, 0.28, 3.4, 3, 0.1);
    ac.translate(0, ROOF + 0.12, -1.2);
    parts.push([ac, 4]);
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

export function busMaterial(): THREE.ShaderMaterial {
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
        vPaint = vec3(0.1, 0.35, 0.6);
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
      ${GLSL}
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
      // o salão visto pelos vidros: os bancos aos pares (assento e encosto), os varões e o chão
      vec3 saloon(vec3 ro, vec3 rd) {
        float best = 1e9;
        vec3 nb = vec3(0.0, 1.0, 0.0), nr;
        float kind = 0.0;
        // o banco mais perto em z de cada lado (as filas a cada 0,82 m, de z = -3 a +5)
        for (int s = 0; s < 2; s++) {
          float sx = s == 0 ? -0.72 : 0.72;
          for (int r = 0; r < 4; r++) {
            // as filas que o raio atravessa perto do ponto de entrada
            float z0 = floor((ro.z + 0.41) / 0.82) * 0.82 + float(r - 1) * 0.82;
            if (z0 < -3.2 || z0 > 5.2) continue;
            float t = boxHit(ro, rd, vec3(sx, 0.86, z0), vec3(0.42, 0.06, 0.22), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
            t = boxHit(ro, rd, vec3(sx, 1.18, z0 + 0.2), vec3(0.42, 0.34, 0.05), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
            // os varões amarelos no corredor, a cada duas filas
            if (mod(z0, 1.64) < 0.1) { t = boxHit(ro, rd, vec3(sx * 0.6, 1.6, z0 + 0.25), vec3(0.02, 1.0, 0.02), nr); if (t < best) { best = t; nb = nr; kind = 2.0; } }
          }
        }
        // o condutor (o banco à frente à esquerda) e o painel
        float t = boxHit(ro, rd, vec3(-0.75, 1.0, -BHL + 1.2), vec3(0.3, 0.35, 0.3), nr); if (t < best) { best = t; nb = nr; kind = 1.0; }
        t = boxHit(ro, rd, vec3(0.0, 0.95, -BHL + 0.35), vec3(1.1, 0.2, 0.25), nr); if (t < best) { best = t; nb = nr; kind = 3.0; }
        // o volante: um aro inclinado à frente do condutor (o plano do aro, e o raio entre 0,19 e 0,23 m do centro)
        {
          vec3 wc = vec3(-0.75, 1.32, -BHL + 0.75);
          vec3 wn = normalize(vec3(0.0, 0.55, 1.0));
          float dn = dot(rd, wn);
          if (abs(dn) > 1e-4) {
            float tw = dot(wc - ro, wn) / dn;
            float rr = length(ro + rd * tw - wc);
            if (tw > 0.0 && tw < best && rr > 0.19 && rr < 0.23) { best = tw; nb = wn; kind = 3.0; }
          }
        }
        vec3 c;
        if (best > 50.0) {
          // o forro claro em cima, o chão cinzento em baixo, as paredes do salão
          c = rd.y > 0.0 ? vec3(0.62, 0.62, 0.6) : vec3(0.18, 0.18, 0.19);
          nb = rd.y > 0.0 ? vec3(0.0, -1.0, 0.0) : vec3(0.0, 1.0, 0.0);
        } else if (kind == 1.0) {
          // o tecido dos bancos (azul com padrão)
          vec3 hp = ro + rd * best;
          c = vec3(0.05, 0.09, 0.22) * (0.75 + 0.5 * hash12(floor(hp.xz * 30.0 + hp.y * 7.0)));
        } else if (kind == 2.0) c = vec3(0.75, 0.55, 0.05);
        else c = vec3(0.03);
        // lá dentro chega pouca luz (o tejadilho por cima, só os vidros dos lados): de dia o salão visto de fora é
        // bem mais escuro que a rua (a frente parecia um painel cinzento liso)
        vec3 amb = texture(irrMap, vec3(0.0, 1.0, 0.0)).rgb * (0.75 + 0.35 * nb.y) * 0.45;
        return c * (amb + sunRadiance * 0.015 * max(sunDir.y, 0.0)) + vec3(1.0, 0.95, 0.85) * night * 0.06 * c;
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
        vec3 albedo = vec3(0.9, 0.9, 0.88);
        float rough = 0.35, metal = 0.0;
        vec3 emissive = vec3(0.0);
        bool coat = false, glass = false, seeIn = false;
        if (part == 1.0) {
          // pneu: flanco com o relevo
          albedo = vec3(0.025); rough = 0.85;
          float rr = length(Lc.yz - vec2(WR, Lc.z > 0.0 ? AXR : AXF));
          if (rr > WR * 0.92) albedo = vec3(0.04);
        } else if (part == 2.0) {
          // jante: aço pintado com os furos e o cubo
          vec2 q = Lc.yz - vec2(WR, Lc.z > 0.0 ? AXR : AXF);
          float r = length(q);
          float a = atan(q.y, q.x);
          albedo = vec3(0.7, 0.71, 0.72); rough = 0.3; metal = 1.0;
          if (r > WR * 0.3 && r < WR * 0.45 && fract(a / 6.2832 * 8.0) < 0.35) albedo = vec3(0.02);
          if (r < WR * 0.2) albedo = vec3(0.35);
        } else if (part == 3.0) { albedo = vec3(0.03); rough = 0.4; }
        else if (part == 4.0) { albedo = vec3(0.85, 0.86, 0.86); rough = 0.5; }
        else {
          // as cavas das rodas
          for (int k = 0; k < 2; k++) {
            float az = k == 0 ? AXF : AXR;
            if (length(vec2(Lc.y - WR, Lc.z - az)) < WR + 0.12 && Lc.y < 1.05 && ax > BHW - 0.3) discard;
          }
          coat = true;
          // a pintura: branco em cima, a cor da instância em baixo e numa faixa que sobe para trás
          float swoosh = 1.05 + 0.5 * smoothstep(-1.0, 5.5, Lc.z);
          albedo = Lc.y < swoosh ? vPaint : vec3(0.92, 0.92, 0.9);
          if (abs(Lc.y - swoosh - 0.06) < 0.04) albedo = vPaint * 0.6 + 0.3;
          bool side = abs(ln.x) > 0.6;
          bool frontF = ln.z < -0.55;
          bool rearF = ln.z > 0.55;
          // a banda das janelas dos lados: caixilhos pretos, montantes a cada 1,45 m, bandeiras de correr em cima
          if (side && Lc.y > 1.48 && Lc.y < 2.72 && Lc.z > -BHL + 0.35 && Lc.z < BHL - 0.4) {
            float zc = Lc.z + 8.0;
            float m = fract(zc / 1.45) * 1.45;
            float frame = min(min(m, 1.45 - m), min(Lc.y - 1.48, 2.72 - Lc.y));
            bool slider = Lc.y > 2.32 && abs(fract(zc / 1.45) - 0.5) < 0.02;
            if (frame < 0.06 || abs(Lc.y - 2.3) < 0.02 || slider) { albedo = vec3(0.02); rough = 0.5; coat = false; }
            else { glass = true; seeIn = true; coat = false; }
          }
          // as portas da direita (à frente e ao meio): vidro com caixilho, as juntas e a borracha a meio
          if (side && Lc.x > 0.0 && Lc.y > FLOOR + 0.05 && Lc.y < 2.7) {
            float dz1 = abs(Lc.z - (-BHL + 0.95)), dz2 = abs(Lc.z - 0.6);
            float dz = min(dz1, dz2);
            if (dz < 0.62) {
              coat = false;
              glass = Lc.y > 0.55 && dz > 0.06 && dz < 0.56 && Lc.y < 2.6;
              seeIn = glass;
              if (!glass) { albedo = vec3(0.04); rough = 0.4; }
              if (dz < 0.015) { albedo = vec3(0.01); glass = false; seeIn = false; }
            }
          }
          // a frente: o para-brisas grande com a máscara preta, o letreiro de destino aceso, os faróis em baixo
          if (frontF) {
            if (Lc.y > 1.05 && Lc.y < 2.62 && ax < BHW - 0.12) { glass = true; seeIn = true; coat = false; }
            if (Lc.y >= 2.62 && ax < BHW - 0.12) {
              albedo = vec3(0.02); coat = false;
              // o letreiro: pontos de LED âmbar, o número e o destino (barras de texto)
              if (Lc.y > 2.68 && Lc.y < 2.96 && ax < BHW - 0.25) {
                vec2 d = vec2(Lc.x * 55.0, Lc.y * 55.0);
                float ledDot = step(length(fract(d) - 0.5), 0.36);
                float txt = step(0.45, hash12(floor(vec2(Lc.x * 9.0, Lc.y * 14.0) + vSeed * 37.0)));
                float num = step(Lc.x, -0.55) * step(-1.0, Lc.x);
                emissive = vec3(1.0, 0.55, 0.05) * ledDot * max(txt, num * 0.9) * 2.2;
              }
            }
            if (Lc.y > 0.55 && Lc.y < 0.78 && ax > BHW - 0.55 && ax < BHW - 0.1) {
              albedo = vec3(0.05); coat = false; glass = true;
              emissive = vec3(1.0, 0.96, 0.9) * 4.0;
            }
            if (Lc.y < 0.55) { albedo = vec3(0.05); rough = 0.6; coat = false; }
          }
          // atrás: o vidro de trás, a grelha do motor e os farolins de lado a lado
          if (rearF) {
            // o vidro de trás com o número da linha aceso no alto
            if (Lc.y > 1.9 && Lc.y < 2.7 && ax < BHW - 0.2) {
              glass = true; coat = false; seeIn = true;
              if (Lc.y > 2.42 && ax < 0.32) {
                seeIn = false; albedo = vec3(0.02);
                vec2 q = vec2((Lc.x + 0.3) / 0.02, (Lc.y - 2.47) / 0.02);
                float on = step(0.45, hash12(floor(q / vec2(6.0, 8.0)) * 3.1 + mod(floor(q), vec2(6.0, 8.0)) * vec2(1.7, 2.3) + vSeed * 11.0)) * step(mod(floor(q.x), 6.0), 4.0) * step(0.0, q.y) * step(q.y, 7.0);
                emissive = vec3(1.0, 0.55, 0.05) * on * 2.0;
              }
            }
            // a tampa do motor na cor da carroçaria, com as juntas e a grelha só ao meio
            if (Lc.y > 0.55 && Lc.y < 1.75 && ax < BHW - 0.35) {
              float seam = min(min(abs(Lc.y - 0.6), abs(Lc.y - 1.7)), abs(ax - (BHW - 0.4)));
              if (seam < 0.012) { albedo *= 0.35; coat = false; }
              if (Lc.y > 1.05 && Lc.y < 1.5 && ax < BHW - 0.7) { albedo = vec3(0.05) * (0.5 + 0.5 * step(0.45, fract(Lc.y * 22.0))); coat = false; rough = 0.55; }
            }
            // os farolins: vermelho em cima, laranja (pisca) a meio, branco (marcha-atrás) em baixo; acesos de noite
            if (ax > BHW - 0.3 && Lc.y > 0.62 && Lc.y < 1.6) {
              glass = true; coat = false; seeIn = false;
              vec3 lamp = Lc.y > 1.15 ? vec3(0.9, 0.04, 0.03) : Lc.y > 0.86 ? vec3(1.0, 0.45, 0.02) : vec3(0.9, 0.9, 0.85);
              albedo = lamp * 0.35;
              emissive = lamp * (Lc.y > 1.15 ? 0.25 + 2.2 * night : 0.05);
            }
            // a matrícula
            if (abs(Lc.y - 0.78) < 0.06 && ax < 0.26) {
              coat = false; rough = 0.4;
              albedo = vec3(0.92);
              if (ax < 0.22 && abs(Lc.y - 0.78) < 0.03 && fract(Lc.x * 9.0) > 0.35) albedo = vec3(0.05);
            }
            if (Lc.y < 0.55) { albedo = vec3(0.05); rough = 0.6; coat = false; }
          }
          // as saias e o para-choques em baixo, a toda a volta
          if (Lc.y < FLOOR + 0.12) { albedo = vec3(0.05); rough = 0.6; coat = false; }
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
