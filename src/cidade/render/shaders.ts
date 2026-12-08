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
import { ATLAS_COLS, ATLAS_ROWS, CELL, BAY, FLOOR, ESTACAO_BAY, ESTACAO_FLOOR } from '../data/atlas.ts';
import { ROAD } from '../data/format.ts';
import { TEX_DEFINES } from './textures.ts';

/** Cor do chão urbano no terreno (o shader reconhece-a e desenha as lajes). */
export const URBAN = [0.47, 0.46, 0.44];
/** A cor de vértice dos quintais e lotes (GROUND.yard): o shader do terreno faz o mosaico. */
export const YARD = [0.62, 0.38, 0.52];

export const shared = {
  /** A cor da relva e da mata da cidade (multiplica a foto: o Rio é mais verde que o Porto). */
  grassTint: { value: new THREE.Vector3(1, 1, 1) },
  /** A cor da água funda (o Douro verde-escuro; o mar do Rio azul-esverdeado). */
  waterTint: { value: new THREE.Vector3(0.012, 0.035, 0.032) },
  /** 1: areia clara até à água (praias de mar); 0: a areia baixa é pedra e lodo (o Douro). */
  seaBeaches: { value: 0 },
  /** A oeste deste x (m) a areia também é de praia de mar (o Porto: as praias do Atlântico, não as margens do Douro). */
  seaBeachX: { value: -1e9 },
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
  /** Os passeios: 0 calçada portuguesa branca (o Rio), 1 granito (o Porto: cubos cinzentos, lajes e alguma calçada
   * branca, por zona de 160 m). */
  walkStyle: { value: 0 },
  /** A água rasa junto às praias (render/shallow.ts): a máscara e o retângulo do mundo que ela cobre (x0, z0, lx, lz). */
  shallowTex: { value: null as THREE.Texture | null },
  shallowRect: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** A cor da água rasa sobre a areia (o turquesa do Rio, o verde-acinzentado do Atlântico do Porto). */
  shallowTint: { value: new THREE.Vector3(0.08, 0.3, 0.28) },
  /** A linha do meio das ciclovias: 0 branca (Porto), 1 amarela (Rio). */
  cycleYellow: { value: 0 },
  /** Onde a calçada tem as ondas de basalto (x, z do centro e raio, em m; raio 0 = nenhuma): Copacabana, Ipanema. */
  waveZones: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  /** O tempo (play/weather.ts): o chão molhado (0-1), a chuva a cair (0-1) e o céu encoberto (0-1). */
  wet: { value: 0 },
  rain: { value: 0 },
  overcast: { value: 0 },
  fogFalloff: { value: 1 / 260 },
  /** Onde o mundo carregado acaba: a partir daqui o ar fecha tudo (m). */
  worldFade: { value: new THREE.Vector2(900, 1200) },
  night: { value: 0 },
  time: { value: 0 },
  frame: { value: 0 },
  atlas: { value: null as THREE.Texture | null },
  texC: { value: null as THREE.Texture | null },
  /** Os candeeiros mais perto (x, y, z, intensidade) e quantos são. */
  lampPos: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) },
  /** A luz de todos os candeeiros perto no chão (render/lampmap.ts) e o retângulo dela (x0, z0, lado; w = máximo). */
  lampMap: { value: null as THREE.Texture | null },
  lampMapRect: { value: new THREE.Vector4(0, 0, 0, 8) },
  lampCount: { value: 0 },
  /** Os faróis do carro: posição dos dois, direção e intensidade (0 = desligados). */
  headPos: { value: [new THREE.Vector3(), new THREE.Vector3()] },
  headDir: { value: new THREE.Vector3(0, 0, -1) },
  headOn: { value: 0 },
  /** Interior aberto: a fachada abre-se numa caixa (centro x, chão, z; normal; meia largura, espessura, altura). */
  cutCenter: { value: new THREE.Vector3() },
  cutAxis: { value: new THREE.Vector2(0, 1) },
  cutSize: { value: new THREE.Vector3() },
  cutMode: { value: 0 },
  /** A sala do interior aberto (centro x, chão, z; normal para fora; meia largura, fundo, altura). */
  roomCenter: { value: new THREE.Vector3() },
  roomAxis: { value: new THREE.Vector2(0, 1) },
  roomSize: { value: new THREE.Vector3() },
  roomOn: { value: 0 },
  /** O shopping com modelo próprio (world/mall.ts): a máscara do contorno (vista de cima), o retângulo que ela cobre
   * (x0, z0, largura, fundo) e as cotas (térreo, topo); o terreno não se desenha lá dentro (a encosta de leste subia
   * por dentro do prédio). */
  mallMask: { value: null as THREE.Texture | null },
  mallRect: { value: new THREE.Vector4() },
  mallY: { value: new THREE.Vector2() },
  texN: { value: null as THREE.Texture | null }
};

const U = shared as unknown as Record<string, THREE.IUniform>;

/** O céu que se vê, a partir da atmosfera do cubo do ambiente: mais claro e um pouco mais pálido, como nas fotos de
 * dia. O mesmo para o céu desenhado e para a cor do ar ao longe (névoa, bordas do mapa), senão o horizonte faz uma
 * faixa. Precisa do uniforme sunDir. */
const SKY_SEEN = /* glsl */ `
/* o ganho: 1,9 de dia (o céu das fotos é mais claro que a cidade ao sol), 1,35 de noite */
float skyGain() { return mix(1.35, 1.9, smoothstep(-0.05, 0.15, sunDir.y)); }
vec3 skySeen(vec3 c) {
  float lv = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float g = skyGain();
  return mix(c * g, vec3(lv) * vec3(0.9, 0.97, 1.1) * g * 1.185, 0.12 * smoothstep(0.0, 0.3, sunDir.y));
}
`;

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
uniform vec3 grassTint;
uniform vec3 waterTint;
uniform sampler2D shallowTex;
uniform vec4 shallowRect;
uniform vec3 shallowTint;
uniform float seaBeaches;
uniform float seaBeachX;
uniform float time;
uniform float frame;
uniform vec4 lampPos[24];
uniform sampler2D lampMap;
uniform vec4 lampMapRect;
uniform float lampCount;
uniform vec3 headPos[2];
uniform vec3 headDir;
uniform float headOn;
uniform vec3 cutCenter;
uniform vec2 cutAxis;
uniform vec3 cutSize;
uniform float cutMode;
uniform vec3 roomCenter;
uniform vec2 roomAxis;
uniform vec3 roomSize;
uniform float roomOn;
uniform sampler2D mallMask;
uniform vec4 mallRect;
uniform vec2 mallY;
uniform float wet;
uniform float rain;
/* 1 dentro da sala do interior aberto (acima do soalho) */
float inRoom(vec3 w) {
  if (roomOn < 0.5) return 0.0;
  vec2 d = w.xz - roomCenter.xz;
  float lx = dot(d, vec2(roomAxis.y, -roomAxis.x)), lz = dot(d, roomAxis), ly = w.y - roomCenter.y;
  return step(abs(lx), roomSize.x + 0.2) * step(lz, 0.05) * step(-roomSize.y - 0.2, lz) * step(-0.25, ly) * step(ly, roomSize.z);
}
/* 1 dentro do contorno do shopping (entre o térreo e o topo) */
float inMall(vec3 w) {
  if (mallRect.z <= 0.0) return 0.0;
  vec2 uv = (w.xz - mallRect.xy) / mallRect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 || w.y < mallY.x - 3.0 || w.y > mallY.y) return 0.0;
  return step(0.5, texture(mallMask, uv).r);
}
/* 1 dentro da caixa do interior aberto (a fachada não se desenha aí: porta da loja ou arcos da estação) */
float inCut(vec3 w) {
  if (cutMode < 0.5) return 0.0;
  vec2 d = w.xz - cutCenter.xz;
  float lx = dot(d, vec2(cutAxis.y, -cutAxis.x)), lz = dot(d, cutAxis), ly = w.y - cutCenter.y;
  return step(abs(lx), cutSize.x) * step(abs(lz), cutSize.y) * step(-0.4, ly) * step(ly, cutSize.z);
}
varying vec3 vWorld;
varying float vDepth;
/* quanto do reflexo desta superfície é o do ambiente (o SSR troca-o pela cidade) e se é o rio */
float gSSR = 0.0;
bool gWater = false;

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
  if (ci > 0) {
    // cascatas de longe: só o filtro bilinear (4 leituras)
    float a = shadowTap(base, z), b = shadowTap(base + vec2(shadowTexel, 0.0), z);
    float c = shadowTap(base + vec2(0.0, shadowTexel), z), d = shadowTap(base + vec2(shadowTexel), z);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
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

/** A chuva no chão: o que está molhado escurece (a água enche os poros) e fica liso; no chão plano, onde o ruído
 * deixa a água juntar, poças de espelho com os anéis das gotas enquanto chove. O SSR reflete o que ficar liso.
 * Lá dentro (DRY, INDOOR ou a sala aberta) fica seco. */
void wetten(inout vec3 albedo, inout vec3 n, inout float rough, float metal) {
  #if !defined(DRY) && !defined(INDOOR)
  if (wet <= 0.0 || gWater) return;
  float w = wet * (1.0 - inRoom(vWorld));
  if (w <= 0.0) return;
  float up = smoothstep(0.5, 0.95, n.y);
  // as paredes molham-se menos (e só a escorrer); o chão todo
  float k = w * mix(0.35, 1.0, up);
  albedo *= mix(1.0, 0.58, k * (1.0 - metal));
  rough = mix(rough, min(rough, 0.28), k);
  float pm = noise2(vWorld.xz * 0.31) * 0.6 + noise2(vWorld.xz * 1.37 + 7.1) * 0.4;
  float pud = smoothstep(0.985, 0.995, n.y) * smoothstep(0.57, 0.63, pm) * smoothstep(0.35, 0.9, w);
  if (pud <= 0.0) return;
  albedo *= mix(1.0, 0.6, pud);
  rough = mix(rough, 0.015, pud);
  vec3 nw = vec3(0.0, 1.0, 0.0);
  if (rain > 0.0) {
    // os anéis das gotas: uma gota por célula de 30 cm, a cada ~1,1 s, num sítio sorteado
    vec2 q = vWorld.xz * 3.3;
    vec2 cell = floor(q);
    float h = hash12(cell);
    float t = fract(time * 0.9 + h);
    vec2 c = vec2(hash12(cell + 7.3), hash12(cell + 3.1)) * 0.6 + 0.2;
    vec2 d = fract(q) - c;
    float r = length(d);
    float ring = (1.0 - t) * exp(-pow((r - t * 0.45) * 22.0, 2.0)) * step(h, rain);
    nw = normalize(vec3(d.x / max(r, 1e-3) * ring * 0.6, 1.0, d.y / max(r, 1e-3) * ring * 0.6));
  }
  n = normalize(mix(n, nw, pud));
  #endif
}

/** A luz toda de uma superfície: devolve a cor (HDR) e, no alfa, quanto dela é ambiente. */
vec4 lit(vec3 albedo, vec3 n, float rough, float metal, float occ, vec3 emissive, float shadow) {
  wetten(albedo, n, rough, metal);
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
  // a luz de todos os candeeiros perto no chão (o mapa de render/lampmap.ts), sem acender os telhados: a altura dos
  // candeeiros vem módulo 64 m no canal verde
  if (lampMapRect.z > 0.0 && night > 0.02) {
    vec2 luv = (vWorld.xz - lampMapRect.xy) / lampMapRect.z;
    if (luv.x > 0.0 && luv.y > 0.0 && luv.x < 1.0 && luv.y < 1.0) {
      vec2 lm = texture(lampMap, luv).rg;
      float E = lm.r * lm.r * lampMapRect.w;
      float ly = lm.g * 64.0;
      float base = ly + 64.0 * floor((vWorld.y - ly) / 64.0 + 0.5);
      float fadeUp = 1.0 - smoothstep(3.0, 9.0, vWorld.y - base);
      direct += diff / PI * vec3(1.0, 0.74, 0.45) * E * night * fadeUp * (0.25 + 0.75 * max(n.y, 0.0));
    }
  }
  // à noite: os candeeiros (luz de sódio quente) e os faróis do carro
  if (lampCount > 0.5 || headOn > 0.0) {
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 24; i++) {
      if (float(i) >= lampCount) break;
      vec3 Lv = lampPos[i].xyz - vWorld;
      float d2 = dot(Lv, Lv);
      if (d2 > 1024.0) continue;
      vec3 Lp = Lv * inversesqrt(d2);
      float nl = dot(n, Lp);
      if (nl <= 0.0) continue;
      float win = 1.0 - d2 / 1024.0;
      float att = win * win / (d2 + 0.6);
      vec3 Hp = normalize(V + Lp);
      float nh = max(dot(n, Hp), 0.0);
      float dp = nh * nh * (a2 - 1.0) + 1.0;
      // (com o mapa da luz dos candeeiros ligado, o difuso nas superfícies viradas para cima vem dele; aqui fica o das
      // paredes e o brilho)
      float up = lampMapRect.z > 0.0 ? max(n.y, 0.0) : 0.0;
      acc += (diff / PI * (1.0 - up) + min(a2 / (PI * dp * dp), 200.0) * 0.25 * f0) * nl * att * lampPos[i].w;
    }
    direct += acc * vec3(1.0, 0.74, 0.45);
    if (headOn > 0.0) {
      for (int k = 0; k < 2; k++) {
        vec3 Lv = headPos[k] - vWorld;
        float d2 = dot(Lv, Lv);
        vec3 Lp = Lv * inversesqrt(max(d2, 1e-4));
        float cone = smoothstep(0.82, 0.95, dot(-Lp, headDir));
        float nl = max(dot(n, Lp), 0.0);
        float win = clamp(1.0 - d2 / 4900.0, 0.0, 1.0);
        direct += diff / PI * vec3(0.95, 0.97, 1.0) * headOn * cone * nl * win / (d2 + 1.0);
      }
    }
  }
  // a luz do céu na sombra: o mesmo ganho do céu que se vê (skySeen) de dia, menos de noite. Sem ele as sombras
  // fechavam quase em preto (vistas de cima, o percentil 5 da Rocinha era 15 em 255; no ortofoto, 61)
  vec3 ambD = diff * texture(irrMap, n).rgb * occ * mix(1.15, 1.6, smoothstep(-0.05, 0.15, sunDir.y));
  vec3 R = reflect(-V, n);
  float specOcc = clamp(pow(NoV + occ, exp2(-16.0 * rough - 1.0)) - 1.0 + occ, 0.0, 1.0);
  // reflexos que apontam para baixo veem a rua, não o céu
  specOcc *= mix(0.35, 1.0, smoothstep(-0.15, 0.1, R.y));
  vec3 brdf = envBRDFApprox(f0, rough, NoV) * specOcc;
  vec3 ambS = envSpec(R, rough) * brdf;
  if (rough < 0.4) gSSR = max(gSSR, dot(brdf, vec3(0.333)) * (1.0 - rough / 0.4));
  vec3 c = direct + ambD + ambS + emissive;
  float total = dot(c, vec3(0.3, 0.6, 0.1));
  return vec4(c, clamp(dot(ambD + ambS * 0.5, vec3(0.3, 0.6, 0.1)) / max(total, 1e-5), 0.0, 1.0));
}

