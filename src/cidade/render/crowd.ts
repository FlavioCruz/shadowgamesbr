/**
 * A multidão: as pessoas feitas no pipeline (pipeline/pessoas: o MakeHuman com as capturas da CMU), uma malha de
 * perto e uma de longe por pessoa, desenhadas em instâncias. As animações (andar, estar parado) passam no
 * carregamento para uma textura de ossos (uma linha por quadro, 4 texels por osso: a matriz do osso já com a
 * inversa da pose de ligação), e o shader roda cada vértice pelos seus 4 ossos, a misturar dois quadros.
 *
 * Cada instância diz onde está (x, y, z, rumo) e que clipe faz, desde quando e a que ritmo (a velocidade do
 * peão sobre a do clipe: os pés não escorregam).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { shared, COMMON } from './shaders.ts';
import { CAST } from './shadows.ts';

const U = shared as unknown as Record<string, THREE.IUniform>;
const FPS = 30;
/** Peças por instância: x, y, z, rumo; primeira linha do clipe, quadros, desfasamento (s), ritmo. */
const PIECE = 8;
/** De perto até aqui (m); depois, a malha de longe. */
export const CROWD_NEAR = 26;
/** Até onde as pessoas de longe fazem sombra (além disto ficam fora da primeira cascata, e as instâncias desenhavam-se
 * nela à mesma: ~0,7 ms de sombra em Copacabana e na Tijuca). */
export const CROWD_SHADOW = 45;

interface Kind {
  near: THREE.Mesh;
  far: THREE.Mesh;
  nearBuf: THREE.InstancedInterleavedBuffer;
  farBuf: THREE.InstancedInterleavedBuffer;
  nNear: number;
  nFar: number;
  /** As de longe sem sombra (além de CROWD_SHADOW). */
  distant: THREE.Mesh;
  distantBuf: THREE.InstancedInterleavedBuffer;
  nDistant: number;
  /** Por clipe: a primeira linha na textura dos ossos e os quadros. */
  clips: Map<string, { row: number; frames: number; speed: number }>;
}

const SKIN = /* glsl */ `
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec4 iP;
attribute vec4 iA;
uniform sampler2D boneTex;
uniform float time;
mat4 boneAt(float b, float row) {
  int x = int(b) * 4;
  int y = int(row);
  return mat4(texelFetch(boneTex, ivec2(x, y), 0), texelFetch(boneTex, ivec2(x + 1, y), 0), texelFetch(boneTex, ivec2(x + 2, y), 0), texelFetch(boneTex, ivec2(x + 3, y), 0));
}
mat4 skinAt(float row) {
  return boneAt(skinIndex.x, row) * skinWeight.x + boneAt(skinIndex.y, row) * skinWeight.y + boneAt(skinIndex.z, row) * skinWeight.z + boneAt(skinIndex.w, row) * skinWeight.w;
}
// a posição (e a normal) no mundo: os ossos do quadro (misturados com o seguinte), o rumo e o sítio
vec3 skinned(out vec3 nrm) {
  float f = mod((time * iA.w + iA.z) * ${FPS}.0, iA.y);
  float f0 = floor(f);
#ifdef ONE_FRAME
  mat4 m = skinAt(iA.x + f0);
#else
  float k = f - f0;
  mat4 m = skinAt(iA.x + f0) * (1.0 - k) + skinAt(iA.x + mod(f0 + 1.0, iA.y)) * k;
#endif
  vec3 p = (m * vec4(position, 1.0)).xyz;
  vec3 n = mat3(m) * normal;
  float cy = cos(iP.w), sy = sin(iP.w);
  nrm = normalize(vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy));
  return vec3(iP.x + p.x * cy + p.z * sy, iP.y + p.y, iP.z - p.x * sy + p.z * cy);
}
`;

