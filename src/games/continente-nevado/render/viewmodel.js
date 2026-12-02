/**
 * O que aparece na frente da câmera a pé: braços e a ferramenta em uso, cada uma com peças animadas
 * (ventoinhas, roscas, anéis, vapor, neve na lâmina). Dentro do veículo nada aparece aqui: o veículo
 * é visto de fora, em terceira pessoa.
 *
 * Coletar a neve de verdade: com as mãos, o jogador se abaixa, junta a neve em concha, sobe com ela e
 * joga por cima do ombro (no trenó); com a pá, enfia a lâmina, levanta a carga e joga para trás. As
 * ferramentas motorizadas apontam para a neve e a puxam do ponto mirado até o bocal. A neve espirra no
 * mundo no lugar mirado, no ritmo da animação.
 */
import { state, player, view } from '../game/state.js';
import { TOOLS } from '../config/catalog.js';
import { vmScene, scene, camera } from './renderer.js';
import { mat, mesh, B, SP, CY, CO, RB, VM } from './materials.js';
import { spray, stream } from './particles.js';

const P2 = Math.PI / 2;
const vm = new THREE.Group();
vmScene.add(vm);

/* ---------- braços: manga com dobras, punho felpudo e luva com polegar ---------- */
const coatM = VM.red,
  mittM = new THREE.MeshPhongMaterial({ color: 0x2f5fb3, shininess: 15 }),
  cuffM = new THREE.MeshLambertMaterial({ color: 0xf4f6fa });
function mkArm(side) {
  const g = new THREE.Group();
  const sleeve = mesh(CY(0.07, 0.095, 0.62, 18), coatM, 0, -0.05, 0.18, false);
  sleeve.rotation.x = Math.PI / 2.3;
  g.add(sleeve);
  for (const k of [0.12, 0.28]) {
    const fold = mesh(new THREE.TorusGeometry(0.083 + k * 0.03, 0.012, 6, 18), VM.red2, 0, -0.05 + Math.cos(Math.PI / 2.3) * (k - 0.3), 0.18 + Math.sin(Math.PI / 2.3) * (k - 0.1), false);
    fold.rotation.x = Math.PI / 2.3 - P2;
    g.add(fold);
  }
  const cuff = mesh(new THREE.TorusGeometry(0.075, 0.034, 10, 18), cuffM, 0, 0.07, -0.06, false);
  cuff.rotation.x = Math.PI / 2.3 - P2;
  g.add(cuff);
  // luva: palma (esfera achatada), dedos juntos (que fecham) e polegar
  const hand = new THREE.Group();
  hand.position.set(0, 0.12, -0.13);
  g.add(hand);
  const palm = mesh(SP(0.095, 16, 12), mittM, 0, 0, 0, false);
  palm.scale.set(1, 0.85, 1.1);
  const fingers = new THREE.Group();
  fingers.position.set(0, 0.02, -0.07);
  const f = mesh(SP(0.07, 14, 10), mittM, 0, 0, -0.04, false);
  f.scale.set(1.15, 0.75, 1.1);
  fingers.add(f);
  const thumb = mesh(SP(0.04, 10, 8), mittM, -side * 0.085, 0.03, -0.02, false);
  thumb.scale.set(1, 1, 1.5);
  hand.add(palm, fingers, thumb);
  g.scale.setScalar(0.82);
  vm.add(g);
  return { g, hand, fingers };
}
const R = mkArm(1),
  L = mkArm(-1);
export const armR = R.g,
  armL = L.g;
const REST_R = [0.38, -0.4, -0.55],
  REST_L = [-0.4, -0.44, -0.55];

/* ---------- materiais com brilho (ferramentas avançadas) ---------- */
const glow = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 });
const coilM = glow(0xff6a2a),
  cryoM = glow(0x6fe7ff),
  coreM = glow(0x9fd8ff),
  beamM = new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.25, depthWrite: false });

/* ---------- partículas da ferramenta (vapor, névoa, flocos sugados) ---------- */
const puffs = [];
const puffGeo = SP(1, 8, 6);
for (let i = 0; i < 64; i++) {
  const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  m.visible = false;
  vmScene.add(m);
  puffs.push({ m, t: 0, life: 1, v: new THREE.Vector3(), s0: 0.02, s1: 0.06 });
}
let puffI = 0;
const _v = new THREE.Vector3();
function emit(obj, color, vel, life, s0, s1) {
  obj.getWorldPosition(_v);
  emitAt(_v, color, vel, life, s0, s1);
}
/** Partícula num ponto da cena das mãos (coordenadas do mundo dessa cena). */
function emitAt(at, color, vel, life, s0, s1) {
  const p = puffs[puffI++ % puffs.length];
  p.m.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.03));
  p.m.material.color.set(color);
  p.v.copy(vel);
  p.t = 0;
  p.life = life;
  p.s0 = s0;
  p.s1 = s1;
  p.m.visible = true;
}
function updatePuffs(dt) {
  for (const p of puffs) {
    if (!p.m.visible) continue;
    p.t += dt;
    const k = p.t / p.life;
    if (k >= 1) {
      p.m.visible = false;
      continue;
    }
    p.m.position.addScaledVector(p.v, dt);
    p.m.scale.setScalar(p.s0 + (p.s1 - p.s0) * k);
    p.m.material.opacity = 0.6 * Math.sin(Math.PI * k);
  }
}

