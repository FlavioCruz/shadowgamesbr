/**
 * Visual de desenho animado (técnicas clássicas de cel shading, sem arte de ninguém):
 *  - rampa de luz: a luz do sol cai em três faixas suaves (sombra, meio-tom, luz) em vez de um degradê
 *    contínuo — o volume fica mais legível, como pintado;
 *  - luz de recorte (rim light): uma borda clara nos contornos do lado iluminado;
 *  - contorno ("casco invertido"): uma cópia de faces de trás, empurrada pelas normais, desenhada em
 *    azul-escuro. A espessura acompanha a distância (fica com ~1,5 px na tela) e some ao longe.
 * Vale para todos os materiais Phong (objetos, veículos, frota, gelo). Base 3D comum dos jogos do site.
 * Importar este módulo antes de qualquer material compilar (ele muda os pedaços de shader do three).
 */

/* ---------- rampa e luz de recorte, para todo material Phong ---------- */
const chunk = THREE.ShaderChunk;
chunk.lights_phong_pars_fragment = chunk.lights_phong_pars_fragment.replace(
  'float dotNL = saturate( dot( geometry.normal, directLight.direction ) );',
  `float dotNL0 = saturate( dot( geometry.normal, directLight.direction ) );
	// três faixas com bordas suaves (sombra 0,22 · meio-tom 0,62 · luz 1)
	float dotNL = 0.22 * smoothstep( 0.0, 0.05, dotNL0 ) + 0.4 * smoothstep( 0.2, 0.3, dotNL0 ) + 0.38 * smoothstep( 0.55, 0.65, dotNL0 );`
);
chunk.lights_fragment_end = chunk.lights_fragment_end + `
#if defined( TOON_RIM ) && NUM_DIR_LIGHTS > 0
	{
		float rimV = 1.0 - saturate( dot( geometry.normal, geometry.viewDir ) );
		float rimL = smoothstep( 0.0, 0.35, dot( geometry.normal, directionalLights[ 0 ].direction ) );
		reflectedLight.directDiffuse += material.diffuseColor * directionalLights[ 0 ].color * smoothstep( 0.55, 0.85, rimV ) * rimL * 0.55;
	}
#endif
`;
// liga a luz de recorte em todo Phong
chunk.lights_phong_pars_fragment = '#define TOON_RIM\n' + chunk.lights_phong_pars_fragment;

/* ---------- contorno ---------- */
export const outline = {
  width: { value: 0.0028 }, // fração da distância (≈ 2 px com o campo de visão do jogo)
  far: { value: 420 }, // some até aqui (m)
  color: new THREE.Color(0x1b2540)
};
function outlineMat(instanced) {
  const m = new THREE.MeshBasicMaterial({ color: outline.color, side: THREE.BackSide, fog: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uW = outline.width;
    sh.uniforms.uFar = outline.far;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uW;uniform float uFar;')
      .replace(
        '#include <logdepthbuf_vertex>',
        `{
	vec3 on = normal;
	#ifdef USE_INSTANCING
		on = mat3( instanceMatrix ) * on;
	#endif
	vec3 vn = normalize( normalMatrix * on );
	float z = -mvPosition.z;
	mvPosition.xyz += vn * uW * z * ( 1.0 - smoothstep( uFar * 0.4, uFar, z ) );
	gl_Position = projectionMatrix * mvPosition;
}
#include <logdepthbuf_vertex>`
      );
  };
  m.userData.outline = true;
  return m;
}
const MAT = outlineMat(false),
  MAT_I = outlineMat(true);
/** Normais suavizadas por posição (o casco fica sem rachaduras nas quinas de peças facetadas). */
const smooth = new WeakMap();
function hullGeo(g) {
  if (smooth.has(g)) return smooth.get(g);
  const p = g.attributes.position,
    n = new Float32Array(p.count * 3),
    acc = new Map(),
    key = i => Math.round(p.getX(i) * 1000) + ',' + Math.round(p.getY(i) * 1000) + ',' + Math.round(p.getZ(i) * 1000),
    src = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const k = key(i),
      a = acc.get(k) || [0, 0, 0];
    a[0] += src.getX(i);
    a[1] += src.getY(i);
    a[2] += src.getZ(i);
    acc.set(k, a);
  }
  for (let i = 0; i < p.count; i++) {
    const a = acc.get(key(i)),
      l = Math.hypot(a[0], a[1], a[2]) || 1;
    n[i * 3] = a[0] / l;
    n[i * 3 + 1] = a[1] / l;
    n[i * 3 + 2] = a[2] / l;
  }
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', p);
  h.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  if (g.index) h.setIndex(g.index);
  smooth.set(g, h);
  return h;
}
const skip = m =>
  !m.isMesh ||
  m.userData.outline ||
  m.userData.noOutline ||
  !m.geometry?.attributes?.normal ||
  m.material?.transparent ||
  m.material?.isMeshBasicMaterial ||
  m.material?.side === THREE.DoubleSide;
/**
 * Põe contorno em tudo o que há em `root` (malhas comuns e instanciadas). minR: ignora peças menores
 * que este raio (m), para veículos e prédios cheios de detalhes pequenos não virarem um rabisco.
 */
export function addOutline(root, minR = 0) {
  const list = [];
  root.traverse(m => {
    if (skip(m)) return;
    if (minR > 0) {
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const s = m.getWorldScale ? m.scale : { x: 1 };
      if (m.geometry.boundingSphere.radius * Math.abs(s.x || 1) < minR) return;
    }
    list.push(m);
  });
  for (const m of list) {
    let o;
    if (m.isInstancedMesh) {
      o = new THREE.InstancedMesh(hullGeo(m.geometry), MAT_I, m.instanceMatrix.count);
      o.instanceMatrix = m.instanceMatrix; // as mesmas instâncias, sempre em dia
      o.onBeforeRender = () => {
        o.count = m.count;
      };
    } else o = new THREE.Mesh(hullGeo(m.geometry), MAT);
    o.frustumCulled = m.frustumCulled;
    o.castShadow = o.receiveShadow = false;
    o.userData.outline = true;
    o.renderOrder = m.renderOrder;
    m.add(o);
  }
  return root;
}
/** Liga ou desliga os contornos (cada jogo decide; ex.: gráfico Baixo desliga). */
export function setOutlinesVisible(visible) {
  MAT.visible = MAT_I.visible = visible;
}
