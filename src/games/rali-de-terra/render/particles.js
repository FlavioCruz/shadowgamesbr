/**
 * As partículas das rodas: nuvens de poeira (macias, crescem e somem devagar), torrões de lama e pedrinhas
 * de cascalho (caem com a gravidade), gotas e névoa de água nos riachos, pedaços de capim. Um único
 * THREE.Points com buffer em anel, desenhado com um shader de disco macio (com neblina).
 */
import * as THREE from 'three';

const KINDS = {
  dust: { life: [1.8, 3.0], size: [1.6, 2.6], grow: 2.8, alpha: 0.4, drag: 1.5, g: -0.25, soft: 1 },
  clod: { life: [0.6, 1.0], size: [0.06, 0.13], grow: 0, alpha: 1, drag: 0.25, g: 9.8, soft: 0 },
  stone: { life: [0.5, 0.8], size: [0.04, 0.08], grow: 0, alpha: 1, drag: 0.2, g: 9.8, soft: 0 },
  drop: { life: [0.5, 0.9], size: [0.1, 0.2], grow: 0.1, alpha: 0.85, drag: 0.4, g: 9.8, soft: 0 },
  mist: { life: [0.8, 1.4], size: [1.0, 1.6], grow: 1.8, alpha: 0.32, drag: 2.2, g: -0.1, soft: 1 },
  leaf: { life: [0.6, 1.0], size: [0.08, 0.14], grow: 0, alpha: 1, drag: 1.2, g: 6, soft: 0 },
  smoke: { life: [1.2, 2.0], size: [0.8, 1.2], grow: 2.2, alpha: 0.28, drag: 1.4, g: -0.6, soft: 1 }
};

export function createParticles(scene, max = 3000) {
  const pos = new Float32Array(max * 3),
    col = new Float32Array(max * 3),
    size = new Float32Array(max),
    alpha = new Float32Array(max),
    soft = new Float32Array(max),
    seed = new Float32Array(max);
  const vel = new Float32Array(max * 3),
    age = new Float32Array(max),
    life = new Float32Array(max),
    base = new Float32Array(max),
    kind = new Array(max).fill(null);
  const geo = new THREE.BufferGeometry();
  const attr = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr(pos, 3));
  geo.setAttribute('aColor', attr(col, 3));
  geo.setAttribute('aSize', attr(size, 1));
  geo.setAttribute('aAlpha', attr(alpha, 1));
  geo.setAttribute('aSoft', attr(soft, 1));
  geo.setAttribute('aSeed', attr(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uScale: { value: 600 } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aSize, aAlpha, aSoft, aSeed;
      varying vec3 vColor; varying float vAlpha, vSoft, vSeed;
      uniform float uScale;
      #include <fog_pars_vertex>
      void main() {
        vColor = aColor; vAlpha = aAlpha; vSoft = aSoft; vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(512.0, aSize * uScale / max(0.1, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vAlpha, vSoft, vSeed;
      #include <fog_pars_fragment>
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c) * 2.0;
        // borda irregular (torrão, pedrinha, nuvem que não é um disco perfeito)
        float ang = atan(c.y, c.x);
        r *= 1.0 + (vSoft > 0.5 ? 0.12 : 0.3) * sin(ang * 3.0 + vSeed * 6.28) * sin(ang * 5.0 - vSeed * 3.1);
        if (r > 1.0 || vAlpha < 0.003) discard;
        float a;
        vec3 col = vColor;
        if (vSoft > 0.5) {
          // nuvem: borda bem macia e um pouco de textura
          float k = 1.0 - r * r;
          a = k * k * (0.8 + 0.2 * sin(c.x * 13.0 + c.y * 9.0));
          col *= 0.9 + 0.2 * (0.5 - c.y);
        } else {
          a = smoothstep(1.0, 0.75, r);
          col *= 0.8 + 0.4 * (0.5 - c.y);
        }
        gl_FragColor = vec4(col, a * vAlpha);
        #include <fog_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    fog: true
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 2;
  scene.add(points);
  for (let i = 0; i < max; i++) pos[i * 3 + 1] = -9999;
  let head = 0,
    alive = 0;
  const c = new THREE.Color();
  const rnd = (a, b) => a + Math.random() * (b - a);
  /**
   * Solta n partículas do tipo em (x, y, z) com velocidade (vx, vy, vz) ± spread. color: hex.
   */
  function emit(type, x, y, z, vx, vy, vz, color, n = 1, spread = 1) {
    const K = KINDS[type];
    c.set(color);
    for (let k = 0; k < n; k++) {
      const i = head;
      head = (head + 1) % max;
      if (!kind[i]) alive++;
      kind[i] = K;
      pos[i * 3] = x + rnd(-0.2, 0.2);
      pos[i * 3 + 1] = y + rnd(0, 0.15);
      pos[i * 3 + 2] = z + rnd(-0.2, 0.2);
      vel[i * 3] = vx + rnd(-1, 1) * spread;
      vel[i * 3 + 1] = vy + rnd(-0.3, 1) * spread;
      vel[i * 3 + 2] = vz + rnd(-1, 1) * spread;
      const tone = rnd(0.85, 1.12);
      col[i * 3] = Math.min(1, c.r * tone);
      col[i * 3 + 1] = Math.min(1, c.g * tone);
      col[i * 3 + 2] = Math.min(1, c.b * tone);
      base[i] = rnd(K.size[0], K.size[1]);
      size[i] = base[i];
      life[i] = rnd(K.life[0], K.life[1]);
      age[i] = 0;
      alpha[i] = 0;
      soft[i] = K.soft;
      seed[i] = Math.random();
    }
  }
  function update(dt, cam, renderer) {
    // tamanho em metros → pixels
    const h = renderer.domElement.height;
    mat.uniforms.uScale.value = h / (2 * Math.tan((cam.fov * Math.PI) / 360));
    if (!alive) return;
    for (let i = 0; i < max; i++) {
      const K = kind[i];
      if (!K) continue;
      age[i] += dt;
      const t = age[i] / life[i];
      if (t >= 1) {
        kind[i] = null;
        alive--;
        alpha[i] = 0;
        pos[i * 3 + 1] = -9999;
        continue;
      }
      const dr = Math.max(0, 1 - K.drag * dt);
      vel[i * 3] *= dr;
      vel[i * 3 + 1] = vel[i * 3 + 1] * dr - K.g * dt;
      vel[i * 3 + 2] *= dr;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      size[i] = base[i] * (1 + K.grow * t);
      // aparece rápido, some devagar
      alpha[i] = K.alpha * Math.min(1, t * 8) * (K.soft ? (1 - t) * (1 - t) : 1 - t * t * t);
    }
    for (const a of ['position', 'aSize', 'aAlpha', 'aColor', 'aSoft', 'aSeed']) geo.attributes[a].needsUpdate = true;
  }
  return {
    emit,
    update,
    count: () => alive,
    dispose() {
      scene.remove(points);
      geo.dispose();
      mat.dispose();
    }
  };
}