${SKY_SEEN}
/** A cor do ar ao longe numa direção (v.y = quanto sobe o olhar): o ambiente logo acima do horizonte, com o mesmo
 * clarear do céu visível (skyColor com disk). Sem isto a névoa e as bordas do mapa ficavam mais escuras que o céu
 * logo acima e faziam uma faixa cinzenta no horizonte. */
vec3 hazeColor(vec3 v, float lift) {
  return skySeen(textureLod(envMap, normalize(vec3(v.x, lift, v.z)), 1.0).rgb);
}

/** Perspetiva aérea: nevoeiro que rareia com a altura, da cor do céu naquela direção. */
vec4 fogged(vec4 c) {
  vec3 d = vWorld - cameraPosition;
  float dist = length(d);
  vec3 v = d / max(dist, 1e-3);
  float k = fogFalloff;
  float dy = d.y * k;
  float shape = abs(dy) > 1e-3 ? (1.0 - exp(-dy)) / dy : 1.0;
  // com chuva o ar fecha-se (a cortina de água ao longe)
  float od = fogDensity * (1.0 + rain * 6.0) * exp(-k * max(cameraPosition.y, 0.0)) * dist * shape;
  float T = exp(-od) * (1.0 - smoothstep(worldFade.x, worldFade.y, dist));
  vec3 ins = hazeColor(v, max(v.y, 0.0) * 0.6 + 0.04);
  // o ar contra o sol: neblina quente (dispersão para a frente)
  ins += sunRadiance * (pow(max(dot(v, sunDir), 0.0), 6.0) * 0.035 + 0.004) * smoothstep(-0.05, 0.1, sunDir.y);
  // o alfa leva: a fração de luz ambiente (0-1), +2 se é um objeto que se mexe, +4 × o nível de reflexo (0-14; 15 = rio)
  float dyn = step(1.5, c.a);
  float amb = clamp(c.a - 2.0 * dyn, 0.0, 1.0);
  float lvl = gWater ? 15.0 : floor(clamp(gSSR * T, 0.0, 1.0) * 14.0 + 0.5);
  return vec4(c.rgb * T + ins * (1.0 - T), amb * T * 0.98 + 2.0 * dyn + 4.0 * lvl);
}
`;

/** As texturas fotográficas: leitura simples, leitura sem repetição visível e o referencial da normal. */
export const PHOTO = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray texC;
uniform sampler2DArray texN;
${TEX_DEFINES}
/* com desvio de mipmap (os padrões finos ficam estáveis a meia distância) */
vec4 photoB(float layer, vec2 uv, float bias, out vec3 nts) {
  vec4 c = texture(texC, vec3(uv, layer), bias);
  vec4 d = texture(texN, vec3(uv, layer), bias);
  nts = vec3(d.rg * 2.0 - 1.0, 0.0);
  nts.z = sqrt(max(1.0 - dot(nts.xy, nts.xy), 0.0));
  return vec4(pow(c.rgb, vec3(2.2)), d.b);
}
vec4 photo(float layer, vec2 uv, out vec3 nts) {
  vec4 c = texture(texC, vec3(uv, layer));
  vec4 d = texture(texN, vec3(uv, layer));
  nts = vec3(d.rg * 2.0 - 1.0, 0.0);
  nts.z = sqrt(max(1.0 - dot(nts.xy, nts.xy), 0.0));
  return vec4(pow(c.rgb, vec3(2.2)), d.b);
}
/* duas leituras com deslocamentos que mudam por manchas de ruído, misturadas: a textura não se repete */
vec4 photoNT(float layer, vec2 uv, out vec3 nts) {
  float k = noise2(uv * 0.23);
  float l = k * 6.0, i = floor(l), f = fract(l);
  vec2 oa = sin(vec2(3.0, 7.0) * i) * 37.0, ob = sin(vec2(3.0, 7.0) * (i + 1.0)) * 37.0;
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  vec4 ca = textureGrad(texC, vec3(uv + oa, layer), dx, dy), cb = textureGrad(texC, vec3(uv + ob, layer), dx, dy);
  vec4 da = textureGrad(texN, vec3(uv + oa, layer), dx, dy), db = textureGrad(texN, vec3(uv + ob, layer), dx, dy);
  float b = smoothstep(0.2, 0.8, f - 0.1 * dot(ca.rgb - cb.rgb, vec3(1.0)));
  vec4 c = mix(ca, cb, b), d = mix(da, db, b);
  nts = vec3(d.rg * 2.0 - 1.0, 0.0);
  nts.z = sqrt(max(1.0 - dot(nts.xy, nts.xy), 0.0));
  return vec4(pow(c.rgb, vec3(2.2)), d.b);
}
mat3 cotangentFrame(vec3 N, vec3 p, vec2 uv) {
  vec3 dp1 = dFdx(p), dp2 = dFdy(p);
  vec2 duv1 = dFdx(uv), duv2 = dFdy(uv);
  vec3 dp2perp = cross(dp2, N), dp1perp = cross(N, dp1);
  vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
  float invmax = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  return mat3(T * invmax, B * invmax, N);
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

/**
 * As fachadas são construídas no shader, vão a vão: parede (reboco, azulejo ou cantaria, das texturas
 * fotográficas), molduras e peitoris de granito, faixa entre andares, a janela recuada na espessura da
 * parede (o raio de visão entra no vão: vê-se o ombral, a padieira, o caixilho de madeira e, atrás do
 * vidro, o quarto), as grades das varandas, portadas, portas e montras no rés-do-chão. O sol também entra
 * no vão (o ombral faz sombra no vidro).
 */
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
      varying float vCode;
      void main() {
        vec3 p = position;
        vNormal = nor.xyz;
        vCode = nor.w;
        vUv = uv;
        vAttr = attr;
        ${VERT_TAIL}
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${PHOTO}
      uniform sampler2D atlas;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec4 vAttr;
      varying float vCode;
      #define BAYW ${BAY.toFixed(2)}
      #define FLH ${FLOOR.toFixed(2)}
      #define EST_SX ${(ESTACAO_BAY / BAY).toFixed(4)}
      #define EST_SY ${(ESTACAO_FLOOR / FLOOR).toFixed(4)}

      float bh; // o "carácter" do prédio (o mesmo em todas as paredes)
      /* o código da fachada (gen/facade.ts, facadeCode): largura das janelas e das portas, cor dos caixilhos,
         portadas; nos prédios de pastilha, o padrão das varandas */
      float fcode;
      /* o rés-do-chão comercial (bit baixo do verde): todas as montras da rua */
      bool shopsAll;

      bool inRect(vec2 p, vec2 lo, vec2 hi) { return all(greaterThanEqual(p, lo)) && all(lessThanEqual(p, hi)); }
      float rectDist(vec2 p, vec2 lo, vec2 hi) { vec2 d = max(lo - p, p - hi); return max(d.x, d.y); }

      /* o vão de cada andar: lo/hi em metros dentro do vão (x 0..BAYW, y 0..FLH), profundidade e tipo
         (0 janela de peitoril, 1 porta-janela com grade, 2 porta, 3 montra, 4 sem abertura) */
      // o mosaico de pastilhas coloridas (CELL.mosaico, a Escadaria Selarón): pastilhas de 14 cm, a maior parte na cor
// dominante e as outras em amarelo, verde, azul e branco, com o rejunte claro; ao longe fundem-se na cor média
vec3 mosaic(vec2 q, vec3 main, float px, float seed, out float rough) {
  vec2 g = q / 0.14;
  vec2 id = floor(g), f = fract(g);
  float h = hash12(id + seed);
  vec3 c = h < 0.62 ? main : (h < 0.72 ? vec3(0.86, 0.68, 0.1) : (h < 0.82 ? vec3(0.08, 0.5, 0.22) : (h < 0.91 ? vec3(0.08, 0.25, 0.62) : vec3(0.88, 0.87, 0.84))));
  c *= 0.85 + 0.3 * hash12(id * 1.7 + seed);
  float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float grout = 1.0 - smoothstep(0.04, 0.1, edge);
  float far = smoothstep(0.02, 0.07, px);
  vec3 avg = main * 0.62 + vec3(0.86, 0.68, 0.1) * 0.1 + vec3(0.08, 0.5, 0.22) * 0.1 + vec3(0.08, 0.25, 0.62) * 0.09 + vec3(0.88, 0.87, 0.84) * 0.09;
  vec3 col = mix(mix(c, vec3(0.74, 0.73, 0.7), grout), avg * 0.95, far);
  rough = mix(mix(0.22, 0.85, grout), 0.5, far);
  return pow(col, vec3(2.2));
}
void opening(float style, float fl, float bay, out vec2 lo, out vec2 hi, out float depth, out float kind) {
        float rb = hash12(vec2(bay * 1.37, 3.7) + bh * 13.0);
        depth = mix(0.24, 0.36, fract(bh * 3.1));
        kind = 0.0;
        if (style == ${CELL.estacao}.0) {
          // São Bento: arcadas no rés-do-chão, janelões em cima (em unidades do vão, antes da escala)
          depth = 0.5;
          if (fl < 1.0) { lo = vec2(0.62, 0.0); hi = vec2(BAYW - 0.62, 2.75); kind = 5.0; }
          else { lo = vec2(0.86, 0.45); hi = vec2(BAYW - 0.86, 2.45); kind = 0.0; }
          return;
        }
        if (style == ${CELL.vidro}.0) {
          lo = vec2(0.06, 0.12); hi = vec2(BAYW - 0.06, FLH - 0.55); depth = 0.05;
          if (fl < 1.0) { lo = vec2(0.1, 0.0); hi = vec2(BAYW - 0.1, 3.0); kind = 3.0; }
          return;
        }
        if (style == ${CELL.moderno}.0) {
          lo = vec2(0.0, 0.95); hi = vec2(BAYW, 2.55); depth = 0.14;
          if (fl < 1.0) { lo = vec2(0.25, 0.0); hi = vec2(BAYW - 0.25, 2.8); kind = 3.0; }
          return;
        }
        if (style == ${CELL.tijolo}.0) {
          // casa de favela: janelas pequenas (umas por abrir), porta ou portão de enrolar no rés-do-chão
          float w = mix(0.8, 1.25, rb);
          float x0 = mix(0.35, BAYW - 0.35 - w, fract(rb * 7.1));
          depth = 0.12;
          if (fl < 1.0) {
            if (rb < 0.3) { lo = vec2(x0, 0.0); hi = vec2(x0 + 0.9, 2.1); kind = 2.0; }
            else if (rb < 0.55) { lo = vec2(0.3, 0.0); hi = vec2(BAYW - 0.3, 2.5); kind = 3.0; }
            else { lo = vec2(x0, 1.1); hi = vec2(x0 + w, 2.1); }
          } else if (rb < 0.25) kind = 4.0;
          else { lo = vec2(x0, 1.0); hi = vec2(x0 + w, 2.15); }
          return;
        }
        if (style == ${CELL.pastilha}.0 || style == ${CELL.tijolinho}.0) {
          // prédio de apartamentos: janelas de alumínio com persiana; varandas (portas de correr) num padrão
          depth = 0.12;
          if (fl < 1.0) {
            if ((shopsAll && mod(floor(bay / 32.0), 2.0) >= 1.0) || mod(bay * 7.0 + floor(bay / 3.0), 5.0) < 2.0) { lo = vec2(0.32, 0.0); hi = vec2(BAYW - 0.32, 2.75); kind = 3.0; }
            else { lo = vec2(BAYW * 0.5 - 0.8, 0.0); hi = vec2(BAYW * 0.5 + 0.8, 2.6); kind = 2.0; }
            return;
          }
          float pat = mod(fcode, 8.0);
          bool bal = (pat >= 2.0 && pat <= 4.0) || (pat >= 5.0 && pat <= 6.0 && mod(bay, 2.0) < 0.5);
          if (bal) { lo = vec2(0.3, 0.02); hi = vec2(BAYW - 0.3, 2.45); kind = 1.0; }
          else { lo = vec2(0.5, 1.0); hi = vec2(BAYW - 0.5, 2.3); kind = 0.0; }
          return;
        }
        if (style == ${CELL.industrial}.0) {
          lo = vec2(0.6, 1.1); hi = vec2(BAYW - 0.6, 2.6); depth = 0.2;
          if (fl < 1.0) { lo = vec2(0.3, 0.0); hi = vec2(BAYW - 0.3, 2.9); kind = 3.0; }
          return;
        }
        if (fl < 1.0) {
          // rés-do-chão: lojas (com montra larga) ou portas de casa
          // a mesma regra do pipeline (buildings.ts, shopBay): 2 em cada 5 vãos são lojas
          if ((shopsAll && mod(floor(bay / 32.0), 2.0) >= 1.0) || mod(bay * 7.0 + floor(bay / 3.0), 5.0) < 2.0) { lo = vec2(0.32, 0.0); hi = vec2(BAYW - 0.32, 2.75); kind = 3.0; }
          else { float w = 1.15 + mod(floor(fcode / 8.0), 4.0) * 0.1; lo = vec2(BAYW * 0.5 - w * 0.5, 0.0); hi = vec2(BAYW * 0.5 + w * 0.5, 2.7); kind = 2.0; }
          return;
        }
        float w = 1.0 + mod(fcode, 8.0) * 0.04;
        // portas-janelas com grade (varanda de sacada) nos primeiros andares, janelas de peitoril em cima
        // portas-janelas: o pipeline marca-as no bit baixo do azul do prédio
        bool french = mod(floor(vAttr.b + 0.5), 2.0) >= 1.0;
        if (french) { lo = vec2(BAYW * 0.5 - w * 0.5, 0.08); hi = vec2(BAYW * 0.5 + w * 0.5, 2.6); kind = 1.0; }
        else { lo = vec2(BAYW * 0.5 - w * 0.5, 0.88); hi = vec2(BAYW * 0.5 + w * 0.5, 2.55); kind = 0.0; }
      }

      /* o quarto atrás do vidro (interior mapping): a sala começa no vidro e tem ${BAY} m × ${FLOOR} m × 4,5 m */
      vec3 room(vec2 cellId, vec3 p0, vec3 d, bool shop, vec2 cellM, out float lamp) {
        vec3 size = vec3(cellM, shop ? 7.0 : 4.5);
        vec3 tMax = (step(0.0, d) * size - p0) / d;
        float t = min(min(tMax.x, tMax.y), tMax.z);
        vec3 h = p0 + d * t;
        vec3 q = h / size;
        float r1 = hash12(cellId), r2 = hash12(cellId + 17.3), r3 = hash12(cellId + 41.9);
        vec3 wall = mix(vec3(0.78, 0.74, 0.66), vec3(0.62, 0.66, 0.7), r1) * mix(0.7, 1.0, r2);
        vec3 c;
        if (t == tMax.y) c = d.y < 0.0 ? mix(vec3(0.3, 0.2, 0.13), vec3(0.5, 0.48, 0.44), r3) : vec3(0.86, 0.85, 0.82);
        else if (t == tMax.x) c = wall * 0.85;
        else {
          c = wall;
          float f = step(abs(q.x - 0.5 + (r2 - 0.5) * 0.3), 0.22) * step(q.y, 0.3 + r3 * 0.2);
          c = mix(c, vec3(0.22, 0.18, 0.15) * (0.6 + r1), f);
          float art = step(abs(q.x - 0.3 - r3 * 0.4), 0.1) * step(abs(q.y - 0.62), 0.09) * step(0.5, r2);
          c = mix(c, vec3(r1, r2, r3) * 0.6, art);
          if (shop) {
            // prateleiras de loja com mercadoria de várias cores
            float rowY = fract(q.y * 5.0);
            float shelf = step(0.88, rowY) * step(0.15, q.y);
            vec2 item = floor(vec2(q.x * 18.0, q.y * 5.0));
            float hi = hash12(item + cellId * 3.1);
            vec3 goods = mix(vec3(0.45), 0.5 + 0.5 * cos(6.2831 * (hi + vec3(0.0, 0.33, 0.67))), 0.45);
            float has = step(0.25, hi) * step(rowY, 0.75) * step(0.15, q.y) * step(q.y, 0.85);
            c = mix(c * 0.6, goods * 0.5, has);
            c = mix(c, vec3(0.35, 0.3, 0.26), shelf);
          }
        }
        c *= mix(1.0, 0.45, clamp(h.z / size.z, 0.0, 1.0));
        lamp = step(shop ? 0.25 : 0.55, r1 * 0.7 + r3 * 0.3);
        return c;
      }

      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        float cell = floor(vAttr.w + 0.5);
        // + 128: parede cega (empena encostada a outro prédio, ou a faixa acima da última fila de janelas)
        bool blank = cell > 127.5;
        if (blank) cell -= 128.0;
        fcode = floor(vCode * 127.0 + 0.5);
        shopsAll = mod(floor(vAttr.g + 0.5), 2.0) >= 1.0;
        if (fcode < 0.0) fcode += 256.0;
        vec3 tint = vAttr.rgb / 255.0;
        bh = hash12(floor(vAttr.rg * 0.7) + vAttr.b * 0.37 + cell * 7.1);
        bool roofCell = abs(cell - ${CELL.telha}.0) < 0.5 || abs(cell - ${CELL.ardosia}.0) < 0.5 || abs(cell - ${CELL.terraco}.0) < 0.5 || abs(cell - ${CELL.fibro}.0) < 0.5;
        bool wall = abs(n.y) < (roofCell ? 0.2 : 0.6);
        float cutHere = inCut(vWorld);
        if (cutHere > 0.5 && cutMode < 1.5) discard;
        float shadow = sunShadow(vWorld, n);
        vec3 V = normalize(vWorld - cameraPosition);
        bool ferro = abs(cell - ${CELL.ferro}.0) < 0.5;

        /* ---------------- ferro (treliças das pontes): continua no atlas */
        if (ferro) {
          float col = mod(cell, ${ATLAS_COLS}.0), row = floor(cell / ${ATLAS_COLS}.0);
          vec2 local = wall ? vec2(fract(vUv.x), floor(vUv.y) < 1.0 ? 1.0 - fract(vUv.y) * 0.5 : 0.5 - fract(vUv.y) * 0.5) : fract(vUv);
          vec2 cont = wall ? vec2(vUv.x, vUv.y * 0.5) : vUv;
          vec2 cellSize = vec2(1.0 / ${ATLAS_COLS}.0, 1.0 / ${ATLAS_ROWS}.0);
          vec2 st = (vec2(col, row) + clamp(local, 0.004, 0.996)) * cellSize;
          st.y = 1.0 - st.y;
          vec2 dx = dFdx(cont) * cellSize, dy = dFdy(cont) * cellSize;
          vec4 tex = textureGrad(atlas, st, dx, dy);
          float texels = max(length(dx), length(dy)) * ${ATLAS_COLS * 256}.0;
          if (!wall || texels > 2.5) tex.a = 1.0;
          if (tex.a < 0.5) discard;
          vec3 nm;
          vec4 mt = photo(TEX_METAL, vWorld.xz * 0.5 + vWorld.y * 0.5, nm);
          vec3 albedo = vec3(0.16, 0.15, 0.15) * (0.6 + mt.rgb * 0.8);
          gl_FragColor = fogged(lit(albedo, n, 0.55, 0.2, 1.0, vec3(0.0), shadow));
          return;
        }

        /* ---------------- telhados e lajes (faces de cima e de baixo) */
        if (!wall) {
          vec3 nr;
          vec4 m;
          vec2 uv;
          if (n.y > 0.97 || n.y < 0.0) uv = vec2(vWorld.x, -vWorld.z);
          else {
            // telhado inclinado: as fiadas correm ao longo do beiral
            vec2 down = normalize(n.xz);
            vec2 along = vec2(-down.y, down.x);
            uv = vec2(dot(vWorld.xz, along), -dot(vWorld.xz, down) / max(n.y, 0.35));
          }
          float layer = TEX_CONCRETE;
          float rough = 0.9;
          vec3 tintR = vec3(1.0);
          // a telha: a idade de cada telhado (a cor do vértice) pesa 60% (era 35%: vista de cima, a cidade era um laranja só)
          if (abs(cell - ${CELL.telha}.0) < 0.5) { layer = TEX_ROOF; tintR = mix(vec3(1.0), tint * 1.12, 0.6); }
          else if (abs(cell - ${CELL.ardosia}.0) < 0.5) layer = TEX_SLATE;
          // a laje: a cor de cada prédio (quase branca na maioria; nas favelas betão, tijolo, claro ou com limo)
          else if (abs(cell - ${CELL.terraco}.0) < 0.5) { layer = TEX_CONCRETE; tintR = vec3(0.85) * tint; }
          else if (abs(cell - ${CELL.cornija}.0) < 0.5 || abs(cell - ${CELL.granito}.0) < 0.5) layer = TEX_ASHLAR;
          float meters = layer == TEX_ROOF ? 2.5 : (layer == TEX_SLATE ? 3.0 : 2.4);
          m = photoNT(layer, uv / meters, nr);
          // a fotografia da telha é mais saturada que a telha do Porto e do Rio ao sol (os ortofotos)
          // (nos pares aéreos do Porto a cidade ainda saía de um laranja vivo: a telha velha vista de cima é castanha e baça,
          // com manchas grandes escuras)
          if (layer == TEX_ROOF) {
            // medido nos ortofotos dos Aliados e de São Bento: a telha média é (200, 165, 141), saturação 0,29, mais clara
            // que o resto da imagem; a do jogo era (133, 83, 64), saturação 0,51
            m.rgb = mix(vec3(dot(m.rgb, vec3(0.3, 0.59, 0.11))), m.rgb, 0.36) * 1.5;
            m.rgb *= mix(1.0, 0.8, smoothstep(0.35, 0.85, noise2(vWorld.xz * 0.045 + 17.0)));
          }
          mat3 tbn = cotangentFrame(n, vWorld, uv);
          vec3 nn = normalize(tbn * nr);
          // musgo e sujidade nos telhados velhos
          float moss = smoothstep(0.55, 0.8, noise2(vWorld.xz * 0.15)) * 0.35;
          vec3 albedo = m.rgb * tintR * mix(vec3(1.0), vec3(0.55, 0.6, 0.45), moss);
          float rr = m.a;
          if (abs(cell - ${CELL.mosaico}.0) < 0.5) {
            albedo = mosaic(uv, tint, length(fwidth(vWorld)), bh * 13.0, rr);
            nn = n;
          }
          vec3 em = vec3(0.0);
          // mansardas de ardósia: trapeiras com moldura de pedra e vidro
          if (abs(cell - ${CELL.ardosia}.0) < 0.5 && n.y < 0.7 && n.y > 0.0) {
            vec2 dc = vec2(fract(uv.x / 4.4) * 4.4 - 2.2, fract(-uv.y / 5.2));
            float wx = abs(dc.x), wy = dc.y;
            if (wx < 0.85 && wy > 0.25 && wy < 0.72) {
              bool glassD = wx < 0.6 && wy > 0.3 && wy < 0.66;
              if (glassD) {
                vec3 R = reflect(normalize(vWorld - cameraPosition), n);
                float on = step(0.6, hash12(floor(vec2(uv.x / 4.4, vWorld.y)) + bh));
                albedo = vec3(0.02);
                rr = 0.05;
                em = envSpec(R, 0.05) * 0.25 + vec3(1.0, 0.75, 0.45) * on * night * 1.4;
              } else {
                vec3 gn;
                vec4 g = photo(TEX_ASHLAR, uv / 2.1, gn);
                albedo = g.rgb * 0.95;
                rr = g.a;
              }
            }
          }
          // fibrocimento ondulado: as ondas descem a água (relevo), cinzento com manchas escuras e limo
          if (abs(cell - ${CELL.fibro}.0) < 0.5 && n.y > 0.0) {
            float wv = uv.x / 0.177 * 6.2832;
            float pxr = length(fwidth(vWorld));
            float fineR = 1.0 - smoothstep(0.02, 0.06, pxr);
            vec2 down = length(n.xz) > 0.01 ? normalize(n.xz) : vec2(0.0, 1.0);
            vec3 alongW = vec3(-down.y, 0.0, down.x);
            nn = normalize(n + alongW * cos(wv) * 0.55 * fineR);
            vec4 cc = photoNT(TEX_CONCRETE, uv / 2.0 + 0.7, nr);
            float stain = smoothstep(0.35, 0.85, noise2(vWorld.xz * 0.4 + bh * 17.0));
            albedo = mix(vec3(0.52, 0.52, 0.5), cc.rgb * 0.8, 0.35) * mix(1.0, 0.55, stain) * mix(vec3(1.0), vec3(0.75, 0.8, 0.65), moss * 2.0);
            albedo *= mix(1.0, 0.85 + 0.15 * (0.5 + 0.5 * sin(wv)), fineR);
            rr = 0.75;
          }
          gl_FragColor = fogged(lit(albedo, nn, rr, 0.0, 1.0, em, n.y < 0.0 ? 0.0 : shadow));
          return;
        }

        /* ---------------- paredes */
        // o referencial da parede: T ao longo (u cresce), B para cima, n para fora
        vec3 T = normalize(vec3(n.z, 0.0, -n.x));
        vec2 dUdx = vec2(dFdx(vUv.x), dFdy(vUv.x));
        vec3 dPdx = dFdx(vWorld), dPdy = dFdy(vWorld);
        if (dot(dPdx, T) * dUdx.x + dot(dPdy, T) * dUdx.y < 0.0) T = -T;
        vec3 B = vec3(0.0, 1.0, 0.0);
        // coordenadas: m = metros na parede (para as texturas), p = metros dentro do vão
        vec2 mw = vec2(dot(vWorld, T), vWorld.y);
        float fl = floor(vUv.y), bay = floor(vUv.x);
        vec2 p = vec2(fract(vUv.x) * BAYW, fract(vUv.y) * FLH);
        vec3 Vt = vec3(dot(V, T), dot(V, B), dot(V, n));
        vec3 Lt = vec3(dot(sunDir, T), dot(sunDir, B), dot(sunDir, n));
        // ao longe os pormenores fundem-se (sem cintilar)
        float px = length(fwidth(vWorld));
        float fine = 1.0 - smoothstep(0.02, 0.08, px);

        bool noOpen = blank || abs(cell - ${CELL.cornija}.0) < 0.5 || abs(cell - ${CELL.muralha}.0) < 0.5 || abs(cell - ${CELL.betao}.0) < 0.5 || vUv.y < 0.0;
        vec2 lo, hi;
        float depth, kind;
        opening(cell, fl, bay, lo, hi, depth, kind);
        if (noOpen || fract(vUv.x) > 0.999 || (vUv.x - bay) < 0.0) kind = 4.0;
        if (kind == 4.0) { lo = vec2(-1.0); hi = vec2(-1.0); }
        bool estacao = abs(cell - ${CELL.estacao}.0) < 0.5;
        vec2 sc = estacao ? vec2(EST_SX, EST_SY) : vec2(1.0);
        p *= sc;
        if (kind < 4.0 || kind == 5.0) { lo *= sc; hi *= sc; }
        vec2 cellM = vec2(BAYW, FLH) * sc;
        float archR = (hi.x - lo.x) * 0.5;
        vec2 archC = vec2((lo.x + hi.x) * 0.5, hi.y - archR);

        // materiais da parede (a tinta branca de verdade reflete uns 80%: o branco puro estourava ao sol)
        float wallLayer = TEX_PLASTER;
        vec3 wallTint = min(tint, vec3(0.84));
        float wallRough = -1.0;
        bool tiles = abs(cell - ${CELL.azulejo}.0) < 0.5;
        bool mosaico = abs(cell - ${CELL.mosaico}.0) < 0.5;
        bool stone = abs(cell - ${CELL.granito}.0) < 0.5 || abs(cell - ${CELL.muralha}.0) < 0.5 || abs(cell - ${CELL.cornija}.0) < 0.5 || estacao;
        // a cantaria: o granito dos prédios (cell granito) 20% mais claro que a fotografia da pedra (o granito cinzento-claro
        // da Baixa do Porto; saía castanho-escuro); as muralhas e as cornijas ficam como estavam
        if (stone) { wallLayer = TEX_ASHLAR; wallTint = tint * vec3(1.0, 0.98, 0.94) * (abs(cell - ${CELL.granito}.0) < 0.5 ? 1.2 : 1.0); }
        else if (abs(cell - ${CELL.betao}.0) < 0.5 || abs(cell - ${CELL.moderno}.0) < 0.5) { wallLayer = TEX_CONCRETE; wallTint = tint; }
        else if (abs(cell - ${CELL.industrial}.0) < 0.5) { wallLayer = TEX_CONCRETE; wallTint = tint * 0.9; }
        // favelas: tijolo à vista, ou reboco pintado em 40% das casas
        bool brick = abs(cell - ${CELL.tijolo}.0) < 0.5;
        bool painted = brick && fract(bh * 11.3) < 0.4;
        if (brick && !painted) { wallLayer = TEX_BRICK; wallTint = vec3(1.0); }
        // tijolinho aparente: os vãos e as varandas da pastilha, a parede de tijolo
        bool tijolinho = abs(cell - ${CELL.tijolinho}.0) < 0.5;
        bool pastilha = abs(cell - ${CELL.pastilha}.0) < 0.5 || tijolinho;
        vec3 frameTint = stone ? tint * 0.92 : (pastilha ? vec3(0.86, 0.86, 0.84) : vec3(0.78, 0.76, 0.71));
        // a cor dos caixilhos e das portadas: branco, verde-garrafa, castanho ou vermelho-sangue de boi (do código)
        float jc = (mod(floor(fcode / 32.0), 4.0) + 0.5) / 4.0;
        if (pastilha) jc = 0.1;
        vec3 joinery = jc < 0.35 ? vec3(0.82, 0.82, 0.78) : (jc < 0.6 ? vec3(0.08, 0.2, 0.13) : (jc < 0.85 ? vec3(0.22, 0.13, 0.08) : vec3(0.35, 0.06, 0.05)));
        bool shutters = fcode >= 127.5 && !stone && !brick && !pastilha && cell != ${CELL.moderno}.0 && cell != ${CELL.vidro}.0 && cell != ${CELL.industrial}.0;

        vec3 albedo, nn;
        float rough, metal = 0.0, occ = 1.0, sh = shadow;
        vec3 emissive = vec3(0.0);
        bool done = false;
        vec3 nts;

        // 1. o que está à face da parede: grade da varanda (à frente do vão)
        bool inOpen = inRect(p, lo, hi) && (kind != 5.0 || p.y < archC.y || distance(p, archC) < archR);
        if (cutHere > 0.5 && inOpen && kind == 5.0) discard;
        // nas paredes da rua a varanda é geometria (laje e grade): aqui só nas outras
        bool streetWall = mod(floor(bay / 32.0), 2.0) >= 1.0;
        if (inOpen && kind == 1.0 && (!streetWall || pastilha) && p.y < lo.y + 1.0 && fine > 0.05) {
          float bx = fract((p.x - lo.x) / 0.11);
          float bars = step(abs(bx - 0.5), 0.09);
          float rails = step(abs(p.y - (lo.y + 0.98)), 0.025) + step(abs(p.y - (lo.y + 0.08)), 0.02) + step(abs(p.y - (lo.y + 0.55)), 0.012);
          // um friso de volutas a meio
          float scroll = step(abs(length(vec2(fract((p.x - lo.x) / 0.22) - 0.5, (p.y - lo.y - 0.75) / 0.22 * 1.0)) - 0.3), 0.06) * step(abs(p.y - lo.y - 0.75), 0.11);
          if (bars + rails + scroll > 0.5) {
            albedo = vec3(0.03, 0.03, 0.035);
            nn = normalize(n + T * (bx - 0.5) * 1.2);
            rough = 0.45; metal = 0.6;
            done = true;
          }
        }
        if (!done && !inOpen) {
          // 2. parede, moldura, peitoril, faixa e portadas (tudo à face)
          float dEdge = rectDist(p, lo, hi);
          if (kind == 5.0 && p.y > archC.y) dEdge = distance(p, archC) - archR;
          bool frame = !brick && (kind < 4.0 || kind == 5.0) && dEdge < (estacao ? 0.32 : 0.17) && dEdge > 0.0;
          bool sill = !brick && kind < 2.0 && p.y < lo.y && p.y > lo.y - 0.12 && p.x > lo.x - 0.24 && p.x < hi.x + 0.24;
          bool band = !brick && !pastilha && (fl == 1.0 || (estacao && fl >= 1.0)) && p.y < (estacao ? 0.45 : 0.3) && cell != ${CELL.vidro}.0 && cell != ${CELL.moderno}.0;
          // São Bento: pilastras entre os vãos e frontões triangulares por cima dos janelões
          bool pilaster = estacao && (p.x < 0.32 || p.x > cellM.x - 0.32);
          float ped = (hi.x - lo.x) * 0.5 + 0.4;
          float pedY = hi.y + 0.18 + 0.55 * (1.0 - abs(p.x - archC.x) / ped);
          bool pediment = estacao && kind == 0.0 && p.y > hi.y + 0.12 && p.y < pedY && abs(p.x - archC.x) < ped;
          bool plinth = fl == 0.0 && p.y < 0.55 && !stone;
          bool shutter = shutters && kind < 2.0 && p.y > lo.y && p.y < hi.y && ((p.x < lo.x - 0.17 && p.x > lo.x - 0.17 - (hi.x - lo.x) * 0.5) || (p.x > hi.x + 0.17 && p.x < hi.x + 0.17 + (hi.x - lo.x) * 0.5));
          if (shutter) {
            // portadas de madeira com lâminas
            float sl = fract(p.y / 0.07);
            vec4 w = photoB(TEX_WOOD, mw / 1.6, 1.2, nts);
            albedo = joinery * (0.85 + (w.rgb - 0.7) * 0.35);
            float fineS = 1.0 - smoothstep(0.004, 0.012, px);
            nn = normalize(n + B * (sl - 0.5) * 0.9 * fineS);
            albedo *= mix(0.92, 1.0 - 0.18 * smoothstep(0.7, 1.0, sl), fineS);
            rough = 0.55;
            occ = 0.85;
          } else if (frame || sill || band || plinth || pilaster || pediment) {
            vec4 g = photo(TEX_ASHLAR, mw / 2.1 + 0.37, nts);
            albedo = g.rgb * frameTint * 1.05;
            rough = g.a;
            nn = normalize(mat3(T, B, n) * nts);
            // aresta da pedra (chanfro)
            if (sill || band) { float e = sill ? (p.y - (lo.y - 0.12)) / 0.12 : p.y / 0.3; nn = normalize(nn + B * smoothstep(0.75, 1.0, e) * 1.2 - B * smoothstep(0.25, 0.0, e) * 0.8); }
            if (frame) { float e = dEdge / (estacao ? 0.32 : 0.17); nn = normalize(nn - (p.x < lo.x ? -T : (p.x > hi.x ? T : vec3(0.0))) * smoothstep(0.8, 1.0, e) * 0.6); }
            if (pilaster) {
              float e = min(p.x, cellM.x - p.x) / 0.32;
              nn = normalize(nn + (p.x < 0.32 ? -T : T) * smoothstep(0.85, 1.0, e) * 0.8);
              albedo *= 1.06;
            }
            if (pediment) {
              // a aba do frontão: o topo apanha luz, a de baixo fica na sombra
              float top = smoothstep(pedY - 0.12, pedY, p.y);
              nn = normalize(nn + B * top * 1.5 - B * smoothstep(hi.y + 0.25, hi.y + 0.12, p.y) * 1.2);
              occ = mix(1.0, 0.7, smoothstep(hi.y + 0.25, hi.y + 0.12, p.y));
            }
          } else {
            if (mosaico) {
              float mr;
              albedo = mosaic(mw, tint, px, bh * 13.0, mr);
              rough = mr;
            } else if (tiles) {
              // azulejo de padrão (textura com mipmaps: não cintila ao longe); alguns prédios em verde ou amarelo
              vec4 az = photoB(TEX_AZULEJO, mw / 1.12, 0.8, nts);
              float hueK = fract(bh * 5.3);
              vec3 recol = hueK < 0.7 ? az.rgb : (hueK < 0.85 ? az.rgb.gbr * vec3(0.8, 1.0, 0.8) : az.rgb * vec3(1.0, 0.92, 0.55));
              albedo = recol;
              rough = az.a;
              nn = normalize(mat3(T, B, n) * nts);
            } else if (tijolinho) {
              vec4 w = photoNT(TEX_BRICK, mw / 1.0, nts);
              albedo = w.rgb * mix(vec3(1.0), tint * 1.3, 0.25);
              rough = w.a;
              nn = normalize(mat3(T, B, n) * nts);
              if (p.y < 0.22 && fl >= 1.0) {
                vec4 cc = photoNT(TEX_CONCRETE, mw / 2.0 + 1.7, nts);
                albedo = cc.rgb * vec3(0.9, 0.89, 0.86);
                rough = cc.a;
                nn = normalize(mat3(T, B, n) * nts);
              }
            } else if (pastilha && !blank) {
              // pastilha cerâmica de 2,5 cm (vidrada, mas em conjunto, com o rejunte e o pó, quase fosca), com a
              // laje de cada andar em betão pintado de branco (as empenas cegas são de reboco pintado)
              vec2 tq = mw / 0.025;
              vec2 tf = fract(tq);
              float tv = hash12(floor(tq) + bh * 91.0);
              float grout = max(step(tf.x, 0.12), step(tf.y, 0.12));
              float fineT = 1.0 - smoothstep(0.004, 0.012, px);
              vec3 tile = tint * (0.82 + 0.3 * tv);
              vec3 avg = mix(tint, vec3(0.78), 0.1);
              albedo = mix(avg, mix(tile, vec3(0.8, 0.79, 0.76), grout), fineT);
              rough = mix(0.62, mix(0.42, 0.85, grout), fineT);
              nn = n;
              // a laje de cada andar à vista (em metade dos prédios)
              if (p.y < 0.22 && fl >= 1.0 && fract(bh * 5.1) < 0.5) {
                vec4 cc = photoNT(TEX_CONCRETE, mw / 2.0 + 1.7, nts);
                albedo = cc.rgb * vec3(0.86, 0.85, 0.82);
                rough = cc.a;
                nn = normalize(mat3(T, B, n) * nts);
              }
            } else {
              vec4 w = photoNT(wallLayer, mw / (wallLayer == TEX_ASHLAR ? 2.1 : wallLayer == TEX_BRICK ? 1.0 : 2.0), nts);
              albedo = w.rgb * wallTint;
              rough = w.a;
              nn = normalize(mat3(T, B, n) * nts);
              if (brick) {
                // a estrutura de betão: a laje de cada andar e um pilar a cada dois vãos
                bool slab = p.y < 0.24 || p.y > FLH - 0.05;
                bool column = mod(bay, 2.0) < 1.0 && fract(vUv.x) < 0.07;
                if (slab || column) {
                  vec4 cc = photoNT(TEX_CONCRETE, mw / 2.0 + 1.7, nts);
                  albedo = cc.rgb * (painted ? wallTint * 0.95 : vec3(0.82));
                  rough = cc.a;
                  nn = normalize(mat3(T, B, n) * nts + B * (slab ? smoothstep(0.17, 0.24, p.y) * 0.4 : 0.0));
                }
              }
              if (estacao && fl < 1.0) {
                // cantaria rusticada: juntas fundas a cada 45 cm
                float j = fract(p.y / 0.45);
                float groove = smoothstep(0.1, 0.0, j) + smoothstep(0.9, 1.0, j);
                nn = normalize(nn + B * (smoothstep(0.12, 0.0, j) - smoothstep(0.88, 1.0, j)) * 1.4 * fine);
                albedo *= 1.0 - groove * 0.35;
              }
            }
          }
          // sujidade: escorridos por baixo dos peitoris e o rodapé mais escuro junto à rua
          vec3 gn;
          vec4 grime = photoNT(TEX_GRIME, mw / 1.6 + 3.1, gn);
          float streak = kind < 2.0 && p.x > lo.x && p.x < hi.x && p.y < lo.y ? (1.0 - smoothstep(0.0, 1.2, lo.y - p.y)) * (0.5 + 0.5 * noise2(vec2(p.x * 9.0, p.y * 0.8))) : 0.0;
          // e o desgaste geral: manchas grandes de humidade e escorridos verticais da chuva (mais nas paredes
          // lisas e cegas, que não têm janelas a interromper)
          float runs = smoothstep(0.55, 0.85, noise2(vec2(mw.x * 1.6 + bh * 31.0, mw.y * 0.05))) * (0.6 + 0.4 * noise2(mw * vec2(0.4, 0.9)));
          float blotch = smoothstep(0.35, 0.85, noise2(mw * 0.06 + bh * 13.0));
          float dirt = clamp(streak * 0.45 + (fl < 1.0 ? (1.0 - smoothstep(0.0, 1.0, p.y)) * 0.4 : 0.0) + smoothstep(0.45, 0.9, noise2(mw * 0.18)) * 0.3 + runs * (blank ? 0.55 : 0.35) + blotch * 0.3, 0.0, 0.85);
          albedo = mix(albedo, albedo * grime.rgb * 1.1, dirt * (tiles ? 0.35 : 1.0));
          occ = fl < 1.0 ? mix(0.6, 1.0, smoothstep(0.0, 1.2, p.y)) : 1.0;
          done = true;
        }
        if (!done) {
          // 3. dentro do vão: o raio entra na espessura da parede
          vec3 p0 = vec3(p, 0.0);
          vec3 d = Vt;
          float tb = -depth / min(d.z, -1e-4);
          vec3 hb = p0 + d * tb;
          vec3 h;
          vec3 hn;
          bool back = inRect(hb.xy, lo, hi) && (kind != 5.0 || hb.y < archC.y || distance(hb.xy, archC) < archR);
          if (back) { h = hb; hn = vec3(0.0, 0.0, 1.0); }
          else {
            float tx = d.x > 0.0 ? (hi.x - p.x) / d.x : (lo.x - p.x) / min(d.x, -1e-5);
            float ty = d.y > 0.0 ? (hi.y - p.y) / d.y : (lo.y - p.y) / min(d.y, -1e-5);
            if (tx < ty) { h = p0 + d * tx; hn = vec3(d.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0); }
            else { h = p0 + d * ty; hn = vec3(0.0, d.y > 0.0 ? -1.0 : 1.0, 0.0); }
            if (kind == 5.0 && h.y > archC.y) {
              // intradorso do arco: a normal aponta para o centro
              float ta = 0.0;
              vec2 o = p0.xy - archC;
              float bq = dot(o, d.xy), cq = dot(o, o) - archR * archR, aq = dot(d.xy, d.xy);
              float disc = bq * bq - aq * cq;
              if (disc > 0.0) ta = (-bq + sqrt(disc)) / max(aq, 1e-6);
              h = p0 + d * ta;
              hn = vec3(normalize(archC - h.xy), 0.0);
            }
          }
          // o sol dentro do vão: o raio para o sol tem de sair pela abertura
          float sunIn = 1.0;
          if (Lt.z > 0.0) {
            vec3 e = h + Lt * (-h.z / Lt.z);
            sunIn = inRect(e.xy, lo - 0.01, hi + 0.01) && (kind != 5.0 || e.y < archC.y || distance(e.xy, archC) < archR + 0.01) ? 1.0 : 0.0;
          } else sunIn = 0.0;
          sh = shadow * sunIn;
          float dz = clamp(-h.z / depth, 0.0, 1.0);
          if (!back) {
            // ombral, padieira ou soleira (granito ou reboco)
            vec4 g = photo(hn.y != 0.0 ? TEX_ASHLAR : TEX_ASHLAR, vec2(h.x + h.y, h.z) / 2.1, nts);
            albedo = g.rgb * (stone ? tint * 0.9 : vec3(0.72, 0.7, 0.66));
            rough = g.a;
            nn = normalize(T * hn.x + B * hn.y + n * hn.z);
            occ = mix(1.0, 0.55, dz);
            if (kind == 3.0 && hn.y > 0.5) { albedo = vec3(0.45, 0.44, 0.42); }
          } else {
            // o plano do vidro: caixilho de madeira, portas, montras ou estores
            vec2 q = (h.xy - lo) / (hi - lo);
            vec2 sz = hi - lo;
            float fw = 0.06 / sz.x, fh = 0.06 / sz.y;
            bool sash = false;
            float glassMask = 1.0;
            bool closedShop = false;
            if (kind == 2.0) {
              // porta de madeira almofadada com bandeira de vidro em cima
              if (q.y < 0.78) {
                vec4 w = photo(TEX_WOOD, h.xy / 1.6, nts);
                albedo = joinery * (0.8 + (w.rgb - 0.7) * 0.45);
                vec2 pq = fract(vec2(q.x * 2.0, q.y / 0.78 * 3.0));
                float panel = step(0.12, pq.x) * step(pq.x, 0.88) * step(0.1, pq.y) * step(pq.y, 0.9);
                nn = normalize(n + (T * (pq.x - 0.5) + B * (pq.y - 0.5)) * (1.0 - panel) * 0.6);
                rough = 0.5;
                glassMask = 0.0;
                occ = 0.8;
              } else sash = true;
            } else if (kind == 3.0) {
              // montra: caixilho fino, porta de vidro; algumas fechadas com estore (sobretudo à noite)
              closedShop = hash12(vec2(bay, fl) + bh * 7.0) < 0.15 + night * 0.4;
              if (closedShop) {
                vec4 s = photo(TEX_SHUTTER, vec2(h.x, h.y) / 2.0, nts);
                vec3 paint = mix(vec3(0.55, 0.56, 0.58), vec3(0.3, 0.32, 0.36), hash12(vec2(bay, 5.0) + bh));
                albedo = s.rgb * paint * 1.1;
                // grafíti em alguns
                float tag = step(0.7, hash12(vec2(bay, 9.0) + bh)) * smoothstep(0.62, 0.66, noise2(h.xy * vec2(2.5, 4.0) + bay));
                albedo = mix(albedo, vec3(0.6, 0.12, 0.35) * (0.5 + hash12(vec2(bay, 2.0))), tag * 0.8);
                nn = normalize(mat3(T, B, n) * normalize(mix(vec3(0.0, 0.0, 1.0), nts, 0.3 * (1.0 - smoothstep(0.004, 0.015, px)))));
                rough = 0.82; metal = 0.15;
                glassMask = 0.0;
              } else {
                float mull = step(abs(q.x - 0.5), 0.012) + step(q.x, 0.02) + step(1.0 - q.x, 0.02) + step(abs(q.y - 0.82), 0.012) + step(1.0 - q.y, 0.02);
                if (mull > 0.5) { albedo = vec3(0.12); nn = n; rough = 0.35; metal = 0.8; glassMask = 0.0; }
              }
            } else if (kind == 5.0) {
              // arcada: caixilho de ferro com bandeira em leque
              vec2 rq = h.xy - archC;
              float ang = atan(rq.y, rq.x);
              float fan = h.y > archC.y ? step(abs(fract(ang / 0.2618) - 0.5), 0.06) + step(abs(length(rq) - archR * 0.45), 0.03) : 0.0;
              float mull = step(abs(h.x - archC.x), 0.035) + step(abs(h.y - archC.y), 0.04) + step(abs(h.y - 2.4), 0.03);
              if ((fan + mull) * fine > 0.5 || h.x - lo.x < 0.07 || hi.x - h.x < 0.07) { albedo = vec3(0.05, 0.06, 0.06); nn = n; rough = 0.4; metal = 0.6; glassMask = 0.0; }
            } else if (pastilha) {
              // alumínio: aro, folhas de correr e a persiana meio descida nas janelas
              float alu = step(q.x * sz.x, 0.05) + step((1.0 - q.x) * sz.x, 0.05) + step(q.y * sz.y, 0.05) + step((1.0 - q.y) * sz.y, 0.05) + step(abs(q.x - 0.5) * sz.x, 0.025) + (kind == 1.0 ? step(abs(q.x - 0.25) * sz.x, 0.02) + step(abs(q.x - 0.75) * sz.x, 0.02) : 0.0);
              float down = kind == 0.0 ? hash12(vec2(bay, fl) + bh * 3.0) : 0.0;
              float shut = 1.0 - down * (0.3 + 0.7 * hash12(vec2(fl, bay) + 7.0));
              if (kind == 0.0 && q.y > shut) {
                float sl = fract(h.y / 0.045);
                albedo = vec3(0.82, 0.81, 0.78) * (0.85 + 0.15 * smoothstep(0.2, 0.8, sl));
                nn = normalize(n + B * (sl - 0.5) * 0.6 * fine);
                rough = 0.5; glassMask = 0.0; occ = 0.9;
              } else if (alu > 0.5) { albedo = vec3(0.72, 0.73, 0.74); nn = n; rough = 0.35; metal = 0.7; glassMask = 0.0; }
            } else {
              sash = true;
            }
            if (sash && glassMask > 0.5) {
              // caixilho de guilhotina / portas-janelas: aro, travessas e pinázios
              float cols = kind == 1.0 ? 4.0 : 2.0, rows = kind == 1.0 ? 5.0 : 3.0;
              if (kind == 2.0) { cols = 3.0; rows = 1.0; }
              float ph = kind == 2.0 ? sz.y * 0.22 : sz.y;
              vec2 g = vec2(q.x * cols, (kind == 2.0 ? (q.y - 0.78) / 0.22 : q.y) * rows);
              // pinázios de 3 cm (distância à borda de cada vidro, em metros)
              vec2 edge = (0.5 - abs(fract(g) - 0.5)) * vec2(sz.x / cols, ph / rows);
              float bar = step(min(edge.x, edge.y), 0.016);
              float rim = step(q.x * sz.x, 0.06) + step((1.0 - q.x) * sz.x, 0.06) + step(q.y * sz.y, 0.07) + step((1.0 - q.y) * sz.y, 0.06) + (kind == 1.0 ? step(abs(q.x - 0.5) * sz.x, 0.035) : step(abs(q.y - 0.5) * sz.y, 0.03));
              if ((bar * fine + rim) > 0.5) {
                albedo = joinery;
                nn = n;
                rough = 0.45;
                glassMask = 0.0;
              }
            }
            if (glassMask > 0.5) {
              // vidro: reflexo (Fresnel) e, por trás, o quarto
              vec2 cellId = vec2(bay, fl) + floor(vAttr.rg * 0.37 + vAttr.b * 0.11) + floor(vWorld.xz * 0.013) * 31.0;
              float lamp;
              bool shop = kind == 3.0 || kind == 5.0;
              vec3 inside = room(cellId, vec3(h.xy, 0.0), normalize(vec3(d.xy, -d.z)), shop, cellM, lamp);
              vec3 Vw = -V;
              float NoV = clamp(dot(n, Vw), 0.0, 1.0);
              float F = 0.04 + 0.96 * pow(1.0 - NoV, 5.0);
              // vidros antigos ligeiramente ondulados (o reflexo mexe)
              vec3 wob = (T * (noise2(h.xy * 3.0 + cellId) - 0.5) + B * (noise2(h.xy * 3.0 - cellId) - 0.5)) * 0.05 * (kind < 2.0 ? 1.0 : 0.2);
              vec3 R = reflect(V, normalize(n + wob));
              vec3 refl = envSpec(R, 0.03) * mix(0.3, 1.0, smoothstep(-0.1, 0.12, R.y));
              vec3 dayIn = texture(irrMap, n).rgb * 0.12 * mix(1.0, 0.5, dz) + sunRadiance * 0.006 * sunIn;
              vec3 lampC = shop ? vec3(1.0, 0.88, 0.7) * 0.75 : mix(vec3(1.0, 0.7, 0.4), vec3(0.75, 0.82, 1.0), step(0.85, hash12(cellId + 3.1))) * (0.5 + 0.6 * hash12(cellId + 5.7));
              vec3 light = dayIn + lampC * lamp * mix(shop ? 0.16 : 0.0, 1.0, night);
              vec3 interior = inside * light;
              // cortinas de renda em muitas janelas de casa
              if (!shop && hash12(cellId + 8.0) > 0.55) {
                float lace = 0.5 + 0.3 * noise2(h.xy * 30.0) * fine;
                interior = mix(interior, vec3(0.9, 0.88, 0.82) * (dayIn * 1.3 + lampC * lamp * night * 0.7), lace * 0.4);
              }
              vec3 sunSpec = sunRadiance * sh * pow(max(dot(R, sunDir), 0.0), 900.0) * 30.0;
              occ = mix(1.0, 0.7, dz);
              vec3 c = mix(interior, refl * occ, F) + refl * 0.03 + sunSpec * F;
              gSSR = F * occ + 0.03;
              gl_FragColor = fogged(vec4(c, 0.15));
              return;
            }
            if (closedShop) {} else if (glassMask < 0.5 && kind == 2.0) {}
            occ = min(occ, mix(1.0, 0.75, dz));
          }
          done = true;
        }
        vec4 c = lit(albedo, nn, rough, metal, occ, emissive, sh);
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
      ${PHOTO}
      varying vec3 vNormal;
      varying vec3 vColor;
      void main() {
        if (inRoom(vWorld) > 0.5 || inMall(vWorld) > 0.5) discard;
        vec3 n = normalize(vNormal);
        vec2 uv = vec2(vWorld.x, -vWorld.z);
        mat3 tbn = mat3(vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, -1.0), n);
        tbn[0] = normalize(tbn[0] - n * dot(n, tbn[0]));
        tbn[1] = normalize(cross(n, tbn[0]));
        float urban = 1.0 - smoothstep(0.02, 0.08, distance(vColor, vec3(${URBAN.join(', ')})));
        float grass = 1.0 - smoothstep(0.02, 0.12, distance(vColor, vec3(0.3, 0.42, 0.2)));
        float forest = 1.0 - smoothstep(0.02, 0.1, distance(vColor, vec3(0.2, 0.3, 0.15)));
        float sand = 1.0 - smoothstep(0.02, 0.1, distance(vColor, vec3(0.72, 0.65, 0.5)));
        vec3 nA, nB, nC;
        // chão: lajes de granito nas praças, relva, areia; terra nas bordas
        vec4 slab = photoNT(TEX_SLAB, uv / 2.0, nA);
        vec4 gr = photoNT(TEX_GRASS, uv / 2.0, nB);
        vec4 c = mix(slab, gr, clamp(grass + forest, 0.0, 1.0));
        vec3 nts = normalize(mix(nA, nB, clamp(grass + forest, 0.0, 1.0)));
        c.rgb *= mix(vec3(1.0), vec3(0.75, 0.85, 0.7), forest);
        c.rgb *= mix(vec3(1.0), grassTint, clamp(grass + forest, 0.0, 1.0));
        // areia: só longe do rio; nas margens do Douro é pedra e lodo
        vec3 nS;
        vec4 bank = photoNT(TEX_ROCK, uv / 3.0, nS);
        float seaB = max(seaBeaches, 1.0 - smoothstep(seaBeachX - 60.0, seaBeachX + 60.0, vWorld.x));
        float dry = max(smoothstep(8.0, 14.0, vWorld.y), seaB);
        // a areia molhada (escura) só na beira da água (os últimos ~0,8 m: com 1,6 m, as praias baixas da Foz ficavam
        // todas castanhas)
        vec3 sandCol = vec3(0.5, 0.45, 0.35) * (0.8 + 0.3 * noise2(uv * 3.0)) * mix(0.62, 1.0, smoothstep(0.2, 0.8, vWorld.y) * seaB + (1.0 - seaB));
        vec4 sandC = mix(vec4(bank.rgb * vec3(0.55, 0.54, 0.5), bank.a), vec4(sandCol, 0.95), dry);
        c = mix(c, sandC, sand);
        nts = normalize(mix(nts, nS, sand * (1.0 - dry)));
        // a rebentação nas praias de mar: a espuma branca que sobe e desce na areia molhada junto à água
        float swash = sand * seaB * (1.0 - smoothstep(0.3, 1.0, vWorld.y)) * step(-0.3, vWorld.y);
        if (swash > 0.0) {
          float wave = sin(time * 0.9 + vWorld.x * 0.02 + vWorld.z * 0.013) * 0.5 + 0.5;
          float reach = 0.4 + wave * 1.1;
          float foam = smoothstep(0.35, 0.7, noise2(vWorld.xz * vec2(0.6, 0.6) + vec2(time * 0.15, -time * 0.1))) * (1.0 - smoothstep(reach - 0.12, reach, vWorld.y));
          c.rgb = mix(c.rgb, c.rgb * 0.7, swash * 0.5);
          c.rgb = mix(c.rgb, vec3(0.85, 0.87, 0.86), foam * swash);
        }
        // os quintais e lotes dos quarteirões: um mosaico de talhões (um por lote de ~7 m) de cimento, terra batida,
        // ladrilho cerâmico, mato e calçada, com a junta entre eles
        // (na borda com o pavimento, a cor de vértice fica a meio caminho: vale a mais perto, para não sair o branco
        // das lajes em triângulos)
        float dYard = distance(vColor, vec3(${YARD.join(', ')}));
        // (só perto da cor do quintal: a areia, a 0,29, apanhava metade do mosaico)
        float yard = (1.0 - smoothstep(0.1, 0.16, dYard)) * smoothstep(-0.02, 0.02, distance(vColor, vec3(${URBAN.join(', ')})) - dYard);
        urban *= 1.0 - yard;
        if (yard > 0.0) {
          // células irregulares (Voronoi de pontos a ~9 m): cada uma é um talhão
          vec2 q = vWorld.xz / 9.0;
          vec2 qi = floor(q);
          float d1 = 9.0, d2 = 9.0;
          vec2 cellP = qi;
          for (int oy = -1; oy <= 1; oy++)
            for (int ox = -1; ox <= 1; ox++) {
              vec2 g = qi + vec2(float(ox), float(oy));
              vec2 o = g + vec2(hash12(g), hash12(g + 17.3));
              float d = distance(q, o);
              if (d < d1) { d2 = d1; d1 = d; cellP = g; }
              else if (d < d2) d2 = d;
            }
          float pick = hash12(cellP + 3.7);
          // as manchas grandes puxam para o mesmo material (um quarteirão de terra, outro cimentado)
          pick = fract(pick * 0.6 + noise2(vWorld.xz * 0.012) * 0.55);
          vec3 nY;
          vec4 yc;
          if (pick < 0.42) {
            yc = photoNT(TEX_CONCRETE, uv / 2.5, nY);
            yc.rgb *= vec3(0.96, 0.95, 0.93) * (0.88 + 0.18 * hash12(cellP + 3.1));
          } else if (pick < 0.66) {
            yc = photoNT(TEX_ROCK, uv / 4.0, nY);
            yc.rgb *= vec3(0.9, 0.8, 0.66);
          } else if (pick < 0.86) {
            yc = photoNT(TEX_GRASS, uv / 2.0, nY);
            yc.rgb *= grassTint * vec3(0.78, 0.8, 0.62);
          } else if (pick < 0.95) {
            yc = photoNT(TEX_SLAB, uv / 0.9, nY);
            yc.rgb *= mix(vec3(0.72, 0.55, 0.45), vec3(0.7, 0.67, 0.62), step(0.5, hash12(cellP + 7.7)));
          } else {
            yc = photoNT(TEX_COBBLE, uv / 1.5, nY);
          }
          // o murete entre os talhões (uma linha fina e escura)
          float edge = 1.0 - smoothstep(0.0, 0.03, d2 - d1);
          yc.rgb *= 1.0 - 0.18 * edge;
          c = mix(c, yc, yard);
          nts = normalize(mix(nts, nY, yard));
        }
        // fora das praças e jardins (terrenos baldios, taludes): terra
        float other = clamp(1.0 - urban - grass - forest - sand - yard, 0.0, 1.0);
        vec3 nD;
        vec4 dirt = photoNT(TEX_ROCK, uv / 4.0, nD);
        c = mix(c, vec4(dirt.rgb * vec3(0.95, 0.88, 0.78), dirt.a), other * 0.7);
        // escarpas: o granito das encostas do Douro (projeção nos dois eixos verticais)
        float rock = smoothstep(0.82, 0.62, n.y);
        if (rock > 0.0) {
          vec2 uvx = vec2(vWorld.z, vWorld.y), uvz = vec2(vWorld.x, vWorld.y);
          float wx = abs(n.x) / (abs(n.x) + abs(n.z) + 1e-4);
          vec4 rx = photoNT(TEX_ROCK, uvx / 3.0, nC);
          vec3 nC2;
          vec4 rz = photoNT(TEX_ROCK, uvz / 3.0, nC2);
          vec4 r = mix(rz, rx, wx);
          vec3 rn = normalize(mix(nC2, nC, wx));
          // junto ao rio as escarpas são muralha de cais (cantaria de granito); mais acima, rocha
          float quay = 1.0 - smoothstep(9.0, 14.0, vWorld.y);
          vec3 nQ, nQ2;
          vec4 qx = photoNT(TEX_ASHLAR, uvx / 2.1, nQ), qz = photoNT(TEX_ASHLAR, uvz / 2.1, nQ2);
          vec4 q = mix(qz, qx, wx);
          r = mix(vec4(r.rgb * 0.62 * vec3(0.95, 0.93, 0.9), r.a), vec4(q.rgb * 0.75, q.a), quay);
          rn = normalize(mix(rn, normalize(mix(nQ2, nQ, wx)), quay));
          // a linha da maré: limo escuro e verde junto à água
          r.rgb *= mix(vec3(1.0), vec3(0.35, 0.4, 0.3), smoothstep(2.2, 0.2, vWorld.y));
          // as escarpas altas (os penhascos de granito do Rio): cinzento claro com as listras escuras da água que
          // escorre, ao comprido da encosta
          float high = smoothstep(25.0, 60.0, vWorld.y) * smoothstep(0.7, 0.45, n.y);
          if (high > 0.0) {
            float streak = noise2(vec2(dot(vWorld.xz, normalize(vec2(-n.z, n.x) + 1e-4)) * 0.35, vWorld.y * 0.015));
            vec3 granite = vec3(0.5, 0.485, 0.46) * (0.75 + 0.35 * noise2(vWorld.xz * 0.05 + vWorld.y * 0.03));
            granite *= mix(1.0, 0.55, smoothstep(0.55, 0.8, streak));
            r.rgb = mix(r.rgb, granite * (0.55 + 0.6 * r.rgb / max(dot(r.rgb, vec3(0.33)), 0.05) * 0.3), high);
          }
          c = mix(c, r, rock);
          nts = normalize(mix(nts, rn, rock));
        }
        // variação grande (manchas) e o lodo abaixo da água
        c.rgb *= 0.85 + 0.3 * noise2(vWorld.xz * 0.02);
        c.rgb = mix(c.rgb, vec3(0.12, 0.11, 0.09), smoothstep(0.3, -1.0, vWorld.y));
        vec3 nn = normalize(tbn * nts);
        gl_FragColor = fogged(lit(c.rgb, nn, c.a, 0.0, 1.0, vec3(0.0), sunShadow(vWorld, n)));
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
      ${PHOTO}
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec4 vAttr;
      float line(float x, float c, float w) {
        float aa = fwidth(x) * 1.2;
        return 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, abs(x - c));
      }
      uniform float walkStyle;
      uniform float cycleYellow;
      uniform vec3 waveZones[4];
      float inWaves(vec2 p) {
        float k = 0.0;
        for (int i = 0; i < 4; i++) if (waveZones[i].z > 0.0) k = max(k, step(distance(p, waveZones[i].xy), waveZones[i].z));
        return k;
      }
      void main() {
        if (inRoom(vWorld) > 0.5) discard;
        vec3 n = normalize(vNormal);
        vec4 at = floor(vAttr + 0.5);
        float cls = at.x, flags = at.y, lanes = max(1.0, mod(at.z, 16.0)), width = max(1.0, at.w / 4.0);
        // a ciclofaixa pintada (bits 16 e 32 das faixas): à esquerda (u = 1) e à direita (u = 0) do sentido da via
        bool cycleL = mod(floor(at.z / 16.0), 2.0) >= 1.0, cycleR = mod(floor(at.z / 32.0), 2.0) >= 1.0;
        // os caminhos pedonais asfaltados (64) e partilhados com as bicicletas (128)
        bool pavedWalk = mod(floor(at.z / 64.0), 2.0) >= 1.0, sharedBike = mod(floor(at.z / 128.0), 2.0) >= 1.0;
        bool oneway = mod(flags, 2.0) >= 1.0;
        bool cobble = mod(floor(flags / 2.0), 2.0) >= 1.0;
        bool sidewalk = mod(floor(flags / 4.0), 2.0) >= 1.0;
        bool streetTram = mod(floor(flags / 32.0), 2.0) >= 1.0;
        bool curb = mod(floor(flags / 64.0), 2.0) >= 1.0;
        float across = vUv.x * width;
        float along = vUv.y;
        vec2 ruv = vec2(across, along);
        vec3 nts = vec3(0.0, 0.0, 1.0);
        vec4 m;
        float rough;
        vec3 albedo;
        if (cls == ${ROAD.crossing}.0) {
          // passadeira: faixas brancas de 50 cm (só a tinta: o piso de baixo vê-se por entre elas)
          float fx = fract(across / 1.0 + 0.25);
          float aa = fwidth(across) * 1.5;
          float st = smoothstep(0.5 - aa, 0.5 + aa, fx) * step(0.35, across) * step(across, width - 0.35);
          float worn = smoothstep(0.25, 0.6, noise2(ruv * vec2(1.3, 2.7)) + noise2(ruv * 9.0) * 0.3);
          if (st * (0.3 + 0.7 * worn) < 0.5) discard;
          m = photo(TEX_ASPHALT, ruv / 3.0, nts);
          albedo = vec3(0.8, 0.79, 0.75) * (0.85 + 0.15 * m.rgb / max(dot(m.rgb, vec3(0.33)), 0.01) * 0.3);
          rough = 0.6;
          nts = normalize(mix(nts, vec3(0.0, 0.0, 1.0), 0.7));
        } else if (curb) {
          // lancis de granito
          m = photo(TEX_SLAB, vec2(along / 1.1, across * 0.6), nts);
          albedo = m.rgb * 1.05 * (0.92 + 0.16 * hash12(vec2(floor(along / 1.1), 3.0)));
          rough = m.a;
          float joint = line(fract(along / 1.1), 0.0, 0.03);
          albedo *= 1.0 - joint * 0.5;
        } else if (cobble && !sidewalk && (cls == ${ROAD.footway}.0 || cls == ${ROAD.pedestrian}.0)) {
          // caminhos de paralelos (o cais, as escadinhas da Ribeira)
          m = photoNT(TEX_COBBLE, ruv / 2.4, nts);
          albedo = m.rgb * 0.95;
          rough = m.a;
        } else if (pavedWalk && !sidewalk && (cls == ${ROAD.footway}.0 || cls == ${ROAD.pedestrian}.0)) {
          // caminho asfaltado (a volta da Lagoa, os parques): asfalto cinzento e, se é partilhado, a linha tracejada
          m = photoNT(TEX_ASPHALT, ruv / 3.0, nts);
          albedo = m.rgb * 1.08;
          rough = m.a;
          if (sharedBike && width > 2.5) albedo = mix(albedo, vec3(0.8, 0.79, 0.74), line(across, width * 0.5, 0.1) * step(fract(along / 4.0), 0.5) * 0.9);
        } else if (sidewalk || cls == ${ROAD.footway}.0 || cls == ${ROAD.pedestrian}.0 || cls == ${ROAD.steps}.0) {
          // calçada portuguesa: cubos de calcário; as ondas de basalto só onde as há (Copacabana, Ipanema)
          vec2 q = sidewalk ? vec2(vUv.x * 2.0, along) : ruv;
          m = photoNT(TEX_CALCADA, q / 0.9, nts);
          float wave = sin(q.y * 0.9 + sin(q.x * 1.7) * 1.4);
          float waveAa = fwidth(wave) + 0.02;
          float dark = smoothstep(0.72 - waveAa, 0.72 + waveAa, wave) * (1.0 - smoothstep(0.95 - waveAa, 0.95 + waveAa, wave)) * (sidewalk ? inWaves(vWorld.xz) : 0.0);
          albedo = mix(m.rgb * 1.08, m.rgb * vec3(0.2, 0.2, 0.22), dark);
          rough = mix(m.a, m.a * 0.8, 0.3);
          if (sidewalk && walkStyle > 0.5) {
            // o Porto: passeios de cubos de granito cinzento (a maioria), de lajes de granito ou de calçada branca, por
            // zona de 160 m (a mesma rua não muda a cada passo)
            float pick = hash12(floor(vWorld.xz / 160.0) + 17.0);
            if (pick < 0.55) {
              vec3 n2;
              vec4 s = photoNT(TEX_COBBLE, q / 1.15, n2);
              albedo = s.rgb * vec3(0.98, 0.98, 1.0) * 1.08;
              rough = s.a;
              nts = n2;
            } else if (pick < 0.85) {
              vec3 n2;
              vec4 s = photoNT(TEX_SLAB, vec2(q.x * 0.5, q.y) / 1.6, n2);
              albedo = s.rgb;
              rough = s.a;
              nts = n2;
            }
          }
          if (cls == ${ROAD.pedestrian}.0 && !sidewalk) {
            vec3 n2;
            vec4 s = photoNT(TEX_SLAB, ruv / 2.0, n2);
            albedo = s.rgb;
            rough = s.a;
            nts = n2;
          }
          if (cls == ${ROAD.steps}.0) albedo *= 1.0 - 0.45 * line(fract(along / 0.32), 0.0, 0.06);
        } else if (cls == ${ROAD.rail}.0 || (cls == ${ROAD.tram}.0 && !streetTram)) {
          float mid = width * 0.5;
          m = photoNT(TEX_ROCK, ruv / 1.2, nts);
          vec3 ballast = m.rgb * 0.6;
          float sleeper = step(fract(along / 0.6), 0.4) * step(abs(across - mid), 1.3);
          albedo = mix(ballast, vec3(0.22, 0.17, 0.12), sleeper);
          float rails = max(line(across, mid - 0.72, 0.09), line(across, mid + 0.72, 0.09));
          albedo = mix(albedo, vec3(0.5, 0.48, 0.46), rails);
          rough = mix(0.95, 0.25, rails);
        } else if (cobble) {
          // paralelos de granito
          m = photoNT(TEX_COBBLE, ruv / 2.4, nts);
          albedo = m.rgb;
          rough = m.a * 0.92;
        } else {
          // asfalto com as marcas
          m = photoNT(TEX_ASPHALT, ruv / 3.0, nts);
          albedo = m.rgb;
          rough = m.a;
          // pistas (as vias "autoestrada" de 30 m ou mais) e caminhos de circulação (as "de serviço" de 15 m ou mais)
          // dos aeroportos: o betão claro e as marcas (vistas de cima eram asfalto liso)
          bool runway = cls == ${ROAD.motorway}.0 && width >= 30.0;
          bool taxiway = cls == ${ROAD.service}.0 && width >= 15.0;
          if (runway || taxiway) {
            albedo = vec3(dot(albedo, vec3(0.333))) * (runway ? 2.0 : 1.35) * vec3(1.0, 0.99, 0.96);
            float pp = 0.0;
            if (runway) {
              pp = line(across, width * 0.5, 0.9) * step(fract(along / 50.0), 0.6);
              pp = max(pp, max(line(across, 1.2, 0.9), line(across, width - 1.2, 0.9)));
              // as barras da zona de toque, aos pares, a cada 150 m
              float tzc = step(fract(along / 150.0), 0.15);
              pp = max(pp, max(line(across, width * 0.5 - 6.0, 1.8), line(across, width * 0.5 + 6.0, 1.8)) * tzc);
            }
            pp *= 0.7 + 0.3 * smoothstep(0.3, 0.7, noise2(ruv * vec2(0.8, 0.2)));
            albedo = mix(albedo, vec3(0.82, 0.81, 0.77), pp * 0.92);
            if (taxiway) albedo = mix(albedo, vec3(0.85, 0.64, 0.1), line(across, width * 0.5, 0.3) * 0.9);
          } else if (cls <= ${ROAD.tertiary}.0 || lanes >= 2.0) {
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
            paint *= 0.55 + 0.45 * smoothstep(0.3, 0.7, noise2(ruv * vec2(2.0, 0.5)));
            albedo = mix(albedo, vec3(0.8, 0.79, 0.74), paint * 0.92);
            rough = mix(rough, 0.6, paint);
            nts = normalize(mix(nts, vec3(0.0, 0.0, 1.0), paint));
          }
          if (cls == ${ROAD.cycleway}.0) {
            // ciclovia: asfalto vermelho (o das ciclovias do Porto e do Rio), com a linha do meio tracejada e as das
            // bordas
            albedo = vec3(dot(m.rgb, vec3(0.333))) * vec3(1.85, 0.62, 0.48);
            float cp = max(line(across, 0.18, 0.1), line(across, width - 0.18, 0.1));
            float cm = width > 1.8 ? line(across, width * 0.5, 0.1) * step(fract(along / 3.0), 0.5) : 0.0;
            float wear = 0.6 + 0.4 * smoothstep(0.3, 0.7, noise2(ruv * vec2(2.0, 0.5)));
            albedo = mix(albedo, vec3(0.8, 0.79, 0.74), cp * wear * 0.9);
            // a do meio: branca no Porto, amarela no Rio
            albedo = mix(albedo, mix(vec3(0.8, 0.79, 0.74), vec3(0.85, 0.66, 0.1), cycleYellow), cm * wear * 0.9);
          }
          // rodados escurecidos (óleo e borracha) e remendos
          float lanesC = width / lanes;
          float tyre = (1.0 - smoothstep(0.25, 0.6, abs(fract(across / lanesC) - 0.28) * lanesC)) + (1.0 - smoothstep(0.25, 0.6, abs(fract(across / lanesC) - 0.72) * lanesC));
          albedo *= 1.0 - tyre * 0.15 * (0.6 + 0.4 * noise2(ruv * 0.3));
          float stain = smoothstep(0.62, 0.66, noise2(vWorld.xz * 0.08));
          albedo *= 1.0 - stain * 0.15;
          // remendos: a cada ~30 m, num terço dos troços, um retângulo de asfalto mais novo (mais escuro) ou mais velho
          // (mais claro) com a junta à volta (as valas da água, do gás e dos cabos)
          if (!runway && !taxiway && cls <= ${ROAD.service}.0) {
            float ps = floor(along / 30.0);
            float ph = hash12(vec2(ps, width * 3.1));
            if (ph < 0.35) {
              vec2 pc = vec2(hash12(vec2(ps, 1.7)) * width, ps * 30.0 + 5.0 + hash12(vec2(ps, 2.9)) * 20.0);
              vec2 phs = vec2(0.6 + hash12(vec2(ps, 4.3)) * 1.4, 1.0 + hash12(vec2(ps, 5.1)) * 3.5);
              vec2 pd = abs(ruv - pc) - phs;
              float inside = step(max(pd.x, pd.y), 0.0);
              float seam = (1.0 - smoothstep(0.0, 0.06, abs(max(pd.x, pd.y)))) * step(max(pd.x, pd.y), 0.06);
              albedo *= mix(1.0, ph < 0.2 ? 0.72 : 1.18, inside);
              albedo *= 1.0 - seam * 0.45;
            }
          }
          // a ciclofaixa: 1,6 m de asfalto vermelho junto ao lancil, com a linha branca do lado dos carros
          if ((cycleL || cycleR) && width >= 6.0 && !runway && !taxiway) {
            float dr = cycleR ? across : 1e3, dl = cycleL ? width - across : 1e3;
            float dc = min(dr, dl);
            if (dc < 1.6) albedo = vec3(dot(albedo, vec3(0.333))) * vec3(1.85, 0.62, 0.48);
            float cl = line(dc, 1.62, 0.15) * (0.7 + 0.3 * smoothstep(0.3, 0.7, noise2(ruv * vec2(2.0, 0.5))));
            albedo = mix(albedo, vec3(0.8, 0.79, 0.74), cl * 0.92);
          }
          // tampas de esgoto: uma a cada ~38 m, no meio de uma faixa sorteada (ferro fundido com o aro e a grelha
          // em losango, mais lisa que o asfalto: brilha molhada)
          if (!runway && !taxiway && cls <= ${ROAD.service}.0 && width > 4.0) {
            float sg = floor(along / 38.0);
            float ln = floor(hash12(vec2(sg, width)) * lanes);
            vec2 mc = vec2((ln + 0.5) * lanesC + (hash12(vec2(sg, 3.1)) - 0.5) * 0.8, sg * 38.0 + 10.0 + hash12(vec2(sg, 7.7)) * 18.0);
            vec2 md = ruv - mc;
            float dd = length(md);
            if (dd < 0.4) {
              float rim = smoothstep(0.3, 0.32, dd);
              float lattice = step(0.5, fract((md.x + md.y) * 7.0)) * step(0.5, fract((md.x - md.y) * 7.0));
              vec3 iron = rim > 0.5 ? vec3(0.15, 0.146, 0.14) : vec3(0.075, 0.072, 0.068) * (1.0 + 0.7 * lattice);
              albedo = iron;
              rough = rim > 0.5 ? 0.45 : 0.6 - 0.25 * lattice;
              nts = normalize(vec3(md * (rim > 0.5 ? 0.0 : 0.6 * (lattice - 0.5)), 1.0));
            }
          }
          if (streetTram || cls == ${ROAD.tram}.0) {
            float mid = width * 0.5;
            float rails = max(line(across, mid - 0.72, 0.07), line(across, mid + 0.72, 0.07));
            albedo = mix(albedo, vec3(0.5, 0.49, 0.47), rails);
            rough = mix(rough, 0.2, rails);
          }
        }
        // sargetas: a água corre junto ao lancil (mais escuro e liso)
        float gutter = (1.0 - smoothstep(0.0, 0.45, min(across, width - across))) * (sidewalk || curb ? 0.0 : 1.0);
        albedo *= 1.0 - gutter * 0.25;
        rough = mix(rough, rough * 0.7, gutter);
        mat3 tbn = cotangentFrame(n, vWorld, ruv);
        vec3 nn = normalize(tbn * nts);
        gl_FragColor = fogged(lit(albedo, nn, rough, 0.0, 1.0, vec3(0.0), sunShadow(vWorld, n)));
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/* ------------------------------------------------------------------ objetos com cor por vértice */

/**
 * Árvores, candeeiros, carros e o boneco: cor por vértice, com ou sem instâncias; `glow` acende à noite e
 * `surf` diz que superfície é (0 baço, 1 pintura de carro, 2 vidro, 3 metal cromado, 4 folhagem).
 */
export function propMaterial(opts: { sway?: boolean; dynamic?: boolean; indoor?: boolean; mall?: boolean } = {}): THREE.ShaderMaterial {
  const defines: Record<string, number> = {};
  if (opts.indoor) defines.INDOOR = 1;
  // MALL: o interior do shopping (world/mall.ts), iluminado por igual pelas luminárias do teto, de dia e de noite
  if (opts.mall) defines.MALL = 1;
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
      varying float vPhase;
      void main() {
        vec3 p = position;
        vColor = color;
        vGlow = glow;
        vSurf = surf;
        vPhase = 0.0;
        mat3 nm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          nm = nm * mat3(instanceMatrix);
          // fase do semáforo: os dois do mesmo cruzamento ficam em oposição
          vPhase = fract(floor(instanceMatrix[3].x / 6.0) * 0.137 + floor(instanceMatrix[3].z / 6.0) * 0.291) + step(0.0, instanceMatrix[0].x) * 0.5;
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
      varying float vPhase;
      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        float s = floor(vSurf + 0.5);
        if (s == 5.0) {
          // luzes do semáforo: ciclo de 40 s (verde, amarelo, vermelho), acesas de dia e de noite
          float ph = fract(time / 40.0 + vPhase);
          bool red = vColor.r > 0.9 && vColor.g < 0.3, amber = vColor.r > 0.9 && vColor.g > 0.3, green = vColor.g > 0.9;
          float on = green ? step(ph, 0.45) : (amber ? step(0.45, ph) * step(ph, 0.52) : step(0.52, ph));
          vec3 c = vColor * (0.03 + on * 9.0);
          gl_FragColor = fogged(vec4(c, 0.0));
          return;
        }
        float rough = 0.7, metal = 0.0;
        vec3 albedo = vColor;
        if (s == 1.0) rough = 0.22;
        else if (s == 2.0) rough = 0.04;
        else if (s == 3.0) { rough = 0.25; metal = 1.0; }
        else if (s == 4.0) {
          // folhagem: variação de folha a folha e a luz que atravessa
          albedo *= 0.75 + 0.5 * noise2(vWorld.xz * 2.7 + vWorld.y * 1.9);
          rough = 0.75;
        } else if (s == 7.0) {
          // pedra polida em placas de 1,2 m (o chão do shopping): dois tons alternados, a junta fina e um veio
          vec2 q = vWorld.xz / 1.2;
          vec2 f = fract(q);
          float jt = step(0.03, f.x) * step(0.03, f.y);
          float alt = mod(floor(q.x) + floor(q.y), 2.0);
          albedo *= mix(0.86, 1.0, alt) * (0.93 + 0.14 * noise2(vWorld.xz * 0.9)) * mix(0.55, 1.0, jt);
          rough = 0.12;
        } else if (s == 8.0) {
          // betão do estacionamento: manchas, o desgaste das rodas e as juntas de 6 m
          vec2 f = fract(vWorld.xz / 6.0);
          float jt = step(0.006, f.x) * step(0.006, f.y);
          albedo *= (0.8 + 0.3 * noise2(vWorld.xz * 0.35)) * (0.9 + 0.1 * noise2(vWorld.xz * 3.1)) * mix(0.6, 1.0, jt);
          rough = 0.85;
        } else if (s == 6.0) {
          // sebe aparada: folhas miúdas em tufos, com fundos escuros entre eles, e a normal de cada tufo
          vec3 q = vWorld * 15.0;
          float f = noise2(q.xz + q.y * 0.71) * 0.35 + noise2(q.zy * 1.3 + q.x * 0.53) * 0.35 + noise2(q.xy * 2.7 + q.z * 0.37) * 0.3;
          float g = noise2(vWorld.xz * 2.3 + vWorld.y * 1.7);
          albedo *= 0.35 + 1.15 * f * f * (0.75 + 0.5 * g);
          n = normalize(n + (vec3(noise2(q.xy * 0.9), noise2(q.yz * 1.1), noise2(q.zx * 0.8)) - 0.5) * 1.2);
          rough = 0.8;
        }
        float sh = sunShadow(vWorld, n);
        #ifdef MALL
          // as luminárias do teto: uma luz quente que vem de cima, igual em todo o lado (mais nas faces viradas para cima)
          vec4 c = lit(albedo, n, rough, metal, 0.2, albedo * vec3(1.0, 0.95, 0.86) * (1.0 + 0.2 * max(n.y, 0.0) + 0.15 * max(-n.y, 0.0)) * 1.05, sh);
        #elif defined(INDOOR)
          // lá dentro: o céu entra pouco (só pela montra) e as luzes estão sempre acesas
          vec4 c = lit(albedo, n, rough, metal, 0.35, vec3(0.0), sh);
        #else
          vec4 c = lit(albedo, n, rough, metal, 1.0, vec3(0.0), sh);
        #endif
        if (s == 4.0 || s == 6.0) c.rgb += albedo * sunRadiance * sh * 0.12 * max(dot(-n, sunDir) + 0.4, 0.0);
        // tinta de carro: verniz por cima (segundo lóbulo)
        if (s == 1.0) {
          vec3 V = normalize(cameraPosition - vWorld);
          float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0);
          c.rgb += envSpec(reflect(-V, n), 0.02) * F * 0.8;
          gSSR = max(gSSR, F * 0.8);
        }
        #ifdef INDOOR
          c.rgb += vColor * vGlow * 4.0;
        #else
          // (as lanternas, glow 1, muito mais: o bloom faz-lhes o halo das fotos de noite; os painéis, 0,8, ficam)
          c.rgb += vColor * night * (vGlow * 6.0 + step(0.95, vGlow) * 16.0);
        #endif
        #ifdef DYNAMIC
          c.a += 2.0;
        #endif
        gl_FragColor = fogged(c);
      }`
  });
}

