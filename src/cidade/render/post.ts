/**
 * O caminho de cada quadro depois da cena: a cena é desenhada em HDR (meio float) com a profundidade numa
 * textura; daí sai o SSAO (meia resolução), o TAA (a imagem acumulada ao longo dos quadros, com a câmara a
 * tremer um subpixel: serrilhado e ruído desaparecem), o bloom, a exposição automática (os olhos a
 * habituarem-se à luz) e, no fim, o mapeamento de tons ACES, a correção de cor, a vinheta e o grão.
 */
import * as THREE from 'three';
import { shared, SKY } from './shaders.ts';
import { PREPASS } from './shadows.ts';
import type { GpuProfiler } from './gpuprof.ts';

/** Só a profundidade, com a mesma ordem de contas dos materiais (modelo → vista → projeção) e um pouco para
 * trás: a passagem principal desenha por cima (≤) e o que está tapado nem chega ao shader pesado. */
export const prepassMaterial = new THREE.ShaderMaterial({
  uniforms: {
    cutCenter: shared.cutCenter,
    cutAxis: shared.cutAxis,
    cutSize: shared.cutSize,
    cutMode: shared.cutMode,
    roomCenter: shared.roomCenter,
    roomAxis: shared.roomAxis,
    roomSize: shared.roomSize,
    roomOn: shared.roomOn,
    mallMask: shared.mallMask,
    mallRect: shared.mallRect,
    mallY: shared.mallY
  },
  vertexShader: /* glsl */ `
    varying vec3 vW;
    void main() {
      vec3 p = position;
      #ifdef USE_INSTANCING
        p = (instanceMatrix * vec4(p, 1.0)).xyz;
      #endif
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vW = wp.xyz;
      gl_Position = projectionMatrix * (viewMatrix * wp);
    }`,
  fragmentShader: /* glsl */ `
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
    varying vec3 vW;
    void main() {
      // nem o chão por baixo do shopping (a máscara do contorno, como no terreno)
      if (mallRect.z > 0.0 && vW.y > mallY.x - 3.0 && vW.y < mallY.y) {
        vec2 mu = (vW.xz - mallRect.xy) / mallRect.zw;
        if (mu.x > 0.0 && mu.y > 0.0 && mu.x < 1.0 && mu.y < 1.0 && texture2D(mallMask, mu).r > 0.5) discard;
      }
      // a sala do interior aberto também não (o terreno da encosta por baixo do prédio)
      if (roomOn > 0.5) {
        vec2 e = vW.xz - roomCenter.xz;
        float rx = dot(e, vec2(roomAxis.y, -roomAxis.x)), rz = dot(e, roomAxis), ry = vW.y - roomCenter.y;
        if (abs(rx) < roomSize.x + 0.2 && rz < 0.05 && rz > -roomSize.y - 0.2 && ry > -0.25 && ry < roomSize.z) discard;
      }
      // a caixa do interior aberto não entra na profundidade (a fachada abre-se aí)
      if (cutMode > 0.5) {
        vec2 d = vW.xz - cutCenter.xz;
        float lx = dot(d, vec2(cutAxis.y, -cutAxis.x)), lz = dot(d, cutAxis), ly = vW.y - cutCenter.y;
        if (abs(lx) < cutSize.x && abs(lz) < cutSize.y + 0.3 && ly > -0.5 && ly < cutSize.z + 0.3) discard;
      }
      gl_FragColor = vec4(0.0);
    }`,
  colorWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 4
});

export interface Quality {
  id: 'baixo' | 'medio' | 'alto' | 'ultra';
  shadows: number;
  shadowSize: number;
  shadowFar: number;
  ao: boolean;
  bloom: boolean;
  /** Reflexos no ecrã (SSR): os vidros, o rio e o chão molhado refletem a cidade. */
  ssr: boolean;
}

export const QUALITIES: Record<Quality['id'], Quality> = {
  baixo: { id: 'baixo', shadows: 0, shadowSize: 1024, shadowFar: 0, ao: false, bloom: true, ssr: false },
  medio: { id: 'medio', shadows: 2, shadowSize: 1536, shadowFar: 220, ao: true, bloom: true, ssr: true },
  alto: { id: 'alto', shadows: 3, shadowSize: 2048, shadowFar: 420, ao: true, bloom: true, ssr: true },
  ultra: { id: 'ultra', shadows: 3, shadowSize: 3072, shadowFar: 650, ao: true, bloom: true, ssr: true }
};

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
}

function target(w: number, h: number, type: THREE.TextureDataType = THREE.HalfFloatType, filter: THREE.TextureFilter = THREE.LinearFilter): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, generateMipmaps: false, depthBuffer: false });
}

/** Sequência de Halton (2, 3) para o tremor subpixel do TAA. */
function halton(i: number, b: number): number {
  let f = 1,
    r = 0;
  while (i > 0) {
    f /= b;
    r += f * (i % b);
    i = Math.floor(i / b);
  }
  return r;
}

