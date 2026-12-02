/**
 * A tela de início, que também é a de pausa: Jogar/Continuar, Recomeçar do zero (com confirmação no
 * segundo clique) e o resumo do que a fábrica fez com o jogo fechado.
 */
import { money, durationLabel } from '../../../shared/format.js';
import { kgLabel } from '../game/units.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const CONFIRM_MS = 4000;

export function createScreens({ onPlay, onReset }) {
  const overlay = $('start'),
    play = $('play'),
    reset = $('reset');
  let confirmUntil = 0;

  play.addEventListener('click', onPlay);
  reset.addEventListener('click', () => {
    if (performance.now() < confirmUntil) return onReset();
    confirmUntil = performance.now() + CONFIRM_MS;
    reset.textContent = t('Tem certeza? Clique de novo');
    setTimeout(() => (reset.textContent = t('Recomeçar do zero')), CONFIRM_MS);
  });

  return {
    /** Mostra a tela: 'start' (primeira vez) ou 'pause'. */
    show(kind) {
      play.textContent = kind === 'pause' ? t('Continuar') : t('Jogar');
      overlay.hidden = false;
      play.focus({ preventScroll: true });
    },
    hide() {
      overlay.hidden = true;
    },
    get visible() {
      return !overlay.hidden;
    },
    /** Resumo do tempo fora (só se a fábrica ou os ajudantes fizeram algo). */
    showOffline({ seconds, kg, value, brought = 0 }) {
      if (!(kg > 0) && !(brought > 0)) return;
      const box = $('offline');
      box.hidden = false;
      const crew = brought > 0 ? `<p>${t('Os ajudantes trouxeram <b>{kg}</b> de madeira para o funil.', { kg: kgLabel(brought) })}</p>` : '';
      box.innerHTML = `<h3>${t('Enquanto você estava fora')}</h3>${crew}<p>${t('Em {time}, a fábrica transformou <b>{kg}</b> de madeira em palitos: <b>+{value}</b>.', { time: durationLabel(seconds), kg: kgLabel(kg), value: money(value) })}</p>`;
    }
  };
}
