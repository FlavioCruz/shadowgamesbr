/**
 * Desenho do gelo: cada pedaço é uma pedra facetada (instanciada) com um material de gelo estilizado —
 * azul profundo a quase branco, manchas quentes por dentro, rachaduras brancas que aumentam a cada golpe,
 * brilho na borda e um calor dourado no miolo quando há um achado congelado. Também: os pedaços soltos,
 * as lascas dos golpes, o brilho dos achados e os blocos de neve que despencam nos desabamentos.
 */
import { hash2 } from '../core/noise.js';
import { ice, vCenter, vCoords, vHp } from '../world/ice.js';
import { chunks, pops } from '../game/iceGame.js';
import { feel } from '../game/feel.js';
import { player } from '../game/state.js';
import { surfaceAt } from '../world/snowField.js';
import { scene } from './renderer.js';
import { origin, place } from './origin.js';
import { RB, SP } from './materials.js';
import { addOutline } from './toon.js';

/* ---------- forma: um cubo de 3×3 por face com os vértices puxados ao acaso (facetas) ---------- */
function rockGeo(seed) {
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1).toNonIndexed(),
    p = g.attributes.position,
    key = (x, y, z) => Math.round(x * 4) + ',' + Math.round(y * 4) + ',' + Math.round(z * 4),
    off = new Map();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = key(x, y, z);
    if (!off.has(k)) {
      const h = (a) => (hash2(Math.round(x * 4) * 13 + seed + a, Math.round(y * 4) * 7 + Math.round(z * 4) * 3) - 0.5) * 0.14;
      const corner = 0.94;
      off.set(k, [x * corner + h(1), y * corner + h(2), z * corner + h(3)]);
    }
    const o = off.get(k);
    p.setXYZ(i, o[0], o[1], o[2]);
  }
  g.computeVertexNormals();
  return g;
}
const GEO = rockGeo(3);

/* ---------- material de gelo ---------- */
const iceMat = new THREE.MeshPhongMaterial({ color: 0xe8f4ff, shininess: 60, specular: 0x7fc4ee, flatShading: true });
iceMat.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aCrack;attribute float aCore;varying float vCrack;varying float vCore;varying vec3 vIP;')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
vCrack=aCrack;vCore=aCore;
#ifdef USE_INSTANCING
vIP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#else
vIP=(modelMatrix*vec4(transformed,1.)).xyz;
#endif`
    );
  sh.fragmentShader = sh.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
varying float vCrack;varying float vCore;varying vec3 vIP;
float ih(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float in3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(ih(i),ih(i+vec3(1,0,0)),f.x),mix(ih(i+vec3(0,1,0)),ih(i+vec3(1,1,0)),f.x),f.y),
mix(mix(ih(i+vec3(0,0,1)),ih(i+vec3(1,0,1)),f.x),mix(ih(i+vec3(0,1,1)),ih(i+vec3(1,1,1)),f.x),f.y),f.z);}`
    )
    .replace(
      'vec4 diffuseColor = vec4( diffuse, opacity );',
      `vec3 ip=vIP*vec3(1.,.8,1.);
float n=in3(ip*.45)*.6+in3(ip*1.3)*.4;
vec3 col=mix(vec3(.08,.33,.78),vec3(.3,.72,.98),smoothstep(.22,.62,n));
col=mix(col,vec3(.82,.95,1.),smoothstep(.7,.92,in3(ip*2.1+3.))*.85);
col=mix(col,vec3(1.,.72,.52),smoothstep(.64,.82,in3(ip*.33+7.))*.5);
float r1=1.-abs(in3(ip*2.4)*2.-1.),r2=1.-abs(in3(ip*5.1+11.)*2.-1.);
float lines=smoothstep(.93,.985,r1)*.8+smoothstep(.955,.99,r2)*.6;
col=mix(col,vec3(1.),clamp(lines*(.16+vCrack*1.3),0.,1.));
col=mix(col,vec3(1.,.82,.38),vCore*.45);
vec4 diffuseColor=vec4(col,opacity);`
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
{float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2);
totalEmissiveRadiance+=vec3(.45,.75,1.)*fr*.22+diffuseColor.rgb*.05+vec3(1.,.78,.35)*vCore*.25;}`
    );
};
function instanced(cap, mat = iceMat) {
  const g = GEO.clone(),
    crack = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1),
    core = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  crack.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aCrack', crack);
  g.setAttribute('aCore', core);
  const m = new THREE.InstancedMesh(g, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.count = 0;
  m.castShadow = true;
  m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  return { m, crack, core };
}
const VOX = instanced(9000),
  CH = instanced(300);
