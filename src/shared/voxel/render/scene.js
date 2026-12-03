/**
 * Renderizador, cena, câmera, luzes e céu. O sol faz sombra numa área que acompanha a câmera; o céu é
 * um degradê com o brilho do sol e nuvens desenhadas no shader; a neblina tem a cor do horizonte. Cada
 * mapa escolhe a hora do dia (SKIES). A qualidade (Configurações) muda resolução, sombra e distância.
 */
import * as THREE from 'three';

export const SKIES = {
  dia: { top: 0x3f7fd0, horizon: 0xbfd8ee, fog: 0xb9d0e2, sun: 0xfff1d6, sunI: 0.82, hemiSky: 0xcfe4ff, hemiGround: 0x6b5a3e, hemiI: 0.5, dir: [-0.45, 0.75, -0.35], clouds: 0.5 },
  tarde: { top: 0x4a6fb8, horizon: 0xf2c08a, fog: 0xe0bc96, sun: 0xffc98a, sunI: 0.85, hemiSky: 0xffd9b0, hemiGround: 0x5a4632, hemiI: 0.5, dir: [-0.7, 0.38, -0.3], clouds: 0.55 },
  nublado: { top: 0x7d8a99, horizon: 0xb4bcc4, fog: 0xa9b1b9, sun: 0xe8ecf0, sunI: 0.55, hemiSky: 0xd8dde4, hemiGround: 0x5d5a50, hemiI: 0.85, dir: [-0.3, 0.85, 0.2], clouds: 0.95 },
  aurora: { top: 0x5a6fa8, horizon: 0xf0b48a, fog: 0xc9a790, sun: 0xffb886, sunI: 0.6, hemiSky: 0xe8c8b8, hemiGround: 0x4a4038, hemiI: 0.5, dir: [0.75, 0.22, -0.2], clouds: 0.45 },
  breu: { top: 0x05070f, horizon: 0x141c30, fog: 0x0e1424, sun: 0x8fa2e8, sunI: 0.26, hemiSky: 0x40508a, hemiGround: 0x101018, hemiI: 0.42, dir: [0.3, 0.75, 0.35], clouds: 0.35, stars: true },
  tempestade: { top: 0x3a4450, horizon: 0x6a747e, fog: 0x5d6770, sun: 0xc8d0d8, sunI: 0.42, hemiSky: 0xa8b2bc, hemiGround: 0x3a3a36, hemiI: 0.8, dir: [-0.2, 0.8, 0.3], clouds: 1 },
  noite: { top: 0x0a1028, horizon: 0x2a3658, fog: 0x1e2944, sun: 0x9fb4ff, sunI: 0.38, hemiSky: 0x5a6ea8, hemiGround: 0x1a1a22, hemiI: 0.5, dir: [0.4, 0.7, 0.3], clouds: 0.3, stars: true }
};

