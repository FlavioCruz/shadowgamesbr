/**
 * A ferramenta de mineração na mão (primeira pessoa) e os feixes no mundo: o laser (laranja, mais branco
 * quanto mais potência; vermelho na sobrecarga) e o feixe trator (azul) puxando um fragmento. A cor da
 * faixa do cano mostra a cabeça de laser instalada.
 */
import { merge, B, CY, RB, SP, vcMat } from '../../../shared/three/materials.js';
import { addOutline } from '../../../shared/three/toon.js';
import { handsScene, handsCamera, scene, camera } from './scene.js';

const P2 = Math.PI / 2;
const REST = new THREE.Vector3(0.24, -0.25, -0.5);
const SIZE = 0.62;
/* a ponta do cano no espaço da câmera do mundo (a da mão tem outro ângulo de visão: mesma posição na tela) */
const MUZZLE = new THREE.Vector3(0.38, -0.39, -1);
/* a cor da faixa do cano: a cabeça de laser instalada */
const HEAD_COLOR = { base: 0x5f6b80, faisca2: 0x3d8bff, faisca3: 0xa05fff, lanca: 0xffc83a };

const tool = new THREE.Group();
const body = new THREE.Mesh(
  merge([
    [RB(0.12, 0.13, 0.36, 0.03), 0xe0e4ea, 0, 0, 0],
    [RB(0.13, 0.05, 0.3, 0.02), 0xf08a24, 0, 0.085, 0.01],
    [CY(0.045, 0.055, 0.26, 12), 0x3a3f4c, 0, 0.01, -0.29, P2, 0, 0],
    [RB(0.07, 0.17, 0.08, 0.02), 0x2a2d33, 0, -0.13, 0.08, 0.25, 0, 0],
    [B(0.08, 0.05, 0.004), 0x1a2030, 0.0, 0.07, 0.15],
    [SP(0.06, 10, 8), 0x9a6a3e, 0.01, -0.17, 0.12, 0, 0, 0, 1.2, 1, 1.3] // a luva segurando
  ]),
  vcMat
);
const band = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.05, 12), new THREE.MeshLambertMaterial({ color: HEAD_COLOR.base }));
band.rotation.x = P2;
band.position.set(0, 0.01, -0.22);
const lens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 14), new THREE.MeshBasicMaterial({ color: 0x552200 }));
lens.position.set(0, 0.01, -0.421);
lens.rotation.y = Math.PI;
const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.04), new THREE.MeshBasicMaterial({ color: 0x5ff2ff }));
screen.position.set(0, 0.07, 0.153);
tool.add(body, band, lens, screen);
addOutline(body, 0.01);
tool.position.copy(REST);
tool.scale.setScalar(SIZE);
handsScene.add(tool);

/** Troca a cor da faixa do cano conforme a melhor cabeça de laser feita. */
export function setLaserHead(crafted) {
  const head = ['lanca', 'faisca3', 'faisca2'].find(id => crafted.includes(id)) || 'base';
  band.material.color.setHex(HEAD_COLOR[head]);
}

/* ---------- feixes no mundo ---------- */
function beam(color, radius, opacity) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 10, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  mesh.geometry.translate(0, 0.5, 0);
  mesh.geometry.rotateX(P2); // ao longo de +z: lookAt aponta
  mesh.userData.radius = radius;
  mesh.visible = false;
  mesh.renderOrder = 5;
  scene.add(mesh);
  return mesh;
}
const laser = { core: beam(0xfff6e0, 0.012, 0.95), glow: beam(0xff7a2a, 0.05, 0.45) };
const tractor = { core: beam(0xc8f4ff, 0.01, 0.8), glow: beam(0x3da8ff, 0.07, 0.3) };
const muzzle = new THREE.Vector3(),
  target = new THREE.Vector3();

/** Tela estreita (celular em pé): a mão chega mais para o meio. */
const spread = () => Math.min(1, Math.max(0.45, handsCamera.aspect / 1.4));
function aimBeam(pair, to, flicker) {
  muzzle.set(MUZZLE.x * spread(), MUZZLE.y, MUZZLE.z).applyMatrix4(camera.matrixWorld);
  target.set(to.x, to.y, to.z); // (to pode ser um objeto comum: lookAt só aceita Vector3)
  const length = muzzle.distanceTo(target);
  for (const mesh of [pair.core, pair.glow]) {
    mesh.visible = true;
    mesh.position.copy(muzzle);
    mesh.lookAt(target);
    const r = mesh.userData.radius * (1 + flicker * (Math.random() - 0.5));
    mesh.scale.set(r, r, length);
  }
}
const ORANGE = new THREE.Color(0xff7a2a),
  WHITE = new THREE.Color(0xfff2c8),
  RED = new THREE.Color(0xff2a2a);
/** O laser até `to` (ou desligado com null); power de 0 a 1; over = sobrecarga. */
export function showLaser(to, power, over) {
  laser.core.visible = laser.glow.visible = !!to;
  if (!to) return;
  laser.glow.material.color.copy(over ? RED : ORANGE).lerp(WHITE, over ? 0 : power * 0.5);
  laser.glow.userData.radius = 0.035 + power * 0.05;
  aimBeam(laser, to, 0.6);
}
/** O feixe trator até `to` (ou desligado). */
export function showTractor(to) {
  tractor.core.visible = tractor.glow.visible = !!to;
  if (to) aimBeam(tractor, to, 0.3);
}

/* ---------- animação da mão ---------- */
const anim = { firing: 0, kick: 0, walk: 0 };
/** Todo quadro: balanço ao andar, tremor atirando, coice quando a rocha quebra (kick). */
export function animateTool(dt, { firing, pulling, walking, power, zone, visible }) {
  tool.visible = visible;
  anim.firing += ((firing ? 1 : 0) - anim.firing) * Math.min(1, dt * 12);
  anim.kick = Math.max(0, anim.kick - dt * 4);
  anim.walk += walking * dt * 8;
  const bob = Math.sin(anim.walk) * 0.014 * walking,
    shake = anim.firing * (0.002 + power * 0.004);
  tool.position.set(REST.x + (Math.random() - 0.5) * shake, REST.y + bob + (Math.random() - 0.5) * shake - (pulling ? 0.02 : 0), REST.z + anim.kick * 0.08 + anim.firing * 0.03);
  tool.rotation.set(anim.kick * 0.35, 0, 0);
  tool.position.x *= spread();
  lens.material.color.setHex(firing ? (zone === 'over' ? 0xff3030 : 0xffd9a0) : pulling ? 0x7fd8ff : 0x552200);
  screen.material.color.setHex(zone === 'over' ? 0xff4040 : zone === 'ok' ? 0x7fd18b : 0x5ff2ff);
}
export const kickTool = () => (anim.kick = 1);
