/**
 * As mãos em primeira pessoa: mangas de camisa xadrez de lenhador, luvas de couro e a ferramenta na mão
 * direita. Cada jeito de usar (kind) tem a sua animação: arrancar com os dedos, espetar, golpear, serrar
 * e a vibração da motosserra. Ficam numa cena própria, desenhada por cima (render/scene.js).
 */
import { merge, CY, B, RB, SP, CO, vcMat } from '../../../shared/three/materials.js';
import { addOutline } from '../../../shared/three/toon.js';
import { handsScene, handsCamera } from './scene.js';

const P2 = Math.PI / 2;
const SLEEVE = 0xc0392b;
const SLEEVE_STRIPE = 0x3a1f1a;
const GLOVE = 0x9a6a3e;
const STEEL = 0xb8c2cf;
const HANDLE = 0x8a5a32;

/* posição de descanso de cada braço (na frente da câmera) */
const REST = { right: new THREE.Vector3(0.36, -0.42, -0.62), left: new THREE.Vector3(-0.4, -0.46, -0.64) };

function buildArm(side) {
  const arm = new THREE.Group();
  const geometry = merge([
    [CY(0.075, 0.095, 0.6, 12), SLEEVE, 0, -0.05, 0.22, P2 * 0.9, 0, 0],
    [CY(0.098, 0.098, 0.05, 12), SLEEVE_STRIPE, 0, -0.04, 0.12, P2 * 0.9, 0, 0],
    [CY(0.098, 0.098, 0.05, 12), SLEEVE_STRIPE, 0, -0.06, 0.32, P2 * 0.9, 0, 0],
    [SP(0.09, 12, 10), GLOVE, 0, 0, -0.1, 0, 0, 0, 1, 0.8, 1.15],
    [SP(0.04, 8, 6), GLOVE, -side * 0.08, 0.03, -0.08, 0, 0, 0, 1, 1, 1.5]
  ]);
  const mesh = new THREE.Mesh(geometry, vcMat);
  arm.add(mesh);
  const holder = new THREE.Group(); // onde a ferramenta fica (na palma)
  holder.position.set(0, 0, -0.12);
  arm.add(holder);
  arm.position.copy(side > 0 ? REST.right : REST.left);
  arm.scale.setScalar(0.85);
  addOutline(arm, 0.01);
  handsScene.add(arm);
  return { arm, holder };
}
const right = buildArm(1),
  left = buildArm(-1);

/* ---------- ferramentas (a lâmina aponta para a frente, -z, ou para cima, +y) ---------- */
const TOOL_PARTS = {
  maos: () => null,
  canivete: () => [
    [RB(0.035, 0.03, 0.12, 0.01), 0xd8433a, 0, 0, -0.02],
    [B(0.01, 0.026, 0.11), STEEL, 0, 0.004, -0.13]
  ],
  formao: () => [
    [CY(0.024, 0.03, 0.14, 8), HANDLE, 0, 0, -0.05, P2, 0, 0],
    [B(0.03, 0.008, 0.13), STEEL, 0, 0, -0.18]
  ],
  machadinha: () => [
    [CY(0.018, 0.022, 0.38, 8), HANDLE, 0, 0.12, 0],
    [B(0.03, 0.09, 0.13), STEEL, 0, 0.28, -0.06]
  ],
  machado: () => [
    [CY(0.02, 0.025, 0.72, 8), HANDLE, 0, 0.26, 0],
    [B(0.04, 0.13, 0.2), 0xc0392b, 0, 0.56, -0.08],
    [B(0.042, 0.15, 0.05), STEEL, 0, 0.56, -0.19]
  ],
  serrote: () => [
    [RB(0.05, 0.1, 0.09, 0.02), HANDLE, 0, 0, 0],
    [B(0.006, 0.11, 0.46), STEEL, 0, -0.02, -0.28],
    [B(0.008, 0.02, 0.46), 0x5f6b80, 0, -0.08, -0.28]
  ],
  motosserra: () => saw(0xf08a24, 0.5),
  motosserraPro: () => saw(0xffc12e, 0.7),
  serraDupla: () => [...saw(0xd8433a, 0.65), [B(0.02, 0.06, 0.65), STEEL, 0.09, 0, -0.5], [B(0.024, 0.074, 0.65), 0x2a2d33, 0.09, 0, -0.5]]
};
/** Motosserra: corpo, alça e o sabre com a corrente (comprimento `bar`). */
function saw(paint, bar) {
  return [
    [RB(0.15, 0.16, 0.3, 0.04), paint, 0, 0.02, 0],
    [CY(0.012, 0.012, 0.16, 6), 0x2a2d33, 0, 0.13, 0, 0, 0, P2],
    [B(0.02, 0.06, bar), STEEL, 0, 0, -0.15 - bar / 2],
    [B(0.024, 0.074, bar), 0x2a2d33, 0, 0, -0.15 - bar / 2 + 0.002],
    [CO(0.04, 0.05, 6), STEEL, 0, 0, -0.17 - bar, -P2, 0, 0]
  ];
}

