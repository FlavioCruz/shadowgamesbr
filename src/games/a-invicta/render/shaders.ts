/**
 * Os materiais do mundo, todos com a mesma luz física (em HDR, linear): o sol (ou a lua) com sombras em
 * cascata, o céu como luz ambiente (irradiância) e reflexo (ambiente pré-filtrado por rugosidade), BRDF de
 * GGX, perspetiva aérea (o ar entre a câmara e o que se vê, com a cor do céu nessa direção) e, à noite, as
 * janelas, as montras e os candeeiros acesos.
 *
 * Todos escrevem no alfa a fração da luz que é ambiente (o SSAO só escurece essa parte); os objetos que se
 * mexem (o jogador, o carro dele) somam 2, para o TAA não lhes deixar rasto.
 */
import * as THREE from 'three';
import { ATLAS_COLS, ATLAS_ROWS, CELL, BAY, FLOOR } from '../data/atlas.ts';
import { ROAD } from '../data/format.ts';

/** Cor do chão urbano no terreno (o shader reconhece-a e desenha as lajes). */
export const URBAN = [0.47, 0.46, 0.44];

export const shared = {
  sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
  /** Irradiância do sol (ou da lua) que chega ao chão, já filtrada pela atmosfera. */
  sunRadiance: { value: new THREE.Vector3(10, 9.5, 9) },
  envMap: { value: null as THREE.Texture | null },
  irrMap: { value: null as THREE.Texture | null },
  envMaxMip: { value: 7 },
  shadowMap: { value: null as THREE.Texture | null },
  shadowMatrix: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
  /** Onde acaba cada cascata (distância à câmara, m). */
  shadowSplits: { value: new THREE.Vector3(30, 110, 400) },
  /** Tamanho de um texel de cada cascata no mundo (m), para o desvio pela normal. */
  shadowTexelWorld: { value: new THREE.Vector3(0.03, 0.1, 0.4) },
  shadowTexel: { value: 1 / 4096 },
  shadowCount: { value: 0 },
  fogDensity: { value: 0.0006 },
  fogFalloff: { value: 1 / 260 },
  /** Onde o mundo carregado acaba: a partir daqui o ar fecha tudo (m). */
  worldFade: { value: new THREE.Vector2(900, 1200) },
  night: { value: 0 },
  time: { value: 0 },
  frame: { value: 0 },
  atlas: { value: null as THREE.Texture | null }
};

const U = shared as unknown as Record<string, THREE.IUniform>;