/* ---------- ferramentas ---------- */
/* pás: a pá é que se move (enfia, levanta, joga); as duas mãos seguem presas ao cabo */
const shovelRig = new THREE.Group();
shovelRig.rotation.order = 'YXZ';
vm.add(shovelRig);
const SHOVEL_REST = { x: 0.25, y: -0.24, z: -0.56, yaw: 0.25 };
const pw = new THREE.Group(); // ferramentas motorizadas: seguradas com as duas mãos
vm.add(pw);
let T = { kind: 'hands' }; // peças animadas da ferramenta atual

const add = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = mesh(geo, m, x, y, z, false);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
};
const twoCache = new Map();
const two = m => {
  if (!twoCache.has(m)) {
    const c = m.clone();
    c.side = THREE.DoubleSide;
    twoCache.set(m, c);
  }
  return twoCache.get(m);
};
/**
 * Pá: cabo de madeira com pega em D, colar de aço, lâmina curva com rebites e neve em cima. O cabo sai
 * da mão direita (embaixo, à direita da tela) e vai para a frente e para baixo, com a lâmina no centro.
 */
function shovel(w, metal, double) {
  const g = new THREE.Group();
  g.rotation.set(1.25, 0, 0); // o cabo (eixo -y) aponta para a frente e um pouco para baixo
  g.scale.setScalar(0.85);
  shovelRig.add(g);
  // pega em D
  add(g, new THREE.TorusGeometry(0.06, 0.016, 8, 18, Math.PI), VM.black, 0, 0.09, 0, 0, 0, 0);
  add(g, CY(0.016, 0.016, 0.12, 8), VM.black, 0, 0.09, 0, 0, 0, P2);
  // cabo e colar
  add(g, CY(0.021, 0.024, 0.9, 10), double ? VM.chrome : VM.wood, 0, -0.38, 0);
  add(g, CY(0.03, 0.034, 0.12, 12), VM.steel, 0, -0.86, 0);
  // lâmina curva (segmento de cilindro) com borda dobrada e rebites
  const blade = new THREE.Group();
  blade.position.set(0, -1.02, 0.02);
  blade.rotation.x = -0.65; // ângulo de ataque: a concha fica de frente para quem segura
  g.add(blade);
  // concha côncava para cima (lado -z da lâmina), com borda de corte e abas laterais
  const r = w * 0.9;
  add(blade, new THREE.CylinderGeometry(r, r, 0.34, 20, 1, true, -0.55, 1.1), two(metal), 0, -0.17, -r);
  add(blade, CY(0.008, 0.008, w * 0.95, 6), VM.chrome, 0, -0.34, -0.02, 0, 0, P2);
  for (const sx of [-1, 1]) add(blade, RB(0.012, 0.3, 0.06, 0.005), metal, sx * r * Math.sin(0.55), -0.17, -0.06);
  for (const sx of [-0.4, 0, 0.4]) add(blade, SP(0.011, 6, 4), VM.chrome, sx * w, -0.03, 0.025);
  // neve na lâmina (aparece depois de enfiar a pá)
  const load = add(blade, SP(1, 12, 8), mat.snow, 0, -0.2, -0.05);
  load.scale.set(w * 0.42, 0.07, 0.11);
  load.visible = false;
  if (double) {
    // segundo cabo, curvo, para a mão esquerda
    add(g, new THREE.TorusGeometry(0.12, 0.014, 6, 14, Math.PI), VM.black, 0, -0.42, 0.1, 0, P2, 0);
  }
  // onde as mãos seguram: a pega em D (direita) e o meio do cabo (esquerda)
  const gripR = new THREE.Group(),
    gripL = new THREE.Group();
  gripR.position.set(0, 0.09, 0);
  gripL.position.set(0, -0.4, double ? 0.1 : 0);
  g.add(gripR, gripL);
  T = { kind: 'shovel', g, load, double, gripR, gripL };
}
/** Corpo arredondado com bocal; devolve o grupo do bocal (para partículas). */
function body(parent, color, s) {
  add(parent, RB(0.22 * s, 0.22 * s, 0.36 * s, 0.08 * s, 3), color, 0, 0, 0);
  add(parent, SP(0.11 * s, 16, 12), color, 0, 0, -0.18 * s).scale.set(1, 1, 0.6);
  add(parent, RB(0.24 * s, 0.03, 0.2 * s, 0.01), VM.dark, 0, 0.115 * s, 0.02);
  for (let k = 0; k < 4; k++) add(parent, B(0.005, 0.07 * s, 0.14 * s), VM.dark, 0.111 * s, 0, -0.06 * s + k * 0.045 * s);
}
function handles(parent, s, rearY = 0.2, frontZ = -0.3) {
  add(parent, new THREE.TorusGeometry(0.075 * s, 0.014, 8, 16, Math.PI), VM.black, 0, rearY * s * 0.7, 0.06 * s, 0, P2, 0);
  add(parent, CY(0.014, 0.014, 0.16 * s, 8), VM.black, 0, -0.02, frontZ * s, 0, 0, P2);
  add(parent, CY(0.01, 0.01, 0.1 * s, 6), VM.dark, 0.07 * s, 0.02, frontZ * s);
  add(parent, CY(0.01, 0.01, 0.1 * s, 6), VM.dark, -0.07 * s, 0.02, frontZ * s);
}
/** Bocal: tubo que afina, com aro cromado na ponta; devolve a ponta. */
function nozzle(parent, r0, r1, len, z0, m = VM.black) {
  const n = new THREE.Group();
  n.position.set(0, -0.03, z0);
  n.rotation.x = -0.12;
  parent.add(n);
  add(n, CY(r1, r0, len, 16), m, 0, 0, -len / 2, P2);
  add(n, new THREE.TorusGeometry(r1 * 1.05, 0.012, 6, 18), VM.chrome, 0, 0, -len);
  const tip = new THREE.Group();
  tip.position.z = -len - 0.02;
  n.add(tip);
  return tip;
}
/** Ventoinha atrás da grade (gira). */
function fan(parent, r, z) {
  const f = new THREE.Group();
  f.position.set(0, 0, z);
  parent.add(f);
  for (let k = 0; k < 6; k++) {
    const b = add(f, RB(r * 0.35, 0.01, r * 0.9, 0.004), VM.steel, Math.cos((k / 6) * Math.PI * 2) * r * 0.45, Math.sin((k / 6) * Math.PI * 2) * r * 0.45, 0, 0.5, 0, (k / 6) * Math.PI * 2);
    b.rotation.order = 'ZXY';
  }
  add(f, CY(r * 0.2, r * 0.2, 0.03, 12), VM.chrome, 0, 0, 0, P2);
  for (const rr of [0.55, 1]) add(parent, new THREE.TorusGeometry(r * rr, 0.006, 4, 24), VM.chrome, 0, 0, z + 0.01);
  add(parent, B(r * 2, 0.008, 0.008), VM.chrome, 0, 0, z + 0.012);
  add(parent, B(0.008, r * 2, 0.008), VM.chrome, 0, 0, z + 0.012);
  return f;
}
function powered(id) {
  const s = { soprador: 1, sopradorind: 1.25, fresamao: 1.1, lancavapor: 1.05, aspirador: 1.15, raio: 1 }[id];
  const g = new THREE.Group();
  pw.add(g);
  const anim = { kind: 'powered', id, g, spin: [], glow: [], rings: [], beam: null, tip: null, vib: 0.012 };
  if (id === 'soprador' || id === 'sopradorind') {
    body(g, id === 'soprador' ? VM.orange : VM.yel, s);
    anim.spin.push([fan(g, 0.09 * s, 0.19 * s), 40]);
    handles(g, s);
    anim.tip = nozzle(g, 0.075 * s, 0.05 * s, 0.38 * s, -0.24 * s);
    if (id === 'sopradorind') {
      // mangueira sanfonada vindo da turbina de mochila (por trás do ombro)
      for (let k = 0; k < 7; k++) add(g, new THREE.TorusGeometry(0.06, 0.018, 6, 14), VM.dark, 0.12 + k * 0.03, 0.08 + k * 0.035, 0.14 + k * 0.05, 0.6, 0.4, 0);
      add(g, RB(0.08, 0.05, 0.05, 0.01), new THREE.MeshBasicMaterial({ color: 0x7dff9a }), 0.13, 0.12, -0.05);
      anim.vib = 0.02;
    }
  } else if (id === 'fresamao') {
    body(g, VM.red, s);
    handles(g, s);
    const aug = new THREE.Group();
    aug.position.set(0, -0.06, -0.36 * s);
    aug.rotation.x = -0.12 - P2;
    g.add(aug);
    add(aug, CY(0.02, 0.02, 0.34, 8), VM.steel, 0, 0.17, 0);
    for (let k = 0; k < 14; k++) {
      const an = k * 0.9;
      add(aug, RB(0.09, 0.012, 0.04, 0.004), VM.chrome, Math.cos(an) * 0.045, 0.03 + k * 0.022, Math.sin(an) * 0.045, 0, -an, 0.5);
    }
    add(aug, CO(0.03, 0.06, 10), VM.chrome, 0, 0.36, 0);
    anim.spin.push([aug, 25, 'y']);
    anim.tip = new THREE.Group();
    anim.tip.position.y = 0.36;
    aug.add(anim.tip);
    anim.vib = 0.022;
  } else if (id === 'lancavapor') {
    // tanque prateado, lança comprida com serpentina incandescente
    add(g, CY(0.09, 0.09, 0.34, 18), VM.chrome, 0, 0, 0.02, P2);
    for (const z of [-0.12, 0.16]) add(g, SP(0.09, 16, 10), VM.chrome, 0, 0, z).scale.set(1, 1, 0.5);
    add(g, CY(0.03, 0.03, 0.05, 10), VM.red, 0, 0.1, 0.05);
    handles(g, s, 0.25);
    anim.tip = nozzle(g, 0.035, 0.03, 0.5, -0.18, VM.steel);
    const coil = new THREE.Group();
    anim.tip.parent.add(coil);
    for (let k = 0; k < 6; k++) {
      const c = add(coil, new THREE.TorusGeometry(0.045, 0.008, 6, 16), coilM, 0, 0, -0.3 - k * 0.025);
      anim.glow.push(c.material);
    }
  } else if (id === 'aspirador') {
    // tanque com líquido criogênico brilhante, tubo gelado e bocal largo
    add(g, RB(0.2, 0.26, 0.3, 0.07), VM.white, 0, 0, 0.03);
    const tank = add(g, CY(0.06, 0.06, 0.2, 16), cryoM, 0.1, 0.02, 0.03, P2);
    anim.glow.push(tank.material);
    for (const z of [-0.07, 0.13]) add(g, new THREE.TorusGeometry(0.065, 0.01, 6, 16), VM.steel, 0.1, 0.02, z);
    handles(g, s, 0.25);
    anim.tip = nozzle(g, 0.1, 0.06, 0.4, -0.2, VM.steelB);
    anim.vib = 0.01;
  } else {
    // raio de degelo: canhão branco com três anéis girando, núcleo e feixe
    add(g, RB(0.16, 0.16, 0.42, 0.07), VM.white, 0, 0, 0);
    add(g, RB(0.17, 0.04, 0.3, 0.015), VM.blue, 0, 0.085, 0);
    const core = add(g, SP(0.05, 16, 12), coreM, 0, 0, -0.24);
    anim.glow.push(core.material);
    handles(g, s, 0.25, -0.28);
    const head = new THREE.Group();
    head.position.set(0, -0.02, -0.26);
    head.rotation.x = -0.12;
    g.add(head);
    for (let k = 0; k < 3; k++) {
      const r = add(head, new THREE.TorusGeometry(0.07 + k * 0.018, 0.009, 8, 28), k === 1 ? coreM : VM.chrome, 0, 0, -0.06 - k * 0.07);
      anim.rings.push(r);
    }
    anim.tip = new THREE.Group();
    anim.tip.position.z = -0.3;
    head.add(anim.tip);
    const beam = add(head, CO(0.06, 1.6, 16, 1, true), beamM, 0, 0, -1.1, -P2);
    beam.visible = false;
    anim.beam = beam;
    anim.vib = 0.006;
  }
  // mãos nas alças (o braço segue o tranco da ferramenta)
  g.add(R.g, L.g);
  R.g.position.set(0.04, -0.2, 0.26 * s);
  R.g.rotation.set(-0.1, 0, 0);
  L.g.position.set(-0.05, -0.12, -0.12 * s);
  L.g.rotation.set(-0.4, 0, 0.2);
  T = anim;
}

