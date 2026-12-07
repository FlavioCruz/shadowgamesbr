/**
 * A hora do dia, com o sol no sítio certo para o Porto (41,15° N, 8,61° O, fim de primavera, hora de verão):
 * nasce a nordeste por volta das 6h15 e põe-se a noroeste perto das 21h. Daqui saem a luz do sol (filtrada
 * pela atmosfera), o céu físico com nuvens, o ambiente em cubo (reflexos e luz do céu, refeito de vez em
 * quando) e o "night" que acende janelas e candeeiros.
 */
import * as THREE from 'three';
import { shared, skyMaterial, waterMaterial, SKY } from './shaders.ts';
import { WATER_LEVEL } from '../data/geo.ts';

let LAT = (41.15 * Math.PI) / 180;
let LON = -8.61;
let DAY = 150; // fim de maio
let UTC = 1; // hora de verão

/** O sol da cidade (graus, fuso com a hora de verão, dia do ano). */
export function setSunPlace(lat: number, lon: number, utc: number, day: number): void {
  LAT = (lat * Math.PI) / 180;
  LON = lon;
  UTC = utc;
  DAY = day;
}
const SUN_POWER = 20;

// a mesma atmosfera do shader, para a luz do sol que chega ao chão
const BR = [5.8e-6, 13.5e-6, 33.1e-6],
  BM = 21e-6 * 1.1;
function transmittance(elev: number, out: THREE.Vector3): THREE.Vector3 {
  const RE = 6360e3,
    RA = 6420e3;
  const dy = Math.sin(elev),
    dx = Math.cos(elev);
  const oy = RE + 80;
  // distância até ao topo da atmosfera
  const b = oy * dy,
    c = oy * oy - RA * RA;
  const t = -b + Math.sqrt(b * b - c);
  let odR = 0,
    odM = 0;
  const N = 24,
    seg = t / N;
  for (let i = 0; i < N; i++) {
    const s = seg * (i + 0.5);
    const px = dx * s,
      py = oy + dy * s;
    const h = Math.hypot(px, py) - RE;
    if (h < 0) return out.set(0, 0, 0);
    odR += Math.exp(-h / 7994) * seg;
    odM += Math.exp(-h / 1200) * seg;
  }
  return out.set(Math.exp(-(BR[0] * odR + BM * odM)), Math.exp(-(BR[1] * odR + BM * odM)), Math.exp(-(BR[2] * odR + BM * odM)));
}

/** Direção do sol (x leste, y cima, z sul) para uma hora local. */
export function sunDirection(hour: number, out: THREE.Vector3): THREE.Vector3 {
  const decl = ((23.44 * Math.PI) / 180) * Math.sin((2 * Math.PI * (284 + DAY)) / 365);
  const solar = hour - UTC + LON / 15;
  const H = ((solar - 12) * 15 * Math.PI) / 180;
  const sinAlt = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(H);
  const alt = Math.asin(sinAlt);
  // azimute a partir do norte, no sentido dos ponteiros
  const cosAz = (Math.sin(decl) - Math.sin(alt) * Math.sin(LAT)) / (Math.cos(alt) * Math.cos(LAT));
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
  if (H > 0) az = 2 * Math.PI - az;
  return out.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
}

const ENV = 128;

