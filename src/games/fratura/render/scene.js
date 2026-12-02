/**
 * Renderizador, cena, câmera e luzes de Fratura: uma lua de poeira sob um céu escuro, com estrelas, um
 * gigante gasoso com anéis no horizonte e um sol pequeno e forte. Uma segunda cena, desenhada por cima,
 * só para a ferramenta na mão (ela nunca entra na rocha).
 */
import '../../../shared/three/toon.js'; // visual de desenho (antes de qualquer material compilar)

const SKY_TOP = new THREE.Color(0x07061a);
const SKY_HORIZON = new THREE.Color(0x4a3a5e);
const FOG = new THREE.Color(0x5d4c66);
const SUN_OFFSET = new THREE.Vector3(-80, 95, -60);
const SHADOW_SPAN = 40;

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
scene.background = SKY_TOP.clone();
scene.fog = new THREE.Fog(FOG, 70, 300);
export const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 2000);
camera.rotation.order = 'YXZ';
scene.add(camera);

scene.add(new THREE.HemisphereLight(0xb9a8d8, 0x4a3c3c, 0.6));
export const sun = new THREE.DirectionalLight(0xfff2dc, 0.85);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -SHADOW_SPAN, right: SHADOW_SPAN, top: SHADOW_SPAN, bottom: -SHADOW_SPAN, near: 1, far: 400 });
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);

/* céu: degradê do horizonte arroxeado ao preto, sempre em volta da câmera */
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 24, 12),
  new THREE.ShaderMaterial({
    uniforms: { top: { value: SKY_TOP }, horizon: { value: SKY_HORIZON } },
    vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,horizon;varying float h;void main(){gl_FragColor=vec4(mix(horizon,top,smoothstep(-.02,.35,h)),1.);}',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  })
);
sky.renderOrder = -3;

/* estrelas: pontos fixos numa esfera, mais no alto */
const stars = (() => {
  const count = 1400,
    positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1,
      y = Math.abs(u) ** 0.7 * Math.sign(u) * 0.95 + 0.05,
      a = Math.random() * Math.PI * 2,
      r = Math.sqrt(Math.max(0, 1 - y * y));
    positions.set([Math.cos(a) * r * 1300, y * 1300, Math.sin(a) * r * 1300], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  points.renderOrder = -2;
  return points;
})();

/* o gigante gasoso com anéis (faixas desenhadas num canvas) */
const planet = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const x = c.getContext('2d'),
    bands = ['#d9a066', '#c9874f', '#e8c08c', '#b86f45', '#f0d3a6', '#c98a5a', '#a86448', '#e2b582'];
  for (let i = 0; i < 32; i++) {
    x.fillStyle = bands[(i * 5 + (i >> 2)) % bands.length];
    x.fillRect(0, i * 8, 64, 8 + (i % 3));
  }
  const group = new THREE.Group(),
    body = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 24), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c), fog: false })),
    ring = new THREE.Mesh(new THREE.RingGeometry(190, 290, 64), new THREE.MeshBasicMaterial({ color: 0xd8c3a0, transparent: true, opacity: 0.45, side: THREE.DoubleSide, fog: false, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2 + 0.35;
  body.rotation.z = 0.35;
  group.add(body, ring);
  group.userData.offset = new THREE.Vector3(500, 330, -900);
  group.renderOrder = -1;
  return group;
})();

/* o sol: um disco que brilha, na direção da luz */
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(26, 32), new THREE.MeshBasicMaterial({ color: 0xfff6e0, fog: false }));
sunDisc.renderOrder = -1;
scene.add(sky, stars, planet, sunDisc);

/* ferramenta em primeira pessoa */
export const handsScene = new THREE.Scene();
export const handsCamera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
handsScene.add(new THREE.HemisphereLight(0xe2d8ff, 0x5a4a48, 0.85));
const handsSun = new THREE.DirectionalLight(0xfff2dc, 0.7);
handsSun.position.set(-1, 2, 1);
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

/** Céu, estrelas, planeta, sol e a sombra acompanham a câmera. */
export function updateSky() {
  const p = camera.position;
  sky.position.copy(p);
  stars.position.copy(p);
  planet.position.copy(p).add(planet.userData.offset);
  sun.target.position.set(p.x, 0, p.z);
  sun.position.copy(sun.target.position).add(SUN_OFFSET);
  sunDisc.position.copy(p).addScaledVector(SUN_OFFSET.clone().normalize(), 1200);
  sunDisc.lookAt(p);
}

/** Desenha a cena e, por cima, a ferramenta (se showTool). */
export function render(showTool) {
  renderer.clear();
  renderer.render(scene, camera);
  if (!showTool) return;
  renderer.clearDepth();
  renderer.render(handsScene, handsCamera);
}
