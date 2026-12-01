/**
 * Detalhe por distância para objetos repetidos aos milhares (pinheiros). A mesma lista de instâncias
 * vira três malhas:
 *  - perto: o modelo detalhado, com contorno e sombra;
 *  - meio: um modelo simples (mesma silhueta), com contorno;
 *  - longe: o modelo simples sem contorno (a essa distância o contorno já sumiu quase todo).
 * A malha de origem continua sendo preenchida pelo código de sempre (decoração, cenário dos níveis);
 * ela só não é desenhada. As instâncias são redistribuídas quando a câmera anda 8 m ou a origem muda.
 */
import { scene, camera } from './renderer.js';
import { addOutline, outline } from './toon.js';

const all = [];
const v = new THREE.Vector3();
/** Liga o detalhe por distância numa InstancedMesh já no cenário. near: raio do modelo detalhado (m). */
export function lodSplit(src, lowGeo, near = 50) {
  const max = src.instanceMatrix.count,
    mk = (geo, outl, cast) => {
      const m = new THREE.InstancedMesh(geo, src.material, max);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = cast;
      m.receiveShadow = src.receiveShadow;
      if (src.instanceColor) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
      if (outl) addOutline(m);
      src.parent.add(m);
      return m;
    };
  src.visible = false;
  all.push({
    src,
    near,
    parts: [mk(src.geometry, true, src.castShadow), mk(lowGeo, true, false), mk(lowGeo, false, false)],
    at: new THREE.Vector3(1e12, 0, 0),
    ver: -1,
    n: -1
  });
}
/** Redistribui as instâncias entre perto, meio e longe (barato: só quando a câmera anda). */
export function updateLods() {
  for (let k = all.length - 1; k >= 0; k--) {
    const L = all[k],
      { src, parts } = L;
    if (!src.parent) {
      all.splice(k, 1); // o cenário foi desmontado (troca de nível)
      continue;
    }
    // câmera no espaço da malha (o pai só é deslocado: cena ou grupo do nível)
    v.copy(camera.position);
    if (src.parent !== scene) v.sub(src.parent.position);
    if (src.instanceMatrix.version === L.ver && src.count === L.n && (v.x - L.at.x) ** 2 + (v.z - L.at.z) ** 2 < 64) continue;
    L.ver = src.instanceMatrix.version;
    L.n = src.count;
    L.at.copy(v);
    const r1 = L.near * L.near,
      r2 = (outline.far.value * 0.75) ** 2,
      A = src.instanceMatrix.array,
      C = src.instanceColor && src.instanceColor.array,
      n = [0, 0, 0];
    for (let i = 0; i < src.count; i++) {
      const dx = A[i * 16 + 12] - v.x,
        dz = A[i * 16 + 14] - v.z,
        d2 = dx * dx + dz * dz,
        b = d2 < r1 ? 0 : d2 < r2 ? 1 : 2,
        m = parts[b],
        j = n[b]++;
      m.instanceMatrix.array.set(A.subarray(i * 16, i * 16 + 16), j * 16);
      if (C) m.instanceColor.array.set(C.subarray(i * 3, i * 3 + 3), j * 3);
    }
    parts.forEach((m, b) => {
      m.count = n[b];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }
}
