/**
 * Menu de pausa (Esc ou o botão ⏸): o jogo para e dá para continuar ou voltar à tela inicial
 * (onde ficam a escolha de modo e a lista de níveis).
 */
import { $ } from '../core/dom.js';
import { save } from '../game/persistence.js';

export const pause = { on: false, at: 0 };
/** Abre a pausa (não durante a tela inicial). */
export function openPause() {
  if (pause.on || document.getElementById('start')) return;
  pause.on = true;
  pause.at = performance.now();
  $('pause').hidden = false;
  try {
    document.exitPointerLock();
  } catch (e) {}
  $('resumeBtn').focus();
}
export function closePause() {
  if (!pause.on) return;
  pause.on = false;
  $('pause').hidden = true;
}
/** Salva e recarrega a página: ela abre na tela inicial (com "Continuar"). */
export function toMainMenu() {
  save();
  location.reload();
}