import { addOutline } from './toon.js';
const collectOutlines = root => {
  const out = [];
  root.traverse(o => o.userData.outline && out.push(o));
  return out;
};
export function buildTool() {
  shovelRig.clear();
  pw.clear();
  pw.scale.setScalar(1);
  vm.add(R.g, L.g);
  R.g.position.set(...REST_R);
  L.g.position.set(...REST_L);
  R.g.rotation.set(0, 0, 0);
  L.g.rotation.set(0, 0, 0);
  const id = TOOLS[state.tool].id;
  if (id === 'maos') T = { kind: 'hands' };
  else if (id === 'pa') shovel(0.26, VM.steel, false);
  else if (id === 'palarga') shovel(0.42, VM.steel, false);
  else if (id === 'padupla') shovel(0.48, VM.chrome, true);
  else powered(id);
  // contorno nas mãos e na ferramenta (refeito a cada troca)
  vm.traverse(o => o.userData.outline && o.parent && (o.userData.dead = true));
  for (const o of [...collectOutlines(vm)]) o.parent.remove(o);
  addOutline(vm, 0.01);
  if (T.kind === 'powered') {
    pw.position.set(0.3, -0.29, -0.8);
    pw.rotation.set(0.12, 0.42, 0);
    pw.scale.setScalar(0.72);
  }
}
buildTool();

