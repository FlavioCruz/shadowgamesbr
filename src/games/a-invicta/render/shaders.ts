/**
 * Os materiais do mundo, todos com a mesma luz: sol direcional, céu e chão como luz ambiente (hemisfério),
 * nevoeiro exponencial com a cor do horizonte e, à noite, as janelas e os candeeiros acesos. Os uniformes
 * são partilhados (um objeto só), e a hora do dia mexe neles uma vez por frame.
 */
import * as THREE from 'three';
import { ATLAS_COLS, ATLAS_ROWS, CELL } from '../data/atlas.ts';
import { ROAD } from '../data/format.ts';

/** Cor do chão urbano no terreno (o shader reconhece-a e desenha as lajes). */
export const URBAN = [0.47, 0.46, 0.44];

export const shared = {
  sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
  sunColor: { value: new THREE.Color(1, 0.96, 0.88) },
  skyAmb: { value: new THREE.Color(0.45, 0.52, 0.62) },
  groundAmb: { value: new THREE.Color(0.28, 0.25, 0.22) },
  fogColor: { value: new THREE.Color(0.7, 0.78, 0.86) },
  fogDensity: { value: 0.0009 },
  zenith: { value: new THREE.Color(0.25, 0.45, 0.8) },
  horizon: { value: new THREE.Color(0.7, 0.78, 0.86) },
  night: { value: 0 },
  time: { value: 0 },
  atlas: { value: null as THREE.Texture | null }
};

