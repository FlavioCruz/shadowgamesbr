/** Céu: gradiente, sol, lua, estrelas, aurora, nuvens e o ciclo de dia e noite. */
import { clamp, lerp, smoothstep } from '../core/math.js';
import { DAY_LENGTH } from '../config/constants.js';
import { VEHICLES } from '../config/catalog.js';
import { state } from '../game/state.js';
import { weather } from '../game/weather.js';
import { scene, camera, fog, hemi, sun, lamp, vmHemi } from './renderer.js';
import { SP, glowMats } from './materials.js';
import { place } from './origin.js';
import { snowUniforms } from './terrainMesh.js';
import { updateBackdrop } from './backdrop.js';

const skyG = new THREE.SphereGeometry(120000, 32, 16),
  skyC = new Float32Array(skyG.attributes.position.count * 3);
skyG.setAttribute('color', new THREE.BufferAttribute(skyC, 3));
const sky = new THREE.Mesh(
  skyG,
  new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })
);
sky.renderOrder = -2;
scene.add(sky);
const sunDisc = new THREE.Mesh(
    SP(2600, 16, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff3d6, fog: false })
  ),
  moonDisc = new THREE.Mesh(SP(1900, 16, 10), new THREE.MeshBasicMaterial({ color: 0xe6eeff, fog: false }));
sunDisc.renderOrder = moonDisc.renderOrder = -1;
scene.add(sunDisc, moonDisc);
const starG = new THREE.BufferGeometry(),
  starA = new Float32Array(1600 * 3);