export const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.86, 1, 40),
  new THREE.MeshBasicMaterial({ color: 0x2f5fb3, transparent: true, opacity: 0.5, depthWrite: false })
);
ring.rotation.x = -Math.PI / 2;
scene.add(ring);

/* ---------- curvas das animações ----------
   Cada chave: [fase, giro x, desvio x, desvio y, desvio z, giro z, giro y] do braço, a partir do
   descanso (o giro y é opcional). No giro x, positivo levanta a frente da mão (e a lâmina) e negativo
   aponta para o chão; giro y negativo vira para a direita. */
/** Com as mãos: desce até a neve, junta em concha, sobe com o punhado e joga por cima do ombro. */
/* (as mãos vão para a frente e para baixo sem sair da tela: com a câmera abaixando junto, encostam na neve) */
const HANDS_R = [
  [0, -0.1, 0, 0, 0, 0],
  [0.3, -0.7, -0.08, -0.12, -0.28, 0.35],
  [0.45, 0, -0.22, -0.1, -0.26, 0.6],
  [0.64, 0.35, -0.2, 0.02, -0.08, 0.5],
  [0.8, 1.2, 0.12, 0.3, 0.22, -0.25],
  [1, -0.1, 0, 0, 0, 0]
];
const HANDS_L = [
  [0, -0.1, 0, 0, 0, 0],
  [0.3, -0.7, 0.08, -0.12, -0.28, -0.35],
  [0.45, 0, 0.22, -0.1, -0.26, -0.6],
  [0.64, 0.35, 0.2, 0.02, -0.08, -0.5],
  [0.8, 0.55, 0.06, 0.08, 0.06, -0.2],
  [1, -0.1, 0, 0, 0, 0]
];
/**
 * Com a pá (a pá inteira se move; as chaves são [fase, giro x, giro y, giro z, desvio x, desvio y,
 * desvio z] da pá): enfia a lâmina na neve à frente, empurra por baixo, levanta a carga (a lâmina sobe e
 * mostra a neve) e vira para a direita, despejando por cima do ombro.
 */
