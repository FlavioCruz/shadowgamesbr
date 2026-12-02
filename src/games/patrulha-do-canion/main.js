/** Patrulha do Cânion: estilo River Raid, com os caças do jogador contra piratas e Xarn. */
import { t } from './i18n.js';
import { startArcade } from '../../shared/arcade/runner.js';
import { touchPad, fireButton } from '../../shared/arcade/touch.js';
import { createRun } from './run.js';
import { VIEW } from './config.js';

startArcade({
  slug: 'patrulha-do-canion',
  view: VIEW,
  background: '#05040d',
  help: [t('← → desviar das paredes'), t('↑ acelerar · ↓ frear'), t('Espaço atira'), t('Passe por cima dos tanques COMB para reabastecer (o tiro não os destrói)'), t('Esc pausa')],
  foes: ['saqueador', 'caveira', 'lamina', 'ceifador'],
  touch: {
    left: touchPad({ up: t('Acelerar'), left: t('Esquerda'), right: t('Direita'), down: t('Frear') }),
    right: [fireButton()]
  },
  createRun
});
