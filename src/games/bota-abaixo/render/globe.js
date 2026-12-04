/**
 * O mapa: a Terra girando, com a textura desenhada a partir de world/globe.js. A terra é verde, areia ou
 * gelo conforme a latitude; o que já foi abaixo fica cor de entulho, e a frente da demolição brilha
 * laranja. Um alfinete marca a sua cidade. Cena e câmera próprias, desenhadas no mesmo canvas do jogo.
 */
import * as THREE from 'three';
import { buildMap, HOME } from '../world/globe.js';
import { makeRng } from '../../../shared/voxel/noise.js';

const W = 1024,
  H = 512;
const D2R = Math.PI / 180;
/** Posição na esfera (raio 1) de [lon, lat] — a mesma conta dos UVs da SphereGeometry. */
export const spherePos = (lon, lat, r = 1) => new THREE.Vector3(Math.cos(lat * D2R) * Math.cos(lon * D2R) * r, Math.sin(lat * D2R) * r, -Math.cos(lat * D2R) * Math.sin(lon * D2R) * r);

export function createGlobe() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 3.6);
  scene.add(new THREE.AmbientLight(0xffffff, 0.45));
  const sun = new THREE.DirectionalLight(0xffffff, 0.85);
  sun.position.set(-3, 2, 4);
  scene.add(sun);
  // estrelas
  {
    const rng = makeRng(11);
    const pos = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      const u = rng() * 2 - 1,
        a = rng() * Math.PI * 2,
        r = 30 + rng() * 20;
      pos[i * 3] = Math.sqrt(1 - u * u) * Math.cos(a) * r;
      pos[i * 3 + 1] = u * r;
      pos[i * 3 + 2] = Math.sqrt(1 - u * u) * Math.sin(a) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, sizeAttenuation: true })));
  }
  const group = new THREE.Group();
  group.rotation.order = 'XYZ';
  scene.add(group);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshPhongMaterial({ map: tex, shininess: 12, specular: 0x222833 }));
  group.add(earth);
  // atmosfera: um brilho azul na borda
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(1.06, 64, 32),
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 vN;void main(){float k=pow(max(0.,0.72+vN.z),3.0);gl_FragColor=vec4(0.35,0.6,1.0,1.0)*k;}'
    })
  );
  scene.add(atmo);
  // o alfinete da sua cidade
  const pin = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff4a2a }));
  head.position.y = 0.07;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.07, 6), new THREE.MeshBasicMaterial({ color: 0xeeeeee }));
  stick.position.y = 0.035;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.028, 32), new THREE.MeshBasicMaterial({ color: 0xffa03a, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  pin.add(head, stick, ring);
  const p0 = spherePos(HOME[0], HOME[1]);
  pin.position.copy(p0);
  pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p0.clone().normalize());
  group.add(pin);

  let map = null,
    base = null,
    lastP = -1;
  const view = { yaw: 0, tilt: 0, zoom: 3.6, dragging: false, auto: true };
  /** Prepara o mapa (pesado: ~0,4 s) e as cores de base da terra. */
  function prepare() {
    if (map) return;
    map = buildMap(W, H);
    base = new Uint8ClampedArray(W * H * 3);
    const rng = makeRng(3);
    for (let i = 0; i < W * H; i++) {
      const x = i % W,
        y = Math.floor(i / W);
      const lon = map.lonOf(x),
        lat = map.latOf(y);
      let c;
      if (!map.region[i]) {
        // mar: mais escuro longe da costa (só um degradê pela latitude)
        const k = 0.85 + 0.15 * Math.cos(lat * D2R);
        c = [22 * k, 66 * k, 128 * k];
      } else if (Math.abs(lat) > 62) c = [232, 236, 242];
      else {
        const desert = (lat > 14 && lat < 32 && lon > -17 && lon < 58) || (lat < -18 && lat > -32 && lon > 118 && lon < 142) || (lat > 36 && lat < 48 && lon > 55 && lon < 110);
        c = desert ? [214, 186, 120] : Math.abs(lat) > 50 ? [92, 124, 78] : [70, 136, 62];
      }
      const n = 0.92 + rng() * 0.12;
      base[i * 3] = c[0] * n;
      base[i * 3 + 1] = c[1] * n;
      base[i * 3 + 2] = c[2] * n;
    }
  }
  /** Repinta com o momento P (etapa + fração): o que tem momento menor que P já foi abaixo. */
  function paint(P) {
    prepare();
    if (Math.abs(P - lastP) < 0.0004) return;
    lastP = P;
    const d = img.data,
      o = map.order;
    for (let i = 0; i < W * H; i++) {
      const j = i * 4;
      let r = base[i * 3],
        g = base[i * 3 + 1],
        b = base[i * 3 + 2];
      const w = o[i];
      if (w < P) {
        // entulho: cinza-marrom manchado
        const n = base[i * 3 + 1] / 136;
        r = 118 * n;
        g = 108 * n;
        b = 100 * n;
        if (P - w < 0.025) {
          r = 255;
          g = 150;
          b = 60;
        }
      }
      d[j] = r;
      d[j + 1] = g;
      d[j + 2] = b;
      d[j + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    tex.needsUpdate = true;
  }
  /** Gira a Terra para mostrar [lon, lat] de frente. */
  function lookAt(lon, lat) {
    view.yaw = -lon * D2R - Math.PI / 2;
    view.tilt = lat * D2R;
  }
  lookAt(HOME[0], HOME[1]);
  function render(renderer, dt, time, w, h) {
    if (view.auto && !view.dragging) view.yaw -= dt * 0.04;
    group.rotation.set(view.tilt, view.yaw, 0);
    camera.position.z = view.zoom;
    camera.aspect = w / h;
    // tela em pé: afasta para a Terra caber
    camera.position.z = view.zoom * Math.max(1, 0.75 / Math.max(0.3, camera.aspect));
    camera.updateProjectionMatrix();
    const s = 1 + 0.4 * Math.sin(time * 4);
    ring.scale.set(s, s, s);
    ring.material.opacity = 0.9 - 0.4 * Math.sin(time * 4);
    renderer.render(scene, camera);
  }
  return { scene, camera, view, prepare, paint, lookAt, render, pin, ready: () => !!map };
}