function crowdMaterial(boneTex: THREE.Texture, atlas: THREE.Texture, oneFrame: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'pessoas',
    defines: oneFrame ? { ONE_FRAME: '' } : {},
    uniforms: { ...U, boneTex: { value: boneTex }, atlas: { value: atlas } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec2 vUv;
      ${SKIN}
      void main() {
        vec3 nrm;
        vec3 p = skinned(nrm);
        vNormal = nrm;
        vUv = uv;
        vWorld = p;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D atlas;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(atlas, vUv);
        if (t.a < 0.4) discard;
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 albedo = pow(t.rgb, vec3(2.2));
        // dentro do shopping (a máscara do contorno, abaixo do terraço) a luz das luminárias, como no material de lá, e
        // sem o sol: com a sombra do telhado e só o céu, a gente lá dentro ficava escura
        float im = inMall(vWorld) * step(vWorld.y, mallY.x + 23.0);
        float sh = im > 0.5 ? 0.0 : sunShadow(vWorld, n);
        vec3 fill = albedo * vec3(1.0, 0.95, 0.86) * (1.0 + 0.2 * max(n.y, 0.0)) * 1.05 * im;
        vec4 c = lit(albedo, n, 0.75, 0.0, im > 0.5 ? 0.2 : 1.0, fill, sh);
        c.a += 2.0;
        gl_FragColor = fogged(c);
      }`,
    side: THREE.DoubleSide
  });
}

function crowdDepthMaterial(boneTex: THREE.Texture, atlas: THREE.Texture, oneFrame: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: oneFrame ? { ONE_FRAME: '' } : {},
    uniforms: { time: shared.time, boneTex: { value: boneTex }, atlas: { value: atlas } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      ${SKIN}
      void main() {
        vec3 nrm;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(skinned(nrm), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D atlas;
      varying vec2 vUv;
      void main() {
        if (texture2D(atlas, vUv).a < 0.4) discard;
        gl_FragColor = vec4(1.0);
      }`,
    side: THREE.DoubleSide
  });
}

/** O JSON de um GLB (para os extras dos clipes: a velocidade do passo). */
function glbJson(buf: ArrayBuffer): { animations?: { name: string; extras?: { speed?: number } }[] } {
  const v = new DataView(buf);
  const len = v.getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len)));
}

export class Crowd {
  private kinds: Kind[] = [];
  private max: number;
  private constructor(max: number) {
    this.max = max;
  }

  get count(): number {
    return this.kinds.length;
  }

  /** Carrega as pessoas de `dir` (pessoas.json, NN.glb, NN.webp); sem elas, null. */
  static async load(scene: THREE.Scene, dir: string, max = 48): Promise<Crowd | null> {
    const res = await fetch(`${dir}/pessoas.json`).catch(() => null);
    if (!res || !res.ok) return null;
    const list = (await res.json()) as { people: { file: string }[] };
    const crowd = new Crowd(max);
    const loader = new GLTFLoader();
    const texLoader = new THREE.TextureLoader();
    await Promise.all(
      list.people.map(async p => {
        const buf = await (await fetch(`${dir}/${p.file}.glb`)).arrayBuffer();
        const meta = glbJson(buf);
        const gl = await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((ok, bad) => loader.parse(buf, '', g => ok(g as never), bad));
        const atlas = await texLoader.loadAsync(`${dir}/${p.file}.webp`);
        atlas.flipY = false;
        atlas.anisotropy = 4;
        crowd.kinds.push(crowd.makeKind(scene, gl, meta, atlas));
      })
    );
    return crowd;
  }

