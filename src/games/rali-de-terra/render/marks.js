/**
 * Marcas de pneu no chão: cada roda deixa uma faixa (mais forte derrapando, patinando ou freando; fraca
 * rodando reto na terra solta). Um buffer em anel de quadriláteros: as marcas mais velhas dão lugar às
 * novas. Na lama não precisa: lá o sulco é de verdade (render/ground.js).
 */
import * as THREE from 'three';

export function createMarks(scene, max = 5000) {
  const pos = new Float32Array(max * 4 * 3),
    shade = new Float32Array(max * 4 * 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 2).setUsage(THREE.DynamicDrawUsage));
  const idx = new Uint32Array(max * 6);
  for (let q = 0; q < max; q++) idx.set([q * 4, q * 4 + 2, q * 4 + 1, q * 4 + 1, q * 4 + 2, q * 4 + 3], q * 6);
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    vertexShader: /* glsl */ `
      attribute vec2 aShade;
      varying vec2 vShade;
      #include <fog_pars_vertex>
      void main() {
        vShade = aShade;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vShade;
      #include <fog_pars_fragment>
      void main() {
        // x: força da marca; y: tom (0 = terra escura, 1 = capim amassado)
        vec3 col = mix(vec3(0.22, 0.15, 0.09), vec3(0.16, 0.24, 0.08), vShade.y);
        gl_FragColor = vec4(col, vShade.x);
        #include <fog_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  let head = 0,
    lo = Infinity,
    hi = -1,
    wrapped = false;
  const last = new Map();
  /**
   * A roda `key` está em (x, y, z) do chão, com a força a (0 a 1), a largura w e o tom (0 terra, 1 capim).
   * a = 0 interrompe a marca.
   */
  function add(key, x, y, z, a, w = 0.24, tone = 0) {
    const l = last.get(key);
    if (a < 0.03) {
      last.delete(key);
      return;
    }
    if (!l) {
      last.set(key, { x, y, z, a, lx: 0, lz: 0 });
      return;
    }
    const dx = x - l.x,
      dz = z - l.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.35) return;
    if (d > 4) {
      // pulou (salto, reset): recomeça
      last.set(key, { x, y, z, a, lx: 0, lz: 0 });
      return;
    }
    const px = (-dz / d) * w * 0.5,
      pz = (dx / d) * w * 0.5;
    const q = head;
    head = (head + 1) % max;
    if (head === 0) wrapped = true;
    const o = q * 12;
    // emenda no fim do quadrilátero anterior (sem buracos nas curvas)
    const ax = l.lx || px,
      az = l.lz || pz;
    pos.set([l.x - ax, l.y, l.z - az, l.x + ax, l.y, l.z + az, x - px, y, z - pz, x + px, y, z + pz], o);
    shade.set([l.a, tone, l.a, tone, a, tone, a, tone], q * 8);
    lo = Math.min(lo, q);
    hi = Math.max(hi, q);
    last.set(key, { x, y, z, a, lx: px, lz: pz });
  }
  function flush() {
    if (hi < 0) return;
    const P = geo.attributes.position,
      S = geo.attributes.aShade;
    if (wrapped || hi - lo > max / 2) {
      P.updateRange = { offset: 0, count: -1 };
      S.updateRange = { offset: 0, count: -1 };
    } else {
      P.updateRange = { offset: lo * 12, count: (hi - lo + 1) * 12 };
      S.updateRange = { offset: lo * 8, count: (hi - lo + 1) * 8 };
    }
    P.needsUpdate = true;
    S.needsUpdate = true;
    lo = Infinity;
    hi = -1;
    wrapped = false;
  }
  return {
    add,
    flush,
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    }
  };
}