export class Post {
  quality: Quality;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private main!: THREE.WebGLRenderTarget;
  private aoRT!: THREE.WebGLRenderTarget;
  private aoBlur!: THREE.WebGLRenderTarget;
  private ssrRT!: THREE.WebGLRenderTarget;
  private ssrSoft!: THREE.WebGLRenderTarget;
  private hist: THREE.WebGLRenderTarget[] = [];
  private bloomRT: THREE.WebGLRenderTarget[] = [];
  private bloomUp: THREE.WebGLRenderTarget[] = [];
  private lumRT = target(64, 64, THREE.HalfFloatType);
  private avgRT = target(1, 1, THREE.FloatType, THREE.NearestFilter);
  private expRT = [target(1, 1, THREE.FloatType, THREE.NearestFilter), target(1, 1, THREE.FloatType, THREE.NearestFilter)];
  private w = 0;
  private h = 0;
  private index = 0;
  private histValid = false;
  private prevVP = new THREE.Matrix4();
  private jitter = new THREE.Vector2();
  private mats: Record<string, THREE.ShaderMaterial> = {};
  /** Compensação da exposição (EV). */
  ev = 0;
  /** Chamadas de desenho e triângulos do passe da cena (o último quadro). */
  sceneCalls = 0;
  sceneTriangles = 0;
  prof: GpuProfiler | null = null;

  private renderer: THREE.WebGLRenderer;

  constructor(renderer: THREE.WebGLRenderer, quality: Quality) {
    this.renderer = renderer;
    this.quality = quality;
    this.quad = new THREE.Mesh(new THREE.BufferGeometry(), undefined);
    this.quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.build();
  }