export const QUALITIES = {
  leve: { pixelRatio: 0.85, shadow: 0, view: 110 },
  media: { pixelRatio: 1.25, shadow: 1024, view: 150 },
  alta: { pixelRatio: 2, shadow: 2048, view: 200 }
};
export const defaultQuality = () => (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 'leve' : 'alta');

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.08, 1400);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const SPAN = 42;
  Object.assign(sun.shadow.camera, { left: -SPAN, right: SPAN, top: SPAN, bottom: -SPAN, near: 1, far: 260 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.Fog(0xffffff, 60, 200);

  /* céu */
  const skyUniforms = {
    top: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunCol: { value: new THREE.Color() },
    clouds: { value: 0.5 },
    stars: { value: 0 },
    uTime: { value: 0 }
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1200, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: 'varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: /* glsl */ `
        uniform vec3 top, horizon, sunCol, sunDir; uniform float clouds, stars, uTime; varying vec3 vDir;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n(p); p *= 2.03; a *= .5; } return s; }
        void main(){
          vec3 d = normalize(vDir);
          float y = max(d.y, 0.0);
          vec3 col = mix(horizon, top, smoothstep(-0.02, 0.45, y));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          col += sunCol * (pow(s, 600.0) * 2.5 + pow(s, 12.0) * 0.25);
          if (d.y > 0.0) {
            vec2 p = d.xz / (d.y + 0.12) * 1.6 + vec2(uTime * 0.004, uTime * 0.002);
            float c = smoothstep(1.0 - clouds * 0.62, 1.05, fbm(p) + 0.18);
            vec3 cc = mix(vec3(1.0), horizon, 0.25) * (0.82 + 0.3 * pow(s, 4.0));
            col = mix(col, cc, c * smoothstep(0.0, 0.18, d.y) * 0.9);
            if (stars > 0.5) col += vec3(step(0.9975, h(floor(d.xz / (d.y + 0.3) * 300.0)))) * smoothstep(0.1, 0.4, d.y) * (1.0 - c);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    })
  );
  sky.renderOrder = -5;
  sky.frustumCulled = false;
  scene.add(sky);

  const state = { sky: SKIES.dia, quality: QUALITIES.alta, view: 200 };
  const sunOffset = new THREE.Vector3();

  function setSky(name) {
    const s = (state.sky = SKIES[name] || SKIES.dia);
    skyUniforms.top.value.set(s.top);
    skyUniforms.horizon.value.set(s.horizon);
    skyUniforms.sunCol.value.set(s.sun);
    skyUniforms.clouds.value = s.clouds;
    skyUniforms.stars.value = s.stars ? 1 : 0;
    skyUniforms.sunDir.value.set(...s.dir).normalize();
    sunOffset.copy(skyUniforms.sunDir.value).multiplyScalar(120);
    hemi.color.set(s.hemiSky);
    hemi.groundColor.set(s.hemiGround);
    hemi.intensity = s.hemiI;
    sun.color.set(s.sun);
    sun.intensity = s.sunI;
    scene.fog.color.set(s.fog);
    renderer.setClearColor(s.fog);
  }
  /** Mistura dois céus (t = 0 é o primeiro): o ciclo de dia e noite. */
  const ca = new THREE.Color(),
    cb = new THREE.Color();
  const mix = (a, b, t, target) => target.copy(ca.set(a)).lerp(cb.set(b), t);
  function blendSky(nameA, nameB, t) {
    const a = SKIES[nameA] || SKIES.dia,
      b = SKIES[nameB] || SKIES.dia;
    t = Math.max(0, Math.min(1, t));
    state.sky = t < 0.5 ? a : b;
    mix(a.top, b.top, t, skyUniforms.top.value);
    mix(a.horizon, b.horizon, t, skyUniforms.horizon.value);
    mix(a.sun, b.sun, t, skyUniforms.sunCol.value);
    skyUniforms.clouds.value = a.clouds + (b.clouds - a.clouds) * t;
    skyUniforms.stars.value = (a.stars ? 1 - t : 0) + (b.stars ? t : 0) > 0.5 ? 1 : 0;
    skyUniforms.sunDir.value.set(a.dir[0] + (b.dir[0] - a.dir[0]) * t, a.dir[1] + (b.dir[1] - a.dir[1]) * t, a.dir[2] + (b.dir[2] - a.dir[2]) * t).normalize();
    sunOffset.copy(skyUniforms.sunDir.value).multiplyScalar(120);
    mix(a.hemiSky, b.hemiSky, t, hemi.color);
    mix(a.hemiGround, b.hemiGround, t, hemi.groundColor);
    hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * t;
    mix(a.sun, b.sun, t, sun.color);
    sun.intensity = a.sunI + (b.sunI - a.sunI) * t;
    mix(a.fog, b.fog, t, scene.fog.color);
    renderer.setClearColor(scene.fog.color);
  }
  function setQuality(name) {
    const q = (state.quality = QUALITIES[name] || QUALITIES.alta);
    renderer.setPixelRatio(Math.min(q.pixelRatio, devicePixelRatio || 1));
    sun.castShadow = q.shadow > 0;
    if (q.shadow && sun.shadow.mapSize.x !== q.shadow) {
      sun.shadow.mapSize.set(q.shadow, q.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    state.view = q.view;
    scene.fog.near = q.view * 0.35;
    scene.fog.far = q.view;
    resize();
  }
  function resize() {
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  setSky('dia');
  setQuality('alta');

  /** Sombra e céu seguem o ponto de interesse (o jogador). */
  function follow(x, y, z, time) {
    // passo fixo para a sombra não "tremer" quando a câmera anda
    const snap = 0.5;
    const fx = Math.round(x / snap) * snap,
      fz = Math.round(z / snap) * snap;
    sun.target.position.set(fx, y, fz);
    sun.position.set(fx + sunOffset.x, y + sunOffset.y, fz + sunOffset.z);
    sky.position.copy(camera.position);
    skyUniforms.uTime.value = time;
  }

  return { renderer, scene, camera, sun, hemi, sky, state, setSky, blendSky, setQuality, resize, follow };
}
