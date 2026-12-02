/** Painel de Configurações: volumes (geral, efeitos, música), mudo e qualidade dos gráficos. */
import { t } from '../i18n.js';
import { $ } from '../core/dom.js';
import { settings, storeSettings, GFX } from '../core/settings.js';
import { applyVolumes, unlockAudio, sfx } from './sound.js';
import { applyGraphics } from '../render/renderer.js';
import { applyOutlineSetting } from '../render/toon.js';

const GFX_INFO = {
  baixo: t('Resolução menor, sem sombras e sem brilho: para computadores e celulares mais fracos.'),
  medio: t('Equilíbrio entre beleza e desempenho.'),
  alto: t('Resolução máxima, sombras nítidas e brilho: para placas de vídeo boas.')
};
let onClose = null;
function show() {
  for (const [id, k] of [['volMaster', 'master'], ['volFx', 'fx'], ['volMusic', 'music']]) {
    $(id).value = Math.round(settings[k] * 100);
    $(id + 'V').textContent = Math.round(settings[k] * 100) + '%';
  }
  $('setMute').checked = settings.muted;
  document.querySelectorAll('#settings [data-gfx]').forEach(b => b.setAttribute('aria-checked', b.dataset.gfx === settings.gfx));
  $('gfxInfo').textContent = GFX_INFO[settings.gfx];
}
/** Abre o painel; `after` roda ao fechar (volta para a pausa ou para a tela inicial). */
export function openSettings(after) {
  onClose = after || null;
  show();
  $('settings').hidden = false;
  $('closeSettings').focus();
}
export function closeSettings() {
  if ($('settings').hidden) return false;
  $('settings').hidden = true;
  const f = onClose;
  onClose = null;
  f?.();
  return true;
}
export const settingsOpen = () => !$('settings').hidden;
export function bindSettings(updateMuteButton) {
  for (const [id, k] of [['volMaster', 'master'], ['volFx', 'fx'], ['volMusic', 'music']])
    $(id).addEventListener('input', () => {
      unlockAudio();
      settings[k] = +$(id).value / 100;
      if (settings[k] > 0 && settings.muted) settings.muted = false; // mexer no volume tira o mudo
      storeSettings();
      applyVolumes();
      show();
      updateMuteButton?.();
      if (k !== 'music') sfx.test();
    });
  $('setMute').addEventListener('change', () => {
    unlockAudio();
    settings.muted = $('setMute').checked;
    storeSettings();
    applyVolumes();
    updateMuteButton?.();
  });
  document.querySelectorAll('#settings [data-gfx]').forEach(b =>
    b.addEventListener('click', () => {
      if (!GFX[b.dataset.gfx]) return;
      settings.gfx = b.dataset.gfx;
      storeSettings();
      applyGraphics();
      applyOutlineSetting();
      show();
    })
  );
  $('closeSettings').addEventListener('click', closeSettings);
}