/** Luz, sombras, nevoeiro e ruído comuns. */
export const COMMON = /* glsl */ `
#define PI 3.14159265
uniform vec3 sunDir;
uniform vec3 sunRadiance;
uniform samplerCube envMap;
uniform samplerCube irrMap;
uniform float envMaxMip;
uniform sampler2D shadowMap;
uniform mat4 shadowMatrix[3];
uniform vec3 shadowSplits;
uniform vec3 shadowTexelWorld;
uniform float shadowTexel;
uniform float shadowCount;
uniform float fogDensity;
uniform float fogFalloff;
uniform vec2 worldFade;
uniform float night;
uniform float time;
uniform float frame;
varying vec3 vWorld;
varying float vDepth;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float ign(vec2 p) {
  p += frame * 5.588238;
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

/* sombra do sol: PCF 3 × 3 com pesos bilineares (16 leituras) na cascata certa, com a passagem entre
   cascatas pontilhada (o TAA funde) */
float shadowTap(vec2 uv, float z) {
  return step(z, textureLod(shadowMap, uv, 0.0).r);
}
float shadowIn(int ci, vec3 wp, vec3 n) {
  vec3 p = wp + n * shadowTexelWorld[ci] * 2.0 + sunDir * shadowTexelWorld[ci] * 1.0;
  vec4 sc = shadowMatrix[ci] * vec4(p, 1.0);
  vec2 lo = vec2(ci == 1 ? 0.5 : 0.0, ci == 2 ? 0.5 : 0.0);
  if (sc.x < lo.x + shadowTexel * 2.0 || sc.x > lo.x + 0.5 - shadowTexel * 2.0 || sc.y < lo.y + shadowTexel * 2.0 || sc.y > lo.y + 0.5 - shadowTexel * 2.0 || sc.z > 1.0) return 1.0;
  float z = sc.z - 0.00004;
  vec2 tc = sc.xy / shadowTexel - 0.5;
  vec2 f = fract(tc);
  vec2 base = (floor(tc) + 0.5) * shadowTexel;
  float sum = 0.0;
  for (int j = -1; j <= 2; j++)
    for (int i = -1; i <= 2; i++) {
      float wx = i == -1 ? 1.0 - f.x : (i == 2 ? f.x : 1.0);
      float wy = j == -1 ? 1.0 - f.y : (j == 2 ? f.y : 1.0);
      sum += shadowTap(base + vec2(float(i), float(j)) * shadowTexel, z) * wx * wy;
    }
  return sum / 9.0;
}
float sunShadow(vec3 wp, vec3 n) {
  if (shadowCount < 0.5 || dot(n, sunDir) <= 0.0) return dot(n, sunDir) <= 0.0 ? 0.0 : 1.0;
  float d = vDepth;
  int ci = d < shadowSplits.x ? 0 : (d < shadowSplits.y ? 1 : 2);
  if (float(ci) >= shadowCount) return 1.0;
  float end = shadowSplits[ci];
  float fade = clamp((end - d) / (end * 0.15), 0.0, 1.0);
  if (ci < 2 && float(ci + 1) < shadowCount && ign(gl_FragCoord.xy) > fade) ci += 1;
  float s = shadowIn(ci, wp, n);
  if (float(ci) == shadowCount - 1.0) s = mix(1.0, s, clamp((shadowSplits[ci] - d) / (shadowSplits[ci] * 0.15), 0.0, 1.0));
  return s;
}

vec3 envBRDFApprox(vec3 f0, float rough, float NoV) {
  const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
  const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r = rough * c0 + c1;
  float a004 = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y;
  vec2 ab = vec2(-1.04, 1.04) * a004 + r.zw;
  return f0 * ab.x + ab.y;
}
vec3 envSpec(vec3 r, float rough) {
  return textureLod(envMap, r, sqrt(rough) * envMaxMip).rgb;
}

/** A luz toda de uma superfície: devolve a cor (HDR) e, no alfa, quanto dela é ambiente. */
vec4 lit(vec3 albedo, vec3 n, float rough, float metal, float occ, vec3 emissive, float shadow) {
  vec3 V = normalize(cameraPosition - vWorld);
  float NoV = clamp(dot(n, V), 1e-3, 1.0);
  vec3 L = sunDir;
  vec3 H = normalize(V + L);
  float NoL = clamp(dot(n, L), 0.0, 1.0), NoH = clamp(dot(n, H), 0.0, 1.0), VoH = clamp(dot(V, H), 0.0, 1.0);
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  vec3 diff = albedo * (1.0 - metal);
  float a = max(rough * rough, 0.002), a2 = a * a;
  float dd = NoH * NoH * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * dd * dd);
  float Vis = 0.5 / (NoL * (NoV * (1.0 - a) + a) + NoV * (NoL * (1.0 - a) + a) + 1e-5);
  vec3 F = f0 + (1.0 - f0) * pow(1.0 - VoH, 5.0);
  vec3 direct = (diff / PI + min(D * Vis, 400.0) * F) * sunRadiance * NoL * shadow;
  vec3 ambD = diff * texture(irrMap, n).rgb * occ;
  vec3 R = reflect(-V, n);
  float specOcc = clamp(pow(NoV + occ, exp2(-16.0 * rough - 1.0)) - 1.0 + occ, 0.0, 1.0);
  // reflexos que apontam para baixo veem a rua, não o céu
  specOcc *= mix(0.35, 1.0, smoothstep(-0.15, 0.1, R.y));
  vec3 ambS = envSpec(R, rough) * envBRDFApprox(f0, rough, NoV) * specOcc;
  vec3 c = direct + ambD + ambS + emissive;
  float total = dot(c, vec3(0.3, 0.6, 0.1));
  return vec4(c, clamp(dot(ambD + ambS * 0.5, vec3(0.3, 0.6, 0.1)) / max(total, 1e-5), 0.0, 1.0));
}

/** Perspetiva aérea: nevoeiro que rareia com a altura, da cor do céu naquela direção. */
vec4 fogged(vec4 c) {
  vec3 d = vWorld - cameraPosition;
  float dist = length(d);
  vec3 v = d / max(dist, 1e-3);
  float k = fogFalloff;
  float dy = d.y * k;
  float shape = abs(dy) > 1e-3 ? (1.0 - exp(-dy)) / dy : 1.0;
  float od = fogDensity * exp(-k * max(cameraPosition.y, 0.0)) * dist * shape;
  float T = exp(-od) * (1.0 - smoothstep(worldFade.x, worldFade.y, dist));
  vec3 ins = textureLod(envMap, normalize(vec3(v.x, max(v.y, 0.0) * 0.6 + 0.04, v.z)), 3.0).rgb;
  return vec4(c.rgb * T + ins * (1.0 - T), c.a * T + (c.a >= 1.5 ? 2.0 * (1.0 - T) : 0.0));
}
`;

const VERT_HEAD = /* glsl */ `
varying vec3 vWorld;
varying float vDepth;
`;
const VERT_TAIL = /* glsl */ `
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
`;

/* ------------------------------------------------------------------ fachadas, telhados, pontes */

