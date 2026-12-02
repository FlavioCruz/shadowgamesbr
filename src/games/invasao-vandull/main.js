/** Invasão Vandull: estilo invasores do espaço, com os caças da UEE contra a frota Vandull. */
import { t } from './i18n.js';
import { startArcade } from '../../shared/arcade/runner.js';
import { touchPad, fireButton } from '../../shared/arcade/touch.js';
import { createRun } from './run.js';
import { VIEW } from './config.js';

startArcade({
  slug: 'invasao-vandull',
  view: VIEW,
  background: '#05030c',
  help: [t('← → mover'), t('Espaço atira'), t('As rochas protegem, mas se desfazem'), t('Acerte o saqueador pirata lá no alto: pontos-surpresa'), t('Esc pausa')],
  foes: ['ceifador', 'lamina', 'enxame', 'saqueador'],
  touch: {
    left: touchPad({ left: t('Esquerda'), right: t('Direita') }),
    right: [fireButton()]
  },
  createRun
});