  private build(): void {
    const m = this.mats;
    m.ao = pass(
      /* glsl */ `
      uniform sampler2D depthTex;
      uniform mat4 invProj;
      uniform vec2 texel;
      uniform float radius;
      uniform float frame;
      uniform float projScale;
      varying vec2 vUv;
      vec3 viewPos(vec2 uv) {
        float d = texture(depthTex, uv).r;
        vec4 p = invProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
        return p.xyz / p.w;
      }
      float ign(vec2 p) { p += frame * 5.588238; return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        float d = texture(depthTex, vUv).r;
        if (d >= 1.0) { gl_FragColor = vec4(1.0); return; }
        vec3 P = viewPos(vUv);
        vec3 pr = viewPos(vUv + vec2(texel.x, 0.0)), pl = viewPos(vUv - vec2(texel.x, 0.0));
        vec3 pu = viewPos(vUv + vec2(0.0, texel.y)), pd = viewPos(vUv - vec2(0.0, texel.y));
        vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl;
        vec3 dy = abs(pu.z - P.z) < abs(P.z - pd.z) ? pu - P : P - pd;
        vec3 N = normalize(cross(dx, dy));
        float rUv = radius * projScale / -P.z;
        if (rUv < texel.x * 1.5) { gl_FragColor = vec4(1.0); return; }
        rUv = min(rUv, 0.12);
        float sum = 0.0;
        const int S = 8;
        float rot = ign(gl_FragCoord.xy) * 6.2831853;
        float jr = ign(gl_FragCoord.yx + 7.0);
        for (int i = 0; i < S; i++) {
          float f = (float(i) + jr) / float(S);
          float a = rot + f * 6.2831853 * 3.0;
          vec2 off = vec2(cos(a), sin(a)) * f * f * rUv;
          vec3 v = viewPos(vUv + off) - P;
          float vv = dot(v, v), vn = dot(v, N);
          float fall = max(0.0, 1.0 - vv / (radius * radius));
          sum += fall * max(0.0, vn - 0.02 * -P.z * 0.02) / (vv + 0.05);
        }
        float ao = clamp(1.0 - 2.2 * sum / float(S), 0.0, 1.0);
        gl_FragColor = vec4(pow(ao, 1.3));
      }`,
      { depthTex: { value: null }, invProj: { value: new THREE.Matrix4() }, texel: { value: new THREE.Vector2() }, radius: { value: 1.6 }, frame: shared.frame, projScale: { value: 1 } }
    );
    m.ssr = pass(
      /* glsl */ `
      uniform sampler2D colorTex;
      uniform sampler2D depthTex;
      uniform samplerCube envMap;
      uniform float envMaxMip;
      uniform mat4 proj;
      uniform mat4 invProj;
      uniform mat4 camWorld;
      uniform vec2 texel;
      uniform float frame;
      uniform float time;
      varying vec2 vUv;
      vec3 viewPos(vec2 uv, float d) {
        vec4 p = invProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
        return p.xyz / p.w;
      }
      float viewZ(float d) {
        vec4 p = invProj * vec4(0.0, 0.0, d * 2.0 - 1.0, 1.0);
        return p.z / p.w;
      }
      float ign(vec2 p) { p += frame * 5.588238; return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), u.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), u.x), u.y); }
      void main() {
        vec4 c = texture(colorTex, vUv);
        float lvl = floor(c.a / 4.0 + 0.001);
        float d = texture(depthTex, vUv).r;
        if (lvl < 0.5 || d >= 1.0) { gl_FragColor = vec4(0.0); return; }
        bool water = lvl > 14.5;
        vec3 P = viewPos(vUv, d);
        // a normal: do depth (as faces planas) ou, no rio, a vertical com ondulação
        mat3 toView = transpose(mat3(camWorld));
        vec3 N;
        if (water) {
          vec3 Pw = (camWorld * vec4(P, 1.0)).xyz;
          vec2 q = Pw.xz * 0.35 + vec2(time * 0.25, time * 0.18);
          vec2 g = vec2(vn(q) - vn(q + vec2(0.7, 0.0)), vn(q) - vn(q + vec2(0.0, 0.7))) * 0.06;
          g += vec2(sin(Pw.x * 0.21 + time * 1.3), cos(Pw.z * 0.37 + time * 1.9)) * 0.012;
          N = normalize(toView * normalize(vec3(g.x, 1.0, g.y)));
        } else {
          vec2 t = texel;
          vec3 pr = viewPos(vUv + vec2(t.x, 0.0), texture(depthTex, vUv + vec2(t.x, 0.0)).r);
          vec3 pl = viewPos(vUv - vec2(t.x, 0.0), texture(depthTex, vUv - vec2(t.x, 0.0)).r);
          vec3 pu = viewPos(vUv + vec2(0.0, t.y), texture(depthTex, vUv + vec2(0.0, t.y)).r);
          vec3 pd = viewPos(vUv - vec2(0.0, t.y), texture(depthTex, vUv - vec2(0.0, t.y)).r);
          vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl;
          vec3 dy = abs(pu.z - P.z) < abs(P.z - pd.z) ? pu - P : P - pd;
          N = normalize(cross(dx, dy));
          if (dot(N, -P) < 0.0) N = -N;
          // o chão plano (a rua molhada, os terraços): a vertical exata. A normal tirada da profundidade, vista de
          // raspão, muda de linha para linha (a precisão da profundidade) e o reflexo saía às riscas
          if ((mat3(camWorld) * N).y > 0.93) N = normalize(toView * vec3(0.0, 1.0, 0.0));
        }
        vec3 V = normalize(P);
        vec3 R = reflect(V, N);
        // no rio, só os raios que sobem (os outros voltavam a bater na água)
        if (water && (mat3(camWorld) * R).y < 0.01) { gl_FragColor = vec4(0.0); return; }
        float NoV = clamp(dot(N, -V), 0.0, 1.0);
        float w = water ? 0.02 + 0.98 * pow(1.0 - NoV, 5.0) : lvl / 14.0;
        // a marcha: passos que crescem (perto fino, longe largo), com início aleatório (o TAA alisa)
        float stepLen = 0.08 + 0.012 * -P.z;
        vec3 pos = P + N * 0.02 * -P.z * 0.01 + R * stepLen * ign(gl_FragCoord.xy);
        vec2 hitUv = vec2(-1.0);
        float prevLen = 0.0;
        for (int i = 0; i < 48; i++) {
          pos += R * stepLen;
          prevLen = stepLen;
          stepLen *= 1.1;
          vec4 cl = proj * vec4(pos, 1.0);
          if (cl.w <= 0.0) break;
          vec2 uv = cl.xy / cl.w * 0.5 + 0.5;
          if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break;
          float sd = texture(depthTex, uv).r;
          if (sd >= 1.0) continue;
          float diff = viewZ(sd) - pos.z;
          if (diff > 0.0 && diff < prevLen * 3.0 + 0.4) {
            // refinamento binário
            vec3 a = pos - R * prevLen, b = pos;
            for (int k = 0; k < 5; k++) {
              vec3 m = (a + b) * 0.5;
              vec4 cm = proj * vec4(m, 1.0);
              vec2 um = cm.xy / cm.w * 0.5 + 0.5;
              if (viewZ(texture(depthTex, um).r) - m.z > 0.0) b = m; else a = m;
            }
            vec4 cb = proj * vec4(b, 1.0);
            hitUv = cb.xy / cb.w * 0.5 + 0.5;
            break;
          }
        }
        if (hitUv.x < 0.0) { gl_FragColor = vec4(0.0); return; }
        vec4 hit = textureLod(colorTex, hitUv, 0.0);
        // bater noutro sítio do rio não conta
        if (floor(hit.a / 4.0 + 0.001) > 14.5) { gl_FragColor = vec4(0.0); return; }
        vec3 hc = hit.rgb;
        vec2 e = smoothstep(0.0, 0.08, hitUv) * smoothstep(1.0, 0.92, hitUv);
        float fade = e.x * e.y * smoothstep(0.0, 0.15, -R.z + 0.15);
        vec3 Rw = mat3(camWorld) * R;
        vec3 env = textureLod(envMap, Rw, sqrt(water ? 0.06 : 0.03) * envMaxMip).rgb;
        gl_FragColor = vec4((hc - env) * w * fade, 1.0);
      }`,
      {
        colorTex: { value: null },
        depthTex: { value: null },
        envMap: shared.envMap,
        envMaxMip: shared.envMaxMip,
        proj: { value: new THREE.Matrix4() },
        invProj: { value: new THREE.Matrix4() },
        camWorld: { value: new THREE.Matrix4() },
        texel: { value: new THREE.Vector2() },
        frame: shared.frame,
        time: shared.time
      }
    );
    // o reflexo esbatido na vertical: numa rua molhada as luzes esticam-se em rastos verticais (as micro-ondas da
    // água), e o desfoque tira as riscas da marcha do raio
    m.ssrSoft = pass(
      /* glsl */ `
      uniform sampler2D src;
      uniform vec2 texel;
      varying vec2 vUv;
      void main() {
        vec3 s = vec3(0.0);
        for (int k = -3; k <= 3; k++) s += texture(src, vUv + vec2(0.0, float(k) * texel.y * 1.5)).rgb * (4.0 - abs(float(k)));
        s += (texture(src, vUv + vec2(texel.x, 0.0)).rgb + texture(src, vUv - vec2(texel.x, 0.0)).rgb) * 2.0;
        gl_FragColor = vec4(s / 20.0, 1.0);
      }`,
      { src: { value: null }, texel: { value: new THREE.Vector2() } }
    );
    m.aoBlur = pass(
      /* glsl */ `
      uniform sampler2D aoTex;
      uniform sampler2D depthTex;
      uniform vec2 texel;
      uniform float near;
      uniform float far;
      varying vec2 vUv;
      float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
      void main() {
        float d0 = lin(texture(depthTex, vUv).r);
        float s = 0.0, w = 0.0;
        for (int j = -2; j <= 2; j++)
          for (int i = -2; i <= 2; i++) {
            vec2 uv = vUv + vec2(float(i), float(j)) * texel;
            float dz = abs(lin(texture(depthTex, uv).r) - d0) / d0;
            float k = exp(-dz * 40.0) * (1.0 - 0.12 * float(abs(i) + abs(j)));
            s += texture(aoTex, uv).r * k;
            w += k;
          }
        gl_FragColor = vec4(s / max(w, 1e-4));
      }`,
      { aoTex: { value: null }, depthTex: { value: null }, texel: { value: new THREE.Vector2() }, near: { value: 0.3 }, far: { value: 2000 } }
    );
    m.taa = pass(
      /* glsl */ `
      uniform sampler2D cur;
      uniform sampler2D hist;
      uniform sampler2D depthTex;
      uniform sampler2D aoTex;
      uniform sampler2D ssrTex;
      uniform float useSSR;
      uniform mat4 invVP;
      uniform mat4 prevVP;
      uniform vec2 texel;
      uniform float useAO;
      uniform float histValid;
      varying vec2 vUv;
      vec3 rgb2y(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
      vec3 y2rgb(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
      vec3 tm(vec3 c) { return c / (1.0 + max(max(c.r, c.g), c.b)); }
      vec3 itm(vec3 c) { return c / max(1.0 - max(max(c.r, c.g), c.b), 1e-3); }
      vec4 sampleCur(vec2 uv, out float dyn) {
        vec4 c = texture(cur, uv);
        float lvl = floor(c.a / 4.0 + 0.001);
        float rest = c.a - 4.0 * lvl;
        dyn = step(1.5, rest);
        float amb = rest - 2.0 * dyn;
        float ao = useAO > 0.5 ? texture(aoTex, uv).r : 1.0;
        vec3 col = max(c.rgb, 0.0) * mix(1.0, ao, clamp(amb, 0.0, 1.0));
        if (useSSR > 0.5 && lvl > 0.5) col = max(col + texture(ssrTex, uv).rgb, 0.0);
        return vec4(tm(col), c.a);
      }
      vec3 histCR(vec2 uv) {
        // Catmull-Rom com 5 leituras (fica nítido)
        vec2 size = 1.0 / texel;
        vec2 pos = uv * size;
        vec2 c1 = floor(pos - 0.5) + 0.5;
        vec2 f = pos - c1;
        vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
        vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
        vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
        vec2 w3 = f * f * (-0.5 + 0.5 * f);
        vec2 w12 = w1 + w2;
        vec2 tc12 = (c1 + w2 / w12) * texel;
        vec2 tc0 = (c1 - 1.0) * texel, tc3 = (c1 + 2.0) * texel;
        vec3 r = texture(hist, vec2(tc12.x, tc0.y)).rgb * (w12.x * w0.y)
               + texture(hist, vec2(tc0.x, tc12.y)).rgb * (w0.x * w12.y)
               + texture(hist, tc12).rgb * (w12.x * w12.y)
               + texture(hist, vec2(tc3.x, tc12.y)).rgb * (w3.x * w12.y)
               + texture(hist, vec2(tc12.x, tc3.y)).rgb * (w12.x * w3.y);
        float ws = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
        return max(r / ws, 0.0);
      }
      void main() {
        float dyn;
        vec4 c = sampleCur(vUv, dyn);
        vec3 m1 = vec3(0.0), m2 = vec3(0.0);
        float closest = 1.0;
        vec2 cuv = vUv;
        float anyDyn = dyn;
        for (int j = -1; j <= 1; j++)
          for (int i = -1; i <= 1; i++) {
            vec2 uv = vUv + vec2(float(i), float(j)) * texel;
            float dn;
            vec3 y = rgb2y((i == 0 && j == 0) ? c.rgb : sampleCur(uv, dn).rgb);
            if (!(i == 0 && j == 0)) anyDyn = max(anyDyn, dn);
            m1 += y;
            m2 += y * y;
            float d = texture(depthTex, uv).r;
            if (d < closest) { closest = d; cuv = uv; }
          }
        m1 /= 9.0;
        vec3 sigma = sqrt(max(m2 / 9.0 - m1 * m1, 0.0));
        vec4 wp = invVP * vec4(cuv * 2.0 - 1.0, closest * 2.0 - 1.0, 1.0);
        wp /= wp.w;
        vec4 pp = prevVP * wp;
        vec2 puv = pp.xy / pp.w * 0.5 + 0.5 + (vUv - cuv);
        vec3 h = tm(histCR(puv));
        float gamma = anyDyn > 0.5 ? 0.75 : 1.25;
        vec3 hy = rgb2y(h);
        vec3 mn = m1 - gamma * sigma, mx = m1 + gamma * sigma;
        // recorte para a caixa (na direção da média)
        vec3 dir = hy - m1;
        vec3 ext = (mx - mn) * 0.5;
        vec3 u = abs(dir) / max(ext, 1e-5);
        float k = max(u.x, max(u.y, u.z));
        if (k > 1.0) hy = m1 + dir / k;
        h = y2rgb(hy);
        float speed = length((puv - vUv) / texel);
        float fb = mix(0.92, 0.82, clamp(speed / 12.0, 0.0, 1.0));
        if (anyDyn > 0.5) fb = min(fb, 0.75);
        if (histValid < 0.5 || puv.x < 0.0 || puv.y < 0.0 || puv.x > 1.0 || puv.y > 1.0) fb = 0.0;
        vec3 o = mix(c.rgb, h, fb);
        gl_FragColor = vec4(itm(o), 1.0);
      }`,
      {
        cur: { value: null },
        hist: { value: null },
        depthTex: { value: null },
        aoTex: { value: null },
        invVP: { value: new THREE.Matrix4() },
        prevVP: { value: new THREE.Matrix4() },
        texel: { value: new THREE.Vector2() },
        useAO: { value: 1 },
        ssrTex: { value: null },
        useSSR: { value: 0 },
        histValid: { value: 0 }
      }
    );
    m.down = pass(
      /* glsl */ `
      uniform sampler2D src;
      uniform vec2 texel;
      uniform float first;
      varying vec2 vUv;
      vec3 s(vec2 o) { return texture(src, vUv + o * texel).rgb; }
      float w(vec3 c) { return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)) * first); }
      void main() {
        vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2));
        vec3 d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0));
        vec3 g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2));
        vec3 j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
        // média de Karis no primeiro nível (sem pontos a piscar)
        vec3 g0 = (a + b + d + e) * 0.25, g1 = (b + c + e + f) * 0.25, g2 = (d + e + g + h) * 0.25, g3 = (e + f + h + i) * 0.25, g4 = (j + k + l + m) * 0.25;
        float w0 = w(g0), w1 = w(g1), w2 = w(g2), w3 = w(g3), w4 = w(g4);
        vec3 o = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3) * 0.125 + g4 * w4 * 0.5;
        o /= (w0 + w1 + w2 + w3) * 0.125 + w4 * 0.5;
        gl_FragColor = vec4(o, 1.0);
      }`,
      { src: { value: null }, texel: { value: new THREE.Vector2() }, first: { value: 0 } }
    );
    m.up = pass(
      /* glsl */ `
      uniform sampler2D src;
      uniform sampler2D base;
      uniform vec2 texel;
      uniform float mixK;
      varying vec2 vUv;
      void main() {
        vec3 s = vec3(0.0);
        s += texture(src, vUv + vec2(-1, -1) * texel).rgb + texture(src, vUv + vec2(1, -1) * texel).rgb + texture(src, vUv + vec2(-1, 1) * texel).rgb + texture(src, vUv + vec2(1, 1) * texel).rgb;
        s += (texture(src, vUv + vec2(0, -1) * texel).rgb + texture(src, vUv + vec2(0, 1) * texel).rgb + texture(src, vUv + vec2(-1, 0) * texel).rgb + texture(src, vUv + vec2(1, 0) * texel).rgb) * 2.0;
        s += texture(src, vUv).rgb * 4.0;
        gl_FragColor = vec4(mix(texture(base, vUv).rgb, s / 16.0, mixK), 1.0);
      }`,
      { src: { value: null }, base: { value: null }, texel: { value: new THREE.Vector2() }, mixK: { value: 0.6 } }
    );
    m.lum = pass(
      /* glsl */ `
      uniform sampler2D src;
      uniform sampler2D depthTex;
      varying vec2 vUv;
      void main() {
        vec3 c = texture(src, vUv).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        // o centro do ecrã conta mais; o céu conta pouco (como num jogo, a cidade é que manda na exposição: um céu
        // claro não escurece a rua)
        float w = (1.0 - 0.6 * length(vUv - 0.5)) * (texture(depthTex, vUv).r >= 0.99999 ? 0.3 : 1.0);
        gl_FragColor = vec4(log(max(l, 1e-4)) * w, w, 0.0, 1.0);
      }`,
      { src: { value: null }, depthTex: { value: null } }
    );
    m.avg = pass(
      /* glsl */ `
      uniform sampler2D src;
      void main() {
        vec2 s = vec2(0.0);
        for (int j = 0; j < 64; j++)
          for (int i = 0; i < 64; i++) s += texelFetch(src, ivec2(i, j), 0).rg;
        gl_FragColor = vec4(exp(s.x / s.y), 0.0, 0.0, 1.0);
      }`,
      { src: { value: null } }
    );
    m.adapt = pass(
      /* glsl */ `
      uniform sampler2D avg;
      uniform sampler2D prev;
      uniform float dt;
      uniform float reset;
      uniform float ev;
      void main() {
        float l = texelFetch(avg, ivec2(0), 0).r;
        // as cenas muito claras (a areia da praia ao sol, que dá 4 a 8 vezes a média de uma rua) não descem ao
        // cinzento médio: acima de 0,3 a exposição só desce 45% do que a média pedia, como numa câmara (senão a
        // areia fica parda e o céu azul-marinho). As ruas, os parques e a noite ficam abaixo e não mudam.
        if (l > 0.3) l = 0.3 * pow(l / 0.3, 0.45);
        // exposição alvo: cinzento médio a 0,16 (os claros ao sol ficam com textura)
        float target = 0.16 / max(l, 1e-4);
        target = clamp(target, 0.03, 30.0) * exp2(ev);
        float p = texelFetch(prev, ivec2(0), 0).r;
        float speed = target > p ? 1.4 : 2.6;
        float e = reset > 0.5 || p <= 0.0 ? target : exp(mix(log(p), log(target), 1.0 - exp(-dt * speed)));
        gl_FragColor = vec4(e, 0.0, 0.0, 1.0);
      }`,
      { avg: { value: null }, prev: { value: null }, dt: { value: 0 }, reset: { value: 1 }, ev: { value: 0 } }
    );
    m.final = pass(
      /* glsl */ `
      uniform sampler2D src;
      uniform sampler2D bloom;
      uniform sampler2D expTex;
      uniform vec2 texel;
      uniform float bloomK;
      uniform float night;
      uniform float frame;
      uniform sampler2D depthTex;
      uniform vec2 sunUv;
      uniform float sunOn;
      uniform vec3 sunCol;
      uniform float aspect;
      varying vec2 vUv;
      /* o sol na lente: brilho à volta, raios em estrela, um risco horizontal e reflexos ao longo do eixo
         (só se o sol se vê: lê-se a profundidade à volta dele) */
      vec3 flare() {
        if (sunOn <= 0.0) return vec3(0.0);
        float vis = 0.0;
        for (int i = 0; i < 16; i++) {
          vec2 o = vec2(mod(float(i), 4.0) - 1.5, floor(float(i) / 4.0) - 1.5) * 0.006;
          vec2 q = sunUv + o * vec2(1.0 / aspect, 1.0);
          vis += (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) ? 0.5 : step(0.99999, texture(depthTex, q).r);
        }
        vis /= 16.0;
        if (vis <= 0.0) return vec3(0.0);
        vec2 d = (vUv - sunUv) * vec2(aspect, 1.0);
        float r = length(d);
        float ang = atan(d.y, d.x);
        float glow = exp(-r * 7.0) * 0.35 + exp(-r * 28.0) * 1.2;
        float rays = (pow(abs(cos(ang * 3.0 + 0.3)), 90.0) + 0.6 * pow(abs(cos(ang * 4.0 + 1.1)), 120.0)) * exp(-r * 5.5) * 0.9;
        float streak = exp(-abs(d.y) * 220.0) * exp(-abs(d.x) * 2.2) * 0.35;
        vec3 c = sunCol * (glow + rays + streak);
        // reflexos na lente: discos e anéis ao longo da linha sol-centro
        vec2 axis = vec2(0.5) - sunUv;
        for (int k = 0; k < 5; k++) {
          float f = k == 0 ? 0.55 : k == 1 ? 0.9 : k == 2 ? 1.25 : k == 3 ? 1.6 : 2.05;
          float rad = k == 0 ? 0.05 : k == 1 ? 0.025 : k == 2 ? 0.09 : k == 3 ? 0.035 : 0.14;
          vec3 tint = k == 0 ? vec3(0.9, 0.55, 0.25) : k == 1 ? vec3(0.35, 0.8, 0.45) : k == 2 ? vec3(0.45, 0.4, 0.9) : k == 3 ? vec3(0.9, 0.4, 0.5) : vec3(0.35, 0.6, 0.9);
          vec2 g = (vUv - (sunUv + axis * f)) * vec2(aspect, 1.0);
          float dd = length(g);
          float disk = smoothstep(rad, rad * 0.75, dd) * (k == 4 ? smoothstep(rad * 0.7, rad * 0.95, dd) : 1.0);
          c += tint * disk * 0.035;
        }
        return c * vis * sunOn;
      }
      vec3 aces(vec3 v) {
        const mat3 i = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
        const mat3 o = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        v = i * v;
        vec3 a = v * (v + 0.0245786) - 0.000090537;
        vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
        return clamp(o * (a / b), 0.0, 1.0);
      }
      float ign(vec2 p) { p += frame * 5.588238; return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        float e = texelFetch(expTex, ivec2(0), 0).r;
        vec3 c = texture(src, vUv).rgb;
        // nitidez (depois do TAA)
        vec3 nb = texture(src, vUv + vec2(texel.x, 0.0)).rgb + texture(src, vUv - vec2(texel.x, 0.0)).rgb + texture(src, vUv + vec2(0.0, texel.y)).rgb + texture(src, vUv - vec2(0.0, texel.y)).rgb;
        vec3 sharp = max(c + (c * 4.0 - nb) * 0.12, 0.0);
        c = mix(c, sharp, 1.0 / (1.0 + dot(c, vec3(0.3)) * e * 0.5));
        c += texture(bloom, vUv).rgb * bloomK;
        c *= e;
        c += flare();
        vec3 t = aces(c * 1.05);
        // cor: mais contraste e saturação, claros quentes e sombras um pouco frias (o ar de fim de tarde)
        float l = dot(t, vec3(0.2126, 0.7152, 0.0722));
        t = mix(vec3(l), t, 1.14);
        t = mix(t, t * t * (3.0 - 2.0 * t), 0.18);
        t += (vec3(0.02, 0.008, -0.016) * smoothstep(0.3, 0.9, l) + vec3(-0.01, 0.0, 0.014) * (1.0 - smoothstep(0.0, 0.35, l))) * (1.0 - night * 0.5);
        // vinheta
        vec2 q = vUv - 0.5;
        t *= 1.0 - dot(q, q) * 0.5;
        t = clamp(t, 0.0, 1.0);
        // sRGB e grão (que também tira as faixas dos degradês)
        vec3 s = mix(t * 12.92, 1.055 * pow(t, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, t));
        s += (ign(gl_FragCoord.xy) - 0.5) / 255.0 * 1.5;
        gl_FragColor = vec4(s, 1.0);
      }`,
      {
        src: { value: null },
        bloom: { value: null },
        expTex: { value: null },
        texel: { value: new THREE.Vector2() },
        bloomK: { value: 0.05 },
        night: shared.night,
        frame: shared.frame,
        depthTex: { value: null },
        sunUv: { value: new THREE.Vector2() },
        sunOn: { value: 0 },
        sunCol: { value: new THREE.Vector3() },
        aspect: { value: 1 }
      }
    );
  }