/* ------------------------------------------------------------------ água */

/** A água: a dos blocos (rios, lagos, o mar junto à costa) e, com `sea`, o plano do mar que segue a câmara (só onde o
 * mapa geral diz que há mar). */
export function waterMaterial(opts: { sea?: boolean; wet?: boolean; stream?: boolean } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: U,
    // WET: a água interior, cortada onde o atributo `wet` interpolado fica abaixo de 0,5 (a beira, ver chunkview.ts)
    // STREAM: os cursos estreitos em fita, rasos e turvos (o verde-acastanhado dos ribeiros; com o tom do Douro saíam
    // pretos)
    defines: { ...(opts.sea ? { SEA_PLANE: 1 } : {}), ...(opts.wet ? { WET: 1 } : {}), ...(opts.stream ? { STREAM: 1 } : {}) },
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      #ifdef WET
      attribute float wet;
      varying float vWet;
      #endif
      #ifdef STREAM
      attribute vec2 flow;
      varying vec2 vFlow;
      #endif
      void main() {
        vec3 p = position;
        #ifdef WET
        vWet = wet;
        #endif
        #ifdef STREAM
        vFlow = flow;
        #endif
        ${VERT_TAIL}
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      vec2 wave(vec2 p, vec2 dir, float freq, float speed, float amp) {
        float ph = dot(p, dir) * freq + time * speed;
        return dir * cos(ph) * freq * amp;
      }
      #ifdef WET
      varying float vWet;
      #endif
      #ifdef STREAM
      varying vec2 vFlow;
      #endif
      void main() {
        #ifdef WET
        if (vWet < 0.5) discard;
        #endif
        float dist = length(vWorld - cameraPosition);
        // as cristas torcidas por ruído (duas ondas regulares cruzadas fazem um xadrez ao longe)
        vec2 p = vWorld.xz + (vec2(noise2(vWorld.xz * 0.02), noise2(vWorld.xz * 0.02 + 17.0)) - 0.5) * 14.0;
        #ifdef STREAM
        // a corrente: as ondas descem o rio (0,9 m/s)
        p -= normalize(vFlow + 1e-4) * time * 0.9;
        #endif
        // as ondas pequenas somem ao longe (senão cintilam); as grandes também, mais longe, e a superfície fica
        // mais áspera no lugar delas (a média das ondas que já não cabem num pixel)
        float fine = 1.0 - smoothstep(60.0, 400.0, dist);
        float big = 1.0 - smoothstep(150.0, 700.0, dist);
        vec2 g = (wave(p, normalize(vec2(1.0, 0.3)), 0.21, 1.3, 0.25)
               + wave(p, normalize(vec2(-0.4, 1.0)), 0.37, 1.9, 0.14)) * big
               + ((vec2(noise2(vWorld.xz * 0.035 + time * 0.05), noise2(vWorld.xz * 0.035 + 31.0 - time * 0.04)) - 0.5) * 0.09
                  + (vec2(noise2(vWorld.xz * 0.009 + 5.0), noise2(vWorld.xz * 0.009 + 47.0)) - 0.5) * 0.05) * (1.0 - big)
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
        vec3 refl = envSpec(R, mix(0.06, 0.14, 1.0 - big));
        // a água funda da cidade (o Douro verde-escuro, o mar do Rio azul-esverdeado), com a luz do céu a entrar
        vec3 deep = waterTint * (texture(irrMap, vec3(0.0, 1.0, 0.0)).rgb * 2.0 + sunRadiance * max(sunDir.y, 0.0) * 0.05);
        // a água rasa junto às praias: turquesa sobre a areia, e a areia quase à vista na beira
        float foam = 0.0;
        if (shallowRect.z > 1.0) {
          vec2 suv = (vWorld.xz - shallowRect.xy) / shallowRect.zw;
          bool inMap = suv.x > 0.0 && suv.y > 0.0 && suv.x < 1.0 && suv.y < 1.0;
          // em terra (longe do mar) o plano do mar não existe: os buracos abaixo do nível do mar não se enchem de água
          #ifdef SEA_PLANE
          if (inMap && texture(shallowTex, suv).g < 0.1) discard;
          #endif
          float sh0 = inMap ? texture(shallowTex, suv).r : 0.0;
          vec3 light = texture(irrMap, vec3(0.0, 1.0, 0.0)).rgb * 2.0 + sunRadiance * max(sunDir.y, 0.0) * 0.05;
          vec3 turq = shallowTint * light;
          vec3 sandy = vec3(0.4, 0.5, 0.38) * light;
          // (a areia à vista só a meio: por inteiro, a beira dela marcava as células da máscara)
          deep = mix(deep, mix(turq, sandy, smoothstep(0.6, 1.0, sh0) * 0.5), smoothstep(0.0, 0.7, sh0));
          // a arrebentação (só no mar; sh0 vai de 0 a 140 m da areia a 1 na beira): faixas de espuma que vêm para a
          // praia, rotas pelo ruído, e a espuma da beira sempre lá; ao longe somem (cintilavam)
          #ifdef SEA_PLANE
          float fNoise = noise2(vWorld.xz * 0.045 + vec2(time * 0.02, 0.0));
          float fPhase = sh0 * 5.0 - time * 0.22 + fNoise * 0.9;
          float fBand = pow(0.5 + 0.5 * sin(fPhase * 6.2832), 14.0) * smoothstep(0.5, 0.85, sh0) * smoothstep(0.2, 0.5, noise2(vWorld.xz * 0.025 + vec2(time * 0.01)));
          float fEdge = smoothstep(0.86, 0.97, sh0) * (0.55 + 0.45 * noise2(vWorld.xz * 0.3 + vec2(time * 0.15)));
          foam = clamp(max(fBand, fEdge), 0.0, 1.0) * (1.0 - smoothstep(250.0, 900.0, dist));
          #endif
        }
        #ifdef STREAM
        deep = vec3(0.13, 0.14, 0.08) * (texture(irrMap, vec3(0.0, 1.0, 0.0)).rgb * 2.0 + sunRadiance * max(sunDir.y, 0.0) * 0.06);
        #endif
        vec3 c = mix(deep, refl, F);
        // a espuma é branca e fosca (sem o brilho do sol)
        c = mix(c, vec3(0.9, 0.92, 0.93) * (texture(irrMap, vec3(0.0, 1.0, 0.0)).rgb * 2.0 + sunRadiance * max(sunDir.y, 0.0) * 0.06), foam * 0.85);
        float sh = sunShadow(vWorld, vec3(0.0, 1.0, 0.0));
        vec3 H = normalize(V + sunDir);
        float a2 = mix(0.004, 0.02, 1.0 - big);
        float d = pow(max(dot(n, H), 0.0), 2.0) * (a2 - 1.0) + 1.0;
        c += sunRadiance * sh * F * min(a2 / (PI * d * d), 300.0) * 0.25 * (1.0 - foam);
        gWater = true;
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
/* o céu visível lê a atmosfera do cubo do ambiente (que é feito sem nuvens) e só calcula, por píxel, as
   nuvens, o sol e as estrelas */
uniform samplerCube envSky;
uniform float visible;
/* o céu encoberto (0-1): cinzento, mais claro no alto (o céu nublado da CIE), sem sol */
uniform float overcast;
uniform float rain;
${SKY_SEEN}

const float R_E = 6360e3, R_A = 6420e3;
const vec3 BETA_R = vec3(5.8e-6, 13.5e-6, 33.1e-6);
const float BETA_M = 28e-6;
const vec3 BETA_O = vec3(0.65e-6, 1.881e-6, 0.085e-6) * 1.6;
const float H_R = 7994.0, H_M = 1500.0;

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
  vec2 q = p * 0.0002 + vec2(time * 0.0016, time * 0.0007);
  // cúmulos: massas grandes com bordos definidos e couve-flor por cima
  float base = fbm(q);
  float n = base + 0.3 * fbm(q * 3.7 - time * 0.002) - 0.16;
  return smoothstep(1.0 - cloudCover, 1.0 - cloudCover + 0.11, n);
}

/** O céu numa direção: atmosfera, nuvens, sol e estrelas; o chão abaixo do horizonte é a luz que ele devolve. */
vec3 skyColor(vec3 rd, bool disk) {
  vec3 dir = rd;
  dir.y = max(dir.y, 0.015);
  dir = normalize(dir + vec3(0.0, 0.0001, 0.0));
  vec3 moonDir = normalize(vec3(-sunDir.x, abs(sunDir.y) + 0.35, -sunDir.z));
  vec3 c;
  if (visible > 0.5) c = textureLod(envSky, dir, 0.0).rgb;
  else {
    // a atmosfera de uma só dispersão escurece nos últimos graus (a luz que se perde no caminho comprido): abaixo de
    // 3,4° fica a cor de 3,4°, e o clarear do horizonte (hz) faz o resto. Sem isto havia uma faixa cinzenta escura
    // logo acima da linha do horizonte
    vec3 sd = normalize(vec3(dir.x, max(dir.y, 0.06), dir.z));
    c = scatter(sd, sunDir, sunPower) + scatter(sd, moonDir, moonPower);
    // dispersão múltipla (aproximada): perto do horizonte o céu fica mais claro e menos saturado
    float hz = exp(-dir.y * 4.0);
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    vec3 zen = scatter(vec3(0.0, 1.0, 0.0), sunDir, sunPower);
    c = mix(c, vec3(lum) * vec3(0.92, 0.97, 1.06) * 1.25 + zen * 0.35, hz * 0.75 * smoothstep(-0.05, 0.15, sunDir.y));
    // a névoa de calor de uma cidade de dia: o azul fica mais claro e menos saturado em todo o céu (o zénite azul-
    // marinho da atmosfera limpa não é o céu das fotos)
    float lum2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(c, vec3(lum2) * vec3(0.95, 0.98, 1.04) * 1.15, 0.1 * smoothstep(0.0, 0.3, sunDir.y));
    if (overcast > 0.0) {
      // céu nublado: L(θ) = Lz (1 + 2 sen θ) / 3, com Lz ~2,4 vezes o zénite limpo (a luz do sol espalhada nas
      // nuvens), mais escuro quanto mais chove
      float zl = dot(zen, vec3(0.2126, 0.7152, 0.0722)) + 0.002 * moonPower;
      vec3 grey = vec3(zl * 2.4 * (1.0 + 2.0 * dir.y) / 3.0) * vec3(0.93, 0.96, 1.0) * (1.0 - 0.4 * rain);
      c = mix(c, grey, overcast * 0.92);
    }
  }
  // poluição luminosa da cidade, no horizonte
  // (mais forte e mais alta: nas fotos de noite o céu da cidade é castanho-alaranjado junto aos prédios, não azul)
  c += vec3(1.0, 0.55, 0.25) * 0.03 * moonPower / max(moonPower, 1e-6) * step(sunPower, 0.5) * (exp(-dir.y * 6.0) + 0.25 * exp(-dir.y * 1.5));
  float sunUp = smoothstep(-0.03, 0.02, sunDir.y);
  if (disk) {
    // o céu que se vê (não a luz do ambiente)
    c = skySeen(c);
    float mu = dot(rd, sunDir);
    c += vec3(1.0, 0.95, 0.85) * smoothstep(0.99995, 0.99999, mu) * 600.0 * sunUp * sunPower / 20.0 * (1.0 - overcast);
    float mm = dot(rd, moonDir);
    c += vec3(0.9, 0.92, 1.0) * smoothstep(0.99985, 0.99992, mm) * 3.0 * (1.0 - sunUp) * (1.0 - overcast);
    // estrelas
    vec3 q = floor(rd * 420.0);
    float star = step(0.9968, h13(q)) * (1.0 - sunUp) * (1.0 - overcast) * smoothstep(0.05, 0.3, rd.y) * (0.5 + 0.5 * sin(time * 2.0 + h13(q + 1.0) * 30.0));
    // (poucas: a luz da cidade apaga quase todas)
    c += vec3(star) * 0.016;
  }
  // nuvens: uma camada a 1500 m, iluminada pelo sol (com sombra própria) e pelo céu
  if (visible > 0.5 && rd.y > 0.0 && cloudCover > 0.01) {
    float t = (1500.0 - camPos.y) / max(rd.y, 0.02);
    vec2 p = camPos.xz + rd.xz * t;
    float d = cloudAt(p);
    if (d > 0.0) {
      vec3 L = sunDir.y > -0.05 ? sunDir : moonDir;
      float toward = cloudAt(p + L.xz / max(L.y, 0.12) * 160.0) + cloudAt(p + L.xz / max(L.y, 0.12) * 380.0) * 0.6;
      float mu = dot(rd, L);
      float g = 0.55;
      float hg = (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
      vec3 sunT = sunDir.y > -0.05 ? vec3(1.0, 0.97, 0.92) * sunPower * 0.05 * smoothstep(-0.05, 0.25, L.y) + vec3(1.0, 0.45, 0.2) * sunPower * 0.05 * (1.0 - smoothstep(-0.02, 0.25, L.y)) * step(-0.05, L.y) : vec3(0.6, 0.7, 1.0) * moonPower * 0.02;
      vec3 amb = textureLod(envSky, vec3(0.0, 1.0, 0.0), 4.0).rgb * 1.6;
      // com o céu encoberto as nuvens perdem o sol e ficam pesadas, cinzentas por baixo
      sunT *= 1.0 - 0.85 * overcast;
      vec3 cc = sunT * (exp(-toward * 2.2) * (0.6 + hg * 6.0) + 0.08) + amb * (1.0 - d * 0.4) * (1.0 - 0.35 * overcast);
      // o mesmo ganho do céu que se vê (as nuvens foram afinadas com o ganho 1,35)
      cc *= skyGain() / 1.35;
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
      vec3 ground = vec3(0.24, 0.22, 0.19) * (sunPower * 0.8 * max(sunDir.y, 0.0) / PI * vec3(1.0, 0.95, 0.88) * (1.0 - 0.85 * overcast) + scatter(vec3(0.0, 1.0, 0.0), sunDir, sunPower) * 2.0) + vec3(0.02, 0.018, 0.016) * moonPower;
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
      camPos: { value: new THREE.Vector3() },
      envSky: shared.envMap,
      visible: { value: 1 },
      overcast: shared.overcast,
      rain: shared.rain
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