export class Sky {
  readonly sky: THREE.Mesh;
  readonly water: THREE.Mesh;
  hour = 10;
  cloudCover = 0.58;
  /** O céu encoberto que o ambiente tem (para o refazer quando o tempo muda). */
  private envOvercast = 0;
  private skyMat: THREE.ShaderMaterial;
  private envRT: THREE.WebGLCubeRenderTarget;
  private irrRT: THREE.WebGLCubeRenderTarget;
  private cubeCam: THREE.CubeCamera;
  private envScene = new THREE.Scene();
  private envMat: THREE.ShaderMaterial;
  private irrScene = new THREE.Scene();
  private irrCam: THREE.CubeCamera;
  private envAge = Infinity;
  private lastHour = -1;
  private sun = new THREE.Vector3();
  private trans = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.skyMat = skyMaterial();
    // o céu desenha o sol verdadeiro (a luz das sombras, de noite, é a lua)
    this.skyMat.uniforms.sunDir = { value: this.sun };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.skyMat);
    this.sky.frustumCulled = false;
    // por último: só se pinta o céu onde nada o tapa
    this.sky.renderOrder = 1000;
    scene.add(this.sky);
    // o plano de água segue a câmara (passo de 50 m para as ondas não "andarem")
    const geo = new THREE.PlaneGeometry(9000, 9000, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(geo, waterMaterial({ sea: true }));
    this.water.position.y = WATER_LEVEL;
    this.water.frustumCulled = false;
    scene.add(this.water);

    // o ambiente: o céu num cubo (com mipmaps: o reflexo de superfícies rugosas lê os níveis de baixo)
    const opts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter };
    this.envRT = new THREE.WebGLCubeRenderTarget(ENV, opts);
    this.cubeCam = new THREE.CubeCamera(1, 100, this.envRT);
    this.envMat = this.skyMat.clone();
    this.envMat.uniforms = THREE.UniformsUtils.clone(this.skyMat.uniforms);
    this.envMat.uniforms.sunDir = { value: this.sun };
    this.envMat.uniforms.time = shared.time;
    this.envMat.uniforms.overcast = shared.overcast;
    this.envMat.uniforms.rain = shared.rain;
    // o cubo do ambiente calcula a atmosfera (e não lê o próprio cubo)
    this.envMat.uniforms.visible = { value: 0 };
    this.envMat.uniforms.envSky = { value: null };
    this.envMat.fragmentShader = /* glsl */ `
      ${SKY}
      varying vec3 vDir;
      void main() { gl_FragColor = vec4(skyColor(normalize(vDir), false), 1.0); }`;
    this.envMat.vertexShader = /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
    this.envMat.depthTest = false;
    const envSphere = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.envMat);
    this.envScene.add(envSphere);

    // a luz do céu (irradiância): o ambiente integrado em cada direção, num cubo pequeno
    this.irrRT = new THREE.WebGLCubeRenderTarget(16, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.irrCam = new THREE.CubeCamera(1, 100, this.irrRT);
    const irrMat = new THREE.ShaderMaterial({
      uniforms: { env: { value: this.envRT.texture } },
      side: THREE.BackSide,
      depthTest: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform samplerCube env;
        varying vec3 vDir;
        void main() {
          vec3 n = normalize(vDir);
          vec3 up = abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 t = normalize(cross(up, n)), b = cross(n, t);
          vec3 sum = vec3(0.0);
          float w = 0.0;
          for (int i = 0; i < 12; i++)
            for (int j = 0; j < 6; j++) {
              float phi = float(i) / 12.0 * 6.2831853;
              float th = (float(j) + 0.5) / 6.0 * 1.5707963;
              vec3 d = (cos(phi) * t + sin(phi) * b) * sin(th) + n * cos(th);
              float k = cos(th) * sin(th);
              sum += textureLod(env, d, 3.0).rgb * k;
              w += k;
            }
          gl_FragColor = vec4(sum / w, 1.0);
        }`
    });
    this.irrScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), irrMat));

    shared.envMap.value = this.envRT.texture;
    shared.irrMap.value = this.irrRT.texture;
    shared.envMaxMip.value = Math.log2(ENV);
  }

  /** Refaz já o ambiente (depois de mudar a hora de repente). */
  invalidate(): void {
    this.envAge = Infinity;
  }

  /** Atualiza a luz para a hora atual; `cam` = onde está a câmara. */
  update(renderer: THREE.WebGLRenderer, dt: number, seconds: number, cam: THREE.Vector3): void {
    shared.time.value = seconds;
    this.water.position.x = Math.round(cam.x / 50) * 50;
    this.water.position.z = Math.round(cam.z / 50) * 50;
    this.sky.position.copy(cam);
    const h = ((this.hour % 24) + 24) % 24;
    const sun = sunDirection(h, this.sun);
    const elev = Math.asin(sun.y);
    // a lua (do lado oposto, sempre um pouco acima) quando o sol se vai
    const moonOn = THREE.MathUtils.smoothstep(-elev, 0.02, 0.14);
    const sunPower = SUN_POWER * THREE.MathUtils.smoothstep(elev, -0.12, 0.0);
    const moonPower = 0.6 * moonOn;
    shared.night.value = THREE.MathUtils.smoothstep(-elev, -0.03, 0.12);
    for (const m of [this.skyMat, this.envMat]) {
      m.uniforms.sunPower.value = Math.max(sunPower, 0.0001);
      m.uniforms.moonPower.value = moonPower;
      // com o céu encoberto as nuvens fecham-se
      m.uniforms.cloudCover.value = this.cloudCover + (0.97 - this.cloudCover) * shared.overcast.value;
      m.uniforms.camPos.value.set(cam.x, Math.max(cam.y, 0), cam.z);
    }
    // a luz que projeta sombras: o sol de dia, a lua de noite
    if (elev > -0.02) {
      shared.sunDir.value.copy(sun);
      // as nuvens de um céu encoberto tapam o sol: fica a luz do céu (as sombras quase somem)
      transmittance(Math.max(elev, 0.005), this.trans).multiplyScalar(SUN_POWER * THREE.MathUtils.smoothstep(elev, -0.02, 0.03) * (1 - 0.88 * shared.overcast.value));
      shared.sunRadiance.value.copy(this.trans);
    } else {
      shared.sunDir.value.set(-sun.x, Math.abs(sun.y) + 0.35, -sun.z).normalize();
      shared.sunRadiance.value.set(0.12, 0.15, 0.22).multiplyScalar(moonOn);
    }
    // o cubo do ambiente: a cada 2 s, ou já se a hora saltou
    this.envAge += dt;
    if (this.envAge > 2 || Math.abs(h - this.lastHour) > 0.25 || Math.abs(shared.overcast.value - this.envOvercast) > 0.08) {
      this.envAge = 0;
      this.envOvercast = shared.overcast.value;
      this.lastHour = h;
      this.cubeCam.position.set(0, 0, 0);
      this.cubeCam.update(renderer, this.envScene);
      this.irrCam.update(renderer, this.irrScene);
    }
  }
}
