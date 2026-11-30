// Vitrine de desenvolvimento: mostra os modelos dos veículos e das construções girando, com as
// animações ligadas. Não faz parte do site publicado. Uso: npm run dev → /dev/vitrine.html
// ?v=<id do veículo>  ou  ?v=base  (fábrica, hangar…)  &dig=0  &move=0  &a=<ângulo>  &driver=0
import '../src/games/continente-nevado/three-global.js';

const { VEHICLES } = await import('../src/games/continente-nevado/config/catalog.js');
const { buildVeh, animateVehicle } = await import('../src/games/continente-nevado/render/vehicleModels.js');

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe0f2);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
scene.add(new THREE.HemisphereLight(0xe6f1ff, 0x8090a8, 0.75));
const sun = new THREE.DirectionalLight(0xffe9cc, 0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshLambertMaterial({ color: 0xf4f8fc }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const pick = document.getElementById('pick');
for (const v of VEHICLES) pick.add(new Option(v.n, v.id));
pick.value = q.get('v') || VEHICLES[0].id;
document.getElementById('dig').checked = q.get('dig') !== '0';
document.getElementById('move').checked = q.get('move') !== '0';

let cur = null, size = 5;
function show(id) {
  if (cur) scene.remove(cur.g);
  cur = buildVeh(id, { driver: q.get('driver') !== '0' });
  scene.add(cur.g);
  const box = new THREE.Box3().setFromObject(cur.g), s = new THREE.Vector3();
  box.getSize(s);
  size = Math.max(s.x, s.y, s.z);
  ground.scale.setScalar(size * 1.4);
  const c = sun.shadow.camera;
  Object.assign(c, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: size * 6 });
  c.updateProjectionMatrix();
  sun.position.set(size * 1.2, size * 2, size);
}
show(pick.value);
pick.onchange = () => show(pick.value);

addEventListener('resize', resize);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
let last = performance.now(), ang = q.has('a') ? +q.get('a') : 0.7;
const fixed = q.has('a');
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  if (!fixed) ang += dt * 0.25;
  const d = size * 1.25 * (+q.get('z') || 1);
  camera.position.set(Math.sin(ang) * d, size * 0.45, Math.cos(ang) * d * -1);
  camera.lookAt(0, size * 0.18, 0);
  const move = document.getElementById('move')?.checked, dig = document.getElementById('dig')?.checked;
  if (!cur) return;
  animateVehicle(cur, dt, move ? 4 : 0, dig, Math.sin(t / 1500), t / 1000);
  if (dig) cur.spin.forEach(([o]) => (o.rotation.y += dt * 9));
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.vitrinePronta = true;
