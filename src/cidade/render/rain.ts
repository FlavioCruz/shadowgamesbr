/**
 * A chuva a cair: 14 000 riscos numa caixa de 40 × 22 × 40 m que acompanha a câmara. A posição de cada gota anda
 * no shader (queda a 9 m/s, com o vento) e dá a volta à caixa, por isso nada se mexe no processador. Cada risco é
 * um quadrilátero fino na direção da queda, virado para a câmara, com o comprimento do rasto de 1/20 s. A cor é a
 * luz do céu (e a dos candeeiros perto, à noite); some perto da câmara, ao longe e lá dentro (a sala aberta).
 * Escreve só a cor (o alfa do ecrã guarda a luz ambiente e os reflexos, que o pós-processamento lê).
 */
import * as THREE from 'three';
import { shared } from './shaders.ts';

const N = 14000;
const BOX = new THREE.Vector3(40, 22, 40);

export class Rain {
  readonly mesh: THREE.Mesh;
  constructor(scene: THREE.Scene) {
    // cada gota: 4 vértices com o mesmo ponto de partida (aleatório na caixa) e o canto (lado, ponta)
    const seed = new Float32Array(N * 4 * 3),
      corner = new Float32Array(N * 4 * 2);
    const index = new Uint32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = Math.random() * BOX.x,
        y = Math.random() * BOX.y,
        z = Math.random() * BOX.z;
      for (let k = 0; k < 4; k++) {
        seed.set([x, y, z], (i * 4 + k) * 3);
        corner.set([k & 1 ? 1 : -1, k & 2 ? 1 : 0], (i * 4 + k) * 2);
      }
      index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    geo.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const U = shared as unknown as Record<string, THREE.IUniform>;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, box: { value: BOX }, wind: { value: new THREE.Vector2(1.2, 0.5) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      vertexShader: /* glsl */ `
        uniform float time;
        uniform float rain;
        uniform vec3 box;
        uniform vec2 wind;
        attribute vec2 corner;
        varying float vA;
        varying float vT;
        varying vec3 vWorld;
        void main() {
          vec3 fall = vec3(wind.x, -9.0, wind.y);
          // a gota anda e dá a volta à caixa centrada na câmara
          vec3 p = position + fall * time;
          p = mod(p - cameraPosition + box * 0.5, box) - box * 0.5 + cameraPosition;
          // as gotas que se veem dependem da força da chuva (umas acendem-se antes das outras)
          float keep = step(fract(position.x * 7.13 + position.z * 3.71), rain);
          vec3 dir = normalize(fall);
          vec3 toCam = normalize(cameraPosition - p);
          vec3 side = normalize(cross(dir, toCam));
          float len = 9.0 / 20.0;
          p += side * corner.x * 0.009 + dir * corner.y * len;
          float d = distance(p, cameraPosition);
          vA = keep * smoothstep(1.2, 4.0, d) * (1.0 - smoothstep(12.0, 20.0, d));
          vT = corner.y;
          vWorld = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform samplerCube irrMap;
        uniform float rain;
        uniform float night;
        uniform vec4 lampPos[24];
        uniform float lampCount;
        uniform vec3 roomCenter;
        uniform vec2 roomAxis;
        uniform vec3 roomSize;
        uniform float roomOn;
        varying float vA;
        varying float vT;
        varying vec3 vWorld;
        void main() {
          if (vA <= 0.0) discard;
          // dentro da sala aberta não chove
          if (roomOn > 0.5) {
            vec2 d = vWorld.xz - roomCenter.xz;
            float lx = dot(d, vec2(roomAxis.y, -roomAxis.x)), lz = dot(d, roomAxis);
            if (abs(lx) < roomSize.x + 0.5 && lz < 0.5 && lz > -roomSize.y - 0.5) discard;
          }
          vec3 sky = texture(irrMap, vec3(0.0, 1.0, 0.0)).rgb;
          vec3 c = sky * 1.6;
          // os candeeiros acendem as gotas à volta deles
          for (int i = 0; i < 24; i++) {
            if (float(i) >= lampCount) break;
            vec3 l = lampPos[i].xyz - vWorld;
            c += vec3(1.0, 0.74, 0.45) * lampPos[i].w * 0.08 / (dot(l, l) + 4.0);
          }
          // mais grossa na ponta de baixo (a gota) e a sumir no rasto
          float a = vA * (0.25 + 0.2 * rain) * mix(1.0, 0.35, vT);
          gl_FragColor = vec4(min(c, vec3(1.5)), a);
        }`
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 900;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  update(): void {
    this.mesh.visible = shared.rain.value > 0.01;
  }
}