const SHOVEL = [
  [0, 0, 0, 0, 0, 0, 0],
  [0.28, -0.2, 0, 0, -0.03, -0.06, -0.16],
  [0.42, -0.12, 0, 0, -0.03, -0.06, -0.28],
  [0.62, 0.42, 0, 0, 0, 0.03, -0.12],
  [0.8, 0.5, -1, -0.55, 0.12, 0.08, -0.05],
  [1, 0, 0, 0, 0, 0, 0]
];
/** A pá no gelo: ergue, desce com força na ponta da lâmina e volta. */
const SHOVEL_STRIKE = [
  [0, 0, 0, 0, 0, 0, 0],
  [0.32, 0.6, 0, 0.05, 0, 0.12, 0.08],
  [0.45, -0.45, 0, 0, 0, -0.08, -0.22],
  [0.56, -0.3, 0, 0, 0, -0.05, -0.15],
  [1, 0, 0, 0, 0, 0, 0]
];
/* Golpe no gelo (o impacto é em 0,45): ergue e recua, desce rápido, bate e volta. */
const STRIKE = [
  [0, -0.2, 0, 0, 0.04, 0],
  [0.32, -1.05, 0, 0.16, 0.12, 0.12],
  [0.45, 1.05, 0, -0.14, -0.2, -0.05],
  [0.56, 0.8, 0, -0.1, -0.15, -0.04],
  [1, -0.2, 0, 0, 0.04, 0]
];
/* o ritmo de cada jeito de coletar (multiplica a fase da escavação) e os momentos de cada gesto */
const PACE = { hands: 0.64, shovel: 0.82 };
const MOMENT = {
  hands: { take: 0.45, holdFrom: 0.46, toss: 0.8 },
  shovel: { take: 0.3, holdFrom: 0.42, toss: 0.8 }
};
/* quanto o jogador se abaixa (m) e inclina a cabeça (rad) no fundo do gesto */
const BEND = { hands: [0.22, 0.1], shovel: [0.13, 0.06], powered: [0.05, 0.05] };

