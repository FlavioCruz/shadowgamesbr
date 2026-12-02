/**
 * Os modelos do jogo, montados com as formas da base 3D comum: a fábrica de palitos (com o funil onde se
 * descarrega a madeira, a esteira e a placa com um palito gigante) e os três veículos que arrancam árvores.
 */
import { t } from '../i18n.js';
import { merge, mesh, B, CY, CO, RB, VM, PH, TX, vcMat } from '../../../shared/three/materials.js';
import { addOutline } from '../../../shared/three/toon.js';

const P2 = Math.PI / 2;
const WOOD = 0xc98a52;
const WOOD_DARK = 0x8a5a32;
const ROOF = 0xb5473a;
const PALITO = 0xf0d9a8;
const TRACTOR_GREEN = PH(0x3f9b56, TX.metal);

/** Placa com letras desenhadas num canvas. */
function signPlate(text, width, height, color = '#2a1a10', background = '#f4e3c0') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.font = `bold ${Math.round(canvas.height * 0.62)}px Fredoka, Nunito, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4, canvas.width * 0.92); // palavra comprida (outro idioma) encolhe
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }));
}

/** Um palito deitado (ao longo de x), centrado em (x, y, z): cilindro fino com as duas pontas afiadas. */
const toothpick = (length, radius, x = 0, y = 0, z = 0) => [
  [CY(radius, radius, length * 0.8, 8), PALITO, x, y, z, 0, 0, P2],
  [CO(radius, length * 0.1, 8), PALITO, x + length * 0.45, y, z, 0, 0, -P2],
  [CO(radius, length * 0.1, 8), PALITO, x - length * 0.45, y, z, 0, 0, P2]
];

/* ---------- fábrica (frente para +z, funil do lado de +z) ---------- */
export function buildFactory() {
  const group = new THREE.Group(),
    body = new THREE.Mesh(
      merge([
        [RB(14, 6, 10, 0.2), WOOD, 0, 3, 0],
        [B(14.2, 0.4, 10.2), WOOD_DARK, 0, 0.2, 0],
        ...[-5, -1.7, 1.7, 5].map(x => [B(0.35, 6, 0.3), WOOD_DARK, x, 3, 5.05]),
        [B(14.8, 0.35, 6.2), ROOF, 0, 7.3, -2.6, 0.55],
        [B(14.8, 0.35, 6.2), ROOF, 0, 7.3, 2.6, -0.55],
        [B(2.6, 3.4, 0.12), 0x5a3b22, -3.4, 1.7, 5.06],
        [B(1.6, 1.2, 0.12), 0x2c3e5a, 3.4, 3.6, 5.06],
        [B(1.6, 1.2, 0.12), 0x2c3e5a, 3.4, 3.6, -5.06],
        [CY(0.55, 0.65, 5, 12), 0x8d97a8, -5, 9, -2],
        [CY(0.7, 0.7, 0.4, 12), 0x5f6b80, -5, 11.6, -2],
        // funil de madeira na frente, sobre pernas, e a esteira que leva para dentro
        [CO(2.2, 2.2, 12, 1), 0xe5483d, 4.2, 4.2, 7.4, Math.PI],
        [CY(2.25, 2.25, 0.3, 12), 0xffd166, 4.2, 5.35, 7.4],
        ...[[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].map(([dx, dz]) => [B(0.2, 3.2, 0.2), 0x5f6b80, 4.2 + dx, 1.6, 7.4 + dz]),
        [B(1.2, 0.25, 3.4), 0x2a2d33, 4.2, 2.4, 5.6, -0.3],
        // pilhas de toras dos lados
        ...[0, 1, 2].flatMap(row => [0, 1, 2 - row].map(i => [CY(0.42, 0.42, 4, 10), WOOD_DARK, -9.5 + i * 0.86 + row * 0.43, 0.42 + row * 0.74, 2, P2, 0, 0])),
        ...[0, 1].flatMap(row => [0, 1 - row].map(i => [CY(0.42, 0.42, 4, 10), WOOD_DARK, 9.5 + i * 0.86 + row * 0.43, 0.42 + row * 0.74, -1.5, P2, 0, 0]))
      ]),
      vcMat
    );
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  // placa com um palito gigante e o nome
  const sign = new THREE.Mesh(merge([[B(8, 1.8, 0.25), 0x5a3b22, 0, 0, 0], ...toothpick(7.2, 0.18, 0, 1.35, 0.3)]), vcMat);
  sign.position.set(0, 7.9, 5.4);
  group.add(sign);
  const plate = signPlate(t('PALITOS'), 7.4, 1.4);
  plate.position.set(0, 7.9, 5.54);
  group.add(plate);
  addOutline(group, 0.3);
  return group;
}

/* ---------- veículos (frente para -z; o grupo `load` mostra as toras carregadas) ---------- */
function wheel(radius, width, x, y, z) {
  const w = new THREE.Group();
  w.position.set(x, y, z);
  const tire = mesh(CY(radius, radius, width, 18), VM.tire, 0, 0, 0);
  tire.rotation.z = P2;
  const hub = mesh(CY(radius * 0.5, radius * 0.5, width + 0.04, 12), VM.yel, 0, 0, 0);
  hub.rotation.z = P2;
  w.add(tire, hub);
  return w;
}
/** Pilha de toras na caçamba (aparece conforme a carga). */
function logPile(width, length, x, y, z) {
  const pile = new THREE.Group();
  pile.position.set(x, y, z);
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3 - row; i++) {
      const log = mesh(CY(0.28, 0.28, length, 10), VM.wood, -width / 3 + (i + row * 0.5) * (width / 3), 0.28 + row * 0.5, 0);
      log.rotation.x = P2;
      pile.add(log);
    }
  return pile;
}
function cabin(x, y, z, w, h, d, paint) {
  return [mesh(RB(w, h, d, 0.12), paint, x, y, z), mesh(B(w * 0.92, h * 0.55, d * 1.02), VM.glass, x, y + h * 0.12, z)];
}

/** Sombra, contorno e as peças que se mexem: rodas, braço (garra/guincho), toras e o disco que gira. */
function finish(group, { wheels, arm, load, spinner = null }) {
  group.traverse(o => o.isMesh && (o.castShadow = true));
  addOutline(group, 0.12);
  group.userData = { wheels, arm, load, spinner };
  return group;
}

const BUILDERS = {
  /** Trator verde com rodas traseiras grandes, o guincho com cabo e gancho na frente e as toras atrás. */
  trator() {
    const g = new THREE.Group();
    g.add(mesh(RB(2, 1.2, 3.4, 0.2), TRACTOR_GREEN, 0, 1.3, 0), mesh(RB(1.4, 0.9, 1.6, 0.15), TRACTOR_GREEN, 0, 1.4, -1.9));
    g.add(...cabin(0, 2.6, 0.6, 1.6, 1.5, 1.6, TRACTOR_GREEN));
    g.add(mesh(CY(0.08, 0.1, 1.2, 8), VM.dark, 0.5, 2.6, -1.8));
    const wheels = [wheel(0.85, 0.6, -1.15, 0.85, 0.9), wheel(0.85, 0.6, 1.15, 0.85, 0.9), wheel(0.5, 0.4, -0.95, 0.5, -1.9), wheel(0.5, 0.4, 0.95, 0.5, -1.9)];
    g.add(...wheels);
    const arm = new THREE.Group();
    arm.position.set(0, 1.6, -2.9);
    arm.add(mesh(B(1.6, 0.25, 0.25), VM.yel, 0, 0.9, 0), mesh(B(0.2, 1.8, 0.2), VM.yel, -0.7, 0, 0), mesh(B(0.2, 1.8, 0.2), VM.yel, 0.7, 0, 0), mesh(CY(0.03, 0.03, 1.4, 6), VM.dark, 0, 0.2, 0.3), mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 12, Math.PI * 1.4), VM.steel, 0, -0.5, 0.3));
    g.add(arm);
    const load = logPile(1.6, 2.6, 0, 1.9, 0.9);
    load.position.z = 2.6;
    g.add(load);
    return finish(g, { wheels, arm, load });
  },
  /** Arrancadora amarela de seis rodas, com a grua e a garra na frente. */
  arrancadora() {
    const g = new THREE.Group();
    g.add(mesh(RB(2.4, 1.1, 5.4, 0.2), VM.yel, 0, 1.4, 0.4), mesh(B(2.5, 0.3, 5.5), VM.dark, 0, 0.85, 0.4));
    g.add(...cabin(0, 2.6, -1.4, 1.8, 1.6, 1.6, VM.yel));
    const wheels = [-1.9, 0.4, 2.4].flatMap(z => [wheel(0.65, 0.5, -1.3, 0.65, z), wheel(0.65, 0.5, 1.3, 0.65, z)]);
    g.add(...wheels);
    const arm = new THREE.Group();
    arm.position.set(0.6, 2.2, -2.2);
    arm.add(mesh(B(0.3, 0.3, 2.8), VM.orange, 0, 0.4, -1.3), mesh(RB(0.8, 0.9, 0.6, 0.1), VM.dark, 0, 0, -2.8), mesh(B(0.12, 0.6, 0.12), VM.steel, -0.3, -0.5, -2.8), mesh(B(0.12, 0.6, 0.12), VM.steel, 0.3, -0.5, -2.8));
    g.add(arm);
    const load = logPile(2, 3.4, 0, 1.95, 1.5);
    g.add(load);
    return finish(g, { wheels, arm, load });
  },
  /** Cortadeira de esteiras laranja com o disco gigante que pega várias árvores. */
  cortadeira() {
    const g = new THREE.Group();
    for (const x of [-1.5, 1.5]) g.add(mesh(RB(0.8, 0.9, 4.6, 0.3), VM.tread, x, 0.45, 0.3));
    g.add(mesh(RB(2.6, 1.3, 3.8, 0.2), VM.orange, 0, 1.6, 0.6));
    g.add(...cabin(-0.5, 3, -0.4, 1.4, 1.5, 1.6, VM.orange));
    const arm = new THREE.Group();
    arm.position.set(0, 1.5, -2.2);
    const disc = mesh(CY(1.6, 1.6, 0.25, 24), VM.steel, 0, -0.6, -1.4);
    arm.add(mesh(B(0.5, 0.5, 2.2), VM.orange, 0, 0, -0.6), disc, mesh(RB(2.6, 1.4, 0.4, 0.1), VM.dark, 0, 0.4, -1.6));
    g.add(arm);
    const load = logPile(2.2, 3, 0, 2.3, 1.2);
    g.add(load);
    return finish(g, { wheels: [], arm, load, spinner: disc });
  }
};

export const buildVehicle = id => BUILDERS[id]();