/** Luz, nevoeiro e ruído comuns. */
const COMMON = /* glsl */ `
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform vec3 skyAmb;
uniform vec3 groundAmb;
uniform vec3 fogColor;
uniform float fogDensity;
uniform float night;
uniform float time;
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
vec3 shade(vec3 albedo, vec3 n, float ao) {
  float d = max(dot(n, sunDir), 0.0);
  vec3 amb = mix(groundAmb, skyAmb, n.y * 0.5 + 0.5);
  return albedo * (amb * ao + sunColor * d * (0.55 + 0.45 * ao));
}
vec3 fog(vec3 c) {
  float f = 1.0 - exp(-pow(vDepth * fogDensity, 2.0));
  return mix(c, fogColor, clamp(f, 0.0, 1.0));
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
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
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
      void main() {
        vec3 n = normalize(vNormal);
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
        if (abs(cell - ${CELL.ferro}.0) < 0.5) {
          // treliça de ferro: vazada só nas faces verticais e de perto (ao longe, com o alfa misturado
          // pelos mipmaps, piscaria); as faces de cima e de baixo das vigas são chapa
          float texels = max(length(dx), length(dy)) * ${ATLAS_COLS * 256}.0;
          if (!wall || texels > 2.5) tex = vec4(vec3(0.27, 0.23, 0.21) * mix(1.0, 0.8, step(0.5, 1.0 - tex.a)), 1.0);
          if (tex.a < 0.5) discard;
          glass = 0.0;
        } else {
          if (tex.a < 0.25) discard;
          // janelas (alfa entre 0,4 e 0,8): de dia refletem o céu, à noite algumas acendem
          glass = step(0.4, tex.a) * step(tex.a, 0.8);
        }
        vec3 tint = vAttr.rgb / 255.0;
        vec3 albedo = tex.rgb * tint;
        vec2 win = floor(vUv) + floor(vWorld.xz * 0.03);
        float lit = step(0.52, hash12(win));
        vec3 sky = mix(fogColor, skyAmb * 1.4, clamp(n.y + 0.4, 0.0, 1.0));
        albedo = mix(albedo, albedo * 0.45 + sky * 0.35, glass * (1.0 - night));
        // sombra de contacto na base e variação suave entre prédios
        float ao = wall ? mix(0.62, 1.0, clamp(vUv.y * 0.7 + 0.25, 0.0, 1.0)) : 1.0;
        albedo *= 0.92 + 0.16 * noise2(vWorld.xz * 0.05 + vWorld.y * 0.1);
        vec3 c = shade(albedo, n, ao);
        c += glass * lit * night * vec3(1.0, 0.78, 0.45) * 0.9;
        gl_FragColor = vec4(fog(c), 1.0);
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/* ------------------------------------------------------------------ terreno */

export function terrainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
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
        // escarpas: granito à vista
        float rock = smoothstep(0.78, 0.6, n.y);
        albedo = mix(albedo, vec3(0.42, 0.4, 0.37) * (0.8 + 0.3 * d), rock);
        // abaixo da água: lodo escuro
        albedo = mix(albedo, vec3(0.16, 0.15, 0.12), smoothstep(0.3, -1.0, vWorld.y));
        gl_FragColor = vec4(fog(shade(albedo, n, 1.0)), 1.0);
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/* ------------------------------------------------------------------ ruas, passeios, carris */

export function roadMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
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
        if (curb) {
          albedo = vec3(0.55, 0.54, 0.52) * (0.9 + 0.2 * grain);
        } else if (sidewalk || cls == ${ROAD.footway}.0 || cls == ${ROAD.pedestrian}.0) {
          // calçada portuguesa: cubos de calcário com ondas de basalto
          vec2 q = sidewalk ? vec2(vUv.x, along) : vec2(across, along);
          vec2 cube = floor(q * 9.0);
          // ao longe os cubos fundem-se (sem cintilar)
          float fine = 1.0 - smoothstep(0.2, 0.7, max(fwidth(q.x * 9.0), fwidth(q.y * 9.0)));
          float joint = max(line(fract(q.x * 9.0), 0.0, 0.18), line(fract(q.y * 9.0), 0.0, 0.18)) * fine;
          float wave = sin(q.y * 0.9 + sin(q.x * 1.7) * 1.4);
          float waveAa = fwidth(wave) + 0.02;
          float dark = smoothstep(0.72 - waveAa, 0.72 + waveAa, wave) * (1.0 - smoothstep(0.95 - waveAa, 0.95 + waveAa, wave)) * (sidewalk ? 1.0 : 0.0);
          vec3 stone = mix(vec3(0.74, 0.72, 0.68), vec3(0.17, 0.17, 0.18), dark);
          albedo = stone * (0.97 + (hash12(cube) - 0.5) * 0.18 * fine) * (1.0 - joint * 0.35) * (0.94 + 0.06 * fine);
          if (cls == ${ROAD.pedestrian}.0 && !sidewalk) albedo = mix(vec3(0.58, 0.56, 0.52), albedo, 0.35) * (0.9 + 0.15 * hash12(floor(q * 1.5)));
        } else if (cls == ${ROAD.steps}.0) {
          albedo = vec3(0.56, 0.54, 0.5) * (1.0 - 0.45 * line(fract(along / 0.32), 0.0, 0.08));
        } else if (cls == ${ROAD.rail}.0 || (cls == ${ROAD.tram}.0 && !streetTram)) {
          // balastro, travessas e carris
          float mid = width * 0.5;
          float fineB = 1.0 - smoothstep(0.2, 0.7, fwidth(vWorld.x * 14.0));
          vec3 ballast = vec3(0.36, 0.33, 0.3) * (0.95 + (hash12(floor(vWorld.xz * 14.0)) - 0.5) * 0.4 * fineB);
          float sleeper = step(fract(along / 0.6), 0.4) * step(abs(across - mid), 1.3);
          albedo = mix(ballast, vec3(0.3, 0.24, 0.18), sleeper);
          float rails = max(line(across, mid - 0.72, 0.09), line(across, mid + 0.72, 0.09));
          albedo = mix(albedo, vec3(0.62, 0.6, 0.58), rails);
        } else if (cobble) {
          // paralelepípedos de granito em fiadas
          vec2 q = vec2(across / 0.18, along / 0.2);
          q.x += floor(q.y) * 0.5;
          vec2 id = floor(q);
          float fineC = 1.0 - smoothstep(0.2, 0.7, max(fwidth(q.x), fwidth(q.y)));
          float gap = max(line(fract(q.x), 0.0, 0.14), line(fract(q.y), 0.0, 0.14)) * fineC;
          albedo = vec3(0.46, 0.45, 0.43) * (0.95 + (hash12(id) - 0.5) * 0.35 * fineC) * (1.0 - gap * 0.55) * (0.9 + 0.1 * fineC);
        } else {
          // asfalto com as marcas
          albedo = vec3(0.2, 0.2, 0.21) * (0.85 + 0.3 * grain);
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
            albedo = mix(albedo, vec3(0.86, 0.85, 0.8), paint * 0.9);
          }
          if (streetTram || cls == ${ROAD.tram}.0) {
            float mid = width * 0.5;
            float rails = max(line(across, mid - 0.72, 0.07), line(across, mid + 0.72, 0.07));
            albedo = mix(albedo, vec3(0.55, 0.54, 0.52), rails);
          }
        }
        gl_FragColor = vec4(fog(shade(albedo, n, 1.0)), 1.0);
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/* ------------------------------------------------------------------ objetos com cor por vértice */

/** Árvores, candeeiros, carros e o boneco: cor por vértice, com ou sem instâncias; `glow` acende à noite. */
export function propMaterial(opts: { sway?: boolean } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
    defines: opts.sway ? { SWAY: 1 } : {},
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      uniform float time;
      attribute vec3 color;
      attribute float glow;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying float vGlow;
      void main() {
        vec3 p = position;
        vColor = color;
        vGlow = glow;
        mat3 nm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          nm = nm * mat3(instanceMatrix);
          #ifdef USE_INSTANCING_COLOR
            vColor *= instanceColor;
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
      void main() {
        vec3 c = shade(vColor, normalize(vNormal), 1.0);
        c = mix(c, vColor * 1.6 + vec3(0.3, 0.2, 0.05), vGlow * night);
        gl_FragColor = vec4(fog(c), 1.0);
      }`
  });
}

