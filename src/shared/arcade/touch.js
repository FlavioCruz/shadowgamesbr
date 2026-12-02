import { t } from './i18n.js';

/**
 * Botões de toque: cada um segura uma ação enquanto o dedo está em cima (vários dedos ao mesmo tempo).
 * layout = { left: [{ action, label, name, area? }], right: [...] }: grupo da esquerda e da direita.
 * Botões com `area` (up, down, left, right) viram uma cruz, como o direcional de um controle.
 */
export function createTouchControls(container, input, layout) {
  container.replaceChildren();
  for (const side of ['left', 'right']) {
    const group = document.createElement('div');
    const buttons = layout[side] || [];
    const areas = buttons.map(b => b.area).filter(Boolean);
    group.className = ['touch-group', side, areas.length && 'dpad', areas.includes('down') && 'has-down'].filter(Boolean).join(' ');
    for (const button of buttons) group.append(touchButton(input, button));
    container.append(group);
  }
}

function touchButton(input, { action, label, name, area }) {
  const button = document.createElement('button');
  button.type = 'button';
  if (area) button.style.gridArea = area;
  button.className = `touch-btn act-${action}`;
  button.textContent = label;
  button.setAttribute('aria-label', name);
  const release = () => {
    input.release(action);
    button.classList.remove('on');
  };
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    input.press(action);
    button.classList.add('on');
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
  button.addEventListener('contextmenu', event => event.preventDefault());
  return button;
}

/* ---------- botões prontos ---------- */
const ARROWS = { up: '▲', down: '▼', left: '◀', right: '▶' };
/** Direcional em cruz com as direções que o jogo usa: touchPad({ left: 'Esquerda', right: 'Direita' }). */
export function touchPad(names) {
  const cross = 'up' in names || 'down' in names; // só esquerda/direita: uma fileira simples
  return Object.entries(names).map(([action, name]) => ({ action, label: ARROWS[action], name, area: cross ? action : undefined }));
}
export const fireButton = (name = t('Atirar')) => ({ action: 'fire', label: t('FOGO'), name });
export const specialButton = (label, name) => ({ action: 'special', label, name });

/** Mostra os botões em aparelhos de toque (ou assim que a tela for tocada). */
export function watchTouchDevice(root) {
  const enable = () => root.classList.add('touch-on');
  if (globalThis.matchMedia?.('(pointer: coarse)').matches) enable();
  addEventListener('touchstart', enable, { once: true, passive: true });
}
