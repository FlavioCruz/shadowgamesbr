/**
 * O horizonte: as serras de fora do mapa, numa malha simples (não destrutível) com o mesmo relevo do
 * gerador, para o mundo não acabar num precipício. Começa logo depois da borda e vai até a neblina.
 */
import * as THREE from 'three';
import { VOXEL } from '../materials.js';

export function createBackdrop(scene, info) {
  const { W, D, rawHeight, waterY, spec } = info;
  const S = info.S ?? 1; // voxels por 0,5 m (2 com voxel de 0,25 m)
  const STEP = 16 * S; // voxels por célula (8 m)
  const R = 900 * S; // voxels além da borda (450 m)
  const nx = Math.ceil((W + 2 * R) / STEP),
    nz = Math.ceil((D + 2 * R) / STEP);
  const pos = [],
    col = [],
    idx = [];
  const grid = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const c = new THREE.Color();
  const snow = spec.snow ?? 999;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = -R + i * STEP,
        z = -R + j * STEP;
      const inside = x > STEP && z > STEP && x < W - STEP && z < D - STEP;
      if (inside) continue;
      let h = rawHeight(x, z);
      const out = Math.max(-x, -z, x - W, z - D, 0);
      h += Math.min(40 * S, out * 0.05);
      grid[i + j * (nx + 1)] = pos.length / 3;
      pos.push(x * VOXEL, (h - 1.5 * S) * VOXEL, z * VOXEL);
      if (h > snow * S) c.set(0xeef2f6);
      else if (h > (snow - 22) * S || h > waterY + 60 * S) c.set(0x7b7d80);
      else c.set(0x5b8a3a).lerp(new THREE.Color(0x3f6a34), Math.min(1, Math.max(0, (h - waterY) / (40 * S))));
      col.push(c.r, c.g, c.b);
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = grid[i + j * (nx + 1)],
        b = grid[i + 1 + j * (nx + 1)],
        d = grid[i + (j + 1) * (nx + 1)],
        e = grid[i + 1 + (j + 1) * (nx + 1)];
      if (a < 0 || b < 0 || d < 0 || e < 0) continue;
      idx.push(a, d, b, b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = false;
  scene.add(mesh);
  return { mesh, dispose: () => (scene.remove(mesh), g.dispose(), mesh.material.dispose()) };
}
