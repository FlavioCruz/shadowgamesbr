/**
 * Controles por ação ('left', 'fire'…), venham do teclado, dos botões de toque ou de um controle.
 * O jogo pergunta isDown(ação) (segurando agora) e wasPressed(ação) (apertou neste passo).
 * endStep() é chamado no fim de cada passo da física e esquece os apertos já vistos.
 */
export const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'fire',
  KeyJ: 'fire',
  ShiftLeft: 'special',
  ShiftRight: 'special',
  KeyK: 'special',
  KeyX: 'special',
  Escape: 'pause',
  KeyP: 'pause',
  Enter: 'confirm',
  NumpadEnter: 'confirm'
};
/* botões do controle (padrão "standard" do navegador) */
const PAD_BUTTONS = { 0: 'fire', 1: 'special', 2: 'fire', 3: 'special', 9: 'pause', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const PAD_DEAD_ZONE = 0.4;

export function createInput({ target = globalThis, keymap = KEYMAP } = {}) {
  const codesByAction = {};
  for (const [code, action] of Object.entries(keymap)) (codesByAction[action] ||= []).push(code);
  const keysDown = new Set(),
    touchDown = new Set(),
    pressed = new Set();
  let padDown = new Set(),
    captureKeys = false;

  const isDown = action =>
    touchDown.has(action) || padDown.has(action) || (codesByAction[action] || []).some(code => keysDown.has(code));

  function onKeyDown(event) {
    const action = keymap[event.code];
    if (!action) return;
    // durante o jogo, setas e espaço não rolam a página (no menu, o teclado navega normalmente)
    if (captureKeys) event.preventDefault();
    if (!event.repeat && !isDown(action)) pressed.add(action);
    keysDown.add(event.code);
  }
  const onKeyUp = event => keysDown.delete(event.code);
  const releaseAll = () => {
    keysDown.clear();
    touchDown.clear();
  };
  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', releaseAll);

  function pollGamepads() {
    const pads = globalThis.navigator?.getGamepads?.() || [],
      next = new Set();
    for (const pad of pads) {
      if (!pad) continue;
      const [x = 0, y = 0] = pad.axes;
      if (x < -PAD_DEAD_ZONE) next.add('left');
      if (x > PAD_DEAD_ZONE) next.add('right');
      if (y < -PAD_DEAD_ZONE) next.add('up');
      if (y > PAD_DEAD_ZONE) next.add('down');
      pad.buttons.forEach((button, index) => button.pressed && PAD_BUTTONS[index] && next.add(PAD_BUTTONS[index]));
    }
    for (const action of next) if (!isDown(action)) pressed.add(action);
    padDown = next;
  }

  return {
    isDown,
    wasPressed: action => pressed.has(action),
    /** Consome um aperto (para menus e pausa: cada aperto vale uma vez). */
    take(action) {
      const had = pressed.has(action);
      pressed.delete(action);
      return had;
    },
    endStep: () => pressed.clear(),
    /** Botões de toque: segurar e soltar uma ação. */
    press(action) {
      if (!isDown(action)) pressed.add(action);
      touchDown.add(action);
    },
    release: action => touchDown.delete(action),
    releaseAll,
    pollGamepads,
    setCaptureKeys: on => (captureKeys = on)
  };
}
