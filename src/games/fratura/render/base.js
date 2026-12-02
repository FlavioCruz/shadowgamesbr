/**
 * O posto de mineração: o domo onde se mora, a refinaria (onde a mochila é descarregada), a bancada com a
 * tela de holograma, a antena com a luz piscando, postes de luz e a plataforma. Com o Núcleo de fusão
 * feito, uma esfera brilhante acende em cima do domo.
 */
import { merge, B, CY, CO, SP, RB, vcMat } from '../../../shared/three/materials.js';
import { addOutline } from '../../../shared/three/toon.js';
import { BASE } from '../config.js';
import { scene } from './scene.js';

const HULL = 0xd8dde6;
const DARK = 0x3a3f4c;
const ORANGE = 0xf08a24;
const P2 = Math.PI / 2;

const DOME = BASE.dome,
  REFINERY = BASE.refinery;

let blink = null,
  core = null,
  holo = null;

/** A tela do holograma: grade, o desenho de uma cabeça de laser e umas linhas de texto. */
function holoTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(95,242,255,0.35)';
  x.fillRect(0, 0, 256, 160);
  x.strokeStyle = 'rgba(200,250,255,0.5)';
  x.lineWidth = 1;
  for (let i = 0; i <= 256; i += 16) x.strokeRect(i, 0, 0, 160);
  for (let j = 0; j <= 160; j += 16) x.strokeRect(0, j, 256, 0);
  x.strokeStyle = '#e8fdff';
  x.lineWidth = 3;
  x.strokeRect(40, 56, 110, 40);
  x.strokeRect(150, 66, 50, 20);
  x.beginPath();
  x.arc(70, 76, 12, 0, Math.PI * 2);
  x.stroke();
  x.fillStyle = '#e8fdff';
  for (let k = 0; k < 4; k++) x.fillRect(150, 112 + k * 10, 40 + ((k * 37) % 60), 4);
  return new THREE.CanvasTexture(c);
}

export function buildBase() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    merge([
      // plataforma
      [CY(9.5, 9.8, 0.12, 40), 0x666a74, 0, 0.04, 0],
      [new THREE.RingGeometry(8.8, 9.2, 48), 0xf0c040, 0, 0.105, 0, -P2, 0, 0],
      // domo com faixa e porta
      [new THREE.SphereGeometry(DOME.radius, 28, 14, 0, Math.PI * 2, 0, P2), HULL, DOME.x, 0.25, DOME.z],
      [CY(DOME.radius + 0.05, DOME.radius + 0.05, 0.5, 28), ORANGE, DOME.x, 0.5, DOME.z],
      [RB(1.8, 2.4, 1.6, 0.2), HULL, DOME.x, 1.45, DOME.z + DOME.radius - 0.2],
      [B(1.2, 1.9, 0.1), DARK, DOME.x, 1.2, DOME.z + DOME.radius + 0.62],
      // janelas redondas
      ...[-0.9, 0.9].map(a => [CY(0.5, 0.5, 0.1, 16), 0x2b3550, DOME.x + Math.sin(a) * DOME.radius * 0.86, 2.2, DOME.z + Math.cos(a) * DOME.radius * 0.86, P2, a, 0]),
      // refinaria: tanque, funil e canos
      [CY(1.3, 1.3, 3, 18), 0xa8b0bc, REFINERY.x, 1.75, REFINERY.z],
      [CY(1.35, 1.35, 0.25, 18), ORANGE, REFINERY.x, 2.6, REFINERY.z],
      [CO(1.1, 1, 18), 0x7a808c, REFINERY.x, 3.75, REFINERY.z, Math.PI, 0, 0],
      [CY(0.18, 0.18, 3.2, 10), DARK, REFINERY.x + 1.6, 1.4, REFINERY.z - 1, 0, 0, 0],
      [CY(0.18, 0.18, 2.2, 10), DARK, REFINERY.x + 0.8, 2.9, REFINERY.z - 1, 0, 0, P2],
      // bancada: mesa, pernas, uma morsa e a base do holograma
      [RB(2.6, 0.18, 1.2, 0.05), 0x6b4a2f, BASE.bench.x, 1.0, BASE.bench.z],
      ...[[-1.1, -0.45], [1.1, -0.45], [-1.1, 0.45], [1.1, 0.45]].map(([dx, dz]) => [B(0.12, 0.95, 0.12), DARK, BASE.bench.x + dx, 0.5, BASE.bench.z + dz]),
      [RB(0.4, 0.3, 0.3, 0.05), 0x5f6b80, BASE.bench.x - 0.8, 1.24, BASE.bench.z],
      [CY(0.25, 0.3, 0.12, 14), DARK, BASE.bench.x + 0.6, 1.15, BASE.bench.z - 0.2],
      // antena
      [CY(0.1, 0.14, 7, 8), DARK, 6.5, 3.5, -5.5],
      [SP(0.9, 14, 8), HULL, 6.5, 7.2, -5.5, 0, 0, 0, 1, 0.35, 1],
      // postes de luz
      ...[[-7, 6], [7, 7], [-7.5, -6]].flatMap(([x, z]) => [
        [CY(0.08, 0.1, 4, 8), DARK, x, 2, z],
        [RB(0.5, 0.25, 0.35, 0.05), DARK, x, 4.05, z]
      ])
    ]),
    vcMat
  );
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  addOutline(body, 0.2);

  // luzes que brilham sozinhas (a da antena pisca)
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff2c8 });
  for (const [x, z] of [[-7, 6], [7, 7], [-7.5, -6]]) {
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.25), lamp);
    bulb.position.set(x, 3.9, z);
    group.add(bulb);
  }
  blink = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
  blink.position.set(6.5, 7.75, -5.5);
  holo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8), new THREE.MeshBasicMaterial({ map: holoTexture(), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  holo.position.set(BASE.bench.x + 0.6, 1.75, BASE.bench.z - 0.2);
  core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 12), new THREE.MeshBasicMaterial({ color: 0x9ff8ff }));
  core.position.set(DOME.x, 5.5, DOME.z);
  core.visible = false;
  group.add(blink, holo, core);
  scene.add(group);
  return group;
}

/** Todo quadro: a luz da antena pisca, o holograma ondula, o núcleo pulsa (se feito). */
export function animateBase(time, { coreOn }) {
  if (!blink) return;
  blink.visible = time % 1.6 < 0.5;
  holo.material.opacity = 0.42 + Math.sin(time * 3) * 0.12;
  holo.rotation.y = Math.sin(time * 0.7) * 0.25;
  core.visible = coreOn;
  if (coreOn) core.scale.setScalar(1 + Math.sin(time * 2.4) * 0.08);
}