const ease = x => x * x * (3 - 2 * x);
function curve(c, K) {
  let i = 0;
  while (i < K.length - 2 && c > K[i + 1][0]) i++;
  const [p0, ...v0] = K[i],
    [p1, ...v1] = K[i + 1],
    k = ease(Math.min(1, Math.max(0, (c - p0) / (p1 - p0))));
  return v0.map((v, j) => v + (v1[j] - v) * k);
}
/** A fase passou por `point` entre o quadro anterior e este (o ciclo pode ter dado a volta)? */
const passed = (point, from, to) => (from <= to ? point > from && point <= to : point > from || point <= to);

/* o punhado de neve entre as luvas */
const handful = mesh(SP(1, 12, 9), mat.snow, 0, 0, 0, false);
const HANDFUL = new THREE.Vector3(0.05, 0.04, 0.048);
handful.scale.copy(HANDFUL);
handful.visible = false;
vm.add(handful);

/** A ferramenta no mundo: um pouco à frente e abaixo dos olhos (para onde a neve puxada vai). */
function toolInWorld() {
  const cp = Math.cos(view.pitch),
    fx = -Math.sin(view.yaw) * cp,
    fy = Math.sin(view.pitch),
    fz = -Math.cos(view.yaw) * cp;
  return [player.x + fx * 0.9 + Math.cos(view.yaw) * 0.25, player.y + 1.62 + fy * 0.9 - 0.35, player.z + fz * 0.9 - Math.sin(view.yaw) * 0.25];
}

const vmState = { dig: 0, t: 0, sway: 0, spin: 0, emitT: 0, streamT: 0, phase: 0 };
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3();
/**
 * walkT = fase do passo, digT = fase da escavação, digging = mirando na neve e escavando,
 * hit = o ponto mirado na neve (onde a neve espirra e de onde as ferramentas a puxam).
 */
export function updateViewmodel(dt, inV, steer, walkT, digT, digging, strike = null, hit = null) {
  vm.visible = !inV;
  updatePuffs(dt);
  if (inV) return;
  const st = vmState;
  st.t += dt;
  const hitting = !!strike?.on;
  st.dig += ((digging || hitting ? 1 : 0) - st.dig) * Math.min(1, dt * 7); // entra e sai da ação suavemente
  const k = st.dig,
    breathe = Math.sin(st.t * 1.7) * 0.006,
    bobX = Math.sin(walkT) * 0.018,
    bobY = -Math.abs(Math.cos(walkT)) * 0.022;
  st.sway += (steer * 0.04 - st.sway) * Math.min(1, dt * 5);
  vm.rotation.z = st.sway;
  if (T.kind === 'powered') {
    shovelRig.visible = false;
    return animatePowered(dt, k, hitting, strike, hit, bobX, bobY, breathe);
  }

  const kind = T.kind === 'shovel' ? 'shovel' : 'hands',
    phase = ((digT * PACE[kind]) / (Math.PI * 2)) % 1,
    last = st.phase,
    moment = MOMENT[kind],
    acting = !hitting && k > 0.5;
  st.phase = phase;
  bend(kind, hitting ? 0 : k, phase);

  if (kind === 'shovel') poseShovel(hitting ? curve(strike.phase, SHOVEL_STRIKE) : curve(phase, SHOVEL), k, bobX, bobY, breathe);
  else poseHands(hitting ? curve(strike.phase, STRIKE) : curve(phase, HANDS_R), hitting ? curve((strike.phase + 0.96) % 1, STRIKE) : curve(phase, HANDS_L), k, bobX, bobY, breathe);

  // a neve na mão (ou na lâmina) do momento em que pega até jogar no trenó
  const holding = acting && phase >= moment.holdFrom && phase < moment.toss,
    grip = kind === 'hands' ? (holding || (acting && phase > 0.38 && phase < moment.toss) ? 0.6 : 1) : 0.75;
  R.fingers.scale.y += (grip - R.fingers.scale.y) * Math.min(1, dt * 12);
  L.fingers.scale.y += (grip - L.fingers.scale.y) * Math.min(1, dt * 12);
  if (kind === 'hands') {
    handful.visible = holding;
    if (holding) {
      // entre as luvas; na hora de jogar, vai junto com a mão direita
      const toRight = Math.min(1, Math.max(0, (phase - 0.64) / 0.08));
      R.hand.getWorldPosition(_a);
      L.hand.getWorldPosition(_b);
      vm.worldToLocal(_a);
      vm.worldToLocal(_b);
      _b.lerp(_a, 0.5 + 0.5 * toRight);
      handful.position.copy(_b).add(new THREE.Vector3(-0.03 * toRight, 0.04, -0.02));
      handful.scale.copy(HANDFUL).multiplyScalar(Math.min(1, 0.4 + (phase - moment.holdFrom) * 12));
    }
  } else handful.visible = false;
  if (T.load) {
    T.load.visible = holding;
    T.load.scale.y = 0.07 + (holding ? Math.sin(((phase - moment.holdFrom) / (moment.toss - moment.holdFrom)) * Math.PI) * 0.05 : 0);
  }
  if (!acting) return;
  // pegou: a neve espirra no lugar mirado (e um pouco nas luvas ou na lâmina)
  if (passed(moment.take, last, phase)) {
    if (hit) spray(hit.x, hit.y, hit.z, kind === 'hands' ? 4 : 6, kind === 'hands' ? 0.28 : 0.4 + (T.load ? 0.2 : 0));
    for (let i = 0; i < 3; i++) emit(kind === 'hands' ? R.hand : T.load, 0xffffff, new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.15, 0), 0.35, 0.025, 0.01);
  }
  // jogou no trenó: o punhado sai voando por cima do ombro, para trás
  if (passed(moment.toss, last, phase)) {
    const from = kind === 'hands' ? handful : T.load;
    for (let i = 0; i < 6; i++) emit(from, 0xffffff, new THREE.Vector3(0.6 + Math.random() * 0.3, 0.8 + Math.random() * 0.3, 0.1 + Math.random() * 0.15), 0.45, 0.03, 0.012);
  }
}

