/**
 * Lascas de madeira voando do tronco, folhas caindo da copa a cada golpe, folhas e poeira quando a árvore
 * cai e a fumaça da chaminé. Um InstancedMesh por tipo, com física simples (gravidade, ar e chão).
 */
import { scene } from './scene.js';
import { heightAt } from '../world/terrain.js';
import { SPECIES } from '../config.js';

const GRAVITY = 9.8;

/** gravity: fração da gravidade (folha solta cai devagar); drift: balanço de lado (folhas). */
function pool(geometry, color, capacity, { gravity = 1, drift = 0, grows = false, basic = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, basic ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color }), capacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, items: [], capacity, gravity, drift, grows };
}
const chips = pool(new THREE.BoxGeometry(0.07, 0.03, 0.12), 0xe8c58f, 260);
const leaves = pool(new THREE.BoxGeometry(0.14, 0.02, 0.1), 0x4b8c45, 220);
const drifting = pool(new THREE.BoxGeometry(0.16, 0.02, 0.11), 0x5a9a4c, 120, { gravity: 0.06, drift: 1.2 });
const smoke = pool(new THREE.SphereGeometry(0.5, 8, 6), 0xe6e9ee, 40, { gravity: 0, grows: true });
/* brilhos das árvores douradas: sem luz (brilham também na sombra), sobem devagar */
const sparkles = pool(new THREE.OctahedronGeometry(0.07), 0xffe08a, 120, { gravity: 0, basic: true });

/** toward: ponto para onde as partículas tendem a ir (as lascas pulam para o lado de quem bate). */
function spawn(kind, x, y, z, { count, speed, up, life, spread = 1, toward = null }) {
  const bias = toward ? new THREE.Vector3(toward.x - x, 0, toward.z - z).normalize().multiplyScalar(speed * 0.3) : { x: 0, z: 0 };
  for (let i = 0; i < count && kind.items.length < kind.capacity; i++) {
    const a = Math.random() * Math.PI * 2;
    kind.items.push({
      x,
      y,
      z,
      vx: Math.cos(a) * speed * Math.random() * spread + bias.x,
      vy: up * (0.5 + Math.random()),
      vz: Math.sin(a) * speed * Math.random() * spread + bias.z,
      spin: Math.random() * 10,
      phase: Math.random() * Math.PI * 2,
      age: 0,
      life: life * (0.6 + 0.4 * Math.random())
    });
  }
}

/** Lascas saindo do ponto do tronco onde a ferramenta bateu, para o lado de quem bate (toward). */
export const burstChips = (point, amount = 4, toward = null) => spawn(chips, point.x, point.y, point.z, { count: amount, speed: 2.6, up: 2.4, life: 1.1, toward });
/** Folhas soltando da copa com o golpe: caem devagar, balançando. */
export function dropLeaves(tree, count = 1) {
  const top = SPECIES[tree.kind].height * tree.scale,
    ground = heightAt(tree.x, tree.z);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2,
      r = (0.6 + Math.random() * 1.4) * tree.scale;
    spawn(drifting, tree.x + Math.cos(a) * r, ground + top * (0.45 + Math.random() * 0.4), tree.z + Math.sin(a) * r, { count: 1, speed: 0.4, up: 0, life: 5 });
  }
}
/** Folhas e lascas quando a árvore bate no chão. */
export function burstLanding(point) {
  spawn(leaves, point.x, point.y + 1, point.z, { count: 40, speed: 5, up: 3, life: 1.8, spread: 1.6 });
  spawn(chips, point.x, point.y + 0.5, point.z, { count: 20, speed: 4, up: 3, life: 1.2 });
}
/** Brilhos subindo em volta da copa de uma árvore dourada. */
export function sparkle(tree, count = 2) {
  const top = SPECIES[tree.kind].height * tree.scale,
    ground = heightAt(tree.x, tree.z);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2,
      r = (0.5 + Math.random() * 2) * tree.scale;
    spawn(sparkles, tree.x + Math.cos(a) * r, ground + top * (0.3 + Math.random() * 0.6), tree.z + Math.sin(a) * r, { count: 1, speed: 0.15, up: 0.5, life: 2.2 });
  }
}
/** Chuva de brilhos quando uma árvore dourada cai. */
export const burstGold = point => spawn(sparkles, point.x, point.y + 1.5, point.z, { count: 60, speed: 3, up: 2.5, life: 2.4, spread: 1.4 });
/** Uma baforada de fumaça na chaminé. */
export const puffSmoke = point => spawn(smoke, point.x, point.y, point.z, { count: 1, speed: 0.3, up: 1.6, life: 5 });

const dummy = new THREE.Object3D();
function step(kind, dt) {
  kind.mesh.count = 0;
  kind.items = kind.items.filter(p => (p.age += dt) < p.life);
  for (const p of kind.items) {
    p.vy -= GRAVITY * kind.gravity * dt;
    if (kind.drift) {
      // folha: o ar segura a queda e ela vai de um lado para o outro
      p.vy = Math.max(p.vy, -0.9);
      p.vx += Math.cos(p.age * 2.4 + p.phase) * kind.drift * dt;
      p.vz += Math.sin(p.age * 1.9 + p.phase) * kind.drift * dt;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const ground = heightAt(p.x, p.z);
    if (kind.gravity && p.y < ground + 0.02) [p.y, p.vx, p.vy, p.vz] = [ground + 0.02, 0, 0, 0];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.spin * p.age, p.spin * 0.7 * p.age, 0);
    dummy.scale.setScalar(kind.grows ? 0.6 + p.age * 0.5 : 1);
    dummy.updateMatrix();
    kind.mesh.setMatrixAt(kind.mesh.count++, dummy.matrix);
  }
  kind.mesh.instanceMatrix.needsUpdate = true;
}

export function updateParticles(dt) {
  for (const kind of [chips, leaves, drifting, smoke, sparkles]) step(kind, dt);
}
