/**
 * A tela de início, que também é a de pausa: Jogar/Continuar, Recomeçar do zero (com confirmação no
 * segundo clique), as Configurações (volume, sensibilidade, gráficos) e as Estatísticas.
 */
import { el } from '../../../shared/dom.js';
import { formatNumber, durationLabel } from '../../../shared/format.js';
import { RECIPES } from '../config.js';
import { kgLabel } from '../units.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const CONFIRM_MS = 4000;
const QUALITY_NAMES = { leve: t('Leve'), media: t('Equilibrado'), alta: t('Bonito') };

export function createScreens({ onPlay, onReset, config, audio, onQuality }) {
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

  /* configurações */
  const volume = $('optVolume'),
    sensitivity = $('optSens'),
    quality = $('optQuality');
  quality.replaceChildren(...Object.entries(QUALITY_NAMES).map(([id, name]) => el('option', '', { value: id }, name)));
  function paint() {
    volume.value = Math.round(audio.volume * 100);
    $('optVolumeOut').textContent = `${volume.value}%`;
    sensitivity.value = Math.round(config.get().sensitivity * 100);
    $('optSensOut').textContent = `${sensitivity.value}%`;
    quality.value = config.get().quality;
  }
  volume.addEventListener('input', () => {
    audio.unlock();
    audio.setVolume(volume.value / 100);
    paint();
  });
  volume.addEventListener('change', () => audio.play('pickup'));
  sensitivity.addEventListener('input', () => {
    config.update({ sensitivity: sensitivity.value / 100 });
    paint();
  });
  quality.addEventListener('change', () => {
    config.update({ quality: quality.value });
    onQuality(quality.value);
  });
  paint();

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
    showStats(state) {
      const { stats } = state;
      const rows = [
        [t('Tempo jogado'), durationLabel(stats.playSeconds)],
        [t('Rochas quebradas'), formatNumber(stats.rocks)],
        [t('Rochas que estouraram'), formatNumber(stats.bursts)],
        [t('Fragmentos coletados'), formatNumber(stats.fragments)],
        [t('Minério coletado'), kgLabel(stats.kg)],
        [t('Minério refinado'), kgLabel(stats.refined)],
        [t('Ordens entregues'), formatNumber(stats.orders)],
        [t('Peças feitas'), formatNumber(stats.parts)],
        [t('Receitas feitas'), `${state.crafted.length} / ${RECIPES.length}`]
      ];
      $('stats').replaceChildren(...rows.flatMap(([name, value]) => [el('dt', '', {}, name), el('dd', '', {}, value)]));
    }
  };
}