/** As mãos livres: cada braço segue a sua curva a partir do descanso. */
function poseHands(right, left, k, bobX, bobY, breathe) {
  shovelRig.visible = false;
  for (const [arm, rest, [rx, dx, dy, dz, rz], lag] of [
    [R, REST_R, right, 1],
    [L, REST_L, left, 1.2]
  ]) {
    arm.g.visible = true;
    arm.g.rotation.set(rx * k, 0, rz * k);
    arm.g.position.set(rest[0] + dx * k + bobX * (1 - k), rest[1] + breathe * lag + bobY * (1 - k) + dy * k, rest[2] + dz * k);
  }
}

/** A pá se move pela curva; as mãos ficam presas à pega em D e ao meio do cabo. */
function poseShovel([rx, ry, rz, dx, dy, dz], k, bobX, bobY, breathe) {
  shovelRig.visible = true;
  shovelRig.position.set(SHOVEL_REST.x + dx * k + bobX * (1 - k), SHOVEL_REST.y + dy * k + breathe + bobY * (1 - k), SHOVEL_REST.z + dz * k);
  shovelRig.rotation.set(rx * k, SHOVEL_REST.yaw + ry * k, rz * k);
  holdAt(R, T.gripR, 0.35, 0.15, 0);
  holdAt(L, T.gripL, 0.2, -0.1, -0.25);
}
/** Põe o braço com a luva no ponto `grip` (o braço só gira um pouco: a manga vem de baixo, de trás). */
function holdAt(arm, grip, rx, ry, rz) {
  arm.g.visible = true;
  arm.g.rotation.set(rx, ry, rz);
  grip.getWorldPosition(_a);
  vm.worldToLocal(_a);
  _b.copy(arm.hand.position).multiplyScalar(arm.g.scale.x).applyEuler(arm.g.rotation);
  arm.g.position.copy(_a).sub(_b);
}

/** O jogador se abaixa para pegar a neve: a câmera desce e olha mais para o chão no fundo do gesto. */
function bend(kind, k, phase) {
  const [down, tilt] = BEND[kind],
    deep = kind === 'powered' ? 1 : Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (phase - 0.1) / 0.6))));
  camera.position.y -= down * deep * k;
  camera.rotation.x -= tilt * deep * k;
}

/**
 * Ferramentas motorizadas: o motor acelera, o corpo treme e aponta o bocal para a neve; a neve vem
 * do ponto mirado até o bocal (sopradores e aspirador), a lança levanta vapor, a fresa joga pedaços
 * para cima e o raio desce até a neve.
 */