  setSize(w: number, h: number): void {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.main?.dispose();
    this.aoRT?.dispose();
    this.aoBlur?.dispose();
    this.ssrRT?.dispose();
    this.ssrSoft?.dispose();
    for (const t of [...this.hist, ...this.bloomRT, ...this.bloomUp]) t.dispose();
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.aoRT = target(Math.ceil(w / 2), Math.ceil(h / 2), THREE.UnsignedByteType);
    this.aoBlur = target(Math.ceil(w / 2), Math.ceil(h / 2), THREE.UnsignedByteType);
    this.ssrRT = target(Math.ceil(w / 2), Math.ceil(h / 2), THREE.HalfFloatType);
    this.ssrSoft = target(Math.ceil(w / 2), Math.ceil(h / 2), THREE.HalfFloatType);
    this.hist = [target(w, h), target(w, h)];
    this.bloomRT = [];
    this.bloomUp = [];
    let bw = w,
      bh = h;
    for (let i = 0; i < 6; i++) {
      bw = Math.max(1, Math.ceil(bw / 2));
      bh = Math.max(1, Math.ceil(bh / 2));
      this.bloomRT.push(target(bw, bh));
      this.bloomUp.push(target(bw, bh));
    }
    this.histValid = false;
  }

  resetHistory(): void {
    this.histValid = false;
  }

