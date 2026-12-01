/** Invasão Vandull: estilo invasores do espaço, com os caças da UEE contra a frota Vandull. */
import { startArcade } from '../../shared/arcade/runner.js';
import { touchPad, fireButton } from '../../shared/arcade/touch.js';
import { createRun } from './run.js';
import { VIEW } from './config.js';

startArcade({
  slug: 'invasao-vandull',
  view: VIEW,
  background: '#05030c',
  help: ['← → mover', 'Espaço atira', 'As rochas protegem, mas se desfazem', 'Acerte o saqueador pirata lá no alto: pontos-surpresa', 'Esc pausa'],
  foes: ['ceifador', 'lamina', 'enxame', 'saqueador'],
  touch: {
    left: touchPad({ left: 'Esquerda', right: 'Direita' }),
    right: [fireButton()]
  },
  createRun
});