function animatePowered(dt, k, hitting, strike, hit, bobX, bobY, breathe) {
  const st = vmState;
  bend('powered', hitting ? 0 : k, 0);
  st.spin += dt * (2 + 18 * k);
  for (const [o, sp, ax] of T.spin) o.rotation[ax || 'z'] += dt * sp * (0.15 + 0.85 * k);
  T.rings.forEach((r, i) => {
    r.rotation.x += dt * (1 + 6 * k) * (i % 2 ? -1 : 1);
    r.rotation.y += dt * (0.6 + 3 * k);
  });
  const pulse = 0.55 + 0.45 * Math.sin(st.t * (3 + 8 * k));
  T.glow.forEach(m => (m.opacity = 0.35 + 0.6 * pulse * (0.4 + 0.6 * k)));
  if (T.beam) {
    T.beam.visible = k > 0.2;
    T.beam.material.opacity = 0.12 + 0.18 * k * (0.7 + 0.3 * Math.sin(st.t * 40));
  }
  const vib = T.vib * (0.2 + k),
    // no gelo, a ferramenta dá trancos para a frente no ritmo dos golpes
    jab = hitting ? Math.max(0, Math.sin(Math.min(1, strike.phase / 0.5) * Math.PI)) * 0.22 : 0,
    aim = hitting ? 0 : k; // coletando, o bocal vira para a mira (o centro da tela é a neve mirada)
  pw.position.set(
    0.3 - 0.04 * aim + bobX * 0.6 + Math.sin(st.t * 47) * vib * 0.5,
    -0.29 + 0.03 * aim + breathe + bobY * 0.6 + Math.sin(st.t * 53) * vib * 0.4,
    -0.8 + 0.05 * k + Math.sin(st.t * 31) * vib * 0.6 - jab
  );
  pw.rotation.x = 0.12 + 0.06 * aim + Math.sin(st.t * 37) * vib * 0.5 + jab * 0.6;
  pw.rotation.y = 0.42 - 0.26 * aim;
  if (hitting || k < 0.3 || !T.tip) return;

  // no mundo: a neve sai do ponto mirado e vem até a ferramenta (a lança e o raio levantam vapor)
  if (hit && (st.streamT += dt) > 0.06) {
    st.streamT = 0;
    const r = TOOLS[state.tool].r * 0.6,
      [tx, ty, tz] = toolInWorld();
    if (T.id === 'lancavapor' || T.id === 'raio') stream(hit.x, hit.y, hit.z, r, hit.x, hit.y + 2.2, hit.z, 2, 0.16, 0.9);
    else stream(hit.x, hit.y, hit.z, r, tx, ty, tz, T.id === 'sopradorind' || T.id === 'aspirador' ? 3 : 2, 0.1);
  }
  if ((st.emitT += dt) < 0.04) return;
  st.emitT = 0;
  // perto do bocal: a neve entra pela ponta (vem de um pouco à frente, ao longo do bocal)
  const ahead = T.id === 'fresamao' ? new THREE.Vector3(0, 0.32, 0) : new THREE.Vector3(0, 0, -0.42);
  T.tip.getWorldPosition(_a);
  _b.copy(ahead).add(new THREE.Vector3((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, 0));
  T.tip.localToWorld(_b);
  const into = (color, life, s0, s1) => emitAt(_b, color, _a.clone().sub(_b).divideScalar(life), life, s0, s1);
  if (T.id === 'lancavapor') {
    emitAt(_b, 0xffffff, new THREE.Vector3((Math.random() - 0.5) * 0.15, 0.4, 0), 0.9, 0.03, 0.14); // vapor subindo da neve derretida
    emit(T.tip, 0xdff3ff, new THREE.Vector3((Math.random() - 0.5) * 0.1, 0.25, -0.05), 0.6, 0.02, 0.08);
  } else if (T.id === 'raio') {
    emitAt(_b, 0xbfefff, new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.3 + Math.random() * 0.2, 0), 0.4, 0.014, 0.004); // faíscas onde o raio bate
    emitAt(_b, 0xffffff, new THREE.Vector3(0, 0.35, 0), 0.8, 0.03, 0.1);
  } else if (T.id === 'fresamao') {
    // a rosca morde a neve e joga os pedaços para cima e para o lado (para o trenó)
    emit(T.tip, 0xffffff, new THREE.Vector3(0.35 + Math.random() * 0.3, 0.5 + Math.random() * 0.3, 0.3), 0.55, 0.035, 0.02);
    into(0xffffff, 0.3, 0.03, 0.015);
  } else if (T.id === 'aspirador') into(0xcff6ff, 0.32, 0.04, 0.012);
  else {
    // sopradores: suga pela frente e cospe pela traseira, para o trenó
    into(0xffffff, 0.3, 0.03, 0.01);
    if (Math.random() < 0.5) emit(T.g, 0xffffff, new THREE.Vector3(0.3 + Math.random() * 0.2, 0.4 + Math.random() * 0.2, 0.6), 0.4, 0.012, 0.025);
  }
}