  private draw(mat: THREE.ShaderMaterial, out: THREE.WebGLRenderTarget | null): void {
    this.quad.material = mat;
    this.renderer.setRenderTarget(out);
    this.renderer.render(this.scene, this.cam);
  }

  /** Antes de desenhar: o tremor subpixel na projeção da câmara. */
  begin(camera: THREE.PerspectiveCamera): void {
    shared.frame.value = (shared.frame.value + 1) % 1024;
    const i = (shared.frame.value % 8) + 1;
    this.jitter.set((halton(i, 2) - 0.5) * 2, (halton(i, 3) - 0.5) * 2);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] += this.jitter.x / this.w;
    camera.projectionMatrix.elements[9] += this.jitter.y / this.h;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number): void {
    const r = this.renderer;
    const m = this.mats;
    const texel = new THREE.Vector2(1 / this.w, 1 / this.h);
    // a cena
    r.setRenderTarget(this.main);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    const P = this.prof;
    P?.begin('prepass');
    // pré-passagem de profundidade (só a camada PREPASS: prédios, terreno, a ponte)
    const layersMask = camera.layers.mask;
    const bg = scene.background;
    scene.background = null;
    camera.layers.set(PREPASS);
    scene.overrideMaterial = prepassMaterial;
    r.render(scene, camera);
    scene.overrideMaterial = null;
    camera.layers.mask = layersMask;
    scene.background = bg;
    P?.end();
    P?.begin('cena');
    r.render(scene, camera);
    P?.end();
    this.sceneCalls = r.info.render.calls;
    this.sceneTriangles = r.info.render.triangles;
    const depth = this.main.depthTexture;
    // SSAO
    P?.begin('ssao');
    if (this.quality.ao) {
      m.ao.uniforms.depthTex.value = depth;
      m.ao.uniforms.invProj.value.copy(camera.projectionMatrixInverse);
      m.ao.uniforms.texel.value.copy(texel);
      m.ao.uniforms.projScale.value = camera.projectionMatrix.elements[5] * 0.5;
      this.draw(m.ao, this.aoRT);
      m.aoBlur.uniforms.aoTex.value = this.aoRT.texture;
      m.aoBlur.uniforms.depthTex.value = depth;
      m.aoBlur.uniforms.texel.value.set(1 / this.aoRT.width, 1 / this.aoRT.height);
      m.aoBlur.uniforms.near.value = camera.near;
      m.aoBlur.uniforms.far.value = camera.far;
      this.draw(m.aoBlur, this.aoBlur);
    }
    P?.end();
    // reflexos no ecrã
    P?.begin('ssr');
    if (this.quality.ssr) {
      m.ssr.uniforms.colorTex.value = this.main.texture;
      m.ssr.uniforms.depthTex.value = depth;
      m.ssr.uniforms.proj.value.copy(camera.projectionMatrix);
      m.ssr.uniforms.invProj.value.copy(camera.projectionMatrixInverse);
      m.ssr.uniforms.camWorld.value.copy(camera.matrixWorld);
      m.ssr.uniforms.texel.value.copy(texel);
      this.draw(m.ssr, this.ssrRT);
      m.ssrSoft.uniforms.src.value = this.ssrRT.texture;
      m.ssrSoft.uniforms.texel.value.set(1 / this.ssrRT.width, 1 / this.ssrRT.height);
      this.draw(m.ssrSoft, this.ssrSoft);
    }
    P?.end();
    // TAA
    P?.begin('taa');
    const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const unj = camera.projectionMatrix.clone();
    unj.elements[8] -= this.jitter.x / this.w;
    unj.elements[9] -= this.jitter.y / this.h;
    const vpUnjittered = new THREE.Matrix4().multiplyMatrices(unj, camera.matrixWorldInverse);
    const src = this.hist[this.index],
      dst = this.hist[1 - this.index];
    m.taa.uniforms.cur.value = this.main.texture;
    m.taa.uniforms.hist.value = src.texture;
    m.taa.uniforms.depthTex.value = depth;
    m.taa.uniforms.aoTex.value = this.aoBlur.texture;
    m.taa.uniforms.useAO.value = this.quality.ao ? 1 : 0;
    m.taa.uniforms.ssrTex.value = this.ssrSoft.texture;
    m.taa.uniforms.useSSR.value = this.quality.ssr ? 1 : 0;
    m.taa.uniforms.invVP.value.copy(vp).invert();
    m.taa.uniforms.prevVP.value.copy(this.prevVP);
    m.taa.uniforms.texel.value.copy(texel);
    m.taa.uniforms.histValid.value = this.histValid ? 1 : 0;
    this.draw(m.taa, dst);
    this.prevVP.copy(vpUnjittered);
    this.index = 1 - this.index;
    const resolved = dst.texture;
    P?.end();
    P?.begin('bloom');
    // bloom: descida em 6 níveis e subida, cada nível = o seu + o de baixo desfocado
    if (this.quality.bloom) {
      let from: THREE.Texture = resolved;
      let fw = this.w,
        fh = this.h;
      this.bloomRT.forEach((t, i) => {
        m.down.uniforms.src.value = from;
        m.down.uniforms.texel.value.set(1 / fw, 1 / fh);
        m.down.uniforms.first.value = i === 0 ? 1 : 0;
        this.draw(m.down, t);
        from = t.texture;
        fw = t.width;
        fh = t.height;
      });
      let low: THREE.WebGLRenderTarget = this.bloomRT[this.bloomRT.length - 1];
      for (let i = this.bloomRT.length - 2; i >= 0; i--) {
        m.up.uniforms.src.value = low.texture;
        m.up.uniforms.base.value = this.bloomRT[i].texture;
        m.up.uniforms.texel.value.set(1 / low.width, 1 / low.height);
        m.up.uniforms.mixK.value = 0.6;
        this.draw(m.up, this.bloomUp[i]);
        low = this.bloomUp[i];
      }
    }
    P?.end();
    // exposição
    P?.begin('exposicao');
    m.lum.uniforms.src.value = resolved;
    m.lum.uniforms.depthTex.value = depth;
    this.draw(m.lum, this.lumRT);
    m.avg.uniforms.src.value = this.lumRT.texture;
    this.draw(m.avg, this.avgRT);
    const ePrev = this.expRT[0],
      eNext = this.expRT[1];
    m.adapt.uniforms.avg.value = this.avgRT.texture;
    m.adapt.uniforms.prev.value = ePrev.texture;
    m.adapt.uniforms.dt.value = dt;
    m.adapt.uniforms.ev.value = this.ev;
    this.draw(m.adapt, eNext);
    m.adapt.uniforms.reset.value = 0;
    this.expRT = [eNext, ePrev];
    P?.end();
    // final
    P?.begin('final');
    m.final.uniforms.src.value = resolved;
    m.final.uniforms.bloom.value = this.bloomUp[0].texture;
    m.final.uniforms.expTex.value = eNext.texture;
    m.final.uniforms.texel.value.copy(texel);
    m.final.uniforms.bloomK.value = this.quality.bloom ? 0.07 + 0.08 * shared.night.value : 0;
    // o sol no ecrã (para o brilho na lente)
    {
      const sd = shared.sunDir.value;
      const sp = camera.position.clone().addScaledVector(sd, 5000).project(camera);
      const front = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).dot(sd);
      const u = m.final.uniforms;
      u.depthTex.value = depth;
      u.sunUv.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
      u.aspect.value = this.w / this.h;
      const up = THREE.MathUtils.smoothstep(sd.y, -0.02, 0.06) * (1 - shared.night.value);
      const edge = Math.max(Math.abs(sp.x), Math.abs(sp.y));
      // (na qualidade mais leve, sem o brilho na lente)
      u.sunOn.value = front > 0 && this.quality.id !== 'baixo' ? up * THREE.MathUtils.smoothstep(1.6 - edge, 0, 0.5) * (1 - shared.overcast.value) : 0;
      // a cor do sol (a luz que chega, normalizada): branca ao meio-dia, laranja ao fim da tarde
      const r = shared.sunRadiance.value;
      const mx = Math.max(r.x, r.y, r.z, 1e-4);
      u.sunCol.value.set(r.x / mx, r.y / mx, r.z / mx).multiplyScalar(0.9);
    }
    this.draw(m.final, null);
    P?.end();
    P?.poll();
    this.histValid = true;
  }

  /** A luminância média medida no último quadro e a exposição em uso (para os testes). */
  meter(): { avg: number; exp: number } {
    const b = new Float32Array(4);
    this.renderer.readRenderTargetPixels(this.avgRT, 0, 0, 1, 1, b);
    const avg = b[0];
    this.renderer.readRenderTargetPixels(this.expRT[0], 0, 0, 1, 1, b);
    return { avg, exp: b[0] };
  }

  /** Volta a medir a exposição do zero (depois de uma viagem). */
  resetExposure(): void {
    this.mats.adapt.uniforms.reset.value = 1;
  }
}

export { SKY };
