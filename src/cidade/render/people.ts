/**
 * Os peões: um corpo só (1,72 m, de frente para +z) com tronco, ancas, braços e pernas arredondados, mãos,
 * pescoço, cabeça e cabelo, desenhado em instâncias. Cada vértice diz a que osso pertence (corpo, braço
 * esquerdo/direito, perna esquerda/direita) e que cor leva (camisola, calças, pele, cabelo, sapatos); o shader
 * anda (balança braços e pernas ao ritmo do passo, com o corpo a subir e descer) e pinta cada instância.
 */
import * as THREE from 'three';
import { shared, COMMON } from './shaders.ts';

const U = shared as unknown as Record<string, THREE.IUniform>;

/** Ossos e cores (atributos de cada vértice). */
const BONE = { body: 0, armL: 1, armR: 2, legL: 3, legR: 4 } as const;
const SLOT = { shirt: 0, trousers: 1, skin: 2, hair: 3, shoes: 4 } as const;

export function personGeometry(): THREE.BufferGeometry {
  const P: number[] = [],
    N: number[] = [],
    B: number[] = [],
    S: number[] = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Matrix4, bone: number, slot: number) => {
    const ge = (g.index ? g.toNonIndexed() : g).clone();
    ge.applyMatrix4(m);
    ge.computeVertexNormals();
    const p = ge.getAttribute('position'),
      n = ge.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      B.push(bone);
      S.push(slot);
    }
  };
  const at = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz));
  const cyl = (rt: number, rb: number, h: number, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, false);
  // pernas (coxa a afinar até ao tornozelo) e sapatos
  for (const [side, bone] of [
    [-1, BONE.legL],
    [1, BONE.legR]
  ] as const) {
    add(cyl(0.088, 0.056, 0.84), at(side * 0.1, 0.5, 0), bone, SLOT.trousers);
    add(new THREE.BoxGeometry(0.1, 0.08, 0.25), at(side * 0.1, 0.04, 0.045), bone, SLOT.shoes);
    // braço: manga curta, depois a pele, e a mão
    const ab = side < 0 ? BONE.armL : BONE.armR;
    add(cyl(0.062, 0.055, 0.24), at(side * 0.235, 1.33, 0), ab, SLOT.shirt);
    add(cyl(0.05, 0.04, 0.4), at(side * 0.237, 1.02, 0.01), ab, SLOT.skin);
    add(new THREE.SphereGeometry(0.047, 8, 6), at(side * 0.237, 0.79, 0.015, 0.8, 1.2, 0.9), ab, SLOT.skin);
    add(new THREE.SphereGeometry(0.075, 8, 6), at(side * 0.2, 1.44, 0), BONE.body, SLOT.shirt);
  }
  // ancas, tronco (mais largo nos ombros, achatado à frente) e pescoço
  add(cyl(0.175, 0.17, 0.22, 10), at(0, 0.9, 0, 1, 1, 0.74), BONE.body, SLOT.trousers);
  add(cyl(0.21, 0.172, 0.52, 10), at(0, 1.24, 0, 1, 1, 0.66), BONE.body, SLOT.shirt);
  add(new THREE.SphereGeometry(0.2, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), at(0, 1.48, 0, 1, 0.35, 0.62), BONE.body, SLOT.shirt);
  add(cyl(0.048, 0.052, 0.12, 8), at(0, 1.56, 0), BONE.body, SLOT.skin);
  // cabeça e cabelo
  add(new THREE.SphereGeometry(0.1, 12, 9), at(0, 1.665, 0.01, 0.92, 1.12, 1.0), BONE.body, SLOT.skin);
  add(new THREE.SphereGeometry(0.106, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), at(0, 1.685, -0.006, 0.95, 1.08, 1.03), BONE.body, SLOT.hair);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('bone', new THREE.Float32BufferAttribute(B, 1));
  g.setAttribute('slot', new THREE.Float32BufferAttribute(S, 1));
  return g;
}

