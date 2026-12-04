/**
 * Materiais da malha do mundo. A malha só traz a cor (já com a sombra de canto) e o "padrão" de cada
 * face; o shader acha o voxel pela posição e desenha o resto: variação de cor de voxel para voxel, um
 * friso escuro nas arestas (perto da câmera), tábuas, tijolos, telhas, casca de tronco, palha, folhas, a
 * grama na beira dos blocos de terra, capim e trigo recortados e balançando, e a rocha derretida que
 * brilha. A água tem material próprio, com ondinhas e reflexo do sol.
 */
import * as THREE from 'three';
import { VOXEL } from '../materials.js';

export const uniforms = { uTime: { value: 0 } };

const COMMON = /* glsl */ `
uniform float uTime;
varying vec3 vVox;
varying vec3 vWN;
varying float vPat;
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

const VERTEX_HEAD = /* glsl */ `
attribute float aMat;
${COMMON}
`;
/* posição do voxel no mundo; as plantas balançam com o vento (só a parte de cima) */
const VERTEX_BODY = /* glsl */ `
vPat = aMat;
vWN = normal;
vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
vVox = wp0.xyz / ${VOXEL.toFixed(2)};
if (aMat > 13.5 && aMat < 16.5) {
  // só os vértices de cima (y fracionário: a base fica no inteiro) balançam
  float k = fract(transformed.y) > 0.01 ? 1.0 : 0.0;
  float w = sin(uTime * 1.7 + vVox.x * 0.35 + vVox.z * 0.27) * 0.12 + sin(uTime * 3.1 + vVox.x * 0.9) * 0.04;
  transformed.x += w * k;
  transformed.z += w * 0.6 * k;
}
`;

/* recorte das plantas (capim, trigo, flores): lâminas finas com a ponta afinando */
const PLANT_CUT = /* glsl */ `
float plantCut(vec3 vv, float pat){
  vec3 cell = floor(vv - vec3(0.0, 0.001, 0.0));
  float u = fract(vv.x + vv.z * 0.37);
  float v = vv.y - cell.y;
  if (pat > 13.5 && pat < 14.5) v = (vv.y - floor(vv.y)) * 0.55 + 0.4 * step(0.5, h13(cell));
  float blades = pat > 14.5 ? 5.0 : 7.0;
  float b = floor(u * blades);
  float bu = fract(u * blades);
  float hb = 0.55 + 0.45 * h13(cell + vec3(b, 3.0, 1.0));
  float width = (1.0 - v / hb) * 0.5;
  return (v > hb || abs(bu - 0.5) > width) ? 1.0 : 0.0;
}
`;

function patch(shader, fragmentBody, depthOnly = false, local = false) {
  shader.uniforms.uTime = uniforms.uTime;
  // local: o voxel vem da posição dentro da própria malha (navio), não do mundo
  const body = local ? VERTEX_BODY.replace(`vVox = wp0.xyz / ${VOXEL.toFixed(2)};`, 'vVox = transformed;') : VERTEX_BODY;
  shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + body);
  shader.fragmentShader = COMMON + PLANT_CUT + shader.fragmentShader.replace(depthOnly ? '#include <clipping_planes_fragment>' : '#include <color_fragment>', (depthOnly ? '#include <clipping_planes_fragment>\n' : '#include <color_fragment>\n') + fragmentBody);
}

const SURFACE = /* glsl */ `
{
  vec3 n = normalize(vWN);
  float pat = floor(vPat + 0.5);
  if (pat > 13.5 && pat < 16.5) {
    if (plantCut(vVox, pat) > 0.5) discard;
    vec3 cell = floor(vVox - vec3(0.0, 0.001, 0.0));
    float v = fract(vVox.y);
    diffuseColor.rgb *= 0.72 + 0.45 * v + (h13(cell) - 0.5) * 0.2;
    if (pat > 15.5 && v > 0.62) {
      float c = h13(cell + vec3(floor(fract(vVox.x + vVox.z * 0.37) * 5.0), 9.0, 2.0));
      diffuseColor.rgb = c < 0.33 ? vec3(0.86, 0.22, 0.24) : c < 0.66 ? vec3(0.95, 0.82, 0.25) : vec3(0.62, 0.42, 0.9);
    }
  } else {
    vec3 cell = floor(vVox - n * 0.5);
    vec3 f = vVox - cell;
    vec2 uv = abs(n.y) > 0.5 ? f.xz : abs(n.x) > 0.5 ? f.zy : f.xy;
    float hv = h13(cell);
    vec3 col = diffuseColor.rgb;
    float dist = length(vViewPosition);
    float near = 1.0 - smoothstep(18.0, 46.0, dist);
    col *= 0.94 + hv * 0.12;
    if (pat < 0.5) {
      col *= 0.96 + 0.08 * h13(floor(vVox * 2.0));
    } else if (pat < 1.5) {
      // grama: em cima, verde salpicado; dos lados, terra com a franja verde no alto
      if (n.y > 0.5) col *= 0.9 + 0.2 * h13(floor(vVox * 4.0));
      else {
        float fringe = 0.42 - 0.2 * h12(floor(vec2(uv.x * 5.0, 0.0)) + cell.xz);
        if (n.y < -0.5 || uv.y < fringe) col = vec3(0.478, 0.333, 0.212) * clamp(vColor.g / 0.498, 0.0, 1.0) * (0.92 + 0.16 * hv);
      }
    } else if (pat < 2.5) {
      // tábuas: duas por voxel, com a junta escura
      float row = uv.y * 2.0;
      float plank = floor(row);
      col *= 0.92 + 0.16 * h13(cell + vec3(plank, 7.0, 0.0));
      col *= mix(0.72, 1.0, smoothstep(0.0, 0.08, min(fract(row), 1.0 - fract(row))));
      col *= 0.96 + 0.06 * sin((uv.x + plank * 0.37) * 40.0) * near;
    } else if (pat < 3.5) {
      // tijolo: duas fiadas por voxel, juntas desencontradas
      float row = floor(uv.y * 2.0);
      float bx = fract(uv.x + row * 0.5);
      float mortar = min(min(fract(uv.y * 2.0), 1.0 - fract(uv.y * 2.0)) * 2.0, min(bx, 1.0 - bx));
      col *= 0.9 + 0.2 * h13(cell + vec3(row, 3.0, 0.0));
      col = mix(vec3(0.72, 0.68, 0.62), col, smoothstep(0.03, 0.07, mortar));
    } else if (pat < 4.5) {
      // folhas: manchas claras e escuras miúdas
      float s = h13(floor(vVox * 4.0));
      col *= 0.78 + 0.4 * s;
    } else if (pat < 5.5) {
      // palha: fios no sentido da descida
      float s = h12(vec2(floor((abs(n.y) > 0.5 ? uv.x : uv.x) * 9.0), cell.x + cell.z * 3.0 + cell.y));
      col *= 0.82 + 0.3 * s;
    } else if (pat < 6.5) {
      col *= 0.88 + 0.18 * h13(floor(vVox * 1.5)) + 0.06 * h13(floor(vVox * 4.0));
    } else if (pat < 7.5) {
      // pedra de muro: blocos irregulares, dois por voxel
      float row = floor(uv.y * 2.0);
      float bx = fract(uv.x * 1.5 + row * 0.5 + h12(vec2(row, cell.y)) * 0.3);
      float mortar = min(min(fract(uv.y * 2.0), 1.0 - fract(uv.y * 2.0)) * 2.0, min(bx, 1.0 - bx) * 1.5);
      col *= 0.86 + 0.24 * h13(cell + vec3(row, floor(uv.x * 1.5 + row * 0.5), 0.0));
      col = mix(col * 0.62, col, smoothstep(0.02, 0.08, mortar));
    } else if (pat < 8.5) {
      // tronco: anéis em cima e embaixo, casca nos lados
      if (abs(n.y) > 0.5) {
        float r = length(uv - 0.5);
        col = mix(col * 1.5, col * 1.2, 0.5 + 0.5 * sin(r * 40.0));
        col = mix(col, diffuseColor.rgb * 0.8, smoothstep(0.38, 0.48, r));
      } else col *= 0.78 + 0.34 * h12(vec2(floor(uv.x * 6.0), cell.x * 3.0 + cell.z + floor(uv.y * 2.0) * 0.0));
    } else if (pat < 10.5) {
      // telhas: fileiras com a borda de baixo escura
      float row = uv.y * 3.0;
      float tile = floor(uv.x * 2.0 + floor(row) * 0.5);
      col *= 0.9 + 0.16 * h13(cell + vec3(tile, floor(row), 5.0));
      col *= mix(0.68, 1.0, smoothstep(0.0, 0.25, fract(row)));
    } else if (pat < 11.5) {
      // vidro: claro com moldura
      float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
      col = e < 0.08 ? vec3(0.3, 0.22, 0.15) : col * (1.05 + 0.1 * uv.y);
    } else if (pat < 12.5) {
      col *= 0.97 + 0.05 * h13(floor(vVox * 3.0));
    } else if (pat < 13.5) {
      float c = h13(floor(vVox * 3.0));
      col *= 0.8 + 0.5 * c;
    } else if (pat < 17.5) {
      // rocha derretida: fissuras brilhando
      float c = h13(floor(vVox * 3.0));
      col = mix(vec3(0.25, 0.08, 0.04), vec3(1.0, 0.5, 0.12), smoothstep(0.35, 0.8, c));
    } else if (pat < 18.5) {
      // minério: pedra cinza com pintas da cor do material
      vec3 stoneCol = vec3(0.5, 0.5, 0.52) * (0.86 + 0.2 * h13(floor(vVox * 1.5)));
      float s = h13(floor(vVox * 5.0));
      col = mix(stoneCol, diffuseColor.rgb * 1.15, step(0.72, s));
    } else if (pat < 19.5) {
      // chapa com rebites e junta
      float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
      vec2 rv = abs(fract(uv * 2.0) - 0.5);
      float rivet = 1.0 - smoothstep(0.06, 0.1, length(rv - vec2(0.32)));
      col *= 0.9 + 0.12 * h13(cell) + 0.25 * rivet;
      col *= mix(0.65, 1.0, smoothstep(0.02, 0.06, e));
    } else if (pat < 20.5) {
      // portão: tábuas em pé, cintas de ferro
      float plank = floor(uv.x * 3.0);
      col *= 0.88 + 0.18 * h13(cell + vec3(plank, 4.0, 1.0));
      col *= mix(0.7, 1.0, smoothstep(0.0, 0.1, min(fract(uv.x * 3.0), 1.0 - fract(uv.x * 3.0))));
      if (abs(uv.y - 0.25) < 0.07 && mod(cell.y, 2.0) < 0.5) col = vec3(0.22, 0.23, 0.25);
    } else if (pat > 21.5 && pat < 22.5) {
      // vidro espelhado: reflexo do céu mais claro em cima, caixilho de alumínio fino
      float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
      col = e < 0.05 ? vec3(0.6, 0.63, 0.66) : col * (0.82 + 0.45 * uv.y) + vec3(0.04, 0.06, 0.08) * h13(cell);
    } else if (pat > 22.5 && pat < 23.5) {
      // asfalto: grão miúdo
      col *= 0.9 + 0.16 * h13(floor(vVox * 6.0));
    } else if (pat > 23.5) {
      // reboco pintado: liso, com uma faixa mais escura no rodapé de cada andar
      col *= 0.97 + 0.05 * h13(floor(vVox * 2.0));
      if (mod(cell.y, 6.0) < 0.5 && uv.y < 0.3) col *= 0.82;
    } else {
      // lanterna: moldura escura e vidro aceso
      float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
      col = e < 0.14 ? vec3(0.16, 0.13, 0.1) : diffuseColor.rgb * (1.1 + 0.15 * sin(uTime * 7.0 + hv * 20.0));
    }
    // friso das arestas (só perto: longe vira serrilhado)
    float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    col *= mix(1.0, mix(0.84, 1.0, smoothstep(0.0, 0.06, edge)), near);
    diffuseColor.rgb = col;
  }
}
`;

const DEPTH_CUT = /* glsl */ `
{
  float pat = floor(vPat + 0.5);
  if (pat > 13.5 && pat < 16.5 && plantCut(vVox, pat) > 0.5) discard;
}
`;

export const terrainMaterial = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 6, specular: 0x0c0c0c });
terrainMaterial.onBeforeCompile = shader => {
  patch(shader, SURFACE);
  // brilho da rocha derretida (padrão 17)
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif ((vPat > 16.5 && vPat < 17.5) || (vPat > 20.5 && vPat < 21.5)) totalEmissiveRadiance += diffuseColor.rgb * 1.4;');
};
terrainMaterial.customProgramCacheKey = () => 'ra-terrain';

/** O mesmo material para malhas que andam (navios): o desenho segue o barco. */
export const terrainLocal = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 8, specular: 0x101010 });
terrainLocal.onBeforeCompile = shader => {
  patch(shader, SURFACE, false, true);
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif ((vPat > 16.5 && vPat < 17.5) || (vPat > 20.5 && vPat < 21.5)) totalEmissiveRadiance += diffuseColor.rgb * 1.4;');
};
terrainLocal.customProgramCacheKey = () => 'ra-terrain-local';

/** Sombra com o mesmo recorte das plantas (senão o capim faz sombra quadrada). */
export const terrainDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
terrainDepth.onBeforeCompile = shader => patch(shader, DEPTH_CUT, true);
terrainDepth.customProgramCacheKey = () => 'ra-terrain-depth';

/* ---------------- água ---------------- */
export const waterMaterial = new THREE.MeshPhongMaterial({
  color: 0x3a8db8,
  transparent: true,
  opacity: 0.74,
  shininess: 120,
  specular: 0xb8d8f0,
  vertexColors: false,
  depthWrite: false
});
waterMaterial.onBeforeCompile = shader => {
  shader.uniforms.uTime = uniforms.uTime;
  shader.vertexShader = 'uniform float uTime;\nvarying vec3 vWPos;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
    vec4 wq = modelMatrix * vec4(transformed, 1.0);
    vWPos = wq.xyz;
    if (normal.y > 0.5) transformed.y += (sin(wq.x * 1.3 + uTime * 1.6) + sin(wq.z * 1.1 - uTime * 1.2)) * 0.035;`
  );
  shader.fragmentShader = 'uniform float uTime;\nvarying vec3 vWPos;\n' + shader.fragmentShader.replace(
    '#include <normal_fragment_begin>',
    `#include <normal_fragment_begin>
    {
      vec2 p = vWPos.xz;
      float a = sin(p.x * 2.1 + uTime * 1.9 + sin(p.y * 1.3)) + sin(p.y * 2.7 - uTime * 1.4 + sin(p.x * 0.7));
      float b = sin(p.x * 3.3 - uTime * 2.3) + sin(p.y * 3.9 + uTime * 1.7 + sin(p.x * 1.1));
      normal = normalize(normal + (viewMatrix * vec4(a * 0.05, 0.0, b * 0.05, 0.0)).xyz);
    }`
  );
};
waterMaterial.customProgramCacheKey = () => 'ra-water';
