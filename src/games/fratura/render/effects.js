/**
 * Efeitos: faíscas no ponto onde o laser bate, pedaços de rocha voando quando ela quebra (ou estoura),
 * poeira, e os fragmentos de minério soltos no chão (com a cor do minério; a lumenita brilha) até serem
 * puxados pelo feixe trator. Gravidade de lua: tudo cai devagar.
 */
import { scene } from './scene.js';
import { heightAt } from '../world/terrain.js';
import { ORES, ROCKS, PLAYER } from '../config.js';

const GRAVITY = PLAYER.gravity;

function pool(geometry, material, capacity) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
  scene.add(mesh);
  return { mesh, items: [], capacity };
}
const sparks = pool(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({ color: 0xffffff }), 200);
const debris = pool(new THREE.DodecahedronGeometry(0.18), new THREE.MeshLambertMaterial({ color: 0xffffff }), 260);
const dust = pool(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshLambertMaterial({ color: 0xcbbcae, transparent: true, opacity: 0.5, depthWrite: false }), 60);
const smoke = pool(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }), 80);

const color = new THREE.Color();
function spawn(kind, at, { count, speed, up, life, tint, scale = 1, gravity = 1 }) {
  for (let i = 0; i < count && kind.items.length < kind.capacity; i++) {
    const a = Math.random() * Math.PI * 2,
      s = speed * (0.3 + Math.random());
    kind.items.push({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * s, vy: up * (0.4 + Math.random()), vz: Math.sin(a) * s, age: 0, life: life * (0.6 + 0.4 * Math.random()), spin: Math.random() * 8, tint, scale: scale * (0.6 + Math.random() * 0.8), gravity });
  }
}

/** Faíscas no ponto do laser (zone 'over': vermelhas e mais). */
export function sparkAt(point, zone) {
  spawn(sparks, point, { count: zone === 'over' ? 4 : 2, speed: 2.4, up: 2.2, life: 0.5, tint: zone === 'over' ? 0xff4a3a : 0xffd27a, gravity: 1.4 });
}
/** Sobrecarga: fumaça escura saindo do ponto do laser (o minério queimando). */
export function burnAt(point) {
  spawn(smoke, point, { count: 1, speed: 0.4, up: 1.2, life: 1.6, tint: 0x3a3236, gravity: 0 });
}
/** A rocha quebrou: pedaços com a cor dela e poeira. burst = estourou (mais forte). */
export function shatter(center, kind, size, burst) {
  const def = ROCKS[kind];
  spawn(debris, center, { count: Math.round(14 * size) + (burst ? 14 : 0), speed: burst ? 6 : 3.2, up: burst ? 5 : 3.2, life: 2.6, tint: def.color, scale: size * 0.9 });
  spawn(debris, center, { count: 6, speed: 2.5, up: 2.5, life: 2.6, tint: def.speck, scale: size * 0.7 });
  spawn(dust, center, { count: burst ? 14 : 8, speed: 1.4, up: 0.8, life: 2.2, tint: 0xcbbcae, scale: size, gravity: 0 });
  if (burst) spawn(sparks, center, { count: 40, speed: 6, up: 5, life: 0.8, tint: 0xff7a2a, gravity: 0.6 });
}

const dummy = new THREE.Object3D();
function stepPool(kind, dt, grows = false) {
  kind.mesh.count = 0;
  kind.items = kind.items.filter(p => (p.age += dt) < p.life);
  for (const p of kind.items) {
    p.vy -= GRAVITY * p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const ground = heightAt(p.x, p.z);
    if (p.gravity && p.y < ground + 0.05) [p.y, p.vx, p.vy, p.vz] = [ground + 0.05, p.vx * 0.4, Math.abs(p.vy) * 0.25, p.vz * 0.4];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.spin * p.age, p.spin * 0.6 * p.age, 0);
    const fade = 1 - Math.max(0, (p.age - p.life * 0.7) / (p.life * 0.3));
    dummy.scale.setScalar(p.scale * (grows ? 0.6 + p.age : fade));
    dummy.updateMatrix();
    kind.mesh.setMatrixAt(kind.mesh.count, dummy.matrix);
    kind.mesh.setColorAt(kind.mesh.count++, color.setHex(p.tint));
  }
  kind.mesh.instanceMatrix.needsUpdate = true;
  kind.mesh.instanceColor.needsUpdate = true;
}

/* ---------- fragmentos soltos ---------- */
const FRAGMENT = new THREE.IcosahedronGeometry(1, 0);
const fragmentMaterials = Object.fromEntries(
  Object.entries(ORES).map(([id, ore]) => [id, ore.glow ? new THREE.MeshBasicMaterial({ color: ore.color }) : new THREE.MeshLambertMaterial({ color: ore.color, emissive: ore.color, emissiveIntensity: 0.18 })])
);
/** Tamanho do fragmento na tela (m) pela massa. */
export const fragmentRadius = kg => 0.12 + Math.cbrt(kg) * 0.11;

/** Um fragmento novo no mundo (fragment = { ore, kg, purity, x, y, z, vx, vy, vz }): ganha um modelo. */
export function addFragmentMesh(fragment) {
  const mesh = new THREE.Mesh(FRAGMENT, fragmentMaterials[fragment.ore]);
  mesh.scale.setScalar(fragmentRadius(fragment.kg));
  mesh.castShadow = true;
  mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
  scene.add(mesh);
  fragment.mesh = mesh;
}
export function removeFragmentMesh(fragment) {
  if (fragment.mesh) scene.remove(fragment.mesh);
  fragment.mesh = null;
}
/** Física dos fragmentos soltos (pulam e param no chão) e o brilho subindo dos que estão parados. */
export function updateFragments(fragments, dt, time) {
  for (const f of fragments) {
    if (!f.mesh) continue;
    if (!f.pulling) {
      const ground = heightAt(f.x, f.z) + fragmentRadius(f.kg) * 0.7;
      f.vy -= GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      if (f.y < ground) {
        f.y = ground;
        f.vy = Math.abs(f.vy) > 1 ? Math.abs(f.vy) * 0.3 : 0;
        f.vx *= 0.5;
        f.vz *= 0.5;
      }
    }
    f.mesh.position.set(f.x, f.y + (f.vy === 0 && !f.pulling ? Math.sin(time * 2 + f.x) * 0.03 : 0), f.z);
    f.mesh.rotation.y += dt * (f.pulling ? 8 : 0.6);
  }
}

export function updateEffects(dt) {
  stepPool(sparks, dt);
  stepPool(debris, dt);
  stepPool(dust, dt, true);
  stepPool(smoke, dt, true);
}
