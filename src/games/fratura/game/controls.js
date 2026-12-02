/**
 * Controles de Fratura: as ações vêm do módulo comum (teclado e controle de videogame), o olhar vem do
 * mouse (com o ponteiro travado na tela) ou de arrastar o dedo, e no celular um direcional na tela anda.
 * Botão esquerdo: laser; botão direito: feixe trator; roda do mouse: potência do laser.
 */
import { createInput } from '../../../shared/arcade/input.js';

export const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'jump',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  KeyF: 'act',
  KeyC: 'collect',
  KeyQ: 'powerDown',
  KeyE: 'powerUp',
  KeyB: 'bench',
  Escape: 'pause',
  KeyP: 'pause',
  Enter: 'confirm'
};
const MOUSE_SENSITIVITY = 0.0024; // rad por pixel
const TOUCH_SENSITIVITY = 0.006;
const STICK_RADIUS = 46; // px até o direcional ficar no máximo

/** sensitivity(): multiplicador do giro do olhar (Configurações), 1 = padrão. */
export function createControls({ canvas, touch, sensitivity = () => 1 }) {
  const input = createInput({ keymap: KEYMAP }),
    look = { yaw: 0, pitch: 0 },
    stick = { x: 0, y: 0 };
  let wheel = 0; // cliques da roda do mouse desde a última vez (para cima +)

  /* ---------- mouse ---------- */
  const isLocked = () => document.pointerLockElement === canvas;
  function requestLock() {
    if (isLocked() || !canvas.requestPointerLock) return;
    try {
      canvas.requestPointerLock()?.catch?.(() => {}); // sem permissão (ou sem suporte): o jogo segue sem travar
    } catch {
      // idem
    }
  }
  canvas.addEventListener('mousedown', event => {
    if (event.button === 2) return input.press('collect');
    if (event.button !== 0) return;
    requestLock();
    input.press('act');
  });
  addEventListener('mouseup', event => {
    if (event.button === 0) input.release('act');
    if (event.button === 2) input.release('collect');
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault()); // o botão direito é o feixe trator
  canvas.addEventListener(
    'wheel',
    event => {
      event.preventDefault();
      wheel += event.deltaY < 0 ? 1 : -1;
    },
    { passive: false }
  );
  addEventListener('mousemove', event => {
    if (!isLocked()) return;
    look.yaw -= event.movementX * MOUSE_SENSITIVITY * sensitivity();
    look.pitch -= event.movementY * MOUSE_SENSITIVITY * sensitivity();
  });

  /* ---------- toque: arrastar para olhar ---------- */
  let lookFinger = null;
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    lookFinger = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', event => {
    if (!lookFinger || event.pointerId !== lookFinger.id) return;
    look.yaw -= (event.clientX - lookFinger.x) * TOUCH_SENSITIVITY * sensitivity();
    look.pitch -= (event.clientY - lookFinger.y) * TOUCH_SENSITIVITY * sensitivity();
    [lookFinger.x, lookFinger.y] = [event.clientX, event.clientY];
  });
  const endLook = event => lookFinger?.id === event.pointerId && (lookFinger = null);
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);

  if (touch) buildTouch(touch, input, stick);

  return {
    input,
    isLocked,
    requestLock,
    releaseLock: () => isLocked() && document.exitPointerLock?.(),
    /** Cliques da roda do mouse desde a última vez (e zera). */
    takeWheel() {
      const turns = wheel;
      wheel = 0;
      return turns;
    },
    /** Quanto o olhar girou desde a última vez (e zera). */
    takeLook() {
      const turn = { ...look };
      look.yaw = look.pitch = 0;
      return turn;
    },
    /** Para onde andar: x (direita +) e y (frente +), de -1 a 1, juntando teclas e direcional. */
    move() {
      const x = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0) + stick.x,
        y = (input.isDown('up') ? 1 : 0) - (input.isDown('down') ? 1 : 0) + stick.y,
        length = Math.hypot(x, y);
      return length > 1 ? { x: x / length, y: y / length } : { x, y };
    }
  };
}

/** Direcional (esquerda) e botões de ação (direita) para celular. */
function buildTouch(root, input, stick) {
  const pad = root.querySelector('.stick'),
    knob = pad.querySelector('i');
  let finger = null;
  const moveKnob = event => {
    const box = pad.getBoundingClientRect(),
      dx = event.clientX - (box.left + box.width / 2),
      dy = event.clientY - (box.top + box.height / 2),
      length = Math.min(STICK_RADIUS, Math.hypot(dx, dy)) / (Math.hypot(dx, dy) || 1);
    stick.x = (dx * length) / STICK_RADIUS;
    stick.y = -(dy * length) / STICK_RADIUS;
    knob.style.transform = `translate(${dx * length}px, ${dy * length}px)`;
  };
  pad.addEventListener('pointerdown', event => {
    finger = event.pointerId;
    pad.setPointerCapture(event.pointerId);
    moveKnob(event);
  });
  pad.addEventListener('pointermove', event => event.pointerId === finger && moveKnob(event));
  const release = () => {
    finger = null;
    stick.x = stick.y = 0;
    knob.style.transform = '';
  };
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  for (const button of root.querySelectorAll('[data-hold]')) {
    const action = button.dataset.hold;
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      input.press(action);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => input.release(action));
  }
}
