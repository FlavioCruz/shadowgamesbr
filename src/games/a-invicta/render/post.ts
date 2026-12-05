/**
 * O caminho de cada quadro depois da cena: a cena é desenhada em HDR (meio float) com a profundidade numa
 * textura; daí sai o SSAO (meia resolução), o TAA (a imagem acumulada ao longo dos quadros, com a câmara a
 * tremer um subpixel: serrilhado e ruído desaparecem), o bloom, a exposição automática (os olhos a
 * habituarem-se à luz) e, no fim, o mapeamento de tons ACES, a correção de cor, a vinheta e o grão.
 */
import * as THREE from 'three';
import { shared, SKY } from './shaders.ts';

export interface Quality {
  id: 'baixo' | 'medio' | 'alto' | 'ultra';
  shadows: number;
  shadowSize: number;
  shadowFar: number;
  ao: boolean;
  bloom: boolean;
}

export const QUALITIES: Record<Quality['id'], Quality> = {
  baixo: { id: 'baixo', shadows: 0, shadowSize: 1024, shadowFar: 0, ao: false, bloom: true },
  medio: { id: 'medio', shadows: 2, shadowSize: 1536, shadowFar: 220, ao: true, bloom: true },
  alto: { id: 'alto', shadows: 3, shadowSize: 2048, shadowFar: 420, ao: true, bloom: true },
  ultra: { id: 'ultra', shadows: 3, shadowSize: 3072, shadowFar: 650, ao: true, bloom: true }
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
        const int S = 12;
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
        dyn = step(1.5, c.a);
        float amb = c.a - 2.0 * dyn;
        float ao = useAO > 0.5 ? texture(aoTex, uv).r : 1.0;
        return vec4(tm(max(c.rgb, 0.0) * mix(1.0, ao, clamp(amb, 0.0, 1.0))), c.a);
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
      varying vec2 vUv;
      void main() {
        vec3 c = texture(src, vUv).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        // o centro do ecrã conta mais
        float w = 1.0 - 0.6 * length(vUv - 0.5);
        gl_FragColor = vec4(log(max(l, 1e-4)) * w, w, 0.0, 1.0);
      }`,
      { src: { value: null } }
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
        // exposição alvo: cinzento médio a 0,18
        float target = 0.18 / max(l, 1e-4);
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
      varying vec2 vUv;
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
        vec3 t = aces(c * 1.05);
        // cor: um pouco mais de contraste e uma ponta quente nos claros, fria nas sombras
        float l = dot(t, vec3(0.2126, 0.7152, 0.0722));
        t = mix(vec3(l), t, 1.06);
        t += (vec3(0.012, 0.004, -0.012) * smoothstep(0.3, 0.9, l) + vec3(-0.008, 0.0, 0.012) * (1.0 - smoothstep(0.0, 0.35, l))) * (1.0 - night * 0.5);
        // vinheta
        vec2 q = vUv - 0.5;
        t *= 1.0 - dot(q, q) * 0.5;
        t = clamp(t, 0.0, 1.0);
        // sRGB e grão (que também tira as faixas dos degradês)
        vec3 s = mix(t * 12.92, 1.055 * pow(t, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, t));
        s += (ign(gl_FragCoord.xy) - 0.5) / 255.0 * 1.5;
        gl_FragColor = vec4(s, 1.0);
      }`,
      { src: { value: null }, bloom: { value: null }, expTex: { value: null }, texel: { value: new THREE.Vector2() }, bloomK: { value: 0.05 }, night: shared.night, frame: shared.frame }
    );
  }

  setSize(w: number, h: number): void {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.main?.dispose();
    this.aoRT?.dispose();
    this.aoBlur?.dispose();
    for (const t of [...this.hist, ...this.bloomRT, ...this.bloomUp]) t.dispose();
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.aoRT = target(Math.ceil(w / 2), Math.ceil(h / 2), THREE.UnsignedByteType);
    this.aoBlur = target(Math.ceil(w / 2), Math.ceil(h / 2), THREE.UnsignedByteType);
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
    r.render(scene, camera);
    const depth = this.main.depthTexture;
    // SSAO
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
    // TAA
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
    m.taa.uniforms.invVP.value.copy(vp).invert();
    m.taa.uniforms.prevVP.value.copy(this.prevVP);
    m.taa.uniforms.texel.value.copy(texel);
    m.taa.uniforms.histValid.value = this.histValid ? 1 : 0;
    this.draw(m.taa, dst);
    this.prevVP.copy(vpUnjittered);
    this.index = 1 - this.index;
    const resolved = dst.texture;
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
    // exposição
    m.lum.uniforms.src.value = resolved;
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
    // final
    m.final.uniforms.src.value = resolved;
    m.final.uniforms.bloom.value = this.bloomUp[0].texture;
    m.final.uniforms.expTex.value = eNext.texture;
    m.final.uniforms.texel.value.copy(texel);
    m.final.uniforms.bloomK.value = this.quality.bloom ? 0.045 + 0.05 * shared.night.value : 0;
    this.draw(m.final, null);
    this.histValid = true;
  }

  /** Volta a medir a exposição do zero (depois de uma viagem). */
  resetExposure(): void {
    this.mats.adapt.uniforms.reset.value = 1;
  }
}

export { SKY };
