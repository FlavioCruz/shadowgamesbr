/**
 * A hora do dia: o sol nasce a leste (sobre o Douro, para os lados de Gondomar) e põe-se no Atlântico. Daqui
 * saem as cores do céu, da luz e do nevoeiro, e o "night" que acende janelas e candeeiros.
 */
import * as THREE from 'three';
import { shared, skyMaterial, waterMaterial } from './shaders.ts';
import { WATER_LEVEL } from '../data/geo.ts';

interface Key {
  h: number;
  zenith: number;
  horizon: number;
  sun: number;
  sky: number;
  ground: number;
  sunK: number;
}
// cores por hora (interpoladas): madrugada, nascer, manhã, meio-dia, tarde, pôr do sol, noite
const KEYS: Key[] = [
  { h: 0, zenith: 0x050a18, horizon: 0x15203a, sun: 0x334466, sky: 0x1a2640, ground: 0x0c0d12, sunK: 0.0 },
  { h: 5.5, zenith: 0x0d1630, horizon: 0x3a3550, sun: 0x553344, sky: 0x252a44, ground: 0x121218, sunK: 0.0 },
  { h: 7, zenith: 0x3a5f9a, horizon: 0xf0a878, sun: 0xffb27a, sky: 0x6a7896, ground: 0x4a3d34, sunK: 0.7 },
  { h: 9, zenith: 0x4a7cc4, horizon: 0xbdd2e6, sun: 0xfff0dc, sky: 0x8aa0bc, ground: 0x5a5046, sunK: 1.0 },
  { h: 13, zenith: 0x3f78c8, horizon: 0xc2d6ea, sun: 0xfff6e8, sky: 0x92a8c4, ground: 0x5e544a, sunK: 1.05 },
  { h: 17.5, zenith: 0x4772b4, horizon: 0xd8c8b0, sun: 0xffe2b8, sky: 0x8a98b0, ground: 0x5a4c40, sunK: 0.95 },
  { h: 19.6, zenith: 0x2c4170, horizon: 0xf08a50, sun: 0xff8a4a, sky: 0x5a5a78, ground: 0x3a2e2a, sunK: 0.6 },
  { h: 21, zenith: 0x0c1430, horizon: 0x2a2a48, sun: 0x443355, sky: 0x232a44, ground: 0x111116, sunK: 0.0 },
  { h: 24, zenith: 0x050a18, horizon: 0x15203a, sun: 0x334466, sky: 0x1a2640, ground: 0x0c0d12, sunK: 0.0 }
];

const tmpA = new THREE.Color(),
  tmpB = new THREE.Color();
function lerpColor(out: THREE.Color, a: number, b: number, t: number): void {
  out.copy(tmpA.setHex(a)).lerp(tmpB.setHex(b), t);
}

export class Sky {
  readonly sky: THREE.Mesh;
  readonly water: THREE.Mesh;
  hour = 10;
  constructor(scene: THREE.Scene) {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), skyMaterial());
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);
    // o plano de água segue a câmara (passo de 50 m para as ondas não "andarem")
    const geo = new THREE.PlaneGeometry(9000, 9000, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(geo, waterMaterial());
    this.water.position.y = WATER_LEVEL;
    this.water.frustumCulled = false;
    scene.add(this.water);
  }
  /** Atualiza a luz para a hora atual; `x, z` = onde está a câmara. */
  update(seconds: number, x: number, z: number): void {
    shared.time.value = seconds;
    this.water.position.x = Math.round(x / 50) * 50;
    this.water.position.z = Math.round(z / 50) * 50;
    const h = ((this.hour % 24) + 24) % 24;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
    const a = KEYS[i],
      b = KEYS[i + 1];
    const t = (h - a.h) / (b.h - a.h);
    lerpColor(shared.zenith.value, a.zenith, b.zenith, t);
    lerpColor(shared.horizon.value, a.horizon, b.horizon, t);
    lerpColor(shared.skyAmb.value, a.sky, b.sky, t);
    lerpColor(shared.groundAmb.value, a.ground, b.ground, t);
    lerpColor(shared.sunColor.value, a.sun, b.sun, t);
    const k = a.sunK + (b.sunK - a.sunK) * t;
    shared.sunColor.value.multiplyScalar(k * 1.15);
    // o sol: nasce a leste às 6h30, passa a sul, põe-se a oeste às 20h (verão no Porto, mais ou menos)
    const day = (h - 6.5) / 13.5;
    const elev = Math.sin(Math.max(-0.2, Math.min(1.2, day)) * Math.PI) * 1.05;
    const azim = Math.PI * day; // 0 = leste, π/2 = sul, π = oeste
    const dir = shared.sunDir.value;
    if (day > 0 && day < 1) dir.set(Math.cos(azim), Math.max(0.03, Math.sin(elev)), Math.sin(azim) * 0.6 + 0.25).normalize();
    else dir.set(-0.3, 0.6, 0.4).normalize(); // de noite, a "luz" da lua vem de cima
    const nightK = h < 6.5 ? 1 - smooth(5.5, 7, h) : smooth(19.5, 21, h);
    shared.night.value = Math.max(0, Math.min(1, nightK));
    if (shared.night.value > 0.5) shared.sunColor.value.setRGB(0.12, 0.14, 0.2).multiplyScalar(shared.night.value);
    shared.fogColor.value.copy(shared.horizon.value).lerp(shared.zenith.value, 0.15);
  }
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
