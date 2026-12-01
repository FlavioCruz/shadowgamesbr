/**
 * Renderizador, cena, câmera e luzes de Lasca a Lasca: tarde de sol, céu em degradê com nuvens,
 * neblina que esconde o fim da floresta e uma segunda cena só para as mãos em primeira pessoa
 * (desenhada por cima, para a ferramenta nunca entrar no tronco).
 */
import '../../../shared/three/toon.js'; // visual de desenho (antes de qualquer material compilar)

const SKY_TOP = new THREE.Color(0x4f9be0);
const SKY_HORIZON = new THREE.Color(0xd4ecf7);
const FOG_NEAR = 80;
const FOG_FAR = 330;
const SUN_OFFSET = new THREE.Vector3(70, 110, 45);
const SHADOW_SPAN = 45;

const container = document.getElementById('game');
export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;
container.appendChild(renderer.domElement);
export const canvas = renderer.domElement;
canvas.tabIndex = 0;

export const scene = new THREE.Scene();
scene.background = SKY_HORIZON.clone();
scene.fog = new THREE.Fog(SKY_HORIZON, FOG_NEAR, FOG_FAR);
export const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 1200);
camera.rotation.order = 'YXZ';
scene.add(camera);

scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x6b7a48, 0.55));
export const sun = new THREE.DirectionalLight(0xfff0d4, 0.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -SHADOW_SPAN, right: SHADOW_SPAN, top: SHADOW_SPAN, bottom: -SHADOW_SPAN, near: 1, far: 400 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

/* céu: esfera com degradê do horizonte ao alto, sempre em volta da câmera */
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(900, 24, 12),
  new THREE.ShaderMaterial({
    uniforms: { top: { value: SKY_TOP }, horizon: { value: SKY_HORIZON } },
    vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,horizon;varying float h;void main(){gl_FragColor=vec4(mix(horizon,top,smoothstep(0.,.45,h)),1.);}',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  })
);
sky.renderOrder = -2;
scene.add(sky);

/* nuvens de desenho: bolas brancas com a base reta */
const cloudTexture = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  for (const [cx, cy, r] of [[80, 80, 34], [125, 62, 46], [172, 78, 36], [105, 88, 30], [150, 90, 30]]) {
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  }
  x.globalCompositeOperation = 'destination-out';
  x.fillRect(0, 100, 256, 28);
  return new THREE.CanvasTexture(c);
})();
const clouds = Array.from({ length: 14 }, (_, i) => {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture, fog: false, transparent: true, opacity: 0.92, depthWrite: false }));
  const size = 90 + (i % 5) * 30;
  sprite.scale.set(size, size / 2, 1);
  sprite.userData = { angle: (i / 14) * Math.PI * 2, distance: 380 + (i % 3) * 120, height: 150 + (i % 4) * 25, speed: 0.004 + (i % 3) * 0.002 };
  sprite.renderOrder = -1;
  scene.add(sprite);
  return sprite;
});

/* mãos em primeira pessoa */
export const handsScene = new THREE.Scene();
export const handsCamera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
handsScene.add(new THREE.HemisphereLight(0xf2f8ff, 0x6b5a48, 0.9));
const handsSun = new THREE.DirectionalLight(0xfff0d4, 0.65);
handsSun.position.set(1, 2, 1);
handsScene.add(handsSun);

function resize() {
  const width = container.clientWidth,
    height = container.clientHeight;
  renderer.setSize(width, height, false);
  for (const cam of [camera, handsCamera]) {
    cam.aspect = width / Math.max(1, height);
    cam.updateProjectionMatrix();
  }
}
new ResizeObserver(resize).observe(container);
resize();

/** Céu, nuvens e sombra do sol acompanham a câmera. */
export function updateSky(dt) {
  sky.position.copy(camera.position);
  for (const cloud of clouds) {
    const d = cloud.userData;
    d.angle += d.speed * dt;
    cloud.position.set(camera.position.x + Math.cos(d.angle) * d.distance, d.height, camera.position.z + Math.sin(d.angle) * d.distance);
  }
  sun.target.position.set(camera.position.x, 0, camera.position.z);
  sun.position.copy(sun.target.position).add(SUN_OFFSET);
}

/** Desenha a cena e, por cima, as mãos (se showHands). */
export function render(showHands) {
  renderer.clear();
  renderer.render(scene, camera);
  if (!showHands) return;
  renderer.clearDepth();
  renderer.render(handsScene, handsCamera);
}