/** A caminhada (o mesmo no material e nas sombras): devolve a posição no mundo e a normal. */
const WALK = /* glsl */ `
attribute float bone;
attribute float slot;
attribute vec4 iP;
attribute vec4 iQ;
uniform float time;
vec3 walk(out vec3 nrm) {
  vec3 p = position;
  nrm = normal;
  float spd = iQ.y;
  float moving = step(0.05, spd);
  float ph = iQ.x + time * spd * 3.9;
  float sw = sin(ph);
  float ang = 0.0;
  vec3 piv = vec3(0.0);
  if (bone > 0.5 && bone < 2.5) {
    piv = vec3(bone < 1.5 ? -0.21 : 0.21, 1.45, 0.0);
    ang = (bone < 1.5 ? 1.0 : -1.0) * sw * 0.42 * moving;
  } else if (bone > 2.5) {
    piv = vec3(bone < 3.5 ? -0.1 : 0.1, 0.92, 0.0);
    ang = (bone < 3.5 ? -1.0 : 1.0) * sw * 0.45 * moving;
  }
  if (bone > 0.5) {
    vec3 q = p - piv;
    float c = cos(ang), s = sin(ang);
    p = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c) + piv;
    nrm = vec3(nrm.x, nrm.y * c - nrm.z * s, nrm.y * s + nrm.z * c);
  }
  // o corpo sobe a cada passo; parado, respira
  p.y += moving > 0.5 ? abs(cos(ph)) * 0.03 : sin(time * 1.7 + iQ.x) * 0.004 * step(1.0, p.y);
  float cy = cos(iP.w), sy = sin(iP.w);
  nrm = vec3(nrm.x * cy + nrm.z * sy, nrm.y, -nrm.x * sy + nrm.z * cy);
  return vec3(iP.x + p.x * cy + p.z * sy, iP.y + p.y, iP.z - p.x * sy + p.z * cy);
}
vec3 unpackRGB(float c) {
  return vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0;
}
`;

export function peopleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec3 vCol;
      varying float vSlot;
      ${WALK}
      void main() {
        vec3 nrm;
        vec3 p = walk(nrm);
        vNormal = nrm;
        vSlot = slot;
        // a pele e o cabelo vêm do sorteio da pessoa
        float r = fract(iQ.x * 7.31);
        vec3 skin = r < 0.25 ? vec3(0.86, 0.66, 0.52) : r < 0.5 ? vec3(0.68, 0.47, 0.33) : r < 0.75 ? vec3(0.46, 0.3, 0.2) : vec3(0.3, 0.19, 0.13);
        float h = fract(iQ.x * 3.17);
        vec3 hair = h < 0.55 ? vec3(0.04, 0.03, 0.025) : h < 0.8 ? vec3(0.2, 0.12, 0.06) : h < 0.92 ? vec3(0.55, 0.42, 0.25) : vec3(0.6, 0.6, 0.6);
        vCol = slot < 0.5 ? unpackRGB(iQ.z) : slot < 1.5 ? unpackRGB(iQ.w) : slot < 2.5 ? skin : slot < 3.5 ? hair : vec3(0.08, 0.07, 0.07) + step(0.8, fract(iQ.x * 11.3)) * 0.6;
        vCol = pow(vCol, vec3(2.2));
        vec4 wp = vec4(p, 1.0);
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vNormal;
      varying vec3 vCol;
      varying float vSlot;
      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        float sh = sunShadow(vWorld, n);
        float rough = vSlot > 1.5 && vSlot < 2.5 ? 0.55 : 0.85;
        // tecido: um pouco de textura
        vec3 albedo = vCol * (vSlot < 1.5 ? 0.9 + 0.1 * noise2(vWorld.xy * 60.0) : 1.0);
        vec4 c = lit(albedo, n, rough, 0.0, 1.0, vec3(0.0), sh);
        c.a += 2.0;
        gl_FragColor = fogged(c);
      }`
  });
}

export function peopleDepthMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { time: shared.time },
    vertexShader: /* glsl */ `
      ${WALK}
      void main() {
        vec3 nrm;
        gl_Position = projectionMatrix * viewMatrix * vec4(walk(nrm), 1.0);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
    side: THREE.DoubleSide
  });
}