addOutline(VOX.m);
addOutline(CH.m);

/* ---------- lascas, achados e blocos de neve caindo ---------- */
const shardMat = new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.9 });
const shards = [];
for (let i = 0; i < 90; i++) {
  const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.07), shardMat);
  m.visible = false;
  scene.add(m);
  shards.push({ m, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0 });
}
let shardI = 0;
const popMeshes = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group(),
    core = new THREE.Mesh(SP(0.35, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })),
    halo = new THREE.Mesh(SP(0.7, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.35, depthWrite: false }));
  g.add(core, halo);
  g.visible = false;
  scene.add(g);
  popMeshes.push({ g, core, halo });
}
const lumpMat = new THREE.MeshLambertMaterial({ color: 0xf4f7ff });
const lumps = new THREE.InstancedMesh(RB(1, 1, 1, 0.35, 2), lumpMat, 220);
lumps.count = 0;
lumps.frustumCulled = false;
lumps.castShadow = true;
scene.add(lumps);
const falling = [];
/** Desabamento: blocos de neve caem do alto da parede para dentro do buraco. */
export function collapseFx(e) {
  const c = Math.cos(e.a),
    s = Math.sin(e.a),
    n = Math.min(40, 8 + Math.round(e.V * 0.8));
  for (let k = 0; k < n && falling.length < 220; k++) {
    const u = (e.len * (0.2 + 0.7 * Math.random())) * 0.6 + 1,
      v = (Math.random() - 0.5) * 2 * e.w,
      sz = Math.min(2.2, 0.35 + Math.random() * 0.5 + Math.sqrt(e.V) * 0.06);
    falling.push({
      x: e.x + c * u - s * v,
      z: e.z + s * u + c * v,
      y: e.top + Math.random() * 0.6,
      vx: -c * (1 + Math.random() * 2),
      vz: -s * (1 + Math.random() * 2),
      vy: Math.random() * 1.5,
      s: sz,
      t: 0,
      life: 0.9 + Math.random() * 0.5,
      floor: e.floor,
      r: Math.random() * 6
    });
  }
}

/* ---------- montagem ---------- */
const dm = new THREE.Object3D(),
  _c = [0, 0, 0];
let built = -1,
  bx = NaN,
  bz = NaN,
  bp = '',
  bt = 0;
/** O pedaço v está à vista? (não está cercado de gelo por todos os lados, nem enterrado na neve) */
function visible(b, v) {
  const [ix, iy, iz] = vCoords(b, v);
  let shut = iy === 0; // embaixo: o chão ou a neve
  if (shut)
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) {
      const x = ix + dx,
        y = iy + dy,
        z = iz + dz;
      if (x < 0 || z < 0 || x >= b.nx || z >= b.nz || y >= b.ny || !b.alive[x + b.nx * (z + b.nz * y)]) {
        shut = false;
        break;
      }
    }
  else {
    shut = true;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const x = ix + dx,
        y = iy + dy,
        z = iz + dz;
      if (x < 0 || z < 0 || x >= b.nx || z >= b.nz || y >= b.ny || !b.alive[x + b.nx * (z + b.nz * y)]) {
        shut = false;
        break;
      }
    }
  }
  if (shut) return false;
  vCenter(b, v, _c);
  return _c[1] + b.vs * 0.6 > surfaceAt(_c[0], _c[2]);
}
function rebuildVoxels() {
  let i = 0;
  for (const b of ice.blocks.values()) {
    if (b.gone || Math.hypot(b.x - player.x, b.z - player.z) > 700) continue;
    for (let v = 0; v < b.n && i < 9000; v++) {
      if (!b.alive[v] || !visible(b, v)) continue;
      vCenter(b, v, _c);
      const [ix, iy, iz] = vCoords(b, v),
        h = hash2(ix * 31 + iy * 7, iz * 13 + b.n),
        sc = b.vs * (1.04 + h * 0.12);
      dm.position.set(_c[0] - origin.x, _c[1], _c[2] - origin.z);
      dm.rotation.set((h - 0.5) * 0.25, b.yaw + Math.floor(h * 4) * (Math.PI / 2), (hash2(iy, ix + iz) - 0.5) * 0.25);
      dm.scale.set(sc, sc * (0.96 + h * 0.1), sc);
      dm.updateMatrix();
      VOX.m.setMatrixAt(i, dm.matrix);
      VOX.crack.array[i] = Math.min(1, b.dmg[v] / vHp(b, v)) + (b.weak.has(v) ? 0.5 : 0);
      VOX.core.array[i] = b.item >= 0 && !b.itemOut && b.core !== undefined ? Math.max(0, 1 - distV(b, v, b.core) / 1.6) : 0;
      i++;
    }
  }
  VOX.m.count = i;
  VOX.m.instanceMatrix.needsUpdate = true;
  VOX.crack.needsUpdate = true;
  VOX.core.needsUpdate = true;
}
const distV = (b, a, c) => {
  const p = vCoords(b, a),
    q = vCoords(b, c);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};
