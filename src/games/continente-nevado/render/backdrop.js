/**
 * Cordilheiras no horizonte (como os fundos pintados de um desenho): três faixas de montanhas em volta
 * da câmera, cada uma mais clara e mais azulada que a da frente (perspectiva atmosférica), com picos
 * nevados. Ficam atrás de tudo: o terreno de verdade, quando existe na frente, as cobre.
 */
import { n2, fbm } from '../core/noise.js';
import { scene, camera, fog } from './renderer.js';

const LAYERS = [
  { r: 118000, h: 17000, base: -2000, k: 6, tint: 0.46, seed: 3 },
  { r: 98000, h: 13000, base: -1600, k: 10, tint: 0.3, seed: 17 },
  { r: 78000, h: 9500, base: -1200, k: 15, tint: 0.16, seed: 41 }
];
const N = 360;
const mats = [];
const ridges = LAYERS.map((L, li) => {
  const pos = new Float32Array((N + 1) * 2 * 3),
    col = new Float32Array((N + 1) * 2 * 3),
    idx = [];
  const hs = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N,
      ridge = 1 - Math.abs(n2(u * L.k + L.seed, L.seed * 0.7)),
      big = Math.max(0, fbm(u * 3 + L.seed, 1.3, 3)) * 0.8;
    hs.push(L.h * (0.25 + 0.6 * Math.pow(ridge, 2.2) + big));
  }
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2,
      u = i / N,
      // picos: ruído com cristas afiadas (1 - |ruído|) e alguns picos maiores
      ridge = 1 - Math.abs(n2(u * L.k + L.seed, L.seed * 0.7)),
      big = Math.max(0, fbm(u * 3 + L.seed, 1.3, 3)) * 0.8,
      hgt = hs[i],
      // encosta virada para um lado (subindo) clara, para o outro (descendo) na sombra
      slope = Math.max(-1, Math.min(1, ((hs[Math.min(N, i + 1)] - hs[Math.max(0, i - 1)]) / L.h) * 6));
    const x = Math.sin(a) * L.r,
      z = Math.cos(a) * L.r;
    pos.set([x, L.base, z, x, hgt, z], i * 6);
    // neve no alto: o vértice de cima é claro; o de baixo, a cor da serra
    col.set([0, slope, 0, hgt / L.h, slope, 0], i * 6);
    if (i < N) {
      const p = i * 2;
      idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aH', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { uRock: { value: new THREE.Color() }, uSnow: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uTint: { value: L.tint }, uH: { value: L.h } },
    vertexShader: `attribute vec3 aH;varying float vY;varying float vTop;varying float vS;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){vY=position.y;vTop=aH.x;vS=aH.y;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `uniform vec3 uRock,uSnow,uFog;uniform float uTint,uH;varying float vY;varying float vTop;varying float vS;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
float h=vY/uH;
// a neve começa a ~45% da altura, com borda irregular desenhada pela altura do pico
float snow=smoothstep(.3,.38,h+.08*sin(vY*.004)+.05*vTop);
vec3 c=mix(uRock,uSnow,snow);
c*=mix(vec3(.8,.8,.97),vec3(1.04,1.02,1.),smoothstep(-.4,.4,vS));
// sombra lilás na base (como o lado da serra virado para longe do sol)
c=mix(c,c*vec3(.82,.82,1.),smoothstep(.5,.0,h)*.6);
c=mix(c,uFog,uTint+smoothstep(.25,-.1,h)*.5);
gl_FragColor=vec4(c,1.);}`,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false
  });
  mats.push(m);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mesh;
});
const rock = new THREE.Color(),
  snow = new THREE.Color();
/** Acompanha a câmera e pega as cores do céu do momento (dia, entardecer, noite, nevasca). */
export function updateBackdrop(dayF, night) {
  rock.setRGB(0.42, 0.5, 0.68).multiplyScalar(0.35 + 0.65 * dayF);
  snow.setRGB(0.95, 0.97, 1).multiplyScalar(0.3 + 0.7 * dayF);
  for (const r of ridges) {
    r.position.set(camera.position.x, 0, camera.position.z);
    const u = r.material.uniforms;
    u.uRock.value.copy(rock);
    u.uSnow.value.copy(snow);
    u.uFog.value.copy(fog.color);
    r.visible = night < 0.98;
  }
}
