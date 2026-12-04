/**
 * O mar: um plano grande que acompanha a câmera, com as mesmas ondas da flutuação dos navios
 * (world/sea.js → waveHeight), a normal das ondas para o brilho do sol, espuma nas cristas e a cor que
 * clareia onde é raso (as ilhas aparecem por baixo da água, que é um pouco transparente).
 */
import * as THREE from 'three';
import { uniforms } from '../../../shared/voxel/render/materials.js';
import { SEA_Y } from '../world/sea.js';

export function createOcean(scene) {
  const SIZE = 2400;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, 240, 240);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhongMaterial({ color: 0x1d5c86, specular: 0xd8ecff, shininess: 90, transparent: true, opacity: 0.88, depthWrite: true });
  const amp = { value: 1 };
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAmp = amp;
    const wave = /* glsl */ `
      uniform float uTime; uniform float uAmp; varying vec3 vWorld; varying float vCrest;
      float waveH(vec2 p){
        return uAmp * (0.32 * sin(0.11 * p.x + 0.9 * uTime) + 0.24 * sin(0.13 * p.y - 0.75 * uTime) + 0.16 * sin(0.07 * (p.x + p.y) + 1.25 * uTime));
      }
      vec2 waveD(vec2 p){
        float dx = uAmp * (0.32 * 0.11 * cos(0.11 * p.x + 0.9 * uTime) + 0.16 * 0.07 * cos(0.07 * (p.x + p.y) + 1.25 * uTime));
        float dz = uAmp * (0.24 * 0.13 * cos(0.13 * p.y - 0.75 * uTime) + 0.16 * 0.07 * cos(0.07 * (p.x + p.y) + 1.25 * uTime));
        return vec2(dx, dz);
      }`;
    shader.vertexShader = wave + '\n' + shader.vertexShader
      .replace(
        '#include <beginnormal_vertex>',
        `vec4 wp = modelMatrix * vec4(position, 1.0);
         vec2 dd = waveD(wp.xz);
         vec3 objectNormal = normalize(vec3(-dd.x, 1.0, -dd.y));`
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
         float hh = waveH(wp.xz);
         transformed.y += hh;
         vCrest = hh / max(0.05, uAmp);
         vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = /* glsl */ `
      uniform float uTime; uniform float uAmp; varying vec3 vWorld; varying float vCrest;
      float hh2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(hh2(i), hh2(i+vec2(1,0)), f.x), mix(hh2(i+vec2(0,1)), hh2(i+vec2(1,1)), f.x), f.y); }
    
` + shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        {
          vec2 p = vWorld.xz;
          float a = sin(p.x * 1.7 + uTime * 2.1 + sin(p.y * 1.1)) + sin(p.y * 2.3 - uTime * 1.6 + sin(p.x * 0.6));
          float b = sin(p.x * 3.1 - uTime * 2.6) + sin(p.y * 3.7 + uTime * 2.0 + sin(p.x * 1.3));
          normal = normalize(normal + (viewMatrix * vec4(a * 0.035, 0.0, b * 0.035, 0.0)).xyz);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // fresnel: de lado, a água reflete o céu (clara); de cima, é funda (escura)
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(0.0, V.y), 3.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.72, 0.82), fres * 0.55);
          // espuma nas cristas e manchas
          float foam = smoothstep(0.55, 0.95, vCrest + nn(vWorld.xz * 0.35 + uTime * 0.2) * 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.96, 0.98), foam * 0.55);
          diffuseColor.a = mix(diffuseColor.a, 1.0, foam * 0.6 + fres * 0.3);
        }`
      );
  };
  mat.customProgramCacheKey = () => 'bordada-ocean';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SEA_Y;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  scene.add(mesh);
  return {
    mesh,
    set amp(v) {
      amp.value = v;
    },
    follow(x, z) {
      // passo da malha: o plano anda em degraus (as ondas não "escorregam")
      const step = SIZE / 240;
      mesh.position.x = Math.round(x / step) * step;
      mesh.position.z = Math.round(z / step) * step;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    }
  };
}
