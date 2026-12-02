/**
 * Menu de pausa (Esc ou o botão ⏸): o jogo para e dá para continuar ou voltar à tela inicial
 * (onde ficam a escolha de modo e a lista de níveis).
 */
import { t } from '../i18n.js';
import { $ } from '../core/dom.js';
import { save } from '../game/persistence.js';
import { state } from '../game/state.js';
import { refreshStartMenu } from './levels.js';

export const pause = { on: false, at: 0 };
/** A tela inicial (menu principal) está aberta? */
export const startOpen = () => {
  const s = document.getElementById('start');
  return !!s && !s.hidden;
};
/** Abre a pausa (não durante a tela inicial). */
export function openPause() {
  if (pause.on || startOpen()) return;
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
/**
 * Volta à tela inicial na hora, por cima do jogo (que continua pausado), sem recarregar a página.
 * Dali dá para continuar ou trocar de modo (só a troca de modo recarrega: o mundo é outro).
 */
export function toMainMenu() {
  save();
  pause.on = true;
  $('pause').hidden = true;
  const start = $('start');
  start.querySelectorAll('.offline').forEach(e => e.remove()); // resumos da abertura já foram vistos
  $('play').textContent = t('Continuar');
  refreshStartMenu();
  start.hidden = false;
  start.scrollTop = 0;
  $('play').focus();
  state.started = true;
}