export function setTool(id) {
  right.holder.clear();
  const parts = TOOL_PARTS[id]?.();
  if (!parts) return;
  const tool = new THREE.Mesh(merge(parts), vcMat);
  addOutline(tool, 0.005);
  right.holder.add(tool);
}

/* ---------- animação ---------- */
const anim = { act: 0, walk: 0, phase: 0 };
const SPEED = { rip: 1.7, stab: 2.6, swing: 1.9, saw: 2.8, buzz: 1 };
/* em que pontos do ciclo (0 a 1) a ferramenta pega na madeira: puxão de cada mão, ponta da estocada,
   fim do golpe, cada ida e volta do serrote, a corrente da motosserra sem parar */
const BLOWS = {
  rip: [0.25, 0.75],
  stab: [0.25],
  swing: [0.97],
  saw: [0, 0.5],
  buzz: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]
};
/** Algum ponto de golpe ficou entre a fase anterior e a atual (o ciclo pode ter dado a volta)? */
const crossed = (points, from, to) => points.some(p => (from <= to ? p > from && p <= to : p > from || p <= to));

/**
 * kind: jeito de usar a ferramenta; acting: segurando o botão de arrancar; walking: 0 a 1 (velocidade).
 * Devolve true no quadro em que a ferramenta pega na madeira (para as lascas, o tremor e o som baterem
 * junto com a pancada).
 */
export function animateHands(dt, { kind, acting, walking, time, visible }) {
  right.arm.visible = left.arm.visible = visible;
  anim.act += ((acting ? 1 : 0) - anim.act) * Math.min(1, dt * 10);
  anim.walk += walking * dt * 9;
  const phase = (time * SPEED[kind]) % 1,
    blow = acting && anim.act > 0.5 && crossed(BLOWS[kind], anim.phase, phase);
  anim.phase = phase;
  const bob = Math.sin(anim.walk) * 0.018 * walking,
    a = anim.act;
  right.arm.position.copy(REST.right);
  left.arm.position.copy(REST.left);
  right.arm.rotation.set(0, 0, 0);
  left.arm.rotation.set(0, 0, 0);
  right.arm.position.y += bob;
  left.arm.position.y += -bob;
  MOVES[kind](phase, a);
  // tela estreita (celular em pé): as mãos chegam mais para o meio, senão ficam fora da imagem
  const spread = Math.min(1, Math.max(0.4, handsCamera.aspect / 1.4));
  right.arm.position.x *= spread;
  left.arm.position.x *= spread;
  return blow;
}

const MOVES = {
  /** Arrancar com as mãos: as duas avançam e puxam de volta. */
  rip(p, a) {
    const pull = Math.sin(p * Math.PI * 2);
    right.arm.position.z += a * (-0.14 + pull * 0.1);
    left.arm.position.z += a * (-0.14 - pull * 0.1);
    right.arm.position.x -= a * 0.1;
    left.arm.position.x += a * 0.1;
  },
  /** Espetar: a mão direita vai e volta rápido. */
  stab(p, a) {
    right.arm.position.z += a * -Math.max(0, Math.sin(p * Math.PI * 2)) * 0.2;
    right.arm.rotation.x = a * 0.15;
  },
  /** Golpe: levanta a ferramenta e desce em arco. */
  swing(p, a) {
    const arc = p < 0.6 ? -1.3 * (p / 0.6) : -1.3 + 2 * ((p - 0.6) / 0.4);
    right.arm.rotation.x = a * -arc * 0.8;
    right.arm.position.y += a * (p < 0.6 ? 0.12 * (p / 0.6) : 0.12 - 0.3 * ((p - 0.6) / 0.4));
    right.arm.position.z -= a * 0.08;
  },
  /** Serrar: vai e vem. */
  saw(p, a) {
    right.arm.position.z += a * Math.sin(p * Math.PI * 2) * 0.13;
    left.arm.position.z += a * Math.sin(p * Math.PI * 2) * 0.05;
  },
  /** Motosserra: empurra para a frente e treme. */
  buzz(p, a) {
    right.arm.position.z -= a * 0.1;
    right.arm.position.x += (Math.random() - 0.5) * 0.008 * (0.3 + a);
    right.arm.position.y += (Math.random() - 0.5) * 0.008 * (0.3 + a);
    left.arm.position.set(REST.right.x - 0.22, REST.right.y + 0.06, REST.right.z - a * 0.1);
  }
};