/** A cada quadro: pedaços presos (só quando algo mudou), soltos, lascas, achados e desabamentos. */
export function updateIceRender(dt) {
  // refaz quando o gelo muda, a origem muda, o jogador anda 40 m ou (a cada 2 s) a neve em volta baixou
  const pk = Math.round(player.x / 40) + ',' + Math.round(player.z / 40);
  if (built !== ice.version || bx !== origin.x || bz !== origin.z || bp !== pk || (bt += dt) > 2) {
    built = ice.version;
    bp = pk;
    bt = 0;
    bx = origin.x;
    bz = origin.z;
    rebuildVoxels();
  }
  // pedaços soltos (somem derretendo no fim da vida)
  let i = 0;
  for (const c of chunks) {
    if (i >= 300) break;
    dm.position.set(c.x - origin.x, c.y, c.z - origin.z);
    dm.rotation.set(c.rx, c.ry, c.rz);
    dm.scale.setScalar(c.s);
    dm.updateMatrix();
    CH.m.setMatrixAt(i, dm.matrix);
    CH.crack.array[i] = 0.35;
    i++;
  }
  CH.m.count = i;
  CH.m.instanceMatrix.needsUpdate = true;
  CH.crack.needsUpdate = true;
  // lascas dos golpes
  for (const s of feel.shards.splice(0)) {
    for (let k = 0; k < s.n; k++) {
      const p = shards[shardI++ % shards.length];
      Object.assign(p, { x: s.x, y: s.y, z: s.z, vx: (Math.random() - 0.5) * 5, vy: 1.5 + Math.random() * 4, vz: (Math.random() - 0.5) * 5, t: 0.6 + Math.random() * 0.4 });
      p.m.visible = true;
      p.m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    }
  }
  for (const p of shards) {
    if (!p.m.visible) continue;
    p.t -= dt;
    p.vy -= 16 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    place(p.m, p.x, p.y, p.z);
    p.m.rotation.x += dt * 9;
    if (p.t <= 0) p.m.visible = false;
  }
  // achados saindo do gelo: brilho que sobe e some
  popMeshes.forEach((pm, k) => {
    const p = pops[k];
    pm.g.visible = !!p;
    if (!p) return;
    const u = p.t / 1.6;
    place(pm.g, p.x, p.y + u * 2.5, p.z);
    pm.core.material.color.setHex(p.col);
    pm.g.scale.setScalar(0.6 + Math.sin(Math.min(1, u * 3) * Math.PI * 0.5) * 0.8 * (1 - u * 0.6));
    pm.halo.material.opacity = 0.4 * (1 - u);
    pm.g.rotation.y += dt * 4;
  });
  // blocos de neve despencando (somem ao bater no fundo)
  let n = 0;
  for (let k = falling.length - 1; k >= 0; k--) {
    const f = falling[k];
    f.t += dt;
    f.vy -= 20 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    f.r += dt * 3;
    if (f.y < f.floor) {
      f.y = f.floor;
      f.vx *= 0.3;
      f.vz *= 0.3;
      f.vy = 0;
    }
    if (f.t > f.life) {
      falling.splice(k, 1);
      continue;
    }
    const sc = f.s * Math.min(1, (f.life - f.t) * 4);
    dm.position.set(f.x - origin.x, f.y, f.z - origin.z);
    dm.rotation.set(f.r, f.r * 0.7, 0);
    dm.scale.setScalar(sc);
    dm.updateMatrix();
    lumps.setMatrixAt(n++, dm.matrix);
  }
  lumps.count = n;
  lumps.instanceMatrix.needsUpdate = true;
}
