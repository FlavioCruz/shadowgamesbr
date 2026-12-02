/** Neve espirrada ao escavar, neve puxada pelas ferramentas e os flocos que caem em duas camadas (perto e longe). */
import { weather } from '../game/weather.js';
import { scene, camera } from './renderer.js';
import { place } from './origin.js';
import { mat, mesh, SP } from './materials.js';

const bits = [];
for (let i = 0; i < 140; i++) {
  const m = mesh(SP(0.1, 6, 4), mat.snow, 0, -1e5, 0, false);
  scene.add(m);
  bits.push({ m, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, size: 1, gravity: 1 });
}
let bitI = 0;
export function spray(x, y, z, n, s) {
  for (let i = 0; i < n; i++) {
    const b = bits[bitI++ % bits.length];
    b.x = x + (Math.random() - 0.5) * s * 2;
    b.y = y;
    b.z = z + (Math.random() - 0.5) * s * 2;
    b.vx = (Math.random() - 0.5) * 3 * s;
    b.vy = (2 + Math.random() * 3) * Math.sqrt(s) * 1.5;
    b.vz = (Math.random() - 0.5) * 3 * s;
    b.t = b.life = 0.8;
    b.size = s;
    b.gravity = 1;
    b.m.scale.setScalar(s);
  }
}
/**
 * Neve puxada da neve mirada (x, y, z, num raio r) até a ferramenta (tx, ty, tz) em `life` s, sem
 * gravidade e encolhendo (sopradores, aspiradores, lança e raio a pé).
 */
export function stream(x, y, z, r, tx, ty, tz, n, s, life = 0.45) {
  for (let i = 0; i < n; i++) {
    const b = bits[bitI++ % bits.length],
      a = Math.random() * Math.PI * 2,
      d = Math.sqrt(Math.random()) * r;
    b.x = x + Math.cos(a) * d;
    b.y = y + 0.05;
    b.z = z + Math.sin(a) * d;
    b.vx = (tx - b.x) / life;
    b.vy = (ty - b.y) / life;
    b.vz = (tz - b.z) / life;
    b.t = b.life = life * (0.8 + Math.random() * 0.4);
    b.size = s;
    b.gravity = 0;
    b.m.scale.setScalar(s);
  }
}
const flakeTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d'),
    gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,255,255,.6)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
})();
const FN2 = 2200,
  fg2 = new THREE.BufferGeometry(),
  fa2 = new Float32Array(FN2 * 3);
for (let i = 0; i < FN2; i++) {
  fa2[i * 3] = (Math.random() - 0.5) * 24;
  fa2[i * 3 + 1] = (Math.random() - 0.5) * 16;
  fa2[i * 3 + 2] = (Math.random() - 0.5) * 24;
}
fg2.setAttribute('position', new THREE.BufferAttribute(fa2, 3));
const flakes2 = new THREE.Points(
  fg2,
  new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.05,
    map: flakeTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  })
);
flakes2.frustumCulled = false;
scene.add(flakes2);
const FN = 2600,
  fg = new THREE.BufferGeometry(),
  fa = new Float32Array(FN * 3),
  fv = new Float32Array(FN);
for (let i = 0; i < FN; i++) {
  fa[i * 3] = (Math.random() - 0.5) * 70;
  fa[i * 3 + 1] = (Math.random() - 0.5) * 50;
  fa[i * 3 + 2] = (Math.random() - 0.5) * 70;
  fv[i] = 0.8 + Math.random() * 1.6;
}
fg.setAttribute('position', new THREE.BufferAttribute(fa, 3));
const flakes = new THREE.Points(
  fg,
  new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.16,
    map: flakeTex,
    transparent: true,
    opacity: 0.95,
    depthWrite: false
  })
);
flakes.frustumCulled = false;
scene.add(flakes);
export function updateParticles(dt, now) {
  for (const b of bits) {
    if (b.t <= 0) continue;
    b.t -= dt;
    b.vy -= 14 * dt * b.gravity;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    place(b.m, b.x, b.y, b.z);
    if (!b.gravity) b.m.scale.setScalar(b.size * (0.35 + 0.65 * Math.max(0, b.t / b.life))); // some ao entrar no bocal
    if (b.t <= 0) b.m.position.y = -1e5;
  }
  const fsp = weather.blizzard > 0 ? 2.6 : 1,
    wind = weather.blizzard > 0 ? 9 : 0.4;
  for (let i = 0; i < FN; i++) {
    let x = fa[i * 3] + (Math.sin(now * 0.0007 + i) * 0.5 + wind) * dt,
      y = fa[i * 3 + 1] - fv[i] * fsp * dt;
    if (y < -25) y += 50;
    if (x > 35) x -= 70;
    fa[i * 3] = x;
    fa[i * 3 + 1] = y;
  }
  fg.attributes.position.needsUpdate = true;
  flakes.position.copy(camera.position);
  for (let i = 0; i < FN2; i++) {
    let x = fa2[i * 3] + (Math.sin(now * 0.0011 + i) * 0.3 + wind * 0.6) * dt,
      y = fa2[i * 3 + 1] - (0.6 + (i % 7) * 0.12) * fsp * dt;
    if (y < -8) y += 16;
    if (x > 12) x -= 24;
    fa2[i * 3] = x;
    fa2[i * 3 + 1] = y;
  }
  fg2.attributes.position.needsUpdate = true;
  flakes2.position.copy(camera.position);
}
