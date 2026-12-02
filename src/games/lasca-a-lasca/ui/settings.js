/**
 * Na tela de início e na pausa: Configurações (volume, sensibilidade do olhar, gráficos) e Estatísticas
 * (tudo o que já foi feito, somando todas as rodadas).
 */
import { el } from '../../../shared/dom.js';
import { money, formatNumber, durationLabel } from '../../../shared/format.js';
import { ACHIEVEMENTS } from '../config.js';
import { kgLabel } from '../game/units.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const QUALITY_NAMES = { leve: t('Leve'), media: t('Equilibrado'), alta: t('Bonito') };

/** config: o store das configurações ({ sensitivity, quality }); audio: o som do jogo (volume). */
export function createSettings({ config, audio, onQuality }) {
  const volume = $('optVolume'),
    volumeOut = $('optVolumeOut'),
    sensitivity = $('optSens'),
    sensitivityOut = $('optSensOut'),
    quality = $('optQuality');
  quality.replaceChildren(...Object.entries(QUALITY_NAMES).map(([id, name]) => el('option', '', { value: id }, name)));

  function paint() {
    volume.value = Math.round(audio.volume * 100);
    volumeOut.textContent = `${volume.value}%`;
    sensitivity.value = Math.round(config.get().sensitivity * 100);
    sensitivityOut.textContent = `${sensitivity.value}%`;
    quality.value = config.get().quality;
  }
  volume.addEventListener('input', () => {
    audio.unlock();
    audio.setVolume(volume.value / 100);
    paint();
  });
  volume.addEventListener('change', () => audio.play('deposit')); // uma amostra do volume novo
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
    /** As estatísticas (chamado quando a tela abre). */
    showStats(state) {
      const { stats, seeds, achievements } = state.meta;
      const rows = [
        [t('Tempo jogado'), durationLabel(stats.playSeconds)],
        [t('Árvores derrubadas'), formatNumber(stats.trees)],
        [t('Árvores douradas'), formatNumber(stats.golden)],
        [t('Madeira que você arrancou'), kgLabel(stats.ripped)],
        [t('Madeira que você levou ao funil'), kgLabel(stats.deposited)],
        [t('Madeira trazida pelos ajudantes'), kgLabel(stats.helperKg)],
        [t('Palitos fabricados'), formatNumber(stats.palitos)],
        [t('Dinheiro ganho (todas as rodadas)'), money(stats.earned)],
        [t('Dinheiro ganho nesta rodada'), money(state.earned)],
        [t('Reflorestamentos'), formatNumber(stats.reforests)],
        [t('Sementes douradas'), formatNumber(seeds)],
        [t('Conquistas'), `${achievements.length} / ${ACHIEVEMENTS.length}`]
      ];
      $('stats').replaceChildren(...rows.flatMap(([name, value]) => [el('dt', '', {}, name), el('dd', '', {}, value)]));
    }
  };
}