/* ------------------------------------------------------------------ água */

export function waterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      void main() {
        vec3 p = position;
        ${VERT_TAIL}
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform vec3 zenith;
      uniform vec3 horizon;
      vec2 wave(vec2 p, vec2 dir, float freq, float speed, float amp) {
        float ph = dot(p, dir) * freq + time * speed;
        return dir * cos(ph) * freq * amp;
      }
      void main() {
        vec2 p = vWorld.xz;
        vec2 g = wave(p, normalize(vec2(1.0, 0.3)), 0.21, 1.3, 0.25)
               + wave(p, normalize(vec2(-0.4, 1.0)), 0.37, 1.9, 0.14)
               + wave(p, normalize(vec2(0.7, -0.8)), 0.93, 2.7, 0.05)
               + wave(p, normalize(vec2(-1.0, -0.2)), 2.1, 3.6, 0.02);
        g += (vec2(noise2(p * 0.8 + time * 0.3), noise2(p * 0.8 - time * 0.27)) - 0.5) * 0.12;
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 view = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(n, view), 0.0), 4.0) * 0.85 + 0.08;
        vec3 r = reflect(-view, n);
        vec3 sky = mix(horizon, zenith, clamp(r.y * 1.6, 0.0, 1.0));
        vec3 deep = vec3(0.03, 0.12, 0.14) * (0.4 + 0.6 * (1.0 - night));
        vec3 c = mix(deep + skyAmb * 0.12, sky, fres);
        float spec = pow(max(dot(r, sunDir), 0.0), 220.0);
        c += sunColor * spec * 2.5 * (1.0 - night);
        gl_FragColor = vec4(fog(c), 1.0);
      }`
  });
}

/* ------------------------------------------------------------------ céu */

export function skyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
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
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float night;
      varying vec3 vDir;
      float hash13(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.zyx + 31.32);
        return fract((p.x + p.y) * p.z);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 c = mix(horizon, zenith, pow(max(h, 0.0), 0.55));
        float s = max(dot(d, sunDir), 0.0);
        c += sunColor * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.25) * (1.0 - night * 0.8);
        // estrelas
        vec3 q = floor(d * 380.0);
        float star = step(0.9965, hash13(q)) * night * smoothstep(0.05, 0.3, d.y);
        c += vec3(star);
        gl_FragColor = vec4(c, 1.0);
      }`
  });
}