for (let i = 0; i < 1600; i++) {
  const u = Math.random() * Math.PI * 2,
    v = Math.acos(Math.random() * 0.95);
  starA[i * 3] = Math.sin(v) * Math.cos(u) * 100000;
  starA[i * 3 + 1] = Math.cos(v) * 100000;
  starA[i * 3 + 2] = Math.sin(v) * Math.sin(u) * 100000;
}
starG.setAttribute('position', new THREE.BufferAttribute(starA, 3));
const stars = new THREE.Points(
  starG,
  new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false
  })
);
stars.frustumCulled = false;
scene.add(stars);
const auroraMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false
});
const auroras = [0, 1, 2].map(i => {
  const g = new THREE.BufferGeometry(),
    p = new Float32Array(65 * 2 * 3),
    c = new Float32Array(65 * 2 * 3),
    idx = [];
  for (let k = 0; k < 64; k++) {
    const a = k * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  for (let k = 0; k <= 64; k++) {
    c.set([0.15, 0.95, 0.45], k * 6);
    c.set([0.55, 0.15, 0.85], k * 6 + 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, auroraMat);
  m.frustumCulled = false;
  m.renderOrder = -1;
  scene.add(m);
  return { g, p, i, m };
});
export const sunDir = new THREE.Vector3(),
  cA = new THREE.Color(),
  cB = new THREE.Color(),
  cH = new THREE.Color(),
  cZ = new THREE.Color();
export const K = {
  nz: new THREE.Color(0x070d22),
  nh: new THREE.Color(0x1a2848),
  tz: new THREE.Color(0x2c4a86),
  th: new THREE.Color(0xf2a07a),
  dz: new THREE.Color(0x2a7fe6),
  dh: new THREE.Color(0xc9e5fb),
  warm: new THREE.Color(0xffb27a)
};
/** Luz do dia (dayF: 0 noite, 1 dia pleno) e escuridão (night), usadas por vários sistemas. */
export const env = { night: 0, dayF: 1 };
const cHaze = new THREE.Color();
let skyT = 9;
/** Avança o relógio e atualiza sol, céu, neblina, luzes, estrelas e aurora. */
export function updateDayCycle(dt) {
  state.day = (state.day + dt / DAY_LENGTH) % 1;
  const ph = state.day,
    el = Math.sin((ph - 0.25) * Math.PI * 2),
    az = ph * Math.PI * 2,
    ea = el * 0.85;
  sunDir.set(Math.cos(az) * Math.cos(ea), Math.sin(ea), Math.sin(az) * Math.cos(ea));
  env.dayF = smoothstep(-0.06, 0.28, el);
  env.night = 1 - smoothstep(-0.25, 0.02, el);
  const tw = clamp(1 - Math.abs(el + 0.03) / 0.28);
  cZ.copy(K.nz)
    .lerp(K.dz, env.dayF)
    .lerp(K.tz, tw * 0.5);
  cH.copy(K.nh)
    .lerp(K.dh, env.dayF)
    .lerp(K.th, tw * 0.75);
  fog.color.copy(cH);
  if (weather.k > 0.001) {
    // nevasca: o ar vira um véu cinza-azulado com a luz do momento (claro de dia, escuro à noite)
    cHaze.setRGB(0.8, 0.84, 0.9).multiplyScalar(0.2 + 0.8 * env.dayF);
    fog.color.lerp(cHaze, 0.6 * weather.k);
  }
  scene.background.copy(fog.color);
  if ((skyT += dt) > 0.25) {
    skyT = 0;
    const p = skyG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 120000,
        y = p.getY(i) / 120000,
        z = p.getZ(i) / 120000;
      cA.copy(cH).lerp(cZ, smoothstep(0, 0.5, y));
      const sd = Math.max(0, x * sunDir.x + y * sunDir.y + z * sunDir.z);
      cA.lerp(K.warm, Math.pow(sd, 6) * (tw * 0.8 + env.dayF * 0.15));
      cA.lerp(fog.color, 0.75 * weather.k); // céu também fica velado na nevasca
      skyC[i * 3] = cA.r;
      skyC[i * 3 + 1] = cA.g;
      skyC[i * 3 + 2] = cA.b;
    }
    skyG.attributes.color.needsUpdate = true;
    glowMats.forEach(m => m.color.copy(m.userData.a).lerp(m.userData.b, env.night));
  }
  if (el > -0.04) {
    sun.color.setRGB(1, lerp(0.62, 0.95, smoothstep(0, 0.4, el)), lerp(0.38, 0.88, smoothstep(0, 0.4, el)));
    sun.intensity = 0.12 + 0.85 * env.dayF;
    sun.userData.d = sunDir;
  } else {
    sun.color.setRGB(0.55, 0.65, 0.92);
    sun.intensity = 0.3 * env.night;
    sun.userData.d = sunDir.clone().negate();
  }
  const solar = state.help[8] > 0 ? 0.25 : 0;
  // luz ambiente puxada para o lilás-azulado (as sombras da neve ficam coloridas, como num desenho)
  hemi.color.setRGB(lerp(0.28, 0.84, env.dayF), lerp(0.34, 0.86, env.dayF), lerp(0.55, 1, env.dayF));
  hemi.groundColor.setRGB(lerp(0.15, 0.6, env.dayF), lerp(0.18, 0.52, env.dayF), lerp(0.3, 0.7, env.dayF));
  hemi.intensity = 0.3 + 0.36 * env.dayF + solar;
  vmHemi.intensity = 0.35 + 0.55 * env.dayF;
  lamp.intensity = env.night * 1.6 * (state.inV ? 1.4 : 1);
  lamp.distance = state.inV ? 80 + VEHICLES[state.cur].r * 4 : 60;
  stars.material.opacity = env.night * 0.9;
  auroraMat.opacity = env.night * 0.55;
  snowUniforms.uSun.value = env.dayF + env.night * 0.35;
  sunDisc.visible = el > -0.1;
  moonDisc.visible = el < 0.15;
  const t = performance.now() / 1000;
  for (const a of auroras) {
    for (let k = 0; k <= 64; k++) {
      const u = k / 64,
        x = (u - 0.5) * 110000,
        z = -60000 - 9000 * Math.sin(u * 3 + t * 0.05 + a.i * 1.7) - a.i * 6000,
        y0 = 8000 + a.i * 1800 + 1800 * Math.sin(u * 7 + t * 0.2 + a.i),
        y1 = y0 + 9000 + 2500 * Math.sin(u * 5 - t * 0.15 + a.i * 2);
      a.p.set([x, y0, z, x, y1, z], k * 6);
    }
    a.g.attributes.position.needsUpdate = true;
  }
}
export const clock = () => {
  const h = state.day * 24;
  return String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
};
/* nuvens fofas (cúmulos de desenho): bolhas de borda bem definida, topo branco e base lilás */
const cloudTex = (() => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d'),
    blobs = [];
  const base = 170;
  for (let i = 0; i < 16; i++) {
    const cx = 90 + Math.random() * 332,
      r = 28 + Math.random() * 46 * (1 - Math.abs(cx - 256) / 300),
      cy = base - r * (0.45 + Math.random() * 0.5);
    blobs.push([cx, cy, r]);
  }
  blobs.push([256, base - 70, 78], [190, base - 40, 55], [330, base - 45, 60]);
  const draw = (fill, dy, k) => {
    x.fillStyle = fill;
    for (const [cx, cy, r] of blobs) {
      x.beginPath();
      x.arc(cx, cy + dy, r * k, 0, 7);
      x.fill();
    }
  };
  x.filter = 'blur(2px)';
  draw('#b9b6e0', 6, 1); // sombra da base (lilás)
  draw('#ffffff', -4, 0.94); // corpo branco
  x.filter = 'blur(6px)';
  x.globalAlpha = 0.6;
  draw('#ffffff', -12, 0.7); // brilho no topo
  x.globalAlpha = 1;
  x.filter = 'none';
  // corta a base reta (nuvens de desenho têm a base plana)
  x.globalCompositeOperation = 'destination-out';
  const g = x.createLinearGradient(0, base + 2, 0, base + 22);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = g;
  x.fillRect(0, base + 2, 512, 60);
  return new THREE.CanvasTexture(c);
})();
const clouds = [];
for (let i = 0; i < 46; i++) {
  const m = new THREE.SpriteMaterial({
    map: cloudTex,
    transparent: true,
    depthWrite: false,
    fog: false,
    opacity: 0.85
  });
  const sp = new THREE.Sprite(m);
  const s = 5000 + Math.random() * 8000;
  sp.scale.set(s, s * 0.5, 1);
  sp.renderOrder = -1;
  scene.add(sp);
  clouds.push({
    sp,
    x: (Math.random() - 0.5) * 80000,
    z: (Math.random() - 0.5) * 80000,
    h: 2600 + Math.random() * 3200,
    v: 0.6 + Math.random() * 0.8
  });
}
const haloTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,245,220,1)');
  g.addColorStop(0.12, 'rgba(255,230,180,.55)');
  g.addColorStop(0.4, 'rgba(255,200,140,.14)');
  g.addColorStop(1, 'rgba(255,190,120,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const halo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: haloTex,
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending
  })
);
halo.scale.set(42000, 42000, 1);
halo.renderOrder = -1;
scene.add(halo);
const cloudCol = new THREE.Color();
/** Mantém o céu centrado na câmera e move as nuvens. camW = posição da câmera no mundo. */
export function updateSkyObjects(dt, camW) {
  sky.position.copy(camera.position);
  updateBackdrop(env.dayF, env.night);
  stars.position.copy(camera.position);
  auroras.forEach(a => a.m.position.copy(camera.position));
  sunDisc.position.copy(camera.position).addScaledVector(sunDir, 90000);
  moonDisc.position.copy(camera.position).addScaledVector(sunDir, -90000);
  const ld = sun.userData.d || sunDir;
  sun.position.set(
    camera.position.x + ld.x * 200,
    camera.position.y + ld.y * 200,
    camera.position.z + ld.z * 200
  );
  sun.target.position.copy(camera.position);
  {
    const el = sunDir.y,
      tw = clamp(1 - Math.abs(el + 0.03) / 0.3);
    cloudCol
      .setRGB(1, 1, 1)
      .lerp(K.warm, tw * 0.75)
      .lerp(K.nh, env.night * 0.85);
    for (const c of clouds) {
      c.x += c.v * dt * 12;
      if (c.x - camW.x > 40000) c.x -= 80000;
      else if (c.x - camW.x < -40000) c.x += 80000;
      if (c.z - camW.z > 40000) c.z -= 80000;
      else if (c.z - camW.z < -40000) c.z += 80000;
      place(c.sp, c.x, camera.position.y + c.h, c.z);
      c.sp.material.color.copy(cloudCol);
      // nuvem quase em cima da cabeça some (o sprite viraria um lençol cobrindo o alto da tela)
      const up = c.h / Math.hypot(c.h, c.x - camW.x, c.z - camW.z);
      c.sp.material.opacity = (weather.blizzard > 0 ? 0.95 : 0.92) * (1 - env.night * 0.55) * (1 - smoothstep(0.42, 0.7, up));
      c.sp.visible = up < 0.7;
    }
    halo.position.copy(sunDisc.position);
    halo.visible = sunDisc.visible;
    halo.material.opacity = clamp(el * 4 + 0.25) * (1 - env.night);
    halo.material.color.setRGB(1, lerp(0.75, 1, clamp(el * 2)), lerp(0.55, 0.95, clamp(el * 2)));
  }
}
