/**
 * Lascas de madeira voando do tronco, folhas e poeira quando a árvore cai e a fumaça da chaminé.
 * Um InstancedMesh por tipo, com física simples (gravidade e chão).
 */
import { scene } from './scene.js';
import { heightAt } from '../world/terrain.js';

const GRAVITY = 9.8;

function pool(geometry, color, capacity) {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ color }), capacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, items: [], capacity };
}
const chips = pool(new THREE.BoxGeometry(0.07, 0.03, 0.12), 0xe8c58f, 220);
const leaves = pool(new THREE.BoxGeometry(0.14, 0.02, 0.1), 0x4b8c45, 220);
const smoke = pool(new THREE.SphereGeometry(0.5, 8, 6), 0xe6e9ee, 40);

function spawn(kind, x, y, z, { count, speed, up, life, spread = 1 }) {
  for (let i = 0; i < count && kind.items.length < kind.capacity; i++) {
    const a = Math.random() * Math.PI * 2;
    kind.items.push({
      x,
      y,
      z,
      vx: Math.cos(a) * speed * Math.random() * spread,
      vy: up * (0.5 + Math.random()),
      vz: Math.sin(a) * speed * Math.random() * spread,
      spin: Math.random() * 10,
      age: 0,
      life: life * (0.6 + 0.4 * Math.random())
    });
  }
}

/** Lascas saindo do ponto do tronco onde a ferramenta bateu. */
export const burstChips = (point, amount = 4) => spawn(chips, point.x, point.y, point.z, { count: amount, speed: 2.6, up: 2.4, life: 1.1 });
/** Folhas e lascas quando a árvore bate no chão. */
export function burstLanding(point) {
  spawn(leaves, point.x, point.y + 1, point.z, { count: 40, speed: 5, up: 3, life: 1.8, spread: 1.6 });
  spawn(chips, point.x, point.y + 0.5, point.z, { count: 20, speed: 4, up: 3, life: 1.2 });
}
/** Uma baforada de fumaça na chaminé. */
export const puffSmoke = point => spawn(smoke, point.x, point.y, point.z, { count: 1, speed: 0.3, up: 1.6, life: 5 });

const dummy = new THREE.Object3D();
function step(kind, dt, falls) {
  kind.mesh.count = 0;
  kind.items = kind.items.filter(p => (p.age += dt) < p.life);
  for (const p of kind.items) {
    if (falls) p.vy -= GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const ground = heightAt(p.x, p.z);
    if (falls && p.y < ground + 0.02) [p.y, p.vx, p.vy, p.vz] = [ground + 0.02, 0, 0, 0];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.spin * p.age, p.spin * 0.7 * p.age, 0);
    dummy.scale.setScalar(falls ? 1 : 0.6 + p.age * 0.5);
    dummy.updateMatrix();
    kind.mesh.setMatrixAt(kind.mesh.count++, dummy.matrix);
  }
  kind.mesh.instanceMatrix.needsUpdate = true;
}

export function updateParticles(dt) {
  step(chips, dt, true);
  step(leaves, dt, true);
  step(smoke, dt, false);
}