export function buildingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      attribute vec4 nor;
      attribute vec4 attr;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec4 vAttr;
      void main() {
        vec3 p = position;
        vNormal = nor.xyz;
        vUv = uv;
        vAttr = attr;
        ${VERT_TAIL}
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D atlas;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec4 vAttr;

      /* o quarto atrás da janela (interior mapping): cada vão × andar é uma sala de ${BAY} × ${FLOOR} × 4,5 m,
         com paredes, chão e teto, uma cor por sala e, à noite, a luz acesa ou apagada */
      vec3 room(vec2 cellId, vec2 local, vec3 Vt, bool shop, out float lamp) {
        vec3 size = vec3(${BAY}, ${FLOOR}, shop ? 7.0 : 4.5);
        vec3 p0 = vec3(local * size.xy, 0.0);
        vec3 d = normalize(Vt);
        vec3 tMax = (step(0.0, d) * size - p0) / d;
        float t = min(min(tMax.x, tMax.y), tMax.z);
        vec3 h = p0 + d * t;
        vec3 q = h / size;
        float r1 = hash12(cellId), r2 = hash12(cellId + 17.3), r3 = hash12(cellId + 41.9);
        vec3 wall = mix(vec3(0.78, 0.74, 0.66), vec3(0.62, 0.66, 0.7), r1) * mix(0.75, 1.0, r2);
        vec3 c;
        if (t == tMax.y) c = d.y < 0.0 ? mix(vec3(0.34, 0.24, 0.16), vec3(0.5, 0.48, 0.44), r3) : vec3(0.86, 0.85, 0.82);
        else if (t == tMax.x) c = wall * 0.85;
        else {
          c = wall;
          // um móvel ou um quadro na parede do fundo
          float f = step(abs(q.x - 0.5 + (r2 - 0.5) * 0.3), 0.22) * step(q.y, 0.3 + r3 * 0.2);
          c = mix(c, vec3(0.22, 0.18, 0.15) * (0.6 + r1), f);
          float art = step(abs(q.x - 0.3 - r3 * 0.4), 0.1) * step(abs(q.y - 0.62), 0.09) * step(0.5, r2);
          c = mix(c, vec3(r1, r2, r3) * 0.6, art);
        }
        // fundo mais escuro (a luz entra pela janela)
        c *= mix(1.0, 0.45, clamp(h.z / size.z, 0.0, 1.0));
        lamp = step(shop ? 0.25 : 0.55, hash12(cellId + floor(time / 400.0) * 0.0));
        // cortinas: algumas janelas têm-nas meio corridas
        if (!shop && r3 > 0.62) {
          float side = r2 > 0.5 ? local.x : 1.0 - local.x;
          if (side < 0.18 + r1 * 0.25) c = mix(vec3(0.85, 0.8, 0.7), vec3(0.6, 0.35, 0.3), r1) * 0.9;
        }
        return c;
      }

      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        float cell = floor(vAttr.w + 0.5);
        float col = mod(cell, ${ATLAS_COLS}.0), row = floor(cell / ${ATLAS_COLS}.0);
        bool wall = abs(n.y) < 0.6;
        vec2 local;
        vec2 cont;
        if (wall) {
          // uma célula = um vão × dois andares: o rés-do-chão na metade de baixo, os outros na de cima
          // (no canvas, y cresce para baixo: o andar de cima na metade de cima, a rua no fundo da célula)
          float fl = floor(vUv.y);
          float fv = fl < 1.0 ? 1.0 - fract(vUv.y) * 0.5 : 0.5 - fract(vUv.y) * 0.5;
          local = vec2(fract(vUv.x), fv);
          cont = vec2(vUv.x, vUv.y * 0.5);
        } else {
          local = fract(vUv);
          cont = vUv;
        }
        vec2 cellSize = vec2(1.0 / ${ATLAS_COLS}.0, 1.0 / ${ATLAS_ROWS}.0);
        vec2 st = (vec2(col, row) + clamp(local, 0.004, 0.996)) * cellSize;
        st.y = 1.0 - st.y;
        vec2 dx = dFdx(cont) * cellSize, dy = dFdy(cont) * cellSize;
        vec4 tex = textureGrad(atlas, st, dx, dy);
        float glass;
        bool ferro = abs(cell - ${CELL.ferro}.0) < 0.5;
        if (ferro) {
          // treliça de ferro: vazada só nas faces verticais e de perto (ao longe, com o alfa misturado
          // pelos mipmaps, piscaria); as faces de cima e de baixo das vigas são chapa
          float texels = max(length(dx), length(dy)) * ${ATLAS_COLS * 256}.0;
          if (!wall || texels > 2.5) tex = vec4(vec3(0.27, 0.23, 0.21) * mix(1.0, 0.8, step(0.5, 1.0 - tex.a)), 1.0);
          if (tex.a < 0.5) discard;
          glass = 0.0;
        } else {
          if (tex.a < 0.25) discard;
          // janelas (alfa entre 0,4 e 0,8)
          glass = step(0.4, tex.a) * step(tex.a, 0.8);
        }
        vec3 tint = vAttr.rgb / 255.0;
        vec3 albedo = tex.rgb * tint * 0.82;
        albedo *= 0.92 + 0.16 * noise2(vWorld.xz * 0.05 + vWorld.y * 0.1);
        // sujidade: escorridos por baixo das janelas e o rodapé mais escuro junto à rua
        float grime = wall ? (1.0 - smoothstep(0.0, 0.9, vUv.y)) * 0.25 + noise2(vec2(vUv.x * 9.0, vUv.y * 1.5)) * 0.12 : 0.0;
        albedo *= 1.0 - grime;
        // rugosidade e metal por célula
        float rough = 0.85, metal = 0.0;
        if (abs(cell - ${CELL.azulejo}.0) < 0.5) rough = 0.28;
        else if (abs(cell - ${CELL.granito}.0) < 0.5 || abs(cell - ${CELL.muralha}.0) < 0.5) rough = 0.8;
        else if (abs(cell - ${CELL.vidro}.0) < 0.5) rough = 0.4;
        else if (abs(cell - ${CELL.industrial}.0) < 0.5) { rough = 0.55; metal = 0.3; }
        else if (abs(cell - ${CELL.telha}.0) < 0.5) rough = 0.62;
        else if (abs(cell - ${CELL.ardosia}.0) < 0.5) rough = 0.42;
        else if (ferro) { rough = 0.55; metal = 0.0; }
        // oclusão: a base das paredes (a rua estreita tapa o céu) e o beiral
        float occ = wall ? mix(0.55, 1.0, clamp(vUv.y * 0.22 + 0.2, 0.0, 1.0)) : 1.0;
        float shadow = sunShadow(vWorld, n);
        vec4 c;
        if (glass > 0.5 && wall) {
          // vidro: reflexo (Fresnel) e, por trás, o quarto
          vec3 V = normalize(cameraPosition - vWorld);
          vec3 T = normalize(vec3(n.z, 0.0, -n.x));
          vec3 B = vec3(0.0, 1.0, 0.0);
          vec3 Vt = vec3(dot(-V, T), dot(-V, B), dot(-V, -n));
          float fl = floor(vUv.y);
          vec2 cellId = vec2(floor(vUv.x), fl) + floor(vAttr.rg * 0.37 + vAttr.b * 0.11) + floor(vWorld.xz * 0.013) * 31.0;
          float lamp;
          bool shop = fl < 1.0;
          vec3 inside = room(cellId, vec2(fract(vUv.x), fract(vUv.y)), Vt, shop, lamp);
          float NoV = clamp(dot(n, V), 0.0, 1.0);
          float F = 0.04 + 0.96 * pow(1.0 - NoV, 5.0);
          vec3 R = reflect(-V, n);
          vec3 refl = envSpec(R, 0.03) * mix(0.35, 1.0, smoothstep(-0.1, 0.12, R.y));
          // de dia, o interior só recebe a luz que entra pela janela; à noite, a lâmpada
          vec3 dayIn = texture(irrMap, n).rgb * 0.35 + sunRadiance * 0.02;
          vec3 lampC = shop ? vec3(1.0, 0.86, 0.66) * 1.8 : mix(vec3(1.0, 0.72, 0.42), vec3(0.75, 0.82, 1.0), step(0.85, hash12(cellId + 3.1))) * 1.6;
          vec3 light = dayIn + lampC * lamp * mix(shop ? 0.15 : 0.0, 1.0, night);
          vec3 interior = inside * light;
          vec3 sun = sunRadiance * shadow * pow(max(dot(R, sunDir), 0.0), 900.0) * 30.0;
          c = vec4(mix(interior, refl, F) + refl * 0.04 + sun * F, 0.2);
        } else {
          c = lit(albedo, n, rough, metal, occ, vec3(0.0), shadow);
        }
        gl_FragColor = fogged(c);
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/* ------------------------------------------------------------------ terreno */

export function terrainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      attribute vec3 color;
      varying vec3 vNormal;
      varying vec3 vColor;
      void main() {
        vec3 p = position;
        vNormal = normal;
        vColor = color;
        ${VERT_TAIL}
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vNormal;
      varying vec3 vColor;
      void main() {
        vec3 n = normalize(vNormal);
        float d = noise2(vWorld.xz * 0.35) * 0.5 + noise2(vWorld.xz * 2.1) * 0.3 + noise2(vWorld.xz * 0.04) * 0.4;
        vec3 albedo = vColor * (0.78 + 0.32 * d);
        float rough = 0.95;
        // chão da cidade (praças, pátios, largos): lajes de granito, que se fundem ao longe
        float urban = 1.0 - smoothstep(0.02, 0.08, distance(vColor, vec3(${URBAN.join(', ')})));
        vec2 q = vWorld.xz / vec2(1.0, 0.6);
        q.x += floor(q.y) * 0.5;
        float fineU = 1.0 - smoothstep(0.2, 0.7, max(fwidth(q.x), fwidth(q.y)));
        vec2 fq = fract(q);
        vec2 aa = fwidth(q) * 1.5;
        float joint = max(1.0 - smoothstep(0.0, 0.04 + aa.x, min(fq.x, 1.0 - fq.x)), 1.0 - smoothstep(0.0, 0.04 + aa.y, min(fq.y, 1.0 - fq.y))) * fineU;
        vec3 slab = vColor * (0.93 + 0.1 * d) * (1.0 + (hash12(floor(q)) - 0.5) * 0.16 * fineU) * (1.0 - joint * 0.3);
        albedo = mix(albedo, slab, urban);
        rough = mix(rough, 0.7 + joint * 0.25, urban);
        // relva: mais variação de cor
        float grass = 1.0 - smoothstep(0.02, 0.12, distance(vColor, vec3(0.3, 0.42, 0.2)));
        albedo = mix(albedo, albedo * vec3(0.9 + 0.3 * noise2(vWorld.xz * 0.6), 1.0, 0.85), grass);
        // escarpas: granito à vista
        float rock = smoothstep(0.78, 0.6, n.y);
        albedo = mix(albedo, vec3(0.42, 0.4, 0.37) * (0.8 + 0.3 * d), rock);
        // abaixo da água: lodo escuro
        albedo = mix(albedo, vec3(0.16, 0.15, 0.12), smoothstep(0.3, -1.0, vWorld.y));
        gl_FragColor = fogged(lit(albedo * 0.9, n, rough, 0.0, 1.0, vec3(0.0), sunShadow(vWorld, n)));
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/* ------------------------------------------------------------------ ruas, passeios, carris */

export function roadMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: U,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      attribute vec4 nor;
      attribute vec4 attr;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec4 vAttr;
      void main() {
        vec3 p = position;
        vNormal = nor.xyz;
        vUv = uv;
        vAttr = attr;
        // puxa a via para a câmara ao longo do raio de visão (não muda o sítio no ecrã): o terreno, com outra
        // triangulação, não espreita por entre a faixa nas encostas
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        float len = length(mv.xyz);
        mv.xyz -= mv.xyz / max(len, 1e-3) * min(len * 0.5, 0.05 + 0.0025 * len);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec4 vAttr;
      float line(float x, float c, float w) {
        float aa = fwidth(x) * 1.2;
        return 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, abs(x - c));
      }
      void main() {
        vec3 n = normalize(vNormal);
        // os atributos são inteiros por vértice, mas chegam interpolados (7,9999…): arredonda antes de comparar
        vec4 at = floor(vAttr + 0.5);
        float cls = at.x, flags = at.y, lanes = max(1.0, at.z), width = max(1.0, at.w / 4.0);
        bool oneway = mod(flags, 2.0) >= 1.0;
        bool cobble = mod(floor(flags / 2.0), 2.0) >= 1.0;
        bool sidewalk = mod(floor(flags / 4.0), 2.0) >= 1.0;
        bool streetTram = mod(floor(flags / 32.0), 2.0) >= 1.0;
        bool curb = mod(floor(flags / 64.0), 2.0) >= 1.0;
        float across = vUv.x * width;        // metros a partir da borda esquerda
        float along = vUv.y;                 // metros ao longo da via
        float grain = noise2(vWorld.xz * 3.0) * 0.5 + noise2(vWorld.xz * 0.3) * 0.5;
        vec3 albedo;
        float rough = 0.9;
        vec2 bump = vec2(0.0);
        if (curb) {
          albedo = vec3(0.55, 0.54, 0.52) * (0.9 + 0.2 * grain);
          rough = 0.75;
        } else if (sidewalk || cls == ${ROAD.footway}.0 || cls == ${ROAD.pedestrian}.0) {
          // calçada portuguesa: cubos de calcário com ondas de basalto
          vec2 q = sidewalk ? vec2(vUv.x, along) : vec2(across, along);
          vec2 cube = floor(q * 9.0);
          // ao longe os cubos fundem-se (sem cintilar)
          float fine = 1.0 - smoothstep(0.2, 0.7, max(fwidth(q.x * 9.0), fwidth(q.y * 9.0)));
          vec2 fq = fract(q * 9.0);
          float joint = max(line(fq.x, 0.0, 0.18), line(fq.y, 0.0, 0.18)) * fine;
          float wave = sin(q.y * 0.9 + sin(q.x * 1.7) * 1.4);
          float waveAa = fwidth(wave) + 0.02;
          float dark = smoothstep(0.72 - waveAa, 0.72 + waveAa, wave) * (1.0 - smoothstep(0.95 - waveAa, 0.95 + waveAa, wave)) * (sidewalk ? 1.0 : 0.0);
          vec3 stone = mix(vec3(0.6, 0.585, 0.55), vec3(0.15, 0.15, 0.16), dark);
          albedo = stone * (0.97 + (hash12(cube) - 0.5) * 0.18 * fine) * (1.0 - joint * 0.35) * (0.94 + 0.06 * fine);
          rough = mix(0.55, 0.85, joint);
          bump = (fq - 0.5) * 0.5 * fine;
          if (cls == ${ROAD.pedestrian}.0 && !sidewalk) albedo = mix(vec3(0.58, 0.56, 0.52), albedo, 0.35) * (0.9 + 0.15 * hash12(floor(q * 1.5)));
        } else if (cls == ${ROAD.steps}.0) {
          albedo = vec3(0.56, 0.54, 0.5) * (1.0 - 0.45 * line(fract(along / 0.32), 0.0, 0.08));
          rough = 0.8;
        } else if (cls == ${ROAD.rail}.0 || (cls == ${ROAD.tram}.0 && !streetTram)) {
          // balastro, travessas e carris
          float mid = width * 0.5;
          float fineB = 1.0 - smoothstep(0.2, 0.7, fwidth(vWorld.x * 14.0));
          vec3 ballast = vec3(0.36, 0.33, 0.3) * (0.95 + (hash12(floor(vWorld.xz * 14.0)) - 0.5) * 0.4 * fineB);
          float sleeper = step(fract(along / 0.6), 0.4) * step(abs(across - mid), 1.3);
          albedo = mix(ballast, vec3(0.3, 0.24, 0.18), sleeper);
          float rails = max(line(across, mid - 0.72, 0.09), line(across, mid + 0.72, 0.09));
          albedo = mix(albedo, vec3(0.62, 0.6, 0.58), rails);
          rough = mix(0.95, 0.3, rails);
        } else if (cobble) {
          // paralelepípedos de granito em fiadas
          vec2 q = vec2(across / 0.18, along / 0.2);
          q.x += floor(q.y) * 0.5;
          vec2 id = floor(q);
          float fineC = 1.0 - smoothstep(0.2, 0.7, max(fwidth(q.x), fwidth(q.y)));
          vec2 fq = fract(q);
          float gap = max(line(fq.x, 0.0, 0.14), line(fq.y, 0.0, 0.14)) * fineC;
          albedo = vec3(0.46, 0.45, 0.43) * (0.95 + (hash12(id) - 0.5) * 0.35 * fineC) * (1.0 - gap * 0.55) * (0.9 + 0.1 * fineC);
          // granito polido pelos pneus: brilha um pouco
          rough = mix(0.5, 0.95, gap);
          bump = (fq - 0.5) * 0.9 * fineC;
        } else {
          // asfalto com as marcas
          albedo = vec3(0.2, 0.2, 0.21) * (0.85 + 0.3 * grain);
          rough = 0.82 + 0.1 * grain;
          if (cls <= ${ROAD.tertiary}.0 || lanes >= 2.0) {
            float paint = 0.0;
            float laneW = width / lanes;
            if (!oneway && lanes >= 2.0) paint = max(paint, line(across, width * 0.5, 0.12) * (cls <= ${ROAD.secondary}.0 ? 1.0 : step(fract(along / 9.0), 0.4)));
            for (int k = 1; k < 8; k++) {
              float x = float(k) * laneW;
              if (float(k) >= lanes) break;
              if (!oneway && abs(x - width * 0.5) < 0.2) continue;
              paint = max(paint, line(across, x, 0.12) * step(fract(along / 9.0), 0.4));
            }
            if (cls <= ${ROAD.primary}.0) paint = max(paint, max(line(across, 0.35, 0.15), line(across, width - 0.35, 0.15)));
            // a tinta gasta-se onde passam as rodas
            paint *= 0.75 + 0.25 * noise2(vec2(across * 3.0, along * 0.7));
            albedo = mix(albedo, vec3(0.86, 0.85, 0.8), paint * 0.9);
            rough = mix(rough, 0.55, paint);
          }
          // manchas de óleo no meio das faixas e remendos
          float stain = smoothstep(0.62, 0.66, noise2(vWorld.xz * 0.08));
          albedo *= 1.0 - stain * 0.18;
          if (streetTram || cls == ${ROAD.tram}.0) {
            float mid = width * 0.5;
            float rails = max(line(across, mid - 0.72, 0.07), line(across, mid + 0.72, 0.07));
            albedo = mix(albedo, vec3(0.55, 0.54, 0.52), rails);
            rough = mix(rough, 0.25, rails);
          }
        }
        // relevo dos cubos e pedras (normal perturbada, na direção da via)
        if (dot(bump, bump) > 0.0 && !curb) {
          vec3 t = normalize(dFdx(vWorld) * dFdy(vUv).y - dFdy(vWorld) * dFdx(vUv).y);
          vec3 b = normalize(cross(n, t));
          vec2 e = sign(bump) * pow(abs(bump) * 2.0, vec2(6.0)) * 0.35;
          n = normalize(n - t * e.x - b * e.y);
        }
        gl_FragColor = fogged(lit(albedo, n, rough, 0.0, 1.0, vec3(0.0), sunShadow(vWorld, normalize(vNormal))));
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/* ------------------------------------------------------------------ objetos com cor por vértice */

/**
 * Árvores, candeeiros, carros e o boneco: cor por vértice, com ou sem instâncias; `glow` acende à noite e
 * `surf` diz que superfície é (0 baço, 1 pintura de carro, 2 vidro, 3 metal cromado, 4 folhagem).
 */
export function propMaterial(opts: { sway?: boolean; dynamic?: boolean } = {}): THREE.ShaderMaterial {
  const defines: Record<string, number> = {};
  if (opts.sway) defines.SWAY = 1;
  if (opts.dynamic) defines.DYNAMIC = 1;
  return new THREE.ShaderMaterial({
    uniforms: U,
    defines,
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      uniform float time;
      attribute vec3 color;
      attribute float glow;
      attribute float surf;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying float vGlow;
      varying float vSurf;
      void main() {
        vec3 p = position;
        vColor = color;
        vGlow = glow;
        vSurf = surf;
        mat3 nm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          nm = nm * mat3(instanceMatrix);
          #ifdef USE_INSTANCING_COLOR
            // a cor da instância só pinta a carroçaria (os vértices brancos)
            if (color.r > 0.99 && color.g > 0.99 && color.b > 0.99) vColor = instanceColor;
          #endif
        #endif
        vNormal = normalize(nm * normal);
        #ifdef SWAY
          float h = max(0.0, position.y - 1.5);
          vec4 base = modelMatrix * vec4(p, 1.0);
          p.x += sin(time * 1.3 + base.x * 0.2 + base.z * 0.1) * 0.025 * h;
          p.z += cos(time * 1.1 + base.z * 0.2) * 0.02 * h;
        #endif
        ${VERT_TAIL}
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vNormal;
      varying vec3 vColor;
      varying float vGlow;
      varying float vSurf;
      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        float s = floor(vSurf + 0.5);
        float rough = 0.7, metal = 0.0;
        vec3 albedo = vColor;
        if (s == 1.0) rough = 0.22;
        else if (s == 2.0) rough = 0.04;
        else if (s == 3.0) { rough = 0.25; metal = 1.0; }
        else if (s == 4.0) {
          // folhagem: variação de folha a folha e a luz que atravessa
          albedo *= 0.75 + 0.5 * noise2(vWorld.xz * 2.7 + vWorld.y * 1.9);
          rough = 0.75;
        }
        float sh = sunShadow(vWorld, n);
        vec4 c = lit(albedo, n, rough, metal, 1.0, vec3(0.0), sh);
        if (s == 4.0) c.rgb += albedo * sunRadiance * sh * 0.12 * max(dot(-n, sunDir) + 0.4, 0.0);
        // tinta de carro: verniz por cima (segundo lóbulo)
        if (s == 1.0) {
          vec3 V = normalize(cameraPosition - vWorld);
          float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0);
          c.rgb += envSpec(reflect(-V, n), 0.02) * F * 0.8;
        }
        c.rgb += vColor * vGlow * night * 6.0;
        #ifdef DYNAMIC
          c.a += 2.0;
        #endif
        gl_FragColor = fogged(c);
      }`
  });
}

/* ------------------------------------------------------------------ água */

export function waterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      void main() {
        vec3 p = position;
        ${VERT_TAIL}
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      vec2 wave(vec2 p, vec2 dir, float freq, float speed, float amp) {
        float ph = dot(p, dir) * freq + time * speed;
        return dir * cos(ph) * freq * amp;
      }
      void main() {
        vec2 p = vWorld.xz;
        float dist = length(vWorld - cameraPosition);
        // as ondas pequenas somem ao longe (senão cintilam)
        float fine = 1.0 - smoothstep(60.0, 400.0, dist);
        vec2 g = wave(p, normalize(vec2(1.0, 0.3)), 0.21, 1.3, 0.25)
               + wave(p, normalize(vec2(-0.4, 1.0)), 0.37, 1.9, 0.14)
               + (wave(p, normalize(vec2(0.7, -0.8)), 0.93, 2.7, 0.05)
               + wave(p, normalize(vec2(-1.0, -0.2)), 2.1, 3.6, 0.02)
               + wave(p, normalize(vec2(0.3, 1.0)), 4.7, 5.1, 0.008)) * fine;
        g += (vec2(noise2(p * 0.8 + time * 0.3), noise2(p * 0.8 - time * 0.27)) - 0.5) * 0.12 * fine;
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(cameraPosition - vWorld);
        float NoV = clamp(dot(n, V), 0.0, 1.0);
        float F = 0.02 + 0.98 * pow(1.0 - NoV, 5.0);
        vec3 R = reflect(-V, n);
        R.y = abs(R.y);
        vec3 refl = envSpec(R, 0.06);
        // o Douro: verde-escuro, com a luz do céu a entrar
        vec3 deep = vec3(0.012, 0.035, 0.032) * (texture(irrMap, vec3(0.0, 1.0, 0.0)).rgb * 2.0 + sunRadiance * max(sunDir.y, 0.0) * 0.05);
        vec3 c = mix(deep, refl, F);
        float sh = sunShadow(vWorld, vec3(0.0, 1.0, 0.0));
        vec3 H = normalize(V + sunDir);
        float a2 = 0.004;
        float d = pow(max(dot(n, H), 0.0), 2.0) * (a2 - 1.0) + 1.0;
        c += sunRadiance * sh * F * min(a2 / (PI * d * d), 300.0) * 0.25;
        gl_FragColor = fogged(vec4(c, 0.0));
      }`
  });
}

/* ------------------------------------------------------------------ céu */

/** O céu físico (dispersão de Rayleigh e Mie), as nuvens e o sol; partilhado com o ambiente em cubo. */
export const SKY = /* glsl */ `
#define PI 3.14159265
uniform vec3 sunDir;
uniform vec3 lightDir;
uniform float sunPower;
uniform float moonPower;
uniform float cloudCover;
uniform float time;
uniform vec3 camPos;

const float R_E = 6360e3, R_A = 6420e3;
const vec3 BETA_R = vec3(5.8e-6, 13.5e-6, 33.1e-6);
const float BETA_M = 12e-6;
const vec3 BETA_O = vec3(0.65e-6, 1.881e-6, 0.085e-6) * 1.6;
const float H_R = 7994.0, H_M = 1200.0;

vec2 raySphere(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd), c = dot(ro, ro) - r * r, d = b * b - c;
  if (d < 0.0) return vec2(1e9, -1e9);
  d = sqrt(d);
  return vec2(-b - d, -b + d);
}
vec3 scatter(vec3 rd, vec3 L, float power) {
  if (power <= 0.0) return vec3(0.0);
  vec3 ro = vec3(0.0, R_E + 80.0, 0.0);
  float tmax = raySphere(ro, rd, R_A).y;
  vec2 tg = raySphere(ro, rd, R_E);
  if (tg.x > 0.0) tmax = tg.x;
  const int N = 14, M = 5;
  float seg = tmax / float(N);
  float odR = 0.0, odM = 0.0;
  vec3 sumR = vec3(0.0), sumM = vec3(0.0);
  float mu = dot(rd, L);
  float phR = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
  float g = 0.76;
  float phM = 3.0 / (8.0 * PI) * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  for (int i = 0; i < N; i++) {
    vec3 p = ro + rd * (seg * (float(i) + 0.5));
    float h = length(p) - R_E;
    float hr = exp(-h / H_R) * seg, hm = exp(-h / H_M) * seg;
    odR += hr;
    odM += hm;
    float segL = raySphere(p, L, R_A).y / float(M);
    float odRL = 0.0, odML = 0.0;
    bool ok = true;
    for (int j = 0; j < M; j++) {
      vec3 q = p + L * (segL * (float(j) + 0.5));
      float hl = length(q) - R_E;
      if (hl < 0.0) { ok = false; break; }
      odRL += exp(-hl / H_R) * segL;
      odML += exp(-hl / H_M) * segL;
    }
    if (ok) {
      vec3 att = exp(-((BETA_R + BETA_O) * (odR + odRL) + BETA_M * 1.1 * (odM + odML)));
      sumR += att * hr;
      sumM += att * hm;
    }
  }
  return power * (sumR * BETA_R * phR + sumM * BETA_M * phM);
}

float h13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = h13(vec3(i, 1.7)), b = h13(vec3(i + vec2(1, 0), 1.7)), c = h13(vec3(i + vec2(0, 1), 1.7)), d = h13(vec3(i + vec2(1, 1), 1.7));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1;
    a *= 0.5;
  }
  return s;
}
float cloudAt(vec2 p) {
  vec2 q = p * 0.00028 + vec2(time * 0.0016, time * 0.0007);
  float n = fbm(q) + 0.35 * fbm(q * 3.1 - time * 0.002) - 0.18;
  return smoothstep(1.0 - cloudCover, 1.0 - cloudCover + 0.32, n);
}

/** O céu numa direção: atmosfera, nuvens, sol e estrelas; o chão abaixo do horizonte é a luz que ele devolve. */
vec3 skyColor(vec3 rd, bool disk) {
  vec3 dir = rd;
  dir.y = max(dir.y, 0.015);
  dir = normalize(dir + vec3(0.0, 0.0001, 0.0));
  vec3 moonDir = normalize(vec3(-sunDir.x, abs(sunDir.y) + 0.35, -sunDir.z));
  vec3 c = scatter(dir, sunDir, sunPower) + scatter(dir, moonDir, moonPower);
  // dispersão múltipla (aproximada): perto do horizonte o céu fica mais claro e menos saturado
  float hz = exp(-dir.y * 7.0);
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 zen = scatter(vec3(0.0, 1.0, 0.0), sunDir, sunPower);
  c = mix(c, vec3(lum) * vec3(0.92, 0.97, 1.06) * 1.25 + zen * 0.35, hz * 0.7 * smoothstep(-0.05, 0.15, sunDir.y));
  // poluição luminosa da cidade, no horizonte
  c += vec3(1.0, 0.55, 0.25) * 0.012 * moonPower / max(moonPower, 1e-6) * step(sunPower, 0.5) * exp(-dir.y * 9.0);
  float sunUp = smoothstep(-0.03, 0.02, sunDir.y);
  if (disk) {
    float mu = dot(rd, sunDir);
    c += vec3(1.0, 0.95, 0.85) * smoothstep(0.99995, 0.99999, mu) * 600.0 * sunUp * sunPower / 20.0;
    float mm = dot(rd, moonDir);
    c += vec3(0.9, 0.92, 1.0) * smoothstep(0.99985, 0.99992, mm) * 3.0 * (1.0 - sunUp);
    // estrelas
    vec3 q = floor(rd * 420.0);
    float star = step(0.9968, h13(q)) * (1.0 - sunUp) * smoothstep(0.05, 0.3, rd.y) * (0.5 + 0.5 * sin(time * 2.0 + h13(q + 1.0) * 30.0));
    c += vec3(star) * 0.08;
  }
  // nuvens: uma camada a 1500 m, iluminada pelo sol (com sombra própria) e pelo céu
  if (rd.y > 0.0 && cloudCover > 0.01) {
    float t = (1500.0 - camPos.y) / max(rd.y, 0.02);
    vec2 p = camPos.xz + rd.xz * t;
    float d = cloudAt(p);
    if (d > 0.0) {
      vec3 L = sunDir.y > -0.05 ? sunDir : moonDir;
      float toward = cloudAt(p + L.xz / max(L.y, 0.12) * 160.0) + cloudAt(p + L.xz / max(L.y, 0.12) * 380.0) * 0.6;
      float mu = dot(rd, L);
      float g = 0.55;
      float hg = (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
      vec3 sunL = scatter(normalize(L + vec3(0.0, 0.02, 0.0)), L, sunDir.y > -0.05 ? sunPower : moonPower) * 6.0 + vec3(0.0);
      vec3 sunT = sunDir.y > -0.05 ? vec3(1.0, 0.97, 0.92) * sunPower * 0.05 * smoothstep(-0.05, 0.25, L.y) + vec3(1.0, 0.45, 0.2) * sunPower * 0.05 * (1.0 - smoothstep(-0.02, 0.25, L.y)) * step(-0.05, L.y) : vec3(0.6, 0.7, 1.0) * moonPower * 0.02;
      vec3 amb = scatter(vec3(0.0, 1.0, 0.0), sunDir, sunPower) * 1.6 + scatter(vec3(0.0, 1.0, 0.0), moonDir, moonPower) * 1.6;
      vec3 cc = sunT * (exp(-toward * 2.2) * (0.6 + hg * 6.0) + 0.08) + amb * (1.0 - d * 0.4) + sunL * 0.0;
      float a = d * smoothstep(0.0, 0.12, rd.y);
      // as nuvens ao longe ficam com a cor do ar
      float far = 1.0 - exp(-t * 0.00006);
      cc = mix(cc, c, far);
      c = mix(c, cc, a);
    }
  }
  if (rd.y < 0.0) {
    // abaixo do horizonte: o chão (a luz do sol e do céu devolvida)
    if (!disk) {
      vec3 ground = vec3(0.24, 0.22, 0.19) * (sunPower * 0.8 * max(sunDir.y, 0.0) / PI * vec3(1.0, 0.95, 0.88) + scatter(vec3(0.0, 1.0, 0.0), sunDir, sunPower) * 2.0) + vec3(0.02, 0.018, 0.016) * moonPower;
      c = mix(c, ground, smoothstep(0.0, -0.08, rd.y));
    }
  }
  return c;
}
`;

export function skyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      sunDir: shared.sunDir,
      lightDir: shared.sunDir,
      sunPower: { value: 20 },
      moonPower: { value: 0 },
      cloudCover: { value: 0.45 },
      time: shared.time,
      camPos: { value: new THREE.Vector3() }
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      ${SKY}
      varying vec3 vDir;
      void main() {
        gl_FragColor = vec4(skyColor(normalize(vDir), true), 0.0);
      }`
  });
}
