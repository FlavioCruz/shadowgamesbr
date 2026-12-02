/** O chão: uma malha só, com a altura e a cor de world/terrain.js em cada vértice. */
import { heightAt, groundColor } from '../world/terrain.js';
import { WORLD } from '../config.js';
import { scene } from './scene.js';

const SIZE = (WORLD.radius + 140) * 2;
const SEGMENTS = 240;

const geometry = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
geometry.rotateX(-Math.PI / 2);
const positions = geometry.attributes.position,
  colors = new Float32Array(positions.count * 3);
for (let i = 0; i < positions.count; i++) {
  const x = positions.getX(i),
    z = positions.getZ(i);
  positions.setY(i, heightAt(x, z));
  colors.set(groundColor(x, z), i * 3);
}
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
geometry.computeVertexNormals();

const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
ground.receiveShadow = true;
scene.add(ground);
