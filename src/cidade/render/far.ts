/**
 * O horizonte (src/cidade/data/far.ts) no jogo: o relevo do mapa inteiro em ladrilhos de 2,5 km, com a cor do
 * chão, a mata, a água e o casario baixo (um tapete de telhados), e os prédios altos como caixas com janelas
 * (acesas à noite). Esconde-se onde os blocos já estão carregados (uma máscara por bloco), por isso não há
 * duas geometrias no mesmo sítio.
 */
import * as THREE from 'three';
import { CHUNK, WATER_LEVEL } from '../data/geo.ts';
import { GROUND } from '../data/format.ts';
import { FAR_BOX, unrgb565, type FarData } from '../data/far.ts';
import { CELL } from '../data/atlas.ts';
import { COMMON, shared } from './shaders.ts';

const TILE = 50; // pontos da grelha por ladrilho (2,5 km com o passo de 50 m)

const lin = (c: number) => Math.pow(c / 255, 2.2);
/** Albedo linear de cada tipo de chão (o mesmo ar que as texturas do chão perto). */
const GROUND_ALBEDO: Record<number, [number, number, number]> = {
  [GROUND.urban]: [0.15, 0.145, 0.135],
  [GROUND.grass]: [0.085, 0.13, 0.035],
  [GROUND.sand]: [0.58, 0.49, 0.32],
  [GROUND.rock]: [0.19, 0.18, 0.16],
  [GROUND.forest]: [0.03, 0.058, 0.016],
  [GROUND.water]: [0.02, 0.03, 0.03],
  [GROUND.yard]: [0.14, 0.125, 0.1],
  [GROUND.yardCovered]: [0.14, 0.125, 0.1]
};