  private makeKind(scene: THREE.Scene, gl: { scene: THREE.Group; animations: THREE.AnimationClip[] }, meta: ReturnType<typeof glbJson>, atlas: THREE.Texture): Kind {
    const meshes: Record<string, THREE.SkinnedMesh> = {};
    gl.scene.traverse(o => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes[o.name || o.parent?.name || ''] = o as THREE.SkinnedMesh;
    });
    const near = meshes.perto ?? Object.values(meshes)[0];
    const far = meshes.longe ?? near;
    const skeleton = near.skeleton;
    const nb = skeleton.bones.length;
    // a textura dos ossos: todos os quadros de todos os clipes
    const mixer = new THREE.AnimationMixer(gl.scene);
    const clips = new Map<string, { row: number; frames: number; speed: number }>();
    const rows: Float32Array[] = [];
    for (const clip of gl.animations) {
      const frames = Math.max(1, Math.round(clip.duration * FPS));
      const speed = meta.animations?.find(a => a.name === clip.name)?.extras?.speed ?? 0;
      clips.set(clip.name, { row: rows.length, frames, speed });
      const action = mixer.clipAction(clip);
      action.play();
      for (let f = 0; f < frames; f++) {
        mixer.setTime(f / FPS);
        gl.scene.updateMatrixWorld(true);
        skeleton.update();
        rows.push(Float32Array.from(skeleton.boneMatrices));
      }
      action.stop();
    }
    const W = nb * 4;
    const data = new Float32Array(W * rows.length * 4);
    rows.forEach((r, i) => data.set(r, i * W * 4));
    const boneTex = new THREE.DataTexture(data, W, rows.length, THREE.RGBAFormat, THREE.FloatType);
    boneTex.minFilter = boneTex.magFilter = THREE.NearestFilter;
    boneTex.needsUpdate = true;
    // de longe: um quadro só (sem misturar dois) e a sombra só na primeira cascata (até ~30 m)
    const make = (src: THREE.SkinnedMesh, far: boolean, shadow = true): [THREE.Mesh, THREE.InstancedInterleavedBuffer] => {
      const mat = crowdMaterial(boneTex, atlas, far);
      const depth = crowdDepthMaterial(boneTex, atlas, far);
      const geo = new THREE.InstancedBufferGeometry();
      for (const name of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) geo.setAttribute(name, src.geometry.getAttribute(name));
      geo.setIndex(src.geometry.getIndex());
      const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(this.max * PIECE), PIECE, 1);
      buf.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iP', new THREE.InterleavedBufferAttribute(buf, 4, 0));
      geo.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 4));
      geo.instanceCount = 0;
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      if (shadow) m.layers.enable(CAST);
      m.userData.depthMat = depth;
      m.userData.cascades = far ? 0b001 : 0b011;
      m.name = 'pessoas';
      m.visible = false;
      scene.add(m);
      return [m, buf];
    };
    const [nm, nbuf] = make(near, false);
    const [fm, fbuf] = make(far, true);
    const [dm, dbuf] = make(far, true, false);
    return { near: nm, far: fm, nearBuf: nbuf, farBuf: fbuf, nNear: 0, nFar: 0, distant: dm, distantBuf: dbuf, nDistant: 0, clips };
  }

  /** A velocidade do passo do clipe de andar da pessoa (m/s). */
  walkSpeed(kind: number): number {
    return this.clipSpeed(kind, 'andar', 1.3);
  }

  /** A velocidade de um clipe (m/s; `fallback` se o clipe não anda ou não existe). */
  clipSpeed(kind: number, clip: string, fallback: number): number {
    return this.kinds[kind % this.kinds.length].clips.get(clip)?.speed || fallback;
  }

  /** Se a pessoa tem o clipe. */
  has(kind: number, clip: string): boolean {
    return this.kinds[kind % this.kinds.length].clips.has(clip);
  }

  /** Quantas pessoas desenhadas de perto e de longe (o último quadro), para os testes. */
  stats(): { kinds: number; near: number; far: number } {
    return { kinds: this.kinds.length, near: this.kinds.reduce((s, k) => s + k.nNear, 0), far: this.kinds.reduce((s, k) => s + k.nFar + k.nDistant, 0) };
  }

  begin(): void {
    for (const k of this.kinds) k.nNear = k.nFar = k.nDistant = 0;
  }

  /** Mais uma pessoa a desenhar neste quadro (falso se não couber). */
  add(kind: number, near: boolean, x: number, y: number, z: number, yaw: number, clip: string, offset: number, rate: number, shadow = true): boolean {
    const k = this.kinds[kind % this.kinds.length];
    const c = k.clips.get(clip) ?? k.clips.values().next().value;
    if (!c) return false;
    const distant = !near && !shadow;
    const n = near ? k.nNear : distant ? k.nDistant : k.nFar;
    if (n >= this.max) return false;
    const arr = (near ? k.nearBuf : distant ? k.distantBuf : k.farBuf).array as Float32Array;
    const o = n * PIECE;
    arr[o] = x;
    arr[o + 1] = y;
    arr[o + 2] = z;
    arr[o + 3] = yaw;
    arr[o + 4] = c.row;
    arr[o + 5] = c.frames;
    arr[o + 6] = offset;
    arr[o + 7] = rate;
    if (near) k.nNear++;
    else if (distant) k.nDistant++;
    else k.nFar++;
    return true;
  }

  end(): void {
    for (const k of this.kinds) {
      for (const [m, buf, n] of [
        [k.near, k.nearBuf, k.nNear],
        [k.far, k.farBuf, k.nFar],
        [k.distant, k.distantBuf, k.nDistant]
      ] as const) {
        (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
        m.visible = n > 0;
        if (n) buf.needsUpdate = true;
      }
    }
  }
}
