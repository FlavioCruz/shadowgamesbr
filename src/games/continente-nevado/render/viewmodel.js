/** O que aparece na frente da câmera: braços e ferramenta a pé, volante dentro do veículo. */
import { state } from '../game/state.js';
import { vmScene, scene } from './renderer.js';
import { mat, mesh, B, SP, CY, RB, VM } from './materials.js';

const vm = new THREE.Group();
vmScene.add(vm);
const mkArm = (x, y) => {
  const g = new THREE.Group();
  g.position.set(x, y, -0.55);
  const c = mesh(CY(0.075, 0.09, 0.6, 14), VM.red, 0, -0.05, 0.18, false);
  c.rotation.x = Math.PI / 2.3;
  const cuff = mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 16), mat.white, 0, 0.07, -0.06, false);
  cuff.rotation.x = Math.PI / 2.3 - Math.PI / 2;
  g.add(
    c,
    cuff,
    mesh(SP(0.095, 14, 10), mat.blue, 0, 0.12, -0.13, false),
    mesh(SP(0.045, 10, 8), mat.blue, (x > 0 ? -1 : 1) * 0.08, 0.15, -0.1, false)
  );
  vm.add(g);
  return g;
};
export const armR = mkArm(0.42, -0.42),
  armL = mkArm(-0.42, -0.46);
const toolG = new THREE.Group();
armR.add(toolG);
export function buildTool() {
  toolG.clear();
  const i = state.tool;
  if (i === 0) return;
  if (i < 3) {
    const w = i === 1 ? 0.24 : 0.42;
    const h = mesh(CY(0.02, 0.022, 0.9, 8), VM.wood, -0.15, 0.05, -0.35, false);
    h.rotation.x = -1.1;
    h.rotation.z = 0.25;
    const grip = mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 14), VM.black, -0.02, 0.22, -0.02, false);
    const b = new THREE.Group();
    b.position.set(-0.32, -0.18, -0.75);
    b.rotation.x = -0.3;
    b.add(
      mesh(B(w, 0.02, 0.32), VM.steel, 0, 0, 0, false),
      mesh(B(w, 0.08, 0.02), VM.steel, 0, 0.04, 0.16, false),
      mesh(B(0.02, 0.06, 0.3), VM.steel, -w / 2, 0.03, 0, false),
      mesh(B(0.02, 0.06, 0.3), VM.steel, w / 2, 0.03, 0, false),
      mesh(CY(0.03, 0.035, 0.12, 8), VM.dark, 0, 0.04, 0.2, false)
    );
    b.children[4].rotation.x = Math.PI / 2;
    toolG.add(h, grip, b);
  } else {
    const c = i === 3 ? VM.orange : VM.yel,
      s = i === 3 ? 1 : 1.3;
    toolG.add(
      mesh(RB(0.24 * s, 0.24 * s, 0.36 * s, 0.05), c, -0.05, 0, -0.15, false),
      mesh(new THREE.TorusGeometry(0.08 * s, 0.015, 6, 14), VM.dark, -0.05, 0, 0.04, false),
      mesh(B(0.05, 0.12 * s, 0.25 * s), VM.black, -0.05, 0.17 * s, -0.15, false)
    );
    const t = mesh(CY(0.06 * s, 0.09 * s, 0.7, 14), VM.black, -0.1, -0.12, -0.55, false);
    t.rotation.x = -1.3;
    toolG.add(t, mesh(CY(0.1 * s, 0.1 * s, 0.05, 14), VM.chrome, -0.1, -0.2, -0.88, false));
    toolG.children[4].rotation.x = -1.3;
  }
}
buildTool();
const dash = new THREE.Group();
dash.visible = false;
vmScene.add(dash);
const wheelVM = mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), mat.black, 0, -0.42, -0.6, false);
wheelVM.rotation.x = -0.9;
dash.add(wheelVM, mesh(B(1.4, 0.12, 0.4), mat.dark, 0, -0.6, -0.75, false));
export const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.86, 1, 40),
  new THREE.MeshBasicMaterial({ color: 0x2f5fb3, transparent: true, opacity: 0.5, depthWrite: false })
);
ring.rotation.x = -Math.PI / 2;
scene.add(ring);
/* Curva da pazada em quatro tempos (fase 0..1): prepara (sobe e recua), enfia a pá (desce rápido),
   levanta a carga e joga para o lado. Cada chave: [fase, giro x, altura, avanço, giro z]. */
const SCOOP = [
  [0, -0.35, 0.02, 0.06, 0],
  [0.3, 0.95, -0.12, -0.12, 0.05],
  [0.5, 0.75, -0.1, -0.06, 0.05],
  [0.72, -0.45, 0.08, 0.02, -0.25],
  [1, -0.35, 0.02, 0.06, 0]
];
const ease = x => x * x * (3 - 2 * x);
function scoop(c) {
  let i = 0;
  while (i < SCOOP.length - 2 && c > SCOOP[i + 1][0]) i++;
  const [p0, ...v0] = SCOOP[i],
    [p1, ...v1] = SCOOP[i + 1],
    k = ease(Math.min(1, Math.max(0, (c - p0) / (p1 - p0))));
  return v0.map((v, j) => v + (v1[j] - v) * k);
}
const vmState = { dig: 0, t: 0, sway: 0 };
/** walkT = fase do passo, digT = fase da pazada, digging = mirando na neve e escavando. */
export function updateViewmodel(dt, inV, steer, walkT, digT, digging) {
  vm.visible = !inV;
  dash.visible = false; // painel e volante eram da visão em primeira pessoa; o veículo agora é visto de fora
  if (inV) return;
  const st = vmState;
  st.t += dt;
  st.dig += ((digging ? 1 : 0) - st.dig) * Math.min(1, dt * 7); // entra e sai da pazada suavemente
  const k = st.dig;
  // respiração e balanço do passo (um "oito": lado a lado e para cima nos passos)
  const breathe = Math.sin(st.t * 1.7) * 0.006,
    bobX = Math.sin(walkT) * 0.018,
    bobY = -Math.abs(Math.cos(walkT)) * 0.022;
  const blower = state.tool >= 3;
  let rx = 0,
    py = 0,
    pz = 0,
    rz = 0;
  if (blower) {
    // soprador: recuo leve e tremida do motor
    rx = -0.15 + Math.sin(st.t * 47) * 0.015;
    pz = 0.04 + Math.sin(st.t * 31) * 0.01;
    py = Math.sin(st.t * 53) * 0.008;
  } else {
    [rx, py, pz, rz] = scoop((digT / (Math.PI * 2)) % 1);
  }
  armR.rotation.x = rx * k;
  armR.rotation.z = rz * k;
  armR.position.set(0.42 + bobX * (1 - k), -0.42 + breathe + bobY * (1 - k) + py * k, -0.55 + pz * k);
  // braço esquerdo acompanha com um pequeno atraso (segura o cabo)
  const [lx, ly, lz] = blower ? [0, 0, 0] : scoop((digT / (Math.PI * 2) - 0.06 + 1) % 1);
  armL.rotation.x = lx * 0.85 * k;
  armL.position.set(-0.42 + bobX * (1 - k), -0.46 + breathe * 1.2 + bobY * (1 - k) + ly * 0.8 * k, -0.55 + lz * 0.8 * k);
  armL.visible = state.tool < 3;
  // inclinação leve ao virar a câmera/andar de lado (dá peso aos braços)
  st.sway += (steer * 0.04 - st.sway) * Math.min(1, dt * 5);
  vm.rotation.z = st.sway;
}
