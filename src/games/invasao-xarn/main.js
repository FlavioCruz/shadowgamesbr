/** Invasão Xarn: estilo invasores do espaço, com os caças do jogador contra a frota Xarn. */
import { t } from './i18n.js';
import { startArcade } from '../../shared/arcade/runner.js';
import { touchPad, fireButton } from '../../shared/arcade/touch.js';
import { createRun } from './run.js';
import { VIEW } from './config.js';

startArcade({
  slug: 'invasao-xarn',
  legacySlugs: ['invasao-vandull'], // o nome antigo do jogo: os recordes vêm junto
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