const MASK = /* glsl */ `
uniform sampler2D farMask;
uniform vec4 farRect; // x0, z0 do primeiro bloco, tamanho do bloco, 0
uniform vec2 farMaskSize;
uniform vec4 farEdge; // x0, z0, x1, z1 do horizonte
/* 1 se o bloco de (x, z), mais um desvio em blocos, está carregado */
float farLoaded(vec2 p, vec2 off) {
  vec2 c = floor((p - farRect.xy) / farRect.z) + off;
  if (c.x < 0.0 || c.y < 0.0 || c.x >= farMaskSize.x || c.y >= farMaskSize.y) return 0.0;
  return texelFetch(farMask, ivec2(c), 0).r;
}
/* a cor do ar ao longe numa direção: para as bordas do mapa se desfazerem na neblina */
vec4 farEdgeFade(vec4 c) {
  vec2 p = vWorld.xz;
  float e = min(min(p.x - farEdge.x, farEdge.z - p.x), min(p.y - farEdge.y, farEdge.w - p.y));
  float k = smoothstep(0.0, 700.0, e);
  vec3 v = normalize(vWorld - cameraPosition);
  vec3 air = textureLod(envMap, normalize(vec3(v.x, 0.05, v.z)), 3.0).rgb;
  return vec4(mix(air, c.rgb, k), c.a * k);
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

function farTerrainMaterial(extra: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...(shared as unknown as Record<string, THREE.IUniform>), ...extra },
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      attribute vec3 albedo;
      attribute vec3 info;
      uniform sampler2D farMask;
      uniform vec4 farRect;
      uniform vec2 farMaskSize;
      varying vec3 vNormal;
      varying vec3 vAlbedo;
      varying vec3 vInfo;
      float loadedV(vec2 q) {
        vec2 c = floor((q - farRect.xy) / farRect.z);
        if (c.x < 0.0 || c.y < 0.0 || c.x >= farMaskSize.x || c.y >= farMaskSize.y) return 0.0;
        return texelFetch(farMask, ivec2(c), 0).r;
      }
      void main() {
        vec3 p = position;
        // saia: os pontos encostados a um bloco carregado descem para debaixo do chão de perto (a grelha de 50 m
        // não bate com a de 4 m nas encostas, e a borda do horizonte ficava a flutuar)
        float edge = max(max(loadedV(p.xz + vec2(2.0, 2.0)), loadedV(p.xz + vec2(-2.0, 2.0))), max(loadedV(p.xz + vec2(2.0, -2.0)), loadedV(p.xz + vec2(-2.0, -2.0))));
        p.y -= edge * 30.0;
        vNormal = normal;
        vAlbedo = albedo;
        vInfo = info;
        ${VERT_TAIL}
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${MASK}
      varying vec3 vNormal;
      varying vec3 vAlbedo;
      varying vec3 vInfo; // água, casario, mata
      void main() {
        if (farLoaded(vWorld.xz, vec2(0.0)) > 0.5) discard;
        vec2 xz = vWorld.xz;
        float water = smoothstep(0.3, 0.7, vInfo.x);
        float roofs = vInfo.y, forest = vInfo.z;
        vec3 n = normalize(vNormal);
        // a copa da mata: ondulada (luz e sombra das árvores)
        if (forest > 0.01) {
          vec2 g = vec2(noise2(xz / 9.0) - noise2(xz / 9.0 + vec2(0.37, 0.0)), noise2(xz / 9.0) - noise2(xz / 9.0 + vec2(0.0, 0.37)));
          n = normalize(n + vec3(g.x, 0.0, g.y) * 2.2 * forest);
        }
        vec3 c = vAlbedo;
        c *= mix(vec3(1.0), grassTint, clamp(forest + (1.0 - roofs) * (1.0 - water) * 0.5, 0.0, 1.0));
        // manchas grandes e o grão (um telhado, uma árvore)
        c *= 0.8 + 0.4 * noise2(xz * 0.004);
        c *= mix(1.0, 0.6 + 0.8 * noise2(xz / 7.0), roofs * 0.7 + forest * 0.5);
        // escarpas: granito à vista
        float rock = smoothstep(0.8, 0.6, n.y) * (1.0 - water);
        c = mix(c, vec3(0.2, 0.19, 0.17) * (0.7 + 0.5 * noise2(vec2(xz.x + xz.y, vWorld.y) * 0.05)), rock);
        float rough = mix(0.92, 0.12, water);
        if (water > 0.0) n = normalize(mix(n, vec3(0.0, 1.0, 0.0), water));
        // à noite: as luzes das ruas e das casas
        float aa = clamp(1.6 - length(fwidth(xz / 9.0)) * 1.5, 0.0, 1.0);
        float dots = mix(0.12, smoothstep(0.72, 0.92, noise2(xz / 9.0)), aa);
        vec3 em = vec3(1.0, 0.6, 0.28) * night * roofs * (1.0 - water) * dots * 2.2;
        if (water > 0.5) gWater = true;
        vec4 L = lit(c, n, rough, 0.0, 1.0, em, dot(n, sunDir) > 0.0 ? 1.0 : 0.0);
        gl_FragColor = farEdgeFade(fogged(L));
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

function farBoxMaterial(extra: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...(shared as unknown as Record<string, THREE.IUniform>), ...extra },
    vertexShader: /* glsl */ `
      ${VERT_HEAD}
      uniform sampler2D farMask;
      uniform vec4 farRect;
      uniform vec2 farMaskSize;
      uniform float boxReach;
      attribute vec4 iA; // x, z, meia largura, meio fundo
      attribute vec4 iB; // ângulo, base, altura, célula + 32 × bloco do prédio
      attribute vec3 iC; // cor (linear)
      varying vec3 vNormal;
      varying vec3 vColor;
      varying vec3 vFacade; // ao longo da fachada, altura acima do chão, número da caixa
      varying float vCell;
      void main() {
        float owner = floor(iB.w / 32.0);
        vec2 off = vec2(mod(owner, 3.0) - 1.0, floor(owner / 3.0) - 1.0);
        vec2 c = floor((iA.xy - farRect.xy) / farRect.z) + off;
        bool hide = distance(iA.xy, cameraPosition.xz) > boxReach;
        if (c.x >= 0.0 && c.y >= 0.0 && c.x < farMaskSize.x && c.y < farMaskSize.y && texelFetch(farMask, ivec2(c), 0).r > 0.5) hide = true;
        if (hide) {
          gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
          return;
        }
        float ca = cos(iB.x), sa = sin(iB.x);
        vec3 lp = vec3(position.x * iA.z, position.y * iB.z, position.z * iA.w);
        vec3 p = vec3(iA.x + lp.x * ca - lp.z * sa, iB.y + lp.y, iA.y + lp.x * sa + lp.z * ca);
        vNormal = vec3(normal.x * ca - normal.z * sa, normal.y, normal.x * sa + normal.z * ca);
        vColor = iC;
        vCell = mod(iB.w, 32.0);
        vFacade = vec3(abs(normal.x) > 0.5 ? lp.z : lp.x, lp.y - 1.5, iA.x * 0.37 + iA.y * 0.11);
        ${VERT_TAIL}
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${MASK}
      varying vec3 vNormal;
      varying vec3 vColor;
      varying vec3 vFacade;
      varying float vCell;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 c = vColor;
        float rough = 0.85;
        vec3 em = vec3(0.0);
        if (n.y > 0.5) {
          // a cobertura: gravilha, lajes e casas de máquinas (manchas)
          c = mix(vec3(0.16, 0.155, 0.145), c * 0.5, 0.35) * (0.75 + 0.5 * noise2(vWorld.xz / 6.0));
        } else {
          int cell = int(vCell + 0.5);
          // o desenho dos vãos: vão de 3,2 m e andar de 3 m; o vidro dos escritórios quase todo; as bandas do betão
          float bay = 3.2, fl = 3.0;
          vec4 w = vec4(0.22, 0.78, 0.3, 0.85); // janela: x0, x1, y0, y1 no vão
          if (cell == ${CELL.vidro}) { bay = 1.6; w = vec4(0.05, 0.95, 0.1, 0.95); }
          else if (cell == ${CELL.moderno}) { w = vec4(0.0, 1.0, 0.35, 0.78); }
          else if (cell == ${CELL.industrial}) { bay = 6.0; w = vec4(0.1, 0.9, 0.75, 0.9); }
          else if (cell == ${CELL.tijolo}) { bay = 3.6; fl = 2.8; w = vec4(0.3, 0.65, 0.35, 0.75); }
          vec2 g = vec2(vFacade.x / bay, vFacade.y / fl);
          vec2 f = fract(g);
          float win = step(w.x, f.x) * step(f.x, w.y) * step(w.z, f.y) * step(f.y, w.w) * step(0.0, vFacade.y);
          float avg = (w.y - w.x) * (w.w - w.z);
          // ao longe as janelas são menores que um pixel: a média (sem cintilar)
          float aa = clamp(1.5 - length(fwidth(g)) * 2.0, 0.0, 1.0);
          float k = mix(avg, win, aa);
          vec3 glass = vec3(0.025, 0.03, 0.035);
          c = mix(c, glass, k);
          rough = mix(0.85, 0.15, k);
          // à noite: uma parte das janelas acesas (por janela; ao longe, a média)
          float on = step(hash12(floor(g) + vFacade.z), 0.38);
          float lights = mix(0.38, on, aa) * k;
          em = vec3(1.0, 0.78, 0.5) * night * lights * 2.4;
          // o pé dos prédios mais escuro (a rua, as árvores)
          c *= mix(0.55, 1.0, smoothstep(0.0, 6.0, vFacade.y));
        }
        vec4 L = lit(c, n, rough, 0.0, 1.0, em, dot(n, sunDir) > 0.0 ? 1.0 : 0.0);
        gl_FragColor = farEdgeFade(fogged(L));
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/** A caixa de base: -1..1 em x e z, 0..1 em y, sem a face de baixo. */
function unitBox(): THREE.BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    idx: number[] = [];
  const face = (n: [number, number, number], corners: [number, number, number][]) => {
    const b = pos.length / 3;
    for (const c of corners) {
      pos.push(...c);
      nor.push(...n);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  face([1, 0, 0], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]]);
  face([-1, 0, 0], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]]);
  face([0, 0, 1], [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]]);
  face([0, 0, -1], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]]);
  face([0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

interface Tile {
  ground: THREE.Mesh;
  boxes: THREE.Mesh | null;
  bounds: THREE.Box3;
  center: THREE.Vector2;
}

export class FarLayer {
  readonly group = new THREE.Group();
  private readonly tiles: Tile[] = [];
  private readonly maskData: Uint8Array<ArrayBuffer>;
  private readonly mask: THREE.DataTexture;
  private readonly range: { x0: number; z0: number; x1: number; z1: number };
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly frustum = new THREE.Frustum();
  private readonly pv = new THREE.Matrix4();
  private readonly tileSize: number;
  /** Até onde se veem as caixas dos prédios (m). */
  boxReach = 9000;
  constructor(data: FarData, range: { x0: number; z0: number; x1: number; z1: number }) {
    this.range = range;
    const mw = range.x1 - range.x0 + 1,
      mh = range.z1 - range.z0 + 1;
    this.maskData = new Uint8Array(mw * mh);
    this.mask = new THREE.DataTexture(this.maskData, mw, mh, THREE.RedFormat, THREE.UnsignedByteType);
    this.mask.minFilter = this.mask.magFilter = THREE.NearestFilter;
    this.mask.needsUpdate = true;
    const { x0, z0, step, w, h } = data;
    this.tileSize = TILE * step;
    this.uniforms = {
      farMask: { value: this.mask },
      farRect: { value: new THREE.Vector4(range.x0 * CHUNK, range.z0 * CHUNK, CHUNK, 0) },
      farMaskSize: { value: new THREE.Vector2(mw, mh) },
      farEdge: { value: new THREE.Vector4(x0, z0, x0 + (w - 1) * step, z0 + (h - 1) * step) },
      boxReach: { value: this.boxReach }
    };
    const groundMat = Object.assign(farTerrainMaterial(this.uniforms), { name: 'horizonte' });
    const boxMat = Object.assign(farBoxMaterial(this.uniforms), { name: 'horizonte-predios' });
    // a altura com o casario (o tapete de telhados levanta o chão), o albedo e a informação de cada ponto
    const n = w * h;
    const y = new Float32Array(n);
    const alb = new Float32Array(n * 3),
      inf = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const g = data.ground[k];
      const water = g === GROUND.water;
      const cov = Math.min(1, (data.cover[k] / 255) * 1.6);
      // a água do mar fica abaixo do plano de água do céu (que a desenha com ondas e reflexos até ao horizonte); a
      // água acima do mar (lagos, açudes) fica ao seu nível
      y[k] = water ? (data.height[k] > WATER_LEVEL + 1 ? data.height[k] : Math.min(data.height[k], WATER_LEVEL - 1.5)) : data.height[k] + (data.lowH[k] / 4) * cov * 0.85;
      const a = GROUND_ALBEDO[g] ?? GROUND_ALBEDO[GROUND.urban];
      const [rr, rg, rb] = unrgb565(data.roof[k]);
      const roof = [lin(rr), lin(rg), lin(rb)];
      for (let i = 0; i < 3; i++) alb[k * 3 + i] = water ? a[i] : a[i] + (roof[i] - a[i]) * cov;
      inf[k * 3] = water ? 1 : 0;
      inf[k * 3 + 1] = water ? 0 : Math.max(cov, g === GROUND.urban || g === GROUND.yard || g === GROUND.yardCovered ? 0.35 : 0);
      inf[k * 3 + 2] = g === GROUND.forest ? 1 - cov : 0;
    }
    const H = (i: number, j: number) => y[Math.max(0, Math.min(w - 1, i)) + w * Math.max(0, Math.min(h - 1, j))];
    // as caixas por ladrilho
    const tw = Math.ceil((w - 1) / TILE),
      th = Math.ceil((h - 1) / TILE);
    const byTile: number[][] = Array.from({ length: tw * th }, () => []);
    const nb = data.boxes.length / FAR_BOX;
    for (let k = 0; k < nb; k++) {
      const ti = Math.max(0, Math.min(tw - 1, Math.floor((data.boxes[k * FAR_BOX] - x0) / (TILE * step)))),
        tj = Math.max(0, Math.min(th - 1, Math.floor((data.boxes[k * FAR_BOX + 1] - z0) / (TILE * step))));
      byTile[ti + tw * tj].push(k);
    }
    const box = unitBox();
    for (let tj = 0; tj < th; tj++)
      for (let ti = 0; ti < tw; ti++) {
        const i0 = ti * TILE,
          j0 = tj * TILE,
          i1 = Math.min(w - 1, i0 + TILE),
          j1 = Math.min(h - 1, j0 + TILE);
        const cw = i1 - i0 + 1,
          ch = j1 - j0 + 1;
        const pos = new Float32Array(cw * ch * 3),
          nor = new Float32Array(cw * ch * 3),
          ta = new Float32Array(cw * ch * 3),
          ti3 = new Float32Array(cw * ch * 3);
        let ymin = Infinity,
          ymax = -Infinity;
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const v = i - i0 + cw * (j - j0),
              k = i + w * j;
            pos[v * 3] = x0 + i * step;
            pos[v * 3 + 1] = y[k];
            pos[v * 3 + 2] = z0 + j * step;
            ymin = Math.min(ymin, y[k]);
            ymax = Math.max(ymax, y[k]);
            const nx = H(i - 1, j) - H(i + 1, j),
              nz = H(i, j - 1) - H(i, j + 1),
              ny = 2 * step;
            const l = Math.hypot(nx, ny, nz);
            nor[v * 3] = nx / l;
            nor[v * 3 + 1] = ny / l;
            nor[v * 3 + 2] = nz / l;
            for (let q = 0; q < 3; q++) {
              ta[v * 3 + q] = alb[k * 3 + q];
              ti3[v * 3 + q] = inf[k * 3 + q];
            }
          }
        const idx: number[] = [];
        for (let j = 0; j < ch - 1; j++)
          for (let i = 0; i < cw - 1; i++) {
            const a = i + cw * j;
            idx.push(a, a + cw, a + 1, a + 1, a + cw, a + cw + 1);
          }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.setAttribute('albedo', new THREE.BufferAttribute(ta, 3));
        geo.setAttribute('info', new THREE.BufferAttribute(ti3, 3));
        geo.setIndex(idx);
        geo.computeBoundingSphere();
        const ground = new THREE.Mesh(geo, groundMat);
        ground.frustumCulled = false;
        ground.matrixAutoUpdate = false;
        this.group.add(ground);
        // as caixas
        const list = byTile[ti + tw * tj];
        let boxes: THREE.Mesh | null = null;
        if (list.length) {
          const ib = new THREE.InstancedBufferGeometry();
          ib.setIndex(box.getIndex());
          ib.setAttribute('position', box.getAttribute('position'));
          ib.setAttribute('normal', box.getAttribute('normal'));
          const A = new Float32Array(list.length * 4),
            B = new Float32Array(list.length * 4),
            C = new Float32Array(list.length * 3);
          list.forEach((k, q) => {
            const b = data.boxes.subarray(k * FAR_BOX, k * FAR_BOX + FAR_BOX);
            A.set([b[0], b[1], b[2], b[3]], q * 4);
            B.set([b[4], b[5], b[6], b[8] + 32 * b[9]], q * 4);
            const [r, g, bl] = unrgb565(b[7]);
            C.set([lin(r), lin(g), lin(bl)], q * 3);
            ymax = Math.max(ymax, b[5] + b[6]);
          });
          ib.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4));
          ib.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4));
          ib.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3));
          ib.instanceCount = list.length;
          boxes = new THREE.Mesh(ib, boxMat);
          boxes.frustumCulled = false;
          boxes.matrixAutoUpdate = false;
          this.group.add(boxes);
        }
        const bx0 = x0 + i0 * step,
          bz0 = z0 + j0 * step,
          bx1 = x0 + i1 * step,
          bz1 = z0 + j1 * step;
        this.tiles.push({
          ground,
          boxes,
          bounds: new THREE.Box3(new THREE.Vector3(bx0 - 60, ymin - 5, bz0 - 60), new THREE.Vector3(bx1 + 60, ymax + 5, bz1 + 60)),
          center: new THREE.Vector2((bx0 + bx1) / 2, (bz0 + bz1) / 2)
        });
      }
    this.group.matrixAutoUpdate = false;
  }

  /** Os blocos carregados (com a malha pronta): aí o horizonte não se desenha. */
  setLoaded(keys: Iterable<[number, number]>): void {
    const mw = this.range.x1 - this.range.x0 + 1;
    const next = new Uint8Array(this.maskData.length);
    for (const [cx, cz] of keys) {
      const i = cx - this.range.x0,
        j = cz - this.range.z0;
      if (i >= 0 && j >= 0 && i < mw && j * mw + i < next.length) next[i + mw * j] = 255;
    }
    for (let k = 0; k < next.length; k++)
      if (next[k] !== this.maskData[k]) {
        this.maskData.set(next);
        this.mask.needsUpdate = true;
        return;
      }
  }

  /** Só os ladrilhos à frente da câmara; as caixas até `boxReach`. */
  update(camera: THREE.PerspectiveCamera): void {
    this.uniforms.boxReach.value = this.boxReach;
    this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pv);
    const cx = camera.position.x,
      cz = camera.position.z;
    const half = this.tileSize / 2;
    for (const t of this.tiles) {
      const vis = this.frustum.intersectsBox(t.bounds);
      t.ground.visible = vis;
      if (t.boxes) t.boxes.visible = vis && Math.max(Math.abs(t.center.x - cx), Math.abs(t.center.y - cz)) - half * 1.42 < this.boxReach;
    }
  }
}
