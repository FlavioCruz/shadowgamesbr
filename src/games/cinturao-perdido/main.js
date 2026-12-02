/** Cinturão Perdido: estilo Asteroids, com os caças do jogador contra rochas, piratas e Xarn. */
import { t } from './i18n.js';
import { startArcade } from '../../shared/arcade/runner.js';
import { touchPad, fireButton, specialButton } from '../../shared/arcade/touch.js';
import { createRun } from './run.js';
import { VIEW } from './config.js';

startArcade({
  slug: 'cinturao-perdido',
  view: VIEW,
  background: '#04030b',
  help: [t('← → girar'), t('↑ acelerar (a nave desliza)'), t('Espaço atira'), t('Shift ou X: hiperespaço, um salto para um lugar qualquer'), t('Esc pausa')],
  foes: ['caveira', 'corsario', 'lamina'],
  touch: {
    left: touchPad({ up: t('Acelerar'), left: t('Girar para a esquerda'), right: t('Girar para a direita') }),
    right: [specialButton(t('HIPER'), t('Hiperespaço')), fireButton()]
  },
  createRun
});
